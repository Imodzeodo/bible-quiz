const scope = self.registration.scope;
const cachePrefix = "bible-quiz-" + encodeURIComponent(new URL(scope).pathname) + ":";
const cacheName = cachePrefix + "d42a262ea643d8e2";
const assets = ["index.html", "manifest.webmanifest", "icon-192.png", "icon-512.png", "hero.webp"]
  .map(path => new URL(path, scope).href);
self.addEventListener("install", event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(assets)).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(cachePrefix) && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  const path = url.origin + url.pathname;
  const key = path === scope && request.mode === "navigate" ? assets[0] : path;
  if (!assets.includes(key)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(key);
    const network = fetch(request).then(async response => {
      if (response.ok) await cache.put(key, response.clone()).catch(() => {});
      return response.ok || !cached ? response : cached;
    });
    if (!cached) return network;
    // 선교지처럼 느린 망: 3초 안에 응답이 없으면 저장본을 먼저 보여 주고, 새 버전은 뒤에서 받아 둔다.
    event.waitUntil(network.catch(() => {}));
    const slow = new Promise(resolve => setTimeout(() => resolve(cached), 3000));
    return Promise.race([network.catch(() => cached), slow]);
  })());
});
