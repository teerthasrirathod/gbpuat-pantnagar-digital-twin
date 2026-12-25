/* A surprise: after somebody has used the app for a little while, something bursts through the screen, once a day, for a few days.
   Never while they type, read a message, or have a window open; never for people who asked their phone for less motion. A tap ends it.
   `A.surpriseArt(done)` draws it (surprise-art.js). */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), KEY = "pantnagar-surprise", WAIT = 100, LAST = "2027-01-08";
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), iso = (d) => new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  // Screens where something is being written, watched or said stay quiet.
  A.surpriseOk = (hash, { used, seen, today }) => used >= WAIT && today <= LAST && seen !== today && !/^#?(chats|person|learn|gym|ids?|team|keepers?|groups|help|talk\/|reels|photos\/|me|driver|feedback|survey|dues|report|.*\/new)/.test(hash.replace(/^#/, ""));
  A.surpriseLast = () => iso(new Date()) >= LAST;
  let used = 0, on = false;
  const seen = () => { try { return localStorage.getItem(KEY); } catch { return "blocked"; } };
  A.surprise = () => { if (on || !A.surpriseArt || calm.matches) return false; on = true; const end = () => { on = false; }; try { A.surpriseArt(end); } catch { end(); return false; } return true; };
  setInterval(() => { if (document.visibilityState === "visible") used++; }, 1000);
  if (location.hash === "#surprise") { history.replaceState(null, "", "#home"); setTimeout(A.surprise, 1500); }
  addEventListener("hashchange", () => {
    if (location.hash === "#surprise") { history.replaceState(null, "", "#home"); setTimeout(A.surprise, 300); return; }   // to show it to somebody
    setTimeout(() => {
      const today = iso(new Date()), f = document.activeElement;
      if (calm.matches || document.visibilityState !== "visible" || document.querySelector("dialog[open], .gate, .tw-swipe") || (f && /^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName)) || !A.surpriseOk(location.hash, { used, seen: seen(), today })) return;
      try { localStorage.setItem(KEY, today); } catch { return; }
      A.surprise();
    }, 900);
  });
})();
