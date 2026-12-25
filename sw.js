// 《垃圾大王》离线缓存 Service Worker
// 策略：
// 1. HTML 导航请求走“网络优先、断网回落缓存”，确保发版即时更新；
// 2. 带版本指纹 (?v=...) 的图片/脚本/样式与本地字体走“缓存优先、未命中写缓存”，减少移动端流量消耗与加载延迟。
const CACHE_NAME = 'trash-king-v170';
const CORE_URLS = [
  './',
  './index.html',
  './manifest.webmanifest?v=170',
  './assets/icons/favicon.ico?v=170',
  './assets/icons/icon-32.png?v=170',
  './assets/icons/icon-64.png?v=170',
  './assets/icons/icon-144.png?v=170',
  './assets/icons/icon-180.png?v=170',
  './assets/icons/icon-192.png?v=170',
  './assets/icons/icon-256.png?v=170',
  './assets/icons/icon-512.png?v=170',
  './assets/icons/icon-1024.png?v=170',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((c) => c.addAll(CORE_URLS))
      .catch(() => {})
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || data.type !== 'precache' || !Array.isArray(data.urls)) return;
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (c) => {
      for (const u of data.urls) {
        try {
          if (!(await c.match(u))) await c.add(u);
        } catch (_) {}
      }
    })
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  let urlObj = null;
  try {
    urlObj = new URL(req.url);
  } catch (_) {
    return;
  }
  if (urlObj.origin !== self.location.origin) return;

  const isImmutableAsset =
    req.mode !== 'navigate' &&
    (/[?&]v=\d+/.test(urlObj.search) || /\.woff2$/i.test(urlObj.pathname));

  if (isImmutableAsset) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((res) => {
            if (res && res.ok) {
              const copy = res.clone();
              caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
            }
            return res;
          })
          .catch(async () => {
            const loose = await caches.match(req, { ignoreSearch: true });
            return loose || Response.error();
          });
      })
    );
    return;
  }

  const fetchPromise = req.mode === 'navigate' ? fetch(req.url, { cache: 'no-cache' }) : fetch(req);
  event.respondWith(
    fetchPromise
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => {
        const exact = await caches.match(req);
        if (exact) return exact;
        const loose = await caches.match(req, { ignoreSearch: true });
        if (loose) return loose;
        if (req.mode === 'navigate') {
          const shell = (await caches.match('./index.html')) || (await caches.match('./'));
          if (shell) return shell;
        }
        return Response.error();
      })
  );
});
