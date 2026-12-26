/* Pantnagar Campus app: storage and calculations, without any DOM code, so tools/app.test.mjs can run it in Node.
   Everything here stays in this browser. Nothing is sent to a server or to the university. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const KEY = "pantnagar-app:v1:";
  const LISTS = ["reports", "trees", "meals", "bikes", "dues", "groups", "items", "tasks", "rolls", "requests", "asks", "replies", "outlines", "cards", "marks", "offers"];
  A.LISTS = LISTS;

  const text = (v, max = 200) => (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/[\u0000-\u0008\u000b-\u001f\u007f]/g, "").trim().slice(0, max);
  const num = (v, lo, hi, dflt = null) => { const n = typeof v === "string" && v.trim() === "" ? NaN : Number(v); return v != null && Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt; };
  const one = (v, list) => (list.includes(v) ? v : list[0]);
  const stamp = (v) => num(v, 0, 4e12, 0);
  const okId = (v) => typeof v === "string" && /^[A-Za-z0-9-]{3,24}$/.test(v);
  A.text = text; A.num = num;
  // An Indian mobile number as 91XXXXXXXXXX, however it was typed, or "".
  A.phone = (v) => { const d = String(v || "").replace(/[\s().-]/g, "").replace(/^(\+?91|0)(?=[6-9]\d{9}$)/, ""); return /^[6-9]\d{9}$/.test(d) ? "91" + d : ""; };
  // Supabase knows people by an email address, so a phone number becomes one that can never receive mail.
  const PHONE_AT = "@phone.pantnagar.invalid";
  A.loginId = (v) => { const p = A.phone(v); return p ? p + PHONE_AT : String(v || "").trim().toLowerCase(); };
  A.showId = (e) => { const m = /^91(\d{5})(\d{5})@phone\.pantnagar\.invalid$/.exec(String(e || "")); return m ? `+91 ${m[1]} ${m[2]}` : String(e || ""); };
  // Why a PIN or password is too easy, or "".
  A.weak = (secret, id) => {
    const s = String(secret || ""), p = A.phone(id), low = s.toLowerCase();
    if (s.length < (p ? 6 : 8)) return p ? "Use at least 6 digits for the PIN." : "Use at least 8 characters for the password.";
    const run = /^\d+$/.test(s) && ("01234567890123456789".includes(s) || "98765432109876543210".includes(s)), same = /^(.{1,3})\1+$/.test(s);
    return run || same || /^(password|pantnagar|gbpuat|qwerty|iloveyou|welcome|abcdefgh|abcd1234)\d*$/.test(low) || (p && p.includes(s)) || (!p && low === String(id || "").split("@")[0].toLowerCase()) ? (p ? "That PIN is too easy to guess." : "That password is too easy to guess.") : "";
  };
  // A calendar file for exams, with an alarm at 7:30 the evening before. Times are Indian, written in UTC.
  A.examCalendar = (rows, stampMs) => {
    const z = (ms) => new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ""), t = (v) => String(v).replace(/[\\;,]/g, (c) => "\\" + c);
    const ev = rows.map((r) => { const day = Date.parse(r[2] + "T00:00:00+05:30"), a = day + (r[3] === 1 ? 9 : 14) * 36e5; return ["BEGIN:VEVENT", `UID:${r[0]}-${r[2]}@pantnagar-campus`, `DTSTAMP:${z(stampMs)}`, `DTSTART:${z(a)}`, `DTEND:${z(a + 3 * 36e5)}`, `SUMMARY:${t("Exam: " + r[1])}`, `DESCRIPTION:${t(r[0] + ". Copied from the university PDF. Check the notices and your room the day before.")}`, "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${t("Exam tomorrow: " + r[1])}`, `TRIGGER;VALUE=DATE-TIME:${z(day - 4.5 * 36e5)}`, "END:VALARM", "END:VEVENT"].join("\r\n"); });
    return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Pantnagar Campus//Exams//EN", ...ev, "END:VCALENDAR", ""].join("\r\n");
  };
  A.newId = (prefix) => prefix + "-" + Array.from(crypto.getRandomValues(new Uint8Array(6)), (b) => "23456789ABCDEFGHJKMNPQRSTUVWXYZ"[b % 31]).join("");

  A.KINDS = {
    waste: ["Bin full or litter", "कूड़ा"], light: ["Street light not working", "लाइट खराब"], wifi: ["Weak Wi-Fi", "कमज़ोर वाई-फ़ाई"],
    water: ["Water leak", "पानी का रिसाव"], animal: ["Monkeys or stray animals", "बंदर / आवारा पशु"], bike: ["Abandoned bicycle", "लावारिस साइकिल"], green: ["Tree, garden or path", "पेड़ / बगीचा"],
  };
  A.HEALTH = ["Good", "Fair", "Poor"];
  A.BIKE = { repair: "Needs repair", ready: "Ready", out: "Lent out" };
  A.SPECIES = ["Amaltas (Cassia fistula)", "Arjun (Terminalia arjuna)", "Ashoka, tall (Monoon longifolium)", "Banyan (Ficus benghalensis)", "Eucalyptus (Eucalyptus sp.)", "Gulmohar (Delonix regia)", "Jamun (Syzygium cumini)", "Litchi (Litchi chinensis)", "Mango (Mangifera indica)", "Neem (Azadirachta indica)", "Peepal (Ficus religiosa)", "Poplar (Populus deltoides)", "Semal (Bombax ceiba)", "Shisham (Dalbergia sissoo)", "Teak (Tectona grandis)"];
  // The signatures on the College of Technology's B.Tech no-dues form.
  A.OFFICES = ["Parent department", "Other departments of the college", "College library", "Engineering and Technology Society", "Central Computing Facility", "Basic Sciences & Humanities", "Physical Education"];

  // The signatures on the university's own forms: PGS-13 (Revised) for Ph.D. and Master's, the College of Technology form for B.Tech.
  const PGS13 = ["Advisor", "Head of the Department", "Department laboratory", "Department store", "Department library", "College store or related field", "Hostel manager", "Hostel warden", "University library", "Comptroller"];
  A.DUES = { phd: ["Ph.D.", PGS13], pg: ["Master's", PGS13], btech: ["B.Tech", A.OFFICES] };
  const place = (p) => (p && num(p.lat, -90, 90) != null && num(p.lng, -180, 180) != null ? { lat: num(p.lat, -90, 90), lng: num(p.lng, -180, 180), name: text(p.name, 80) } : null);
  // Cleans one record. Used for typed input, restored backups and scanned tags alike, so nothing unchecked is ever stored.
  A.clean = (list, r) => {
    if (!r || typeof r !== "object" || !okId(r.id)) return null;
    const base = { id: r.id, at: stamp(r.at), note: text(r.note, 400) };
    if (list === "reports") return { ...base, kind: one(r.kind, Object.keys(A.KINDS)), place: place(r.place), detail: text(r.detail, 60), done: stamp(r.done) };
    if (list === "trees") return { ...base, species: text(r.species, 80), girth: num(r.girth, 1, 3000), height: num(r.height, 0.1, 80), health: one(r.health, A.HEALTH), place: place(r.place) };
    if (list === "meals") {
      const m = { ...base, day: /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : "", mess: text(r.mess, 60), meal: one(r.meal, ["Lunch", "Dinner", "Breakfast"]), people: num(r.people, 1, 20000), cooked: num(r.cooked, 0.1, 50000), left: num(r.left, 0, 50000, 0), plate: num(r.plate, 0, 50000, 0) };
      return m.day && m.people && m.cooked && m.left + m.plate <= m.cooked ? m : null;
    }
    if (list === "bikes") return { ...base, state: one(r.state, Object.keys(A.BIKE)), place: place(r.place), who: r.state === "out" ? text(r.who, 60) : "", since: stamp(r.since), trips: Math.round(num(r.trips, 0, 1e6, 0)) };
    if (list === "dues") return { ...base, name: text(r.name, 80), roll: text(r.roll, 30), prog: one(r.prog, Object.keys(A.DUES)), major: text(r.major, 80), advisor: text(r.advisor, 120), final: stamp(r.final), steps: (Array.isArray(r.steps) ? r.steps : []).slice(0, 20).map((s) => ({ office: text(s && s.office, 60), state: one(s && s.state, ["waiting", "clear", "held"]), why: text(s && s.why, 160), told: !!(s && s.told === true && s.state === "held"), at: stamp(s && s.at) })).filter((s) => s.office) };
    // ask.js. `by` is empty for an anonymous ask or reply: the name is never stored, so it cannot leak from a backup either.
    if (list === "asks") { const state = one(r.state, ["open", "helping", "solved"]), answer = text(r.answer, 200); return text(r.title, 120) ? { ...base, title: text(r.title, 120), kind: one(r.kind, ["need", "build", "give", "know", "idea"]), place: text(r.place, 60), by: text(r.by, 60), mine: r.mine === true, state: state === "solved" && !answer ? "open" : state, helper: text(r.helper, 90), answer, same: Math.round(num(r.same, 0, 1e5, 0)), sameMine: r.sameMine === true } : null; }
    if (list === "replies") return okId(r.ask) && text(r.text, 600) ? { ...base, ask: r.ask, by: text(r.by, 60), text: text(r.text, 600), offer: r.offer === true } : null;
    if (list === "offers") return A.cleanOffer(r, base); // market.js
    if (list === "outlines" || list === "cards" || list === "marks") return A.cleanStudy(list, r, base); // study.js
    // groups.js: items are posts, talk, complaints and staff messages.
    const names = (v) => [...new Set((Array.isArray(v) ? v : String(v || "").split("\n")).map((n) => text(n, 60)).filter(Boolean))].slice(0, 400);
    if (list === "groups") return { ...base, type: one(r.type, ["class", "department", "lab", "college", "hostel", "society"]), name: text(r.name, 90) || "Group", members: names(r.members) };
    if (!okId(r.group)) return null;
    if (list === "items") return { ...base, group: r.group, room: one(r.room, ["talk", "posts", "complaints", "staff"]), by: text(r.by, 60), text: text(r.text, 1000), state: one(r.state, ["open", "fixed"]) };
    if (list === "tasks") return { ...base, group: r.group, to: okId(r.to) ? r.to : "", title: text(r.title, 160) || "Task", who: text(r.who, 60), due: /^\d{4}-\d\d-\d\d$/.test(r.due) ? r.due : "", state: one(r.state, ["todo", "doing", "done"]) };
    if (list === "requests") return { ...base, group: r.group, name: text(r.name, 60), roll: text(r.roll, 20), mine: r.mine === true, state: one(r.state, ["waiting", "approved", "refused"]), by: text(r.by, 90), decided: stamp(r.decided) };
    if (list === "rolls") { const all = names(r.names); return { ...base, group: r.group, title: text(r.title, 80), day: /^\d{4}-\d\d-\d\d$/.test(r.day) ? r.day : "", names: all, present: names(r.present).filter((n) => all.includes(n)) }; }
    return null;
  };

  // storage: anything with getItem and setItem. A failed write (private mode, storage full) is reported, never hidden.
  A.createStore = (storage) => {
    const read = (list) => { try { const v = JSON.parse(storage.getItem(KEY + list)); return Array.isArray(v) ? v.map((r) => A.clean(list, r)).filter(Boolean) : []; } catch { return []; } };
    const write = (list, rows) => { try { storage.setItem(KEY + list, JSON.stringify(rows)); return true; } catch { return false; } };
    return {
      all: read,
      get: (list, id) => read(list).find((r) => r.id === id) || null,
      put(list, r) { const c = A.clean(list, r); if (!c) return false; const rows = read(list), i = rows.findIndex((x) => x.id === c.id); if (i < 0) rows.unshift(c); else rows[i] = c; return write(list, rows); },
      remove: (list, id) => write(list, read(list).filter((r) => r.id !== id)),
      backup: () => JSON.stringify({ app: "pantnagar-campus", version: 1, ...Object.fromEntries(LISTS.map((l) => [l, read(l)])) }, null, 1),
      // Adds the records of another phone's backup. A record already here is kept as it is.
      restore(json) {
        let d; try { d = JSON.parse(json); } catch { return null; }
        if (!d || d.app !== "pantnagar-campus") return null;
        let added = 0;
        for (const l of LISTS) {
          const rows = read(l), have = new Set(rows.map((r) => r.id)), more = [];
          for (const r of (Array.isArray(d[l]) ? d[l] : []).slice(0, 5000)) { const c = A.clean(l, r); if (c && !have.has(c.id)) { have.add(c.id); more.push(c); } }
          if (more.length) { if (!write(l, [...rows, ...more])) return null; added += more.length; }
        }
        return added;
      },
    };
  };

  // --- Export ---
  // A cell starting with = + - or @ would run as a formula in Excel, so it gets a leading apostrophe.
  const cell = (v) => { let s = v == null ? "" : String(v); if (/^[=+\-@\t]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s)) s = "'" + s; return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; };
  A.csv = (rows, cols) => "\ufeff" + [cols.map((c) => cell(c[0])).join(","), ...rows.map((r) => cols.map((c) => cell(c[1](r))).join(","))].join("\r\n") + "\r\n";
  A.geojson = (rows) => JSON.stringify({ type: "FeatureCollection", features: rows.filter((r) => r.place).map(({ place: p, ...r }) => ({ type: "Feature", geometry: { type: "Point", coordinates: [p.lng, p.lat] }, properties: { ...r, place: p.name } })) });

  // --- Tree tags: the QR code carries the record itself, so a tag can be read on any phone without a server. ---
  A.tagHash = (t) => "#tag?" + new URLSearchParams(Object.entries({ i: t.id, s: t.species, g: t.girth, h: t.height, c: t.health, a: t.place && t.place.lat.toFixed(5), o: t.place && t.place.lng.toFixed(5), t: t.at }).filter(([, v]) => v != null && v !== "")).toString();
  A.readTag = (q) => A.clean("trees", { id: q.get("i"), species: q.get("s"), girth: q.get("g"), height: q.get("h"), health: q.get("c"), at: q.get("t"), place: q.has("a") && q.has("o") ? { lat: q.get("a"), lng: q.get("o"), name: "" } : null });

  // --- Food: waste per person, and how much to cook next time ---
  A.foodStats = (meals) => {
    const sum = (k) => meals.reduce((n, m) => n + m[k], 0), people = sum("people"), cooked = sum("cooked"), left = sum("left"), plate = sum("plate");
    return meals.length ? { meals: meals.length, waste: left + plate, gramsEach: ((left + plate) * 1000) / people, share: (left + plate) / cooked, takenEach: (cooked - left) / people } : null;
  };
  // What people actually took, plus a margin, for the number expected.
  A.cookFor = (meals, people, margin = 0.05) => { const s = A.foodStats(meals); return s && people > 0 ? s.takenEach * people * (1 + margin) : null; };

  // --- Water: a planning estimate for reusing bath and wash water in one hostel ---
  A.WATER = { people: 200, perPerson: 135, greyShare: 60, recover: 80, flush: 30, garden: 500, gardenRate: 4 };
  A.water = (i) => {
    const v = { ...A.WATER, ...i }, used = v.people * v.perPerson, treated = used * (v.greyShare / 100) * (v.recover / 100);
    const need = v.people * v.flush + v.garden * v.gardenRate, reused = Math.min(treated, need);
    return { used, treated, need, reused, saved: used ? reused / used : 0, tank: Math.ceil(reused / 1000), year: (reused * 365) / 1000 };
  };

  // --- Exams: rows are [code, name, date, meeting] ---
  const plain = (s) => String(s).toUpperCase().replace(/[\s-]/g, "");
  A.findExams = (rows, query, max = 20) => {
    const q = plain(query), words = String(query).toLowerCase().trim().split(/\s+/);
    if (q.length < 2) return [];
    const byCode = rows.filter((r) => plain(r[0]).includes(q)).sort((a, b) => plain(a[0]).indexOf(q) - plain(b[0]).indexOf(q));
    return [...byCode, ...rows.filter((r) => !byCode.includes(r) && words.every((w) => r[1].toLowerCase().includes(w)))].slice(0, max);
  };
  A.myExams = (rows, codes) => rows.filter((r) => codes.includes(r[0])).sort((a, b) => (a[2] + a[3] < b[2] + b[3] ? -1 : 1));

  // One request to every office. A change after the advisor's certificate takes the certificate back.
  A.duesSet = (d, i, state, why = "") => { const steps = d.steps.map((s, k) => (k === i ? { ...s, state, why: state === "held" ? why || "Reason not given" : "", told: false, at: Date.now() } : s)); return { ...d, steps, final: steps.every((s) => s.state === "clear") ? d.final : 0 }; };
  A.duesTold = (d, i) => ({ ...d, steps: d.steps.map((s, k) => (k === i && s.state === "held" ? { ...s, told: true, at: Date.now() } : s)) });
  A.duesState = (d) => { const n = d.steps.length, clear = d.steps.filter((s) => s.state === "clear").length, held = d.steps.filter((s) => s.state === "held").length; return { n, clear, held, all: n > 0 && clear === n }; };
  // Google Chrome itself, from what the browser calls itself. Many others say "Chrome" too.
  A.isChrome = (ua) => /Chrome\/\d/.test(ua) && !/; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\/|SamsungBrowser|EdgA?\/|OPR\/|OPX\/|OPT\/|UCBrowser|UBrowser|MiuiBrowser|VivoBrowser|HeyTapBrowser|OppoBrowser|RealmeBrowser|HuaweiBrowser|DuckDuckGo|YaBrowser|Vivaldi|Kiwi|PHX\/|Puffin|Brave|Whale|Silk\//i.test(ua);
  // A screen of this app, as written after the # of its address.
  // Only these groups are shown: hostels, classes (for alumni the class of their year) and one for the gym. The others are kept in the database, hidden.
  A.GYM_GROUP = "6e7a0000-0000-4000-8000-000000000001";
  A.keepGroup = (g) => ["hostel", "class", "batch"].includes(g.space_kind || g.kind) || String(g.id || g.key || "").replace(/^g\./, "") === A.GYM_GROUP;
  A.goodScreen = (s) => /^[\w/.-]{1,90}$/.test(String(s || ""));
})();
