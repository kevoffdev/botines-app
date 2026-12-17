// Service worker: guarda la app para que abra rápido. Los datos siempre vienen de internet.
// Si cambiás archivos de la app, subí el número de VERSION para que se actualice en los celulares.
const VERSION = "botines-v1";
const ARCHIVOS = [
  "./", "./index.html", "./css/styles.css",
  "./js/config.js", "./js/ui.js", "./js/app.js", "./js/pwa.js",
  "./manifest.json", "./icons/icon-192.png", "./icons/icon-512.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ARCHIVOS)));
  self.skipWaiting();
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.hostname.endsWith("supabase.co")) return; // datos: nunca desde caché

  if (url.origin === location.origin) {
    // Archivos de la app: primero internet (para ver cambios), si no hay, caché
    e.respondWith(
      fetch(req).then(r => {
        const copia = r.clone();
        caches.open(VERSION).then(c => c.put(req, copia));
        return r;
      }).catch(() => caches.match(req).then(r => r || caches.match("./index.html")))
    );
  } else {
    // Librería y tipografías: primero caché
    e.respondWith(
      caches.match(req).then(r => r || fetch(req).then(res => {
        const copia = res.clone();
        caches.open(VERSION).then(c => c.put(req, copia));
        return res;
      }))
    );
  }
});
