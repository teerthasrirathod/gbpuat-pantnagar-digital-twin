// Chrome's "Desktop site" setting draws a phone page 980 px wide, so everything becomes tiny with empty sides.
// This finds that case and sets --z, how much to enlarge. Shared with the tuk-tuk page. The page's own data-size makes text and
// buttons the size that phone apps use (about 15 px text); "Bigger text" under Everything else sets it back to the large size.
(() => {
  const d = document.documentElement;
  const fit = () => {
    const w = window.innerWidth, h = window.innerHeight, side = Math.min(screen.width, screen.height);
    const finger = navigator.maxTouchPoints > 0 && matchMedia("(pointer: coarse)").matches;
    let want = w;
    if (finger && w >= 700 && h > w * 1.4) want = side > 250 && side < w * 0.7 ? side : w <= 1100 && h > w * 1.6 ? 400 : w;
    let big = false; try { big = localStorage.getItem("pantnagar-big") === "1"; } catch { /* private mode */ }
    d.style.setProperty("--z", ((w / want) * (big ? 1 : +d.dataset.size || 1)).toFixed(3));
    window.PHONE_AS_DESKTOP = want < w;
    d.classList.toggle("phone", want < w);
  };
  fit();
  window.fitPhone = fit;
  addEventListener("resize", fit);
  // An app does not zoom when two fingers or a double tap land on it. Maps handle their own zoom.
  for (const n of ["gesturestart", "gesturechange"]) addEventListener(n, (e) => e.preventDefault(), { passive: false });
  addEventListener("touchmove", (e) => { if (e.touches.length > 1 && e.cancelable && !e.target.closest("canvas, .tt, #map, #pick")) e.preventDefault(); }, { passive: false });
})();
