// Minimal service worker: static assets cache-first, kitchen pages network-first with cache fallback.
const CACHE = 'templog-v1';
const STATIC = ['/style.css', '/form.js', '/offline.js', '/rules.js', '/icon.svg', '/manifest.webmanifest'];

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(STATIC)).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('message', (e) => {
  if (e.data?.type !== 'precache') return;
  const urls = (e.data.urls || []).filter((u) => typeof u === 'string' && u.startsWith('/k/'));
  e.waitUntil?.(caches.open(CACHE).then((c) => Promise.all(urls.map((u) => fetch(u, { credentials: 'same-origin' }).then((r) => r.ok && c.put(u, r)).catch(() => {})))));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  if (STATIC.includes(url.pathname) || url.pathname.startsWith('/k/')) {
    e.respondWith(fetch(req).then((r) => {
      if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(url.pathname, copy)); }
      return r;
    }).catch(() => caches.match(url.pathname).then((hit) => hit || new Response('<h1>Offline</h1><p>This page wasn\'t saved on this phone yet. Go back to the kitchen home.</p>', { headers: { 'Content-Type': 'text/html' } }))));
  }
});
