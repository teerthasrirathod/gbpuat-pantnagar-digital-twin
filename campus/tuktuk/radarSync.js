/* Tuk-tuk radar: live sync. Two routes, used together:
     1. Supabase Realtime Broadcast (public channels tuktuk:live and students:waiting; nothing is stored in a database),
        when a project URL and publishable key are configured;
     2. BroadcastChannel, which links tabs of the same browser and needs no key.
   Everything received is treated as untrusted: anyone who opens the page can send on these channels. */
(() => {
  "use strict";
  const TT = (window.TukTuk = window.TukTuk || {});
  const CH_TUK = "tuktuk:live", CH_WAIT = "students:waiting";
  const FADE = 30e3, DROP = 90e3, WAIT_MAX = 600, MAX_ITEMS = 300;
  TT.FADE = FADE; TT.DROP = DROP; TT.WAIT_MAX = WAIT_MAX;

  const text = (v, max) => (typeof v === "string" || typeof v === "number" ? String(v) : "").replace(/[\u0000-\u001f\u007f<>]/g, "").trim().slice(0, max);
  const num = (v, lo, hi, dflt) => (typeof v === "number" && Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : dflt);
  const okId = (v) => typeof v === "string" && /^[\w-]{3,40}$/.test(v);
  TT.uid = () => { const a = crypto.getRandomValues(new Uint8Array(9)); return Array.from(a, (b) => b.toString(36).padStart(2, "0")).join(""); };

  TT.cleanPing = (p, inside) => (p && okId(p.id) && typeof p.lat === "number" && typeof p.lng === "number" && inside(p.lat, p.lng)
    ? { id: p.id, tag: text(p.tag, 14) || "Tuk-tuk", name: text(p.name, 24), lat: p.lat, lng: p.lng, heading: typeof p.heading === "number" ? (num(p.heading, -360, 720, 0) + 360) % 360 : null, speed: num(p.speed, 0, 25, 0), seats: ["empty", "few", "full"].includes(p.seats) ? p.seats : "empty", to: ids(p.to), ts: num(p.ts, 0, 1e14, 0), sim: p.sim === true }
    : null);
  TT.cleanWait = (p, inside) => (p && okId(p.id) && typeof p.lat === "number" && typeof p.lng === "number" && inside(p.lat, p.lng)
    ? { id: p.id, lat: p.lat, lng: p.lng, place: text(p.place, 60) || "Campus road", dest: text(p.dest, 60), n: Math.round(num(p.n, 1, 4, 1)), ask: okId(p.ask) ? p.ask : "", left: num(p.left, 1, WAIT_MAX, WAIT_MAX), ts: num(p.ts, 0, 1e14, 0), sim: p.sim === true }
    : null);

  // A ping's `to` lists the waiting students this driver has said yes to; a wait's `ask` is the tuk-tuk that student's phone is asking.
  const ids = (v) => (Array.isArray(v) ? v.filter(okId).slice(0, 8) : []);

  // A key that must never be in a web page: Supabase service_role and secret keys can read and change everything.
  TT.isSecretKey = (key) => {
    if (/^sb_secret_/.test(key)) return true;
    try { return JSON.parse(atob(key.split(".")[1].replace(/-/g, "+").replace(/_/g, "/"))).role === "service_role"; } catch { return false; }
  };
  TT.loadConfig = async (url) => {
    const pick = (c) => {
      const u = String((c && (c.supabaseUrl || c.VITE_SUPABASE_URL)) || "").trim().replace(/\/+$/, ""), k = String((c && (c.supabaseAnonKey || c.VITE_SUPABASE_ANON_KEY)) || "").trim();
      if (!u || !k) return null;
      if (TT.isSecretKey(k)) { console.warn("Tuk-tuk radar: this is a secret Supabase key. Use the publishable (anon) key."); return null; }
      return /^https?:\/\/[^/]+$/.test(u) ? { url: u, key: k } : null;
    };
    const own = pick(window.TUKTUK_CONFIG);
    if (own || !/^http/.test(location.protocol)) return own;
    try { const r = await fetch(url, { cache: "no-cache" }); return r.ok ? pick(await r.json()) : null; } catch { return null; }
  };

  /* createSync({ inside, onChange, onStatus, onHello })
       tuks, waits      Map of live items, each with `rx` = when this device last heard of it (device clocks differ, so `ts` is only
                        used to put one sender's messages in order)
       join(ch, on)     subscribe or leave a channel
       send(ch, ev, payload, localOnly) */
  TT.createSync = ({ inside, onChange = () => {}, onStatus = () => {}, onHello = () => {} }) => {
    const tuks = new Map(), waits = new Map(), mine = new Set();
    const want = new Map(), chans = new Map(); // want: channel -> what to do each time it (re)connects
    let client = null, cfg = null;
    const bc = "BroadcastChannel" in window ? new BroadcastChannel("pantnagar-tuktuk-v1") : null;

    function receive(ev, p) {
      if (!p || typeof p !== "object") return;
      if (ev === "hello") { onHello(); return; }
      if (ev === "off" || ev === "cancel") { const m = ev === "off" ? tuks : waits; if (okId(p.id) && m.delete(p.id)) onChange(ev, p.id); return; }
      const wait = ev === "wait";
      if (!wait && ev !== "ping") return;
      const c = wait ? TT.cleanWait(p, inside) : TT.cleanPing(p, inside), m = wait ? waits : tuks;
      if (!c || mine.has(c.id)) return;
      const old = m.get(c.id);
      if (old ? c.ts < old.ts : m.size >= MAX_ITEMS) return;
      c.rx = Date.now();
      if (wait) c.exp = c.rx + c.left * 1000;
      m.set(c.id, c);
      onChange(ev, c.id, c, old);
    }
    if (bc) bc.onmessage = (e) => { const d = e.data; if (d && want.has(d.ch)) receive(d.ev, d.p); };

    const EVENTS = { [CH_TUK]: ["ping", "off"], [CH_WAIT]: ["wait", "cancel", "hello"] };
    const status = () => {
      if (!cfg) return onStatus("local");
      const st = [...want.keys()].map((ch) => chans.get(ch) && chans.get(ch).ok);
      onStatus(!navigator.onLine ? "offline" : st.length && st.every(Boolean) ? "live" : st.length ? "connecting" : "idle");
    };
    function open(ch) {
      if (!client || chans.has(ch)) return;
      const c = client.channel(ch, { config: { broadcast: { self: false, ack: false } } }), rec = { c, ok: false };
      chans.set(ch, rec);
      for (const ev of EVENTS[ch]) c.on("broadcast", { event: ev }, (m) => receive(ev, m.payload));
      c.subscribe((s) => {
        if (chans.get(ch) !== rec) return;
        rec.ok = s === "SUBSCRIBED";
        if (rec.ok && want.get(ch)) want.get(ch)();
        status();
        // The client retries errors and time-outs by itself; a channel the server closed has to be opened again.
        if (s === "CLOSED") { chans.delete(ch); setTimeout(() => { if (want.has(ch)) open(ch); }, 3000); }
      });
    }
    function close(ch) {
      const rec = chans.get(ch);
      if (!rec) return;
      chans.delete(ch);
      client.removeChannel(rec.c);
    }
    function send(ch, ev, p, localOnly) {
      if (bc) bc.postMessage({ ch, ev, p });
      const rec = chans.get(ch);
      if (!localOnly && !p.sim && rec && rec.ok) { rec.c.send({ type: "broadcast", event: ev, payload: p }); return true; }
      return false;
    }
    const sweep = setInterval(() => {
      const now = Date.now();
      for (const [id, t] of tuks) if (now - t.rx > DROP) { tuks.delete(id); onChange("off", id); }
      for (const [id, w] of waits) if (now > w.exp) { waits.delete(id); onChange("cancel", id); }
    }, 1000);
    addEventListener("online", status); addEventListener("offline", status);

    return {
      tuks, waits, receive, send, CH_TUK, CH_WAIT,
      own(id) { mine.add(id); tuks.delete(id); waits.delete(id); },
      configure(c) {
        cfg = c && window.TukTukRealtime ? c : null;
        if (cfg) {
          client = new window.TukTukRealtime.RealtimeClient(cfg.url.replace(/^http/, "ws") + "/realtime/v1", { params: { apikey: cfg.key } });
          for (const ch of want.keys()) open(ch);
        }
        status();
      },
      join(ch, on, onJoin) {
if (on && !want.has(ch)) { want.set(ch, onJoin); open(ch); if (onJoin) onJoin(); } else if (!on && want.has(ch)) { want.delete(ch); close(ch); }
        status();
      },
      isLive: (ch) => !!(chans.get(ch) && chans.get(ch).ok),
      configured: () => !!cfg,
      clear() { tuks.clear(); waits.clear(); },
      destroy() { clearInterval(sweep); for (const ch of [...want.keys()]) { want.delete(ch); close(ch); } if (client) client.disconnect(); if (bc) bc.close(); },
    };
  };
})();
