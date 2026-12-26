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

  // What the phone read on the card against what the student typed. One wrong letter in a name is forgiven, a wrong digit is not.
  A.cardFits = (text, num, name) => {
    const t = String(text || "").toLowerCase(), words = t.split(/[^a-z]+/).filter((w) => w.length > 2), near = (a, b) => { if (a === b) return true; if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, d = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++d > 1) return false; if (a.length >= b.length) i++; if (b.length >= a.length) j++; } return d + (a.length - i) + (b.length - j) <= 1; };
    const digits = t.replace(/(\d)[oO](?=\d|\b)/g, "$10").replace(/(\d)[lI|](?=\d|\b)/g, "$11").match(/\d+/g) || [], mine = String(name || "").toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 2 && !/^(kumari?|singh|sri|devi)$/.test(w));
    const r = { num: digits.includes(String(num)), name: mine.length ? mine.some((a) => words.some((b) => near(a, b))) : false, uni: ["pantnagar", "pant", "ballabh", "university", "agriculture", "technology"].filter((a) => words.some((b) => near(a, b))).length >= 2 };
    return { ...r, ok: r.num && r.name && r.uni };
  };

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
      let was, open, phone; try { [was, open, phone] = await Promise.all([C.idMine(), C.openGroups(), C.idByPhone()]); was = was[0] || null; } catch (e) { if (here() === at) failed($("[data-box]"), e, S.id); return; }
      if (here() !== at) return;
      const halls = open.filter((g) => g.kind === "hostel").sort((a, b) => a.name.localeCompare(b.name)), st = { blob: null, file: null, tries: 0, hostel: was ? was.hostel : "" }, mail = /@gbpuat/.test((C.session && C.session.email) || "") ? A.studentNo(C.session.email) : "", years = A.batches(), first = was ? was.joined : A.joinedIn(p.year);
      const note = was ? { waiting: `<div class="note"><b>Not checked yet.</b> ${was.inside ? "Your card will be checked." : `${esc(was.hostel_name)} opens when ${phone ? "the person who looks after it says yes" : was.sex === "f" ? "the woman who looks after it has checked your card" : "the team has checked your card"}.`}</div>`, ok: `<div class="note"><b>Checked ✓</b> ${esc(was.hostel_name)}. You can change your hostel here.</div>`, no: `<div class="note"><b>Please send it again.</b> ${esc(was.why || "The card did not match.")}</div>` }[was.state] : "";
      page("Student ID", `${note || "<p>Once, for your hostel group. It keeps women's hostels to women, men's hostels to men, and strangers out of both.</p>"}<form class="idf"><label>Student ID number<input name="num" inputmode="numeric" maxlength="12" required autocomplete="off" placeholder="On your card" value="${esc(was ? was.num : mail)}"></label>${radio("joined", "Which batch? <small>The year you joined</small>", years.map((y) => [y, y]), first, "five")}<label class="latt"><input type="checkbox" name="lateral"${was && was.lateral_entry ? " checked" : ""}><span>I came by lateral entry</span></label>${radio("sex", "I am a", [["f", "Woman"], ["m", "Man"]], was ? was.sex : "", "two2")}<div data-halls></div><p class="lab">Photo of your ID card</p><label class="drop idcard"><span data-prev>${A.UI.camera}<b>${was && was.state === "ok" ? "Only needed if your details changed" : "Take a photo of your card"}</b><small>Your name, photo, course and number must be seen.<br>Cover your birthday, address and phone number.</small></span><input type="file" accept="image/*" data-photo aria-label="Photo of your ID card"></label><p class="warn1">${phone ? "Checked by itself on your phone. No person looks at it, and the photo is not sent to us." : A.WARN.card}</p>${phone ? "<div data-read></div>" : ""}<p class="err" role="alert"></p><button class="btn main">${was ? "Save" : "Send for checking"}</button></form>${phone ? `<p class="dim">${A.UI.lock.replace("<svg", '<svg class="lk"')}We keep only your number, batch and hostel, to keep strangers out. <b>You can delete them yourself, here, any time after your account is created.</b> Your number is never shown to other students. This is not an official university check. You can skip it and use everything else.</p>` : ""}<p class="dim"${phone ? " hidden" : ""}>${A.UI.lock.replace("<svg", '<svg class="lk"')}A woman's card is opened only by the woman who looks after that hostel's group, a man's card only by the team of this app. It is deleted as soon as it is checked, and you can delete it yourself here at any time. Your number is never shown to others. This is not an official university check. You can skip it and use everything else.</p>`, "#groups");
      // The photo belongs to the student: gone with two taps, any time.
      if (was && phone) {
        const el = document.createElement("div"); el.className = "cardgone"; el.innerHTML = was.num ? `<span><b>Your ID details</b><small>${was.state === "ok" ? "Your hostel group stays open without them." : "If you delete them, your request is taken back."}</small></span><button type="button" class="btn stop" data-gone>Delete</button>` : "<span><b>Your ID details are deleted ✓</b><small>Your hostel group stays open.</small></span>"; $("form.idf").before(el);
        const b = el.querySelector("[data-gone]"); if (b) b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again"; setTimeout(() => { if (b.isConnected && !b.disabled) { delete b.dataset.sure; b.textContent = "Delete"; } }, 3500); return; } b.disabled = true; try { await C.idForget(); toast("Your ID details are deleted"); if (here() === at) S.id(); } catch (e) { b.disabled = false; toast(C.say(e)); } };
      } else if (was) C.cardThere().then((yes) => {
        if (here() !== at) return; const el = document.createElement("div"); el.className = "cardgone"; el.innerHTML = yes ? `<span><b>Your card photo</b><small>${was.state === "waiting" ? "Not checked yet. If you delete it, your hostel group closes until you send it again." : "Not needed any more. Delete it now."}</small></span><button type="button" class="btn stop" data-gone>Delete</button>` : "<span><b>Your card photo is deleted ✓</b><small>We have no photo of your card.</small></span>"; $("form.idf").before(el);
        const b = el.querySelector("[data-gone]"); if (b) b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = "Tap again"; setTimeout(() => { if (b.isConnected && !b.disabled) { delete b.dataset.sure; b.textContent = "Delete"; } }, 3500); return; } b.disabled = true; try { await C.cardDelete(); toast("Your card photo is deleted"); if (here() === at) S.id(); } catch (e) { b.disabled = false; toast(C.say(e)); } };
      }).catch(() => {});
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
      $("[data-photo]").onchange = async (e) => { const x = e.target.files[0]; if (!x) return; try { st.file = x; st.tries = 0; st.blob = (await A.photoFile(x)).blob; const u = URL.createObjectURL(st.blob); $("[data-prev]").innerHTML = `<img src="${u}" alt="Your card"><em>Take it again</em>`; $(".drop").classList.add("has"); $(".err").textContent = ""; } catch { toast("That picture could not be read."); } };
      onForm((v) => {
        const num = A.studentNo(v.num), same = was && was.state !== "no" && was.num === num && String(was.joined) === v.joined && was.sex === v.sex;
        if (!num) return "Write the number on your card."; if (!v.joined) return "Choose your batch."; if (!v.sex) return "Choose woman or man."; if (!st.hostel) return "Choose your hostel."; if (!st.blob && !same) return "Add a photo of your ID card.";
        const b = $("form .main"); b.disabled = true; b.textContent = "Sending…";
        if (phone) {
          const h = halls.find((x) => x.id === st.hostel), send = (seen) => C.idClaim({ num, joined: +v.joined, sex: v.sex, lateral_entry: !!v.lateral, hostel: st.hostel, seen }).then((r) => { toast(r === "ok" ? "Your hostel group is open" : "Sent. Your group opens after a yes."); location.hash = r === "ok" ? "#groups/" + st.hostel : "#groups"; }).catch((e) => { b.disabled = false; b.textContent = "Try again"; $(".err").textContent = C.say(e); }); void h;
          if (!st.file) { send(false); return ""; }
          b.textContent = "Reading your card…"; const box = $("[data-read]"); box.innerHTML = '<div class="readbar"><i></i></div>';
          A.readCard(st.file, num, p.name, (n) => { const i = box.querySelector("i"); if (i) i.style.width = Math.round(6 + n * 94) + "%"; }).then((r) => {
            if (here() !== at) return; box.innerHTML = ""; if (r.ok) { send(true); return; } st.tries++; b.disabled = false; b.textContent = "Read it again";
            box.innerHTML = `<div class="note"><b>The card could not be matched.</b><ul class="fits">${[[r.num, `Number ${num}`], [r.name, "Your name, as in your account"], [r.uni, "The university's name"]].map(([y, t]) => `<li>${y ? "✓" : "✗"} ${esc(t)}</li>`).join("")}</ul>Take it again in good light, flat and close. ${r.name ? "" : 'Is your name in the app the same as on the card? <a href="#me/edit">Change it</a>. '}</div>${st.tries > 1 ? '<button type="button" class="btn wide" data-anyway>Ask without the card</button><p class="warn1">Somebody who looks after your hostel decides, by your name and number.</p>' : ""}`;
            const w = box.querySelector("[data-anyway]"); if (w) w.onclick = () => { w.disabled = true; send(false); };
          }).catch(() => { box.innerHTML = ""; b.disabled = false; b.textContent = "Try again"; $(".err").textContent = "The reader could not start. Check your internet and try again."; });
          return "";
        }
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
    S.ids = async () => {
      if (!live()) { location.replace("#home"); return; }
      const at = here(), back = C.profile.admin ? "#dashboard" : "#groups"; page("Student IDs", '<p>Press Right only when you know that this person lives there. Cards are read by the phone; an old photo is deleted with either button.</p><div data-box><p class="dim">Loading…</p></div><div data-sum></div>', back);
      let l, c; try { [l, c] = await Promise.all([C.idList(), C.idCounts(), A.teamMe()]).then((r) => { if (!r[2]) location.replace("#home"); return r; }); } catch (e) { if (here() === at) failed($("[data-box]"), e, S.ids); return; } if (here() !== at) return;
      const by = new Map(); for (const r of c) { const k = r.joined; if (!by.has(k)) by.set(k, { f: [], m: [] }); by.get(k)[r.sex].push(r); }
      const sum = (x) => x.reduce((n, r) => n + Number(r.n), 0), names = (x) => x.map((r) => `${esc(r.hostel_name || "No hostel")} ${r.n}`).join(", ") || "Nobody yet";
      $("[data-sum]").innerHTML = by.size ? `<h2>By batch</h2>${[...by].map(([y, g]) => `<div class="pane"><h3>${y}</h3><p><b>Women, ${sum(g.f)}:</b> ${names(g.f)}</p><p><b>Men, ${sum(g.m)}:</b> ${names(g.m)}</p></div>`).join("")}` : "";
      $("[data-box]").innerHTML = l.length ? l.map((x, i) => `<article class="pane idc" data-i="${i}">${x.card ? '<button type="button" class="btn wide" data-see>Show the card</button>' : `<p class="tag ${x.card_read ? "g" : ""}">${x.card_read ? "The phone read the card: it matches" : "The card could not be read"}</p>`}<h3>${esc(x.name)}</h3><p>${esc(x.line)}</p><p><b>${esc(x.num)}</b>, batch ${x.joined}${x.lateral_entry ? ", lateral entry" : ""}, ${x.sex === "f" ? "woman" : "man"}<br>${esc(x.hostel_name)}</p>${x.twin ? '<p class="err">Somebody else gave the same number.</p>' : ""}<div class="two yn"><button class="btn main" data-yes>Right</button><button class="btn stop" data-no>Not right</button></div><div class="acts" data-why hidden>${["You do not live in this hostel", "The name does not match", "The number does not match"].map((w) => `<button class="btn sm" data-w>${w}</button>`).join("")}</div></article>`).join("") : "<p>Nothing is waiting.</p>";
      for (const a of app.querySelectorAll(".idc")) {
        const x = l[+a.dataset.i], end = async (yes, why = "") => { for (const b of a.querySelectorAll("button")) b.disabled = true; try { await C.idDecide(x.person, yes, why, x.card); a.remove(); if (!app.querySelector(".idc")) S.ids(); } catch (e) { for (const b of a.querySelectorAll("button")) b.disabled = false; toast(C.say(e)); } };
        if (x.card) a.querySelector("[data-see]").onclick = async (e) => { const b = e.currentTarget; b.disabled = true; try { const u = URL.createObjectURL(await C.cardFile(x.card)); b.outerHTML = `<img src="${u}" alt="Card of ${esc(x.name)}">`; } catch (y) { b.disabled = false; toast(C.say(y)); } };
        a.querySelector("[data-yes]").onclick = () => end(true); a.querySelector("[data-no]").onclick = () => { a.querySelector("[data-why]").hidden = false; }; for (const w of a.querySelectorAll("[data-w]")) w.onclick = () => end(false, w.textContent);
      }
    };
  };
})();
