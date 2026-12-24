/* Pantnagar on YouTube and Instagram. Only public videos that their owners let other pages play, and public pages of campus clubs.
   They play inside the app in YouTube's and Instagram's own players; nothing is copied. Checked on 24 December 2026. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  // [YouTube id, what it shows, whose channel]
  A.WATCH = [
    ["efzLi1630zI", "Campus tour, 2026", "Dipesh Maindolia"], ["Ma5j0RAkCdA", "History and campus", "Deepak kholiya"], ["lrMXeQm8sso", "A road trip through campus", "Komal & Kamal"], ["kV4gW6BM5AY", "The university song", "Neha Mahanty"],
    ["9hIOE_KD0DM", "Alumni meet, 2020", "Pantnagar TV"], ["PdRCQneNgFM", "Pantnagar in old pictures", "Vikas Srivastava"], ["FAv4lXkFUFo", "Bird’s eye view, an old video", "Milam Saxena"], ["XNJTUjyZLOI", "Kisan Mela, 2023", "Smriti Kandpal"],
    ["ApfEJbL3kgI", "All the colleges", "Local RNA"], ["X7tc19lUI4c", "Around the campus", "Johnny Sujal"], ["QE2VLDpWCM8", "College of Agriculture", "HritiKXdXD"], ["YG7APGRD7ls", "A hostel tour", "Smriti Kandpal"],
  ];
  // [Instagram name, what it is]
  A.CLUBS = [["colosseum4cot", "Colosseum", "Technical fest, College of Technology"], ["theroboticsclub", "The Robotics Club", "Student club"], ["agriculture_society", "Agriculture Society", "Student society"], ["mediacell_cabm", "Media Cell", "College of Agribusiness Management"], ["gbpuatofficial", "GBPUA&T", "University page"], ["pant_bhawan_pantnagar", "Pant Bhawan", "Hostel"]];
  A.watchScreens = ({ S, page, esc, icon }) => {
    const frame = (src, title, cls) => `<iframe class="tw-frame ${cls}" src="${esc(src)}" title="${esc(title)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin" sandbox="allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-presentation"></iframe>`;
    const tube = ([id, t, by]) => `<a href="#watch/${id}"><img src="https://i.ytimg.com/vi/${id}/mqdefault.jpg" alt="" loading="lazy" referrerpolicy="no-referrer"><i><svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M8 5v14l11-7z"/></svg></i><b>${esc(t)}</b><small>${esc(by)}</small></a>`;
    const club = ([u, n, s]) => `<li><a class="hit" href="#club/${u}"><span class="found t-r">${icon("leaf")}</span><span><b>${esc(n)}</b><small>${esc(s)}</small></span><span class="go" aria-hidden="true">›</span></a></li>`;
    const mine = '<p class="dim">Is one of these yours? <a href="#talk/new?photo">Post it here</a> and it stays in the app.</p>';
    A.watchShelf = () => `<h2>Pantnagar on YouTube</h2><div class="tw-tube">${A.WATCH.map(tube).join("")}</div><h2>Clubs on Instagram</h2><ul class="rows">${A.CLUBS.map(club).join("")}</ul>${mine}`;
    S["watch/id"] = (id) => {
      const v = A.WATCH.find((x) => x[0] === id); if (!v) { location.replace("#photos"); return; }
      page(v[1], `${frame(`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&playsinline=1&rel=0`, v[1], "wide")}<p style="margin-top:12px"><b>${esc(v[2])}</b><br><span class="dim">on YouTube</span></p><p class="dim">Does it not play? <a href="https://www.youtube.com/watch?v=${id}" target="_blank" rel="noopener">Open it on YouTube</a></p><h2>More</h2><div class="tw-tube">${A.WATCH.filter((x) => x !== v).slice(0, 6).map(tube).join("")}</div>`, "#photos");
    };
    S["club/id"] = (u) => {
      const c = A.CLUBS.find((x) => x[0] === u); if (!c) { location.replace("#photos"); return; }
      page(c[1], `<p>${esc(c[2])}</p>${frame(`https://www.instagram.com/${u}/embed/`, c[1] + " on Instagram", "")}<p class="dim">This is their public Instagram page. A post opens in Instagram. Does nothing show here? <a href="https://www.instagram.com/${u}/" target="_blank" rel="noopener">Open it on Instagram</a></p>${mine}`, "#photos");
    };
  };
})();
