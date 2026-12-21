/* Tuk-tuk radar: the map side of it inside the 3D twin (campus/js/campus.js).
   A "map" for uiOverlay.js is: { geo, kind, project, focus, setPadding, onTap, userMoved, setActive, isShown }.
   lightMap.js offers the same methods on a plain 2D canvas. */
(() => {
  "use strict";
  const TT = (window.TukTuk = window.TukTuk || {});
  TT.createTwinMap = (C) => {
    const P = C.plan, geo = TT.createGeo(window.CAMPUS), v = new THREE.Vector3(), canvas = P.canvas;
    let pad = [0, 0], tapFn = null, panelWas = false, userMoved = false;
    const hooks = { on: false, tap(e) { const h = P.groundHit(e.clientX, e.clientY); if (h && tapFn) tapFn(h.x, h.z); } };
    C.radar.setHooks(hooks);
    canvas.addEventListener("pointermove", (e) => { if (hooks.on && e.buttons) userMoved = true; });
    return {
      geo, kind: "twin",
      // Screen position of a ground point, or null when it is outside the view.
      project(x, z) {
        v.set(x, C.H(x, z) + 1.5, z).project(C.camera);
        if (v.z > 1 || Math.abs(v.x) > 1.3 || Math.abs(v.y) > 1.3) return null;
        return [((v.x + 1) / 2) * canvas.clientWidth, ((1 - v.y) / 2) * canvas.clientHeight];
      },
      focus({ x, z, dist }) {
        const d = dist || P.goal.dist, mPerPx = (2 * d * Math.tan((25 * Math.PI) / 180)) / Math.max(1, canvas.clientHeight), off = ((pad[1] - pad[0]) / 2) * mPerPx;
        const th = P.goal.theta;
        userMoved = false;
        P.flyTo({ tx: x + Math.sin(th) * off, tz: z + Math.cos(th) * off, dist: d });
      },
      setPadding(top, bottom) { pad = [top, bottom]; },
      onTap(fn) { tapFn = fn; },
      userMoved: () => userMoved,
      setActive(on) {
        if (on === hooks.on) return;
        if (on) {
          if (P.mode() !== "aerial") P.setMode("aerial");
          panelWas = !document.getElementById("panel").classList.contains("closed");
          P.setPanel(false);
          document.getElementById("info").hidden = true;
          P.flyTo({ theta: 0, phi: 0.5 });
        } else if (panelWas && innerWidth > 700 && P.mode() === "aerial") P.setPanel(true);
        hooks.on = on;
        document.body.classList.toggle("tuktuk", on);
      },
      // Street view or planning was opened over the radar.
      isShown: () => P.mode() === "aerial",
    };
  };

  function boot() {
    const C = window.__campus, btn = document.getElementById("mode-tuktuk");
    let ui = null;
    const want = () => TT.parseHash(location.hash);
    function open(h) {
      if (!ui) ui = TT.createUI({ map: TT.createTwinMap(C), configUrl: "tuktuk/config.json", onClose: () => { btn.setAttribute("aria-pressed", "false"); document.getElementById("mode-aerial").setAttribute("aria-pressed", C.plan.mode() === "aerial"); } });
      btn.setAttribute("aria-pressed", "true");
      ui.open(h.role, h);
      document.getElementById("mode-aerial").setAttribute("aria-pressed", "false");
    }
    btn.addEventListener("click", () => open({ role: "student" }));
    document.getElementById("mode-aerial").addEventListener("click", () => { if (ui) ui.close(); });
    addEventListener("hashchange", () => { const h = want(); if (h) open(h); });
    const h = want();
    if (h) open(h);
  }
  if (document.getElementById("mode-tuktuk")) { if (window.__campus) boot(); else addEventListener("campus:ready", boot, { once: true }); }
})();
