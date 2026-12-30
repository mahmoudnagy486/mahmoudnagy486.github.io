const C='jimawy-v2';
const CORE=['./','index.html','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET') return;
  /* التنقل والصفحة الرئيسية: من الشبكة الأول عشان أي نسخة جديدة تبان على طول */
  if(r.mode==='navigate'){
    e.respondWith(fetch(r).then(res=>{
      if(res && res.ok){ const cp=res.clone(); caches.open(C).then(c=>c.put('index.html',cp)).catch(()=>{}); }
      return res;
    }).catch(()=>caches.match('index.html').then(h=>h||caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(r).then(hit=>{
    if(hit) return hit;
    return fetch(r).then(res=>{
      if(res && (res.ok||res.type==='opaque')){
        const cp=res.clone();
        caches.open(C).then(c=>c.put(r,cp)).catch(()=>{});
      }
      return res;
    }).catch(()=>caches.match('index.html'));
  }));
});
