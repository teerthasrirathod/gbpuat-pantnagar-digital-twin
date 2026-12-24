/* Screens for sign-in, the account, the shared market and its messages. app.js hands over its small helpers.
   Without sign-in enabled in Supabase these screens step aside and the on-phone preview stays as it was. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  const COLLEGES = ["Agriculture", "Technology", "Basic Sciences and Humanities", "Veterinary and Animal Sciences", "Fisheries", "Community Science", "Agribusiness Management", "Post Graduate Studies", "Horticulture", "Other"];
  const YEARS = ["1st year", "2nd year", "3rd year", "4th year", "5th year", "Master's", "Ph.D.", "Teacher", "Staff"];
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
    A.gate = () => (!C.on || ["#help", "#about"].includes(location.hash) ? null : !C.session ? S.login : !(C.profile && C.profile.ready) ? S.me : null);
    const DRIVER = "Driver", DUTY = "../tuktuk/#driver", keepDriver = (name, tag) => { try { const w = (k, x) => localStorage.setItem("tuktuk-" + k, JSON.stringify(x)); w("role", "driver"); if (name) w("name", name); if (tag) w("tag", tag); } catch { /* typed again on the driver page */ } };
    const about = (p) => `<div class="two"><label>College<select name="college" required>${opts([["", "Choose"], ...COLLEGES.map((c) => [c, c]), ...(p.year === DRIVER ? [[p.college, p.college]] : [])], p.college)}</select></label><label>Year<select name="year" required>${opts([["", "Choose"], ...YEARS.map((c) => [c, c]), ...(p.year === DRIVER ? [[DRIVER, DRIVER]] : [])], p.year)}</select></label></div>`;
    // Welcome, then one question at a time. `ways.at`: hello, enter, or the step of registering (1 to 3).
    const ways = { at: "hello", v: { by: "phone" } }, BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
    const pick = (name, title, list, on) => `<fieldset class="opts"><legend>${title}</legend>${list.map((x) => `<label><input type="radio" name="${name}" value="${esc(x)}"${x === on ? " checked" : ""}><span>${esc(x)}</span></label>`).join("")}</fieldset>`;
    const secret = (join, pin, hi) => `<label>${hi ? "पिन / PIN" : pin ? "PIN" : join ? "Password" : "PIN or password"}${join ? ` <small>(${hi ? "6 अंक, याद रखें" : pin ? "6 digits, remember it" : "8 or more characters"})</small>` : ""}<span class="pw"><input name="password" type="password" maxlength="72"${pin && join ? ' inputmode="numeric"' : ""} autocomplete="${join ? "new" : "current"}-password" required><button type="button" data-eye aria-pressed="false">Show</button></span></label>`;
    const tel = (hi) => `<label>${hi ? "मोबाइल नंबर / Mobile number" : "Mobile number"}<input name="email" type="tel" inputmode="tel" maxlength="16" autocomplete="tel-national" placeholder="98765 43210" required value="${esc(A.phone(ways.v.email) ? ways.v.email : "")}"></label>`;
    const ident = () => `<div class="tabs by" role="tablist">${[["phone", "Phone"], ["email", "Email"]].map(([k, t]) => `<button type="button" role="tab" data-by="${k}" aria-selected="${ways.v.by === k}">${t}</button>`).join("")}</div>${ways.v.by === "phone" ? tel() : `<label>Email<input name="email" type="email" inputmode="email" maxlength="120" autocomplete="email" autocapitalize="off" required value="${esc(A.phone(ways.v.email) ? "" : ways.v.email)}"></label>`}${secret(true, ways.v.by === "phone")}`;
    S.login = () => {
      if (location.hash === "#driver" && ways.at === "hello") ways.at = "d1";
      const W = C.ways, v = ways.v, at = ways.at, hi = at === "d1" || at === "d2", join = at !== "enter", first = String(v.name || "").trim().split(/\s+/)[0], to = (x) => { ways.at = x; S.login(); scrollTo(0, 0); const h = $("h1"); if (h) h.focus({ preventScroll: true }); };
      const google = W.google ? (inapp ? `<a class="btn glass" href="${esc(chrome())}">Open in Chrome to use Google</a>` : `<button type="button" class="btn google" data-in>${G}<span>Continue with Google</span></button>`) : "";
      if (at === "hello" || !W.password) {
        app.innerHTML = `<div class="gate"><div class="mark"><img src="logo-poster-192.png" alt=""><button class="pill" data-install hidden>Install the app</button></div><div class="in"><h1 tabindex="-1">Pantnagar Campus</h1><p>One app for Pantnagar</p><p class="err" role="alert">${esc(C.error)}</p>${W.password ? '<button class="btn main" data-to="1">Create account</button><button class="btn glass" data-to="enter">Log in</button><button class="plain" data-to="d1">टुक-टुक चलाते हैं? I drive a tuk-tuk</button>' : ""}${google}<p class="small">Made by students, not an official university service. The picture is made with AI. <a href="#help">Emergency numbers</a></p></div></div>`;
      } else {
        const T = { enter: ["Welcome back", ""], 1: ["What is your name?", "Others see it when you post or write."], 2: [`Hi ${esc(first)}. Where do you study?`, ""], 3: ["Last one. How will you log in?", "Only you can see this, your college and your year."], d1: ["आपका नाम और ऑटो", "Your name and auto"], d2: ["फ़ोन नंबर और पिन", "SMS नहीं आएगा। अपना पिन खुद चुनें। No SMS will come: choose your own PIN."] }[at], n = hi ? +at[1] : at, all = hi ? 2 : 3;
        const F = { enter: `<label>Mobile number or email<input name="email" maxlength="120" autocomplete="username" autocapitalize="off" spellcheck="false" required value="${esc(v.email)}"></label>${secret(false)}`, 1: `<label>Full name<input name="name" maxlength="60" autocomplete="name" required value="${esc(v.name)}"></label>`, 2: pick("college", "College", COLLEGES, v.college) + pick("year", "Year", YEARS, v.year), 3: ident(), d1: `<label>नाम / Name<input name="name" maxlength="60" autocomplete="name" required value="${esc(v.name)}"></label><label>ऑटो नंबर / Auto number<input name="tag" maxlength="14" autocapitalize="characters" autocomplete="off" placeholder="UK06 TA 1234" required value="${esc(v.tag)}"></label>`, d2: tel(true) + secret(true, true, true) }[at];
        const B = { enter: "Log in", 1: "Next", 2: "Next", 3: "Create my account", d1: "आगे / Next", d2: "खाता बनाएं / Create account" }[at];
        app.innerHTML = `<div class="gate form"><div class="in"><div class="steps"><button type="button" class="back" data-back aria-label="Back">${BACK}</button>${join ? `<div class="bars" role="img" aria-label="Step ${n} of ${all}">${Array.from({ length: all }, (_, k) => `<i${k < n ? ' class="on"' : ""}></i>`).join("")}</div>` : ""}</div><h1 tabindex="-1">${T[0]}</h1>${T[1] ? `<p class="dim">${T[1]}</p>` : ""}<form novalidate>${F}<p class="err" role="alert">${esc(C.error)}</p><button class="btn main">${B}</button></form>${at === "enter" ? google : ""}<p class="small">${at === "enter" ? 'Forgot your PIN or password? <a href="mailto:teerthasrirathodbanoth@gmail.com?subject=Pantnagar%20Campus%3A%20password">Write to us</a>' : at === 3 ? "You can delete your account at any time." : at === "d1" ? '<button type="button" class="plain" data-to="enter">पहले से खाता है? Log in</button>' : ""}</p></div></div>`;
      }
      C.error = ""; A.install.bind();
      for (const b of app.querySelectorAll("[data-to]")) b.onclick = () => to(b.dataset.to === "1" ? 1 : b.dataset.to);
      const g = $("[data-in]"); if (g) g.onclick = async () => { g.disabled = true; try { await C.signIn(); } catch { g.disabled = false; $(".err").textContent = "No internet. Try again."; } };
      const f = $("form"); if (!f) return;
      const hold = () => { const x = Object.fromEntries(new FormData(f)); delete x.password; Object.assign(v, x); };
      $("[data-back]").onclick = () => { hold(); if (at === "d1" && location.hash === "#driver") location.hash = "#home"; to(at === "d2" ? "d1" : typeof at === "number" && at > 1 ? at - 1 : "hello"); };
      for (const b of app.querySelectorAll("[data-by]")) b.onclick = () => { hold(); v.by = b.dataset.by; S.login(); };
      const eye = $("[data-eye]"); if (eye) eye.onclick = () => { const i = $("[name=password]"), on = i.type === "password"; i.type = on ? "text" : "password"; eye.textContent = on ? "Hide" : "Show"; eye.setAttribute("aria-pressed", on); };
      onForm((x) => {
        // Each step is checked with the rules of the whole registration, the later answers filled in for it.
        const last = at === 3 || at === "d2", bad = !join ? (!x.email.trim() || !x.password ? "Write your number or email, and your PIN." : "") : C.badJoin({ name: v.name, college: last ? v.college || hi : "-", year: last ? v.year || hi : "-", email: "a@b.co", password: "fill-in-12", ...(at === 2 ? { college: "", year: "" } : {}), ...x });
        if (bad) return bad;
        if (at === "d1" && !/\d/.test(x.tag)) return "ऑटो नंबर लिखें। Write the auto number.";
        if (at === "d2" && !A.phone(x.email)) return "10 अंक का मोबाइल नंबर लिखें। Write a 10-digit mobile number.";
        if (join && !last) { hold(); to(at === "d1" ? "d2" : at + 1); return ""; }
        const b = $("form .main"), was = b.textContent, whole = { ...v, ...x, ...(hi ? { college: "Tuk-tuk driver", year: DRIVER } : {}) }; b.disabled = true; b.textContent = "One moment…"; $(".err").textContent = "";
        (join ? C.join(whole) : C.enter(x.email, x.password)).then(() => { ways.v = { by: "phone" }; ways.at = "hello"; if (C.profile && C.profile.year === DRIVER) { keepDriver(C.profile.name, whole.tag && String(whole.tag).trim().toUpperCase()); location.href = DUTY; return; } toast("Welcome, " + ((C.profile && C.profile.name) || "").split(" ")[0]); go(); }).catch((e) => { if (C.session) { go(); return; } b.disabled = false; b.textContent = was; hold(); if (/already registered/.test(C.say(e))) { C.error = C.say(e); to("enter"); } else $(".err").textContent = C.say(e); });
        return "";
      });
    };
    S.driver = () => { keepDriver(C.profile && C.profile.name); location.replace(DUTY); };
    S.me = () => {
      if (!C.on) { page("You", more()); A.install.bind(); return; }
      if (!C.session) { S.login(); return; }
      const p = C.profile || {}, first = !p.ready;
      page(first ? "Who are you?" : "My account", `<p class="dim">${esc(A.showId(C.session.email))}${p.university_email ? ' · <span class="tag g">University email</span>' : ""}</p><form><label>Your name<input name="name" maxlength="60" required autocomplete="name" value="${esc(p.name)}"></label><label>College<select name="college" required>${opts([["", "Choose"], ...COLLEGES.map((c) => [c, c]), ...(p.year === DRIVER ? [[p.college, p.college]] : [])], p.college)}</select></label><label>Year<select name="year" required>${opts([["", "Choose"], ...YEARS.map((c) => [c, c]), ...(p.year === DRIVER ? [[DRIVER, DRIVER]] : [])], p.year)}</select></label><p class="err" role="alert"></p><button class="btn main">${first ? "Start" : "Save"}</button></form>${first ? "" : `<h2>Notifications</h2><div data-switch></div>${p.admin ? '<a class="btn" href="#news">Notices to everybody</a>' : ""}<h2>Leave</h2><div class="acts"><button class="btn" data-out>Sign out</button><button class="btn stop" data-del>Delete</button></div><p class="dim">Delete removes your account, offers and messages for good. Exams and outlines on this phone stay.</p>${more()}`}`, first ? "" : "#home"); A.install.bind();
      onForm((v) => {
        if ((v.name.match(/\p{L}/gu) || []).length < 3 || !v.college || !v.year) return "Write your full name, and choose college and year.";
        const b = $("form .main"); b.disabled = true;
        C.saveProfile({ name: A.text(v.name, 60), college: v.college, year: v.year }).then(() => { toast(first ? "Welcome, " + C.profile.name.split(" ")[0] : "Saved"); if (first) go(); else location.hash = "#home"; }).catch((e) => { b.disabled = false; $(".err").textContent = C.say(e); });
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
      page("Campus market", `<div class="two"><a class="btn main" href="#market/new" style="margin:0">Offer something</a><a class="btn" href="#chats" style="min-height:58px">Messages<span class="count" data-n hidden></span></a></div>${kindBar(st.kind, true)}<input type="search" data-q placeholder="Search" aria-label="Search offers" value="${esc(st.q)}" autocomplete="off"><div data-list aria-live="polite"><p class="dim">Loading…</p></div>${mine.length ? `<h2>Only on this phone</h2><p class="dim">From before sign-in. Nobody else sees these yet.</p>${ul(mine.map((o) => `<li><a href="#market/new?l=${o.id}"><span><b>${esc(o.title)}</b><small>${A.priceText(o)}</small></span><span class="tag g">Post it</span></a></li>`).join(""))}` : ""}`);
      let run = 0, all = [];
      const draw = async (more) => {
        const n = ++run, box = $("[data-list]");
        try {
          const r = await C.offers({ ...st, from: more ? all.length : 0 }); if (n !== run || !box.isConnected) return;
          all = more ? [...all, ...r.list.filter((x) => !all.some((y) => y.id === x.id))] : r.list;
          box.innerHTML = all.length ? `<div class="offers">${all.map((o) => card(o)).join("")}</div>${r.more ? '<button class="btn" data-more style="width:100%;margin-top:12px">Show more</button>' : ""}` : st.q ? A.askInstead(st.q) : st.kind ? '<p>Nothing like that yet.</p>' : '<p><b>Be the first.</b> Offer a skill, a thing or a service, and everyone on campus sees it.</p>';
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
      const v0 = o || from || { kind: "skill", title: "", price: null, unit: "all", note: "", place: "" }, st = { kind: v0.kind, blob: null };
      page(o ? "Change offer" : "Offer something", `${kindBar(st.kind)}<form><label>What is it?<input name="title" maxlength="80" minlength="2" required autocomplete="off" placeholder="3D printing, a drafter, guitar lessons" value="${esc(v0.title)}"></label><label>Price in rupees <small>(0 = free, empty = ask me)</small><input name="price" type="number" inputmode="decimal" min="0" max="1000000" step="any" value="${v0.price == null ? "" : v0.price}"></label><label>Price for<select name="unit">${opts(Object.entries(A.UNITS).map(([k, t]) => [k, t || "all of it"]), v0.unit)}</select></label><label>Photo <small>(optional)</small><input type="file" accept="image/*" data-photo></label><div data-prev>${v0.photo ? `<img src="${esc(v0.photo)}" alt="" style="width:100%;border-radius:20px;margin-top:10px">` : ""}</div><label>More about it<textarea name="note" maxlength="400">${esc(v0.note)}</textarea></label><label>Where to meet<input name="place" maxlength="60" autocomplete="off" placeholder="Library steps" value="${esc(v0.place)}"></label><p class="dim">Everyone signed in sees this with your name. No phone numbers, alcohol, tobacco, drugs, weapons or exam answers.</p><p class="err" role="alert"></p><button class="btn main">${o ? "Save" : "Put it in the market"}</button></form>`, o ? "#market/" + o.id : "#market");
      const toBlob = async (url) => { try { return await (await fetch(url)).blob(); } catch { return null; } };
      if (from && from.photo) st.blob = await toBlob(from.photo);
      for (const b of app.querySelectorAll("[data-kind]")) b.onclick = () => { st.kind = b.dataset.kind; for (const y of app.querySelectorAll("[data-kind]")) y.setAttribute("aria-pressed", y === b); };
      $("[data-photo]").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { const url = await shrink(f); st.blob = await toBlob(url); $("[data-prev]").innerHTML = `<img src="${url}" alt="Your photo" style="width:100%;border-radius:20px;margin-top:10px">`; } catch { toast("That picture could not be read."); } };
      onForm((v) => {
        if (A.text(v.title).length < 2) return "Write what it is.";
        if (A.hasPhone([v.title, v.note, v.place].join(" | "))) return "Take the phone number out. People can message you here.";
        const b = $("form > .main"); b.disabled = true; b.textContent = "Saving…";
        C.putOffer({ ...v, kind: st.kind }, o, st.blob).then((r) => { if (from) A.dropLocal(from.id); toast(o ? "Saved" : "It is in the market"); location.hash = "#market/" + r.id; }).catch((e) => { b.disabled = false; b.textContent = o ? "Save" : "Put it in the market"; $(".err").textContent = C.say(e); });
        return "";
      });
    };

    S["market/id"] = async (id) => {
      if (!live() || !C.isId(id)) { old.id(id); return; }
      const at = here(); page("Offer", '<div data-box><p class="dim">Loading…</p></div>', "#market");
      let o; try { o = await C.offer(id); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["market/id"](id)); return; }
      if (here() !== at) return;
      if (!o) { page("Offer", '<p>This offer is no longer there.</p><a class="btn main" href="#market">See the market</a>', "#market"); return; }
      page(A.OFFER[o.kind][0], `${card(o, true)}${o.note ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(o.note)}</p>` : ""}${o.place ? `<p><b>Meet at:</b> ${esc(o.place)}</p>` : ""}
        ${o.mine ? `${o.hidden ? '<div class="note"><b>Hidden.</b> Several people reported this offer. Only you see it now.</div>' : ""}<a class="btn main" href="#chats">Messages</a><div class="acts"><button class="btn" data-open>${o.open ? A.OFFER[o.kind][2] : "Offer it again"}</button><a class="btn" href="#market/new?e=${o.id}">Change</a><button class="btn stop" data-del>Delete</button></div>` : `<a class="btn main" href="#chats/${o.id}.${C.uid()}">Message ${esc(o.by.split(" ")[0])}</a>`}
        <div class="acts"><button class="btn" data-send>Send to a friend</button>${o.mine ? "" : '<button class="btn" data-bad>Report</button>'}</div><div data-why hidden><form><label>What is wrong?<input name="why" maxlength="200" autocomplete="off" required></label><p class="err" role="alert"></p><button class="btn">Send report</button></form></div>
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

    // --- Messages -----------------------------------------------------------------------------------------------
    S.chats = async () => {
      if (!live()) { location.hash = "#market"; return; }
      const at = here(); page("Messages", '<div data-box><p class="dim">Loading…</p></div>', "#market");
      const draw = async (first) => { try { const t = await C.talks(); if (here() !== at) return; $("[data-box]").innerHTML = t.length ? ul(t.map((x) => `<li><a href="#chats/${x.key}"><span class="mid"><b>${esc(x.who || "Someone")}</b><small>${esc(x.title)}</small><small class="one">${x.mineLast ? "You: " : ""}${esc(x.last)}</small></span>${x.unread ? `<span class="count">${x.unread}</span>` : `<span class="tag">${when(x.at)}</span>`}</a></li>`).join("")) : "<p>No messages yet. When someone asks about your offer, it comes here.</p>"; } catch (e) { if (first && here() === at) failed($("[data-box]"), e, () => draw(true)); } };
      await draw(true); if (here() === at && !timer) timer = setInterval(() => { if (document.visibilityState === "visible") draw(); }, 15000);
    };
    S["chats/id"] = async (key) => {
      const [oid, buyer] = String(key).split(".");
      if (!live() || !C.isId(oid) || !C.isId(buyer)) { location.hash = "#market"; return; }
      const at = here(); page("Messages", '<div data-box><p class="dim">Loading…</p></div>', "#chats");
      let o, list; try { [o, list] = await Promise.all([C.offer(oid), C.talk(oid, buyer)]); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["chats/id"](key)); return; }
      if (here() !== at) return;
      if (!o && !list.length) { page("Messages", "<p>This offer is no longer there.</p>", "#chats"); return; }
      const me = C.uid(), who = buyer === me ? (o ? o.by : "Seller") : (list[0] || {}).buyer_name || "Buyer";
      page(who, `${o ? `<a class="about" href="#market/${o.id}"><b>${esc(o.title)}</b><span>${o.open ? A.priceText(o) : A.OFFER[o.kind][2]}</span></a>` : ""}<div class="talk" data-talk aria-live="polite"></div>${o ? `<form class="say"><textarea name="text" rows="1" maxlength="500" required aria-label="Message" placeholder="Message"></textarea><button class="btn main" aria-label="Send">Send</button></form><p class="err" role="alert"></p>` : ""}<p class="dim">Only the two of you see this. Do not send money, passwords or OTPs in advance.</p>`, "#chats");
      let last = -1;
      const show = (l) => { const id = l.length ? l[l.length - 1].id : 0; if (id === last) return; last = id; $("[data-talk]").innerHTML = l.map((m) => `<div class="b${m.sender === me ? " me" : ""}">${esc(m.body)}<small>${when(m.created_at)}</small></div>`).join("") || '<p class="dim">Say what you want, and when you can meet.</p>'; scrollTo(0, document.body.scrollHeight); if (l.some((m) => !m.read && m.sender !== me)) C.seen(oid, buyer).catch(() => {}); };
      show(list);
      const pull = async () => { try { const l = await C.talk(oid, buyer); if (here() === at) show(l); } catch { /* next time */ } };
      if (!timer) timer = setInterval(() => { if (document.visibilityState === "visible") pull(); }, 5000);
      const f = $("form"); if (!f) return;
      onForm((v) => { const text = A.text(v.text, 500); if (!text) return ""; const b = $("form .main"); b.disabled = true; C.send(oid, buyer, text).then(() => { f.reset(); $(".err").textContent = ""; return pull(); }).catch((e) => { $(".err").textContent = C.say(e); }).finally(() => { b.disabled = false; }); return ""; });
    };
  };
})();
