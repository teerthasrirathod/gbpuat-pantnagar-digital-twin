/* Messages, groups and people: one place with three parts. Who may see, join and let in is decided in the database
   (supabase/migrations/20261226_hostels_societies_faces.sql), not here. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  // What a group is for. The order is the order of the choices when you start one.
  A.PURPOSE = { friends: ["Friends", "group", "t"], study: ["Study", "study", "g"], society: ["Society or club", "flag", "m"], project: ["Project", "service", "o"], sport: ["Sport", "gym", "k"], help: ["Help", "ask", "y"], team: ["University team", "flag", "o"], hobby: ["Music and hobbies", "skill", "y"], research: ["Research", "cube", "p"] };
  A.peopleN = (n) => `${Number(n)} ${Number(n) === 1 ? "person" : "people"}`;
  // My groups, my hostel's, then everything else. `q` looks in the name and in what it says about itself.
  const OURS = /^(sport|team|hobby):/;
  A.sortGroups = (l, q = "") => { const of = (k) => (g) => (k === "society" ? g.purpose === k : String(g.key || "").startsWith(k + ":")), w = String(q).toLowerCase().trim(), r = l.filter((g) => !w || `${g.name} ${g.about} ${(A.PURPOSE[g.purpose] || [""])[0]} ${g.kind}`.toLowerCase().includes(w)); return { hostels: r.filter((g) => g.kind === "hostel").sort((a, b) => a.name.localeCompare(b.name)), societies: r.filter(of("society")), sports: r.filter(of("sport")), teams: r.filter(of("team")), hobbies: r.filter(of("hobby")), others: r.filter((g) => g.kind !== "hostel" && !(g.purpose === "society" || OURS.test(g.key || ""))) }; };
  // A link to one of our groups inside a message becomes a button. The text is already made safe.
  A.groupLinks = (safe) => safe.replace(/https:\/\/[^\s<>"]*#groups\/([0-9a-f-]{36})/g, (_, id) => `<a class="ingroup" href="#groups/${id}">Open the group</a>`);
  // Messages of one person in a row share one name and one face.
  A.runs = (l) => l.map((m, i) => ({ ...m, first: !i || l[i - 1].author !== m.author || Date.parse(m.created_at) - Date.parse(l[i - 1].created_at) > 6e5, last: i === l.length - 1 || l[i + 1].author !== m.author }));

  const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  A.UI = {
    send: I('<path d="M5 12L20 4.500 15.500 20l-3.800-6.300z"/><path d="M11.700 13.700L20 4.500"/>'), plus: I('<path d="M12 5v14M5 12h14"/>'), chat: I('<path d="M5 18.500l-1 3 3.500-1.200A9 9 0 1 0 5 18.500z"/>'), add: I('<circle cx="10" cy="8" r="3.800"/><path d="M3.500 20c0-3.600 2.900-6 6.500-6 1.300 0 2.500.3 3.500.9M18 14.500v6M15 17.500h6"/>'),
    people: I('<circle cx="9" cy="8.300" r="3.600"/><path d="M2.800 19.500c0-3.500 2.700-5.700 6.200-5.700s6.200 2.200 6.200 5.700M15.500 5.100a3.400 3.400 0 0 1 0 6.400M17.300 14.200c2.400.6 3.900 2.500 3.900 5.300"/>'),
    lock: I('<rect x="5" y="10.500" width="14" height="9.500" rx="2.800"/><path d="M8.300 10.500V8a3.700 3.700 0 0 1 7.400 0v2.500"/>'), camera: I('<path d="M4 8.500A2.500 2.500 0 0 1 6.500 6h1.600l1.300-2h5.200l1.300 2h1.600A2.500 2.500 0 0 1 20 8.500v8a2.500 2.500 0 0 1-2.500 2.500h-11A2.500 2.500 0 0 1 4 16.500z"/><circle cx="12" cy="12.300" r="3.300"/>'),
  };

  // Faces next to names. Each person is looked up once while the app is open.
  const known = new Map(); let asking = 0;
  A.faceOf = (id, name, tone = "t") => { const u = known.get(id), html = A.face(name, tone, u || ""); return C.isId(id) && u === undefined ? html.replace(/^<(\w+) /, `<$1 data-face="${id}" data-n="${String(name).replace(/[^\p{L}\p{M} ]/gu, "").slice(0, 40)}" `) : html; };
  A.putFaces = () => { clearTimeout(asking); asking = setTimeout(async () => {
    const els = [...document.querySelectorAll("[data-face]")], ids = [...new Set(els.map((e) => e.dataset.face))].filter((i) => !known.has(i)); if (!ids.length && !els.length) return;
    try { for (let i = 0; i < ids.length; i += 100) { const part = ids.slice(i, i + 100), r = await C.faces(part); for (const p of part) known.set(p, ""); for (const p of r) known.set(p.id, p.icon); } } catch { return; }
    for (const e of document.querySelectorAll("[data-face]")) { const ic = known.get(e.dataset.face); if (ic) e.outerHTML = A.face(e.dataset.n, "t", ic); else e.removeAttribute("data-face"); }
  }, 30); };
  // Under a name, in small letters: the name in that person's email (only after a Google login, never the address). The person cannot change it.
  A.mail = (id) => (C.isId(id) ? `<small class="mailn" data-mail="${id}"></small>` : "");
  const mails = new Map(); let mailSoon = 0, mailOff = false;
  A.putMails = async () => {
    if (mailOff || !C.on || !C.session) return; const els = [...document.querySelectorAll("[data-mail]")].filter((e) => !e.dataset.done), ids = [...new Set(els.map((e) => e.dataset.mail))].filter((i) => !mails.has(i));
    try { for (let i = 0; i < ids.length; i += 100) { const part = ids.slice(i, i + 100), r = await C.mailNames(part); for (const p of part) mails.set(p, ""); for (const p of r) mails.set(p.id, p.mail); } } catch (e) { if (e.status === 404) mailOff = true; return; }
    for (const e of els) { const m = mails.get(e.dataset.mail); e.dataset.done = 1; if (m) e.textContent = m; }
  };
  if (typeof MutationObserver !== "undefined" && typeof document !== "undefined" && document.getElementById && document.getElementById("app")) new MutationObserver(() => { clearTimeout(mailSoon); mailSoon = setTimeout(A.putMails, 60); }).observe(document.getElementById("app"), { childList: true, subtree: true });

  A.myFace = () => { if (C.on && C.session) known.delete(C.uid()); };

  A.hub = (on) => `<nav class="segs" aria-label="People">${[["chats", "Messages"], ["groups", "Groups"], ["people", "People"]].map(([k, t]) => `<a href="#${k}"${k === on ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;

  A.hubScreens = ({ S, app, $, page, esc, ul, icon, toast, onForm, share }) => {
    const live = () => C.on && C.session && C.profile && C.profile.ready, here = () => location.hash, before = { groups: S.groups, one: S["groups/id"] };
    let timer = 0; addEventListener("hashchange", () => { clearInterval(timer); timer = 0; });
    const every = (ms, fn) => { clearInterval(timer); timer = setInterval(() => { if (document.visibilityState === "visible") fn(); }, ms); };
    const failed = (box, e, again) => { if (!box) return; box.innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`; box.querySelector("[data-again]").onclick = again; };
    const clock = (t) => { const d = new Date(t); return d.toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" }); }, dayOf = (t) => { const d = new Date(t), n = new Date(), y = new Date(n - 864e5); return d.toDateString() === n.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" }); };
    const loading = '<p class="dim">Loading…</p>', linkOf = (id) => `${C.here()}#groups/${id}`;
    const look = (g) => (g.kind === "hostel" ? ["Hostel", "house", "o"] : A.PURPOSE[g.purpose] || A.PURPOSE.study);

    // One line in a list of groups that can be joined.
    const openRow = (g) => { const [t, i, c] = look(g); return `<li><a class="hit" href="#groups/${g.id}"><span class="found t-${c}">${icon(i)}</span><span class="mid"><b>${esc(g.name)}</b><small class="one">${g.people > 0 ? A.peopleN(g.people) : "New"}${g.gate ? ", asks first" : ""}${g.about ? ". " + esc(g.about) : g.kind === "hostel" ? "" : ". " + t}</small></span></a>${g.joined ? "" : `<button class="btn sm" data-join="${g.id}"${g.asked ? " disabled" : ""}>${g.asked ? "Asked" : g.gate ? "Ask" : "Join"}</button>`}</li>`; };
    const list = (l) => ul(l.map(openRow).join("")).replace('class="rows"', 'class="rows joins"');
    const bindJoin = (box) => { for (const b of box.querySelectorAll("[data-join]")) b.onclick = async () => { b.disabled = true; try { const r = await C.joinGroup(b.dataset.join); if (r === "asked") { b.textContent = "Asked"; toast("Sent. Somebody inside lets you in."); } else if (here().split("?")[0] === "#groups/" + b.dataset.join) S["groups/id"](b.dataset.join); else location.hash = "#groups/" + b.dataset.join; } catch (e) { b.disabled = false; toast(C.say(e)); if (/id first/.test(e && e.message)) location.hash = "#id"; } }; };
    // People waiting to be let in, for those who may decide.
    const asks = async (box, only) => { let l; try { l = (await C.groupAsks()).filter((a) => !only || a.space === only); } catch { return; } if (!box.isConnected) return;
      box.innerHTML = l.length ? `<h2>Waiting for you</h2>${ul(l.map((a) => `<li><div class="row">${A.face(a.name, "t", a.icon)}<span class="mid"><b>${esc(a.name)}</b>${A.mail(a.person)}<small>${esc(a.line)}${only ? "" : "<br>wants to join " + esc(a.group_name)}</small></span><button class="btn sm main" data-yes>Let in</button><button class="btn sm" data-no aria-label="Do not let ${esc(a.name)} in">No</button></div></li>`).join(""))}` : "";
      [...box.querySelectorAll("li")].forEach((li, i) => { const act = (yes) => async () => { for (const b of li.querySelectorAll("button")) b.disabled = true; try { await C.groupLet(l[i].space, l[i].person, yes); li.remove(); if (!box.querySelector("li")) box.innerHTML = ""; } catch (e) { toast(C.say(e)); } }; li.querySelector("[data-yes]").onclick = act(true); li.querySelector("[data-no]").onclick = act(false); }); };
    A.groupAsks = asks;

    S.groups = async (_, q) => {
      if (!live() || !C.rooms() || !C.openGroups) { before.groups(); return; }
      if (!(C.profile.role && C.profile.listed)) { location.replace("#me"); return; }
      const at = here(), p = C.profile, wait = A.needsConfirm(p.role) && !p.confirmed;
      page("Groups", `${A.hub("groups")}<div class="bar"><input type="search" data-q aria-label="Search groups" placeholder="Search groups" autocomplete="off"><a class="btn main plus" href="#circles/new">${A.UI.plus}<span>New</span></a></div>${p.icon ? "" : `<a class="nudge" href="#me/icon"><i>${A.UI.camera}</i><span><b>Add your photo</b><small>People see it next to your name</small></span></a>`}${wait ? `<div class="note"><b>Waiting to be confirmed.</b> The ${p.role === "staff" ? "staff" : "teachers'"} group opens when somebody confirms who you are.</div>` : ""}<div data-asks></div><div data-mine>${loading}</div><div data-open></div><h2>Bring people in</h2><div class="acts"><button class="btn" data-ask="student">Classmates</button><button class="btn" data-ask="teacher">Teachers</button><button class="btn" data-ask="alumni">Alumni</button><button class="btn" data-ask="retired">Retired teachers</button></div><p class="dim">Your class, department and college groups come by themselves from what you told us. A hostel group opens only with your student ID. <a href="#me">Change it</a>. <a href="#groups/old">Tasks and attendance on this phone</a>.</p>`);
      for (const b of app.querySelectorAll("[data-ask]")) b.onclick = () => A.inviteTo(b.dataset.ask);
      let mine = [], open = [], more = {}, card = null;
      const draw = () => {
        const v = $("[data-q]").value.trim().toLowerCase(), m = mine.filter((g) => !v || g.name.toLowerCase().includes(v)), s = A.sortGroups(open.filter((g) => !g.joined), v), inHostel = open.some((g) => g.kind === "hostel" && (g.joined || g.asked)), box = $("[data-open]");
        $("[data-mine]").innerHTML = (card && card.state === "waiting" && !card.inside && !v ? `<div class="note"><b>${esc(card.hostel_name)}</b> opens when the woman who looks after it has checked your card.</div>` : "") + (m.length ? `${v ? "" : '<h2 class="tight">Yours</h2>'}${ul(m.map(A.groupRow).join(""))}` : "");
        const part = (k, title, l, n) => (l.length ? `<h2>${title}</h2>${list(v || more[k] ? l : l.slice(0, n))}${!v && !more[k] && l.length > n ? `<button class="btn wide" data-more="${k}">All ${l.length}</button>` : ""}` : "");
        const hostels = p.role !== "student" ? "" : card && ["none", "no"].includes(card.state) && !inHostel ? `<h2>Your hostel</h2><a class="nudge" href="#id"><i>${icon("house")}</i><span><b>${card.state === "no" ? "Send your student ID again" : "Add your student ID"}</b><small>${card.state === "no" ? esc(card.why || "It did not match") : "Once, and your hostel group opens"}</small></span></a>` : (inHostel ? "" : part("hostels", "Your hostel", s.hostels, 5));
        const rest = `${part("sports", "When you play", s.sports, 5)}${part("teams", "University teams", s.teams, 3)}${part("hobbies", "Music and hobbies", s.hobbies, 4)}${part("others", "Started by people here", s.others, 6)}`, all = v || more.rest;
        // Few groups at first: yours, your hostel, and the societies with the most people. Everything else waits behind one button.
        s.societies.sort((a, b) => b.people - a.people || a.name.localeCompare(b.name));
        box.innerHTML = `${inHostel ? "" : hostels}${part("societies", "Societies you can join", s.societies, 4)}${all ? rest : rest && '<button class="btn wide" data-more="rest">Sports, teams, music and more</button>'}` || (v ? `<p>No group called that. <a href="#circles/new?t=${encodeURIComponent($("[data-q]").value.trim())}">Start it</a></p>` : "");
        bindJoin(box); for (const b of box.querySelectorAll("[data-more]")) b.onclick = () => { more[b.dataset.more] = 1; draw(); };
      };
      const pull = async () => { try { const [a, b, i] = await Promise.all([C.spaces(), C.openGroups(), A.idState().catch(() => null)]); if (here() !== at) return; mine = A.groupOrder(a); open = b; card = i; draw(); } catch (e) { if (here() === at && !mine.length) failed($("[data-mine]"), e, pull); } };
      $("[data-q]").oninput = draw; if (q && q.get("q")) $("[data-q]").value = q.get("q");
      asks($("[data-asks]")); await pull(); if (here() === at) every(15000, pull);
    };
    S.circles = () => location.replace("#groups");

    // A name, what it is, who may join: one screen.
    S["circles/new"] = (_, q) => {
      if (!live()) { location.replace("#home"); return; }
      page("New group", `<form class="ng"><label>Name<input name="title" maxlength="60" required autocomplete="off" placeholder="Night cricket, GATE 2027, Dance club" value="${esc(A.text(q && q.get("t"), 60))}"></label><fieldset class="picks"><legend>What is it?</legend>${Object.entries(A.PURPOSE).filter(([k]) => k !== "team" && k !== "hobby").map(([k, [t, i]], n) => `<label><input type="radio" name="why" value="${k}"${n ? "" : " checked"}><span>${icon(i)}${t}</span></label>`).join("")}</fieldset><fieldset class="picks two2"><legend>Who can join?</legend><label><input type="radio" name="gate" value="" checked><span>Anyone</span></label><label><input type="radio" name="gate" value="1"><span>Only people I let in</span></label></fieldset><label>About <small>(can stay empty)</small><textarea name="about" maxlength="240" rows="2" placeholder="What you do together"></textarea></label><p class="err" role="alert"></p><button class="btn main">Create group</button></form><p class="dim">Everyone who is logged in can find the name. Only members read the messages.</p>`, "#groups");
      onForm((v) => { if (A.text(v.title).length < 3) return "Give it a name of 3 letters or more."; if (A.hasPhone(v.title + " | " + v.about)) return "Take the phone number out. People can write inside the group."; const b = $("form .main"); b.disabled = true; C.startGroup(v.title, v.why, v.about, !!v.gate).then((id) => { location.hash = `#groups/${id}?new`; }).catch((e) => { b.disabled = false; $(".err").textContent = C.say(e); }); return ""; });
    };

    // One group: its messages for members, and a door for everybody else.
    S["groups/id"] = async (id, q) => {
      const hostel = /^hostel-([a-z0-9-]+)$/.exec(id);
      if (!live() || !C.rooms() || !C.openGroups || (!hostel && !C.isId(id))) { if (hostel) { location.replace("#groups"); return; } before.one(id, q); return; }
      const at = here(); page("Group", `<div data-box>${loading}</div>`, "#groups");
      let g, o; try { const [a, b] = await Promise.all([C.spaces(), C.openGroups()]); if (hostel) { const h = b.find((x) => x.key === "hostel:" + hostel[1]); if (h && here() === at) location.replace("#groups/" + h.id); else if (here() === at) location.replace("#groups"); return; } g = a.find((x) => x.id === id); o = b.find((x) => x.id === id); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["groups/id"](id, q)); return; }
      if (here() !== at) return;
      if (!g && !o) { location.replace("#groups"); return; }
      if (!g) {
        const [t, i, c] = look(o); page(o.name, `<div class="door"><span class="found big2 t-${c}">${icon(i)}</span><h2>${esc(o.name)}</h2><p>${t}, ${A.peopleN(o.people)}</p>${o.about ? `<p>${esc(o.about)}</p>` : ""}<button class="btn main wide" data-join="${o.id}"${o.asked ? " disabled" : ""}>${o.asked ? "Asked" : o.gate ? "Ask to join" : "Join"}</button><p class="dim">${o.gate ? (o.kind === "hostel" ? "Add your student ID first, so that only the people who live here read the messages." : `${esc(o.by_name.split(" ")[0]) || "The owner"} lets people in.`) : o.kind === "hostel" ? "Join the hostel you live in. You can be in one hostel, and need your student ID once." : "Only members read the messages."}</p></div>`, "#groups");
        bindJoin(app); return;
      }
      const fresh = q && q.has("new");
      const send = () => share(g.name, `Join "${g.name}" on the Pantnagar Campus app:\n${linkOf(id)}`), joinable = !!o, [, gi, gc] = look(o || g);
      A.chatView("g." + id, { back: "#groups", name: g.name, sub: A.peopleN(g.people), href: "#people/" + id, face: `<span class="found t-${gc}">${icon(g.kind === "made" || g.kind === "hostel" ? gi : "group")}</span>`,
        acts: `<button type="button" class="ib" data-add aria-label="Add people">${A.UI.add}</button>`, drop: () => C.profile.admin || A.keeps(id),
        top: `<div data-asks></div>${fresh ? `<div class="pane start"><h3>Your group is open</h3><p>Now add people. Send the link, or find them here.</p><div class="acts"><button class="btn main" data-link>Send the link</button><a class="btn" href="#people?to=${id}">Find people</a></div></div>` : ""}`,
        hello: '<p class="hello"><b>Say hello first</b><br>Tell them who you are and what you are up to.</p>',
        menu: `<h2>${esc(g.name)}</h2>${o && o.about ? `<p>${esc(o.about)}</p>` : ""}<p data-keep></p><div class="mopts"><a href="#people/${id}">${A.UI.people}People in it</a>${o ? `<button type="button" class="stop" data-end>${A.UI.lock}<span>${o.mine ? "Close this group" : "Leave this group"}</span></button>` : ""}</div>`,
        bindMenu: (d) => {
          const b = d.querySelector("[data-end]"), w = b && b.querySelector("span"); if (b) b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; w.textContent = o.mine ? "Tap again: its messages go too" : "Tap again to leave"; return; } b.disabled = true; try { await (o.mine ? C.closeGroup(id) : C.leaveGroup(id)); d.close(); toast(o.mine ? "Closed" : "You left"); location.hash = "#groups"; } catch (e) { b.disabled = false; toast(C.say(e)); } };
          if (o) Promise.all([C.groupAdmins(id), A.teamMe()]).then(([l, t]) => { const k = d.querySelector("[data-keep]"); if (!k) return; const may = o.mine || (t && t.team && !o.by_name && (o.sex === "m" || o.kind !== "hostel" ? t.powers.includes("people") : t.owner)); k.innerHTML = `${l.length ? `Looked after by <b>${l.map((x) => esc(x.name)).join(", ")}</b>.` : o.by_name ? `Started by ${esc(o.by_name)}.` : "Nobody looks after this group yet."}${may ? ` <a href="#keeper/${id}">Choose an admin</a>` : ""}`; for (const a of k.querySelectorAll("a")) a.onclick = () => d.close(); }).catch(() => {});
        } });
      if (here() !== at) return;
      $("[data-add]").onclick = () => { if (!joinable) { A.inviteTo("student"); return; } const d = A.sheet(`<h2>Add people</h2><p>Send the link, or find them here.</p><button class="btn main wide" data-l>Send the link</button><a class="btn wide" href="#people?to=${id}">Find people here</a>`); d.querySelector("[data-l]").onclick = () => { d.close(); send(); }; d.querySelector("a").onclick = () => d.close(); };
      if ($("[data-link]")) $("[data-link]").onclick = send;
      if (o && o.gate) asks($("[data-asks]"), id);
    };
    A.hubRow = (html, on) => html + A.hub(on);
  };
})();
