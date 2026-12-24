/* What happens under a finger: a ring of Aipan petals opens where you tap, and the next screen opens out of that spot.
   Nothing here runs for people who asked their phone for less motion, and nothing waits for it. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), calm = matchMedia("(prefers-reduced-motion: reduce)"), root = document.documentElement;
  const COLORS = ["#ffc83d", "#f03a55", "#ffffff", "#ff7d3b"];
  A.fx = { x: innerWidth / 2, y: innerHeight / 2 };
  const burst = (x, y) => {
    const el = document.createElement("div"); el.className = "burst"; el.setAttribute("aria-hidden", "true"); el.style.cssText = `left:${x}px;top:${y}px`;
    el.innerHTML = "<u></u>" + Array.from({ length: 10 }, (_, i) => `<i style="--a:${i * 36}deg;--c:${COLORS[i % 4]}"></i>`).join("");
    document.body.append(el); setTimeout(() => el.remove(), 720);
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
