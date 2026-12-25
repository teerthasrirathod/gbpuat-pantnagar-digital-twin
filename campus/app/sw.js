/* Lets the app open without internet. Only the app's own files and the shared campus map are kept; the tuk-tuk page
   always comes from the network, because an old copy of a live map would be misleading. */
const VERSION = "__VERSION__";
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
self.addEventListener("push", (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* still has to show something */ }
  e.waitUntil(self.registration.showNotification(String(d.title || "Pantnagar Campus").slice(0, 80), { body: String(d.body || "").slice(0, 240), tag: String(d.tag || "campus"), renotify: true, icon: "logo-poster-192.png", badge: "badge.png", data: { go: screen(d.url) } }));
});
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const go = screen(e.notification.data && e.notification.data.go);
  e.waitUntil(self.clients.matchAll({ type: "window" }).then((l) => { const c = l.find((x) => new URL(x.url).pathname === self.location.pathname.replace(/[^/]*$/, "")); return c ? c.focus().then((w) => (w || c).postMessage({ go })) : self.clients.openWindow("./" + go); }));
});
