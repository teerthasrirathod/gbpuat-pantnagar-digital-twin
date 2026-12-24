/* Old designs of Kumaon, used as the borders of this app and explained on their own screen. Drawn new, after what the sources
   describe; ritual designs (chowkis, pattas, deities, the swastika) are left out on purpose. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {});
  const W = "#fff4e0", GERU = "#8f2f1d";
  const tile = (w, h, body) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${body}</svg>`).replace(/'/g, "%27")}")`;
  const dots = (l, c, r) => l.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`).join("");
  const drip = [19, 23, 21, 26, 20, 24, 18];
  const vasudhara = tile(96, 34, `<rect width="96" height="34" fill="${GERU}"/><path d="M0 3.5h96" stroke="${W}" stroke-width="2.6"/>${drip.map((l, i) => `<path d="M${10 + i * 9} 4v${l - 4}" stroke="${W}" stroke-width="${2.6 - (i % 3) * 0.35}" stroke-linecap="round"/><circle cx="${10 + i * 9}" cy="${l}" r="${1.9 - (i % 3) * 0.2}" fill="${W}"/>`).join("")}${dots([[82, 10], [82, 17], [82, 24], [77.5, 13.5], [86.5, 13.5], [77.5, 20.5], [86.5, 20.5]], W, 1.5)}`);
  const lotus = (x) => `<g transform="translate(${x} 17)">${[-64, 64, -32, 32, 0].map((r) => `<path transform="rotate(${r} 0 6)" d="M0 6C-4 1-3.5-6 0-11 3.5-6 4 1 0 6z" fill="#e9bd83" stroke="#4a2312" stroke-width=".8"/>`).join("")}<path d="M-6 5q6 5 12 0" fill="none" stroke="#e9bd83" stroke-width="2"/></g>`;
  const pearls = (n, gap, y, c, r) => dots(Array.from({ length: n }, (_, i) => [gap / 2 + i * gap, y]), c, r);
  const likhai = tile(120, 34, `<rect width="120" height="34" fill="#6b3519"/><path d="M0 2h120M0 32h120" stroke="#c98a4c" stroke-width="1.8"/>${pearls(15, 8, 2, "#f3d29d", 1.1)}${pearls(15, 8, 32, "#f3d29d", 1.1)}<path d="M-30 17q15-19 30 0t30 0 30 0 30 0 30 0 30 0" fill="none" stroke="#3b1a0c" stroke-width="4.5"/><path d="M-30 16q15-19 30 0t30 0 30 0 30 0 30 0 30 0" fill="none" stroke="#dba765" stroke-width="2.4"/>${[45, 105].map((x) => `<path d="M${x} 24c-6-1-8-6-7-10 5 0 8 4 7 10zM${x} 24c6-1 8-6 7-10-5 0-8 4-7 10z" fill="#dba765" stroke="#3b1a0c" stroke-width=".8"/>`).join("")}${lotus(15)}${lotus(75)}`);
  const key = (x, f) => `<path transform="translate(${x} 0)${f ? " scale(-1 1)" : ""}" d="M0 26V9h13v12H5.5v-6H9" fill="none" stroke="#f0b53a" stroke-width="2.6" stroke-linejoin="miter"/>`;
  const dann = tile(108, 34, `<rect width="108" height="34" fill="#1f2350"/><path d="M0 3h108M0 31h108" stroke="#c4263a" stroke-width="3"/>${pearls(12, 9, 3, W, 1.2)}${pearls(12, 9, 31, W, 1.2)}${key(5)}${key(34, 1)}<path d="M5 26h29" stroke="#f0b53a" stroke-width="2.6"/><g transform="translate(74 17)"><path d="M-30 0h60" stroke="#3f9a63" stroke-width="2"/><path d="M-24 0l4-4 4 4-4 4zM16 0l4-4 4 4-4 4z" fill="#e4576a"/><path d="M0-10L12 0 0 10-12 0z" fill="#c4263a" stroke="${W}" stroke-width="1.3"/><path d="M0-5L6 0 0 5-6 0z" fill="#f0b53a"/><circle r="1.7" fill="#1f2350"/></g>`);
  const man = (x, t) => `<path d="M${x} 7.5a2.5 2.5 0 1 0 .01 0zM${x - 2.6} 12.5h5.2l1.3 8.5h-7.8zM${x - 2} 21l${-1.4 - t} 9M${x + 2} 21l${1.4 + t} 9" fill="#9c2f27" stroke="#9c2f27" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/><path d="M${x - 2} 14l-6 ${t ? 4 : 5}M${x + 2} 14l6 ${t ? 5 : 4}" stroke="#9c2f27" stroke-width="1.9" stroke-linecap="round"/>`;
  const lakhudiyar = tile(128, 34, `<rect width="128" height="34" fill="#cfc4b6"/><path d="M0 27q30-5 60-1t68-2v10H0z" fill="#bfb2a2"/><path d="M0 3q20 3 50 0t78 1V0H0z" fill="#dcd2c5"/>${[12, 28, 44, 60, 76].map((x, i) => man(x, i % 2)).join("")}${[10, 17, 24].map((y) => `<path d="M90 ${y}l4-4 4 4 4-4 4 4 4-4 4 4 4-4 4 4" fill="none" stroke="#7d2620" stroke-width="1.9" stroke-linejoin="round" stroke-linecap="round"/>`).join("")}`);
  A.BAND = { vasudhara, likhai, dann, lakhudiyar };
  A.OLD = [
    { id: "vasudhara", name: "Vasudhara", band: "vasudhara", tag: "The lines that finish an aipan", text: "Red earth is painted on the doorstep first. Then white rice paste runs down from the ring finger, line after line. People say an aipan is not finished without it. In this app the lines run down when a screen opens.", see: "Doorsteps all over Kumaon, above all at festivals", src: [["Kumaon Mandal Vikas Nigam", "https://kumaon.kmvn.in/Kumaon/Architecture"], ["Pahadi Kala", "https://pahadikala.com/aipan-designs"]] },
    { id: "likhai", name: "Likhai", band: "likhai", tag: "Writing in wood", text: "The word means writing. Carvers covered door frames with lotuses, creepers, parrots and swans, sometimes in fourteen rows, one inside the other. The upper window of the house is the tyapari. Few carvers are left.", see: "Old houses in Almora and Munsiyari", src: [["Asia InCH", "https://asiainch.org/craft/likhaiwood-carving-of-uttrakhand/"], ["The Jugaad Project", "https://www.thejugaadproject.pub/home/likhai-wood-carving"]] },
    { id: "dann", name: "Dann", band: "dann", tag: "The knotted carpets of the high valleys", text: "The Rung and Shauka women of the border valleys knot these from sheep's wool. The borders have their own names: matu is the double key, changri a medallion with a flower and stem on each side, moti the pearls. The oldest carpets had only geometric designs.", see: "Looms in Dharchula and Munsiyari", src: [["MAP Academy", "https://imp-art.org/articles/bhotia-wool-weaving/"], ["Asia InCH", "https://www.asiainch.org/craft/bhotia-dann-rug-of-uttarakhand/"]] },
    { id: "lakhudiyar", name: "Lakhudiyar", band: "lakhudiyar", tag: "Painted with fingers on the rock", text: "A rock shelter near Almora. Long before Pantnagar, somebody painted rows of people, animals and zigzag waves here, with fingers, in red, black and white. They stand at the top of Groups in this app.", see: "Barechhina, on the road from Almora", src: [["Wikipedia", "https://en.wikipedia.org/wiki/Lakhudiyar_Caves"], ["Photographs", "https://commons.wikimedia.org/wiki/Category:Lakhudiyar_Caves"]] },
  ];
  A.MUSEUMS = [
    ["Tribal Heritage Museum, Munsiyari", "Dr. Sher Singh Pangtey went from door to door and saved what people were throwing away: cooking pots, saddlebags, hookahs, jewellery.", "https://www.euttaranchal.com/tourism/tribal-heritage-museum.php"],
    ["Folk Culture Museum, Bhimtal", "Founded in 1983 by the archaeologist and painter Dr. Yashodhar Mathpal, who copied the rock paintings by hand.", "https://en.wikipedia.org/wiki/Yashodhar_Mathpal"],
  ];
  // Which border belongs to which screen.
  const AT = { groups: "lakhudiyar", talk: "lakhudiyar", photos: "likhai", circles: "lakhudiyar", people: "lakhudiyar", waiting: "lakhudiyar", campus: "lakhudiyar", market: "dann", wanted: "dann", chats: "dann", me: "dann", fees: "dann", bikes: "dann", person: "dann", hostels: "likhai", colleges: "likhai", learn: "likhai", library: "likhai", trees: "likhai", tag: "likhai", report: "likhai" };
  A.bandOf = (k) => AT[k] || "vasudhara";

  // Mist in the valley: two soft clouds, no edges.
  A.mist = () => '<i class="cloud a"></i><i class="cloud b"></i>';
  A.geese = () => `<svg class="geese" viewBox="0 0 90 44" aria-hidden="true"><g fill="none" stroke="#17122a" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${[["a", "q4-6 8-1 4-5 8 1"], ["b", "q4 4 8 1 4 3 8-1"]].map(([c, d]) => `<g class="${c}">${[[62, 20], [47, 13], [47, 28], [31, 7], [31, 35]].map(([x, y]) => `<path d="M${x} ${y}${d}"/>`).join("")}</g>`).join("")}</g></svg>`;

  // The two leaves of a carved window (tyapari): indigo boards in a frame with rows of lotus, creeper and pearls.
  const leafDoor = (flip) => {
    const row = (y, n, f) => Array.from({ length: n }, (_, i) => f(i, y)).join(""), g = `s${flip}`;
    const ros = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">${Array.from({ length: 8 }, (_, i) => `<path transform="rotate(${i * 45})" d="M0-2C-3.5-5-3-9 0-11.5 3-9 3.5-5 0-2z" fill="#d69c58" stroke="#2c1208" stroke-width=".8"/>`).join("")}<circle r="3" fill="#8a4a22" stroke="#f0cc8f" stroke-width=".9"/></g>`;
    const vine = (x, y0, y1) => { let d = `M${x} ${y0}`, l = ""; for (let y = y0, k = 0; y < y1 - 1; y += 26, k++) { const s = k % 2 ? -1 : 1; d += `q${9 * s} 13 0 26`; l += `<path transform="translate(${x + 4.5 * s} ${y + 13}) scale(${s} 1)" d="M0 0C5-3 11-1 12 5 7 7 1 6 0 0z" fill="#d69c58" stroke="#2c1208" stroke-width=".7"/>`; } return `<path d="${d}" fill="none" stroke="#2c1208" stroke-width="4.5"/><path d="${d}" fill="none" stroke="#dba765" stroke-width="2.2"/>${l}`; };
    return `<svg viewBox="0 0 200 860" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="${g}w" x2="1"><stop stop-color="#6d3719"/><stop offset=".5" stop-color="#8a4a24"/><stop offset="1" stop-color="#54270f"/></linearGradient><linearGradient id="${g}b" y2="1" x2=".2"><stop stop-color="#3b5fa8"/><stop offset="1" stop-color="#1d2f66"/></linearGradient></defs><g${flip ? ' transform="translate(200 0) scale(-1 1)"' : ""}><rect width="200" height="860" fill="url(#${g}w)"/>
      <path d="M8 8h184v844H8zM16 16h168v828H16zM44 44h112v772H44z" fill="none" stroke="#2c1208" stroke-width="2.2"/><path d="M10 10h182M10 10v842M18 18h166M18 18v826" fill="none" stroke="#c98a4c" stroke-width="1.1"/>
      ${vine(30, 50, 806)}${vine(170, 50, 806)}${row(30, 5, (i, y) => ros(36 + i * 32, y, 1.05))}${row(830, 5, (i, y) => ros(36 + i * 32, y, 1.05))}
      <path d="M52 814V104a48 48 0 0 1 96 0v710z" fill="url(#${g}b)" stroke="#2c1208" stroke-width="3"/><path d="M52 104a48 48 0 0 1 96 0" fill="none" stroke="#dba765" stroke-width="5"/>${Array.from({ length: 9 }, (_, i) => { const a = Math.PI * (1 - i / 8); return `<circle cx="${(100 + 48 * Math.cos(a)).toFixed(1)}" cy="${(104 - 48 * Math.sin(a)).toFixed(1)}" r="4.2" fill="#f0cc8f" stroke="#2c1208"/>`; }).join("")}
      <path d="M76 74v740M100 58v756M124 74v740" stroke="#14214c" stroke-width="2.2"/><path d="M78 74v740M102 60v754M126 74v740" stroke="#6d8fd6" stroke-width=".8" opacity=".7"/>${[180, 330, 560, 720].map((y) => ros(100, y, 2.6)).join("")}<path d="M52 442h96v18H52z" fill="url(#${g}w)" stroke="#2c1208" stroke-width="1.5"/>${row(451, 7, (i, y) => `<circle cx="${60 + i * 13.3}" cy="${y}" r="3" fill="#f0cc8f" stroke="#2c1208" stroke-width=".7"/>`)}
      <circle cx="184" cy="452" r="8" fill="none" stroke="#1a1208" stroke-width="5"/><circle cx="184" cy="451" r="8" fill="none" stroke="#e2b04a" stroke-width="2.6"/></g></svg>`;
  };
  // On the body, not in the screen: the welcome screen may draw itself again while the leaves are still opening.
  A.shutters = () => {
    const day = new Date().toDateString(); // once a day, on whichever screen opens first
    try { if (localStorage.getItem("pantnagar-window") === day) return; localStorage.setItem("pantnagar-window", day); } catch { return; }
    if (matchMedia("(prefers-reduced-motion: reduce)").matches || document.hidden) return;
    const el = document.createElement("div"); el.className = "shut"; el.setAttribute("aria-hidden", "true"); el.innerHTML = `<div>${leafDoor(0)}</div><div>${leafDoor(1)}</div>`;
    document.body.append(el); setTimeout(() => el.remove(), 2300);
  };
})();
