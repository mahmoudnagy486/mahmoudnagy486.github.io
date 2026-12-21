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

  /* ---------- المزامنة (بتتفعّل لما يكون فيه خادم متاح) ---------- */
  var API = null; /* { pull(code), push(code, payload) } */

  function setBackend(api) { API = api; }
  function code() { return readCfg().code || ''; }
  function setCode(c) { var cfg = readCfg(); cfg.code = String(c || '').trim(); writeCfg(cfg); }
  function hasCode() { return !!code(); }
  function available() { return !!API; }

  function newCode() {
    var A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    var rnd = new Uint8Array(10);
    if (window.crypto && crypto.getRandomValues) crypto.getRandomValues(rnd);
    else for (var i = 0; i < 10; i++) rnd[i] = Math.floor(Math.random() * 256);
    for (var j = 0; j < 10; j++) s += A.charAt(rnd[j] % A.length);
    return 'MK-' + s.slice(0, 5) + '-' + s.slice(5);
  }

  function syncNow() {
    if (!API || !code()) return Promise.resolve({ ok: false, reason: 'no-backend' });
    var c = code();
    return API.pull(c).then(function (remote) {
      if (remote) apply(remote);
      return API.push(c, payload());
    }).then(function () {
      var cfg = readCfg(); cfg.last = Date.now(); writeCfg(cfg);
      return { ok: true };
    }).catch(function (e) { return { ok: false, reason: String(e && e.message || e) }; });
  }

  window.SYNC = {
    payload: payload, merge: merge, apply: apply,
    exportCode: exportCode, importCode: importCode,
    setBackend: setBackend, newCode: newCode,
    code: code, setCode: setCode, hasCode: hasCode, available: available,
    syncNow: syncNow,
    last: function () { return readCfg().last || 0; }
  };
})();
