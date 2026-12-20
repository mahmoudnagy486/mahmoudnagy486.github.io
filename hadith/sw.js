/* عامل الخدمة: بيخزّن الخطوط (أكبر حاجة في أول تحميل) وبيخدم نسخة محفوظة لو النت قطع.
   كل حاجة تانية network-first — عشان تحديثات المحتوى توصل فورًا وما يبقاش فيه نسخة قديمة. */
var CACHE = 'sidna-shell-v1';
var FONTS = ['fonts/Amiri-Regular.woff2', 'fonts/Amiri-Bold.woff2', 'fonts/saw.woff2'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FONTS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== location.origin) return;
  var isFont = /\/fonts\//.test(url.pathname);
  if (isFont) {
    /* الخطوط ما بتتغيّرش: من الكاش فورًا، ولو مش موجودة نجيبها ونحفظها */
    e.respondWith(caches.match(req).then(function (hit) {
      return hit || fetch(req).then(function (r) {
        var cp = r.clone();
        caches.open(CACHE).then(function (c) { c.put(req, cp); });
        return r;
      });
    }));
    return;
  }
  /* الباقي: الشبكة الأول، والكاش بديل لو النت قطع */
  e.respondWith(fetch(req).then(function (r) {
    if (r && r.ok) { var cp = r.clone(); caches.open(CACHE).then(function (c) { c.put(req, cp); }); }
    return r;
  }).catch(function () { return caches.match(req); }));
});
