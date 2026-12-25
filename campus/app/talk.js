/* Talk: one feed for students, alumni and teachers, read and answered like any timeline. Everything appears at once, except a post
   with a word on the admins' list: that waits (supabase/migrations/20261224_talk*.sql decide, not this file). */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), C = A.cloud, MAXS = 90, KEEP = 12e6;
  A.SPOTS = ["Library", "Auditorium", "Market", "Farms and fields", "Sports ground", "Roads and gates", "Canteen or mess", "Laboratory", "Temple", "Near Pantnagar"];
  A.reelLink = (s) => { const u = String(s || "").trim(); return /^https:\/\/(www\.|m\.)?(instagram\.com|youtube\.com|youtu\.be|facebook\.com|fb\.watch)\/[^\s<>"]+$/i.test(u) && u.length <= 300 ? u.replace(/^https:\/\/[^/]+/, (h) => h.toLowerCase()) : ""; };
  A.linkName = (u) => (/youtu/.test(u) ? "YouTube" : /insta/.test(u) ? "Instagram" : "Facebook");
  // The same post inside our own page. Nothing is loaded from Instagram or YouTube until somebody taps it. Facebook opens outside.
  A.embed = (u) => { const i = /instagram\.com\/(?:[\w.]+\/)?(p|reel|reels|tv)\/([\w-]{5,40})/i.exec(u), y = /(?:youtu\.be\/|[?&]v=|\/shorts\/)([\w-]{11})(?![\w-])/.exec(u); return i ? `https://www.instagram.com/${i[1].toLowerCase() === "p" ? "p" : "reel"}/${i[2]}/embed/` : y && /youtu/.test(u) ? `https://www.youtube-nocookie.com/embed/${y[1]}?playsinline=1` : ""; };
  // What was added, shown once in a window when the app is opened. A new `id` shows it again to everybody.
  A.WHATSNEW = { id: "2026-12-chat", items: [["chats", "b", "New messages", "Sent, delivered, seen. Reply, react, send photos, and pick your wallpaper and bubbles.", "#chats"], ["group", "t", "Clubs, teams and sports", "UCS, UDT, VSM, volleyball, guitar and many more. Join with one tap.", "#groups"], ["market", "m", "A new market", "Bigger photos, faster selling, and one tap to ask the seller.", "#market"], ["gym", "k", "Gym", "Train at home or in a gym, muscle by muscle.", "#gym"]] };
  A.ago = (t, now = Date.now()) => { const s = (now - new Date(t)) / 1000; return s < 60 ? "now" : s < 3600 ? Math.floor(s / 60) + " min" : s < 86400 ? Math.floor(s / 3600) + " h" : s < 6048e2 ? Math.floor(s / 86400) + " d" : new Date(t).toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(new Date(t).getFullYear() === new Date(now).getFullYear() ? {} : { year: "numeric" }) }); };
  // What a person typed -> what is sent, or the first thing wrong in words. `n`: how many files are chosen.
  A.readTalk = (v, n, year = new Date().getFullYear()) => {
    const words = String(v.words || "").trim().slice(0, 500), typed = String(v.link || "").trim(), link = A.reelLink(typed), spot = A.text(v.spot === "__other" ? v.other : v.spot, 60), taken = Number(v.taken);
    if (typed && !link) return { error: "Paste a full link from Instagram, YouTube or Facebook." };
    if (!words && !n && !link) return { error: "Write something, or add a photo." };
    if (A.hasPhone(words)) return { error: "Take the phone number out. Everyone who logs in can read this." };
    if (!n && !link) return { post: { words, url: "", place: "", year: null } };
    if (spot.length < 2) return { error: "Say where in Pantnagar it is." };
    if (!Number.isInteger(taken) || taken < 1960 || taken > year) return { error: `Write a year between 1960 and ${year}.` };
    return { post: { words, url: link, place: spot, year: taken } };
  };
  // Phones write the place into a video. Its numbers are blanked before it leaves the phone; the length stays the same.
  A.blankPlace = (bytes) => {
    let hits = 0;
    for (let at = 0; at < bytes.length; at += 65000) {
      let s = ""; const end = Math.min(bytes.length, at + 65064); for (let i = at; i < end; i += 4096) s += String.fromCharCode.apply(null, bytes.subarray(i, Math.min(end, i + 4096)));
      for (const m of s.matchAll(/[+-]\d{2}\.\d{2,}[+-]\d{3}\.\d{2,}/g)) { hits++; for (let i = 0; i < m[0].length; i++) if (/\d/.test(m[0][i])) bytes[at + m.index + i] = 48; }
    }
    return hits;
  };
  const jpeg = (src, w, h, max) => new Promise((ok, no) => { const k = Math.min(1, max / Math.max(w, h)), c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(h * k); c.getContext("2d").drawImage(src, 0, 0, c.width, c.height); c.toBlob((b) => (b ? ok(b) : no(new Error("picture"))), "image/jpeg", 0.8); });
  const event = (el, good, ms = 15000) => new Promise((ok, no) => { const t = setTimeout(() => no(new Error("slow")), ms); el.addEventListener(good, () => { clearTimeout(t); ok(); }, { once: true }); el.addEventListener("error", () => { clearTimeout(t); no(new Error("video")); }, { once: true }); });
  A.photoFile = async (file) => { const im = await createImageBitmap(file, { imageOrientation: "from-image" }); return { ext: "jpg", blob: await jpeg(im, im.width, im.height, 1440) }; };
  // A reel: its still picture, and the video itself. A big one, or a kind that other phones cannot play, is made smaller here.
  A.reelFile = async (file, say = () => {}) => {
    const v = document.createElement("video"), url = URL.createObjectURL(file); v.playsInline = true; v.muted = true; v.preload = "auto"; v.src = url;
    try {
      await event(v, "loadeddata");
      if (!Number.isFinite(v.duration)) { v.currentTime = 1e7; await event(v, "seeked").catch(() => {}); }
      const long = v.duration; if (!(long > 0.3)) throw new Error("video"); if (long > MAXS + 1) throw Object.assign(new Error("long"), { long: true });
      v.currentTime = Math.min(1, long / 2); await event(v, "seeked"); const still = await jpeg(v, v.videoWidth, v.videoHeight, 900);
      const kind = /mp4/.test(file.type) ? "mp4" : /webm/.test(file.type) ? "webm" : "";
      if (kind && file.size <= KEEP) {
        const bytes = new Uint8Array(await file.arrayBuffer()); let odd = false;
        for (let i = 0; i < bytes.length - 3 && !odd; i++) if (bytes[i] === 0x68 && ((bytes[i + 1] === 0x76 && bytes[i + 2] === 0x63 && bytes[i + 3] === 0x31) || (bytes[i + 1] === 0x65 && bytes[i + 2] === 0x76 && bytes[i + 3] === 0x31))) odd = true;  // hvc1, hev1
        if (!odd) { A.blankPlace(bytes); return [{ ext: kind, blob: new Blob([bytes], { type: "video/" + kind }) }, { ext: "jpg", blob: still }]; }
      }
      const type = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp8,opus", "video/webm"].find((t) => window.MediaRecorder && MediaRecorder.isTypeSupported(t)); if (!type) throw new Error("video");
      const k = Math.min(1, 960 / Math.max(v.videoWidth, v.videoHeight)), c = document.createElement("canvas"), g = c.getContext("2d"); c.width = Math.round(v.videoWidth * k / 2) * 2; c.height = Math.round(v.videoHeight * k / 2) * 2;
      const out = c.captureStream(30); let ac = null;
      try { ac = new AudioContext(); const to = ac.createMediaStreamDestination(); ac.createMediaElementSource(v).connect(to); v.muted = false; for (const t of to.stream.getAudioTracks()) out.addTrack(t); await ac.resume(); } catch { /* without sound */ }
      const rec = new MediaRecorder(out, { mimeType: type, videoBitsPerSecond: Math.min(1500000, Math.floor(13e6 * 8 / long)), audioBitsPerSecond: 96000 }), parts = []; rec.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
      v.currentTime = 0; await event(v, "seeked").catch(() => {});
      let live = true; const draw = () => { if (!live) return; g.drawImage(v, 0, 0, c.width, c.height); say(Math.min(99, Math.round(v.currentTime / long * 100))); requestAnimationFrame(draw); }; draw();
      const done = event(rec, "stop", (long + 60) * 1000), over = event(v, "ended", (long + 45) * 1000); rec.start(1000);
      try { await v.play(); } catch { v.muted = true; await v.play(); }
      try { await over; } finally { live = false; rec.stop(); if (ac) ac.close(); } await done;
      const ext = /mp4/.test(type) ? "mp4" : "webm", blob = new Blob(parts, { type: "video/" + ext }); if (blob.size < 2000 || blob.size > 19.5e6) throw new Error("video");
      return [{ ext, blob }, { ext: "jpg", blob: still }];
    } finally { URL.revokeObjectURL(url); }
  };

  A.talkScreens = ({ S, app, $, page, esc, icon, share, toast, onForm }) => {
    const live = () => C.on && C.session && C.profile && C.profile.ready, here = () => location.hash, boss = () => live() && C.profile.admin;
    const failed = (box, e, again) => { box.innerHTML = `<p class="err" role="alert">${esc(C.say(e))}</p><button class="btn" data-again>Try again</button>`; box.querySelector("[data-again]").onclick = again; };
    const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    const REPLY = I('<path d="M4 5h16v11H11l-5 4v-4H4z"/>'), HEART = I('<path d="M12 20S4 15 4 9.500A4.300 4.300 0 0 1 12 7.500 4.300 4.300 0 0 1 20 9.500C20 15 12 20 12 20z"/>'), SEND = I('<path d="M12 15V4M8 8l4-4 4 4M5 13v7h14v-7"/>');
    const say = (e) => (/place and year/.test(e.message) ? "Say where in Pantnagar it is, and the year." : /too many posts/.test(e.message) ? "That is a lot of posts. Wait a little." : C.say(e));
    const media = (t) => {
      const f = t.files.map(C.talkUrl); if (!f.length || f.some((x) => !x)) return "";
      return /\.jpg$/.test(t.files[0]) ? `<div class="tw-pics n${f.length}">${f.map((u) => `<button type="button" data-big="${esc(u)}" aria-label="Open the photo"><img src="${esc(u)}" alt="${esc(t.spot + ", " + t.taken)}" loading="lazy"></button>`).join("")}</div>` : `<video class="tw-reel" src="${esc(f[0])}" poster="${esc(f[1])}" controls playsinline preload="none"></video>`;
    };
    const linkCard = (t) => (A.embed(t.link) ? `<div data-embed="${esc(A.embed(t.link))}"><button type="button" class="tw-link"><b>Play from ${A.linkName(t.link)}</b><span aria-hidden="true">▶</span></button></div>` : `<a class="tw-link" href="${esc(t.link)}" target="_blank" rel="noopener nofollow ugc"><b>Watch on ${A.linkName(t.link)}</b><span aria-hidden="true">↗</span></a>`);
    const openEmbed = (box) => { const e = box.dataset.embed; box.innerHTML = `<iframe class="tw-frame${/youtube/.test(e) ? " wide" : ""}" src="${esc(e)}" title="Video" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-presentation"></iframe>`; };
    const post = (t, one) => `<article class="tw" data-id="${t.id}"><${t.who ? `a href="#person/${t.who}"` : "span"} class="tw-face">${A.face(t.name, { alumni: "r", teacher: "b", retired: "g", staff: "o" }[t.role] || "t", t.icon)}</${t.who ? "a" : "span"}><div>
      <p class="tw-who"><b>${esc(t.name)}</b>${t.sure ? ' <span class="tag g">✓</span>' : ""}${t.role === "alumni" ? ' <span class="tag">Alumni</span>' : ""} <time>${A.ago(t.created_at)}</time></p><p class="tw-line">${esc(t.line)}</p>
      ${t.body ? `<p class="tw-text">${esc(t.body)}</p>` : ""}${media(t)}${t.link && A.reelLink(t.link) ? linkCard(t) : ""}${t.spot ? `<p class="tw-spot">${esc(t.spot)}, ${t.taken}</p>` : ""}
      ${!t.ok ? `<p class="tw-wait">${t.mine ? "Only you see this. It appears for everyone when we have looked at it." : "Waiting"}</p>` : t.hidden ? '<p class="tw-wait">Hidden after reports. We are looking at it.</p>' : ""}
      ${t.ok && !t.hidden ? `<div class="tw-acts">${t.parent ? "" : `<a href="#talk/${t.id}" aria-label="Reply">${REPLY}<span>${Number(t.replies) || ""}</span></a>`}<button type="button" data-like aria-pressed="${t.liked}" aria-label="Like">${HEART}<span>${Number(t.likes) || ""}</span></button>${t.parent ? "" : `<button type="button" data-share aria-label="Share">${SEND}</button>`}<button type="button" data-more aria-label="More">•••</button></div>` : ""}<div data-menu></div>
      ${one === "look" ? `<div class="acts"><button class="btn main" data-ok>Let it through</button><button class="btn stop" data-drop>Remove</button><button class="btn stop" data-block>Remove and block</button></div>` : (!t.ok || t.hidden) && t.mine ? '<button class="btn" data-drop>Take it back</button>' : ""}</div></article>`;
    const sure = (b, ask, fn) => { b.onclick = async () => { if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = ask; return; } b.disabled = true; try { await fn(); } catch (e) { b.disabled = false; toast(say(e)); } }; };
    const bind = (box, list, again) => {
      for (const el of box.querySelectorAll(".tw")) {
        const t = list.find((x) => x.id === el.dataset.id), on = (s, f) => { const b = el.querySelector(s); if (b) b.onclick = () => f(b); }; if (!t || el.dataset.on) continue; el.dataset.on = 1;
        const drop = async () => { await C.talkDrop(t.id); toast("Removed"); again(true); };
        on("[data-like]", async (b) => { const paint = () => { b.setAttribute("aria-pressed", t.liked); b.querySelector("span").textContent = Number(t.likes) || ""; }, flip = () => { t.liked = !t.liked; t.likes = Number(t.likes) + (t.liked ? 1 : -1); paint(); }; if (b.dataset.busy) return; b.dataset.busy = 1; flip(); try { const now = await C.talkLike(t.id); if (now !== t.liked) flip(); } catch (e) { flip(); toast(say(e)); } delete b.dataset.busy; });
        on("[data-share]", () => share("Pantnagar", `${t.name}, ${t.line}${t.body ? ":\n" + t.body.slice(0, 200) : ""}\n${C.here()}#talk/${t.id}`));
        on("[data-more]", () => { const m = el.querySelector("[data-menu]"); if (m.innerHTML) { m.innerHTML = ""; return; } m.innerHTML = `<div class="acts">${t.mine || boss() ? '<button class="btn stop" data-gone>Delete</button>' : ""}${t.mine ? "" : '<button class="btn" data-bad>Report</button>'}</div>`; const g = m.querySelector("[data-gone]"), r = m.querySelector("[data-bad]"); if (g) sure(g, "Tap again to delete", drop); if (r) sure(r, "Tap again: not Pantnagar, or hurtful", async () => { await C.talkReport(t.id); m.innerHTML = '<p class="dim">Thank you. We will look at it.</p>'; }); });
        for (const b of el.querySelectorAll("[data-big]")) b.onclick = () => { const d = document.createElement("dialog"); d.className = "tw-big"; d.innerHTML = `<img src="${esc(b.dataset.big)}" alt=""><button class="btn">Close</button>`; d.onclick = () => d.close(); d.onclose = () => d.remove(); document.body.append(d); d.showModal(); };
        on("[data-ok]", async (b) => { b.disabled = true; try { await C.talkOk(t.id); toast("Everybody can see it now"); again(true); } catch (e) { b.disabled = false; toast(say(e)); } });
        const k = el.querySelector("[data-block]"); if (k) sure(k, "Tap again: they cannot write any more", async () => { await C.decide("talk", t.id, "block"); toast("Removed and blocked"); again(true); });
        const x = el.querySelector("[data-drop]"); if (x) sure(x, "Tap again to remove", drop);
        for (const e of el.querySelectorAll("[data-embed]")) e.querySelector("button").onclick = () => openEmbed(e);
        // One reel at a time.
        const v = el.querySelector("video"); if (v) v.onplay = () => { for (const o of document.querySelectorAll("video.tw-reel")) if (o !== v) o.pause(); };
      }
    };
    const TABS = [["all", "Everyone"], ["alumni", "Alumni"], ["mine", "Mine"]];
    const EMPTY = { all: "Nobody has written yet. Say the first thing.", alumni: "No alumni have written yet. Do you know a senior? Invite them.", mine: "You have not posted yet." };
    const two = (on) => A.explore(on);
    const ask = () => (C.profile.role === "alumni" ? "What do you remember about Pantnagar?" : "What is happening in Pantnagar?");
    S.talk = () => {
      if (!live()) { location.replace("#home"); return; }
      const at = here(), st = S.talk.st || (S.talk.st = { tab: "all" }); let list = [], run = 0;
      page("Explore", `${two("talk")}<a class="tw-new" href="#talk/new">${A.face(C.profile.name, "t", C.profile.icon)}<span>${ask()}</span></a><div data-look></div><div class="tabs" role="tablist">${TABS.map(([k, t]) => `<button type="button" role="tab" data-tab="${k}" aria-selected="${st.tab === k}">${t}</button>`).join("")}</div><div data-box aria-live="polite"><p class="dim">Loading…</p></div>`);
      const draw = async (fresh) => {
        const n = ++run, box = $("[data-box]"); if (fresh) list = [];
        try { const l = await C.talk(st.tab, list.length ? list[list.length - 1].created_at : null); if (n !== run || here() !== at) return; list = [...list, ...l.filter((x) => !list.some((y) => y.id === x.id))];
          box.innerHTML = (st.tab === "alumni" ? A.caseCard() : "") + (list.length ? list.map((t) => post(t)).join("") + (l.length === 20 ? '<button class="btn" data-older style="width:100%">Older</button>' : "") : `<p>${EMPTY[st.tab]}</p>${st.tab === "alumni" ? '<button class="btn" data-bring>Invite alumni</button>' : ""}`); bind(box, list, draw);
          const o = box.querySelector("[data-older]"), i = box.querySelector("[data-bring]"); if (o) o.onclick = () => { o.disabled = true; draw(); }; if (i) i.onclick = () => A.inviteTo("alumni"); } catch (e) { if (n === run && here() === at) failed(box, e, () => draw(true)); }
      };
      for (const b of app.querySelectorAll("[data-tab]")) b.onclick = () => { st.tab = b.dataset.tab; for (const x of app.querySelectorAll("[data-tab]")) x.setAttribute("aria-selected", x === b); draw(true); };
      draw(true); look($("[data-look]"));
    };

    // --- Photos and reels: a wall of pictures, and a full screen to swipe through -----------------------------------
    const PLAY = '<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg>', isReel = (t) => /\.(mp4|webm)$/.test(t.files[0] || "");
    const tile = (t) => { const pic = C.talkUrl(t.files.find((f) => /\.jpg$/.test(f))); return `<a href="#photos/${t.id}" class="${t.ok ? "" : "wait"}" aria-label="${esc(`${t.name}, ${t.spot}, ${t.taken}`)}">${pic ? `<img src="${esc(pic)}" alt="" loading="lazy">` : `<span class="tw-card"><b>${A.linkName(t.link)}</b>${esc(t.spot)}, ${t.taken}</span>`}${isReel(t) || !t.files.length ? `<i>${PLAY}</i>` : t.files.length > 1 ? `<i>${t.files.length}</i>` : ""}${t.ok ? "" : "<em>Waiting</em>"}</a>`; };
    const wall = { list: [], more: true };
    const pull = async (fresh) => { if (fresh) { wall.list = []; wall.more = true; } if (!wall.more) return; const l = await C.talk("media", wall.list.length ? wall.list[wall.list.length - 1].created_at : null); wall.list = [...wall.list, ...l.filter((x) => !wall.list.some((y) => y.id === x.id))]; wall.more = l.length === 20; };
    S.photos = () => {
      if (!live()) { location.replace("#home"); return; }
      const at = here(); page("Explore", `${two("photos")}<a class="btn main" href="#talk/new?photo">Add a photo or reel</a><div data-look></div><div data-box><p class="dim">Loading…</p></div>${A.clubList()}<h2>More of Pantnagar</h2><div class="acts"><a class="btn" href="#campus">Campus in 3D</a><a class="btn" href="#colleges">Colleges</a><a class="btn" href="#people">Find people</a></div>`);
      const draw = async (fresh) => { try { await pull(fresh); if (here() !== at) return; const box = $("[data-box]"); box.innerHTML = wall.list.length ? `<div class="tw-wall">${wall.list.map(tile).join("")}</div>${wall.more ? '<button class="btn" data-older style="width:100%">Older</button>' : ""}` : "<p>No photos or reels yet. Put up the first one: your hostel, your batch, a road you miss.</p>"; const o = box.querySelector("[data-older]"); if (o) o.onclick = () => { o.disabled = true; draw(false); }; } catch (e) { if (here() === at) failed($("[data-box]"), e, () => draw(true)); } };
      draw(true); look($("[data-look]"));
    };
    S["photos/id"] = (id) => (live() && C.isId(id) ? swipe(id) : location.replace("#photos"));
    S.reels = () => (live() ? swipe("", true) : location.replace("#home"));
    S["reels/id"] = (id) => (live() ? swipe(id, true) : location.replace("#home"));
    // `reels`: people's own reels first, then the YouTube Shorts. Otherwise everything on the wall.
    const swipe = async (id, reels) => {
      const at = here(); app.innerHTML = '<h1 class="gone" tabindex="-1">' + (reels ? "Reels" : "Photos and reels") + '</h1><div class="tw-full"><a class="tw-x" href="#' + (reels ? "videos" : "photos") + '" aria-label="Close">✕</a><div class="tw-swipe" data-swipe></div></div>'; const box = $("[data-swipe]");
      if (reels) { try { await pull(true); for (let n = 0; n < 2 && wall.more; n++) await pull(); } catch { /* the Shorts still play */ } if (here() !== at) return; }
      else if (!wall.list.some((x) => x.id === id)) { try { const l = (await C.talk("media", null, id)).filter((x) => x.id === id && (x.files.length || x.link)); if (here() !== at) return; if (!l.length) { location.replace("#talk/" + id); return; } wall.list = l; wall.more = true; await pull(); } catch (e) { if (here() === at) { toast(C.say(e)); location.replace("#photos"); } return; } if (here() !== at) return; }
      const slide = (t) => { const f = t.files.map(C.talkUrl), e = A.embed(t.link); return `<section class="tw-slide tw" data-id="${t.id}">${isReel(t) ? `<video src="${esc(f[0])}" poster="${esc(f[1])}" playsinline loop preload="none"></video>` : f.length ? `<div class="tw-side">${f.map((u) => `<img src="${esc(u)}" alt="${esc(t.spot + ", " + t.taken)}" loading="lazy">`).join("")}</div>` : `<div class="tw-out">${e ? `<div data-embed="${esc(e)}"><button type="button" class="btn main">Play from ${A.linkName(t.link)}</button></div>` : `<a class="btn main" href="${esc(t.link)}" target="_blank" rel="noopener nofollow ugc">Watch on ${A.linkName(t.link)} ↗</a>`}</div>`}
        <div class="tw-rail2">${t.ok ? `<button type="button" data-like aria-pressed="${t.liked}" aria-label="Like">${HEART}<span>${Number(t.likes) || ""}</span></button><a href="#talk/${t.id}" aria-label="Comments">${REPLY}<span>${Number(t.replies) || ""}</span></a><button type="button" data-share aria-label="Share">${SEND}</button>` : ""}<button type="button" data-more aria-label="More">•••</button></div>
        <div class="tw-cap"><b>${esc(t.name)}</b><small>${esc(t.line)}</small>${t.body ? `<p>${esc(t.body)}</p>` : ""}<small>${esc(t.spot)}, ${t.taken}${t.ok ? "" : ". Waiting to be checked."}${t.files.length > 1 && !isReel(t) ? `. ${t.files.length} photos, swipe sideways` : ""}</small><div data-menu></div></div></section>`; };
      const fill = () => { const have = new Set([...box.children].map((x) => x.dataset.id)); for (const t of wall.list) if (!have.has(t.id) && (!reels || isReel(t) || !t.files.length)) box.insertAdjacentHTML("beforeend", slide(t)); if (reels) { box.insertAdjacentHTML("beforeend", A.SHORTS.map(A.shortSlide).join("")); for (const s of box.querySelectorAll("[data-yt]")) A.shortBind(s, share); } bind(box, wall.list, () => { wall.list = []; location.hash = reels ? "#videos" : "#photos"; }); for (const s of box.children) if (!s.dataset.seen) { s.dataset.seen = 1; eye.observe(s); } };
      let quiet = false;
      const eye = new IntersectionObserver((l) => { for (const e of l) { if (e.target.dataset.yt) { if (e.isIntersecting && box.isConnected) A.shortShow(e.target); else A.shortHide(e.target); continue; } const v = e.target.querySelector("video"); if (v) { if (e.isIntersecting && box.isConnected) { v.muted = quiet; v.play().catch(() => { v.muted = quiet = true; v.play().catch(() => {}); }); } else v.pause(); } if (e.isIntersecting && !reels && e.target === box.lastElementChild && wall.more) pull().then(() => { if (here() === at) fill(); }).catch(() => {}); } }, { root: box, threshold: 0.6 });
      box.onclick = (e) => { const v = e.target.closest("video"); if (!v) return; if (v.muted) { quiet = v.muted = false; if (v.paused) v.play(); } else if (v.paused) v.play(); else v.pause(); };
      fill(); const s = [...box.children].find((x) => id && (x.dataset.id === id || x.dataset.yt === id)); if (s) box.scrollTop = s.offsetTop;
    };

    // --- New in the app: once after an update, on the home screen -----------------------------------------------------
    A.whatsNew = (asked) => {
      const K = "pantnagar-new", N = A.WHATSNEW; if (!live() || document.querySelector("dialog[open]")) return;
      if (!asked) {
        try { if (localStorage.getItem(K) === N.id) return; localStorage.setItem(K, N.id); } catch { return; }
        if (C.profile.created_at && Date.now() - new Date(C.profile.created_at) < 6e5) return;  // everything is new to them
      }
      const d = document.createElement("dialog"), [first, ...rest] = N.items; d.className = "fresh"; d.setAttribute("aria-labelledby", "fresh-h");
      d.innerHTML = `<div class="fresh-in"><h2 id="fresh-h" tabindex="-1" autofocus>New in the app</h2><a class="fresh-one" href="${first[4]}">${first[0] === "gym" ? A.bodyMap("front", ["chest", "abs", "quads", "shoulders"], false) : A.basket()}<span><b>${first[2]}</b><small>${first[3]}</small></span><i>Open</i></a><ul>${rest.map(([i, c, t, s, h]) => `<li><a href="${h}"><span class="found t-${c}">${icon(i)}</span><span><b>${t}</b><small>${s}</small></span></a></li>`).join("")}</ul></div><div class="fresh-end"><button class="btn">Go to the app</button></div>`;
      d.onclick = (e) => { if (e.target === d || e.target.closest("a, button")) d.close(); }; d.onclose = () => d.remove(); document.body.append(d); d.showModal();
    };
    S.new = () => { if (!live()) { location.replace("#home"); return; } location.replace("#home"); setTimeout(() => A.whatsNew(true), 500); };
    const look = async (el) => { if (!el || !boss()) return; try { const [a, b] = await Promise.all([C.talk("waiting"), C.held()]), n = a.length + b.length; if (el.isConnected && n) el.innerHTML = `<a class="next" href="#talk/waiting"><span class="num">${n > 19 ? "20+" : n}</span><span><b>waiting for you</b><small>Look at them before others do</small></span></a>`; } catch { /* shown next time */ } };
    A.fromAlumni = async (el) => {
      try { const l = await C.talk("alumni", null); if (!el.isConnected) return; el.innerHTML = l.length ? l.map((t) => post(t)).join("") : `<p>${EMPTY.alumni}</p><button class="btn" data-bring>Invite alumni</button>`; bind(el, l, () => A.fromAlumni(el)); const i = el.querySelector("[data-bring]"); if (i) i.onclick = () => A.inviteTo("alumni"); } catch (e) { if (el.isConnected) failed(el, e, () => A.fromAlumni(el)); }
    };
    A.talkCard = async (el) => {
      if (!el || !live()) return;
      el.innerHTML = '<div data-look></div><div data-top></div>'; look($("[data-look]", el)); if (C.profile.year === "Driver") return;
      try { const l = (await C.talk("home")).slice(0, 2), top = el.querySelector("[data-top]"); if (!top || !top.isConnected) return; top.innerHTML = `<div class="h-row"><h2>Say it to everyone</h2><a href="#talk">See all</a></div><a class="tw-new" href="#talk/new">${A.face(C.profile.name, "t", C.profile.icon)}<span>${ask()}</span></a><div class="pills"><a href="#talk/new?ask">Ask a question</a><a href="#talk/new?photo">Photo or reel</a><a href="#photos">See photos</a></div>${l.map((t) => post(t)).join("")}`; bind(top, l, () => A.talkCard(el)); } catch { el.innerHTML = ""; /* shown next time */ }
    };
    const heldCard = (h) => `<article class="tw" data-held="${h.kind}:${esc(h.id)}"><span class="tw-face">${A.face(h.who, "o", "")}</span><div><p class="tw-who"><b>${esc(h.who)}</b> <span class="tag">${h.kind === "offer" ? "Market" : "Group"}</span> <time>${A.ago(h.created_at)}</time></p><p class="tw-line">${esc(h.line)}</p><p class="tw-text">${esc(h.body)}</p>${h.kind === "post" && h.photo ? `<button class="btn sm" data-see="${esc(h.photo)}">Show the photo</button>` : ""}<p class="tw-wait">${h.why === "words" ? "Held because of a word on your list" : "Hidden after three reports"}</p><div class="acts"><button class="btn main" data-do="keep">Let it through</button><button class="btn stop" data-do="remove">Remove</button><button class="btn stop" data-do="block">Remove and block</button></div></div></article>`;
    S["talk/waiting"] = () => {
      if (!boss()) { location.replace("#talk"); return; }
      const at = here(); page("Look at these first", '<div data-box><p class="dim">Loading…</p></div><a class="btn" href="#talk/words">Words that hold a post back</a>', "#talk");
      const draw = async () => { try { const [l, h] = await Promise.all([C.talk("waiting"), C.held()]); if (here() !== at) return; const box = $("[data-box]"); box.innerHTML = l.length + h.length ? l.map((t) => post(t, "look")).join("") + h.map(heldCard).join("") : "<p>Nothing is waiting.</p>"; for (const b of box.querySelectorAll("[data-see]")) b.onclick = async () => { b.disabled = true; try { const u = URL.createObjectURL(await C.privateFile("chat", b.dataset.see)); b.outerHTML = `<img class="ph1" src="${u}" alt="The photo">`; } catch (e) { b.disabled = false; toast(C.say(e)); } }; bind(box, l, draw);
        for (const el of box.querySelectorAll("[data-held]")) { const [kind, id] = el.dataset.held.split(":"); for (const b of el.querySelectorAll("[data-do]")) { const w = b.dataset.do, run = async () => { await C.decide(kind, id, w); toast({ keep: "Everybody can see it now", remove: "Removed", block: "Removed and blocked" }[w]); draw(); }; if (w === "keep") b.onclick = async () => { b.disabled = true; try { await run(); } catch (e) { b.disabled = false; toast(say(e)); } }; else sure(b, w === "block" ? "Tap again: they cannot write any more" : "Tap again to remove", run); } } } catch (e) { if (here() === at) failed($("[data-box]"), e, draw); } }; draw();
    };
    S["talk/words"] = () => {
      if (!boss()) { location.replace("#talk"); return; }
      const at = here(); page("Words that hold a post", '<p>A discussion, reply, offer or group message with one of these waits until you have looked at it. Spellings like "t a n s e n" are caught too.</p><form><label>Add a word<input name="word" maxlength="40" autocomplete="off" autocapitalize="off" required></label><p class="err" role="alert"></p><button class="btn main">Add</button></form><h2>On the list</h2><p class="dim">Tap one to take it off.</p><div data-box><p class="dim">Loading…</p></div>', "#talk/waiting");
      const draw = async () => { try { const l = await C.words(); if (here() !== at) return; const box = $("[data-box]"); box.innerHTML = `<div class="chips">${l.map((w) => `<button type="button" data-w="${esc(w)}">${esc(w)}</button>`).join("")}</div>`; for (const b of box.querySelectorAll("[data-w]")) sure(b, "Take off?", async () => { await C.word(b.dataset.w, false); draw(); }); } catch (e) { if (here() === at) failed($("[data-box]"), e, draw); } };
      onForm((v) => { const w = A.text(v.word, 40).toLowerCase(); if (!/^[\p{L}\p{M}\p{N}]{2,40}$/u.test(w)) return "Write one word, without spaces."; C.word(w, true).then(() => { $("form").reset(); toast("Added"); draw(); }).catch((e) => { $(".err").textContent = say(e); }); return ""; }); draw();
    };
    S["talk/id"] = async (id) => {
      if (!live() || !C.isId(id)) { location.replace("#talk"); return; }
      const at = here(); page("Post", '<div data-box><p class="dim">Loading…</p></div>', "#talk");
      const draw = async () => {
        let l; try { l = await C.talk("all", null, id); } catch (e) { if (here() === at) failed($("[data-box]"), e, draw); return; } if (here() !== at) return;
        const box = $("[data-box]"), t = l.find((x) => x.id === id); if (!t) { box.innerHTML = '<p>This post is gone.</p><a class="btn main" href="#talk">Pantnagar talk</a>'; return; }
        box.innerHTML = `${post(t)}${t.ok && !t.hidden ? `<form class="say"><textarea name="text" rows="1" maxlength="500" required aria-label="Your reply" placeholder="Reply to ${esc(t.name.split(/\s+/)[0])}"></textarea><button class="btn main" aria-label="Send">Send</button></form><p class="err" role="alert"></p>` : ""}<div class="tw-replies">${l.filter((x) => x.parent === id).map((x) => post(x)).join("")}</div>`;
        bind(box, l, (gone) => (gone && !document.querySelector(".tw") ? (location.hash = "#talk") : C.talk("all", null, id).then((n) => (n.some((x) => x.id === id) ? draw() : (location.hash = "#talk"))).catch(() => (location.hash = "#talk"))));
        const f = box.querySelector("form"); if (f) onForm((v) => { const w = A.text(v.text, 500); if (!w) return ""; if (A.hasPhone(w)) return "Take the phone number out. Everyone who logs in can read this."; const b = f.querySelector("button"); b.disabled = true; C.talkSay({ words: w, url: "", place: "", year: null }, [], id).then(draw).catch((e) => { b.disabled = false; $(".err").textContent = say(e); }); return ""; });
      };
      await draw();
    };
    S["talk/new"] = (_, q) => {
      if (!live()) { location.replace("#home"); return; }
      const at = here(), st = { files: [], busy: false, off: null }, og = (t, l) => `<optgroup label="${t}">${l.map((x) => `<option>${esc(x)}</option>`).join("")}</optgroup>`;
      const asks = q && q.has("ask"), alum = C.profile.role === "alumni";
      page(q && q.has("photo") ? "Photo or reel" : asks ? (alum ? "Give a problem" : "Ask a question") : "New post", `<form class="tw-form"><textarea name="words" maxlength="500" aria-label="Your post" placeholder="${asks ? (alum ? "What is stuck, and what have you tried?" : "Your question, and what you have tried so far") : alum ? "The mess, a teacher, a road at night" : "What is happening?"}"></textarea><div data-see></div>
        <div class="acts"><label class="btn">Photos<input type="file" accept="image/*" multiple data-pics></label><label class="btn">Reel<input type="file" accept="video/*" data-reel></label><button type="button" class="btn" data-link>Instagram link</button></div>
        <label data-url hidden>Link to your post or reel<input name="link" inputmode="url" maxlength="300" autocomplete="off" autocapitalize="off" placeholder="https://www.instagram.com/reel/"></label>
        <div data-where hidden><label>Where in Pantnagar is it?<select name="spot"><option value="">Choose</option>${og("Around campus", A.SPOTS)}${og("Hostels", A.HOSTELS.map((h) => h.name))}${og("Colleges", A.SCHOOLS.map((c) => c.title))}<option value="__other">Another place</option></select></label><label data-other hidden>Which place?<input name="other" maxlength="60" autocomplete="off"></label><label>Which year is it from?<input name="taken" inputmode="numeric" maxlength="4" value="${new Date().getFullYear()}"></label><div class="note"><b>Only Pantnagar.</b> Anything else is taken down. Use your own, and ask the people in it. Anyone who has its web address can open it.</div></div>
        <p class="err" role="alert"></p><button class="btn main" data-post>Post</button></form><p class="dim">Everyone who is logged in sees it with your name.</p>`, "#talk");
      const err = (t) => { $(".err").textContent = t; }, go = $("[data-post]"), see = $("[data-see]"), url = $("[name=link]"), urls = [];
      const paint = () => { for (const u of urls.splice(0)) URL.revokeObjectURL(u); const reel = st.files.length && st.files[0].ext !== "jpg", pics = reel ? [st.files[1]] : st.files; see.innerHTML = pics.length ? `<div class="tw-pics n${pics.length}">${pics.map((f) => { const u = URL.createObjectURL(f.blob); urls.push(u); return `<img src="${u}" alt="">`; }).join("")}</div>${reel ? `<p class="dim">Reel ready, ${(st.files[0].blob.size / 1e6).toFixed(1)} MB</p>` : ""}<button type="button" class="btn" data-clear>Take out</button>` : ""; const c = see.querySelector("[data-clear]"); if (c) c.onclick = () => { st.files = []; paint(); }; $("[data-where]").hidden = !st.files.length && !url.value.trim(); };
      const work = async (fn) => { if (st.busy) return; st.busy = true; go.disabled = true; err(""); try { await fn(); } finally { st.busy = false; if (here() === at) { go.disabled = false; paint(); } } };
      $("[data-pics]").onchange = (e) => { const l = [...e.target.files]; e.target.value = ""; if (l.length) work(async () => { const old = st.files.filter((f) => f.ext === "jpg" && st.files[0].ext === "jpg"); for (const f of l.slice(0, 4 - old.length)) { try { old.push(await A.photoFile(f)); } catch { err("One picture could not be read."); } } st.files = old; if (l.length > 4) err("Four photos in one post."); }); };
      $("[data-reel]").onchange = (e) => { const f = e.target.files[0]; e.target.value = ""; if (f) work(async () => { see.innerHTML = '<p class="dim" data-pc>Reading your reel…</p>'; try { st.files = await A.reelFile(f, (n) => { const p = $("[data-pc]"); if (p) p.textContent = `Making it smaller, ${n}%. Keep the app open.`; }); } catch (x) { st.files = []; err(x.long ? "Choose a reel of 90 seconds or less." : "This phone could not read that video. If it is on Instagram, paste its link instead."); } }); };
      $("[data-link]").onclick = () => { $("[data-url]").hidden = false; url.focus(); }; url.oninput = () => { $("[data-where]").hidden = !st.files.length && !url.value.trim(); };
      $("[name=spot]").onchange = (e) => { $("[data-other]").hidden = e.target.value !== "__other"; };
      onForm((v) => {
        if (st.busy) return "Wait until it is ready."; const r = A.readTalk(v, st.files.length); if (r.error) return r.error; st.busy = true; go.disabled = true; go.textContent = "Sending…";
        C.talkSay(r.post, st.files, null, (i, n) => { go.textContent = n > 1 ? `Sending ${i} of ${n}…` : "Sending…"; }).then(() => { for (const u of urls.splice(0)) URL.revokeObjectURL(u); toast("Posted"); S.talk.st = { tab: "all" }; if (here() === at) location.hash = st.files.length || r.post.url ? "#photos" : "#talk"; }).catch((e) => { st.busy = false; go.disabled = false; go.textContent = "Post"; err(say(e)); });
        return "";
      });
    };
  };
})();
