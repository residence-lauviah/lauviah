/* Résidence Lauviah — service de l'application installable.
   L'interface et les photos sont gardées sur l'appareil (ouverture instantanée, même avec un réseau faible).
   Les données passent toujours par le serveur Google : elles ne sont jamais mises en cache ici. */
const VERSION = 'lauviah-59608ef472';
const BASE = ['./', 'index.html', 'app.css', 'icones.css', 'app.js', 'manifest.webmanifest', 'notice.html',
  'icons/icon-192.png', 'icons/favicon-64.png', 'fonts/cabin.woff2', 'photos/facade.webp', 'photos/cs_gris_salon.webp', 'photos/st_ocre_lit.webp'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION)
    .then(c => c.addAll(BASE.map(u => new Request(u, {cache: 'reload'}))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(cles => Promise.all(cles.filter(k => k.startsWith('lauviah-') && k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const statique = /\/(photos|icons|fonts)\//.test(url.pathname);
  e.respondWith(caches.open(VERSION).then(async cache => {
    const deja = await cache.match(req, {ignoreSearch: true});
    if (deja && statique) return deja;
    const reseau = fetch(req).then(r => { if (r.ok) cache.put(req, r.clone()); return r; }).catch(() => deja);
    return deja || reseau;
  }));
});
