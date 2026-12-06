/* Service Worker de CafeTech
 * - App shell: precache en "install"
 * - Navegación: network-first con respaldo en caché y página offline
 * - Recursos estáticos: cache-first
 */
const VERSION = "cafetech-v1.1.0";
const FOTOS = ["c01", "c02", "c03", "c04", "c05", "c06", "f01", "f02", "f03", "f04",
  "p01", "p02", "p03", "s01", "s02", "s03", "hero"].map((n) => `./img/${n}.jpg`);
const APP_SHELL = [
  "./",
  "./index.html",
  "./offline.html",
  "./creditos.html",
  ...FOTOS,
  "./css/styles.css",
  "./js/data.js",
  "./js/app.js",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png"
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(APP_SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;

  if (req.mode === "navigate") {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(VERSION).then((c) => c.put(req, copy));
          return res;
        })
        .catch(async () =>
          (await caches.match(req, { ignoreSearch: true })) ||
          (await caches.match("./index.html")) ||
          caches.match("./offline.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(req).then((cached) => cached || fetch(req).then((res) => {
      if (res.ok) {
        const copy = res.clone();
        caches.open(VERSION).then((c) => c.put(req, copy));
      }
      return res;
    }).catch(() => caches.match("./offline.html")))
  );
});
