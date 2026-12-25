/* Live weather and the sky over Pantnagar. The same source and the same sums as the 3D campus (campus/js/weather.js): a file the
   scheduled job stores every half hour, else Open-Meteo itself, read hour by hour with straight lines between the hours. Model
   values (ECMWF, 9 km grid), not a station. Unlike the 3D campus nothing is filled in from old averages: without data it says so. */
(() => {
  "use strict";
  const A = (window.CampusApp = window.CampusApp || {}), R = Math.PI / 180, LAT = 29.022, LNG = 79.49, HOUR = 36e5, IST = 5.5 * HOUR, KEY = "pantnagar-weather";
  const FILE = "https://raw.githubusercontent.com/teerthasrirathod/gbpuat-pantnagar-digital-twin/weather-data/latest.json";
  const KEEP = ["temperature_2m", "relative_humidity_2m", "precipitation", "weather_code", "cloud_cover", "visibility", "wind_speed_10m", "wind_direction_10m"];
  const OM = `https://api.open-meteo.com/v1/forecast?latitude=29.0205&longitude=79.4935&timezone=Asia/Kolkata&past_days=1&forecast_days=3&wind_speed_unit=kmh&hourly=${KEEP}`;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  // --- Where the sun and the moon stand: height and compass direction in degrees, from north through east. Sun to about half a degree, moon to about two.
  const place = (ra, dec, d) => { const h = ((280.46062 + 360.98564737 * d + LNG) % 360) * R - ra, s = Math.sin(LAT * R), c = Math.cos(LAT * R); return { alt: Math.asin(s * Math.sin(dec) + c * Math.cos(dec) * Math.cos(h)) / R, az: (Math.atan2(Math.sin(h), Math.cos(h) * s - Math.tan(dec) * c) / R + 180 + 720) % 360 }; };
  const E = 23.439 * R, toEq = (l, b) => [Math.atan2(Math.sin(l) * Math.cos(E) - Math.tan(b) * Math.sin(E), Math.cos(l)), Math.asin(Math.sin(b) * Math.cos(E) + Math.cos(b) * Math.sin(E) * Math.sin(l))];
  const sunLong = (d) => { const g = (357.529 + 0.98560028 * d) * R; return (280.459 + 0.98564736 * d + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * R; };
  A.sunAt = (ms) => { const d = ms / 864e5 - 10957.5; return place(...toEq(sunLong(d), 0), d); };
  A.moonAt = (ms) => {
    const d = ms / 864e5 - 10957.5, m = (134.963 + 13.064993 * d) * R, l = (218.316 + 13.176396 * d) * R + 6.289 * R * Math.sin(m), b = 5.128 * R * Math.sin((93.272 + 13.22935 * d) * R), s = sunLong(d);
    return { ...place(...toEq(l, b), d), lit: (1 - Math.cos(b) * Math.cos(l - s)) / 2, grows: Math.sin(l - s) > 0 };
  };
  A.dayStart = (ms) => Math.floor((ms + IST) / 864e5) * 864e5 - IST;
  A.sunTimes = (ms) => { const t0 = A.dayStart(ms), out = {}; let was = A.sunAt(t0).alt; for (let i = 1; i <= 1440; i++) { const a = A.sunAt(t0 + i * 6e4).alt; if (was < -0.833 && a >= -0.833) out.rise = t0 + i * 6e4; if (was >= -0.833 && a < -0.833) out.set = t0 + i * 6e4; was = a; } return out; };
  A.clock = (ms) => { const d = new Date(ms + IST), h = d.getUTCHours(), m = String(d.getUTCMinutes()).padStart(2, "0"); return `${h % 12 || 12}:${m} ${h < 12 ? "am" : "pm"}`; };

  // --- The weather at a moment
  A.weatherName = (c) => (c === 0 ? "Clear" : c <= 2 ? "Partly cloudy" : c === 3 ? "Overcast" : c === 45 || c === 48 ? "Fog" : c >= 51 && c <= 57 ? "Drizzle" : c >= 61 && c <= 67 ? "Rain" : c >= 71 && c <= 77 ? "Snow" : c >= 80 && c <= 82 ? "Showers" : c === 85 || c === 86 ? "Snow showers" : c >= 95 ? "Thunderstorm" : "");
  A.compass = (deg) => ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round((((deg % 360) + 360) % 360) / 45) % 8];
  // Only what the app shows, for Pantnagar itself, from either source.
  A.readWeather = (raw, at) => {
    const p = raw && raw.points ? raw.points[0] : Array.isArray(raw) ? raw[0] : raw, h = p && p.hourly; if (!h || !Array.isArray(h.time) || h.time.length < 24) return null;
    const s = {}; for (const k of KEEP) { if (!Array.isArray(h[k])) return null; s[k] = h[k]; }
    const t0 = Date.parse(h.time[0] + "+05:30"), made = raw.generatedAt ? Date.parse(raw.generatedAt) : at; return Number.isFinite(t0) && Number.isFinite(made) ? { t0, n: h.time.length, s, made } : null;
  };
  A.weatherAt = (w, ms) => {
    if (!w) return null; const x = (ms - w.t0) / HOUR, i = Math.floor(x), f = x - i; if (x < 0 || i > w.n - 1) return null;
    const v = (k) => { const a = w.s[k][i], b = w.s[k][Math.min(i + 1, w.n - 1)]; return a == null ? NaN : b == null ? a : a + (b - a) * f; }, near = Math.min(w.n - 1, Math.round(x)), code = w.s.weather_code[near], dir = w.s.wind_direction_10m[near], temp = v("temperature_2m");
    if (!Number.isFinite(temp) || code == null) return null;
    const rain = v("precipitation"), cloud = v("cloud_cover"), vis = v("visibility"); return { temp, code, name: A.weatherName(code), hum: v("relative_humidity_2m"), rain, cloud, vis, wind: v("wind_speed_10m"), dir };
  };
  // A forecast from the last two days still has today in it, but it is no longer called live.
  A.weatherAge = (w, now) => { const m = Math.max(0, Math.round((now - w.made) / 6e4)); return m < 90 ? `${m} min old` : m < 2880 ? `${Math.round(m / 60)} hours old` : `${Math.round(m / 1440)} days old`; };

  let data = null, tried = 0, busy = null, failed = false;
  try { const c = JSON.parse(localStorage.getItem(KEY)); if (c && c.s && c.n && Date.now() - c.made < 48 * HOUR) data = c; } catch { /* nothing kept */ }
  A.weather = { get data() { return data; }, get failed() { return failed; }, now: () => A.weatherAt(data, Date.now()) };
  const get = async (u) => { const stop = new AbortController(), t = setTimeout(() => stop.abort(), 12000); try { const r = await fetch(u, { signal: stop.signal, cache: "no-cache" }); if (!r.ok) throw new Error("HTTP " + r.status); return await r.json(); } finally { clearTimeout(t); } };
  A.weather.load = () => {
    if (busy) return busy; if (Date.now() - tried < (failed ? 12e4 : 18e5) || (data && Date.now() - data.made < 24e5)) return Promise.resolve(false);
    tried = Date.now();
    return (busy = (async () => {
      let w = null;
      try { w = A.readWeather(await get(FILE), Date.now()); if (w && Date.now() - w.made > 4 * HOUR) w = null; } catch { /* next source */ }
      if (!w) try { w = A.readWeather(await get(OM), Date.now()); } catch { /* said on the screen */ }
      busy = null; failed = !w; if (!w) return false;
      data = w; try { localStorage.setItem(KEY, JSON.stringify(w)); } catch { /* full or blocked */ } return true;
    })());
  };

  // --- Colours of the sky: by the height of the sun, greyer with cloud and fog
  const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)), css = (c, a) => a == null ? `rgb(${c.map((v) => Math.round(clamp(v, 0, 255))).join()})` : `rgba(${c.map((v) => Math.round(clamp(v, 0, 255))).join()},${a})`, mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  A.fogOf = (w) => (w && Number.isFinite(w.vis) ? clamp(1 - Math.log10(clamp(w.vis, 100, 6000) / 100) / Math.log10(60)) : 0);   // 0 from 6 km up, 1 at 100 m
  A.skyRGB = (alt, w) => { const c = w ? clamp(w.cloud / 100) : 0, f = A.fogOf(w), k = Math.max(c * c * 0.78, f * 0.7); return A.skyColours(alt).map((h) => { const v = hex(h), g = (v[0] * 0.3 + v[1] * 0.55 + v[2] * 0.15); return mix(v, [g * 0.98 + 6, g + 6, g * 1.04 + 10], k); }); };
  // Which way a light lies when you look south: 0 far left (east) to 1 far right (west), and how high.
  const across = (az) => 0.5 + clamp((az - 180) / 115, -1.08, 1.08) * 0.46;

  // --- The home screen: the real sun or moon goes round the campus sun; cloud, fog and rain as they are now
  A.homeSky = (el) => {
    if (!el) return; const now = Date.now(), w = A.weather.now(), sun = A.sunAt(now), moon = A.moonAt(now), day = sun.alt > -1, b = day ? sun : moon, up = b.alt > -1, box = el.querySelector(".orb"), line = el.querySelector("[data-wx]");
    el.style.setProperty("--sky", A.skyRGB(sun.alt, w).map((c) => css(c)).join());
    if (box) { const th = Math.atan2(Math.sin(b.alt * R), -Math.cos(b.alt * R) * Math.sin(b.az * R)); box.className = "orb " + (day ? "sun" : "moon"); box.hidden = !up; box.style.left = (50 + 43.5 * Math.cos(th)).toFixed(2) + "%"; box.style.bottom = (118 + 184 * Math.sin(th)).toFixed(1) + "px"; box.style.opacity = w ? (1 - 0.6 * Math.max(clamp(w.cloud / 100) ** 2, A.fogOf(w))).toFixed(2) : 1; box.innerHTML = day ? "" : A.moonSvg(moon); }
    if (line) line.textContent = w ? `${Math.round(w.temp)}° ${w.name}` : A.weather.failed ? "Sky over Pantnagar" : "Weather";
    const veil = el.querySelector(".wxfog"); if (veil) veil.style.opacity = (A.fogOf(w) * 0.8).toFixed(2);
    const rain = el.querySelector(".rain"); if (rain) { rain.hidden = !(w && w.rain >= 0.1); rain.style.opacity = w ? clamp(0.35 + w.rain / 8, 0.35, 0.9) : 0; }
  };
  A.moonSvg = (m) => { const x = (1 - 2 * m.lit) * 9, side = m.grows ? 1 : 0; return `<svg viewBox="-10 -10 20 20"><circle r="9" fill="#5a6190" opacity=".5"/><path fill="#fff6dd" d="M0-9A9 9 0 0 ${side} 0 9A${Math.abs(x).toFixed(2)} 9 0 0 ${(x > 0) === !!side ? 0 : 1} 0-9z"/></svg>`; };

  // --- The full screen: the old centre of campus seen from the air, looking south, with true shadows ---------------------------------
  // Buildings and their heights come from the 3D campus (town.json, cut out by tools/app_site.mjs). Camera: x, z, height in metres.
  const CAM = { x: -330, z: -668, h: 128 }, TALL = 1.5;
  const AMB = [[-14, [0.1, 0.12, 0.25]], [-5, [0.24, 0.22, 0.4]], [1, [0.4, 0.36, 0.48]], [10, [0.46, 0.49, 0.58]], [40, [0.5, 0.54, 0.6]]], DIR = [[0, [0, 0, 0]], [2, [0.72, 0.34, 0.14]], [10, [0.88, 0.62, 0.38]], [30, [0.78, 0.71, 0.6]], [80, [0.76, 0.73, 0.66]]];
  const ramp = (t, v) => { if (v <= t[0][0]) return t[0][1]; for (let i = 1; i < t.length; i++) if (v <= t[i][0]) return mix(t[i - 1][1], t[i][1], (v - t[i - 1][0]) / (t[i][0] - t[i - 1][0])); return t[t.length - 1][1]; };
  A.light = (sun, moon, w) => {
    const c = w ? clamp(w.cloud / 100) : 0, f = A.fogOf(w), dim = 1 - 0.88 * Math.max(c * c, f), night = sun.alt < -5 && moon.alt > 3;
    const dir = night ? [0.2, 0.25, 0.42].map((v) => v * moon.lit * dim) : ramp(DIR, sun.alt).map((v) => v * dim), b = night ? moon : sun;
    return { amb: ramp(AMB, sun.alt).map((v) => v * (1 - 0.12 * c)), dir, az: b.az, alt: b.alt, shade: b.alt > 0.6 ? clamp((night ? 0.5 * moon.lit : 0.62) * dim * clamp(b.alt / 5)) : 0, night: clamp((-sun.alt - 1) / 5) };
  };
  // How far a point one metre up throws its shadow: metres east and south.
  A.shadow = (az, alt) => { const l = Math.min(11, 1 / Math.tan(Math.max(alt, 0.5) * R)); return [-Math.sin(az * R) * l, Math.cos(az * R) * l]; };

  A.townView = (canvas, town) => {
    const c = canvas.getContext("2d"), soft = document.createElement("canvas"), s = soft.getContext("2d"); let W = 0, H = 0, k = 1, hor = 0, F = 0, geo = null;
    const X = (x, d) => W / 2 - (x - CAM.x) * F / d, Y = (h, d) => hor + (CAM.h - h) * F / d, NEAR = 46;
    const cut = (f) => { const out = []; for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length, ax = f[i], ad = f[i + 1] - CAM.z, bx = f[j], bd = f[j + 1] - CAM.z; if (ad >= NEAR) out.push([ax, ad]); if ((ad >= NEAR) !== (bd >= NEAR)) { const t = (NEAR - ad) / (bd - ad); out.push([ax + (bx - ax) * t, NEAR]); } } return out; };
    const seed = (n) => { const v = Math.sin(n * 91.7 + 3.1) * 43758.5; return v - Math.floor(v); };
    const size = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return false; const q = Math.min(devicePixelRatio || 1, 1.6); if (w === W && h === H && q === k && geo) return true;
      W = w; H = h; k = q; canvas.width = Math.round(W * k); canvas.height = Math.round(H * k); soft.width = Math.ceil(W / 1.5); soft.height = Math.ceil(H / 1.5); hor = H * 0.39; F = Math.max(W * 1.02, H * 0.52);
      const flat = (f) => cut(f).map(([x, d]) => [X(x, d), Y(0, d), d]);
      geo = { green: town.g.map(flat).filter((p) => p.length > 2), roads: [], b: [] };
      for (const [wd, p] of town.r) for (let i = 0; i + 3 < p.length; i += 2) { const ax = p[i], az = p[i + 1], bx = p[i + 2], bz = p[i + 3], l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * wd / 2, nz = (bx - ax) / l * wd / 2, q4 = flat([ax + nx, az + nz, bx + nx, bz + nz, bx - nx, bz - nz, ax - nx, az - nz]); if (q4.length > 2) geo.roads.push(q4); }
      geo.b = town.b.map(([h, roof, kind, ...f], n) => { let d = 0, near = 1e9, area = 0; for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length; d += f[i + 1]; near = Math.min(near, f[i + 1] - CAM.z); area += f[i] * f[j + 1] - f[j] * f[i + 1]; } d = d / (f.length / 2) - CAM.z; if (area < 0) { const r = []; for (let i = f.length - 2; i >= 0; i -= 2) r.push(f[i], f[i + 1]); f = r; } return { h: h * TALL, roof: [(roof >> 16) & 255, (roof >> 8) & 255, roof & 255], kind, f, d, near, n }; }).filter((b) => b.near > NEAR).sort((a, b) => b.d - a.d);
      return true;
    };
    const path = (g, p) => { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); };
    let state = null;
    const draw = (sun, moon, w) => {
      if (!size()) return; state = [sun, moon, w];
      const sky = A.skyRGB(sun.alt, w), L = A.light(sun, moon, w), fog = A.fogOf(w), cloud = w ? clamp(w.cloud / 100) : 0, haze = mix(sky[2], [sky[2][0] * 0.3 + sky[2][1] * 0.6 + sky[2][2] * 0.1].flatMap((v) => [v, v, v * 1.03]), 0.45);
      const seeFar = w && Number.isFinite(w.vis) ? clamp(w.vis, 250, 9000) : 9000, far = (d) => 1 - Math.exp(-d * 1.7 / seeFar - Math.max(0, d - 350) / 2600);
      const lit = (base, k1, d) => css(mix(base.map((v, i) => v * (L.amb[i] + L.dir[i] * k1)), haze, far(d))), flatLight = Math.sqrt(clamp(Math.sin(Math.max(0, L.alt) * R), 0.12, 1));
      c.setTransform(k, 0, 0, k, 0, 0);
      const g = c.createLinearGradient(0, 0, 0, hor); g.addColorStop(0, css(sky[0])); g.addColorStop(0.6, css(sky[1])); g.addColorStop(1, css(mix(sky[2], haze, 0.3))); c.fillStyle = g; c.fillRect(0, 0, W, hor + 1);
      if (sun.alt < -4) { c.fillStyle = "#fff"; const a = clamp((-sun.alt - 4) / 8) * (1 - cloud * 0.9) * (1 - fog); for (let i = 0; i < 90; i++) { c.globalAlpha = a * (0.25 + 0.75 * seed(i)); const r = seed(i + 300) > 0.86 ? 1.3 : 0.7; c.beginPath(); c.arc(seed(i + 100) * W, seed(i + 200) * hor * 0.94, r, 0, 7); c.fill(); } c.globalAlpha = 1; }
      const top = H * 0.12, yOf = (alt) => hor - (hor - top) * Math.pow(clamp(alt / 88, -0.1, 1) < 0 ? 0 : clamp(alt / 88), 0.62) + (alt < 0 ? -alt * 7 : 0), veil = 1 - 0.75 * Math.max(cloud * cloud, fog);
      const disc = (b, r, isSun) => {
        if (b.alt < -5) return; const x = across(b.az) * W, y = yOf(b.alt), low = clamp(1 - b.alt / 18), col = isSun ? mix([255, 250, 226], [255, 150, 62], low) : [255, 246, 221];
        const gl = c.createRadialGradient(x, y, 0, x, y, r * (isSun ? 9 : 5)); gl.addColorStop(0, css(col, (isSun ? 0.85 : 0.35 * b.lit) * veil)); gl.addColorStop(0.18, css(col, (isSun ? 0.38 : 0.16 * b.lit) * veil)); gl.addColorStop(1, css(col, 0)); c.fillStyle = gl; c.fillRect(0, 0, W, hor + 1);
        c.globalAlpha = veil; if (isSun) { c.fillStyle = css(mix(col, [255, 255, 240], 0.55)); c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); } else if (sun.alt < 6 || b.lit > 0.05) { c.globalAlpha = veil * clamp(1 - sun.alt / 14, 0.25, 1); c.save(); c.translate(x, y); c.fillStyle = "rgba(90,97,144,.35)"; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); const e = (1 - 2 * b.lit) * r, q = b.grows ? 1 : -1; c.fillStyle = "#fff6dd"; c.beginPath(); c.arc(0, 0, r, -Math.PI / 2, Math.PI / 2, q < 0); c.ellipse(0, 0, Math.abs(e), r, 0, Math.PI / 2, -Math.PI / 2, (e > 0) === (q > 0)); c.fill(); c.restore(); } c.globalAlpha = 1;
      };
      c.save(); c.beginPath(); c.rect(0, 0, W, hor + 1); c.clip(); disc(moon, W * 0.034, false); disc(sun, W * 0.045, true);
      for (let i = 0, n = Math.round(cloud * 15); i < n; i++) { const x = seed(i + 40) * W * 1.2 - W * 0.1, y = hor * (0.16 + 0.72 * seed(i + 60)), r = W * (0.16 + 0.2 * seed(i + 80)) * (0.7 + 0.6 * (1 - y / hor)), white = mix(mix(sky[1], [255, 255, 255], sun.alt > 0 ? 0.62 : 0.14), sky[2], clamp(1 - sun.alt / 14) * 0.45), a = 0.34 + 0.34 * cloud; c.save(); c.translate(x, y); c.scale(1, 0.24); for (const [dx, dy, m] of [[0, 0, 1], [-0.55, 0.5, 0.7], [0.6, 0.45, 0.75]]) { const q = c.createRadialGradient(dx * r, dy * r, 0, dx * r, dy * r, r * m); q.addColorStop(0, css(white, a)); q.addColorStop(0.6, css(white, a * 0.55)); q.addColorStop(1, css(white, 0)); c.fillStyle = q; c.fillRect(-r * 1.8, -r * 2, r * 3.6, r * 4); } c.restore(); }
      c.restore();
      // the ground: fields, lawns, roads
      const wet = w && w.rain >= 0.1 ? 0.8 : 1, field = c.createLinearGradient(0, hor, 0, H); for (const d of [6000, 2400, 1100, 600, 330, 200, 120]) field.addColorStop(clamp((Y(0, d) - hor) / (H - hor)), lit([150 * wet, 152 * wet, 92 * wet], flatLight, d)); c.fillStyle = field; c.fillRect(0, hor, W, H - hor);
      for (const p of geo.green) { c.fillStyle = lit([98 * wet, 140 * wet, 66 * wet], flatLight, p.reduce((a, q) => a + q[2], 0) / p.length); path(c, p); c.fill(); }
      for (const p of geo.roads) { c.fillStyle = lit([176 * wet, 160 * wet, 140 * wet], flatLight, p[0][2]); path(c, p); c.fill(); }
      const fade = c.createLinearGradient(0, hor - 14, 0, hor + 20); fade.addColorStop(0, css(haze, 0)); fade.addColorStop(0.42, css(haze, 0.9)); fade.addColorStop(1, css(haze, 0)); c.fillStyle = fade; c.fillRect(0, hor - 14, W, 34);
      // shadows, on a small layer so that their edges are soft
      if (L.shade > 0.02) {
        const [ex, sz] = A.shadow(L.az, L.alt); s.setTransform(soft.width / W, 0, 0, soft.height / H, 0, 0); s.clearRect(0, 0, W, H); s.fillStyle = "#000"; s.beginPath();
        const quad = (p) => { const q = cut(p); if (q.length < 3) return; let a = 0; const v = q.map(([x, d]) => [X(x, d), Y(0, d)]); for (let i = 0; i < v.length; i++) { const n = v[(i + 1) % v.length]; a += v[i][0] * n[1] - n[0] * v[i][1]; } if (a < 0) v.reverse(); v.forEach((o, i) => (i ? s.lineTo(o[0], o[1]) : s.moveTo(o[0], o[1]))); s.closePath(); };
        for (const b of geo.b) { const f = b.f, dx = ex * b.h, dz = sz * b.h, moved = f.map((v, i) => v + (i % 2 ? dz : dx)); quad(moved); for (let i = 0; i < f.length; i += 2) { const j = (i + 2) % f.length; quad([f[i], f[i + 1], f[j], f[j + 1], moved[j], moved[j + 1], moved[i], moved[i + 1]]); } }
        for (const t of town.t) { const d = t[1] - CAM.z; if (d < NEAR + 8) continue; const r = t[2], o = []; for (const at of [0.75]) for (let a = 0; a < 8; a++) o.push(t[0] + ex * r * 2.3 * at + Math.cos(a * 0.785) * r, t[1] + sz * r * 2.3 * at + Math.sin(a * 0.785) * r * 0.9); quad(o); }
        s.fill(); c.globalAlpha = L.shade; c.imageSmoothingEnabled = true; if (!draw.tint) draw.tint = 1; s.globalCompositeOperation = "source-in"; const sh = s.createLinearGradient(0, hor, 0, H); for (const d of [3000, 900, 400, 160]) sh.addColorStop(clamp((Y(0, d) - hor) / (H - hor)), css([22, 16, 48], 1 - far(d))); s.fillStyle = sh; s.fillRect(0, 0, W, H); s.globalCompositeOperation = "source-over"; c.drawImage(soft, 0, 0, W, H); c.globalAlpha = 1;
      }
      // buildings and trees, far ones first
      const sx = Math.sin(L.az * R), sz = -Math.cos(L.az * R), ca = Math.cos(L.alt * R); let ti = 0;
      const trees = geo.t || (geo.t = town.t.map((t, i) => ({ x: t[0], d: t[1] - CAM.z, r: t[2], i })).filter((t) => t.d > NEAR + 14).sort((a, b) => b.d - a.d));
      const tree = (t) => { const x = X(t.x, t.d), y0 = Y(0, t.d), y = Y(t.r * 1.7, t.d), r = t.r * F / t.d; if (x < -r || x > W + r || y0 < hor) return; const g1 = 0.82 + 0.3 * seed(t.i); c.fillStyle = lit([74, 52, 38], 0.3, t.d); c.fillRect(x - r * 0.08, y, r * 0.16, y0 - y); c.fillStyle = lit([58 * g1, 92 * g1, 48 * g1], flatLight * 0.35, t.d); c.beginPath(); c.ellipse(x, y, r, r * 0.92, 0, 0, 7); c.fill(); if (r > 3) { c.fillStyle = lit([92 * g1, 128 * g1, 58 * g1], flatLight, t.d); c.beginPath(); c.ellipse(x + (across(L.az) - 0.5) * r * 0.6, y - r * 0.3, r * 0.66, r * 0.55, 0, 0, 7); c.fill(); } };
      for (const b of geo.b) {
        while (ti < trees.length && trees[ti].d > b.d) tree(trees[ti++]);
        const f = b.f, n = f.length; let on = false; for (let i = 0; i < n; i += 2) { const x = X(f[i], f[i + 1] - CAM.z); if (x > -40 && x < W + 40) { on = true; break; } } if (!on) continue;
        const glow = [], dark = [], wall = b.kind === 2 ? [206, 112, 82] : b.kind === 1 ? [236, 205, 146] : [226, 212, 192];
        for (let i = 0; i < n; i += 2) {
          const j = (i + 2) % n, ax = f[i], ad = f[i + 1] - CAM.z, bx = f[j], bd = f[j + 1] - CAM.z, len = Math.hypot(bx - ax, bd - ad) || 1, nx = (bd - ad) / len, nz = -(bx - ax) / len; if (nx * (CAM.x - ax) + nz * (0 - ad) <= 0) continue;
          const face = Math.max(0, nx * sx + nz * sz) * ca, x1 = X(ax, ad), x2 = X(bx, bd); c.fillStyle = lit(wall, face * 1.25, b.d); path(c, [[x1, Y(0, ad)], [x2, Y(0, bd)], [x2, Y(b.h, bd)], [x1, Y(b.h, ad)]]); c.fill();
          if (b.d < 520 && Math.abs(x2 - x1) > 7 && b.kind) { const rows = Math.max(1, Math.round(b.h / 5.2)), cols = Math.min(26, Math.floor(len / 5)); for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { const u = (q + 0.5) / cols, d = ad + (bd - ad) * u, x = X(ax + (bx - ax) * u, d), h1 = b.h * (r + 0.3) / rows, h2 = b.h * (r + 0.74) / rows, ww = Math.abs(x2 - x1) / cols * 0.42, hot = L.night > 0.05 && seed(b.n * 7 + r * 31 + q * 3 + i) < 0.55; (hot ? glow : dark).push(x - ww / 2, Y(h2, d), ww, Y(h1, d) - Y(h2, d)); } }
        }
        for (const [l, col] of [[dark, lit([92, 78, 84], 0.2, b.d)], [glow, css(mix([52, 40, 56], [255, 204, 110], L.night * 0.95))]]) if (l.length) { c.fillStyle = col; c.beginPath(); for (let i = 0; i < l.length; i += 4) c.rect(l[i], l[i + 1], l[i + 2], l[i + 3]); c.fill(); }
        const roof = []; for (let i = 0; i < n; i += 2) { const d = f[i + 1] - CAM.z; roof.push([X(f[i], d), Y(b.h, d)]); } c.fillStyle = lit(mix(mix(b.roof, [190, 170, 150], 0.35), wall, 0.12).map((v) => v * (wet < 1 ? 0.8 : 1)), flatLight * 1.05, b.d); path(c, roof); c.fill();
      }
      while (ti < trees.length) tree(trees[ti++]);
      if (fog > 0.02) { const q = c.createLinearGradient(0, 0, 0, H); q.addColorStop(0, css(haze, fog * 0.3)); q.addColorStop(0.39, css(haze, fog * 0.85)); q.addColorStop(1, css(haze, fog * 0.35)); c.fillStyle = q; c.fillRect(0, 0, W, H); }
    };
    return { draw, again: () => state && draw(...state) };
  };

  // --- The screen itself
  A.skyScreen = ({ S }) => {
    let town = null;
    S.sky = () => {
      const app = document.getElementById("app") || document.querySelector("main"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches, day0 = A.dayStart(Date.now()); let off = null, day = 0, play = 0, view = null, wasDay = -1;
      app.innerHTML = `<section id="skyview"><canvas role="img" aria-label="The centre of campus seen from the air, looking south, with the light of the chosen time"></canvas><i class="rain" hidden></i>
        <header><a class="round" href="#home" aria-label="Back">←</a><h1 tabindex="-1"><span data-when></span><b data-temp></b></h1></header>
        <footer><dl data-facts></dl><input type="range" min="0" max="1439" step="1" data-time aria-label="Time of day"><div class="when"><div role="group" aria-label="Day" data-days></div><button class="btn" data-now>Now</button>${calm ? "" : '<button class="btn main" data-play>Play the day</button>'}</div><p data-from></p></footer></section>`;
      const box = app.querySelector("#skyview"), $ = (q) => box.querySelector(q), cv = $("canvas"), time = $("[data-time]");
      const at = () => (off == null ? Date.now() : day0 + day * 864e5 + off * 6e4), num = (v, d = 0) => (Number.isFinite(v) ? v.toFixed(d) : "–");
      let due = 0; const paint = () => { if (due) return; due = requestAnimationFrame(() => { due = 0; if (box.isConnected) show(); }); };
      const show = () => {
        const t = at(), w = A.weatherAt(A.weather.data, t), sun = A.sunAt(t), moon = A.moonAt(t); if (off == null) time.value = Math.floor((t - day0) / 6e4);
        if (view) view.draw(sun, moon, w);
        $("[data-when]").textContent = (off == null ? "Now, " : "") + A.clock(t); $("[data-temp]").textContent = w ? `${Math.round(w.temp)}° ${w.name}` : "No weather for this time"; time.setAttribute("aria-valuetext", A.clock(t));
        const st = A.sunTimes(t); $("[data-facts]").innerHTML = [["Wind", w ? `${num(w.wind)} km/h${w.dir != null && w.wind >= 1 ? " from " + A.compass(w.dir) : ""}` : "–"], ["Humidity", w ? num(w.hum) + "%" : "–"], ["Rain", w ? (w.rain < 0.05 ? "None" : num(w.rain, 1) + " mm/h") : "–"], ["You can see", w && Number.isFinite(w.vis) ? (w.vis >= 10000 ? "10+ km" : w.vis < 1000 ? Math.round(w.vis / 10) * 10 + " m" : num(w.vis / 1000, 1) + " km") : "–"], ["Sunrise", A.clock(st.rise)], ["Sunset", A.clock(st.set)]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");
        const rain = $(".rain"); rain.hidden = !(w && w.rain >= 0.1); if (w) rain.style.opacity = clamp(0.35 + w.rain / 8, 0.35, 0.9);
        if (wasDay !== day) { wasDay = day; $("[data-days]").innerHTML = [0, 1, 2].map((d) => `<button data-day="${d}" aria-pressed="${d === day}">${["Today", "Tomorrow", new Date(day0 + d * 864e5 + IST).toLocaleDateString("en-IN", { weekday: "long", timeZone: "UTC" })][d]}</button>`).join(""); }
        const W = A.weather.data; $("[data-from]").innerHTML = (W ? `Weather model for Pantnagar, not a weather station, ${A.weatherAge(W, Date.now())}. ` : A.weather.failed ? "The weather could not be loaded. The sun and moon are still right. " : "Loading the weather. ") + '<a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo.com</a>. <a href="#sun">About this picture</a>';
      };
      const stop = () => { if (play) { cancelAnimationFrame(play); play = 0; const b = $("[data-play]"); if (b) b.textContent = "Play the day"; } }, set = (m) => { off = clamp(Math.round(m), 0, 1439); time.value = off; paint(); };
      time.oninput = () => { stop(); set(+time.value); }; $("[data-now]").onclick = () => { stop(); off = null; day = 0; paint(); };
      $("[data-days]").onclick = (e) => { const b = e.target.closest("[data-day]"); if (!b) return; stop(); if (off == null) off = Math.floor((Date.now() - day0) / 6e4); day = +b.dataset.day; paint(); };
      if ($("[data-play]")) $("[data-play]").onclick = () => { if (play) { stop(); return; } $("[data-play]").textContent = "Stop"; let last = 0, m = 330; const step = (now) => { if (!box.isConnected || document.hidden) { stop(); return; } if (now - last > 30) { m += last ? Math.min(60, now - last) * 0.1 : 0; last = now; set(m); if (m >= 1439) { stop(); return; } } play = requestAnimationFrame(step); }; play = requestAnimationFrame(step); };
      // Tap or drag the picture: left is morning, right is evening, and the sun or moon goes there.
      let down = null; const pick = (e) => { const r = cv.getBoundingClientRect(); set((e.clientX - r.left) / r.width * 1439); };
      cv.onpointerdown = (e) => { stop(); down = e.pointerId; try { cv.setPointerCapture(e.pointerId); } catch { /* old browser */ } pick(e); }; cv.onpointermove = (e) => { if (down === e.pointerId) pick(e); }; cv.onpointerup = cv.onpointercancel = () => { down = null; };
      const again = () => { if (!box.isConnected) { removeEventListener("resize", again); document.removeEventListener("visibilitychange", again); clearInterval(tick); return; } if (!document.hidden) paint(); };
      const tick = setInterval(() => { if (!box.isConnected) again(); else if (off == null && !document.hidden) paint(); }, 6e4); addEventListener("resize", again); document.addEventListener("visibilitychange", again);
      show(); A.weather.load().then(paint);
      (town ? Promise.resolve(town) : fetch("town.json").then((r) => { if (!r.ok) throw 0; return r.json(); })).then((t) => { town = t; view = A.townView(cv, t); paint(); }).catch(() => { view = A.townView(cv, { b: [], g: [], r: [], t: [] }); paint(); });
    };
  };
  // The home header keeps up while the app is open: once a minute, only when it can be seen.
  const home = () => { const el = document.querySelector(".sky.sunny"); if (!el || document.hidden) return; A.homeSky(el); A.weather.load().then((ok) => { if (ok) A.homeSky(document.querySelector(".sky.sunny")); }); };
  A.homeWeather = home; if (typeof document !== "undefined" && document.addEventListener) { setInterval(home, 6e4); document.addEventListener("visibilitychange", home); }
})();
