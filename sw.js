// 電波のない現場でもアプリの画面を開けるようにする（v1 2026-12-15 鶴岡：本番前の未決1 A）
// やり方：画面のファイルはいつもネットから取りにいき、取れたら端末にも覚える。取れないとき（電波なし）だけ覚えた分を出す。
// 受け口（script.google.com）への送受信には手を出さない（同じ置き場のファイルの GET だけ）。
const C = 'zento-app-v1';
const PRE = ['kensa.html', 'torikomi.html', 'app-auth.js?v=5', 'app-nav.js?v=7', 'manifest.json', 'icon-180.png', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(C).then(c => Promise.all(PRE.map(u => c.add(u).catch(() => { })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== C && k !== 'zento-rep').map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(fetch(r).then(res => { if (res && res.ok) { const cp = res.clone(); caches.open(C).then(c => c.put(r, cp)); } return res; })
    .catch(() => caches.match(r).then(m => m || caches.match(r, { ignoreSearch: true }))));
});
