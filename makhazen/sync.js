/* المزامنة والنسخة الاحتياطية: كل التقدم والشهادات فى كود واحد */
(function () {
  var KEY = 'mk_game_v1';
  var CFG = 'makhazen.sync';
  var PREFIX = 'MK1-';

  /* ---------- قراءة/كتابة حالة اللعبة ---------- */
  function readGame() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function writeGame(g) { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch (e) { } }
  function readCfg() { try { return JSON.parse(localStorage.getItem(CFG) || '{}') || {}; } catch (e) { return {}; } }
  function writeCfg(c) { try { localStorage.setItem(CFG, JSON.stringify(c)); } catch (e) { } }

  function payload() {
    var g = readGame();
    var st = {};
    try { st = JSON.parse(localStorage.getItem('makhazen.settings') || '{}') || {}; } catch (e) { }
    return {
      v: 1,
      t: Date.now(),
      lq: g.lq || {},
      lv: g.lv || {},
      fin: g.fin || {},
      certs: g.certs || [],
      xp: g.xp || 0,
      coins: g.coins || 0,
      streak: g.streak || 0,
      best: g.best || 0,
      gday: g.gday || '',
      gcount: g.gcount || 0,
      gtarget: g.gtarget || 3,
      name: st.name || st.full || ''
    };
  }

  function maxNum(a, b) { return Math.max(+a || 0, +b || 0); }

  /* دمج: الأحدث والأعلى بيفوز، والشهادات بتتجمع */
  function merge(a, b) {
    if (!a) return b;
    if (!b) return a;
    var out = {};
    out.v = 1;
    out.t = Date.now();
    out.lq = {};
    var k, id;
    for (k in (a.lq || {})) out.lq[k] = a.lq[k];
    for (id in (b.lq || {})) {
      var x = out.lq[id], y = b.lq[id];
      if (!x) { out.lq[id] = y; continue; }
      out.lq[id] = {
        pct: maxNum(x.pct, y.pct),
        stars: maxNum(x.stars, y.stars),
        passed: (x.passed || y.passed) ? 1 : 0
      };
    }
    out.lv = {};
    for (k in (a.lv || {})) out.lv[k] = a.lv[k];
    for (id in (b.lv || {})) {
      var sa = out.lv[id] || {}, sb = b.lv[id] || {}, sm = {};
      for (k in sa) sm[k] = sa[k];
      for (k in sb) {
        if (!sm[k]) { sm[k] = sb[k]; continue; }
        sm[k] = { stars: maxNum(sm[k].stars, sb[k].stars), pct: maxNum(sm[k].pct, sb[k].pct), done: (sm[k].done || sb[k].done) ? 1 : 0 };
      }
      out.lv[id] = sm;
    }
    out.fin = {};
    for (k in (a.fin || {})) out.fin[k] = a.fin[k];
    for (id in (b.fin || {})) {
      var fa = out.fin[id], fb = b.fin[id];
      if (!fa) { out.fin[id] = fb; continue; }
      out.fin[id] = { stars: maxNum(fa.stars, fb.stars), pct: maxNum(fa.pct, fb.pct) };
    }
    var seen = {}, certs = [];
    (a.certs || []).concat(b.certs || []).forEach(function (c) {
      if (!c) return;
      var r = c.ref || (c.secId + '|' + c.date);
      if (seen[r]) return;
      seen[r] = 1; certs.push(c);
    });
    out.certs = certs;
    out.xp = maxNum(a.xp, b.xp);
    out.coins = maxNum(a.coins, b.coins);
    out.streak = maxNum(a.streak, b.streak);
    out.best = maxNum(a.best, b.best);
    out.gday = (a.gday || '') > (b.gday || '') ? a.gday : b.gday;
    out.gcount = out.gday === a.gday ? maxNum(a.gcount, b.gcount) : (b.gcount || 0);
    out.gtarget = b.gtarget || a.gtarget || 3;
    out.name = a.name || b.name || '';
    return out;
  }

  function apply(p) {
    if (!p || p.v !== 1) return false;
    var g = readGame();
    var m = merge(payload(), p);
    g.lq = m.lq; g.lv = m.lv; g.fin = m.fin; g.certs = m.certs;
    g.xp = m.xp; g.coins = m.coins; g.streak = m.streak; g.best = m.best;
    g.gday = m.gday; g.gcount = m.gcount; g.gtarget = m.gtarget;
    writeGame(g);
    if (m.name) {
      try {
        var st = JSON.parse(localStorage.getItem('makhazen.settings') || '{}') || {};
        if (!st.name) { st.name = m.name; localStorage.setItem('makhazen.settings', JSON.stringify(st)); }
      } catch (e) { }
    }
    return true;
  }

  /* ---------- كود النسخة الاحتياطية ---------- */
  function b64encode(bytes) {
    var s = '';
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  function b64decode(str) {
    var s = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (s.length % 4) s += '=';
    var bin = atob(s), out = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function gzip(str) {
    if (!window.CompressionStream) return Promise.resolve(null);
    try {
      var cs = new CompressionStream('gzip');
      var w = cs.writable.getWriter();
      w.write(new TextEncoder().encode(str));
      w.close();
      return new Response(cs.readable).arrayBuffer().then(function (buf) { return new Uint8Array(buf); });
    } catch (e) { return Promise.resolve(null); }
  }
  function gunzip(bytes) {
    if (!window.DecompressionStream) return Promise.reject(new Error('no gunzip'));
    var ds = new DecompressionStream('gzip');
    var w = ds.writable.getWriter();
    w.write(bytes);
    w.close();
    return new Response(ds.readable).text();
  }

  function exportCode() {
    var json = JSON.stringify(payload());
    return gzip(json).then(function (gz) {
      if (gz) return PREFIX + 'z' + b64encode(gz);
      return PREFIX + 'j' + b64encode(new TextEncoder().encode(json));
    });
  }
  function importCode(code) {
    code = String(code || '').trim().replace(/\s+/g, '');
    if (code.indexOf(PREFIX) !== 0) return Promise.reject(new Error('كود مش مفهوم'));
    var kind = code.charAt(PREFIX.length);
    var body = code.slice(PREFIX.length + 1);
    var bytes = b64decode(body);
    var p = kind === 'z' ? gunzip(bytes).then(function (t) { return JSON.parse(t); })
      : Promise.resolve(JSON.parse(new TextDecoder().decode(bytes)));
    return p.then(function (obj) {
      if (!apply(obj)) throw new Error('البيانات مش سليمة');
      return true;
    });
  }

  /* ---------- المزامنة (تلقائية بالكامل طول ما فيه نت) ---------- */
  var API = null;
  var GAP = 1500;              /* مسافة بسيطة بين الطلبات */
  var PULL_EVERY = 120000;     /* سحب تلقائى كل دقيقتين */
  var STORE = 'https://jsonstorage.com/';

  /* مخزن JSON مجانى من غير تسجيل: الكود = معرّف المخزن، والمفتاح بيتحفظ جواه
     عشان أى جهاز تانى بنفس الكود يقدر يكتب */
  function jsBackend() {
    function readBin(id) {
      return fetch(STORE + id, { cache: 'no-store' }).then(function (r) {
        if (r.status === 404 || r.status === 400) return null;
        if (!r.ok) throw new Error('pull ' + r.status);
        return r.json();
      });
    }
    function putBin(id, key, body) {
      return fetch(STORE + id, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'X-Bin-Key': key },
        body: body
      });
    }
    function createBin(body) {
      return fetch(STORE, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: body })
        .then(function (r) {
          if (!r.ok) throw new Error('create ' + r.status);
          return r.json();
        });
    }
    return {
      create: function (p) {
        return createBin(JSON.stringify({ v: 1, p: p })).then(function (j) {
          var cfg = readCfg(); cfg.key = j.key; cfg.code = j.id; cfg.made = 1; cfg.seen = 0; writeCfg(cfg);
          return putBin(j.id, j.key, JSON.stringify({ v: 1, k: j.key, p: p })).then(function (r) {
            if (!r.ok) throw new Error('push ' + r.status);
            return j.id;
          });
        });
      },
      pull: function (c) {
        return readBin(c).then(function (j) {
          if (!j) return null;
          if (j.k) { var cfg = readCfg(); cfg.key = j.k; writeCfg(cfg); }
          if (j.p && j.p.v === 1) return j.p;
          return null;
        });
      },
      push: function (c, p) {
        var cfg = readCfg();
        if (!cfg.key) { var e0 = new Error('no-key'); e0.nokey = 1; return Promise.reject(e0); }
        return putBin(c, cfg.key, JSON.stringify({ v: 1, k: cfg.key, p: p })).then(function (r) {
          if (r.status === 404) { var e = new Error('gone'); e.gone = 1; throw e; }
          if (!r.ok) throw new Error('push ' + r.status);
          return true;
        });
      }
    };
  }

  function setBackend(api) {
    API = api;
    if (!API) return;
    try { window.addEventListener('online', function () { syncNow({ full: true }); }); } catch (e) { }
    try {
      document.addEventListener('visibilitychange', function () {
        if (document.visibilityState === 'visible') syncNow({ full: true });
      });
    } catch (e) { }
  }
  function init() { setBackend(jsBackend()); }
  function code() { return readCfg().code || ''; }
  function setCode(c, locked) { var cfg = readCfg(); cfg.code = String(c || '').trim(); cfg.key = ''; cfg.locked = locked ? 1 : 0; cfg.made = 0; cfg.seen = 1; writeCfg(cfg); }
  function locked() { return !!readCfg().locked; }
  function hasCode() { return !!code(); }
  function available() { return !!API; }
  function newCode() { return code(); }

  /* طابور: طلب واحد كل GAP — عشان الخدمة متزعلش */
  var lastReq = 0, chain = Promise.resolve();
  function spaced(fn) {
    var p = chain.then(function () {
      var wait = Math.max(0, lastReq + GAP - Date.now());
      return new Promise(function (res) { setTimeout(res, wait); });
    }).then(function () { lastReq = Date.now(); return fn(); });
    chain = p.then(function () { }, function () { });
    return p;
  }

  function notify(ok) {
    try { if (window.SYNC && window.SYNC.onchange) window.SYNC.onchange(ok); } catch (e) { }
  }
  function refresh() {
    try { if (window.__MK && window.__MK.render) window.__MK.render(); } catch (e) { }
  }

  var running = false;
  function syncNow(opts) {
    if (!API) return Promise.resolve({ ok: false, reason: 'no-backend' });
    if (running) return Promise.resolve({ ok: false, reason: 'busy' });
    var full = !opts || opts.full !== false;
    var cfg0 = readCfg();
    if (full && cfg0.lastPull && Date.now() - cfg0.lastPull < 4000 && !cfg0.dirty) full = false;
    running = true;

    return spaced(function () {
      /* أول مرة: بنعمل مخزن جديد والكود هو معرّفه — من غير أى زرار */
      if (!code()) {
        return API.create(payload()).then(function (id) {
          var cfg = readCfg(); cfg.last = Date.now(); cfg.lastPull = Date.now(); cfg.dirty = 0; cfg.fails = 0; writeCfg(cfg);
          running = false; notify(true); refresh();
          return { ok: true, created: id };
        });
      }
      var c = code(), pulled = false;
      var pre = full ? API.pull(c).then(function (remote) {
        var cfg = readCfg(); cfg.lastPull = Date.now(); writeCfg(cfg);
        if (remote) { pulled = true; if (apply(remote)) refresh(); }
      }) : Promise.resolve();
      return pre.then(function () {
        var c0 = readCfg();
        if (pulled && !c0.dirty) {
          c0.last = Date.now(); writeCfg(c0);
          running = false; notify(true);
          return { ok: true, pushed: false };
        }
        return API.push(c, payload());
      }).then(function () {
        var cfg = readCfg(); cfg.last = Date.now(); cfg.dirty = 0; cfg.fails = 0; writeCfg(cfg);
        running = false; notify(true);
        return { ok: true };
      }).catch(function (e) {
        var cfg = readCfg(); cfg.dirty = 1; cfg.fails = (+cfg.fails || 0) + 1; writeCfg(cfg);
        running = false; notify(false);
        /* المخزن انتهى أو الكود مش موجود: بنعمل مخزن جديد بكود جديد */
        if (e && (e.gone || e.nokey) && !pulled && full && !readCfg().locked) {
          return API.create(payload()).then(function (id) {
            var c2 = readCfg(); c2.last = Date.now(); c2.dirty = 0; c2.fails = 0; writeCfg(c2);
            notify(true); refresh();
            return { ok: true, created: id };
          }).catch(function () { return { ok: false, reason: String((e && e.message) || e) }; });
        }
        return { ok: false, reason: String((e && e.message) || e) };
      });
    });
  }

  /* مزامنة تلقائية هادية بعد أى تقدم جديد */
  var tmr = 0;
  function soon(ms) {
    if (!API) return;
    var cfg = readCfg(); cfg.dirty = 1; writeCfg(cfg);
    clearTimeout(tmr);
    tmr = setTimeout(function () { syncNow({ full: false }); }, ms || 6000);
  }
  setInterval(function () {
    var cfg = readCfg();
    if (cfg.dirty && navigator.onLine !== false) syncNow({ full: true });
  }, 30000);
  setInterval(function () {
    if (document.visibilityState === 'hidden') return;
    if (navigator.onLine === false) return;
    if (!API) return;
    syncNow({ full: true });
  }, PULL_EVERY);

  setBackend(jsBackend());

  window.SYNC = {
    init: init, soon: soon,
    payload: payload, merge: merge, apply: apply,
    exportCode: exportCode, importCode: importCode,
    setBackend: setBackend, newCode: newCode,
    code: code, setCode: setCode, hasCode: hasCode, available: available,
    syncNow: syncNow,
    last: function () { return readCfg().last || 0; },
    fresh: function () { var c = readCfg(); return !!c.made && !c.seen && !c.locked; },
    locked: locked,
    markSeen: function () { var c = readCfg(); c.seen = 1; writeCfg(c); },
    dirty: function () { return !!readCfg().dirty; }
  };
})();
