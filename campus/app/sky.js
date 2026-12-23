/* The sky at the top of the home screen: coloured by where the sun really stands over Pantnagar at this minute.
   The building and palms are a drawing in the manner of CBSH; the tuk-tuk crosses once and is not a live position. */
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

  const f = (n) => n.toFixed(1);
  const palm = (x, y, s) => {
    let o = `<path d="M${f(x - 3 * s)} 206L${f(x - 1.8 * s)} ${f(y)}h${f(3.6 * s)}L${f(x + 3 * s)} 206z"/>`;
    for (let i = 0; i < 13; i++) { const a = (-200 + i * 18.3) * R, r = (34 + (i % 3) * 5) * s, tx = x + Math.cos(a) * r, ty = y + Math.sin(a) * r * 0.72 + 13 * s, cx = x + Math.cos(a) * r * 0.62, cy = y + Math.sin(a) * r * 0.95 - 5 * s; o += `<path d="M${f(x)} ${f(y)}Q${f(cx)} ${f(cy)} ${f(tx)} ${f(ty)}Q${f(cx + 1)} ${f(cy + 7.5 * s)} ${f(x)} ${f(y + 2.5 * s)}z"/>`; }
    return o;
  };
  A.skySvg = (alt, still) => {
    const night = alt < -4, lit = alt < 4, land = night ? "#0a0c22" : alt < 7 ? "#1d1436" : "#12344a", wall = night ? "#171a3d" : alt < 7 ? "#3a2350" : "#2a5c78", win = lit ? "#ffcf5c" : "#1b4760";
    let w = ""; for (let r = 0; r < 2; r++) for (let i = 0; i < 15; i++) if (Math.abs(i - 9) > 1 || r === 0) w += `<path d="M${148 + i * 34} ${134 + r * 30}h18v15h-18z"${lit && (i * 7 + r * 3) % 5 === 0 ? ' opacity=".35"' : ""}/>`;
    let stars = ""; if (alt < -5) for (let i = 0; i < 46; i++) stars += `<circle cx="${(i * 173) % 800}" cy="${(i * 59) % 112 - 60}" r="${i % 7 === 0 ? 1.7 : 1}" opacity="${0.3 + ((i * 37) % 60) / 100}"/>`;
    const y = night ? -18 : 128 - Math.max(-6, Math.min(alt, 44)) * 4.6;
    return `<svg class="scene" viewBox="0 -84 800 356" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><g fill="#fff">${stars}</g>${night ? `<circle cx="505" cy="${y}" r="21" fill="#fdf3d0"/>` : `<circle cx="498" cy="${f(y)}" r="${alt < 9 ? 34 : 25}" fill="${alt < 9 ? "#ffd27a" : "#fff6d8"}"/>`}
      <path d="M130 118h530v90H130zM430 104h110v104H430z" fill="${wall}"/><path d="M124 112h542v8H124zM424 98h122v8H424z" fill="${land}"/><g fill="${win}">${w}<path d="M452 168h66v36h-66z"/></g>
      <g fill="${land}">${palm(66, 84, 1.2)}${palm(228, 62, 1.5)}${palm(410, 92, 1)}${palm(566, 72, 1.35)}${palm(716, 92, 1.1)}<path d="M0 202q200-7 400-2t400 0v90H0z"/></g>
      <g class="auto${still ? " still" : ""}"><path d="M0 218v-15q0-9 9-9h22q7 0 11 8l7 16z" fill="#2f6bff"/><path d="M-2 199q1-11 12-11h22q8 0 12 10z" fill="#f3f3ff"/><path d="M12 200h14v9H12z" fill="#0a0c22"/><circle cx="11" cy="219" r="5.500" fill="#05060f"/><circle cx="39" cy="219" r="5.500" fill="#05060f"/>${lit ? '<path d="M48 210l46-9v17z" fill="#ffe9a8" opacity=".5"/>' : ""}</g></svg>`;
  };
})();
