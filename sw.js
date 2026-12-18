// Guarda la app en el dispositivo para que funcione sin conexión.
// Con internet siempre carga la versión más nueva; sin internet (o si tarda más de 3 s) usa la guardada.
// Si cambias algún archivo de la app, sube el número de versión.
const CACHE = 'pedidos-v4';
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'vendor/qrcode.js', 'manifest.webmanifest', 'icon-180.png', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  // cache: 'reload' para no guardar copias viejas que el navegador tenga a mano
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k != CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method != 'GET' || new URL(e.request.url).origin != location.origin) return;
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    const net = fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; });
    const slow = new Promise(r => setTimeout(r, 3000));
    try {
      const r = await Promise.race([net, slow]);
      if (r) return r;
    } catch {}
    return (await c.match(e.request, { ignoreSearch: true })) || net;
  })());
});
