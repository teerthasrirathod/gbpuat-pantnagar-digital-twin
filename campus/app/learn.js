/* Complete study guides: everything a student needs until the exam, inside the app. Reading for each topic, a plan by day (studio.js),
   a mind map, cards, a practice test and links to go further. The text of a guide is fetched once and kept for offline use.
   The model part has no DOM code; the screens are added by A.learnScreens (called from app.js). */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), G = window.CAMPUS_GUIDES || {}, got = {};
  A.GUIDES = Object.fromEntries(Object.entries(G).map(([c, g]) => [c, { ...g, units: g.units.map(([name, ...topics]) => ({ name, topics })) }]));
  // Classes, by year. The first digit of a university course code is its year. A course gets its guide as soon as one exists;
  // until then it is listed with its exam day. Students add the papers that are missing (table class_papers).
  A.CLASSES = { food: { name: "Food Technology", years: { 1: ["AFTN111", "AFTN112"], 2: ["AFTN211", "AFTN212", "AFTN213"], 3: ["AECN307", "AECN368", "AFTN311", "AFTN312", "AFTN313", "AFTN314", "AFTN315", "AFTN316"], 4: [] } },
    agri: { name: "Agriculture", years: { 1: [], 2: ["AECN202", "APAN223", "APAN225"], 3: ["AACN306", "AGPN311", "APHN314", "APPN312", "APVN311"], 4: [] } } };
  for (const c of Object.values(A.CLASSES)) c.codes = Object.values(c.years).flat();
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
  A.pickTest = (quiz, n = 10, rnd = Math.random) => {
    const mix = (a) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
    return mix(quiz).slice(0, n).map(([q, right, x, y, z, why]) => ({ q, right, why, options: mix([right, x, y, z]) }));
  };

  A.learnScreens = ({ S, app, page, esc, ul, link, db, storage, today, dayName, toast, examOf, outlineOf, myCodes, setCodes, findExams, openMindMap }) => {
    const $ = (s) => app.querySelector(s), C = A.cloud, enc = encodeURIComponent, home = (c) => "#learn/" + enc(c);
    const AI = "Written with AI from the course outline. If your class notes differ, follow your teacher.";
    // Runs draw() now if the guide is here, otherwise after fetching it.
    const withGuide = (code, title, back, draw) => {
      if (A.guideNow(code)) { draw(A.guideNow(code)); return; }
      const at = location.hash; page(title, '<p class="dim">Opening the guide…</p>', back);
      A.guide(code).then((g) => { if (location.hash === at) draw(g); }).catch(() => { if (location.hash === at) { page(title, '<p>This guide is not on your phone yet. Connect once, and it stays here.</p><button class="btn main" data-again>Try again</button>', back); $("[data-again]").onclick = () => withGuide(code, title, back, draw); } });
    };
    const block = ([k, v, a]) => k === "p" ? `<p>${esc(v)}</p>` : k === "key" ? `<p class="g-key">${esc(v)}</p>` : k === "eg" ? `<p class="g-eg"><b>Example</b>${esc(v)}</p>` : k === "ask" ? `<details class="g-ask"><summary>${esc(v)}</summary><p>${esc(a)}</p></details>`
      : k === "list" ? `<ul class="g-list">${v.map((x) => `<li>${esc(x)}</li>`).join("")}</ul>` : k === "steps" ? `<ol class="g-list">${v.map((x) => `<li>${esc(x)}</li>`).join("")}</ol>`
      : `<div class="g-table"><table><tr>${v[0].map((x) => `<th>${esc(x)}</th>`).join("")}</tr>${v.slice(1).map((r) => `<tr>${r.map((x) => `<td>${esc(x)}</td>`).join("")}</tr>`).join("")}</table></div>`;
    // A student's own courses share one plan. A course outside them, or a visitor without any, is planned alone.
    const planOf = (code) => { const up = (l) => l.filter((x) => { const e = examOf(x); return A.GUIDES[x] && e && e[2] >= today(); }), my = up(myCodes()); return code ? (my.includes(code) ? my : up([code])) : my; };
    A.track = A.tracker(storage);
    A.planFor = (code) => { const p = A.track.plan(planOf(code).map((x) => ({ code: x, exam: examOf(x)[2], skip: outlineOf(x).done })), today()); if (!code) return p; const n = A.daysTo(today(), examOf(code)[2]); return p.filter((d) => d.day <= n).map((d) => ({ ...d, topics: d.topics.filter((t) => t.code === code), exams: d.exams.filter((x) => x === code), revise: d.revise.filter((x) => x === code) })); };
    const wide = () => matchMedia("(min-width: 1000px)").matches;
    const setDone = (code, t, on) => { const was = outlineOf(code).done.includes(t); if (was === on) return true; A.track.mark(today(), on ? 1 : -1); return putDone(code, t, on); };
    const putDone = (code, t, on) => { const o = outlineOf(code), done = on ? [...new Set([...o.done, t])] : o.done.filter((x) => x !== t); return db.put("outlines", { ...o, id: o.id === "official-outline" ? A.newId("O") : o.id, at: o.at || Date.now(), done }); };
    const read = (code, t) => `#learn/read?c=${enc(code)}&t=${t.i},${t.j}`;
    const todo = (code, list) => ul(list.map((t) => link(read(code, t), t.t, `${t.u} · ${t.min} min`)).join(""));

    A.guideHome = (code) => {
      if (wide()) { location.replace("#learn/studio?c=" + enc(code)); return; }
      const ex = examOf(code), o = outlineOf(code), g = A.GUIDES[code], plan = A.planFor(code), all = o.units.reduce((n, u) => n + u.topics.length, 0), days = A.daysTo(today(), ex[2]);
      const due = A.guideNow(code) ? A.dueCards(A.guideCards(code), db.all("marks"), today()).length : g.cards, list = plan[0] ? plan[0].topics : [], now = list.filter((t) => !o.done.includes(t.t)), mins = now.reduce((n, t) => n + t.min, 0), first = plan.find((d) => d.day && d.topics.length), left = all - o.done.length;
      if (!A.guideNow(code)) A.guide(code).catch(() => {});   // so that it is there when the internet is not
      page(ex[1], `<p class="dim">${esc(code)} · ${dayName(ex[2])}, ${ex[3] === 1 ? "morning" : "afternoon"}</p>
        ${/^Incomplete/.test(g.source) ? '<div class="note"><b>Part of this course is missing.</b> We received only some pages of the outline. The rest is added when the other pages come.</div>' : ""}<div class="card"><div class="big">${days < 0 ? "Done" : days === 0 ? "Today" : days === 1 ? "Tomorrow" : days + " days"}</div><p>${o.done.length} of ${all} topics done.${now.length ? ` Today: <b>${now.length} topics, about ${mins} minutes</b> of reading.` : !left || days < 0 ? " Now revise with cards and a test." : list.length ? " <b>Today's reading is done.</b>" : first ? ` Its reading starts on <b>${dayName(first.date)}</b>, after your nearer exams.` : ""}</p></div>
        ${now.length ? `<h2>Today</h2>${todo(code, now.slice(0, 5))}<a class="btn main" href="${read(code, now[0])}">${o.done.length ? "Continue reading" : "Start reading"}</a>` : left && days >= 0 ? (() => { const u = o.units.findIndex((z) => z.topics.some((t) => !o.done.includes(t))), t = o.units[u].topics.findIndex((z) => !o.done.includes(z)); return `<a class="btn main" href="${read(code, { i: u, j: t })}">Read ahead</a>`; })() : ""}<a class="btn" href="#learn/studio?c=${enc(code)}" style="width:100%">Open the plan on a canvas</a><div data-checks></div>
        <h2>Test yourself</h2>${ul(link(`#learn/cards?c=${enc(code)}`, "Flashcards", due ? `${due} for today` : "Done for today") + link(`#learn/test?c=${enc(code)}`, "Quiz", `${g.quiz} questions, by topic or timed`) + link(`#learn/paper?c=${enc(code)}`, "Practice paper", "Written questions, with answers"))}
        <h2>Mind map</h2><button class="mm" data-mm aria-label="Open the mind map">${A.mindMap(ex[1], o.units, o.done, true).svg}<b>Open the full map</b></button>
        <h2>All topics</h2><div class="card" style="padding:6px 14px">${o.units.map((u, i) => { const n = u.topics.filter((t) => o.done.includes(t)).length; return `<details style="--c:${["#17703c", "#1d5fc4", "#a04a06", "#7b3fa0", "#0b7a75", "#b3261e"][i % 6]}"><summary class="unit"><i></i><span>${esc(u.name)}</span><small class="tag${n === u.topics.length ? " g" : ""}">${n}/${u.topics.length}</small></summary><ul class="kids">${u.topics.map((t, j) => `<li><button data-t="${i},${j}" aria-pressed="${o.done.includes(t)}">${esc(t)}</button></li>`).join("")}</ul></details>`; }).join("")}</div>
        <h2>Go further</h2>${ul(link(`#learn/more?c=${enc(code)}`, "Books, courses and data", "Free links, when you want more"))}<a class="btn" href="#learn/card?c=${enc(code)}">Write my own card</a><p class="dim">${esc(g.source)} ${AI}</p>`, "#learn");
      checks(code);
      const go = (t) => { location.hash = `#learn/read?c=${enc(code)}&t=${t}`; };
      for (const b of app.querySelectorAll("[data-t]")) if (b.tagName === "BUTTON") b.onclick = () => go(b.dataset.t);
      $("[data-mm]").onclick = () => openMindMap(ex[1], o, go);
    };
    S["learn/read"] = (_, q) => {
      const code = q.get("c"), ex = examOf(code), [i, j] = String(q.get("t")).split(",").map(Number); if (!ex || !A.GUIDES[code]) { S.learn(); return; }
      if (wide()) { location.replace(`#learn/studio?c=${enc(code)}&t=${enc(code)},${i},${j}`); return; }
      withGuide(code, ex[1], home(code), (g) => {
        const u = g.units[i], t = u && u.topics[j]; if (!t) { location.replace(home(code)); return; }
        const flat = g.units.flatMap((x, a) => x.topics.map((y, b) => ({ i: a, j: b, t: y.t }))), at = flat.findIndex((x) => x.i === i && x.j === j), next = flat[at + 1], was = outlineOf(code).done.includes(t.t);
        page(t.t, `<p class="dim">${esc(u.name)} · ${at + 1} of ${flat.length}</p><div class="g-read">${t.b.map(block).join("")}</div>
          <button class="btn main" data-ok>${was ? "Next topic" : "I can explain this"}</button>${was ? '<button class="btn" data-not>I need this again</button>' : next ? `<a class="btn" href="${read(code, next)}">Skip for now</a>` : ""}${next ? `<p class="dim">Next: ${esc(next.t)}</p>` : ""}`, home(code));
        $("[data-ok]").onclick = () => { if (!was && !setDone(code, t.t, true)) toast("Could not save on this phone."); location.hash = next ? read(code, next) : home(code); };
        const n = $("[data-not]"); if (n) n.onclick = () => { setDone(code, t.t, false); toast("It is back in your plan."); location.hash = home(code); };
      });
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
    const HOURS = { 1: "Morning", 2: "Afternoon" }, YEAR = ["", "First year", "Second year", "Third year", "Fourth year"], PAPERS = "pantnagar-app:v1:papers", YKEY = "pantnagar-app:v1:classyear";
    const kept = (k, d) => { try { return JSON.parse(storage.getItem(k)) || d; } catch { return d; } }, keep = (k, v) => { try { storage.setItem(k, JSON.stringify(v)); } catch { /* shown until the page closes */ } };
    S["learn/class"] = (_, q) => {
      const k = q.get("k"), c = A.CLASSES[k]; if (!c) { S.learn(); return; }
      const own = C && C.profile && /^[1-4]/.test(C.profile.year || "") ? +C.profile.year[0] : 3, y = +q.get("y") || kept(YKEY, 0) || own; if (q.get("y")) keep(YKEY, y);
      page(c.name, `<div class="g-years" role="group" aria-label="Year">${[1, 2, 3, 4].map((n) => `<a href="#learn/class?k=${k}&y=${n}"${n === y ? ' aria-current="true"' : ""}>${YEAR[n]}</a>`).join("")}</div><div data-days></div><h2>Is an exam missing?</h2><p>Add it here. Everyone in ${esc(c.name)}, ${YEAR[y].toLowerCase()}, will see it.</p><input type="search" data-q placeholder="Course code or name" aria-label="Course code or name" autocomplete="off"><div data-found></div><p class="dim">Dates are from the university's exam list. Check the notices again the day before. The guides were ${AI[0].toLowerCase() + AI.slice(1)}</p>`, "#learn");
      let extra = kept(PAPERS, {})[k] || [];
      const draw = () => {
        const box = $("[data-days]"); if (!box) return;
        const added = extra.filter((x) => x.year === y && !c.years[y].includes(x.code)), rows = [...c.years[y], ...added.map((x) => x.code)].map((x) => examOf(x)).filter(Boolean).sort((a, b) => (a[2] + a[3] < b[2] + b[3] ? -1 : 1)), mine = myCodes(), missing = rows.filter((e) => e[2] >= today() && !mine.includes(e[0])), days = [...new Set(rows.map((e) => e[2]))], some = planOf("").length, ready = rows.some((e) => A.GUIDES[e[0]]);
        const row = (e) => { const o = outlineOf(e[0]), a = added.find((x) => x.code === e[0]), n = o ? o.units.reduce((s, u) => s + u.topics.length, 0) : 0; return `<li><a href="${home(e[0])}"><span class="mid"><b>${esc(e[1])}</b><small>${HOURS[e[3]]} · ${esc(e[0])}</small><small>${A.GUIDES[e[0]] ? `${/^Incomplete/.test(A.GUIDES[e[0]].source) ? "Part of the course · " : ""}${o.done.length} of ${n} topics done` : o ? "Topics are here" : "No study guide yet"}</small></span><span class="go" aria-hidden="true">›</span></a>${a && C && a.person === C.uid() ? `<button class="btn stop" data-drop="${esc(e[0])}">Take off the list</button>` : ""}</li>`; };
        box.innerHTML = `${some && ready ? '<a class="btn main" href="#learn/studio">Open my study plan</a>' : ""}${missing.length ? `<button class="btn${some && ready ? "" : " main"}" data-all>Add ${missing.length === 1 ? "this one" : `these ${missing.length}`} to my exams</button>` : ""}${days.map((d) => { const n = A.daysTo(today(), d); return `<h2 class="g-day">${dayName(d)}<small>${n < 0 ? "Done" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : "In " + n + " days"}</small></h2>${ul(rows.filter((e) => e[2] === d).map(row).join(""))}`; }).join("") || `<p>We do not have the exams of this year yet. Search below and add the first one.</p>`}`;
        const b = $("[data-all]"); if (b) b.onclick = () => { setCodes([...mine, ...missing.map((e) => e[0])]); for (const e of rows) if (A.GUIDES[e[0]]) A.guide(e[0]).catch(() => {}); toast("Added to your exams."); draw(); };
        for (const b of box.querySelectorAll("[data-drop]")) b.onclick = async () => { b.disabled = true; try { await C.dropPaper(k, y, b.dataset.drop); extra = extra.filter((x) => !(x.year === y && x.code === b.dataset.drop)); draw(); } catch (e) { b.disabled = false; toast(C.say(e)); } };
      };
      const load = () => { if (!C || !C.session) return; const at = location.hash; C.papers(k).then((l) => { extra = l; keep(PAPERS, { ...kept(PAPERS, {}), [k]: l }); if (location.hash === at) draw(); }).catch(() => { /* offline: what was last seen */ }); };
      const f = $("[data-q]"), found = $("[data-found]");
      f.oninput = () => { const hit = findExams(f.value).slice(0, 8), on = new Set([...c.years[y], ...extra.filter((x) => x.year === y).map((x) => x.code)]); found.innerHTML = hit.length ? ul(hit.map((e) => `<li><div class="row"><span><b>${esc(e[1])}</b><small>${esc(e[0])} · ${dayName(e[2])}, ${HOURS[e[3]].toLowerCase()}</small></span>${on.has(e[0]) ? '<span class="tag g">On the list</span>' : `<button class="btn" data-add="${esc(e[0])}">Add</button>`}</div></li>`).join("")) : f.value.trim().length > 1 ? '<p class="dim">Not in the university\'s exam list. Try only the letters and numbers of the code.</p>' : ""; };
      found.onclick = async (e) => { const b = e.target.closest("[data-add]"); if (!b) return; if (!C || !C.session) { toast("Log in first."); return; } b.disabled = true; try { await C.addPaper(k, y, b.dataset.add); setCodes([...myCodes(), b.dataset.add]); extra = [...extra, { year: y, code: b.dataset.add, person: C.uid() }]; f.value = ""; found.innerHTML = ""; toast("Added for your class and to your exams."); draw(); } catch (x) { b.disabled = false; toast(C.say(x)); } };
      draw(); load();
    };

    // --- Proofreading: who approved a guide, and what should change ---
    const named = (r, i) => `<li><a href="${r.me ? "#me" : "#chats/p." + r.id}"><span class="mid"><b>Approved by ${i + 1}: ${esc(r.name)}</b><small>${r.as_a === "teacher" ? (r.sure ? "Teacher, confirmed" : "Says: teacher") : "Student"}${r.line ? " · " + esc(r.line) : ""}</small></span><span class="tag">${r.me ? "You" : "Message"}</span></a></li>`;
    const checks = (code) => {
      const box = $("[data-checks]"); if (!box) return;
      box.innerHTML = `<h2>Is this right?</h2><p>This was written by AI. We want any teacher or student of this course to proofread it.</p><div data-who></div><a class="btn" href="#learn/check?c=${enc(code)}" style="width:100%">Proofread this course</a>`;
      if (C && C.session) C.checks(code).then((v) => { const w = box.querySelector("[data-who]"); if (v && w) w.innerHTML = (v.ok.length ? ul(v.ok.map(named).join("")) : '<p class="dim">Nobody has approved it yet.</p>') + (v.changes ? `<p class="dim">${v.changes} ${v.changes === 1 ? "person has" : "people have"} suggested changes.</p>` : ""); }).catch(() => {});
    };
    S["learn/check"] = (_, q) => {
      const code = q.get("c"), ex = examOf(code), as = q.get("as"); if (!ex || !A.GUIDES[code]) { S.learn(); return; }
      if (!C || !C.session) { page("Proofread", '<p>Log in first, so that we know who checked it.</p><a class="btn main" href="#signin">Log in</a>', home(code)); return; }
      const url = (r) => `#learn/check?c=${enc(code)}&as=${r}`;
      page("Proofread", `<p><b>${esc(ex[1])}</b></p><p>This was written by AI. We want any teacher or student of this course to proofread it.</p>
        ${as === "student" || as === "teacher" ? `<div class="note">You are proofreading as a <b>${as}</b>. Your name is shown under the course, and others in the app can message you about it.</div><a class="btn" href="${home(code)}" style="width:100%">Read the course first</a><button class="btn main" data-yes>I approve this</button><button class="btn" data-no style="width:100%">I do not approve. Suggest changes</button><form hidden><label>Which topic?<select name="topic"><option value="">The whole course</option>${A.GUIDES[code].units.map((u) => `<optgroup label="${esc(u.name)}">${u.topics.map((t) => `<option>${esc(t)}</option>`).join("")}</optgroup>`).join("")}</select></label><label>What should change?<textarea name="words" maxlength="800" required placeholder="What is wrong, and what is right?"></textarea></label><p class="err" role="alert"></p><button class="btn main">Send my changes</button><p class="dim">This goes to Teertha as a message in the app. The answer comes to your messages.</p></form>` : `<a class="btn main" href="${url("student")}">I am a student</a><a class="btn main" href="${url("teacher")}">I am a teacher</a>`}
        <h2>Who approved it</h2><div data-who><p class="dim">Loading…</p></div>`, as ? "#learn/check?c=" + enc(code) : home(code));
      const load = () => { const at = location.hash; C.checks(code).then((v) => { if (location.hash === at) $("[data-who]").innerHTML = (v.ok.length ? ul(v.ok.map(named).join("")) : "<p>Nobody yet. You can be the first.</p>") + (v.changes ? `<p class="dim">${v.changes} ${v.changes === 1 ? "person has" : "people have"} suggested changes.</p>` : ""); }).catch((e) => { if (location.hash === at) $("[data-who]").innerHTML = `<p class="dim">${esc(C.say(e))}</p>`; }); };
      load();
      const yes = $("[data-yes]"), no = $("[data-no]"), form = $("form"); if (!yes) return;
      yes.onclick = async () => { yes.disabled = true; try { await C.check(code, as, true); toast("Thank you. Your name is under the course now."); yes.textContent = "✓ You approved this"; load(); } catch (e) { yes.disabled = false; toast(C.say(e)); } };
      no.onclick = () => { form.hidden = false; no.hidden = true; form.elements.words.focus(); };
      form.onsubmit = async (e) => {
        e.preventDefault(); const t = form.elements.topic.value, words = A.text(form.elements.words.value, 800), b = form.querySelector(".main"); if (words.length < 3) { form.querySelector(".err").textContent = "Write what should change."; return; }
        b.disabled = true; try { await C.check(code, as, false, `${ex[1]}${t ? ", " + t : ""}: ${words}`); form.innerHTML = '<div class="card"><b>Sent. Thank you.</b><p>Teertha has your message.</p></div><a class="btn" href="#chats">Open my messages</a>'; yes.disabled = false; yes.textContent = "I approve this"; load(); } catch (x) { b.disabled = false; form.querySelector(".err").textContent = C.say(x); }
      };
    };
    A.studio({ S, page, esc, today, dayName, examOf, outlineOf, planOf, setDone, block, toast, homeOf: (code) => { const k = Object.keys(A.CLASSES).find((x) => (code ? [code] : planOf("")).some((z) => A.CLASSES[x].codes.includes(z))); return code && !wide() ? home(code) : k ? "#learn/class?k=" + k : "#learn"; } });
    A.planCard = () => { const p = A.planFor(""), d = p[0]; if (!d) return ""; const f = d.topics.filter((t) => outlineOf(t.code).done.includes(t.t)).length, m = d.topics.filter((t) => !outlineOf(t.code).done.includes(t.t)).reduce((n, t) => n + t.min, 0); return `<div class="card"><p>${d.topics.length ? `Today: <b>${f} of ${d.topics.length} topics done</b>${m ? `, about ${m} minutes left` : ". Well done"}` : "No new reading today. Revise with cards and a test."}</p><a class="btn main" href="#learn/studio">Open my study plan</a></div>`; };
    A.classList = () => Object.entries(A.CLASSES).map(([k, c]) => { const n = c.codes.filter((x) => A.GUIDES[x]).length; return link(`#learn/class?k=${k}`, c.name, `Exams by year and day · ${n} complete ${n === 1 ? "guide" : "guides"}`); }).join("");
  };
})();
