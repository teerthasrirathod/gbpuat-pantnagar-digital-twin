// Builds site/app/: the Pantnagar Campus app (scripts inlined, installable, opens offline). Used by make_site.mjs.
// Its map data is site/tuktuk/campus-core.js, so buildTukTuk must run too.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { readGuides } from "./guides.mjs";

export function buildApp(root, out) {
  const src = path.join(root, "campus/app");
  fs.mkdirSync(out, { recursive: true });
  const html = fs.readFileSync(path.join(src, "index.html"), "utf8").replace(/<link rel="stylesheet" href="([\w-]+\.css)">/g, (_, f) => "<style>\n" + fs.readFileSync(path.join(src, f), "utf8") + "</style>").replace(/<script src="([^"]+)"><\/script>/g, (_, s) =>
    "<script>\n" + fs.readFileSync(path.join(src, s), "utf8").replaceAll("</script", "<\\/script") + "\n</script>");
  fs.writeFileSync(path.join(out, "index.html"), html);
  for (const f of ["manifest.json", "icon-192.png", "icon-512.png", "logo-poster-192.png", "logo-poster-512.png", "logo-poster-mask.png", "badge.png", "anek.woff2", "shot-home.jpg", "shot-exams.jpg", "shot-market.jpg", "scene.jpg", "sun.webp", "field.webp", "dawn.webp", "dawn-cut.webp", "day.webp", "og-poster.jpg", "club.jpg", "campus.jpg", "campus.mp4", "demo-bike.webp", "demo-mehndi.webp", "demo-guitar.webp", "demo-mic.webp", "demo-boards.webp", "demo-wall.webp"]) fs.copyFileSync(path.join(src, f), path.join(out, f));
  // Study guides: one file for each course, fetched when somebody opens it.
  fs.mkdirSync(path.join(out, "guides"), { recursive: true });
  for (const g of readGuides(root)) fs.writeFileSync(path.join(out, "guides", g.code + ".json"), JSON.stringify(g));
  // Readers for photos and PDFs: fetched only when someone adds an outline from a file.
  fs.cpSync(path.join(src, "read"), path.join(out, "read"), { recursive: true });
  const version = crypto.createHash("sha256").update(html).digest("hex").slice(0, 12);
  fs.writeFileSync(path.join(out, "sw.js"), fs.readFileSync(path.join(src, "sw.js"), "utf8").replace("__VERSION__", version));
  console.log(`site/app/  ${(html.length / 1e3).toFixed(0)} kB, version ${version}`);
}
