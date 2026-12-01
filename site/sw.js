/*
 * Offline and repeat visits: pages are fetched fresh when the network is there (and kept),
 * and fall back to the kept copy when it isn't. Built assets (hashed names), textures,
 * fonts and media are served from the cache first. Nothing is ever cached from other sites.
 */
const VERSION = "le-v1";
const PAGES = `${VERSION}-pages`;
const ASSETS = `${VERSION}-assets`;

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(PAGES).then((c) => c.addAll(["/", "/resume/", "/about/"])).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => !k.startsWith(VERSION)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  // Range requests (video seeking) go straight to the network.
  if (req.headers.has("range")) return;
  const isPage = req.mode === "navigate" || req.headers.get("accept")?.includes("text/html");
  if (isPage) {
    e.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req).then((hit) => hit || caches.match("/"))),
    );
    return;
  }
  const cacheable = url.pathname.startsWith("/_next/static/") || /^\/(assets|brand|media|fonts|workers)\//.test(url.pathname) || /\.(woff2|webp|jpg|png|svg)$/.test(url.pathname);
  // The résumé's files keep their names when it changes, so they always come from the network.
  if (!cacheable || url.pathname.includes("resume")) return;
  e.respondWith(
    caches.match(req).then(
      (hit) =>
        hit ||
        fetch(req).then((res) => {
          if (res.ok && !url.pathname.endsWith(".mp4") && !url.pathname.endsWith(".webm")) {
            const copy = res.clone();
            caches.open(ASSETS).then((c) => c.put(req, copy));
          }
          return res;
        }),
    ),
  );
});
