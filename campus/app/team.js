/* The team that runs the app, the admins of groups, and what each may do. Checked in the database (supabase/migrations/20261226_team.sql), not here. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  A.POWERS = { posts: ["Posts and market", "Let held posts, photos and offers through, or remove them"], people: ["People", "Confirm teachers and staff, choose group admins"], news: ["Notices and surveys", "Write to everybody"], ids_m: ["Student IDs of men", "Check the cards for men's hostels"] };
  A.powerLine = (l) => { const n = Object.keys(A.POWERS).filter((k) => (l || []).includes(k)); return n.length === Object.keys(A.POWERS).length ? "All powers" : n.map((k) => A.POWERS[k][0]).join(", ") || "Can look, not change"; };

  A.teamScreens = ({ S, app, $, page, esc, ul, icon, toast, onForm, removeBtn }) => {
    const live = () => C.on && C.session && C.profile && C.profile.ready, here = () => location.hash;
    const failed = (box, e, again) => { if (!box) return; box.innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`; box.querySelector("[data-again]").onclick = again; };
    const loading = '<div data-box><p class="dim">Loading…</p></div>', ago = (t) => A.ago(t);
    const load = async (title, back, get, draw, again) => { const at = here(); page(title, loading, back); try { const r = await get(); if (here() === at) draw(r); } catch (e) { if (here() === at) failed($("[data-box]"), e, again); } };
    let me = null, when = 0; A.teamMe = async (fresh) => { if (!live()) return null; if (!fresh && Date.now() - when < 2e4) return me; me = await C.teamMe(); when = Date.now(); return me; };
    A.keeps = (id) => !!(me && me.groups && me.groups.includes(id));

    // Home: what waits for me. Then, once, the welcome.
    A.teamHome = async (el) => {
      let m; try { m = await A.teamMe(true); } catch { return; } if (!m || !el || !el.isConnected) return;
      const n = m.ids + m.people + m.posts, row = (k, i, c, t, s, h) => (k ? `<li><a class="hit" href="${h}"><span class="found t-${c}">${icon(i)}</span><span><b>${t}</b><small>${s}</small></span><span class="count">${k > 99 ? "99+" : k}</span></a></li>` : "");
      el.insertAdjacentHTML("afterbegin", `${m.team || n ? `<div class="h-row"><h2>${m.team ? "Team" : "For you to check"}</h2>${m.team ? '<a href="#dashboard">Dashboard</a>' : ""}</div>` : ""}${n ? ul(row(m.ids, "house", "o", "Student IDs", "Hostel groups open after that", "#ids") + row(m.posts, "ask", "b", "Posts and offers", "Held or reported", "#talk/waiting") + row(m.people, "user", "g", "Teachers and staff", "Waiting to be confirmed", "#waiting")) : m.team ? '<p class="dim">Nothing is waiting.</p>' : ""}`);
      if (m.powers.includes("posts")) C.reportsList().then((l) => { if (l.length && el.isConnected) el.insertAdjacentHTML("afterbegin", ul(row(l.length, "ask", "m", "Reports about people", "Answer these first", "#reports"))); }).catch(() => {});
      if (m.team && !m.told) A.welcomeTeam(m);
    };
    A.welcomeTeam = (m) => {
      if (document.querySelector("dialog[open]")) return; const d = document.createElement("dialog"); d.className = "sheet"; d.setAttribute("aria-labelledby", "sheet-h");
      d.innerHTML = `<span class="found big2 t-g">${icon("group")}</span><h2 id="sheet-h" tabindex="-1" autofocus>You are on the team</h2><p>${m.title ? esc(m.title) + ". " : ""}You help run Pantnagar Campus now.</p><ul class="pw">${m.powers.map((k) => (A.POWERS[k] ? `<li><b>${A.POWERS[k][0]}</b><small>${A.POWERS[k][1]}</small></li>` : "")).join("")}</ul><p>What you decide is written down with your name. Keep what you see here private.</p><a class="btn main wide" href="#dashboard">Open the dashboard</a><button class="btn wide">Later</button>`;
      d.onclick = (e) => { if (e.target.closest("a, button")) d.close(); }; d.onclose = () => { d.remove(); C.teamTold().catch(() => {}); if (me) me.told = true; }; document.body.append(d); d.showModal();
    };

    const boxes = (on) => Object.entries(A.POWERS).map(([k, [t, s]]) => `<label class="latt"><input type="checkbox" name="${k}"${on.includes(k) ? " checked" : ""}><span><b>${t}</b><small>${s}</small></span></label>`).join("");
    const picked = (f) => Object.keys(A.POWERS).filter((k) => f.elements[k].checked);
    S.team = () => {
      if (!live() || !C.profile.admin) { location.replace("#home"); return; }
      load("Team", "#dashboard", () => Promise.all([A.teamMe(true), C.teamList(), C.teamLog(), C.teamWaiting()]), ([m, l, log, inv]) => {
        page("Team", `${ul(l.map((t) => { const c = `${A.face(t.name, "t", t.icon)}<span class="mid"><b>${esc(t.name)}</b><small>${esc(t.title || "Team")}${t.owner ? ", owner" : ""}</small><small class="one sub">${t.owner ? "All powers, and chooses the team" : A.powerLine(t.powers)}</small></span>`; return `<li>${m.owner && !t.owner ? `<a class="hit" href="#team/${t.person}">${c}<span class="go" aria-hidden="true">›</span></a>` : `<div class="row hit">${c}</div>`}</li>`; }).join(""))}
          ${m.owner ? `<h2>Add somebody</h2><input type="search" data-q aria-label="Find the account" placeholder="Name or email" autocomplete="off"><div data-found></div>${inv.length ? `<h2>Not here yet</h2><p class="dim">They join the team by themselves when they log in with Google at this address.</p>${ul(inv.map((i) => `<li><div class="row"><span class="mid"><b>${esc(i.title || i.email)}</b><small class="one">${esc(i.email)}</small></span><button class="btn sm" data-un="${esc(i.email)}">Take back</button></div></li>`).join(""))}` : ""}<form><label>Invite by email <small>(for somebody without an account)</small><input name="mail" type="email" maxlength="120" autocomplete="off" autocapitalize="off" placeholder="name@gmail.com" required></label><label>Role<input name="title" maxlength="60" autocomplete="off" placeholder="Chief Financial Officer"></label><p class="err" role="alert"></p><button class="btn">Invite</button></form>` : ""}
          <h2>What was decided</h2>${log.length ? `<div class="log">${log.map((x) => `<p><b>${esc(x.who.split(" ")[0])}</b> ${esc(x.what)}${x.about ? " " + esc(x.about) : ""} <small>${ago(x.created_at)}</small></p>`).join("")}</div>` : '<p class="dim">Nothing yet.</p>'}`, "#dashboard");
        if (!m.owner) return; let run = 0, wait = 0;
        $("[data-q]").oninput = (e) => { clearTimeout(wait); const q = e.target.value.trim(); wait = setTimeout(async () => { const n = ++run, box = $("[data-found]"); if (q.length < 3) { box.innerHTML = ""; return; } try { const r = await C.teamFind(q); if (n !== run || !box.isConnected) return; box.innerHTML = r.length ? ul(r.map((x) => `<li><a class="hit" href="#team/${x.person}">${A.face(x.name, "t", x.icon)}<span class="mid"><b>${esc(x.name)}</b><small>${esc(x.line)}</small><small class="one sub">${esc(x.hint)}, joined ${ago(x.joined)}</small></span><span class="go" aria-hidden="true">›</span></a></li>`).join("")) : "<p>No account like that.</p>"; found = r; } catch (y) { toast(C.say(y)); } }, 300); };
        for (const b of app.querySelectorAll("[data-un]")) b.onclick = async () => { b.disabled = true; try { await C.teamUninvite(b.dataset.un); S.team(); } catch (e) { b.disabled = false; toast(C.say(e)); } };
        onForm((v) => { C.teamInvite(v.mail, v.title, Object.keys(A.POWERS)).then(() => { toast("Invited. Tell them to log in with Google."); S.team(); }).catch((e) => { $(".err").textContent = C.say(e); }); return ""; });
      }, S.team);
    };
    let found = [];
    S["team/id"] = (id) => {
      if (!live() || !C.profile.admin || !C.isId(id)) { location.replace("#home"); return; }
      load("Team", "#team", () => Promise.all([A.teamMe(), C.teamList()]), ([m, l]) => {
        const t = l.find((x) => x.person === id), x = t || found.find((y) => y.person === id); if (!m.owner || !x || (t && t.owner)) { location.replace("#team"); return; }
        page(x.name, `<div class="person">${A.face(x.name, "t", x.icon)}<p>${esc(x.line || "")}${x.hint ? "<br>" + esc(x.hint) : ""}</p></div>${t ? "" : '<div class="note"><b>Is it really them?</b> Names can be the same. Check the address with them first.</div>'}<form><label>Role<input name="title" maxlength="60" autocomplete="off" value="${esc(t ? t.title : "")}" placeholder="Chief Strategy Officer"></label><h2>May do</h2>${boxes(t ? t.powers : Object.keys(A.POWERS))}<p class="dim">Everybody on the team sees the dashboard. Nobody on the team sees the ID cards of women; the woman who looks after their hostel does.</p><p class="err" role="alert"></p><button class="btn main">${t ? "Save" : "Add to the team"}</button></form>${t ? '<button class="btn stop" data-del>Delete</button>' : ""}`, "#team");
        onForm((v) => { const b = $("form .main"); b.disabled = true; C.teamSet(id, v.title, picked($("form"))).then(() => { toast("Saved"); location.hash = "#team"; }).catch((e) => { b.disabled = false; $(".err").textContent = C.say(e); }); return ""; });
        const d = $("[data-del]"); if (d) { d.textContent = "Take out of the team"; d.onclick = async () => { if (!d.dataset.sure) { d.dataset.sure = 1; d.textContent = "Tap again to take out"; return; } d.disabled = true; try { await C.teamDrop(id); location.hash = "#team"; } catch (e) { d.disabled = false; toast(C.say(e)); } }; }
      }, () => S["team/id"](id));
    };

    // --- The admin of each group ------------------------------------------------------------------------------------
    S.keepers = () => {
      if (!live() || !C.profile.admin) { location.replace("#home"); return; }
      load("Group admins", "#dashboard", C.keepers, (l) => {
        const row = (g) => `<li><a class="hit" href="#keeper/${g.id}"><span class="found t-${g.admins ? "g" : "o"}">${icon(g.kind === "hostel" ? "house" : "group")}</span><span class="mid"><b>${esc(g.name)}</b><small class="one">${g.admins ? esc(g.admins) : "No admin yet"}, ${A.peopleN(g.people)}${Number(g.waiting) ? `, ${g.waiting} waiting` : ""}</small></span><span class="go" aria-hidden="true">›</span></a></li>`, part = (t, r, n) => (r.length ? `<h2>${t}</h2>${n ? `<p class="dim">${n}</p>` : ""}${ul(r.map(row).join(""))}` : "");
        page("Group admins", `<p>One person for each group: lets people in, takes out bad messages, and in a hostel checks the ID cards.</p>${part("Women's hostels", l.filter((g) => g.kind === "hostel" && g.sex !== "m"), "Choose a woman you have met, who lives there. Only she sees the cards of that hostel.")}${part("Men's hostels", l.filter((g) => g.sex === "m"))}${part("Societies and other groups", l.filter((g) => g.kind !== "hostel").slice(0, 60))}`, "#dashboard");
      }, S.keepers);
    };
    S["keeper/id"] = (id) => {
      if (!live() || !C.isId(id)) { location.replace("#home"); return; }
      const again = () => S["keeper/id"](id), back = C.profile.admin ? "#keepers" : "#groups/" + id;
      load("Group admin", back, () => C.keeperPeople(id), (l) => {
        page("Group admin", `<p>Choose who looks after this group.</p>${l.length > 8 ? '<input type="search" data-q aria-label="Search" placeholder="Name" autocomplete="off">' : ""}<div data-box></div>`, back);
        const draw = () => { const q = $("[data-q]") ? $("[data-q]").value.trim().toLowerCase() : ""; $("[data-box]").innerHTML = l.length ? ul(l.filter((p) => !q || p.name.toLowerCase().includes(q)).slice(0, 80).map((p) => `<li><div class="row hit">${A.face(p.name, "t", p.icon)}<span class="mid"><b>${esc(p.name)}</b><small class="one">${esc(p.line)}${p.inside ? "" : ". Card not checked yet"}</small></span><button class="btn sm${p.admin ? " stop" : ""}" data-w="${p.person}">${p.admin ? "Take back" : "Make admin"}</button></div></li>`).join("")) : "<p>Nobody is here yet. In a hostel, a student first adds the student ID and chooses this hostel. Then the name comes here.</p>";
          for (const b of app.querySelectorAll("[data-w]")) b.onclick = async () => { const p = l.find((x) => x.person === b.dataset.w); if (!p.admin && !p.inside && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Met in person?"; toast("The card is not opened. Tap again only if you know this student."); return; } b.disabled = true; try { await C.keeperSet(id, p.person, !p.admin); toast(p.admin ? "Taken back" : `${p.name.split(" ")[0]} looks after the group now`); again(); } catch (e) { b.disabled = false; toast(C.say(e)); } }; };
        if ($("[data-q]")) $("[data-q]").oninput = draw; draw();
      }, again);
    };
  };
})();
