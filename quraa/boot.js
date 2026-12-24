/* boot.js — بيشغّل آخر نسخة ويب نزلت من الموقع، ولو حصل أى مشكلة بيرجع
   لنسخة التطبيق اللي جواه.

   القواعد:
   - فتح التطبيق مايتعلّقش بالنت: بنشغّل النسخة المحفوظة أو نسخة التطبيق فورًا،
     والتحديث بيحصل بعد كده فى الخلفية.
   - مفيش تحميل ناقص أو باظ بيمنع الفتح: بنتأكد من الـsha256 ومن إن الكود بيتفسّر
     قبل ما نخزّنه، والنسخة القديمة بتفضل مكانها لحد ما الجديدة تنجح.
   - لو الموقع رجع أى حاجة غلط، بنكمل باللى عندنا. */
(function () {
  'use strict';
  /* التطبيق بيفتح الصفحة من سيرفر محلى على http://127.0.0.1:<port>، مش من file://.
     عشان كده «إحنا جوه التطبيق» بيتحدد من جسر App أو من العنوان المحلى أو file:.
     الموقع المنشور نفسه (github.io) مش تطبيق: بيشغّل نسخته الجاهزة زى ما هى. */
  var HOST = String(location.hostname || '');
  var IS_APP = !!(window.App || location.protocol === 'file:' ||
                  HOST === '127.0.0.1' || HOST === 'localhost' ||
                  HOST === '::1' || HOST === '[::1]');
  var ORIGIN = window.QWEB_ORIGIN || 'https://mahmoudnagy486.github.io/quraa/';
  var KEY = 'qweb_v1';        /* كاش دائم — بيتصمد لو العنوان ثابت */
  var SKEY = 'qweb_sess';     /* كاش الفتحة — بيصمد جوّه نفس الفتحة */
  var TKEY = 'qweb_try';      /* آخر توكن جرّبنا نطبّقه، عشان مفيش ريفريش بيمشى فى حلقة */
  var BUNDLED = String(window.APP_VERSION || '0');
  var me = document.currentScript;
  var APPJS = (me && me.getAttribute('data-appjs')) || 'app.js';
  var APPCSS = (me && me.getAttribute('data-appcss')) || 'app.css';
  window.__QBOOT = 1;

  /* ---------- sha256 ---------- */
  function utf8(s){ try { return unescape(encodeURIComponent(String(s))); } catch (e) { return String(s); } }
  function sha256(str){
    var rr = function (v, a){ return (v >>> a) | (v << (32 - a)); };
    var H = [1779033703, 3144134277, 1013904242, 2773480762, 1359893119, 2600822924, 528734635, 1541459225];
    var K = [1116352408, 1899447441, 3049323471, 3921009573, 961987163, 1508970993, 2453635748, 2870763221,
             3624381080, 310598401, 607225278, 1426881987, 1925078388, 2162078206, 2614888103, 3248222580,
             3835390401, 4022224774, 264347078, 604807628, 770255983, 1249150122, 1555081692, 1996064986,
             2554220882, 2821834349, 2952996808, 3210313671, 3336571891, 3584528711, 113926993, 338241895,
             666307205, 773529912, 1294757372, 1396182291, 1695183700, 1986661051, 2177026350, 2456956037,
             2730485921, 2820302411, 3259730800, 3345764771, 3516065817, 3600352804, 4094571909, 275423344,
             430227734, 506948616, 659060556, 883997877, 958139571, 1322822218, 1537002063, 1747873779,
             1955562222, 2024104815, 2227730452, 2361852424, 2428436474, 2756734187, 3204031479, 3329325298];
    var bytes = utf8(str), len = bytes.length;
    var pad = (64 - ((len + 9) % 64)) % 64;
    bytes = bytes + '\x80' + new Array(pad + 1).join('\x00');
    var n = bytes.length, words = new Array(n >> 2);
    for (var i = 0; i < n; i++){
      words[i >> 2] = (words[i >> 2] || 0) | (bytes.charCodeAt(i) << ((3 - i % 4) * 8));
    }
    words[words.length] = (len / 536870912) | 0;      /* أعلى بتات عدد البتات */
    words[words.length] = (len * 8) | 0;
    var w = new Array(64);
    for (var j = 0; j < words.length; j += 16){
      for (i = 0; i < 16; i++) w[i] = words[j + i] | 0;
      for (i = 16; i < 64; i++){
        var x = w[i - 15] | 0, y = w[i - 2] | 0;
        w[i] = (w[i - 16] + (rr(x, 7) ^ rr(x, 18) ^ (x >>> 3)) + w[i - 7] + (rr(y, 17) ^ rr(y, 19) ^ (y >>> 10))) | 0;
      }
      var a = H[0] | 0, b = H[1] | 0, c = H[2] | 0, d = H[3] | 0, e = H[4] | 0, f = H[5] | 0, g = H[6] | 0, h = H[7] | 0;
      for (i = 0; i < 64; i++){
        var t1 = (h + (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25)) + ((e & f) ^ (~e & g)) + K[i] + w[i]) | 0;
        var t2 = ((rr(a, 2) ^ rr(a, 13) ^ rr(a, 22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = '';
    for (i = 0; i < 8; i++){
      for (var k2 = 3; k2 >= 0; k2--){
        var bb = (H[i] >> (k2 * 8)) & 255;
        out += (bb < 16 ? '0' : '') + bb.toString(16);
      }
    }
    return out;
  }

  function parts(v){ return String(v || '0').split(/[^0-9]+/).filter(function (x) { return x !== ''; }).map(function (x) { return parseInt(x, 10) || 0; }); }
  function cmp(a, b){
    var x = parts(a), y = parts(b), n = Math.max(x.length, y.length);
    for (var i = 0; i < n; i++){ var p = x[i] || 0, q = y[i] || 0; if (p !== q) return p > q ? 1 : -1; }
    return 0;
  }
  function syntaxOK(t){
    if (!t || t.length < 20000) return false;
    try { new Function(t); return true; } catch (e) { return !(e instanceof SyntaxError); }
  }
  function root(){ return document.body || document.documentElement; }
  function runBundled(){
    var s = document.createElement('script');
    s.src = APPJS;
    root().appendChild(s);
  }
  function runCode(txt){
    var s = document.createElement('script');
    s.textContent = txt;
    root().appendChild(s);
  }
  function sget(k){ try { return window.sessionStorage.getItem(k); } catch (e) { return null; } }
  function sset(k, v){ try { window.sessionStorage.setItem(k, v); return true; } catch (e) { return false; } }
  function lget(k){ try { return window.localStorage.getItem(k); } catch (e) { return null; } }
  /* window.name بيتصمد مع الريفريش من غير ما يعتمد على تخزين الـfile:// */
  function nameGet(){ try { var n = window.name || ''; return n.indexOf('qweb:') === 0 ? n.slice(5) : null; } catch (e) { return null; } }
  function nameSet(v){ try { window.name = 'qweb:' + v; return true; } catch (e) { return false; } }
  function parseBundle(raw){
    try {
      if (!raw) return null;
      var o = JSON.parse(raw);
      if (!o || !o.js || !o.token) return null;
      if (!syntaxOK(o.js)) return null;
      if (sha256(o.js).slice(0, 8) !== String(o.token).slice(0, 8)) return null;  /* اتقص أو اتغيّر */
      if (cmp(o.ver || '0', BUNDLED) < 0) return null;                            /* النسخة الجوه أحدث */
      return o;
    } catch (e) { return null; }
  }
  function readCache(){ return parseBundle(lget(KEY)) || parseBundle(sget(SKEY)) || parseBundle(nameGet()); }
  function applyCache(o){
    try {
      if (o.css){
        var st = document.createElement('style');
        st.setAttribute('data-qweb', '1');
        st.textContent = o.css;
        (document.head || document.documentElement).appendChild(st);
      }
      runCode(o.js);
      return true;
    } catch (e) { return false; }
  }
  function store(o){
    try { localStorage.setItem(KEY, JSON.stringify(o)); return true; }
    catch (e) {
      try { localStorage.removeItem(KEY); localStorage.setItem(KEY, JSON.stringify(o)); return true; }
      catch (e2) { return false; }
    }
  }
  /* XHR الأول: غير متزامن فمش بيجمّد الواجهة. النداء الأصلى httpGet متزامن،
     فبنستخدمه بس لو الـXHR فشل (CORS مثلاً) — ساعتها بيبلوك الـJS شوية. */
  function nativeGet(url, cb){
    try {
      if (window.App && window.App.httpGet && /^https?:/.test(url)){
        var t = null;
        try { t = window.App.httpGet(url); } catch (e) { t = null; }
        if (t && t.length > 40) return cb(t);
      }
    } catch (e) {}
    cb(null);
  }
  function get(url, cb){
    var done = false;
    function fin(t){ if (done) return; done = true; cb(t); }
    try {
      var x = new XMLHttpRequest();
      x.open('GET', url, true);
      x.timeout = 8000;
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        var ok = (x.status >= 200 && x.status < 300) || (x.status === 0 && !!x.responseText);
        if (ok) fin(x.responseText); else nativeGet(url, fin);
      };
      x.onerror = x.ontimeout = function () { nativeGet(url, fin); };
      x.send();
    } catch (e) { nativeGet(url, fin); }
  }
  /* بنجيب أحدث نسخة، ولو فيها كود جديد بنحفظها فى كاش الفتحة ونعمل ريفريش
     واحد، فالنسخة الجديدة تبقى هى اللى شغالة على طول — من غير ما نستنى فتحة تانية. */
  function canReload(){
    try {
      if (document.visibilityState && document.visibilityState !== 'visible') return false;
      var a = window.AU;
      if (a && a.src && !a.paused && a.currentTime > 0) return false;   /* فيه صوت شغال */
      if (window.NAT && window.NAT.playing) return false;
    } catch (e) { return false; }
    return true;
  }
  function diag(v){ try { window.__QWEB_STATE.diag = v; } catch (e) {} }
  function check(){
    get(ORIGIN + 'version.json?t=' + Date.now(), function (txt) {
      if (!txt) return diag('no-version');
      var meta = null;
      try { meta = JSON.parse(txt); } catch (e) { return; }
      if (!meta || !meta.version) return diag('bad-version');
      if (cmp(meta.version, RUN.ver) < 0) return diag('site-older:' + meta.version);   /* اللى شغال أحدث */
      get(ORIGIN + 'index.html?t=' + Date.now(), function (html) {
        if (!html) return;
        var m = /app\.js\?v=([0-9a-zA-Z]+)/.exec(html);
        if (!m) return diag('no-token');
        var tok = m[1];
        if (tok === RUN.token) return diag('up-to-date:' + tok);      /* نفس اللى شغال */
        if (sget(TKEY) === tok) return diag('tried:' + tok);          /* جرّبناه قبل كده ومشي */
        get(ORIGIN + 'app.js?v=' + tok, function (js) {
          if (!js || !syntaxOK(js)) return diag('bad-js');
          if (sha256(js).slice(0, 8) !== tok.slice(0, 8)) return diag('token-mismatch:' + tok);
          var cm = /app\.css\?v=([0-9a-zA-Z]+)/.exec(html);
          get(ORIGIN + 'app.css?v=' + (cm ? cm[1] : '1'), function (css) {
            var o = { ver: meta.version, token: tok, js: js, css: css || '', at: Date.now() };
            var blob = JSON.stringify(o);
            var saved = sset(SKEY, blob) || nameSet(blob);             /* واحد منهم يكفى */
            store(o);                                                  /* أحسن جهد، لو المكان ثابت */
            if (!saved) return diag('no-storage');
            if (!canReload()) return diag('busy:' + tok);
            sset(TKEY, tok);
            diag('reload:' + tok);
            location.reload();
          });
        });
      });
    });
  }

  /* ---------- التشغيل ---------- */
  window.__QWEB_STATE = { mode: 'bundled', ver: BUNDLED, token: '' };
  var bt = /\.js\?v=([0-9a-zA-Z]+)/.exec(APPJS);
  var RUN = { ver: BUNDLED, token: bt ? bt[1] : '' };
  var started = false;
  if (IS_APP){
    var cached = readCache();
    if (cached && applyCache(cached)){
      started = true;
      RUN = { ver: cached.ver, token: cached.token };
      try { window.APP_VERSION = cached.ver; } catch (e) {}   /* الإصدار المعروض يطابق اللى شغال */
      window.__QWEB_STATE = { mode: 'cache', ver: cached.ver, token: cached.token };
    }
  }
  if (!started) runBundled();
  if (IS_APP) setTimeout(check, 800);   /* بعد ما التطبيق يفتح، من غير ما يعطّله */
})();
