// Rende l'app usabile anche senza rete: prima la rete, poi la copia salvata.
const CACHE = 'armadio-v13';
const BASE = ['./', 'index.html', 'styles.css', 'js/app.js', 'js/benvenuto.js', 'js/db.js', 'js/immagini.js', 'js/avatar.js', 'js/google.js', 'js/guida.js', 'js/scelta.js', 'js/riconosci.js', 'js/lavoratore.js', 'js/modello.js', 'js/colore.js', 'js/vocabolario.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
// Butta solo i vecchi file dell'Armadio (sullo stesso sito c'è anche la Palestra): foto e dati stanno in IndexedDB e non si toccano.
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(l => Promise.all(l.filter(k => k.startsWith('armadio-') && k !== CACHE).map(k => caches.delete(k))))));

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copia)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});
