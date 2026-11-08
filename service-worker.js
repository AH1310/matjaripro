/* Service worker: يخزّن ملفات الواجهة الثابتة فقط. لا يخزّن أبدًا طلبات Supabase (بيانات/مصادقة). */
const scope = new URL(self.registration.scope)
const prefix = `matjari-pro:${scope.pathname}:`
const CACHE = `${prefix}v1`
const SHELL = ['./', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png']
  .map((path) => new URL(path, scope).href)

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()))
})
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith(prefix) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})
self.addEventListener('fetch', (e) => {
  const req = e.request
  const url = new URL(req.url)
  if (req.method !== 'GET' || url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return // لا نلمس Supabase ولا أي نطاق خارجي
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).catch(() => caches.open(CACHE).then(async (cache) => (await cache.match(scope.href)) ?? Response.error())))
    return
  }
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok && (url.pathname.startsWith(`${scope.pathname}assets/`) || url.pathname.startsWith(`${scope.pathname}icons/`))) {
        const copy = res.clone()
        e.waitUntil(caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => undefined))
      }
      return res
    }))
  )
})
