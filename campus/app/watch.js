/* Pantnagar on YouTube and Instagram: public videos of other people, and public pages of campus clubs. Nothing is copied.
   A long video opens on YouTube. A Short plays in YouTube's own player while a person scrolls through the reels.
   Titles are shortened, dates are to the nearest month or year. Checked on 24 December 2026. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  // [YouTube id, title, channel, about when, length, topic]
  A.WATCH = [
    ["E3D4fNJHiXE", "Chakku Talks with Pantnagar students", "Engraved", "2019", "7:45", "Campus"],
    ["tZ9aoiE0ALA", "Chakku Talks 2.0 with Rana, all about Pantnagar University", "Chakku Pantnagar", "2023", "14:13", "Campus"],
    ["Ma5j0RAkCdA", "Rich history and campus tour of Pantnagar University", "Deepak kholiya", "2022", "13:47", "Campus"],
    ["-RiRZtxwnM0", "Pantnagar Alumni Meet 2026, cultural program 4", "Dr. Jitendra Bhatt", "2026-11", "2:45", "Alumni"],
    ["efzLi1630zI", "Pantnagar University campus tour 2026", "Dipesh Maindolia", "2026-05", "12:18", "Campus"],
    ["3if18lKfB0c", "Pantnagar Ki Yadien, a song of college memories", "AVI JIGYASU PRODUCTION", "2025", "6:59", "Songs"],
    ["yCKVMwL0hiQ", "Sarojini Bhawan hostel tour: rooms, warden and facilities", "streamline with ikman", "2025", "16 min", "Hostels"],
    ["JfNaGfn7g08", "Campus tour of India's first agriculture university with Hari Sir", "AgriAddict", "2026-10", "43 min", "Campus"],
    ["SLQ5uVghjoQ", "Alumni meet, cultural night", "dishhdailyy", "2026-12", "17 min", "Alumni"],
    ["AU62_nOIarY", "Pantnagar Kisan Mela, day 2", "Smriti Kandpal", "2023", "4:15", "Fairs"],
    ["oKDJ7QIioag", "GBPUAT anthem, the college song", "GBPUAT Sankat Mochan", "2026-12", "6:10", "Songs"],
    ["QE2VLDpWCM8", "Campus tour, College of Agriculture", "HritiKXdXD", "2026-06", "23 min", "Campus"],
    ["aecE_-Cnfpw", "Alumni Almamater meet 2017", "Alumni Almamater Advancement Association", "2017", "7:49", "Alumni"],
    ["SmCN213x-w8", "My hostel room tour in GBPUAT", "Smriti Kandpal", "2023", "4:42", "Hostels"],
    ["X7tc19lUI4c", "GBPUAT campus tour", "Johnny Sujal", "2022", "13:16", "Campus"],
    ["wsM5gDXscjY", "Punjabi dance at the university alumni meet", "dishhdailyy", "2025", "13:40", "Alumni"],
    ["30M98X90_uA", "GBPUAT hostels: mess, fests, full information", "Smriti Kandpal", "2025", "9:23", "Hostels"],
    ["p_3Fv-bBX1A", "Alumni get-together in Mumbai", "The_Indian_Traveller", "2023", "5:40", "Alumni"],
  ];
  // [YouTube Short id, title, channel]
  A.SHORTS = [
    ["KaIOLZdaRvk", "Pantnagar's 12,661 acre campus", "indian overviewer"], ["xfpKXYaqRyM", "The stadium", "GBPUAT and ICAR updates"], ["YqgdCVGwbcY", "Alumni Meet 2025, batch of 1972", "Pantnagar'ians"], ["_7rOfcG8K78", "University library", "EXPLORE WITH VISHU"],
    ["NHZvE_UUXE0", "Razzmatazz 2023, College of Technology", "Ankita Chauhan"], ["8_QZopJX2LI", "A day as a Pantnagar student", "The_Pantnagar_editor"], ["vK8owpsJCkk", "Mess food in Visvesvaraya Bhawan", "NIKUNJ SHARMA VLOGS"], ["OFXzpwPNn9Y", "Sunset on campus", "echoes of amber"],
    ["l0iLiBQDgnk", "First day in Tagore Bhawan", "Harshvardhan kant"], ["OId08bkrleo", "Yeh hai hamara Pantnagar", "Pantnagar Uk06"], ["sxTVjTuYajw", "Athletic Meet 2023, the parade", "Smriti Kandpal"], ["jxEIu_2CzSI", "Tractor workshop", "Ayush Rai"],
    ["5gWT2QC1YOk", "Razzmatazz", "Vaibhav"], ["nr4Zy13f8Zc", "GB Pant University", "Gadarpur official"], ["b4mZMTCdr8U", "Foundation day", "Beauty of Pantnagar"], ["-i81rzskNZw", "College of Agriculture", "Rishabh Joshi"],
    ["dRsjoLwk2MY", "Administrative block", "Ayush Rai"], ["25TC8ia5_UQ", "Around the campus", "GBPUAT and ICAR updates"], ["6A5BzCzeGOY", "A glimpse of the university", "shivani Explores"], ["gJW1Qn6Bczw", "Campus and flowers", "Anupama_safar"],
  ];
  // [Instagram name, what it is]
  A.CLUBS = [["colosseum4cot", "Colosseum", "Technical fest, College of Technology"], ["theroboticsclub", "The Robotics Club", "Student club"], ["agriculture_society", "Agriculture Society", "Student society"], ["mediacell_cabm", "Media Cell", "College of Agribusiness Management"], ["gbpuatofficial", "GBPUA&T", "University page"], ["pant_bhawan_pantnagar", "Pant Bhawan", "Hostel"]];
  // "2026-05" or "2022" -> "7 months ago", "4 years ago"
  A.since = (d, now = new Date()) => { const [y, m] = d.split("-").map(Number), n = m ? (now.getFullYear() - y) * 12 + now.getMonth() + 1 - m : 0, yr = m ? Math.floor(n / 12) : now.getFullYear() - y; return m && n < 1 ? "This month" : m && n < 12 ? `${n} month${n > 1 ? "s" : ""} ago` : yr < 1 ? "This year" : `${yr} year${yr > 1 ? "s" : ""} ago`; };
  const pic = (id, k) => `https://i.ytimg.com/vi/${id}/${k}.jpg`;

  A.watchScreens = ({ S, app, page, esc, icon }) => {
    const I = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
    A.explore = (on) => `<nav class="tw-two four" aria-label="Explore">${[["videos", "Videos"], ["reels", "Reels"], ["photos", "Photos"], ["talk", "Talk"]].map(([k, t]) => `<a href="#${k}"${on === k ? ' aria-current="page"' : ""}>${t}</a>`).join("")}</nav>`;
    const card = ([id, t, by, d, len]) => `<a class="yt" href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener"><span class="yt-pic"><img src="${pic(id, "hq720")}" data-low="${pic(id, "hqdefault")}" alt="" loading="lazy" referrerpolicy="no-referrer"><em>${len}</em></span><span class="yt-row"><i aria-hidden="true">${esc(by[0].toUpperCase())}</i><span><b>${esc(t)}</b><small>${esc(by)} · ${A.since(d)}</small></span></span></a>`;
    const shelf = () => `<h2>Reels</h2><div class="yt-shelf">${A.SHORTS.slice(0, 10).map(([id, t]) => `<a href="#reels/${id}"><img src="${pic(id, "hq2")}" data-low="${pic(id, "hqdefault")}" alt="" loading="lazy" referrerpolicy="no-referrer"><b>${esc(t)}</b></a>`).join("")}</div>`;
    S.videos = () => {
      const all = "All", topics = [all, ...new Set(A.WATCH.map((v) => v[5]))]; let on = all;
      page("Explore", `${A.explore("videos")}<div class="yt-chips" role="group" aria-label="Topic">${topics.map((t) => `<button type="button" data-t="${t}" aria-pressed="${t === on}">${t}</button>`).join("")}</div><div class="yt-list" data-list></div><p class="dim">These videos belong to their makers and come from YouTube. Back brings you here again.</p>`);
      const list = app.querySelector("[data-list]"), draw = () => { const l = A.WATCH.filter((v) => on === all || v[5] === on).map(card); list.innerHTML = on === all ? l.slice(0, 2).join("") + shelf() + l.slice(2).join("") : l.join(""); };
      // YouTube answers with a tiny grey picture where the large one does not exist.
      const low = (e) => { const i = e.target; if (i.dataset && i.dataset.low && (e.type === "error" || i.naturalWidth <= 120)) { i.src = i.dataset.low; delete i.dataset.low; } }; list.addEventListener("load", low, true); list.addEventListener("error", low, true);
      for (const b of app.querySelectorAll("[data-t]")) b.onclick = () => { on = b.dataset.t; for (const x of app.querySelectorAll("[data-t]")) x.setAttribute("aria-pressed", x === b); draw(); };
      draw();
    };
    S["watch/id"] = () => location.replace("#videos");  // the address of an earlier version
    A.clubList = () => `<h2>Clubs on Instagram</h2><ul class="rows">${A.CLUBS.map(([u, n, s]) => `<li><a class="hit" href="#club/${u}"><span class="found t-r">${icon("leaf")}</span><span><b>${esc(n)}</b><small>${esc(s)}</small></span><span class="go" aria-hidden="true">›</span></a></li>`).join("")}</ul>`;
    S["club/id"] = (u) => {
      const c = A.CLUBS.find((x) => x[0] === u); if (!c) { location.replace("#photos"); return; }
      page(c[1], `<p>${esc(c[2])}</p><iframe class="tw-frame" src="https://www.instagram.com/${u}/embed/" title="${esc(c[1])} on Instagram" referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox"></iframe><p class="dim">This is their public Instagram page. A post opens in Instagram. Does nothing show here? <a href="https://www.instagram.com/${u}/" target="_blank" rel="noopener">Open it on Instagram</a></p>`, "#photos");
    };

    // --- One YouTube Short as a slide of the reels. The player is there only while the slide is on the screen. ---
    const link = (id) => `https://www.youtube.com/shorts/${id}`, sound = { on: false };
    A.shortSlide = ([id, t, by]) => `<section class="tw-slide tw yt-slide" data-yt="${id}"><div class="yt-box" style="background-image:url(${pic(id, "hq2")})"></div><div class="yt-cap"><div><b>${esc(by)}</b><span>${esc(t)}</span></div><button type="button" data-sound aria-label="Sound"></button><button type="button" data-send aria-label="Share">${I('<path d="M12 15V4M8 8l4-4 4 4M5 13v7h14v-7"/>')}</button><a href="${link(id)}" target="_blank" rel="noopener" data-out>YouTube</a></div></section>`;
    const tell = (s, func, args = []) => { const f = s.querySelector("iframe"); if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: "command", func, args }), "https://www.youtube-nocookie.com"); };
    const paint = (s) => { s.querySelector("[data-sound]").innerHTML = I(`<path d="M4 10v4h4l5 4V6L8 10z"/>${sound.on ? '<path d="M16.500 9a4 4 0 0 1 0 6M19 6.500a8 8 0 0 1 0 11"/>' : '<path d="M17 10l4 4M21 10l-4 4"/>'}`); s.querySelector("[data-sound]").setAttribute("aria-pressed", sound.on); };
    A.shortShow = (s) => {
      if (s.querySelector("iframe")) return; const id = s.dataset.yt, f = document.createElement("iframe"); s.dataset.play = "1"; paint(s);
      f.title = "YouTube Short"; f.allow = "autoplay; encrypted-media; picture-in-picture"; f.referrerPolicy = "strict-origin-when-cross-origin"; f.setAttribute("sandbox", "allow-scripts allow-same-origin allow-presentation");
      f.src = `https://www.youtube-nocookie.com/embed/${id}?autoplay=1&mute=1&playsinline=1&loop=1&playlist=${id}&controls=0&rel=0&enablejsapi=1&origin=${encodeURIComponent(location.origin)}`;
      f.onload = () => { f.contentWindow.postMessage(JSON.stringify({ event: "listening", id, channel: "widget" }), "https://www.youtube-nocookie.com"); tell(s, "addEventListener", ["onError"]); if (sound.on) tell(s, "unMute"); };
      s.querySelector(".yt-box").append(f);
    };
    A.shortHide = (s) => { const f = s.querySelector("iframe"); if (f) f.remove(); };
    A.shortBind = (s, share) => {
      const flip = () => { sound.on = !sound.on; tell(s, sound.on ? "unMute" : "mute"); if (sound.on) tell(s, "playVideo"); paint(s); }, id = s.dataset.yt; paint(s);
      s.querySelector("[data-sound]").onclick = flip; s.querySelector("[data-send]").onclick = () => share("Pantnagar", link(id));
      s.querySelector(".yt-box").onclick = () => { if (!s.querySelector("iframe")) return; if (!sound.on) { flip(); return; } const go = s.dataset.play !== "1"; s.dataset.play = go ? "1" : ""; tell(s, go ? "playVideo" : "pauseVideo"); };
    };
    // A video that its maker has since closed to other pages: say so, with the way to YouTube.
    addEventListener("message", (e) => {
      if (e.origin !== "https://www.youtube-nocookie.com") return; let m; try { m = JSON.parse(e.data); } catch { return; }
      const s = [...document.querySelectorAll("[data-yt]")].find((x) => { const f = x.querySelector("iframe"); return f && f.contentWindow === e.source; }); if (!s) return;
      if (m.event === "onReady" && sound.on) tell(s, "unMute");
      if (m.event === "onError") { s.querySelector(".yt-box").innerHTML = `<a class="btn main" href="${link(s.dataset.yt)}" target="_blank" rel="noopener" data-out>Watch on YouTube</a>`; }
    });
  };
})();
