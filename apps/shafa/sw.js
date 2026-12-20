/* شفاء — service worker.
   السياسة: network-first لصفحات HTML (عشان أي نشر جديد يوصل على طول)،
   cache-first للأصول (صور، سكربتات، ستايل)، من غير precache خالص.
   الكاش بيتغيّر اسمه مع كل إصدار محتوى، والقديم بيتشال في activate.
   وفوق كل ده: تحديث المحتوى اللي المستخدم نزّله بنفسه (كاش upd-shafa-content)
   بيتقدّم على أي حاجة تانية، عشان التحديث يبان من غير ما يتحمّل التطبيق كله. */
const C='shafa-v0.4.19.86';
const CONTENT='upd-shafa-content';
const HTML=/\.html$/i;

self.addEventListener('install',function(){ self.skipWaiting(); });

self.addEventListener('activate',function(e){
  e.waitUntil(
    caches.keys()
      .then(function(keys){
        return Promise.all(keys.filter(function(k){
          return k!==C && k.indexOf('shafa-v')===0 && k.indexOf('upd-')!==0;
        }).map(function(k){return caches.delete(k)}));
      })
      .then(function(){ return self.clients.claim(); })
  );
});

function normal(req,u){
  if(u.pathname.endsWith('version.json')||u.pathname.endsWith('content.json')){
    return fetch(req).catch(function(){ return new Response('{}',{headers:{'Content-Type':'application/json'}}); });
  }
  const isHTML = req.mode==='navigate' || HTML.test(u.pathname) || u.pathname==='/' ;
  if(isHTML){
    return fetch(req).then(function(res){
      const cp=res.clone();
      caches.open(C).then(function(c){ c.put(req,cp); });
      return res;
    }).catch(function(){
      return caches.match(req).then(function(r){ return r || caches.match('./index.html'); });
    });
  }
  return caches.match(req).then(function(r){
    if(r) return r;
    return fetch(req).then(function(res){
      const cp=res.clone();
      caches.open(C).then(function(c){ c.put(req,cp); });
      return res;
    });
  });
}

self.addEventListener('fetch',function(e){
  const req=e.request;
  if(req.method!=='GET') return;
  let u;
  try{ u=new URL(req.url); }catch(err){ return; }
  if(u.origin!==self.location.origin) return;

  e.respondWith(
    caches.open(CONTENT).then(function(c){
      return c.match(req).then(function(hit){
        if(hit) return hit;
        return normal(req,u);
      });
    }).catch(function(){ return normal(req,u); })
  );
});
