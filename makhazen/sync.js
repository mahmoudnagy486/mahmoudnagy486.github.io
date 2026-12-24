/* المزامنة والنسخة الاحتياطية: كل التقدم والشهادات فى كود واحد */
(function () {
  var KEY = 'mk_game_v1';
  var CFG = 'makhazen.sync';
  var SET = 'makhazen.settings';
  var PREFIX = 'MK1-';

  /* ---------- قراءة/كتابة حالة اللعبة ---------- */
  function readGame() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch (e) { return {}; } }
  function writeGame(g) { try { localStorage.setItem(KEY, JSON.stringify(g)); } catch (e) { } }
  function readSettings() { try { return JSON.parse(localStorage.getItem(SET) || '{}') || {}; } catch (e) { return {}; } }
  function writeSettings(s) { try { localStorage.setItem(SET, JSON.stringify(s)); } catch (e) { } }
  function readCfg() { try { return JSON.parse(localStorage.getItem(CFG) || '{}') || {}; } catch (e) { return {}; } }
  function writeCfg(c) { try { localStorage.setItem(CFG, JSON.stringify(c)); } catch (e) { } }

  function payload() {
    var g = readGame();
    var st = readSettings();
    return {
      v: 1,
      sid: code(),                 /* حساب المزامنة جوه الكود: كود واحد يربط ويسترجع */
      t: Date.now(),
      lq: g.lq || {},
      lv: g.lv || {},
      fin: g.fin || {},
      lessons: g.lessons || {},
      certs: g.certs || [],
      xp: g.xp || 0,
      coins: g.coins || 0,
      streak: g.streak || 0,
      best: g.best || 0,
      gday: g.gday || '',
      gcount: g.gcount || 0,
      gtarget: g.gtarget || 3,
      name: st.name || st.full || '',
      nameAt: +st.nameAt || 0,
      full: st.full || '',
      fullAt: +st.fullAt || 0
    };
  }

  function maxNum(a, b) { return Math.max(+a || 0, +b || 0); }
  function obj(x) { return (x && typeof x === 'object') ? x : {}; }

  /* دمج متعاوض (الترتيب مش مهم) عشان الجهازين يوصلوا لنفس النتيجة */
  function merge(a, b) {
    a = a || {}; b = b || {};
    var out = { v: 1, t: Date.now() };
    var k, id, x, y;

    out.lq = {};
    var lqA = obj(a.lq), lqB = obj(b.lq);
    for (id in lqA) out.lq[id] = lqA[id];
    for (id in lqB) {
      x = out.lq[id]; y = lqB[id];
      if (!x) { out.lq[id] = y; continue; }
      out.lq[id] = {
        pct: maxNum(x.pct, y.pct),
        stars: maxNum(x.stars, y.stars),
        passed: (x.passed || y.passed) ? 1 : 0
      };
    }

    out.lv = {};
    var lvA = obj(a.lv), lvB = obj(b.lv);
    for (k in lvA) out.lv[k] = lvA[k];
    for (id in lvB) {
      var sa = obj(out.lv[id]), sb = obj(lvB[id]), sm = {};
      for (k in sa) sm[k] = sa[k];
      for (k in sb) {
        if (!sm[k]) { sm[k] = sb[k]; continue; }
        sm[k] = { stars: maxNum(sm[k].stars, sb[k].stars), pct: maxNum(sm[k].pct, sb[k].pct), done: (sm[k].done || sb[k].done) ? 1 : 0 };
      }
      out.lv[id] = sm;
    }

    out.fin = {};
    var finA = obj(a.fin), finB = obj(b.fin);
    for (k in finA) out.fin[k] = finA[k];
    for (id in finB) {
      var fa = out.fin[id], fb = finB[id];
      if (!fa) { out.fin[id] = fb; continue; }
      out.fin[id] = { stars: maxNum(fa.stars, fb.stars), pct: maxNum(fa.pct, fb.pct) };
    }

    /* الدروس اللى اتفتحت: اتحاد */
    out.lessons = {};
    var lesA = obj(a.lessons), lesB = obj(b.lessons);
    for (id in lesA) out.lessons[id] = lesA[id];
    for (id in lesB) out.lessons[id] = lesB[id];

    /* الشهادات: اتحاد من غير تكرار */
    var seen = {}, certs = [];
    (Array.isArray(a.certs) ? a.certs : []).concat(Array.isArray(b.certs) ? b.certs : []).forEach(function (c) {
      if (!c) return;
      var r = c.ref || (c.secId + '|' + c.date);
      if (seen[r]) return;
      seen[r] = 1; certs.push(c);
    });
    out.certs = certs.sort(function (p, q) {
      var rp = String(p.ref || (p.secId + '|' + p.date)), rq = String(q.ref || (q.secId + '|' + q.date));
      return rp < rq ? -1 : (rp > rq ? 1 : 0);
    });

    out.xp = maxNum(a.xp, b.xp);
    out.coins = maxNum(a.coins, b.coins);
    out.streak = maxNum(a.streak, b.streak);
    out.best = maxNum(a.best, b.best);
    out.gday = String(a.gday || '') > String(b.gday || '') ? a.gday : b.gday;
    out.gcount = (a.gday === out.gday && b.gday === out.gday) ? maxNum(a.gcount, b.gcount) : (a.gday === out.gday ? maxNum(a.gcount, 0) : maxNum(b.gcount, 0));
    out.gtarget = b.gtarget || a.gtarget || 3;

    /* الاسم: الأحدث تعديلاً بيفوز، ولو مفيش تاريخ نختار نفس القيمة على الجهازين */
    var na = +a.nameAt || 0, nb = +b.nameAt || 0;
    var nmA = String(a.name || ''), nmB = String(b.name || '');
    if (!nmA) { out.name = nmB; out.nameAt = nb; }
    else if (!nmB) { out.name = nmA; out.nameAt = na; }
    else if (nb > na) { out.name = nmB; out.nameAt = nb; }
    else if (na > nb) { out.name = nmA; out.nameAt = na; }
    else { out.name = nmA >= nmB ? nmA : nmB; out.nameAt = na; }

    /* الاسم الثلاثى: الأحدث تعديلاً بيفوز (لوحده، مش مربوط باسم الإشعارات) */
    var fa = +a.fullAt || 0, fb = +b.fullAt || 0;
    var flA = String(a.full || ''), flB = String(b.full || '');
    if (!flA) { out.full = flB; out.fullAt = fb; }
    else if (!flB) { out.full = flA; out.fullAt = fa; }
    else if (fb > fa) { out.full = flB; out.fullAt = fb; }
    else if (fa > fb) { out.full = flA; out.fullAt = fa; }
    else { out.full = flA >= flB ? flA : flB; out.fullAt = fa; }
    /* لو الاسم المختصر فاضى والثلاثى موجود، ناخد أول كلمة منه */
    if (!out.name && out.full) { out.name = String(out.full).trim().split(/\s+/)[0]; out.nameAt = out.fullAt; }

    out.t = Math.max(+a.t || 0, +b.t || 0);
    /* ترتيب ثابت للمفاتيح: نفس النتيجة على الجهازين بالحرف */
    function sortedObj(o) { var r = {}, ks = Object.keys(o || {}).sort(), i; for (i = 0; i < ks.length; i++) r[ks[i]] = o[ks[i]]; return r; }
    out.lq = sortedObj(out.lq); out.lv = sortedObj(out.lv); out.fin = sortedObj(out.fin); out.lessons = sortedObj(out.lessons);
    return out;
  }

  function reloadApp() {
    try { if (window.GAME && window.GAME.reload) window.GAME.reload(); } catch (e) { }
    try {
      var cur = window.__MK && window.__MK.current && window.__MK.current();
      if (cur && (cur.v === 'q2' || cur.v === 'settings')) return;   /* مش بنقاطع اختبار شغال ولا بنمسح رسالة الإعدادات */
      if (window.__MK && window.__MK.render) window.__MK.render();
    } catch (e2) { }
  }

  function apply(p) {
    if (!p || p.v !== 1) return false;
    var m = merge(payload(), p);
    /* مفيش جديد؟ مانلمسش الصفحة ولا نعيد الرسم (السحب بقى كل ثوانى) */
    try { if (samePayload(m, payload())) return false; } catch (eS) { }
    var g = readGame();
    g.lq = m.lq; g.lv = m.lv; g.fin = m.fin; g.lessons = m.lessons; g.certs = m.certs;
    g.xp = m.xp; g.coins = m.coins; g.streak = m.streak; g.best = m.best;
    g.gday = m.gday; g.gcount = m.gcount; g.gtarget = m.gtarget;
    writeGame(g);
    var st = readSettings();
    var curAt = +st.nameAt || 0;
    if (m.full && m.full !== st.full && (+m.fullAt || 0) >= (+st.fullAt || 0)) {
      st.full = m.full; st.fullAt = m.fullAt || 0; writeSettings(st);
      try { if (window.__MK && window.__MK.reloadSettings) window.__MK.reloadSettings(); } catch (e) { }
    }
    if (m.name && m.name !== st.name && (+m.nameAt || 0) >= curAt) {
      st.name = m.name; st.nameAt = m.nameAt || 0; writeSettings(st);
      try { if (window.__MK && window.__MK.reloadSettings) window.__MK.reloadSettings(); } catch (e) { }
    }
    reloadApp();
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
  var ARD = '٠١٢٣٤٥٦٧٨٩';
  function arNum(x) { return String(x).replace(/[0-9]/g, function (d) { return ARD[+d]; }); }
  /* أخطاء الكود: نوع واضح + الأرقام، عشان الرسالة تبقى عربية ومحددة */
  function codeErr(kind, got, want) { var e = new Error(kind === 'short' ? 'الكود ناقص' : 'الكود مش سليم'); e.mk = kind; e.got = +got || 0; e.want = +want || 0; return e; }
  function codeMsg(e) {
    var k = (e && e.mk) || '';
    if (k === 'short') return 'الكود ناقص — ' + arNum(e.got) + ' حرف بدل ' + arNum(e.want) + '. اضغط «انسخ كود النسخة» على الجهاز التاني وانسخه كامل.';
    if (k === 'bad' || k === 'noprefix') return 'الكود مش سليم — راجع إنك نسخته كامل (لازم يبدأ بـMK1-).';
    return (e && e.message) ? String(e.message) : 'الكود مش سليم — راجع إنك نسخته كامل.';
  }
  function gzip(str) {
    if (!window.CompressionStream) return Promise.resolve(null);
    try {
      var cs = new CompressionStream('gzip');
      var w = cs.writable.getWriter();
      var p1 = w.write(new TextEncoder().encode(str)); if (p1 && p1.catch) p1.catch(function () { });
      var p2 = w.close(); if (p2 && p2.catch) p2.catch(function () { });
      return new Response(cs.readable).arrayBuffer().then(function (buf) { return new Uint8Array(buf); }).catch(function () { return null; });
    } catch (e) { return Promise.resolve(null); }
  }
  function gunzip(bytes) {
    if (!window.DecompressionStream) return Promise.reject(codeErr('bad'));
    try {
      var ds = new DecompressionStream('gzip');
      var w = ds.writable.getWriter();
      var p1 = w.write(bytes); if (p1 && p1.catch) p1.catch(function () { });
      var p2 = w.close(); if (p2 && p2.catch) p2.catch(function () { });
      return new Response(ds.readable).text().catch(function () { throw codeErr('bad'); });
    } catch (e) { return Promise.reject(codeErr('bad')); }
  }

  /* نسخة الكود: نشيل أى حاجة بتتكوّل تانى (سجلات فاضية، تواريخ، خانات null) قبل الضغط */
  function compactPayload() {
    var p = payload(), k, r, lq = {}, lv = {}, fin = {}, les = {};
    for (k in p.lq) { r = p.lq[k] || {}; if ((+r.passed) || (+r.pct) || (+r.stars)) lq[k] = { pct: +r.pct || 0, stars: +r.stars || 0, passed: +r.passed ? 1 : 0 }; }
    p.lq = lq;
    for (k in p.lv) { r = p.lv[k] || {}; if (r && typeof r === 'object' && Object.keys(r).length) lv[k] = r; }
    p.lv = lv;
    for (k in p.fin) { r = p.fin[k] || {}; if ((+r.pct) || (+r.stars)) fin[k] = { pct: +r.pct || 0, stars: +r.stars || 0 }; }
    p.fin = fin;
    for (k in p.lessons) { if (p.lessons[k]) les[k] = p.lessons[k]; }
    p.lessons = les;
    if (!p.name) delete p.name;
    if (!p.full) delete p.full;
    if (!p.nameAt) delete p.nameAt;
    if (!p.fullAt) delete p.fullAt;
    delete p.t;
    return p;
  }
  /* آخر الكود طوله الكامل (٥ خانات: ~NNNN) — لو النسخ اتقطع بنقول للمستخدم ناقص كام حرف بالظبط */
  function withLen(base) {
    var total = base.length + 5;
    return base + '~' + ('0000' + total).slice(-4);
  }
  function exportCode() {
    var json = JSON.stringify(compactPayload());
    return gzip(json).then(function (gz) {
      if (gz) return withLen(PREFIX + 'z' + b64encode(gz));
      return withLen(PREFIX + 'j' + b64encode(new TextEncoder().encode(json)));
    });
  }
  /* فحص الكود قبل فك الضغط: بيبدأ بـMK1-، الطول مطابق للطول المكتوب فى آخر الكود، والحروف سليمة */
  function parseCode(code) {
    var s = String(code || '').replace(/\s+/g, '');
    if (s.indexOf(PREFIX) !== 0) return { err: codeErr('noprefix', s.length, 0) };
    var want = 0, m = /~(\d{4})$/.exec(s);
    if (m) { want = +m[1]; s = s.slice(0, s.length - 5); }
    var got = s.length + (want ? 5 : 0);
    if (want && got < want) return { err: codeErr('short', got, want) };
    if (want && got > want) return { err: codeErr('bad', got, want) };
    var kind = s.charAt(PREFIX.length);
    if (kind !== 'z' && kind !== 'j') return { err: codeErr('bad', got, want) };
    var body = s.slice(PREFIX.length + 1);
    if (!body) return { err: codeErr('short', got, want || got + 1) };
    if (!/^[A-Za-z0-9\-_]+$/.test(body)) return { err: codeErr('bad', got, want) };
    var bytes;
    try { bytes = b64decode(body); } catch (e) { return { err: codeErr('bad', got, want) }; }
    if (kind === 'z' && !(bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b)) return { err: codeErr(want ? 'short' : 'bad', got, want) };
    return { kind: kind, bytes: bytes, want: want, got: got };
  }
  function importCode(code) {
    var p0 = parseCode(code);
    if (p0.err) return Promise.reject(p0.err);
    var kind = p0.kind, bytes = p0.bytes, want = p0.want, got = p0.got;
    var p = kind === 'z' ? gunzip(bytes).catch(function () { throw codeErr('bad', got, want); })
      : Promise.resolve().then(function () { return new TextDecoder().decode(bytes); });
    return p.then(function (txt) {
      var obj2 = null;
      try { obj2 = JSON.parse(txt); } catch (e) { throw codeErr('bad', got, want); }
      if (!obj2) throw new Error('البيانات مش سليمة');
      /* الكود بيشيل حساب المزامنة بتاعه: نربط الجهاز بيه على طول */
      var sid = cleanCode(String(obj2.sid || ''));
      if (sid) {
        var c0 = readCfg();
        c0.code = sid; c0.made = 1; c0.seen = 1; c0.joined = 1; c0.locked = 0;
        c0.err = ''; c0.fails = 0; c0.recreated = 0;
        writeCfg(c0);
        try { nativeSave(sid); } catch (e) { }
      }
      if (!apply(obj2)) throw new Error('البيانات مش سليمة');
      /* ممنوع أى pull يمسح اللى لسه اترجع: ١٠ دقايق push بس */
      var c1 = readCfg();
      c1.dirty = 1;
      c1.noPullUntil = Date.now() + 600000;
      writeCfg(c1);
      return true;
    });
  }

  /* ---------- المزامنة (تلقائية بالكامل طول ما فيه نت) ---------- */
  var API = null;
  var GAP = 1200;              /* مسافة بسيطة بين الطلبات */
  var PULL_EVERY = 6000;       /* سحب تلقائى كل ٦ ثوانى طول ما التطبيق مفتوح — الجهازين يبقوا إيد واحدة */
  var STORE = 'https://jsonstorage.com/';
  var DAY = 86400000;

  /* مخزن JSON مجانى من غير تسجيل: الكود = معرّف المخزن، والمفتاح بيتحفظ جواه
     عشان أى جهاز تانى بنفس الكود يقدر يكتب */
  function jsBackend() {
    function readBin(id) {
      var u = STORE + id + '?t=' + Date.now() + '-' + Math.random().toString(36).slice(2, 8);
      return fetch(u, { cache: 'no-store' })
        .then(function (r) {
          if (r.status === 404 || r.status === 410 || r.status === 400) return null;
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
          var cfg = readCfg();
          if (cfg.code && cfg.code !== j.id) { cfg.prevCode = cfg.code; cfg.changedAt = Date.now(); }
          cfg.key = j.key; cfg.code = j.id; cfg.made = 1; cfg.seen = 0; writeCfg(cfg);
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
          if (r.status === 403) { var e2 = new Error('key'); e2.keybad = 1; throw e2; }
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
  function cleanCode(c) {
    c = String(c || '').trim();
    var m = c.match(/jsonstorage\.com\/([A-Za-z0-9_-]{4,})/);
    if (m) c = m[1];
    return c.replace(/\s+/g, '');
  }
  /* ملف صغير على التخزين المشترك بيحمل الكود، عشان يفضل موجود بعد إلغاء التثبيت.
     الويب مالوش جسر، فبيرجع فاضى وبنكمل بالكود العشوائى زى الأول. */
  function nativeLoad() {
    try { if (window.Native && window.Native.loadSyncCode) return cleanCode(String(window.Native.loadSyncCode() || '')); } catch (e) { }
    return '';
  }
  function nativeSave(c) {
    try { if (window.Native && window.Native.saveSyncCode && c) window.Native.saveSyncCode(String(c)); } catch (e) { }
  }

  function code() { return readCfg().code || ''; }
  function setCode(c, locked) { var cfg = readCfg(); cfg.code = cleanCode(c); cfg.key = ''; cfg.locked = locked ? 1 : 0; cfg.made = 0; cfg.seen = 1; cfg.err = ''; cfg.dirty = 1; writeCfg(cfg); }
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

  var runningP = null;
  function samePayload(a, b) {
    if (!a || !b) return false;
    function stab(x) {
      if (Array.isArray(x)) return '[' + x.map(stab).join(',') + ']';
      if (x && typeof x === 'object') {
        var ks = Object.keys(x).sort();
        return '{' + ks.map(function (k) { return JSON.stringify(k) + ':' + stab(x[k]); }).join(',') + '}';
      }
      return JSON.stringify(x);
    }
    function norm(x) {
      var o = {};
      for (var k in x) if (k !== 't') o[k] = x[k];
      return stab(o);
    }
    return norm(a) === norm(b);
  }

  /* أول مرة: بنعمل مخزن جديد والكود هو معرّفه — من غير أى زرار */
  function createIdentity() {
    return API.create(payload()).then(function (id) {
      var cfg = readCfg(); cfg.last = Date.now(); cfg.lastPull = Date.now(); cfg.lastWrite = Date.now(); cfg.dirty = 0; cfg.fails = 0; cfg.err = ''; writeCfg(cfg);
      nativeSave(cfg.code);
      notify(true);
      return { ok: true, created: id };
    });
  }

  function syncNow(opts) {
    if (!API) return Promise.resolve({ ok: false, reason: 'no-backend' });
    if (runningP) return runningP;
    var cfg0 = readCfg();
    runningP = spaced(function () {
      if (!code()) {
        var f = nativeLoad();               /* الكود المحفوظ على الموبايل قبل أى كود جديد */
        if (f) { var cN = readCfg(); cN.code = f; cN.made = 1; cN.seen = 1; cN.dirty = 1; writeCfg(cN); }
      }
      if (!code()) return createIdentity();
      var c = code();
      var cf = readCfg();
      if (cf.noPullUntil && Date.now() < cf.noPullUntil) {
        /* بعد استرجاع كود: الحالة المحلية هى الصحيحة — بنرفعها ومش بنسحب */
        return API.push(c, payload()).then(function () {
          var c9 = readCfg();
          c9.last = Date.now(); c9.lastWrite = Date.now();
          c9.dirty = 0; c9.fails = 0; c9.err = ''; c9.noPullUntil = 0;
          writeCfg(c9);
          notify(true);
          return { ok: true, pushed: true, merged: false };
        }).catch(function (e) {
          var c8 = readCfg();
          c8.err = 'retry';
          writeCfg(c8);
          notify(false);
          return { ok: false, reason: 'offline' };
        });
      }
      return API.pull(c).then(function (remote) {
        var cfg = readCfg();
        cfg.lastPull = Date.now(); cfg.err = ''; writeCfg(cfg);
        if (remote) apply(remote);
        var merged = payload();
        var changed = !remote || !samePayload(merged, remote);
        var stale = Date.now() - (+cfg.lastWrite || 0) > DAY;   /* تجديد عمر المخزن */
        if (opts && opts.renew) stale = true;
        if (!changed && !stale && !cfg.dirty) {
          var c2 = readCfg(); c2.last = Date.now(); c2.dirty = 0; c2.fails = 0; writeCfg(c2);
          notify(true);
          return { ok: true, pushed: false, merged: !!remote };
        }
        return API.push(c, merged).then(function () {
          var c3 = readCfg(); c3.last = Date.now(); c3.lastWrite = Date.now(); c3.dirty = 0; c3.fails = 0; c3.err = ''; writeCfg(c3);
          notify(true);
          return { ok: true, pushed: true, merged: !!remote };
        });
      }).catch(function (e) {
        var cfg = readCfg();
        var msg = String((e && e.message) || e);
        /* المخزن مش موجود (انتهت صلاحيته أو الكود غلط) */
        if (e && (e.gone || (msg === 'pull 404'))) {
          /* مش بنحكم من أول مرة: بنستنى شوية ونجرب تانى — ممكن يكون قطع نت أو
             السيرفر لسه بيجهّز المخزن. الكود القديم بيتعرض للمستخدم لو اتغيّر. */
          var tries = (+cfg.fails || 0);
          if (tries < 2) {
            cfg.fails = tries + 1; cfg.dirty = 1; cfg.err = 'retry'; writeCfg(cfg);
            notify(false);
            return new Promise(function (res) {
              setTimeout(function () { res(syncNow({ full: true })); }, 4000 + tries * 6000);
            });
          }
          if (cfg.key) {                      /* الجهاز صاحب الحساب: يعمل مخزن جديد بكود جديد */
            return createIdentity().then(function (r) {
              var c4 = readCfg(); c4.recreated = 1; c4.err = 'recreated'; c4.fails = 0; writeCfg(c4);
              notify(false);
              return { ok: true, recreated: r.created };
            });
          }
          cfg.err = 'missing'; cfg.dirty = 1; writeCfg(cfg);
          notify(false);
          return { ok: false, reason: 'missing' };
        }
        cfg.dirty = 1; cfg.fails = (+cfg.fails || 0) + 1; cfg.err = msg; writeCfg(cfg);
        notify(false);
        return { ok: false, reason: msg };
      });
    });
    var p = runningP;
    var done = function () { if (runningP === p) runningP = null; };
    p.then(done, done);
    return p;
  }

  /* ربط الجهاز بكود جهاز تانى: بنقرا بيانات الكود وندمجها ونرفع المدموج */
  function link(c) {
    c = cleanCode(c);
    if (!c) return Promise.resolve({ ok: false, reason: 'empty' });
    var cfg = readCfg();
    cfg.code = c; cfg.key = ''; cfg.made = 0; cfg.seen = 1; cfg.locked = 0; cfg.joined = 1; cfg.dirty = 1; cfg.err = ''; cfg.fails = 0;
    writeCfg(cfg);
    return syncNow({ full: true }).then(function (r) {
      /* السيرفر بياخد ثوانى لحد ما النسخة الجديدة تظهر لكل الأجهزة: بنعيد المحاولة بسرعة */
      [3000, 10000, 25000, 50000].forEach(function (ms) { setTimeout(function () { syncNow({ full: true }); }, ms); });
      return r;
    });
  }

  /* رفع فورى مضمون: بنرفع، وبعدين بنقرا من السيرفر ونتأكد إن النسخة وصلت فعلًا قبل ما نعرض الكود */
  function pushNow() {
    if (!API) return Promise.resolve({ ok: false, reason: 'no-backend' });
    if (!code()) {
      return createIdentity().then(function (r) {
        if (!r || !r.ok) return { ok: false, reason: 'create-failed' };
        var p0 = payload();
        return { ok: true, created: true, code: code(), xp: +p0.xp || 0, certs: (p0.certs || []).length };
      }).catch(function () { return { ok: false, reason: 'create-failed' }; });
    }
    var c = code(), me = payload();
    function pullT() {
      /* السيرفر ساعات بيعملّق — مفيش استنزاف بلا نهاية */
      return new Promise(function (res) {
        var done = false;
        var to = setTimeout(function () { if (!done) { done = true; res(null); } }, 4000);
        API.pull(c).then(function (j) { if (!done) { done = true; clearTimeout(to); res(j); } },
          function () { if (!done) { done = true; clearTimeout(to); res(null); } });
      });
    }
    function readBack(tries) {
      return pullT().then(function (j) {
        /* API.pull بيرجّع الـpayload نفسه (مش {p:…}) */
        var remote = (j && j.v === 1) ? j : null;
        var okXp = remote ? ((+remote.xp || 0) >= (+me.xp || 0)) : false;
        var okCerts = remote ? ((remote.certs || []).length >= (me.certs || []).length) : false;
        if (okXp && okCerts) return { ok: true, code: c, xp: +me.xp || 0, certs: (me.certs || []).length };
        if (tries > 0) return new Promise(function (res) { setTimeout(res, 1500); }).then(function () { return readBack(tries - 1); });
        return { ok: false, reason: 'verify-failed' };
      }, function () {
        if (tries > 0) return new Promise(function (res) { setTimeout(res, 1500); }).then(function () { return readBack(tries - 1); });
        return { ok: false, reason: 'verify-failed' };
      });
    }
    return spaced(function () { return API.push(c, me); }).then(function () {
      var cf = readCfg(); cf.last = Date.now(); cf.lastWrite = Date.now(); cf.dirty = 0; cf.fails = 0; cf.err = ''; writeCfg(cf);
      return readBack(2);
    }).then(function (r) {
      if (r && r.ok) { notify(true); return r; }
      return r;
    }).catch(function () {
      var c2 = readCfg(); c2.err = 'retry'; writeCfg(c2);
      return { ok: false, reason: 'push-failed' };
    });
  }

  /* مزامنة تلقائية هادية بعد أى تقدم جديد */
  var tmr = 0;
  function soon(ms) {
    if (!API) return;
    var cfg = readCfg(); cfg.dirty = 1; writeCfg(cfg);
    clearTimeout(tmr);
    tmr = setTimeout(function () { syncNow({ full: false }); }, ms || 800);
  }
  setInterval(function () {
    var cfg = readCfg();
    if (cfg.dirty && navigator.onLine !== false) syncNow({ full: true });
  }, 20000);
  setInterval(function () {
    if (document.visibilityState === 'hidden') return;
    if (navigator.onLine === false) return;
    if (!API) return;
    syncNow({ full: true });
  }, PULL_EVERY);

  setBackend(jsBackend());

  /* تجديد عمر المخزن عند كل فتح للتطبيق: المخازن المجانية بتتمسح بعد ٣٠ يوم
     من آخر كتابة، فبنكتب على الأقل مرة كل ساعة حتى لو مفيش تغيير. */
  var RENEW_MS = 60 * 60 * 1000;
  function touch() {
    if (!API || !code()) return Promise.resolve({ ok: false, reason: 'no-code' });
    nativeSave(code());
    var cfg = readCfg();
    if (cfg.lastWrite && Date.now() - cfg.lastWrite < RENEW_MS) return Promise.resolve({ ok: true, skipped: true });
    return syncNow({ full: true, renew: true });
  }

  window.SYNC = {
    init: init, soon: soon, touch: touch,
    prevCode: function () { return readCfg().prevCode || ''; },
    changedAt: function () { return readCfg().changedAt || 0; },
    payload: payload, merge: merge, apply: apply,
    exportCode: exportCode, importCode: importCode, codeMsg: codeMsg, parseCode: parseCode, pushNow: pushNow,
    setBackend: setBackend, newCode: newCode,
    code: code, setCode: setCode, hasCode: hasCode, available: available,
    syncNow: syncNow, link: link,
    pausePull: function (ms) { var c = readCfg(); c.noPullUntil = Date.now() + (ms || 600000); writeCfg(c); },
    last: function () { return readCfg().last || 0; },
    fresh: function () { var c = readCfg(); return !!c.made && !c.seen; },
    locked: locked,
    joined: function () { return !!readCfg().joined; },
    recreated: function () { return !!readCfg().recreated; },
    error: function () { return readCfg().err || ''; },
    markSeen: function () { var c = readCfg(); c.seen = 1; writeCfg(c); },
    dirty: function () { return !!readCfg().dirty; }
  };
})();
