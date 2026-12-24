/* Tuk-tuk radar: the student and driver screens, drawn over whichever map it is given (twinLayer.js or lightMap.js).
   #student shows tuk-tuks and lets a student say "I'm waiting here"; #driver shares a tuk-tuk's position and lists who is waiting. */
(() => {
  "use strict";
  const TT = (window.TukTuk = window.TukTuk || {});
  TT.parseHash = (h) => {
    const m = String(h).match(/^#(student|driver)(?:\?(.*))?$/);
    if (!m) return null;
    const q = new URLSearchParams(m[2] || "");
    return { role: m[1], auto: q.get("auto") || "", demo: q.has("demo") };
  };

  const SEATS = { empty: ["Empty", "खाली"], few: ["1–2 left", "1–2 सीट"], full: ["Full", "फुल"] };
  // Seen from above with the front wheel at the top, so it can be turned the way it is going.
  const TOP = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M20.5 2.5h7v7h-7zM5 29h6v12H5zM37 29h6v12h-6z" fill="#12142e" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/><path d="M20 7h8c2 0 3 1 4 2.5l5.5 9c.4.7.5 1.3.5 2V42c0 2-1.5 3.5-3.5 3.5h-21C11.5 45.5 10 44 10 42V20.5c0-.7.1-1.3.5-2l5.5-9C17 8 18 7 20 7z" fill="#2148c7" stroke="#fff" stroke-width="2.5"/><path d="M17.5 11.5h13l4 7h-21z" fill="#cfe6ff"/><rect x="13" y="20.5" width="22" height="22" rx="2.5" fill="#ffc83d"/><path d="M13 27.8h22M13 35.2h22" stroke="#12142e" stroke-opacity=".3" stroke-width="1.6"/></svg>';
  const kmh = (v) => (v < 0.8 ? "Stopped" : v > 14 ? "Moving" : /* faster than 50 km/h is a GPS jump, not a tuk-tuk */ Math.max(3, Math.round(v * 3.6)) + " km/h");
  const X = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
  // A map pin with a buransh flower in it, standing on the hills.
  const PIN_ART = `<svg viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="pR" x1=".2" x2=".7" y2="1"><stop stop-color="#ff5a68"/><stop offset=".5" stop-color="#d3142f"/><stop offset="1" stop-color="#8e0a26"/></linearGradient><linearGradient id="pY" x1=".2" x2=".7" y2="1"><stop stop-color="#ffe382"/><stop offset="1" stop-color="#f09a14"/></linearGradient></defs><path d="M2 58L16 40L22 46L33 32L44 45L50 39L62 58Z" fill="#4a5282"/><path d="M33 32L27 39.700L31 38L33 41.500L36 38.500L39.500 39.700ZM16 40L12 45.200L15.500 44L18 46.500L19.500 43.500Z" fill="#eef3ff"/><path d="M2 58q30-9 60 0Z" fill="#2e8a4e"/><path d="M32 53C21 38 15 31 15 21A17 17 0 0 1 49 21C49 31 43 38 32 53Z" fill="url(#pY)"/><circle cx="32" cy="21" r="12.500" fill="#fffaf0"/>${[0, 72, 144, 216, 288].map((r) => `<path transform="translate(32 21) rotate(${r}) scale(1.080)" d="M0 0C-3.600-1.600-5.200-5-4.300-7.700C-3.700-9.500-2.100-9.300-1.500-9.900C-.8-10.700.9-10.600 1.600-9.800C2.400-9.200 3.900-9.300 4.300-7.600C5.100-4.900 3.500-1.500 0 0Z" fill="url(#pR)" stroke="#fffaf0" stroke-width=".4"/>`).join("")}<g stroke="#ffe9c2" stroke-width=".7" stroke-linecap="round"><path d="M32 21l3-3.500M32 21l.8-5M32 21l-3.500-2.200"/></g><circle cx="32" cy="21" r="2" fill="#7a0720"/></svg>`;
  const AIM = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3" stroke-linecap="round"/></svg>';

  const CSS = `
  .tt { --t-bg:#fff; --t-ink:#12142e; --t-dim:#575b78; --t-line:#d3d8e6; --t-soft:#e8ecf6; --t-go:#0c6b43; --t-warn:#a14400; --t-stop:#b8251c; --t-me:#2148c7;
    position:fixed; inset:0; z-index:20; pointer-events:none; overflow:hidden; color:var(--t-ink); font:450 17px/1.36 Anek,system-ui,-apple-system,"Segoe UI",Roboto,"Noto Sans","Noto Sans Devanagari",sans-serif; }
  @media (prefers-color-scheme: dark) { .tt { --t-bg:#14173a; --t-ink:#f1f2ff; --t-dim:#a5aacb; --t-line:#2f3360; --t-soft:#22264f; --t-go:#23905c; --t-warn:#c2660f; --t-stop:#d2453a; --t-me:#8fa9ff; } }
  .tt-marks { position:absolute; inset:0; z-index:0; isolation:isolate; }
  .tt[hidden], .tt [hidden] { display:none !important; }
  .tt * { box-sizing:border-box; }
  .tt button, .tt input { font:inherit; color:inherit; }
  .tt button { cursor:pointer; touch-action:manipulation; }
  .tt :focus-visible { outline:3px solid var(--t-me); outline-offset:2px; }
  .tt-top, .tt-sheet, .tt-pick, .tt-aim, .tt-toast, .tt-tip { pointer-events:auto; }
  .tt-top { position:absolute; left:10px; top:calc(10px + env(safe-area-inset-top,0px)); width:min(400px,calc(100% - 20px)); }
  .tt-bar { display:flex; align-items:center; gap:8px; background:var(--t-bg); border-radius:14px; padding:6px 6px 6px 12px; box-shadow:0 2px 12px rgba(0,0,0,.18); }
  .tt-bar b { font-size:17px; margin-right:auto; white-space:nowrap; }
  .tt-st { border:0; background:var(--t-soft); border-radius:99px; padding:5px 10px; font-size:13px !important; font-weight:600; white-space:nowrap; display:flex; align-items:center; gap:6px; min-height:32px; }
  .tt-st::before { content:""; width:9px; height:9px; border-radius:50%; background:var(--t-dim); }
  .tt-st[data-s=live]::before { background:var(--t-go); } .tt-st[data-s=local]::before, .tt-st[data-s=connecting]::before, .tt-st[data-s=demo]::before { background:var(--t-warn); } .tt-st[data-s=offline]::before { background:var(--t-stop); }
  .tt-bar a { color:var(--t-me); font-size:14px; font-weight:600; text-decoration:none; padding:10px 6px; white-space:nowrap; }
  .tt-x { border:0; background:none; width:44px; height:44px; display:grid; place-items:center; border-radius:10px; flex:none; } .tt-x svg { width:22px; height:22px; }
  .tt-pills { display:flex; gap:6px; margin-top:8px; }
  .tt-pills button, .tt-chips button { border:1.5px solid var(--t-line); background:var(--t-bg); border-radius:99px; padding:0 13px; min-height:40px; font-size:14.5px; font-weight:600; white-space:nowrap; }
  .tt-pills button { box-shadow:0 1px 6px rgba(0,0,0,.12); }
  .tt [aria-pressed=true] { background:var(--t-ink); border-color:var(--t-ink); color:var(--t-bg); }
  .tt-sheet { position:absolute; left:10px; bottom:calc(10px + env(safe-area-inset-bottom,0px)); width:min(400px,calc(100% - 20px)); max-height:46%; display:flex; flex-direction:column; background:var(--t-bg); border-radius:20px; box-shadow:0 4px 24px rgba(0,0,0,.24); }
  .tt[data-role=driver] .tt-sheet { max-height:70%; }
  .tt-grab { border:0; background:none; height:26px; flex:none; display:grid; place-items:center; width:100%; border-radius:20px; } .tt-grab i { width:44px; height:5px; border-radius:9px; background:var(--t-line); }
  .tt-in { overflow:auto; overscroll-behavior:contain; padding:0 14px 14px; }
  .tt-sheet.peek .tt-more { display:none; }
  .tt-big { width:100%; min-height:60px; border:0; border-radius:16px; background:var(--t-go); color:#fff !important; font-size:20px !important; font-weight:700 !important; line-height:1.2; padding:8px 12px; }
  .tt-big:disabled { opacity:.65; } .tt-big.off { background:var(--t-stop); }
  .tt-list { list-style:none; margin:6px 0 0; padding:0; }
  .tt-list button { width:100%; display:grid; grid-template-columns:12px 1fr auto; gap:2px 10px; align-items:center; text-align:left; border:0; border-top:1px solid var(--t-line); background:none; padding:10px 2px; min-height:60px; }
  .tt-list li:first-child button { border-top:0; }
  .tt-list .dot { width:12px; height:12px; border-radius:50%; } .tt-list b { display:block; } .tt-list small { display:block; color:var(--t-dim); font-size:14px; } .tt-list .r { text-align:right; font-weight:700; font-size:18px; white-space:nowrap; } .tt-list .r small { font-weight:500; }
  .tt-list .toward { color:var(--t-go); font-weight:600; }
  .s-empty { --c:var(--t-go); } .s-few { --c:var(--t-warn); } .s-full { --c:var(--t-stop); }
  .tt .dot, .tt-mk .ball { background:var(--c); }
  .tt-note { color:var(--t-dim); margin:10px 0 0; font-size:15px; } .tt-note button, .tt-link { border:0; background:none; padding:10px 0; color:var(--t-me) !important; font-weight:600 !important; }
  .tt-h { font-size:15px; font-weight:700; margin:10px 0 3px; }
  .tt-chips { display:flex; gap:6px; overflow-x:auto; margin:0 -14px; padding:3px 14px; scrollbar-width:none; } .tt-chips button { flex:none; }
  .tt-wait h2 { font-size:18px; line-height:1.25; margin:0; } .tt-wait .row { display:flex; align-items:center; justify-content:space-between; gap:10px; }
  .tt-wait time { font-weight:700; font-variant-numeric:tabular-nums; font-size:18px; }
  .tt-num button { min-width:48px; }
  .tt-act { display:flex; gap:8px; margin-top:12px; } .tt-act button { flex:1; min-height:48px; border-radius:12px; border:1.5px solid var(--t-line); background:var(--t-bg); font-weight:600; } .tt-act .stop { border-color:var(--t-stop); color:var(--t-stop); }
  .tt-form label { display:block; font-weight:600; margin-bottom:10px; } .tt input { width:100%; margin-top:4px; min-height:52px; border:1.5px solid var(--t-line); border-radius:12px; background:var(--t-soft); padding:0 14px; font-size:18px; } .tt-form input[name=tag] { text-transform:uppercase; font-weight:700; }
  .tt-form label:has(input[name=name]) { margin-bottom:14px; }
  .tt[data-role=driver] .tt-big { min-height:78px; font-size:22px !important; } .tt-big small { display:block; font-size:15px; font-weight:600; opacity:.95; }
  .tt[data-role=driver] .tt-big.off { min-height:56px; font-size:18px !important; margin-top:12px; }
  .tt-seats { display:grid; grid-template-columns:repeat(3,1fr); gap:8px; } .tt-seats button { min-height:84px; border-radius:16px; border:3px solid var(--c); background:var(--t-bg); color:var(--t-ink); font-size:19px; font-weight:700; line-height:1.2; padding:4px; } .tt-seats small { display:block; font-size:14px; font-weight:600; } .tt .tt-seats [aria-pressed=true] { background:var(--c); border-color:var(--c); color:#fff; }
  .tt-gps { display:flex; justify-content:space-between; gap:8px; font-weight:600; margin:0 0 10px; font-size:15px; } .tt-gps span:last-child { white-space:nowrap; } .tt-gps.bad { color:var(--t-stop); }
  .tt-mk { position:absolute; left:0; top:0; border:0; background:none; padding:0; width:44px; height:44px; margin:-22px 0 0 -22px; pointer-events:auto; will-change:transform; transition:opacity .4s; }
  .tt-mk .ball { position:absolute; inset:4px; border-radius:50%; color:#fff; display:grid; place-items:center; border:2.5px solid #fff; box-shadow:0 2px 7px rgba(0,0,0,.4); font-weight:700; } .tt-mk .ball svg { width:23px; height:23px; }
  .tt-mk .arr { position:absolute; inset:-10px; } .tt-mk .arr::before { content:""; position:absolute; left:50%; top:0; margin-left:-9px; border:9px solid transparent; border-top:0; border-bottom:13px solid var(--c); filter:drop-shadow(0 0 1px #fff) drop-shadow(0 0 1px #fff); }
  .tt-mk .tag { position:absolute; top:47px; left:50%; transform:translateX(-50%); white-space:nowrap; background:rgba(18,26,21,.86); color:#fff; font-size:12px; font-weight:600; border-radius:7px; padding:2px 7px; }
  .tt-mk.old { opacity:.42; } .tt-mk.pin { --c:#6a3d9a; } .tt-mk.sel .ball { box-shadow:0 0 0 5px rgba(29,95,196,.55); }
  .tt-mk.me { --c:var(--t-me); pointer-events:none; } .tt-mk.me .ball { inset:12px; } .tt-mk.me.car .ball { inset:4px; }
  .tt-aim { position:absolute; right:12px; width:50px; height:50px; border-radius:50%; border:0; background:var(--t-bg); box-shadow:0 2px 10px rgba(0,0,0,.28); display:grid; place-items:center; color:var(--t-me) !important; } .tt-aim svg { width:26px; height:26px; }
  .tt-osm { position:absolute; left:12px; font-size:11px; color:var(--t-ink); background:var(--t-bg); opacity:.8; border-radius:6px; padding:1px 6px; pointer-events:auto; text-decoration:none; }
  .tt-pick { position:absolute; inset:0; background:var(--t-bg); padding:calc(10px + env(safe-area-inset-top,0px)) 14px 14px; display:flex; flex-direction:column; z-index:3; } .tt-pick header { display:flex; align-items:center; justify-content:space-between; } .tt-pick h2 { font-size:20px; margin:0; } .tt-pick ul { list-style:none; margin:8px 0 0; padding:0; overflow:auto; flex:1; } .tt-pick li button { width:100%; text-align:left; border:0; border-bottom:1px solid var(--t-line); background:none; min-height:50px; padding:6px 2px; }
  .tt-loc { position:absolute; inset:0; z-index:9; display:grid; align-items:end; background:#05061f99; pointer-events:auto; } .tt-loc[hidden] { display:none; }
  .tt-card { zoom:var(--z,1); max-width:440px; width:calc(100% - 20px); margin:0 auto calc(10px + env(safe-area-inset-bottom,0px)); padding:22px 20px 14px; background:var(--t-bg); color:var(--t-ink); border-radius:34px; text-align:center; animation:tt-up .38s cubic-bezier(.2,1.3,.4,1); } @keyframes tt-up { from { transform:translateY(60%); opacity:0; } } .tt-card > svg { width:104px; height:104px; margin:-4px auto 2px; display:block; } .tt-card h2 { font-size:25px; line-height:1.1; font-weight:760; margin:4px 0 8px; } .tt-card p { font-size:17px; line-height:1.4; margin:0 0 12px; } .tt-card ol { margin:0 0 12px; padding:0; list-style:none; counter-reset:s; text-align:left; } .tt-card li { counter-increment:s; display:flex; gap:12px; align-items:center; font-size:17px; line-height:1.3; padding:7px 0; } .tt-card li::before { content:counter(s); flex:none; width:32px; height:32px; border-radius:50%; background:#c4122f; color:#fff; display:grid; place-items:center; font-weight:700; } .tt-card button { width:100%; } .tt-card .tt-link { min-height:48px; justify-content:center; text-align:center; }
  @media (prefers-reduced-motion:reduce) { .tt-card { animation:none; } }
  .tt-toast { position:absolute; left:50%; transform:translateX(-50%); top:calc(122px + env(safe-area-inset-top,0px)); width:max-content; max-width:min(380px,calc(100% - 24px)); background:#17201a; color:#fff; border-radius:12px; padding:10px 14px; font-weight:600; font-size:15px; z-index:4; box-shadow:0 3px 14px rgba(0,0,0,.3); } .tt-toast a { color:#a9d0ff; }
  .tt-tip { position:absolute; left:10px; right:10px; bottom:calc(16px + env(safe-area-inset-bottom,0px)); max-width:400px; background:var(--t-bg); border-radius:16px; padding:8px 8px 8px 16px; display:flex; align-items:center; justify-content:space-between; font-weight:700; box-shadow:0 3px 14px rgba(0,0,0,.28); }
  .tt-top, .tt-sheet, .tt-pick, .tt-toast, .tt-tip { zoom:var(--z,1); } .tt-aim { width:calc(50px*var(--z,1)); height:calc(50px*var(--z,1)); } .tt-aim svg { width:calc(26px*var(--z,1)); height:calc(26px*var(--z,1)); } .tt-osm { font-size:calc(11px*var(--z,1)); } .tt-mk .ball { transform:scale(var(--z,1)); }
  .tt.tapping .tt-mk { pointer-events:none; }
  .tt.tapping .tt-sheet, .tt.tapping .tt-aim, .tt.tapping .tt-pills { display:none; }
  @media (min-width:701px) { .tt-pick { inset:auto auto 10px 10px; width:400px; height:min(620px,calc(100% - 20px)); border-radius:20px; box-shadow:0 4px 24px rgba(0,0,0,.3); } }
  body.tuktuk #topbar, body.tuktuk #panel, body.tuktuk #controls, body.tuktuk #readout, body.tuktuk #sv-hint, body.tuktuk #wx-chip, body.tuktuk #wx-box, body.tuktuk #info, body.tuktuk #attrib { display:none !important; }
  @media (max-width:1240px) { body.tuktuk #modes { display:none; } }
  body.tuktuk #modes { z-index:21; }
  .tt-bar { border-radius:30px; min-height:60px; padding:7px; } .tt-bar a.tt-home { padding:0; color:var(--t-ink); } body.tuktuk .tt-home { display:none; } .tt-bar b { font-size:21px; font-weight:780; font-stretch:112%; letter-spacing:-.02em; } .tt-x { border-radius:50%; background:var(--t-soft); }
  .tt-pills button, .tt-chips button { border:0; min-height:44px; padding:0 17px; font-size:16px; font-weight:640; } .tt-chips button { background:var(--t-soft); } .tt [aria-pressed=true] { background:var(--t-ink); }
  .tt-sheet { border-radius:32px; box-shadow:0 10px 34px #05061f59; } .tt-in { padding:0 18px 18px; } .tt-chips { margin:0 -18px; padding:3px 18px; } .tt-h { font-size:18px; font-weight:680; margin:14px 0 5px; } .tt-wait h2, .tt-pick h2 { font-size:25px; line-height:1.05; font-weight:780; font-stretch:112%; letter-spacing:-.02em; }
  .tt-big { border-radius:99px; min-height:64px; font-size:21px !important; } .tt-big:not(.off) { background:#ffc83d; color:#17152e !important; } .tt[data-role=driver] .tt-big { border-radius:30px; }
  .tt-list b { font-size:19px; line-height:1.15; font-weight:640; } .tt-list .r { font-size:24px; font-weight:780; line-height:1.1; } .tt-list small { font-size:15.5px; } .tt-list button { min-height:70px; }
  .tt-act button { border:0; border-radius:99px; background:var(--t-soft); min-height:50px; } .tt input { border:0; border-radius:16px; min-height:56px; background:var(--t-soft); } .tt-seats button { border-radius:24px; }
  .tt-aim { background:#ffc83d; color:#17152e !important; width:calc(56px*var(--z,1)); height:calc(56px*var(--z,1)); } .tt-toast { background:var(--t-ink); color:var(--t-bg); border-radius:20px; padding:12px 18px; } .tt-toast a { color:inherit; } .tt-tip { border-radius:30px; padding:9px 9px 9px 20px; } .tt-mk .tag { background:#12142ee6; border-radius:99px; padding:3px 10px; font-size:13px; }
  .tt-mk.tuk { width:56px; height:56px; margin:-28px 0 0 -28px; z-index:1; } .tt-mk.tuk .arr { display:none; } .tt-mk.tuk .ball { inset:0; border:0; background:none; box-shadow:none; border-radius:0; } .tt-mk.tuk .ball svg { width:52px; height:52px; filter:drop-shadow(0 2px 3px rgba(0,0,0,.45)); }
  .tt-mk.tuk .tag { top:56px; display:flex; align-items:center; gap:6px; font-size:14px; font-variant-numeric:tabular-nums; } .tt-mk.tuk .tag::before { content:""; width:9px; height:9px; border-radius:50%; background:var(--c); box-shadow:0 0 0 1.500px #fff; }
  .tt-mk.sel.tuk .ball, .tt-mk.mine .ball { box-shadow:none; } .tt-mk.mine { z-index:2; } .tt-mk.mine .tag { background:#ffc83d; color:#17152e; }
  .tt-mk.mine::before { content:""; position:absolute; inset:-5px; border-radius:50%; background:#ffc83d66; animation:tt-pulse 1.8s ease-out infinite; } @keyframes tt-pulse { from { transform:scale(.6); opacity:1; } to { transform:scale(1.35); opacity:0; } } @media (prefers-reduced-motion:reduce) { .tt-mk.mine::before { animation:none; } }
  .tt-eta { display:grid; grid-template-columns:1fr auto; gap:0 12px; align-items:center; background:var(--t-soft); border-radius:22px; padding:12px 16px; margin:12px 0 0; } .tt-eta b { font-size:19px; font-weight:680; line-height:1.15; } .tt-eta small { display:block; color:var(--t-dim); font-size:15.500px; } .tt-eta strong { font-size:30px; font-weight:780; font-stretch:112%; letter-spacing:-.02em; line-height:1; white-space:nowrap; } .tt-eta.yes { background:#ffc83d; color:#17152e; } .tt-eta.yes small { color:#4a3c10; }
  .tt-ask { background:#ffc83d; color:#17152e; border-radius:28px; padding:14px 16px 16px; margin:0 0 12px; } .tt-ask p { margin:0; font-weight:640; } .tt-ask h3 { margin:2px 0 0; font-size:25px; line-height:1.1; font-weight:780; } .tt .tt-ask button { width:100%; min-height:70px; margin-top:12px; border:0; border-radius:24px; background:#12142e; color:#fff; font-size:23px; font-weight:740; line-height:1.15; } .tt .tt-ask button small { display:block; font-size:15px; font-weight:600; } .tt .tt-ask.go { background:var(--t-soft); color:var(--t-ink); } .tt .tt-ask.go button { min-height:50px; font-size:17px; background:none; color:var(--t-stop); box-shadow:inset 0 0 0 2px var(--t-stop); }`;

  const el = (html) => { const t = document.createElement("template"); t.innerHTML = html.trim(); return t.content.firstChild; };
  const setText = (n, s) => { if (n.textContent !== s) n.textContent = s; };
  const store = (area) => ({ get(k) { try { return JSON.parse(window[area].getItem("tuktuk-" + k)); } catch { return null; } }, set(k, v) { try { v == null ? window[area].removeItem("tuktuk-" + k) : window[area].setItem("tuktuk-" + k, JSON.stringify(v)); } catch { /* private mode */ } } });
  const kept = store("localStorage"), tab = store("sessionStorage");
  const metres = (d) => (d < 950 ? Math.max(10, Math.round(d / 10) * 10) + " m" : (d / 1000).toFixed(1) + " km");
  // The campus app keeps its sign-in on the same site; only whether there is one matters here.
  const signedIn = () => { try { return !!JSON.parse(localStorage.getItem("pantnagar-app:v1:session")); } catch { return false; } };
  const buzz = (p) => { if (navigator.vibrate && navigator.userActivation && navigator.userActivation.hasBeenActive) navigator.vibrate(p); };

  let tone = null;
  const beep = () => { try { tone = tone || new AudioContext(); const t = tone.currentTime; for (const [i, f] of [660, 880, 660, 880].entries()) { const o = tone.createOscillator(), g = tone.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.25, t + i * 0.22); g.gain.exponentialRampToValueAtTime(0.001, t + i * 0.22 + 0.2); o.connect(g).connect(tone.destination); o.start(t + i * 0.22); o.stop(t + i * 0.22 + 0.21); } } catch { /* no sound on this phone */ } };

  TT.createUI = ({ map, configUrl, onClose = null }) => {
    const geo = map.geo, S = { role: "", open: false, demo: false, filter: "all", me: null, wait: null, duty: false, to: [], seats: "empty", fix: null, sel: "", net: "idle" };
    if (!document.getElementById("tt-css")) { const st = document.createElement("style"); st.id = "tt-css"; st.textContent = CSS; document.head.append(st); }
    const web = /^http/.test(location.protocol);
    const root = el(`<div class="tt" hidden>
      <div class="tt-marks"></div>
      <a class="tt-osm" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">© OpenStreetMap contributors · Overture · Google${map.kind === "twin" ? " · Copernicus" : ""}</a>
      <button class="tt-aim" aria-label="Show where I am">${AIM}</button>
      <div class="tt-top">
        <div class="tt-bar"><a class="tt-x tt-home" href="../app/#home" aria-label="Back to the app"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></a><b></b><button class="tt-st"></button>${web ? `<a class="tt-swap"></a>` : ""}${onClose ? `<button class="tt-x" aria-label="Close the tuk-tuk map">${X}</button>` : ""}</div>
        <div class="tt-pills" role="group" aria-label="Show"><button data-f="all">All</button><button data-f="seats">Seats available</button><button data-f="near">Approaching me</button></div>
      </div>
      <section class="tt-sheet"><button class="tt-grab" aria-label="Show more or less"><i></i></button><div class="tt-in"></div></section>
      <div class="tt-tip" hidden><span>Tap where you are standing</span><button class="tt-x" aria-label="Cancel">${X}</button></div>
      <div class="tt-pick" role="dialog" aria-label="Choose a place" hidden></div>
      <div class="tt-loc" hidden></div>
      <div class="tt-toast" role="status" hidden></div>
    </div>`);
    document.body.append(root);
    const $ = (s) => root.querySelector(s), inner = $(".tt-in"), sheet = $(".tt-sheet"), marksBox = $(".tt-marks");

    // Move the map once the sheet has taken its new height, so the point lands in the part of the map that is visible.
    const look = (p, dist) => requestAnimationFrame(() => requestAnimationFrame(() => { layout(); map.focus({ x: p.x, z: p.z, dist }); }));
    let toastT = 0;
    const toast = (html, ms = 5000) => { const t = $(".tt-toast"); t.innerHTML = html; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, ms); };

    // --- Sync ---------------------------------------------------------------------------
    const sync = TT.createSync({
      inside: geo.inside,
      onStatus(s) { S.net = s; showStatus(); },
      onHello() { if (S.wait) setTimeout(sendWait, Math.random() * 1200); },
      onChange(ev, id, item, old) {
        if (ev === "ping") track(item, old);
        if (ev === "wait" && S.role === "driver" && S.duty) {
          if (item.ask === carId && (!old || old.ask !== carId) && !S.to.includes(id) && S.seats !== "full") { buzz([300, 120, 300, 120, 300]); beep(); } else if (!old) buzz(250);
        }
        paint();
      },
    });
    const sim = TT.createSim(geo, (ev, p) => sync.receive(ev, p));
    TT.loadConfig(configUrl).then((c) => sync.configure(c));
    function channels() {
      const vis = S.open && !hiddenLong;
      // A position sent before the channel is ready is lost, so a driver speaks again as soon as it connects (and reconnects).
      sync.join(sync.CH_TUK, S.role === "driver" ? S.duty : vis, S.role === "driver" ? () => ping(true) : undefined);
      sync.join(sync.CH_WAIT, S.role === "driver" ? S.open : !!S.wait, S.role === "driver" ? () => sync.send(sync.CH_WAIT, "hello", {}) : () => S.wait && sendWait());
    }
    function showStatus() {
      const b = $(".tt-st"), s = S.demo ? "demo" : S.role === "driver" && !S.duty && S.net === "live" ? "idle" : S.net;
      b.dataset.s = s;
      setText(b, { demo: "Demo", live: "Live", local: "Not live yet", connecting: "Connecting…", offline: "No internet", idle: "Ready" }[s]);
    }
    $(".tt-st").onclick = () => toast({ demo: "Demo: made-up tuk-tuks and students, only on this phone.", live: "Connected. Positions update by themselves.", local: "The live connection is not switched on yet, so phones cannot see each other. Tabs in this browser can.", connecting: "Connecting to the live service…", offline: "This phone has no internet connection.", idle: "Ready. It connects when you go on duty." }[$(".tt-st").dataset.s], 6000);

    // --- Movement: per tuk-tuk history, direction and smooth markers ----------------------
    const motion = new Map(); // id -> { from, to, t0, ms, hist }
    let distTo = null, distKey = "";
    const ref = () => S.wait || S.me;
    function refDistances() {
      const p = S.role === "driver" ? S.fix : ref();
      if (!p) { distTo = null; distKey = ""; return null; }
      const key = S.role + Math.round(p.x / 25) + "," + Math.round(p.z / 25);
      if (key !== distKey) { distKey = key; distTo = geo.distancesFrom(p.x, p.z); for (const m of motion.values()) m.hist = []; }
      return distTo;
    }
    function track(t, old) {
      const [x, z] = geo.toXZ(t.lat, t.lng), r = geo.nearestRoad(x, z, 25, true);
      t.x = r ? r.x : x; t.z = r ? r.z : z;
      const m = motion.get(t.id) || { hist: [] }, now = performance.now(), at = m.to ? where(m, now) : [t.x, t.z];
      // Glide to the new point over about the time between two pings; jump if it is far (first fix, or signal was lost).
      const far = Math.hypot(at[0] - t.x, at[1] - t.z) > 250;
      Object.assign(m, { from: far ? [t.x, t.z] : at, to: [t.x, t.z], t0: now, ms: old ? Math.max(300, Math.min(5500, t.rx - old.rx)) : 1 });
      // Time to arrive goes by its usual moving speed, so one slow turn or stop does not double it.
      if (t.speed > 1.5 && t.speed < 14) m.v = m.v ? m.v * 0.8 + t.speed * 0.2 : t.speed;
      motion.set(t.id, m);
      if (S.wait && t.to.includes(S.wait.id) && !map.userMoved()) both(t);
      const d = refDistances();
      if (d && S.role === "student") { m.hist.push({ t: t.rx, d: d(t.x, t.z) }); while (m.hist.length > 2 && t.rx - m.hist[0].t > 25e3) m.hist.shift(); }
    }
    const where = (m, now) => { const k = Math.min(1, (now - m.t0) / m.ms); return [m.from[0] + (m.to[0] - m.from[0]) * k, m.from[1] + (m.to[1] - m.from[1]) * k]; };
    function describe(t) {
      const d = refDistances(), m = motion.get(t.id);
      if (!d || !m) return { ...t, d: null, dir: null, min: null };
      if (!m.hist.length) m.hist.push({ t: t.rx, d: d(t.x, t.z) });
      const dist = m.hist[m.hist.length - 1].d, dir = dist < 25 ? "here" : TT.direction(m.hist, t, d);
      return { ...t, d: dist, dir, min: TT.etaMin(dist, m.v || 0) };
    }
    function shownTuks() {
      const all = [...sync.tuks.values()].map(describe);
      const list = S.filter === "seats" ? all.filter((t) => t.seats !== "full") : S.filter === "near" ? all.filter((t) => t.dir === "toward" || t.dir === "here") : all;
      // Soonest first; full ones and ones that have gone quiet go last, and the one coming for you is always on top.
      const now = Date.now(), rank = (t) => (S.wait && t.to.includes(S.wait.id) ? 0 : t.seats === "full" || now - t.rx > TT.FADE ? 2 : 1);
      return list.sort((a, b) => (a.d == null ? a.tag.localeCompare(b.tag) : rank(a) - rank(b) || TT.soonest(a) - TT.soonest(b) || a.d - b.d));
    }
    // Shows the student and the tuk-tuk coming for them together.
    function both(t) { const w = S.wait; map.focus({ x: (t.x + w.x) / 2, z: (t.z + w.z) / 2, dist: Math.max(550, Math.hypot(t.x - w.x, t.z - w.z) * 4.4) }); }

    // --- Asking the nearest tuk-tuk --------------------------------------------------------
    // The student's phone asks one tuk-tuk at a time, the soonest first, and moves to the next if there is no answer in 25 s.
    const ASK_MS = 25e3;
    const coming = () => { const now = Date.now(); let best = null; if (S.wait) for (const t of sync.tuks.values()) if (t.to.includes(S.wait.id) && now - t.rx < TT.DROP) { const d = describe(t); if (!best || d.min < best.min) best = d; } return best; };
    function askNearest() {
      const w = S.wait;
      if (!w) return;
      const now = Date.now(), yes = coming(), list = [...sync.tuks.values()].map((t) => ({ ...describe(t), age: (now - t.rx) / 1000 }));
      w.tried = w.tried || {};
      let next;
      if (yes) next = yes.id;
      else {
        const cur = list.find((t) => t.id === w.ask);
        if (cur && w.yes !== w.ask && cur.seats !== "full" && cur.age <= 30 && now - w.askAt < ASK_MS) return;
        if (w.ask && w.askAt) w.tried[w.ask] = now;
        w.yes = "";
        const t = TT.pickTuk(list, w.tried, now);
        next = t ? t.id : "";
      }
      if (S.demo && next && !yes) { const id = next, wid = w.id; setTimeout(() => { if (S.demo && S.wait && S.wait.id === wid) sim.come(id, wid, S.wait.x, S.wait.z); }, 2500); }
      if (next !== w.ask) { w.ask = next; w.askAt = now; saveWait(); sendWait(); } else w.askAt = now;
    }
    function goTo(list) { S.to = list; ping(true); paint(); }

    // --- Markers --------------------------------------------------------------------------
    const marks = new Map();
    function mark(id, cls, html, onTap) {
      let m = marks.get(id);
      if (!m) {
        m = { n: el(`<button class="tt-mk"><span class="arr"></span><span class="ball">${html}</span><span class="tag"></span></button>`), cls: "" };
        m.n.onclick = onTap || null;
        marksBox.append(m.n); marks.set(id, m);
      }
      if (m.cls !== cls) { m.cls = cls; m.n.className = "tt-mk " + cls; }
      m.used = true;
      return m;
    }
    let groups = [];
    function placeMarks() {
      const now = performance.now(), wall = Date.now();
      for (const m of marks.values()) m.used = false;
      const put = (m, x, z, heading) => {
        const p = map.project(x, z);
        m.n.style.display = p ? "" : "none";
        if (!p) return;
        m.n.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px)`;
        const car = m.cls.startsWith("tuk"), arr = m.n.children[car ? 1 : 0];
        if (car && heading == null) return;
        arr.style.display = heading == null ? "none" : "";
        if (heading == null) return;
        const a = (heading * Math.PI) / 180, q = map.project(x + Math.sin(a) * 12, z - Math.cos(a) * 12);
        if (q) arr.style.transform = `rotate(${Math.atan2(q[0] - p[0], -(q[1] - p[1]))}rad)${car ? " scale(var(--z,1))" : ""}`;
      };
      if (S.role === "student") {
        for (const t of visible) {
          const live = sync.tuks.get(t.id), mo = motion.get(t.id);
          if (!live || !mo) continue;
          const m = mark("t" + t.id, `tuk${S.wait && live.to.includes(S.wait.id) ? " mine" : ""} s-${live.seats}${wall - live.rx > TT.FADE ? " old" : ""}${S.sel === t.id ? " sel" : ""}`, TOP, () => select(t.id)), [x, z] = where(mo, now);
          setText(m.n.lastChild, `${S.sel === t.id ? live.tag + " · " : ""}${wall - live.rx > TT.FADE ? "No signal" : kmh(live.speed)}`);
          put(m, x, z, live.heading);
        }
        if (S.wait) { const m = mark("wait", "pin me car", ""); setText(m.n.children[1], String(S.wait.n)); setText(m.n.lastChild, "You are waiting"); put(m, S.wait.x, S.wait.z, null); } else if (S.me) { const m = mark("me", "me", ""); setText(m.n.lastChild, "You"); put(m, S.me.x, S.me.z, null); }
      } else {
        for (const g of groups) { const m = mark("g" + g.id, "pin" + (S.sel === g.id ? " sel" : ""), "", () => select(g.id)); setText(m.n.children[1], String(g.n)); setText(m.n.lastChild, g.place); put(m, g.x, g.z, null); }
        if (S.fix) { const m = mark("car", "tuk s-" + S.seats, TOP); setText(m.n.lastChild, "आप / You · " + kmh(S.fix.speed)); put(m, S.fix.x, S.fix.z, S.fix.heading); }
      }
      for (const [id, m] of marks) if (!m.used) { m.n.remove(); marks.delete(id); }
    }
    function select(id) {
      S.sel = id;
      const t = S.role === "student" ? sync.tuks.get(id) : groups.find((g) => g.id === id);
      if (t) map.focus({ x: t.x, z: t.z, dist: 500 });
      paint();
    }

    // --- Location ---------------------------------------------------------------------------
    // The app asks in its own words first and only then lets the phone show its question. If the answer was once "no", the phone will
    // not ask again and no page may open the settings, so the steps are shown here and the app carries on by itself when it is allowed.
    const ask = $(".tt-loc"), IOS = /iPhone|iPad|iPod/.test(navigator.userAgent), APP = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
    const geoState = async () => { try { return (await navigator.permissions.query({ name: "geolocation" })).state; } catch { return ""; } };
    const STEPS = IOS ? ["Open the iPhone Settings", "Privacy & Security, then Location Services", "Safari Websites: choose While Using the App"]
      : APP ? ["Press and hold the Pantnagar icon on your home screen", "Tap App info (ⓘ), then Permissions", "Location: choose Allow only while using the app"]
        : ["Tap the icon left of the web address", "Tap Permissions", "Switch Location on"];
    const card = (title, text, yes, extra = "") => new Promise((res) => {
      ask.innerHTML = `<div class="tt-card" role="dialog" aria-modal="true" aria-label="${title}">${PIN_ART}<h2>${title}</h2><p>${text}</p>${extra}<button class="tt-big" data-y>${yes}</button><button class="tt-link" data-n>${S.role === "driver" ? "अभी नहीं / Not now" : "Choose my place instead"}</button></div>`;
      ask.hidden = false;
      let perm = null;
      const end = (v) => { ask.hidden = true; ask.innerHTML = ""; document.removeEventListener("visibilitychange", look2); if (perm) perm.onchange = null; res(v); };
      const look2 = async () => { if (!document.hidden && extra && (await geoState()) === "granted") end(true); };
      document.addEventListener("visibilitychange", look2);
      if (extra && navigator.permissions) navigator.permissions.query({ name: "geolocation" }).then((p) => { perm = p; p.onchange = look2; }).catch(() => {});
      ask.querySelector("[data-y]").onclick = () => end(true); ask.querySelector("[data-n]").onclick = () => end(false); ask.querySelector("[data-y]").focus();
    });
    const OTHER = !IOS && APP ? '<p class="tt-note">No Location in that list? Open Chrome, then Settings, Site settings, Location, and allow this app there.</p>' : "";
    async function allowed() {
      if (S.demo || !navigator.geolocation) return true;
      const s = await geoState();
      if (s === "granted" || kept.get("geo-asked", 0)) return true;
      if (s === "denied") return true;
      const y = await card(S.role === "driver" ? "सवारी आपको देख सके / Let students see you" : "Find the nearest tuk-tuk", S.role === "driver" ? "ड्यूटी के समय ही आपकी जगह दिखती है। Your place is shown only while you are on duty." : "The app needs to know where you stand, only while you use the map. Your phone asks next: tap Allow.", S.role === "driver" ? "ठीक है / Continue" : "Use my location");
      if (y) kept.set("geo-asked", 1);
      return y;
    }
    // Called when the phone said no. True means: try again.
    async function blocked() {
      const s = await geoState();
      if (s && s !== "denied") return card("Switch on Location", "Location is off on this phone. Swipe down from the top of the screen, tap Location, then come back.", "Try again", " ");
      return card("Location is off for this app", "You said no to it once, so the phone will not ask again. Allow it here:", "I have allowed it", `<ol>${STEPS.map((t) => `<li>${t}</li>`).join("")}</ol>${OTHER}`);
    }
    async function locate() {
      if (!(await allowed())) throw new Error("");
      for (let i = 0; ; i++) {
        try { return await fix(); } catch (e) { if (!e.no || i > 2) throw e; if (!(await blocked())) throw new Error(""); }
      }
    }
    const GEO_MSG = { 1: "Location is still off. Choose your place instead.", 2: "Your phone could not find its location. Choose your place instead.", 3: "Finding your location took too long. Choose your place instead." };
    function fix() {
      return new Promise((res, rej) => {
        if (!navigator.geolocation) { rej(new Error("This browser cannot give a location. Choose your place instead.")); return; }
        // Ask the network (quick, rough) and GPS (slow indoors, exact) together. A good fix is used at once; after 4 s a fair one will do.
        let best = null, over = false, watch = null;
        const settle = (err) => {
          if (over || (!best && !err)) return;
          over = true; clearTimeout(t1); clearTimeout(t2); if (watch != null) navigator.geolocation.clearWatch(watch);
          if (!best) { rej(err); return; }
          const { latitude: la, longitude: lo, accuracy: acc } = best.coords;
          if (!geo.inside(la, lo)) { rej(new Error("You are outside Pantnagar. Choose a place on campus instead.")); return; }
          const [x, z] = geo.toXZ(la, lo);
          S.me = { x, z, acc };
          paint(); res(S.me);
        };
        const t1 = setTimeout(() => { if (best && best.coords.accuracy <= 150) settle(); }, 4000), t2 = setTimeout(() => settle(new Error(GEO_MSG[3])), 12000), from = Date.now();
        const got = (p) => { if (over) return; if (!best || p.coords.accuracy <= best.coords.accuracy) best = p; const a = best.coords.accuracy; if (a <= 50 || (a <= 150 && Date.now() - from > 4000)) settle(); };
        const fail = (e) => { if (e.code === 1) { best = null; settle(Object.assign(new Error(GEO_MSG[1]), { no: true })); } };
        watch = navigator.geolocation.watchPosition(got, fail, { enableHighAccuracy: true, timeout: 12000, maximumAge: 15000 });
        if (over) navigator.geolocation.clearWatch(watch);
        else navigator.geolocation.getCurrentPosition(got, fail, { enableHighAccuracy: false, timeout: 12000, maximumAge: 60000 });
      });
    }

    // --- Student: "I'm waiting here" ----------------------------------------------------------
    const WAIT_MS = TT.WAIT_MAX * 1000;
    function sendWait() {
      const w = S.wait;
      if (!w) return;
      const [lat, lng] = geo.toLL(w.x, w.z);
      sync.send(sync.CH_WAIT, "wait", { id: w.id, lat, lng, place: w.place, dest: w.dest, n: w.n, ask: w.ask || "", left: Math.max(1, Math.round((w.exp - Date.now()) / 1000)), ts: Date.now(), sim: S.demo }, S.demo);
      w.sent = Date.now();
    }
    // The pin goes on the nearest road, not the exact spot: enough for a driver, and it does not give away a room or a doorway.
    function startWait(x, z, name) {
      const r = geo.nearestRoad(x, z, 300, true) || { x, z }, old = S.wait;
      S.wait = { id: old ? old.id : TT.uid(), x: r.x, z: r.z, place: name || geo.placeName(x, z), dest: old ? old.dest : "", n: old ? old.n : 1, exp: old ? old.exp : Date.now() + WAIT_MS };
      if (S.demo) sim.come("");
      saveWait(); build(); channels(); sendWait(); askNearest();
      look(S.wait, 1100);
    }
    const saveWait = () => tab.set("wait", S.wait && !S.demo ? S.wait : null);
    function endWait(msg) {
      if (!S.wait) return;
      sync.send(sync.CH_WAIT, "cancel", { id: S.wait.id }, S.demo);
      const { x, z } = S.wait;
      if (S.demo) sim.come("");
      S.wait = null; S.me = S.me || { x, z };
      saveWait(); channels(); build();
      if (msg) toast(msg);
    }
    async function waitHere(btn) {
      btn.disabled = true; btn.textContent = "Finding you…";
      try {
        const p = await locate();
        if (p.acc > 250) throw new Error("Your location is only rough here. Choose your place instead.");
        startWait(p.x, p.z);
      } catch (e) { build(); pick("from", e.message); }
    }

    // --- Choosing a place (pickup or destination) ------------------------------------------------
    function pick(kind, note = "") {
      const box = $(".tt-pick"), from = kind === "from";
      box.innerHTML = `<header><h2>${from ? "Where are you waiting?" : "Where are you going?"}</h2><button class="tt-x" aria-label="Close">${X}</button></header><p class="tt-note" style="margin:0 0 6px"></p><input type="search" placeholder="Search a bhawan, college or place" autocomplete="off" aria-label="Search places">${from ? '<button class="tt-link" style="text-align:left">Tap on the map instead</button>' : ""}<ul></ul>`;
      box.querySelector("p").textContent = note; box.querySelector("p").hidden = !note;
      const ul = box.querySelector("ul"), input = box.querySelector("input"), done = () => { box.hidden = true; };
      const fill = () => {
        const q = input.value.trim().toLowerCase().replace(/bhavan/g, "bhawan"), pop = geo.popular;
        const list = q ? geo.places.filter((p) => p.name.toLowerCase().replace(/bhavan/g, "bhawan").includes(q) || pop.some((o) => o.name === p.name && o.label.toLowerCase().includes(q))) : [...pop, ...geo.places.filter((p) => !pop.some((o) => o.name === p.name))];
        ul.replaceChildren(...list.map((p) => { const li = el("<li><button></button></li>"); li.firstChild.textContent = p.name; li.firstChild.onclick = () => { done(); if (from) { startWait(p.x, p.z, p.name); } else setDest(p.label || p.name); }; return li; }));
        if (!list.length) ul.append(el(`<li class="tt-note">No place with that name.${from ? " Tap on the map instead." : ""}</li>`));
      };
      input.oninput = fill; fill();
      box.querySelector("header button").onclick = done;
      if (from) box.querySelector(".tt-link").onclick = () => { done(); root.classList.add("tapping"); $(".tt-tip").hidden = false; };
      box.hidden = false;
    }
    const stopTapping = () => { root.classList.remove("tapping"); $(".tt-tip").hidden = true; };
    $(".tt-tip button").onclick = stopTapping;
    map.onTap((x, z) => { if (S.open && root.classList.contains("tapping")) { stopTapping(); startWait(x, z); } });
    function setDest(d) { if (!S.wait) return; S.wait.dest = d; saveWait(); sendWait(); build(); }

    // --- Driver ------------------------------------------------------------------------------------
    let watchId = null, lock = null, lastSent = null, simDrive = null, trail = null;
    const carId = kept.get("id") || TT.uid();
    kept.set("id", carId);
    async function keepAwake(on) {
      if (!on) { if (lock) lock.release().catch(() => {}); lock = null; return; }
      if (!("wakeLock" in navigator) || document.hidden || (lock && !lock.released)) return;
      try { lock = await navigator.wakeLock.request("screen"); if (!S.duty) keepAwake(false); } catch { lock = null; }
    }
    function onFix(la, lo, speed, heading, acc) {
      if (!geo.inside(la, lo)) { S.gpsMsg = "पंतनगर से बाहर / Outside Pantnagar"; S.fix = null; paint(); return; }
      if (acc > 150 && S.fix && Date.now() - S.fix.t < 20e3) return; // a rough fix right after a good one
      const [x, z] = geo.toXZ(la, lo), now = Date.now(), first = !S.fix;
      // Phones give no heading at low speed: take it from the last point at least 8 m back, and keep it while standing still.
      let h = S.fix ? S.fix.heading : null, v = speed;
      if (!trail) trail = { x, z, t: now };
      const step = Math.hypot(x - trail.x, z - trail.z);
      if (v == null) v = step >= 8 ? step / Math.max(1, (now - trail.t) / 1000) : S.fix && now - trail.t < 6000 ? S.fix.speed : 0;
      if (step >= 8) { h = geo.headingOf(trail.x, trail.z, x, z); trail = { x, z, t: now }; }
      if (heading != null && !Number.isNaN(heading) && v > 1.5) h = heading;
      S.fix = { x, z, lat: la, lng: lo, speed: Math.min(25, v || 0), heading: h, t: now, acc };
      S.gpsMsg = "";
      if (first) look(S.fix, 1200); else if (!map.userMoved()) map.focus({ x, z });
      ping(first);
      paint();
    }
    /* Each broadcast is billed once for sending and once per phone that receives it, so a tuk-tuk only speaks when it has
       something to say: every 5 s while moving, every 12 s while parked (inside the 30 s fade), and at once for a seat change. */
    function ping(force) {
      if (!S.duty || !S.fix) return;
      const f = S.fix, now = Date.now(), l = lastSent;
      if (now - f.t > 60e3) return;
      if (now - f.t > 8e3) f.speed = 0; // many phones report nothing at all while standing still
      if (!force && l) { const age = now - l.t; if (age < 4900 || (age < 11900 && Math.hypot(f.x - l.x, f.z - l.z) < 8 && !(l.v > 1.5 && f.speed < 0.8))) return; }
      lastSent = { t: now, x: f.x, z: f.z, v: f.speed };
      sync.send(sync.CH_TUK, "ping", { id: carId, tag: S.tag, name: S.name, lat: +f.lat.toFixed(6), lng: +f.lng.toFixed(6), heading: f.heading == null ? null : Math.round(f.heading), speed: +f.speed.toFixed(1), seats: S.seats, to: S.to, ts: now, sim: S.demo }, S.demo);
    }
    function duty(on) {
      if (on) {
        const f = inner.querySelector("form"), tag = f.tag.value.trim().toUpperCase().replace(/\s+/g, " ").slice(0, 14);
        if (!tag) { toast("ऑटो नंबर लिखें / Enter your auto number"); f.tag.focus(); return; }
        S.tag = tag; S.name = f.name.value.trim().slice(0, 24);
        kept.set("tag", S.tag); kept.set("name", S.name);
        if (!S.demo && !navigator.geolocation) { toast("इस फ़ोन में GPS नहीं / This browser has no GPS"); return; }
        S.duty = true; S.to = []; S.fix = null; S.gpsMsg = ""; trail = lastSent = null;
        channels();
        if (S.demo) simDrive = sim.driver();
        else {
          // A rough first position, so the driver shows up before GPS has found the sky.
          navigator.geolocation.getCurrentPosition((p) => { if (S.duty && !S.demo && !S.fix && p.coords.accuracy <= 150) onFix(p.coords.latitude, p.coords.longitude, null, null, p.coords.accuracy); }, () => {}, { enableHighAccuracy: false, timeout: 12000, maximumAge: 30000 });
          watchId = navigator.geolocation.watchPosition((p) => onFix(p.coords.latitude, p.coords.longitude, p.coords.speed, p.coords.heading, p.coords.accuracy), (e) => { if (e.code === 1 && !S.asking) { S.asking = true; blocked().then((y) => { S.asking = false; if (!S.duty) return; duty(false); if (y) duty(true); }); } S.gpsMsg = e.code === 1 ? "लोकेशन बंद है / Location is off" : "GPS खोज रहे हैं… / Looking for GPS…"; paint(); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 20000 });
        }
        keepAwake(true);
      } else {
        if (watchId != null) navigator.geolocation.clearWatch(watchId);
        watchId = simDrive = null;
        sync.send(sync.CH_TUK, "off", { id: carId }, S.demo);
        S.duty = false; S.to = []; S.fix = null;
        channels(); keepAwake(false);
      }
      build();
    }

    // --- Panels ---------------------------------------------------------------------------------------
    // Rows are updated in place, never rebuilt, so a tap is not lost when a new position arrives mid-press.
    function rows(ul, items, make, update) {
      const have = new Map([...ul.children].map((li) => [li.dataset.id, li]));
      items.forEach((it, i) => {
        let li = have.get(it.id);
        if (!li) { li = make(it); li.dataset.id = it.id; }
        have.delete(it.id);
        update(li, it);
        if (ul.children[i] !== li) ul.insertBefore(li, ul.children[i] || null);
      });
      for (const li of have.values()) li.remove();
    }
    const row = (it) => { const li = el('<li><button><span class="dot"></span><span><b></b><small></small></span><span class="r"><span></span><small></small></span></button></li>'); li.firstChild.onclick = () => select(it.id); return li; };
    const parts = (li) => { const [dot, mid, r] = li.firstChild.children; return { dot, title: mid.children[0], sub: mid.children[1], r1: r.children[0], r2: r.children[1] }; };

    function build() {
      root.dataset.role = S.role;
      setText($(".tt-bar b"), S.role === "driver" ? "टुक-टुक ड्राइवर" : "Tuk-tuk");
      $(".tt-pills").hidden = S.role !== "student";
      const sw = $(".tt-swap");
      if (sw) { sw.hidden = S.duty; setText(sw, map.kind === "twin" ? "Light map" : "3D map"); sw.href = (map.kind === "twin" ? "tuktuk/#" : "../#") + S.role; }
      if (onClose) root.querySelector(".tt-bar .tt-x").hidden = S.duty;
      showStatus();
      inner.scrollTop = 0;
      const foot = `<p class="tt-note tt-more"><button data-a="demo">${S.demo ? "Stop the demo" : "Try the demo"}</button> &nbsp;·&nbsp; <button data-a="role">${S.role === "student" ? "ड्राइवर? / Driver?" : "Student?"}</button>${web && S.role === "driver" && !signedIn() ? ' &nbsp;·&nbsp; <a class="tt-link" href="../app/#driver">लॉग इन / Log in</a>' : ""}</p>`;
      if (S.role === "student") {
        inner.innerHTML = (S.wait
          ? `<div class="tt-wait"><div class="row"><h2></h2><time></time></div><div class="tt-eta" role="status"><span><b></b><small></small></span><strong></strong></div><div class="tt-more"><div class="tt-h">Going to</div><div class="tt-chips" data-g="dest"></div><div class="tt-h">How many of you?</div><div class="tt-chips tt-num" data-g="n"></div></div><div class="tt-act"><button data-a="move">Change place</button><button class="stop" data-a="cancel">Cancel</button></div></div>`
          : `<button class="tt-big" data-a="wait">I'm waiting here</button>`) + `<ul class="tt-list" aria-label="Tuk-tuks"></ul><p class="tt-note" data-n></p>${foot}`;
        if (S.wait) {
          const w = S.wait, labels = geo.popular.map((p) => p.label), chip = (t, on, fn) => { const b = document.createElement("button"); b.textContent = t; b.setAttribute("aria-pressed", on); b.onclick = fn; return b; };
          inner.querySelector("h2").textContent = "Waiting at " + w.place;
          if (w.dest && !labels.includes(w.dest)) labels.unshift(w.dest);
          inner.querySelector("[data-g=dest]").append(...labels.map((l) => chip(l, w.dest === l, () => setDest(w.dest === l ? "" : l))), chip("Other…", false, () => pick("dest")));
          inner.querySelector("[data-g=n]").append(...[1, 2, 3, 4].map((n) => chip(String(n), w.n === n, () => { w.n = n; saveWait(); sendWait(); build(); })));
        }
      } else if (S.duty) {
        inner.innerHTML = `<p class="tt-gps"><span></span><span></span></p><div class="tt-ask" hidden><p></p><h3></h3><button></button></div><div class="tt-seats">${Object.entries(SEATS).map(([k, [en, hi]]) => `<button class="s-${k}" data-s="${k}" aria-pressed="${S.seats === k}">${hi}<small>${en}</small></button>`).join("")}</div>
          <div class="tt-more"><div class="tt-h"></div><ul class="tt-list" aria-label="Waiting students"></ul></div><button class="tt-big off" data-a="off">ड्यूटी बंद करें <small>Go OFF DUTY</small></button>`;
      } else {
        inner.innerHTML = `<form class="tt-form" onsubmit="return false"><label>ऑटो नंबर / Auto number<input name="tag" maxlength="14" autocomplete="off" autocapitalize="characters" placeholder="UK06 TA 1234"></label><label>नाम / Name<input name="name" maxlength="24" autocomplete="off"></label><button type="button" class="tt-big" data-a="on">ड्यूटी चालू करें <small>Go ON DUTY</small></button></form>
          <p class="tt-note">ड्यूटी चालू रहने पर छात्र आपका नाम, ऑटो नंबर और जगह देखेंगे। यह पेज खुला रखें।<br>While on duty, students see your name, auto number and position. Keep this page open.</p>${foot}`;
        const f = inner.querySelector("form");
        f.tag.value = S.autoTag || kept.get("tag") || ""; f.name.value = kept.get("name") || "";
      }
      paint();
    }
    inner.addEventListener("click", (e) => {
      const b = e.target.closest("[data-a],[data-s]");
      if (!b) return;
      if (b.dataset.s) { S.seats = b.dataset.s; kept.set("seats", S.seats); for (const o of inner.querySelectorAll("[data-s]")) o.setAttribute("aria-pressed", o === b); ping(true); buzz(40); return; }
      ({ wait: () => waitHere(b), move: () => pick("from"), cancel: () => endWait(), on: () => allowed().then((y) => { if (y) duty(true); }), off: () => duty(false), demo: () => demo(!S.demo), role: () => { location.hash = S.role === "student" ? "#driver" : "#student"; }, locate: () => locate().then((p) => map.focus({ ...p, dist: 1100 })).catch((x) => toast(x.message)) })[b.dataset.a]();
    });
    $(".tt-grab").onclick = () => { sheet.classList.toggle("peek"); layout(); };
    $(".tt-pills").onclick = (e) => {
      const f = e.target.dataset.f;
      if (!f) return;
      S.filter = f; paint();
      if (f === "near" && !ref()) locate().catch((x) => { S.filter = "all"; paint(); if (x.message) toast(x.message); else pick("from"); });
    };
    $(".tt-aim").onclick = () => {
      const p = S.role === "driver" ? S.fix : S.wait;
      if (p) map.focus({ x: p.x, z: p.z, dist: 900 });
      else if (S.role === "driver") toast("पहले ड्यूटी चालू करें / Go on duty first");
      else locate().then((q) => map.focus({ ...q, dist: 1100 })).catch((x) => { if (x.message) toast(x.message); else pick("from"); });
    };
    if (onClose) root.querySelector(".tt-bar .tt-x").onclick = () => close();

    // --- Painting -----------------------------------------------------------------------------------------
    let visible = [], queued = false, alerted = "", openedAt = 0; // a parked tuk-tuk speaks every 12 s, so wait that long before saying there is none
    const paint = () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; if (S.open) paintNow(); }); } };
    function paintNow() {
      for (const b of root.querySelectorAll("[data-f]")) b.setAttribute("aria-pressed", b.dataset.f === S.filter);
      if (S.role === "student") {
        visible = shownTuks();
        const DIR = { toward: "Coming to you", away: "Going away", stopped: "Not moving", here: "Here now" }, now = Date.now();
        rows(inner.querySelector(".tt-list"), visible.slice(0, 12), row, (li, t) => {
          const p = parts(li), age = Math.round((now - t.rx) / 1000);
          p.dot.className = "dot s-" + t.seats;
          setText(p.title, t.tag + (t.name ? " · " + t.name : ""));
          p.sub.className = (t.dir === "toward" || t.dir === "here") && age <= 30 ? "toward" : "";
          const first = t === visible[0] && t.d != null && t.seats !== "full" && age <= 30 && !(S.wait && t.to.includes(S.wait.id));
          setText(p.sub, age > 30 ? `Last seen ${age} s ago` : t.d == null ? "Near " + geo.placeName(t.x, t.z).replace(/^Campus road$/, "the campus roads") : `${first ? "Nearest · " : ""}${t.dir === "here" ? DIR.here : metres(t.d) + " · " + (t.speed < 0.8 ? "Not moving" : kmh(t.speed) + (t.dir === "stopped" ? "" : " · " + DIR[t.dir].toLowerCase()))}`);
          setText(p.r1, t.d == null || age > 30 ? "" : t.dir === "here" ? "Now" : t.min + " min");
          setText(p.r2, SEATS[t.seats][0]);
        });
        const note = inner.querySelector("[data-n]"), some = sync.tuks.size;
        const html = !some ? (now - openedAt < 13e3 && !S.demo ? "Looking for tuk-tuks…" : "No tuk-tuk is on duty right now.") : !visible.length ? "No tuk-tuk matches this filter." : !ref() ? '<button data-a="locate">Show distance and time from me</button>' : "";
        if (note.dataset.h !== html) { note.dataset.h = html; note.innerHTML = html; note.hidden = !html; }
        if (S.wait) {
          const left = Math.max(0, Math.round((S.wait.exp - now) / 1000));
          setText(inner.querySelector("time"), `${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`);
          const yes = coming(), t = yes || (S.wait.ask && sync.tuks.has(S.wait.ask) ? describe(sync.tuks.get(S.wait.ask)) : null), box = inner.querySelector(".tt-eta"), here = yes && yes.d != null && yes.d < 60;
          const to = S.wait.dest && geo.places.find((p) => p.name === S.wait.dest || (geo.popular.find((o) => o.label === S.wait.dest) || {}).name === p.name), d = refDistances();
          const ride = to && d && t && t.min != null ? t.min + TT.etaMin(d(to.x, to.z), 0) : 0;
          box.classList.toggle("yes", !!yes);
          setText(box.querySelector("b"), here ? `${yes.tag} is here` : yes ? `${yes.tag} is coming` : t ? `Asking the nearest: ${t.tag}` : "No free tuk-tuk right now");
          setText(box.querySelector("small"), !t ? "Your pin stays up. The next one to come on duty is asked." : [here ? "" : t.d == null ? "" : metres(t.d), here ? "" : kmh(t.speed), ride ? `${S.wait.dest} in about ${ride} min` : ""].filter(Boolean).join(" · "));
          setText(box.querySelector("strong"), !t || t.min == null ? "" : here ? "Now" : t.min + " min");
          setText(inner.querySelector("[data-a=cancel]"), here ? "I got in" : "Cancel");
          if (yes && S.wait.yes !== yes.id) { S.wait.yes = yes.id; buzz([200, 100, 200]); both(yes); }
          const near = yes && yes.d < 350 ? yes : null;
          if (near && alerted !== near.id) { alerted = near.id; buzz([200, 100, 200]); }
        }
      } else {
        const d = refDistances();
        groups = geo.cluster([...sync.waits.values()].map((w) => { const [x, z] = geo.toXZ(w.lat, w.lng); return { ...w, x, z }; })).map((g) => ({ ...g, d: d ? d(g.x, g.z) : null, dests: [...new Set(g.items.map((i) => i.dest).filter(Boolean))] })).sort((a, b) => (a.d == null ? 0 : a.d - b.d));
        if (S.duty) {
          const [a, b] = inner.querySelector(".tt-gps").children, stale = S.fix && Date.now() - S.fix.t > 45e3;
          const msg = S.gpsMsg || (!S.fix ? "GPS खोज रहे हैं… / Looking for GPS…" : stale ? "GPS रुका है / GPS has stopped" : "");
          a.parentNode.classList.toggle("bad", !!msg);
          setText(a, msg || (S.demo ? "डेमो / Demo" : S.net === "live" ? "छात्रों को दिख रहे हैं / Visible to students" : S.net === "offline" ? "इंटरनेट नहीं / No internet" : S.net === "local" ? "लाइव चालू नहीं / Not live yet" : "जुड़ रहे हैं… / Connecting…"));
          setText(b, S.tag);
          const ask = inner.querySelector(".tt-ask"), mine = groups.find((g) => g.items.some((w) => S.to.includes(w.id))), want = S.seats === "full" ? null : groups.find((g) => g.items.some((w) => w.ask === carId)), g = mine || want;
          ask.hidden = !g;
          if (g) {
            ask.classList.toggle("go", !!mine);
            setText(ask.querySelector("p"), mine ? "आप यहाँ जा रहे हैं / You are going to" : "सबसे पास आप हैं / You are the nearest");
            setText(ask.querySelector("h3"), `${g.place} · ${g.n} छात्र${g.d == null ? "" : " · " + metres(g.d)}`);
            const btn = ask.querySelector("button"), label = mine ? "नहीं जा सकता / Can't go" : "मैं आ रहा हूँ<small>I'm coming</small>";
            if (btn.dataset.h !== label) { btn.dataset.h = label; btn.innerHTML = label; }
            btn.onclick = () => goTo(mine ? [] : g.items.map((w) => w.id));
          }
          setText(inner.querySelector(".tt-h"), groups.length ? `इंतज़ार में छात्र / Waiting students: ${groups.reduce((n, g) => n + g.n, 0)}` : "अभी कोई इंतज़ार में नहीं / No one is waiting now");
          rows(inner.querySelector(".tt-list"), groups, row, (li, g) => {
            const p = parts(li);
            p.dot.className = "dot"; p.dot.style.background = "#6a3d9a";
            setText(p.title, g.place); setText(p.sub, g.dests.length ? "→ " + g.dests.join(", ") : "→ ?");
            setText(p.r1, g.n + " छात्र"); setText(p.r2, g.d == null ? "" : metres(g.d));
          });
        }
      }
      layout();
    }
    let sheetH = -1;
    function layout() {
      const h = sheet.offsetHeight;
      if (h === sheetH) return;
      sheetH = h;
      const wide = innerWidth > 700;
      map.setPadding(wide ? 0 : $(".tt-top").offsetHeight + 10, wide ? 0 : h + 10);
      $(".tt-aim").style.bottom = `calc(${wide ? 24 : h + 22}px + env(safe-area-inset-bottom,0px))`;
      if (S.role === "driver" && S.fix && !map.userMoved()) map.focus({ x: S.fix.x, z: S.fix.z });
      $(".tt-osm").style.bottom = `calc(${h + 14}px + env(safe-area-inset-bottom,0px))`;
    }
    addEventListener("resize", () => { sheetH = -1; if (S.open) layout(); });

    // --- Clock, visibility, lifecycle ------------------------------------------------------------------------
    setInterval(() => {
      if (!S.open && !S.wait) return;
      if (S.wait) { if (Date.now() >= S.wait.exp) endWait("Your 10 minutes are up. Tap “I'm waiting here” again if you still need a ride."); else if (Date.now() - S.wait.sent > 30e3) sendWait(); }
      askNearest();
      if (S.to.length) { const left = S.to.filter((id) => sync.waits.has(id)); if (left.length !== S.to.length) goTo(left); }
      if (S.duty) { if (simDrive) { const f = simDrive(); onFix(f.lat, f.lng, f.speed, f.heading, 5); } else ping(false); }
      paint();
    }, 1000);
    let hiddenLong = false, hideT = 0, hidAt = 0;
    document.addEventListener("visibilitychange", () => {
      clearTimeout(hideT);
      if (document.hidden) { hidAt = Date.now(); hideT = setTimeout(() => { hiddenLong = true; channels(); }, 60e3); return; } // frees a connection for someone else
      if (hiddenLong) { hiddenLong = false; channels(); }
      if (S.duty) { keepAwake(true); ping(true); if (Date.now() - hidAt > 30e3) toast("पेज बंद था, लोकेशन रुक गई थी। इसे खुला रखें। / Your location paused while this page was away. Keep it open.", 7000); }
    });
    addEventListener("pagehide", () => { if (S.duty) sync.send(sync.CH_TUK, "off", { id: carId }, S.demo); });
    addEventListener("pageshow", (e) => { if (e.persisted && S.duty) { lastSent = null; ping(true); } });
    (function loop() { if (S.open) { if (!map.isShown()) close(); else placeMarks(); } requestAnimationFrame(loop); })();

    function demo(on) {
      if (S.wait) endWait();
      if (S.duty) duty(false);
      S.demo = on;
      S.sel = "";
      sim.ask = on && S.role === "driver" ? carId : ""; sim.come("");
      if (on) { sim.start(); look({ x: -330, z: -250 }, 2300); } else sim.stop();
      build();
    }
    function open(role, opt = {}) {
      const change = role !== S.role;
      if (change && S.duty) duty(false);
      if (change && S.wait) endWait();
      if (opt.auto) S.autoTag = opt.auto.toUpperCase().slice(0, 14);
      root.hidden = false; S.open = true; openedAt = Date.now(); S.role = role; S.sel = ""; distKey = "";
      stopTapping(); $(".tt-pick").hidden = true;
      kept.set("role", role);
      S.seats = kept.get("seats") || "empty";
      if (role === "driver") sync.own(carId);
      map.setActive(true);
      if (role === "student" && !S.wait) { const w = tab.get("wait"); if (w && w.exp > Date.now()) S.wait = { ...w, sent: 0 }; }
      history.replaceState(null, "", "#" + role + (opt.demo ? "?demo" : ""));
      build(); channels();
      if (S.wait) sendWait();
      const p = S.wait || S.me;
      sheetH = -1;
      look(p || { x: -330, z: -250 }, p ? 1100 : 2300);
      if (opt.demo && !S.demo) demo(true);
      // Where location is already allowed, use it straight away; never ask before the person taps something.
      if (role === "student" && !p && navigator.permissions) navigator.permissions.query({ name: "geolocation" }).then((s) => { if (s.state === "granted") locate().then((q) => { if (!S.wait) map.focus({ ...q, dist: 1300 }); }).catch(() => {}); }).catch(() => {});
      if (map.kind === "twin" && web) checkSpeed();
    }
    function close() {
      if (S.duty) duty(false);
      if (S.demo) demo(false);
      S.open = false; root.hidden = true;
      map.setActive(false); channels();
      history.replaceState(null, "", location.pathname + location.search);
      if (onClose) onClose();
    }
    // A phone that draws the 3D map below about 10 frames a second is offered the light one.
    let checked = false;
    function checkSpeed() {
      if (checked) return;
      checked = true;
      setTimeout(() => { let n = 0; const t = performance.now(); (function f() { n++; if (performance.now() - t < 2500) requestAnimationFrame(f); else if (n < 25 && S.open && !document.hidden) toast(`The 3D map is slow on this phone. <a href="tuktuk/#${S.role}">Use the light map</a>`, 9000); })(); }, 3000);
    }
    return { open, close, S, sync, sim, map };
  };
})();
