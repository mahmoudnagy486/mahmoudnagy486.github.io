/* محرك الاختبارات الجديد: ١٠ أنماط أسئلة، سحب عشوائي من بنك الأسئلة، وشهادة عند ١٠٠٪ بس */
(function () {
  var STATE = null;
  var EN = {
    cycle: 'Documentary Cycle',
    basics: 'Warehouse Fundamentals',
    storekeeper: 'Storekeeper Essentials',
    controller: 'Inventory Controller Essentials',
    types: 'Warehouse Types',
    calc: 'Inventory Calculations & KPIs',
    count: 'Stocktaking & Physical Count',
    systems: 'Warehouse Systems & Reports',
    safety: 'Warehouse Safety & Quality',
    interview: 'Interview Preparation',
    terms: 'Warehouse Glossary'
  };
  var PICK = 28;

  /* ---------- ذاكرة الأسئلة اللي اتعرّضت لكل قسم ---------- */
  function qid(q) { return String(q.q || '').slice(0, 90); }
  function lsGet(k, dflt) {
    try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : dflt; } catch (e) { return dflt; }
  }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function seenKey(id) { return 'makhazen.seen.' + id; }
  function setsKey(id) { return 'makhazen.sets.' + id; }
  function orderKey(id) { return 'makhazen.order.' + id; }
  function hashOf(qs) {
    var t = qs.map(qid).sort().join('|');
    var h = 5381;
    for (var i = 0; i < t.length; i++) h = ((h * 33) ^ t.charCodeAt(i)) >>> 0;
    return String(h);
  }
  /* سحب بالترتيب مع سقف للنوع والمحور */
  function pickInOrder(pool, n) {
    var out = [], tc = {}, tp = {};
    for (var i = 0; i < pool.length && out.length < n; i++) {
      var q = pool[i];
      var t = q.type || 'mcq', top = q.topic || q.link || 'x';
      if ((tc[t] || 0) >= 3 || (tp[top] || 0) >= 4) continue;
      out.push(q); tc[t] = (tc[t] || 0) + 1; tp[top] = (tp[top] || 0) + 1;
    }
    if (out.length < n) {
      for (var j = 0; j < pool.length && out.length < n; j++) if (out.indexOf(pool[j]) < 0) out.push(pool[j]);
    }
    return out;
  }
  function attKey(id) { return 'makhazen.att.' + id; }

  function ar(s) {
    return String(s == null ? '' : s).replace(/[0-9]/g, function (d) { return String.fromCharCode(0x0660 + (+d)); });
  }
  function norm(t) {
    return String(t == null ? '' : t)
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[٠-٩]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); })
      .replace(/[^\w\u0621-\u064A0-9 ]/g, ' ')
      .replace(/\s+/g, ' ').trim().toLowerCase();
  }
  function shuffle(a) {
    var r = a.slice();
    for (var i = r.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = r[i]; r[i] = r[j]; r[j] = t; }
    return r;
  }
  function bankOf(id) {
    return (window.QBANK && window.QBANK[id]) ? window.QBANK[id] : null;
  }
  function esc(t) {
    return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  /* ---------- بدء محاولة ---------- */
  /* درجة الصعوبة والمحور: من السؤال نفسه أو مشتقة */
  var HARD = { calc: 1, order: 1, match: 1 };
  var MID = { scenario: 1, error: 1, fill: 1 };
  function diffOf(q) {
    if (q.diff) return q.diff;
    if (HARD[q.type]) return 'hard';
    if (MID[q.type]) return 'mid';
    return 'easy';
  }
  function topicOf(q) { return q.topic || q.link || 'عام'; }

  /* سحب متوازن: نسب صعوبة ٤٠/٤٠/٢٠ + تنوع محاور + كل الأنماط ممثلة */
  function pickBalanced(bank, n) {
    var byDiff = { easy: [], mid: [], hard: [] };
    bank.forEach(function (q) { byDiff[diffOf(q)].push(q); });
    var want = { easy: Math.round(n * 0.4), mid: Math.round(n * 0.4), hard: 0 };
    want.hard = n - want.easy - want.mid;
    var out = [];
    var topicCount = {};
    var typeCount = {};
    function take(pool, limit) {
      var poolShuffled = shuffle(pool);
      for (var i = 0; i < poolShuffled.length && limit > 0; i++) {
        var q = poolShuffled[i];
        if (out.indexOf(q) >= 0) continue;
        var tp = topicOf(q);
        if ((topicCount[tp] || 0) >= 4) continue;
        out.push(q); topicCount[tp] = (topicCount[tp] || 0) + 1;
        typeCount[q.type || 'mcq'] = (typeCount[q.type || 'mcq'] || 0) + 1;
        limit--;
      }
      return limit;
    }
    ['easy', 'mid', 'hard'].forEach(function (d) {
      var left = take(byDiff[d], want[d]);
      if (left > 0) take(bank, left);
    });
    /* كمّل لو البنك صغير */
    if (out.length < n) {
      var rest = shuffle(bank);
      for (var i = 0; i < rest.length && out.length < n; i++) if (out.indexOf(rest[i]) < 0) out.push(rest[i]);
    }
    /* ضمان وجود كل نمط موجود في البنك */
    var typesInBank = {};
    bank.forEach(function (q) { typesInBank[q.type || 'mcq'] = 1; });
    var tc = {};
    out.forEach(function (q) { var t = q.type || 'mcq'; tc[t] = (tc[t] || 0) + 1; });
    Object.keys(typesInBank).forEach(function (t) {
      if (tc[t]) return;
      for (var i = 0; i < bank.length; i++) {
        var cand = bank[i];
        if ((cand.type || 'mcq') !== t || out.indexOf(cand) >= 0) continue;
        for (var j = out.length - 1; j >= 0; j--) {
          var ot = out[j].type || 'mcq';
          if (tc[ot] > 1) { tc[ot]--; out[j] = cand; tc[t] = 1; break; }
        }
        break;
      }
    });
    return shuffle(out).slice(0, n);
  }

  function start(sec, opts) {
    opts = opts || {};
    var bank = bankOf(sec.id) || [];
    if (opts.lesson) {
      var _l = bank.filter(function (q) { return q.link === opts.lesson; });
      if (_l.length < 3) {
        var _t = bank.filter(function (q) { return q.link === opts.lesson || q.topic === opts.lesson; });
        if (_t.length > _l.length) _l = _t;
      }
      if (_l.length) bank = _l;
    }
    if (opts.diff) {
      var _d = bank.filter(function (q) { return diffOf(q) === opts.diff; });
      if (_d.length >= (opts.count || 8)) bank = _d;
    }
    var PICKN = opts.count || PICK;
    var seen = lsGet(seenKey(sec.id), []);
    var seenMap = {};
    seen.forEach(function (x) { seenMap[x] = 1; });
    var pool = bank.filter(function (q) { return !seenMap[qid(q)]; });
    var wrapped = false;
    if (pool.length < PICKN) {
      /* خلص البنك كله — لفة جديدة */
      wrapped = seen.length > 0;
      seen = [];
      seenMap = {};
      pool = bank.slice();
      lsSet(seenKey(sec.id), []);
    }
    var order = null;
    if (wrapped) {
      /* لفة جديدة: ترتيب عشوائي جديد للبنك كله ونسحبه بالترتيب */
      order = shuffle(bank.map(function (q) { return qid(q); }));
      lsSet(orderKey(sec.id), order);
      var byId = {};
      bank.forEach(function (q) { byId[qid(q)] = q; });
      pool = order.map(function (id) { return byId[id]; }).filter(Boolean);
    }
    var picked = wrapped ? pickInOrder(pool, Math.min(PICKN, pool.length)) : pickBalanced(pool, Math.min(PICKN, pool.length));
    /* منع تكرار نفس المجموعة */
    var sets = lsGet(setsKey(sec.id), []);
    var h = hashOf(picked);
    var tries = 0;
    while (sets.indexOf(h) >= 0 && tries < 6) {
      tries++;
      if (wrapped && order) {
        order = order.slice(1).concat(order.slice(0, 1));
        var byId2 = {};
        bank.forEach(function (q) { byId2[qid(q)] = q; });
        pool = order.map(function (id) { return byId2[id]; }).filter(Boolean);
        picked = pickInOrder(pool, Math.min(PICKN, pool.length));
      } else {
        picked = pickBalanced(shuffle(pool), Math.min(PICK, pool.length));
      }
      h = hashOf(picked);
    }
    sets.push(h);
    if (sets.length > 40) sets = sets.slice(-40);
    lsSet(setsKey(sec.id), sets);
    /* سجّل إنها اتعرّضت */
    picked.forEach(function (q) { seen.push(qid(q)); });
    lsSet(seenKey(sec.id), seen);
    var atts = lsGet(attKey(sec.id), 0) + 1;
    lsSet(attKey(sec.id), atts);
    var list = picked.map(function (q) {
      var c = {};
      for (var k in q) if (q.hasOwnProperty(k)) c[k] = q[k];
      if (c.opts) c.opts = shuffle(c.opts);
      return c;
    });
    STATE = { sec: sec, list: list, i: 0, ok: 0, shown: false, picked: null, typed: '', order: null, matchIdx: 0, matchPick: [], log: [],
      atts: atts, wrapped: wrapped, seenCount: seen.length, bankSize: bank.length, opts: opts };
    saveResume();
    return STATE;
  }

  function cur() { return STATE ? STATE.list[STATE.i] : null; }

  var LABEL = {
    mcq: 'اختيار من متعدد',
    tf: 'صح ولا غلط',
    fill: 'اختار الكلمة الصح',
    match: 'طابق المستند بمسؤوله',
    order: 'رتّب الخطوات',
    scenario: 'حالة عملية',
    error: 'إيه الغلط في الكلام ده',
    calc: 'حساب',
    who: 'مين المسؤول',
    doc: 'أي مستند بيطلع من أنهي خطوة'
  };

  /* ---------- عرض السؤال ---------- */
  var PRAISE = ['تمام يا بطل', 'صح كده', 'مظبوط', 'برافو عليك', 'إجابة صح، كمّل كده', 'حلو أوى', 'شغل نضيف', 'ده بالظبط الصح'];
  function correctText(q) {
    if (!q) return '';
    var t = q.type || 'mcq';
    if (t === 'match' && q.pairs) return q.pairs.map(function (p) { return p[0] + ' \u2190 ' + p[1]; }).join(' \u00b7 ');
    if (t === 'order' && q.items) return q.items.map(function (x, i) { return (i + 1) + '. ' + x; }).join(' \u2190 ');
    if (q.opts) for (var i = 0; i < q.opts.length; i++) if (q.opts[i].ok) return q.opts[i].x;
    return '';
  }

  function viewQ() {
    var q = cur();
    if (!q) return viewResult();
    var h = '<div class="qz-top"><span>سؤال ' + ar(STATE.i + 1) + ' من ' + ar(STATE.list.length) + '</span><span>' + esc(STATE.sec.t) + '</span></div>';
    h += '<div class="bar"><i style="width:' + Math.round(STATE.i / STATE.list.length * 100) + '%"></i></div>';
    h += '<div class="q2-note">الأسئلة بتتغير كل محاولة — دي محاولتك رقم ' + ar(STATE.atts) + ' · شفت ' + ar(STATE.seenCount) + ' من ' + ar(STATE.bankSize) + ' سؤال' + (STATE.wrapped ? ' · خلّصت البنك كله وبدأنا لفة جديدة' : '') + '</div>';
    h += '<div class="page">';
    h += '<div class="q2-type">' + (q.label || LABEL[q.type || 'mcq']) + '</div>';
    h += '<div class="qz-q">' + esc(q.q) + '</div>';

    if (q.type === 'order') {
      if (!STATE.order) STATE.order = shuffle(q.items.map(function (_, k) { return k; }));
      h += '<div class="q2-order">';
      for (var oi = 0; oi < STATE.order.length; oi++) {
        var idx = STATE.order[oi];
        h += '<div class="q2-oi"><span class="q2-n">' + ar(oi + 1) + '</span><span class="q2-ot">' + esc(q.items[idx]) + '</span>' +
          (STATE.shown ? '' : '<button class="q2-mv" data-q2="up" data-i="' + oi + '">▲</button><button class="q2-mv" data-q2="down" data-i="' + oi + '">▼</button>') + '</div>';
      }
      h += '</div>';
    } else if (q.type === 'match') {
      h += '<div class="q2-match">';
      for (var mi = 0; mi < q.pairs.length; mi++) {
        var got = STATE.matchPick[mi] || '';
        h += '<div class="q2-mrow"><div class="q2-mq">' + esc(q.pairs[mi][0]) + '</div><div class="q2-ma">';
        for (var ci = 0; ci < q.choices.length; ci++) {
          var ch = q.choices[ci];
          var on = got === ch;
          var cls = 'q2-chip' + (on ? ' on' : '');
          if (STATE.shown && on) cls += (ch === q.pairs[mi][1]) ? ' ok' : ' no';
          h += '<button class="' + cls + '" data-q2="match" data-i="' + mi + '" data-v="' + esc(ch) + '"' + (STATE.shown ? ' disabled' : '') + '>' + esc(ch) + '</button>';
        }
        h += '</div></div>';
      }
      h += '</div>';
    } else {
      h += '<div class="q2-opts">';
      for (var i = 0; i < q.opts.length; i++) {
        var o = q.opts[i];
        var cl = 'opt';
        if (STATE.shown) {
          if (o.ok) cl += ' ok';
          else if (STATE.picked === i) cl += ' no';
          else cl += ' dim';
        } else if (STATE.picked === i) cl += ' sel';
        h += '<div class="' + cl + '" data-q2="pick" data-i="' + i + '"><span class="onum">' + ar(i + 1) + '</span><span>' + esc(o.x) + '</span></div>';
      }
      h += '</div>';
    }

    if (STATE.shown) {
      if (STATE.wasOk) {
        var pr = PRAISE[(STATE.i || 0) % PRAISE.length];
        var whyTxt = q.why || correctText(q);
        h += '<div class="qz-praise"><div class="qp-t">' + esc(pr) + '</div>' +
          (whyTxt ? '<div class="qp-s"><b>ليه صح:</b> ' + esc(whyTxt) + '</div>' : '') + '</div>';
      } else {
        h += '<div class="qz-fb no">الإجابة الصح اتوضحت فوق</div>';
        if (q.why) h += '<div class="qz-msg">' + esc(q.why) + '</div>';
      }
      if (q.type === 'order') h += '<div class="qz-msg">الترتيب الصح: ' + esc(q.items.map(function (t, k) { return ar(k + 1) + '. ' + t; }).join(' ← ')) + '</div>';
      if (q.type === 'match') h += '<div class="qz-msg">' + esc(q.pairs.map(function (p) { return p[0] + ' ← ' + p[1]; }).join(' · ')) + '</div>';

      h += '<div class="qz-actions"><button class="btn qz-next" data-q2="next">' + (STATE.i + 1 >= STATE.list.length ? 'النتيجة' : 'التالي') + '</button>' +
        '<button class="btn ghost" data-q2="open" data-link="' + esc(q.link || '') + '">راجع الجزء</button></div>';
    } else {
      var ready = true, hint = '';
      if (q.type === 'match') {
        ready = q.pairs.every(function (p, pi) { return !!STATE.matchPick[pi]; });
        hint = ready ? '' : 'اختار لكل بند الأول.';
      } else if (q.type === 'order') {
        ready = true;
      } else {
        ready = STATE.picked != null;
        hint = ready ? '' : 'اختار إجابة الأول.';
      }
      h += '<div class="qz-actions"><button class="btn qz-check" data-q2="check"' + (ready ? '' : ' disabled') + '>تحقق من الإجابة</button></div>';
      if (!ready) h += '<div class="qz-hint">' + hint + '</div>';
    }
    h += '</div>';
    return h;
  }

  /* ---------- النتيجة ---------- */
  function viewResult() {
    if (STATE.opts && STATE.opts.level && window.GAME) return window.GAME.resultHtml(STATE);
    var total = STATE.list.length;
    var ok = STATE.ok;
    var pct = total ? Math.round(ok / total * 100) : 0;
    var need = Math.ceil(0.9 * total);
    var passed = ok >= need;
    var h = '<div class="score"><div class="big">\u2066' + ar(ok) + ' / ' + ar(total) + '\u2069</div>';
    h += '<p>' + (passed ? 'تمام — وصلت لدرجة الإتمام (٩٠٪) والشهادة جاهزة.' : 'محتاج ' + ar(need) + ' صح من ' + ar(total) + ' عشان الشهادة تطلع.') + '</p>';
    h += '<button class="btn" data-q2="retry">أعد المحاولة بأسئلة جديدة</button>';
    h += '<div style="height:10px"></div><button class="btn ghost" data-q2="back">رجوع للفصل</button>';
    if (passed) {
      h += '<div class="certwrap"><div class="lr-t">شهادة إتمام الدورة</div><canvas id="q2cert" class="certcv"></canvas>' +
        '<button class="btn" data-q2="share">استخرج الشهادة وشاركها</button>' +
        '<div style="height:10px"></div><button class="btn ghost" data-q2="save">حفظ على الموبايل</button>' +
        '<div id="cert-res" class="note"></div></div>';
    }
    h += '</div>';
    return h;
  }

  function lessonsLine() {
    var sec = STATE.sec, n = 0, i, u;
    try {
      if (sec && sec.units) { for (i = 0; i < sec.units.length; i++) { u = sec.units[i]; n += (u.lessons || []).length; } }
      else if (sec && sec.nodes) { for (i = 0; i < sec.nodes.length; i++) { if (sec.nodes[i].blocks) n++; else if (sec.nodes[i].children) n += sec.nodes[i].children.length; } }
    } catch (e) { }
    var ar = ['٠','١','٢','٣','٤','٥','٦','٧','٨','٩'];
    var t = String(n).split('').map(function (d) { return ar[+d] || d; }).join('');
    return n ? ('عدد دروس النظام: ' + t) : '';
  }

  function certData() {
    var name = '';
    try {
      var raw = localStorage.getItem('makhazen.settings');
      if (raw) { var o = JSON.parse(raw); name = (o.full || o.name || '').trim(); }
    } catch (e) { }
    if (!STATE.certRef && window.CERT && window.CERT.newRef) STATE.certRef = window.CERT.newRef();
    return {
      name: name, courseAr: STATE.sec.t, courseEn: EN[STATE.sec.id] || '',
      lessonsText: lessonsLine(),
      ref: STATE.certRef || '',
      style: (window.CERT && window.CERT.style) || 'a',
      issuer: window.CERT ? window.CERT.issuerOf({}) : '',
      signer: window.CERT ? window.CERT.signerOf({}) : '',
      signerTitle: window.CERT ? window.CERT.signerTitleOf({}) : ''
    };
  }

  function paintCert() {
    var cv = document.getElementById('q2cert');
    if (!cv || !window.CERT) return;
    var d = certData();
    var faces = ['700 30px Amiri', '400 15px Amiri'];
    if (document.fonts && document.fonts.load) {
      Promise.all(faces.map(function (f) { return document.fonts.load(f); }))
        .then(function () { window.CERT.paint(cv, d); }, function () { window.CERT.paint(cv, d); });
    } else window.CERT.paint(cv, d);
  }

  window.__certRepaint = function () { try { paintCert(); } catch (e) { } };

  function saveResume() {
    if (!STATE || !STATE.list) return;
    try {
      localStorage.setItem('makhazen.resume', JSON.stringify({
        secId: STATE.sec.id, opts: STATE.opts || {},
        ids: STATE.list.map(function (q) { return qid(q); }),
        i: STATE.i, ok: STATE.ok, ts: Date.now()
      }));
    } catch (e) { }
  }
  function resume() {
    var r = lsGet('makhazen.resume', null);
    if (!r || !r.ids || !r.ids.length) return false;
    var S = window.SECTIONS || [], sec = null;
    for (var i = 0; i < S.length; i++) if (S[i].id === r.secId) sec = S[i];
    if (!sec) return false;
    var bank = bankOf(sec.id) || [], byId = {};
    bank.forEach(function (q) { byId[qid(q)] = q; });
    var list = [];
    r.ids.forEach(function (id) { if (byId[id]) list.push(byId[id]); });
    if (!list.length) return false;
    var idx = Math.min(r.i || 0, list.length);
    if (idx >= list.length) return false;
    var list2 = list.map(function (q) {
      var c = {};
      for (var k in q) if (q.hasOwnProperty(k)) c[k] = q[k];
      if (c.opts) c.opts = shuffle(c.opts);
      return c;
    });
    STATE = { sec: sec, list: list2, i: idx, ok: r.ok || 0, shown: false, picked: null, typed: '', order: null,
      matchIdx: 0, matchPick: [], log: [], opts: r.opts || {} };
    if (window.__MK) window.__MK.go({ v: 'q2', sec: sec });
    else render();
    return true;
  }
  function render() {
    var view = document.getElementById('view');
    var title = document.getElementById('title');
    if (!view || !STATE) return;
    if (title) title.textContent = 'اختبار: ' + STATE.sec.t;
    view.innerHTML = STATE.i >= STATE.list.length ? viewResult() : viewQ();
    window.scrollTo(0, 0);
    if (STATE.i >= STATE.list.length) { try { localStorage.removeItem('makhazen.resume'); } catch (e) { } }
    else saveResume();
    if (STATE.i >= STATE.list.length) {
      /* شاشة النتيجة: نجوم وكونفيتى وشريط النتيجة لازم يتشغلوا بعد الرسم */
      if (window.GAME && window.GAME.afterPaint) { try { window.GAME.afterPaint(); } catch (e) { } }
    }
    if (STATE.i >= STATE.list.length && STATE.ok >= Math.ceil(0.9 * STATE.list.length)) paintCert();
  }

  /* ---------- التحقق ---------- */
  function checkAnswer() {
    var q = cur();
    if (!q || STATE.shown) return;
    var good = false;
    if (q.type === 'order') {
      good = STATE.order.every(function (v, i) { return v === i; });
    } else if (q.type === 'match') {
      good = q.pairs.every(function (p, i) { return STATE.matchPick[i] === p[1]; });
    } else {
      good = STATE.picked != null && q.opts[STATE.picked] && q.opts[STATE.picked].ok;
    }
    STATE.wasOk = good;
    STATE.shown = true;
    if (good) STATE.ok++;
    render();
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest ? ev.target.closest('[data-q2]') : null;
    if (!el) return;
    var act = el.getAttribute('data-q2');
    var q = cur();

    if (act === 'pick' && q && !STATE.shown) { STATE.picked = +el.getAttribute('data-i'); render(); return; }
    if (act === 'match' && q && !STATE.shown) {
      var mi = +el.getAttribute('data-i');
      STATE.matchPick[mi] = el.getAttribute('data-v');
      render(); return;
    }
    if (act === 'up' || act === 'down') {
      var i = +el.getAttribute('data-i');
      var j = act === 'up' ? i - 1 : i + 1;
      if (j < 0 || j >= STATE.order.length) return;
      var t = STATE.order[i]; STATE.order[i] = STATE.order[j]; STATE.order[j] = t;
      render(); return;
    }
    if (act === 'check') { checkAnswer(); return; }
    if (act === 'next') { STATE.i++; STATE.shown = false; STATE.picked = null; STATE.typed = ''; STATE.matchPick = []; STATE.order = null; render(); return; }
    if (act === 'retry') { start(STATE.sec); render(); return; }
    if (act === 'back') { if (window.__back) window.__back(); return; }
    if (act === 'open') {
      var id = el.getAttribute('data-link');
      var qq = cur();
      var terms = window.__reviewTerms ? window.__reviewTerms(qq) : [];
      var lbl = qq ? (qq.topic || qq.label || '') : '';
      if (window.__reviewPart && window.__reviewPart(id, terms, lbl)) return;
      if (window.__openLeaf) window.__openLeaf(id);
      return;
    }
    if (act === 'share' || act === 'save') {
      var d = certData();
      var path = window.CERT ? window.CERT.make(d) : '';
      var res = document.getElementById('cert-res');
      if (!path) { if (res) res.textContent = 'توليد الشهادة بيشتغل جوه التطبيق على الموبايل.'; return; }
      try {
        if (act === 'share') window.Native.shareCert(path); else window.Native.saveCert(path);
        if (res) res.textContent = act === 'share' ? 'الشهادة اتولدت — اختار التطبيق اللي تبعتها عليه.' : 'اختار مكان الحفظ.';
      } catch (e) { if (res) res.textContent = 'حصلت مشكلة في الشهادة.'; }
      return;
    }
  }, true);

  function reviewTerms(q) {
    var out = [];
    if (!q) return out;
    var t = q.type || 'mcq';
    if (t === 'match' && q.pairs) q.pairs.forEach(function (p) { if (p && p[1]) out.push(p[1]); });
    else if (t === 'order' && q.items) q.items.forEach(function (x) { out.push(x); });
    else if (q.opts) { for (var i = 0; i < q.opts.length; i++) if (q.opts[i].ok) out.push(q.opts[i].x); }
    if (!out.length && q.why) out.push(q.why);
    return out.filter(Boolean);
  }
  window.__reviewTerms = function (q) { return reviewTerms(q); };

  window.Q2 = {
    start: function (sec, opts) { start(sec, opts); return STATE; },
    resume: resume,
    hasResume: function () { var r = lsGet('makhazen.resume', null); return !!(r && r.ids && r.ids.length && (r.i || 0) < r.ids.length); },
    render: render,
    hasBank: function (id) { return !!bankOf(id); },
    state: function () { return STATE; }
  };
})();
