#!/usr/bin/env python3
"""Build a 32x32 PM pixel portrait from an official headshot.

The existing portraits in js/portraits.js are 32x32 RGB PNGs embedded as
data URIs. They share:

- a uniform navy backdrop RGB(14, 18, 40) / #0e1228
- a 1px empty top row, hair starting on row 1
- a head roughly 18-22px wide with 5-6px side margins
- shirt collar and suit visible on the bottom rows
- a warm amber/gold grade (skin means near Abe/Ishiba)
- BOX (area-average) downscale, then a small Median Cut palette

This script reproduces that pipeline for a new source photo.

Example:
    python3 tools/make_portrait.py \\
        --src tools/sources/noda_official.jpg \\
        --crop 135,64,1035,964 \\
        --out assets/pixel32/noda_32.png \\
        --data-uri
"""

from __future__ import annotations

import argparse
import base64
import io
from pathlib import Path

import numpy as np
from PIL import Image, ImageEnhance

BG = np.array([14, 18, 40], dtype=np.uint8)
SHIRT = np.array([248, 239, 215], dtype=np.uint8)
SHIRT_HI = np.array([254, 246, 219], dtype=np.uint8)

# Tuned so Noda's skin mean lands next to Suga/Kishida gold (~222, 143, 41).
DEFAULT_GRADE = dict(
    contrast=1.42,
    bright=1.20,
    color=1.12,
    sharpness=1.7,
    rmul=0.86,
    gmul=0.62,
    bmul=0.17,
    highlight_g=32,
)


def parse_crop(value: str) -> tuple[int, int, int, int]:
    parts = [int(p.strip()) for p in value.split(",")]
    if len(parts) != 4:
        raise argparse.ArgumentTypeError("crop must be left,top,right,bottom")
    return tuple(parts)  # type: ignore[return-value]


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


def convert(
    src: Image.Image,
    crop: tuple[int, int, int, int],
    colors: int = 24,
    grade_kw: dict | None = None,
) -> Image.Image:
    im = square_canvas(src.crop(crop).convert("RGB"))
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
    raw_small = np.array(im.resize((32, 32), Image.Resampling.BOX)).astype(np.int16)
    lum = raw_small.mean(axis=2)
    if colors:
        small = small.quantize(
            colors=colors, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.NONE
        ).convert("RGB")
    a = np.array(small)
    for y in range(32):
        for x in range(32):
            if shirt_s[y, x] and not bg_s[y, x]:
                a[y, x] = SHIRT_HI if lum[y, x] > 210 else SHIRT
    a[bg_s] = BG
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
    portrait = convert(src, args.crop, colors=args.colors)
    args.out.parent.mkdir(parents=True, exist_ok=True)
    portrait.save(args.out, format="PNG", optimize=True)
    if args.preview:
        args.preview.parent.mkdir(parents=True, exist_ok=True)
        portrait.resize((256, 256), Image.Resampling.NEAREST).save(args.preview)
    if args.data_uri:
        print(data_uri_img(portrait))


if __name__ == "__main__":
    main()
