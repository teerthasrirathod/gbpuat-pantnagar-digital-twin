/* Tuk-tuk radar: a plain 2D campus map on a canvas, for phones where the 3D twin is slow. Same data as the twin
   (campus-core.js is cut from campus-data.js by tools/tuktuk_site.mjs) and the same methods as twinLayer.js. */
(() => {
  "use strict";
  const TT = (window.TukTuk = window.TukTuk || {});
  TT.createLightMap = (canvas, D) => {
    const geo = TT.createGeo(D), ctx = canvas.getContext("2d");
    const dark = matchMedia("(prefers-color-scheme: dark)");
    const LIGHT = { land: "#e9edf6", green: "#d3e8d8", water: "#b4d2f2", bld: "#cfd4e4", hostel: "#dccbf0", academic: "#ffdca0", case: "#bcc3d8", road: "#ffffff", big: "#ffd873", track: "#d6dbe9", ink: "#1c1f40", halo: "rgba(255,255,255,.9)" };
    const DARK = { land: "#0d1029", green: "#12283a", water: "#173a68", bld: "#232850", hostel: "#43306e", academic: "#574226", case: "#070919", road: "#454b7c", big: "#a27a2c", track: "#282d55", ink: "#e6e8ff", halo: "rgba(10,12,31,.92)" };
    const cam = { x: -350, z: -250, s: 0.32 }, goal = { ...cam }; // s: pixels per metre
    let pad = [0, 0], tapFn = null, dirty = true, userMoved = false, w = 0, h = 0, dpr = 1;
    const MIN = 0.03, MAX = 4;

    // Shapes are grouped in 400 m tiles as Path2D, so only what is on screen is drawn.
    const TILE = 400, tiles = new Map();
    const tile = (x, z) => { const k = Math.floor(x / TILE) + "," + Math.floor(z / TILE); if (!tiles.has(k)) tiles.set(k, { x0: Infinity, z0: Infinity, x1: -Infinity, z1: -Infinity, p: {} }); return tiles.get(k); };
    const add = (layer, f, close) => {
      const t = tile(f[0], f[1]), p = t.p[layer] || (t.p[layer] = new Path2D());
      for (let i = 0; i < f.length; i += 2) { const x = f[i], z = f[i + 1]; i ? p.lineTo(x, z) : p.moveTo(x, z); t.x0 = Math.min(t.x0, x); t.x1 = Math.max(t.x1, x); t.z0 = Math.min(t.z0, z); t.z1 = Math.max(t.z1, z); }
      if (close) p.closePath();
    };
    for (const a of D.areas) if (/grass|park|stadium|pitch|orchard|forest|wood/.test(a.k)) add("green", a.r[0], true);
    for (const a of D.water.areas) add("water", a.r[0], true);
    for (const b of D.buildings) add(b.t === "hostel" ? "hostel" : b.t === "academic" ? "academic" : "bld", b.r[0], true);
    const BIG = new Set(["trunk", "primary", "secondary", "tertiary", "trunk_link", "secondary_link"]), SMALL = new Set(["track", "path", "footway"]);
    for (const r of D.roads) add(BIG.has(r.c) ? "big" : SMALL.has(r.c) ? "track" : "road", r.p, false);

    // The plain buildings come in a second file, asked for once the map is up and the phone has nothing better to do.
    if (D.more) {
      window.CAMPUS_BLOCKS = (list) => { for (const f of list) { for (let i = 2; i < f.length; i++) f[i] += f[i - 2]; add("bld", f, true); } dirty = true; };
      const get = () => { const s = document.createElement("script"); s.src = D.more; s.async = true; document.head.append(s); };
      setTimeout(() => ("requestIdleCallback" in window ? requestIdleCallback(get, { timeout: 4000 }) : get()), 1200);
    }

    const popular = new Map(geo.popular.map((p) => [p.name, p.label]));
    const labels = geo.places.map((p) => ({ ...p, name: popular.get(p.name) || p.name, pr: popular.has(p.name) ? 0 : p.kind === "hostel" ? 1 : p.kind === "academic" ? 2 : 3 })).sort((a, b) => a.pr - b.pr);

    function draw() {
      const C = dark.matches ? DARK : LIGHT, s = cam.s;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = C.land; ctx.fillRect(0, 0, canvas.width, canvas.height);
      const x0 = cam.x - w / 2 / s, x1 = cam.x + w / 2 / s, z0 = cam.z - h / 2 / s, z1 = cam.z + h / 2 / s;
      const vis = [...tiles.values()].filter((t) => t.x1 > x0 && t.x0 < x1 && t.z1 > z0 && t.z0 < z1);
      ctx.setTransform(s * dpr, 0, 0, s * dpr, (w / 2 - cam.x * s) * dpr, (h / 2 - cam.z * s) * dpr);
      const fill = (l, c) => { ctx.fillStyle = c; for (const t of vis) if (t.p[l]) ctx.fill(t.p[l]); };
      const line = (l, c, px, m) => { ctx.strokeStyle = c; ctx.lineWidth = Math.max(px / s, m); for (const t of vis) if (t.p[l]) ctx.stroke(t.p[l]); };
      ctx.lineJoin = ctx.lineCap = "round";
      fill("green", C.green); fill("water", C.water);
      if (s > 0.12) line("track", C.track, 1, 2.5);
      line("road", C.case, 2.6, 7); line("big", C.case, 4.4, 11);
      line("road", C.road, 1.6, 5.4); line("big", C.big, 3, 9);
      if (s > 0.1) fill("bld", C.bld);
      fill("hostel", C.hostel); fill("academic", C.academic);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.font = "600 12px system-ui, -apple-system, Roboto, 'Noto Sans', sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle";
      ctx.lineWidth = 3.5; ctx.strokeStyle = C.halo; ctx.fillStyle = C.ink;
      const used = [];
      for (const l of labels) {
        if (l.pr && s < [0, 0.2, 0.25, 0.5][l.pr]) continue;
        const [sx, sy] = [(l.x - cam.x) * s + w / 2, (l.z - cam.z) * s + h / 2];
        if (sx < -60 || sx > w + 60 || sy < 0 || sy > h) continue;
        const name = l.name.length > 26 ? l.name.slice(0, 25).trim() + "…" : l.name;
        l.w = l.w || ctx.measureText(name).width;
        const b = [sx - l.w / 2 - 5, sy - 9, sx + l.w / 2 + 5, sy + 9];
        if (used.some((o) => b[0] < o[2] && b[2] > o[0] && b[1] < o[3] && b[3] > o[1])) continue;
        used.push(b);
        ctx.strokeText(name, sx, sy); ctx.fillText(name, sx, sy);
      }
    }
    function size() {
      w = canvas.clientWidth; h = canvas.clientHeight; dpr = Math.min(2, devicePixelRatio || 1);
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); dirty = true;
    }
    addEventListener("resize", size); dark.addEventListener("change", () => { dirty = true; }); size();
    const still = matchMedia("(prefers-reduced-motion: reduce)");
    (function frame() {
      let d = 0;
      for (const k of ["x", "z", "s"]) { const g = goal[k] - cam[k]; cam[k] += still.matches ? g : g * 0.22; d += Math.abs(g) * (k === "s" ? 500 : cam.s); }
      if (d < 0.05) Object.assign(cam, goal);
      if (d > 0.05 || dirty) { dirty = false; draw(); }
      requestAnimationFrame(frame);
    })();

    // One finger or the mouse drags, two fingers zoom about the point between them, the wheel zooms at the cursor.
    const pts = new Map();
    let moved = 0;
    const jump = () => { Object.assign(cam, goal); dirty = true; };
    const limit = () => { goal.s = Math.max(MIN, Math.min(MAX, goal.s)); const b = D.meta.bounds; goal.x = Math.max(b[0], Math.min(b[2], goal.x)); goal.z = Math.max(b[1], Math.min(b[3], goal.z)); };
    const zoomAt = (px, py, f) => { const x = goal.x + (px - w / 2) / goal.s, z = goal.z + (py - h / 2) / goal.s; goal.s = Math.max(MIN, Math.min(MAX, goal.s * f)); goal.x = x - (px - w / 2) / goal.s; goal.z = z - (py - h / 2) / goal.s; limit(); };
    canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); if (!pts.size) moved = 0; pts.set(e.pointerId, [e.clientX, e.clientY]); });
    canvas.addEventListener("pointermove", (e) => {
      const p = pts.get(e.pointerId);
      if (!p) return;
      const before = [...pts.values()].map((q) => [...q]);
      p[0] = e.clientX; p[1] = e.clientY;
      const now = [...pts.values()], mid = (a) => [(a[0][0] + a[a.length - 1][0]) / 2, (a[0][1] + a[a.length - 1][1]) / 2], m0 = mid(before), m1 = mid(now);
      goal.x -= (m1[0] - m0[0]) / goal.s; goal.z -= (m1[1] - m0[1]) / goal.s;
      if (now.length === 2) { const dist = (a) => Math.hypot(a[0][0] - a[1][0], a[0][1] - a[1][1]); zoomAt(m1[0], m1[1], dist(now) / Math.max(1, dist(before))); moved = 99; }
      moved += Math.hypot(m1[0] - m0[0], m1[1] - m0[1]);
      if (moved > 6) userMoved = true;
      limit(); jump();
    });
    const up = (e) => {
      if (!pts.delete(e.pointerId)) return;
      if (e.type === "pointerup" && moved < 6 && tapFn) tapFn(cam.x + (e.clientX - w / 2) / cam.s, cam.z + (e.clientY - h / 2) / cam.s);
    };
    canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", up);
    canvas.addEventListener("wheel", (e) => { e.preventDefault(); userMoved = true; zoomAt(e.clientX, e.clientY, Math.exp(-Math.sign(e.deltaY) * 0.22)); }, { passive: false });

    return {
      geo, kind: "light", cam,
      project(x, z) { const sx = (x - cam.x) * cam.s + w / 2, sy = (z - cam.z) * cam.s + h / 2; return sx < -60 || sx > w + 60 || sy < -60 || sy > h + 60 ? null : [sx, sy]; },
      // `dist` is a camera distance in the 3D twin; here it becomes the matching scale.
      focus({ x, z, dist }) { if (dist) goal.s = Math.max(MIN, Math.min(MAX, h / (0.93 * dist))); goal.x = x; goal.z = z + (pad[1] - pad[0]) / 2 / goal.s; userMoved = false; },
      setPadding(top, bottom) { pad = [top, bottom]; },
      onTap(fn) { tapFn = fn; },
      userMoved: () => userMoved,
      setActive() {},
      isShown: () => true,
    };
  };
})();
