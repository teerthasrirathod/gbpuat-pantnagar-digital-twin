/* Screens for sign-in, the account, the shared market and its messages. app.js hands over its small helpers.
   Without sign-in enabled in Supabase these screens step aside and the on-phone preview stays as it was. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  const G = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path fill="#4285F4" d="M23 12.3c0-.8-.1-1.5-.2-2.3H12v4.300h6.200a5.300 5.300 0 0 1-2.300 3.500v2.900h3.700c2.200-2 3.400-5 3.400-8.400z"/><path fill="#34A853" d="M12 23.500c3.100 0 5.700-1 7.600-2.800l-3.700-2.900c-1 .700-2.300 1.100-3.900 1.100-3 0-5.500-2-6.400-4.700H1.800v3A11.500 11.500 0 0 0 12 23.500z"/><path fill="#FBBC05" d="M5.600 14.200a6.900 6.900 0 0 1 0-4.400v-3H1.800a11.500 11.500 0 0 0 0 10.400z"/><path fill="#EA4335" d="M12 5.100c1.700 0 3.200.600 4.400 1.700l3.300-3.300A11.500 11.500 0 0 0 1.800 6.800l3.800 3C6.500 7.100 9 5.100 12 5.100z"/></svg>';

  A.cloudScreens = ({ S, app, $, page, esc, ul, opts, icon, kindBar, shrink, share, toast, onForm, removeBtn, local, inapp, chrome, go, more }) => {
    const old = { market: S.market, new: S["market/new"], id: S["market/id"] };
    const live = () => C.on && C.session && C.profile && C.profile.ready;
    let timer = 0;
    const stop = () => { clearInterval(timer); timer = 0; };
    addEventListener("hashchange", stop);
    const here = () => location.hash;
    const failed = (box, e, again) => { box.innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`; box.querySelector("[data-again]").onclick = again; };
    const when = (t) => { const d = new Date(t), n = Date.now() - d; return n < 60000 ? "now" : n < 3600000 ? Math.floor(n / 60000) + " min" : d.toDateString() === new Date().toDateString() ? d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }) : d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }); };

    // --- Sign in, and who you are -----------------------------------------------------------------------------
    // The screen to show first, or null when the person may go on.
    // Phone numbers for emergencies never need an account.
    // The iPhone keeps an installed app apart from Safari, so the person logs in once more there. This mark (no name, no number)
    // travels with it, and the installed app then opens at "Log in", not at "Create account".
    A.gate = () => { if (C.session && !document.cookie.includes(HERE)) document.cookie = HERE + ";path=" + location.pathname + ";max-age=31536000;SameSite=Lax" + (location.protocol === "https:" ? ";Secure" : ""); return gate(); };
    const gate = () => (!C.on || ["#help", "#about"].includes(location.hash) ? null : !C.session ? S.login : !(C.profile && C.profile.ready) ? S.me : null);
    const DRIVER = "Driver", DUTY = "../tuktuk/#driver", keepDriver = (name, tag) => { try { const w = (k, x) => localStorage.setItem("tuktuk-" + k, JSON.stringify(x)); w("role", "driver"); if (name) w("name", name); if (tag) w("tag", tag); } catch { /* typed again on the driver page */ } };
    // Welcome, then one question at a time. `ways.at`: hello, enter, or the step of registering (1 to 3).
    const HERE = "pantnagar_joined=1", ways = { at: navigator.standalone === true && document.cookie.includes(HERE) ? "enter" : "hello", v: { by: "phone" } }, BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    const pick = (name, title, list, on) => `<fieldset class="opts"><legend>${title}</legend>${list.map((x) => `<label><input type="radio" name="${name}" value="${esc(x)}"${x === on ? " checked" : ""}><span>${esc(x)}</span></label>`).join("")}</fieldset>`;
    const secret = (join, pin, hi) => `<label>${hi ? "पिन / PIN" : pin ? "PIN" : join ? "Password" : "PIN or password"}${join ? ` <small>(${hi ? "6 अंक, याद रखें" : pin ? "6 digits, remember it" : "8 or more characters"})</small>` : ""}<span class="pw"><input name="password" type="password" maxlength="72"${pin && join ? ' inputmode="numeric"' : ""} autocomplete="${join ? "new" : "current"}-password" required><button type="button" data-eye aria-pressed="false">Show</button></span></label>`;
    const tel = (hi) => `<label>${hi ? "मोबाइल नंबर / Mobile number" : "Mobile number"}<input name="email" type="tel" inputmode="tel" maxlength="16" autocomplete="tel-national" placeholder="98765 43210" required value="${esc(A.phone(ways.v.email) ? ways.v.email : "")}"></label>`;
    const ident = () => `<div class="tabs by" role="tablist">${[["phone", "Phone"], ["email", "Email"]].map(([k, t]) => `<button type="button" role="tab" data-by="${k}" aria-selected="${ways.v.by === k}">${t}</button>`).join("")}</div>${ways.v.by === "phone" ? tel() : `<label>Email<input name="email" type="email" inputmode="email" maxlength="120" autocomplete="email" autocapitalize="off" required value="${esc(A.phone(ways.v.email) ? "" : ways.v.email)}"></label>`}${secret(true, ways.v.by === "phone")}`;
    // The questions for one kind of person. `v` holds the answers so far.
    const OPT = " <small>(can stay empty)</small>", option = (x, on) => `<option value="${esc(x)}"${x === on ? " selected" : ""}>${esc(x)}</option>`;
    const colleges = (on) => `<label>College<select name="college"><option value="">Choose</option>${A.UNI.map((x) => option(x, on)).join("")}</select></label>`;
    // The branch or department is picked, never typed, and brings the college with it. "Not in this list" opens two fields.
    const dept = (role, degree, v) => {
      const [, label, , free] = A.questions(role).find((q) => q[2] === "dept"), byDegree = role === "student" || role === "alumni";
      if (byDegree && !degree) return "";
      const groups = A.deptGroups(byDegree ? degree : "");
      if (!groups.length) return A.collegeFor(degree, "") ? "" : colleges(v.college);
      const has = groups.some((g) => g[1].includes(v.department)), other = v.department === A.OTHER || (!!v.department && !has);
      return `<label>${degree === "B.Tech" ? "Branch" : label}${free ? OPT : ""}<select name="department" data-dep><option value="">Choose</option>${groups.map(([g, l]) => (groups.length > 1 ? `<optgroup label="${esc(g)}">${l.map((x) => option(x, v.department)).join("")}</optgroup>` : l.map((x) => option(x, v.department)).join(""))).join("")}<option value="${A.OTHER}"${other ? " selected" : ""}>Not in this list</option></select></label><div data-other${other ? "" : " hidden"}><label>What is it called?<input name="department_other" maxlength="80" autocomplete="off" value="${esc(v.department_other || (other && v.department !== A.OTHER ? v.department : ""))}"></label>${colleges(v.college)}</div>`;
    };
    const ask = (role, v) => A.questions(role).map(([f, label, how, free]) => { const opt = free ? OPT : ""; return Array.isArray(how) ? pick(f, label, how, v[f]) : how === "degree" ? `<label>${label}<select name="degree" data-deg><option value="">Choose</option>${A.DEGREES.map((x) => option(x, v[f])).join("")}</select></label>` : how === "dept" ? `<div data-dept>${dept(role, v.degree || "", v)}</div>` : `<label>${label}${opt}<input name="${f}" maxlength="${how === "year" ? 4 : 80}" autocomplete="off" value="${esc(v[f] == null ? "" : v[f])}"${how === "year" ? ' inputmode="numeric" placeholder="1998"' : ""}></label>`; }).join("") + A.seenField(v.seen_as);
    const bindAsk = (role) => {
      const d = $("[data-deg]"), box = $("[data-dept]"); if (!box) return;
      const inner = () => { const s = $("[data-dep]", box); if (s) s.onchange = () => { $("[data-other]", box).hidden = s.value !== A.OTHER; }; };
      if (d) d.onchange = () => { box.innerHTML = dept(role, d.value, {}); inner(); };
      inner();
    };
    const badWho = (role, x) => A.readWho(role, x).error || (x.seen_as ? "" : "Choose public or private.");
    const FACE = { student: "study", alumni: "cap", teacher: "board", retired: "leaf", staff: "key" };
    const roles = (on) => `<div class="who">${Object.entries(A.ROLES).map(([k, [t, s]]) => `<button type="button" data-role="${k}" class="r-${k}" aria-pressed="${on === k}">${icon(FACE[k])}<span><b>${t}</b><small>${s}</small></span></button>`).join("")}</div>`;
    const SEEN = "This puts you in your groups. Your number and email always stay private.";
    S.login = () => {
      const link = /^#join\/(\w+)$/.exec(location.hash); if (link && A.ROLES[link[1]] && !ways.v.role) ways.v.role = link[1];
      if (location.hash === "#driver" && ways.at === "hello") ways.at = "d1";
      const W = C.ways, v = ways.v, at = ways.at, hi = at === "d1" || at === "d2", join = at !== "enter", first = String(v.name || "").trim().split(/\s+/)[0], to = (x) => { ways.at = x; S.login(); scrollTo(0, 0); const h = $("h1"); if (h) h.focus({ preventScroll: true }); };
      const google = W.google ? (inapp ? `<a class="btn glass" href="${esc(chrome())}">${/iPhone|iPad/.test(navigator.userAgent) ? "Open in Safari" : "Open in Chrome"} to use Google</a>` : `<button type="button" class="btn google" data-in>${G}<span>Continue with Google</span></button>`) : "";
      if (at === "hello" || !W.password) {
        A.shutters();
        app.innerHTML = `<div class="gate hills">${A.view("dawn", false, true).back}${A.view("dawn", false, true).front}<div class="mark"><img src="logo-poster-192.png" alt=""><button class="pill" data-install hidden>Install the app</button></div><div class="in"><h1 tabindex="-1">Pantnagar Campus</h1><p>${{ alumni: "Find your batch again", retired: "Your students are here", teacher: "Talk to your students in one place" }[v.role] || "One app for Pantnagar"}</p><p class="err" role="alert">${esc(C.error)}</p>${W.password ? '<button class="btn main" data-to="1">Create account</button><button class="btn glass" data-to="enter">Log in</button><button class="plain" data-to="d1">टुक-टुक चलाते हैं? I drive a tuk-tuk</button>' : ""}${google}<p class="small">By continuing you agree to the <a href="../terms.html">terms</a> and <a href="../privacy.html">privacy policy</a>. Made by students, not an official university service. <a href="#help">Emergency numbers</a></p></div></div>`;
      } else {
        const T = { enter: ["Welcome back", ""], 1: ["Who are you?", ""], 2: ["What is your name?", "Others see it when you post or write."], 3: [`Hi ${esc(first)}.`, SEEN], 4: ["Last one. How will you log in?", "Only you can see this."], d1: ["आपका नाम और ऑटो", "Your name and auto"], d2: ["फ़ोन नंबर और पिन", "SMS नहीं आएगा। अपना पिन खुद चुनें। No SMS will come: choose your own PIN."] }[at], n = hi ? +at[1] : at, all = hi ? 2 : 4;
        const F = { enter: `<label>Mobile number or email<input name="email" maxlength="120" autocomplete="username" autocapitalize="off" spellcheck="false" required value="${esc(v.email)}"></label>${secret(false)}`, 1: roles(v.role), 2: `<label>Full name<input name="name" maxlength="60" autocomplete="name" required value="${esc(v.name)}"></label>`, 3: ask(v.role, v), 4: ident(), d1: `<label>नाम / Name<input name="name" maxlength="60" autocomplete="name" required value="${esc(v.name)}"></label><label>ऑटो नंबर / Auto number<input name="tag" maxlength="14" autocapitalize="characters" autocomplete="off" placeholder="UK06 TA 1234" required value="${esc(v.tag)}"></label>`, d2: tel(true) + secret(true, true, true) }[at];
        const B = { enter: "Log in", 1: "Next", 2: "Next", 3: "Next", 4: "Create my account", d1: "आगे / Next", d2: "खाता बनाएं / Create account" }[at];
        app.innerHTML = `<div class="gate form"><div class="in"><div class="steps"><button type="button" class="back" data-back aria-label="Back">${BACK}</button>${join ? `<div class="bars" role="img" aria-label="Step ${n} of ${all}">${Array.from({ length: all }, (_, k) => `<i${k < n ? ' class="on"' : ""}></i>`).join("")}</div>` : ""}</div><h1 tabindex="-1">${T[0]}</h1>${T[1] ? `<p class="dim">${T[1]}</p>` : ""}<form novalidate>${F}<p class="err" role="alert">${esc(C.error)}</p>${at === 1 ? "" : `<button class="btn main">${B}</button>`}</form>${at === "enter" ? google : ""}<p class="small">${at === "enter" ? 'Forgot your PIN or password? <a href="mailto:teerthasrirathodbanoth@gmail.com?subject=Pantnagar%20Campus%3A%20password">Write to us</a>' : at === 4 ? "You can delete your account at any time." : at === "d1" ? '<button type="button" class="plain" data-to="enter">पहले से खाता है? Log in</button>' : ""}</p></div></div>`;
      }
      C.error = ""; A.install.bind();
      for (const b of app.querySelectorAll("[data-to]")) b.onclick = () => to(b.dataset.to === "1" ? 1 : b.dataset.to);
      for (const b of app.querySelectorAll("[data-role]")) b.onclick = () => { v.role = b.dataset.role; to(2); };
      const g = $("[data-in]"); if (g) g.onclick = async () => { g.disabled = true; try { await C.signIn(); } catch { g.disabled = false; $(".err").textContent = "No internet. Try again."; } };
      const f = $("form"); if (!f) return;
      if (at === 3) bindAsk(v.role);
      const hold = () => { const x = Object.fromEntries(new FormData(f)); delete x.password; Object.assign(v, x); };
      $("[data-back]").onclick = () => { hold(); if (at === "d1" && location.hash === "#driver") location.hash = "#home"; to(at === "d2" ? "d1" : typeof at === "number" && at > 1 ? at - 1 : "hello"); };
      for (const b of app.querySelectorAll("[data-by]")) b.onclick = () => { hold(); v.by = b.dataset.by; S.login(); };
      const eye = $("[data-eye]"); if (eye) eye.onclick = () => { const i = $("[name=password]"), on = i.type === "password"; i.type = on ? "text" : "password"; eye.textContent = on ? "Hide" : "Show"; eye.setAttribute("aria-pressed", on); };
      onForm((x) => {
        // Each step is checked with the rules of the whole registration, the later answers filled in for it.
        const last = at === 4 || at === "d2", bad = !join ? (!x.email.trim() || !x.password ? "Write your number or email, and your PIN." : "") : at === 3 ? badWho(v.role, x) : C.badJoin({ name: v.name, email: "a@b.co", password: "fill-in-12", ...x });
        if (bad) return bad;
        if (at === "d1" && !/\d/.test(x.tag)) return "ऑटो नंबर लिखें। Write the auto number.";
        if (at === "d2" && !A.phone(x.email)) return "10 अंक का मोबाइल नंबर लिखें। Write a 10-digit mobile number.";
        if (join && !last) { hold(); to(at === "d1" ? "d2" : at + 1); return ""; }
        const b = $("form .main"), was = b.textContent, whole = { ...v, ...x, who: hi ? { role: "driver", college: "Tuk-tuk driver", year: DRIVER } : join ? A.readWho(v.role, v).profile : null }; b.disabled = true; b.textContent = "One moment…"; $(".err").textContent = "";
        (join ? C.join(whole) : C.enter(x.email, x.password)).then(() => { ways.v = { by: "phone" }; ways.at = "hello"; if (C.profile && C.profile.year === DRIVER) { keepDriver(C.profile.name, whole.tag && String(whole.tag).trim().toUpperCase()); location.href = DUTY; return; } toast("Welcome, " + ((C.profile && C.profile.name) || "").split(" ")[0]); go(); }).catch((e) => { if (C.session) { go(); return; } b.disabled = false; b.textContent = was; hold(); if (/already registered/.test(C.say(e))) { C.error = C.say(e); to("enter"); } else $(".err").textContent = C.say(e); });
        return "";
      });
    };
    S.driver = () => { keepDriver(C.profile && C.profile.name); location.replace(DUTY); };
    const draft = { role: "", name: "" };   // kept while somebody changes who they are
    const tail = (p) => `${p.admin ? '<h2>Running the app</h2><div class="two"><a class="btn main" href="#dashboard" style="margin:0">Dashboard</a><a class="btn" href="#surveys" style="min-height:58px">Surveys</a></div>' : ""}<h2>Notifications</h2><div data-switch></div>${p.role === "teacher" && p.confirmed && !p.admin ? '<a class="btn" href="#waiting">Confirm people</a>' : ""}<h2>Leave</h2><div class="acts"><button class="btn" data-out>Sign out</button><button class="btn stop" data-del>Delete</button></div><p class="dim">Delete removes your account, offers and messages for good. Exams and outlines on this phone stay.</p>${more()}`;
    S["me/edit"] = () => S.me("edit");
    // Answers that are saved are shown, not asked again. The questions come back only behind "Change".
    S.me = (mode) => {
      const edit = mode === "edit";
      if (!C.on) { page("You", more()); A.install.bind(); return; }
      if (!C.session) { S.login(); return; }
      const p = C.profile || {}, first = !p.ready;
      const driver = p.year === DRIVER, role = driver ? "" : draft.role || A.guessRole(p) || ways.v.role || "";
      const done = !first && !edit && (driver || !C.rooms() || (p.role && p.listed));
      const mail = `<p class="dim">${esc(A.showId(C.session.email))}${p.university_email ? ' · <span class="tag g">University email</span>' : ""}</p>`;
      page(first ? "Who are you?" : edit ? "Change my answers" : "My account", done ? `<div class="person"><a href="#me/icon" aria-label="Change my picture">${A.face(p.name, "t", p.icon)}</a><h2>${esc(p.name)}</h2><p>${esc(A.meLine(p))}</p>${driver ? "" : `<p>${{ public: "Public", private: "Private" }[p.seen_as] || "Public or private: not chosen yet"}</p>`}</div><div class="acts">${driver ? "" : `<a class="btn" href="#person/${C.uid()}">See my page</a><a class="btn" href="#me/profile">Skills and links</a>`}<a class="btn" href="#me/icon">Picture</a><a class="btn" href="#me/edit">Change my answers</a></div>${mail}${tail(p, driver)}` : `${mail}${driver ? "" : role ? `<div class="acts"><span class="btn">${A.ROLES[role][0]}</span><button class="plain" data-swap>Not me, change</button></div>` : roles("")}${driver || role ? `<form><label>Your name<input name="name" maxlength="60" required autocomplete="name" value="${esc(draft.name || p.name)}"></label>${driver ? "" : ask(role, p) + `<p class="dim">${SEEN}${A.needsConfirm(role) && !p.confirmed ? ` The ${role === "staff" ? "staff" : role === "retired" ? "retired teachers'" : "teachers'"} group opens after somebody confirms you.` : ""}</p>`}<p class="err" role="alert"></p><button class="btn main">${first ? "Start" : "Save"}</button></form>` : ""}${first || edit ? "" : tail(p, driver)}`, first ? "" : edit ? "#me" : "#home"); A.install.bind();
      const keepName = () => { const n = $("[name=name]"); if (n) draft.name = n.value; }, swap = $("[data-swap]");
      if (swap) swap.onclick = () => { keepName(); swap.parentElement.outerHTML = roles(role); $("form").hidden = true; bindRoles(); };
      const bindRoles = () => { for (const b of app.querySelectorAll("[data-role]")) b.onclick = () => { draft.role = b.dataset.role; S.me(mode); }; };
      bindRoles(); if (role) bindAsk(role);
      if ($("form")) onForm((v) => {
        if ((v.name.match(/\p{L}/gu) || []).length < 3) return "Write your full name.";
        const w = driver ? { profile: { college: p.college, year: p.year } } : A.readWho(role, v), bad = w.error || (driver ? "" : badWho(role, v)); if (bad) return bad;
        const asked = !first && !p.seen_as;
        const b = $("form .main"); b.disabled = true;
        C.saveProfile({ name: A.text(v.name, 60), ...w.profile }).then(() => { draft.role = draft.name = ""; toast(first ? "Welcome, " + C.profile.name.split(" ")[0] : "Saved"); if (first) go(); else location.hash = asked && !driver ? "#feedback?saved" : edit ? "#me" : C.rooms() ? "#groups" : "#home"; }).catch((e) => { b.disabled = false; $(".err").textContent = C.say(e); });
        return "";
      });
      sw($("[data-switch]"));
      const o = $("[data-out]"), d = $("[data-del]");
      if (o) o.onclick = async () => { await C.signOut(); location.hash = "#home"; go(); };
      if (d) removeBtn(d, async () => { d.disabled = true; try { await C.deleteMe(); toast("Your account is deleted."); location.hash = "#home"; go(); } catch (e) { d.disabled = false; toast(C.say(e)); } });
    };
    // --- Notifications ----------------------------------------------------------------------------------------
    const NOIOS = "On iPhone, install the app first, then turn this on inside it.";
    const turnOn = async (b, after) => { b.disabled = true; try { const r = await C.push.on(); toast(r === "on" ? "Notifications are on" : r === "blocked" ? "Your phone is blocking them. Allow notifications for Pantnagar in the phone settings." : "Not turned on"); } catch (e) { toast(C.say(e)); } after(); };
    const sw = (box) => {
      if (!box) return;
      const st = C.push.state(), again = () => { if (box.isConnected) sw(box); };
      box.innerHTML = `<div class="rows"><button class="row" role="switch" aria-checked="${st === "on"}" data-sw${st === "none" || st === "blocked" ? " disabled" : ""}><span><b>Messages and notices</b><small>${{ on: "On for this phone", off: "Off", blocked: "Blocked. Allow notifications for Pantnagar in the phone settings.", none: /iPhone|iPad/.test(navigator.userAgent) ? NOIOS : "This browser cannot show them." }[st]}</small></span><i class="sw"></i></button></div>`;
      $("[data-sw]", box).onclick = (e) => { const b = e.currentTarget; if (st === "on") { b.disabled = true; C.push.off().catch(() => {}).then(() => { toast("Notifications are off"); again(); }); } else turnOn(b, again); };
    };
    // Asked once on the home screen; after "Not now" it stays in My account.
    const LATER = "pantnagar-app:v1:push-later";
    A.pushCard = (box) => {
      let later = false; try { later = !!localStorage.getItem(LATER); } catch { /* storage is blocked */ }
      if (!box || !live() || later || C.push.state() !== "off") return;
      box.innerHTML = '<div class="card ask"><b>Know when someone messages you</b><p>Turn on notifications for market messages and campus notices.</p><div class="acts"><button class="btn main" data-yes>Turn on</button><button class="btn" data-later>Not now</button></div></div>';
      const no = () => { try { localStorage.setItem(LATER, "1"); } catch { /* asked again next time */ } box.innerHTML = ""; };
      $("[data-later]", box).onclick = no; $("[data-yes]", box).onclick = (e) => turnOn(e.currentTarget, () => { if (C.push.state() === "off") box.innerHTML = ""; else no(); });
    };
    if ("serviceWorker" in navigator) navigator.serviceWorker.addEventListener("message", (e) => { const h = e.data && e.data.go; if (typeof h === "string" && /^#[\w/.-]+$/.test(h)) { if (location.hash === h) go(); else location.hash = h; } });
    S.news = async () => {
      if (!live()) { location.hash = "#home"; return; }
      const at = here(), boss = C.profile.admin; page("Notices", `${boss ? '<form><label>Title<input name="title" maxlength="60" required autocomplete="off"></label><label>Message <small>(optional)</small><textarea name="body" maxlength="240"></textarea></label><p class="err" role="alert"></p><button class="btn main" data-send>Send to everybody</button></form><h2>Sent</h2>' : ""}<div data-box><p class="dim">Loading…</p></div>`);
      const draw = async () => { const box = $("[data-box]"); try { const l = await C.news(); if (here() !== at) return; box.innerHTML = l.length ? l.map((n) => `<div class="msg"><b>${esc(n.title)}</b>${n.body ? "\n" + esc(n.body) : ""}<small>${when(n.created_at)}</small>${boss ? `<button class="btn stop" data-x="${esc(n.id)}" style="margin-top:8px">Delete</button>` : ""}</div>`).join("") : "<p>No notices yet.</p>"; for (const b of box.querySelectorAll("[data-x]")) removeBtn(b, async () => { try { await C.dropNews(b.dataset.x); draw(); } catch (e) { toast(C.say(e)); } }); } catch (e) { if (here() === at) failed(box, e, draw); } };
      if (boss) { const b = $("[data-send]"), f = $("form"), calm = () => { delete b.dataset.sure; b.textContent = "Send to everybody"; }; f.oninput = calm; onForm((v) => { if (A.text(v.title).length < 3) return "Write a title."; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again: every phone gets it"; return ""; } b.disabled = true; C.putNews(v.title, v.body).then(() => { f.reset(); $(".err").textContent = ""; toast("Sent"); draw(); }).catch((e) => { $(".err").textContent = C.say(e); }).finally(() => { b.disabled = false; calm(); }); return ""; }); }
      await draw();
    };
    C.onOut = () => { C.error = "You were signed out. Sign in again."; go(); };

    // --- Market -------------------------------------------------------------------------------------------------
    const card = (o, full) => `<${full ? "div" : `a href="#market/${o.id}"`} class="offer ${o.kind}${o.open ? "" : " off"}${full ? " full" : ""}"><div class="pic2">${o.photo ? `<img src="${esc(o.photo)}" alt="" loading="lazy">` : icon(o.kind)}</div><b>${esc(o.title)}</b><strong>${o.open ? A.priceText(o) : A.OFFER[o.kind][2]}</strong><small>${full ? A.OFFER[o.kind][0] + " · " : ""}${o.mine ? "You" : esc(o.by)}</small></${full ? "div" : "a"}>`;
    S.market = () => {
      if (!live()) { old.market(); return; }
      const st = S.market.st2 || (S.market.st2 = { kind: "", q: "" }), mine = local().filter((o) => o.open);
      page("Campus market", `${A.marketTabs("market")}<div class="two"><a class="btn main" href="#market/new" style="margin:0">Sell something</a><a class="btn" href="#chats" style="min-height:58px">Messages<span class="count" data-n hidden></span></a></div>${kindBar(st.kind, true)}<input type="search" data-q placeholder="Search" aria-label="Search offers" value="${esc(st.q)}" autocomplete="off"><div data-list aria-live="polite"><p class="dim">Loading…</p></div>${mine.length ? `<h2>Only on this phone</h2><p class="dim">From before sign-in. Nobody else sees these yet.</p>${ul(mine.map((o) => `<li><a href="#market/new?l=${o.id}"><span><b>${esc(o.title)}</b><small>${A.priceText(o)}</small></span><span class="tag g">Post it</span></a></li>`).join(""))}` : ""}${A.demoOffers(st.kind)}`);
      A.bindMarketTabs(); let run = 0, all = [];
      const draw = async (more) => {
        const n = ++run, box = $("[data-list]");
        try {
          const r = await C.offers({ ...st, from: more ? all.length : 0 }); if (n !== run || !box.isConnected) return;
          all = more ? [...all, ...r.list.filter((x) => !all.some((y) => y.id === x.id))] : r.list;
          box.innerHTML = all.length ? `<div class="offers">${all.map((o) => card(o)).join("")}</div>${r.more ? '<button class="btn" data-more style="width:100%;margin-top:12px">Show more</button>' : ""}` : st.q ? A.sellInstead(st.q) : `<p><b>${st.kind ? "None yet." : ""} Be the first.</b> Sell a thing, a skill or a service, and everyone on campus sees it.</p>`;
          const m = box.querySelector("[data-more]"); if (m) m.onclick = () => draw(true);
        } catch (e) { if (n === run && box.isConnected) failed(box, e, () => draw()); }
      };
      let wait = 0; $("[data-q]").oninput = (e) => { st.q = e.target.value; clearTimeout(wait); wait = setTimeout(draw, 300); };
      for (const b of app.querySelectorAll("[data-kind]")) b.onclick = () => { st.kind = st.kind === b.dataset.kind ? "" : b.dataset.kind; S.market(); };
      draw(); badge($("[data-n]"));
    };
    // The newest offers, on the home screen. Nothing is shown when there are none.
    A.fresh = async (el) => { if (!el || !live()) return; try { const r = (await C.offers({})).list.filter((o) => o.open).slice(0, 8); if (el.isConnected && r.length) el.innerHTML = `<div class="h-row"><h2>New in the market</h2><a href="#market">See all</a></div><div class="rail">${r.map((o) => card(o)).join("")}</div>`; } catch { /* shown next time */ } };
    const badge = async (el) => { if (!el || !live()) return; try { const n = await C.unread(); if (el.isConnected) { el.hidden = !n; el.textContent = n > 99 ? "99+" : n; } } catch { /* shown next time */ } };
    A.badge = badge;

    // Shared offers that could answer an ask. The search needs all its words, so each word is looked up alone.
    A.cloudFit = async (ask) => { if (!live()) return []; const w = [...A.askWords(ask)].sort((a, b) => b.length - a.length).slice(0, 3), seen = new Map(); for (const r of await Promise.all(w.map((q) => C.offers({ q })))) for (const o of r.list) seen.set(o.id, o); return A.fitOffers([...seen.values()], ask); };

    S["market/new"] = async (x, q) => {
      if (!live()) { old.new(x, q); return; }
      const from = q && q.get("l") ? local().find((o) => o.id === q.get("l")) : null, id = q && q.get("e");
      let o = null;
      if (id && C.isId(id)) { page("Change offer", '<p class="dim">Loading…</p>', "#market"); const at = here(); try { o = await C.offer(id); } catch (e) { toast(C.say(e)); } if (here() !== at) return; if (!o || !o.mine) { location.hash = "#market"; return; } }
      const kinds = (on) => `<div class="kinds" role="group" aria-label="What are you selling?">${Object.entries(A.SELL).map(([k, [t, s]]) => `<button type="button" class="${k}" data-kind="${k}" aria-pressed="${on === k}">${icon(k)}<b>${t}</b><small>${s}</small></button>`).join("")}</div>`;
      const v0 = o || from || { kind: "product", title: A.text(q && q.get("t"), 80), price: null, unit: "all", note: "", place: "" }, st = { kind: v0.kind, blob: null };
      page(o ? "Change offer" : "Sell something", `${kinds(st.kind)}<form><div class="note">Selling as <b>${esc(C.profile.name)}</b>. An offer always carries the name of your account.</div><label>What are you selling?<input name="title" maxlength="80" minlength="2" required autocomplete="off" placeholder="3D printing, a drafter, guitar lessons" value="${esc(v0.title)}"></label><label>Price in rupees <small>(0 = free, empty = settle in chat)</small><input name="price" type="number" inputmode="decimal" min="0" max="1000000" step="any" value="${v0.price == null ? "" : v0.price}"></label><label>Price for<select name="unit">${opts(Object.entries(A.UNITS).map(([k, t]) => [k, t || "all of it"]), v0.unit)}</select></label><label>Photo <small>(optional)</small><input type="file" accept="image/*" data-photo></label><div data-prev>${v0.photo ? `<img src="${esc(v0.photo)}" alt="" style="width:100%;border-radius:20px;margin-top:10px">` : ""}</div><label>More about it<textarea name="note" maxlength="400">${esc(v0.note)}</textarea></label><label>Where to meet<input name="place" maxlength="60" autocomplete="off" placeholder="Library steps" value="${esc(v0.place)}"></label><p class="dim">Everyone signed in sees this with your name. No phone numbers, alcohol, tobacco, drugs, weapons or exam answers.</p><p class="err" role="alert"></p><button class="btn main">${o ? "Save" : "Put it in the market"}</button></form>`, o ? "#market/" + o.id : "#market");
      const toBlob = async (url) => { try { return await (await fetch(url)).blob(); } catch { return null; } };
      if (from && from.photo) st.blob = await toBlob(from.photo);
      for (const b of app.querySelectorAll("[data-kind]")) b.onclick = () => { st.kind = b.dataset.kind; for (const y of app.querySelectorAll("[data-kind]")) y.setAttribute("aria-pressed", y === b); };
      $("[data-photo]").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { const url = await shrink(f); st.blob = await toBlob(url); $("[data-prev]").innerHTML = `<img src="${url}" alt="Your photo" style="width:100%;border-radius:20px;margin-top:10px">`; } catch { toast("That picture could not be read."); } };
      onForm((v) => {
        if (A.text(v.title).length < 2) return "Write what it is.";
        if (A.hasPhone([v.title, v.note, v.place].join(" | "))) return "Take the phone number out. People can message you here.";
        const b = $("form > .main"); b.disabled = true; b.textContent = "Saving…";
        C.putOffer({ ...v, kind: st.kind }, o, st.blob).then((r) => { if (from) A.dropLocal(from.id); toast(r.held ? "Saved. We look at it before others see it." : o ? "Saved" : "It is in the market"); location.hash = "#market/" + r.id; }).catch((e) => { b.disabled = false; b.textContent = o ? "Save" : "Put it in the market"; $(".err").textContent = C.say(e); });
        return "";
      });
    };

    S["market/id"] = async (id) => {
      if (/^demo-/.test(id)) { A.demoService(id); return; }
      if (!live() || !C.isId(id)) { old.id(id); return; }
      const at = here(); page("Offer", '<div data-box><p class="dim">Loading…</p></div>', "#market");
      let o; try { o = await C.offer(id); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["market/id"](id)); return; }
      if (here() !== at) return;
      if (o && o.kind === "want") { location.replace("#wanted/" + o.id); return; }
      if (!o) { page("Offer", '<p>This offer is no longer there.</p><a class="btn main" href="#market">See the market</a>', "#market"); return; }
      page(A.OFFER[o.kind][0], `${card(o, true)}${o.note ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(o.note)}</p>` : ""}${o.place ? `<p><b>Meet at:</b> ${esc(o.place)}</p>` : ""}
        ${o.mine ? `${o.hidden ? '<div class="note"><b>Hidden.</b> ' + (o.held ? "We look at some offers before others see them. This one is waiting." : "Several people reported this offer. Only you see it now.") + "</div>" : ""}<a class="btn main" href="#chats">Messages</a><div class="acts"><button class="btn" data-open>${o.open ? A.OFFER[o.kind][2] : "Offer it again"}</button><a class="btn" href="#market/new?e=${o.id}">Change</a><button class="btn stop" data-del>Delete</button></div>` : `<a class="btn main" href="#chats/${o.id}.${C.uid()}">${o.kind === "product" ? "Buy this" : "I want this"}</a><p class="dim">Opens a private message to ${esc(o.by.split(" ")[0])}.</p>`}
        <div class="acts"><button class="btn" data-send>Send to a friend</button>${o.mine ? "" : `<a class="btn" href="#person/${esc(o.owner)}">Who is this?</a>` + '<button class="btn" data-bad>Report</button>'}</div><div data-why hidden><form><label>What is wrong?<input name="why" maxlength="200" autocomplete="off" required></label><p class="err" role="alert"></p><button class="btn">Send report</button></form></div>
        <p class="dim">Meet in a public place, see it first, and pay each other directly. This app takes no money and has not checked the offer.</p>`, "#market");
      $("[data-send]").onclick = () => share(o.title, `${o.title}, ${A.priceText(o)}. On the Pantnagar Campus market:\n${C.here()}#market/${o.id}`);
      if (o.mine) {
        $("[data-open]").onclick = async () => { try { await C.openOffer(o, !o.open); S["market/id"](id); } catch (e) { toast(C.say(e)); } };
        removeBtn($("[data-del]"), async () => { try { await C.dropOffer(o); location.hash = "#market"; } catch (e) { toast(C.say(e)); } });
      } else {
        $("[data-bad]").onclick = () => { $("[data-why]").hidden = false; $("[data-why] input").focus(); };
        onForm((v) => { C.report(o, v.why).then(() => { $("[data-why]").hidden = true; toast("Thank you. We will look at it."); }).catch((e) => { $(".err").textContent = C.say(e); }); return ""; });
      }
    };

    // --- Groups: the ones that follow from who you are --------------------------------------------------------
    const oldGroups = S.groups, oldGroup = S["groups/id"], SEENKEY = "pantnagar-app:v1:rooms-seen";
    const seen = () => { try { return JSON.parse(localStorage.getItem(SEENKEY)) || {}; } catch { return {}; } }, see = (id, n) => { try { localStorage.setItem(SEENKEY, JSON.stringify({ ...seen(), [id]: n })); } catch { /* the dot stays */ } };
    const GI = { campus: ["k", "home"], class: ["y", "study"], batch: ["m", "cap"], department: ["g", "leaf"], college: ["o", "board"], alumni: ["m", "cap"], teachers: ["b", "board"], retired: ["g", "leaf"], staff: ["t", "key"], made: ["p", "study"] }, RANK = Object.keys(GI);
    const known = () => C.rooms() && C.profile.role && C.profile.listed;
    const groupRow = (g) => { const [c, i] = GI[g.kind] || GI.campus, fresh = g.last_id && g.last_id > (seen()[g.id] || 0); return `<li><a class="hit" href="#groups/${g.id}"><span class="found t-${c}">${icon(i)}</span><span><b>${esc(g.name)}</b><small class="one">${g.last_body ? esc(g.last_by.split(" ")[0]) + ": " + esc(g.last_body) : g.people + (g.people === 1 ? " person" : " people") + ". Say hello first"}</small></span>${fresh ? '<i class="dot" aria-label="New"></i>' : g.last_at ? `<span class="tag">${when(g.last_at)}</span>` : ""}</a></li>`; };
    const order = (l) => l.sort((a, b) => (b.last_id || 0) - (a.last_id || 0) || RANK.indexOf(a.kind) - RANK.indexOf(b.kind));
    // Each kind of person gets a message in the right tone, straight into WhatsApp.
    const INVITE = {
      teacher: "Respected Sir/Ma'am,\nA few of us students at Pantnagar are building one app that brings students, teachers and alumni together: exam dates, hostel and office numbers, tuk-tuks and groups for each class and department. It is a student project, not an official university service. If you have a few minutes, please have a look and tell us what would be useful to you.",
      retired: "Respected Sir/Ma'am,\nWe are students at Pantnagar, building one place where the university's retired teachers, present teachers, students and alumni can find each other again. It is a student project, not an official university service. We would be honoured if you joined.",
      alumni: "Respected Sir/Ma'am,\nWe are students at Pantnagar, building one app that brings Pantnagar's students, teachers and alumni together. Choose your degree and year, and you will find your batch and your department. It is a student project, not an official university service. We would be grateful if you joined and told us what you think.",
      student: "Hey all! Our class has its own group on the Pantnagar Campus app now. Exam dates, tuk-tuks, hostel numbers and a campus market are in there too. It takes a minute to join:",
    };
    const inviteTo = (role) => { const url = "https://wa.me/?text=" + encodeURIComponent(`${INVITE[role]}\n${C.here()}#join/${role}`); window.open(url, "_blank", "noopener"); };
    A.inviteTo = inviteTo;
    // On the home screen: the groups with something new, or the one question older accounts were never asked.
    A.homeGroups = async (el) => {
      if (!el || !live() || !C.rooms() || C.profile.year === DRIVER) return;
      const card = (t, s, to = "#me") => `<a class="next join" href="${to}"><span class="num">?</span><span><b>${t}</b><small>${s}</small></span></a>`;
      if (!known()) { el.innerHTML = card("Which degree are you doing?", "Four quick picks, and you are in your class and department groups."); return; }
      const open = C.profile.seen_as === "" ? card("Can others find you?", "Choose public or private.", "#me/seen") : ""; el.innerHTML = open;
      try { const l = order(await C.spaces()).slice(0, 3); if (el.isConnected && l.length) el.innerHTML = `${open}<div class="h-row"><h2>Your people</h2><a href="#groups">All groups</a></div>${ul(l.map(groupRow).join(""))}`; } catch { /* shown next time */ }
    };
    S["groups/old"] = () => oldGroups();
    S.groups = async () => {
      if (!live() || !C.rooms()) { oldGroups(); return; }
      if (!known()) { location.replace("#me"); return; }
      const at = here(), p = C.profile, wait = A.needsConfirm(p.role) && !p.confirmed; page("Your groups", `${wait ? `<div class="note"><b>Waiting to be confirmed.</b> The ${p.role === "staff" ? "staff" : "teachers'"} group opens when somebody confirms who you are.</div>` : ""}<div data-box><p class="dim">Loading…</p></div><h2>Study groups</h2><div data-made><p class="dim">Study for an exam, build something, or chase a question together.</p></div><div class="acts"><a class="btn" href="#circles/new">Start a group</a><a class="btn" href="#circles">See all</a><a class="btn" href="#people">Find people</a></div><h2>Bring them in</h2><div class="acts"><button class="btn main" data-ask="student">Invite classmates</button><button class="btn" data-ask="teacher">Invite your teachers</button><button class="btn" data-ask="alumni">Invite alumni</button><button class="btn" data-ask="retired">Invite retired teachers</button></div><p class="dim">Your groups follow from what you told us. <a href="#me">Change it</a>. To plan tasks and attendance, try the <a href="#groups/old">group tools on this phone</a>.</p>`);
      for (const b of app.querySelectorAll("[data-ask]")) b.onclick = () => inviteTo(b.dataset.ask);
      A.openGroups($("[data-made]"));
      const draw = async () => { try { const l = order(await C.spaces()); if (here() === at) $("[data-box]").innerHTML = ul(l.map(groupRow).join("")); } catch (e) { if (here() === at) failed($("[data-box]"), e, draw); } };
      await draw(); if (here() === at && !timer) timer = setInterval(() => { if (document.visibilityState === "visible") draw(); }, 15000);
    };
    S["groups/id"] = async (id) => {
      if (!C.isId(id) || !live() || !C.rooms()) { oldGroup(id); return; }
      const at = here(), me = C.uid(); page("Group", '<div data-box><p class="dim">Loading…</p></div>', "#groups");
      let g, list; try { const [a, b] = await Promise.all([C.spaces(), C.room(id)]); g = a.find((x) => x.id === id); list = b; } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["groups/id"](id)); return; }
      if (here() !== at) return; if (!g) { location.replace("#groups"); return; }
      page(g.name, `<a class="about" href="#people/${id}"><b>${g.people} ${g.people === 1 ? "person" : "people"}</b><span>See who</span></a><div class="talk" data-talk aria-live="polite"></div><form class="say"><textarea name="text" rows="1" maxlength="1000" required aria-label="Message" placeholder="Message"></textarea><button class="btn main" aria-label="Send">Send</button></form><p class="err" role="alert"></p><p class="dim">Only this group sees it. A ✓ means somebody confirmed who they are.</p><div data-foot></div>`, "#groups");
      if (g.kind === "made") A.groupFoot($("[data-foot]"), id);
      let last = -1;
      const show = (l) => { const n = l.length ? l[l.length - 1].id : 0; if (n + l.length / 1e4 === last) return; last = n + l.length / 1e4; see(id, n);
        $("[data-talk]").innerHTML = l.map((m) => `<div class="b${m.author === me ? " me" : ""}" data-m="${m.id}" tabindex="0">${m.author === me ? "" : `<b>${esc(m.by_name)}${m.by_ok ? ' <i title="Confirmed">✓</i>' : ""}</b><em>${esc(m.by_line)}</em>`}${esc(m.body)}<small>${m.hidden && m.author === me ? "Only you see this. It is waiting to be checked. " : ""}${when(m.created_at)} <button type="button" class="plain" data-${m.author === me || C.profile.admin ? "drop" : "bad"}="${m.id}">${m.author === me || C.profile.admin ? "Delete" : "Report"}</button></small></div>`).join("") || '<p class="dim">Nobody has written yet. Say who you are and what you are up to.</p>'; scrollTo(0, document.body.scrollHeight); };
      const pull = async () => { try { const l = await C.room(id); if (here() === at) show(l); } catch { /* next time */ } };
      show(list); if (!timer) timer = setInterval(() => { if (document.visibilityState === "visible") pull(); }, 6000);
      $("[data-talk]").onclick = async (e) => { const b = e.target.closest("button"); if (!b) return; if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = b.dataset.drop ? "Tap again to delete" : "Tap again to report"; return; } b.disabled = true; try { if (b.dataset.drop) await C.dropPost(b.dataset.drop); else { await C.reportPost(b.dataset.bad); toast("Thank you. Three reports hide a message."); } last = -1; pull(); } catch (x) { toast(C.say(x)); } };
      const f = $("form"); onForm((v) => { const t = A.text(v.text, 1000); if (!t) return ""; const b = $("form .main"); b.disabled = true; C.post(id, t).then(() => { f.reset(); $(".err").textContent = ""; return pull(); }).catch((e) => { $(".err").textContent = C.say(e); }).finally(() => { b.disabled = false; }); return ""; });
    };
    S["people/id"] = async (id) => {
      if (!live() || !C.isId(id) || !C.rooms()) { location.replace("#groups"); return; }
      const at = here(); page("People", '<input type="search" data-q aria-label="Search people" placeholder="Name, department or lab" autocomplete="off"><div data-box><p class="dim">Loading…</p></div>', "#groups/" + id);
      let l; try { l = await C.people(id); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["people/id"](id)); return; }
      if (here() !== at) return;
      const draw = () => { const q = $("[data-q]").value.trim().toLowerCase(), r = l.filter((p) => !q || [p.name, p.line, p.lab].join(" ").toLowerCase().includes(q)); $("[data-box]").innerHTML = r.length ? ul(r.map((p) => { const in1 = `<span><b>${esc(p.name)}${p.ok ? ' <span class="tag g">✓ Confirmed</span>' : ""}</b><small>${esc(p.line)}${p.lab ? "<br>Lab: " + esc(p.lab) : ""}</small></span>`; const pic = A.face(p.name, "t", p.icon); return `<li>${C.isId(p.id) ? `<a class="hit" href="#person/${p.id}">${pic}${in1}<span class="go" aria-hidden="true">›</span></a>` : `<div class="row hit">${pic}${in1}</div>`}</li>`; }).join("")) + (q ? "" : '<p class="dim">People who chose private are not listed.</p>') : "<p>Nobody by that name here.</p>"; };
      $("[data-q]").oninput = draw; draw();
    };
    S.waiting = async () => {
      if (!live() || !C.rooms()) { location.replace("#home"); return; }
      const at = here(); page("Confirm people", '<p>Confirm only somebody you know. They get into the group for teachers, retired teachers or staff.</p><div data-box><p class="dim">Loading…</p></div>', "#me");
      let l; try { l = await C.waiting(); } catch (e) { if (here() === at) failed($("[data-box]"), e, S.waiting); return; }
      if (here() !== at) return;
      $("[data-box]").innerHTML = l.length ? ul(l.map((p) => `<li><div class="row"><span><b>${esc(p.name)}</b><small>${esc(p.line)}, ${esc(p.college)}</small></span><button class="btn" data-ok="${p.id}">Confirm</button></div></li>`).join("")) : "<p>Nobody is waiting.</p>";
      for (const b of app.querySelectorAll("[data-ok]")) b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Sure?"; return; } b.disabled = true; try { await C.confirm(b.dataset.ok); b.textContent = "Done"; } catch (e) { toast(C.say(e)); b.disabled = false; } };
    };

    // --- Messages -----------------------------------------------------------------------------------------------
    S.chats = async () => {
      if (!live()) { location.hash = "#market"; return; }
      const at = here(); page("Messages", '<div data-box><p class="dim">Loading…</p></div>', "#market");
      const draw = async (first) => { try { const t = (await Promise.all([C.talks(), C.dms()])).flat().sort((a, b) => b.at - a.at); if (here() !== at) return; $("[data-box]").innerHTML = t.length ? ul(t.map((x) => `<li><a href="#chats/${x.key}"><span class="mid"><b>${esc(x.who || "Someone")}</b><small>${esc(x.title)}</small><small class="one">${x.mineLast ? "You: " : ""}${esc(x.last)}</small></span>${x.unread ? `<span class="count">${x.unread}</span>` : `<span class="tag">${when(x.at)}</span>`}</a></li>`).join("")) : "<p>No messages yet. When someone writes to you, it comes here.</p>"; } catch (e) { if (first && here() === at) failed($("[data-box]"), e, () => draw(true)); } };
      await draw(true); if (here() === at && !timer) timer = setInterval(() => { if (document.visibilityState === "visible") draw(); }, 15000);
    };
    // Two people, without an offer between them.
    const direct = async (id) => {
      if (!live() || !C.isId(id)) { location.hash = "#market"; return; }
      const at = here(); page("Messages", '<div data-box><p class="dim">Loading…</p></div>', "#chats");
      let v; try { v = await C.dm(id); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => direct(id)); return; }
      if (here() !== at) return;
      if (!v) { page("Messages", "<p>You cannot write to this person.</p>", "#chats"); return; }
      page(v.name, `${v.line ? `<p class="dim">${esc(v.line)}</p>` : ""}<div class="talk" data-talk aria-live="polite"></div>${v.can ? '<form class="say"><textarea name="text" rows="1" maxlength="1000" required aria-label="Message" placeholder="Message"></textarea><button class="btn main" aria-label="Send">Send</button></form><p class="err" role="alert"></p>' : `<p>${v.blocked ? "You blocked this person." : "You cannot write to this person now."}</p>`}<p class="dim">Only the two of you see this. Never send money, passwords or OTPs.</p><button class="btn stop" data-block>${v.blocked ? "Unblock" : "Block this person"}</button>`, "#chats");
      let last = -1; const show = (l) => { const n = l.length ? l[l.length - 1].id : 0; if (n === last) return; last = n; $("[data-talk]").innerHTML = l.map((m) => `<div class="b${m.mine ? " me" : ""}">${m.about ? `<small>${esc(m.about)}</small>` : ""}${esc(m.body)}<small>${when(m.at)}</small></div>`).join("") || '<p class="dim">Write the first message.</p>'; scrollTo(0, document.body.scrollHeight); };
      show(v.list); const pull = async () => { try { const n = await C.dm(id); if (n && here() === at) show(n.list); } catch { /* next time */ } };
      if (!timer) timer = setInterval(() => { if (document.visibilityState === "visible") pull(); }, 5000);
      const k = $("[data-block]"); k.onclick = async () => { if (!v.blocked && !k.dataset.sure) { k.dataset.sure = 1; k.textContent = "Tap again to block"; return; } k.disabled = true; try { await C.dmBlock(id, !v.blocked); direct(id); } catch (e) { k.disabled = false; toast(C.say(e)); } };
      const f = $("form"); if (!f) return;
      onForm((x) => { const text = A.text(x.text, 1000); if (!text) return ""; const b = $("form .main"); b.disabled = true; C.dmSend(id, text).then(() => { f.reset(); $(".err").textContent = ""; return pull(); }).catch((e) => { $(".err").textContent = C.say(e); }).finally(() => { b.disabled = false; }); return ""; });
    };
    S["chats/id"] = async (key) => {
      if (String(key).startsWith("p.")) { direct(String(key).slice(2)); return; }
      const [oid, buyer] = String(key).split(".");
      if (!live() || !C.isId(oid) || !C.isId(buyer)) { location.hash = "#market"; return; }
      const at = here(); page("Messages", '<div data-box><p class="dim">Loading…</p></div>', "#chats");
      let o, list; try { [o, list] = await Promise.all([C.offer(oid), C.chat(oid, buyer)]); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["chats/id"](key)); return; }
      if (here() !== at) return;
      if (!o && !list.length) { page("Messages", "<p>This offer is no longer there.</p>", "#chats"); return; }
      const me = C.uid(), who = buyer === me ? (o ? o.by : "Seller") : (list[0] || {}).buyer_name || "Buyer";
      page(who, `${o ? `<a class="about" href="#${o.kind === "want" ? "wanted" : "market"}/${o.id}"><b>${esc(o.title)}</b><span>${o.open ? A.priceText(o) : A.kindOf(o.kind)[2]}</span></a>` : ""}<div class="talk" data-talk aria-live="polite"></div>${o ? `<form class="say"><textarea name="text" rows="1" maxlength="500" required aria-label="Message" placeholder="Message"></textarea><button class="btn main" aria-label="Send">Send</button></form><p class="err" role="alert"></p>` : ""}<p class="dim">Only the two of you see this. Do not send money, passwords or OTPs in advance.</p>`, "#chats");
      let last = -1;
      const show = (l) => { const id = l.length ? l[l.length - 1].id : 0; if (id === last) return; last = id; $("[data-talk]").innerHTML = l.map((m) => `<div class="b${m.sender === me ? " me" : ""}">${esc(m.body)}<small>${when(m.created_at)}</small></div>`).join("") || '<p class="dim">Write the first message.</p>'; scrollTo(0, document.body.scrollHeight); if (l.some((m) => !m.read && m.sender !== me)) C.seen(oid, buyer).catch(() => {}); };
      show(list);
      const pull = async () => { try { const l = await C.chat(oid, buyer); if (here() === at) show(l); } catch { /* next time */ } };
      if (!timer) timer = setInterval(() => { if (document.visibilityState === "visible") pull(); }, 5000);
      const f = $("form"); if (!f) return;
      // The first message is ready to send; the buyer can change it.
      if (!list.length && buyer === me) f.elements.text.value = o.kind === "want" ? `Hi ${who.split(" ")[0]}, I may be able to do this. ` : `Hi ${who.split(" ")[0]}, I want this. ${o.kind === "product" ? "Is it still available?" : "When are you free?"}`;
      onForm((v) => { const text = A.text(v.text, 500); if (!text) return ""; const b = $("form .main"); b.disabled = true; C.send(oid, buyer, text).then(() => { f.reset(); $(".err").textContent = ""; return pull(); }).catch((e) => { $(".err").textContent = C.say(e); }).finally(() => { b.disabled = false; }); return ""; });
    };
  };
})();
