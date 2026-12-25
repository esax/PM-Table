#!/usr/bin/env python3
"""Build a 32x32 PM pixel portrait from an official headshot.

The existing portraits in js/portraits.js are 32x32 RGB PNGs embedded as
data URIs. They share:

- a uniform navy backdrop RGB(14, 18, 40) / #0e1228
- about 2-3px of navy above the hair
- a head whose hair-to-chin height and ear-to-ear width sit near the
  average of the other portraits
- shirt collar and suit visible on the bottom rows
- warm orange-brown skin whose per-channel mean/std match Abe/Suga/Kishida
- BOX (area-average) downscale, then a small Median Cut palette

This script reproduces that pipeline for a new source photo.

Example:
    python3 tools/make_portrait.py \\
        --src tools/sources/noda_official.jpg \\
        --crop 35,6,1115,1086 \\
        --refs js/portraits.js \\
        --out assets/pixel32/noda_32.png \\
        --data-uri
"""

from __future__ import annotations

import argparse
import base64
import io
import re
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance

BG = np.array([14, 18, 40], dtype=np.uint8)
SHIRT = np.array([248, 239, 215], dtype=np.uint8)
SHIRT_HI = np.array([254, 246, 219], dtype=np.uint8)

# Warm grade before the skin mean/std match. highlight_g stays modest so the
# face center does not blow out to flat yellow before matching.
DEFAULT_GRADE = dict(
    contrast=1.62,
    bright=1.08,
    color=1.05,
    sharpness=1.7,
    rmul=0.90,
    gmul=0.52,
    bmul=0.22,
    highlight_g=14,
)

# Fallback skin stats if reference portraits are not supplied.
# Mean/std of skin pixels on Abe, Suga, and Kishida.
DEFAULT_SKIN_MEAN = np.array([221.03, 126.98, 46.20], dtype=np.float32)
DEFAULT_SKIN_STD = np.array([34.97, 37.79, 26.15], dtype=np.float32)


def parse_crop(value: str) -> tuple[int, int, int, int]:
    parts = [int(p.strip()) for p in value.split(",")]
    if len(parts) != 4:
        raise argparse.ArgumentTypeError("crop must be left,top,right,bottom")
    return tuple(parts)  # type: ignore[return-value]


def crop_with_pad(src: Image.Image, crop: tuple[int, int, int, int]) -> Image.Image:
    """Crop, padding with white when the box extends past the photo."""
    left, top, right, bottom = crop
    w, h = right - left, bottom - top
    canvas = Image.new("RGB", (w, h), (255, 255, 255))
    src_box = (
        max(left, 0),
        max(top, 0),
        min(right, src.width),
        min(bottom, src.height),
    )
    if src_box[2] > src_box[0] and src_box[3] > src_box[1]:
        canvas.paste(src.crop(src_box), (src_box[0] - left, src_box[1] - top))
    return canvas


def square_canvas(im: Image.Image) -> Image.Image:
    """Pad a crop to a square with white so BOX resize stays 1:1."""
    cw, ch = im.size
    side = max(cw, ch)
    canvas = Image.new("RGB", (side, side), (255, 255, 255))
    canvas.paste(im, ((side - cw) // 2, (side - ch) // 2))
    return canvas


def classify(im: Image.Image) -> tuple[np.ndarray, np.ndarray]:
    """Key the studio backdrop and the white shirt from the high-res crop."""
    a = np.array(im).astype(np.int16)
    lum = a.mean(axis=2)
    sat = a.max(axis=2) - a.min(axis=2)
    bg = (lum >= 232) & (sat <= 28)
    shirt = (lum >= 175) & (sat <= 38) & ~bg
    return bg, shirt


def grade(im: Image.Image, **kw) -> Image.Image:
    """Boost contrast and map luminance into the warm amber portrait palette."""
    im = ImageEnhance.Contrast(im).enhance(kw["contrast"])
    im = ImageEnhance.Brightness(im).enhance(kw["bright"])
    im = ImageEnhance.Color(im).enhance(kw["color"])
    im = ImageEnhance.Sharpness(im).enhance(kw["sharpness"])
    a = np.array(im).astype(np.float32)
    lum = 0.299 * a[:, :, 0] + 0.587 * a[:, :, 1] + 0.114 * a[:, :, 2]
    r = np.clip(a[:, :, 0] * 0.32 + lum * kw["rmul"] + 16, 0, 255)
    g = np.clip(a[:, :, 1] * 0.22 + lum * kw["gmul"] + 6, 0, 255)
    b = np.clip(a[:, :, 2] * 0.08 + lum * kw["bmul"] + 2, 0, 255)
    hi = np.clip((lum - 140) / 115, 0, 1)
    r = np.clip(r + hi * 18, 0, 255)
    g = np.clip(g + hi * kw["highlight_g"], 0, 255)
    b = np.clip(b + hi * 8, 0, 255)
    dark = lum < 55
    r = np.where(dark, np.clip(r * 0.7 + 30, 0, 255), r)
    g = np.where(dark, np.clip(g * 0.7 + 18, 0, 255), g)
    b = np.where(dark, np.clip(b * 0.7 + 10, 0, 255), b)
    return Image.fromarray(np.stack([r, g, b], 2).astype(np.uint8))


def lift_hair(a: np.ndarray) -> np.ndarray:
    """Keep dark hair readable against the navy backdrop, matching Abe/Ishiba."""
    b = a.astype(np.int16)
    for y in range(32):
        for x in range(32):
            r, g, c = (int(v) for v in b[y, x])
            if (r, g, c) == (14, 18, 40):
                continue
            lum = 0.3 * r + 0.59 * g + 0.11 * c
            if lum < 50 and r < 90 and y < 16:
                b[y, x] = [min(255, r + 16), min(255, g + 12), min(255, c + 6)]
            elif lum < 72 and r < 110 and y < 14:
                b[y, x] = [min(255, r + 8), min(255, g + 8), min(255, c + 3)]
    return b.astype(np.uint8)


def skin_mask(a: np.ndarray) -> np.ndarray:
    """Warm mid-tone face pixels, excluding navy, shirt, and dark hair."""
    r = a[:, :, 0].astype(np.int16)
    g = a[:, :, 1].astype(np.int16)
    b = a[:, :, 2].astype(np.int16)
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    navy = np.all(a == BG, axis=2)
    shirt = (r > 220) & (g > 200) & (b > 160)
    return (~navy) & (~shirt) & (r > 110) & (r > g + 5) & (g + 8 >= b) & (lum > 75) & (lum < 240)


def load_portrait_png(data_uri_or_html: str) -> np.ndarray:
    m = re.search(r"base64,([A-Za-z0-9+/=]+)", data_uri_or_html)
    if not m:
        raise ValueError("no PNG data URI found")
    im = Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert("RGB")
    return np.array(im)


def reference_skin_stats(portraits_js: Path, keys: tuple[str, ...] = ("abe", "suga", "kishida")):
    """Mean and std of skin pixels, averaged across the reference PMs."""
    text = portraits_js.read_text()
    means = []
    stds = []
    for key in keys:
        m = re.search(rf'"{key}":.*?base64,([A-Za-z0-9+/=]+)', text)
        if not m:
            raise ValueError(f"portrait {key} not found in {portraits_js}")
        im = Image.open(io.BytesIO(base64.b64decode(m.group(1)))).convert("RGB")
        a = np.array(im)
        px = a[skin_mask(a)].astype(np.float32)
        means.append(px.mean(axis=0))
        stds.append(px.std(axis=0))
    return np.mean(means, axis=0), np.mean(stds, axis=0)


def match_skin(
    a: np.ndarray,
    target_mean: np.ndarray,
    target_std: np.ndarray,
) -> np.ndarray:
    """Shift and scale skin pixels so per-channel mean/std match the references."""
    out = a.astype(np.float32)
    mask = skin_mask(a)
    if mask.sum() < 8:
        return a
    px = out[mask]
    mean = px.mean(axis=0)
    std = px.std(axis=0)
    std = np.where(std < 1.0, 1.0, std)
    matched = (px - mean) / std * target_std + target_mean
    out[mask] = np.clip(matched, 0, 255)
    return out.astype(np.uint8)


def convert(
    src: Image.Image,
    crop: tuple[int, int, int, int],
    colors: int = 24,
    grade_kw: dict | None = None,
    skin_mean: np.ndarray | None = None,
    skin_std: np.ndarray | None = None,
) -> Image.Image:
    im = square_canvas(crop_with_pad(src.convert("RGB"), crop))
    bg_hi, shirt_hi = classify(im)
    graded = grade(im, **(grade_kw or DEFAULT_GRADE))
    small = graded.resize((32, 32), Image.Resampling.BOX)
    bg_s = (
        np.array(
            Image.fromarray(bg_hi.astype(np.uint8) * 255).resize(
                (32, 32), Image.Resampling.BOX
            )
        )
        > 88
    )
    shirt_s = (
        np.array(
            Image.fromarray(shirt_hi.astype(np.uint8) * 255).resize(
                (32, 32), Image.Resampling.BOX
            )
        )
        > 70
    )
    # Collar and shirt sit on the lower rows. Bright hair highlights must not
    # be keyed as shirt, or a white speck lands on the hair.
    shirt_s[:18, :] = False
    raw_small = np.array(im.resize((32, 32), Image.Resampling.BOX)).astype(np.int16)
    lum = raw_small.mean(axis=2)
    a = np.array(small)
    for y in range(32):
        for x in range(32):
            if shirt_s[y, x] and not bg_s[y, x]:
                a[y, x] = SHIRT_HI if lum[y, x] > 210 else SHIRT
    a[bg_s] = BG
    # Match skin on the downscaled portrait, before palette quantization.
    a = match_skin(
        a,
        skin_mean if skin_mean is not None else DEFAULT_SKIN_MEAN,
        skin_std if skin_std is not None else DEFAULT_SKIN_STD,
    )
    small = Image.fromarray(a)
    if colors:
        small = small.quantize(
            colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE
        ).convert("RGB")
    a = np.array(small)
    a[bg_s] = BG
    for y in range(32):
        for x in range(32):
            if shirt_s[y, x] and not bg_s[y, x]:
                a[y, x] = SHIRT_HI if lum[y, x] > 210 else SHIRT
    return Image.fromarray(lift_hair(a))


def png_bytes(im: Image.Image) -> bytes:
    buf = io.BytesIO()
    im.save(buf, format="PNG", optimize=True)
    return buf.getvalue()


def data_uri_img(im: Image.Image) -> str:
    b64 = base64.b64encode(png_bytes(im)).decode("ascii")
    return (
        '<img class="px16 px32" src="data:image/png;base64,'
        + b64
        + '" alt="" width="32" height="32" draggable="false" />'
    )


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--src", required=True, type=Path, help="Official headshot")
    parser.add_argument(
        "--crop",
        required=True,
        type=parse_crop,
        help="Crop box left,top,right,bottom in source pixels",
    )
    parser.add_argument("--out", required=True, type=Path, help="32x32 PNG output")
    parser.add_argument("--colors", type=int, default=24, help="Median Cut palette size")
    parser.add_argument(
        "--refs",
        type=Path,
        help="portraits.js used to measure Abe/Suga/Kishida skin mean and std",
    )
    parser.add_argument(
        "--preview",
        type=Path,
        help="Optional 8x nearest-neighbor preview PNG",
    )
    parser.add_argument(
        "--data-uri",
        action="store_true",
        help="Print the portraits.js <img> snippet to stdout",
    )
    args = parser.parse_args()

    src = Image.open(args.src).convert("RGB")
    skin_mean = skin_std = None
    if args.refs:
        skin_mean, skin_std = reference_skin_stats(args.refs)
    portrait = convert(
        src,
        args.crop,
        colors=args.colors,
        skin_mean=skin_mean,
        skin_std=skin_std,
    )
    args.out.parent.mkdir(parents=True, exist_ok=True)
    portrait.save(args.out, format="PNG", optimize=True)
    if args.preview:
        args.preview.parent.mkdir(parents=True, exist_ok=True)
        portrait.resize((256, 256), Image.Resampling.NEAREST).save(args.preview)
    if args.data_uri:
        print(data_uri_img(portrait))


if __name__ == "__main__":
    main()
