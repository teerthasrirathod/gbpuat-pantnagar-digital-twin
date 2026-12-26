// Study guides. One text file per course in campus/app/guides/ (format and steps: campus/app/guides/README.md) becomes one
// JSON file that the app fetches when somebody opens the course, plus campus/app/guides.js, the small list of what exists.
// Run `node tools/guides.mjs` after changing a guide; app_site.mjs writes the JSON files into the site.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

export function parseGuide(text, file = "") {
  const g = { code: "", title: "", source: "", units: [], cards: [], quiz: [], links: [] }; let part = "", topic = null, unit = 0, fresh = false;
  const bad = (why, line) => { throw new Error(`${file}: ${why}: ${line}`); };
  for (const line of text.split(/\r?\n/).map((l) => l.trim())) {
    if (!line) continue;
    const cut = () => line.split("|").map((s) => s.trim()).filter((s, i, a) => s || (i && i < a.length - 1));
    if (line.startsWith("%% ")) { part = line.slice(3); if (!["CARDS", "QUIZ", "LINKS"].includes(part)) bad("unknown part", line); }
    else if (part === "CARDS") { const c = cut(); if (c.length !== 4) bad("a card has 4 parts", line); g.cards.push(c); }
    else if (part === "QUIZ") { const n = /^=(\d+)$/.exec(line); if (n) { unit = +n[1]; if (!g.units[unit - 1]) bad("no such unit", line); continue; } const c = cut(); if (c.length !== 6) bad("a question has 6 parts", line); if (!unit) bad("write =1 for the unit first", line); g.quiz.push([...c, unit - 1]); }
    else if (part === "LINKS") { const c = cut(); if (c.length !== 4 || !/^https?:\/\//.test(c[2])) bad("a link has 4 parts", line); g.links.push(c); }
    else if (line.startsWith("### ")) { const t = line.slice(4); if (t.length > 90) bad("topic name over 90 letters", line); topic = { t, b: [] }; g.units[g.units.length - 1].topics.push(topic); }
    else if (line.startsWith("## ")) { g.units.push({ name: line.slice(3), topics: [] }); topic = null; }
    else if (line.startsWith("# ")) [g.code, g.title] = line.slice(2).split("|").map((s) => s.trim());
    else if (line.startsWith("@ ")) g.source = line.slice(2);
    else {
      if (!topic) bad("text outside a topic", line);
      if (line === "---") { fresh = true; continue; }   // the next table or list starts anew
      const last = topic.b[topic.b.length - 1], add = (k, v) => { if (last && last[0] === k && !fresh) last[1].push(v); else topic.b.push([k, [v]]); fresh = false; };
      if (line.startsWith("- ")) add("list", line.slice(2)); else if (/^\d+\. /.test(line)) add("steps", line.replace(/^\d+\. /, ""));
      else if (line.startsWith("|")) add("table", cut()); else if (line.startsWith("! ")) topic.b.push(["key", line.slice(2)]);
      else if (line.startsWith("> ")) topic.b.push(["eg", line.slice(2)]); else if (line.startsWith("Q: ")) topic.b.push(["ask", line.slice(3), ""]);
      else if (line.startsWith("A: ")) { if (!last || last[0] !== "ask") bad("answer without question", line); last[2] = line.slice(3); } else topic.b.push(["p", line]);
    }
  }
  for (const u of g.units) for (const t of u.topics) { if (!t.b.length) bad("empty topic", t.t); for (const [k, v] of t.b) if (k === "table" && new Set(v.map((r) => r.length)).size > 1) bad("uneven table", t.t); }
  return g;
}
export function readGuides(root) { const dir = path.join(root, "campus/app/guides"); return fs.readdirSync(dir).filter((f) => f.endsWith(".txt")).sort().map((f) => parseGuide(fs.readFileSync(path.join(dir, f), "utf8"), f)); }
const mins = (t) => Math.max(1, Math.round(JSON.stringify(t.b).split(/\s+/).length / 60));
export const indexOf = (gs) => `/* Made by tools/guides.mjs from campus/app/guides/*.txt. Do not edit by hand. Topic names and reading minutes only; the text is fetched. */\nwindow.CAMPUS_GUIDES = ${JSON.stringify(Object.fromEntries(gs.map((g) => [g.code, { source: g.source, units: g.units.map((u) => [u.name, ...u.topics.map((t) => t.t)]), min: g.units.map((u) => u.topics.map(mins)), quiz: g.quiz.length, cards: g.cards.length }])))};\n`;
if (process.argv[1] === fileURLToPath(import.meta.url)) { const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), gs = readGuides(root); fs.writeFileSync(path.join(root, "campus/app/guides.js"), indexOf(gs)); for (const g of gs) console.log(g.code, g.units.length, "units", g.units.reduce((n, u) => n + u.topics.length, 0), "topics", g.cards.length, "cards", g.quiz.length, "questions"); }
