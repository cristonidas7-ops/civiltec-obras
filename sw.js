// Permite abrir la app sin internet (los datos los guarda Firebase en el aparato).
// Si cambian los archivos de la app, subir el número de CACHE.
const CACHE = 'obras-v1';
const BASE = ['./', 'index.html', 'css/app.css', 'manifest.json', 'firebase-config.js',
  'js/app.js', 'js/db.js', 'js/estado.js', 'js/obras.js', 'js/herramientas.js', 'js/personal.js', 'js/actas.js', 'js/informes.js', 'js/iconos.js', 'js/parser.js',
  'img/logo-claro.png', 'img/logo-oscuro.png', 'img/icono-192.png', 'img/icono-512.png'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BASE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // Firebase (datos y sesión) nunca pasa por la caché.
  if (/googleapis\.com$|firebaseapp\.com$/.test(u.hostname) && !u.hostname.startsWith('fonts')) return;
  if (u.origin === location.origin) {
    // Archivos de la app: primero internet (para recibir cambios), si no hay, la copia guardada.
    e.respondWith(fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); return r; }).catch(() => caches.match(e.request)));
  } else if (/gstatic\.com|jsdelivr\.net|sheetjs\.com|fonts\.googleapis\.com/.test(u.hostname)) {
    // Librerías externas: la copia guardada primero.
    e.respondWith(caches.match(e.request).then((m) => m || fetch(e.request).then((r) => { const c = r.clone(); caches.open(CACHE).then((k) => k.put(e.request, c)); return r; })));
  }
});
