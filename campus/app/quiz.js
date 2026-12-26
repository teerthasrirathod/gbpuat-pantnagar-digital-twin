/* Quizzes, practice papers, and the course outlines and old papers that students give each other.
   The model part has no DOM code; the screens are added by A.quizScreens (called from app.js after A.learnScreens). */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const mix = (a, rnd) => { const b = [...a]; for (let i = b.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [b[i], b[j]] = [b[j], b[i]]; } return b; };
  // The same letters give the same numbers, so practice paper 2 is the same paper for everybody.
  A.seeded = (s) => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return () => { h = Math.imul(h ^ (h >>> 15), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return ((h ^= h >>> 16) >>> 0) / 4294967296; }; };

  // --- Quiz: what one phone remembers about each question: [times right, times wrong, right in a row] ----------
  const QKEY = "pantnagar-app:v1:quiz";
  A.quizMarks = (storage) => {
    const read = () => { try { const v = JSON.parse(storage.getItem(QKEY)); return v && typeof v === "object" ? v : {}; } catch { return {}; } };
    return { of: (code) => read()[code] || {}, add: (code, q, ok) => { const all = read(), c = all[code] || (all[code] = {}), m = c[q] || [0, 0, 0]; c[q] = ok ? [m[0] + 1, m[1], m[2] + 1] : [m[0], m[1] + 1, 0]; try { storage.setItem(QKEY, JSON.stringify(all)); } catch { /* counted until the page closes */ } } };
  };
  // A mistake stays until the question was right twice in a row.
  const open = (m) => !!m && m[1] > 0 && m[2] < 2;
  A.quizOpen = (quiz, marks) => quiz.filter((q) => open(marks[q[0]]));
  A.quizScore = (guide, marks) => guide.units.map((u, i) => { const l = guide.quiz.filter((q) => q[6] === i); return { name: u.name, i, all: l.length, seen: l.filter((q) => marks[q[0]]).length, right: l.filter((q) => marks[q[0]] && marks[q[0]][2] > 0).length }; });
  // Mistakes first, then questions never seen, then those known longest.
  A.pickQuiz = (quiz, marks, { n = 10, unit = -1, only = false } = {}, rnd = Math.random) => {
    const pool = (only ? A.quizOpen(quiz, marks) : quiz).filter((q) => unit < 0 || q[6] === unit), rank = (q) => (open(marks[q[0]]) ? 0 : marks[q[0]] ? 2 : 1);
    const few = mix(pool, rnd).sort((a, b) => rank(a) - rank(b)).slice(0, n);
    return mix(few, rnd).map(([q, right, x, y, z, why, u]) => ({ q, right, why, unit: u, options: mix([right, x, y, z], rnd) }));
  };

  // --- Practice paper ------------------------------------------------------------------------------------------
  // Words of an old paper -> its total, its time, the marks printed beside questions, and which topics of the course it asks about.
  const STOP = new Set("and the for with from into their types type method methods analysis design introduction principle principles basic basics different between based using under over other various system systems factors affecting effect case".split(" "));
  const stems = (s) => [...new Set((String(s).toLowerCase().match(/[a-z]{4,}/g) || []).filter((w) => !STOP.has(w)).map((w) => w.replace(/(ies|es|s|ing|ed)$/, "").slice(0, 8)))];
  A.paperFacts = (text, topics) => {
    const t = String(text || ""), has = new Set(stems(t)), num = (r) => { const m = r.exec(t); return m ? +m[1] : null; };
    const marks = [...t.matchAll(/[[(]\s*(\d{1,2})\s*(?:marks?|m)?\s*[\])]\s*$/gim)].map((m) => +m[1]).filter((n) => n > 0 && n <= 30);
    return { total: num(/max(?:imum)?\.?\s*marks?\s*[:\-–.]?\s*(\d{2,3})/i), hours: num(/time\s*(?:allowed)?\s*[:\-–.]?\s*(\d(?:\.\d)?)\s*(?:hours?|hrs?|h)\b/i), marks, asked: topics.filter((x) => { const w = stems(x); return w.length && w.filter((y) => has.has(y)).length >= Math.max(1, Math.ceil(w.length * 0.7)); }) };
  };
  // How often each topic came up in the old papers, most often first.
  A.askedTopics = (papers, topics) => { const by = new Map(); for (const p of papers) for (const t of A.paperFacts(p, topics).asked) by.set(t, (by.get(t) || 0) + 1); return [...by].sort((a, b) => b[1] - a[1]); };
  A.makePaper = (code, units, guide, asked = [], n = 1) => {
    const rnd = A.seeded(code + "/" + n), topics = units.flatMap((u, i) => u.topics.map((t, j) => ({ t, i, j }))), often = new Map(asked);
    // One topic from each unit in turn, topics of old papers first, none twice.
    const queue = units.map((_, i) => mix(topics.filter((x) => x.i === i), rnd).sort((a, b) => (often.get(b.t) || 0) - (often.get(a.t) || 0))), used = new Set();
    const take = (k) => { const out = []; for (let round = 0; out.length < k && round < 90; round++) for (const q of queue) { const x = q.shift(); if (x && !used.has(x.t) && out.length < k) { used.add(x.t); out.push(x); } } return out; };
    if (!guide) { const long = take(4), short = take(6); return { total: 40, hours: 2, parts: [{ name: "Section A", say: "Write short notes on any five.", each: 4, need: 5, qs: short.map((x) => ({ q: x.t })) }, { name: "Section B", say: "Answer any two in detail, with neat sketches or worked examples where they fit.", each: 10, need: 2, qs: long.map((x) => ({ q: x.t })) }] }; }
    const asks = mix(guide.units.flatMap((u, i) => u.topics.flatMap((t, j) => t.b.filter((b) => b[0] === "ask").map((b) => ({ q: b[1], a: b[2], i, j })))), rnd), few = [];
    for (let r = 0; few.length < 6 && r < 40; r++) for (let i = 0; i < units.length && few.length < 6; i++) { const k = asks.findIndex((x) => x.i === (i + n) % units.length && !few.includes(x)); if (k >= 0) few.push(...asks.splice(k, 1)); }
    for (const [q, a] of mix(guide.cards, rnd)) if (few.length < 6) few.push({ q, a });
    const long = take(4);
    return { total: 50, hours: 2, parts: [
      { name: "Section A", say: "Choose the right answer.", each: 1, need: 10, qs: mix(guide.quiz, rnd).slice(0, 10).map(([q, right, x, y, z, why]) => ({ q, options: mix([right, x, y, z], rnd), a: right, why })) },
      { name: "Section B", say: "Answer any five in three or four lines.", each: 4, need: 5, qs: few.map((x) => ({ q: x.q, a: x.a })) },
      { name: "Section C", say: "Answer any two in detail, with neat sketches or worked examples where they fit.", each: 10, need: 2, qs: long.map((x) => ({ q: x.t, at: [x.i, x.j] })) }] };
  };
  A.EXAMS_GIVEN = { end: "End term", mid: "Mid term", prefinal: "Pre-final or test", quiz: "Quiz" };
  A.yearName = (y) => `${y}-${String((y + 1) % 100).padStart(2, "0")}`;
  // Years a paper may be from. The running year only for exams that are already over.
  A.paperYears = (exam, now = new Date()) => { const y = now.getFullYear() - (now.getMonth() < 6 ? 1 : 0), over = exam !== "end" || y !== 2026 || now >= new Date(2027, 0, 20); return Array.from({ length: 9 }, (_, i) => y - i).filter((x, i) => i || over); };

  A.quizScreens = ({ S, app, page, esc, ul, link, db, storage, today, dayName, toast, examOf, outlineOf, myCodes, findExams, exams, removeBtn }) => {
    const $ = (s) => app.querySelector(s), C = A.cloud, enc = encodeURIComponent, home = (c) => "#learn/" + enc(c), marks = A.quizMarks(storage);
    const live = () => C && C.on && C.session && C.profile && C.profile.ready, here = () => location.hash, plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
    const NOTE = "Written with AI from the course outline. No teacher has checked these questions yet.";
    // A link to the screen that is already open changes no address, so it draws the screen itself.
    app.addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("a"); if (!a || a.getAttribute("href") !== here()) return; const m = /^#learn\/test\?(.*)$/.exec(here()); if (m) { e.preventDefault(); clearInterval(clock); clock = 0; S["learn/test"]("", new URLSearchParams(m[1])); scrollTo(0, 0); } });
    let clock = 0; addEventListener("hashchange", () => { clearInterval(clock); clock = 0; });
    const guideFor = (code, title, draw) => { if (A.guideNow(code)) { draw(A.guideNow(code)); return; } const at = here(); page(title, '<p class="dim">Opening…</p>', home(code)); A.guide(code).then((g) => { if (here() === at) draw(g); }).catch(() => { if (here() === at) { page(title, '<p>This is not on your phone yet. Connect once, and it stays here.</p><button class="btn main" data-again>Try again</button>', home(code)); $("[data-again]").onclick = () => guideFor(code, title, draw); } }); };

    // --- Quiz -----------------------------------------------------------------------------------------------------
    const review = (list) => list.map((w) => `<div class="card q-back"><small>${esc(w.unitName || "")}</small><b>${esc(w.q)}</b>${w.said ? `<p class="q-no">You said: ${esc(w.said)}</p>` : ""}<p class="q-yes">${esc(w.right)}</p><p class="dim">${esc(w.why)}</p></div>`).join("");
    const byUnit = (g, run) => g.units.map((u, i) => { const l = run.filter((c) => c.unit === i); return l.length ? `<li><span>${esc(u.name)}</span><b>${l.filter((c) => c.ok).length}/${l.length}</b><i style="--p:${Math.round((l.filter((c) => c.ok).length / l.length) * 100)}%"></i></li>` : ""; }).join("");
    const result = (code, g, run, late) => {
      const r = run.filter((c) => c.ok).length, wrong = run.filter((c) => !c.ok).map((c) => ({ ...c, unitName: g.units[c.unit].name }));
      page("Your result", `<div class="card"><div class="big">${r} of ${run.length}</div><p>${late ? "The time is over. " : ""}${wrong.length ? "What you missed comes back until you get it right twice." : "All right. Try the practice paper next."}</p></div><h2>By topic</h2><ul class="q-bars">${byUnit(g, run)}</ul>${wrong.length ? `<h2>Look at these again</h2>${review(wrong)}` : ""}<a class="btn main" href="#learn/test?c=${enc(code)}">More questions</a><a class="btn" href="${home(code)}">Back to the course</a>`, home(code)); scrollTo(0, 0);
    };
    const learn = (code, g, run) => {
      let k = 0; const step = () => {
        const c = run[k]; if (!c) { result(code, g, run); return; }
        page("Quiz", `<div class="q-top"><div class="q-line"><i style="width:${(k / run.length) * 100}%"></i></div><small>${k + 1} of ${run.length}</small></div><p class="dim q-unit">${esc(g.units[c.unit].name)}</p><p class="g-q">${esc(c.q)}</p><div class="g-opts">${c.options.map((o, n) => `<button class="btn" data-n="${n}">${esc(o)}</button>`).join("")}</div><div data-why role="status"></div>`, "#learn/test?c=" + enc(code)); scrollTo(0, 0);
        for (const b of app.querySelectorAll("[data-n]")) b.onclick = () => {
          c.said = c.options[+b.dataset.n]; c.ok = c.said === c.right; marks.add(code, c.q, c.ok); if (!c.ok) b.classList.add("bad");
          for (const x of app.querySelectorAll("[data-n]")) { x.disabled = true; if (c.options[+x.dataset.n] === c.right) x.classList.add("good"); }
          $("[data-why]").innerHTML = `<p><b>${c.ok ? "Right." : "Not this one."}</b> ${esc(c.why)}</p><button class="btn main" data-next>${k + 1 < run.length ? "Next question" : "See my result"}</button>`; const x = $("[data-next]"); x.onclick = () => { k++; step(); }; x.focus({ preventScroll: true }); x.scrollIntoView({ block: "nearest" });
        };
      }; step();
    };
    // As in an exam: any order, answers may be changed, nothing is shown before the end.
    const timed = (code, g, run) => {
      const end = Date.now() + run.length * 60000; let k = 0, over = false; clearInterval(clock);
      const finish = (late) => { if (over) return; over = true; clearInterval(clock); clock = 0; for (const c of run) { c.ok = c.said === c.right; if (c.said) marks.add(code, c.q, c.ok); } result(code, g, run, late); };
      const tick = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)), t = $("[data-clock]"); if (t) { t.textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`; t.classList.toggle("low", s < 60); } if (!s) finish(true); };
      const step = () => {
        const c = run[k], n = run.filter((x) => x.said).length;
        page("Timed test", `<div class="q-top"><b data-clock></b><small>${n} of ${run.length} answered</small></div><div class="q-dots" role="group" aria-label="Questions">${run.map((x, i) => `<button data-go="${i}" class="${x.said ? "on" : ""}" aria-label="Question ${i + 1}"${i === k ? ' aria-current="true"' : ""}>${i + 1}</button>`).join("")}</div><p class="g-q">${esc(c.q)}</p><div class="g-opts">${c.options.map((o, i) => `<button class="btn" data-n="${i}" aria-pressed="${c.said === o}">${esc(o)}</button>`).join("")}</div>${k + 1 < run.length ? '<button class="btn main" data-next>Next</button><button class="btn" data-end>Finish the test</button>' : '<button class="btn main" data-end>Finish the test</button>'}`, "#learn/test?c=" + enc(code)); tick(); scrollTo(0, 0);
        for (const b of app.querySelectorAll("[data-n]")) b.onclick = () => { c.said = c.options[+b.dataset.n]; for (const x of app.querySelectorAll("[data-n]")) x.setAttribute("aria-pressed", x === b); const d = app.querySelector(`[data-go="${k}"]`); d.className = "on"; $(".q-top small").textContent = `${run.filter((x) => x.said).length} of ${run.length} answered`; };
        for (const b of app.querySelectorAll("[data-go]")) b.onclick = () => { k = +b.dataset.go; step(); };
        const x = $("[data-next]"); if (x) x.onclick = () => { k++; step(); };
        $("[data-end]").onclick = (e) => { const b = e.currentTarget, m = run.filter((y) => !y.said).length; if (m && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = `${plural(m, "question")} still open. Finish anyway?`; return; } finish(false); };
      };
      step(); clock = setInterval(tick, 500);
    };
    S["learn/test"] = (_, q) => {
      const code = q.get("c"), ex = examOf(code); if (!ex || !A.GUIDES[code]) { S.learn(); return; }
      guideFor(code, "Quiz", (g) => {
        const m = marks.of(code), missed = A.quizOpen(g.quiz, m).length, score = A.quizScore(g, m), long = Math.min(20, g.quiz.length), start = (o, fn) => () => { const run = A.pickQuiz(g.quiz, marks.of(code), o); if (run.length) fn(code, g, run); };
        page("Quiz", `<p class="dim">${esc(ex[1])}</p><div class="q-stack"><button class="btn main" data-mix>10 mixed questions</button>${missed ? `<button class="btn" data-missed>My mistakes: ${missed}</button>` : ""}<button class="btn" data-timed>Timed test: ${long} questions, ${long} minutes</button><a class="btn" href="#learn/paper?c=${enc(code)}">Practice paper</a></div><h2>By topic</h2><ul class="rows q-topics">${score.filter((u) => u.all).map((u) => `<li><button class="row" data-u="${u.i}"><span class="mid"><b>${esc(u.name.replace(/^Unit \d+: /, ""))}</b><small>${u.seen ? `${u.right} of ${u.all} right` : plural(u.all, "question")}</small><i class="q-bar" style="--p:${Math.round((u.right / u.all) * 100)}%"></i></span><span class="go" aria-hidden="true">›</span></button></li>`).join("")}</ul><p class="dim">${NOTE}</p>`, home(code));
        $("[data-mix]").onclick = start({ n: 10 }, learn); $("[data-timed]").onclick = start({ n: long }, timed); if (missed) $("[data-missed]").onclick = start({ n: 15, only: true }, learn);
        for (const b of app.querySelectorAll("[data-u]")) b.onclick = start({ n: 12, unit: +b.dataset.u }, learn);
      });
    };

    // --- Practice paper ---------------------------------------------------------------------------------------------
    const PAPERS = "pantnagar-app:v1:paper-words", kept = () => { try { return JSON.parse(storage.getItem(PAPERS)) || {}; } catch { return {}; } };
    const drawPaper = (code, ex, o, g, n) => {
      const olds = (kept()[code] || []), topics = o.units.flatMap((u) => u.topics), facts = olds.map((t) => A.paperFacts(t, topics)), asked = A.askedTopics(olds, topics), p = A.makePaper(code, o.units, g, asked, n), like = facts.find((f) => f.total || f.hours); let no = 0;
      page("Practice paper", `<div class="note noprint"><b>Practice, not a prediction.</b> ${olds.length ? `The topics of ${plural(olds.length, "old paper")} come first here.` : "It covers every unit. When somebody gives an old paper, its topics come first here."}${like ? ` The old paper: ${[like.total ? like.total + " marks" : "", like.hours ? like.hours + " hours" : ""].filter(Boolean).join(", ")}.` : ""}</div>
        <div class="q-sheet"><header><b>${esc(ex[1])}</b><span>${esc(code)} · Practice paper ${n}</span><span>${p.hours} hours · ${p.total} marks</span></header>${p.parts.map((s) => `<section><h2>${s.name}<small>${s.need} × ${s.each} = ${s.need * s.each}</small></h2><p class="dim">${s.say}</p><ol start="${no + 1}">${s.qs.map((x) => { no++; return `<li>${esc(x.q)}${x.options ? `<ul>${x.options.map((y, i) => `<li>(${"abcd"[i]}) ${esc(y)}</li>`).join("")}</ul>` : ""}${x.a ? `<details class="noprint"><summary>Answer</summary><p>${x.options ? `(${"abcd"[x.options.indexOf(x.a)]}) ` : ""}${esc(x.a)}${x.why ? `<br><span class="dim">${esc(x.why)}</span>` : ""}</p></details>` : x.at ? `<a class="noprint q-see" href="#learn/read?c=${enc(code)}&t=${x.at.join(",")}">Read this topic</a>` : ""}</li>`; }).join("")}</ol></section>`).join("")}</div>
        <div class="acts noprint"><button class="btn main" data-other>Another paper</button><button class="btn" data-print>Print or save as PDF</button></div>${asked.length ? `<div class="noprint"><h2>Asked in old papers</h2>${ul(asked.slice(0, 12).map(([t, k]) => `<li><div class="row"><span>${esc(t)}</span><span class="tag">${plural(k, "paper")}</span></div></li>`).join(""))}<p class="dim">Found by matching words, so check with the papers themselves.</p></div>` : ""}<a class="btn noprint" href="#learn/give?k=paper&c=${enc(code)}" style="width:100%">I have an old paper</a><p class="dim noprint">${g ? NOTE : "There is no study guide for this course yet, so this paper has no model answers. The topics are from the course outline."}</p>`, home(code));
      $("[data-other]").onclick = () => { drawPaper(code, ex, o, g, (n % 6) + 1); scrollTo(0, 0); }; $("[data-print]").onclick = () => window.print();
    };
    S["learn/paper"] = (_, q) => {
      const code = q.get("c"), ex = examOf(code), o = ex && outlineOf(code); if (!ex) { S.learn(); return; }
      if (!o) { page("Practice paper", `<p>We need the course outline first. Then the paper is made from its topics.</p><a class="btn main" href="#learn/give?k=outline&c=${enc(code)}">Give the outline</a>`, home(code)); return; }
      const draw = (g) => { drawPaper(code, ex, o, g, 1); if (!live()) return; const at = here(); C.studyOf(code).then((l) => { const words = l.filter((x) => x.kind === "paper" && x.body).map((x) => x.body.slice(0, 8000)).slice(0, 8), had = JSON.stringify(kept()[code] || []); if (JSON.stringify(words) === had) return; try { storage.setItem(PAPERS, JSON.stringify({ ...kept(), [code]: words })); } catch { return; } if (here() === at && !app.querySelector("details[open]")) drawPaper(code, ex, o, g, 1); }).catch(() => {}); };
      if (A.GUIDES[code]) guideFor(code, "Practice paper", draw); else draw(null);
    };

    // --- Outlines and old papers that students give -----------------------------------------------------------------
    const HAVE = "pantnagar-app:v1:study-have", had = () => { try { return JSON.parse(storage.getItem(HAVE)) || []; } catch { return []; } };
    const have = async () => { const l = await C.studyHave(); try { storage.setItem(HAVE, JSON.stringify(l)); } catch { /* asked again next time */ } return l; };
    const hasOutline = (code, l) => !!(A.GUIDES[code] || A.OUTLINES[code] || (l || []).some((x) => x.code === code && x.outlines > 0));
    const photo = async (file) => { const im = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 1800 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const g = c.getContext("2d"); g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.drawImage(im, 0, 0, c.width, c.height); return { ext: "jpg", blob: await new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("photo"))), "image/jpeg", 0.8)) }; };
    S["learn/give"] = (_, q) => {
      if (!live()) { page("Give a paper", '<p>Log in first. Your name is shown with what you give.</p><a class="btn main" href="#signin">Log in</a>', "#learn"); return; }
      const st = { code: examOf(q.get("c")) ? q.get("c") : "", kind: q.get("k") === "paper" ? "paper" : "outline", exam: "end", files: [] }, back = st.code ? home(st.code) : "#learn";
      page("Help your class", `<form><div class="q-kind" role="group" aria-label="What do you have?"><button type="button" data-k="outline">Course outline</button><button type="button" data-k="paper">Old paper</button></div>
        <label>Which course?<input name="course" autocomplete="off" placeholder="Course code or name" value="${st.code ? esc(st.code + " " + examOf(st.code)[1]) : ""}"></label><div data-hits></div>
        <div data-when><div class="two"><label>Which exam?<select name="exam">${Object.entries(A.EXAMS_GIVEN).map(([k, t]) => `<option value="${k}">${t}</option>`).join("")}</select></label><label>Year<select name="year"></select></label></div></div>
        <button type="button" class="btn" data-pick style="width:100%;margin-top:20px;min-height:54px">Add photos or a PDF</button><input type="file" data-in accept="application/pdf,image/*" multiple hidden><p class="warn1">${A.WARN.paper}</p><div class="q-files" data-files></div>
        <details><summary class="btn">Or paste the text</summary><textarea name="body" maxlength="20000" aria-label="Text of the paper" style="min-height:180px"></textarea></details>
        <label class="q-sure" data-over><input type="checkbox" name="over"><span>This exam is already over</span></label><p class="err" role="alert"></p><p role="status" data-busy hidden></p><button class="btn main" data-send>Give it to everyone</button></form>
        <p class="dim">Everyone who is logged in can open it, with your name. Cover names, ID numbers and phone numbers first. Never give a paper of an exam that has not been held yet.</p>`, back);
      const f = $("form"), err = $(".err"), years = () => { const was = f.year.value; f.year.innerHTML = A.paperYears(f.exam.value).map((y) => `<option value="${y}">${A.yearName(y)}</option>`).join(""); if ([...f.year.options].some((o) => o.value === was)) f.year.value = was; };
      const kind = () => { for (const b of app.querySelectorAll("[data-k]")) b.setAttribute("aria-pressed", b.dataset.k === st.kind); const p = st.kind === "paper"; $("[data-when]").hidden = $("[data-over]").hidden = !p; };
      for (const b of app.querySelectorAll("[data-k]")) b.onclick = () => { st.kind = b.dataset.k; kind(); }; kind(); years(); f.exam.onchange = years;
      const hits = $("[data-hits]"); f.course.oninput = () => { st.code = ""; const l = findExams(f.course.value).slice(0, 6); hits.innerHTML = l.length ? ul(l.map((e) => `<li><button type="button" class="row" data-c="${esc(e[0])}"><span><b>${esc(e[1])}</b><small>${esc(e[0])}</small></span></button></li>`).join("")) : f.course.value.trim().length > 2 ? '<p class="dim">Not in the exam list. Try only the letters and numbers of the code.</p>' : ""; };
      hits.onclick = (e) => { const b = e.target.closest("[data-c]"); if (!b) return; st.code = b.dataset.c; f.course.value = `${st.code} ${examOf(st.code)[1]}`; hits.innerHTML = ""; err.textContent = ""; };
      const show = () => { $("[data-files]").innerHTML = st.files.map((x, i) => `<span>${esc(x.name.length > 26 ? x.name.slice(0, 22) + "…" : x.name)}<button type="button" data-x="${i}" aria-label="Take away ${esc(x.name)}">×</button></span>`).join(""); };
      $("[data-pick]").onclick = () => $("[data-in]").click(); $("[data-files]").onclick = (e) => { const b = e.target.closest("[data-x]"); if (b) { st.files.splice(+b.dataset.x, 1); show(); } };
      $("[data-in]").onchange = (e) => { const l = [...e.target.files], pdf = (x) => x.type === "application/pdf" || /\.pdf$/i.test(x.name); e.target.value = ""; const big = l.find((x) => pdf(x) && x.size > 8e6); err.textContent = big ? "This PDF is over 8 MB. Take photos of its pages instead." : st.files.length + l.length > 6 ? "Six files at most. A PDF can hold more pages." : ""; st.files = [...st.files, ...l.filter((x) => x !== big)].slice(0, 6); show(); };
      f.onsubmit = async (e) => {
        e.preventDefault(); err.textContent = ""; const bad = (t) => { err.textContent = t; err.scrollIntoView({ block: "center" }); }, paper = st.kind === "paper"; let body = f.body.value.trim();
        if (!st.code) { const l = findExams(f.course.value); if (l.length === 1) st.code = l[0][0]; else { bad("Choose the course from the list."); f.course.focus(); return; } }
        if (!st.files.length && body.length < 20) { bad("Add a photo, a PDF or the text."); return; }
        if (paper && !f.over.checked) { bad("Only give papers of exams that are over. Tick the box if this one is."); return; }
        const busy = $("[data-busy]"), b = $("[data-send]"), say = (t) => { if (busy.isConnected) busy.textContent = t; }, at = here(); busy.hidden = false; b.disabled = true;
        try {
          say("Reading it, so that its topics can be used…"); const files = [];
          if (st.files.length && !body) { try { body = (await A.readFiles(st.files, (w, p) => say(`${w}, ${Math.round(p * 100)}%`))).slice(0, 20000).replace(/(^|\D)([6-9](?:[ -]?\d){9})(?!\d)/g, "$1"); } catch { body = ""; /* the pages still go up */ } }
          for (const x of st.files) files.push(x.type === "application/pdf" || /\.pdf$/i.test(x.name) ? { ext: "pdf", blob: x.type === "application/pdf" ? x : new Blob([x], { type: "application/pdf" }) } : await photo(x));
          await C.studyGive({ code: st.code, kind: st.kind, exam: paper ? f.exam.value : "", year: paper ? +f.year.value : null, body }, files, (i, n) => say(`Sending ${i} of ${n}…`));
          if (!paper && body && !outlineOf(st.code)) { const u = A.readSyllabus(body, st.code); if (u.length) db.put("outlines", { id: A.newId("O"), at: Date.now(), code: st.code, units: u, done: [] }); }
          have().catch(() => {}); if (here() !== at) return;
          page("Thank you", `<div class="card"><div class="big">Given</div><p>Everyone who studies ${esc(examOf(st.code)[1])} can open it now.</p></div><a class="btn main" href="${home(st.code)}">Open the course</a><a class="btn" href="#learn/give?k=${st.kind}">Give another one</a>`, "#learn");
        } catch (x) { if (here() !== at) return; b.disabled = false; busy.hidden = true; bad(x.message === "photo" ? "One of the photos could not be read. Try another one." : C.say(x)); }
      };
    };
    const what = (x) => (x.kind === "outline" ? "Course outline" : `${A.EXAMS_GIVEN[x.exam]} ${A.yearName(x.year)}`);
    S["learn/open"] = async (_, q) => {
      const code = q.get("c"), id = q.get("i"); if (!examOf(code) || !live()) { S.learn(); return; }
      const at = here(); page("Paper", '<p class="dim">Loading…</p>', home(code)); let x; try { x = (await C.studyOf(code)).find((y) => y.id === id); } catch (e) { if (here() === at) page("Paper", `<p>${esc(C.say(e))}</p>`, home(code)); return; }
      if (here() !== at) return; if (!x) { page("Paper", "<p>This is no longer there.</p>", home(code)); return; }
      const mine = x.person === C.uid(), units = x.kind === "outline" && x.body ? A.readSyllabus(x.body, code) : [];
      page(what(x), `<p class="dim">${esc(examOf(code)[1])}. Given by ${esc(x.by_name || "a student")}.</p>${units.length ? `<button class="btn main" data-use>Use its ${units.reduce((n, u) => n + u.topics.length, 0)} topics</button>` : ""}<div data-pages>${x.files.length ? '<p class="dim">Opening the pages…</p>' : ""}</div>${x.body ? `<details${x.files.length ? "" : " open"}><summary class="btn">The words in it</summary><p class="q-text">${esc(x.body)}</p></details>` : ""}<p class="dim">Given by a student. Nobody has checked it.</p>${mine || C.profile.admin ? '<button class="btn stop" data-del>Delete</button>' : '<button class="btn" data-bad>Report</button>'}`, home(code));
      if (units.length) $("[data-use]").onclick = () => { const o = outlineOf(code), old = o && db.get("outlines", o.id); if (db.put("outlines", { id: old ? o.id : A.newId("O"), at: Date.now(), code, units, done: o ? o.done : [] })) { toast("Saved on this phone. Compare it with your paper."); location.hash = home(code); } };
      const del = $("[data-del]"), bad = $("[data-bad]"); if (del) removeBtn(del, async () => { try { await C.studyDrop(x); toast("Deleted"); location.hash = home(code); } catch (e) { toast(C.say(e)); } });
      if (bad) bad.onclick = async () => { if (!bad.dataset.sure) { bad.dataset.sure = 1; bad.textContent = "Tap again to report"; return; } bad.disabled = true; try { await C.studyReport(x.id); bad.textContent = "Reported. Thank you"; } catch (e) { bad.disabled = false; toast(C.say(e)); } };
      const box = $("[data-pages]"); if (!x.files.length) return; let out = "";
      for (const [i, p] of x.files.entries()) { try { const u = URL.createObjectURL(await C.studyFile(p)); out += p.endsWith(".pdf") ? `<a class="btn" href="${u}" target="_blank" rel="noopener" style="width:100%">Open the PDF${x.files.length > 1 ? " " + (i + 1) : ""}</a>` : `<img class="q-page" src="${u}" alt="Page ${i + 1}">`; } catch (e) { out += `<p class="dim">Page ${i + 1}: ${esc(C.say(e))}</p>`; } if (here() !== at) return; box.innerHTML = out; }
    };
    // On the page of a course: what classmates gave, and what is still missing.
    const course = (code) => {
      if (!live() || !examOf(code)) return; const el = document.createElement("section"); el.dataset.given = code; const o = outlineOf(code), first = app.querySelector(".card");
      const draw = (l) => { const outs = l.filter((x) => x.kind === "outline"), ask = !A.GUIDES[code] && !A.OUTLINES[code] && !outs.length; el.innerHTML = `<h2>${l.length ? "From your classmates" : "Help your class"}</h2>${l.length ? ul(l.slice(0, 12).map((x) => link(`#learn/open?c=${enc(code)}&i=${x.id}`, what(x), "Given by " + (x.by_name || "a student"))).join("")) : `<p>${ask ? "Do you have the outline of this course, or an old paper? One photo helps everyone who has this exam." : "Do you have an old or pre-final paper of this course? One photo helps everyone."}</p>`}<div class="acts">${ask ? `<a class="btn main" href="#learn/give?k=outline&c=${enc(code)}">Give the outline</a>` : ""}<a class="btn" href="#learn/give?k=paper&c=${enc(code)}">Give an old paper</a>${o && !A.GUIDES[code] ? `<a class="btn" href="#learn/paper?c=${enc(code)}">Practice paper</a>` : ""}</div>`; };
      if (first) first.after(el); else app.append(el); draw([]); const at = here(); C.studyOf(code).then((l) => { if (here() === at && el.isConnected) draw(l); }).catch(() => {});
    };
    const oldId = S["learn/id"], oldLearn = S.learn;
    S["learn/id"] = (raw, q) => { oldId(raw, q); const code = decodeURIComponent(raw); if (here() === "#learn/" + raw || here() === home(code)) course(code); };
    // On the Study screen: which of my exams still have no outline in the app.
    S.learn = (...a) => {
      oldLearn(...a); if (!live()) return; const el = document.createElement("section"), at = app.querySelector('a.btn[href="#exams"]'), my = myCodes().map(examOf).filter((e) => e && e[2] >= today()).sort((x, y) => (x[2] < y[2] ? -1 : 1));
      const draw = (l) => { const none = my.filter((e) => !hasOutline(e[0], l)), n = new Set([...Object.keys(A.GUIDES), ...Object.keys(A.OUTLINES), ...l.filter((x) => x.outlines > 0).map((x) => x.code)]).size, old = l.reduce((s, x) => s + Number(x.papers), 0);
        el.innerHTML = `<div class="card q-ask"><b>${none.length ? `${none.length} of your exams ${none.length === 1 ? "has" : "have"} no outline yet` : "Do you have an old paper?"}</b><p>${none.length ? "Take one photo of it. We make the topics from it, and your class gets them too." : "Mid term, end term or pre-final. One photo helps everyone who has that exam."}</p>${none.length ? `<div class="chips">${none.slice(0, 6).map((e) => `<a href="#learn/give?k=outline&c=${enc(e[0])}">${esc(e[1])}</a>`).join("")}</div>` : ""}<div class="acts"><a class="btn main" href="#learn/give?k=${none.length ? "outline" : "paper"}">${none.length ? "Give an outline" : "Give an old paper"}</a><a class="btn" href="#learn/give?k=${none.length ? "paper" : "outline"}">${none.length ? "Give an old paper" : "Give an outline"}</a></div><small>${n} of ${exams.length} courses have an outline here${old ? `, with ${plural(old, "old paper")}` : ""}.</small></div>`; };
      if (at) at.after(el); else app.append(el); draw(had()); const here0 = here(); have().then((l) => { if (here() === here0 && el.isConnected) draw(l); }).catch(() => {});
    };
  };
})();
