const V = '__CACHEV__'; const ASSETS = ['./', './index.html', './app.js', './manifest.webmanifest', './icon-192.png', './icon-512.png', './pdf.min.mjs', './pdf.worker.min.mjs'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(ASSETS.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== V && k !== '__PREFIX__-share').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method === 'POST' && u.pathname.endsWith('/share')) {
    e.respondWith((async () => { const fs = (await e.request.formData()).getAll('file'), c = await caches.open('__PREFIX__-share');
      for (let i = 0; i < fs.length && i < 50; i++) { const f = fs[i]; await c.put(i ? '/shared-file-' + i : '/shared-file', new Response(f, { headers: { 'x-name': encodeURIComponent(f.name || 'shared.hwp'), 'x-type': f.type || '' } })); }
      return Response.redirect('./?shared=1', 303); })()); return;
  }
  if (u.origin !== self.location.origin) return; // 외부 요청(방문 통계 등)은 캐시하지 않고 그대로 통과
  if (u.pathname.endsWith('/version.json')) { e.respondWith(fetch(e.request, { cache: 'no-store' })); return; }
  if (e.request.method !== 'GET') return;
  if (/\/(rhwp|fonts)\//.test(u.pathname)) { // 원본 모양 엔진·글꼴: 처음 쓸 때 받아 두었다가 오프라인에서도 사용
    e.respondWith(caches.open(V).then(c => c.match(e.request).then(r => r || fetch(e.request).then(n => { if (n.ok) c.put(e.request, n.clone()); return n; })))); return;
  }
  e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request)));
});
self.addEventListener('message', e => { if (e.data === 'skip') self.skipWaiting(); });
