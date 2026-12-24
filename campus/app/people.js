/* People's pages, colleges and departments, feedback, how many people are here, and the dashboard for admins.
   Everything called a demo here is invented and says so on the screen. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  const ART = { painter: ["Ira", "r"], maker: ["Kabir", "b"], designer: ["Meena", "g"] };
  A.DEMO_PEOPLE = {
    "demo-ira": { name: "Ira", look: ART.painter, line: "B.Sc. Community Science, 3rd year", college: "College of Community Science", about: "I paint walls that people want to touch. I began with my own hostel room.", skills: ["Texture painting", "Aipan borders", "Choosing colours"], good: ["Painted the common room of a hostel", "Second place in a poster competition"], did: [["Common room wall", "Lime plaster with an aipan border, two days"], ["Department corridor", "Six panels about local birds"]], link: "A photo album or website" },
    "demo-kabir": { name: "Kabir", look: ART.maker, line: "B.Tech, Computer Engineering, 4th year", college: "College of Technology", about: "I build small machines and write the code inside them.", skills: ["Arduino", "Circuit boards", "Python"], good: ["Built a soil moisture meter for a class project", "Teaches soldering on Sundays"], did: [["Soil moisture meter", "Runs three weeks on one battery"], ["Mess token counter", "Counts plates with a light sensor"]], link: "Their GitHub" },
    "demo-meena": { name: "Meena", look: ART.designer, line: "M.Sc., Horticulture, 1st year", college: "College of Agriculture", about: "I plan the plants and the light around a wall or a room.", skills: ["Plants for shade", "Drawing plans", "Budgets"], good: ["Planned a small garden behind a laboratory"], did: [["Shade corner", "Ferns in reused paint tins"]], link: "Their drawings" },
  };
  A.DEMO_SERVICES = {
    "demo-wall": { kind: "service", title: "Textured wall painting", price: "Price after seeing the wall", team: ["demo-ira", "demo-meena"], what: "Lime and sand textures, aipan borders and theme walls for rooms, labs and corridors.", needs: ["A wall with no damp", "Permission from the warden or the department", "Two days, and the cost of the paint"] },
    "demo-boards": { kind: "service", title: "Prototypes and circuit boards", price: "₹150 an hour", team: ["demo-kabir"], what: "From your idea to something that works on a table: sensors, small motors, a board and the code.", needs: ["A drawing or one clear sentence", "Two weeks before your deadline", "The cost of the parts"] },
  };
  const DEMO = '<span class="tag demo-tag">Demo</span>';

  A.peopleScreens = ({ S, app, $, page, esc, ul, icon, toast, onForm }) => {
    const live = () => C.on && C.session && C.profile && C.profile.ready, here = () => location.hash;
    const failed = (box, e, again) => { box.innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`; box.querySelector("[data-again]").onclick = again; };
    const face = (name, c = "t", ic = "") => { const u = C.faceUrl(ic); return u ? `<img class="face" src="${esc(u)}" alt="" loading="lazy">` : A.FACES.includes(ic) ? `<span class="face pic3" aria-hidden="true">${icon(ic)}</span>` : `<span class="face t-${c}" aria-hidden="true">${esc([...String(name).trim()][0] || "?").toUpperCase()}</span>`; };
    A.face = face;
    const chips = (l) => `<div class="chips">${l.map((x) => `<span>${esc(x)}</span>`).join("")}</div>`;
    const row = (href, title, sub, mark = "", lead = "") => `<li><a class="hit" href="${esc(href)}">${lead}<span><b>${title}</b><small>${esc(sub)}</small></span>${mark || '<span class="go" aria-hidden="true">›</span>'}</a></li>`;
    const plain = (title, sub) => `<li><div class="row"><span><b>${esc(title)}</b><small>${esc(sub)}</small></span></div></li>`;
    const skills = (s) => String(s || "").split(/[,\n]/).map((x) => x.trim()).filter(Boolean).slice(0, 12);

    // --- One person's page ------------------------------------------------------------------------------------
    S["person/id"] = async (id) => {
      const d = A.DEMO_PEOPLE[id];
      if (d) {
        page("Profile", `<div class="note"><b>Demo.</b> This person is invented, to show what a page can look like.</div><div class="person">${face(d.name, d.look[1])}<h2>${esc(d.name)} ${DEMO}</h2><p>${esc(d.line)}<br>${esc(d.college)}</p></div><p>${esc(d.about)}</p><h2>Good at</h2>${chips(d.skills)}<h2>Achievements</h2>${ul(d.good.map((x) => `<li><div class="row"><span>${esc(x)}</span></div></li>`).join(""))}<h2>Work so far</h2>${ul(d.did.map(([a, b]) => plain(a, b)).join(""))}<p class="dim">Link they could add: ${esc(d.link)}.</p>${live() ? '<a class="btn main" href="#me/profile">Make my own page</a>' : ""}`, "#market");
        return;
      }
      if (!live() || !C.isId(id)) { location.replace("#home"); return; }
      const at = here(), mine = id === C.uid(); page("Profile", '<div data-box><p class="dim">Loading…</p></div>', "#groups");
      let p, offers = [];
      try { [p, offers] = await Promise.all([C.person(id), C.offersBy(id).catch(() => [])]); } catch (e) { if (here() === at) failed($("[data-box]"), e, () => S["person/id"](id)); return; }
      if (here() !== at) return;
      if (!p) { page("Profile", "<p>This person keeps their page private.</p>", "#groups"); return; }
      const sk = skills(p.skills), ok = /^https:\/\/[^\s<>"]+$/.test(p.link || "");
      page("Profile", `<div class="person">${face(p.name, "t", p.icon)}<h2>${esc(p.name)}${p.ok ? ' <span class="tag g">✓ Confirmed</span>' : ""}</h2><p>${esc(p.line)}${p.college ? "<br>" + esc(p.college) : ""}${p.lab ? "<br>Lab: " + esc(p.lab) : ""}</p></div>${mine ? `<div class="note">${p.seen_as === "public" ? "Public: others can open this page." : "Private: only you can see this page."}</div>` : ""}${p.about ? `<p style="white-space:pre-wrap;overflow-wrap:anywhere">${esc(p.about)}</p>` : ""}${sk.length ? `<h2>Good at</h2>${chips(sk)}` : ""}${ok ? `<h2>Work</h2>${ul(`<li><a href="${esc(p.link)}" target="_blank" rel="noopener nofollow ugc"><span><b>${esc(new URL(p.link).hostname.replace(/^www\./, ""))}</b><small>Opens outside this app</small></span><span class="go" aria-hidden="true">↗</span></a></li>`)}` : ""}${offers.length ? `<h2>In the market</h2>${ul(offers.map((o) => row("#market/" + o.id, esc(o.title), A.priceText(o))).join(""))}` : ""}${mine ? '<a class="btn main" href="#me/profile">Change my page</a>' : ""}`, "#groups");
    };
    S["me/profile"] = () => {
      if (!live()) { location.replace("#home"); return; }
      const p = C.profile;
      page("My page", `<a class="mine" href="#me/icon">${face(p.name, "t", p.icon)}<span>${p.icon ? "Change my picture" : "Add my picture"}</span></a><form>${A.seenField(p.seen_as)}<label>About me <small>(can stay empty)</small><textarea name="about" maxlength="300" placeholder="What are you working on?">${esc(p.about || "")}</textarea></label><label>Good at <small>(with commas between)</small><input name="skills" maxlength="200" autocomplete="off" placeholder="3D printing, guitar, Python" value="${esc(p.skills || "")}"></label><label>Link to my work <small>(GitHub, website)</small><input name="link" inputmode="url" maxlength="200" autocomplete="off" autocapitalize="off" placeholder="https://" value="${esc(p.link || "")}"></label><p class="err" role="alert"></p><button class="btn main">Save</button></form>`, "#me");
      onForm((v) => {
        if (!v.seen_as) return "Choose public or private.";
        let link = String(v.link).trim(); if (link && !/^https?:\/\//i.test(link)) link = "https://" + link; link = link.replace(/^http:/i, "https:");
        if (link && !/^https:\/\/[^\s<>"/]+\.[^\s<>"]+$/i.test(link)) return "That link does not look right.";
        if (A.hasPhone([v.about, v.skills].join(" | "))) return "Take the phone number out. Everyone who logs in can read this page.";
        const b = $("form .main"); b.disabled = true;
        C.savePage({ seen_as: v.seen_as, about: A.text(v.about, 300), skills: A.text(v.skills, 200), link }).then(() => { toast("Saved"); location.hash = "#person/" + C.uid(); }).catch((e) => { b.disabled = false; $(".err").textContent = C.say(e); });
        return "";
      });
    };

    // A photo, or one of the painted icons.
    const square = async (file) => { const im = await createImageBitmap(file), k = Math.min(im.width, im.height), c = document.createElement("canvas"); c.width = c.height = 320; c.getContext("2d").drawImage(im, (im.width - k) / 2, (im.height - k) / 2, k, k, 0, 0, 320, 320); return new Promise((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error("photo"))), "image/jpeg", 0.8)); };
    S["me/icon"] = () => {
      if (!live()) { location.replace("#home"); return; }
      const p = C.profile, again = () => { if (location.hash === "#me/icon") S["me/icon"](); };
      page("My picture", `<div class="person">${face(p.name, "t", p.icon)}<h2>${esc(p.name)}</h2></div><label class="btn main filebtn">Choose a photo<input type="file" accept="image/*" data-photo></label><p class="dim">People who can see you in the app see it. The photo has a web address, and anyone with that address can open it.</p><h2>Or pick an icon</h2><div class="faces">${A.FACES.map((k) => `<button type="button" data-ic="${k}" aria-label="${k}" aria-pressed="${p.icon === k}">${icon(k)}</button>`).join("")}</div>${p.icon ? '<button class="btn" data-none>Use my first letter</button>' : ""}<p class="err" role="alert"></p>`, "#me");
      const set = (v) => C.icon(v).then(() => { toast("Saved"); again(); }).catch((e) => { $(".err").textContent = C.say(e); });
      for (const b of app.querySelectorAll("[data-ic]")) b.onclick = () => set(b.dataset.ic);
      if ($("[data-none]")) $("[data-none]").onclick = () => set("");
      $("[data-photo]").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; $(".filebtn").firstChild.textContent = "Saving…"; let b; try { b = await square(f); } catch { again(); toast("That picture could not be read."); return; } try { await C.face(b); toast("Saved"); again(); } catch (x) { again(); toast(C.say(x)); } };
    };
    S["me/seen"] = () => {
      if (!live()) { location.replace("#home"); return; }
      const first = !C.profile.seen_as; page("Can others find you?", `<form>${A.seenField(C.profile.seen_as)}<p class="err" role="alert"></p><button class="btn main">Save</button></form><p class="dim">You can change this at any time. Your number and email always stay private.</p>`);
      onForm((v) => { if (!v.seen_as) return "Choose public or private."; const b = $("form .main"); b.disabled = true; C.savePage({ seen_as: v.seen_as }).then(() => { toast("Saved"); location.hash = first ? "#feedback?saved" : "#me"; }).catch((e) => { b.disabled = false; $(".err").textContent = C.say(e); }); return ""; });
    };
    // Everybody who chose to be public.
    S.people = () => {
      if (!live()) { location.replace("#home"); return; }
      const at = here(), p = C.profile; let run = 0, wait = 0;
      page("Find people", `<input type="search" data-q aria-label="Search people" placeholder="Name, branch, a skill" autocomplete="off">${p.seen_as === "public" ? "" : '<a class="next join" href="#me/seen"><span class="num">?</span><span><b>Others cannot find you here</b><small>Choose public if you want them to.</small></span></a>'}<div data-box><p class="dim">Loading…</p></div><p class="dim">Only people who chose public are here.</p>`, "#groups");
      const draw = async () => { const n = ++run, q = $("[data-q]").value.trim(); try { const l = await C.findPeople(q); if (n !== run || here() !== at) return; $("[data-box]").innerHTML = l.length ? ul(l.map((x) => row("#person/" + x.id, esc(x.name) + (x.ok ? ' <span class="tag g">✓</span>' : ""), x.line + (x.skills ? ". Good at " + x.skills : ""), "", face(x.name, "t", x.icon))).join("")) : `<p>${q ? "Nobody public matches that." : "Nobody is public yet."}</p>`; } catch (e) { if (n === run && here() === at) failed($("[data-box]"), e, draw); } };
      $("[data-q]").oninput = () => { clearTimeout(wait); wait = setTimeout(draw, 300); }; draw();
    };

    // --- Demo services in the market --------------------------------------------------------------------------
    A.demoOffers = () => `<h2>See how it can look</h2><p class="dim">These are demos. Tap one to see its team and their pages.</p>${ul(Object.entries(A.DEMO_SERVICES).map(([id, d]) => row("#market/" + id, esc(d.title), d.price, DEMO, `<span class="found t-g">${icon(d.kind)}</span>`)).join(""))}`;
    A.demoService = (id) => {
      const d = A.DEMO_SERVICES[id]; if (!d) { location.replace("#market"); return; }
      page("Service", `<div class="note"><b>Demo.</b> The team and the work are invented. Nobody can be booked here.</div><h2>${esc(d.title)}</h2><p>${esc(d.what)}</p><p><b>${esc(d.price)}</b></p><h2>The team</h2>${ul(d.team.map((k) => { const p = A.DEMO_PEOPLE[k]; return row("#person/" + k, esc(p.name), p.line, "", face(p.name, p.look[1])); }).join(""))}<h2>What they need from you</h2>${ul(d.needs.map((x) => `<li><div class="row"><span>${esc(x)}</span></div></li>`).join(""))}<h2>Earlier work</h2>${ul(d.team.flatMap((k) => A.DEMO_PEOPLE[k].did).map(([a, b]) => plain(a, b)).join(""))}<a class="btn main" href="#market/new">Offer my own service</a>`, "#market");
    };

    // --- Colleges and departments -----------------------------------------------------------------------------
    const board = (title, list) => `<h2>${title} ${DEMO}</h2><p class="dim">Invented examples. Nobody has posted here yet.</p>${ul(list.map(([a, b]) => plain(a, b)).join(""))}`;
    A.demoHostel = () => board("Achievements and projects", [["Won the inter-hostel volleyball final", "Achievement, posted by a sports secretary"], ["Kitchen water for the garden", "Project by four students, running since August"]]);
    S.colleges = () => {
      page("Colleges", '<input type="search" data-q aria-label="Search colleges and departments" placeholder="Agronomy, Technology" autocomplete="off"><div data-box></div>');
      const all = A.collegeIndex(), draw = () => { const v = $("[data-q]").value.trim(), l = v ? A.find(all, v, 30) : all.filter((x) => !x.h.includes("?")); $("[data-box]").innerHTML = l.length ? ul(l.map((x) => row(x.h, esc(x.t), x.s)).join("")) : "<p>No college or department by that name.</p>"; };
      $("[data-q]").oninput = draw; draw();
    };
    S["colleges/id"] = (id, q) => {
      const c = A.school(id); if (!c) { S.colleges(); return; }
      const slug = q && q.get("d"), d = slug && c.depts.find((x) => A.nameSlug(x[0]) === slug), [dean, phone] = A.OFFICERS[c.dean] || ["", ""];
      const out = (u, t) => `<a class="btn" href="${esc(u)}" target="_blank" rel="noopener">${t} ↗</a>`;
      if (!d) {
        page(c.title, `<section class="officer"><small>Dean</small><b>${esc(dean)}</b><div>${phone ? `<a class="btn main" href="tel:${phone}">Call</a>` : ""}${out(c.url, "University page")}</div></section>${c.depts.length ? `<h2>Departments</h2>${ul(c.depts.map(([n]) => row(`#colleges/${id}?d=${A.nameSlug(n)}`, esc(n), "People, projects and research")).join(""))}` : "<p>This college looks after M.Sc., M.Tech and Ph.D. studies in all the others.</p>"}<p class="dim">From the university's own pages, read on 24 December 2026.</p>`, "#colleges");
        return;
      }
      page(d[0], `<p class="dim">${esc(c.title)}</p><h2 style="margin-top:8px">People here</h2><div data-box><p class="dim">${live() ? "Loading…" : "Log in to see who is here."}</p></div>${board("Active projects", [["Name of a project", "Who works on it, how far it is, and what help they want"], ["Low-cost soil sensor", "Two students and a teacher, testing in the field"]])}${board("Research", [["What a lab is trying to find out", "The question in one sentence, and who to ask"]])}<div class="acts">${out(d[1] || c.url, "University page")}</div>`, "#colleges/" + id);
      if (!live()) return;
      const at = here(), draw = () => C.deptPeople(d[0]).then((l) => { if (here() === at) $("[data-box]").innerHTML = l.length ? ul(l.map((p) => row("#person/" + p.id, esc(p.name) + (p.ok ? ' <span class="tag g">✓</span>' : ""), p.line, "", face(p.name, "t", p.icon))).join("")) : '<p>Nobody public yet. If this is your department, <a href="#me/profile">be the first</a>.</p>'; }).catch((e) => { if (here() === at) failed($("[data-box]"), e, draw); });
      draw();
    };

    // --- Feedback, and how many people are here ----------------------------------------------------------------
    const MOODS = [[1, "Bad"], [2, "Weak"], [3, "Okay"], [4, "Good"], [5, "Great"]];
    S.feedback = (_, q) => {
      if (!live()) { location.replace("#home"); return; }
      const after = q && q.has("saved");
      page(after ? "You are set" : "Feedback", `<p>${after ? "Your groups are ready. One last thing: we" : "We"} change this app every few days, and what you write here decides what comes next.</p><form><fieldset class="opts moods"><legend>How is the app so far?</legend>${MOODS.map(([n, t]) => `<label><input type="radio" name="mood" value="${n}"><span>${t}</span></label>`).join("")}</fieldset><label>What should we fix or add? <small>(can stay empty)</small><textarea name="body" maxlength="600"></textarea></label><p class="err" role="alert"></p><button class="btn main">Send</button></form><p class="dim">Only the people who run the app read this, with your name.</p>${after ? '<a class="btn" href="#groups">Skip, show my groups</a>' : ""}`);
      onForm((v) => { if (!v.mood) return "Choose one of the five."; const b = $("form .main"); b.disabled = true; C.feedback(+v.mood, v.body).then(() => { toast("Thank you. We read every one."); location.hash = after ? "#groups" : "#home"; }).catch((e) => { b.disabled = false; $(".err").textContent = C.say(e); }); return ""; });
    };
    A.countLine = async (el) => { if (!el || !live()) return; try { const n = await C.count(); if (el.isConnected && n > 0) el.innerHTML = `<p class="here"><i></i><b>${Number(n).toLocaleString("en-IN")}</b> people have joined</p>`; } catch { /* shown next time */ } };

    // --- Dashboard: admins only, checked again in the database ---------------------------------------------------
    S.dashboard = async () => {
      if (!live() || !C.profile.admin) { location.replace("#home"); return; }
      const at = here(); page("Dashboard", '<div data-box><p class="dim">Loading…</p></div>', "#me");
      const day = (t) => new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short" });
      const draw = async () => {
        let d; try { d = await C.dashboard(); } catch (e) { if (here() === at) failed($("[data-box]"), e, draw); return; }
        if (here() !== at) return;
        const top = Math.max(1, ...d.days.map((x) => x.n)), names = { student: "Students", alumni: "Alumni", teacher: "Teachers", retired: "Retired teachers", staff: "Staff", driver: "Tuk-tuk drivers", "not said": "Not said yet" }, avg = d.feedback.length ? (d.feedback.reduce((n, f) => n + f.mood, 0) / d.feedback.length).toFixed(1) : "";
        $("[data-box]").innerHTML = `<div class="nums">${[[d.people, "people"], [d.today, "joined today"], [d.active, "came this week"], [d.installed, "installed it"], [d.answered, "answered the questions"], [d.notified, "get notifications"], [d.offers, "offers"], [d.posts, "group messages"]].map(([n, t]) => `<div><b>${n}</b><small>${t}</small></div>`).join("")}</div>
          ${d.waiting ? `<a class="next" href="#waiting"><span class="num">${d.waiting}</span><span><b>waiting to be confirmed</b><small>Teachers and staff</small></span></a>` : ""}
          <a class="btn main" href="#surveys">Surveys</a><div class="acts"><a class="btn" href="#news">Notices to everybody</a><a class="btn" href="#waiting">Confirm people</a></div>
          <h2>New people, last 14 days</h2><div class="days" role="img" aria-label="${esc(d.days.map((x) => day(x.d) + ": " + x.n).join(", "))}">${d.days.map((x) => `<span><em>${x.n || ""}</em><i style="height:${Math.round((x.n / top) * 90)}px"></i></span>`).join("")}</div><div class="ends"><span>${day(d.days[0].d)}</span><span>Today</span></div>
          <h2>Who they are</h2>${ul(Object.entries(d.roles).sort((a, b) => b[1] - a[1]).map(([k, n]) => `<li><div class="row"><span>${names[k] || esc(k)}</span><b>${n}</b></div></li>`).join(""))}
          <h2>Feedback${avg ? `, ${avg} of 5` : ""}</h2>${d.feedback.length ? d.feedback.map((f) => `<div class="msg"><b>${esc((MOODS.find((m) => m[0] === f.mood) || [0, ""])[1])}</b>${f.body ? "\n" + esc(f.body) : ""}<small>${esc(f.name)}, ${day(f.created_at)}</small></div>`).join("") : "<p>None yet.</p>"}
          <h2>Accounts</h2><input type="search" data-q aria-label="Search accounts" placeholder="Name, degree or college" autocomplete="off"><div data-people></div><p class="dim">Emails and phone numbers are left out on purpose.</p>`;
        const list = () => { const q = $("[data-q]").value.trim().toLowerCase(), l = d.newest.filter((p) => !q || [p.name, p.line, p.college].join(" ").toLowerCase().includes(q)); $("[data-people]").innerHTML = l.length ? ul(l.slice(0, q ? 100 : 30).map((p) => `<li><div class="row"><span><b>${esc(p.name)}</b><small>${esc(p.line || p.college || "Not said yet")}<br>Joined ${day(p.created_at)}, last here ${day(p.last_seen)}${p.installed ? ", installed" : ""}</small></span></div></li>`).join("")) + (!q && l.length > 30 ? `<p class="dim">The newest 30 of ${l.length}. Search to find the others.</p>` : "") : "<p>Nobody by that name.</p>"; };
        $("[data-q]").oninput = list; list();
      };
      await draw();
    };
  };
  A.FACES = ["user", "cap", "leaf", "skill", "tree", "cube", "bike", "tuk", "bowl", "product", "flag", "bell"];
  // One line about yourself, as the database writes it for others.
  A.meLine = (p) => [...(p.role === "alumni" ? [[p.degree, p.to_year].filter(Boolean).join(" "), p.department, p.work] : p.role === "student" ? [p.degree, p.department, p.year] : [p.work || (A.ROLES[p.role] || [p.year])[0], p.department])].filter(Boolean).join(", ");
  // Public or private. Used when registering, in My account and on My page.
  A.seenField = (on) => `<fieldset class="opts seen"><legend>Can others find you?</legend>${[["public", "Public", "People can find you and open your page"], ["private", "Private", "Your name shows only when you write or sell"]].map(([v, t, s]) => `<label><input type="radio" name="seen_as" value="${v}"${on === v ? " checked" : ""}><span><b>${t}</b><small>${s}</small></span></label>`).join("")}</fieldset>`;
})();
