/* Dojo Service Worker
   - index.html: network-first (neue Version sofort, offline aus dem Cache)
   - alles andere: cache-first
   - VERSION bei JEDER Änderung erhöhen (gleich wie APP_VERSION in index.html)! */
const VERSION = '2.8.0';
const CACHE = 'mampf-dojo-' + VERSION;
const ZEICHNUNGEN = 'dojo-scroll-1'; // bleibt bei Updates erhalten, sonst lädt jedes Update 4 MB Bilder neu. Ändert sich ein Bild, hochzählen
const DATEIEN = [
  './',
  './index.html',
  './dojo.webmanifest',
  './icons/dojo.svg',
  './icons/dojo-192.png',
  './icons/dojo-512.png',
  './icons/dojo-maskable-192.png',
  './icons/dojo-maskable-512.png',
  './icons/dojo-180.png',
  './assets/bilder/arbeit.webp',
  './assets/bilder/essen.webp',
  './assets/bilder/g-fokus.webp',
  './assets/bilder/g-meditieren.webp',
  './assets/bilder/hero.webp',
  './assets/bilder/hinten.webp',
  './assets/bilder/k-arbeit.webp',
  './assets/bilder/k-atem.webp',
  './assets/bilder/k-aufstehen.webp',
  './assets/bilder/k-dusche.webp',
  './assets/bilder/k-essen.webp',
  './assets/bilder/k-fokus.webp',
  './assets/bilder/k-halt.webp',
  './assets/bilder/k-handy.webp',
  './assets/bilder/k-koerper.webp',
  './assets/bilder/k-laufen.webp',
  './assets/bilder/k-lesen.webp',
  './assets/bilder/k-liege.webp',
  './assets/bilder/k-meditieren.webp',
  './assets/bilder/k-pinsel.webp',
  './assets/bilder/k-projekt.webp',
  './assets/bilder/k-tagebuch.webp',
  './assets/bilder/k-training.webp',
  './assets/bilder/k-wasser.webp',
  './assets/bilder/kopf.webp',
  './assets/bilder/leben.webp',
  './assets/bilder/maske1.webp',
  './assets/bilder/maske2.webp',
  './assets/bilder/maske3.webp',
  './assets/bilder/maske4.webp',
  './assets/bilder/maske5.webp',
  './assets/bilder/maske6.webp',
  './assets/bilder/projekt.webp',
  './assets/bilder/schatten.webp',
  './assets/bilder/training.webp',
  './assets/bilder/vorn.webp',
  './assets/bilder/zonen-hinten.png',
  './assets/bilder/zonen-vorn.png',
  './assets/fonts/anton.woff2',
  './assets/fonts/bangers.woff2',
  './assets/fonts/dela-gothic-sfx.woff2',
  './assets/fonts/dmserif.woff2',
  './scan/ort.mjs',
  './scan/woerter.bin',
];

self.addEventListener('install', event => {
  // Kein automatisches skipWaiting: die Seite zeigt „Neues Update – neu laden?“
  event.waitUntil(caches.open(CACHE).then(c => c.addAll(DATEIEN)));
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => (k.startsWith('mampf-dojo-') && k !== CACHE) || (k.startsWith('dojo-scroll-') && k !== ZEICHNUNGEN)).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', event => {
  if (event.data && event.data.typ === 'SKIP_WAITING') self.skipWaiting();
  if (event.data && event.data.typ === 'VERSION' && event.source) event.source.postMessage({ typ: 'VERSION', version: VERSION });
});

function istSeite(request, url) {
  return request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('/index.html');
}

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // externe Links (Prospekte) nicht anfassen
  if (/\/scan\/.+\.(onnx|wasm)$/.test(url.pathname)) return; // große Scan-Dateien: Die Seite legt sie selbst in „dojo-scan-1“ ab, unabhängig von der Version

  if (url.pathname.includes('/assets/scroll/')) { // cache-first im eigenen Speicher
    event.respondWith(caches.open(ZEICHNUNGEN).then(async c => { const da = await c.match(req, { ignoreSearch: true }); if (da) return da; const netz = await fetch(req); if (netz && netz.ok) c.put(req, netz.clone()); return netz; }).catch(() => Response.error()));
    return;
  }
  if (istSeite(req, url)) {
    // network-first mit Zeitlimit, Fallback Cache
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const netz = await Promise.race([
          fetch(req),
          new Promise((_, nein) => setTimeout(() => nein(new Error('timeout')), 4000)),
        ]);
        if (netz && netz.ok) cache.put('./index.html', netz.clone());
        return netz;
      } catch (e) {
        return (await cache.match('./index.html')) || (await cache.match('./')) || Response.error();
      }
    })());
    return;
  }

  // cache-first für Icons, Manifest usw.
  event.respondWith((async () => {
    const treffer = await caches.match(req, { ignoreSearch: true });
    if (treffer) return treffer;
    try {
      const netz = await fetch(req);
      if (netz && netz.ok) { const cache = await caches.open(CACHE); cache.put(req, netz.clone()); }
      return netz;
    } catch (e) {
      return Response.error();
    }
  })());
});
