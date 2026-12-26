/* Sign-in and the shared market: talks to Supabase with plain requests. No screens here (cloudui.js has them).
   The key in ../tuktuk/config.json is public. What a person may read or change is decided in the database
   (supabase/migrations), never here. If the project stops allowing people to register, the screens step aside. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const KEY = "pantnagar-app:v1:session", ON = "pantnagar-app:v1:cloud", WHO = "pantnagar-app:v1:profile", VER = "pantnagar-app:v1:verifier", BACK = "pantnagar-app:v1:back", WAYS = "pantnagar-app:v1:ways";
  const read = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
  const write = (k, v) => { try { if (v == null) localStorage.removeItem(k); else localStorage.setItem(k, JSON.stringify(v)); } catch { /* storage is blocked: signed in until the page closes */ } };
  const C = (A.cloud = { on: /^http/.test(location.protocol) && read(ON) !== false, session: read(KEY), profile: read(WHO), error: "", busy: false, ways: read(WAYS) || { password: true, google: true } });  // registering is shown at once, also when the internet is slow
  const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
  let cfg = null, renewing = null;
  C.isId = (s) => UUID.test(String(s));
  C.here = () => location.href.split(/[?#]/)[0];
  C.uid = () => (C.session ? C.session.uid : "");

  const config = async () => { if (!cfg) { const v = await (await fetch("../tuktuk/config.json", { cache: "no-cache" })).json(); if (!/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(v.supabaseUrl) && !/^http:\/\/localhost/.test(v.supabaseUrl)) throw new Error("setup"); cfg = v; } return cfg; };
  const plain = async (path, { method = "GET", body, headers = {}, token } = {}) => {
    const c = await config(), raw = body instanceof Blob;
    let r;
    try { r = await fetch(c.supabaseUrl + path, { method, headers: { apikey: c.supabaseAnonKey, Authorization: "Bearer " + (token || c.supabaseAnonKey), ...(body && !raw ? { "Content-Type": "application/json" } : {}), ...headers }, body: raw ? body : body ? JSON.stringify(body) : undefined }); } catch { throw Object.assign(new Error("offline"), { offline: true }); }
    const text = await r.text(); let v = null; try { v = text ? JSON.parse(text) : null; } catch { /* not JSON */ }
    if (!r.ok) throw Object.assign(new Error((v && (v.message || v.msg || v.error_description || v.error)) || "HTTP " + r.status), { status: r.status, code: v && (v.code || v.error_code) });
    return v;
  };
  const keep = (v) => { C.session = { access: v.access_token, refresh: v.refresh_token, until: Date.now() + (v.expires_in || 3600) * 1000, uid: v.user.id, email: v.user.email || "" }; write(KEY, C.session); };
  C.forget = () => { C.session = C.profile = null; write(KEY, null); write(WHO, null); };
  const token = async () => {
    if (!C.session) throw new Error("signed out");
    if (C.session.until - Date.now() > 60000) return C.session.access;
    const other = read(KEY); if (other && other.uid === C.session.uid && other.until - Date.now() > 60000) { C.session = other; return other.access; } // renewed in another window
    if (!renewing) renewing = plain("/auth/v1/token?grant_type=refresh_token", { method: "POST", body: { refresh_token: C.session.refresh } }).then(keep).catch((e) => { if (e.status >= 400 && e.status < 500 && e.status !== 429) { C.forget(); if (C.onOut) C.onOut(); } throw e; }).finally(() => { renewing = null; });
    await renewing; return C.session.access;
  };
  const call = async (path, o = {}) => plain(path, { ...o, token: await token() });

  // --- Sign in with Google (code flow with a one-time secret kept on this phone) ---
  const b64 = (u) => btoa(String.fromCharCode(...u)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  C.signIn = async () => {
    const c = await config(), secret = b64(crypto.getRandomValues(new Uint8Array(48))), hash = b64(new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(secret))));
    write(VER, secret); write(BACK, location.hash);
    location.href = `${c.supabaseUrl}/auth/v1/authorize?` + new URLSearchParams({ provider: "google", redirect_to: C.here(), code_challenge: hash, code_challenge_method: "s256", prompt: "select_account" });
  };
  // Called once when the page opens. Resolves when it is known whether sign-in is available and who is here.
  C.start = async ({ installed }) => {
    const q = new URLSearchParams(location.search), code = q.get("code"), bad = q.get("error_description") || q.get("error");
    if (code || bad) {
      const back = read(BACK) || ""; history.replaceState(null, "", C.here() + (/^#[\w/-]*/.test(back) ? back : ""));
      if (bad) C.error = /denied/i.test(bad) ? "Sign-in was cancelled." : "Google sign-in did not work. Try again.";
      else {
        const secret = read(VER); write(VER, null);
        try { keep(await plain("/auth/v1/token?grant_type=pkce", { method: "POST", body: { auth_code: code, code_verifier: secret || "" } })); C.on = true; write(ON, true); } catch (e) { C.error = e.offline ? "No internet. Try again." : "Sign-in did not finish. Try again."; }
      }
    }
    try { const s = await plain("/auth/v1/settings"); const x = (s && s.external) || {}; C.ways = { google: !!x.google, password: !!(x.email && s.mailer_autoconfirm && !s.disable_signup) }; C.on = C.ways.google || C.ways.password; write(ON, C.on); write(WAYS, C.ways); } catch { /* offline: keep what was known */ }
    if (C.on && C.session) { try { await load(installed); C.push.keep().catch(() => {}); } catch { /* offline: the last known profile is used */ } }
  };
  const load = async (installed) => {
    const me = await call(`/rest/v1/profiles?id=eq.${C.uid()}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: { last_seen: new Date().toISOString(), ...(installed ? { installed: true } : {}) } });
    if (me && me[0]) { C.profile = me[0]; write(WHO, C.profile); } else C.forget();
  };
  // --- Register and log in with a password. The password goes to Supabase only and is never kept here. ---
  // `email` may also be a phone number (see A.loginId). Nothing is sent to either, so neither is proven.
  // The first thing wrong with a registration, in words, or "".
  C.badJoin = ({ name, email, password }) => {
    const n = A.text(name, 60), e = String(email || "").trim();
    if ((n.match(/\p{L}/gu) || []).length < 3) return "Write your full name.";
    if (!A.phone(e) && !/@/.test(e)) return "Write a 10-digit mobile number.";
    if (!A.phone(e) && !/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(e)) return "That email does not look right.";
    return A.weak(password, e);
  };
  // `who` is what A.readWho made of the answers.
  C.join = async ({ name, email, password, who }) => {
    const v = await plain("/auth/v1/signup", { method: "POST", body: { email: A.loginId(email), password } });
    if (!v || !v.access_token) throw new Error("no session");
    keep(v); await C.saveProfile({ name: A.text(name, 60), ...who });
  };
  C.enter = async (email, password) => { keep(await plain("/auth/v1/token?grant_type=password", { method: "POST", body: { email: A.loginId(email), password } })); await load(false); };
  C.saveProfile = async (v) => {
    const put = (b) => call(`/rest/v1/profiles?id=eq.${C.uid()}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: { ...b, ready: true } });
    let r; try { r = await put(v); } catch (e) { if (e.code !== "PGRST204") throw e; r = await put({ name: v.name, college: v.college, year: v.year }); } // the database does not have the newer columns yet
    C.profile = r[0]; write(WHO, C.profile);
  };
  C.signOut = async () => { await C.push.off().catch(() => {}); try { await call("/auth/v1/logout?scope=local", { method: "POST" }); } catch { /* gone anyway */ } C.forget(); };
  C.deleteMe = async () => {
    await C.push.off().catch(() => {});
    const list = await call("/storage/v1/object/list/offers", { method: "POST", body: { prefix: C.uid(), limit: 1000 } });
    if (list && list.length) await call("/storage/v1/object/offers", { method: "DELETE", body: { prefixes: list.map((f) => `${C.uid()}/${f.name}`) } });
    const study = await call("/storage/v1/object/list/study", { method: "POST", body: { prefix: C.uid(), limit: 1000 } }).catch(() => []);
    if (study && study.length) await call("/storage/v1/object/study", { method: "DELETE", body: { prefixes: study.map((f) => `${C.uid()}/${f.name}`) } });
    await uncard("");
    const mine = await call("/storage/v1/object/list/talk", { method: "POST", body: { prefix: C.uid(), limit: 1000 } }).catch(() => []);
    if (mine && mine.length) await call("/storage/v1/object/talk", { method: "DELETE", body: { prefixes: mine.map((f) => `${C.uid()}/${f.name}`) } });
    await call("/rest/v1/rpc/delete_me", { method: "POST", body: {} }); C.forget();
  };

  // --- Market ---
  const PAGE = 60;
  const offer = (r) => ({ id: r.id, at: Date.parse(r.created_at), kind: A.kindOf(r.kind) ? r.kind : "skill", need_by: r.need_by ? String(r.need_by).slice(0, 10) : "", bids: r.bids || 0, title: String(r.title), by: String(r.by_name || "Someone"), place: r.place || "", note: r.note || "", price: r.price == null ? null : +r.price, unit: r.unit in A.UNITS ? r.unit : "all", open: r.open, hidden: r.hidden, held: !!r.held, mine: r.owner === C.uid(), owner: r.owner, path: r.photo || "", photo: /^[0-9a-f-]{36}\/[0-9a-z-]+\.jpg$/.test(r.photo || "") ? `${cfg.supabaseUrl}/storage/v1/object/public/offers/${r.photo}` : "" });
  C.offers = async ({ kind = "", q = "", from = 0, mine = false } = {}) => {
    const p = new URLSearchParams({ select: "*", order: "open.desc,created_at.desc", limit: PAGE, offset: from }), w = q.replace(/[^\p{L}\p{N} -]/gu, " ").trim().split(/\s+/).filter(Boolean).slice(0, 5);
    p.set("kind", kind ? "eq." + kind : "neq.want"); if (mine) p.set("owner", "eq." + C.uid());
    if (w.length) p.set("and", "(" + w.map((x) => `or(title.ilike.*${x}*,note.ilike.*${x}*,by_name.ilike.*${x}*)`).join(",") + ")");
    const r = await call("/rest/v1/offers?" + p); return { list: r.map(offer), more: r.length === PAGE };
  };
  C.offer = async (id) => { const r = await call(`/rest/v1/offers?select=*&id=eq.${id}`); return r[0] ? offer(r[0]) : null; };
  C.putOffer = async (v, old, blob) => {
    const body = { kind: v.kind, title: A.text(v.title, 80), note: A.text(v.note, 400), place: A.text(v.place, 60), price: v.price === "" || v.price == null ? null : A.num(v.price, 0, 1e6), unit: v.unit in A.UNITS ? v.unit : "all", photo: old ? old.path : "", ...(v.kind === "want" ? { need_by: v.need_by || null } : {}) };
    if (blob) { body.photo = `${C.uid()}/${Date.now().toString(36)}-${b64(crypto.getRandomValues(new Uint8Array(6))).toLowerCase().replace(/[^0-9a-z]/g, "0")}.jpg`; await call("/storage/v1/object/offers/" + body.photo, { method: "POST", body: blob, headers: { "Content-Type": "image/jpeg", "Cache-Control": "max-age=31536000" } }); }
    const r = await call("/rest/v1/offers" + (old ? "?id=eq." + old.id : ""), { method: old ? "PATCH" : "POST", headers: { Prefer: "return=representation" }, body });
    if (blob && old && old.path) await call("/storage/v1/object/offers/" + old.path, { method: "DELETE" }).catch(() => {});
    if (!r || !r[0]) throw new Error("not saved"); return offer(r[0]);
  };
  C.openOffer = (o, open) => call("/rest/v1/offers?id=eq." + o.id, { method: "PATCH", body: { open } });
  C.dropOffer = async (o) => { await call("/rest/v1/offers?id=eq." + o.id, { method: "DELETE" }); if (o.path) await call("/storage/v1/object/offers/" + o.path, { method: "DELETE" }).catch(() => {}); };
  C.report = async (o, reason) => { try { await call("/rest/v1/reports", { method: "POST", body: { offer: o.id, reason: A.text(reason, 200) } }); } catch (e) { if (e.code !== "23505") throw e; } };

  // --- Wanted: offers that people send to somebody who asked for something ---
  C.bids = (want) => call(`/rest/v1/bids?select=*&want=eq.${want}&limit=200`);
  C.myBids = () => call(`/rest/v1/bids?select=want&bidder=eq.${C.uid()}&limit=200`);
  C.putBid = (want, b) => call("/rest/v1/rpc/make_bid", { method: "POST", body: { w: want, amount: b.price, in_days: b.days, words: b.note } });
  C.pickBid = (want, who) => call("/rest/v1/rpc/pick_bid", { method: "POST", body: { w: want, who } });
  C.dropBid = (want) => call(`/rest/v1/bids?want=eq.${want}&bidder=eq.${C.uid()}`, { method: "DELETE" });

  // --- Messages about an offer ---
  // Every conversation goes through the same functions (supabase/migrations/20261226_chat.sql). `k` names it: p.<person>, <offer>.<buyer> or g.<group>.
  C.config = config;
  const chat = (name, body = {}) => call("/rest/v1/rpc/chat_" + name, { method: "POST", body });
  C.chatList = async () => ((await chat("list")) || []).filter((x) => x.kind !== "g" || A.keepGroup({ space_kind: x.space_kind, key: x.key })); C.chatOpen = (k, looking = true, before = null, old = "") => chat("open", { k, looking, before, old }); C.chatSend = (k, words, reply_to, pic, once) => chat("send", { k, words, reply_to: reply_to || null, pic: pic || "", once });
  C.chatEdit = (k, msg, words) => chat("edit", { k, msg, words }); C.chatUndo = (k, msg) => chat("undo", { k, msg }); C.chatReact = (k, msg, face) => chat("react", { k, msg, face }); C.chatInfo = (k, msg) => chat("info", { k, msg });
  C.chatMuted = (k) => chat("muted", { k }); C.chatMute = (k, yes) => chat("mute", { k, yes }); C.chatPrefs = (show_ticks = null, show_here = null) => chat("prefs", { show_ticks, show_here });
  C.reportPerson = (other, reason, words, block) => rpcs("person_report", { other, reason, words, block }); C.reportsList = () => rpcs("reports_list"); C.reportClose = (report, block) => rpcs("report_close", { report, block });
  C.chatUnphoto = (path) => call("/storage/v1/object/chat/" + path, { method: "DELETE" }).catch(() => {});
  C.unread = async () => { const r = await chat("unread"); if (!r) return 0; if (A.heardNews) A.heardNews(r.live); return r.n; };

  // --- Groups: who is in them is worked out in the database from what a person said about themselves ---
  C.rooms = () => !!(C.profile && "role" in C.profile);   // false until the database has groups
  C.spaces = async () => ((await call("/rest/v1/rpc/my_spaces", { method: "POST", body: {} })) || []).filter(A.keepGroup);
  C.dropPost = (id) => call("/rest/v1/posts?id=eq." + id, { method: "DELETE" });
  C.reportPost = async (id) => { try { await call("/rest/v1/post_reports", { method: "POST", body: { post: id } }); } catch (e) { if (e.code !== "23505") throw e; } };
  C.people = (id) => call("/rest/v1/rpc/space_people", { method: "POST", body: { s: id } });
  C.person = (id) => call("/rest/v1/rpc/person", { method: "POST", body: { who: id } }).then((r) => (r && r[0]) || null);
  C.deptPeople = (dept) => call("/rest/v1/rpc/department_people", { method: "POST", body: { dept } });
  C.offersBy = async (id) => (await call(`/rest/v1/offers?select=*&owner=eq.${id}&kind=neq.want&open=is.true&order=created_at.desc&limit=20`)).map(offer);
  C.count = () => call("/rest/v1/rpc/people_count", { method: "POST", body: {} });
  C.feedback = (mood, body) => call("/rest/v1/feedback", { method: "POST", body: { mood, body: A.text(body, 600) } });
  C.usage = () => call("/rest/v1/rpc/usage_numbers", { method: "POST", body: {} });
  C.dashboard = () => call("/rest/v1/rpc/dashboard", { method: "POST", body: {} });
  const rpcs = (name, body = {}) => call("/rest/v1/rpc/" + name, { method: "POST", body });
  C.findPeople = (q) => rpcs("find_people", { q });
  C.madeGroups = () => rpcs("made_groups");
  C.startGroup = (title, why, about, closed = false) => rpcs("start_group", { title: A.text(title, 60), why, about_it: A.text(about, 240), closed });
  C.openGroups = async () => ((await rpcs("open_groups")) || []).filter(A.keepGroup); C.groupAsks = () => rpcs("group_asks"); C.groupLet = (s, who, yes) => rpcs("group_let", { s, who, yes }); C.faces = (who) => rpcs("faces", { who }); C.mailNames = (who) => rpcs("mail_names", { who });
  C.joinGroup = (s) => rpcs("join_group", { s });
  C.leaveGroup = (s) => rpcs("leave_group", { s });
  C.closeGroup = (s) => rpcs("close_group", { s });
  // A photo of the person, square and small. The old one is removed.
  C.face = async (blob) => { const was = C.profile.icon || "", path = `${C.uid()}/face-${Date.now().toString(36)}.jpg`; await call("/storage/v1/object/offers/" + path, { method: "POST", body: blob, headers: { "Content-Type": "image/jpeg", "Cache-Control": "max-age=31536000" } }); await C.icon(path); if (was.includes("/")) await call("/storage/v1/object/offers/" + was, { method: "DELETE" }).catch(() => {}); };
  C.icon = (icon) => { const was = (C.profile && C.profile.icon) || ""; return C.savePage({ icon }).then(() => { if (was.includes("/") && !icon.includes("/")) call("/storage/v1/object/offers/" + was, { method: "DELETE" }).catch(() => {}); }); };
  C.faceUrl = (icon) => (cfg && /^[0-9a-f-]{36}\/face-[0-9a-z]+\.jpg$/.test(icon || "") ? `${cfg.supabaseUrl}/storage/v1/object/public/offers/${icon}` : "");
  // --- Talk: the feed. Files go up first; if the post is refused they are taken away again.
  const TALK = /^[0-9a-f-]{36}\/[0-9a-z]+\.(jpg|mp4|webm)$/, unfile = (l) => (l && l.length ? call("/storage/v1/object/talk", { method: "DELETE", body: { prefixes: l } }).catch(() => {}) : null);
  C.talkUrl = (f) => (cfg && TALK.test(f || "") ? `${cfg.supabaseUrl}/storage/v1/object/public/talk/${f}` : "");
  C.talk = (tab, before = null, post = null) => rpcs("talk_list", { tab, before, post });
  C.talkSay = async (p, files = [], reply_to = null, tell = () => {}) => {
    const up = [];
    try { for (const [i, f] of files.entries()) { tell(i + 1, files.length); const path = `${C.uid()}/${Date.now().toString(36)}${b64(crypto.getRandomValues(new Uint8Array(9))).toLowerCase().replace(/[^0-9a-z]/g, "")}.${f.ext}`; await call("/storage/v1/object/talk/" + path, { method: "POST", body: f.blob, headers: { "Content-Type": f.ext === "jpg" ? "image/jpeg" : "video/" + f.ext, "Cache-Control": "max-age=31536000" } }); up.push(path); }
      return await rpcs("talk_say", { words: p.words, pics: up, url: p.url, place: p.place, year: p.year, reply_to }); } catch (e) { await unfile(up); throw e; }
  };
  C.talkLike = (post) => rpcs("talk_like", { post }); C.talkReport = (post) => rpcs("talk_report", { post }); C.talkOk = (post) => rpcs("talk_ok", { post });
  C.talkDrop = async (post) => { await unfile(await rpcs("talk_drop", { post })); };
  // What waits for an admin in the market and the groups, and the words that hold a post back.
  C.held = () => rpcs("held_list"); C.decide = async (kind, id, what) => { await unfile(await rpcs("held_decide", { kind, id, what })); };
  C.words = () => rpcs("held_words").then((l) => l.map((x) => (typeof x === "string" ? x : x.held_words))); C.word = (w, on_list) => rpcs("held_word", { w, on_list });
  // Messages between two people, papers of a class, and proofreading of the study guides.
  C.dmSend = (other, words) => rpcs("dm_send", { other, words: A.text(words, 1000) }); C.dmBlock = (other, yes) => rpcs("dm_block", { other, yes });
  C.papers = (k) => call(`/rest/v1/class_papers?select=year,code,person&class=eq.${k}&limit=500`);
  C.addPaper = async (k, year, code) => { try { await call("/rest/v1/class_papers", { method: "POST", body: { class: k, year, code } }); } catch (e) { if (e.code !== "23505") throw e; } };
  C.dropPaper = (k, year, code) => call(`/rest/v1/class_papers?class=eq.${k}&year=eq.${year}&code=eq.${code}`, { method: "DELETE" });
  C.checks = (c) => rpcs("guide_checks", { c }); C.check = (c, who_as, yes, words = "") => rpcs("guide_check", { c, who_as, yes, words });
  C.mySurveys = () => rpcs("my_surveys");
  C.answer = async (survey, answers) => { try { await call("/rest/v1/survey_answers", { method: "POST", body: { survey, answers } }); } catch (e) { if (e.code !== "23505") throw e; } };
  C.surveys = () => call("/rest/v1/surveys?select=id,title,questions,audience,open,created_at&order=created_at.desc&limit=50");
  C.putSurvey = async (v) => (await call("/rest/v1/surveys?select=id", { method: "POST", headers: { Prefer: "return=representation" }, body: v }))[0];
  C.openSurvey = (id, open) => call("/rest/v1/surveys?id=eq." + id, { method: "PATCH", body: { open } });
  // Course outlines and old papers that students give. The files are private: they are opened with the person's own login.
  C.studyHave = () => rpcs("study_have");
  C.studyOf = (code) => call(`/rest/v1/study_papers?select=id,code,kind,exam,year,body,files,person,by_name,created_at&code=eq.${encodeURIComponent(code)}&order=created_at.desc&limit=60`);
  C.studyGive = async (v, files, tell = () => {}) => {
    const up = [];
    try { for (const [i, f] of files.entries()) { tell(i + 1, files.length); const path = `${C.uid()}/${Date.now().toString(36)}${b64(crypto.getRandomValues(new Uint8Array(9))).toLowerCase().replace(/[^0-9a-z]/g, "")}.${f.ext}`; await call("/storage/v1/object/study/" + path, { method: "POST", body: f.blob, headers: { "Content-Type": f.ext === "pdf" ? "application/pdf" : "image/jpeg" } }); up.push(path); }
      await call("/rest/v1/study_papers", { method: "POST", body: { code: v.code, kind: v.kind, exam: v.exam || "", year: v.year || null, body: v.body || "", files: up } }); } catch (e) { if (up.length) await call("/storage/v1/object/study", { method: "DELETE", body: { prefixes: up } }).catch(() => {}); throw e; }
  };
  C.studyDrop = async (x) => { if (x.files.length) await call("/storage/v1/object/study", { method: "DELETE", body: { prefixes: x.files } }).catch(() => {}); await call("/rest/v1/study_papers?id=eq." + x.id, { method: "DELETE" }); };
  C.studyReport = async (id) => { try { await call("/rest/v1/study_reports", { method: "POST", body: { paper: id } }); } catch (e) { if (e.code !== "23505") throw e; } };
  // Shops on campus. `small`: a photo made small enough for the public bucket.
  C.shops = async () => (await rpcs("shops_list")).map((s) => ({ ...s, menu: Array.isArray(s.menu) ? s.menu : [] }));
  C.shopTap = (n, shop, how, items) => rpcs("shop_tap", { n, shop, how, items }); C.shopBought = (shop, amount) => rpcs("shop_bought", { shop, amount }); C.shopNumbers = (days) => rpcs("shop_numbers", { days }); C.shopDays = (shop, days) => rpcs("shop_days", { shop, days }); C.shopWanted = (shop, days) => rpcs("shop_wanted", { shop, days });
  C.shopPic = (p) => (cfg && /^[0-9a-f-]{36}\/[0-9a-z-]+\.jpg$/.test(p || "") ? `${cfg.supabaseUrl}/storage/v1/object/public/offers/${p}` : "");
  C.small = async (file) => { const im = await createImageBitmap(file, { imageOrientation: "from-image" }), k = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); for (const q of [0.82, 0.68, 0.5, 0.35]) { const b = await new Promise((r) => c.toBlob(r, "image/jpeg", q)); if (b && b.size < 390000) return b; } throw new Error("too big"); };
  C.shopSave = async (id, v, blob) => { let up = ""; if (blob) { up = `${C.uid()}/shop-${Date.now().toString(36)}.jpg`; await call("/storage/v1/object/offers/" + up, { method: "POST", body: blob, headers: { "Content-Type": "image/jpeg", "Cache-Control": "max-age=31536000" } }); } try { const r = await rpcs("shop_save", { shop: id, v: { ...v, photo: up || v.photo } }); if (up && v.photo) call("/storage/v1/object/offers/" + v.photo, { method: "DELETE" }).catch(() => {}); return r; } catch (e) { if (up) call("/storage/v1/object/offers/" + up, { method: "DELETE" }).catch(() => {}); throw e; } };
  C.shopDrop = async (id) => { const p = await rpcs("shop_drop", { shop: id }); if (p) await call("/storage/v1/object/offers/" + p, { method: "DELETE" }).catch(() => {}); };
  // The student ID card: a private photo, opened only by its owner and the people who run the app, deleted after the check.
  C.idByPhone = async () => { try { return !!(await rpcs("id_by_phone")); } catch (e) { if (e.status === 404) return false; throw e; } };
  C.idClaim = (v) => rpcs("id_claim", v); C.idForget = async () => { const l = (await call("/storage/v1/object/list/cards", { method: "POST", body: { prefix: C.uid(), limit: 100 } })) || []; if (l.length) await call("/storage/v1/object/cards", { method: "DELETE", body: { prefixes: l.map((f) => `${C.uid()}/${f.name}`) } }); return rpcs("id_forget"); };
  C.idMine = () => rpcs("id_mine"); C.idList = () => rpcs("id_list"); C.idCounts = () => rpcs("id_counts");
  C.idSave = async (v, blob) => { let card = ""; if (blob) { card = `${C.uid()}/${Date.now().toString(36)}${b64(crypto.getRandomValues(new Uint8Array(12))).toLowerCase().replace(/[^0-9a-z]/g, "")}.jpg`; await call("/storage/v1/object/cards/" + card, { method: "POST", body: blob, headers: { "Content-Type": "image/jpeg" } }); }
    try { localStorage.removeItem("pantnagar-app:v1:card-gone"); const r = await rpcs("id_save", { ...v, card }); if (card) uncard(card); return r; } catch (e) { if (card) await call("/storage/v1/object/cards", { method: "DELETE", body: { prefixes: [card] } }).catch(() => {}); throw e; } };
  // Older cards of mine go when a new one is sent.
  const uncard = async (keep) => { try { const l = await call("/storage/v1/object/list/cards", { method: "POST", body: { prefix: C.uid(), limit: 100 } }), old = (l || []).map((f) => `${C.uid()}/${f.name}`).filter((x) => x !== keep); if (old.length) await call("/storage/v1/object/cards", { method: "DELETE", body: { prefixes: old } }); } catch { /* tried again with the next one */ } };
  // The photo goes first: once the answer is written, nobody but its owner may see the file, and what cannot be seen cannot be deleted.
  C.idDecide = async (who, yes, reason, card) => { if (card) await call("/storage/v1/object/cards", { method: "DELETE", body: { prefixes: [card] } }); await rpcs("id_decide", { who, yes, reason }); };
  // Any time, by its owner: the photo of the card, and the note about it. Before the check this takes the request back.
  C.cardThere = async () => ((await call("/storage/v1/object/list/cards", { method: "POST", body: { prefix: C.uid(), limit: 100 } })) || []).length > 0;
  C.cardDelete = async () => { const l = (await call("/storage/v1/object/list/cards", { method: "POST", body: { prefix: C.uid(), limit: 100 } })) || []; if (l.length) await call("/storage/v1/object/cards", { method: "DELETE", body: { prefixes: l.map((f) => `${C.uid()}/${f.name}`) } }); if (await C.cardThere()) throw new Error("still there"); try { return await rpcs("id_uncard"); } catch (e) { if (e.status === 404) return ""; throw e; } };
  // My own card, when it has been checked and is still lying there.
  C.cardSweep = async () => { const k = "pantnagar-app:v1:card-gone", me = C.uid(); try { if (localStorage.getItem(k) === me) return; const m = (await rpcs("id_mine"))[0]; if (!m || m.state === "waiting") return; const l = await call("/storage/v1/object/list/cards", { method: "POST", body: { prefix: me, limit: 100 } }); if (l && l.length) await call("/storage/v1/object/cards", { method: "DELETE", body: { prefixes: l.map((f) => `${me}/${f.name}`) } }); localStorage.setItem(k, me); } catch { /* tried again next time */ } };
  // The team and the admins of groups.
  C.teamMe = () => rpcs("team_me"); C.teamTold = () => rpcs("team_told"); C.teamList = () => rpcs("team_list"); C.teamLog = () => rpcs("team_history"); C.teamFind = (q) => rpcs("team_find", { q }); C.teamWaiting = () => rpcs("team_waiting");
  C.teamSet = (who, new_title, new_powers) => rpcs("team_set", { who, new_title, new_powers }); C.teamDrop = (who) => rpcs("team_drop", { who }); C.teamInvite = (mail, new_title, new_powers) => rpcs("team_invite", { mail, new_title, new_powers }); C.teamUninvite = (mail) => rpcs("team_uninvite", { mail });
  C.keepers = async () => ((await rpcs("keepers")) || []).filter(A.keepGroup); C.keeperPeople = (s) => rpcs("keeper_people", { s }); C.groupAdmins = (s) => rpcs("group_admins", { s }); C.groupRemove = (s, who) => rpcs("group_remove", { s, who });
  C.keeperSet = async (s, who, yes) => { const card = await rpcs("keeper_set", { s, who, yes }); if (card) await call("/storage/v1/object/cards", { method: "DELETE", body: { prefixes: [card] } }).catch(() => {}); };
  C.cardFile = (path) => C.privateFile("cards", path);
  C.studyFile = (path) => C.privateFile("study", path);
  C.privateFile = async (box, path) => { const c = await config(), t = await token(); let r; try { r = await fetch(`${c.supabaseUrl}/storage/v1/object/authenticated/${box}/${path}`, { headers: { apikey: c.supabaseAnonKey, Authorization: "Bearer " + t } }); } catch { throw Object.assign(new Error("offline"), { offline: true }); } if (!r.ok) throw new Error("HTTP " + r.status); return r.blob(); };
  C.dropSurvey = (id) => call("/rest/v1/surveys?id=eq." + id, { method: "DELETE" });
  C.audience = (a) => rpcs("audience_size", { a });
  C.results = (s) => rpcs("survey_results", { s });
  C.savePage = async (v) => { const r = await call(`/rest/v1/profiles?id=eq.${C.uid()}`, { method: "PATCH", headers: { Prefer: "return=representation" }, body: v }); C.profile = r[0]; write(WHO, C.profile); };
  C.waiting = () => call("/rest/v1/rpc/people_waiting", { method: "POST", body: {} });
  C.confirm = (id) => call("/rest/v1/rpc/confirm_person", { method: "POST", body: { who: id } });

  // --- Notifications: this phone's address at its push service is kept in the database while they are on ---
  const PUSH = "pantnagar-app:v1:push", rpc = (name, body) => call("/rest/v1/rpc/" + name, { method: "POST", body });
  const phone = async () => (await navigator.serviceWorker.ready).pushManager;
  const tell = async (sub) => { const j = sub.toJSON(); await rpc("push_on", { e: sub.endpoint, k: j.keys.p256dh, a: j.keys.auth }); write(PUSH, { e: sub.endpoint, uid: C.uid() }); };
  const start = async () => {
    const m = await phone(); let sub = await m.getSubscription();
    if (!sub) { const { key } = await plain("/functions/v1/push"), raw = Uint8Array.from(atob(key.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)); sub = await m.subscribe({ userVisibleOnly: true, applicationServerKey: raw }); }
    await tell(sub);
  };
  C.push = {
    can: () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window,
    state: () => (!C.push.can() ? "none" : Notification.permission === "denied" ? "blocked" : Notification.permission === "granted" && (read(PUSH) || {}).uid === C.uid() ? "on" : "off"),
    // Must begin inside a tap: the phone asks for permission only then.
    on: async () => { const p = await Notification.requestPermission(); if (p !== "granted") return p === "denied" ? "blocked" : "off"; await start(); return "on"; },
    off: async () => { if (!C.push.can() || !read(PUSH)) return; const e = read(PUSH).e; write(PUSH, null); const r = await navigator.serviceWorker.getRegistration(), sub = r && await r.pushManager.getSubscription(); await rpc("push_off", { e }).catch(() => {}); if (sub) await sub.unsubscribe(); },
    // Phones change their address now and then, so it is checked at every start.
    keep: async () => { if (C.push.state() !== "on") return; const sub = await (await phone()).getSubscription(); if (!sub || sub.endpoint !== read(PUSH).e) await start(); },
  };
  C.news = () => call("/rest/v1/notices?select=id,title,body,created_at&order=created_at.desc&limit=30");
  C.putNews = (title, body) => call("/rest/v1/notices", { method: "POST", body: { title: A.text(title, 60), body: A.text(body, 240) } });
  C.dropNews = (id) => call("/rest/v1/notices?id=eq." + id, { method: "DELETE" });

  // What went wrong, in words a person can act on.
  C.say = (e) => { const m = String(e && e.message), k = e && e.code; if (k === "user_already_exists" || k === "email_exists" || /already registered/.test(m)) return "You are already registered. Log in instead."; if (k === "invalid_credentials" || /invalid login/i.test(m)) return "Wrong phone, email or PIN."; if (k === "weak_password") return "Choose a longer password."; if (k === "email_address_invalid") return "That email does not look right."; if (e && e.status === 429) return "Too many tries. Wait a few minutes."; return e && e.offline ? "No internet. Try again when you are connected." : /phone number in paper/.test(m) ? "There is a phone number in the text. Take it out." : /exam not over/.test(m) ? "This exam is not over yet. Give the paper after the last exam." : /too many study/.test(m) ? "You have given 20 today. Thank you. Come back tomorrow." : /phone number/.test(m) ? "Take the phone number out. People can message you here." : /too many notices/.test(m) ? "Only 3 notices a day, so people do not switch them off." : /cannot write to this/.test(m) ? "You cannot write to this person." : /too many papers/.test(m) ? "You have added 20 exams. That is the limit." : /unfit words/.test(m) ? "Some of these words are not allowed here. Please change them." : /id first/.test(m) ? "Add your student ID first." : /card missing/.test(m) ? "Add a photo of your ID card." : /students only/.test(m) ? "Hostel groups are for students. Check who you are under My account." : /too many asks/.test(m) ? "You are waiting for 10 groups. Let some answer first." : /too many groups/.test(m) ? "You have started 5 groups today. Try again tomorrow." : /too many surveys/.test(m) ? "Only 5 surveys a day." : /too many offers/.test(m) ? "You have posted 15 offers today. Try again tomorrow." : /too many bids/.test(m) ? "You have sent 30 offers today. Try again tomorrow." : /want is closed/.test(m) ? "This is closed now." : /bid is gone/.test(m) ? "This offer was taken back." : /too many messages/.test(m) ? "Too many messages in one hour. Wait a little." : /offer is gone/.test(m) ? "This offer is no longer there." : /row-level security/.test(m) ? "You cannot post right now. Check your account." : m === "signed out" ? "Sign in again." : "That did not work. Try again."; };
})();
