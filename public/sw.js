// Hors connexion : l'application s'ouvre et montre les dernières données reçues.
const SHELL = 'cf-shell-1'
const DATA = 'cf-data'
self.addEventListener('install', () => self.skipWaiting())
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url)
  if (e.request.method !== 'GET' || url.origin !== location.origin) return
  if (url.pathname.startsWith('/api/') && url.pathname !== '/api/state') return
  const isState = url.pathname === '/api/state'
  const key = e.request.mode === 'navigate' ? '/' : e.request
  const store = async (res) => {
    if (res.ok) (await caches.open(isState ? DATA : SHELL)).put(key, res.clone())
    return res
  }
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.match(key).then((hit) => hit || fetch(e.request).then(store)))
  } else {
    e.respondWith(fetch(e.request).then(store).catch(async () => (await caches.match(key)) || Response.error()))
  }
})
