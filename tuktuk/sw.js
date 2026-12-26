/* Opens the tuk-tuk page from the phone when the internet is slow or gone. Only the page, its map and its font are kept.
   Tuk-tuk positions are never kept: they always come from the live connection, and the page says when it has none. */
const CACHE = "tuktuk-96fce505fe", CORE = "campus-core.js?v=4b80112119", BLOCKS = "campus-blocks.js?v=8937242851", FONT = "../app/anek.woff2";
const at = (f) => new URL(f, self.registration.scope).href;
self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => Promise.all([c.add(new Request("./", { cache: "no-cache" })), c.addAll([CORE, BLOCKS, FONT])])).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("tuktuk-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
// The new page if it arrives whole within `ms`, otherwise the saved one. The new one is still saved for next time.
function fresh(e, url, ms) {
  const net = fetch(url, { cache: "no-cache" }).then(async (r) => { if (!r.ok) throw new Error(r.status); const body = await r.blob(), res = new Response(body, { headers: r.headers }); await (await caches.open(CACHE)).put(url, res.clone()); return res; });
  e.waitUntil(net.catch(() => {}));
  const saved = () => caches.match(url);
  return Promise.race([net.catch(() => null), new Promise((ok) => setTimeout(ok, ms))]).then(async (r) => r || (await saved()) || net);
}
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const u = new URL(e.request.url); u.hash = "";
  if (e.request.mode === "navigate" && [at("./"), at("index.html")].includes(u.origin + u.pathname)) e.respondWith(fresh(e, at("./"), 2500));
  else if ([CORE, BLOCKS, FONT].some((f) => at(f) === u.href)) e.respondWith(caches.match(u.href).then((r) => r || fetch(e.request))); // the ?v= in the name changes when the map does
});
