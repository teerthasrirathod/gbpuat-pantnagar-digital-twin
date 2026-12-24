/* What happens under a finger: one stroke of a brush closes into a ring, and the next screen comes in like mist over a valley.
   Everything moves in held drawings, about twelve a second, the way hand-drawn animation does.
   Nothing here runs for people who asked their phone for less motion, and nothing waits for it. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), calm = matchMedia("(prefers-reduced-motion: reduce)"), root = document.documentElement;
  A.fx = { x: innerWidth / 2, y: innerHeight / 2 };
  const burst = (x, y) => {
    const el = document.createElement("div"); el.className = "burst"; el.setAttribute("aria-hidden", "true"); el.style.cssText = `left:${x}px;top:${y}px`;
    const turn = Math.round(Math.random() * 11) * 30;
    el.innerHTML = `<svg viewBox="-60 -60 120 120" style="transform:rotate(${turn}deg)"><path class="wet" d="M-8-37A38 38 0 1 1-30-23"/><path class="dry" d="M-5-41A41.5 41.5 0 1 1-33-25"/><path class="dry two" d="M-9-33A34 34 0 1 1-28-19"/><g class="fleck"><path d="M46-18l7-4M50 4l8 1M38 30l6 6M-40 26l-6 5"/></g></svg>`;
    document.body.append(el); setTimeout(() => el.remove(), 640);
  };
  addEventListener("pointerdown", (e) => { A.fx.x = e.clientX; A.fx.y = e.clientY; }, { capture: true, passive: true });
  addEventListener("click", (e) => {
    const t = e.target.closest && e.target.closest(".app, .btn.main, .who button, #dock a, .kinds button, .film, .next"); if (!t || calm.matches) return;
    let { x, y } = A.fx; if (!e.detail) { const r = t.getBoundingClientRect(); x = A.fx.x = r.left + r.width / 2; y = A.fx.y = r.top + r.height / 2; } // opened from the keyboard
    burst(x, y); if (navigator.vibrate) try { navigator.vibrate(8); } catch { /* not allowed */ }
  }, true);
  // Before a screen changes: where the opening starts, and how far it must reach.
  A.fx.aim = () => { const { x, y } = A.fx; root.style.setProperty("--fx", x + "px"); root.style.setProperty("--fy", y + "px"); root.style.setProperty("--fr", Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + "px"); };
})();
