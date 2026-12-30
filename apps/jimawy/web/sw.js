const C='jimawy-v6';
const CORE=['./','manifest.webmanifest','icon-192.png','icon-512.png'];
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(C).then(c=>c.addAll(CORE)).catch(()=>{}).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys()
    .then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k))))
    .then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const r=e.request;
  if(r.method!=='GET') return;
  const isDoc = r.mode==='navigate' || (r.headers.get('accept')||'').includes('text/html') || r.url.endsWith('/index.html');
  if(isDoc){
    e.respondWith(fetch(r,{cache:'no-store'}).then(res=>{
      const cp=res.clone(); caches.open(C).then(c=>c.put('index.html',cp)).catch(()=>{});
      return res;
    }).catch(()=>caches.match('index.html').then(h=>h||caches.match('./'))));
    return;
  }
  e.respondWith(caches.match(r).then(hit=>hit||fetch(r).then(res=>{
    if(res&&(res.ok||res.type==='opaque')){ const cp=res.clone(); caches.open(C).then(c=>c.put(r,cp)).catch(()=>{}); }
    return res;
  }).catch(()=>caches.match('./'))));
});
