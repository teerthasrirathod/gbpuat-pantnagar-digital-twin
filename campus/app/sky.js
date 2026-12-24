/* The sky at the top of the home screen: coloured by where the sun really stands over Pantnagar at this minute.
   The tuk-tuk crosses once and is not a live position. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), R = Math.PI / 180, LAT = 29.022, LNG = 79.49;
  // Height of the sun in degrees and whether it is still climbing. Good to about half a degree.
  A.sun = (ms) => {
    const at = (t) => { const d = t / 864e5 - 10957.5, g = (357.529 + 0.98560028 * d) * R, l = (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R, e = 23.439 * R, ra = Math.atan2(Math.cos(e) * Math.sin(l), Math.cos(l)), dec = Math.asin(Math.sin(e) * Math.sin(l)), h = ((280.46062 + 360.98564737 * d + LNG) % 360) * R - ra; return Math.asin(Math.sin(LAT * R) * Math.sin(dec) + Math.cos(LAT * R) * Math.cos(dec) * Math.cos(h)) / R; };
    const alt = at(ms); return { alt, up: at(ms + 6e4) > alt };
  };
  const STOPS = [[-14, "#070a26", "#15174d", "#2f2a6b"], [-6, "#11155a", "#4a2a85", "#d9623f"], [-1, "#202a80", "#a1467c", "#ff8f3f"], [7, "#1f55a8", "#5d8fce", "#ffc98a"], [22, "#155cb0", "#3c86d6", "#a9d5f2"]];
  const mix = (a, b, t) => "#" + [1, 3, 5].map((i) => Math.round(parseInt(a.slice(i, i + 2), 16) * (1 - t) + parseInt(b.slice(i, i + 2), 16) * t).toString(16).padStart(2, "0")).join("");
  A.skyColours = (alt) => { let i = 0; while (i < STOPS.length - 2 && alt > STOPS[i + 1][0]) i++; const a = STOPS[i], b = STOPS[i + 1], t = Math.max(0, Math.min(1, (alt - a[0]) / (b[0] - a[0]))); return [1, 2, 3].map((k) => mix(a[k], b[k], t)); };
  A.hello = (h) => (h < 4 ? "Up late" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : h < 22 ? "Good evening" : "Up late");

  // --- The view: real photographs of the Darma valley in Kumaon (Kuldeep Vittan, CC BY-SA 4.0, cropped and recoloured).
  // Sunrise on Panchachuli, and the trail below it with rhododendrons in flower. The peaks are also cut out on their own, so
  // that a name can stand behind them, and a painted branch hangs in front.
  A.mood = (alt) => (alt > 14 ? "day" : alt > -5 ? "dawn" : "night");
  A.PHOTO = { by: "Kuldeep Vittan", lic: "CC BY-SA 4.0", dawn: "https://commons.wikimedia.org/wiki/File:Panchachuli_from_Darma_Valley.jpg", day: "https://commons.wikimedia.org/wiki/File:Panchachuli_Trek,_in_Darma_Valley.jpg" };
  A.view = (mood, still) => {
    let stars = ""; if (mood === "night") for (let i = 0; i < 46; i++) stars += `<circle cx="${(i * 173) % 400}" cy="${(i * 59) % 128}" r="${i % 7 === 0 ? 1.3 : 0.7}" opacity="${0.35 + ((i * 37) % 60) / 100}"${i % 5 === 0 ? ' class="tw"' : ""}/>`;
    const petals = still ? "" : [[30, 0, 0], [110, -14, 2.2], [190, -6, 4.1], [250, -20, 1.1], [320, 0, 3.2], [380, -16, 5.3]].map(([x, y, d]) => `<g transform="translate(${x} ${y})"><path class="petal" style="animation-delay:${-d}s" d="M0 0q5-6 9 0-3 7-9 0z" fill="#ff4d62"/></g>`).join("");
    return { back: `<div class="ph ${mood}"><img src="${mood === "day" ? "day" : "dawn"}.webp" alt="" fetchpriority="high"></div>${stars ? `<svg class="stars" viewBox="0 0 400 128" preserveAspectRatio="none" fill="#fff" aria-hidden="true">${stars}</svg>` : ""}`,
      front: `${mood === "day" ? "" : `<div class="ph cut ${mood}"><img src="dawn-cut.webp" alt=""></div>`}<i class="fade"></i>${A.branch()}<svg class="fall" viewBox="0 0 400 380" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${petals}</svg>` };
  };
  // --- Aipan: the red-earth and rice-paste line drawing of Kumaon. Only its plain geometry is used here, no sacred signs. ---
  const ring = (n, r, one) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(360 / n) * i} 100 100) translate(100 ${100 - r})">${one}</g>`).join("");
  A.aipan = () => `<svg class="aipan" viewBox="0 0 200 200" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" aria-hidden="true"><g class="spin">${ring(16, 88, '<path d="M-12 10Q0-16 12 10"/><circle cy="1" r="1.800" fill="currentColor" stroke="none"/>')}<circle cx="100" cy="100" r="77"/><circle cx="100" cy="100" r="72" stroke-dasharray="1 7.080" stroke-width="3.600"/></g><g class="spin back">${ring(12, 66, '<path d="M0 0L-13 17M0 0L13 17M0 7v9"/>')}<circle cx="100" cy="100" r="47"/></g><g class="spin">${ring(8, 42, '<path d="M0 0C-12 12-9 26 0 32 9 26 12 12 0 0z"/>')}<circle cx="100" cy="100" r="8"/><circle cx="100" cy="100" r="2.500" fill="currentColor" stroke="none"/></g></svg>`;
})();
