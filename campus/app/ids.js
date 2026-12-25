/* The student ID, once: number, joining year, woman or man, hostel, and a photo of the card. Who may see it and which hostel group opens is
   decided in the database (supabase/migrations/20261226_student_ids.sql), not here. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  // The year a student joined, from the year of study. A new session starts in July. People with lateral entry start in the 2nd year.
  A.sessionOf = (now = new Date()) => now.getFullYear() - (now.getMonth() < 6 ? 1 : 0);
  A.joinedIn = (year, lateral = false, now = new Date()) => { const n = parseInt(year, 10); return n >= 1 && n <= 5 ? A.sessionOf(now) - n + 1 + (lateral && n > 1 ? 1 : 0) : null; };
  A.batches = (now = new Date()) => { const s = A.sessionOf(now); return [s, s - 1, s - 2, s - 3, s - 4]; };
  A.studentNo = (s) => { const t = String(s || "").replace(/@.*$/, "").replace(/\D/g, ""); return /^\d{4,7}$/.test(t) ? t : ""; };

  // Who usually lives where, as told by students on 26 December 2026. Only a suggestion: the student chooses.
  const UG = /^(B\.|Diploma)/, isUG = (p) => UG.test(p.degree || "") || p.degree === "Other";
  A.hostelGuess = (p, sex, lateral = false) => {
    const n = parseInt(p.year, 10) || 0, d = p.degree || "", bio = /biotech/i.test(p.department || ""), food = /food/i.test(p.department || ""), col = p.college || "", tech = /^Technology/.test(col), vet = /^Veterinary/.test(col), agri = /^Agriculture/.test(col), com = /^Community/.test(col), fish = /^Fisheries/.test(col);
    if (sex === "m") {
      if (d === "Diploma") return ["pant"]; if (d === "Ph.D.") return ["shivalik", "shastri"]; if (d === "MBA") return n === 1 ? ["chitranjan-2"] : n === 2 ? ["shastri"] : []; if (/^M\.(Sc|V|F)/.test(d)) return ["shivalik"];
      if (!isUG(p)) return []; if (lateral) return ["tagore"];
      if (bio) return { 1: ["nehru"], 2: ["tagore"], 3: ["shivalik"], 4: ["tagore"] }[n] || [];
      if (food) return { 2: ["chitranjan-2"], 3: ["chitranjan-2"], 4: ["chitranjan-1"] }[n] || [];
      if (tech) return { 1: ["bipin-rawat"], 2: ["patel"], 3: ["silver-jubilee"], 4: ["vishvesharya", "shivalik"] }[n] || [];
      if (vet) return n === 1 ? ["nehru"] : n > 1 ? ["pant"] : []; if (agri) return n === 1 ? ["nehru"] : n > 1 ? ["chitranjan-1"] : [];
      if (com) return n === 2 || n === 3 ? ["shivalik"] : n === 4 ? ["chitranjan-1", "chitranjan-2"] : []; return [];
    }
    if (sex === "f") {
      const man = ["mandakini-1", "mandakini-2", "mandakini-3"];
      if (d === "MBA") return ["ambedkar"]; if (d === "M.Tech") return [...man, "golden-jubilee"]; if (d && !isUG(p)) return ["golden-jubilee"];
      if (tech && !food) return n === 1 ? ["saraswati"] : n > 1 ? [...man, "saraswati"] : []; if (bio) return n === 1 ? ["saraswati"] : n === 2 ? ["saraswati", ...man] : n > 2 ? man : [];
      if (n === 1) return ["sarojini", "gandhi", "subhash"]; if (food) return n > 1 ? ["subhash"] : []; if (com) return n > 1 ? ["kasturba"] : []; if (vet) return n > 1 ? ["kasturba", "gangotri"] : [];
      if (fish) return n === 2 || n === 3 ? ["subhash"] : n === 4 ? ["kasturba"] : []; return [];
    }
    return [];
  };

  A.idScreens = ({ S, app, $, page, esc, ul, icon, toast, onForm }) => {
    const live = () => C.on && C.session && C.profile && C.profile.ready, here = () => location.hash, student = () => live() && C.profile.role === "student" && C.profile.listed;
    const failed = (box, e, again) => { if (!box) return; box.innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`; box.querySelector("[data-again]").onclick = again; };
    const radio = (name, title, list, on, cls = "") => `<fieldset class="picks ${cls}"><legend>${title}</legend>${list.map(([v, t]) => `<label><input type="radio" name="${name}" value="${esc(v)}"${String(v) === String(on) ? " checked" : ""}><span>${esc(t)}</span></label>`).join("")}</fieldset>`;
    A.idState = async () => { if (!student()) return null; return (await C.idMine())[0] || { state: "none" }; };

    S.id = async () => {
      if (!student()) { location.replace(live() ? "#me" : "#home"); return; }
      const at = here(), p = C.profile; page("Student ID", '<div data-box><p class="dim">Loading…</p></div>', "#groups");
      let was, open; try { [was, open] = await Promise.all([C.idMine(), C.openGroups()]); was = was[0] || null; } catch (e) { if (here() === at) failed($("[data-box]"), e, S.id); return; }
      if (here() !== at) return;
      const halls = open.filter((g) => g.kind === "hostel").sort((a, b) => a.name.localeCompare(b.name)), st = { blob: null, hostel: was ? was.hostel : "" }, mail = /@gbpuat/.test((C.session && C.session.email) || "") ? A.studentNo(C.session.email) : "", years = A.batches(), first = was ? was.joined : A.joinedIn(p.year);
      const note = was ? { waiting: `<div class="note"><b>We have it.</b> ${was.inside ? "Your hostel group is open. Your card will be checked." : `${esc(was.hostel_name)} opens when your card is checked, or when somebody who lives there lets you in.`}</div>`, ok: `<div class="note"><b>Checked ✓</b> ${esc(was.hostel_name)}. You can change your hostel here.</div>`, no: `<div class="note"><b>Please send it again.</b> ${esc(was.why || "The card did not match.")}</div>` }[was.state] : "";
      page("Student ID", `${note || "<p>Once, for your hostel group. It keeps women's hostels to women, men's hostels to men, and strangers out of both.</p>"}<form class="idf"><label>Student ID number<input name="num" inputmode="numeric" maxlength="12" required autocomplete="off" placeholder="On your card" value="${esc(was ? was.num : mail)}"></label>${radio("joined", "Which batch? <small>The year you joined</small>", years.map((y) => [y, y]), first, "five")}<label class="latt"><input type="checkbox" name="lateral"${was && was.lateral_entry ? " checked" : ""}><span>I came by lateral entry</span></label>${radio("sex", "I am a", [["f", "Woman"], ["m", "Man"]], was ? was.sex : "", "two2")}<div data-halls></div><p class="lab">Photo of your ID card</p><label class="drop idcard"><span data-prev>${A.UI.camera}<b>${was && was.state === "ok" ? "Only needed if your details changed" : "Take a photo of your card"}</b><small>Your name, photo, course and number must be seen.<br>Cover your birthday, address and phone number.</small></span><input type="file" accept="image/*" data-photo aria-label="Photo of your ID card"></label><p class="err" role="alert"></p><button class="btn main">${was ? "Save" : "Open my hostel group"}</button></form><p class="dim">${A.UI.lock.replace("<svg", '<svg class="lk"')}Only the students who run this app can open the photo. It is deleted as soon as it is checked. Your number is never shown to others. This is not an official university check. You can skip it and use everything else.</p>`, "#groups");
      const f = $("form");
      const draw = () => {
        const sex = f.elements.sex.value, box = $("[data-halls]"); if (!sex) { box.innerHTML = ""; return; }
        const l = halls.filter((h) => !h.sex || h.sex === sex), hint = A.hostelGuess(p, sex, f.elements.lateral.checked).map((k) => l.find((h) => h.key === "hostel:" + k)).filter(Boolean), rest = l.filter((h) => !hint.includes(h)), lone = hint.length === 1;
        if (!l.some((h) => h.id === st.hostel)) st.hostel = lone ? hint[0].id : "";
        const other = rest.some((h) => h.id === st.hostel);
        box.innerHTML = `<fieldset class="picks halls"><legend>Which hostel do you live in now?</legend>${hint.map((h) => `<label><input type="radio" name="hall" value="${h.id}"${h.id === st.hostel ? " checked" : ""}><span>${esc(h.name)}</span></label>`).join("")}</fieldset>${lone ? '<p class="dim">Most of your year lives here. Change it if you do not.</p>' : ""}<label class="oth"><select aria-label="${hint.length ? "Another hostel" : "Your hostel"}" data-other><option value="">${hint.length ? "Another hostel" : "Choose your hostel"}</option>${rest.map((h) => `<option value="${h.id}"${h.id === st.hostel ? " selected" : ""}>${esc(h.name)}</option>`).join("")}</select></label>`;
        const sel = $("[data-other]"); for (const r of box.querySelectorAll("[name=hall]")) r.onchange = () => { st.hostel = r.value; sel.value = ""; };
        sel.onchange = () => { st.hostel = sel.value; for (const r of box.querySelectorAll("[name=hall]")) r.checked = false; }; void other;
      };
      for (const r of f.querySelectorAll("[name=sex], [name=lateral]")) r.onchange = draw; draw();
      $("[data-photo]").onchange = async (e) => { const x = e.target.files[0]; if (!x) return; try { st.blob = (await A.photoFile(x)).blob; const u = URL.createObjectURL(st.blob); $("[data-prev]").innerHTML = `<img src="${u}" alt="Your card"><em>Take it again</em>`; $(".drop").classList.add("has"); $(".err").textContent = ""; } catch { toast("That picture could not be read."); } };
      onForm((v) => {
        const num = A.studentNo(v.num), same = was && was.state !== "no" && was.num === num && String(was.joined) === v.joined && was.sex === v.sex;
        if (!num) return "Write the number on your card."; if (!v.joined) return "Choose your batch."; if (!v.sex) return "Choose woman or man."; if (!st.hostel) return "Choose your hostel."; if (!st.blob && !same) return "Add a photo of your ID card.";
        const b = $("form .main"); b.disabled = true; b.textContent = "Sending…";
        C.idSave({ num, joined: +v.joined, sex: v.sex, lateral_entry: !!v.lateral, hostel: st.hostel }, st.blob).then(() => { const h = halls.find((x) => x.id === st.hostel); toast(h && (!h.gate || (same && was.state === "ok")) ? "Your hostel group is open" : "Sent. Your group opens after a check."); location.hash = h && (!h.gate || (same && was.state === "ok")) ? "#groups/" + h.id : "#groups"; }).catch((e) => { b.disabled = false; b.textContent = "Send again"; $(".err").textContent = C.say(e); });
        return "";
      });
    };

    // Once a day until it is done, never on top of another window.
    A.askId = async () => {
      const K = "pantnagar-id", day = new Date().toDateString(); if (!student() || document.querySelector("dialog[open]")) return;
      try { if (localStorage.getItem(K) === day) return; } catch { return; }
      let m; try { m = await A.idState(); } catch { return; } if (!m || !["none", "no"].includes(m.state) || document.querySelector("dialog[open]") || (location.hash && location.hash !== "#home")) return;
      try { localStorage.setItem(K, day); } catch { /* asked again next time */ }
      const d = document.createElement("dialog"); d.className = "sheet"; d.setAttribute("aria-labelledby", "sheet-h");
      d.innerHTML = `<span class="found big2 t-o">${icon("house")}</span><h2 id="sheet-h" tabindex="-1" autofocus>${m.state === "no" ? "Your ID needs another look" : "Which hostel are you in?"}</h2><p>${m.state === "no" ? esc(m.why || "Please send it again.") : "Add your student ID once, and your hostel group opens. Women's groups have only women, men's groups only men."}</p><a class="btn main wide" href="#id">Add my student ID</a><button class="btn wide">Later</button>`;
      d.onclick = (e) => { if (e.target === d || e.target.closest("a, button")) d.close(); }; d.onclose = () => d.remove(); document.body.append(d); d.showModal();
    };

    // --- For the people who run the app ---------------------------------------------------------------------------
    A.idWaiting = async (el) => { if (!el || !live() || !C.profile.admin) return; try { const n = (await C.idList()).length; if (el.isConnected && n) el.insertAdjacentHTML("afterbegin", `<a class="next" href="#ids"><span class="num">${n > 99 ? "99+" : n}</span><span><b>student ${n === 1 ? "ID" : "IDs"} to check</b><small>Hostel groups open after that</small></span></a>`); } catch { /* shown next time */ } };
    S.ids = async () => {
      if (!live() || !C.profile.admin) { location.replace("#home"); return; }
      const at = here(); page("Student IDs", '<p>Compare the card with the words. Press Right only when name, number and photo fit. The photo is deleted with either button.</p><div data-box><p class="dim">Loading…</p></div><div data-sum></div>', "#dashboard");
      let l, c; try { [l, c] = await Promise.all([C.idList(), C.idCounts()]); } catch (e) { if (here() === at) failed($("[data-box]"), e, S.ids); return; } if (here() !== at) return;
      const by = new Map(); for (const r of c) { const k = r.joined; if (!by.has(k)) by.set(k, { f: [], m: [] }); by.get(k)[r.sex].push(r); }
      const sum = (x) => x.reduce((n, r) => n + Number(r.n), 0), names = (x) => x.map((r) => `${esc(r.hostel_name || "No hostel")} ${r.n}`).join(", ") || "Nobody yet";
      $("[data-sum]").innerHTML = by.size ? `<h2>By batch</h2>${[...by].map(([y, g]) => `<div class="pane"><h3>${y}</h3><p><b>Women, ${sum(g.f)}:</b> ${names(g.f)}</p><p><b>Men, ${sum(g.m)}:</b> ${names(g.m)}</p></div>`).join("")}` : "";
      $("[data-box]").innerHTML = l.length ? l.map((x, i) => `<article class="pane idc" data-i="${i}"><button type="button" class="btn wide" data-see>Show the card</button><h3>${esc(x.name)}</h3><p>${esc(x.line)}</p><p><b>${esc(x.num)}</b>, batch ${x.joined}${x.lateral_entry ? ", lateral entry" : ""}, ${x.sex === "f" ? "woman" : "man"}<br>${esc(x.hostel_name)}</p>${x.twin ? '<p class="err">Somebody else gave the same number.</p>' : ""}<div class="two yn"><button class="btn main" data-yes>Right</button><button class="btn stop" data-no>Not right</button></div><div class="acts" data-why hidden>${["The photo is not clear", "The name does not match", "The number does not match", "This is not a student card"].map((w) => `<button class="btn sm" data-w>${w}</button>`).join("")}</div></article>`).join("") : "<p>Nothing is waiting.</p>";
      for (const a of app.querySelectorAll(".idc")) {
        const x = l[+a.dataset.i], end = async (yes, why = "") => { for (const b of a.querySelectorAll("button")) b.disabled = true; try { await C.idDecide(x.person, yes, why); a.remove(); if (!app.querySelector(".idc")) S.ids(); } catch (e) { for (const b of a.querySelectorAll("button")) b.disabled = false; toast(C.say(e)); } };
        a.querySelector("[data-see]").onclick = async (e) => { const b = e.currentTarget; b.disabled = true; try { const u = URL.createObjectURL(await C.cardFile(x.card)); b.outerHTML = `<img src="${u}" alt="Card of ${esc(x.name)}">`; } catch (y) { b.disabled = false; toast(C.say(y)); } };
        a.querySelector("[data-yes]").onclick = () => end(true); a.querySelector("[data-no]").onclick = () => { a.querySelector("[data-why]").hidden = false; }; for (const w of a.querySelectorAll("[data-w]")) w.onclick = () => end(false, w.textContent);
      }
    };
  };
})();
