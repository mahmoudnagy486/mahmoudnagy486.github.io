/* شفاء — فحص التحديث في الخلفية.
   يسأل version.json لوحده: عند الفتح، وعند الرجوع للتطبيق، وعند رجوع الشبكة.
   لو فيه نسخة أحدث: نقطة على الترس + سطر في الإعدادات. لو مفيش: مفيش أي حاجة.
   أي فشل (نت مقطوع، 404، رد مش مفهوم، بطء) = سكوت تام، الزرار زي ما هو.
   مش بيسأل أكتر من مرة كل 5 دقايق. */
(function () {
  var EVERY = 5 * 60 * 1000;
  var MIN = 60 * 1000;   // even a forced check waits a minute
  var TIMEOUT = 8000;
  var last = 0, running = false, shown = null;

  function current() { return window.SHAFA_APP_VERSION || null; }

  function newer(server, local) {
    if (!server) return false;
    if (!local) return false;
    if (server === local) return false;
    // 0.4.17 vs 0.4.9: compare numerically so 0.4.10 > 0.4.9
    var a = String(server).split('.').map(function (x) { return parseInt(x, 10) || 0; });
    var b = String(local).split('.').map(function (x) { return parseInt(x, 10) || 0; });
    for (var i = 0; i < Math.max(a.length, b.length); i++) {
      var x = a[i] || 0, y = b[i] || 0;
      if (x !== y) return x > y;
    }
    return false;
  }

  function gearDot(on) {
    var g = document.getElementById('shafa-gear');
    if (!g) return;
    var d = g.querySelector('.gear-dot');
    if (on) {
      if (!d) { d = document.createElement('i'); d.className = 'gear-dot'; g.appendChild(d); }
      g.classList.add('has-upd');
    } else if (d) {
      d.remove();
      g.classList.remove('has-upd');
    }
  }

  function settingsLine(ver) {
    var out = document.getElementById('updout');
    var btn = document.getElementById('upd');
    if (!out || !btn) return;
    if (!ver) {
      var old = document.getElementById('updauto');
      if (old) old.remove();
      return;
    }
    if (document.getElementById('updauto')) return;
    var p = document.createElement('p');
    p.id = 'updauto';
    p.className = 'mut ok';
    p.style.marginTop = '8px';
    p.textContent = 'فيه نسخة جديدة (' + ver + ') — دوس «شوف لو فيه تحديث» عشان تاخدها.';
    btn.parentNode.insertBefore(p, btn);
  }

  function apply(ver) {
    shown = ver;
    gearDot(!!ver);
    settingsLine(ver);
    try { window.dispatchEvent(new CustomEvent('shafa:update-available', { detail: { version: ver } })); } catch (e) {}
  }

  function check(force) {
    var now = Date.now();
    if (running) return;
    if (now - last < (force ? MIN : EVERY)) return;
    if (navigator.onLine === false) return;      // offline: silent
    if (!current()) return;
    running = true;
    last = now;
    var ctrl = (typeof AbortController === 'function') ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, TIMEOUT);
    var done = function () { clearTimeout(timer); running = false; };
    try {
      fetch('version.json?ts=' + now, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined })
        .then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); })
        .then(function (v) {
          done();
          if (!v || !v.version) return;          // malformed: silent
          apply(newer(v.version, current()) ? v.version : null);
        })
        .catch(function () { done(); });          // any failure: silent
    } catch (e) { done(); }
  }

  window.SHAFA_UPD = { check: check, available: function () { return shown; } };

  document.addEventListener('DOMContentLoaded', function () {
    var g = document.getElementById('shafa-gear');
    if (g && !g.querySelector('.gear-dot')) {
      var st = document.createElement('style');
      st.textContent = '.gearbtn{position:relative}.gear-dot{position:absolute;top:4px;left:5px;width:8px;height:8px;border-radius:50%;background:var(--red);border:1.5px solid var(--card);display:block}';
      document.head.appendChild(st);
    }
    setTimeout(function () { check(true); }, 2500);
  });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) check(false);
  });
  window.addEventListener('online', function () { check(true); });
  window.addEventListener('focus', function () { check(false); });
})();
