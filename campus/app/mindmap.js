/* A course outline as a mind map: the course in the middle, a coloured branch for each unit, its topics as leaves.
   Returns SVG text, so the same drawing is shown, zoomed and saved as a picture. Without DOM code. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const COLOR = ["#17703c", "#1d5fc4", "#c2560a", "#7b3fa0", "#0b7a75", "#b3261e", "#8a6d00", "#c02a72"];
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const wrap = (s, n) => { const out = [""]; for (const w of String(s).split(/\s+/)) { const l = out[out.length - 1]; if (l && (l + " " + w).length > n) out.push(w); else out[out.length - 1] = l ? l + " " + w : w; } return out; };
  const text = (lines, x, y, size, lh, attr) => `<text font-size="${size}" ${attr}>${lines.map((l, i) => `<tspan x="${x}" y="${(y + (i - (lines.length - 1) / 2) * lh + size * 0.35).toFixed(1)}">${esc(l)}</tspan>`).join("")}</text>`;

  A.mindMap = (title, units, done = [], small = false) => {
    const G = small ? { uw: 124, uc: 14, us: 14, ul: 17, gap: 12, reach: 22, tw: 0, tc: 0, cw: 92, cc: 11, cs: 14 } : { uw: 230, uc: 22, us: 18, ul: 22, gap: 30, reach: 70, tw: 270, tc: 31, cw: 240, cc: 18, cs: 26 };
    const nodes = units.map((u, i) => {
      const name = wrap(A.shortUnit(u.name), G.uc).slice(0, small ? 3 : 4), h = name.length * G.ul + (small ? 14 : 24), own = u.topics.length === 1 && u.topics[0].toLowerCase() === A.shortUnit(u.name).toLowerCase(), kids = small || own ? [] : u.topics.map((t, j) => { const l = wrap(t, G.tc); return { l, j, t, h: l.length * 20 + 16 }; });
      const fs = Math.min(G.us, ((G.uw - 14) / Math.max(...name.map((l) => l.length))) * 1.72); return { i, own, name, fs, h, kids, all: Math.max(h, kids.reduce((n, k) => n + k.h, 0)), color: COLOR[i % COLOR.length], pct: u.topics.filter((t) => done.includes(t)).length / u.topics.length };
    });
    // Right side first, then left, so that both sides are about as tall.
    const total = nodes.reduce((n, u) => n + u.all + G.gap, 0), right = [], left = []; let acc = 0;
    for (const u of nodes) { if (acc + (u.all + G.gap) / 2 <= total / 2 || !right.length) right.push(u); else left.push(u); acc += u.all + G.gap; }
    const tall = (s) => s.reduce((n, u) => n + u.all + G.gap, 0), mid = wrap(title, G.cc), ch = mid.length * G.cs * 1.2 + (small ? 22 : 44);
    const H = Math.max(tall(right), tall(left), ch + 20) + (small ? 6 : 40), side = G.cw / 2 + G.reach + G.uw + (small ? 4 : 50 + G.tw + 30), W = left.length ? side * 2 : side + G.cw / 2 + 20, cx = left.length ? W / 2 : G.cw / 2 + 20, cy = H / 2;
    let lines = "", boxes = "";
    for (const [list, d] of [[right, 1], [left, -1]]) {
      let y = cy - tall(list) / 2 + G.gap / 2;
      for (const u of list) {
        const uy = y + u.all / 2, x0 = cx + (d * G.cw) / 2, x1 = x0 + d * G.reach, ux = d > 0 ? x1 : x1 - G.uw, x2 = x1 + d * G.uw;
        lines += `<path d="M${cx} ${cy}C${x1 - d * 4} ${cy} ${x0 - d * 6} ${uy} ${x1} ${uy}" stroke="${u.color}" stroke-width="${small ? 4 : 7}" fill="none" stroke-linecap="round"/>`;
        let ky = y + (u.all - u.kids.reduce((n, k) => n + k.h, 0)) / 2, leaves = "";
        for (const k of u.kids) {
          const my = ky + k.h / 2, x3 = x2 + d * 50, was = done.includes(k.t);
          lines += `<path d="M${x2} ${uy}C${x2 + d * 28} ${uy} ${x2 + d * 18} ${my} ${x3} ${my}" stroke="${u.color}" stroke-width="2.5" fill="none" opacity=".75"/>`;
          leaves += `<g data-t="${u.i},${k.j}"><rect x="${d > 0 ? x3 : x3 - G.tw}" y="${ky + 1}" width="${G.tw}" height="${k.h - 2}" rx="10" fill="${was ? "#dff0e4" : "#fff"}" fill-opacity="${was ? 1 : 0.01}"/><circle cx="${x3}" cy="${my}" r="4.5" fill="${u.color}"/>${text((was ? ["✓ " + k.l[0], ...k.l.slice(1)] : k.l), x3 + d * 13, my, 16, 20, `fill="#17201a" text-anchor="${d > 0 ? "start" : "end"}"`)}</g>`;
          ky += k.h;
        }
        boxes += `<g data-u="${u.i}"${u.own ? ` data-t="${u.i},0"` : ""} data-box="${Math.min(ux, ux + d * (50 + G.tw))},${y},${G.uw + 50 + G.tw},${u.all}"><rect x="${ux}" y="${uy - u.h / 2}" width="${G.uw}" height="${u.h}" rx="${small ? 11 : 16}" fill="${u.color}"/>${u.pct ? `<rect x="${ux + 10}" y="${uy + u.h / 2 - 5}" width="${((G.uw - 20) * u.pct).toFixed(1)}" height="3" rx="1.5" fill="#fff" opacity=".85"/>` : ""}${text(u.name, ux + G.uw / 2, uy, u.fs.toFixed(1), G.ul, 'fill="#fff" font-weight="700" text-anchor="middle"')}</g>${leaves}`;
        y += u.all + G.gap;
      }
    }
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W.toFixed(0)} ${H.toFixed(0)}" width="${W.toFixed(0)}" height="${H.toFixed(0)}" font-family="Inter,Roboto,system-ui,-apple-system,'Segoe UI',sans-serif"><rect width="100%" height="100%" fill="#fbfcf8"/>${lines}${boxes}<rect x="${cx - G.cw / 2}" y="${cy - ch / 2}" width="${G.cw}" height="${ch}" rx="${small ? 18 : 34}" fill="#17201a"/>${text(mid, cx, cy, small ? 13.5 : G.cs, G.cs * 1.2, 'fill="#ffd24a" font-weight="800" text-anchor="middle"')}</svg>`;
    return { svg, w: Math.round(W), h: Math.round(H) };
  };
})();
