/* شفاء — بعد ما ينزل تحديث، يقولّك مرة واحدة إيه اللي اتغير. */
(function () {
  try {
    var KEY = 'shafa.seen';
    var cur = (window.SHAFA_APP_VERSION || '') + '/' + (window.SHAFA_CONTENT_VERSION || '');
    if (!window.SHAFA_APP_VERSION) return;
    var prev = null;
    try { prev = localStorage.getItem(KEY); } catch (e) {}
    try { localStorage.setItem(KEY, cur); } catch (e) {}
    if (!prev || prev === cur) return;              // أول فتح أو نفس النسخة: سكوت
    var shown = false;
    function show(notes) {
      if (shown || !notes || !notes.length) return;
      shown = true;
      var lines = notes.slice(0, 3).map(function (x) { return '<li>' + String(x).replace(/[&<>]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]; }) + '</li>'; }).join('');
      var box = document.createElement('div');
      box.className = 'note';
      box.style.cssText = 'margin:10px 0 0;position:relative';
      box.innerHTML = '<p style="font-weight:700;margin:0 0 6px">فيه تحديث نزل</p><ul style="margin:0;padding-inline-start:18px">' + lines + '</ul>';
      var x = document.createElement('button');
      x.textContent = 'تمام';
      x.className = 'btn';
      x.style.cssText = 'margin-top:8px';
      x.onclick = function () { box.parentNode && box.parentNode.removeChild(box); };
      box.appendChild(x);
      var host = document.querySelector('.scroll') || document.body;
      host.insertBefore(box, host.firstChild);
    }
    if (navigator.onLine === false) return;
    var ctrl = window.AbortController ? new AbortController() : null;
    var t2 = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    fetch('version.json?ts=' + Date.now(), { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        clearTimeout(t2);
        if (!j) return;
        var v = (j.version || '') + '/' + (j.contentVersion || '');
        if (v !== cur) return;                     // لسه فيه أحدث منه، مش دوره
        show(j.changelog || j.notes);
      })
      .catch(function () { clearTimeout(t2); });
  } catch (e) {}
})();
