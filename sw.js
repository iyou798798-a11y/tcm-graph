/* 中医学习图谱 · 离线缓存 Service Worker
 * 策略：预缓存 index.html；导航请求先给缓存（秒开），同时联网刷新缓存。
 * 在线打开一次即拿到新版；离线时照常打开。
 * 想强制清掉旧缓存：把 CACHE 的版本号 +1。
 */
const CACHE = 'tcm-graph-v4';
const CORE = ['./', './index.html'];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(CORE))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // 跨域（AI 接口等）交给浏览器直连

  const isDoc = req.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('index.html');
  if (!isDoc) return;
  const key = './index.html';

  e.respondWith(
    caches.open(CACHE).then(c =>
      c.match(key).then(cached => {
        // 网络优先：在线永远拿最新，离线才回退缓存
        const net = fetch(req, { cache: 'no-cache' }).then(res => {
          if (res && res.ok) c.put(key, res.clone());
          return res;
        }).catch(() => cached);
        return net.then(r => r || cached);
      })
    )
  );
});
