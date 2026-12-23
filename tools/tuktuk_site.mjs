// Builds site/tuktuk/: the light tuk-tuk page (scripts inlined), a small copy of the campus data for it, the QR sticker
// page, icons, manifest, and config.json with the Supabase settings. Used by make_site.mjs.
import fs from "node:fs";
import path from "node:path";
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

export function readCampus(root) {
  const require = createRequire(import.meta.url);
  const had = globalThis.window;
  globalThis.window = {};
  require(path.join(root, "campus/data/campus-data.js"));
  const D = globalThis.window.CAMPUS;
  globalThis.window = had;
  return D;
}

export function isSecretKey(key) {
  if (/^sb_secret_/.test(key)) return true;
  try { return JSON.parse(Buffer.from(key.split(".")[1], "base64url").toString()).role === "service_role"; } catch { return false; }
}

export function buildTukTuk(root, out) {
  const src = path.join(root, "campus/tuktuk");
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, "campus-lite.js"), "window.CAMPUS=" + JSON.stringify(liteCampus(readCampus(root))) + ";\n");
  for (const f of ["index.html", "qr.html"]) {
    const html = fs.readFileSync(path.join(src, f), "utf8").replace(/<script src="([^"]+)"><\/script>/g, (tag, s) =>
      s === "campus-lite.js" ? tag : "<script>\n" + fs.readFileSync(path.join(src, s), "utf8").replaceAll("</script", "<\\/script") + "\n</script>");
    fs.writeFileSync(path.join(out, f), html);
  }
  for (const f of ["manifest.json", "icon-192.png", "icon-512.png", "logo-poster-192.png", "logo-poster-512.png", "logo-poster-mask.png"]) fs.copyFileSync(path.join(src, f), path.join(out, f));

  // Settings: repository variables or secrets win; otherwise campus/tuktuk/config.json. Both values are public by design.
  const file = JSON.parse(fs.readFileSync(path.join(src, "config.json"), "utf8"));
  const config = { supabaseUrl: (process.env.VITE_SUPABASE_URL || file.supabaseUrl || "").trim(), supabaseAnonKey: (process.env.VITE_SUPABASE_ANON_KEY || file.supabaseAnonKey || "").trim() };
  if (isSecretKey(config.supabaseAnonKey)) throw new Error("The Supabase key is a SECRET key and would be published. Use the publishable (anon) key, and replace the secret one in Supabase now.");
  fs.writeFileSync(path.join(out, "config.json"), JSON.stringify(config));
  console.log(`site/tuktuk/  light map ${(fs.statSync(path.join(out, "campus-lite.js")).size / 1e6).toFixed(2)} MB, live sync ${config.supabaseUrl && config.supabaseAnonKey ? "configured" : "NOT configured (demo and same-browser tabs only)"}`);
}
