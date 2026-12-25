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
  // Pant ji's statue in front of the science college, as a shape against the light. Its base is behind the trees.
  A.pantji = () => '<svg class="pantji" viewBox="18 0 1000 1240" aria-hidden="true"><path fill="#2b1124" transform="translate(16)" d="M64 340C190 225 350 172 490 168L500 140 508 118Q496 100 510 88L516 44 526 88Q542 100 530 118L538 140 548 168C700 178 850 260 938 402L920 430L902 411L883 439L865 419L847 446L829 426L811 453L792 432L774 458L756 437L738 463L720 440L701 466L683 443L665 468L647 445L628 470L610 446L592 470L574 446L556 470L537 445L519 468L501 443L483 465L465 440L446 462L428 436L410 457L392 431L374 452L355 425L337 445L319 418L301 438L282 410L264 429L246 400L228 419L210 390L191 409L173 379L155 397L137 367L119 385L100 354L82 371L64 340z"/><path fill="#2b1124" d="M506 440h24v260h-24zM470 700C472 678 500 670 528 671 560 672 584 686 584 706L581 760C582 786 572 806 556 820L592 828C640 842 660 870 666 930L668 1000C664 1020 650 1036 640 1044L700 1052 700 1240H222L230 1120C218 1080 224 1040 250 1026 275 1014 300 1016 318 1020L372 962C388 890 410 850 440 836L486 822C474 806 466 780 468 752zM662 892H716L724 830Q736 806 748 834L752 880Q768 900 758 940L742 1080 736 1240H640z"/><path d="M600 1040C586 1010 560 1012 540 1020M380 1090Q470 1070 560 1090M330 1030L400 1010M474 724Q528 712 582 728" fill="none" stroke="#ffd98a" stroke-opacity=".5" stroke-width="9" stroke-linecap="round"/></svg>';
  // The home screen of the Pantnagar theme: the old centre of campus, whose half-ring and ray roads make a rising sun (drawn by
  // Kumaoni Bujji from the campus map). Two pictures; the six parts light up once, from the east, then nothing moves.
  A.sunrise = (alt, still) => {
    const night = A.mood(alt) === "night", at = [-4, 26, 58, 90, 122, 154, 184], R2 = 90;
    const pt = (d) => { const r = d * R; return `${(50 + R2 * Math.cos(r)).toFixed(1)}% ${(101 - R2 * 1.639 * Math.sin(r)).toFixed(1)}%`; };
    const part = (i) => { const a = at[i] - 0.6, b = at[i + 1] + 0.6; return `<img src="sun.webp" alt="" style="clip-path:polygon(50% 101%,${pt(a)},${pt((a + b) / 2)},${pt(b)});animation-delay:${(i * 0.13).toFixed(2)}s">`; };
    let stars = ""; if (night) for (let i = 0; i < 40; i++) stars += `<circle cx="${(i * 173) % 400}" cy="${(i * 59) % 150}" r="${i % 7 === 0 ? 1.3 : 0.7}" opacity="${0.35 + ((i * 37) % 60) / 100}"/>`;
    return `${stars ? `<svg class="stars" viewBox="0 0 400 150" preserveAspectRatio="none" fill="#fff" aria-hidden="true">${stars}</svg>` : ""}<div class="rise" aria-hidden="true">${still ? '<img src="sun.webp" alt="">' : [0, 1, 2, 3, 4, 5].map(part).join("")}${A.pantji()}</div><i class="field"></i>`;
  };
  A.view = (mood, still, branch) => {
    let stars = ""; if (mood === "night") for (let i = 0; i < 46; i++) stars += `<circle cx="${(i * 173) % 400}" cy="${(i * 59) % 128}" r="${i % 7 === 0 ? 1.3 : 0.7}" opacity="${0.35 + ((i * 37) % 60) / 100}"${i % 5 === 0 ? ' class="tw"' : ""}/>`;
    const petals = still ? "" : [[30, 0, 0], [110, -14, 2.2], [190, -6, 4.1], [250, -20, 1.1], [320, 0, 3.2], [380, -16, 5.3]].map(([x, y, d]) => `<g transform="translate(${x} ${y})"><path class="petal" style="animation-delay:${-d}s" d="M0 0q5-6 9 0-3 7-9 0z" fill="#ff4d62"/></g>`).join("");
    return { back: `<div class="ph ${mood}"><img src="${mood === "day" ? "day" : "dawn"}.webp" alt="" fetchpriority="high"></div>${stars ? `<svg class="stars" viewBox="0 0 400 128" preserveAspectRatio="none" fill="#fff" aria-hidden="true">${stars}</svg>` : ""}${mood === "night" ? '<i class="shoot a"></i><i class="shoot b"></i>' : ""}${still ? "" : A.geese()}`,
      front: `${mood === "day" ? "" : `<div class="ph cut ${mood}"><img src="dawn-cut.webp" alt=""></div>`}<div class="fog">${A.mist()}</div><i class="fade"></i>${branch ? A.branch() : ""}<svg class="fall" viewBox="0 0 400 380" preserveAspectRatio="xMidYMin slice" aria-hidden="true">${petals}</svg>` };
  };
})();
