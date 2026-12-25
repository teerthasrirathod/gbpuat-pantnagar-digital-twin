// Builds site/tuktuk/: the light tuk-tuk page (scripts inlined), a small copy of the campus data for it, the QR sticker
// page, icons, manifest, and config.json with the Supabase settings. Used by make_site.mjs.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { createRequire } from "node:module";

// What the light map needs from window.CAMPUS, in whole metres; the road graph keeps decimetres.
export function liteCampus(D) {
  const ring = (f) => f.map(Math.round), one = (o) => ring(o.r[0]);
  const named = (o) => (o.n ? { n: o.n } : {});
  return {
    meta: { origin: D.meta.origin, bbox: D.meta.bbox, bounds: D.meta.bounds },
    buildings: D.buildings.filter((b) => b.a >= 25 || b.n).map((b) => ({ t: b.n || b.t === "hostel" || b.t === "academic" ? b.t : "b", ...named(b), ...(b.n && b.t === "hostel" ? { f: b.f } : {}), r: [one(b)] })),
    areas: D.areas.filter((a) => a.n || /grass|park|stadium|pitch|orchard|forest|wood/.test(a.k)).map((a) => ({ k: a.k, ...named(a), r: [one(a)] })),
    water: { areas: D.water.areas.map((a) => ({ r: [one(a)] })) },
    roads: D.roads.map((r) => ({ c: r.c, ...named(r), p: ring(r.p) })),
    pois: D.pois,
    graph: D.graph,
  };
}

// The same map as liteCampus in two small files. campus-core.js is all the tuk-tuk page needs to work: roads, places, named
// buildings and hostels. campus-blocks.js is every other building outline; the map asks for it after it is on screen.
// Points are stored as steps from the point before, which makes the core about a fifth of campus-lite.js on the wire.
export function packCampus(D) {
  const L = liteCampus(D), steps = (f, k = 1) => f.map((v, i) => Math.round(v * k) - (i > 1 ? Math.round(f[i - 2] * k) : 0));
  const plain = (b) => !b.n && b.t === "b", runs = [];
  for (const [a, b, r] of L.graph.edges) {
    const u = runs[runs.length - 1];
    if (b === a + 1 && u && u.length === 3 && u[2] === r && u[0] + u[1] === a) u[1]++;
    else runs.push(b === a + 1 ? [a, 1, r] : [a, b, r, 0]);
  }
  const shape = (o) => ({ ...o, r: [steps(o.r[0])] });
  const core = { ...L, buildings: L.buildings.filter((b) => !plain(b)).map(shape), areas: L.areas.map(shape), water: { areas: L.water.areas.map(shape) }, roads: L.roads.map((r) => ({ ...r, p: steps(r.p) })), graph: { nodes: steps(L.graph.nodes, 10), edges: runs } };
  return { core, blocks: L.buildings.filter(plain).map((b) => steps(b.r[0])) };
}
// Runs in the browser, as part of campus-core.js.
export function unpackCampus(C) {
  const points = (f, k = 1) => { for (let i = 2; i < f.length; i++) f[i] += f[i - 2]; return k === 1 ? f : f.map((v) => v / k); };
  for (const o of [...C.buildings, ...C.areas, ...C.water.areas]) points(o.r[0]);
  for (const r of C.roads) points(r.p);
  C.graph.nodes = points(C.graph.nodes, 10);
  C.graph.edges = C.graph.edges.flatMap((e) => (e.length === 4 ? [e.slice(0, 3)] : Array.from({ length: e[1] }, (_, i) => [e[0] + i, e[0] + i + 1, e[2]])));
  return C;
}
const hash = (s) => crypto.createHash("sha256").update(s).digest("hex").slice(0, 10);

let kept = null;   // the file runs only once in one build
export function readCampus(root) {
  if (kept) return kept;
  const require = createRequire(import.meta.url);
  const had = globalThis.window;
  globalThis.window = {};
  require(path.join(root, "campus/data/campus-data.js"));
  const D = globalThis.window.CAMPUS;
  globalThis.window = had;
  return (kept = D);
}

export function isSecretKey(key) {
  if (/^sb_secret_/.test(key)) return true;
  try { return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "service_role"; } catch { return false; }
}

export function buildTukTuk(root, out) {
  const src = path.join(root, "campus/tuktuk");
  fs.mkdirSync(out, { recursive: true });
  const D = readCampus(root), { core, blocks } = packCampus(D);
  // campus-lite.js is still written for copies of the app saved on phones before the map was split.
  fs.writeFileSync(path.join(out, "campus-lite.js"), "window.CAMPUS=" + JSON.stringify(liteCampus(D)) + ";\n");
  const blocksJs = "window.CAMPUS_BLOCKS(" + JSON.stringify(blocks) + ");\n";
  const coreJs = "window.CAMPUS=(" + unpackCampus + ")(" + JSON.stringify(core) + ");\nwindow.CAMPUS.more=new URL(\"campus-blocks.js?v=" + hash(blocksJs) + "\",document.currentScript.src).href;\n";
  fs.writeFileSync(path.join(out, "campus-blocks.js"), blocksJs);
  fs.writeFileSync(path.join(out, "campus-core.js"), coreJs);

  // Settings: repository variables or secrets win; otherwise campus/tuktuk/config.json. Both values are public by design.
  const file = JSON.parse(fs.readFileSync(path.join(src, "config.json"), "utf8"));
  const config = { supabaseUrl: (process.env.VITE_SUPABASE_URL || file.supabaseUrl || "").trim(), supabaseAnonKey: (process.env.VITE_SUPABASE_ANON_KEY || file.supabaseAnonKey || "").trim() };
  if (isSecretKey(config.supabaseAnonKey)) throw new Error("The Supabase key is a SECRET key and would be published. Use the publishable (anon) key, and replace the secret one in Supabase now.");
  fs.writeFileSync(path.join(out, "config.json"), JSON.stringify(config));
  let page = "";
  for (const f of ["index.html", "qr.html"]) {
    const html = fs.readFileSync(path.join(src, f), "utf8").replaceAll("campus-core.js", "campus-core.js?v=" + hash(coreJs)).replace("/* settings */", () => "window.TUKTUK_CONFIG=" + JSON.stringify(config).replaceAll("<", "\\u003c") + ";").replace(/<script src="([^"]+)"><\/script>/g, (tag, s) =>
      s.startsWith("campus-core.js") ? tag : "<script>\n" + fs.readFileSync(path.join(src, s), "utf8").replaceAll("</script", "<\\/script") + "\n</script>");
    fs.writeFileSync(path.join(out, f), html);
    if (f === "index.html") page = html;
  }
  fs.writeFileSync(path.join(out, "sw.js"), fs.readFileSync(path.join(src, "sw.js"), "utf8").replace("__VERSION__", hash(page)).replace("__CORE__", "campus-core.js?v=" + hash(coreJs)).replace("__BLOCKS__", "campus-blocks.js?v=" + hash(blocksJs)));
  for (const f of ["manifest.json", "fav.png", "icon-192.png", "icon-512.png", "logo-poster-192.png", "logo-poster-512.png", "logo-poster-mask.png"]) fs.copyFileSync(path.join(src, f), path.join(out, f));

  console.log(`site/tuktuk/  light map ${(fs.statSync(path.join(out, "campus-core.js")).size / 1e3).toFixed(0)} kB, live sync ${config.supabaseUrl && config.supabaseAnonKey ? "configured" : "NOT configured (demo and same-browser tabs only)"}`);
}
