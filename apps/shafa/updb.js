/* شريط تحميل التحديث — نسبة من ٠٪ لـ١٠٠٪، بيفضل ظاهر لحد التثبيت.
   بيستخدم جسر الأندرويد لو موجود، ولو مفيش بينزّل الملف في المتصفح.
   كل التنسيق inline وبأسماء مبادئة بـub- عشان مايتعارضش مع CSS التطبيق. */
(function () {
  if (window.UPDB) return;
  var A = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return A[+d]; }); }
  function mb(b) { return (Math.round((+b || 0) / 104857.6) / 10).toFixed(1).replace('.', '٫') + ' ميجا'; }
  var S = { card: null, fill: null, pct: null, btn: null, sub: null, err: null, xhr: null, blobUrl: null, name: 'app.apk', timer: null };
  function el(tag, css, text) {
    var e = document.createElement(tag);
    for (var k in css) e.style[k] = css[k];
    if (text != null) e.textContent = text;
    return e;
  }
  function nativeBridge() {
    try { return !!(window.ANDROID && window.ANDROID.startDownload && window.ANDROID.downloadProgress); } catch (e) { return false; }
  }
  function build(title, sub) {
    if (S.card && document.body && document.body.contains(S.card)) { if (sub) S.sub.textContent = sub; return; }
    S.card = null;
    var d = el('div', {
      position: 'fixed', left: '50%', bottom: '0', transform: 'translateX(-50%)', width: 'min(560px,100%)',
      zIndex: '2147483000', direction: 'rtl', fontFamily: 'inherit', background: '#12241f', color: '#f3f6f4',
      borderTop: '1px solid rgba(255,255,255,.14)', borderRadius: '14px 14px 0 0', boxShadow: '0 -8px 28px rgba(0,0,0,.35)',
      padding: '12px 14px 16px', boxSizing: 'border-box'
    });
    d.id = 'updbCard';
    var head = el('div', { display: 'flex', alignItems: 'center', gap: '8px', fontWeight: '700', fontSize: '14px', marginBottom: '6px' });
    head.appendChild(el('span', { fontSize: '15px' }, '⤓'));
    head.appendChild(el('span', {}, title || 'تحديث التطبيق'));
    var subEl = el('div', { fontSize: '12px', opacity: '.82', marginBottom: '9px', minHeight: '16px' }, sub || '');
    var track = el('div', { height: '10px', borderRadius: '6px', background: 'rgba(255,255,255,.18)', overflow: 'hidden' });
    var fill = el('div', { height: '100%', width: '0%', borderRadius: '6px', background: 'linear-gradient(90deg,#2f9e6f,#5cc98f)', transition: 'width .18s linear' });
    track.appendChild(fill);
    var row = el('div', { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginTop: '10px', background: 'transparent' });
    var pct = el('span', { flex: '0 0 auto', whiteSpace: 'nowrap', fontSize: '17px', fontWeight: '800', letterSpacing: '.5px', color: '#f3f6f4', fontVariantNumeric: 'tabular-nums' }, '٠٪');
    var btn = el('button', {
      flex: '0 0 auto', whiteSpace: 'nowrap', minWidth: '132px', fontFamily: 'inherit', fontSize: '13px', fontWeight: '700',
      border: '0', borderRadius: '9px', padding: '11px 16px', background: '#2f9e6f', color: '#fff', opacity: '.55', cursor: 'default'
    }, 'بيبدأ…');
    btn.type = 'button';
    row.appendChild(pct); row.appendChild(btn);
    var err = el('div', { fontSize: '12px', color: '#ffb4a8', marginTop: '7px', display: 'none' }, '');
    d.appendChild(head); d.appendChild(subEl); d.appendChild(track); d.appendChild(row); d.appendChild(err);
    (document.body || document.documentElement).appendChild(d);
    S.card = d; S.fill = fill; S.pct = pct; S.btn = btn; S.sub = subEl; S.err = err;
    if (!S.keep) {
      S.keep = setInterval(function () { reattach(); }, 800);
      try {
        if (window.MutationObserver && document.body) {
          new MutationObserver(function () { reattach(); }).observe(document.body, { childList: true });
        }
      } catch (e) { }
    }
  }
  function reattach() {
    try {
      if (!S.card) return;
      var body = document.body;
      if (!body) return;
      if (S.card.parentNode !== body) body.appendChild(S.card);
    } catch (e) { }
  }
  function setPct(p) {
    p = Math.max(0, Math.min(100, Math.round(p)));
    if (S.fill) S.fill.style.width = p + '%';
    if (S.pct) S.pct.textContent = ar(p) + '٪';
    if (S.btn && p > 0 && p < 100 && S.btn.textContent !== 'بينزّل…') S.btn.textContent = 'بينزّل…';
    return p;
  }
  function enable(label, onclick) {
    if (!S.btn) return;
    S.btn.disabled = false; S.btn.textContent = label; S.btn.style.opacity = '1'; S.btn.style.cursor = 'pointer';
    S.btn.onclick = onclick;
  }
  function fail(msg, url) {
    if (S.err) { S.err.style.display = 'block'; S.err.textContent = msg; }
    if (S.pct) S.pct.textContent = '—';
    enable('حاول تاني', function () { location.href = url; });
  }
  function download(url, name, title, sizeHint) {
    build(title || 'تحديث التطبيق', sizeHint ? 'الحجم ' + mb(sizeHint) : 'بينزّل…');
    S.name = name || 'app.apk';
    if (nativeBridge()) {
      try {
        window.ANDROID.startDownload(url);
        setPct(0);
        if (S.btn) S.btn.textContent = 'بينزّل…';
        clearInterval(S.timer);
        S.timer = setInterval(function () {
          var p = 0; try { p = +window.ANDROID.downloadProgress() || 0; } catch (e) { p = 0; }
          setPct(p);
          if (p >= 100) { clearInterval(S.timer); enable('تثبيت', function () { try { window.ANDROID.installDownloaded(); } catch (e) { } }); }
        }, 700);
        return;
      } catch (e) { }
    }
    if (S.blobUrl) { try { URL.revokeObjectURL(S.blobUrl); } catch (e) { } S.blobUrl = null; }
    var xhr = new XMLHttpRequest(); S.xhr = xhr;
    xhr.open('GET', url, true); xhr.responseType = 'blob';
    xhr.onprogress = function (ev) {
      if (ev.lengthComputable && ev.total) setPct(ev.loaded / ev.total * 100);
    };
    xhr.onload = function () {
      if (xhr.status >= 200 && xhr.status < 300) {
        S.blobUrl = URL.createObjectURL(xhr.response);
        setPct(100);
        if (S.sub) S.sub.textContent = 'خلص التنزيل (' + mb(xhr.response.size) + ').';
        enable('تثبيت', function () {
          try {
            var a = document.createElement('a'); a.href = S.blobUrl; a.download = S.name;
            document.body.appendChild(a); a.click(); document.body.removeChild(a);
            S.btn.textContent = 'اتنزّل — افتح الملف'; S.btn.disabled = true; S.btn.style.opacity = '.55';
            if (S.sub) S.sub.textContent = 'الملف اتنزّل. افتحه من التنزيلات ووافق على التثبيت.';
          } catch (e) { location.href = url; }
        });
      } else fail('التنزيل فشل (' + xhr.status + ').', url);
    };
    xhr.onerror = function () { fail('مش قادر أنزّل الملف من هنا — افتح الرابط.', url); };
    xhr.send();
  }
  window.UPDB = { download: download, ar: ar, mb: mb, ready: nativeBridge };
})();
