/* Installing, shown on a small phone: where to tap, one step after the other, again and again. Drawn with page elements, so it needs no video.
   Only for browsers without an install button of their own (iPhone, and Android browsers other than Chrome). */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const I = (d, w = 2) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const SHARE = I('<path d="M12 15V3M8 7l4-4 4 4M7 11H5v10h14V11h-2"/>'), DOTS = I('<path d="M5 12h.01M12 12h.01M19 12h.01"/>', 4), UP = I('<path d="M12 5h.01M12 12h.01M12 19h.01"/>', 4), PLUS = I('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8v8M8 12h8"/>');
  const LOGO = '<img src="logo-poster-192.png" alt="">', site = `<div class="fsite">${LOGO}<b>Pantnagar Campus</b><i></i><i></i></div>`;
  const row = (t, i, on) => `<p class="${on ? "on" : ""}"><span>${t}</span>${i}</p>`, grey = '<p class="g"><span></span></p>';
  const sheet = `<div class="fsheet">${grey}${grey}${row("Add to Home Screen", PLUS, 1)}${grey}</div>`, add = `<div class="fsheet full"><header><u>Cancel</u><u class="on">Add</u></header><div class="fadd">${LOGO}<b>Pantnagar</b></div></div>`;
  const home = `<div class="fhome">${"<i></i>".repeat(5)}<span>${LOGO}<em>Pantnagar</em></span>${"<i></i>".repeat(2)}</div>`;
  const bar = (at, l, r) => `<div class="fbar ${at}">${l || ""}<span>pantnagar</span>${r || ""}</div>`;
  const end = [[sheet, 50, 72, "Scroll down and tap <b>Add to Home Screen</b>"], [add, 84, 12, "Tap <b>Add</b> at the top right"], [home, 0, 0, "Done. Open <b>Pantnagar</b> from your home screen"]];
  const page = (b, more = "") => site + b + more;
  // [what is on the little screen, where the finger taps in percent, what is said]
  A.FILMS = {
    safari: [[page(`<div class="fbar low tools">${I('<path d="M15 5l-7 7 7 7"/>')}${SHARE}${I('<path d="M5 5h10v14H5zM9 5V3h10v14h-4"/>')}</div>`), 50, 93, "Tap <b>Share</b> at the bottom"], ...end],
    safari26: [[page(bar("low", "", DOTS)), 86, 92, "Tap the <b>three dots</b> next to the address"], [page(bar("low", "", DOTS), `<div class="fmenu low">${row("Share", SHARE, 1)}${grey}${grey}</div>`), 62, 51, "Tap <b>Share</b>"], ...end],
    ioschrome: [[page(bar("top", "", SHARE)), 87, 8, "Tap <b>Share</b> at the top, beside the address"], ...end],
    iosother: [[page(bar("low", "", DOTS)), 86, 92, "Open the browser menu"], [page(bar("low", "", DOTS), `<div class="fmenu low">${row("Share", SHARE, 1)}${grey}${grey}</div>`), 62, 51, "Tap <b>Share</b>"], ...end],
    inapp: [[page(bar("top", "", "")) + '<div class="fbtn">Open in Safari</div>', 50, 78, "Tap <b>Open in Safari</b> below"], [page(bar("low", "", DOTS)) + '<div class="fbtn">Install the app</div>', 50, 74, "In Safari, tap <b>Install the app</b>. It shows the rest"]],
    tochrome: [[page(bar("top", "", "")) + '<div class="fbtn">Open in Chrome</div>', 50, 78, "Tap <b>Open in Chrome</b> below"], [page(bar("top", "", UP)) + '<div class="fbtn">Install the app</div>', 50, 78, "In Chrome, tap <b>Install the app</b>"], [page(bar("top", "", UP), '<div class="fask"><b>Install app</b><span>Pantnagar</span><u class="on">Install</u></div>'), 78, 60, "Tap <b>Install</b>"], [home, 0, 0, "Done. Open <b>Pantnagar</b> from your home screen"]],
    chrome: [[page(bar("top", "", UP)), 88, 8, "Tap <b>⋮</b> at the top right"], [page(bar("top", "", UP), `<div class="fmenu top">${grey}${grey}${row("Add to Home screen", PLUS, 1)}${grey}</div>`), 62, 34, "Tap <b>Add to Home screen</b>"], [page(bar("top", "", UP), '<div class="fask"><b>Install app</b><span>Pantnagar</span><u class="on">Install</u></div>'), 78, 60, "Tap <b>Install</b>"], [home, 0, 0, "Done. Open <b>Pantnagar</b> from your home screen"]],
  };
  // Puts the film into `box` and runs it until the box is gone. A tap on a dot shows that step and stays there a little longer.
  A.playFilm = (box, kind) => {
    const F = A.FILMS[kind]; if (!box || !F) return;
    box.innerHTML = `<div class="film1"><div class="fphone" aria-hidden="true">${F.map(([h]) => `<div class="fscreen">${h}</div>`).join("")}<i class="ftap"></i></div><p class="fsay" aria-live="off"></p><div class="fdots">${F.map((_, i) => `<button type="button" aria-label="Step ${i + 1}"></button>`).join("")}</div></div>`;
    const S = [...box.querySelectorAll(".fscreen")], D = [...box.querySelectorAll(".fdots button")], tap = box.querySelector(".ftap"), say = box.querySelector(".fsay"); let n = 0, t = 0;
    const show = (i, ms = 3000) => { clearTimeout(t); if (!box.isConnected) return; n = i; S.forEach((x, k) => x.classList.toggle("on", k === i)); D.forEach((x, k) => { x.classList.toggle("on", k === i); if (k === i) x.setAttribute("aria-current", "step"); else x.removeAttribute("aria-current"); });
      const [, x, y, words] = F[i]; say.innerHTML = `${i + 1 < F.length || kind === "inapp" ? `<span>${i + 1}</span>` : "<span>✓</span>"}<em>${words}</em>`; tap.classList.remove("go"); tap.hidden = !x; tap.style.left = x + "%"; tap.style.top = y + "%"; void tap.offsetWidth; tap.classList.add("go"); t = setTimeout(() => show((n + 1) % F.length), ms); };
    D.forEach((b, i) => { b.onclick = () => show(i, 8000); }); show(0);
  };
})();
