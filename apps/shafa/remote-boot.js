/* شفاء — يفتح المحتوى من الموقع لو النت شغال، ولو لأ يفضل النسخة اللي جوه التطبيق.
   مفيش شاشة فاضية: الصفحة المحلية بتترسم الأول، والتحويل بيحصل بس بعد ما نتأكد إن الموقع رد. */
(function () {
  try {
    var HOST = 'mahmoudnagy486.github.io';
    if (location.hostname === HOST) return;          // إحنا أصلاً على الموقع
    if (sessionStorage.getItem('shafa.noremote') === '1') return;  // جربنا وفشل في نفس الفتحة
    var REMOTE = 'https://' + HOST + '/apps/shafa/index.html';
    var done = false;
    var img = new Image();
    var t = setTimeout(function () { done = true; }, 2500);
    img.onload = function () {
      if (done) return; done = true; clearTimeout(t);
      try { location.replace(REMOTE + (location.search || '')); } catch (e) {}
    };
    img.onerror = function () {
      done = true; clearTimeout(t);
      try { sessionStorage.setItem('shafa.noremote', '1'); } catch (e) {}
    };
    img.src = 'https://' + HOST + '/apps/shafa/icon-192.png?t=' + Date.now();
  } catch (e) {}
})();
