/* GBPUAT Campus - simple map. When the browser cannot draw 3D (WebGL turned off, blocked for the graphics chip,
   or not supported), campus.js calls window.__map2d.start(...) instead of building the 3D scene, so the page
   still opens: a flat satellite map with every building coloured by type, roads, water, place names, search and
   a card for any building. Add #flat to the address to open it on purpose. */
(function () {
  "use strict";
  window.__map2d = { start };

  const CSS = `
    body.no3d > *:not(#m2) { display: none !important; }
    #m2 { position: fixed; inset: 0; font: 15px/1.45 var(--font-ui); color: var(--ink); }
    #m2 canvas { position: absolute; inset: 0; width: 100%; height: 100%; touch-action: none; cursor: grab; background: #d9ddd0; }
    #m2 canvas.drag { cursor: grabbing; }
    #m2 .card { background: var(--chrome); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px); border-radius: var(--r-lg); box-shadow: var(--shadow); }
    #m2 .top { position: absolute; left: 12px; top: calc(12px + env(safe-area-inset-top, 0px)); width: min(380px, calc(100vw - 24px)); padding: 12px; display: grid; gap: 10px; }
    #m2 .brand { display: flex; gap: 10px; align-items: center; }
    #m2 .brand .mark { flex: none; width: 34px; height: 34px; border-radius: 9px; display: grid; place-items: center; background: var(--accent); color: var(--accent-ink); }
    #m2 .brand b { display: block; font: 650 16px/1.2 var(--font-display); }
    #m2 .brand small { color: var(--ink-3); font-size: 13px; }
    #m2 .notice { display: flex; gap: 8px; align-items: center; justify-content: space-between; padding: 8px 10px; border-radius: var(--r-md); background: var(--warn-soft); color: var(--ink-2); font-size: 13.5px; }
    #m2 button { font: inherit; color: inherit; cursor: pointer; }
    #m2 .link { border: 0; background: none; color: var(--link); padding: 6px 2px; font-weight: 600; white-space: nowrap; min-height: 36px; }
    #m2 .search { position: relative; padding: 0; }
    #m2 .search input { width: 100%; min-height: 46px; padding: 10px 14px; font: inherit; font-size: 16px; border: 1px solid var(--line); border-radius: var(--r-md); background: var(--field); color: var(--ink); outline: none; }
    #m2 .search input:focus { border-color: var(--accent); background: var(--chrome-solid); }
    #m2 ul { list-style: none; margin: 0; padding: 0; max-height: 46vh; overflow: auto; }
    #m2 li button { width: 100%; text-align: left; border: 0; background: none; padding: 10px; border-radius: var(--r-sm); min-height: 46px; display: grid; }
    #m2 li button:hover, #m2 li button:focus-visible { background: var(--field-hover); outline: none; }
    #m2 li small { color: var(--ink-3); }
    #m2 .zoom { position: absolute; right: 12px; bottom: calc(24px + env(safe-area-inset-bottom, 0px)); display: grid; gap: 8px; }
    #m2 .zoom button { width: 52px; height: 52px; border: 0; border-radius: var(--r-md); background: var(--chrome); box-shadow: var(--shadow); font-size: 26px; line-height: 1; display: grid; place-items: center; }
    #m2 .zoom button.txt { font-size: 12px; font-weight: 600; }
    #m2 .info { position: absolute; right: 12px; top: calc(12px + env(safe-area-inset-top, 0px)); width: min(360px, calc(100vw - 24px)); max-height: calc(100% - 40px); overflow: auto; padding: 16px; }
    #m2 .info h2 { font: 650 18px/1.25 var(--font-display); margin: 0 40px 2px 0; }
    #m2 .info .sub { color: var(--ink-3); font-size: 13.5px; margin-bottom: 10px; }
    #m2 .x { position: absolute; right: 8px; top: 8px; width: 40px; height: 40px; border: 0; border-radius: var(--r-sm); background: transparent; font-size: 22px; }
    #m2 .x:hover { background: var(--field-hover); }
    #m2 table { width: 100%; border-collapse: collapse; font-size: 14px; }
    #m2 td { padding: 5px 0; border-bottom: 1px solid var(--line); vertical-align: top; }
    #m2 td:first-child { color: var(--ink-3); padding-right: 12px; }
    #m2 .acts { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 12px; }
    #m2 .acts a, #m2 .btn { display: inline-flex; align-items: center; min-height: 42px; padding: 0 14px; border-radius: var(--r-md); background: var(--field); color: var(--ink); text-decoration: none; font-weight: 600; font-size: 14px; border: 0; }
    #m2 .btn.primary { background: var(--accent); color: var(--accent-ink); }
    #m2 .help ol { margin: 8px 0 12px; padding-left: 20px; }
    #m2 .help li { margin-bottom: 6px; }
    #m2 .key { display: grid; grid-template-columns: 1fr 1fr; gap: 4px 12px; font-size: 13px; margin-top: 4px; }
    #m2 .key span { display: flex; gap: 6px; align-items: center; }
    #m2 .key i { width: 12px; height: 12px; border-radius: 3px; flex: none; }
    #m2 .scale { position: absolute; left: 12px; bottom: calc(14px + env(safe-area-inset-bottom, 0px)); font-size: 12px; color: #fff; text-shadow: 0 1px 2px #000; display: grid; gap: 2px; }
    #m2 .scale i { display: block; height: 5px; border: 2px solid #fff; border-top: 0; box-shadow: 0 1px 2px rgba(0,0,0,0.6); }
    #m2 .credit { position: absolute; left: 50%; transform: translateX(-50%); bottom: 4px; font-size: 10.5px; color: #fff; text-shadow: 0 1px 2px #000; white-space: nowrap; max-width: 70vw; overflow: hidden; text-overflow: ellipsis; }
    @media (max-width: 720px) {
      #m2 .info { left: 12px; right: 12px; top: auto; bottom: calc(12px + env(safe-area-inset-bottom, 0px)); width: auto; max-height: 55vh; }
      #m2.sheet .zoom, #m2.sheet .scale { display: none; }
    }`;

  const HS = { tagged: "Height from OpenStreetMap", measured: "Height measured (Google 2.5D)", estimated: "Height estimated from size", detected: "Height measured (Google 2.5D)" };
  const TS = { tag: "Type from OpenStreetMap", name: "Type from its name", place: "Type from a place inside", context: "Type from land use", shape: "Type not confirmed" };
  const SRC = ["OpenStreetMap", "Google Open Buildings", "Microsoft ML Buildings", "Google 2.5D presence raster"];
  const ROAD_W = { motorway: 12, trunk: 11, primary: 10, secondary: 8, tertiary: 7, unclassified: 5, residential: 5, living_street: 4, service: 4, track: 3, path: 1.5, footway: 1.5, cycleway: 1.5, steps: 1.5, pedestrian: 3 };
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const css = (h) => "#" + h.toString(16).padStart(6, "0");

  function start(o) {
    const { D, IMG, TYPE_COLOUR, TYPE_LABEL, shownType, unproj, fmt, reason } = o;
    console.info("[map2d] opening the simple map:", reason);
    const st = document.createElement("style");
    st.textContent = CSS;
    document.head.appendChild(st);
    document.body.classList.add("no3d");
    const root = document.createElement("div");
    root.id = "m2";
    const forced = reason === "asked";
    root.innerHTML = `
      <canvas aria-label="Map of the GBPUAT campus"></canvas>
      <div class="top card">
        <div class="brand"><div class="mark"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 21h18M5 21V10l7-5 7 5v11M9 21v-6h6v6"/></svg></div>
          <div><b>GBPUAT Campus</b><small>Pantnagar · simple map</small></div></div>
        <div class="notice"><span>${forced ? "You opened the simple map." : "3D is switched off in this browser, so this is the simple map."}</span><button class="link" data-a="why">${forced ? "Open 3D" : "Turn on 3D"}</button></div>
        <div class="search"><input type="search" placeholder="Search a building, road or place" aria-label="Search a building, road or place" autocomplete="off"><ul role="listbox"></ul></div>
      </div>
      <div class="zoom"><button data-a="in" aria-label="Zoom in">+</button><button data-a="out" aria-label="Zoom out">−</button><button class="txt" data-a="home" aria-label="Show the whole campus">All</button><button class="txt" data-a="key" aria-label="What the colours mean">Key</button></div>
      <div class="info card" hidden></div>
      <div class="scale"></div>
      <div class="credit">© OpenStreetMap contributors · Overture Maps · Google Open Buildings · Copernicus Sentinel-2 · Meta/WRI · Census 2011 (Bharat Maps)</div>`;
    document.body.appendChild(root);
    const cv = root.querySelector("canvas"), ctx = cv.getContext("2d");
    const info = root.querySelector(".info"), input = root.querySelector("input"), list = root.querySelector("ul"), scaleEl = root.querySelector(".scale");

    // ---- data in world metres (x east, z south), grouped into one path per colour so a frame is a few dozen calls
    const blds = D.buildings.map((b) => {
      let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
      for (const r of b.r) for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); }
      return { b, x0, z0, x1, z1, cx: (x0 + x1) / 2, cz: (z0 + z1) / 2 };
    });
    const ringPath = (p, flat, close) => { p.moveTo(flat[0], flat[1]); for (let i = 2; i < flat.length; i += 2) p.lineTo(flat[i], flat[i + 1]); if (close) p.closePath(); };
    const byColour = new Map();
    for (const e of blds) {
      const k = shownType(e.b);
      if (!byColour.has(k)) byColour.set(k, new Path2D());
      for (const r of e.b.r) ringPath(byColour.get(k), r, true);
    }
    const roadPaths = new Map();
    for (const r of D.roads) {
      const w = ROAD_W[r.c] || 4;
      if (!roadPaths.has(w)) roadPaths.set(w, new Path2D());
      ringPath(roadPaths.get(w), r.p, false);
    }
    const waterFill = new Path2D(), waterLine = new Path2D();
    for (const a of D.water.areas) for (const r of a.r) ringPath(waterFill, r, true);
    for (const l of D.water.lines) ringPath(waterLine, l.p, false);
    const runway = new Path2D();
    for (const l of D.lines) if (/runway|taxiway/.test(l.k)) ringPath(runway, l.p, false);
    const places = D.pois.filter((p) => p.n);

    // ---- satellite base
    const SG = IMG.satGrid, sat = new Image();
    sat.onload = () => { dirty = true; };
    sat.src = IMG.sat;

    // ---- view
    let W = 0, H = 0, DPR = 1, cx = 0, cz = 0, sc = 0.2, dirty = true, sel = null;
    const uni = D.areas.find((a) => a.k === "amenity:university");
    const fit = (x0, z0, x1, z1) => {
      const top = W < 720 ? root.querySelector(".top").getBoundingClientRect().bottom : 0;
      sc = Math.min(W / (x1 - x0), (H - top) / (z1 - z0)) * 0.9;
      cx = (x0 + x1) / 2; cz = (z0 + z1) / 2 - top / 2 / sc;
      dirty = true;
    };
    const home = () => {
      if (uni) { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const r of uni.r) for (let i = 0; i < r.length; i += 2) { x0 = Math.min(x0, r[i]); x1 = Math.max(x1, r[i]); z0 = Math.min(z0, r[i + 1]); z1 = Math.max(z1, r[i + 1]); } fit(x0, z0, x1, z1); }
      else { const B = D.meta.bounds; fit(B[0], B[1], B[2], B[3]); }
    };
    const resize = () => {
      DPR = Math.min(2, window.devicePixelRatio || 1);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = Math.round(W * DPR); cv.height = Math.round(H * DPR);
      dirty = true;
    };
    resize();
    home();
    window.addEventListener("resize", resize);
    const toWorld = (sx, sy) => [cx + (sx - W / 2) / sc, cz + (sy - H / 2) / sc];
    const toScreen = (x, z) => [(x - cx) * sc + W / 2, (z - cz) * sc + H / 2];
    const zoomAt = (sx, sy, f) => {
      const [wx, wz] = toWorld(sx, sy);
      sc = Math.min(12, Math.max(0.03, sc * f));
      cx = wx - (sx - W / 2) / sc; cz = wz - (sy - H / 2) / sc;
      dirty = true;
    };

    function draw() {
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.fillStyle = "#cdd3c2";
      ctx.fillRect(0, 0, W, H);
      ctx.setTransform(DPR * sc, 0, 0, DPR * sc, DPR * (W / 2 - cx * sc), DPR * (H / 2 - cz * sc));
      if (sat.complete && sat.naturalWidth) { ctx.globalAlpha = 0.9; ctx.drawImage(sat, SG.x0, SG.z0, SG.nx * SG.cell, SG.nz * SG.cell); ctx.globalAlpha = 1; }
      ctx.fillStyle = "rgba(74,134,184,0.85)"; ctx.fill(waterFill);
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = "rgba(74,134,184,0.9)"; ctx.lineWidth = Math.max(3, 1.5 * sc) / sc; ctx.stroke(waterLine);
      ctx.strokeStyle = "rgba(90,90,90,0.9)"; ctx.lineWidth = 45; ctx.stroke(runway);
      for (const [w, p] of roadPaths) {
        if (w < 3 && sc < 0.6) continue;
        ctx.strokeStyle = w >= 7 ? "rgba(255,246,222,0.95)" : "rgba(255,255,255,0.8)";
        ctx.lineWidth = Math.max(w * sc, w >= 7 ? 2 : 1) / sc;
        ctx.stroke(p);
      }
      for (const [k, p] of byColour) {
        ctx.fillStyle = css(TYPE_COLOUR[k] ?? 0xbcb4a6);
        ctx.fill(p);
        if (sc > 0.8) { ctx.strokeStyle = "rgba(0,0,0,0.35)"; ctx.lineWidth = 1 / sc; ctx.stroke(p); }
      }
      if (sel && sel.b) {
        const p = new Path2D();
        for (const r of sel.b.r) ringPath(p, r, true);
        ctx.strokeStyle = "#ffb020"; ctx.lineWidth = 4 / sc; ctx.stroke(p);
      }
      // place names in screen space, skipping any that would overlap one already drawn
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      ctx.font = "600 13px " + getComputedStyle(root).fontFamily;
      ctx.textAlign = "center"; ctx.textBaseline = "middle";
      const taken = [];
      const label = (text, x, z, strong) => {
        const [sx, sy] = toScreen(x, z);
        if (sx < -50 || sy < -20 || sx > W + 50 || sy > H + 20) return;
        const w = ctx.measureText(text).width + 10;
        const box = [sx - w / 2, sy - 10, sx + w / 2, sy + 10];
        for (const t of taken) if (box[0] < t[2] && box[2] > t[0] && box[1] < t[3] && box[3] > t[1]) return;
        taken.push(box);
        ctx.lineWidth = 4; ctx.strokeStyle = "rgba(0,0,0,0.6)"; ctx.strokeText(text, sx, sy);
        ctx.fillStyle = strong ? "#fff3cf" : "#ffffff"; ctx.fillText(text, sx, sy);
      };
      if (sel) label(sel.name, sel.x, sel.z, true);
      for (const p of places) label(p.n, p.x, p.z, false);
      if (sc > 0.7) for (const e of blds) if (e.b.n && e.b.n.length < 40) label(e.b.n, e.cx, e.cz, false);
      // scale bar text
      const m = 100 / sc, nice = [10, 20, 50, 100, 200, 500, 1000, 2000, 5000].find((v) => v >= m) || 5000;
      scaleEl.innerHTML = `<span>${nice >= 1000 ? nice / 1000 + " km" : nice + " m"}</span><i style="width:${Math.round(nice * sc)}px"></i>`;
    }
    (function loop() { if (dirty) { dirty = false; draw(); } requestAnimationFrame(loop); })();

    // ---- picking
    const pip = (x, z, f) => { let c = false; for (let i = 0, j = f.length - 2; i < f.length; j = i, i += 2) { const ax = f[i], az = f[i + 1], bx = f[j], bz = f[j + 1]; if ((az > z) !== (bz > z) && x < ((bx - ax) * (z - az)) / (bz - az) + ax) c = !c; } return c; };
    function pick(sx, sy) {
      const [x, z] = toWorld(sx, sy);
      let best = null;
      for (const e of blds) if (x >= e.x0 && x <= e.x1 && z >= e.z0 && z <= e.z1 && pip(x, z, e.b.r[0]) && (!best || e.b.a < best.b.a)) best = e;
      if (best) return showBuilding(best);
      let near = null, dmin = 24;
      for (const p of places) { const [px, py] = toScreen(p.x, p.z), d = Math.hypot(px - sx, py - sy); if (d < dmin) { dmin = d; near = p; } }
      if (near) return showPlace(near.n, near.x, near.z, near.k);
      closeInfo();
    }
    const links = (x, z) => {
      const [lon, lat] = unproj(x, z), ll = `${lat.toFixed(6)},${lon.toFixed(6)}`;
      return `<div class="acts"><a target="_blank" rel="noopener" href="https://www.google.com/maps/search/?api=1&query=${ll}">Open in Google Maps</a><a target="_blank" rel="noopener" href="https://www.google.com/maps/@?api=1&map_action=pano&viewpoint=${ll}">Google Street View</a></div>`;
    };
    function showBuilding(e) {
      const b = e.b, t = shownType(b), [lon, lat] = unproj(e.cx, e.cz);
      sel = { b, x: e.cx, z: e.cz, name: b.n || TYPE_LABEL[t] || "Building" };
      info.innerHTML = `<button class="x" aria-label="Close">×</button><h2>${esc(sel.name)}</h2>
        <div class="sub">${esc(TYPE_LABEL[t] || t)} · ${esc(TS[b.ts] || b.ts)}</div>
        <table>
          <tr><td>Floors</td><td>${b.f}</td></tr>
          <tr><td>Height</td><td>${b.h.toFixed(1)} m · ${esc(HS[b.hs] || b.hs)}</td></tr>
          <tr><td>Footprint</td><td>${fmt(b.a)} m²</td></tr>
          <tr><td>Floor area (approx.)</td><td>${fmt(b.a * b.f)} m²</td></tr>
          <tr><td>Outline from</td><td>${esc(SRC[b.src] || "-")}</td></tr>
          <tr><td>Location</td><td>${lat.toFixed(5)}° N, ${lon.toFixed(5)}° E</td></tr>
        </table>${links(e.cx, e.cz)}`;
      openInfo();
    }
    function showPlace(name, x, z, kind) {
      const [lon, lat] = unproj(x, z);
      sel = { b: null, x, z, name };
      info.innerHTML = `<button class="x" aria-label="Close">×</button><h2>${esc(name)}</h2>
        <div class="sub">${esc(String(kind || "Place").replace(/[_:]/g, " "))}</div>
        <table><tr><td>Location</td><td>${lat.toFixed(5)}° N, ${lon.toFixed(5)}° E</td></tr></table>${links(x, z)}`;
      openInfo();
    }
    function openInfo() { info.hidden = false; root.classList.add("sheet"); info.querySelector(".x").onclick = closeInfo; dirty = true; }
    function closeInfo() { info.hidden = true; root.classList.remove("sheet"); sel = null; dirty = true; }
    function showHelp() {
      sel = null;
      info.innerHTML = `<button class="x" aria-label="Close">×</button><div class="help"><h2>${forced ? "Open the 3D view" : "Why is the map flat?"}</h2>
        ${forced ? "<p>The 3D view has aerial and street view and <b>Try an idea</b>.</p>" : `<p>This browser cannot draw 3D graphics right now. Search, buildings and places all work here. For the 3D view, street view and <b>Try an idea</b>:</p>
        <ol><li><b>Chrome or Edge:</b> open Settings, then System, turn on <b>Use graphics acceleration when available</b>, and restart the browser.</li>
        <li>Update the browser, or open this page in Chrome, Edge or Firefox.</li>
        <li>On a phone, close other apps and try again.</li></ol>`}
        <button class="btn primary" data-a="retry">${forced ? "Open 3D" : "Try 3D again"}</button></div>`;
      openInfo();
      info.querySelector("[data-a=retry]").onclick = () => { history.replaceState(null, "", location.pathname + location.search); location.reload(); };
    }
    function showKey() {
      sel = null;
      const used = [...byColour.keys()];
      info.innerHTML = `<button class="x" aria-label="Close">×</button><h2>What the colours mean</h2><div class="key">${used.map((k) => `<span><i style="background:${css(TYPE_COLOUR[k] ?? 0xbcb4a6)}"></i>${esc(TYPE_LABEL[k] || k)}</span>`).join("")}</div>`;
      openInfo();
    }
    function flyTo(x, z, s) { cx = x; cz = z; sc = Math.max(sc, s); dirty = true; }

    // ---- pointer: drag to move, wheel or pinch to zoom, tap to pick
    const pts = new Map();
    let moved = 0, pinch0 = 0;
    cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); pts.set(e.pointerId, [e.offsetX, e.offsetY]); moved = 0; if (pts.size === 2) { const [a, b] = [...pts.values()]; pinch0 = Math.hypot(a[0] - b[0], a[1] - b[1]); } cv.classList.add("drag"); });
    cv.addEventListener("pointermove", (e) => {
      const p = pts.get(e.pointerId); if (!p) return;
      if (pts.size === 1) { const dx = e.offsetX - p[0], dy = e.offsetY - p[1]; moved += Math.abs(dx) + Math.abs(dy); cx -= dx / sc; cz -= dy / sc; dirty = true; }
      pts.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch0) zoomAt((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, d / pinch0); pinch0 = d; moved += 10; }
    });
    const up = (e) => { const was = pts.has(e.pointerId); pts.delete(e.pointerId); if (!pts.size) cv.classList.remove("drag"); if (was && !pts.size && moved < 6 && e.type === "pointerup") pick(e.offsetX, e.offsetY); pinch0 = 0; };
    cv.addEventListener("pointerup", up);
    cv.addEventListener("pointercancel", up);
    cv.addEventListener("wheel", (e) => { e.preventDefault(); zoomAt(e.offsetX, e.offsetY, Math.exp(-e.deltaY * 0.0015)); }, { passive: false });
    cv.addEventListener("dblclick", (e) => zoomAt(e.offsetX, e.offsetY, 2));
    root.addEventListener("click", (e) => {
      const a = e.target.closest("[data-a]"); if (!a) return;
      const act = a.dataset.a;
      if (act === "in") zoomAt(W / 2, H / 2, 1.6);
      else if (act === "out") zoomAt(W / 2, H / 2, 1 / 1.6);
      else if (act === "home") home();
      else if (act === "key") showKey();
      else if (act === "why") showHelp();
    });

    // ---- search: building names, places and road names
    const index = [];
    for (const e of blds) if (e.b.n) index.push({ n: e.b.n, sub: TYPE_LABEL[shownType(e.b)] || "Building", go: () => { flyTo(e.cx, e.cz, 2); showBuilding(e); } });
    const named = new Set(index.map((it) => it.n.toLowerCase()));
    for (const p of places) if (!named.has(p.n.toLowerCase())) index.push({ n: p.n, sub: String(p.k || "Place").replace(/[_:]/g, " "), go: () => { flyTo(p.x, p.z, 1.2); showPlace(p.n, p.x, p.z, p.k); } });
    const seenRoad = new Set();
    for (const r of D.roads) if (r.n && !seenRoad.has(r.n)) { seenRoad.add(r.n); const i = Math.floor(r.p.length / 4) * 2, x = r.p[i], z = r.p[i + 1]; index.push({ n: r.n, sub: "Road", go: () => { flyTo(x, z, 1); showPlace(r.n, x, z, "Road"); } }); }
    let hits = [];
    input.addEventListener("input", () => {
      const q = input.value.trim().toLowerCase();
      hits = q.length < 2 ? [] : index.filter((it) => it.n.toLowerCase().includes(q)).sort((a, b) => a.n.toLowerCase().indexOf(q) - b.n.toLowerCase().indexOf(q) || a.n.length - b.n.length).slice(0, 8);
      list.innerHTML = q.length >= 2 && !hits.length ? `<li><button disabled>Nothing found for “${esc(input.value)}”</button></li>` : hits.map((h, i) => `<li><button data-i="${i}">${esc(h.n)}<small>${esc(h.sub)}</small></button></li>`).join("");
    });
    input.addEventListener("keydown", (e) => { if (e.key === "Enter" && hits[0]) { hits[0].go(); list.innerHTML = ""; input.blur(); } });
    list.addEventListener("click", (e) => { const b = e.target.closest("button[data-i]"); if (!b) return; hits[+b.dataset.i].go(); list.innerHTML = ""; input.value = hits[+b.dataset.i].n; });
  }
})();
