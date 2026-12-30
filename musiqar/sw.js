/* كاش قديم بيتشال، والـSW بيسجّل خروجه — الصفحة بقت على /apps/musiqar/web/ */
self.addEventListener('install', function(){ self.skipWaiting(); });
self.addEventListener('activate', function(e){
  e.waitUntil((async function(){
    try{ var ks = await caches.keys(); await Promise.all(ks.map(function(k){ return caches.delete(k); })); }catch(err){}
    try{ await self.registration.unregister(); }catch(err){}
    try{ var cs = await self.clients.matchAll({type:'window'}); cs.forEach(function(c){ try{ c.navigate(c.url); }catch(e2){} }); }catch(err){}
  })());
});
self.addEventListener('fetch', function(e){ e.respondWith(fetch(e.request).catch(function(){ return new Response('', {status:504}); })); });
