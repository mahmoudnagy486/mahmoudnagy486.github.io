/* boot.js — داخل الـAPK فقط.
   أول فريم بيرسم النسخة المحلية (اللي جوه التطبيق). بعد كده بنسأل الموقع:
   - لو إصدار الموقع أحدث: بننتقل للموقع عشان التحديث الجديد يوصله من غير تثبيت.
   - لو نفس الإصدار وملفات الويب بالظبط هي هي: بنفضل زي ما إحنا، من غير إعادة تحميل
     ولا رفة على الشاشة.
   - لو الموقع أقدم، أو مفيش نت، أو فيه ملف ناقص/بايتظ: بنفضل على النسخة المحلية. */
(function () {
  'use strict';
  try {
    if (location.protocol !== 'file:') return;
    var LIVE = 'https://mahmoudnagy486.github.io/quraa/';
    var LOCAL_META = 'file:///android_asset/version.js';
    var BUNDLED_APPJS = '32c4f6b7';
    var BUNDLED_APPCSS = '2d012ae1';
    var went = false;

    function parts(v) {
      return String(v || '0').split(/[^0-9]+/).filter(function (x) { return x !== ''; })
        .map(function (x) { return parseInt(x, 10) || 0; });
    }
    function cmp(a, b) {
      var x = parts(a), y = parts(b), n = Math.max(x.length, y.length);
      for (var i = 0; i < n; i++) {
        var p = x[i] || 0, q = y[i] || 0;
        if (p !== q) return p > q ? 1 : -1;
      }
      return 0;
    }
    function get(url, ms, cb) {
      var x = null, done = false;
      function fin(txt) {
        if (done) return;
        done = true;
        try { if (x) x.abort(); } catch (e) {}
        cb(txt || null);
      }
      var timer = setTimeout(function () { fin(null); }, ms);
      try { x = new XMLHttpRequest(); } catch (e) { clearTimeout(timer); return cb(null); }
      x.onreadystatechange = function () {
        if (x.readyState !== 4) return;
        clearTimeout(timer);
        var ok = (x.status >= 200 && x.status < 300) || (x.status === 0 && !!x.responseText);
        fin(ok ? x.responseText : null);
      };
      try { x.open('GET', url, true); x.send(); }
      catch (e) { clearTimeout(timer); fin(null); }
    }
    function jsOk(txt) {
      if (!txt || txt.length < 20000) return false;
      try { new Function(txt); return true; }
      catch (e) { return !(e instanceof SyntaxError); }
    }
    function go() {
      if (went) return;
      went = true;
      try { location.replace(LIVE); } catch (e) {}
    }

    if (navigator.onLine === false) return;
    get(LOCAL_META, 2500, function (localJs) {
      var m = localJs ? /APP_VERSION\s*=\s*['"]([^'"]+)['"]/.exec(localJs) : null;
      var localVer = m ? m[1] : '';
      if (!localVer) return;
      get(LIVE + 'version.json?t=' + Date.now(), 4000, function (metaTxt) {
        var meta = null;
        try { meta = JSON.parse(metaTxt); } catch (e) { return; }
        if (!meta || !meta.version) return;
        var rel = cmp(meta.version, localVer);
        /* إصدار الموقع الأقدم مش سبب نقعد على النسخة القديمة: الموقع بيتحدّث بملفات
           من غير ما رقم الإصدار يتحرك، فالمقارنة الحقيقية هي توكن app.js و app.css.
           الفحص اللي تحت بيتأكد إن الموقع سليم قبل أي انتقال. */
        var pending = 3, html = null, js = null, css = null;
        function decide() {
          if (pending > 0) return;
          if (!html || html.indexOf('app.js') < 0 || html.indexOf('id="view"') < 0) return;
          if (!jsOk(js)) return;
          if (!css || css.length < 1000) return;
          if (rel === 0) {
            var a = /app\.js\?v=([0-9a-zA-Z]+)/.exec(html);
            var s = /app\.css\?v=([0-9a-zA-Z]+)/.exec(html);
            if (a && s && a[1] === BUNDLED_APPJS && s[1] === BUNDLED_APPCSS) return;  /* نفس اللي عندنا */
          }
          go();
        }
        get(LIVE + 'index.html', 5000, function (t) { html = t; pending--; decide(); });
        get(LIVE + 'app.js', 6000, function (t) { js = t; pending--; decide(); });
        get(LIVE + 'app.css', 5000, function (t) { css = t; pending--; decide(); });
      });
    });
  } catch (e) {}
})();
