/* sw.js — كاش أوفلاين للويب. التطبيق بيشتغل من غير نت بعد أول فتحة. */
const CACHE = 'scanner-v10';
const ASSETS = [
  './', './index.html', './style.css', './manifest.webmanifest',
  './js/store.js', './js/scan.js', './js/pdf.js', './js/ocr.js', './js/ui.js',
  './js/detect.js', './js/table.js', './js/digits.js', './js/xlsx.js', './js/prep.js',
  './vendor/tesseract.min.js', './vendor/worker.min.js',
  './vendor/core/tesseract-core-simd-lstm.wasm.js',
  './vendor/lang/ara.traineddata', './vendor/lang/eng.traineddata',
  './icon-192.png', './icon-512.png'
];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(res => {
    const copy = res.clone();
    caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
    return res;
  }).catch(() => hit)));
});
