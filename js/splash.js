/* GBA pixel-art title splash. Effects lock to object-fit:cover image pixels. */
(() => {
  const splash = document.getElementById("splash");
  if (!splash) return;

  const imgBg = document.getElementById("splash-bg");
  const canvas = document.getElementById("splash-fx");
  const enterBtn = document.getElementById("splash-enter");
  const ctx = canvas.getContext("2d", { alpha: true });
  const reducedQuery = window.matchMedia("(prefers-reduced-motion: reduce)");

  /* Match the picture source breakpoint: mobile art at max-width 768px. */
  function useMobileArt() {
    if (imgBg) {
      const src = imgBg.currentSrc || imgBg.src || "";
      if (src.indexOf("splash_bg_mobile") !== -1) return true;
      if (imgBg.naturalWidth && imgBg.naturalHeight && imgBg.naturalHeight > imgBg.naturalWidth) return true;
    }
    return window.matchMedia("(max-width: 768px)").matches;
  }

  const FX = {
    pc: {
      lights: [
        { x: 0.120, y: 0.220, kind: "torch", radius: 0.078, seed: 1.2 },
        { x: 0.875, y: 0.225, kind: "torch", radius: 0.078, seed: 2.5 },
        { x: 0.668, y: 0.405, kind: "candle", radius: 0.040, seed: 0.45 },
        { x: 0.717, y: 0.415, kind: "candle", radius: 0.036, seed: 3.15 }
      ],
      wines: [
        { x: 0.587, y: 0.508, seed: 0.8 },
        { x: 0.629, y: 0.508, seed: 1.9 }
      ],
      ambient: { x: 0.52, y: 0.46 }
    },
    mobile: {
      lights: [
        { x: 0.072, y: 0.292, kind: "torch", radius: 0.17, seed: 1.15 },
        { x: 0.926, y: 0.292, kind: "torch", radius: 0.17, seed: 2.55 },
        { x: 0.743, y: 0.442, kind: "candle", radius: 0.072, seed: 0.55 },
        { x: 0.807, y: 0.448, kind: "candle", radius: 0.066, seed: 3.25 }
      ],
      wines: [
        { x: 0.637, y: 0.505, seed: 0.7 },
        { x: 0.691, y: 0.505, seed: 2.15 }
      ],
      ambient: { x: 0.5, y: 0.48 }
    }
  };

  const embers = [];
  const spawnAcc = [0, 0];
  let rect = { ox: 0, oy: 0, rw: 1, rh: 1, dpr: 1, mobile: false };
  let active = true;
  let looping = false;
  let rafId = 0;
  let lastTs = 0;
  let finished = false;
  let resizeObserver = null;

  function packFor(lang) {
    const dict = window.PM_I18N || {};
    return dict[lang] || dict.ja || null;
  }

  function applySplashLang(lang) {
    const pack = packFor(lang);
    const title = document.getElementById("splash-title");
    if (title && pack) {
      title.textContent = pack.splashTitle || pack.title;
      title.classList.toggle("is-latin", lang === "en");
    }
    document.querySelectorAll(".splash-lang-btn").forEach((btn) => {
      const on = btn.dataset.lang === lang;
      btn.classList.toggle("active", on);
      btn.setAttribute("aria-pressed", on ? "true" : "false");
    });
    document.documentElement.lang = lang;
    window.PM_SPLASH_LANG = lang;
    if (window.PM_applyI18n) window.PM_applyI18n(lang);
  }

  function flicker(t, seed) {
    const a = Math.sin(t * 2.15 + seed);
    const b = Math.sin(t * 5.85 + seed * 1.7);
    const c = Math.sin(t * 11.6 + seed * 3.3);
    let v = 0.76 + 0.15 * a + 0.07 * b + 0.035 * c;
    if (Math.sin(t * 0.77 + seed * 4.2) > 0.94) v *= 0.7;
    return Math.max(0.48, Math.min(1, v));
  }

  function layout() {
    const mobile = useMobileArt();
    splash.classList.toggle("is-mobile", mobile);
    const cw = splash.clientWidth;
    const ch = splash.clientHeight;
    if (!cw || !ch) return;
    const img = imgBg;
    const nw = (img && img.naturalWidth) || (mobile ? 720 : 1280);
    const nh = (img && img.naturalHeight) || (mobile ? 1280 : 720);
    const scale = Math.max(cw / nw, ch / nh);
    const rw = nw * scale;
    const rh = nh * scale;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    rect = { ox: (cw - rw) / 2, oy: (ch - rh) / 2, rw: rw, rh: rh, dpr: dpr, mobile: mobile };
    const bw = Math.max(1, Math.round(rw * dpr));
    const bh = Math.max(1, Math.round(rh * dpr));
    if (canvas.width !== bw || canvas.height !== bh) {
      canvas.width = bw;
      canvas.height = bh;
    }
    canvas.style.left = rect.ox + "px";
    canvas.style.top = rect.oy + "px";
    canvas.style.width = rw + "px";
    canvas.style.height = rh + "px";
    embers.length = 0;
    spawnAcc[0] = 0;
    spawnAcc[1] = 0;
  }

  function profile() {
    return rect.mobile ? FX.mobile : FX.pc;
  }

  function drawAmbient(t, rw, rh, fx, still) {
    const breath = still ? 0.9 : (0.84 + 0.16 * Math.sin(t * 0.62));
    const cx = rw * fx.ambient.x;
    const cy = rh * fx.ambient.y;
    const rad = Math.max(rw, rh) * (rect.mobile ? 0.48 : 0.42);
    const g = ctx.createRadialGradient(cx, cy, rad * 0.08, cx, cy, rad);
    g.addColorStop(0, "rgba(255, 186, 84, " + (0.05 * breath) + ")");
    g.addColorStop(0.42, "rgba(190, 84, 24, " + (0.028 * breath) + ")");
    g.addColorStop(1, "rgba(90, 32, 8, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, rw, rh);
  }

  function drawLight(light, rw, rh, t, pulse, still) {
    const x = light.x * rw;
    const y = light.y * rh;
    const radius = light.radius * rw * (0.94 + 0.06 * pulse);
    const hot = light.kind === "torch" ? 0.4 : 0.32;
    const g = ctx.createRadialGradient(x, y, 0, x, y, radius);
    g.addColorStop(0, "rgba(255, 226, 150, " + (hot * pulse) + ")");
    g.addColorStop(0.22, "rgba(255, 164, 52, " + (hot * 0.55 * pulse) + ")");
    g.addColorStop(0.58, "rgba(196, 78, 18, " + (hot * 0.2 * pulse) + ")");
    g.addColorStop(1, "rgba(120, 40, 8, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fill();

    const coreR = Math.max(6, radius * 0.22);
    const core = ctx.createRadialGradient(x, y, 0, x, y, coreR);
    core.addColorStop(0, "rgba(255, 248, 220, " + (0.5 * pulse) + ")");
    core.addColorStop(1, "rgba(255, 180, 60, 0)");
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(x, y, coreR, 0, Math.PI * 2);
    ctx.fill();

    drawTip(x, y, pulse, light, t, still);
  }

  function drawTip(x, y, pulse, light, t, still) {
    const torch = light.kind === "torch";
    const cells = still ? (torch ? 2 : 1) : (torch ? 2 + Math.floor(pulse * 2.2) : 1 + Math.floor(pulse * 1.8));
    const j = !still && Math.sin(t * 19 + light.seed) > 0.62 ? 1 : 0;
    for (let i = 0; i < cells; i++) {
      const w = Math.max(2, (torch ? 5 : 3) - i * 2);
      const yy = Math.round(y - 2 - i * 2);
      const xx = Math.round(x - w / 2 + j);
      ctx.fillStyle = i === 0 ? "rgba(255, 250, 220, 0.92)" : "rgba(255, 186, 64, 0.78)";
      ctx.fillRect(xx, yy, w, 2);
    }
    if (!still && Math.sin(t * 8.2 + light.seed * 5) > 0.8) {
      ctx.fillStyle = "rgba(255, 240, 200, 0.9)";
      ctx.fillRect(
        Math.round(x + Math.sin(t * 6 + light.seed) * (torch ? 5 : 3)),
        Math.round(y - 7 - pulse * 5),
        2,
        2
      );
    }
  }

  function updateEmbers(dt, lights, rw, rh) {
    let torchIndex = 0;
    for (let i = 0; i < lights.length; i++) {
      const light = lights[i];
      if (light.kind !== "torch") continue;
      const slot = torchIndex < 2 ? torchIndex : 0;
      torchIndex += 1;
      spawnAcc[slot] += dt;
      const every = 0.32 + (light.seed % 1) * 0.18;
      if (spawnAcc[slot] >= every && embers.length < 22) {
        spawnAcc[slot] = 0;
        embers.push({
          x: light.x * rw + (Math.random() - 0.5) * 5,
          y: light.y * rh - 2,
          vx: (Math.random() - 0.5) * 10,
          vy: -(18 + Math.random() * 26),
          life: 0.85 + Math.random() * 0.7,
          age: 0,
          size: Math.random() < 0.45 ? 3 : 2,
          hot: Math.random()
        });
      }
    }
    for (let i = embers.length - 1; i >= 0; i--) {
      const p = embers[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx += Math.sin(p.age * 7 + p.hot * 8) * 6 * dt;
      if (p.age >= p.life) embers.splice(i, 1);
    }
  }

  function drawEmbers() {
    for (let i = 0; i < embers.length; i++) {
      const p = embers[i];
      const k = 1 - p.age / p.life;
      const alpha = Math.max(0, k) * 0.9;
      if (p.age / p.life < 0.35) ctx.fillStyle = "rgba(255, 244, 210, " + alpha + ")";
      else if (p.age / p.life < 0.7) ctx.fillStyle = "rgba(255, 176, 48, " + alpha + ")";
      else ctx.fillStyle = "rgba(255, 96, 32, " + (alpha * 0.85) + ")";
      ctx.fillRect(Math.round(p.x), Math.round(p.y), p.size, p.size);
    }
  }

  function drawWine(wine, rw, rh, t, energy, still) {
    const x = wine.x * rw;
    const y = wine.y * rh;
    const u = Math.max(4, rw * 0.011);
    const sway = still ? 0 : Math.sin(t * 1.45 + wine.seed) * u * 0.42;
    const flick = still ? 0.85 : (0.58 + 0.42 * energy);
    const gx = x + sway * 0.25;
    const gy = y - u * 1.15;
    const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, u * 2.15);
    g.addColorStop(0, "rgba(255, 46, 86, " + (0.2 * flick) + ")");
    g.addColorStop(0.55, "rgba(186, 16, 64, " + (0.07 * flick) + ")");
    g.addColorStop(1, "rgba(120, 0, 32, 0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, u * 2.15, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 64, 104, " + (0.5 * flick) + ")";
    ctx.fillRect(Math.round(x - u * 0.9 + sway), Math.round(y - u * 1.55), Math.max(3, Math.round(u * 1.55)), 2);
    const ripple = still ? 0 : Math.sin(t * 2.35 + wine.seed * 2) * u * 0.28;
    ctx.fillStyle = "rgba(255, 168, 196, " + (0.38 * flick) + ")";
    ctx.fillRect(Math.round(x - u * 0.4 + ripple), Math.round(y - u * 1.05), Math.max(2, Math.round(u * 0.85)), 2);
    const glint = still ? 0.75 : (Math.sin(t * 3.05 + wine.seed * 3) * 0.5 + 0.5) * flick;
    if (glint > 0.32) {
      ctx.fillStyle = "rgba(255, 236, 244, " + Math.min(1, glint) + ")";
      ctx.fillRect(Math.round(x - 1 + sway), Math.round(y - u * 1.7), 2, 2);
    }
    if (!still && Math.sin(t * 4.4 + wine.seed) > 0.55) {
      ctx.fillStyle = "rgba(255, 80, 150, " + (0.55 * flick) + ")";
      ctx.fillRect(Math.round(x + u * 0.35 - sway * 0.4), Math.round(y - u * 0.85), 2, 2);
    }
  }

  function draw(now, still) {
    const rw = rect.rw;
    const rh = rect.rh;
    if (!rw || !rh) return;
    const t = now / 1000;
    const fx = profile();
    ctx.setTransform(rect.dpr, 0, 0, rect.dpr, 0, 0);
    ctx.clearRect(0, 0, rw, rh);
    ctx.globalCompositeOperation = "source-over";
    drawAmbient(t, rw, rh, fx, still);

    let candleSum = 0;
    let candleN = 0;
    const pulses = [];
    for (let i = 0; i < fx.lights.length; i++) {
      const pulse = still ? 0.86 : flicker(t, fx.lights[i].seed);
      pulses.push(pulse);
      if (fx.lights[i].kind === "candle") {
        candleSum += pulse;
        candleN += 1;
      }
    }
    for (let i = 0; i < fx.lights.length; i++) drawLight(fx.lights[i], rw, rh, t, pulses[i], still);
    if (!still) drawEmbers();
    const energy = candleN ? candleSum / candleN : 0.8;
    for (let i = 0; i < fx.wines.length; i++) drawWine(fx.wines[i], rw, rh, t, energy, still);
  }

  function tick(now) {
    if (!looping) return;
    rafId = window.requestAnimationFrame(tick);
    const dt = Math.min(0.05, lastTs ? (now - lastTs) / 1000 : 0.016);
    lastTs = now;
    updateEmbers(dt, profile().lights, rect.rw, rect.rh);
    draw(now, false);
  }

  function startLoop() {
    if (!active || looping || reducedQuery.matches) return;
    looping = true;
    lastTs = 0;
    rafId = window.requestAnimationFrame(tick);
  }

  function stopLoop() {
    looping = false;
    if (rafId) window.cancelAnimationFrame(rafId);
    rafId = 0;
  }

  function onResize() {
    if (!active) return;
    layout();
    if (!looping) draw(performance.now(), true);
  }

  function finish() {
    if (finished) return;
    finished = true;
    splash.classList.add("is-dismissed");
    splash.setAttribute("aria-hidden", "true");
    splash.hidden = true;
    document.body.classList.remove("splash-open");
    if (document.activeElement && splash.contains(document.activeElement)) document.activeElement.blur();
  }

  function onFadeEnd(e) {
    if (e.target !== splash || e.propertyName !== "opacity") return;
    splash.removeEventListener("transitionend", onFadeEnd);
    finish();
  }

  function dismiss() {
    if (!active) return;
    active = false;
    enterBtn.classList.add("is-pressed");
    enterBtn.setAttribute("aria-disabled", "true");
    splash.classList.add("is-confirm");
    const still = reducedQuery.matches;
    window.setTimeout(() => {
      stopLoop();
      embers.length = 0;
      window.removeEventListener("resize", onResize);
      window.removeEventListener("orientationchange", onResize);
      if (resizeObserver) resizeObserver.disconnect();
      splash.classList.add("is-leaving");
      const app = document.getElementById("app");
      if (app) app.inert = false;
      window.dispatchEvent(new CustomEvent("pm-splash-dismiss"));
      if (still) {
        finish();
        return;
      }
      splash.addEventListener("transitionend", onFadeEnd);
      window.setTimeout(finish, 900);
    }, still ? 0 : 150);
  }

  function onKey(e) {
    if (!active) return;
    if (e.key !== "Enter" && e.key !== " " && e.key !== "Spacebar") return;
    if (e.target && e.target.closest && e.target.closest(".splash-lang-btn")) return;
    e.preventDefault();
    dismiss();
  }

  document.querySelectorAll(".splash-lang-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const lang = btn.dataset.lang;
      applySplashLang(lang);
      window.dispatchEvent(new CustomEvent("pm-set-lang", { detail: { lang: lang } }));
    });
  });
  enterBtn.addEventListener("click", (e) => {
    e.preventDefault();
    dismiss();
  });
  window.addEventListener("keydown", onKey, true);

  if (imgBg && !imgBg.complete) {
    imgBg.addEventListener("load", () => { if (active) onResize(); });
  }
  window.addEventListener("resize", onResize);
  window.addEventListener("orientationchange", onResize);
  if (window.ResizeObserver) {
    resizeObserver = new ResizeObserver(() => onResize());
    resizeObserver.observe(splash);
  }
  if (reducedQuery.addEventListener) {
    reducedQuery.addEventListener("change", () => {
      if (!active) return;
      if (reducedQuery.matches) {
        stopLoop();
        draw(performance.now(), true);
      } else {
        startLoop();
      }
    });
  }

  const app = document.getElementById("app");
  if (app) app.inert = true;
  document.body.classList.add("splash-open");
  applySplashLang(document.documentElement.lang || "ja");
  layout();
  if (reducedQuery.matches) draw(performance.now(), true);
  else startLoop();
  window.setTimeout(() => {
    if (active && enterBtn) enterBtn.focus({ preventScroll: true });
  }, 0);
})();
