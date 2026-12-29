// offline shell: everything the app needs is precached on first visit
const CACHE = 'quran-v16';
const ASSETS = ["index.html", "app.css", "app.js", "audio.js", "data/meta.json", "data/pages.json", "data/juz.json", "data/mutashabih.json", "manifest.json", "icon-192.png", "icon-512.png", "apple-touch-icon.png", "fonts/amiri-arabic.woff2", "fonts/amiri-latin.woff2", "fonts/amiri-bold-arabic.woff2", "fonts/amiri-bold-latin.woff2", "fonts/amiriquran-arabic.woff2", "data/text/001.json", "data/text/002.json", "data/text/003.json", "data/text/004.json", "data/text/005.json", "data/text/006.json", "data/text/007.json", "data/text/008.json", "data/text/009.json", "data/text/010.json", "data/text/011.json", "data/text/012.json", "data/text/013.json", "data/text/014.json", "data/text/015.json", "data/text/016.json", "data/text/017.json", "data/text/018.json", "data/text/019.json", "data/text/020.json", "data/text/021.json", "data/text/022.json", "data/text/023.json", "data/text/024.json", "data/text/025.json", "data/text/026.json", "data/text/027.json", "data/text/028.json", "data/text/029.json", "data/text/030.json", "data/text/031.json", "data/text/032.json", "data/text/033.json", "data/text/034.json", "data/text/035.json", "data/text/036.json", "data/text/037.json", "data/text/038.json", "data/text/039.json", "data/text/040.json", "data/text/041.json", "data/text/042.json", "data/text/043.json", "data/text/044.json", "data/text/045.json", "data/text/046.json", "data/text/047.json", "data/text/048.json", "data/text/049.json", "data/text/050.json", "data/text/051.json", "data/text/052.json", "data/text/053.json", "data/text/054.json", "data/text/055.json", "data/text/056.json", "data/text/057.json", "data/text/058.json", "data/text/059.json", "data/text/060.json", "data/text/061.json", "data/text/062.json", "data/text/063.json", "data/text/064.json", "data/text/065.json", "data/text/066.json", "data/text/067.json", "data/text/068.json", "data/text/069.json", "data/text/070.json", "data/text/071.json", "data/text/072.json", "data/text/073.json", "data/text/074.json", "data/text/075.json", "data/text/076.json", "data/text/077.json", "data/text/078.json", "data/text/079.json", "data/text/080.json", "data/text/081.json", "data/text/082.json", "data/text/083.json", "data/text/084.json", "data/text/085.json", "data/text/086.json", "data/text/087.json", "data/text/088.json", "data/text/089.json", "data/text/090.json", "data/text/091.json", "data/text/092.json", "data/text/093.json", "data/text/094.json", "data/text/095.json", "data/text/096.json", "data/text/097.json", "data/text/098.json", "data/text/099.json", "data/text/100.json", "data/text/101.json", "data/text/102.json", "data/text/103.json", "data/text/104.json", "data/text/105.json", "data/text/106.json", "data/text/107.json", "data/text/108.json", "data/text/109.json", "data/text/110.json", "data/text/111.json", "data/text/112.json", "data/text/113.json", "data/text/114.json"];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  e.respondWith(
    caches.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req).then(res => {
      if (res && res.status === 200 && res.type === 'basic') {
        const cp = res.clone();
        caches.open(CACHE).then(c => c.put(req, cp));
      }
      return res;
    }).catch(() => caches.match('index.html')))
  );
});
