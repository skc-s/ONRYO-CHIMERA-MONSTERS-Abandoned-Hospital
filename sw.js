/* service worker draft v19 — NOT registered yet.
   Registration steps and update policy: see PWA-PUBLISH.md.
   Bump CACHE on every release that changes any precached file. */
const CACHE = "onryo-mon-v25";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./assets/game.js",
  "./assets/i18n.js",
  "./assets/three.min.js",
  "./assets/icon-180.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-1024.png",
  "./assets/icon-maskable-512.png"
];

self.addEventListener("install", (e) => {
  /* precache everything; if any asset 404s this fails as a whole,
     so keep ASSETS in sync with the real files */
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)).then(() => self.skipWaiting()));
  /* no automatic skipWaiting: the page asks via SKIP_WAITING
     after showing an update notice (see PWA-PUBLISH.md) */
});

self.addEventListener("message", (e) => {
  if (e.data && e.data.type === "SKIP_WAITING") self.skipWaiting();
});

self.addEventListener("activate", (e) => {
  /* delete old caches only. Never touch localStorage here:
     saves and settings live there and must survive updates. */
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);
  if (url.origin !== self.location.origin) return;

  if (e.request.mode === "navigate") {
    /* HTML: network first so updates arrive, cache as offline fallback */
    e.respondWith(
      Promise.race([fetch(e.request),new Promise((_,rej)=>setTimeout(rej,3000))])
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put("./index.html", copy));
          return res;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  /* everything else: cache first, then network (and cache the result) */
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      if (res && res.status === 200) {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(e.request, copy));
      }
      return res;
    }))
  );
});
