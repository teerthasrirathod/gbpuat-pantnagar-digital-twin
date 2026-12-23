/* Reads a course outline as teachers hand it out: the text of a PDF or a photographed page -> units with topics.
   Rules only, no AI: it finds the lecture table (or the syllabus paragraph), drops the page's own headings, and makes one
   branch for each heading. The person always sees the result before it is saved. Without DOM code. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const UNIT = /^\s*(?:unit|module|chapter|block|इकाई)\s*[-–:.]?\s*(?:\d{1,2}|[ivxl]{1,5})\b/im;
  const JUNK = /course\s+(?:title|no\b|code|name)|credit\s*hours?|catalogue?\s+description|lecture[\s-]*wise|\blecture\s+topics?\b|\bs\.?\s*no\b/i;
  const END = /(?:suggested|recommended|further|essential|reference)\s+(?:readings?|books?|text ?books?|materials?)|(?:^|\n|\.\s+|\s{2,})[\W\d]*(?:references?\s*(?::|\n|books?)|text\s*books?\s*(?::|\n)|(?:mode|method|scheme)\s+of\s+(?:evaluation|assessment)|evaluation\s*(?::|\n|scheme|pattern)|grading\s|e-?resources|learning outcomes?|course outcomes?|name of (?:the )?(?:instructor|teacher)|instructor\s*:|signature)/i;
  const tidy = (s) => s.replace(/\s+/g, " ").replace(/^(?:[\s\-–—•*·.:,;)|_~=»>]|and\s+|etc\b)+|[\s\-–—:,.;(|_~=«<]+$/gi, "").trim();
  const cap = (s) => (/^[a-z][a-z]+\b/.test(s) ? s[0].toUpperCase() + s.slice(1) : s);
  // Splits at separators outside brackets.
  const split = (s, seps) => { const out = []; let cur = "", deep = 0; for (const c of s) { if (c === "(") deep++; else if (c === ")") deep = Math.max(0, deep - 1); if (!deep && seps.includes(c)) { out.push(cur); cur = ""; } else cur += c; } return [...out, cur]; };
  const topicsOf = (s) => {
    const seen = new Set();
    return split(s.replace(/\.\s+(?=[A-Z(])/g, "; ").replace(/\s[•·▪●]\s?/g, "; "), ",;\n•▪●").flatMap((t) => (t.length > 90 ? t.split(/\s[-–—]\s|:\s/) : [t]))
      .map((t) => cap(tidy(t.replace(/^\s*(?:\(?\d{1,2}(?:\.\d+)*[.)]|\([a-z]\))\s*/i, "")))).filter((t) => t.replace(/[^\p{L}]/gu, "").length > 2 && !JUNK.test(t) && !seen.has(t.toLowerCase()) && seen.add(t.toLowerCase())).map((t) => (t.length > 90 ? t.slice(0, 88).replace(/\s+\S*$/, "") + "…" : t));
  };

  // A PDF with many courses: keep the part about this one.
  const onlyCourse = (text, code) => {
    const starts = [...text.matchAll(/course\s+title/gi)].map((m) => m.index);
    if (!code || starts.length < 2) return text;
    const want = new RegExp(code.split("/")[0].replace(/[^A-Z0-9]/g, "").replace(/^([A-Z]+)(\d+)$/, "$1[\\s-]*$2"), "i");
    return starts.map((a, i) => text.slice(a, starts[i + 1])).filter((p) => want.test(p.slice(0, 900))).sort((a, b) => b.length - a.length)[0] || text;
  };
  const after = (t, re) => { const m = t.match(re); return m ? t.slice(m.index + m[0].length) : null; };
  const upTo = (t, re) => { const m = t.match(re); return m && m.index > 40 ? t.slice(0, m.index) : t; };

  const NUM = /^\(?\d{1,2}(?:\s*[-–]\s*\d{1,2})?\s*[.)]*\s+(?=\S*[A-Za-z])/;
  // The rows of a lecture table: serial number in front, number of lectures behind. A row without a number continues the last.
  const rowsOf = (t) => {
    const lines = t.split("\n").map((l) => l.replace(/[|\[\]{}_]+/g, " ").trim()).filter(Boolean), rows = [];
    const numbered = lines.filter((l) => NUM.test(l)).length > 1;
    for (const raw of lines) {
      if (/^\W*total\b/i.test(raw)) continue;
      if (/^\W*(?:s\.?\s*n[o.]*|sl\.?\s*no|lecture|topics?|no\.?|total|number|lectures?|of)\b[\s\S]{0,45}$/i.test(raw) && (JUNK.test(raw) || !/[,;:]/.test(raw)) && /\b(?:no|topics?|lectures?|total)\b/i.test(raw)) continue;
      const start = NUM.test(raw);
      const l = raw.replace(NUM, "").replace(/(?:\s+\d{1,2}(?:\s*[-–,]\s*\d{1,2})?)+\s*$/, "").replace(/^\d[\d\s,–-]*$/, "");
      if (!l) continue;
      const head = /^[A-Z][^,;:]{2,60}:/.test(l);
      if (rows.length && !(start || head)) rows[rows.length - 1] = rows[rows.length - 1].replace(/([a-z])-$/, "$1\u0000") + (/[a-z]-$/.test(rows[rows.length - 1]) ? "" : " ") + l; else rows.push(l);
    }
    return rows.map((r) => r.replace(/\u0000/g, ""));
  };
  // "a, b Structural genomics: c, d" -> two parts, each with its heading.
  const HEAD = /(^|[a-z0-9)\].,;]\s+)(?=[A-Z][a-z]+(?:[\s-]+(?:[a-z&][\w&/-]*|\([^)]{1,25}\))){0,6}\s*:\s)/g;
  const branches = (rows) => {
    const units = [];
    for (const row of rows) for (const [n, part] of row.replace(HEAD, "$1\u0001").split("\u0001").entries()) {
      if (!part.trim()) continue;
      const m = part.match(/^\s*([^:,;]{3,70}):\s+(.+)$/s), list = topicsOf(m ? m[2] : part);
      if (!list.length) continue;
      if (m && /[a-z]{3}/.test(m[1])) units.push({ name: cap(tidy(m[1])), topics: list });
      else if (n && units.length) units[units.length - 1].topics.push(...list);
      else units.push({ name: list[0], topics: list.length === 2 ? list.slice(1) : list, loose: list.length === 1 });
    }
    // Rows of one topic each would give a branch per topic: put neighbours together.
    const out = [], many = units.filter((u) => u.loose).length > 8;
    for (const u of units) { const p = out[out.length - 1]; if (many && u.loose && p && p.loose && p.topics.length < 6) p.topics.push(...u.topics); else out.push(u); }
    return out.map((u) => ({ name: u.loose && u.topics.length > 1 ? `${u.topics[0]} and more` : u.name, topics: u.topics }));
  };
  const finish = (units) => {
    const by = new Map();
    for (const u of units) { const k = u.name.toLowerCase(), had = by.get(k); if (had) had.topics.push(...u.topics); else by.set(k, { name: u.name, topics: [...u.topics] }); }
    let all = [...by.values()].map((u) => ({ name: A.text(u.name, 90), topics: [...new Set(u.topics)].slice(0, 60) })).filter((u) => u.topics.length);
    if (all.length === 1 && all[0].topics.length > 9) { const t = all[0].topics, n = Math.ceil(t.length / Math.ceil(t.length / 7)); all = []; for (let i = 0; i < t.length; i += n) all.push({ name: `Part ${all.length + 1}: ${t[i]}`.slice(0, 90), topics: t.slice(i, i + n) }); }
    return all.slice(0, 20);
  };
  const size = (u) => u.reduce((n, x) => n + x.topics.length, 0);

  A.looksRaw = (s) => JUNK.test(String(s));
  A.readSyllabus = (raw, code = "") => {
    const text = onlyCourse(String(raw || "").slice(0, 400000).replace(/\r/g, "").replace(/\u00ad/g, "").replace(/[“”]/g, '"').replace(/[ \t]+/g, " "), code);
    const lectures = after(text, /lecture[\s-]*wise[^\n:]{0,40}:?|(?:lecture|teaching|course)\s+(?:schedule|plan|content|contents|breakup)\s*:?/i);
    let syllabus = after(text, /\bsyllabus\s*:?(?:\s*theory\s*:?)?|\bcourse\s+contents?\s*:?|(?:^|\n)\s*theory\s*:?/i);
    if (syllabus) syllabus = upTo(syllabus, /lecture[\s-]*wise|\n\s*practicals?\b/i);
    const found = [];
    for (const [part, table] of [[lectures, true], [syllabus, false], [text.replace(/^[^\n]*(?:course\s+(?:title|no|code)|credit\s*hours?)[^\n]*$/gim, ""), false]]) {
      if (!part) continue;
      const body = upTo(upTo(part, END), /\n\s*practicals?\s*(?::|\n)/i);
      if ((body.match(new RegExp(UNIT.source, "gim")) || []).length > 1) { const u = A.parseOutline(body).filter((x) => UNIT.test(x.name)).map((x) => ({ name: x.name, topics: x.topics.filter((t) => !JUNK.test(t)) })); if (u.length > 1) return finish(u); }
      const u = finish(table ? branches(rowsOf(body.replace(/^\W*(?:s\.?\s*(?:no\.?)?)?\s*(?:lecture)?\s*topics?\s*(?:no\.?[^\n]{0,20}lectures?)?\s*(?:(?:\d{1,2}\s+){3,60})?/i, ""))) : branches([body.replace(/-\n(?=[a-z])/g, "").replace(/\n/g, " ")]));
      if (size(u)) found.push(u);
      if (found.length && size(found[0]) > 5) break;
    }
    return found.sort((a, b) => size(b) - size(a))[0] || [];
  };
  // What people paste or edit: already in units -> as it is. Copied from the handout -> read it as a handout.
  A.anyOutline = (raw, code) => { const u = A.parseOutline(raw); if (!A.looksRaw(raw) && (UNIT.test(raw) || size(u) < 10)) return u; const r = A.readSyllabus(raw, code); return r.length ? r : u; };
  // An outline saved before this reader existed, with the page's headings in it.
  A.badOutline = (o) => !!o && o.units.some((u) => u.topics.some((t) => JUNK.test(t)));
  A.shortUnit = (n) => String(n).replace(/^(?:unit|module|part)\s*[-–:.]?\s*(?:\d+|[ivx]+)\s*[-–:.]+\s*/i, "") || String(n);
})();
