/* Lets the app open without internet. Only the app's own files and the shared campus map are kept; the tuk-tuk page
   always comes from the network, because an old copy of a live map would be misleading. */
const VERSION = "6a8118fd7dc1";
const FILES = ["./", "manifest.json", "anek.woff2", "inter.woff2", "logo-poster-192.png", "sun.webp", "bark-semal.webp", "bark-poplar.webp", "bark-jarul.webp", "ringal.webp", "field.webp", "dawn.webp", "dawn-cut.webp", "day.webp", "club.jpg", "campus.jpg", "town.json", "../tuktuk/campus-core.js", "../tuktuk/campus-blocks.js"];
self.addEventListener("install", (e) => e.waitUntil(caches.open("campus-app-" + VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("campus-app-") && k !== "campus-app-" + VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  url.hash = ""; url.search = "";
  if (!FILES.some((f) => new URL(f, self.registration.scope).href === url.href)) return;
  // Network first, so an update shows at once; the saved copy when there is no connection or it is too slow.
  const net = fetch(url.href, { cache: "no-cache" }).then(async (r) => { if (!r.ok) return r; const res = new Response(await r.blob(), { headers: r.headers }); await (await caches.open("campus-app-" + VERSION)).put(url.href, res.clone()); return res; });
  e.waitUntil(net.catch(() => {}));
  e.respondWith(Promise.race([net.catch(() => null), new Promise((ok) => setTimeout(ok, 3000))]).then(async (r) => r || (await caches.match(url.href)) || net));
});
// Notifications (supabase/functions/push). The address inside is only ever a screen of this app.
const screen = (u) => (typeof u === "string" && /^#[\w/.-]{1,90}$/.test(u) ? u : "#home");
// A message's address ends in nine letters that only this phone was given: sending them back says "it has arrived".
const parts = (u) => { const m = /^(#(?:chats)\/[\w.-]+)\/([0-9a-f]{9})$/.exec(screen(u)); return m ? { go: m[1], tick: m[2] } : { go: screen(u), tick: "" }; };
const arrived = async (t) => { try { const c = await (await fetch("../tuktuk/config.json")).json(); await fetch(c.supabaseUrl + "/rest/v1/rpc/chat_tick", { method: "POST", headers: { apikey: c.supabaseAnonKey, Authorization: "Bearer " + c.supabaseAnonKey, "Content-Type": "application/json" }, body: JSON.stringify({ t }) }); } catch { /* it will show as delivered when the app opens */ } };
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* still has to show something */ }
  const { go, tick } = parts(d.url);
  e.waitUntil(Promise.all([self.registration.showNotification(String(d.title || "Pantnagar Campus").slice(0, 80), { body: String(d.body || "").slice(0, 240), tag: String(d.tag || "campus"), renotify: true, icon: "logo-poster-192.png", badge: "badge.png", data: { go } }), tick ? arrived(tick) : null]));
});
// The installed app first. A browser tab that happens to be open is used only when there is no app on this phone:
// openWindow starts the installed app for an address that belongs to it.
const ask = (c) => new Promise((ok) => { const ch = new MessageChannel(), end = (v) => { ch.port1.close(); ok(v); }; ch.port1.onmessage = (e) => end(e.data || {}); setTimeout(() => end({}), 350); c.postMessage({ ask: "app" }, [ch.port2]); });
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const go = screen(e.notification.data && e.notification.data.go), dir = self.location.pathname.replace(/[^/]*$/, "");
  e.waitUntil((async () => {
    const l = (await self.clients.matchAll({ type: "window" })).filter((x) => new URL(x.url).pathname === dir), a = await Promise.all(l.map(ask)), i = a.findIndex((x) => x.app), j = i >= 0 ? i : a.some((x) => x.have) ? -1 : a.findIndex((x) => x.app === false);
    if (j < 0) return self.clients.openWindow("./" + go);
    try { const w = await l[j].focus(); (w || l[j]).postMessage({ go }); } catch { await self.clients.openWindow("./" + go); }
  })());
});
