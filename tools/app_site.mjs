// Builds site/app/: the Pantnagar Campus app (scripts inlined, installable, opens offline). Used by make_site.mjs.
// Its map data is site/tuktuk/campus-core.js, so buildTukTuk must run too.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { readGuides } from "./guides.mjs";
import { readCampus } from "./tuktuk_site.mjs";

export function buildApp(root, out) {
  const src = path.join(root, "campus/app");
  fs.mkdirSync(out, { recursive: true });
  const html = fs.readFileSync(path.join(src, "index.html"), "utf8").replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, f) => "<style>\n" + fs.readFileSync(path.join(src, f), "utf8") + "</style>").replace(/<script src="([^"]+)"><\/script>/g, (_, s) =>
    "<script>\n" + fs.readFileSync(path.join(src, s), "utf8").replaceAll("</script", "<\\/script") + "\n</script>");
  fs.writeFileSync(path.join(out, "index.html"), html);
  for (const f of ["manifest.json", "icon-192.png", "icon-512.png", "logo-poster-192.png", "logo-poster-512.png", "logo-poster-mask.png", "badge.png", "anek.woff2", "inter.woff2", "shot-home.jpg", "shot-exams.jpg", "shot-market.jpg", "scene.jpg", "sun.webp", "bark-semal.webp", "bark-poplar.webp", "bark-jarul.webp", "ringal.webp", "ringal.svg", "field.webp", "dawn.webp", "dawn-cut.webp", "day.webp", "og-poster.jpg", "club.jpg", "campus.jpg", "campus.mp4", "demo-bike.webp", "demo-mehndi.webp", "demo-guitar.webp", "demo-mic.webp", "demo-boards.webp", "demo-wall.webp"]) fs.copyFileSync(path.join(src, f), path.join(out, f));
  fs.writeFileSync(path.join(out, "town.json"), JSON.stringify(cutTown(readCampus(root))));
  // Study guides: one file for each course, fetched when somebody opens it.
  fs.mkdirSync(path.join(out, "guides"), { recursive: true });
  for (const g of readGuides(root)) fs.writeFileSync(path.join(out, "guides", g.code + ".json"), JSON.stringify(g));
  // Readers for photos and PDFs: fetched only when someone adds an outline from a file.
  fs.cpSync(path.join(src, "read"), path.join(out, "read"), { recursive: true });
  const version = crypto.createHash("sha256").update(html).digest("hex").slice(0, 12);
  fs.writeFileSync(path.join(out, "sw.js"), fs.readFileSync(path.join(src, "sw.js"), "utf8").replace("__VERSION__", version));
  console.log(`site/app/  ${(html.length / 1e3).toFixed(0)} kB, version ${version}`);
}

// The part of campus that the weather screen flies over (campus/app/weather.js looks south from x -330, z -668): outlines with the
// heights and roof colours of the 3D campus, lawns, roads. Trees are only scattered along roads and lawns; the app says so.
export function cutTown(D) {
  const CX = -330, CZ = -668, seen = (x, z, m = 60) => z - CZ > -20 && z - CZ < 1500 && Math.abs(x - CX) < (z - CZ) * 0.62 + m, int = (f) => f.map(Math.round);
  const mid = (f) => { let x = 0, z = 0; for (let i = 0; i < f.length; i += 2) { x += f[i]; z += f[i + 1]; } return [x / (f.length / 2), z / (f.length / 2)]; };
  const open = (f) => (f[0] === f[f.length - 2] && f[1] === f[f.length - 1] ? f.slice(0, -2) : f);
  const b = [], boxes = []; for (const o of D.buildings) { const f = open(int(o.r[0])), [x, z] = mid(f), d = z - CZ; if (!seen(x, z) || f.length < 6 || (d > 700 && o.a < 120) || (d > 420 && o.a < 45)) continue; b.push([Math.round(o.h * 10) / 10, o.roof || 0xb0a090, o.t === "hostel" ? 2 : o.t === "academic" || o.t === "institutional" || o.t === "admin" ? 1 : 0, ...f]); boxes.push([Math.min(...f.filter((_, i) => !(i % 2))), Math.max(...f.filter((_, i) => !(i % 2))), Math.min(...f.filter((_, i) => i % 2)), Math.max(...f.filter((_, i) => i % 2))]); }
  const g = D.areas.filter((a) => /grass|park|stadium|pitch|orchard|forest|wood/.test(a.k)).map((a) => open(int(a.r[0]))).filter((f) => { const [x, z] = mid(f); return seen(x, z, 200); });
  const WIDE = { trunk: 12, primary: 11, secondary: 9, tertiary: 8, residential: 6, unclassified: 6, service: 5 }, r = [], t = [];
  const free = (x, z, m) => boxes.every(([a, c, e, f]) => x < a - m || x > c + m || z < e - m || z > f + m);
  let n = 1; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  const lines = D.roads.filter((o) => { for (let i = 0; i < o.p.length; i += 2) if (seen(o.p[i], o.p[i + 1], 40)) return true; return false; });
  for (const o of lines) { const w = WIDE[o.c] || 3; r.push([w, int(o.p)]); if (w < 5) continue; for (let i = 0; i + 3 < o.p.length; i += 2) { const [ax, az, bx, bz] = o.p.slice(i, i + 4), l = Math.hypot(bx - ax, bz - az); for (let s = 9; s < l; s += 17 + rnd() * 16) { const side = rnd() < 0.5 ? -1 : 1, q = side * (w / 2 + 5 + rnd() * 4), x = ax + (bx - ax) * s / l - (bz - az) / l * q, z = az + (bz - az) * s / l + (bx - ax) / l * q, m = 3 + rnd() * 2.8; if (seen(x, z, 20) && z - CZ < 900 && free(x, z, m + 1)) t.push([Math.round(x), Math.round(z), Math.round(m * 10) / 10]); } } }
  return { b, g, r, t: t.slice(0, 900) };
}
