/* The surprise itself, about four and a half seconds, drawn in code, nothing to download.
   Ink cuts the screen, the old campus plan (half rings and ray roads, Kumaoni Bujji's report 1) comes up as a sun, and something
   charges down the middle road at you: the blue tuk-tuk one day, the monal, Uttarakhand's state bird, the next. One flash only. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), INK = "#1d0906", RED = "#d8321f", LAMP = "#ffc83d", CREAM = "#fff3dc";
  const LEN = 4.7, HIT = 2.25, clamp = (v) => Math.max(0, Math.min(1, v)), span = (t, a, b) => clamp((t - a) / (b - a));
  const out = (v) => 1 - Math.pow(1 - v, 3), into = (v) => v * v * v, back = (v) => 1 + 2.7 * Math.pow(v - 1, 3) + 1.7 * Math.pow(v - 1, 2);
  const rnd = (i) => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
  let plays = 0;

  function shape(c, fill, line, draw) { c.beginPath(); draw(c); if (fill) { c.fillStyle = fill; c.fill(); } if (line) { c.lineWidth = line; c.strokeStyle = INK; c.stroke(); } }
  const box = (c, x, y, w, h, r) => { c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const dot = (c, x, y, r, r2) => c.ellipse(x, y, r, r2 || r, 0, 0, 7);

  // Head-on, about 2 wide, feet of the wheels at y = 1.
  function tuk(c, f) {
    const j = (f % 2) * 0.02;
    c.lineJoin = c.lineCap = "round";
    for (const s of [-1, 1]) shape(c, "#2a1712", 0.05, () => box(c, s * 0.78 - 0.13, 0.42, 0.26, 0.58, 0.1));
    c.save(); c.translate(0, -j * 1.6);
    shape(c, "#123a94", 0.05, () => { c.moveTo(-0.95, 0.74); c.lineTo(-0.9, -0.1); c.lineTo(0.9, -0.1); c.lineTo(0.95, 0.74); c.closePath(); });
    shape(c, "#2c1a3f", 0.05, () => { c.moveTo(-0.84, 0.05); c.lineTo(-0.72, -0.98); c.lineTo(0.72, -0.98); c.lineTo(0.84, 0.05); c.closePath(); });
    // the driver, grinning
    shape(c, "#b3261a", 0.035, () => { c.moveTo(-0.42, 0.06); c.quadraticCurveTo(-0.36, -0.34, 0, -0.34); c.quadraticCurveTo(0.36, -0.34, 0.42, 0.06); c.closePath(); });
    shape(c, "#c9875a", 0.035, () => dot(c, 0, -0.52, 0.2, 0.24));
    shape(c, "#1d0906", 0, () => { c.moveTo(-0.22, -0.56); c.quadraticCurveTo(-0.2, -0.84, 0.04, -0.82); c.quadraticCurveTo(0.26, -0.78, 0.22, -0.56); c.quadraticCurveTo(0.08, -0.7, -0.22, -0.56); });
    shape(c, INK, 0, () => { box(c, -0.18, -0.58, 0.16, 0.1, 0.03); box(c, 0.02, -0.58, 0.16, 0.1, 0.03); });
    shape(c, "#fff", 0.02, () => { c.moveTo(-0.1, -0.42); c.quadraticCurveTo(0, -0.38, 0.1, -0.42); c.quadraticCurveTo(0, -0.27, -0.1, -0.42); });
    // glass shine
    c.globalAlpha = 0.28; shape(c, "#bfe6ff", 0, () => { c.moveTo(-0.7, -0.9); c.lineTo(-0.4, -0.9); c.lineTo(-0.62, 0.02); c.lineTo(-0.8, 0.02); c.closePath(); c.moveTo(0.34, -0.9); c.lineTo(0.46, -0.9); c.lineTo(0.3, 0.02); c.lineTo(0.18, 0.02); c.closePath(); }); c.globalAlpha = 1;
    // roof, marigolds
    shape(c, "#1f62d6", 0.055, () => { c.moveTo(-0.9, -0.92); c.quadraticCurveTo(-0.86, -1.3, 0, -1.32); c.quadraticCurveTo(0.86, -1.3, 0.9, -0.92); c.quadraticCurveTo(0, -1.04, -0.9, -0.92); });
    shape(c, "#5b9bff", 0, () => { c.moveTo(-0.7, -1.06); c.quadraticCurveTo(-0.5, -1.24, 0.1, -1.25); c.quadraticCurveTo(-0.4, -1.16, -0.7, -1.06); });
    for (let i = 0; i <= 12; i++) { const u = i / 12, x = -0.74 + 1.48 * u, y = -0.9 + 0.3 * Math.sin(u * Math.PI) + j; shape(c, i % 2 ? "#ff8a1e" : LAMP, 0.02, () => dot(c, x, y, 0.066)); }
    // nose
    shape(c, "#1f62d6", 0.055, () => { c.moveTo(-0.86, 0.0); c.quadraticCurveTo(0, -0.12, 0.86, 0.0); c.lineTo(0.7, 0.62); c.quadraticCurveTo(0.36, 0.74, 0.27, 0.5); c.quadraticCurveTo(0, 0.3, -0.27, 0.5); c.quadraticCurveTo(-0.36, 0.74, -0.7, 0.62); c.closePath(); });
    shape(c, "#5b9bff", 0, () => { c.moveTo(-0.74, 0.06); c.quadraticCurveTo(-0.3, -0.03, 0.1, -0.02); c.quadraticCurveTo(-0.4, 0.05, -0.68, 0.24); c.closePath(); });
    for (const s of [-1, 1]) shape(c, LAMP, 0.035, () => dot(c, s * 0.56, 0.3, 0.1));
    shape(c, "#fffbe6", 0.05, () => dot(c, 0, 0.17, 0.19)); shape(c, "#ffe48a", 0, () => dot(c, 0.03, 0.2, 0.11));
    c.restore();
    shape(c, "#2a1712", 0.05, () => box(c, -0.12, 0.44, 0.24, 0.58, 0.1));
    c.strokeStyle = "#7a5a4c"; c.lineWidth = 0.03; c.beginPath(); for (let i = 0; i < 4; i++) { const y = 0.52 + ((i * 0.14 + (f % 3) * 0.045) % 0.46); c.moveTo(-0.07, y); c.lineTo(0.07, y + 0.03); } c.stroke();
    shape(c, "#123a94", 0.045, () => { c.moveTo(-0.2, 0.56); c.quadraticCurveTo(-0.16, 0.36, 0, 0.36); c.quadraticCurveTo(0.16, 0.36, 0.2, 0.56); c.quadraticCurveTo(0, 0.44, -0.2, 0.56); });
  }

  // The monal, flying straight at you. Wings beat on the drawn frames.
  function monal(c, f) {
    const beat = [0.5, 0.12, -0.3, 0.02][f % 4], cols = ["#0d5c63", "#128a8c", "#1fae9b", "#1f8ec4", "#2b63d6", "#3a45c0", "#4a34a8", "#3a2788", "#2b1c66"];
    c.lineJoin = c.lineCap = "round";
    for (let i = -3; i <= 3; i++) { c.save(); c.translate(0, 0.3); c.rotate(i * 0.17); shape(c, i % 2 ? "#c65a1d" : "#e07a2c", 0.03, () => { c.moveTo(-0.06, 0); c.quadraticCurveTo(-0.15, 0.55, 0, 0.72); c.quadraticCurveTo(0.15, 0.55, 0.06, 0); }); c.restore(); }
    for (const s of [-1, 1]) {
      c.save(); c.scale(s, 1); c.translate(0.16, -0.12);
      for (let i = 8; i >= 0; i--) { c.save(); c.rotate(-beat - 0.62 + i * 0.17); const l = 1.12 - Math.abs(i - 2) * 0.065; shape(c, cols[i], 0.03, () => { c.moveTo(0, -0.05); c.quadraticCurveTo(l * 0.6, -0.16, l, -0.02); c.quadraticCurveTo(l * 0.8, 0.12, 0, 0.08); }); c.strokeStyle = "#ffffff55"; c.lineWidth = 0.014; c.beginPath(); c.moveTo(0.35, -0.03); c.lineTo(l * 0.86, -0.02); c.stroke(); c.restore(); }
      for (let i = 0; i < 5; i++) { c.save(); c.rotate(-beat - 0.36 + i * 0.22); shape(c, ["#7fe0c4", "#46c9a8", "#c9772a", "#e59a3c", "#8a3aa0"][i], 0.024, () => { c.moveTo(0, -0.05); c.quadraticCurveTo(0.42, -0.14, 0.5, 0); c.quadraticCurveTo(0.4, 0.1, 0, 0.06); }); c.restore(); }
      c.restore();
    }
    shape(c, "#1a1440", 0.05, () => { c.moveTo(-0.27, -0.2); c.quadraticCurveTo(-0.38, 0.3, 0, 0.56); c.quadraticCurveTo(0.38, 0.3, 0.27, -0.2); c.closePath(); });
    c.strokeStyle = "#4450b8"; c.lineWidth = 0.022; for (let r = 0; r < 4; r++) for (let i = -2; i <= 2; i++) { const x = i * 0.09 + (r % 2) * 0.045 - 0.02, y = -0.02 + r * 0.12; c.beginPath(); c.arc(x, y, 0.04, 0.3, 2.8); c.stroke(); }
    shape(c, "#d9742a", 0.045, () => { c.moveTo(-0.22, -0.5); c.quadraticCurveTo(-0.34, -0.2, -0.26, -0.06); c.quadraticCurveTo(0, 0.1, 0.26, -0.06); c.quadraticCurveTo(0.34, -0.2, 0.22, -0.5); });
    shape(c, "#f2b13c", 0, () => { c.moveTo(-0.17, -0.34); c.quadraticCurveTo(0, -0.12, 0.17, -0.34); c.lineTo(0.2, -0.22); c.quadraticCurveTo(0, 0, -0.2, -0.22); });
    for (let i = -2; i <= 2; i++) { const a = i * 0.24 + (f % 2) * 0.05, x = Math.sin(a) * 0.5, y = -0.62 - Math.cos(a) * 0.42; c.strokeStyle = INK; c.lineWidth = 0.022; c.beginPath(); c.moveTo(i * 0.03, -0.72); c.quadraticCurveTo(x * 0.5, y + 0.2, x, y); c.stroke(); shape(c, i % 2 ? "#1fae9b" : "#2b63d6", 0.022, () => dot(c, x, y, 0.045, 0.07)); }
    shape(c, "#0f8f6d", 0.045, () => dot(c, 0, -0.56, 0.23, 0.25));
    shape(c, "#5fe0b0", 0, () => dot(c, -0.07, -0.7, 0.09, 0.05));
    for (const s of [-1, 1]) { shape(c, "#3fa9ff", 0.025, () => dot(c, s * 0.12, -0.57, 0.085, 0.075)); shape(c, "#fff", 0, () => dot(c, s * 0.11, -0.57, 0.048)); shape(c, INK, 0, () => dot(c, s * 0.1, -0.56, 0.03)); c.strokeStyle = INK; c.lineWidth = 0.045; c.beginPath(); c.moveTo(s * 0.05, -0.62); c.lineTo(s * 0.21, -0.7); c.stroke(); }
    shape(c, "#e8c48a", 0.035, () => { c.moveTo(-0.07, -0.5); c.quadraticCurveTo(0, -0.56, 0.07, -0.5); c.quadraticCurveTo(0.05, -0.36, 0, -0.29); c.quadraticCurveTo(-0.05, -0.36, -0.07, -0.5); });
  }

  A.surpriseArt = (done) => {
    const el = document.createElement("canvas"), c = el.getContext("2d"), bird = (Math.floor(Date.now() / 864e5) + plays++) % 2 === 1;
    el.id = "surprise"; el.setAttribute("aria-hidden", "true"); el.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:2147483000;touch-action:none";
    let W, H, k, over = false, start = 0;
    const size = () => { W = innerWidth; H = innerHeight; k = Math.min(devicePixelRatio || 1, 1.5); el.width = Math.round(W * k); el.height = Math.round(H * k); };
    const end = () => { if (over) return; over = true; removeEventListener("resize", size); removeEventListener("keydown", key, true); el.remove(); done(); };
    const key = (e) => { if (e.key === "Escape") { e.preventDefault(); end(); } };
    size(); addEventListener("resize", size); addEventListener("keydown", key, true); el.addEventListener("click", end); document.body.append(el);
    try { if (navigator.vibrate) navigator.vibrate([25, 420, 20, 1500, 120]); } catch { /* not every phone */ }

    A.surpriseDraw = (t) => {
      const f = Math.floor(t * 12), R = Math.hypot(W, H), far = Math.min(W, H * 0.62), cx = W / 2, hy = H * 0.47;
      c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, W, H);
      // 1. Ink cuts across: the app still shows between the strokes.
      if (t < 0.62) {
        c.fillStyle = INK;
        for (let i = 0; i < 9; i++) { const g = out(span(t, i * 0.035, i * 0.035 + 0.3)); if (!g) continue; const y = (i + 0.5) * H / 9, h = H / 9 * (0.25 + 0.95 * g), d = i % 2 ? 1 : -1, x = d > 0 ? 0 : W; c.beginPath(); c.moveTo(x, y - h * 0.62); c.lineTo(x + d * W * 1.25 * g, y - h * 0.1 + (rnd(i) - 0.5) * 20); c.lineTo(x + d * W * 1.12 * g, y + h * 0.12); c.lineTo(x, y + h * 0.62); c.fill(); }
        if (t < 0.42) return;
      }
      const hit = t - HIT, shake = hit > 0 ? 15 * Math.exp(-hit * 6) : t > 1 ? 3.5 * into(span(t, 1, HIT)) : 0;
      c.save(); c.translate((rnd(f * 3 + 1) - 0.5) * 2 * shake, (rnd(f * 3 + 2) - 0.5) * 2 * shake);
      c.fillStyle = INK; c.fillRect(-40, -40, W + 80, H + 80);
      // 2. The sun of the campus: turning rays, half rings, ray roads.
      const up = back(span(t, 0.42, 0.98)), sr = far * 0.5 * up, turn = t * 0.22 + (hit > 0 ? out(clamp(hit / 1.2)) * 0.5 : 0), rays = 18;
      c.save(); c.translate(cx, hy);
      c.save(); c.rotate(turn); const reach = R * out(span(t, 0.5, 1.05));
      for (let i = 0; i < rays; i++) { const a = i / rays * Math.PI * 2, w = Math.PI / rays * 0.98; c.fillStyle = hit > 0 ? (i % 2 ? "#f08a1c" : LAMP) : (i % 2 ? "#8e1d14" : "#b8281a"); c.beginPath(); c.moveTo(0, 0); c.lineTo(Math.cos(a - w) * reach, Math.sin(a - w) * reach); c.lineTo(Math.cos(a + w) * reach, Math.sin(a + w) * reach); c.fill(); }
      c.restore();
      if (up > 0) {
        const pulse = 1 + 0.05 * (f % 2);
        shape(c, hit > 0 ? RED : LAMP, 0, () => c.arc(0, 0, Math.max(0, sr * pulse), 0, 7));
        c.strokeStyle = hit > 0 ? "#ff7a3c" : "#e2591c"; c.lineCap = "round";
        for (let i = 1; i <= 4; i++) { const g = out(span(t, 0.62 + i * 0.07, 0.95 + i * 0.07)); c.lineWidth = far * 0.016; c.beginPath(); c.arc(0, 0, Math.max(0, sr * i / 4.6), Math.PI, Math.PI + Math.PI * g); c.stroke(); }
        for (let i = 0; i <= 6; i++) { const a = Math.PI + i * Math.PI / 6, g = out(span(t, 0.8, 1.15)); c.lineWidth = far * 0.011; c.beginPath(); c.moveTo(Math.cos(a) * sr * 0.22, Math.sin(a) * sr * 0.22); c.lineTo(Math.cos(a) * sr * (0.22 + 0.7 * g), Math.sin(a) * sr * (0.22 + 0.7 * g)); c.stroke(); }
      }
      c.restore();
      // 3. The middle road, then the charge.
      if (hit < 0) {
        const road = out(span(t, 0.85, 1.2));
        if (road) {
          shape(c, "#3a1710", 0, () => { c.moveTo(cx - 5, hy); c.lineTo(cx + 5, hy); c.lineTo(cx + W * 0.62 * road, H + 40); c.lineTo(cx - W * 0.62 * road, H + 40); });
          c.fillStyle = CREAM; for (let i = 0; i < 7; i++) { const u = Math.pow((i / 7 + t * 1.6) % 1, 2.4), v = Math.min(1.2, u * 1.35 + 0.03), y = hy + (H - hy) * u, y2 = hy + (H - hy) * v, w = 1 + 15 * u; c.beginPath(); c.moveTo(cx - w, y); c.lineTo(cx + w, y); c.lineTo(cx + w * 1.3, y2); c.lineTo(cx - w * 1.3, y2); c.fill(); }
        }
        const p = span(t, 0.95, HIT);
        if (p > 0) {
          const s = far * (0.035 + 0.3 * p * p + 1.5 * Math.pow(p, 7)), y = hy + (bird ? -far * 0.1 * Math.sin(p * 5) * (1 - p) : (H - hy) * 0.42 * p * p) - s * (bird ? 0 : 0.55);
          c.save(); c.globalAlpha = 0.5; shape(c, INK, 0, () => dot(c, cx, y + s * (bird ? 2 : 1), s * 0.95, s * 0.12)); c.restore();
          c.save(); c.translate(cx + Math.sin(t * 9) * far * 0.06 * (1 - p), y); c.rotate(Math.sin(t * 9 + 1) * 0.09 * (1 - p * 0.6)); c.scale(s, s); (bird ? monal : tuk)(c, f); c.restore();
        }
        // speed lines, from the edges inward
        const q = span(t, 1.1, HIT); if (q) { c.fillStyle = CREAM; for (let i = 0; i < 34; i++) { const a = rnd(i + f * 31) * Math.PI * 2, r0 = R * (0.56 - 0.34 * q * rnd(i + f * 7 + 90)), w = 0.006 + 0.022 * q * rnd(i + 5); c.beginPath(); c.moveTo(cx + Math.cos(a) * r0, hy + Math.sin(a) * r0); c.lineTo(cx + Math.cos(a - w) * R, hy + Math.sin(a - w) * R); c.lineTo(cx + Math.cos(a + w) * R, hy + Math.sin(a + w) * R); c.fill(); } }
      } else {
        // 4. It breaks through: a shock ring, flowers everywhere, the name.
        const ring = out(clamp(hit / 0.7)); c.lineWidth = Math.max(0.1, far * 0.12 * (1 - ring)); c.strokeStyle = CREAM; c.beginPath(); c.arc(cx, hy, R * 0.8 * ring + 1, 0, 7); c.stroke();
        for (let i = 0; i < 70; i++) {
          const a = rnd(i) * Math.PI * 2, v = (0.35 + rnd(i + 200) * 0.95) * R * 0.62, d = 1 - Math.exp(-hit * 2.6), x = cx + Math.cos(a) * v * d, y = hy + Math.sin(a) * v * d + hit * hit * H * 0.09, s = far * (0.032 + 0.05 * rnd(i + 50));
          c.save(); c.translate(x, y); c.rotate(rnd(i + 9) * 6 + hit * (rnd(i + 3) - 0.5) * 9); c.scale(1, 0.55 + 0.45 * Math.sin(hit * 7 + i)); c.lineJoin = "round";
          if (i % 3) shape(c, INK, 0, () => dot(c, 0, 0, s * 0.42)), shape(c, i % 3 === 1 ? "#e0204a" : "#fff3dc", s * 0.07, () => { for (let n = 0; n < 5; n++) { const b = n * 1.2566; c.moveTo(0, 0); c.ellipse(Math.cos(b) * s * 0.6, Math.sin(b) * s * 0.6, s * 0.55, s * 0.36, b, 0, 7); } });
          else shape(c, "#ff5a7a", s * 0.09, () => { c.moveTo(-s, 0); c.quadraticCurveTo(0, -s, s, 0); c.quadraticCurveTo(0, s * 0.7, -s, 0); });
          c.restore();
        }
        const lines = W > H * 1.1 ? ["PANTNAGAR"] : ["PANT", "NAGAR"]; let n = 0;
        c.textAlign = "center"; c.textBaseline = "middle"; c.lineJoin = "round";
        c.font = "800 100px Anek, system-ui, sans-serif"; const fs = Math.min(H * 0.24, (W * 0.88) / Math.max(...lines.map((l) => c.measureText(l).width)) * 100);
        c.font = `800 ${fs}px Anek, system-ui, sans-serif`;
        lines.forEach((l, li) => { const total = c.measureText(l).width; let x = cx - total / 2; for (const ch of l) { const w = c.measureText(ch).width, g = span(hit, 0.06 + n * 0.045, 0.24 + n * 0.045); if (g > 0) { c.save(); c.translate(x + w / 2, hy + (li - (lines.length - 1) / 2) * fs * 0.88); c.rotate((rnd(n + 40) - 0.5) * 0.14 + (f % 2 ? 0.008 : -0.008)); const z = 1 + 2.4 * (1 - out(g)); c.scale(z, z); c.globalAlpha = clamp(g * 3); c.strokeStyle = INK; c.lineWidth = fs * 0.2; c.strokeText(ch, 0, fs * 0.05); c.fillStyle = n % 2 ? CREAM : "#fff"; c.fillText(ch, 0, 0); c.restore(); } x += w; n++; } });
        const g = out(span(hit, 0.95, 1.25)); if (g) { const say = A.surpriseLast && A.surpriseLast() ? "That was the last one" : "Come back tomorrow", h = Math.min(56, W * 0.135); c.font = `700 ${h * 0.5}px Anek, system-ui, sans-serif`; const w = c.measureText(say).width + h * 1.1, y = hy + (lines.length / 2 + 0.12) * fs * 0.88 + h * 0.7; c.save(); c.globalAlpha = g; c.translate(cx, y + (1 - g) * 26); c.rotate(-0.025); shape(c, INK, 0, () => box(c, -w / 2, -h / 2, w, h, h / 2)); c.fillStyle = LAMP; c.fillText(say, 0, h * 0.04); c.restore(); }
        if (hit < 0.16) { c.fillStyle = `rgba(255,243,220,${0.95 * (1 - hit / 0.16)})`; c.fillRect(-40, -40, W + 80, H + 80); }
      }
      c.restore();
      // 5. A hole opens and the app is back.
      const o = into(span(t, LEN - 0.55, LEN)); if (o) { c.save(); c.globalCompositeOperation = "destination-out"; shape(c, "#000", 0, () => c.arc(cx, hy, o * R, 0, 7)); c.restore(); c.strokeStyle = INK; c.lineWidth = far * 0.05 * (1 - o); c.beginPath(); c.arc(cx, hy, o * R, 0, 7); c.stroke(); }
    };
    const frame = (now) => { if (over) return; if (!start) start = now; const t = (now - start) / 1000; if (t >= LEN) return end(); try { A.surpriseDraw(t); } catch { return end(); } requestAnimationFrame(frame); };
    if (!A.surpriseHold) requestAnimationFrame(frame);
    setTimeout(end, LEN * 1000 + 2500);   // whatever happens, the app comes back
  };
})();
