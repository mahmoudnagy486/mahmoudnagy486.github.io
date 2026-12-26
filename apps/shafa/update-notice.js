/* شفاء — إشعار التحديث على الرئيسية.
   بيقرا version.json: changes (سطور اللي اتغير) و apkSize (الحجم).
   بيظهر مرة واحدة لكل نسخة، وفيه زر تنزيل + «نزّل من المتصفح» كخطة بديلة. */
(function () {
  try {
    var KEY = 'shafa.update.seen';
    var app = window.SHAFA_APP_VERSION || '';
    var cont = window.SHAFA_CONTENT_VERSION || '';
    if (!app) return;
    var cur = app + '/' + cont;
    var seen = null;
    try { seen = localStorage.getItem(KEY); } catch (e) {}
    if (seen === cur) return;                       // اتقال خلاص للنسخة دي
    if (navigator.onLine === false) return;

    function mb(n) { return (Math.round(n / 104857.6) / 10).toFixed(1).replace('.', '٫'); }
    function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

    var ctrl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    fetch('version.json?ts=' + Date.now(), { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (j) {
        clearTimeout(t);
        if (!j) return;
        var sv = (j.version || '') + '/' + (j.contentVersion || '');
        if (sv === cur) return;                     // إحنا على آخر نسخة
        // تحديث محتوى بس (نفس نسخة الكود): سطر صغير، من غير أي كلام عن APK
        var sameApp = (j.version || '') === app;
        var cChanges = j.contentChanges || [];
        if (sameApp && cChanges.length) {
          var cKey = 'shafa.content.seen';
          var cSeen = null;
          try { cSeen = localStorage.getItem(cKey); } catch (e) {}
          if (cSeen === cont) return;
          var cBytes = j.contentBytes || 0;
          var line = document.createElement('div');
          line.className = 'note';
          line.style.cssText = 'margin:10px 0 0;display:block';
          var ch = '<p style="margin:0 0 4px;font-weight:700">المحتوى اتحدث</p>' +
                   '<ul style="margin:0 0 6px;padding-inline-start:20px;line-height:1.9;text-align:start">' +
                   cChanges.slice(0, 3).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
          if (cBytes) ch += '<p class="mut" style="margin:0 0 6px">حجم التحديث: ' + (Math.round(cBytes / 102.4) / 10).toFixed(1).replace('.', '٫') + ' ك.ب — مش محتاج تنزّل التطبيق من جديد</p>';
          ch += '<button class="btn" id="cok" type="button" style="margin:0">تمام</button>';
          line.innerHTML = ch;
          var hst = document.querySelector('.scroll') || document.body;
          hst.insertBefore(line, hst.firstChild);
          try { localStorage.setItem(cKey, cont); } catch (e) {}
          var ok = line.querySelector('#cok');
          if (ok) ok.addEventListener('click', function () { line.parentNode && line.parentNode.removeChild(line); });
          return;
        }
        var lines = j.changes || j.changelog || j.notes || [];
        var size = j.apkSize || 0;
        var apk = j.apk || 'shafa.apk';
        var box = document.createElement('div');
        box.className = 'block';
        box.style.cssText = 'margin:10px 0 0';
        var h = '<h5 style="margin:0 0 8px">فيه تحديث نزل</h5>';
        if (lines && lines.length) {
          h += '<ul style="margin:0 0 10px;padding-inline-start:20px;line-height:2;text-align:start">' +
               lines.slice(0, 4).map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>';
        }
        if (size) h += '<p style="margin:0 0 12px;line-height:1.9">الحجم: ' + mb(size) + ' م.ب</p>';
        h += '<div id="updbtns" style="display:flex;flex-direction:row;gap:8px;width:100%">' +
             '<button class="btn" id="updgo" type="button" style="flex:1 1 0;min-width:0;white-space:nowrap;text-align:center;margin:0">نزّل التحديث</button>' +
             '<a class="btn" id="updbrowser" href="' + esc(apk) + '" target="_blank" rel="noopener" style="flex:1 1 0;min-width:0;white-space:nowrap;text-align:center;margin:0">نزّل من المتصفح</a></div>' +
             '<div id="updprog" style="display:none;margin-top:10px"><div style="height:6px;border-radius:4px;background:var(--soft);overflow:hidden"><i style="display:block;height:100%;width:40%;background:var(--green);animation:updmove 1.1s linear infinite"></i></div><p class="mut" style="margin:6px 0 0">بينزل… استنى شوية</p></div>' +
             '<style>@keyframes updmove{0%{transform:translateX(120%)}100%{transform:translateX(-120%)}}</style>';
        box.innerHTML = h;
        var host = document.querySelector('.scroll') || document.body;
        host.insertBefore(box, host.firstChild);
        try { localStorage.setItem(KEY, cur); } catch (e) {}

        var go = box.querySelector('#updgo');
        go.addEventListener('click', function () {
          var base = (window.SHAFA_APP && window.SHAFA_APP.siteBase) ? window.SHAFA_APP.siteBase() : '';
          var url = base ? (base.replace(/\/$/, '') + '/' + apk) : apk;
          if (window.UPDB && window.UPDB.download) {
            box.querySelector('#updbtns').style.display = 'none';
            box.querySelector('#updprog').style.display = 'none';
            window.UPDB.download(url, 'shafa-' + (j.version || '') + '.apk', 'تحديث شفاء', size);
            return;
          }
          box.querySelector('#updbtns').style.display = 'none';
          box.querySelector('#updprog').style.display = '';
          try {
            if (window.SHAFA_APP && window.SHAFA_APP.downloadUpdate) {
              window.SHAFA_APP.downloadUpdate(url, j.apk_sha256 || j.sha256 || '', apk);
            } else {
              window.open(url, '_blank');
            }
          } catch (e) { window.open(url, '_blank'); }
        });
      })
      .catch(function () { clearTimeout(t); });
  } catch (e) {}
})();

/* الهوك اللي الغلاف الأصلي بينداه أصلًا: window.__shafaUpdate(name, data)
   الاسم والأسماء دي جاية من UpdateManager.emit في الـdex (progress / handoff / error / need_permission)
   والشكل من progressJson: {version, pct, received, total}. */
window.__shafaUpdate = function (name, data) {
  try {
    data = data || {};
    var box = document.getElementById('updprog');
    var bar = document.getElementById('updbar');
    var txt = document.getElementById('updtxt');
    var btns = document.getElementById('updbtns');
    function mb(n) { return (Math.round((Number(n) || 0) / 104857.6) / 10).toFixed(1).replace('.', '٫'); }
    if (name === 'progress') {
      var p = Math.max(0, Math.min(100, Math.round(Number(data.pct) || 0)));
      if (btns) btns.style.display = 'none';
      if (box) box.style.display = '';
      if (bar) bar.style.width = p + '%';
      if (txt) txt.textContent = 'بينزل… ' + p + '٪' + (Number(data.total) > 0 ? (' (' + mb(data.received) + ' من ' + mb(data.total) + ' م.ب)') : '');
      return;
    }
    if (name === 'handoff') {
      if (box) box.style.display = '';
      if (bar) bar.style.width = '100%';
      if (txt) txt.textContent = 'خلص التنزيل — كمّل التثبيت من الشاشة اللي هتفتح';
      return;
    }
    if (name === 'need_permission') {
      if (txt) txt.textContent = 'محتاج تسمح بتثبيت التطبيقات عشان التحديث يتركّب';
      return;
    }
    if (name === 'error') {
      if (box) box.style.display = 'none';
      if (btns) btns.style.display = '';
      if (txt) txt.textContent = '';
      var m = document.createElement('p');
      m.className = 'mut';
      m.style.margin = '8px 0 0';
      m.textContent = 'التنزيل وقف — جرّب «نزّل من المتصفح»';
      if (box && box.parentNode) box.parentNode.insertBefore(m, box.nextSibling);
      return;
    }
  } catch (e) {}
};
