/* Study groups that people start themselves, and surveys: written by an admin inside the app, sent to everybody or to one group. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  A.QKIND = { one: "Choose one", many: "Choose several", stars: "1 to 5", text: "Write an answer" };
  // What was typed in the survey form -> what is saved, or the first thing wrong in words.
  A.cleanSurvey = (d) => {
    const title = A.text(d.title, 80); if (title.length < 3) return { error: "Give the survey a name." };
    if (!d.qs.length) return { error: "Add a question." };
    const questions = [];
    for (const [i, q] of d.qs.entries()) {
      const t = A.text(q.t, 200), k = A.QKIND[q.k] ? q.k : "one"; if (t.length < 2) return { error: `Write question ${i + 1}.` };
      const o = k === "one" || k === "many" ? [...new Set(String(q.o).split("\n").map((x) => A.text(x, 80)).filter(Boolean))].slice(0, 12) : [];
      if ((k === "one" || k === "many") && o.length < 2) return { error: `Question ${i + 1} needs two answers or more, one on each line.` };
      questions.push(o.length ? { t, k, o } : { t, k });
    }
    const audience = {}; if (d.roles.length) audience.roles = d.roles; if (d.college) audience.college = d.college;
    return { survey: { title, questions, audience } };
  };
  // Counts for one question, from everybody's answers. Answers are looked at with care: they come from other phones.
  A.tally = (q, i, rows) => {
    const got = rows.map((r) => (Array.isArray(r.answers) ? r.answers[i] : null)).filter((x) => x != null && x !== "" && !(Array.isArray(x) && !x.length));
    if (q.k === "text") return { n: got.length, texts: rows.filter((r) => Array.isArray(r.answers) && typeof r.answers[i] === "string" && r.answers[i]).map((r) => ({ t: r.answers[i], by: r.name })) };
    const names = q.k === "stars" ? ["5", "4", "3", "2", "1"] : q.o || [], n = got.length, flat = got.flatMap((x) => (Array.isArray(x) ? [...new Set(x)] : [x])).map(String);
    return { n, bars: names.map((o) => ({ o, n: flat.filter((x) => x === o).length })), avg: q.k === "stars" && n ? (flat.reduce((s, x) => s + (Number(x) || 0), 0) / n).toFixed(1) : "" };
  };
  A.audienceText = (a) => { if (a && a.market) return "people who use Campus Market"; const r = ((a && a.roles) || []).map((k) => ({ student: "students", alumni: "alumni", teacher: "teachers", retired: "retired teachers", staff: "staff", driver: "tuk-tuk drivers" })[k]).filter(Boolean); return (r.length ? r.join(", ") : "everybody") + (a && a.college ? " in " + a.college : ""); };

  A.surveyScreens = ({ S, app, $, page, esc, ul, icon, toast, onForm }) => {
    const live = () => C.on && C.session && C.profile && C.profile.ready, here = () => location.hash, boss = () => live() && C.profile.admin;
    const failed = (box, e, again) => { box.innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`; box.querySelector("[data-again]").onclick = again; };
    const sure = (b, ask, fn) => { b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = ask; return; } b.disabled = true; try { await fn(); } catch (e) { b.disabled = false; toast(C.say(e)); } }; };


    // --- Answering a survey -------------------------------------------------------------------------------------
    A.surveyCard = async (el) => { if (!el || !live()) return; try { const l = await C.mySurveys(); if (el.isConnected && l.length) el.innerHTML = `<a class="next join" href="#survey/${l[0].id}"><span class="num">${l[0].questions.length}</span><span><b>${esc(l[0].title)}</b><small>${l[0].questions.length === 1 ? "question" : "quick questions"} for you</small></span></a>`; } catch { /* shown next time */ } };
    S["survey/id"] = async (id) => {
      if (!live() || !C.isId(id)) { location.replace("#home"); return; }
      const at = here(); page("Survey", '<div data-box><p class="dim">Loading…</p></div>');
      let v; try { v = (await C.mySurveys()).find((x) => x.id === id); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["survey/id"](id)); return; }
      if (here() !== at) return;
      if (!v) { page("Survey", '<p>This survey is closed, or you have already answered it. Thank you.</p><a class="btn main" href="#home">Home</a>'); return; }
      const field = (q, i) => {
        const pick = (type, l) => `<fieldset class="opts${q.k === "stars" ? " moods" : ""}"><legend>${esc(q.t)}</legend>${l.map((x) => `<label><input type="${type}" name="q${i}" value="${esc(x)}"><span>${esc(x)}</span></label>`).join("")}</fieldset>${q.k === "stars" ? '<div class="ends"><span>Bad</span><span>Great</span></div>' : ""}`;
        return q.k === "text" ? `<label>${esc(q.t)}<textarea name="q${i}" maxlength="600"></textarea></label>` : q.k === "stars" ? pick("radio", ["1", "2", "3", "4", "5"]) : pick(q.k === "many" ? "checkbox" : "radio", q.o || []);
      };
      page("Survey", `<h2 style="margin-top:8px">${esc(v.title)}</h2><form>${v.questions.map(field).join("")}<p class="err" role="alert"></p><button class="btn main">Send</button></form><p class="dim">The people who run the app see your answers with your name. You can skip a question.</p>`);
      onForm(() => {
        const f = new FormData($("form")), a = v.questions.map((q, i) => (q.k === "many" ? f.getAll("q" + i) : A.text(f.get("q" + i), 600)));
        if (a.every((x) => !x.length)) return "Answer at least one.";
        const b = $("form .main"); b.disabled = true; C.answer(id, a).then(() => { toast("Thank you. That helps."); location.hash = "#home"; }).catch((e) => { b.disabled = false; $(".err").textContent = C.say(e); }); return "";
      });
    };

    // --- Writing one, and reading the answers: admins only, checked again in the database ----------------------------
    const KEEP = "pantnagar-app:v1:survey-draft", blank = () => ({ title: "", qs: [{ t: "", k: "one", o: "" }], roles: [], college: "" });
    const load = () => { try { const d = JSON.parse(localStorage.getItem(KEEP)); return d && Array.isArray(d.qs) ? { ...blank(), ...d } : blank(); } catch { return blank(); } }, keep = (d) => { try { localStorage.setItem(KEEP, JSON.stringify(d)); } catch { /* typed again next time */ } };
    S.surveys = async () => {
      if (!boss()) { location.replace("#home"); return; }
      const at = here(); page("Surveys", '<a class="btn main" href="#surveys/new">Write a survey</a><div data-box><p class="dim">Loading…</p></div>', "#dashboard");
      try { const l = await C.surveys(); if (here() === at) $("[data-box]").innerHTML = l.length ? ul(l.map((v) => `<li><a href="#surveys/${v.id}"><span><b>${esc(v.title)}</b><small>To ${esc(A.audienceText(v.audience))}, ${new Date(v.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })}</small></span><span class="tag${v.open ? " g" : ""}">${v.open ? "Open" : "Closed"}</span></a></li>`).join("")) : "<p>None yet. Yours will reach people on their home screen, and as a notification if they turned those on.</p>"; } catch (e) { if (here() === at) failed($("[data-box]"), e, S.surveys); }
    };
    S["surveys/new"] = () => {
      if (!boss()) { location.replace("#home"); return; }
      const d = load();
      const box = (q, i) => `<fieldset class="qbox"><legend>Question ${i + 1}</legend><label>Question<input data-f="t" data-i="${i}" maxlength="200" autocomplete="off" value="${esc(q.t)}"></label><label>How do they answer?<select data-f="k" data-i="${i}">${Object.entries(A.QKIND).map(([k, t]) => `<option value="${k}"${k === q.k ? " selected" : ""}>${t}</option>`).join("")}</select></label>${q.k === "one" || q.k === "many" ? `<label>Answers <small>(one on each line)</small><textarea data-f="o" data-i="${i}" rows="4">${esc(q.o)}</textarea></label>` : ""}${d.qs.length > 1 ? `<button type="button" class="plain" data-rm="${i}">Remove this question</button>` : ""}</fieldset>`;
      const draw = () => {
        page("Write a survey", `<form novalidate><label>Name of the survey<input name="title" maxlength="80" autocomplete="off" placeholder="Your exam week" value="${esc(d.title)}"></label>${d.qs.map(box).join("")}${d.qs.length < 12 ? '<button type="button" class="btn" data-add>Add a question</button>' : ""}<fieldset class="opts"><legend>Who gets it? <small>(nothing chosen = everybody)</small></legend>${[["student", "Students"], ["alumni", "Alumni"], ["teacher", "Teachers"], ["retired", "Retired teachers"], ["staff", "Staff"]].map(([k, t]) => `<label><input type="checkbox" name="role" value="${k}"${d.roles.includes(k) ? " checked" : ""}><span>${t}</span></label>`).join("")}</fieldset><label>College<select name="college"><option value="">All colleges</option>${A.UNI.map((x) => `<option${x === d.college ? " selected" : ""}>${esc(x)}</option>`).join("")}</select></label><p data-gets class="dim" aria-live="polite"></p><p class="err" role="alert"></p><button class="btn main" data-send>Send it</button></form>`, "#surveys");
        const f = $("form"), send = $("[data-send]"); let size = null, run = 0;
        const calm = () => { delete send.dataset.sure; send.textContent = "Send it"; };
        const count = async () => { const n = ++run; try { const r = await C.audience({ ...(d.roles.length ? { roles: d.roles } : {}), ...(d.college ? { college: d.college } : {}) }); if (n !== run || !f.isConnected) return; size = r.people; $("[data-gets]").textContent = `${r.people} ${r.people === 1 ? "person gets" : "people get"} it on the home screen, ${r.phones} of them also as a notification.${(d.roles.length || d.college) ? " People who have not said who they are yet are left out." : ""}`; } catch { /* the count is only a help */ } };
        f.oninput = (e) => { const t = e.target; calm(); if (t.dataset.f) { d.qs[+t.dataset.i][t.dataset.f] = t.value; if (t.dataset.f === "k") draw(); } else if (t.name === "title") d.title = t.value; else { d.roles = new FormData(f).getAll("role"); d.college = f.elements.college.value; count(); } keep(d); };
        const add = $("[data-add]"); if (add) add.onclick = () => { d.qs.push({ t: "", k: "one", o: "" }); keep(d); const y = scrollY; draw(); scrollTo(0, y + 200); };
        for (const b of app.querySelectorAll("[data-rm]")) b.onclick = () => { d.qs.splice(+b.dataset.rm, 1); keep(d); draw(); };
        onForm(() => { const c = A.cleanSurvey(d); if (c.error) return c.error; if (size === 0) return "Nobody is in that group yet."; if (!send.dataset.sure) { send.dataset.sure = 1; send.textContent = `Tap again: ${size == null ? "" : size + " "}${size === 1 ? "person gets" : "people get"} it`; $(".err").textContent = ""; return ""; } send.disabled = true; C.putSurvey(c.survey).then((r) => { try { localStorage.removeItem(KEEP); } catch { /* old draft stays */ } toast("Sent"); location.hash = "#surveys/" + r.id; }).catch((e) => { send.disabled = false; calm(); $(".err").textContent = C.say(e); }); return ""; });
        count();
      };
      draw();
    };
    S["surveys/id"] = async (id) => {
      if (!boss() || !C.isId(id)) { location.replace("#home"); return; }
      const at = here(); page("Answers", '<div data-box><p class="dim">Loading…</p></div>', "#surveys");
      let v, r; try { [v, r] = await Promise.all([C.surveys().then((l) => l.find((x) => x.id === id)), C.results(id)]); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["surveys/id"](id)); return; }
      if (here() !== at) return; if (!v) { location.replace("#surveys"); return; }
      $("[data-box]").innerHTML = `<h2 style="margin-top:8px">${esc(v.title)}</h2><p class="dim">To ${esc(A.audienceText(v.audience))}. ${r.length} ${r.length === 1 ? "answer" : "answers"} so far.</p>${v.questions.map((q, i) => { const t = A.tally(q, i, r); return `<h2>${esc(q.t)}</h2>${t.texts ? (t.texts.length ? t.texts.map((x) => `<div class="msg">${esc(x.t)}<small>${esc(x.by)}</small></div>`).join("") : '<p class="dim">Nobody wrote yet.</p>') : `${t.avg ? `<p><b>${t.avg} of 5</b></p>` : ""}<div class="bars2">${t.bars.map((b) => `<div><span>${esc(b.o)}</span><b>${b.n}</b><i style="width:${t.n ? Math.round((b.n / t.n) * 100) : 0}%"></i></div>`).join("")}</div>`}`; }).join("")}<div class="acts" style="margin-top:28px"><button class="btn" data-open>${v.open ? "Close the survey" : "Open it again"}</button><button class="btn stop" data-del>Delete</button></div>`;
      $("[data-open]").onclick = async () => { try { await C.openSurvey(id, !v.open); S["surveys/id"](id); } catch (e) { toast(C.say(e)); } };
      sure($("[data-del]"), "Tap again: answers go too", async () => { await C.dropSurvey(id); location.hash = "#surveys"; });
    };
  };
})();
