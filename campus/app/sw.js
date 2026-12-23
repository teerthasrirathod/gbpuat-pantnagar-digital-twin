/* Lets the app open without internet. Only the app's own files and the shared campus map are kept; the tuk-tuk page
   always comes from the network, because an old copy of a live map would be misleading. */
const VERSION = "__VERSION__";
const FILES = ["./", "manifest.json", "logo-poster-192.png", "logo-poster-512.png", "scene.jpg", "club.jpg", "campus.jpg", "../tuktuk/campus-lite.js"];
self.addEventListener("install", (e) => e.waitUntil(caches.open("campus-app-" + VERSION).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("campus-app-") && k !== "campus-app-" + VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  url.hash = ""; url.search = "";
  if (!FILES.some((f) => new URL(f, self.registration.scope).href === url.href)) return;
  // Network first, so an update shows at once; the saved copy when there is no connection.
  e.respondWith(fetch(url.href, { cache: "no-cache" }).then((r) => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open("campus-app-" + VERSION).then((c) => c.put(url.href, copy))); } return r; }).catch(() => caches.match(url.href).then((r) => r || Response.error())));
});
