/* The study desk: one course, or all of a student's courses, on a canvas that moves in every direction.
   Each day is a column of topics; a topic opens beside the canvas on a computer and over it on a phone.
   The plan (A.classPlan) and what was finished each day (A.tracker) have no DOM code. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const add = (d, n) => new Date(Date.parse(d + "T12:00:00Z") + n * 864e5).toISOString().slice(0, 10);
  // Nearest exam first, with the smallest daily reading time that still finishes every course the day before its exam.
  // list: [{ code, exam, skip }]. from: the first day that may be used, 0 for today.
  A.classPlan = (list, today, from = 0) => {
    const cs = list.map((c) => ({ ...c, n: A.daysTo(today, c.exam) })).filter((c) => c.n >= from).sort((a, b) => a.n - b.n), all = []; let sum = 0, cap = 1;
    for (const c of cs) {
      const g = A.GUIDES[c.code], skip = new Set(c.skip);
      c.slots = Math.max(1, c.n - 1 - from);   // the day before the exam is for revision
      g.units.forEach((u, i) => u.topics.forEach((t, j) => { if (!skip.has(t)) { all.push({ code: c.code, i, j, t, u: u.name, min: g.min[i][j], slots: c.slots }); sum += g.min[i][j]; } }));
      cap = Math.max(cap, sum / c.slots);
    }
    const last = cs.length ? cs[cs.length - 1].n : -1, out = Array.from({ length: Math.max(0, last - from + 1) }, (_, k) => ({ day: k + from, date: add(today, k + from), topics: [], exams: cs.filter((c) => c.n === k + from).map((c) => c.code), revise: cs.filter((c) => c.n === k + from + 1).map((c) => c.code) })); let at = 0;
    for (const t of all) { out[Math.min(t.slots - 1, Math.floor((at + t.min / 2) / cap))].topics.push(t); at += t.min; }
    return out;
  };
  // Today's list stays as it was in the morning, so that finishing a topic is seen as progress. The other days are made again.
  A.tracker = (storage) => {
    const DAY = "pantnagar-app:v1:day", LOG = "pantnagar-app:v1:studied";
    const read = (k) => { try { return JSON.parse(storage.getItem(k)) || {}; } catch { return {}; } }, write = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); } catch { /* shown until the page closes */ } };
    return {
      log: () => read(LOG),
      mark: (today, n) => { const l = read(LOG); l[today] = Math.max(0, (l[today] || 0) + n); write(LOG, l); },
      plan: (list, today) => {
        const key = list.map((c) => c.code).sort().join(), old = read(DAY), have = old.date === today ? old.lists || {} : {};
        if (!list.length) return [];
        if (!have[key]) { const p = A.classPlan(list, today); have[key] = p.length ? p[0].topics.map((t) => [t.code, t.t]) : []; write(DAY, { date: today, lists: have }); }
        const now = have[key].filter((x) => Array.isArray(x) && list.some((c) => c.code === x[0])), set = (c) => now.filter((x) => x[0] === c.code).map((x) => x[1]);
        const first = A.classPlan(list.map((c) => ({ ...c, skip: [] })), today)[0], topics = now.map(([code, t]) => { const g = A.GUIDES[code]; for (let i = 0; i < g.units.length; i++) { const j = g.units[i].topics.indexOf(t); if (j >= 0) return { code, i, j, t, u: g.units[i].name, min: g.min[i][j] }; } return null; }).filter(Boolean);
        if (!first) return [];
        return [{ ...first, topics }, ...A.classPlan(list.map((c) => ({ ...c, skip: [...c.skip, ...set(c)] })), today, 1)];
      },
    };
  };

  A.studio = ({ S, page, esc, today, dayName, examOf, outlineOf, planOf, setDone, block, homeOf, toast }) => {
    const HUES = ["#17703c", "#1d5fc4", "#a04a06", "#7b3fa0", "#0b7a75", "#b3261e"], keep = {}, enc = encodeURIComponent;
    const calm = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
    S["learn/studio"] = (_, q) => {
      const only = q.get("c") || "", codes = planOf(only), ids = only ? [only] : codes;
      if (!ids.length || (only && !A.GUIDES[only])) { location.replace("#learn"); return; }
      const title = only ? examOf(only)[1] : "My study plan", key = only || "all", st = keep[key] || (keep[key] = { view: "plan" }), hue = (c, i) => HUES[(only ? i : codes.indexOf(c)) % HUES.length];
      page(title, "", "#learn");
      const box = document.createElement("div"); box.id = "studio"; box.setAttribute("role", "main"); document.body.append(box); document.body.style.overflow = "hidden";
      box.innerHTML = `<aside><div class="st-top"><a class="back" href="${homeOf(only)}" aria-label="Back">←</a><div><h1 tabindex="-1">${esc(title)}</h1><p data-sub></p></div></div><div class="st-bar"><i></i></div><nav class="st-days" aria-label="Days"></nav><nav class="st-links">${ids.map((c) => `${only ? "" : `<b style="--c:${hue(c, 0)}">${esc(examOf(c)[1])}</b>`}<span><a href="#learn/cards?c=${enc(c)}">Flashcards</a><a href="#learn/test?c=${enc(c)}">Test</a><a href="#learn/more?c=${enc(c)}">Links</a><a href="#learn/check?c=${enc(c)}">Proofread</a></span>`).join("")}</nav></aside>
        <div class="st-view"><div class="st-board"></div></div><div class="st-tools"><button data-v="plan">Days</button><button data-v="map">Mind map</button><button data-z="0.8" aria-label="Smaller">−</button><button data-z="1.25" aria-label="Bigger">+</button><button data-fit>Fit</button></div><section class="st-read" hidden></section>`;
      const el = (s) => box.querySelector(s), view = el(".st-view"), board = el(".st-board"), reader = el(".st-read"), pts = new Map(); let x = st.x || 0, y = st.y || 0, k = st.k || 1, moved = 0, gap = 0, plan = [], open = null, size = [0, 0];
      const draw = (slow) => { board.style.transition = slow && !calm() ? "transform .3s" : ""; board.style.transform = `translate(${x}px,${y}px) scale(${k})`; view.style.backgroundPosition = `${x}px ${y}px`; view.style.backgroundSize = `${28 * k}px ${28 * k}px`; Object.assign(st, { x, y, k }); };
      const zoom = (px, py, f, slow) => { const n = Math.max(0.12, Math.min(2.5, k * f)); x = px - ((px - x) * n) / k; y = py - ((py - y) * n) / k; k = n; draw(slow); };
      const fit = (slow) => { const r = view.getBoundingClientRect(); k = Math.max(0.12, Math.min(1, (r.width - 32) / size[0], (r.height - 90) / size[1])); x = Math.max(16, (r.width - size[0] * k) / 2); y = 16; draw(slow); };
      const toEl = (n, slow) => { const r = view.getBoundingClientRect(), c = n.getBoundingClientRect(), dx = Math.min(r.width - 24, r.width / 2 + c.width / 2) - (c.right - r.left), dy = r.height / 3 - (c.top - r.top); x += dx; y += dy; draw(slow); };
      const isDone = (c, t) => outlineOf(c).done.includes(t);
      const fill = () => {
        plan = A.planFor(only); const all = ids.reduce((n, c) => n + outlineOf(c).units.reduce((m, u) => m + u.topics.length, 0), 0), done = ids.reduce((n, c) => n + outlineOf(c).done.length, 0), next = ids.map((c) => examOf(c)).filter((e) => e[2] >= today()).sort((a, b) => (a[2] < b[2] ? -1 : 1))[0], log = A.track.log();
        el("[data-sub]").textContent = `${done} of ${all} topics done${next ? ` · ${only ? "exam" : "next exam"} ${dayName(next[2])}` : ""}`; el(".st-bar i").style.width = (100 * done) / all + "%";
        const past = Object.keys(log).filter((d) => d < today() && log[d]).sort().slice(-7);
        el(".st-days").innerHTML = past.map((d) => `<span class="past"><b>${dayName(d)}</b><small>✓ ${log[d]} done</small></span>`).join("") + plan.map((d) => { const n = d.topics.length, f = d.topics.filter((t) => isDone(t.code, t.t)).length; return `<button data-day="${d.day}" class="${d.day ? "" : "now"}${n && f === n ? " full" : ""}${d.exams.length ? " exam" : ""}"><b>${d.day ? dayName(d.date) : "Today"}</b><small>${d.exams.length ? "Exam" + (n ? " · " + n : "") : !n ? (d.revise.length ? "Revise" : "Free") : d.day ? `${n} topics` : `${f} of ${n}`}</small></button>`; }).join("");
        const card = (t) => `<button class="st-card${isDone(t.code, t.t) ? " ok" : ""}${open && open.code === t.code && open.i === t.i && open.j === t.j ? " on" : ""}" data-t="${t.i},${t.j}" data-c="${esc(t.code)}" style="--c:${hue(t.code, t.i)}"><small>${esc(only ? t.u : examOf(t.code)[1])}</small><b>${esc(t.t)}</b><small>${isDone(t.code, t.t) ? "✓ Done" : t.min + " min"}</small></button>`;
        if (st.view === "plan") {
          const inPlan = new Set(plan.flatMap((d) => d.topics.map((t) => t.code + "|" + t.t))), old = ids.flatMap((code) => outlineOf(code).units.flatMap((u, i) => u.topics.map((t, j) => ({ code, i, j, t, u: u.name })))).filter((t) => isDone(t.code, t.t) && !inPlan.has(t.code + "|" + t.t));
          board.innerHTML = `<div class="st-cols">${old.length ? `<div class="st-col"><h2>Done before</h2><p>${old.length} topics</p>${old.map(card).join("")}</div>` : ""}${plan.map((d) => `<div class="st-col${d.day ? "" : " now"}" data-col="${d.day}"><h2>${d.day ? dayName(d.date) : "Today"}</h2><p>${d.topics.length ? `About ${d.topics.reduce((n, t) => n + t.min, 0)} min of reading` : d.exams.length ? "" : "No new reading"}</p>${d.exams.map((c) => `<div class="st-exam"><b>Exam</b>${esc(examOf(c)[1])}, ${examOf(c)[3] === 1 ? "morning" : "afternoon"}</div>`).join("")}${d.topics.map(card).join("")}${d.revise.map((c) => `<a class="st-card rev" href="#learn/test?c=${enc(c)}"><small>Exam tomorrow</small><b>Revise ${esc(examOf(c)[1])}</b><small>All flashcards, then two tests</small></a>`).join("")}</div>`).join("")}</div>`;
        } else board.innerHTML = `<div class="${ids.length > 1 ? "st-maps" : ""}">${ids.map((c) => { const o = outlineOf(c); return `<div class="st-map" data-c="${esc(c)}">${A.mindMap(examOf(c)[1], o.units, o.done).svg}</div>`; }).join("")}</div>`;
        size = [board.scrollWidth, board.scrollHeight];
        for (const b of box.querySelectorAll("[data-v]")) b.setAttribute("aria-pressed", b.dataset.v === st.view);
      };
      const at = (n) => { const c = board.querySelector(`[data-col="${n}"]`); if (!c) { st.view = "plan"; fill(); at(n); return; } const r = view.getBoundingClientRect(); k = Math.max(k, Math.min(1, 0.85)); draw(); const b = c.getBoundingClientRect(); x += 20 - (b.left - r.left); y += 16 - (b.top - r.top); draw(true); };
      const link = (t) => `#learn/studio?${only ? "c=" + enc(only) + "&" : ""}t=${t ? enc(t.code) + "," + t.i + "," + t.j : ""}`.replace(/[?&]t=$/, "");
      const order = () => { const seen = new Set(), l = plan.flatMap((d) => d.topics); for (const t of l) seen.add(t.code + "|" + t.t); return open && !seen.has(open.code + "|" + open.t) ? outlineOf(open.code).units.flatMap((u, i) => u.topics.map((t, j) => ({ code: open.code, i, j, t, u: u.name }))) : l; };
      const shut = () => { open = null; reader.hidden = true; reader.innerHTML = ""; box.classList.remove("reading", "full"); history.replaceState(null, "", link()); fill(); draw(); };
      const show = async (code, i, j, push = true) => {
        const u = A.GUIDES[code] && A.GUIDES[code].units[i], t = u && u.topics[j]; if (!t) return;
        const was = !!open; open = { code, i, j, t, u: u.name }; if (push) history[was ? "replaceState" : "pushState"](null, "", link(open));
        reader.hidden = false; box.classList.add("reading"); reader.innerHTML = '<p class="dim">Opening…</p>'; fill();
        let g; try { g = await A.guide(code); } catch { if (open && open.t === t) reader.innerHTML = '<p>This guide is not on this device yet. Connect once, and it stays here.</p><button class="btn" data-shut>Close</button>'; const b = reader.querySelector("[data-shut]"); if (b) b.onclick = shut; return; }
        if (!box.isConnected || !open || open.t !== t || open.code !== code) return;
        const l = order(), n = l.findIndex((z) => z.code === code && z.i === i && z.j === j), prev = l[n - 1], next = l[n + 1], done = isDone(code, t);
        reader.innerHTML = `<header><small>${esc(only ? u.name : examOf(code)[1])}</small><button data-full>${box.classList.contains("full") ? "Show canvas" : "Full page"}</button><button data-shut aria-label="Close">✕</button></header><div class="st-page"><h2 tabindex="-1">${esc(t)}</h2><div class="g-read">${g.units[i].topics[j].b.map(block).join("")}</div></div><footer><button class="btn" data-prev${prev ? "" : " disabled"}>Back</button>${done ? '<button class="btn" data-ok>Read again later</button>' : '<button class="btn main" data-ok>I can explain this</button>'}<button class="btn" data-next${next ? "" : " disabled"}>Next</button></footer>`;
        const go = (z) => z && show(z.code, z.i, z.j), b = (s) => reader.querySelector(s);
        b("[data-shut]").onclick = shut; b("[data-prev]").onclick = () => go(prev); b("[data-next]").onclick = () => go(next);
        b("[data-full]").onclick = (e) => { e.target.textContent = box.classList.toggle("full") ? "Show canvas" : "Full page"; };
        b("[data-ok]").onclick = () => { if (!setDone(code, t, !done)) { toast("Could not save on this phone."); return; } fill(); if (!done && next) go(next); else show(code, i, j); };
        const c = board.querySelector(`.st-card.on`); if (c && getComputedStyle(view).visibility !== "hidden") toEl(c, true); b("h2").focus({ preventScroll: true }); b(".st-page").scrollTop = 0;
      };
      view.onpointerdown = (e) => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 1) moved = 0; gap = 0; };
      view.onpointermove = (e) => {
        const p = pts.get(e.pointerId); if (!p) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; pts.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
        if (moved > 8 && !view.hasPointerCapture(e.pointerId)) view.setPointerCapture(e.pointerId);
        if (pts.size === 1) { x += dx; y += dy; draw(); return; }
        const [a, b] = [...pts.values()], r = view.getBoundingClientRect(), g = Math.hypot(a[0] - b[0], a[1] - b[1]); x += dx / 2; y += dy / 2; if (gap) zoom((a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, g / gap); gap = g;
      };
      view.onpointerup = view.onpointercancel = (e) => { pts.delete(e.pointerId); gap = 0; };
      // Two fingers on a touchpad move the canvas; pinching, or the wheel with Ctrl, changes the size.
      view.addEventListener("wheel", (e) => { e.preventDefault(); if (e.ctrlKey || e.metaKey) { const r = view.getBoundingClientRect(); zoom(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY / 200)); } else { const f = e.deltaMode ? 24 : 1; if (e.shiftKey && !e.deltaX) x -= e.deltaY * f; else { x -= e.deltaX * f; y -= e.deltaY * f; } draw(); } }, { passive: false });
      board.addEventListener("click", (e) => { if (moved > 8) { e.preventDefault(); return; } const c = e.target.closest("[data-t]"); if (!c) return; if (st.view === "map" && k < 0.4) { const r = view.getBoundingClientRect(); zoom(e.clientX - r.left, e.clientY - r.top, 0.9 / k, true); return; } const [i, j] = c.dataset.t.split(",").map(Number); show((c.closest("[data-c]") || c).dataset.c, i, j); });
      view.addEventListener("focusin", (e) => { view.scrollLeft = view.scrollTop = 0; if (!pts.size && e.target.matches(":focus-visible")) toEl(e.target, true); });
      el(".st-days").onclick = (e) => { const b = e.target.closest("[data-day]"); if (b) at(+b.dataset.day); };
      for (const b of box.querySelectorAll("[data-v]")) b.onclick = () => { st.view = b.dataset.v; k = 1; fill(); if (st.view === "map") fit(true); else at(0); };
      for (const b of box.querySelectorAll("[data-z]")) b.onclick = () => { const r = view.getBoundingClientRect(); zoom(r.width / 2, r.height / 2, +b.dataset.z, true); };
      el("[data-fit]").onclick = () => fit(true);
      const keyd = (e) => { if (e.target.matches && e.target.matches("input,textarea,select")) return; if (e.key === "Escape" && open) shut(); else if (open && (e.key === "ArrowRight" || e.key === "ArrowLeft")) { const b = reader.querySelector(e.key === "ArrowRight" ? "[data-next]" : "[data-prev]"); if (b) b.click(); } };
      const close = () => { box.remove(); document.body.style.overflow = ""; removeEventListener("hashchange", close); removeEventListener("keydown", keyd); };
      addEventListener("hashchange", close); addEventListener("keydown", keyd);
      fill(); if (st.x == null) at(0); else draw();
      for (const c of ids) A.guide(c).catch(() => {});
      const t = q.get("t"); if (t) { const p = t.split(","); show(p[0], +p[1], +p[2], false); } else el("h1").focus({ preventScroll: true });
    };
  };
})();
