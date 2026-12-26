/* ملخصاتي — service worker: أوفلاين كامل بعد أول فتح. */
var CACHE = 'molakhasaty-v5';
var ASSETS = ['./', './index.html', './css/app.css', './js/app.js', './js/data/catalog.js',
  './js/core/arabic.js', './js/core/text.js', './js/core/summarize.js', './js/core/extract.js', './js/core/db.js', './js/core/tts.js',
  './vendor/pdf.min.js', './vendor/pdf.worker.min.js', './vendor/fflate.min.js',
  './vendor/cairo.woff2', './vendor/cairo-bold.woff2', './icons/icon-192.png', './icons/icon-512.png', './manifest.webmanifest',
  './js/data/books/adab-saghir.txt.gz',
  './js/data/books/alam-nubuwa.txt.gz',
  './js/data/books/arbain-nawawi.txt.gz',
  './js/data/books/b17.txt.gz',
  './js/data/books/b25.txt.gz',
  './js/data/books/b27.txt.gz',
  './js/data/books/b29.txt.gz',
  './js/data/books/b31.txt.gz',
  './js/data/books/b33.txt.gz',
  './js/data/books/b35.txt.gz',
  './js/data/books/bukhari-1.txt.gz',
  './js/data/books/fadail-quran.txt.gz',
  './js/data/books/fasl-maqal.txt.gz',
  './js/data/books/furqan-awliya.txt.gz',
  './js/data/books/hayy-ibn-yaqzan.txt.gz',
  './js/data/books/ijtima-juyush.txt.gz',
  './js/data/books/kalim-tayyib.txt.gz',
  './js/data/books/munqidh.txt.gz',
  './js/data/books/muqaddima-3.txt.gz',
  './js/data/books/muqaddima-5.txt.gz',
  './js/data/books/qanun-tibb.txt.gz',
  './js/data/books/quwaid-ahkam-1.txt.gz',
  './js/data/books/risalat-nafs.txt.gz',
  './js/data/books/safar-nama.txt.gz',
  './js/data/books/sahifa.txt.gz',
  './js/data/books/sarem-maslul.txt.gz',
  './js/data/books/tarikh-yaqubi.txt.gz',
  './js/data/books/tibyan-quran.txt.gz'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(function (hit) {
    return hit || fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy); }).catch(function () {});
      return res;
    }).catch(function () { return caches.match('./index.html'); });
  }));
});
