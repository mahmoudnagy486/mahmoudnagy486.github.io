/* التحديث الموحّد — نفس الشاشة ونفس السلوك في كل التطبيقات.
   خانتين منفصلتين: تحديث المحتوى (بيانات بس) وتحديث كامل (نسخة التطبيق).
   كل تنزيل: نسبة + ميجا + إيقاف حقيقي (إلغاء الطلب) + كمّل من نفس المكان (Range).
   رجوع للنسخة السابقة: بنحتفظ بنسخة من الملفات القديمة قبل أي تحديث.
   ES2017 بسيط، من غير fetch على file://، ومن غير أي CSS حديث. */
(function () {
  'use strict';

  var CFG = window.UPD_CFG || {};
  var APP = CFG.app || 'app';
  var MANIFEST_URL = CFG.manifest || 'content.json';
  var MOUNT = CFG.mount || '#updbox';
  var CACHE = 'upd-' + APP + '-content';
  var PREV = 'upd-' + APP + '-prev';
  var LS = 'upd.' + APP + '.state';
  var LSPREV = 'upd.' + APP + '.prev';
  var FILEMODE = (location.protocol === 'file:');

  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ad(s) {
    return String(s == null ? '' : s).replace(/[0-9]/g, function (c) { return AR.charAt(+c); });
  }
  function num(n) { return ad(String(n == null ? 0 : n)); }
  function mb(b) {
    b = +b || 0;
    if (b < 1024) return num(b) + ' بايت';
    if (b < 1048576) return ad(String(Math.round(b / 1024))) + ' كيلو';
    return ad((b / 1048576).toFixed(1).replace('.', '٫')) + ' ميجا';
  }
  function ver(v) {
    return '<code class="uver">' + esc(ad(v || '—')) + '</code>';
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  function abs(p) {
    if (/^https?:\/\//i.test(p)) return p;
    try { return new URL(p, location.href).href; } catch (e) { return p; }
  }
  function vnum(v) {
    return String(v || '').split(/[.\-_+ ]/).map(function (x) { return parseInt(x, 10) || 0; });
  }
  function newer(a, b) {
    if (!a) return false;
    if (!b) return true;
    var x = vnum(a), y = vnum(b), i, n = Math.max(x.length, y.length);
    for (i = 0; i < n; i++) {
      var p = x[i] || 0, q = y[i] || 0;
      if (p !== q) return p > q;
    }
    return false;
  }
  function ct(p) {
    if (/\.html?$/i.test(p)) return 'text/html; charset=utf-8';
    if (/\.css$/i.test(p)) return 'text/css; charset=utf-8';
    if (/\.js$/i.test(p)) return 'application/javascript; charset=utf-8';
    if (/\.json$/i.test(p)) return 'application/json; charset=utf-8';
    if (/\.png$/i.test(p)) return 'image/png';
    if (/\.jpe?g$/i.test(p)) return 'image/jpeg';
    if (/\.svg$/i.test(p)) return 'image/svg+xml';
    if (/\.woff2$/i.test(p)) return 'font/woff2';
    return 'application/octet-stream';
  }
  function sha(buf) {
    if (!window.crypto || !crypto.subtle || !crypto.subtle.digest) return Promise.resolve('');
    return crypto.subtle.digest('SHA-256', buf).then(function (d) {
      var b = new Uint8Array(d), s = '', i;
      for (i = 0; i < b.length; i++) s += ('0' + b[i].toString(16)).slice(-2);
      return s;
    }).catch(function () { return ''; });
  }

  var M = null;                 // content.json
  var LEDGER = { c: '', a: '', f: {} };
  var ST = {
    c: 'idle', f: 'idle',       // idle | ready | downloading | paused | done | error | busy
    msgC: '', msgF: '',
    planC: null, planF: null,
    part: {},                    // الملفات الناقصة في الذاكرة
    ac: null,                    // AbortController الحالي
    prog: null,
    apk: null
  };

  function loadLedger() {
    var d = null;
    try { d = JSON.parse(localStorage.getItem(LS) || 'null'); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') d = {};
    if (!d.f || typeof d.f !== 'object') d.f = {};
    LEDGER = { c: d.c || '', a: d.a || '', f: d.f };
    return LEDGER;
  }
  function saveLedger() {
    try { localStorage.setItem(LS, JSON.stringify(LEDGER)); } catch (e) {}
  }
  function prevRec() {
    try { return JSON.parse(localStorage.getItem(LSPREV) || 'null'); } catch (e) { return null; }
  }
  function savePrev(o) {
    try { localStorage.setItem(LSPREV, JSON.stringify(o)); } catch (e) {}
  }
  function dropPrev() {
    try { localStorage.removeItem(LSPREV); } catch (e) {}
  }

  function instC() {
    return LEDGER.c || (M && M.builtin && M.builtin.contentVersion) || CFG.builtinContent || '';
  }
  function instA() {
    if (CFG.appVersion) {
      try { var v = CFG.appVersion(); if (v) return String(v); } catch (e) {}
    }
    return LEDGER.a || (M && M.builtin && M.builtin.appVersion) || CFG.builtinApp || '';
  }

  /* أول مرة: اللي عندنا هو اللي جوّه التطبيق نفسه (builtin)، فبنبدأ منه عشان
     التحديث ينزّل اللي اتغيّر بس مش كل المحتوى. */
  function seed() {
    if (!M || !M.builtin) return;
    var any = false, k;
    for (k in LEDGER.f) { if (LEDGER.f.hasOwnProperty(k)) { any = true; break; } }
    if (any) return;
    var bf = M.builtin.files || {};
    for (k in bf) { if (bf.hasOwnProperty(k)) LEDGER.f[k] = bf[k]; }
    if (!LEDGER.c) LEDGER.c = M.builtin.contentVersion || '';
    if (!LEDGER.a) LEDGER.a = M.builtin.appVersion || '';
    saveLedger();
  }

  /* بنجيب نسخة الملف اللي كانت عندنا قبل التحديث من أي مكان متاح، ونتأكد من بصمتها */
  function oldBytes(path, want) {
    var url = abs(path);
    return caches.open(CACHE).then(function (c) { return c.match(url); })
      .then(function (hit) {
        if (hit) return hit.arrayBuffer();
        if (!window.caches || !caches.keys) return null;
        return caches.keys().then(function (keys) {
          var pre = CFG.cachePrefix || '';
          var cand = keys.filter(function (k) { return k !== CACHE && k !== PREV && (!pre || k.indexOf(pre) === 0); });
          var i = 0;
          function step() {
            if (i >= cand.length) return null;
            return caches.open(cand[i++]).then(function (c) { return c.match(url); })
              .then(function (h) { return h ? h.arrayBuffer() : step(); });
          }
          return step();
        });
      })
      .then(function (buf) {
        if (buf) return buf;
        return fetch(url, { cache: 'force-cache' }).then(function (r) {
          return r.ok ? r.arrayBuffer() : null;
        }).catch(function () { return null; });
      })
      .then(function (buf) {
        if (!buf) return null;
        return sha(buf).then(function (h) { return (!want || !h || h === want) ? buf : null; });
      })
      .catch(function () { return null; });
  }

  function planFor(kind) {
    if (!M) return null;
    var f = M.files || {}, out = [], bytes = 0, p, it;
    for (p in f) {
      if (!f.hasOwnProperty(p)) continue;
      it = f[p];
      if (kind === 'c' && !it.c) continue;
      if (LEDGER.f[p] && LEDGER.f[p] === it.h) continue;
      out.push({ p: p, b: +it.b || 0, h: it.h || '' });
      bytes += +it.b || 0;
    }
    return { files: out, count: out.length, bytes: bytes };
  }

  function hasNewContent() {
    if (!(M && M.contentVersion && newer(M.contentVersion, instC()))) return false;
    var p = ST.planC || planFor('c');
    return !!(p && p.count > 0);
  }
  function hasNewApp() { return !!(M && M.appVersion && newer(M.appVersion, instA())); }

  /* ---------------- الرسم ---------------- */

  function notesHtml(list) {
    if (!list || !list.length) return '';
    var h = '<ul class="unotes">', i;
    for (i = 0; i < list.length; i++) h += '<li>' + esc(list[i]) + '</li>';
    return h + '</ul>';
  }
  function cardHtml(kind) {
    var isC = kind === 'c';
    var title = isC ? 'تحديث المحتوى' : 'تحديث كامل';
    var st = ST[kind], msg = isC ? ST.msgC : ST.msgF;
    var plan = isC ? ST.planC : ST.planF;
    var have = isC ? instC() : instA();
    var isNew = isC ? hasNewContent() : hasNewApp();
    var notes = isC ? (M && M.contentNotes) : (M && M.appNotes);
    var tag, meta = '', body = '', btns = '';

    if (st === 'downloading' || st === 'paused') {
      tag = st === 'paused' ? 'واقف' : 'بينزل';
    } else if (!M) {
      tag = 'مش عارف';
    } else if (st === 'done') {
      tag = 'خلص';
    } else if (isNew) {
      tag = 'فيه جديد';
    } else {
      tag = 'محدّث';
    }

    if (!M) {
      meta = 'بجرّب أوصل للسيرفر…';
    } else if (isC) {
      meta = 'المحتوى اللي عندك: <b>' + ver(have) + '</b>';
      if (isNew && plan) {
        meta += ' · الجديد <b>' + ver(M.contentVersion) + '</b>';
        meta += '<br>هينزل <b>' + num(plan.count) + '</b> ملف · <b>' + mb(plan.bytes) + '</b>';
      }
    } else {
      meta = 'نسخة التطبيق اللي عندك: <b>' + ver(have) + '</b>';
      if (isNew) {
        meta += ' · الجديدة <b>' + ver(M.appVersion) + '</b>';
        meta += '<br>حجم النسخة <b>' + mb(M.appBytes) + '</b>';
      }
    }

    if (st === 'downloading' || st === 'paused') {
      var p = ST.prog || { done: 0, total: 1, cur: 0 };
      var got = (p.done || 0) + (p.cur || 0);
      var pc = p.total > 0 ? Math.min(100, Math.round(got * 100 / p.total)) : 0;
      body = '<div class="ubarwrap"><i class="ubar" style="width:' + pc + '%"></i></div>' +
             '<p class="ustate">' + num(pc) + '٪ · ' + mb(got) + ' من ' + mb(p.total) + '</p>';
    }
    if (msg) body += '<p class="ustate' + (st === 'error' ? ' uerr' : '') + '">' + msg + '</p>';
    if ((st === 'idle' || st === 'ready') && isNew) body += notesHtml(notes);

    var prev = prevRec();
    var canBack = isC ? !!(prev && prev.kind === 'c' && prev.files && prev.files.length) : !!(M && M.prev && M.prev.url && M.prev.version && newer(M.appVersion || '', M.prev.version));

    if (st === 'downloading') {
      btns = '<button class="ubtn ghost" data-act="stop">إيقاف</button>';
    } else if (st === 'paused') {
      btns = '<button class="ubtn" data-act="go-' + kind + '">كمّل</button>' +
             '<button class="ubtn ghost" data-act="restart-' + kind + '">من الأول</button>';
    } else if (st === 'done') {
      if (isC) btns = '';
      else btns = '<a class="ubtn" href="' + esc(abs(M && M.appUrl || '')) + '" target="_blank" rel="noopener">افتح ملف النسخة</a>';
      if (canBack) btns += '<button class="ubtn ghost" data-act="back-' + kind + '">رجوع للنسخة السابقة</button>';
    } else if (st === 'error') {
      btns = '<button class="ubtn" data-act="restart-' + kind + '">جرّب تاني</button>';
      if (canBack) btns += '<button class="ubtn ghost" data-act="back-' + kind + '">رجوع للنسخة السابقة</button>';
    } else {
      if (isNew) {
        btns = '<button class="ubtn" data-act="go-' + kind + '">' + (isC ? 'تحديث المحتوى' : 'تحميل النسخة') + '</button>';
        if (!isC && M && M.appUrl) btns += '<a class="ubtn ghost" href="' + esc(abs(M.appUrl)) + '" target="_blank" rel="noopener">تحميل من المتصفح</a>';
      } else if (!M) {
        btns = '<button class="ubtn ghost" data-act="reload">جرّب تاني</button>';
      } else {
        btns = '<span class="uok">كله محدّث</span>';
      }
      if (canBack) btns += '<button class="ubtn ghost" data-act="back-' + kind + '">رجوع للنسخة السابقة</button>';
    }

    return '<div class="ucard" data-card="' + kind + '">' +
      '<div class="uhead"><span class="utitle">' + title + '</span><span class="utag utag-' + (isNew && st !== 'done' ? 'new' : 'ok') + '">' + tag + '</span></div>' +
      '<p class="umeta">' + meta + '</p>' + body +
      '<div class="ubtns">' + btns + '</div></div>';
  }

  function paint() {
    var box = document.querySelector(MOUNT);
    if (!box) return;
    var html = cardHtml('c') + cardHtml('f');
    if (FILEMODE) {
      html = '<p class="ustate uerr">التحديث محتاج إن التطبيق يكون فاتح من الموقع والنت شغّال. اللي عندك شغّال عادي من غير نت.</p>' + html;
    }
    box.innerHTML = html;
  }
  function paintProgress(kind) {
    var box = document.querySelector(MOUNT);
    if (!box) return;
    var card = box.querySelector('[data-card="' + kind + '"]');
    if (!card) return;
    var p = ST.prog || { done: 0, total: 1, cur: 0 };
    var got = (p.done || 0) + (p.cur || 0);
    var pc = p.total > 0 ? Math.min(100, Math.round(got * 100 / p.total)) : 0;
    var bar = card.querySelector('.ubar'), st = card.querySelector('.ustate');
    if (bar) bar.style.width = pc + '%';
    if (st) st.textContent = num(pc) + '٪ · ' + mb(got) + ' من ' + mb(p.total);
  }

  /* ---------------- التنزيل ---------------- */

  function readAll(res, part, onGot) {
    if (!res.body || !res.body.getReader) {
      return res.arrayBuffer().then(function (b) {
        var u = new Uint8Array(b);
        part.chunks.push(u); part.got += u.length; onGot(part.got);
      });
    }
    var reader = res.body.getReader();
    function pump() {
      return reader.read().then(function (r) {
        if (r.done) return;
        if (r.value && r.value.length) {
          part.chunks.push(r.value); part.got += r.value.length; onGot(part.got);
        }
        return pump();
      });
    }
    return pump();
  }
  function join(chunks, total) {
    var out = new Uint8Array(total), off = 0, i;
    for (i = 0; i < chunks.length; i++) { out.set(chunks[i], off); off += chunks[i].length; }
    return out.buffer;
  }

  function dlFile(it, onGot) {
    var url = abs(it.p);
    var part = ST.part[it.p];
    if (!part) part = ST.part[it.p] = { chunks: [], got: 0 };
    var ac = null;
    try { ac = new AbortController(); } catch (e) { ac = null; }
    ST.ac = ac;
    var opt = { cache: 'no-store', headers: {} };
    if (part.got > 0) opt.headers['Range'] = 'bytes=' + part.got + '-';
    if (ac) opt.signal = ac.signal;

    return fetch(url, opt).then(function (res) {
      if (!res.ok) throw new Error('مش لاقي الملف (' + res.status + ')');
      if (part.got > 0 && res.status !== 206) { part.chunks = []; part.got = 0; }
      return readAll(res, part, onGot);
    }).then(function () {
      var buf = join(part.chunks, part.got);
      delete ST.part[it.p];
      return buf;
    });
  }

  function putCache(name, path, buf) {
    if (!window.caches || !caches.open) return Promise.reject(new Error('المتصفح مش بيسمح بالكاش'));
    return caches.open(name).then(function (c) {
      return c.put(new Request(abs(path)), new Response(new Blob([buf], { type: ct(path) }), {
        headers: { 'Content-Type': ct(path) }
      }));
    });
  }

  /* بنحتفظ بنسخة صالحة من الملفات اللي هتتغيّر قبل أي تحديث.
     المصدر: نسخة المحتوى اللي عندنا، وإلا نسخة الكاش الحالية بعد التحقق من بصمتها. */
  function backupFiles(plan) {
    var out = { files: [], missing: [], fresh: [] };
    if (!window.caches || !caches.open) return Promise.resolve(out);
    return caches.open(PREV).then(function (pc) {
      var i = 0;
      function step() {
        if (ST.stopFlag) throw { name: 'AbortError' };
        if (i >= plan.files.length) return out;
        var it = plan.files[i++];
        var want = LEDGER.f[it.p] || '';
        if (!want) { out.fresh.push(it.p); return step(); }
        return oldBytes(it.p, want).then(function (buf) {
          if (!buf) { out.missing.push(it.p); return step(); }
          return pc.put(new Request(abs(it.p)), new Response(new Blob([buf], { type: ct(it.p) })))
            .then(function () { out.files.push(it.p); return step(); });
        });
      }
      return step();
    });
  }

  function run(kind) {
    var plan = kind === 'c' ? ST.planC : ST.planF;
    if (!plan || !plan.files.length) return;
    ST[kind] = 'downloading';
    ST.stopFlag = false;
    ST.prog = { done: 0, total: plan.bytes, cur: 0 };
    if (kind === 'c') ST.msgC = 'بجهّز نسخة احتياطية من اللي عندك قبل التحديث…';
    paint();

    var prep = kind === 'c' ? backupFiles(plan) : Promise.resolve(null);
    prep.then(function (bk) {
      if (kind === 'c') { ST.msgC = ''; paint(); }
      var i = 0;
      function step() {
        if (ST.stopFlag) throw { name: 'AbortError' };
        if (i >= plan.files.length) return finish(kind, bk);
        var it = plan.files[i++];
        ST.prog.cur = 0;
        return dlFile(it, function (got) { ST.prog.cur = got; paintProgress(kind); })
          .then(function (buf) {
            return sha(buf).then(function (h) {
              if (it.h && h && h !== it.h) throw new Error('الملف نزل ناقص أو متغيّر — جرّب تاني');
              if (kind === 'f') { ST.apk = buf; return; }
              return putCache(CACHE, it.p, buf);
            });
          })
          .then(function () {
            ST.prog.done += it.b || 0; ST.prog.cur = 0;
            if (kind === 'c') { LEDGER.f[it.p] = it.h || ''; }
            paintProgress(kind);
            return step();
          });
      }
      return step();
    }).catch(function (err) {
      var aborted = err && (err.name === 'AbortError' || err.aborted);
      if (aborted) {
        ST[kind] = 'paused';
        ST.msgC = ST.msgF = '';
        if (kind === 'c') ST.msgC = 'وقفت التنزيل. اضغط «كمّل» وهو يكمّل من نفس المكان.'; else ST.msgF = 'وقفت التنزيل. اضغط «كمّل» وهو يكمّل من نفس المكان.';
      } else {
        ST[kind] = 'error';
        var m = 'التنزيل وقف: ' + (err && err.message ? err.message : 'مشكلة في النت');
        if (kind === 'c') ST.msgC = esc(m); else ST.msgF = esc(m);
      }
      paint();
    });
  }

  function finish(kind, bk) {
    if (kind === 'c') {
      var from = LEDGER.c || instC();
      var hashes = {};
      var kk;
      for (kk in LEDGER.f) {
        if (LEDGER.f.hasOwnProperty(kk)) hashes[kk] = LEDGER.f[kk];
      }
      LEDGER.c = M.contentVersion;
      saveLedger();
      savePrev({
        kind: 'c',
        to: M.contentVersion,
        from: from,
        hashes: hashes,
        files: (bk && bk.files) || [],
        missing: (bk && bk.missing) || [],
        fresh: (bk && bk.fresh) || []
      });
      ST.c = 'done';
      ST.msgC = 'خلص — المحتوى بقى ' + ver(M.contentVersion) + '. بفتح النسخة الجديدة.';
      paint();
      setTimeout(function () { location.reload(); }, 900);
      return;
    }
    /* النسخة الكاملة: بنحفظ الملف للمستخدم */
    LEDGER.a = M.appVersion;
    saveLedger();
    ST.f = 'done';
    var name = (M.appUrl || 'app.apk').split('/').pop();
    var ok = false;
    try { ok = saveApk(ST.apk, name); } catch (e) { ok = false; }
    ST.msgF = ok
      ? 'نزّلنا النسخة ' + ver(M.appVersion) + ' (' + mb(M.appBytes) + '). لو المتصفح ما نزّلهاش لوحده، اضغط «افتح ملف النسخة» تحت.'
      : 'نزّلنا النسخة ' + ver(M.appVersion) + ' (' + mb(M.appBytes) + '). اضغط «افتح ملف النسخة» تحت عشان تنزلها.';
    ST.apk = null;
    paint();
  }

  function saveApk(buf, name) {
    if (!buf) return false;
    var blob = new Blob([buf], { type: 'application/vnd.android.package-archive' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    a.style.display = 'none';
    document.body.appendChild(a);
    try { a.click(); } catch (e) { return false; }
    setTimeout(function () {
      try { URL.revokeObjectURL(url); } catch (e) {}
      if (a.parentNode) a.parentNode.removeChild(a);
    }, 120000);
    return true;
  }

  /* ---------------- الرجوع للنسخة السابقة ---------------- */

  function rollbackContent() {
    var rec = prevRec();
    if (!rec || rec.kind !== 'c') return;
    ST.c = 'busy';
    ST.msgC = 'برجّع نسخة المحتوى اللي قبل التحديث…';
    paint();
    caches.open(CACHE).then(function (c) {
      return caches.open(PREV).then(function (pc) {
        var i = 0;
        function step() {
          if (i >= rec.files.length) return true;
          var p = rec.files[i++];
          return pc.match(abs(p)).then(function (hit) {
            if (!hit) return true;
            return hit.arrayBuffer().then(function (b) { return putCache(CACHE, p, b); }).then(step);
          });
        }
        return step().then(function () {
          var gone = (rec.fresh || []).concat(rec.missing || []);
          var j = 0;
          function drop() {
            if (j >= gone.length) return true;
            return c.delete(abs(gone[j++])).then(drop);
          }
          return drop();
        });
      });
    }).then(function () {
      var k;
      for (k = 0; k < rec.files.length; k++) {
        if (rec.hashes && rec.hashes[rec.files[k]]) LEDGER.f[rec.files[k]] = rec.hashes[rec.files[k]];
      }
      for (k = 0; k < (rec.fresh || []).length; k++) delete LEDGER.f[rec.fresh[k]];
      for (k = 0; k < (rec.missing || []).length; k++) delete LEDGER.f[rec.missing[k]];
      LEDGER.c = rec.from || '';
      saveLedger();
      dropPrev();
      ST.c = 'done';
      var miss = (rec.missing || []).length;
      ST.msgC = miss
        ? 'رجعت النسخة اللي قبل التحديث، ما عدا <b>' + num(miss) + '</b> ملف مكانش محفوظ عندك فرجع للنسخة الجديدة.'
        : 'رجعت للمحتوى اللي كان قبل التحديث. بفتح النسخة القديمة.';
      paint();
      setTimeout(function () { location.reload(); }, 1100);
    }).catch(function (e) {
      ST.c = 'error';
      ST.msgC = 'مقدرتش أرجع النسخة القديمة: ' + esc(e && e.message ? e.message : 'مشكلة في الكاش');
      paint();
    });
  }

  function rollbackApp() {
    var pv = M && M.prev;
    if (!pv || !pv.url) return;
    ST.f = 'downloading';
    ST.planF = { files: [{ p: pv.url, b: +pv.bytes || 0, h: pv.sha256 || '', apk: 1 }], count: 1, bytes: +pv.bytes || 0 };
    ST.prog = { done: 0, total: ST.planF.bytes, cur: 0 };
    paint();
    var it = ST.planF.files[0];
    dlFile(it, function (got) { ST.prog.cur = got; paintProgress('f'); }).then(function (buf) {
      var name = (pv.url || 'app.apk').split('/').pop();
      saveApk(buf, name);
      LEDGER.a = pv.version || '';
      saveLedger();
      ST.f = 'done';
      ST.msgF = 'رجّعنا لك النسخة ' + ver(pv.version) + ' (' + mb(pv.bytes) + '). ثبّتها فوق الجديدة.';
      paint();
    }).catch(function (err) {
      if (err && err.name === 'AbortError') { ST.f = 'paused'; ST.msgF = 'وقفت التنزيل.'; }
      else { ST.f = 'error'; ST.msgF = 'مش قادر أنزّل النسخة القديمة: ' + esc(err && err.message ? err.message : ''); }
      paint();
    });
  }

  /* ---------------- الأزرار ---------------- */

  function bind() {
    var box = document.querySelector(MOUNT);
    if (!box) return;
    box.addEventListener('click', function (e) {
      var t = e.target;
      while (t && t !== box && !(t.getAttribute && t.getAttribute('data-act'))) t = t.parentNode;
      if (!t || t === box) return;
      var act = t.getAttribute('data-act');
      if (!act) return;
      e.preventDefault();
      if (act === 'stop') {
        ST.stopFlag = true;
        if (ST.ac) { try { ST.ac.abort(); } catch (x) {} }
        return;
      }
      if (act === 'go-c') { ST.msgC = ''; run('c'); return; }
      if (act === 'go-f') { ST.msgF = ''; run('f'); return; }
      if (act === 'restart-c') { ST.part = {}; ST.msgC = ''; run('c'); return; }
      if (act === 'restart-f') { ST.part = {}; ST.msgF = ''; run('f'); return; }
      if (act === 'back-c') { rollbackContent(); return; }
      if (act === 'back-f') { rollbackApp(); return; }
      if (act === 'reload') { load(); return; }
    });
  }

  /* ---------------- شغلى: بنخلي التطبيق يقرا المحتوى المحدّث ---------------- */

  function installHook() {
    if (!window.fetch || !window.caches || !caches.open) return;
    var orig = window.fetch;
    window.fetch = function (input, init) {
      var args = arguments;
      var url = typeof input === 'string' ? input : (input && input.url) || '';
      var method = (init && init.method) || (input && input.method) || 'GET';
      if (!url || method !== 'GET' || FILEMODE) return orig.apply(window, args);
      var full;
      try { full = new URL(url, location.href).href; } catch (e) { return orig.apply(window, args); }
      if (full.indexOf(location.origin) !== 0) return orig.apply(window, args);
      return caches.open(CACHE).then(function (c) {
        return c.match(full).then(function (hit) {
          if (hit) return hit;
          return orig.apply(window, args);
        });
      }).catch(function () { return orig.apply(window, args); });
    };
  }

  /* ---------------- التشغيل ---------------- */

  function load() {
    if (FILEMODE) { paint(); return; }
    var ac = null;
    try { ac = new AbortController(); } catch (e) { ac = null; }
    var t = setTimeout(function () { if (ac) try { ac.abort(); } catch (x) {} }, 12000);
    var opt = { cache: 'no-store' };
    if (ac) opt.signal = ac.signal;
    fetch(MANIFEST_URL + '?t=' + Date.now(), opt)
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .then(function (j) {
        clearTimeout(t);
        if (!j || !j.files) throw new Error('ملف التحديث مش مفهوم');
        M = j;
        seed();
        ST.planC = planFor('c');
        ST.planF = j.appUrl ? { files: [{ p: j.appUrl, b: +j.appBytes || 0, h: j.appSha256 || '', apk: 1 }], count: 1, bytes: +j.appBytes || 0 } : null;
        paint();
      })
      .catch(function () {
        clearTimeout(t);
        M = null;
        paint();
      });
  }

  function boot() {
    loadLedger();
    bind();
    paint();
    load();
  }

  /* الخطّاف لازم يتسجّل قبل أي سكربت تاني في الصفحة عشان يلحق أول قراءة للبيانات */
  if (CFG.hook) { try { installHook(); } catch (e) {} }

  window.UPD = { reload: load, state: ST, ledger: function () { return LEDGER; } };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
