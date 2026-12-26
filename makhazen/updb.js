/* شريط تحميل التحديث — نسبة من 0% لـ100%، بيفضل ظاهر لحد التثبيت.
   بيستخدم جسر الأندرويد لو موجود، ولو مفيش بينزّل الملف في المتصفح. */
(function () {
  if (window.UPDB) return;
  var A = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return A[+d]; }); }
  function mb(b) { return (Math.round((+b || 0) / 104857.6) / 10).toFixed(1).replace('.', '٫') + ' ميجا'; }
  var CSS = '#updbCard{position:fixed;inset-inline:0;bottom:0;z-index:2147483000;direction:rtl;font-family:inherit;max-width:560px;margin:0 auto;border-radius:14px 14px 0 0;' +
    'background:#12241f;color:#f3f6f4;border-top:1px solid rgba(255,255,255,.14);box-shadow:0 -8px 28px rgba(0,0,0,.35);' +
    'padding:12px 14px 14px;transform:translateY(110%);transition:transform .28s ease}' +
    '#updbCard.in{transform:none}' +
    '#updbCard .h{display:flex;align-items:center;gap:8px;font-weight:700;font-size:14px;margin-bottom:6px}' +
    '#updbCard .s{font-size:12px;opacity:.8;margin-bottom:8px}' +
    '#updbCard .track{height:10px;border-radius:6px;background:rgba(255,255,255,.16);overflow:hidden}' +
    '#updbCard .fill{height:100%;width:0;border-radius:6px;background:linear-gradient(90deg,#2f9e6f,#5cc98f);transition:width .18s linear}' +
    '#updbCard .row{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-top:10px}' +
    '#updbCard .pct{flex:0 0 auto;white-space:nowrap;font-size:16px;font-weight:800;letter-spacing:.5px;font-variant-numeric:tabular-nums}' +
    '#updbCard button{flex:0 0 auto;white-space:nowrap;min-width:132px;font-family:inherit;font-size:13px;font-weight:700;border:0;border-radius:9px;padding:10px 16px;cursor:pointer;background:#2f9e6f;color:#fff}' +
    '#updbCard button[disabled]{opacity:.55;cursor:default}' +
    '#updbCard button.ghost{background:transparent;border:1px solid rgba(255,255,255,.28);color:#f3f6f4}' +
    '#updbCard .err{color:#ffb4a8;font-size:12px;margin-top:6px}';
  var S = { card: null, fill: null, pct: null, btn: null, sub: null, xhr: null, blobUrl: null, name: 'app.apk', total: 0, timer: null };
  function css() {
    if (document.getElementById('updbCSS')) return;
    var s = document.createElement('style'); s.id = 'updbCSS'; s.textContent = CSS;
    (document.head || document.documentElement).appendChild(s);
  }
  function nativeBridge() {
    try { return !!(window.ANDROID && window.ANDROID.startDownload && window.ANDROID.downloadProgress); } catch (e) { return false; }
  }
  function build(title, sub) {
    css();
    if (S.card) { S.sub.textContent = sub || ''; return; }
    var d = document.createElement('div'); d.id = 'updbCard';
    d.innerHTML = '<div class="h"><span>⤓</span><span id="updbT">' + (title || 'تحديث التطبيق') + '</span></div>' +
      '<div class="s" id="updbS">' + (sub || '') + '</div>' +
      '<div class="track"><div class="fill" id="updbF"></div></div>' +
      '<div class="row"><span class="pct" id="updbP">٠٪</span>' +
      '<button id="updbB" disabled>بيبدأ…</button></div>' +
      '<div class="err" id="updbE" hidden></div>';
    document.body.appendChild(d);
    S.card = d; S.fill = d.querySelector('#updbF'); S.pct = d.querySelector('#updbP');
    S.btn = d.querySelector('#updbB'); S.sub = d.querySelector('#updbS'); S.title = d.querySelector('#updbT');
    S.err = d.querySelector('#updbE');
    requestAnimationFrame(function () { d.classList.add('in'); });
  }
  function setPct(p) {
    p = Math.max(0, Math.min(100, Math.round(p)));
    if (S.btn && p > 0 && p < 100 && S.btn.disabled && S.btn.textContent !== 'بينزّل…') S.btn.textContent = 'بينزّل…';
    if (S.fill) S.fill.style.width = p + '%';
    if (S.pct) S.pct.textContent = ar(p) + '٪';
    return p;
  }
  function fail(msg, url) {
    if (S.err) { S.err.hidden = false; S.err.textContent = msg; }
    if (S.btn) { S.btn.disabled = false; S.btn.textContent = 'حاول تاني'; S.btn.onclick = function () { location.href = url; }; }
    if (S.pct) S.pct.textContent = '—';
  }
  function installReady(url, name) {
    setPct(100);
    if (S.btn) {
      S.btn.disabled = false; S.btn.textContent = 'تثبيت';
      S.btn.onclick = function () {
        try {
          var a = document.createElement('a'); a.href = url; a.download = name;
          document.body.appendChild(a); a.click(); document.body.removeChild(a);
          S.btn.textContent = 'اتنزّل — افتح الملف'; S.btn.disabled = true;
          if (S.sub) S.sub.textContent = 'الملف اتنزّل. افتحه من التنزيلات ووافق على التثبيت.';
        } catch (e) { location.href = url; }
      };
    }
  }
  function download(url, name, title, sizeHint) {
    build(title || 'تحديث التطبيق', sizeHint ? 'الحجم ' + mb(sizeHint) : 'بينزّل…');
    S.name = name || 'app.apk';
    if (nativeBridge()) {
      try {
        window.ANDROID.startDownload(url);
        setPct(0);
        if (S.btn) { S.btn.disabled = true; S.btn.textContent = 'بينزّل…'; }
        clearInterval(S.timer);
        S.timer = setInterval(function () {
          var p = 0; try { p = +window.ANDROID.downloadProgress() || 0; } catch (e) { p = 0; }
          setPct(p);
          if (p >= 100) {
            clearInterval(S.timer);
            if (S.btn) { S.btn.disabled = false; S.btn.textContent = 'تثبيت'; S.btn.onclick = function () { try { window.ANDROID.installDownloaded(); } catch (e) {} }; }
          }
        }, 700);
        return;
      } catch (e) { }
    }
    if (S.blobUrl) { try { URL.revokeObjectURL(S.blobUrl); } catch (e) { } S.blobUrl = null; }
    var xhr = new XMLHttpRequest(); S.xhr = xhr;
    xhr.open('GET', url, true); xhr.responseType = 'blob';
    xhr.onprogress = function (ev) {
      if (ev.lengthComputable && ev.total) { S.total = ev.total; setPct(ev.loaded / ev.total * 100); }
      else setPct(0);
    };
    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 300) {
        S.blobUrl = URL.createObjectURL(xhr.response);
        installReady(S.blobUrl, S.name);
        if (S.sub) S.sub.textContent = 'خلص التنزيل (' + mb(xhr.response.size) + ').';
      } else fail('التنزيل فشل (' + xhr.status + ').', url);
    };
    xhr.onerror = function () { fail('مش قادر أنزّل الملف من هنا — افتح الرابط.', url); };
    xhr.send();
  }
  window.UPDB = { download: download, ar: ar, mb: mb, ready: nativeBridge };
})();
