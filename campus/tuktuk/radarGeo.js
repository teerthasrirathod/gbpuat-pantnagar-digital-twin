/* Tuk-tuk radar: geography. Works on window.CAMPUS (or the light copy of it) and has no DOM code, so
   tools/tuktuk.test.mjs can run it in Node. Coordinates: metres from the twin's origin, x east, z south. */
(() => {
  "use strict";
  const TT = (window.TukTuk = window.TukTuk || {});

  // Landmark kinds worth offering as a pickup point or a destination.
  const PLACE_BUILDINGS = new Set(["hostel", "academic", "admin", "school", "religious", "health"]);
  const PLACE_AREAS = /^(amenity:(marketplace|hospital|school|college|research_institute)|leisure:(stadium|park)|aeroway:aerodrome)$/;
  const PLACE_POIS = new Set(["town", "post_office", "police", "fuel", "library", "airport", "auditorium", "train_station", "stadium_arena", "hostel", "lodging", "campus_building", "bank", "hindu_place_of_worship"]);
  // The one-tap destinations. `find` is matched against landmark names in the campus data.
  const POPULAR = [
    ["Chotti Market", /chotti market/i], ["CBSH", /^college of basic sciences/i], ["College of Technology", /^college of technology$/i],
    ["Tagore Bhawan", /^tagore bhawan/i], ["Library", /university library/i], ["Stadium", /stevenson/i],
    ["Hospital", /university hospital/i], ["Nagla", /^nagla/i],
  ];
  // Roads an electric tuk-tuk can use; tracks and footpaths are left out.
  const NO_TUKTUK = new Set(["track", "path", "footway", "construction", "steps", "cycleway"]);

  TT.createGeo = (D) => {
    const LAT0 = D.meta.origin.lat, LON0 = D.meta.origin.lon;
    // Same constants as campus.js: using 111320 for latitude as well would push markers up to 30 m off the roads.
    const M_LAT = 110540, M_LON = 111320 * Math.cos((LAT0 * Math.PI) / 180);
    const toXZ = (lat, lng) => [(lng - LON0) * M_LON, -(lat - LAT0) * M_LAT];
    const toLL = (x, z) => [LAT0 - z / M_LAT, LON0 + x / M_LON];
    const [W, S, E, N] = D.meta.bbox;
    const inside = (lat, lng) => lat >= S && lat <= N && lng >= W && lng <= E;

    // --- Road graph (copied, so a plan being drawn in "Try an idea" never changes it) ---
    const GN = D.graph.nodes.slice(), GE = D.graph.edges.slice(), roads = D.roads.slice();
    const n = GN.length / 2, adj = Array.from({ length: n }, () => []);
    const len = new Float64Array(GE.length), drivable = new Uint8Array(GE.length);
    const grid = new Map(), CELL = 60;
    GE.forEach(([a, b, r], k) => {
      const ax = GN[a * 2], az = GN[a * 2 + 1], bx = GN[b * 2], bz = GN[b * 2 + 1];
      len[k] = Math.hypot(bx - ax, bz - az);
      drivable[k] = roads[r] && !NO_TUKTUK.has(roads[r].c) ? 1 : 0;
      adj[a].push(k); adj[b].push(k);
      for (let i = Math.floor(Math.min(ax, bx) / CELL); i <= Math.floor(Math.max(ax, bx) / CELL); i++)
        for (let j = Math.floor(Math.min(az, bz) / CELL); j <= Math.floor(Math.max(az, bz) / CELL); j++) {
          const key = i + "," + j;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(k);
        }
    });
    // Nearest point on a road: { k edge, t 0..1 along it, d metres away, x, z }
    function nearestRoad(x, z, maxD = 120, onlyDrivable = false) {
      let best = null;
      const r = Math.ceil(maxD / CELL), ci = Math.floor(x / CELL), cj = Math.floor(z / CELL);
      for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) for (const k of grid.get(i + "," + j) || []) {
        if (onlyDrivable && !drivable[k]) continue;
        const [a, b] = GE[k], ax = GN[a * 2], az = GN[a * 2 + 1], dx = GN[b * 2] - ax, dz = GN[b * 2 + 1] - az, l2 = dx * dx + dz * dz;
        const t = l2 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
        const px = ax + t * dx, pz = az + t * dz, d = Math.hypot(x - px, z - pz);
        if (d <= maxD && (!best || d < best.d)) best = { k, t, d, x: px, z: pz };
      }
      return best;
    }
    // Road distances from one point to everywhere (Dijkstra, once per student position).
    function distancesFrom(x, z) {
      const at = nearestRoad(x, z, 300);
      const dist = new Float64Array(n).fill(Infinity);
      if (at) {
        const heap = [], push = (d, v) => { let i = heap.push([d, v]) - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
        const pop = () => {
          const top = heap[0], end = heap.pop();
          if (heap.length) { heap[0] = end; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1][0] < heap[c][0]) c++; if (heap[i][0] <= heap[c][0]) break; [heap[i], heap[c]] = [heap[c], heap[i]]; i = c; } }
          return top;
        };
        const seed = (v, d) => { if (d < dist[v]) { dist[v] = d; push(d, v); } };
        seed(GE[at.k][0], at.d + at.t * len[at.k]); seed(GE[at.k][1], at.d + (1 - at.t) * len[at.k]);
        while (heap.length) {
          const [d, v] = pop();
          if (d > dist[v]) continue;
          for (const k of adj[v]) seed(GE[k][0] === v ? GE[k][1] : GE[k][0], d + len[k]);
        }
      }
      return (px, pz) => {
        const straight = Math.hypot(px - x, pz - z), p = at && nearestRoad(px, pz, 80);
        if (!p) return straight * 1.3;
        if (p.k === at.k) return Math.max(straight, Math.abs(p.t - at.t) * len[p.k]);
        const d = p.d + Math.min(dist[GE[p.k][0]] + p.t * len[p.k], dist[GE[p.k][1]] + (1 - p.t) * len[p.k]);
        return Number.isFinite(d) ? Math.max(d, straight) : straight * 1.3;
      };
    }

    // --- Landmarks ---
    const places = [];
    {
      // "University Library, Pantnagar" and "Pantnagar University Library" are one place; so are "... Hostel" and "... Bhawan".
      const norm = (s) => s.toLowerCase().replace(/bhavan|hostel/g, "bhawan").replace(/[^a-z0-9]+/g, " ").trim().split(" ").filter((w) => w !== "pantnagar").sort().join(" ") || "pantnagar";
      const seen = new Map();
      const add = (name, x, z, kind, within = 1200) => {
        name = String(name).replace(/\s+/g, " ").replace(/\bbhawan\b/, "Bhawan").replace(/stadium GBPUAT/i, "Stadium").replace(/stadium$/, "Stadium").trim();
        const key = norm(name);
        if (key.length < 3 || name.length > 60 || /old college|insurance/i.test(name) || (seen.get(key) || []).some((p) => Math.hypot(p.x - x, p.z - z) < within)) return;
        const p = { name, x, z, kind };
        places.push(p);
        seen.set(key, [...(seen.get(key) || []), p]);
      };
      const mid = (f) => { let x = 0, z = 0; for (let i = 0; i < f.length; i += 2) { x += f[i]; z += f[i + 1]; } return [x / (f.length / 2), z / (f.length / 2)]; };
      for (const b of D.buildings) if (b.n && PLACE_BUILDINGS.has(b.t)) add(b.n, ...mid(b.r[0]), b.t);
      for (const a of D.areas) if (a.n && PLACE_AREAS.test(a.k)) add(a.n, ...mid(a.r[0]), "area");
      // Several directory listings were geocoded to one default point; a spot shared by three or more is not a real location.
      const spots = new Map();
      for (const p of D.pois) { const k = Math.round(p.x) + "," + Math.round(p.z); spots.set(k, (spots.get(k) || 0) + 1); }
      for (const p of D.pois) if (PLACE_POIS.has(p.k) && spots.get(Math.round(p.x) + "," + Math.round(p.z)) < 3) add(p.n, p.x, p.z, p.k, Infinity); // the mapped building or area wins
      places.sort((a, b) => a.name.localeCompare(b.name));
    }
    const popular = POPULAR.map(([label, re]) => { const p = places.find((q) => re.test(q.name)); return p && { ...p, label }; }).filter(Boolean);
    function placeName(x, z) {
      let best = null;
      for (const p of places) { const d = Math.hypot(p.x - x, p.z - z); if (d < 260 && (!best || d < best.d)) best = { d, p }; }
      if (best) return best.p.name;
      const r = nearestRoad(x, z, 120), name = r && roads[GE[r.k][2]].n;
      return name || "Campus road";
    }
    // Groups pins standing within `r` metres of each other: what a driver sees as one stop.
    function cluster(list, r = 60) {
      const out = [];
      for (const w of list) {
        const c = out.find((g) => Math.hypot(g.x - w.x, g.z - w.z) <= r);
        if (c) { c.items.push(w); c.n += w.n; } else out.push({ id: w.id, x: w.x, z: w.z, n: w.n, place: w.place, items: [w] });
      }
      return out;
    }
    const headingOf = (x0, z0, x1, z1) => ((Math.atan2(x1 - x0, -(z1 - z0)) * 180) / Math.PI + 360) % 360;
    return { D, GN, GE, len, adj, roads, drivable, toXZ, toLL, inside, nearestRoad, distancesFrom, places, popular, placeName, cluster, headingOf };
  };

  // "Is it coming to me?" from the last 25 s of road distances, or from the heading when it has only just appeared.
  // Returns "toward", "away" or "stopped".
  TT.direction = (hist, tuk, distTo) => {
    const now = hist[hist.length - 1], old = hist[0];
    const delta = now && old ? now.d - old.d : 0;
    if (delta <= -15) return "toward";
    if (delta >= 15) return "away";
    if (tuk.speed < 0.8 || tuk.heading == null) return "stopped";
    const a = (tuk.heading * Math.PI) / 180, ahead = distTo(tuk.x + Math.sin(a) * 25, tuk.z - Math.cos(a) * 25);
    return ahead <= now.d ? "toward" : "away";
  };
  /* Which tuk-tuk to ask: the one that can be here soonest. list: { id, seats, min, dir, to, age s }; tried: id -> when it was asked.
     One going the other way has to turn round, and one already fetching somebody comes after a free one. */
  TT.soonest = (t) => t.min + (t.dir === "away" ? 1 : 0) + (t.to && t.to.length ? 5 : 0);
  TT.pickTuk = (list, tried = {}, now = 0) => {
    const free = list.filter((t) => t.min != null && t.seats !== "full" && t.age <= 30).sort((a, b) => TT.soonest(a) - TT.soonest(b) || a.d - b.d);
    return free.find((t) => !(now - tried[t.id] < 90e3)) || free.sort((a, b) => (tried[a.id] || 0) - (tried[b.id] || 0))[0] || null;
  };
  // Minutes to arrive, from road distance. Tuk-tuks here do 10 to 28 km/h; a parked one is assumed to do 15.
  TT.etaMin = (d, speed) => Math.max(1, Math.round(d / (speed < 0.8 ? 4.2 : Math.max(2.8, Math.min(7.8, speed))) / 60));

  // --- Demo: five tuk-tuks on the real road graph and three waiting students. Never sent over the internet. ---
  TT.createSim = (geo, emit) => {
    const names = [["DEMO 1", "Ramesh"], ["DEMO 2", "Suresh"], ["DEMO 3", "Imran"], ["DEMO 4", "Gurpreet"], ["DEMO 5", "Mohan"]];
    const seats = ["empty", "few", "full", "empty", "few"];
    const HOME = [-250, -250], R = 1300;
    const near = (v) => Math.hypot(geo.GN[v * 2] - HOME[0], geo.GN[v * 2 + 1] - HOME[1]);
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const core = [];
    geo.GE.forEach((e, k) => { if (geo.drivable[k] && near(e[0]) < R && near(e[1]) < R && geo.adj[e[0]].length > 1 && geo.adj[e[1]].length > 1) core.push(k); });
    // Keep to the largest connected part of the core so nobody shuttles on an isolated lane.
    const comp = new Map(), coreSet = new Set(core);
    let big = [];
    for (const k0 of core) {
      if (comp.has(k0)) continue;
      const part = [], stack = [k0];
      comp.set(k0, 1);
      while (stack.length) { const k = stack.pop(); part.push(k); for (const v of [geo.GE[k][0], geo.GE[k][1]]) for (const j of geo.adj[v]) if (coreSet.has(j) && !comp.has(j)) { comp.set(j, 1); stack.push(j); } }
      if (part.length > big.length) big = part;
    }
    const ok = new Set(big);
    const spawn = (i) => ({ id: "sim-" + i, tag: names[i][0], name: names[i][1], seats: seats[i], v: 4 + i * 0.5, k: big[Math.floor(((i + 0.5) / 5) * big.length)], dir: 1, s: 0 });
    const cars = names.map((_, i) => spawn(i));
    function move(c, dt) {
      if (c.there) return;
      c.s += c.v * dt;
      while (c.s > geo.len[c.k]) {
        c.s -= geo.len[c.k];
        const v = geo.GE[c.k][c.dir > 0 ? 1 : 0];
        if (c.goal) { // called by a student: always the road that gets closer, and stop on arrival
          const far = (k) => { const o = geo.GE[k][geo.GE[k][0] === v ? 1 : 0]; return c.goal(geo.GN[o * 2], geo.GN[o * 2 + 1]); };
          const best = geo.adj[v].filter((k) => geo.drivable[k]).sort((a, b) => far(a) - far(b))[0];
          if (best == null || far(best) >= c.goal(geo.GN[v * 2], geo.GN[v * 2 + 1])) { c.s = 0; c.dir = geo.GE[c.k][0] === v ? 1 : -1; c.there = true; return; }
          c.dir = geo.GE[best][0] === v ? 1 : -1; c.k = best;
          continue;
        }
        const next = geo.adj[v].filter((k) => k !== c.k && ok.has(k));
        const k = next.length ? next[Math.floor(rnd() * next.length)] : c.k;
        c.dir = geo.GE[k][0] === v ? 1 : -1;
        c.k = k;
        if (rnd() < 0.03) c.seats = ["empty", "few", "full"][Math.floor(rnd() * 3)];
      }
    }
    function fix(c) {
      const [a, b] = geo.GE[c.k], p = c.dir > 0 ? a : b, q = c.dir > 0 ? b : a, t = geo.len[c.k] ? c.s / geo.len[c.k] : 0;
      const x0 = geo.GN[p * 2], z0 = geo.GN[p * 2 + 1], x1 = geo.GN[q * 2], z1 = geo.GN[q * 2 + 1];
      const [lat, lng] = geo.toLL(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t);
      return { lat, lng, heading: geo.headingOf(x0, z0, x1, z1), speed: c.there ? 0 : c.v };
    }
    let timer = 0, last = 0;
    const this_ = { ask: "" };
    const waits = [["Tagore Bhawan", 2, "Library"], ["CBSH", 1, "Chotti Market"], ["Hospital", 3, "Nagla"]].map(([at, n, dest], i) => {
      const p = geo.popular.find((q) => q.label === at) || geo.places[i], r = geo.nearestRoad(p.x, p.z, 300) || p, [lat, lng] = geo.toLL(r.x, r.z);
      return { id: "simw-" + i, lat, lng, place: p.name, dest, n };
    });
    function tick() {
      const now = Date.now(), dt = Math.min(3, (now - last) / 1000);
      last = now;
      for (const c of cars) { move(c, dt); emit("ping", { id: c.id, tag: c.tag, name: c.name, seats: c.seats, to: c.to || [], ...fix(c), ts: now, sim: true }); }
      for (const w of waits) emit("wait", { ...w, ask: w === waits[0] ? this_.ask : "", ts: now, left: 600, sim: true });
    }
    return {
      // Which driver the first made-up student is asking, and a made-up driver saying yes (or, with no id, stopping).
      set ask(id) { this_.ask = id; },
      come(id, waitId, x, z) {
        for (const c of cars) {
          const on = c.id === id;
          c.there = false; c.to = on ? [waitId] : []; c.goal = on ? geo.distancesFrom(x, z) : null;
          if (!on) continue;
          c.seats = c.seats === "full" ? "few" : c.seats;
          const [a, b] = geo.GE[c.k], ahead = c.dir > 0 ? b : a, behind = c.dir > 0 ? a : b;
          if (c.goal(geo.GN[behind * 2], geo.GN[behind * 2 + 1]) < c.goal(geo.GN[ahead * 2], geo.GN[ahead * 2 + 1])) { c.dir = -c.dir; c.s = geo.len[c.k] - c.s; }
        }
      },
      start() { if (timer) return; last = Date.now(); timer = setInterval(tick, 1000); tick(); },
      stop() { clearInterval(timer); timer = 0; for (const c of cars) emit("off", { id: c.id }); for (const w of waits) emit("cancel", { id: w.id }); },
      step(dt) { for (const c of cars) move(c, dt); },
      get on() { return !!timer; },
      // A made-up drive for trying the driver screen away from campus.
      driver() { const c = { ...spawn(2), k: big[Math.floor(big.length * 0.33)], v: 5 }; let t = Date.now(); return () => { const now = Date.now(); move(c, Math.min(5, (now - t) / 1000)); t = now; return fix(c); }; },
      roadOf: (c) => c.k, cars, ok,
    };
  };
})();
