/* Complete study guides: everything a student needs until the exam, inside the app. Reading for each topic, a plan by day,
   a mind map, cards, a practice test and links to go further. The text of a guide is fetched once and kept for offline use.
   The model part has no DOM code; the screens are added by A.learnScreens (called from app.js). */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), G = window.CAMPUS_GUIDES || {}, got = {};
  A.GUIDES = Object.fromEntries(Object.entries(G).map(([c, g]) => [c, { ...g, units: g.units.map(([name, ...topics]) => ({ name, topics })) }]));
  // Classes whose courses are all here. A course appears under its class as soon as its guide exists.
  A.CLASSES = { food: { name: "Food Technology", codes: ["AECN307", "AECN368", "AFTN311", "AFTN312", "AFTN313", "AFTN314", "AFTN315", "AFTN316"] } };
  A.guideNow = (code) => got[code] || null;
  A.guide = async (code) => {
    if (got[code] || !A.GUIDES[code]) return got[code] || null;
    const url = `guides/${code}.json`, store = window.caches ? await caches.open("campus-guides").catch(() => null) : null; let r = null;
    try { r = await fetch(url, { cache: "no-cache" }); if (!r.ok) r = null; else if (store) store.put(url, r.clone()).catch(() => {}); } catch { /* offline */ }
    if (!r && store) r = await store.match(url);
    if (!r) throw new Error("offline");
    return (got[code] = await r.json());
  };
  A.guideCards = (code) => (got[code] ? got[code].cards.map(([q, a, why, trap], i) => ({ id: `G-${code}-${i + 1}`, q, a, why, trap })) : []);
  // Spreads what is left over the days before the exam by reading time, keeping the last day free for revision when there is one.
  A.dayPlan = (code, done, today, exam) => {
    const g = A.GUIDES[code], days = A.daysTo(today, exam), known = new Set(done), left = [];
    g.units.forEach((u, i) => u.topics.forEach((t, j) => { if (!known.has(t)) left.push({ i, j, t, u: u.name, min: g.min[i][j] }); }));
    if (days < 0) return [];
    const n = Math.max(1, days - 1), total = left.reduce((s, t) => s + t.min, 0), out = Array.from({ length: Math.min(n, Math.max(1, left.length)) }, () => []); let sum = 0;
    for (const t of left) { out[Math.min(out.length - 1, Math.floor(((sum + t.min / 2) / (total || 1)) * out.length))].push(t); sum += t.min; }
    return out.map((topics, d) => ({ day: d, topics, min: topics.reduce((s, t) => s + t.min, 0) }));
  };
  A.pickTest = (quiz, n = 10, rnd = Math.random) => {
    const mix = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    return mix(quiz).slice(0, n).map(([q, right, x, y, z, why]) => ({ q, right, why, options: mix([right, x, y, z]) }));
  };

  A.learnScreens = ({ S, app, page, esc, ul, link, db, today, dayName, toast, examOf, outlineOf, myCodes, setCodes, openMindMap }) => {
    const $ = (s) => app.querySelector(s), enc = encodeURIComponent, home = (c) => "#learn/" + enc(c);
    const AI = "Written with AI from the course outline. No teacher has checked it yet. If your class notes differ, follow your teacher.";
    // Runs draw() now if the guide is here, otherwise after fetching it.
    const withGuide = (code, title, back, draw) => {
      if (A.guideNow(code)) { draw(A.guideNow(code)); return; }
      const at = location.hash; page(title, '<p class="dim">Opening the guide…</p>', back);
      A.guide(code).then((g) => { if (location.hash === at) draw(g); }).catch(() => { if (location.hash === at) { page(title, '<p>This guide is not on your phone yet. Connect once, and it stays here.</p><button class="btn main" data-again>Try again</button>', back); $("[data-again]").onclick = () => withGuide(code, title, back, draw); } });
    };
    const block = ([k, v, a]) => k === "p" ? `<p>${esc(v)}</p>` : k === "key" ? `<p class="g-key">${esc(v)}</p>` : k === "eg" ? `<p class="g-eg"><b>Example</b>${esc(v)}</p>` : k === "ask" ? `<details class="g-ask"><summary>${esc(v)}</summary><p>${esc(a)}</p></details>`
      : k === "list" ? `<ul class="g-list">${v.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : k === "steps" ? `<ol class="g-list">${v.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`
      : `<div class="g-table"><table><tr>${v[0].map((x) => `<th>${esc(x)}</th>`).join("")}</tr>${v.slice(1).map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</table></div>`;
    const setDone = (code, t, on) => { const o = outlineOf(code), done = on ? [...new Set([...o.done, t])] : o.done.filter((x) => x !== t); return db.put("outlines", { ...o, id: o.id === "official-outline" ? A.newId("O") : o.id, at: o.at || Date.now(), done }); };
    const read = (code, t) => `#learn/read?c=${enc(code)}&t=${t.i},${t.j}`;
    const todo = (code, list) => ul(list.map((t) => link(read(code, t), t.t, `${t.u} · ${t.min} min`)).join(""));

    A.guideHome = (code) => {
      const ex = examOf(code), o = outlineOf(code), g = A.GUIDES[code], plan = A.dayPlan(code, o.done, today(), ex[2]), all = o.units.reduce((n, u) => n + u.topics.length, 0), days = A.daysTo(today(), ex[2]);
      const due = A.guideNow(code) ? A.dueCards(A.guideCards(code), db.all("marks"), today()).length : g.cards, now = plan[0] && plan[0].topics;
      if (!A.guideNow(code)) A.guide(code).catch(() => {});   // so that it is there when the internet is not
      page(ex[1], `<p class="dim">${esc(code)} · ${dayName(ex[2])}, ${ex[3] === 1 ? "morning" : "afternoon"}</p>
        ${/^Incomplete/.test(g.source) ? '<div class="note"><b>Part of this course is missing.</b> We received only some pages of the outline. The rest is added when the other pages come.</div>' : ""}<div class="card"><div class="big">${days < 0 ? "Done" : days === 0 ? "Today" : days === 1 ? "Tomorrow" : days + " days"}</div><p>${o.done.length} of ${all} topics done.${now && now.length ? ` Today: <b>${now.length} topics, about ${plan[0].min} minutes</b> of reading.` : " Now revise with cards and a test."}</p></div>
        ${now && now.length ? `<h2>Today</h2>${todo(code, now.slice(0, 5))}<a class="btn main" href="${read(code, now[0])}">${o.done.length ? "Continue reading" : "Start reading"}</a><a class="btn" href="#learn/plan?c=${enc(code)}" style="width:100%">See the plan for every day</a>` : ""}
        <h2>Test yourself</h2>${ul(link(`#learn/cards?c=${enc(code)}`, "Flashcards", due ? `${due} for today` : "Done for today") + link(`#learn/test?c=${enc(code)}`, "Practice test", `10 questions out of ${g.quiz}, with reasons`))}
        <h2>Mind map</h2><button class="mm" data-mm aria-label="Open the mind map">${A.mindMap(ex[1], o.units, o.done, true).svg}<b>Open the full map</b></button>
        <h2>All topics</h2><div class="card" style="padding:6px 14px">${o.units.map((u, i) => { const n = u.topics.filter((t) => o.done.includes(t)).length; return `<details style="--c:${["#17703c", "#1d5fc4", "#a04a06", "#7b3fa0", "#0b7a75", "#b3261e"][i % 6]}"><summary class="unit"><i></i><span>${esc(u.name)}</span><small class="tag${n === u.topics.length ? " g" : ""}">${n}/${u.topics.length}</small></summary><ul class="kids">${u.topics.map((t, j) => `<li><button data-t="${i},${j}" aria-pressed="${o.done.includes(t)}">${esc(t)}</button></li>`).join("")}</ul></details>`; }).join("")}</div>
        <h2>Go further</h2>${ul(link(`#learn/more?c=${enc(code)}`, "Books, courses and data", "Free links, when you want more"))}<a class="btn" href="#learn/card?c=${enc(code)}">Write my own card</a><p class="dim">${esc(g.source)} ${AI}</p>`, "#learn");
      const go = (t) => { location.hash = `#learn/read?c=${enc(code)}&t=${t}`; };
      for (const b of app.querySelectorAll("[data-t]")) if (b.tagName === "BUTTON") b.onclick = () => go(b.dataset.t);
      $("[data-mm]").onclick = () => openMindMap(ex[1], o, go);
    };
    S["learn/read"] = (_, q) => {
      const code = q.get("c"), ex = examOf(code), [i, j] = String(q.get("t")).split(",").map(Number); if (!ex || !A.GUIDES[code]) { S.learn(); return; }
      withGuide(code, ex[1], home(code), (g) => {
        const u = g.units[i], t = u && u.topics[j]; if (!t) { location.replace(home(code)); return; }
        const flat = g.units.flatMap((x, a) => x.topics.map((y, b) => ({ i: a, j: b, t: y.t }))), at = flat.findIndex((x) => x.i === i && x.j === j), next = flat[at + 1], was = outlineOf(code).done.includes(t.t);
        page(t.t, `<p class="dim">${esc(u.name)} · ${at + 1} of ${flat.length}</p><div class="g-read">${t.b.map(block).join("")}</div>
          <button class="btn main" data-ok>${was ? "Next topic" : "I can explain this"}</button>${was ? '<button class="btn" data-not>I need this again</button>' : next ? `<a class="btn" href="${read(code, next)}">Skip for now</a>` : ""}${next ? `<p class="dim">Next: ${esc(next.t)}</p>` : ""}`, home(code));
        $("[data-ok]").onclick = () => { if (!was && !setDone(code, t.t, true)) toast("Could not save on this phone."); location.hash = next ? read(code, next) : home(code); };
        const n = $("[data-not]"); if (n) n.onclick = () => { setDone(code, t.t, false); toast("It is back in your plan."); location.hash = home(code); };
      });
    };
    S["learn/plan"] = (_, q) => {
      const code = q.get("c"), ex = examOf(code); if (!ex || !A.GUIDES[code]) { S.learn(); return; }
      const plan = A.dayPlan(code, outlineOf(code).done, today(), ex[2]), name = (d) => (d === 0 ? "Today" : dayName(new Date(Date.parse(today() + "T12:00:00Z") + d * 864e5).toISOString().slice(0, 10))), days = A.daysTo(today(), ex[2]);
      page("My plan", `<p>${esc(ex[1])}, ${dayName(ex[2])}. The plan makes itself again each day from what you have finished.</p>${plan.map((d) => `<h2>${name(d.day)}</h2>${d.topics.length ? `<p class="dim">About ${d.min} minutes of reading, then the flashcards</p>${todo(code, d.topics)}` : "<p>Flashcards and a practice test.</p>"}`).join("")}${days > 1 ? `<h2>${name(days - 1)}</h2><p>Revise only: all flashcards, two practice tests, the mind map from memory on a blank page.</p>` : ""}`, home(code));
    };
    S["learn/test"] = (_, q) => {
      const code = q.get("c"), ex = examOf(code); if (!ex || !A.GUIDES[code]) { S.learn(); return; }
      withGuide(code, "Practice test", home(code), (g) => {
        const run = A.pickTest(g.quiz), wrong = []; let k = 0;
        const step = () => {
          const c = run[k];
          if (!c) { const r = run.length - wrong.length; page("Practice test", `<div class="card"><div class="big">${r} of ${run.length}</div><p>${wrong.length ? "Read these once more, then try again." : "All right. Take another test tomorrow."}</p></div>${wrong.map((w) => `<div class="card"><b>${esc(w.q)}</b><p>${esc(w.right)}</p><p class="dim">${esc(w.why)}</p></div>`).join("")}<button class="btn main" data-more>Another test</button><a class="btn" href="${home(code)}">Back to the course</a>`, home(code)); $("[data-more]").onclick = () => S["learn/test"](_, q); return; }
          page("Practice test", `<p class="dim">Question ${k + 1} of ${run.length}</p><p class="g-q">${esc(c.q)}</p><div class="g-opts">${c.options.map((o, n) => `<button class="btn" data-n="${n}">${esc(o)}</button>`).join("")}</div><div data-why role="status"></div>`, home(code));
          for (const b of app.querySelectorAll("[data-n]")) b.onclick = () => {
            const ok = c.options[+b.dataset.n] === c.right; if (!ok) { wrong.push(c); b.classList.add("bad"); }
            for (const x of app.querySelectorAll("[data-n]")) { x.disabled = true; if (c.options[+x.dataset.n] === c.right) x.classList.add("good"); }
            $("[data-why]").innerHTML = `<p><b>${ok ? "Right." : "Not this one."}</b> ${esc(c.why)}</p><button class="btn main" data-next>${k + 1 < run.length ? "Next question" : "See my result"}</button>`; $("[data-next]").onclick = () => { k++; step(); }; $("[data-next]").focus();
          };
        };
        step();
      });
    };
    S["learn/more"] = (_, q) => {
      const code = q.get("c"), ex = examOf(code); if (!ex || !A.GUIDES[code]) { S.learn(); return; }
      withGuide(code, "Go further", home(code), (g) => { const by = new Map(); for (const [h, ...l] of g.links) by.set(h, [...(by.get(h) || []), l]); page("Go further", `<p>You do not need these for the exam. They are here for when you want to know more. They open outside the app.</p>${[...by].map(([h, ls]) => `<h2>${esc(h)}</h2>${ul(ls.map(([n, u, x]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener"><span><b>${esc(n)}</b><small>${esc(x)}</small></span><span class="go" aria-hidden="true">↗</span></a></li>`).join(""))}`).join("")}`, home(code)); });
    };
    S["learn/class"] = (_, q) => {
      const c = A.CLASSES[q.get("k")]; if (!c) { S.learn(); return; }
      const rows = c.codes.map((x) => [x, examOf(x)]).filter(([, e]) => e).sort((a, b) => (a[1][2] < b[1][2] ? -1 : 1)), ready = rows.filter(([x, e]) => A.GUIDES[x] && e[2] >= today()), mine = myCodes(), missing = ready.filter(([x]) => !mine.includes(x));
      const now = ready.map(([x, e]) => ({ x, e, p: A.dayPlan(x, outlineOf(x).done, today(), e[2])[0] })).filter((d) => d.p && d.p.topics.length);
      page(c.name, `<p>Everything for your exams is here: reading, a plan for each day, mind maps, flashcards and practice tests. It works without internet after the first time.</p>${missing.length ? '<button class="btn main" data-all>Add these to my exams</button>' : ""}
        ${now.length ? `<h2>Today</h2>${ul(now.slice(0, 3).map((d) => link(read(d.x, d.p.topics[0]), d.p.topics[0].t, `${d.e[1]} · ${d.p.topics.length} topics today, ${d.p.min} min`)).join(""))}` : ""}
        <h2>Courses</h2>${ul(rows.map(([x, e]) => { const o = A.GUIDES[x] && outlineOf(x), n = A.daysTo(today(), e[2]); return link(home(x), e[1], o ? `${/^Incomplete/.test(A.GUIDES[x].source) ? "Part of the course · " : ""}${o.done.length} of ${o.units.reduce((s, u) => s + u.topics.length, 0)} topics done` : "Guide not ready. Send us the outline", n < 0 ? "Done" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : n + " days", n < 3 ? "w" : ""); }).join(""))}<p class="dim">${AI}</p>`, "#learn");
      const b = $("[data-all]"); if (b) b.onclick = () => { setCodes([...mine, ...missing.map(([x]) => x)]); for (const [x] of ready) A.guide(x).catch(() => {}); toast("Added. The guides are being saved on this phone."); S["learn/class"](_, q); };
    };
    A.classList = () => Object.entries(A.CLASSES).map(([k, c]) => { const n = c.codes.filter((x) => A.GUIDES[x]).length; return n ? link(`#learn/class?k=${k}`, c.name, `${n} ${n === 1 ? "course" : "courses"} ready, with a plan for each day`) : ""; }).join("");
  };
})();
