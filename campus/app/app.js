/* Pantnagar Campus app: the screens. Calculations and storage are in logic.js; the map comes from ../tuktuk. */
(() => {
  "use strict";
  const A = window.CampusApp, app = document.getElementById("app"), $ = (s, r = app) => r.querySelector(s);
  const esc = (s) => String(s == null ? "" : s).replace(/[&<>"']/g, (c) => "&#" + c.charCodeAt(0) + ";");
  let storage;
  try { storage = window.localStorage; storage.getItem("x"); } catch { storage = { getItem: () => null, setItem() { throw new Error("no storage"); } }; }
  // The example campus (for showing the idea to others) lives in memory: it never touches what is saved on this phone.
  const real = storage;
  let example = null;
  storage = { getItem: (k) => (example ? (example.has(k) ? example.get(k) : null) : real.getItem(k)), setItem: (k, v) => { if (example) example.set(k, v); else real.setItem(k, v); } };
  const db = A.createStore(storage), web = /^http/.test(location.protocol);
  const day = (t) => (t ? new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" }) : "");
  const today = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 10); };
  const n0 = (v) => Math.round(v).toLocaleString("en-IN");
  const BACK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
  const LOCAL = '<div class="note">Trial version. What you enter stays on this phone. Nobody at the university receives it.</div>';

  let toastT = 0;
  const toast = (s) => { const t = document.getElementById("toast"); t.textContent = s; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 4500); };
  const save = (list, r) => { const ok = db.put(list, r); toast(ok ? "Saved on this phone" : "Could not save. This browser is blocking storage or it is full."); return ok; };
  // The colour and icon of each section. `page` opens every screen with them.
  const SEC = { exams: ["y", "exam"], learn: ["g", "study"], market: ["m", "market"], wanted: ["m", "ask"], shops: ["m", "market"], shop: ["m", "market"], shopedit: ["m", "market"], shoporder: ["m", "market"], shopnums: ["m", "exam"], chats: ["m", "ask"], tuk: ["b", "tuk"], fees: ["o", "fee"], dues: ["c", "dues"], asks: ["p", "ask"], groups: ["t", "group"], signin: ["t", "group"], help: ["r", "phone"], papers: ["c", "dues"], study: ["p", "exam"], library: ["g", "study"], gym: ["k", "gym"], id: ["o", "house"], ids: ["o", "house"], team: ["g", "group"], keepers: ["o", "house"], keeper: ["o", "house"], campus: ["k", "cube"], hostels: ["o", "house"], old: ["r", "cube"], next: ["g", "tree"], colleges: ["g", "board"], person: ["k", "user"], feedback: ["p", "ask"], dashboard: ["k", "exam"], circles: ["t", "group"], survey: ["y", "exam"], surveys: ["y", "exam"],people: ["t", "group"], talk: ["b", "ask"], photos: ["r", "leaf"], videos: ["r", "leaf"], club: ["r", "leaf"], waiting: ["t", "group"], join: ["y", "user"], report: ["r", "flag"], trees: ["g", "tree"], tag: ["g", "tree"], food: ["o", "bowl"], water: ["t", "drop"], bikes: ["b", "bike"], news: ["y", "bell"], me: ["k", "user"] };
  const sec = (k) => SEC[k] || ["k", "more"];
  let where = ["home", ""]; const ROOTS = ["learn", "market", "wanted", "chats", "groups", "people", "videos", "photos", "talk"];   // the tabs of the dock and their parts: no way back needed
  const page = (title, html, back = "#home") => { const [c, ic] = sec(where[0]), main = !where[1] && back === "#home"; const tree = where[0] === "cases" && A.barkOf(where[1]); app.innerHTML = `<header class="head t-${c}${main ? "" : " slim"}${tree ? " bark b-" + tree : ""}">${back && !(main && ROOTS.includes(where[0])) ? `<a class="back noprint" href="${back}" aria-label="Back">${BACK}</a>` : ""}<h1 tabindex="-1">${esc(title)}</h1>${tree ? "" : icon(ic) + `<i class="band b-${A.bandOf(where[0])}"></i>`}</header>${html}`; };
  const rows = (items, empty) => (items.length ? `<ul class="rows">${items.join("")}</ul>` : `<p class="dim">${empty}</p>`);
  const link = (href, title, sub, tag = "", cls = "") => `<li><a href="${esc(href)}"><span><b>${esc(title)}</b><small>${esc(sub)}</small></span>${tag ? `<span class="tag ${cls}">${esc(tag)}</span>` : '<span class="go" aria-hidden="true">›</span>'}</a></li>`;
  const opts = (list, on) => list.map((v) => `<option value="${esc(v[0])}"${v[0] === on ? " selected" : ""}>${esc(v[1])}</option>`).join("");
  function download(name, type, body) {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([body], { type })); a.download = name;
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  }
  async function share(title, body) {
    try { if (navigator.share) { await navigator.share({ title, text: body }); return; } await navigator.clipboard.writeText(body); toast("Copied. Paste it in a message."); } catch (e) { if (e.name !== "AbortError") toast("Sharing did not work on this phone."); }
  }
  // Two taps to delete, on the same button, instead of a dialog.
  const removeBtn = (b, fn) => { b.onclick = () => { if (b.dataset.sure) fn(); else { b.dataset.sure = 1; b.textContent = "Tap again to delete"; setTimeout(() => { delete b.dataset.sure; b.textContent = "Delete"; }, 3500); } }; };

  // --- Choosing a place: search, own location or a tap on the map ------------------------------------
  let map = null, loading = null;
  const mapData = () => (loading = loading || new Promise((res, rej) => { if (window.CAMPUS) { res(window.CAMPUS); return; } const s = document.createElement("script"); s.src = "../tuktuk/campus-core.js"; s.onload = () => res(window.CAMPUS); s.onerror = () => { loading = null; rej(new Error("The map could not be loaded.")); }; document.head.append(s); }));
  async function openMap({ at = null, pins = [], choose = true }) {
    const box = document.getElementById("pick");
    let D; try { D = await mapData(); } catch (e) { toast(e.message); return null; }
    if (!map) {
      box.innerHTML = '<canvas aria-label="Campus map"></canvas><div class="pins"></div><div class="top"><input type="search" placeholder="Search a bhawan, college or place" aria-label="Search places" autocomplete="off"><ul class="rows" hidden></ul></div><div class="bot"><div data-t></div><div class="acts"><button class="btn" data-c>Close</button><button class="btn" data-me>Where I am</button><button class="btn main" data-ok>Use this</button></div></div>';
      box.hidden = false;
      map = window.TukTuk.createLightMap($("canvas", box), D);
    } else { box.hidden = false; dispatchEvent(new Event("resize")); }
    const geo = map.geo, T = $("[data-t]", box), input = $("input", box), list = $("ul", box), ok = $("[data-ok]", box), layer = $(".pins", box);
    let cur = null, on = true;
    const before = document.activeElement;
    const set = (x, z, name) => { const [lat, lng] = geo.toLL(x, z); cur = { x, z, lat, lng, name: name || geo.placeName(x, z) }; T.textContent = cur.name; ok.disabled = false; };
    $(".top", box).hidden = !choose; ok.hidden = !choose; input.value = ""; list.hidden = true; ok.disabled = true;
    T.textContent = choose ? "Tap the map where it is" : pins.some((p) => p.go) ? "Tap a shop to open it" : `${pins.length} on the map`;
    const show = pins.filter((p) => p.place).map((p) => { const [x, z] = geo.toXZ(p.place.lat, p.place.lng); return { x, z, old: p.old, go: p.go, name: p.name }; });
    layer.replaceChildren();
    const els = show.map((p) => { let d = document.createElement("div"); d.className = "pin" + (p.old ? " old" : ""); if (p.name) { d = document.createElement(p.go ? "button" : "div"); d.className = "pin named"; d.innerHTML = `<span>${esc(p.name)}</span>`; if (p.go) d.onclick = () => { $("[data-c]", box).click(); location.hash = p.go; }; } layer.append(d); return d; }), mine = document.createElement("div");
    mine.className = "pin"; mine.hidden = true; layer.append(mine);
    const put = (el, p) => { const s = p && map.project(p.x, p.z); el.hidden = !s; if (s) el.style.transform = `translate(${s[0]}px,${s[1]}px) rotate(-45deg)`; };
    (function loop() { if (!on) return; els.forEach((el, i) => put(el, show[i])); put(mine, cur); requestAnimationFrame(loop); })();
    if (at) { const [x, z] = geo.toXZ(at.lat, at.lng); set(x, z, at.name); map.focus({ x, z, dist: 900 }); } else map.focus(show[0] ? { ...show[0], dist: 1500 } : { x: -330, z: -250, dist: 2300 });
    return new Promise((res) => {
      const end = (v) => { on = false; box.hidden = true; removeEventListener("keydown", key); if (before && before.focus) before.focus(); res(v); };
      const key = (e) => { if (e.key === "Escape") end(null); };
      addEventListener("keydown", key);
      map.onTap((x, z) => { if (choose && on) set(x, z); });
      input.oninput = () => {
        const q = input.value.trim().toLowerCase().replace(/bhavan/g, "bhawan"), hit = q ? geo.places.filter((p) => p.name.toLowerCase().replace(/bhavan/g, "bhawan").includes(q)).slice(0, 8) : [];
        list.hidden = !hit.length;
        list.innerHTML = hit.map((p, i) => `<li><button class="row" data-i="${i}">${esc(p.name)}</button></li>`).join("");
        list.onclick = (e) => { const p = hit[(e.target.closest("[data-i]") || { dataset: {} }).dataset.i]; if (p) { set(p.x, p.z, p.name); map.focus({ x: p.x, z: p.z, dist: 700 }); list.hidden = true; input.blur(); } };
      };
      $("[data-me]", box).onclick = () => {
        if (!navigator.geolocation) { T.textContent = "This phone gives no location. Tap the map."; return; }
        T.textContent = "Finding you…";
        navigator.geolocation.getCurrentPosition((p) => { if (!on) return; const { latitude: a, longitude: o } = p.coords; if (!geo.inside(a, o)) { T.textContent = "You are outside Pantnagar. Tap the map."; return; } const [x, z] = geo.toXZ(a, o); if (choose) set(x, z); map.focus({ x, z, dist: 700 }); if (!choose) T.textContent = "You are here"; }, () => { T.textContent = "Location not available. Tap the map."; }, { enableHighAccuracy: true, timeout: 12000 });
      };
      $("[data-c]", box).onclick = () => end(null);
      ok.onclick = () => end(cur && { lat: +cur.lat.toFixed(6), lng: +cur.lng.toFixed(6), name: cur.name });
    });
  }
  const placeField = (p) => `<label>Where<button type="button" class="btn" data-where style="width:100%;justify-content:flex-start;margin-top:5px;min-height:52px">${esc(p ? p.name || "Chosen on the map" : "Choose on the map")}</button></label>`;
  const bindPlace = (state) => { $("[data-where]").onclick = async (e) => { const b = e.currentTarget, p = await openMap({ at: state.place }); if (p) { state.place = p; b.textContent = p.name; } }; };
  const onForm = (fn) => { $("form").onsubmit = (e) => { e.preventDefault(); const err = $(".err"), msg = fn(Object.fromEntries(new FormData(e.target))); if (msg) { err.textContent = msg; err.scrollIntoView({ block: "center" }); } }; };
  const exportBar = (list) => (db.all(list).length ? `<div class="acts noprint"><button class="btn" data-map>Show on the map</button><button class="btn" data-csv>Excel (CSV)</button>${list === "meals" || list === "dues" ? "" : '<button class="btn" data-geo>Map file (GeoJSON)</button>'}</div>` : "");
  const bindExport = (list, name, cols, old = () => false) => {
    const all = db.all(list), m = $("[data-map]"), c = $("[data-csv]"), g = $("[data-geo]");
    if (m) { m.hidden = !all.some((r) => r.place); m.onclick = () => openMap({ choose: false, pins: all.filter((r) => r.place).map((r) => ({ place: r.place, old: old(r) })) }); }
    if (c) c.onclick = () => download(name + ".csv", "text/csv", A.csv(db.all(list), cols));
    if (g) { g.hidden = !all.some((r) => r.place); g.onclick = () => download(name + ".geojson", "application/geo+json", A.geojson(db.all(list))); }
  };
  const PLACE_COLS = [["Place", (r) => r.place && r.place.name], ["Latitude", (r) => r.place && r.place.lat], ["Longitude", (r) => r.place && r.place.lng]];

  // --- Screens ---------------------------------------------------------------------------------------
  const S = {};
  document.body.insertAdjacentHTML("afterbegin", A.ART_DEFS + `<style>${Object.entries(A.BAND).map(([k, v]) => `.b-${k}{background-image:${v}}`).join("")}</style>`);
  // Home: big coloured tiles for what most people come for, everything else one tap away under "More".
  const icon = A.art, glyph = A.glyph;
  const TUK = "../tuktuk/#student";
  const appIcon = (k, t, href = "#" + k) => { const [c, i] = sec(k); return `<a class="app t-${c}" href="${href}" data-k="${k}"><i>${icon(i)}</i>${t}</a>`; };
  // One old design a day on the home screen, and all of them with their sources behind it.
  const oldCard = () => { const o = A.OLD[Math.floor(Date.now() / 864e5) % A.OLD.length]; return `<a class="old" href="#old"><i class="swatch b-${o.band}"></i><span><b>${o.name}</b><small>${o.tag}</small></span></a>`; };
  S.old = () => page("Old Kumaon", `<p>The borders in this app are not ours. People in these hills have drawn, carved and woven them for generations, and some are being forgotten.</p>${A.OLD.map((o) => `<section class="olds" id="old-${o.id}"><i class="swatch b-${o.band}"></i><h2>${o.name}</h2><p><b>${o.tag}.</b> ${o.text}</p><p class="dim">Where to see it: ${o.see}.<br>Read more: ${o.src.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${n}</a>`).join(", ")}</p></section>`).join("")}
    <h2>Museums that saved what was left</h2>${ul(A.MUSEUMS.map(([t, x, u]) => site([t, x, u])).join(""))}
    <div class="note">We drew these new, from descriptions and photos. No Kumaoni artisan has checked them yet. If something is wrong, or your family has an old piece, <a href="mailto:teerthasrirathodbanoth@gmail.com?subject=Old%20Kumaon%20in%20the%20Pantnagar%20app">please tell us</a>. Designs that belong to worship are left out on purpose.</div>`);
  S.sun = () => page("Pantnagar", `<div class="sunpic" role="img" aria-label="The campus roads as a rising sun, with the statue of Pant ji in the middle"><img src="sun.webp" alt="">${A.pantji()}</div><h2 style="margin-top:8px">Our campus is a rising sun</h2><p>The sun on the home screen is a real map. Two half-circle roads share almost the same centre, near Convocation Ground, and five straight roads run between them like rays. South of the flat side, the farm begins.</p><p>In the middle sits Govind Ballabh Pant, as in the statue in front of the College of Basic Sciences and Humanities. The university carries his name.</p><p class="dim">Drawn from the map of <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors</a>, turned a little so that its base is flat. The colours and the fields are not from the map. On the <a href="#sky">weather screen</a> you look south over the same roads. Buildings come from the 3D campus and are drawn half as tall again; the shadows point where the real sun or moon puts them. Trees, windows and clouds are only drawn, and the sky is squeezed so that the sun stays in the picture. This poster was made by Teertha Sri Rathod, drawn with AI. Wikipedia calls this the "rising sun" plan; we have not yet checked who designed it. If you know, please tell us.</p><a class="btn main" href="#campus">See the campus in 3D</a><a class="btn" href="#next">Make your own poster</a>`);
  const POSTER = `mailto:teerthasrirathodbanoth@gmail.com?subject=${encodeURIComponent("My poster for the Pantnagar Campus app")}&body=${encodeURIComponent("My name, as it should appear under the poster:\nMy batch and college:\nWhat the poster shows:\n\nI made this poster myself and the app may show it with my name.\n\n(Attach your poster to this email.)")}`;
  A.skyScreen({ S });
  S.next = () => page("Coming next", `<h2 style="margin-top:8px">Your ideas will be brought to life</h2><p>Make your own poster of Pantnagar. If it is chosen, everybody sees it when they open the app, with your name under it.</p><div class="sunpic" role="img" aria-label="The campus roads as a rising sun, with the statue of Pant ji in the middle"><img src="sun.webp" alt="">${A.pantji()}</div><p class="dim" style="text-align:center">This poster was made by Teertha Sri Rathod.<br>The next one could say your name.</p><ul class="dots"><li>Draw it, paint it, photograph it or make it on a computer.</li><li>Upright, like a phone screen. Leave the top calm for the greeting.</li><li>Your own work only: no copied pictures, no logos.</li></ul><a class="btn main" href="${POSTER}">Submit your poster</a><button class="btn" data-invite>Ask your friends</button><p class="dim">This opens your email. Attach the poster and send it. We read every one.</p>`) || ($("[data-invite]").onclick = invite);
  S.home = () => {
    const now = new Date(), next = EX ? A.myExams(EX.rows, myCodes()).find((r) => r[2] >= today()) : null, n = next && A.daysTo(today(), next[2]);
    const alt = A.sun(+now).alt, me = A.cloud.profile || getMe(), name = me && me.name ? me.name.trim().split(/\s+/)[0].slice(0, 16) : "", still = S.home.seen; S.home.seen = true;
    const who = name || "Pantnagar", mood = A.mood(alt);
    const driver = me && me.year === "Driver", inn = A.cloud.session && !driver, tile = (k, t, href) => appIcon(k, t, href);
    app.innerHTML = `<header class="hm"><a class="hme" href="#me" aria-label="My account">${A.face(name || "P", "t", me && me.icon)}${inn && me && !me.icon ? `<i>${A.UI.plus}</i>` : ""}</a><h1 tabindex="-1"><span>${A.hello(now.getHours())}</span><b>${esc(who)}</b></h1><nav>${inn ? `<a class="ib" href="#chats" aria-label="Messages">${A.UI.chat}<span class="count" data-unread2 hidden></span></a>` : ""}<a class="ib" href="#news" aria-label="Notices">${glyph("bell")}</a></nav></header>
      <a class="ask-any" href="#find">${glyph("seek")}<span>Search everything</span></a>
      <section class="sky sunny ${mood}" style="--sky:${A.skyColours(alt).join()}">${A.sunrise(alt, still)}<i class="orb" aria-hidden="true" hidden></i><i class="wxfog"></i><i class="rain" hidden></i><a class="skytap" href="#sky" tabindex="-1" aria-hidden="true"></a><a class="wxl" href="#sky"><b data-wx>Weather</b><span>${now.toLocaleDateString("en-IN", { weekday: "long", day: "numeric", month: "long" })}</span></a><p class="by">Poster by Teertha Sri Rathod. <a href="#next">Make yours</a></p></section>
      ${driver ? '<a class="btn main wide" href="#driver">ड्यूटी चालू करें / Go on duty</a>' : ""}
      ${next ? `<a class="next" href="#learn/${encodeURIComponent(next[0])}"><span class="num">${n || "!"}</span><span><b>${n ? (n === 1 ? "day to your exam" : "days to your exam") : "Exam today"}</b><small>${esc(next[1])}</small></span></a>` : ""}
      <nav class="apps" aria-label="Sections">${EX ? tile("exams", "Exams") : ""}${web ? tile("tuk", "Tuk-tuk", TUK) : tile("learn", "Study")}${tile("fees", "Fees")}${tile("hostels", "Hostels")}${tile("gym", "Gym")}${tile("colleges", "Colleges")}${tile("asks", "Ask")}${tile("help", "Help")}</nav>
      <div data-survey></div><div data-push></div><div data-asks></div>
      <div data-fresh></div><div data-wants></div>
      <div data-talk></div><div data-people></div><div data-put></div>
      ${driver ? "" : `<div class="duos">${A.gymCard()}${A.cloud.session ? A.seniorStrip() : ""}</div>`}
      <a class="film" href="#campus"><b>Campus in 3D</b><small>Fly over Pantnagar</small></a>
      ${oldCard()}
      <div data-count></div>
      <div class="acts"><button class="btn" data-invite>Invite friends</button>${A.cloud.session ? '<a class="btn" href="#feedback">Feedback</a>' : ""}<a class="btn" href="#more">Everything else</a></div>
      <p class="foot">Made by students. Not an official university service. The sun is drawn from the campus roads, © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap contributors</a>. <a href="mailto:teerthasrirathodbanoth@gmail.com?subject=Pantnagar%20Campus%20app%3A%20my%20idea">Suggest an idea</a></p>`;
    A.badge($("[data-unread2]")); if (inn) A.cloud.cardSweep(); if (inn) A.groupAsks($("[data-asks]")).then(() => A.teamHome($("[data-asks]")));
    A.homeWeather(); A.shutters(); setTimeout(() => { if (location.hash === "#home" || !location.hash) { A.whatsNew(); A.askBought(); A.askId(); } }, 1400);
    A.surveyCard($("[data-survey]")); A.homeGroups($("[data-people]")); A.talkCard($("[data-talk]")); A.countLine($("[data-count]")); A.pushCard($("[data-push]")); A.fresh($("[data-fresh]")); A.wantRows($("[data-wants]")); putCard($("[data-put]")); $("[data-invite]").onclick = invite;
  };
  // One box that looks through screens, official links, phone numbers, courses and the market.
  S.find = (_, query) => {
    const V = window.CAMPUS_SERVICES, all = [...A.SCREENS, ...A.hostelIndex(), ...A.collegeIndex(),...A.serviceIndex(V)], out = (h) => /^https?:/.test(h);
    const row = (x) => { const [c, i] = sec(x.k); return `<li><a class="hit" href="${esc(x.h)}"${out(x.h) ? ' target="_blank" rel="noopener"' : ""}><span class="found t-${c}">${icon(i)}</span><span><b>${esc(x.t)}</b><small>${esc(x.s)}</small></span>${out(x.h) ? '<span class="go" aria-hidden="true">↗</span>' : ""}</a></li>`; };
    app.innerHTML = `<h1 class="finder" tabindex="-1"><input type="search" data-q aria-label="Search the whole app" placeholder="What do you need?" autocomplete="off" enterkeyhint="search" value="${esc(query && query.get("q") || "")}"></h1><div data-found aria-live="polite"></div><div data-fits></div>`;
    const q = $("[data-q]"), box = $("[data-found]");
    const draw = () => {
      const v = q.value.trim(), hit = A.find(all, v), ex = v.length > 1 && EX ? A.findExams(EX.rows, v).slice(0, 4).map((r) => ({ t: r[1], s: `${r[0]}, exam ${dayName(r[2])}`, h: "#learn/" + encodeURIComponent(r[0]), k: "exams" })) : [];
      const l = [...hit.slice(0, ex.length ? 5 : 8), ...ex];
      box.innerHTML = !v ? `<h2>People look for</h2>${ul(["#exams", TUK, "#help", "#fees", "#market", "#papers"].map((h) => row(A.SCREENS.find((x) => x.h === h))).join(""))}` : l.length ? ul(l.map(row).join("")) : A.sellInstead(v, "Nothing in the app for that") + '<a class="btn" href="#market">See the market</a>';
      showFits(v);
    };
    q.oninput = draw; draw();
    if (matchMedia("(pointer: fine)").matches || go.tapped) q.focus();
  };
  S.more = () => {
    const open = db.all("reports").filter((r) => !r.done).length, pill = (h, t) => `<a class="btn big" href="${h}">${t}</a>`;
    page("Everything else", `<h2>From the university</h2><div class="pills">${pill("#papers", "Certificates and forms")}${pill("#study", "Registration and notices")}${pill("#library", "Library")}${pill("#fees", "Fees")}${pill("#help", "Phone numbers")}${pill("#safety", "Safety")}</div>
      <h2>Tools to try</h2><p class="dim">What you enter stays on this phone.</p><div class="pills">${pill("#report", "Report a problem" + (open ? ` (${open})` : ""))}${pill("#trees", "Tree tags")}${pill("#food", "Food waste")}${pill("#water", "Water reuse")}${pill("#bikes", "Bicycles")}</div>
      <h2>About</h2><div class="pills">${pill("#old", "Old Kumaon")}${pill("#about", "What is real")}${pill("../privacy.html", "Privacy")}${pill("../terms.html", "Terms")}${pill("#backup", "Backup")}<button class="btn big" data-big></button></div>`);
    const big = $("[data-big]"), on = () => { try { return localStorage.getItem("pantnagar-big") === "1"; } catch { return false; } }, say = () => { big.textContent = on() ? "Normal text size" : "Bigger text"; };
    say(); big.onclick = () => { try { if (on()) localStorage.removeItem("pantnagar-big"); else localStorage.setItem("pantnagar-big", "1"); } catch { return; } window.fitPhone(); say(); };
  };

  // --- Student services: the university's own pages, opened outside the app (services.js) -----------------
  const SV = window.CAMPUS_SERVICES, EX = window.CAMPUS_EXAMS;
  const OUT = '<div class="note">These open the university\'s own sites. This app never asks for your student ID, password or card. If a page looks different or a link is dead, start from <a href="https://gbpuat.ac.in/" target="_blank" rel="noopener">gbpuat.ac.in</a>.</div>';
  const site = ([t, s, u]) => `<li><a href="${esc(u)}" target="_blank" rel="noopener"><span><b>${esc(t)}</b><small>${esc(s)}</small></span><span class="go" aria-hidden="true">↗</span></a></li>`;
  const showTel = (n) => (n.length < 5 ? n : n.startsWith("+91") ? n.slice(3, 8) + " " + n.slice(8) : n.startsWith("1800") ? "1800-180-5522" : n.startsWith("05944") ? "05944-" + n.slice(5) : n.slice(0, 5) + " " + n.slice(5));
  const tel = ([t, s, n]) => `<li><a href="tel:${esc(n)}"><span><b>${esc(t)}</b>${s ? `<small>${esc(s)}</small>` : ""}</span><span class="tag g">${esc(showTel(n))}</span></a></li>`;
  const ul = (html) => `<ul class="rows">${html}</ul>`;
  const checked = `<p class="dim">Links and numbers checked on ${SV.checked}.</p>`;
  S.fees = () => page("Fees and receipts", `${OUT}<a class="btn main" href="${SV.fees.pay}" target="_blank" rel="noopener">Open the fee page ↗</a>
    <p>Have your student ID ready. The page lists the programmes that can pay today, with last dates. Check your card's payment limit first.</p>
    <p><b>B.Tech:</b> the university's Student Corner says this link is not for B.Tech students, yet the payment page gives a College of Technology helpline. Call that number before paying.</p>
    <h2>Your receipt</h2><p>Go on until the page says the payment was successful, then press <b>Print Receipt</b> and save it as a PDF. Note the transaction number too.</p><p><a href="${SV.fees.steps}" target="_blank" rel="noopener">See the six steps in pictures (PDF)</a></p>
    <h2>Money gone but no receipt?</h2><p>Do not pay again yet. Email your student ID and a screenshot of the bank entry. The university says it normally takes 24 to 48 hours.</p>
    ${ul(SV.fees.help.map(([c, , m]) => `<li><a href="mailto:${m}?subject=${encodeURIComponent("Fee paid but no receipt")}&body=${encodeURIComponent("Student ID: \nName: \nProgramme and semester: \nAmount and date: \nTransaction number: \n\nThe amount was deducted but the fee receipt was not generated. The bank screenshot is attached.")}"><span><b>Email: ${c}</b><small>${m}</small></span><span class="go" aria-hidden="true">›</span></a></li>`).join(""))}
    <h2>Fee helpline</h2>${ul(SV.fees.help.map(([c, n]) => tel([c, "9:30 am to 5:30 pm", n])).join(""))}<h2>More</h2>${ul(SV.fees.more.map(site).join(""))}${checked}`);
  S.papers = () => page("Certificates and forms", `${OUT}${ul(SV.papers.map(site).join(""))}<p class="dim">Check every detail before you submit a document request. The university does not allow changes once it is verified.</p>${checked}`);
  S.study = () => page("Registration and notices", `${OUT}${ul(SV.study.map(site).join(""))}${checked}`);
  S.library = () => page("Library", `${OUT}${ul(SV.library.map(site).join("") + tel(["Call the library", "", "05944233557"]))}${checked}`);
  // --- Hostels: who to call -------------------------------------------------------------------------------------
  S.hostels = () => { page("Hostels", `<input type="search" data-q aria-label="Search hostels" placeholder="Tagore, Gandhi, a warden" autocomplete="off"><div data-box></div>`); const draw = () => { const v = $("[data-q]").value.trim(), l = v ? A.find(A.hostelIndex(), v, 30) : A.hostelIndex(); $("[data-box]").innerHTML = l.length ? ul(l.map((x) => link(x.h, x.t, x.s)).join("")) : "<p>No hostel by that name.</p>"; }; $("[data-q]").oninput = draw; draw(); };
  S["hostels/id"] = (id) => {
    const h = A.hostel(id); if (!h) { S.hostels(); return; }
    const c = A.OFFICERS[h.chief] || ["", ""], person = (job, name, sub, phone, mail) => `<section class="officer"><small>${job}</small><b>${esc(name)}</b>${sub ? `<span>${esc(sub)}</span>` : ""}<div>${phone ? `<a class="btn main" href="tel:${phone}">Call</a>` : ""}${mail ? `<a class="btn" href="mailto:${esc(mail)}">Email</a>` : ""}</div></section>`;
    page(h.name, `<p class="dim">${h.who ? h.who + "' hostel, " : ""}${h.beds} places</p>${A.cloud.session ? `<a class="btn main wide" href="#groups/hostel-${h.id}">Hostel group</a>` : ""}${person("Warden", h.warden, showTel(h.phone), h.phone, h.mail)}${person("Chief warden", c[0] || h.chief, h.chief + (c[1] ? ", " + showTel(c[1]) : ""), c[1])}${h.differs ? '<div class="note">The university\'s own two lists give different wardens or numbers here. This is the one from the Dean Student Welfare. If nobody answers, call the chief warden.</div>' : ""}<p class="dim">From <a href="${A.HOSTEL_SOURCE}" target="_blank" rel="noopener">the university's page</a>, read on 24 December 2026.</p>${A.demoHostel()}`, "#hostels");
  };
  S.help = () => page("Phone numbers and help", `<h2 style="margin-top:8px">Urgent</h2>${ul(SV.urgent.map(tel).join(""))}<h2>University offices</h2>${ul(SV.phones.map(tel).join(""))}<h2>More</h2>${ul(SV.help.map(site).join(""))}${checked}`);

  // Exams: chosen course codes are kept on this phone.
  const EXKEY = "pantnagar-app:v1:my-exams";
  const myCodes = () => { try { const v = JSON.parse(storage.getItem(EXKEY)); return Array.isArray(v) ? v.filter((c) => typeof c === "string").slice(0, 40) : []; } catch { return []; } };
  const dayName = (d) => new Date(d + "T12:00:00").toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
  function nextExam() { const n = A.myExams(EX.rows, myCodes()).find((r) => r[2] >= today()); return n ? "Next " + dayName(n[2]) : ""; }
  S.exams = () => {
    page("Exam dates", `<div class="note">Final exams, ${esc(EX.title)}. Copied from the university's PDF on ${SV.checked}. <b>Rooms are not shown here:</b> open the PDF and search for your student ID. Check notices again the day before.</div>
      <div class="acts"><a class="btn" href="${esc(EX.source)}" target="_blank" rel="noopener">Official PDF ↗</a><a class="btn" href="https://gbpuat.ac.in/student_corner/index.html" target="_blank" rel="noopener">Notices ↗</a></div>
      <label>Course code or name<input type="search" data-q placeholder="TME322 or Machines" autocomplete="off" autocapitalize="characters"></label><div data-found></div><h2>My exams</h2><div data-mine></div><button class="btn" data-cal hidden>Remind me the evening before</button><a class="btn main" href="#learn">Study for these</a>`);
    const line = (r, on) => `<li><div class="row"><span><b>${esc(r[0])}</b><small>${esc(r[1])}</small><small><b>${dayName(r[2])}, ${esc(EX.times[r[3]].replace(/^0/, "").replace("12:00 NOON", "12 noon").replace(/:00/g, ""))}</b></small></span><button class="btn${on ? " stop" : ""}" data-code="${esc(r[0])}">${on ? "Remove" : "Add"}</button></div></li>`;
    const q = $("[data-q]"), draw = () => {
      const mine = myCodes(), hit = A.findExams(EX.rows, q.value), my = A.myExams(EX.rows, mine);
      $("[data-found]").innerHTML = hit.length ? ul(hit.map((r) => line(r, mine.includes(r[0]))).join("")) : q.value.trim().length > 1 ? '<p class="dim">Not found. Try only the letters and numbers of the code, or look in the PDF.</p>' : "";
      $("[data-mine]").innerHTML = my.length ? ul(my.map((r) => line(r, true)).join("")) : '<p class="dim">Search for a course above and press Add.</p>';
      $("[data-cal]").hidden = !my.some((r) => r[2] > today());
    };
    const cal = $("[data-cal]"), ahead = () => A.myExams(EX.rows, myCodes()).filter((r) => r[2] > today());
    cal.onclick = () => { download("my-exams.ics", "text/calendar", A.examCalendar(ahead(), Date.now())); toast("Open the file and add it to your calendar. It rings at 7:30 the evening before."); };
    q.oninput = draw;
    app.onclick = (e) => { const b = e.target.closest("[data-code]"); if (!b) return; const c = b.dataset.code, m = myCodes(); try { storage.setItem(EXKEY, JSON.stringify(m.includes(c) ? m.filter((x) => x !== c) : [...m, c])); } catch { toast("Could not save on this phone."); } draw(); };
    draw();
  };

  // The club's own site opens in the browser, outside the app.
  const clubCard = () => `<a class="club" href="https://gene-rider-club.github.io/" target="_blank" rel="noopener"><img src="club.jpg" alt="" width="800" height="420" loading="lazy"><span><b>Gene Rider Club</b><small>B.Tech Biotechnology: curriculum, labs, GATE 2027 studio</small></span><span class="go" aria-hidden="true">↗</span></a>`;
  S.campus = () => {
    const url = new URL("../", location.href.split("#")[0]).href;
    page("Campus in 3D", `<video class="clip" src="campus.mp4" poster="campus.jpg" autoplay muted loop playsinline></video>
      ${ul([["Fly", "One finger moves, two fingers turn and zoom"], ["Walk", "Tap Street view, then a road"], ["Try an idea", "Place lights, trees or solar and see the cost"]].map(([a, b]) => `<li><div class="row"><span><b>${a}</b><small>${b}</small></span></div></li>`).join(""))}
      <button class="btn main" data-send>Send the link to my laptop</button><p class="dim">It is made for a big screen. On a phone it is slower and uses about 3 MB.</p><a class="btn" href="../">Open on this phone</a>`);
    $("[data-send]").onclick = () => share("Pantnagar in 3D", "Pantnagar campus in 3D, open on a laptop: " + url);
  };

  // --- Campus market (model in market.js) -------------------------------------------------------------------
  const MKT = '<div class="note"><b>Preview.</b> Your offer stays on this phone. Others see it when you send them its link.</div>';
  const offerCard = (o, href, full) => `<${full ? "div" : `a href="${href}"`} class="offer ${o.kind}${o.open ? "" : " off"}${full ? " full" : ""}"><div class="pic2">${o.photo ? `<img src="${o.photo}" alt="">` : icon(o.kind)}</div><b>${esc(o.title)}</b><strong>${o.open ? A.priceText(o) : A.OFFER[o.kind][2]}</strong><small>${full ? A.OFFER[o.kind][0] + " · " : ""}${esc(o.by)}</small></${full ? "div" : "a"}>`;
  const kindBar = (on, any) => `<div class="kinds" role="group" aria-label="Kind of offer">${Object.entries(A.OFFER).map(([k, v]) => `<button type="button" class="${k}" data-kind="${k}"${any && !on ? "" : ` aria-pressed="${on === k}"`}>${icon(k)}<b>${v[0]}</b><small>${v[1]}</small></button>`).join("")}</div>`;
  // A search that finds nothing is often a seller. Lead to selling, with the words already filled in. (Ask is kept on this phone only.)
  A.sellInstead = (q, title = "Nobody is selling this yet") => { const t = A.sellTitle(q); return `<div class="card"><b>${title}</b><p>Do you have it, or can you do it? Everyone on campus will see it.</p><a class="btn main" href="#market/new?t=${encodeURIComponent(t)}">Sell “${esc(A.text(t, 40))}”</a>${A.cloud.on ? `<p>Or do you need it?</p><a class="btn" href="#wanted/new?t=${encodeURIComponent(A.wantTitle(q))}">Ask for it</a>` : ""}</div>`; };
  const showFits = async (ask) => {
    const box = $("[data-fits]"); if (!box) return;
    const run = (box.run = (box.run || 0) + 1); let l = [];
    if (A.askWords(ask).size) try { l = example ? A.fitOffers(A.OFFER_EXAMPLES.map((o) => A.clean("offers", o)), ask) : await A.cloudFit(ask); } catch { /* no internet: the ask works without it */ }
    if (box.isConnected && box.run === run) box.innerHTML = l.length ? `<h2>In the campus market</h2><div class="offers">${l.map((o) => offerCard(o, "#market/" + o.id)).join("")}</div>` : "";
  };
  S.market = () => {
    const st = S.market.st || (S.market.st = { kind: "", q: "" }), all = db.all("offers");
    page("Campus market", `${MKT}<a class="btn main" href="#market/new">Sell something</a>${kindBar(st.kind, true)}<input type="search" data-q placeholder="Search" aria-label="Search offers" value="${esc(st.q)}" autocomplete="off"><div data-list></div>`);
    const draw = () => { const none = !A.findOffers([...all, ...A.OFFER_EXAMPLES.map((o) => A.clean("offers", o))], st.kind, st.q).length, mine = A.findOffers(all, st.kind, st.q), ex = A.findOffers(A.OFFER_EXAMPLES.map((o) => A.clean("offers", o)), st.kind, st.q); $("[data-list]").innerHTML = none && st.q.trim() ? A.sellInstead(st.q) : `${mine.length ? `<h2>On this phone</h2><div class="offers">${mine.map((o) => offerCard(o, "#market/" + o.id)).join("")}</div>` : ""}<h2>Examples</h2><p class="dim">Made up, to show how it looks.</p><div class="offers">${ex.map((o) => offerCard(o, "#market/" + o.id)).join("") || '<p class="dim">None match.</p>'}</div>`; };
    $("[data-q]").oninput = (e) => { st.q = e.target.value; draw(); };
    for (const b of app.querySelectorAll("[data-kind]")) b.onclick = () => { st.kind = st.kind === b.dataset.kind ? "" : b.dataset.kind; S.market(); };
    draw();
  };
  const shrink = async (file) => { const im = await createImageBitmap(file), k = Math.min(1, 640 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = im.width * k; c.height = im.height * k; c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); return c.toDataURL("image/jpeg", 0.72); };
  S["market/new"] = (_, q) => {
    const old = q && q.get("e") ? db.get("offers", q.get("e")) : null, me = getMe(), st = { kind: old ? old.kind : "skill", photo: old ? old.photo : "" };
    page(old ? "Change offer" : "Offer something", `${kindBar(st.kind)}<form><label>What is it?<input name="title" maxlength="80" required autocomplete="off" placeholder="3D printing, a drafter, guitar lessons" value="${esc(old ? old.title : "")}"></label><label>Price in rupees <small>(0 = free, empty = ask me)</small><input name="price" type="number" inputmode="decimal" min="0" value="${old && old.price != null ? old.price : ""}"></label><label>Price for<select name="unit">${opts(Object.entries(A.UNITS).map(([k, v]) => [k, v || "all of it"]), old ? old.unit : "all")}</select></label><label>Photo <small>(optional)</small><input type="file" accept="image/*" data-photo></label><div data-prev></div><label>More about it<textarea name="note" maxlength="400">${esc(old ? old.note : "")}</textarea></label><label>Where to meet<input name="place" maxlength="60" autocomplete="off" value="${esc(old ? old.place : "")}"></label><label>Your name<input name="by" maxlength="60" required autocomplete="off" value="${esc(old ? old.by : me ? me.name : "")}"></label><p class="err" role="alert"></p><button class="btn main">Save offer</button></form>`, "#market");
    const prev = () => { $("[data-prev]").innerHTML = st.photo ? `<img src="${st.photo}" alt="Your photo" style="width:100%;border-radius:20px;margin-top:10px">` : ""; }; prev();
    for (const b of app.querySelectorAll("[data-kind]")) b.onclick = () => { st.kind = b.dataset.kind; for (const x of app.querySelectorAll("[data-kind]")) x.setAttribute("aria-pressed", x === b); };
    $("[data-photo]").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { st.photo = await shrink(f); prev(); } catch { toast("That picture could not be read."); } };
    onForm((v) => { if (!A.text(v.title) || !A.text(v.by)) return "Write what it is, and your name."; if (A.hasPhone([v.title, v.note, v.place, v.by].join(" | "))) return "Take the phone number out. A link can travel to anyone."; const o = { ...(old || { id: A.newId("M"), at: Date.now(), open: true }), ...v, kind: st.kind, photo: st.photo }; if (save("offers", o)) location.hash = "#market/" + o.id; return ""; });
  };
  const PAY = '<p class="dim">See it and agree on the price first. Pay each other directly: this app takes no money.</p>';
  S["market/id"] = (id) => {
    const ex = A.OFFER_EXAMPLES.find((o) => o.id === id), o = ex ? A.clean("offers", ex) : db.get("offers", id);
    if (!o) { S.market(); return; }
    page(A.OFFER[o.kind][0], `${offerCard(o, "", true)}${o.note ? `<p>${esc(o.note)}</p>` : ""}${o.place ? `<p><b>Meet at:</b> ${esc(o.place)}</p>` : ""}${ex ? '<div class="note">This is an example. Nobody is really offering it.</div><a class="btn main" href="#market/new">Offer something like this</a>' : `<button class="btn main" data-send>Send to WhatsApp or a group</button><div class="acts"><button class="btn" data-open>${o.open ? A.OFFER[o.kind][2] : "Offer it again"}</button><a class="btn" href="#market/new?e=${o.id}">Change</a><button class="btn stop" data-del>Delete</button></div><p class="dim">The photo is not in the link. Add it in the chat.</p>`}${PAY}`, "#market");
    if (ex) return;
    $("[data-send]").onclick = () => share(o.title, `${o.title}, ${A.priceText(o)}. ${o.by}, on Pantnagar Campus market\n${location.href.split("#")[0]}${A.offerHash(o)}`);
    $("[data-open]").onclick = () => { save("offers", { ...o, open: !o.open }); S["market/id"](id); };
    removeBtn($("[data-del]"), () => { db.remove("offers", id); location.hash = "#market"; });
  };
  S["market/open"] = (_, q) => {
    const o = A.readOffer(q);
    if (!o || A.hasPhone([o.title, o.note, o.place, o.by].join(" | "))) { page("Campus market", '<p>This link is broken or cut off. Ask for it again.</p><a class="btn main" href="#market">Open the market</a>', "#market"); return; }
    page(A.OFFER[o.kind][0], `${offerCard(o, "", true)}${o.note ? `<p>${esc(o.note)}</p>` : ""}${o.place ? `<p><b>Meet at:</b> ${esc(o.place)}</p>` : ""}<div class="note"><b>Want it?</b> Answer in the chat where you got this link. The app has not checked who wrote it.</div>${PAY}<a class="btn" href="#market">See the market</a>`, "#market");
  };

  // --- Study for exams (model in study.js) -------------------------------------------------------------------
  const HUES = ["#17703c", "#1d5fc4", "#a04a06", "#7b3fa0", "#0b7a75", "#b3261e"];
  const examOf = (code) => EX.rows.find((r) => r[0] === code), outlineOf = (code) => (A.GUIDES[code] ? ((o) => A.clean("outlines", { ...o, code, units: A.GUIDES[code].units }))(db.all("outlines").find((o) => o.code === code) || { id: "official-outline", done: [] }) : null) || db.all("outlines").find((o) => o.code === code) || (A.OUTLINES[code] ? A.clean("outlines", { id: "official-outline", code, units: A.OUTLINES[code], done: [] }) : null);
  const cardsOf = (code) => [...db.all("cards").filter((c) => c.code === code), ...A.decksFor(code).flatMap((d) => d.cards), ...A.guideCards(code)];
  const left = (d) => { const n = A.daysTo(today(), d); return n < 0 ? "Done" : n === 0 ? "Today" : n === 1 ? "Tomorrow" : n + " days"; };
  const STARTER = "Written from the published outline. No teacher has checked these questions yet.", OFFICIAL = 'From the university\'s <a href="https://www.gbpuat.ac.in/colleges/COT/D9/11.10.2022_BTech_Curriculum.pdf" target="_blank" rel="noopener">B.Tech Mechanical curriculum, 2022 batch</a>. Ask your teacher if yours has changed.';
  S.learn = () => {
    const my = A.myExams(EX.rows, myCodes()).filter((r) => r[2] >= today()), marks = db.all("marks");
    page("Study for exams", `${A.planCard()}${my.length ? ul(my.map((r) => { const o = outlineOf(r[0]), p = o && A.pace(o, today(), r[2]), n = A.dueCards(cardsOf(r[0]), marks, today()).length; return link("#learn/" + encodeURIComponent(r[0]), r[1], [p ? (p.left ? `${p.left} of ${p.all} topics left` : "All topics done") : "No outline yet", n && `${n} cards`].filter(Boolean).join(" · "), left(r[2]), A.daysTo(today(), r[2]) < 3 ? "w" : ""); }).join("")) : '<p>Choose your exams first. Then each one shows its topics, cards and days left.</p>'}
      <a class="btn${my.length ? "" : " main"}" href="#exams">${my.length ? "Change my exams" : "Choose my exams"}</a>
      ${A.classList() ? `<h2>My class</h2>${ul(A.classList())}` : ""}${clubCard()}<h2>Courses ready to study</h2><p class="dim">Outlines the university has published. Is yours missing? Add it once and send it to your class.</p>${ul(Object.keys(A.OUTLINES).map((c) => [c, examOf(c)]).filter(([, x]) => x[2] >= today()).sort((a, b) => (a[1][2] < b[1][2] ? -1 : 1)).map(([c, x]) => link("#learn/" + c, x[1], `${c} · ${dayName(x[2])}${A.decksFor(c).length ? " · with questions" : ""}`)).join(""))}`);
  };
  S["learn/id"] = (raw) => {
    const code = decodeURIComponent(raw), ex = examOf(code);
    if (!ex) { S.learn(); return; }
    if (A.GUIDES[code]) { A.guideHome(code); return; }
    const o = outlineOf(code), cards = cardsOf(code), due = A.dueCards(cards, db.all("marks"), today()).length, p = o && A.pace(o, today(), ex[2]), to = encodeURIComponent(code);
    page(ex[1], `<p class="dim">${esc(code)} · ${dayName(ex[2])}, ${ex[3] === 1 ? "morning" : "afternoon"}</p>
      <div class="card"><div class="big">${left(ex[2])}</div>${p ? `<p>${!p.left ? "All topics done. Revise with the cards." : p.perDay ? `${p.left} topics left. <b>${p.perDay} a day</b>${p.days > 1 ? " leaves the last day free to revise" : ""}.` : `${p.left} topics left.`}</p>` : ""}</div>
      ${cards.length ? `<a class="btn main" href="#learn/cards?c=${to}">${due ? `Flashcards · ${due} for today` : "Flashcards · done for today"}</a>` : ""}
      ${A.badOutline(o) ? `<div class="note"><b>This outline has page headings mixed in.</b> <a href="#learn/edit?c=${to}">Clean it up</a></div>` : o ? `<h2>Mind map</h2><button class="mm" data-mm aria-label="Open the mind map">${A.mindMap(ex[1], o.units, o.done, true).svg}<b>Open the full map</b></button>` : ""}
      <h2>Topics</h2>${o ? `<div class="card" style="padding:6px 14px">${o.units.map((u, i) => { const n = u.topics.filter((t) => o.done.includes(t)).length; return `<details data-u="${i}" style="--c:${HUES[i % 6]}"${(S.learnOpen || (S.learnOpen = new Set([code + 0]))).has(code + i) ? " open" : ""}><summary class="unit"><i></i><span>${esc(u.name)}</span><small class="tag${n === u.topics.length ? " g" : ""}">${n}/${u.topics.length}</small></summary><ul class="kids">${u.topics.map((t, j) => `<li><button data-t="${i},${j}" aria-pressed="${o.done.includes(t)}">${esc(t)}</button></li>`).join("")}</ul></details>`; }).join("")}</div><p class="dim">Tap a topic to test yourself on it.</p>
      <div class="acts"><button class="btn" data-share>Send outline to class</button><a class="btn" href="#learn/edit?c=${to}">Change outline</a></div>${o.id === "official-outline" ? `<p class="dim">${OFFICIAL}</p>` : ""}` : `<p>No outline yet. Add the PDF or a photo of it once, then send it to your whole class.</p><a class="btn${cards.length ? "" : " main"}" href="#learn/edit?c=${to}">Add the course outline</a>`}
      <h2>My cards</h2><p class="dim">${db.all("cards").filter((c) => c.code === code).length || "None"} written by you.${A.decksFor(code).length ? " " + STARTER : ""}</p><a class="btn" href="#learn/card?c=${to}">Write a card</a>`, "#learn");
    for (const d of app.querySelectorAll("details")) d.ontoggle = () => S.learnOpen[d.open ? "add" : "delete"](code + d.dataset.u);
    for (const b of app.querySelectorAll("[data-t]")) b.onclick = () => { location.hash = `#learn/topic?c=${to}&t=${b.dataset.t}`; };
    const mm = $("[data-mm]"); if (mm) mm.onclick = () => openMindMap(ex[1], o, (t) => { location.hash = `#learn/topic?c=${to}&t=${t}`; });
    const s = $("[data-share]"); if (s) s.onclick = () => share(`${ex[1]} outline`, `${ex[1]} (${code}): course outline for Pantnagar Campus\n${location.href.split("#")[0]}${A.outlineHash(o)}`);
  };
  // A topic is done when four questions about it can be answered without notes: the same four for every course.
  S["learn/topic"] = (_, q) => {
    const code = q.get("c"), o = examOf(code) && outlineOf(code), [i, j] = String(q.get("t")).split(","), t = o && o.units[i] && o.units[i].topics[j], back = "#learn/" + encodeURIComponent(code);
    if (!t) { S.learn(); return; }
    const was = o.done.includes(t), ok = new Set(was ? A.PROBES.map((p, k) => k) : []);
    page(t, `<p>Close your notes. Tick only what you can do.</p><ul class="rows">${A.PROBES.map(([h, x], k) => `<li><button class="row" data-k="${k}" aria-pressed="${was}"><span><b>${h}</b><small>${x}</small></span><span class="tick" aria-hidden="true"></span></button></li>`).join("")}</ul><button class="btn main" data-ok></button><div class="acts"><a class="btn" href="#learn/card?c=${encodeURIComponent(code)}">Write a card on what I missed</a></div>`, back);
    const b = $("[data-ok]"), draw = () => { const all = ok.size === A.PROBES.length; b.textContent = all ? "I know this topic" : "Not yet. Back to the notes"; b.style.background = all ? "" : "var(--card)"; b.style.color = all ? "" : "var(--ink)"; b.style.borderColor = all ? "" : "var(--line)"; };
    for (const k of app.querySelectorAll("[data-k]")) k.onclick = () => { const n = +k.dataset.k; if (ok.has(n)) ok.delete(n); else ok.add(n); k.setAttribute("aria-pressed", ok.has(n)); draw(); };
    b.onclick = () => { const all = ok.size === A.PROBES.length, done = all ? [...new Set([...o.done, t])] : o.done.filter((x) => x !== t); if (all !== was && !db.put("outlines", { ...o, id: db.get("outlines", o.id) ? o.id : A.newId("O"), at: o.at || Date.now(), done })) toast("Could not save on this phone."); location.hash = back; };
    draw();
  };
  // The mind map on the whole screen: drag, pinch or wheel; a unit zooms in, a topic opens its self-test.
  function openMindMap(title, o, onTopic) {
    const m = A.mindMap(title, o.units, o.done), box = document.createElement("div");
    box.id = "map"; box.setAttribute("role", "dialog"); box.setAttribute("aria-label", "Mind map of " + title);
    box.innerHTML = `<header><button class="back" data-x aria-label="Close" style="border:0;background:none">${BACK}</button><b>${esc(title)}</b><button class="btn" data-all>Fit</button><button class="btn" data-pic>Save picture</button></header><div class="view">${m.svg}</div>`;
    document.body.append(box); document.body.style.overflow = "hidden";
    const view = box.querySelector(".view"), svg = view.firstElementChild, at = new Map(); let x = 0, y = 0, k = 1, moved = 0, gap = 0;
    const draw = (slow) => { svg.style.transition = slow && !matchMedia("(prefers-reduced-motion: reduce)").matches ? "transform .35s" : ""; svg.style.transform = `translate(${x}px,${y}px) scale(${k})`; };
    const show = (bx, by, bw, bh, max, slow) => { const r = view.getBoundingClientRect(); k = Math.min(max, (r.width - 20) / bw, (r.height - 20) / bh); x = r.width / 2 - (bx + bw / 2) * k; y = r.height / 2 - (by + bh / 2) * k; draw(slow); };
    const all = (slow) => show(0, 0, m.w, m.h, 1.2, slow), zoom = (px, py, f) => { const n = Math.max(0.12, Math.min(3, k * f)); x = px - ((px - x) * n) / k; y = py - ((py - y) * n) / k; k = n; draw(); };
    const close = () => { box.remove(); document.body.style.overflow = ""; removeEventListener("hashchange", close); removeEventListener("keydown", key); }, key = (e) => { if (e.key === "Escape") close(); };
    addEventListener("hashchange", close); addEventListener("keydown", key);
    view.onpointerdown = (e) => { at.set(e.pointerId, [e.clientX, e.clientY]); if (at.size === 1) moved = 0; gap = 0; };
    view.onpointermove = (e) => {
      const p = at.get(e.pointerId); if (!p) return;
      const dx = e.clientX - p[0], dy = e.clientY - p[1]; at.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy);
      if (moved > 8 && !view.hasPointerCapture(e.pointerId)) view.setPointerCapture(e.pointerId);
      if (at.size === 1) { x += dx; y += dy; draw(); return; }
      const [a, b] = [...at.values()], r = view.getBoundingClientRect(), g = Math.hypot(a[0] - b[0], a[1] - b[1]); x += dx / 2; y += dy / 2;
      if (gap) zoom((a[0] + b[0]) / 2 - r.left, (a[1] + b[1]) / 2 - r.top, g / gap); gap = g;
    };
    view.onpointerup = view.onpointercancel = (e) => { at.delete(e.pointerId); gap = 0; };
    view.onwheel = (e) => { e.preventDefault(); const r = view.getBoundingClientRect(); zoom(e.clientX - r.left, e.clientY - r.top, Math.exp(-e.deltaY / 400)); };
    view.onclick = (e) => {
      if (moved > 8) return;
      const z = +getComputedStyle(document.documentElement).getPropertyValue("--z") || 1, near = 0.62 * z, t = e.target.closest("[data-t]"), u = e.target.closest("[data-u]") || (t && k < near && box.querySelector(`[data-u="${t.dataset.t.split(",")[0]}"]`));
      if (t && k >= near) onTopic(t.dataset.t); else if (u) { const b = u.dataset.box.split(",").map(Number); show(b[0], b[1], b[2], b[3], 1.1 * z, true); if (k < near) { const r = view.getBoundingClientRect(); zoom(r.width / 2, r.height / 2, near / k); } }
    };
    box.querySelector("[data-x]").onclick = close; box.querySelector("[data-all]").onclick = () => all(true);
    box.querySelector("[data-pic]").onclick = async () => {
      const f = Math.min(2, 8000 / Math.max(m.w, m.h)), img = new Image(), c = document.createElement("canvas"); img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(m.svg); await img.decode(); c.width = m.w * f; c.height = m.h * f; c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
      c.toBlob(async (blob) => {
        const name = title.replace(/[^\w ]+/g, "") + " mind map.png", file = new File([blob], name, { type: "image/png" });
        try { if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title }); return; } } catch (e) { if (e.name === "AbortError") return; }
        download(name, "image/png", blob);
      }, "image/png");
    };
    all(); box.querySelector("[data-x]").focus({ preventScroll: true });
  }
  S["learn/edit"] = (_, q) => {
    const code = q.get("c"), ex = examOf(code), o = ex && outlineOf(code);
    if (!ex) { S.learn(); return; }
    const bad = A.badOutline(o), start = !o ? [] : bad ? A.readSyllabus(o.units.flatMap((u) => u.topics).join(", "), code) : o.units;
    page("Course outline", `<p class="dim">${esc(ex[1])} · ${esc(code)}</p><form><button type="button" class="btn main" data-file>Choose PDF or photo</button><button type="button" class="btn" data-cam style="width:100%">Take a photo</button><p class="warn1">${A.WARN.paper}</p>
      <input type="file" data-in accept="application/pdf,image/jpeg,image/png,image/webp,.pdf,.jpg,.jpeg,.png" multiple hidden><input type="file" data-shot accept="image/*" capture="environment" hidden>
      <div data-busy role="status" hidden><p data-what></p><div class="read"><i></i></div></div><p class="err" role="alert"></p>
      <div data-see></div><button class="btn main" data-save hidden>Save outline</button>
      <details data-words${start.length && !bad ? " open" : ""}><summary class="btn" style="display:block;text-align:center;margin-top:12px">${start.length ? "Change the words" : "Type or paste it instead"}</summary><label><small>One line for a unit, then its topics</small><textarea name="text" style="min-height:240px" maxlength="20000" placeholder="Unit 1: Enzyme basics&#10;Classification, active site, cofactors&#10;&#10;Unit 2: Kinetics&#10;Michaelis-Menten, inhibition">${esc(A.outlineText(start))}</textarea></label></details></form><p class="dim">The file is read on your phone and not sent anywhere. Printed or typed pages work best, handwriting does not.</p>`, "#learn/" + encodeURIComponent(code));
    const t = $("textarea"), err = $(".err"), units = () => A.anyOutline(t.value, code), see = () => { const u = units(), n = u.reduce((s, x) => s + x.topics.length, 0); $("[data-save]").hidden = !n; $("[data-see]").innerHTML = n ? `<h2>${u.length} ${u.length === 1 ? "unit" : "units"}, ${n} topics</h2><div class="mm">${A.mindMap(ex[1], u, [], true).svg}</div>${ul(u.map((x) => `<li><div class="row"><span><b>${esc(A.shortUnit(x.name))}</b><small>${x.topics.map(esc).join(" · ")}</small></span></div></li>`).join(""))}<p class="dim">Compare it with your paper before you save.</p>` : ""; };
    t.oninput = () => { err.textContent = ""; see(); }; see();
    const take = async (input) => {
      const files = [...input.files].slice(0, 8); input.value = ""; if (!files.length) return;
      const busy = $("[data-busy]"), what = $("[data-what]"), bar = $(".read i"), buttons = [$("[data-file]"), $("[data-cam]")]; err.textContent = ""; busy.hidden = false; for (const b of buttons) b.disabled = true;
      let msg = "";
      try {
        const u = A.readSyllabus(await A.readFiles(files, (w, p) => { what.textContent = w; bar.style.width = Math.round(3 + p * 97) + "%"; }), code);
        if (!t.isConnected) return;
        if (u.length) { t.value = A.outlineText(u); see(); $("[data-see]").scrollIntoView({ block: "start", behavior: "smooth" }); } else msg = "No topics found. Take the photo from straight above, in good light, with the whole page in it.";
      } catch (e) { msg = !navigator.onLine || e.message === "offline" ? "The first time needs internet. Connect and try again." : /password/i.test(e.name + e.message) ? "This PDF has a password. Take a photo of the page instead." : "This file could not be read. Try a photo of the page."; }
      if (!t.isConnected) return;
      busy.hidden = true; for (const b of buttons) b.disabled = false; err.textContent = msg;
    };
    for (const [b, i] of [["[data-file]", "[data-in]"], ["[data-cam]", "[data-shot]"]]) { $(b).onclick = () => $(i).click(); $(i).onchange = (e) => take(e.target); }
    onForm(() => { const u = units(); if (!u.length) return "Write at least one topic."; if (save("outlines", { id: o && db.get("outlines", o.id) ? o.id : A.newId("O"), at: Date.now(), code, units: u, done: o ? o.done : [] })) location.hash = "#learn/" + encodeURIComponent(code); return ""; });
  };
  // An outline that came in a link is shown first, and saved only when the person says so.
  S["learn/add"] = (_, q) => {
    const got = A.readOutline(q), ex = got && examOf(got.code);
    if (!ex) { page("Course outline", '<p>This outline link is broken or cut off. Ask for it again.</p><a class="btn main" href="#learn">Study for exams</a>', "#learn"); return; }
    const o = outlineOf(got.code);
    page("Outline from a classmate", `<p><b>${esc(ex[1])}</b><br><span class="dim">${esc(got.code)} · ${dayName(ex[2])}</span></p>${ul(got.units.map((x) => `<li><div class="row"><span><b>${esc(x.name)}</b><small>${x.topics.map(esc).join(" · ")}</small></span></div></li>`).join(""))}<div class="note">Written by a student. Compare it with the outline your teacher gave.${o ? " <b>It replaces the outline you have.</b>" : ""}</div><button class="btn main" data-ok>${o ? "Replace mine" : "Save on this phone"}</button>`, "#learn");
    $("[data-ok]").onclick = () => { const m = myCodes(); if (!save("outlines", { id: o && db.get("outlines", o.id) ? o.id : A.newId("O"), at: Date.now(), code: got.code, units: got.units, done: o ? o.done : [] })) return; if (!m.includes(got.code)) try { storage.setItem(EXKEY, JSON.stringify([...m, got.code])); } catch { /* the outline is saved; only the short list is not */ } location.hash = "#learn/" + encodeURIComponent(got.code); };
  };
  S["learn/card"] = (_, q) => {
    const code = q.get("c"), ex = examOf(code);
    if (!ex) { S.learn(); return; }
    const mine = db.all("cards").filter((c) => c.code === code);
    page("Write a card", `<p class="dim">${esc(ex[1])}</p><form><label>Question<input name="q" maxlength="240" autocomplete="off" required></label><label>Answer<textarea name="a" maxlength="500" required></textarea></label><p class="err" role="alert"></p><button class="btn main">Save card</button></form>${mine.length ? `<h2>My cards</h2>${ul(mine.map((c) => `<li><div class="row"><span><b>${esc(c.q)}</b><small>${esc(c.a)}</small></span><button class="btn stop" data-del="${c.id}">Delete</button></div></li>`).join(""))}` : ""}`, "#learn/" + encodeURIComponent(code));
    onForm((v) => { if (!A.text(v.q) || !A.text(v.a)) return "Write both sides."; if (save("cards", { id: A.newId("C"), at: Date.now(), code, q: v.q, a: v.a })) { S["learn/card"](_, q); $("input").focus(); } return ""; });
    for (const b of app.querySelectorAll("[data-del]")) removeBtn(b, () => { db.remove("cards", b.dataset.del); db.remove("marks", b.dataset.del); S["learn/card"](_, q); });
  };
  const flash = (title, cards, code, exam, back, starter) => {
    const run = [...cards], all = cards.length; let knew = 0;
    const step = (open) => {
      const c = run[0];
      if (!c) { page(title, `<div class="card"><div class="big">Done</div><p>${all ? `${all} ${all === 1 ? "card" : "cards"} for today.` : "No cards are due today."}</p></div><a class="btn main" href="${back}">Back</a>`, back); return; }
      page(title, `<p class="dim">${knew} of ${all} known</p><div class="card flash"><div>${esc(c.q)}</div>${open ? `<hr><div data-a tabindex="-1" style="outline:0"><b>${esc(c.a)}</b></div>${c.why ? `<p style="font-size:17px"><span class="tag g">Why</span><br>${esc(c.why)}</p><p style="font-size:17px"><span class="tag w">Trap</span><br>${esc(c.trap)}</p>` : ""}` : '<p class="dim">Say your answer and the reason before you look.</p>'}</div>${open ? '<div class="two"><button class="btn" data-no style="min-height:58px">Again</button><button class="btn main" data-yes style="margin:0">I knew why</button></div>' : '<button class="btn main" data-show>Show answer</button>'}${starter(c) ? `<p class="dim">${STARTER}</p>` : ""}`, back);
      if (!open) { const b = $("[data-show]"); b.onclick = () => { step(true); $("[data-a]").focus({ preventScroll: true }); }; b.focus({ preventScroll: true }); return; }
      const mark = (ok) => { if (!db.put("marks", { id: c.id, at: Date.now(), code, ...A.nextCard(db.get("marks", c.id), ok, today(), exam) })) toast("Could not save on this phone."); run.shift(); if (ok) knew++; else run.push(c); step(false); };
      $("[data-no]").onclick = () => mark(false); $("[data-yes]").onclick = () => mark(true);
    };
    step(false);
  };
  S["learn/cards"] = (_, q) => { const code = q.get("c"), ex = examOf(code); if (!ex) { S.learn(); return; } if (A.GUIDES[code] && !A.guideNow(code)) { const at = location.hash; page(ex[1], '<p class="dim">Opening the cards…</p>', "#learn/" + encodeURIComponent(code)); A.guide(code).then(() => { if (location.hash === at) S["learn/cards"](_, q); }).catch(() => { if (location.hash === at) page(ex[1], "<p>These cards are not on your phone yet. Connect once, and they stay here.</p>", "#learn/" + encodeURIComponent(code)); }); return; } flash(ex[1], A.dueCards(cardsOf(code), db.all("marks"), today()), code, ex[2], "#learn/" + encodeURIComponent(code), (c) => c.id.startsWith("S-")); };

  A.learnScreens({ S, app, page, esc, ul, link, db, storage, findExams: (q) => A.findExams(EX.rows, q), today, dayName, toast, examOf, outlineOf, myCodes, openMindMap, setCodes: (m) => { try { storage.setItem(EXKEY, JSON.stringify([...new Set(m)].slice(0, 40))); } catch { toast("Could not save on this phone."); } } });
  A.quizScreens({ S, app, page, esc, ul, link, db, storage, today, dayName, toast, examOf, outlineOf, myCodes, findExams: (q) => A.findExams(EX.rows, q), exams: EX.rows, removeBtn });

  // --- My groups (model in groups.js) ----------------------------------------------------------------------
  const MEKEY = "pantnagar-app:v1:me";
  const getMe = () => { try { return A.cleanMe(JSON.parse(storage.getItem(MEKEY))); } catch { return null; } };
  const preview = () => (example ? '<div class="note"><b>Example campus.</b> Made-up people and messages. <a href="#example/off">Leave the example</a></div>' : '<div class="note">Preview, on this phone only. Nobody else is in these groups yet, and nothing you write is sent.</div>');
  const HOSTELS = ["Gandhi Bhawan", "General Bipin Rawat Bhawan", "Golden Jubilee Bhawan", "Mandakini Bhawan", "Patel Bhawan", "Rudraksh Bhawan", "Sarojini Bhawan", "Saraswati Bhawan", "Shastri Bhawan", "Silver Jubilee Hostel", "Subhash Bhawan", "Tagore Bhawan", "Tarai Bhawan", "Visvesarayya Bhawan", "Yamunotri Bhawan"];
  const initials = (s) => s.replace(/^(College|Department) of /i, "").split(/\s+/).map((w) => w[0]).filter((c) => /[\p{L}\d]/u.test(c || "")).slice(0, 2).join("").toUpperCase();
  const ORDER = Object.keys(A.TYPES);
  const taskRow = (t, here, all) => { const other = t.to && all.find((g) => g.id === (here === t.to ? t.group : t.to)), late = t.state !== "done" && t.due && t.due < today(); return `<li><div class="row"><span class="mid"><b>${esc(t.title)}</b><small>${[t.who && esc(t.who), t.due && `<span class="${late ? "err" : ""}">${late ? "Was due " : "Due "}${dayName(t.due)}</span>`, other && (here === t.to ? "Asked by " : "Sent to ") + esc(other.name)].filter(Boolean).join(" · ")}</small></span><button class="btn" data-state="${t.id}" aria-label="${esc(t.title)}: ${A.STATES[t.state]}. Tap to change">${t.state === "done" ? "✓ " : ""}${A.STATES[t.state]}</button></div></li>`; };
  const bindStates = (after) => { for (const b of app.querySelectorAll("[data-state]")) b.onclick = () => { const t = db.get("tasks", b.dataset.state); if (t) { db.put("tasks", { ...t, state: A.nextState(t.state) }); after(); } }; };
  S.groups = () => {
    const me = getMe();
    if (!me) { S.signin(); return; }
    const reqs = db.all("requests"), inside = A.isIn(me, reqs), mineReq = reqs.find((r) => r.mine);
    const all = db.all("groups").sort((a, b) => ORDER.indexOf(a.type) - ORDER.indexOf(b.type) || a.at - b.at), tasks = db.all("tasks"), due = A.dueTasks(tasks, today()), items = db.all("items");
    page("My groups", `${preview()}${inside ? `<p class="tag g">✓ ${me.email ? "University email: " + esc(me.email) : "Confirmed by " + esc((reqs.find((r) => r.mine && r.state === "approved") || {}).by)}</p>` : waitCard(mineReq, all)}${inside && due.length ? `<h2>Due today</h2><ul class="rows">${due.map((t) => taskRow(t, "", all)).join("")}</ul><h2>Groups</h2>` : ""}
      <ul class="rows">${all.map((g) => { const n = !inside ? 0 : tasks.filter((t) => t.state !== "done" && (t.group === g.id || t.to === g.id)).length, last = items.find((i) => i.group === g.id && (i.room === "posts" || (inside && i.room === "talk"))); return `<li><a href="#groups/${g.id}"><span class="ava" style="background:${A.TYPES[g.type].color}" aria-hidden="true">${esc(initials(g.name))}</span><span class="mid"><b>${esc(g.name)}</b><small>${A.TYPES[g.type].label}${last ? " · " + esc(last.text.slice(0, 40)) : ""}</small></span>${n ? `<span class="tag w">${n} to do</span>` : '<span class="go" aria-hidden="true">›</span>'}</a></li>`; }).join("")}</ul>
      <div class="acts"><a class="btn" href="#groups/new">Add a group</a><a class="btn" href="#groups/me">My details</a>${example ? "" : '<a class="btn" href="#example">See an example</a>'}</div>`);
    bindStates(S.groups);
    const see = $("[data-see]");
    if (see) see.onclick = () => { Object.assign(VIEW, { group: see.dataset.see, room: "requests", level: +see.dataset.lv }); location.hash = "#groups/" + see.dataset.see; };
  };
  // Signing in. Nothing is checked yet: the page says so, and never asks for a password.
  const askTo = (all) => all.flatMap((g) => (g.type === "hostel" ? [[g, 2], [g, 1.5]] : g.type === "class" ? [[g, 3]] : []));
  function waitCard(r, all) {
    const g = r && all.find((x) => x.id === r.group);
    if (r && g && r.state === "waiting") { const lv = A.TYPES[g.type].confirm === 1.5 ? 2 : 3; return `<div class="card"><b>Waiting to be confirmed</b><p>Your request is with ${esc(r.by)}. Until then you can read public posts only.</p><button class="btn" data-see="${g.id}" data-lv="${lv}">Preview what they see</button></div>`; }
    return `<div class="card"><b>${r && r.state === "refused" ? "Not confirmed" : "One step left"}</b><p>${r && r.state === "refused" ? esc(r.by) + " did not confirm you. Ask someone else." : "Show who you are, and your groups open."}</p><a class="btn" href="#signin/request">Ask to be confirmed</a> <a class="btn" href="#signin">Use a university email</a></div>`;
  }
  S.signin = () => {
    const me = getMe();
    page("Sign in", `${preview()}<div class="card"><b>With your university email</b><p class="dim">The quickest way. In the real app a code is sent to this address. In this preview nothing is sent.</p><form><label>University email<input name="email" type="email" inputmode="email" autocomplete="off" placeholder="12345@gbpuat.ac.in" value="${esc(me ? me.email : "")}"></label><p class="err" role="alert"></p><button class="btn main">Continue</button></form></div><div class="card"><b>I have no university email</b><p class="dim">Your advisor, warden or wing counsellor confirms you.</p><a class="btn" href="#signin/request">Ask to be confirmed</a></div>${example ? "" : '<p class="dim">Showing this to someone? <a href="#example">Open the example campus</a></p>'}`);
    onForm((v) => { const e = A.uniEmail(v.email); if (!e) return "Use an address ending in @gbpuat.ac.in or @gbpuat-tech.ac.in."; if (me) { storage.setItem(MEKEY, JSON.stringify({ ...me, email: e })); location.hash = "#groups"; } else { S.signin.email = e; S["groups/me"](); } return ""; });
  };
  S["signin/id"] = () => {
    const me = getMe();
    if (!me) { S.signin.email = ""; S.signin.ask = true; S["groups/me"](); return; }
    const who = askTo(db.all("groups"));
    if (!who.length) { page("Who can confirm you?", '<p>Add your hostel, or your programme and batch, to your details first.</p><a class="btn main" href="#groups/me">My details</a>', "#groups"); return; }
    page("Who can confirm you?", `${preview()}<form><label>Ask<select name="who">${opts(who.map(([g, l]) => [g.id + "|" + l, `${A.levelName(g.type, l)}, ${g.name}`]), "")}</select></label><label>Student ID<input name="roll" maxlength="20" autocomplete="off" required></label><p class="dim">They see your name and student ID, and approve only if they know you.</p><p class="err" role="alert"></p><button class="btn main">Make the request</button></form>`, "#groups");
    onForm((v) => { const [group, l] = v.who.split("|"), g = db.get("groups", group); if (!A.text(v.roll)) return "Write your student ID."; for (const r of db.all("requests")) if (r.mine) db.remove("requests", r.id); if (save("requests", { id: A.newId("Q"), at: Date.now(), group, name: me.name, roll: v.roll, mine: true, state: "waiting", by: `${A.levelName(g.type, +l)}, ${g.name}` })) location.hash = "#groups"; return ""; });
  };

  // --- Ask Pantnagar (model in ask.js) ---------------------------------------------------------------------
  const askTag = { open: "w", helping: "w", solved: "g" }, whoAsked = (r) => (r.by ? r.by : "Anonymous");
  const askRow = (x) => `<li><a href="#asks/${x.id}"><span class="mid"><b>${esc(x.title)}</b><small>${x.state === "solved" ? "✓ " + esc(x.answer) : [x.place && esc(x.place), x.same && `${x.same} want this too`, x.state === "helping" && x.helper && "With " + esc(x.helper)].filter(Boolean).join(" · ") || A.ASK_KINDS[x.kind]}</small></span>${x.state === "solved" ? "" : `<span class="tag ${askTag[x.state]}">${A.ASK_STATES[x.state]}</span>`}</a></li>`;
  const byChips = (me) => `<div class="chips" data-by role="group" aria-label="Show my name?"><button type="button" data-v="name" aria-pressed="${!!me}">${me ? esc(me.name) : "My name"}</button><button type="button" data-v="" aria-pressed="${!me}">Anonymous</button></div>`;
  const bindBy = (me) => { const st = { named: !!me }; $("[data-by]").onclick = (e) => { const b = e.target.closest("[data-v]"); if (!b) return; if (b.dataset.v && !me) { toast("Sign in under My groups to use your name."); return; } st.named = !!b.dataset.v; for (const o of app.querySelectorAll("[data-by] [data-v]")) o.setAttribute("aria-pressed", o === b); }; return st; };
  S.asks = () => {
    const st = S.asks.st || (S.asks.st = { tab: "open", q: "" }), all = db.all("asks");
    page("Ask Pantnagar", `${preview()}<a class="btn main" href="#asks/new">Ask something</a><label><input type="search" data-q placeholder="Search asks and answers" aria-label="Search asks and answers" autocomplete="off" value="${esc(st.q)}"></label><div class="tabs" role="tablist">${[["open", "Open"], ["solved", "Solved"], ["mine", "My asks"]].map(([k, l]) => `<button role="tab" data-tab="${k}">${l}</button>`).join("")}</div><div data-list></div>`);
    const draw = () => { const l = A.askList(all, st.tab, st.q); for (const b of app.querySelectorAll("[data-tab]")) b.setAttribute("aria-selected", b.dataset.tab === st.tab); $("[data-list]").innerHTML = l.length ? ul(l.slice(0, 40).map(askRow).join("")) + (l.length > 40 ? '<p class="dim">Search to see more.</p>' : "") : `<p class="dim">${st.q ? "Nothing found here." : { open: "Nothing is open.", solved: "Solved asks appear here with their answer.", mine: "You have not asked anything yet." }[st.tab]}</p>`; };
    for (const b of app.querySelectorAll("[data-tab]")) b.onclick = () => { st.tab = b.dataset.tab; draw(); };
    $("[data-q]").oninput = (e) => { st.q = e.target.value; draw(); };
    draw();
  };
  S["asks/new"] = (_, query) => {
    const me = getMe(), all = db.all("asks"), start = A.text(query && query.get("t"), 120); let kind = "need", wait = 0;
    page("Ask something", `<form><label>What do you want to ask?<input name="title" maxlength="120" required autocomplete="off" placeholder="Say it in one line" value="${esc(start)}"></label><div data-similar></div><div data-fits aria-live="polite"></div><div class="chips" data-kind role="group" aria-label="Kind">${Object.entries(A.ASK_KINDS).map(([k, l]) => `<button type="button" data-k="${k}" aria-pressed="${k === kind}">${l}</button>`).join("")}</div><label>Where <small>(optional)</small><input name="place" maxlength="60" list="pl" autocomplete="off"></label><datalist id="pl">${HOSTELS.map((h) => `<option value="${esc(h)}">`).join("")}</datalist><label>More details <small>(optional)</small><textarea name="note" maxlength="400"></textarea></label><h2>Ask as</h2>${byChips(me)}<p class="dim">Anonymous hides your name from everyone reading. Do not write other people's names or numbers. In danger or unwell? Use <a href="#help">Phone numbers</a>.</p><p class="err" role="alert"></p><button class="btn main">Ask</button></form>`, "#asks");
    const by = bindBy(me);
    $("[data-kind]").onclick = (e) => { const b = e.target.closest("[data-k]"); if (!b) return; kind = b.dataset.k; for (const o of app.querySelectorAll("[data-k]")) o.setAttribute("aria-pressed", o === b); };
    const typed = () => { const t = $("[name=title]").value, s = A.similarAsks(all, t); clearTimeout(wait); wait = setTimeout(showFits, 400, t); $("[data-similar]").innerHTML = s.length ? `<p class="dim" style="margin-bottom:0">Already asked? Open it and press “I want this too”.</p>${ul(s.map(askRow).join(""))}` : ""; };
    $("[name=title]").oninput = typed; if (start) typed();
    onForm((v) => { if (!A.text(v.title)) return "Write what you want to ask."; const x = { ...v, id: A.newId("A"), at: Date.now(), kind, by: by.named ? me.name : "", mine: true, state: "open" }; if (save("asks", x)) location.hash = "#asks/" + x.id; return ""; });
  };
  S["asks/id"] = (id) => {
    const x = db.get("asks", id), me = getMe();
    if (!x) { S.asks(); return; }
    const again = () => S["asks/id"](id), set = (p) => { db.put("asks", { ...x, ...p }); again(); }, groups = A.isIn(me, db.all("requests")) ? db.all("groups") : [];
    const replies = db.all("replies").filter((r) => r.ask === id).sort((a, b) => b.offer - a.offer || a.at - b.at), solved = x.state === "solved";
    page("Ask", `<div class="card"><b style="font-size:20px;line-height:1.3">${esc(x.title)}</b>${x.note ? `<p>${esc(x.note)}</p>` : ""}<p class="dim">${[whoAsked(x), x.place, day(x.at)].filter(Boolean).map(esc).join(" · ")}</p>${solved ? "" : `<span class="tag w">${A.ASK_STATES[x.state]}${x.helper ? " · " + esc(x.helper) : ""}</span>`}</div>
      ${solved ? `<div class="card" style="border-color:var(--go)"><span class="tag g">✓ Answer</span><p style="margin-bottom:0"><b>${esc(x.answer)}</b></p></div>` : `<div class="acts"><button class="btn" data-same aria-pressed="${x.sameMine}">${x.sameMine ? "✓ " : ""}I want this too${x.same ? " · " + x.same : ""}</button><button class="btn" data-offer>I can help</button></div>`}
      ${replies.length ? `<h2>${solved ? "How it was solved" : "Replies"}</h2>` : ""}${replies.map((r) => `<div class="msg">${r.offer ? '<span class="tag g">Can help</span>\n' : ""}${esc(r.text)}<small>${esc(whoAsked(r))} · ${day(r.at)}</small></div>`).join("")}
      ${solved ? "" : `<form><label><span data-rl>Reply</span><textarea name="text" maxlength="600" required></textarea></label>${byChips(me)}<p class="err" role="alert"></p><button class="btn main" style="margin-top:6px">Save reply</button></form>`}
      ${solved || x.kind === "give" ? "" : "<div data-fits></div>"}${x.mine && !solved ? `<h2>This is your ask</h2>${groups.length ? `<label>Give it to a group as a task<select data-group><option value="">Choose a group</option>${opts(groups.map((g) => [g.id, g.name]), "")}</select></label>` : ""}<label>Solved? Write the answer in one line<input data-answer maxlength="200" autocomplete="off" placeholder="So the next person finds it"></label><button class="btn" data-solve style="margin-top:10px">Mark as solved</button>` : ""}
      ${x.mine ? `<div class="acts" style="margin-top:24px">${solved ? '<button class="btn" data-reopen>Open again</button>' : ""}<button class="btn stop" data-del>Delete</button></div>` : ""}<p class="dim">Preview on this phone. Others cannot see this yet.</p>`, "#asks");
    showFits(x.title);
    if (x.mine) removeBtn($("[data-del]"), () => { for (const r of replies) db.remove("replies", r.id); db.remove("asks", id); location.hash = "#asks"; });
    if (solved) { if (x.mine) $("[data-reopen]").onclick = () => set({ state: "open", answer: "", helper: "" }); return; }
    let offer = false;
    const by = bindBy(me);
    $("[data-same]").onclick = () => set({ sameMine: !x.sameMine, same: Math.max(0, x.same + (x.sameMine ? -1 : 1)) });
    $("[data-offer]").onclick = () => { offer = true; $("[data-rl]").textContent = "How can you help?"; $("[name=text]").focus(); };
    onForm((v) => { if (!A.text(v.text)) return "Write something first."; if (offer && !by.named) return "To offer help, use your name, so they can find you."; if (save("replies", { id: A.newId("P"), at: Date.now(), ask: id, by: by.named ? me.name : "", text: v.text, offer })) { if (offer && x.state === "open") set({ state: "helping", helper: me.name }); else again(); } return ""; });
    if (!x.mine) return;
    $("[data-solve]").onclick = () => { const a = A.text($("[data-answer]").value, 200); if (!a) { toast("Write the answer in one line first."); $("[data-answer]").focus(); return; } set({ state: "solved", answer: a }); };
    const pick = $("[data-group]");
    if (pick) pick.onchange = () => { const g = db.get("groups", pick.value); if (g && save("tasks", { id: A.newId("K"), at: Date.now(), group: g.id, title: x.title, note: "From Ask Pantnagar" })) set({ state: "helping", helper: g.name }); };
  };

  // A made-up campus to show the whole idea in a few minutes.
  S.example = () => {
    example = new Map(); VIEW.group = "";
    const t = Date.now(), d = (n) => { const x = new Date(t + n * 864e5); return new Date(x - x.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); }, put = (l, r) => db.put(l, { at: t, ...r });
    const people = ["Asha", "Ravi", "Meena", "Kabir", "Sana", "Dev"], G = [["G-CLASS", "class", "B.Tech Example 2023–27"], ["G-DEPT", "department", "Example Department"], ["G-COLL", "college", "College of Basic Sciences & Humanities"], ["G-HOST", "hostel", "Example Bhawan"], ["G-SOC", "society", "Music society"]];
    storage.setItem(MEKEY, JSON.stringify({ name: "Asha", programme: "B.Tech Example", from: 2023, to: 2027, department: "Example Department", college: "Basic Sciences & Humanities", hostel: "Example Bhawan", societies: ["Music society"] }));
    G.forEach(([id, type, name], i) => put("groups", { id, type, name, members: people, at: t + i }));
    [["G-HOST", "posts", "Warden", "Water supply will stop on Sunday, 10 am to 1 pm."], ["G-HOST", "talk", "Meena", "Anyone going to the library after dinner?"], ["G-HOST", "complaints", "Ravi", "Light not working, first-floor corridor."], ["G-HOST", "complaints", "Asha", "Tap leaking near room 12."], ["G-HOST", "staff", "Chief warden", "Please close open complaints before the exams."], ["G-SOC", "posts", "Coordinator", "Auditions on Friday, 5 pm. Everyone is welcome."], ["G-DEPT", "posts", "Faculty", "Seminar on Thursday at 3 pm. Brochure at the office."], ["G-CLASS", "talk", "Kabir", "Notes for unit 3 are ready."], ["G-CLASS", "staff", "Advisor", "Two students need extra help before the exam."]].forEach(([group, room, by, text], i) => put("items", { id: "I-EX" + (10 + i), group, room, by, text, at: t - i * 36e5 }));
    put("tasks", { id: "K-EX1", group: "G-HOST", to: "G-COLL", title: "Repair the reading room fans", who: "Warden", due: d(0), state: "doing" }); put("tasks", { id: "K-EX2", group: "G-CLASS", title: "Collect lab records", who: "Asha", due: d(1), state: "todo" }); put("tasks", { id: "K-EX3", group: "G-SOC", title: "Book the auditorium", who: "Sana", due: d(3), state: "todo" });
    put("rolls", { id: "L-EX1", group: "G-HOST", title: "Night roll call", day: d(-1), names: people, present: ["Asha", "Ravi", "Meena", "Dev"] }); put("rolls", { id: "L-EX2", group: "G-CLASS", title: "Lecture", day: d(-1), names: people, present: ["Asha", "Meena", "Kabir", "Sana", "Dev"] }); put("rolls", { id: "L-EX3", group: "G-CLASS", title: "Practical", day: d(-2), names: people, present: ["Ravi", "Meena", "Kabir"] });
    put("requests", { id: "Q-EX2", group: "G-HOST", name: "Nikhil", roll: "00002", state: "waiting", by: "Wing counsellor, Example Bhawan" }); put("requests", { id: "Q-EX1", group: "G-HOST", name: "Asha", roll: "00001", mine: true, state: "waiting", by: "Warden, Example Bhawan" });
    [["A-EX1", "Can anyone build a sanitary napkin dispensing machine for Example Bhawan?", "build", "Example Bhawan", "", "helping", "Dev", "", 14, 30], ["A-EX2", "Can anybody give an old blanket for a stray dog?", "give", "Library gate", "Asha", "open", "", "", 3, 5], ["A-EX3", "Where can I print at night before the exams?", "know", "", "", "open", "", "", 6, 9], ["A-EX4", "Need a lab coat for one day", "need", "Example Department", "Meena", "solved", "", "Ask the department store room before 11 am.", 1, 70], ["A-EX5", "Is the reading room open on Sunday?", "know", "Example Bhawan", "Kabir", "solved", "", "Yes, 8 am to 10 pm.", 9, 100]].forEach(([id, title, kind, place, by, state, helper, answer, same, h]) => put("asks", { id, title, kind, place, by, state, helper, answer, same, mine: id === "A-EX2", at: t - h * 36e5 }));
    [["A-EX1", "Dev", "I can make a coin-operated one. I need about two weeks and someone to refill it.", true], ["A-EX1", "", "Please keep it on the ground floor.", false], ["A-EX2", "Sana", "I have one. I can bring it this evening.", true], ["A-EX4", "Ravi", "The store room lends them.", false]].forEach(([ask, by, text, offer], i) => put("replies", { id: "P-EX" + (10 + i), ask, by, text, offer, at: t - (4 - i) * 6e5 }));
    location.replace("#groups");
  };
  S["example/id"] = () => { example = null; VIEW.group = ""; location.replace("#home"); };

  S["groups/me"] = () => {
    const me = getMe() || { societies: [] }, f = (n, l, h = "", more = "") => `<label>${l}${h ? ` <small>${h}</small>` : ""}<input name="${n}" value="${esc(me[n])}" maxlength="80" autocomplete="off" ${more}></label>`;
    page("Who are you on campus?", `<p class="dim">Fill this once and your groups are made for you. It stays on this phone.</p><form>${f("name", "Your name", "", "required")}<label>College<select name="college"><option value="">Choose</option>${opts(A.COLLEGES.map((c) => [c, c]), me.college)}</select></label>${f("programme", "Programme", "for example B.Tech Biotechnology")}<div class="two">${f("from", "Batch from", "", 'type="number" inputmode="numeric" min="1960" max="2100"')}${f("to", "To", "", 'type="number" inputmode="numeric" min="1960" max="2100"')}</div>${f("department", "Department")}${f("lab", "Lab", "(optional)")}<label>Hostel<select name="hostel"><option value="">Day scholar or not listed</option>${opts(HOSTELS.map((h) => [h, h]), me.hostel)}</select></label><label>Societies <small>(one on each line)</small><textarea name="societies">${esc(me.societies.join("\n"))}</textarea></label><p class="err" role="alert"></p><button class="btn main">Make my groups</button></form>`, getMe() ? "#groups" : "#signin");
    onForm((v) => {
      const had = getMe(), m = A.cleanMe({ ...v, email: had ? had.email : S.signin.email });
      if (!m) return "Write your name.";
      if (m.from && m.to && m.to < m.from) return "The batch ends before it starts.";
      const more = A.missingGroups(m, db.all("groups"));
      if (!more.length && !db.all("groups").length) return "Fill in at least one of programme, department, college, hostel or society.";
      try { storage.setItem(MEKEY, JSON.stringify(m)); } catch { return "Could not save on this phone."; }
      more.forEach((g, i) => db.put("groups", { id: A.newId("G"), at: Date.now() + i, ...g, members: [m.name] }));
      const next = S.signin.ask ? "#signin/request" : "#groups";
      S.signin.ask = false;
      if (location.hash === next) go(); else location.hash = next;
      return "";
    });
  };
  S["groups/new"] = () => {
    page("Add a group", `<form><label>Name<input name="name" maxlength="90" required autocomplete="off"></label><label>What is it?<select name="type">${opts(ORDER.map((t) => [t, A.TYPES[t].label]), "society")}</select></label><p class="err" role="alert"></p><button class="btn main">Add group</button></form>`, "#groups");
    onForm((v) => { const me = getMe(), g = { ...v, id: A.newId("G"), at: Date.now(), members: me ? [me.name] : [] }; if (save("groups", g)) location.hash = "#groups/" + g.id; return ""; });
  };
  const VIEW = { group: "", room: "talk", level: 1 };
  S["groups/id"] = (id) => {
    const g = db.get("groups", id), me = getMe();
    if (!g || !me) { S.groups(); return; }
    if (VIEW.group !== id) Object.assign(VIEW, { group: id, room: "talk", level: 1 });
    const inside = A.isIn(me, db.all("requests")), level = VIEW.level === 1 && !inside ? 0 : VIEW.level, type = A.TYPES[g.type], rooms = A.rooms(g.type, level), all = db.all("groups"), again = () => S["groups/id"](id);
    if (!rooms.includes(VIEW.room)) VIEW.room = rooms.includes("talk") ? "talk" : "posts";
    const room = VIEW.room, may = A.mayWrite(room, level), as = VIEW.level === 1 ? me.name : A.levelName(g.type, VIEW.level);
    let body = "", bind = () => {};
    if (["talk", "posts", "complaints", "staff"].includes(room)) {
      const items = db.all("items").filter((i) => i.group === id && i.room === room && A.seesItem(i, VIEW.level, me.name)), W = { talk: "Write a message", posts: "Write a post: event, brochure, news", complaints: "What is wrong, and where?", staff: "Write to " + type.staff.toLowerCase() };
      body = `${may ? `<form><label>${W[room]}<textarea name="text" maxlength="1000" required></textarea></label><p class="err" role="alert"></p><button class="btn main" style="margin-top:10px">${{ talk: "Save message", posts: "Save post", complaints: "Save complaint", staff: "Save message" }[room]}</button></form>` : ""}${items.map((i) => `<div class="msg">${esc(i.text)}<small>${esc(i.by)} · ${day(i.at)}${room === "complaints" ? ` · <span class="tag ${i.state === "fixed" ? "g" : "w"}">${i.state === "fixed" ? "Fixed" : "Open"}</span>` : ""}</small>${room === "complaints" && VIEW.level >= 2 ? `<button class="btn" data-fix="${i.id}" style="margin-top:8px">${i.state === "fixed" ? "Open again" : "Mark as fixed"}</button>` : ""}</div>`).join("") || '<p class="dim">Nothing here yet.</p>'}`;
      bind = () => {
        if (may) onForm((v) => { if (!A.text(v.text)) return "Write something first."; if (save("items", { id: A.newId("I"), at: Date.now(), group: id, room, by: as, text: v.text })) again(); return ""; });
        for (const b of app.querySelectorAll("[data-fix]")) b.onclick = () => { const i = db.get("items", b.dataset.fix); db.put("items", { ...i, state: i.state === "fixed" ? "open" : "fixed" }); again(); };
      };
    } else if (room === "requests") {
      const list = db.all("requests").filter((r) => r.group === id).sort((a, b) => (a.state !== "waiting") - (b.state !== "waiting"));
      body = list.length ? list.map((r) => `<div class="card"><b>${esc(r.name)}</b><p class="dim">Student ID ${esc(r.roll)} · asked ${esc(r.by)}</p>${r.state === "waiting" ? `<div class="acts" style="margin-bottom:0"><button class="btn" data-ok="${r.id}">Approve</button><button class="btn stop" data-no="${r.id}">Not mine</button></div>` : `<span class="tag ${r.state === "approved" ? "g" : "s"}">${r.state === "approved" ? "Approved" : "Not confirmed"} · ${esc(r.by)}</span>`}</div>`).join("") : '<p class="dim">No requests.</p>';
      bind = () => { const set = (rid, state) => { db.put("requests", { ...db.get("requests", rid), state, by: `${as}, ${g.name}`, decided: Date.now() }); toast(state === "approved" ? "Approved. They are in as a member." : "Marked as not confirmed."); again(); }; for (const b of app.querySelectorAll("[data-ok]")) b.onclick = () => set(b.dataset.ok, "approved"); for (const b of app.querySelectorAll("[data-no]")) b.onclick = () => set(b.dataset.no, "refused"); };
    } else if (room === "tasks") {
      const list = db.all("tasks").filter((t) => t.group === id || t.to === id).sort((a, b) => (a.state === "done") - (b.state === "done") || (a.due || "9").localeCompare(b.due || "9"));
      body = `<form><label>New task<input name="title" maxlength="160" required autocomplete="off"></label><div class="two"><label>Who<input name="who" maxlength="60" list="mem" autocomplete="off"></label><label>Due<input name="due" type="date"></label></div><datalist id="mem">${g.members.map((m) => `<option value="${esc(m)}">`).join("")}</datalist><label>Send to another group <small>(optional)</small><select name="to"><option value="">No, keep it in this group</option>${opts(all.filter((x) => x.id !== id).map((x) => [x.id, x.name]), "")}</select></label><p class="err" role="alert"></p><button class="btn main" style="margin-top:12px">Add task</button></form>${list.length ? `<ul class="rows" style="margin-top:16px">${list.map((t) => taskRow(t, id, all)).join("")}</ul>` : ""}`;
      bind = () => { onForm((v) => { if (!A.text(v.title)) return "Write the task."; if (save("tasks", { ...v, id: A.newId("K"), at: Date.now(), group: id })) again(); return ""; }); bindStates(again); };
    } else {
      const rolls = db.all("rolls").filter((r) => r.group === id), p = A.presence(rolls), mine = p.find((x) => x.name === me.name);
      if (VIEW.level < 2) body = mine ? `<div class="card"><div class="big">${mine.here} of ${mine.of}</div><div>you were present</div></div>` : '<p class="dim">No attendance taken yet.</p>';
      else {
        body = `<form><label>For what?<input name="title" maxlength="80" placeholder="Class, meeting or night roll call" autocomplete="off"></label><p class="dim">Tap everyone who is here.</p><div class="chips" data-roll>${g.members.map((m, i) => `<button type="button" data-i="${i}" aria-pressed="false">${esc(m)}</button>`).join("")}</div><p class="err" role="alert"></p><button class="btn main">Save attendance</button></form><h2>Names</h2><label>One on each line<textarea data-names rows="5">${esc(g.members.join("\n"))}</textarea></label><div class="acts"><button class="btn" data-savenames>Save names</button>${p.length ? '<button class="btn" data-csv2>Excel (CSV)</button>' : ""}</div>${p.length ? `<h2>So far</h2><ul class="rows">${p.map((x) => `<li><div class="row"><b>${esc(x.name)}</b><span class="tag">${x.here} of ${x.of}</span></div></li>`).join("")}</ul>` : ""}`;
        bind = () => {
          const here = new Set();
          $("[data-roll]").onclick = (e) => { const b = e.target.closest("[data-i]"); if (!b) return; const n = g.members[b.dataset.i]; here.has(n) ? here.delete(n) : here.add(n); b.setAttribute("aria-pressed", here.has(n)); };
          onForm((v) => { if (!g.members.length) return "Add the names first."; if (save("rolls", { id: A.newId("L"), at: Date.now(), group: id, title: v.title, day: today(), names: g.members, present: [...here] })) again(); return ""; });
          $("[data-savenames]").onclick = () => { if (save("groups", { ...g, members: $("[data-names]").value.split("\n") })) again(); };
          const c = $("[data-csv2]");
          if (c) c.onclick = () => download("attendance.csv", "text/csv", A.csv(rolls.flatMap((r) => r.names.map((n) => ({ day: r.day, title: r.title, n, here: r.present.includes(n) }))), [["Date", (r) => r.day], ["For", (r) => r.title], ["Name", (r) => r.n], ["Present", (r) => (r.here ? "Yes" : "No")]]));
        };
      }
    }
    page(g.name, `<label class="as">Preview as<select data-as>${opts(A.levelList(g.type).map((l) => [String(l), A.levelName(g.type, l)]), String(VIEW.level))}</select></label><div class="tabs" role="tablist">${rooms.map((r) => `<button role="tab" data-room="${r}" aria-selected="${r === room}">${esc(A.roomName(g.type, r))}</button>`).join("")}</div>${level === 0 ? '<div class="note">You are not confirmed yet, so only public posts are open. <a href="#groups">What to do</a></div>' : ""}<p class="dim">${A.ROOMS[room].who}</p>${body}<div class="acts" style="margin-top:30px"><button class="btn stop" data-del>Delete</button></div><p class="dim">Preview on this phone. The levels show how it will work; they do not protect anything yet.</p>`, "#groups");
    $("[data-as]").onchange = (e) => { VIEW.level = +e.target.value; again(); };
    for (const b of app.querySelectorAll("[data-room]")) b.onclick = () => { VIEW.room = b.dataset.room; again(); };
    const tabs = $(".tabs"), on = $("[data-room][aria-selected=true]");
    tabs.scrollLeft = on.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - on.offsetWidth) / 2;
    bind();
    removeBtn($("[data-del]"), () => { for (const l of ["items", "tasks", "rolls"]) for (const r of db.all(l)) if (r.group === id) db.remove(l, r.id); db.remove("groups", id); location.hash = "#groups"; });
  };

  const RCOLS = [["ID", (r) => r.id], ["Date", (r) => new Date(r.at).toISOString()], ["Problem", (r) => A.KINDS[r.kind][0]], ["Detail", (r) => r.detail], ["Note", (r) => r.note], ...PLACE_COLS, ["Status", (r) => (r.done ? "Fixed" : "Open")]];
  const reportText = (r) => `${A.KINDS[r.kind][0]}${r.detail ? " (" + r.detail + ")" : ""}\n${r.place ? `${r.place.name}\nhttps://www.openstreetmap.org/?mlat=${r.place.lat}&mlon=${r.place.lng}#map=18/${r.place.lat}/${r.place.lng}\n` : ""}${r.note ? r.note + "\n" : ""}${day(r.at)}`;
  S.report = () => {
    const all = db.all("reports");
    page("Report a problem", `${LOCAL}<a class="btn main" href="#report/new">New report</a><h2>On this phone</h2>${rows(all.map((r) => link("#report/" + r.id, A.KINDS[r.kind][0], `${r.place ? r.place.name : "No place"} · ${day(r.at)}`, r.done ? "Fixed" : "Open", r.done ? "g" : "w")), "No reports yet.")}${exportBar("reports")}`);
    bindExport("reports", "pantnagar-reports", RCOLS, (r) => r.done);
  };
  S["report/new"] = () => {
    const st = { kind: "", place: null };
    page("New report", `<form><div class="chips" role="group" aria-label="What is wrong?">${Object.entries(A.KINDS).map(([k, [en, hi]]) => `<button type="button" data-k="${k}" aria-pressed="false">${en}<br><small>${hi}</small></button>`).join("")}</div><div class="note" data-bite hidden>Bitten or scratched? Wash the wound with soap and running water for 15 minutes and go to a hospital straight away. Do not feed or chase the animal.</div>${placeField(null)}<label><span data-dl>Detail</span> <small>(optional)</small><input name="detail" maxlength="60"></label><label>Note <small>(optional)</small><textarea name="note" maxlength="400"></textarea></label><p class="err" role="alert"></p><button class="btn main">Save report</button></form>`, "#report");
    const ASK = { wifi: "Building, floor and speed", animal: "Which animal, and how many", light: "Pole number", bike: "Colour or make", waste: "Type of waste" };
    $(".chips").onclick = (e) => { const b = e.target.closest("[data-k]"); if (!b) return; st.kind = b.dataset.k; for (const o of app.querySelectorAll("[data-k]")) o.setAttribute("aria-pressed", o === b); $("[data-dl]").textContent = ASK[st.kind] || "Detail"; $("[data-bite]").hidden = st.kind !== "animal"; };
    bindPlace(st);
    onForm((f) => { if (!st.kind) return "Choose what is wrong."; if (!st.place) return "Choose where it is."; const r = { ...f, ...st, id: A.newId("R"), at: Date.now() }; if (save("reports", r)) location.hash = "#report/" + r.id; return ""; });
  };
  S["report/id"] = (id) => {
    const r = db.get("reports", id);
    if (!r) { S.report(); return; }
    page(A.KINDS[r.kind][0], `<div class="card"><b>${esc(r.place ? r.place.name : "No place")}</b><p>${esc(r.detail)}</p><p>${esc(r.note)}</p><p class="dim">${day(r.at)} · ${r.id} · ${r.done ? "Fixed " + day(r.done) : "Open"}</p></div><p class="dim">Saving does not send this to anyone. To tell someone, share it.</p><div class="acts"><button class="btn" data-share>Share</button><button class="btn" data-map>Map</button><button class="btn" data-done>${r.done ? "Open again" : "Mark as fixed"}</button><button class="btn stop" data-del>Delete</button></div>`, "#report");
    $("[data-share]").onclick = () => share("Campus problem", reportText(r));
    $("[data-map]").onclick = () => openMap({ choose: false, pins: [{ place: r.place }] });
    $("[data-done]").onclick = () => { save("reports", { ...r, done: r.done ? 0 : Date.now() }); S["report/id"](id); };
    removeBtn($("[data-del]"), () => { db.remove("reports", id); location.hash = "#report"; });
  };

  const TCOLS = [["Tag", (r) => r.id], ["Date", (r) => new Date(r.at).toISOString()], ["Species", (r) => r.species], ["Girth cm", (r) => r.girth], ["Height m", (r) => r.height], ["Health", (r) => r.health], ["Note", (r) => r.note], ...PLACE_COLS];
  const treeCard = (t) => `<div class="card"><b>${esc(t.species || "Species not recorded")}</b><p>${[t.girth && `Girth ${t.girth} cm`, t.height && `Height ${t.height} m`, "Health: " + t.health].filter(Boolean).join(" · ")}</p>${t.note ? `<p>${esc(t.note)}</p>` : ""}<p class="dim">Tag ${esc(t.id)}${t.place && t.place.name ? " · " + esc(t.place.name) : ""}${t.at ? " · " + day(t.at) : ""}</p></div>`;
  S.trees = () => {
    const all = db.all("trees");
    page("Tree tags", `${LOCAL}<a class="btn main" href="#trees/new">Record a tree</a><h2>On this phone</h2>${rows(all.map((t) => link("#trees/" + t.id, t.species || "Species not recorded", `${t.id} · ${t.place ? t.place.name : "No place"}`, t.health, t.health === "Good" ? "g" : t.health === "Fair" ? "w" : "s")), "No trees yet.")}${exportBar("trees")}`);
    bindExport("trees", "pantnagar-trees", TCOLS);
  };
  S["trees/new"] = () => {
    const st = { place: null };
    page("Record a tree", `<form><label>Species<input name="species" maxlength="80" list="sp" autocomplete="off"></label><datalist id="sp">${A.SPECIES.map((s) => `<option value="${esc(s)}">`).join("")}</datalist><p class="dim">Not sure? Leave it empty and ask a botanist.</p><div class="two"><label>Girth, cm <small>at chest height</small><input name="girth" type="number" inputmode="decimal" min="1" max="3000" step="any"></label><label>Height, m <small>estimate</small><input name="height" type="number" inputmode="decimal" min="0.1" max="80" step="any"></label></div><label>Health<select name="health">${opts(A.HEALTH.map((h) => [h, h]), "Good")}</select></label>${placeField(null)}<label>Note <small>(optional)</small><textarea name="note" maxlength="400"></textarea></label><p class="err" role="alert"></p><button class="btn main">Save tree</button></form>`, "#trees");
    bindPlace(st);
    onForm((f) => { if (!st.place) return "Choose where the tree is."; const t = { ...f, ...st, id: A.newId("T"), at: Date.now() }; if (save("trees", t)) location.hash = "#trees/" + t.id; return ""; });
  };
  const qr = (url) => { const q = window.qrcode(0, "M"); q.addData(url); q.make(); return `<div class="qr">${q.createSvgTag({ cellSize: 4, margin: 16, scalable: true })}</div>`; };
  S["trees/id"] = (id) => {
    const t = db.get("trees", id);
    if (!t) { S.trees(); return; }
    page("Tree " + t.id, `${treeCard(t)}${qr(location.href.replace(/#.*$/, "") + A.tagHash(t))}<p class="dim noprint">The QR holds the record itself, so any phone can read it. If the record changes, print a new tag.</p><div class="acts noprint"><button class="btn" data-print>Print the tag</button><button class="btn" data-map>Map</button><button class="btn stop" data-del>Delete</button></div>`, "#trees");
    $("[data-print]").onclick = () => print();
    $("[data-map]").onclick = () => openMap({ choose: false, pins: [{ place: t.place }] });
    removeBtn($("[data-del]"), () => { db.remove("trees", id); location.hash = "#trees"; });
  };
  S.tag = (_, q) => {
    const t = A.readTag(q);
    if (!t) { page("Tree tag", "<p>This tag could not be read.</p>"); return; }
    const have = db.get("trees", t.id);
    page("Tree " + t.id, `${treeCard(t)}<p class="dim">Read from the tag. Recorded by a student, not checked by the university.</p><div class="acts">${t.place ? '<button class="btn" data-map>Map</button>' : ""}${have ? "" : '<button class="btn" data-keep>Keep on this phone</button>'}</div>`);
    if (t.place) $("[data-map]").onclick = () => openMap({ choose: false, pins: [{ place: t.place }] });
    if (!have) $("[data-keep]").onclick = () => { if (save("trees", t)) location.hash = "#trees/" + t.id; };
  };

  const FCOLS = [["Date", (r) => r.day], ["Mess", (r) => r.mess], ["Meal", (r) => r.meal], ["People", (r) => r.people], ["Cooked kg", (r) => r.cooked], ["Left in pots kg", (r) => r.left], ["Plate waste kg", (r) => r.plate], ["Waste per person g", (r) => Math.round(((r.left + r.plate) * 1000) / r.people)]];
  S.food = () => {
    const all = db.all("meals").sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at)), messes = [...new Set(all.map((m) => m.mess))], pick = messes.includes(S.food.mess) ? S.food.mess : messes[0], mine = all.filter((m) => m.mess === pick), s = A.foodStats(mine.slice(0, 21));
    page("Food waste", `${LOCAL}<a class="btn main" href="#food/new">Add a meal</a>${s ? `${messes.length > 1 ? `<label>Mess<select data-mess>${opts(messes.map((m) => [m, m || "No name"]), pick)}</select></label>` : ""}<div class="card"><div class="big">${n0(s.gramsEach)} g</div><div>wasted per person, per meal</div><p class="dim">${Math.round(s.share * 100)}% of what was cooked · ${n0(s.waste)} kg in ${s.meals} ${s.meals === 1 ? "meal" : "meals"}${messes.length > 1 ? " · " + esc(pick) : ""}</p></div><h2>How much to cook next</h2><label>People expected<input type="number" inputmode="numeric" min="1" max="20000" data-exp value="${mine[0].people}"></label><p><b data-kg></b> <span class="dim">What people took on average, plus 5%. Based on ${s.meals} ${s.meals === 1 ? "meal, so treat it as a rough guide" : "meals"}.</span></p><h2>Meals</h2>` : ""}${rows(all.map((m) => `<li><div class="row"><span><b>${esc(m.meal)}${m.mess ? " · " + esc(m.mess) : ""}</b><small>${esc(m.day)} · ${n0(m.people)} people · ${n0(((m.left + m.plate) * 1000) / m.people)} g each</small></span><button class="btn stop" data-del="${m.id}">Delete</button></div></li>`), "Weigh what is left in the pots and what comes back on plates.")}${exportBar("meals")}`);
    bindExport("meals", "pantnagar-food", FCOLS);
    for (const b of app.querySelectorAll("[data-del]")) removeBtn(b, () => { db.remove("meals", b.dataset.del); S.food(); });
    if (!s) return;
    const sel = $("[data-mess]"), exp = $("[data-exp]"), calc = () => { const k = A.cookFor(mine.slice(0, 21), A.num(exp.value, 1, 20000)); $("[data-kg]").textContent = k ? `Cook about ${n0(k)} kg.` : ""; };
    if (sel) sel.onchange = () => { S.food.mess = sel.value; S.food(); };
    exp.oninput = calc; calc();
  };
  S["food/new"] = () => {
    const last = db.all("meals")[0] || {}, f = (n, l, h = "") => `<label>${l}${h ? ` <small>${h}</small>` : ""}<input name="${n}" type="number" inputmode="decimal" min="0" step="any" required></label>`;
    page("Add a meal", `<form><label>Mess<input name="mess" maxlength="60" value="${esc(last.mess)}" required></label><div class="two"><label>Date<input name="day" type="date" value="${today()}" max="${today()}" required></label><label>Meal<select name="meal">${opts(["Breakfast", "Lunch", "Dinner"].map((m) => [m, m]), "Lunch")}</select></label></div><div class="two">${f("people", "People who ate")}${f("cooked", "Cooked, kg")}${f("left", "Left in pots, kg")}${f("plate", "Plate waste, kg")}</div><p class="err" role="alert"></p><button class="btn main">Save meal</button></form>`, "#food");
    onForm((v) => { const m = { ...v, id: A.newId("F"), at: Date.now() }; if (!A.clean("meals", m)) return "Check the numbers: people and cooked must be more than 0, and waste cannot be more than what was cooked."; if (save("meals", m)) { S.food.mess = A.text(v.mess, 60); location.hash = "#food"; } return ""; });
  };

  S.water = () => {
    const W = A.WATER, f = (n, l, h = "") => `<label>${l}${h ? ` <small>${h}</small>` : ""}<input name="${n}" type="number" inputmode="decimal" min="0" step="any" value="${W[n]}"></label>`;
    page("Water reuse", `<div class="note">A planning estimate, not a measurement. Nothing is installed. Read the hostel's water meter before spending money.</div><label>Hostel<select data-h><option value="">Enter the numbers myself</option></select></label><form><div class="two">${f("people", "Residents")}${f("perPerson", "Water used", "litres a person a day")}</div><div class="card" aria-live="polite"><div class="big" data-save></div><div>less fresh water</div><p data-out></p></div><h2>Assumptions</h2><div class="two">${f("greyShare", "Bath and wash water", "% of use")}${f("recover", "Recovered after treatment", "%")}${f("flush", "Toilet flushing", "litres a person a day")}${f("garden", "Garden", "square metres")}${f("gardenRate", "Garden water", "litres a sq m a day")}</div></form><p class="dim">135 litres a person a day is a common Indian design figure for homes with sewers. The other values are starting guesses: change them to what you measure. Reuse only for flushing and gardens, never for drinking, cooking or washing, and have the treated water tested.</p>`);
    const form = $("form"), calc = () => { const v = {}; for (const [k, x] of new FormData(form)) v[k] = A.num(x, 0, /Share|recover/.test(k) ? 100 : 1e6, 0); const r = A.water(v); $("[data-save]").textContent = Math.round(r.saved * 100) + "%"; $("[data-out]").textContent = `Uses ${n0(r.used)} litres a day. About ${n0(r.treated)} litres could be treated; flushing and the garden need ${n0(r.need)}. Reusing ${n0(r.reused)} litres a day saves about ${n0(r.year)} thousand litres a year and needs a tank of about ${r.tank} thousand litres.`; };
    form.oninput = calc; form.onsubmit = (e) => e.preventDefault(); calc();
    mapData().then((D) => {
      const sel = app.querySelector("[data-h]");
      if (!sel || !form.isConnected) return;
      const area = (p) => { let s = 0; for (let i = 0; i < p.length; i += 2) { const j = (i + 2) % p.length; s += p[i] * p[j + 1] - p[j] * p[i + 1]; } return Math.abs(s / 2); };
      // Residents from floor area at 12 square metres each, the same rule the Sandbox uses.
      const hs = D.buildings.filter((b) => b.t === "hostel" && b.n && b.f).map((b) => ({ n: b.n, p: Math.round((area(b.r[0]) * b.f) / 12 / 10) * 10 })).filter((h) => h.p >= 50).sort((a, b) => a.n.localeCompare(b.n));
      sel.insertAdjacentHTML("beforeend", hs.map((h) => `<option value="${h.p}">${esc(h.n)} (about ${h.p})</option>`).join(""));
      sel.onchange = () => { if (sel.value) { form.people.value = sel.value; calc(); toast("Residents guessed from the floor area. Correct it if you know."); } };
    }).catch(() => {});
  };

  const BCOLS = [["Bicycle", (r) => r.id], ["State", (r) => A.BIKE[r.state]], ["Lent to", (r) => r.who], ["Since", (r) => (r.since ? new Date(r.since).toISOString() : "")], ["Trips", (r) => r.trips], ["Note", (r) => r.note], ...PLACE_COLS];
  S.bikes = () => {
    const all = db.all("bikes"), c = (s) => all.filter((b) => b.state === s).length;
    page("Shared bicycles", `${LOCAL}<p class="dim">For one lending desk with one phone. There are no locks, docks or payments behind it. Ask the university before taking any abandoned bicycle.</p><a class="btn main" href="#bikes/new">Add a bicycle</a>${all.length ? `<h2>${c("ready")} ready · ${c("out")} lent · ${c("repair")} to repair</h2>` : ""}${rows(all.map((b) => link("#bikes/" + b.id, b.note || b.id, b.state === "out" ? `${b.who} · since ${new Date(b.since).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" })}` : b.place ? b.place.name : b.id, A.BIKE[b.state], { ready: "g", out: "w", repair: "s" }[b.state])), "No bicycles yet.")}${exportBar("bikes")}`);
    bindExport("bikes", "pantnagar-bicycles", BCOLS);
  };
  S["bikes/new"] = () => {
    const st = { place: null };
    page("Add a bicycle", `<form><label>Colour, make or frame number<input name="note" maxlength="100" required></label><label>State<select name="state">${opts([["repair", "Needs repair"], ["ready", "Ready to lend"]], "repair")}</select></label>${placeField(null)}<p class="err" role="alert"></p><button class="btn main">Save bicycle</button></form>`, "#bikes");
    bindPlace(st);
    onForm((f) => { if (!st.place) return "Choose where it is kept."; const b = { ...f, ...st, id: A.newId("B"), at: Date.now(), trips: 0 }; if (save("bikes", b)) location.hash = "#bikes/" + b.id; return ""; });
  };
  S["bikes/id"] = (id) => {
    const b = db.get("bikes", id);
    if (!b) { S.bikes(); return; }
    const go = (p) => { save("bikes", { ...b, ...p }); S["bikes/id"](id); };
    page(b.note || b.id, `<div class="card"><b>${A.BIKE[b.state]}</b>${b.state === "out" ? `<p>${esc(b.who)}</p>` : ""}<p class="dim">${b.id} · ${b.place ? esc(b.place.name) : ""} · ${b.trips} ${b.trips === 1 ? "trip" : "trips"}</p></div>${b.state === "ready" ? '<form><label>Lend to<input name="who" maxlength="60" placeholder="Name and room" required autocomplete="off"></label><p class="err" role="alert"></p><button class="btn main">Lend it</button></form>' : ""}<div class="acts">${b.state === "out" ? '<button class="btn main" data-back>Returned here</button>' : ""}${b.state === "repair" ? '<button class="btn main" data-ok>Repaired and safe to ride</button>' : '<button class="btn" data-bad>Needs repair</button>'}<button class="btn stop" data-del>Delete</button></div>`, "#bikes");
    if (b.state === "ready") onForm((f) => { if (!A.text(f.who)) return "Write who is taking it."; go({ state: "out", who: f.who, since: Date.now() }); return ""; });
    if (b.state === "out") $("[data-back]").onclick = async () => { const p = await openMap({ at: b.place }); if (p) go({ state: "ready", who: "", since: 0, place: p, trips: b.trips + 1 }); };
    if (b.state === "repair") $("[data-ok]").onclick = () => go({ state: "ready" });
    else $("[data-bad]").onclick = () => go({ state: "repair", who: "", since: 0, trips: b.trips + (b.state === "out" ? 1 : 0) });
    removeBtn($("[data-del]"), () => { db.remove("bikes", id); location.hash = "#bikes"; });
  };

  const DEMO = '<div class="note demo"><b>Demo.</b> No university office is connected yet. Use a made-up name.</div>';
  const DCOLS = [["Name", (r) => r.name], ["ID", (r) => r.roll], ["Programme", (r) => A.DUES[r.prog][0]], ["Started", (r) => new Date(r.at).toISOString()], ["Cleared", (r) => { const s = A.duesState(r); return `${s.clear} of ${s.n}`; }], ["Waiting or on hold", (r) => r.steps.filter((s) => s.state !== "clear").map((s) => s.office + (s.why ? ": " + s.why : "")).join("; ")]];
  const PGS13 = "https://gbpuat.ac.in/colleges/COPS/22.10.2020_PGS-13%20Provisional%20No%20Dues%20-%20Revised.pdf";
  S.dues = () => {
    const all = db.all("dues");
    page("No dues", `${DEMO}<p style="font-size:20px"><b>Apply once, from anywhere.</b> Every office gets it at the same time. You see who cleared it, and what you still owe.</p><a class="btn main" href="#dues/new">Apply for no dues</a>${all.length ? `<h2>Requests</h2>${rows(all.map((d) => { const s = A.duesState(d); return link("#dues/" + d.id, d.name, [A.DUES[d.prog][0], d.roll].filter(Boolean).join(" · "), d.final ? "Complete" : s.held ? `${s.held} on hold` : `${s.clear} of ${s.n}`, s.held ? "s" : d.final ? "g" : "w"); }), "")}` : ""}
      <h2>The paper form today</h2>${ul(site(["Ph.D. and Master's: PGS-13", "Provisional No Dues, from the university (PDF)", PGS13]) + site(["B.Tech: College of Technology form", "PDF", "https://www.gbpuat-tech.ac.in/admin/uploads/10.06.2024_nodue_form.pdf"]))}${exportBar("dues")}`);
    bindExport("dues", "no-dues-demo", DCOLS);
  };
  S["dues/new"] = () => {
    page("Apply for no dues", `${DEMO}<form><label>Programme<select name="prog">${opts(Object.entries(A.DUES).map(([k, v]) => [k, v[0]]), "phd")}</select></label><label>Name<input name="name" maxlength="80" required autocomplete="off"></label><label>Student ID <small>(leave empty in the demo)</small><input name="roll" maxlength="30" autocomplete="off"></label><div data-pg><label>Major<input name="major" maxlength="80" autocomplete="off"></label><label>Advisor<input name="advisor" maxlength="120" autocomplete="off"></label><label>Do you live in a hostel?<select name="hostel"><option value="1">Yes</option><option value="">No</option></select></label></div><label>Any other office <small>(optional)</small><input name="other" maxlength="60" autocomplete="off"></label><p class="dim" data-to></p><p class="err" role="alert"></p><button class="btn main">Send to all offices</button></form>`, "#dues");
    const f = $("form"), list = () => [...A.DUES[f.prog.value][1].filter((o) => f.prog.value === "btech" || f.hostel.value || !/^Hostel/.test(o)), ...(A.text(f.other.value) ? [f.other.value] : [])], see = () => { $("[data-pg]").hidden = f.prog.value === "btech"; const l = list(); $("[data-to]").textContent = `Goes to ${l.length} offices: ${l.join(", ")}.`; };
    f.oninput = see; f.onchange = see; see();
    onForm((v) => { if (!A.text(v.name)) return "Write a name."; const d = { id: A.newId("D"), at: Date.now(), name: v.name, roll: v.roll, prog: v.prog, major: v.major, advisor: v.advisor, steps: list().map((office) => ({ office, state: "waiting" })) }; if (save("dues", d)) location.hash = "#dues/" + d.id; return ""; });
  };
  let duesRun = 0;
  const HOLDS = ["2 books not returned", "Mess bill unpaid", "Equipment not returned", "Room not handed over"];
  S["dues/id"] = (id, q) => {
    const d = db.get("dues", id), desk = q && q.get("as") === "office", here = () => location.hash.startsWith("#dues/" + id), again = () => { if (!here()) return; const y = scrollY; S["dues/id"](id, q); scrollTo(0, y); };
    if (!d) { S.dues(); return; }
    const s = A.duesState(d), pg = d.prog !== "btech", NAME = { waiting: ["Waiting", "w"], clear: ["✓ Cleared", "g"], held: ["On hold", "s"] }, put = (n) => { if (!db.put("dues", n)) toast("Could not save on this phone."); again(); }, done = s.all && (!pg || d.final);
    const tabs = `<div class="tabs noprint" role="tablist"><button role="tab" aria-selected="${!desk}" data-as="">Student</button><button role="tab" aria-selected="${desk}" data-as="office">Offices</button></div>`;
    const mine = d.steps.map((x, i) => ({ ...x, i })), need = mine.filter((x) => x.state === "held"), meter = `<div class="meter" role="progressbar" aria-valuemin="0" aria-valuemax="${s.n}" aria-valuenow="${s.clear}"><i style="width:${(100 * s.clear) / s.n}%"></i></div>`;
    page(d.name, `${DEMO}<p class="dim">${[A.DUES[d.prog][0], d.major, d.roll].filter(Boolean).map(esc).join(" · ")}</p>${tabs}${desk
      ? `<p class="dim">What each office would see. One tap clears it.</p><ul class="rows">${mine.map((x) => `<li><div class="row"><span><b>${esc(x.office)}</b><small>${x.told ? "Student says it is settled: " : ""}${esc(x.why)}</small></span>${x.state === "clear" ? '<span class="tag g">✓ Cleared</span>' : ""}</div><div class="acts" style="margin:0 16px 12px">${x.state === "clear" ? `<button class="btn" data-i="${x.i}" data-to="waiting">Undo</button>` : `<button class="btn" data-i="${x.i}" data-to="clear">Clear</button>${x.state === "held" ? "" : `<button class="btn" data-i="${x.i}" data-to="held">Something is due</button>`}`}</div></li>`).join("")}${pg ? `<li><div class="row"><span><b>Advisor's certificate</b><small>All offices have been asked, none is left out</small></span></div><div class="acts" style="margin:0 16px 12px"><button class="btn" data-final${s.all && !d.final ? "" : " disabled"}>${d.final ? "✓ Verified" : "Verify"}</button></div></li>` : ""}</ul>`
      : `<div class="card"><div class="big">${done ? "All clear" : `${s.clear} of ${s.n}`}</div><div>${done ? "Every office has cleared you. In this demo it is not a certificate." : s.held ? `${s.held} ${s.held === 1 ? "office needs" : "offices need"} something from you` : s.all ? "Waiting for your advisor's certificate" : "offices cleared"}</div>${meter}</div>
        ${need.length ? `<h2>What you owe</h2><ul class="rows">${need.map((x) => `<li><div class="row"><span><b>${esc(x.why)}</b><small>${esc(x.office)}</small></span>${x.told ? '<span class="tag w">Office is checking</span>' : `<button class="btn" data-told="${x.i}">Settled</button>`}</div></li>`).join("")}</ul>` : ""}
        ${s.clear || s.held ? "" : '<button class="btn main" data-run>Play the demo</button>'}
        <h2>Offices</h2><div class="offs">${mine.map((x) => `<div class="off ${x.state}"><i aria-hidden="true">${{ clear: "✓", held: "!", waiting: "…" }[x.state]}</i><b>${esc(x.office)}</b><span>${NAME[x.state][0].replace("✓ ", "")}</span></div>`).join("")}</div>${pg ? `<div class="off last ${d.final ? "clear" : "waiting"}"><i aria-hidden="true">${d.final ? "✓" : "★"}</i><b>Advisor's certificate</b><span>${d.final ? "Done" : s.all ? "Waiting" : "Opens last"}</span></div>` : ""}`}
      <div class="acts noprint">${pg ? `<a class="btn" href="#dues/form?r=${d.id}">Print filled PGS-13</a>` : ""}<button class="btn stop" data-del>Delete</button></div>`, "#dues");
    for (const b of app.querySelectorAll("[data-as]")) b.onclick = () => { duesRun++; location.hash = `#dues/${id}${b.dataset.as ? "?as=office" : ""}`; };
    for (const b of app.querySelectorAll("[data-to]")) b.onclick = () => {
      const i = +b.dataset.i;
      if (b.dataset.to !== "held") { put(A.duesSet(d, i, b.dataset.to)); return; }
      const box = b.parentElement; box.innerHTML = `${HOLDS.map((h) => `<button class="btn" data-h>${h}</button>`).join("")}<input maxlength="160" placeholder="Or write what is due, then Enter" aria-label="What is due">`;
      for (const h of box.querySelectorAll("[data-h]")) h.onclick = () => put(A.duesSet(d, i, "held", h.textContent));
      $("input", box).onkeydown = (e) => { if (e.key === "Enter" && e.target.value.trim()) put(A.duesSet(d, i, "held", e.target.value)); };
    };
    const fin = $("[data-final]"); if (fin) fin.onclick = () => put({ ...d, final: Date.now() });
    // While the demo plays, an office that was told "settled" clears it by itself.
    for (const b of app.querySelectorAll("[data-told]")) b.onclick = () => { const i = +b.dataset.told, run = duesRun; put(A.duesTold(d, i)); if (S.duesPlayed === id) setTimeout(() => { const n = db.get("dues", id); if (run !== duesRun || !here() || !n || !n.steps[i].told) return; const m = A.duesSet(n, i, "clear"); put(m); if (pg && m.steps.every((x) => x.state === "clear")) setTimeout(() => { const z = db.get("dues", id); if (run === duesRun && here() && z && z.steps.every((x) => x.state === "clear")) put({ ...z, final: Date.now() }); }, 1600); }, 1800); };
    const play = $("[data-run]");
    if (play) play.onclick = () => {
      const run = ++duesRun, hold = { "University library": HOLDS[0], [d.steps.some((x) => x.office === "Hostel manager") ? "Hostel manager" : "Department store"]: d.steps.some((x) => x.office === "Hostel manager") ? HOLDS[1] : HOLDS[2], "College library": HOLDS[0] };
      S.duesPlayed = id; play.disabled = true; play.textContent = "Offices are answering…";
      const next = (k) => setTimeout(() => { const n = db.get("dues", id); if (run !== duesRun || !here() || !n || !n.steps[k]) return; put(A.duesSet(n, k, hold[n.steps[k].office] ? "held" : "clear", hold[n.steps[k].office])); next(k + 1); }, 650);
      next(0);
    };
    removeBtn($("[data-del]"), () => { db.remove("dues", id); location.hash = "#dues"; });
  };
  // The university's own form with the student's part filled in. Every signature is left empty, to be signed on paper.
  S["dues/form"] = (_, q) => {
    const d = db.get("dues", q.get("r"));
    if (!d || d.prog === "btech") { S.dues(); return; }
    const has = (o) => d.steps.some((x) => x.office === o), cell = (label, o) => `<td>${label}</td><td>${has(o) ? "" : "Not applicable"}</td>`, other = d.steps.filter((x) => !A.DUES.phd[1].includes(x.office)).map((x) => x.office).join(", ");
    page("PGS-13, filled", `<p class="noprint">Your part is filled in. Print two copies and get them signed. The signatures stay empty.</p><button class="btn main noprint" data-print>Print or save as PDF</button>
      <div class="paper"><p style="text-align:right">PGS-13 (Revised)</p><h3>COLLEGE OF POST GRADUATE STUDIES<br>G.B. Pant University of Agriculture &amp; Technology, Pantnagar-263145 (U.S. Nagar)</h3><p style="text-align:center">(To be submitted in duplicate)<br><b>PROVISIONAL ‘NO DUES’ PROFORMA</b></p>
      <p>Name of the Student: <u>${esc(d.name)}</u></p><p>ID No.: <u>${esc(d.roll) || "&emsp;".repeat(8)}</u></p><p>Degree Programme: <u>${A.DUES[d.prog][0]}</u> &emsp; Major: <u>${esc(d.major) || "&emsp;".repeat(8)}</u></p><p>Name of the Advisor (with designation and department): <u>${esc(d.advisor) || "&emsp;".repeat(10)}</u></p><p style="text-align:right;margin-top:34px">Signature of Student</p>
      <table>${[[["Advisor", "Advisor"], ["Head of the Deptt.", "Head of the Department"]], [["Deptt. Lab I/C", "Department laboratory"], ["Deptt. Store", "Department store"]], [["Deptt. Library", "Department library"], ["College Store/ Related Field", "College store or related field"]], [["Hostel Manager", "Hostel manager"], ["Hostel Warden", "Hostel warden"]], [["University Library", "University library"], ["Comptroller", "Comptroller"]]].map((x) => `<tr>${x.map((c) => cell(...c)).join("")}</tr>`).join("")}<tr><td>Any other${other ? ": " + esc(other) : ""}</td><td colspan="3"></td></tr></table>
      <p style="text-align:center"><b>Certificate of Advisor</b></p><p>Verified that the Provisional ‘NO DUES’ have been obtained from all the concerned/related fields and no concerned Lab./Deptt. has been left from obtaining ‘NO DUES’.</p><p style="text-align:right;margin-top:40px">Signature of the Advisor<br>(with seal)</p></div>
      <p class="dim noprint">Typed from the <a href="${PGS13}" target="_blank" rel="noopener">university's form</a>. If your office wants the original sheet, print that one.</p>`, "#dues/" + d.id);
    $("[data-print]").onclick = () => print();
  };

  // The 12 suggested themes of the university's ADD VALUE 2026 notice, and what this project really has for each.
  const THEMES = [
    ["Waste recycling", "Plan bins on the map; report full bins. No collection or recycling."],
    ["Wi-Fi in hostels", "Estimate coverage and access points; note weak spots. No equipment installed, no measurements yet."],
    ["Vending machines", "Plan where they go and who can reach them. No machines."],
    ["Water recycling", "Estimate for one hostel. No treatment plant."],
    ["Bicycle sharing", "Plan docks; a lending list for one desk. No bicycles, docks or locks."],
    ["Landscaping", "Draw gardens and trees in 3D. Nothing planted."],
    ["No dues", "A working demo for Ph.D., Master's and B.Tech on one phone. Not connected to any office."],
    ["Campus lighting", "Estimate light on roads; report broken lights. Lamps shown in 3D are illustrations."],
    ["Tree tagging", "Record trees and print QR tags. Trees in 3D come from satellite data and have no species."],
    ["Clean and green", "Reports and tree lists on this phone. No cleaning team is connected."],
    ["Food waste", "Weighing log and cooking estimate. No food is collected."],
    ["Monkeys and stray animals", "Sighting notes only. No animal-care team is connected."],
  ];
  S.about = () => page("What is real", `<p class="dim">Photos of the Darma valley, Kumaon: <a href="${A.PHOTO.dawn}" target="_blank" rel="noopener">Panchachuli at sunrise</a> and <a href="${A.PHOTO.day}" target="_blank" rel="noopener">the trail with rhododendrons</a>, by ${A.PHOTO.by}, <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noopener">CC BY-SA 4.0</a>, cropped and recoloured. The same licence applies to our versions.</p><p>Only the tuk-tuk map shares live positions, and only while a driver is on duty. It is a trial. ${A.cloud.on ? "The campus market is shared: everyone who registers sees the offers. Phone numbers and emails are not checked yet, so a name is only what someone typed, and only the two people in a conversation see its messages. Your name, email, college and year are kept in the app's database. Groups are shared too: people in them see each other's name, degree, year, department, lab and work. Ask Pantnagar is a preview on your own phone." : "The campus market, Ask Pantnagar and My groups are previews on your own phone: registering is not open yet, and a market offer reaches others only through its link."} The market takes no payments. Student services are links to the university's own sites, and exam dates are copied from its PDF. Some course outlines come from the university's 2022 mechanical curriculum, the others are written by students. No teacher has checked the ready-made questions. Everything else is a planning estimate, a demo, or a list on your own phone.</p><h2>The 12 campus themes</h2><ul class="rows">${THEMES.map(([a, b]) => `<li><div class="row"><span><b>${a}</b><small>${b}</small></span></div></li>`).join("")}</ul><h2>Who makes it? Viplav.</h2><p><b>\u0935\u093f\u092a\u094d\u0932\u0935</b> means revolution. Viplav builds technology for the way we really live and speak, with Hindi, Telugu, Lambadi and English mixed in one sentence.</p><p>Pantnagar Campus is made in the same spirit: by students, for our own campus.</p><p class="dim">Themes from the university's ADD VALUE 2026 competition notice. The university has not approved or checked this app. Map: © OpenStreetMap contributors, Overture, Google.</p>`);
  S.backup = () => {
    page("Backup", `<p>Clearing the browser deletes your lists. Save a file now and then, or use it to move lists to another phone.</p><div class="acts"><button class="btn" data-out>Save a backup file</button><button class="btn" data-in>Add from a file</button><input type="file" accept=".json,application/json" hidden></div><p class="dim">The file holds everything you entered, including names. Share it only with people who should see them.</p>`);
    $("[data-out]").onclick = () => download(`pantnagar-campus-${today()}.json`, "application/json", db.backup());
    const f = $("input"); $("[data-in]").onclick = () => f.click();
    f.onchange = async () => { const file = f.files[0]; f.value = ""; if (!file) return; const n = file.size > 2e7 ? null : db.restore(await file.text()); toast(n == null ? "That file could not be added." : `${n} new ${n === 1 ? "record" : "records"} added`); };
  };

  // --- Landing page: what a person sees who opens the link in a browser ------------------------------------------
  // Installed, or a classmate's shared outline or offer: straight in. Otherwise: what this is, and one Install button.
  // With "Desktop site" on, Chrome does not say Android: phone-size.js has noticed the finger and the tall screen.
  const UA = navigator.userAgent, ANDROID = /Android/i.test(UA) || !!window.PHONE_AS_DESKTOP, IOS = /iPhone|iPad|iPod/i.test(UA) || (/Macintosh/.test(UA) && navigator.maxTouchPoints > 1);
  const INAPP = /; wv\)|FBAN|FBAV|Instagram|WhatsApp|Line\//i.test(UA), installed = () => ["standalone", "fullscreen", "minimal-ui"].some((m) => matchMedia(`(display-mode: ${m})`).matches) || navigator.standalone === true;
  const STEPS = (list) => `<ol class="steps">${list.map((x) => `<li>${x}</li>`).join("")}</ol>`;
  // On Android only Google Chrome is sure to make a real app. Other browsers (Firefox, Edge, Opera, Brave, phone makers' own,
  // Samsung's on other phones) often put a mere shortcut on the home screen, even when they offer to "install".
  const BRANDS = navigator.userAgentData && navigator.userAgentData.brands, CHROME = !INAPP && !navigator.brave && (BRANDS && BRANDS.length ? BRANDS.some((b) => b.brand === "Google Chrome") : A.isChrome(UA));
  const viaChrome = ANDROID && !IOS && !CHROME;
  // The same screen in Chrome. The part after # cannot travel in such a link, so it goes as ?go= and is put back on arrival.
  const inChrome = (install) => { const here = location.href.split(/[?#]/)[0], go = location.hash.slice(1), q = new URLSearchParams({ ...(install ? { install: 1 } : {}), ...(A.goodScreen(go) ? { go } : {}) }).toString(), back = here + "?" + (install ? q + "&nochrome=1" : q); return `intent://${here.replace(/^https?:\/\//, "")}${q ? "?" + q : ""}#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=${encodeURIComponent(back)};end`; };
  const came = new URLSearchParams(location.search), arrived = { install: came.has("install"), nochrome: came.has("nochrome") };
  if (came.has("install") || came.has("go")) { const g = came.get("go") || location.hash.slice(1); history.replaceState(null, "", location.pathname + (A.goodScreen(g) ? "#" + g : "")); }
  // Sign-in, account and the shared market (cloudui.js). Off until registering is enabled in Supabase.
  A.dropLocal = (id) => db.remove("offers", id);
  A.peopleScreens({ S, app, $, page, esc, ul, icon, toast, onForm });
  A.surveyScreens({ S, app, $, page, esc, ul, icon, toast, onForm });
  A.watchScreens({ S, app, page, esc, icon });
  A.wantedScreens({ S, app, $, page, esc, ul, icon, shrink, share, toast, onForm, removeBtn });
  A.caseScreens({ S, page, esc });
  A.gymScreens({ S, app, page, esc, toast });
  A.chatScreens({ S, app, $, page, esc, ul, icon, toast });
  A.shopScreens({ S, app, $, page, esc, ul, icon, toast, onForm, share, openMap });
  A.usageScreens({ S, app, $, page, esc, ul, toast });
  A.safetyScreens({ S, app, $, page, esc, ul, toast });
  A.hubScreens({ S, app, $, page, esc, ul, icon, toast, onForm, share });
  A.idScreens({ S, app, $, page, esc, ul, icon, toast, onForm });
  A.teamScreens({ S, app, $, page, esc, ul, icon, toast, onForm, removeBtn });
  A.talkScreens({ S, app, $, page, esc, icon, share, toast, onForm });
  A.cloudScreens({ S, app, $, page, esc, ul, opts, icon, kindBar, shrink, share, toast, onForm, removeBtn, local: () => db.all("offers"), inapp: INAPP && !installed(), chrome: () => (IOS ? inSafari() : inChrome()), go: () => go(), more: () => `<h2>More</h2>${ul([["#news", "Notices", "News for everybody"], ["#more", "Everything else", "Certificates, library, tools to try"], ["#about", "What is real", "What works, and who makes this"], ["#backup", "Backup", "Save or move your lists"]].map(([h, t, x]) => link(h, t, x)).join(""))}<button class="btn" data-install hidden>Install the app</button>` });
  // Leaves the browser inside Instagram and the like. Works from about iOS 17; older ones copy the link.
  const inSafari = () => "x-safari-" + location.href;
  // Apple gives web pages no install button, so this shows the exact taps for the browser in use. From version 26,
  // Safari keeps Share behind the three dots.
  function guide(title, steps, after, film) {
    const box = document.createElement("dialog"); box.id = "guide"; box.setAttribute("aria-labelledby", "guide-h");
    if (film) box.className = "filmed"; box.innerHTML = `${film ? "" : '<img src="logo-poster-192.png" alt="" width="76" height="76">'}<h2 id="guide-h" tabindex="-1" autofocus>${title}</h2>${film ? "<div data-film></div>" : ""}<ol>${steps.map((x) => `<li><span>${x}</span></li>`).join("")}</ol>${after}<button class="btn" data-x>Close</button>`;
    document.body.append(box); box.onclose = () => box.remove(); $("[data-x]", box).onclick = () => box.close(); box.showModal(); if (film) A.playFilm($("[data-film]", box), film); return box;
  }
  const iosGuide = () => {
    const pic = (d) => `<svg class="ios" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const SHARE = pic('<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>'), DOTS = pic('<path d="M5 12h.01M12 12h.01M19 12h.01" stroke-width="4"/>'), PLUS = pic('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>');
    const chrome = /CriOS/.test(UA), other = /FxiOS|EdgiOS|OPiOS|OPT\//.test(UA), stuck = INAPP || /GSA\//.test(UA) || !/Safari\//.test(UA), v = +(/Version\/(\d+)/.exec(UA) || [])[1] || 0;
    const add = [`Scroll down and tap <b>Add to Home Screen</b> ${PLUS}`, "Tap <b>Add</b> at the top right"];
    const steps = stuck ? ["Tap <b>Open in Safari</b> below", "Tap <b>Install the app</b> there"]
      : chrome ? [`Tap <b>Share</b> ${SHARE} at the top, beside the address`, ...add] : other ? [`Open the browser menu and tap <b>Share</b> ${SHARE}`, ...add]
      : v >= 26 ? [`Tap the <b>three dots</b> ${DOTS} next to the address bar`, `Tap <b>Share</b> ${SHARE}`, ...add] : [`Tap <b>Share</b> ${SHARE} in the Safari bar`, ...add];
    const box = guide(stuck ? "Open it in Safari first" : "Install on iPhone", steps, stuck ? `<a class="btn main" href="${esc(inSafari())}">Open in Safari</a><button class="btn" data-copy>Nothing opens? Copy the link</button>` : `<p>Then open <b>Pantnagar</b> from your home screen${A.cloud.session ? " and log in once more with the same number and PIN" : ""}.</p><p class="dim">${!chrome && !other && v >= 26 ? "Do you already see Share? Then skip step 1. " : ""}Not in the list? Tap <b>View More</b> or scroll to the end.</p>`, stuck ? "inapp" : chrome ? "ioschrome" : other ? "iosother" : v >= 26 ? "safari26" : "safari");
    // An arrow towards the button that has to be tapped first: Safari's is at the bottom, Chrome's at the top.
    if (!stuck && !other && !/iPad|Macintosh/.test(UA)) { box.classList.add(chrome ? "to-top" : v >= 26 ? "to-right" : "to-mid"); box.insertAdjacentHTML("beforeend", '<i class="point" aria-hidden="true"></i>'); }
    const c = $("[data-copy]", box); if (c) c.onclick = async () => { const u = location.href.split(/[?#]/)[0]; try { await navigator.clipboard.writeText(u); c.textContent = "Copied. Now open Safari"; } catch { c.outerHTML = `<input readonly aria-label="Link" value="${esc(u)}">`; } };
  };
  // Installing: Chrome's own question where it exists, otherwise the exact taps.
  const canInstall = () => web && !installed() && !A.haveApp && (!!installer || IOS || ANDROID);
  const OLD = '<p class="dim">Already have a Pantnagar icon that opens in a browser? That is only a shortcut. Hold it, tap <b>Remove</b>, then install.</p>';
  const chromeGuide = (none) => {
    const box = guide(none ? "Chrome did not open" : "Install it with Chrome", none ? ["Get Chrome from the Play Store", "Open this page in Chrome", "Tap <b>Install the app</b>"] : ["Open this page in Chrome", "Tap <b>Install the app</b> there", "Log in with the same number or email"],
      `<p>Other browsers often add only a shortcut, not the real app.</p>${none ? '<a class="btn main" href="https://play.google.com/store/apps/details?id=com.android.chrome">Get Chrome</a>' : `<a class="btn main" href="${esc(inChrome(true))}">Open in Chrome</a>`}<button class="btn" data-copy>Copy the link</button>${OLD}${none ? "" : '<p class="dim">Nothing opens? <a href="https://play.google.com/store/apps/details?id=com.android.chrome">Get Chrome</a>, or copy the link and paste it there.</p>'}`, none ? "" : "tochrome");
    const c = $("[data-copy]", box); c.onclick = async () => { const u = location.href.split("?")[0]; try { await navigator.clipboard.writeText(u); c.textContent = "Copied. Paste it in Chrome"; } catch { c.outerHTML = `<input readonly aria-label="Link" value="${esc(u)}">`; } };
  };
  // In a browser tab although the app is on this phone: a thin line at the top leads back into the app. Without the app it installs it.
  A.isApp = installed; A.haveApp = false;
  const intoApp = () => { const u = location.href.split(/[?#]/)[0].replace(/^https?:\/\//, ""), g = location.hash.slice(1); location.href = `intent://${u}${A.goodScreen(g) ? "?" + new URLSearchParams({ go: g }) : ""}#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;end`; setTimeout(() => { if (!document.hidden) toast("Close this tab and open Pantnagar from your home screen."); }, 1600); };
  const tabLine = () => {
    let b = document.getElementById("tabline"); const on = web && !installed() && !INAPP && (ANDROID || IOS) && !!A.cloud.session && !document.querySelector(".gate"); if (!on) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement("button"); b.id = "tabline"; b.type = "button"; app.before(b); }
    b.innerHTML = A.haveApp ? "<span>You are in the browser</span><b>Open the app</b>" : "<span>Full screen, with message alerts</span><b>Install the app</b>"; b.onclick = () => (A.haveApp ? intoApp() : install());
  };
  if (ANDROID && web && !installed() && navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then((l) => { if (l.length) { A.haveApp = true; bindInstall(); tabLine(); } }).catch(() => {});
  const install = async () => {
    // If Chrome opens, this page goes to the back and the guide is never seen.
    if (viaChrome) { location.href = inChrome(true); setTimeout(() => { if (!document.hidden && !document.querySelector("dialog[open]")) chromeGuide(); }, 1200); return; }
    if (installer) { const i = installer; installer = null; await i.prompt(); return; }
    if (IOS) iosGuide(); else guide("Install the app", ["Tap <b>\u22ee</b> at the top right of Chrome", "Tap <b>Add to Home screen</b>, then <b>Install</b>"], `<p class="dim">Already installed? Open <b>Pantnagar</b> from your home screen.</p>${OLD}`, "chrome");
  };
  // Sent here from another browser to install.
  const arrive = () => {
    // On an iPhone inside Instagram or Facebook nothing can be installed, so the way out is shown at once, one time a day.
    if (IOS && INAPP && web) { const K = "pantnagar-app:v1:out", d = new Date().toDateString(); try { if (localStorage.getItem(K) === d) return; localStorage.setItem(K, d); } catch { /* shown again */ } iosGuide(); return; }
    // The first visit in a browser without an install button of its own: how to install is shown at once, one time.
    if (web && !installed() && !arrived.install && (IOS || viaChrome)) { const K = "pantnagar-app:v1:shown-how"; let seen; try { seen = localStorage.getItem(K); if (!seen) localStorage.setItem(K, "1"); } catch { seen = "1"; } if (!seen) setTimeout(() => { if (!document.querySelector("dialog[open]") && !document.hidden && !A.haveApp) (IOS ? iosGuide : chromeGuide)(); }, 1500); return; }
    if (!arrived.install || installed() || !web) return;
    if (viaChrome) { if (arrived.nochrome) chromeGuide(true); return; }
    if (!ANDROID) return;
    const box = guide("One more tap", ["Tap <b>Install the app</b>", "Open <b>Pantnagar</b> from your home screen", "Log in with the same number or email"], `<button class="btn main" data-go>Install the app</button>${OLD}`);
    $("[data-go]", box).onclick = () => { box.close(); install(); };
  };
  const invite = () => share("Pantnagar Campus", `Exam dates, tuk-tuks, fees, a campus market and more, in one app for Pantnagar. Free, made by students.\n${location.href.split(/[?#]/)[0]}`);
  // Why to install, shown where it helps. "Later" keeps it away for two days.
  const LATER = "pantnagar-app:v1:install-later";
  const putCard = (box) => {
    let until = 0; try { until = +localStorage.getItem(LATER) || 0; } catch { /* storage is blocked */ }
    if (!box || !canInstall() || Date.now() < until) return;
    box.innerHTML = `<section class="put"><div class="mini" aria-hidden="true">${"<i></i>".repeat(5)}<img src="logo-poster-192.png" alt=""><i></i><i></i></div><div><h2>Keep Pantnagar one tap away</h2><p>Full screen like any app. Exam dates open without internet. Your phone tells you when someone messages.</p><button class="btn main" data-install>Install the app</button><button class="plain" data-no>Later</button></div></section>`;
    $("[data-no]", box).onclick = () => { try { localStorage.setItem(LATER, String(Date.now() + 1728e5)); } catch { /* shown again next time */ } box.innerHTML = ""; }; bindInstall();
  };
  const bindInstall = () => { for (const b of document.querySelectorAll("[data-install]")) { b.hidden = !canInstall(); b.onclick = install; if (viaChrome) b.textContent = "Install with Chrome"; } };
  A.install = { bind: bindInstall };

  // --- The bar at the bottom ------------------------------------------------------------------------------------
  const dock = document.getElementById("dock"), DOCK = [["home", "home", "Home"], ["learn", "study", "Study"], ["videos", "compass", "Explore"], ["market", "market", "Market"], ["groups", "people", "People"]];
  dock.innerHTML = DOCK.map(([k, i, t]) => `<a href="#${k}" data-d="${k}"${k === "videos" ? ' class="mid"' : ""}>${k === "groups" ? A.UI.people : glyph(i)}${t}${k === "groups" ? '<span class="count" data-unread hidden></span>' : ""}</a>`).join("");
  const TAB = { home: "home", learn: "learn", exams: "learn", market: "market", wanted: "market", chats: "groups", groups: "groups", people: "groups", person: "groups", circles: "groups", id: "groups", me: "home", more: "home", about: "home", backup: "home", find: "home", videos: "videos", reels: "videos", photos: "videos", talk: "videos", club: "videos" };
  const showDock = (on) => {
    dock.hidden = !on; document.body.classList.toggle("docked", on);
    for (const a of dock.children) if (a.dataset.d === TAB[where[0]]) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current");
    if (on) A.badge(dock.querySelector("[data-unread]"));
  };
  const field = (e) => e.target.matches && e.target.matches("input:not([type=file],[type=radio],[type=checkbox]), textarea");
  addEventListener("focusin", (e) => { if (field(e) && matchMedia("(pointer: coarse)").matches) document.body.classList.add("typing"); });
  addEventListener("focusout", () => document.body.classList.remove("typing"));

  function go() {
    const [path, query = ""] = location.hash.slice(1).split("?"), [a, b] = path.split("/");
    const f = a === "join" ? null : b ? S[a + "/" + b] || S[a + "/id"] : S[a];
    where = f ? [a, b || ""] : ["home", ""];
    document.getElementById("pick").hidden = true;
    app.onclick = null; app.classList.remove("chatting");
    const first = A.gate();
    if (first) first(); else (f || S.home)(b, new URLSearchParams(query));
    showDock(!first && !((a === "chats" || a === "groups" || (a === "market" && b !== "new")) && b));
    scrollTo(0, 0);
    tabLine();
    if (go.ran && !(f === S.find && document.activeElement && document.activeElement.matches("input"))) { const h = $("h1"); if (h) h.focus({ preventScroll: true }); }
    go.ran = true;
  }
  // The next screen is there at once, then slides the last bit into place: in from the right, back from the left, and no
  // movement between the tabs of the dock. No pictures of the old and new screen are taken; that froze slower phones.
  let swiped = false;
  const calmly = matchMedia("(prefers-reduced-motion: reduce)");
  addEventListener("click", (e) => { const a = e.target.closest && e.target.closest("a, button"); if (a) go.tapped = a.closest("#dock") ? "tab" : "in"; }, true);
  addEventListener("popstate", (e) => { swiped = !!e.hasUAVisualTransition; });
  const move = () => {
    const way = go.tapped, still = swiped || way === "tab" || calmly.matches || document.hidden || !app.animate; swiped = false;
    go(); go.tapped = "";
    if (!still) app.animate([{ transform: `translateX(${way ? 22 : -22}px)`, opacity: 0.5 }, { transform: "none", opacity: 1 }], { duration: 150, easing: "cubic-bezier(.2,.8,.3,1)" });
  };
  let installer = null;
  addEventListener("beforeinstallprompt", (e) => { e.preventDefault(); installer = e; bindInstall(); const b = $("[data-put]"); if (b && !b.innerHTML) putCard(b); });
  addEventListener("appinstalled", () => { installer = null; bindInstall(); toast("Installed. Open Pantnagar from your home screen."); });
  addEventListener("hashchange", move);
  const known = () => [A.cloud.on, !!A.cloud.session, !!(A.cloud.profile && A.cloud.profile.ready), ...["role", "admin", "confirmed", "listed"].map((k) => A.cloud.profile && A.cloud.profile[k])].join(), before = known(), returning = /[?&](code|error)=/.test(location.search);
  if (returning) app.innerHTML = '<p style="padding:40vh 0;text-align:center">Signing in…</p>'; else go();
  arrive();
  // The ways to log in may have changed since the last visit: draw them again, unless someone is already typing.
  const ways = () => !!A.cloud.ways.google + "," + !!A.cloud.ways.password, shown = ways();
  if (web) A.cloud.start({ installed: installed() }).then(() => { if (returning || known() !== before || (ways() !== shown && !A.cloud.session && !$("form"))) go(); });
  // An installed app can stay open for days. Look for a new version whenever it comes back to the front, and load it
  // only on the home screen, where nothing typed can be lost.
  if ("serviceWorker" in navigator && web) {
    const sw = navigator.serviceWorker, had = !!sw.controller;
    let fresh = false;
    const swap = () => { if (fresh && (!location.hash || location.hash === "#home") && !document.querySelector('dialog[open]')) { fresh = false; location.reload(); } };
    sw.register("sw.js", { updateViaCache: "none" }).then((r) => document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible") { r.update().catch(() => {}); swap(); } })).catch(() => {});
    sw.addEventListener("controllerchange", () => { if (had) { fresh = true; swap(); } });
    addEventListener("hashchange", swap);
  }
})();
