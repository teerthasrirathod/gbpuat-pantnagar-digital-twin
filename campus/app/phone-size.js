// Chrome's "Desktop site" setting draws a phone page 980 px wide, so everything becomes tiny with empty sides.
// This finds that case and sets --z, how much to enlarge. On every other screen --z is 1. Shared with the tuk-tuk page.
(() => {
  const d = document.documentElement;
  const fit = () => {
    const w = window.innerWidth, h = window.innerHeight, side = Math.min(screen.width, screen.height);
    const finger = navigator.maxTouchPoints > 0 && matchMedia("(pointer: coarse)").matches;
    let want = w;
    if (finger && w >= 700 && h > w * 1.4) want = side > 250 && side < w * 0.7 ? side : w <= 1100 && h > w * 1.6 ? 400 : w;
    d.style.setProperty("--z", (w / want).toFixed(3));
    window.PHONE_AS_DESKTOP = want < w;
  };
  fit();
  addEventListener("resize", fit);
})();
