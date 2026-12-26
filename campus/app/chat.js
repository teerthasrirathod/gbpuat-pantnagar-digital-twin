/* One conversation screen for two people, an offer and a group: sent, delivered and seen, times, replies, reactions, photos, taking back,
   typing, and a look that each person chooses. Who may read, write or change what is decided in the database
   (supabase/migrations/20261226_chat.sql). The live line only says "something changed" or "is typing"; the words are fetched after that. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud;
  // --- Small rules, tested in tools/app.test.mjs ---
  A.tickOf = (m) => (m.fail ? "fail" : m.wait ? "wait" : m.seen ? "seen" : m.got ? "got" : "sent");
  A.TICK = { fail: "Not sent", wait: "Sending", sent: "Sent", got: "Delivered", seen: "Seen" };
  A.hm = (t) => new Date(t).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
  A.dayName = (t, now = Date.now()) => { const d = new Date(t), n = new Date(now), y = new Date(now); y.setDate(y.getDate() - 1); return d.toDateString() === n.toDateString() ? "Today" : d.toDateString() === y.toDateString() ? "Yesterday" : d.toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short", ...(d.getFullYear() === n.getFullYear() ? {} : { year: "numeric" }) }); };
  A.hereText = (h, now = Date.now()) => { if (!h) return ""; if (h === "now") return "Online"; const d = A.dayName(h, now); return `Last seen ${d === "Today" ? "" : d === "Yesterday" ? "yesterday, " : d + ", "}${A.hm(h)}`; };
  // Links in a message. The text is already made safe; a link to one of our groups becomes a button.
  const cutUrl = (u) => { const t = u.replace(/^https:\/\/(www\.)?/, "").replace(/&(amp|#38);/g, "&"); return (t.length > 42 ? t.slice(0, 41) + "…" : t).replace(/&/g, "&amp;"); };
  A.chatText = (safe) => A.groupLinks(safe).replace(/(^|[\s(])(https:\/\/[^\s<>"]+[^\s<>".,;:!?)])/g, (_, a, u) => `${a}<a href="${u}" target="_blank" rel="noopener">${cutUrl(u)}</a>`);
  A.LOOK = { walls: [["plain", "Plain"], ["dots", "Dots"], ["weave", "Ringal"], ["aipan", "Aipan"], ["paper", "Paper"], ["dawn", "Dawn"], ["field", "Fields"], ["night", "Night"], ["photo", "Your photo"]], tones: [["blue", "Blue"], ["green", "Green"], ["violet", "Violet"], ["rose", "Rose"], ["teal", "Teal"], ["ink", "Black"]], shapes: [["round", "Round"], ["soft", "Soft"], ["sharp", "Sharp"]] };
  A.lookOf = (all, key) => { const b = { wall: "plain", tone: "blue", shape: "round", ...((all && all[""]) || {}), ...((all && all[key]) || {}) }, ok = (l, v, d) => (l.some((x) => x[0] === v) ? v : d); return { wall: ok(A.LOOK.walls, b.wall, "plain"), tone: ok(A.LOOK.tones, b.tone, "blue"), shape: ok(A.LOOK.shapes, b.shape, "round") }; };

  if (typeof document === "undefined") return;   // the tests need only the rules above
  const read = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) || d; } catch { return d; } }, write = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is full or blocked */ } };

  // --- The live line: one connection for the whole app, closed while the app is in the background ---
  const line = (() => {
    const subs = new Map(); let ws = null, ref = 0, wait = 1000, beat = 0, later = 0, opening = false, away = 0;
    const put = (topic, event, payload, join) => { if (ws && ws.readyState === 1) ws.send(JSON.stringify({ topic, event, payload, ref: String(++ref), join_ref: join || null })); };
    const join = (t, s) => { s.ref = String(ref + 1); put(t, "phx_join", { config: { broadcast: { self: false, ack: false }, presence: { key: "" }, private: false } }, s.ref); };
    const shut = () => { clearInterval(beat); clearTimeout(later); const w = ws; ws = null; for (const s of subs.values()) s.ok = false; if (w) { w.onclose = null; w.close(); } };
    const open = async () => {
      if (ws || opening || !subs.size || document.hidden || !navigator.onLine || !window.WebSocket) return; opening = true;
      try { const c = await C.config(), w = new WebSocket(`${c.supabaseUrl.replace(/^http/, "ws")}/realtime/v1/websocket?${new URLSearchParams({ apikey: c.supabaseAnonKey, vsn: "1.0.0" })}`); ws = w;
        w.onopen = () => { wait = 1000; for (const [t, s] of subs) join(t, s); beat = setInterval(() => put("phoenix", "heartbeat", {}), 25000); };
        w.onmessage = (e) => { let m; try { m = JSON.parse(e.data); } catch { return; } const s = subs.get(m.topic); if (!s) return;
          if (m.event === "phx_reply" && m.ref === s.ref) { s.ok = m.payload && m.payload.status === "ok"; if (s.ok && s.again) for (const f of s.fns) f("new", {}); s.again = true; }
          else if (m.event === "phx_error" || m.event === "phx_close") { s.ok = false; setTimeout(() => subs.has(m.topic) && join(m.topic, s), 4000); }
          else if (m.event === "broadcast" && m.payload) for (const f of [...s.fns]) f(m.payload.event, m.payload.payload || {}); };
        w.onclose = () => { clearInterval(beat); if (ws === w) ws = null; for (const s of subs.values()) s.ok = false; clearTimeout(later); if (subs.size) { later = setTimeout(open, wait); wait = Math.min(wait * 2, 60000); } };
      } catch { /* the slow way still works */ } finally { opening = false; }
    };
    document.addEventListener("visibilitychange", () => { clearTimeout(away); if (document.hidden) away = setTimeout(shut, 20000); else open(); });
    addEventListener("online", open); addEventListener("offline", shut);
    return {
      on(name, fn) { const t = "realtime:c-" + name; let s = subs.get(t); if (!s) { s = { fns: new Set(), ok: false }; subs.set(t, s); if (ws && ws.readyState === 1) join(t, s); else open(); } s.fns.add(fn); return () => { s.fns.delete(fn); if (!s.fns.size && subs.get(t) === s) { subs.delete(t); put(t, "phx_leave", {}, s.ref); if (!subs.size) shut(); } }; },
      say(name, event, payload) { const t = "realtime:c-" + name, s = subs.get(t); if (s && s.ok) put(t, "broadcast", { type: "broadcast", event, payload }, s.ref); },
      ok: (name) => !!(subs.get("realtime:c-" + name) || {}).ok,
    };
  })();
  A.line = line;

  // --- What is written but not sent yet stays on the phone and goes out when there is a connection ---
  const BOX = "pantnagar-app:v1:outbox", pics = new Map(); let sending = false; const told = new Set();
  const box = () => { const b = read(BOX, null); return b && b.uid === C.uid() ? b.list : []; }, keep = (list) => { write(BOX, { uid: C.uid(), list }); for (const f of told) f(); };
  const change = (n, v) => keep(box().map((m) => (m.nonce === n ? { ...m, ...v } : m)));
  A.flush = async () => {
    if (sending || !C.session || !navigator.onLine) return; sending = true;
    try { for (;;) { const m = box().find((x) => !x.fail); if (!m) break;
      try { await C.chatSend(m.k, m.body, m.reply && m.reply.id, "", m.nonce); const got = [...told].map((f) => f(m.k)); await Promise.all(got); keep(box().filter((x) => x.nonce !== m.nonce)); setTimeout(() => pics.delete(m.nonce), 60000);
      } catch (e) { if (e.offline || e.status >= 500 || e.message === "signed out") { setTimeout(A.flush, 6000); break; } change(m.nonce, { fail: C.say(e) }); } } } finally { sending = false; }
  };
  addEventListener("online", () => setTimeout(A.flush, 500));

  // --- Photos of a conversation: fetched with the person's own permission, kept while the app is open ---
  const shots = new Map(); const shot = async (path) => { if (!shots.has(path)) shots.set(path, C.privateFile("chat", path).then((b) => URL.createObjectURL(b)).catch((e) => { shots.delete(path); throw e; })); return shots.get(path); }, ready = new Map();

  // --- The look: on this phone only ---
  const LOOKS = "pantnagar-app:v1:looks", wallKey = (k) => "wall-" + (k || "all"); let wallUrl = {};
  const wallPhoto = async (k) => { for (const x of [k, ""]) { if (wallUrl[x]) return wallUrl[x]; try { const r = await (await caches.open("pantnagar-wall")).match(wallKey(x)); if (r) return (wallUrl[x] = URL.createObjectURL(await r.blob())); } catch { /* no storage */ } } return ""; };
  A.putLook = async (app, key) => { const l = A.lookOf(read(LOOKS, {}), key); app.dataset.tone = l.tone; app.dataset.shape = l.shape; app.classList.toggle("walled", l.wall !== "plain"); const w = app.querySelector(".wall"); if (!w) return; w.className = "wall w-" + l.wall; w.style.backgroundImage = ""; if (l.wall === "photo") { const u = await wallPhoto(key); if (u) w.style.backgroundImage = `url("${u}")`; } };

  A.chatScreens = ({ S, app, $, page, esc, ul, icon, toast }) => {
    const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const T = (s) => `<i class="tk ${s}" role="img" aria-label="${A.TICK[s]}">${s === "fail" ? "!" : s === "wait" ? '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.600" stroke-linecap="round"><circle cx="8" cy="8" r="5.500"/><path d="M8 5v3l2 1.300"/></svg>' : `<svg viewBox="0 0 20 16" fill="none" stroke="currentColor" stroke-width="1.900" stroke-linecap="round" stroke-linejoin="round">${s === "sent" ? '<path d="M5 8.500l3.500 3.500L15.500 4.500"/>' : '<path d="M1.500 8.500L5 12l7-7.500M9 11l1 1 7.500-7.500"/>'}</svg>`}</i>`;
    const live = () => C.on && C.session && C.profile && C.profile.ready, here = () => location.hash;
    let stop = []; const leave = () => { for (const f of stop.splice(0)) f(); }; addEventListener("hashchange", leave);

    // A window from the bottom. The phone's Back closes it.
    const sheet = (html, cls = "") => { for (const o of document.querySelectorAll("dialog.sheet[open]")) o.close(); const d = document.createElement("dialog"); d.className = "sheet cs " + cls; d.innerHTML = html; document.body.append(d); d.onclose = () => d.remove(); d.onclick = (e) => { if (e.target === d) d.close(); }; d.showModal(); return d; };
    A.sheet = sheet;

    const lookSheet = (key) => {
      const all = read(LOOKS, {}); let only = !!all[key];
      const d = sheet(""), save = (v) => { const n = read(LOOKS, {}), k = only ? key : ""; n[k] = { ...A.lookOf(n, key), ...v }; if (!only) delete n[key]; write(LOOKS, n); A.putLook(app, key); draw(); };
      const draw = () => { const l = A.lookOf(read(LOOKS, {}), key);
        d.innerHTML = `<h2>Look</h2><div class="prev" data-tone="${l.tone}" data-shape="${l.shape}"><div class="wall w-${l.wall}"></div><span class="b">Are you coming?</span><span class="b me">On my way ${T("seen")}</span></div><h3>Wallpaper</h3><div class="walls">${A.LOOK.walls.map(([k, t]) => `<button type="button" data-w="${k}" aria-pressed="${k === l.wall}"><i class="wall w-${k}">${k === "photo" ? A.UI.camera : ""}</i>${t}</button>`).join("")}</div><h3>Your bubbles</h3><div class="tones">${A.LOOK.tones.map(([k, t]) => `<button type="button" data-t="${k}" data-tone="${k}" aria-label="${t}" aria-pressed="${k === l.tone}"></button>`).join("")}</div><div class="shapes">${A.LOOK.shapes.map(([k, t]) => `<button type="button" data-s="${k}" aria-pressed="${k === l.shape}">${t}</button>`).join("")}</div><label class="latt"><input type="checkbox" data-only${only ? " checked" : ""}><span>Only in this chat</span></label><input type="file" accept="image/*" data-file hidden><p class="tiny">Only you see this look.</p><button class="btn main" data-shut>Done</button>`;
        if (l.wall === "photo") wallPhoto(key).then((u) => { const w = d.querySelector(".prev .wall"); if (u && w) w.style.backgroundImage = `url("${u}")`; });
        for (const b of d.querySelectorAll("[data-w]")) b.onclick = () => { if (b.dataset.w === "photo") d.querySelector("[data-file]").click(); else save({ wall: b.dataset.w }); };
        for (const b of d.querySelectorAll("button[data-t]")) b.onclick = () => save({ tone: b.dataset.t }); for (const b of d.querySelectorAll("[data-s]")) b.onclick = () => save({ shape: b.dataset.s });
        d.querySelector("[data-only]").onchange = (e) => { only = e.target.checked; save({}); };
        d.querySelector("[data-file]").onchange = async (e) => { const f = e.target.files[0]; if (!f) return; try { const { blob } = await A.photoFile(f), k = only ? key : ""; await (await caches.open("pantnagar-wall")).put(wallKey(k), new Response(blob)); if (wallUrl[k]) URL.revokeObjectURL(wallUrl[k]); delete wallUrl[k]; save({ wall: "photo" }); } catch { toast("This photo could not be used."); } };
        d.querySelector("[data-shut]").onclick = () => d.close(); };
      draw();
    };
    const whoSheet = async () => {
      let v; try { v = await C.chatPrefs(); } catch (e) { toast(C.say(e)); return; }
      const d = sheet(`<h2>What others see</h2><label class="latt"><input type="checkbox" data-a${v.ticks ? " checked" : ""}><span><b>Seen</b><small>Others see when you have seen a message. Off works both ways.</small></span></label><label class="latt"><input type="checkbox" data-b${v.here ? " checked" : ""}><span><b>Online and last seen</b><small>Only people you both wrote with. Off works both ways.</small></span></label><button class="btn main" data-shut>Done</button>`);
      d.querySelector("[data-a]").onchange = (e) => C.chatPrefs(e.target.checked, null).catch((x) => toast(C.say(x))); d.querySelector("[data-b]").onchange = (e) => C.chatPrefs(null, e.target.checked).catch((x) => toast(C.say(x))); d.querySelector("[data-shut]").onclick = () => d.close();
    };
    const look = (url) => { const d = sheet(`<button class="ib" data-shut aria-label="Close">${I('<path d="M6 6l12 12M18 6L6 18"/>')}</button><img src="${url}" alt="Photo">`, "photo"); d.onclick = () => d.close(); };

    /* The screen. o: back, name, sub, face (html), href, acts (html), top (html under the head), menu (html in the "more" window) with bindMenu(d),
       say(data) the first words, hello (html), drop(m) for those who may delete, gone (html when it does not exist). */
    A.chatView = (key, o) => {
      leave(); const at = here(), isG = key[0] === "g", K = key; let data = null, older = [], first = true, from = null, reply = null, edit = null, pic = null, typing = new Map(), sub = "", count = 0, busy = false, again = false;
      const mine = () => here() === at && $("[data-talk]");
      const frame = (name, face, href, subt) => {
        page(name, `<div class="wall"></div>${o.top || ""}<div class="talk rich${isG ? "" : " two"}" data-talk aria-live="polite"><p class="dim">Loading…</p></div><button type="button" class="down" data-down hidden aria-label="Newest messages">${I('<path d="M6 9l6 6 6-6"/>')}<b></b></button><div class="bye" data-bye></div>`, o.back);
        const h = $(".head"), b = h.querySelector(".back"), t = h.querySelector("h1"); h.className = "head slim chead"; h.replaceChildren(b); const w = document.createElement(href ? "a" : "div"); w.className = "cwho"; if (href) w.href = href; w.innerHTML = `${face || ""}<span class="mid">${A.mail((/^#person\/(.+)$/.exec(href || "") || [])[1])}<small data-stat>${esc(subt || "")}</small></span>`; w.querySelector(".mid").prepend(t); h.append(w);
        h.insertAdjacentHTML("beforeend", `${o.acts || ""}<button type="button" class="ib" data-more3 aria-label="More">${I('<path d="M12 5.500v.01M12 12v.01M12 18.500v.01"/>').replace('stroke-width="2"', 'stroke-width="3"')}</button>`); sub = subt || ""; app.classList.add("chatting"); A.putLook(app, key); A.putFaces();
        $("[data-more3]").onclick = menu; $("[data-down]").onclick = () => bottom(true);
      };
      const bottom = (soft) => { scrollTo({ top: document.body.scrollHeight, behavior: soft ? "smooth" : "auto" }); count = 0; const d = $("[data-down]"); if (d) d.hidden = true; }, low = () => innerHeight + scrollY > document.body.scrollHeight - 160;
      const onScroll = () => { const d = mine() && $("[data-down]"); if (d) { const l = low(); if (l) count = 0; d.hidden = l; d.lastElementChild.textContent = count || ""; } }; addEventListener("scroll", onScroll, { passive: true }); stop.push(() => removeEventListener("scroll", onScroll));
      const stat = () => { const s = $("[data-stat]"); if (!s) return; const n = [...typing.keys()]; s.textContent = n.length ? (isG ? `${n.slice(0, 2).join(", ")} ${n.length > 1 ? "are" : "is"} typing…` : "typing…") : (!isG && A.hereText(data && data.here)) || sub; s.classList.toggle("on", !!n.length || !!(data && data.here === "now")); };

      // The composer: made once, so that what is being typed is never lost.
      const compose = () => {
        const b = $("[data-bye]"), can = data.can !== false && !o.closed, was = b.dataset.can; if (was === String(can)) return; b.dataset.can = can;
        if (!can) { b.innerHTML = `<p class="dim tiny">${data.blocked ? "You blocked this person." : "You cannot write here now."}</p>`; return; }
        b.innerHTML = `${isG ? `<p class="warn2">${data.members > 1 ? `${data.members} people read this. ` : ""}${A.WARN.open}</p>` : ""}<form class="say"><div class="sbox"><div data-top hidden></div><div class="sline"><textarea name="text" rows="1" maxlength="1000" aria-label="Message" placeholder="Message"></textarea></div></div><button class="btn main go2" aria-label="Send">${A.UI.send}</button></form>`;
        const f = $("form.say"), t = f.elements.text, DR = "pantnagar-app:v1:draft"; let sent = 0;
        const dr = read(DR, {}); if (dr[key]) t.value = dr[key]; else if (o.say) t.value = o.say(data) || "";
        t.oninput = () => { const x = read(DR, {}); if (t.value.trim() && !edit) x[key] = t.value.slice(0, 1000); else delete x[key]; write(DR, x); if (data.live && t.value && Date.now() - sent > 2500) { sent = Date.now(); line.say(data.live, "typing", { n: String((C.profile || {}).name || "").split(" ")[0], u: C.uid().slice(0, 8) }); } };
        t.onkeydown = (e) => { if (e.key === "Enter" && !e.shiftKey && !e.isComposing && matchMedia("(pointer: fine)").matches) { e.preventDefault(); f.requestSubmit(); } if (e.key === "Escape") plain(); };
        t.onfocus = () => { if (low()) setTimeout(() => mine() && bottom(), 300); };
        f.onsubmit = async (e) => { e.preventDefault(); const body = A.text(t.value, 1000); if (!body) return; const risk = A.risky(body, isG); if (risk && !(await A.pause(risk))) { t.focus(); return; }
          if (edit) { const m = edit; if (body && body !== m.body) C.chatEdit(K, m.id, body).then(pull).catch((x) => toast(/too late/.test(x.message) ? "You can change a message for 15 minutes." : C.say(x))); t.value = ""; plain(); return; }
          const n = crypto.randomUUID ? crypto.randomUUID() : "10000000-1000-4000-8000-100000000000".replace(/[018]/g, (c) => (c ^ (crypto.getRandomValues(new Uint8Array(1))[0] & (15 >> (c / 4)))).toString(16));
          if (pic) pics.set(n, pic); keep([...box(), { nonce: n, k: K, body, reply: reply && { id: reply.id, name: reply.mine ? "You" : reply.name || (data.name || ""), body: reply.body || "Photo" }, photo: !!pic, at: Date.now() }]);
          pic = null; from = null; t.value = ""; t.oninput(); plain(); draw(true); A.flush(); };
        top();
      };
      const top = () => { const x = $("[data-top]"); if (!x) return; x.hidden = !(reply || edit || pic); x.innerHTML = x.hidden ? "" : `${pic ? `<img src="${pic.url}" alt="">` : ""}<span><b>${edit ? "Change message" : reply ? (reply.mine ? "You" : esc(reply.name || data.name || "")) : "Photo"}</b>${reply || edit ? `<small>${esc(((reply || edit).body || "Photo").slice(0, 90))}</small>` : "<small>Add words, or just send</small>"}</span><button type="button" data-x aria-label="Cancel">${I('<path d="M7 7l10 10M17 7L7 17"/>')}</button>`; if (!x.hidden) x.querySelector("[data-x]").onclick = () => { if (edit) $("form.say").elements.text.value = ""; plain(); }; };
      const plain = () => { reply = edit = pic = null; top(); };
      const answer = (m) => { reply = m; edit = null; top(); const t = $("form.say textarea"); if (t) t.focus(); };

      const photo = (m) => { if (m.wait || m.fail) { const p = pics.get(m.nonce); return p ? `<img class="ph1" src="${p.url}" alt="Photo">` : ""; } if (!m.photo) return ""; const u = ready.get(m.photo); return u ? `<img class="ph1" src="${u}" alt="Photo" data-full="${u}">` : `<span class="ph1 load" data-shot="${esc(m.photo)}"></span>`; };
      const rows = () => { const out = box().filter((m) => m.k === K).map((m) => ({ ...m, id: "w" + m.nonce, mine: true, who: C.uid(), wait: !m.fail })); return [...older, ...data.list, ...out]; };
      const draw = (stick) => {
        if (!mine() || !data) return; const was = low() || first || stick, l = rows(), runs = A.runs(l.map((m) => ({ ...m, author: m.who, created_at: m.at }))); let day = "", cut = false; const lastMine = !isG && [...l].reverse().find((m) => m.mine && !m.gone);
        const early = data.list.length + older.length >= 60 && !o.top0;
        $("[data-talk]").innerHTML = (isG || early ? "" : `<div class="tip"><p><b>Be careful</b><br>${A.WARN.chat}</p><div><a href="#safety">Safety</a><button type="button" data-rep>Report or block</button></div></div>`) + (early ? '<button type="button" class="btn sm earlier" data-early>Earlier messages</button>' : "") + (runs.map((m) => {
          const d = A.dayName(m.at), line1 = d !== day ? `<p class="day"><span>${d}</span></p>` : "", fresh = !cut && from != null && !m.mine && Number(m.id) > from ? ((cut = true), '<p class="day newm"><span>New messages</span></p>') : ""; day = d; const s = A.tickOf(m), body = m.body === "Photo" && (m.photo) ? "" : m.body;
          return `${line1}${fresh}<div class="m${m.mine ? " me" : ""}${m.first ? " first" : ""}${m.last ? " last" : ""}${m.gone ? " gone" : ""}" data-m="${esc(m.id)}">${m.mine || !isG ? "" : m.last ? `<a href="#person/${m.who}" aria-label="${esc(m.name)}">${A.faceOf(m.who, m.name || "")}</a>` : "<i></i>"}<div class="bw"><div class="b${m.mine ? " me" : ""}" role="button" tabindex="0" aria-haspopup="dialog">${m.first && !m.mine && isG ? `<b class="nm">${esc(m.name)}${m.ok ? ' <i title="Confirmed">✓</i>' : ""}</b>${A.mail(m.who)}` : ""}${m.about ? `<em>${esc(m.about)}</em>` : ""}${m.reply ? `<span class="q" data-go="${esc(m.reply.id)}"><b>${esc(m.reply.name)}</b>${esc(m.reply.body)}</span>` : ""}${m.gone ? "<em>Message taken back</em>" : photo(m) + (body ? `<span class="tx">${A.chatText(esc(body))}</span>` : "")}<small class="mt">${m.hidden && m.mine ? "Only you see this, it is being checked. " : ""}${m.edited ? "changed " : ""}${A.hm(m.at)}${m.mine && !m.gone ? T(s) : ""}</small></div>${m.reacts && m.reacts.length ? `<div class="rc">${m.reacts.map((r) => `<button type="button" data-r="${r.e}" aria-pressed="${!!r.me}" aria-label="${r.e} ${r.n}">${r.e}${r.n > 1 ? `<b>${r.n}</b>` : ""}</button>`).join("")}</div>` : ""}</div></div>${m.fail ? `<p class="nots">${esc(m.fail)} <button type="button" data-retry="${m.nonce}">Try again</button><button type="button" data-del="${m.nonce}">Delete</button></p>` : lastMine && m.id === lastMine.id && !m.wait ? `<p class="nots ok">${A.TICK[s]}</p>` : ""}`; }).join("") || o.hello || '<p class="hello"><b>Say hello</b></p>');
        A.putFaces(); compose(); stat(); const rp = $("[data-rep]"); if (rp) rp.onclick = report;
        for (const e of document.querySelectorAll("[data-shot]")) shot(e.dataset.shot).then((u) => { const stay = low(); ready.set(e.dataset.shot, u); if (!e.isConnected) return; const i = new Image(); i.className = "ph1"; i.alt = "Photo"; i.dataset.full = u; i.src = u; i.onload = () => { if (stay) bottom(); }; e.replaceWith(i); }).catch(() => { e.textContent = "Photo not loaded"; });
        const ear = $("[data-early]"); if (ear) ear.onclick = async () => { ear.disabled = true; try { const r = await C.chatOpen(K, true, (older[0] || data.list[0]).id), h = document.body.scrollHeight; older = [...r.list, ...older]; if (r.list.length < 60) o.top0 = true; if (!mine()) return; draw(); scrollTo(0, scrollY + document.body.scrollHeight - h); } catch (x) { ear.disabled = false; toast(C.say(x)); } };
        for (const b of document.querySelectorAll("[data-retry]")) b.onclick = () => { change(b.dataset.retry, { fail: "" }); A.flush(); }; for (const b of document.querySelectorAll("[data-del]")) b.onclick = () => keep(box().filter((m) => m.nonce !== b.dataset.del));
        if (first && data.can !== false) A.rulesOnce(); if (was) { const nm = first && $(".newm"); if (nm && nm.offsetTop < document.body.scrollHeight - innerHeight) nm.scrollIntoView({ block: "center" }); else bottom(); } onScroll(); first = false;
      };
      const pull = async () => {
        if (busy) { again = true; return; } busy = true;
        try { const r = await C.chatOpen(K, !document.hidden, null, data ? data.rev : ""); if (here() !== at) return;
          if (!r) { page(o.name || "Messages", o.gone || "<p>You cannot write to this person.</p>", o.back); leave(); return; }
          if (r.list) { const was = data; if (!was) { from = r.from == null || !r.list.some((m) => !m.mine && m.id > r.from) ? null : r.from; if (!o.name) frame(r.name, A.faceOf(r.other, r.name), "#person/" + r.other, r.line); }
            else { const top1 = was.list.length ? was.list[was.list.length - 1].id : 0, n = r.list.filter((m) => m.id > top1 && !m.mine).length; count += low() ? 0 : n; if (n) typing.clear(); const lost = was.list.filter((m) => r.list.length && m.id < r.list[0].id); older = [...older, ...lost]; }
            data = r; if (!was && r.live) stop.push(line.on(r.live, heard)); if (o.onData) o.onData(r); draw(); if (isG && A.seeGroup) A.seeGroup(K.slice(2), r.list.length ? r.list[r.list.length - 1].id : 0); }
          else stat();
        } catch (e) { if (!data && here() === at) { const x = $("[data-talk]") || app; x.innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`; x.querySelector("[data-again]").onclick = () => A.chatView(key, o); } }
        finally { busy = false; if (again) { again = false; if (here() === at) pull(); } }
      };
      let soon = 0; const heard = (ev, p) => { if (here() !== at) return; if (ev === "typing") { const n = String(p.n || "").replace(/[^\p{L}\p{M} .'-]/gu, "").slice(0, 24); if (!n || p.u === C.uid().slice(0, 8)) return; clearTimeout(typing.get(n)); typing.set(n, setTimeout(() => { typing.delete(n); stat(); }, 4500)); stat(); return; } clearTimeout(soon); soon = setTimeout(pull, 120); };

      const act = async (fn) => { try { await fn(); await pull(); } catch (e) { toast(/too late/.test(e.message) ? "It is too late for that." : C.say(e)); } };
      const info = async (m) => { let v; try { v = await C.chatInfo(K, m.id); } catch (e) { toast(C.say(e)); return; } if (!v) return; const when = (t) => (t === "-" ? "Yes" : `${A.dayName(t)}, ${A.hm(t)}`), row = (s, t, x) => `<li>${T(s)}<span><b>${t}</b><small>${x}</small></span></li>`;
        const P = v.people, seen = P && P.filter((p) => p.seen), got = P && P.filter((p) => p.got && !p.seen), not = P && P.filter((p) => !p.got && !p.seen), list = (t, l, f) => (l.length ? `<h3>${t} <small>${l.length}</small></h3><ul class="inf ppl">${l.slice(0, 200).map((p) => `<li>${A.face(p.name, "t", p.icon)}<span><b>${esc(p.name)}</b>${f(p) ? `<small>${f(p)}</small>` : ""}</span></li>`).join("")}</ul>` : "");
        const d = sheet(`<h2>Message info</h2><blockquote>${esc((m.body || "Photo").slice(0, 160))}</blockquote><ul class="inf">${row("sent", "Sent", when(v.sent))}${P ? "" : row("got", "Delivered", v.got ? when(v.got) : "Not yet") + row("seen", "Seen", v.hidden ? "Turned off by one of you" : v.seen ? when(v.seen) : "Not yet")}${v.edited ? `<li><span><b>Changed</b><small>${when(v.edited)}</small></span></li>` : ""}</ul>${P ? list("Seen by", seen, (p) => (p.seen === "-" ? "" : when(p.seen))) + list("Delivered to", got, (p) => (p.got === "-" ? "" : when(p.got))) + list("Not yet", not, () => "") : ""}<button class="btn main" data-shut>Done</button>`, "long"); d.querySelector("[data-shut]").onclick = () => d.close(); };
      const tap = (m) => {
        if (m.gone || m.wait || m.fail) return; const age = Date.now() - Date.parse(m.at), row = (k, t, i, c = "") => `<button type="button" data-a="${k}"${c}>${I(i)}${t}</button>`, may = !m.mine && o.drop && o.drop();
        const d = sheet(`${data.can === false ? "" : `<div class="faces6">${["👍", "❤️", "😂", "😮", "😢", "🙏"].map((e) => `<button type="button" data-e="${e}" aria-pressed="${(m.reacts || []).some((r) => r.e === e && r.me)}">${e}</button>`).join("")}</div>`}<div class="mopts">${data.can === false ? "" : row("reply", "Reply", '<path d="M10 7L5 12l5 5M5 12h8a6 6 0 0 1 6 6"/>')}${m.body && m.body !== "Photo" ? row("copy", "Copy", '<rect x="9" y="9" width="11" height="11" rx="3"/><path d="M15 5.500A2.500 2.500 0 0 0 12.500 4h-6A2.500 2.500 0 0 0 4 6.500v6A2.500 2.500 0 0 0 5.500 15"/>') : ""}${m.mine ? row("info", "Info", '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5M12 8v.01"/>') : ""}${m.mine && age < 9e5 && !m.photo ? row("edit", "Change", '<path d="M5 19l1-4L16.500 4.500l3 3L9 18z"/>') : ""}${isG && !m.mine ? row("private", "Reply in private", '<path d="M5 18.500l-1 3 3.500-1.200A9 9 0 1 0 5 18.500z"/>') : ""}${m.mine && age < 1728e5 ? row("undo", "Take back for everyone", '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7"/>', ' class="stop"') : ""}${may ? row("drop", "Delete for everyone", '<path d="M5 7h14M10 7V4.500h4V7M7 7l1 12.500h8L17 7"/>', ' class="stop"') : isG && !m.mine ? row("report", "Report", '<path d="M6 21V4.500h12l-2.500 4 2.500 4H6"/>', ' class="stop"') : ""}</div>`, "acts1");
        for (const b of d.querySelectorAll("[data-e]")) b.onclick = () => { d.close(); act(() => C.chatReact(K, m.id, b.dataset.e)); };
        const go = { reply: () => answer(m), copy: () => navigator.clipboard.writeText(m.body).then(() => toast("Copied")).catch(() => toast("Could not copy")), info: () => info(m), edit: () => { plain(); edit = m; top(); const t = $("form.say textarea"); t.value = m.body; t.focus(); }, private: () => { location.hash = "#chats/p." + m.who; }, undo: () => act(async () => { const f = await C.chatUndo(K, m.id); if (f) C.chatUnphoto(f); }), drop: () => act(() => C.dropPost(m.id)), report: () => act(async () => { await C.reportPost(m.id); toast("Thank you. Three reports hide a message."); }) };
        for (const b of d.querySelectorAll("[data-a]")) b.onclick = () => { if (b.classList.contains("stop") && !b.dataset.sure) { b.dataset.sure = 1; b.lastChild.textContent = "Tap again"; return; } d.close(); go[b.dataset.a](); };
      };
      const report = () => A.reportPerson(data.other, data.name || o.name, (blocked) => { if (blocked && here() === at) A.chatView(key, o); });
      const menu = async () => {
        if (!data) return; const d = sheet(`${o.menu || ""}<div class="mopts">${o.name && !isG ? `<a href="#person/${data.other}">${A.UI.people}See their page</a>` : ""}${isG ? `<button type="button" data-mute>${I('<path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1h-15zM10 20.500a2.200 2.200 0 0 0 4 0"/>')}<span>Notifications</span></button>` : ""}<button type="button" data-look>${I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M4 16l4.500-4.500 4 4 2.500-2.500 5 5M15.500 8.500v.01"/>')}Wallpaper and bubbles</button><button type="button" data-who>${I('<path d="M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12z"/><circle cx="12" cy="12" r="2.800"/>')}Seen and last seen</button><a href="#safety">${I('<path d="M12 3.500l7 2.500v5.500c0 4.500-3 7.500-7 9-4-1.500-7-4.500-7-9V6z"/>')}Safety</a>${data.other ? `<button type="button" class="stop" data-rep2>${I('<path d="M6 21V4.500h12l-2.500 4 2.500 4H6"/>')}Report</button>` : ""}${data.other ? `<button type="button" class="stop" data-block>${I('<circle cx="12" cy="12" r="8.500"/><path d="M6 6l12 12"/>')}<span>${data.blocked ? "Unblock" : "Block"}</span></button>` : ""}</div><p class="tiny">${isG ? "Members of this group read this." : "Only the two of you read this in the app."} It is not end-to-end encrypted. Never send passwords, OTPs or money in advance.</p>`, "acts1");
        for (const a of d.querySelectorAll("a[href]")) a.addEventListener("click", () => d.close()); d.querySelector("[data-look]").onclick = () => lookSheet(key); d.querySelector("[data-who]").onclick = whoSheet; if (o.bindMenu) o.bindMenu(d);
        const r2 = d.querySelector("[data-rep2]"); if (r2) r2.onclick = () => { d.close(); report(); };
        const k = d.querySelector("[data-block]"); if (k) k.onclick = async () => { const s = k.querySelector("span"); if (!data.blocked && !k.dataset.sure) { k.dataset.sure = 1; s.textContent = "Tap again to block"; return; } k.disabled = true; try { await C.dmBlock(data.other, !data.blocked); d.close(); A.chatView(key, o); } catch (e) { k.disabled = false; toast(C.say(e)); } };
        const u = d.querySelector("[data-mute]"); if (u) { const s = u.querySelector("span"); let m = null; const say = () => { s.textContent = m ? "Notifications are off. Turn on" : "Notifications are on. Turn off"; }; C.chatMuted(K).then((x) => { m = x; say(); }).catch(() => {}); u.onclick = async () => { if (m == null) return; try { await C.chatMute(K, !m); m = !m; say(); } catch (e) { toast(C.say(e)); } }; }
      };

      if (o.name) frame(o.name, o.face, o.href, o.sub); else page("Messages", '<div data-talk><p class="dim">Loading…</p></div>', o.back);
      // Taps, and a swipe to the right to answer. One set of listeners for all messages.
      const T0 = { x: 0, y: 0, el: null, on: false }, find = (e) => { const el = e.target.closest && e.target.closest("[data-m]"); return el && $("[data-talk]") && $("[data-talk]").contains(el) ? el : null; }, of = (el) => rows().find((m) => String(m.id) === el.dataset.m);
      const click = (e) => { if (here() !== at) return; const el = find(e); if (!el || e.target.closest("a")) return; const m = of(el), r = e.target.closest("[data-r]"), q = e.target.closest("[data-go]"); if (!m) return; if (r) { act(() => C.chatReact(K, m.id, r.dataset.r)); return; } if (q) { const x = $(`[data-m="${q.dataset.go}"]`); if (x) { x.scrollIntoView({ block: "center", behavior: "smooth" }); x.classList.add("hit1"); setTimeout(() => x.classList.remove("hit1"), 1400); } return; } if (e.target.dataset.full) { look(e.target.dataset.full); return; } if (e.target.closest(".b")) tap(m); };
      const keyd = (e) => { if ((e.key === "Enter" || e.key === " ") && e.target.matches && e.target.matches(".rich .b")) { e.preventDefault(); e.target.click(); } }, held = (e) => { const el = find(e), m = el && of(el); if (m && e.target.closest(".b") && !e.target.closest("a")) { e.preventDefault(); if (!document.querySelector("dialog.sheet[open]")) tap(m); } };
      const ts = (e) => { const el = find(e), p = e.touches[0]; T0.el = el && e.touches.length === 1 && p.clientX > 24 ? el : null; T0.x = p.clientX; T0.y = p.clientY; T0.on = false; }, tm = (e) => { if (!T0.el) return; const dx = e.touches[0].clientX - T0.x, dy = e.touches[0].clientY - T0.y; if (!T0.on && (Math.abs(dy) > 12 || dx < -8)) { T0.el = null; return; } if (dx > 14) T0.on = true; if (T0.on) T0.el.style.transform = `translateX(${Math.min(64, dx - 14)}px)`; }, te = () => { const el = T0.el; if (!el) return; const far = T0.on && parseFloat((/\(([\d.]+)/.exec(el.style.transform) || [])[1] || 0) > 42; el.style.transform = ""; T0.el = null; if (far) { const m = of(el); if (m && !m.gone && !m.wait && !m.fail && data.can !== false) answer(m); } };
      app.addEventListener("click", click); app.addEventListener("keydown", keyd); app.addEventListener("contextmenu", held); app.addEventListener("touchstart", ts, { passive: true }); app.addEventListener("touchmove", tm, { passive: true }); app.addEventListener("touchend", te); app.addEventListener("touchcancel", te);
      const vis = () => { if (!document.hidden) pull(); }; document.addEventListener("visibilitychange", vis); const sentOne = (k) => (k ? (k === K ? pull() : null) : draw()); told.add(sentOne);
      let n = 0; const tick = setInterval(() => { if (document.hidden) return; n++; if (!(data && data.live && line.ok(data.live)) || n % 5 === 0) pull(); }, 4000);
      stop.push(() => { clearInterval(tick); clearTimeout(soon); told.delete(sentOne); document.removeEventListener("visibilitychange", vis); app.removeEventListener("click", click); app.removeEventListener("keydown", keyd); app.removeEventListener("contextmenu", held); app.removeEventListener("touchstart", ts); app.removeEventListener("touchmove", tm); app.removeEventListener("touchend", te); app.removeEventListener("touchcancel", te); });
      if (navigator.serviceWorker) navigator.serviceWorker.getRegistration().then((r) => r && r.getNotifications && r.getNotifications()).then((l) => { for (const x of l || []) if (String((x.data || {}).go || "").startsWith(isG ? "#groups/" + K.slice(2) : "#chats/" + K)) x.close(); }).catch(() => {});
      A.flush(); return pull();
    };

    // --- All conversations, the newest first ---
    S.chats = async () => {
      if (!live()) { location.hash = "#market"; return; } leave(); const at = here(); page("Messages", `${A.hub("chats")}<div class="bar"><input type="search" data-q aria-label="Search" placeholder="Search" autocomplete="off"></div><div data-box><p class="dim">Loading…</p></div>`); let l = null, sig = "";
      const draw = () => { const v = $("[data-q]").value.trim().toLowerCase(), r = l.filter((x) => !v || `${x.name} ${x.title} ${x.body}`.toLowerCase().includes(v)); $("[data-box]").innerHTML = r.length ? ul(r.map((x) => { const g = x.kind === "g", K = g ? A.PURPOSE[x.purpose] || (x.space_kind === "hostel" ? ["", "house", "o"] : ["", "group", "t"]) : null, quiet = x.muted, s = x.gone ? "Message taken back" : x.photo && x.body === "Photo" ? "Photo" : x.body.replace(/https:\/\/\S+/g, "link"); return `<li><a class="hit chatrow${x.unread && !quiet ? " new" : ""}" href="#${g ? "groups/" + x.key.slice(2) : "chats/" + x.key}">${g ? `<span class="found t-${K[2]}">${icon(K[1])}</span>` : A.face(x.name, "t", x.icon)}<span class="mid"><b>${esc(x.name)}</b><small class="one">${x.mine && !g && !x.gone ? T(A.tickOf(x)) : g && !x.gone ? esc(x.mine ? "You: " : x.by_name.split(" ")[0] + ": ") : ""}${esc(s)}</small>${x.kind === "o" ? `<small class="one sub">${esc(x.title)}</small>` : ""}</span><span class="end"><small>${((d) => (d === "Today" ? A.hm(x.at) : d === "Yesterday" ? d : new Date(x.at).toLocaleDateString("en-IN", { day: "numeric", month: "short" })))(A.dayName(x.at))}</small>${x.unread ? `<b class="count${quiet ? " quiet" : ""}">${x.unread > 99 ? "99+" : x.unread}</b>` : ""}</span></a></li>`; }).join("")) : v ? "<p>Nothing with that.</p>" : `<div class="empty"><b>No messages yet</b><p>Find somebody and write to them.</p><a class="btn main" href="#people">Find people</a></div>`; };
      const pull = async () => { try { const r = await C.chatList(), s = JSON.stringify(r); if (here() !== at) return; if (s === sig) return; sig = s; l = r; draw(); } catch (e) { if (!l && here() === at) { const b = $("[data-box]"); b.innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`; b.querySelector("[data-again]").onclick = S.chats; } } };
      $("[data-q]").oninput = () => l && draw(); await pull(); if (here() !== at) return; const t = setInterval(() => { if (!document.hidden) pull(); }, 15000), v = () => { if (!document.hidden) pull(); }; document.addEventListener("visibilitychange", v); A.onNews.add(pull); stop.push(() => { clearInterval(t); document.removeEventListener("visibilitychange", v); A.onNews.delete(pull); });
    };
    S["chats/id"] = async (key, q) => {
      key = String(key); const p = /^p\.(.+)$/.exec(key), [oid, buyer] = key.split("."); if (!live() || (p ? !C.isId(p[1]) : !C.isId(oid) || !C.isId(buyer))) { location.hash = "#market"; return; }
      if (p) { A.chatView(key, { back: "#chats", hello: '<p class="hello"><b>Say hello</b><br>Only the two of you read this here.</p>' }); return; }
      const at = here(); page("Messages", '<p class="dim">Loading…</p>', "#chats"); let o = null, v; try { [o, v] = await Promise.all([C.offer(oid), C.chatOpen(key, false)]); } catch (e) { if (here() === at) { page("Messages", `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`, "#chats"); $("[data-again]").onclick = () => S["chats/id"](key, q); } return; }
      if (here() !== at) return; const gone = "<p>This offer is no longer there.</p>"; if (!v) { page("Messages", gone, "#chats"); return; }
      const me = C.uid(), who = v.name || "Someone";
      A.chatView(key, { back: "#chats", name: who, face: A.faceOf(v.other, who), href: "#person/" + v.other, sub: v.line, gone, top: o ? `<a class="about" href="#${o.kind === "want" ? "wanted" : "market"}/${o.id}">${o.photo ? `<img src="${esc(o.photo)}" alt="">` : ""}<b>${esc(o.title)}</b><span>${o.open ? A.priceText(o) : A.kindOf(o.kind)[2]}</span></a>` : "", hello: '<p class="hello">Write the first message.</p>',
        say: (d) => (q && q.get("say") ? A.text(q.get("say"), 200) : !d.list.length && buyer === me && o ? (o.kind === "want" ? `Hi ${who.split(" ")[0]}, I may be able to do this. ` : `Hi ${who.split(" ")[0]}, I want this. ${o.kind === "product" ? "Is it still available?" : "When are you free?"}`) : "") });
    };

    // --- The number on the tabs, kept fresh by the person's own live line ---
    A.onNews = A.onNews || new Set(); let mineLine = null, off = null, soon = 0;
    A.heardNews = (name) => { if (!name || name === mineLine) return; if (off) off(); mineLine = name; off = line.on(name, () => { clearTimeout(soon); soon = setTimeout(() => { for (const f of A.onNews) f(); for (const e of document.querySelectorAll("[data-unread], [data-unread2]")) A.badge(e); }, 150); }); };

    A.flush(); setTimeout(A.flush, 3000);
  };
})();
