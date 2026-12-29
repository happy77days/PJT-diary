// 설치형 앱(PWA)용 서비스 워커.
// 인터넷이 될 때는 항상 새 파일을 받아 오고(받은 파일은 보관), 인터넷이 안 될 때만 보관해 둔 파일로 화면을 띄운다.
// 그래서 배포한 새 화면이 예전 화면에 가려지는 일이 없다. 다이어리 내용 자체는 이 파일과 상관없이 기기와 Supabase에 저장된다.
const CACHE = 'pjt-diary-files-v1';
const TIMEOUT = 5000; // 이 시간 안에 응답이 없으면 보관본을 먼저 보여 준다

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) if (key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (!/^https?:$/.test(url.protocol)) return;
  if (url.hostname.endsWith('.supabase.co')) return; // 로그인·동기화 요청은 건드리지 않는다

  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const cached = () => cache.match(req, { ignoreSearch: req.mode === 'navigate' });
    const fresh = fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') cache.put(req, res.clone()).catch(() => {});
      return res;
    });
    try {
      const timer = new Promise((_, reject) => setTimeout(() => reject(new Error('timeout')), TIMEOUT));
      return await Promise.race([fresh, timer]);
    } catch (e) {
      const hit = await cached();
      if (hit) { fresh.catch(() => {}); return hit; }
      return fresh; // 보관본도 없으면 끝까지 기다린다
    }
  })());
});
