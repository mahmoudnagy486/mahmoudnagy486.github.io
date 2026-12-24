/* ============ طبقة اللعبة: الحماسة، الكوينز، XP، الهدف اليومى، المراحل والمستويات ============ */
(function () {
  var K = 'mk_game_v1';
  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function ls(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function ss(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function today() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dayDiff(a, b) { var x = new Date(a + 'T00:00:00'), y = new Date(b + 'T00:00:00'); return Math.round((y - x) / 86400000); }

  var DEF = { xp: 0, coins: 0, streak: 0, best: 0, last: '', gday: '', gcount: 0, gtarget: 3, lv: {}, fin: {}, lessons: {} };
  var G = ls(K, null) || {};
  for (var k in DEF) if (!(k in G)) G[k] = DEF[k];
  if (typeof G.lv !== 'object' || !G.lv) G.lv = {};
  if (typeof G.fin !== 'object' || !G.fin) G.fin = {};
  if (typeof G.lessons !== 'object' || !G.lessons) G.lessons = {};
  if (typeof G.lq !== 'object' || !G.lq) G.lq = {};
  G.certs = G.certs || [];
  function save() {
    var ok = false;
    try { if (window.__MK && window.__MK.safeSet) ok = window.__MK.safeSet(K, JSON.stringify(G), true); } catch (e) { }
    if (!ok) ss(K, G);
    try { if (window.SYNC && window.SYNC.soon) window.SYNC.soon(); } catch (e) { }
  }


  var I = {
    fire: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M12 2c1 3 4 4.2 4 8a4 4 0 0 1-8 0c0-1.2.4-2 .9-2.7C9.6 8.6 10 9.6 10 10.4c0 .9.7 1.6 1.5 1.6.9 0 1.5-.7 1.5-1.7 0-1.6-1-2.4-1-3.6C12 5.5 12 3.6 12 2zM7 12a5 5 0 1 0 10 0"/></svg>',
    coin: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><circle cx="12" cy="12" r="9" opacity=".25"/><circle cx="12" cy="12" r="6"/></svg>',
    bolt: '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor"><path d="M13 2 4 14h6l-1 8 9-12h-6z"/></svg>',
    target: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/></svg>',
    lock: '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>',
    check: '<svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 13l4 4 10-10"/></svg>',
    book: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 5h7v15H4zM13 5h7v15h-7z"/></svg>',
    check2: '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="3"><path d="M5 13l4 4 10-10"/></svg>',
    medal: '<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><path d="M8 2h8l-2 6h-4z"/><circle cx="12" cy="15" r="6" opacity=".9"/></svg>'
  };

  var LEVELS = [
    { id: 'easy', t: 'سهل', q: 8, diff: 'easy', coins: 12, xp: 20, n: '١' },
    { id: 'mid', t: 'متوسط', q: 10, diff: 'mid', coins: 18, xp: 32, n: '٢' },
    { id: 'hard', t: 'صعب', q: 12, diff: 'hard', coins: 26, xp: 48, n: '٣' }
  ];
  function lqRec(id) { G.lq = G.lq || {}; G.lq[id] = G.lq[id] || { stars: 0, pct: 0, passed: 0 }; return G.lq[id]; }
  var FLAT = null;
  function flatLessons() {
    try { if (FLAT && FLAT._n !== (window.SECTIONS || []).length) FLAT = null; } catch (e) { }
    if (FLAT) return FLAT;
    FLAT = [];
    sections().forEach(function (sec) {
      lessonList(sec).forEach(function (l, i) { FLAT.push({ id: l.id, t: l.t, min: l.min, sec: sec, i: i }); });
    });
    try { FLAT._n = (window.SECTIONS || []).length; } catch (e) { }
    return FLAT;
  }
  function flatIdx(id) { var f = flatLessons(); for (var i = 0; i < f.length; i++) if (f[i].id === id) return i; return -1; }
  function lessonUnlockedById(id) {
    var f = flatLessons(), i = flatIdx(id);
    if (i < 0) return true;
    /* الدرس اللى انت فاتحه دلوقتى ما يتقفلش عليك أبدًا */
    try {
      var cur = window.__MK && window.__MK.current && window.__MK.current();
      if (cur && cur.leaf && cur.leaf.id === id) return true;
    } catch (e) { }
    var e0 = f[i];
    if (e0.i === 0) return true;                       /* أول درس فى المرحلة مفتوح */
    var ls = lessonList(e0.sec);
    var prev = ls[e0.i - 1];
    if (!prev) return true;
    return !!lqRec(prev.id).passed;                    /* القفل جوه المرحلة بس */
  }
  function lessonUnlocked(sec, i, ls) { return lessonUnlockedById(ls[i].id); }
  function firstUndoneId() {
    var f = flatLessons(), i;
    /* أول درس لسه ما اتعداش وفاتح فعلًا */
    for (i = 0; i < f.length; i++) { if (!lqRec(f[i].id).passed && lessonUnlockedById(f[i].id)) return f[i].id; }
    /* لو كله مقفول لأى سبب: أول درس لسه ما اتعداش */
    for (i = 0; i < f.length; i++) { if (!lqRec(f[i].id).passed) return f[i].id; }
    return f.length ? f[f.length - 1].id : null;
  }
  function openFirstUndone() {
    try {
      var id = firstUndoneId();
      if (!id || !window.__MK || !window.__MK.openLeaf) return false;
      var cur = window.__MK.current && window.__MK.current();
      if (cur && cur.v === 'page' && cur.leaf && cur.leaf.id === id) return true;
      return window.__MK.openLeaf(id);
    } catch (e) { return false; }
  }
  function firstOpenLesson(sec) {
    var ls = lessonList(sec);
    for (var i = 0; i < ls.length; i++) if (!lqRec(ls[i].id).passed && lessonUnlocked(sec, i, ls)) return ls[i];
    return ls[0];
  }
  function allLessonsPassed(sec) {
    var ls = lessonList(sec);
    return ls.length > 0 && ls.every(function (l) { return !!lqRec(l.id).passed; });
  }
  function lockMsg() { toastMsg('الدرس ده مقفول — خلّص اختبار الدرس اللى قبله الأول.'); }
  function toastMsg(t) {
    var old = document.getElementById('mkt'); if (old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement('div'); d.id = 'mkt'; d.className = 'mkt'; d.textContent = t;
    document.body.appendChild(d);
    setTimeout(function () { d.classList.add('in'); }, 20);
    setTimeout(function () { d.classList.remove('in'); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 320); }, 2400);
  }
  function lvlDef(id) { for (var i = 0; i < LEVELS.length; i++) if (LEVELS[i].id === id) return LEVELS[i]; return null; }
  function lvRec(secId, level) { G.lv[secId] = G.lv[secId] || {}; G.lv[secId][level] = G.lv[secId][level] || { stars: 0, pct: 0, done: 0 }; return G.lv[secId][level]; }
  function starsFor(pct) { return pct >= 90 ? 3 : (pct >= 80 ? 2 : (pct >= 70 ? 1 : 0)); }
  function userLevel() { return Math.floor(G.xp / 120) + 1; }
  function userProg() { return Math.round((G.xp % 120) / 120 * 100); }
  function sections() { return window.__MK ? window.__MK.sections() : []; }
  function digits(t) { return window.__MK ? window.__MK.digits(t) : String(t); }

  /* ---- فتح المراحل ---- */
  function stageState(i) {
    var S = sections(), sec = S[i];
    if (!sec) return 'open';
    var ls = lessonList(sec);
    if (!ls.length) return 'open';
    if (!lessonUnlockedById(ls[0].id)) return 'locked';
    var f = G.fin[sec.id];
    if (f && f.pct >= 70) return 'done';
    return 'open';
  }
  function stageDone(secId) { var f = G.fin[secId]; return !!(f && f.pct >= 70); }
  function stageStars(secId) { var r = G.lv[secId] || {}, n = 0; LEVELS.forEach(function (L) { if ((r[L.id] || {}).stars >= 1) n++; }); return n; }
  function secById(id) { var S = sections(); for (var i = 0; i < S.length; i++) if (S[i].id === id) return S[i]; return null; }
  function levelState(secId, idx) {
    var sec = secById(secId);
    if (sec && !allLessonsPassed(sec)) return 'locked';
    var r = G.lv[secId] || {};
    if (idx === 0) return 'open';
    var prev = LEVELS[idx - 1];
    return ((r[prev.id] || {}).stars >= 1) ? 'open' : 'locked';
  }
  function allPassed(secId) { var r = G.lv[secId] || {}; return LEVELS.every(function (L) { return (r[L.id] || {}).stars >= 1; }); }

  /* ---- عدّادات ---- */
  function activity() {
    var t = today();
    if (G.last !== t) {
      if (G.last && dayDiff(G.last, t) === 1) G.streak = (G.streak || 0) + 1; else G.streak = 1;
      G.last = t;
      if (G.streak > (G.best || 0)) G.best = G.streak;
    }
    if (G.gday !== t) { G.gday = t; G.gcount = 0; }
    G.gcount = (G.gcount || 0) + 1;
  }
  function grant(coins, xp) {
    var before = userLevel();
    G.coins = (G.coins || 0) + coins; G.xp = (G.xp || 0) + xp;
    var after = userLevel();
    if (after > before) lvlUpToast(after);
  }
  function lvlUpToast(lv) {
    var old = document.getElementById('lvup'); if (old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement('div'); d.id = 'lvup'; d.className = 'lvup';
    d.innerHTML = '<div class="lu-t">\u2b50 وصلت للمستوى ' + digits(lv) + '</div>' +
      '<div class="lu-s">كل ' + digits(120) + ' نقطة خبرة = مستوى جديد</div>';
    document.body.appendChild(d);
    setTimeout(function () { d.classList.add('in'); }, 30);
    setTimeout(function () { d.classList.remove('in'); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 420); }, 2800);
  }
  function onLessonOpen(id) {
    var fresh = !G.lessons[id];
    if (fresh) { G.lessons[id] = 1; grant(4, 8); activity(); save(); paintBar(); }
  }

  /* ---- الشريط العلوى ---- */
  function paintBar() {
    var el = document.getElementById('gbar');
    if (!el) return;
    var t = today();
    if (G.gday !== t) { G.gday = t; G.gcount = 0; save(); }
    var p = Math.min(100, Math.round((G.gcount || 0) / (G.gtarget || 3) * 100));
    el.innerHTML =
      '<span class="gb fire" title="الحماسة">' + I.fire + '<b>' + digits(G.streak || 0) + '</b></span>' +
      '<span class="gb coin" title="الكوينز">' + I.coin + '<b>' + digits(G.coins || 0) + '</b></span>' +
      '<span class="gb xp" title="نقاط الخبرة">' + I.bolt + '<b>' + digits(G.xp || 0) + '</b></span>' +
      '<span class="gb goal" title="الهدف اليومى">' + I.target + '<b>' + digits(G.gcount || 0) + '/' + digits(G.gtarget || 3) + '</b></span>' +
      '<span class="gbar-line"><i style="width:' + p + '%"></i></span>';
  }

  /* ---- الرئيسية: خريطة المراحل ---- */
  function homeHtml() {
    var S = sections(), h = '';
    h += '<div class="home-top"><div class="ht-l"><div class="ht-hi">أهلاً' + (window.__MK && window.__MK.name() ? ' ' + window.__MK.name() : '') + '</div>' +
      '<div class="ht-sub">خريطة المخازن — ١١ مرحلة، كل مرحلة ٣ مستويات</div></div>' +
      '<div class="lvlchip">⚡ المستوى ' + digits(userLevel()) + '</div></div>';
    if (window.__MK && window.__MK.hasResume && window.__MK.hasResume()) {
      h += '<button class="btn resume-btn" data-resume="1">وقفت هنا — كمّل من مكانك ‹</button>';
    }
    h += '<div class="map">';
    var nextIdx = -1;
    for (var i = 0; i < S.length; i++) { if (stageState(i) === 'open') { nextIdx = i; break; } }
    for (var j = 0; j < S.length; j++) {
      var s = S[j], st = stageState(j), stars = stageStars(s.id);
      var cls = 'mnode ' + (j % 2 ? 'right' : 'left') + ' ' + st + (j === nextIdx ? ' next' : '');
      var img = window.__MK ? window.__MK.secImg(s.id) : '';
      h += '<div class="' + cls + '" data-stage="' + j + '">' +
        '<div class="disc">' + (img ? '<img loading="lazy" src="' + img + '" alt="">' : '<span>' + digits(j + 1) + '</span>') +
        (st === 'locked' ? '<span class="lock">' + I.lock + '</span>' : (st === 'done' ? '<span class="lock done">' + I.check + '</span>' : '')) + '</div>' +
        '<div class="lbl"><div class="mt">' + digits(j + 1) + ' · ' + (window.__MK ? window.__MK.rich(s.t) : s.t) + (j === nextIdx ? '<span class="badge-next">الجاية</span>' : '') + '</div>' +
        '<div class="ms">' + (st === 'locked' ? 'مقفولة' : (st === 'done' ? 'خلصتها · الامتحان ' + digits((G.fin[s.id] || {}).pct || 0) + '٪' : digits(lessonsDone(s)) + ' من ' + digits(lessonList(s).length) + ' درس')) + '</div>' +
        '</div></div>';
    }
    h += '</div>';
    return h;
  }
  function lessonsDone(sec) { var n = 0; lessonList(sec).forEach(function (l) { if (lqRec(l.id).passed) n++; }); return n; }
  function starsHtml(n) { var s = ''; for (var i = 0; i < 3; i++) s += '<span class="' + (i < n ? 'on' : '') + '">★</span>'; return s; }

  /* ---- شاشة المرحلة: المحتوى الأول، والاختبار فى تاب تانى ---- */
  function lessonList(sec) {
    var out = [];
    if (sec.units && sec.units.length) {
      sec.units.forEach(function (u) {
        (u.lessons || []).forEach(function (l) { out.push({ id: l.id, t: l.t, min: (l.course && l.course.minutes) || 4 }); });
      });
    } else {
      (function walk(a) {
        (a || []).forEach(function (x) {
          if (x.children && x.children.length) walk(x.children);
          else out.push({ id: x.id, t: x.t, min: (x.course && x.course.minutes) || 4 });
        });
      })(sec.nodes);
    }
    return out;
  }
  function stageHtml(sec) {
    var S = sections(), idx = -1;
    for (var k = 0; k < S.length; k++) if (S[k].id === sec.id) idx = k;
    var img = window.__MK ? window.__MK.secImg(sec.id) : '';
    var lessons = lessonList(sec);
    var readN = 0;
    lessons.forEach(function (l) { if (lqRec(l.id).passed) readN++; });
    var h = '<div class="st-hero">' + (img ? '<img src="' + img + '" alt="">' : '') +
      '<div class="ov"><h2>' + digits(idx + 1) + ' · ' + window.__MK.rich(sec.t) + '</h2>' +
      '<p>' + digits(lessons.length) + ' درس · ' + digits(readN) + ' خلصتهم' +
      (function () { var f = G.fin[sec.id]; return (f && f.pct >= 70) ? ' · الامتحان الكبير: ' + digits(f.pct) + '٪' : ' · الامتحان الكبير لسه'; })() + '</p></div></div>';
    var openL = firstOpenLesson(sec);
    if (openL && !lqRec(openL.id).passed) {
      h += '<button class="btn start-read" data-open="' + openL.id + '">' + (readN ? 'كمّل من' : 'اقرأ') + ' · ' + window.__MK.rich(window.__MK.lessonTitle(openL.t)) + '</button>';
    }
    if (window.__MK && window.__MK.hasResume && window.__MK.hasResume()) {
      h += '<button class="btn ghost resume-btn" data-resume="1">وقفت هنا — كمّل من مكانك ‹</button>';
    }
    h += '<div class="read-prog"><span>خلصت ' + digits(readN) + ' من ' + digits(lessons.length) + ' درس</span><span class="rp"><i style="width:' + Math.round(readN / Math.max(1, lessons.length) * 100) + '%"></i></span></div>';
    h += '<div class="lrow-list">';
    lessons.forEach(function (l, i) {
      var passed = !!lqRec(l.id).passed, unlocked = lessonUnlocked(sec, i, lessons);
      var cls = passed ? 'done' : (unlocked ? 'open' : 'locked');
      var right = passed ? ('خلصت' + (lqRec(l.id).pct ? ' · ' + digits(lqRec(l.id).pct) + '٪' : '')) : (unlocked ? 'مفتوح' : 'مقفول');
      h += '<div class="lrow ' + cls + '" ' + (unlocked ? 'data-open="' + l.id + '"' : 'data-locked="1"') + '>' +
        '<div class="lr-n">' + (passed ? '\u2713' : (unlocked ? digits(i + 1) : '\u{1F512}')) + '</div>' +
        '<div class="lr-b"><div class="lr-t">' + window.__MK.rich(window.__MK.lessonTitle(l.t)) + '</div>' +
        '<div class="lr-s">' + right + ' · ' + digits(l.min) + ' دقايق</div></div>' +
        '<div class="lr-a">' + (unlocked ? '\u2039' : '') + '</div></div>';
    });
    h += '</div>';
    h += '<div class="tabpane" id="pane-quiz">';
    h += '<p class="note" style="margin:2px 0 10px">فيه اختبار صغير بعد كل درس، والامتحان الكبير فى آخر المرحلة.</p>';
    var fin = G.fin[sec.id] || { stars: 0, pct: 0 }, fOpen = allLessonsPassed(sec);
    h += '<div class="lv-card final' + (fOpen ? '' : ' locked') + '" ' + (fOpen ? 'data-final="1"' : '') + '>' +
      '<div class="lv-n">' + I.medal + '</div><div class="lv-b"><div class="lv-t">الامتحان الكبير + الشهادة</div>' +
      '<div class="lv-s">' + (fOpen ? 'مفتوح — ٢٨ سؤال من كل المرحلة، والشهادة عند ٩٠٪' : 'مقفول لحد ما تخلص دروس المرحلة (' + digits(readN) + ' من ' + digits(lessons.length) + ')') + '</div></div>' +
      '<div class="lv-r"><div class="stars">' + starTriple(fin.stars) + '</div><div class="lv-s">' + (fin.pct ? digits(fin.pct) + '٪' : '') + '</div></div></div>';
    h += '</div>';
    h += '<div class="res-actions"><button class="btn ghost" data-open="' + (lessons[0] ? lessons[0].id : '') + '">ارجع للدروس</button></div>';
    return h;
  }
  function starTriple(n) { var s = ''; for (var i = 0; i < 3; i++) s += '<span class="' + (i < n ? 'on' : '') + '">★</span>'; return s; }
  function secLessons(sec) {
    var n = 0;
    if (sec.units && sec.units.length) sec.units.forEach(function (u) { n += (u.lessons || []).length; });
    else (function walk(a) { (a || []).forEach(function (x) { if (x.children && x.children.length) walk(x.children); else n++; }); })(sec.nodes);
    return n;
  }

  /* ---- خريطة الدروس داخل المراحل (مسار خط واحد) ---- */
  var IDX = null;
  function buildIdx() {
    if (IDX) return IDX;
    IDX = {};
    sections().forEach(function (sec) {
      lessonList(sec).forEach(function (l, i) { IDX[l.id] = { sec: sec, i: i, n: lessonList(sec).length }; });
    });
    return IDX;
  }
  function secReadAll(sec) { return allLessonsPassed(sec); }
  function firstUnread(sec) { return firstOpenLesson(sec); }
  /* شريط وملاحة جوه الدرس */
  /* قايمة دروس المرحلة نفسها: المكتمل عادى، واللى لسه ما اتعداش عليه علامة قفل ومش بيفتح */
  function stageListHtml(m, ls) {
    var h = '<div class="slist" hidden>';
    for (var i = 0; i < ls.length; i++) {
      var l = ls[i], passed = !!lqRec(l.id).passed, unlocked = lessonUnlockedById(l.id);
      var cur = (i === m.i);
      var cls = 'slist-i' + (passed ? ' done' : '') + (unlocked ? '' : ' locked') + (cur ? ' cur' : '');
      h += '<button class="' + cls + '" data-open="' + l.id + '"' + (unlocked ? '' : ' disabled') + '>' +
        '<span class="slist-n">' + digits(i + 1) + '</span>' +
        '<span class="slist-t">' + window.__MK.rich(l.t) + '</span>' +
        '<span class="slist-s">' + (passed ? (I.check + ' خلص') : (unlocked ? 'افتح' : I.lock)) + '</span>' +
        '</button>';
    }
    return h + '</div>';
  }

  function lessonNav(leaf) {
    var map = buildIdx(), m = map[leaf.id];
    var view = document.getElementById('view');
    if (!m || !view) return;
    var ls = lessonList(m.sec);
    var hdr = document.createElement('div');
    hdr.className = 'lnav-top';
    hdr.innerHTML = '<div class="lnav-t">الدرس <span class="num">' + digits(m.i + 1) + '</span> من <span class="num">' + digits(ls.length) + '</span> · ' + window.__MK.rich(m.sec.t) + '</div>' +
      '<div class="lnav-bar"><i style="width:' + Math.round((m.i + 1) / ls.length * 100) + '%"></i></div>' +
      '<button class="btn ghost lnav-save" data-savepos="1">وقفت هنا — احفظ مكانى</button>' +
      '<button class="btn ghost lnav-list" data-slist="1">دروس المرحلة (' + digits(ls.length) + ')</button>' +
      stageListHtml(m, ls);
    view.insertBefore(hdr, view.firstChild);
    (function () {
      var b = hdr.querySelector('[data-slist]');
      var p = hdr.querySelector('.slist');
      if (b && p) b.addEventListener('click', function () { p.hidden = !p.hidden; });
    })();
    var prev = m.i > 0 ? ls[m.i - 1] : null;
    var next = m.i + 1 < ls.length ? ls[m.i + 1] : null;
    /* نخفى ملاحة الصفحة القديمة (السابق/التالي + اختبر نفسك) عشان المسار يبقى خط واحد */
    view.querySelectorAll('.pager,.done-bar').forEach(function (n) { n.style.display = 'none'; });
    view.querySelectorAll('[data-quiz]').forEach(function (n) { var w = n.closest('div'); if (w) w.style.display = 'none'; });
    var ftr = document.createElement('div');
    ftr.className = 'lnav-foot';
    var h = '';
    var passed = lqRec(leaf.id).passed;
    if (prev) h += '<button class="btn ghost lnav-prev" data-open="' + prev.id + '">‹ الدرس اللى قبله</button>';
    if (!passed) {
      /* قبل الاجتياز: مفيش أى زرار تخطى — بس اختبار الدرس */
      h += '<button class="btn lnav-next" data-lessonquiz="' + leaf.id + '">اختبر الدرس · لازم ٧٠٪ عشان تكمّل ‹</button>';
    } else {
      if (next) h += '<button class="btn lnav-next" data-open="' + next.id + '">الدرس اللى بعده: ' + window.__MK.rich(window.__MK.lessonTitle(next.t)) + ' ‹</button>';
      else h += '<button class="btn lnav-next" data-stagedone="1">خلصت دروس المرحلة · اختبر نفسك ‹</button>';
      h += '<button class="btn ghost" data-home="1">الرئيسية</button>';
    }
    ftr.innerHTML = h;
    view.appendChild(ftr);
  }
  /* شاشة نهاية دروس المرحلة */
  function curSec() {
    var c = window.__MK && window.__MK.current();
    if (!c) return null;
    if (c.sec) return c.sec;
    if (c.leaf) { var m = buildIdx()[c.leaf.id]; return m ? m.sec : null; }
    return null;
  }
  function stageDoneHtml(sec) {
    var ls = lessonList(sec), readN = 0;
    ls.forEach(function (l) { if (lqRec(l.id).passed) readN++; });
    var h = '<div class="done-wrap"><div class="done-ico">' + I.medal + '</div>' +
      '<div class="done-t">خلصت دروس المرحلة</div>' +
      '<div class="done-s">' + window.__MK.rich(sec.t) + ' · قرأت ' + digits(readN) + ' من ' + digits(ls.length) + ' درس</div>' +
      '<div class="res-actions"><button class="btn" data-stagefinal="1">ابدأ الامتحان الكبير · ٢٨ سؤال ‹</button>' +
      '<button class="btn ghost" data-open="' + ls[0].id + '">ارجع للدرس الأول</button>' +
      (G.certs.some(function (c) { return c.secId === sec.id; }) ? '<button class="btn ghost" data-mycerts="1">شهادتى فى النظام ده</button>' : '') +
      '</div></div>';
    return h;
  }

  /* ---- بدء مستوى ---- */
  function startLevel(secId, level) {
    var sec = null, S = sections();
    for (var i = 0; i < S.length; i++) if (S[i].id === secId) sec = S[i];
    if (!sec || !window.Q2) return;
    var L = lvlDef(level) || { q: 28, diff: '' };
    window.Q2.start(sec, { count: L.q, diff: L.diff, level: level });
    if (window.__MK) window.__MK.go({ v: 'q2', sec: sec });
  }
  function startLessonQuiz(leafId) {
    var m = buildIdx()[leafId];
    if (!m || !window.Q2) return;
    window.Q2.start(m.sec, { count: 4, lesson: leafId, level: 'lesson', leaf: leafId });
    if (window.__MK) window.__MK.go({ v: 'q2', sec: m.sec });
  }
  function startFinal(secId) {
    var sec = null, S = sections();
    for (var i = 0; i < S.length; i++) if (S[i].id === secId) sec = S[i];
    if (!sec || !window.Q2) return;
    window.Q2.start(sec, { count: 28, diff: '', level: 'final' });
    if (window.__MK) window.__MK.go({ v: 'q2', sec: sec });
  }

  /* ---- شاشة النتيجة ---- */
  function resultHtml(ST) {
    var sec = ST.sec, total = ST.list.length, ok = ST.ok;
    var pct = total ? Math.round(ok / total * 100) : 0;
    var level = (ST.opts && ST.opts.level) || 'easy';
    if (level === 'lesson') return lessonResultHtml(ST);
    var stars = starsFor(pct), isFinal = level === 'final';
    var L = lvlDef(level) || { coins: 100, xp: 150 };
    var rec = isFinal ? (G.fin[sec.id] = G.fin[sec.id] || { stars: 0, pct: 0 }) : lvRec(sec.id, level);
    var first = !rec.stars;
    var coins = Math.round(L.coins * (first ? 1 : 0.3)), xp = Math.round(L.xp * (first ? 1 : 0.3));
    if (isFinal && pct >= 90) addCert(ST, sec, pct);
    if (pct >= 70) {
      if (pct > (rec.pct || 0)) rec.pct = pct;
      if (stars > (rec.stars || 0)) rec.stars = stars;
      rec.done = 1;
      grant(coins, xp); activity(); save(); paintBar();
    }
    var passed = pct >= 70;
    var h = '<div class="res" id="reswrap"><div class="res-ttl">' + (isFinal ? 'الامتحان الكبير' : 'مستوى ' + (lvlDef(level) || {}).t) + ' — ' + window.__MK.rich(sec.t) + '</div>' +
      '<div class="star-row">' + [1, 2, 3].map(function (i) { return '<span class="' + (i <= stars ? 'on' : '') + '">★</span>'; }).join('') + '</div>' +
      '<div class="pct">' + digits(pct) + '٪</div>' +
      '<p class="res-sub">' + digits(ok) + ' صح من ' + digits(total) + (passed ? (stars === 3 ? ' — تمام! ٣ نجوم' : (stars === 2 ? ' — قريب من التلاتة' : ' — عدّيت')) : ' — محتاج ٧٠٪ عشان تفتح اللي بعده') + '</p>';
    if (passed) {
      h += '<div class="rewards"><span class="rw">' + I.coin + '<span class="num">+' + digits(coins) + '</span></span><span class="rw xp">' + I.bolt + '<span class="num">+' + digits(xp) + '</span></span>' +
        '<span class="rw">' + I.fire + '<span class="num">' + digits(G.streak || 0) + '</span></span></div>';
    }
    var nx = nextLevel(level);
    h += '<div class="bar"><i id="resbar"></i></div><div class="res-sub">المستوى العام ' + digits(userLevel()) + ' · ' + digits(G.xp) + ' XP</div>';
    h += '<div class="res-actions">';
    if (passed && nx) h += '<button class="btn" data-golevel="' + nx + '">اللى بعده: ' + (nx === 'final' ? 'الامتحان النهائى' : 'مستوى ' + lvlDef(nx).t) + ' ‹</button>';
    if (passed && isFinal) {
      var SX = sections(), ix = -1, qx;
      for (qx = 0; qx < SX.length; qx++) if (SX[qx].id === sec.id) ix = qx;
      var nsec = (ix >= 0 && ix + 1 < SX.length) ? SX[ix + 1] : null;
      h += '<button class="btn" data-nextstage="1">' + (nsec ? 'اللى بعده: ' + window.__MK.rich(nsec.t) + ' ‹' : 'خلصت كل المراحل ‹') + '</button>';
      h += '<button class="btn ghost" data-gostage="1">ارجع للمرحلة</button>';
    }
    h += '<button class="btn ghost" data-goretry="1">' + (isFinal ? 'أعد الامتحان بأسئلة جديدة' : 'أعد المستوى بأسئلة جديدة') + '</button>' +
      '<button class="btn ghost" data-home="1">الرئيسية</button>' +
      '<button class="btn ghost" data-goback="1">رجوع</button></div>';
    if (isFinal && pct >= 90) {
      h += '<div class="certwrap"><div class="lr-t">شهادة إتمام النظام</div><canvas id="q2cert" class="certcv"></canvas>' +
        '<button class="btn" data-q2="share">استخرج الشهادة وشاركها</button><div style="height:10px"></div>' +
        '<button class="btn ghost" data-q2="save">حفظ على الموبايل</button><div id="cert-res" class="note"></div></div>';
    }
    h += '</div>';
    RES = { sec: sec, level: level, pct: pct, stars: stars };
    return h;
  }
  /* بعد ما درس يتعدّى: نحدّث قايمة دروس المرحلة اللى ظاهرة تحت الدرس من غير ما نعيد تحميل الصفحة */
  function refreshStageList() {
    try {
      var top = document.querySelector('.lnav-top'); if (!top) return;
      var cur = window.__MK && window.__MK.current && window.__MK.current();
      if (!cur || cur.v !== 'page' || !cur.leaf) return;
      var map = buildIdx(), m = map[cur.leaf.id]; if (!m) return;
      var ls = lessonList(m.sec), old = top.querySelector('.slist');
      var hid = old ? old.hidden : true;
      var tmp = document.createElement('div'); tmp.innerHTML = stageListHtml(m, ls);
      var nw = tmp.firstChild; if (!nw) return; nw.hidden = hid;
      if (old) old.parentNode.replaceChild(nw, old); else top.appendChild(nw);
    } catch (e) { }
  }
  function lessonResultHtml(ST) {
    var total = ST.list.length, ok = ST.ok, pct = total ? Math.round(ok / total * 100) : 0;
    var lid = ST.opts.leaf, rec = lqRec(lid), stars = starsFor(pct), passed = pct >= 70;
    var first = !rec.passed;
    var coins = first ? 8 : 2, xp = first ? 12 : 3;
    if (passed) { if (pct > (rec.pct || 0)) rec.pct = pct; if (stars > rec.stars) rec.stars = stars; rec.passed = 1; grant(coins, xp); activity(); save(); paintBar(); refreshStageList(); }
    var map = buildIdx(), m = map[lid] || { i: 0, n: 1 }, ls = m.sec ? lessonList(m.sec) : [];
    var next = (m.i + 1 < ls.length) ? ls[m.i + 1] : null;
    var h = '<div class="res" id="reswrap"><div class="res-ttl">اختبار الدرس — ' + window.__MK.rich(window.__MK.lessonTitle((window.__MK.findLeaf(lid) || {}).t || '')) + '</div>' +
      '<div class="star-row">' + [1, 2, 3].map(function (i) { return '<span class="' + (i <= stars ? 'on' : '') + '">★</span>'; }).join('') + '</div>' +
      '<div class="pct">' + digits(pct) + '٪</div>' +
      '<p class="res-sub">' + digits(ok) + ' صح من ' + digits(total) + (passed ? ' — عدّيت، الدرس اللى بعده اتفتح' : ' — محتاج ٧٠٪ عشان تكمّل') + '</p>';
    if (passed) h += '<div class="rewards"><span class="rw">' + I.coin + '<span class="num">+' + digits(coins) + '</span></span><span class="rw xp">' + I.bolt + '<span class="num">+' + digits(xp) + '</span></span></div>';
    h += '<div class="res-actions">';
    if (passed && next) h += '<button class="btn" data-open="' + next.id + '">الدرس اللى بعده: ' + window.__MK.rich(window.__MK.lessonTitle(next.t)) + ' ‹</button>';
    if (passed && !next) h += '<button class="btn" data-stagedone="1">خلصت دروس المرحلة · اختبر نفسك ‹</button>';
    h += '<button class="btn ghost" data-lessonquiz="' + lid + '">أعد اختبار الدرس</button>';
    h += '<button class="btn ghost" data-home="1">الرئيسية</button>';
    h += '<button class="btn ghost" data-goback="1">ارجع للدرس</button></div></div>';
    RES = { sec: m.sec, level: 'lesson', pct: pct, stars: stars };
    return h;
  }
  var RES = null;
  function addCert(ST, sec, pct) {
    try {
      if (!ST.certRef && window.CERT && window.CERT.newRef) ST.certRef = window.CERT.newRef();
      var ref = ST.certRef || ('CERT-' + String(Date.now()).slice(-8));
      for (var i = 0; i < G.certs.length; i++) if (G.certs[i].ref === ref) return;
      var nm = '';
      try { var o = JSON.parse(localStorage.getItem('makhazen.settings') || '{}'); nm = (o.full || o.name || '').trim(); } catch (e) { }
      G.certs.unshift({ ref: ref, secId: sec.id, secName: sec.t, pct: pct, name: nm, date: new Date().toISOString().slice(0, 10) });
      save();
    } catch (e) { }
  }
  function certCardHtml(c, i) {
    var d = c.date ? c.date.split('-') : [];
    var dt = d.length === 3 ? digits(d[0]) + '/' + digits(d[1]) + '/' + digits(d[2]) : '';
    return '<div class="cert-card"><div class="cc-top"><div class="cc-t">' + window.__MK.rich(c.secName) + '</div>' +
      '<div class="cc-pct num">' + digits(c.pct) + '٪</div></div>' +
      '<div class="cc-m"><span>' + dt + '</span><span class="cc-ref">' + c.ref + '</span></div>' +
      '<div class="cc-acts"><button class="btn sm" data-cert-view="' + i + '">عرض</button>' +
      '<button class="btn ghost sm" data-cert-dl="' + i + '">تنزيل</button></div></div>';
  }
  function certDataFor(c) {
    var nm = c.name || '';
    if (!nm) { try { var o = JSON.parse(localStorage.getItem('makhazen.settings') || '{}'); nm = (o.full || o.name || '').trim(); } catch (e) { } }
    return { name: nm, courseAr: c.secName, courseEn: '', ref: c.ref, style: (window.CERT && window.CERT.style) || 'a',
      issuer: window.CERT ? window.CERT.issuerOf({}) : '', signer: window.CERT ? window.CERT.signerOf({}) : '',
      signerTitle: window.CERT ? window.CERT.signerTitleOf({}) : '' };
  }
  /* ---- صفحة المصادر ---- */
  function allSources() {
    var out = [], seen = {};
    function add(o) {
      var key = (o.src || '') + '|' + (o.cap || '').slice(0, 30);
      if (!o.src || seen[key]) return;
      seen[key] = 1; out.push(o);
    }
    sections().forEach(function (sec) {
      var ls = [];
      if (sec.units && sec.units.length) sec.units.forEach(function (u) { (u.lessons || []).forEach(function (l) { ls.push(l); }); });
      else (function w(a) { (a || []).forEach(function (x) { if (x.children && x.children.length) w(x.children); else ls.push(x); }); })(sec.nodes);
      ls.forEach(function (l) {
        var blocks = l.blocks || [];
        blocks.forEach(function (b) {
          if (b.t === 'photo') add({ sec: sec.t, lesson: l.t, cap: b.cap, src: b.src, lic: b.lic, by: b.by, kind: 'صورة' });
          else if (b.t === 'img') add({ sec: sec.t, lesson: l.t, cap: b.cap, src: b.src, lic: b.lic || 'حقوق الجهة المالكة', by: b.by || '', kind: 'لقطة شاشة' });
          else if (b.imgs) b.imgs.forEach(function (im) { add({ sec: sec.t, lesson: l.t, cap: im.cap, src: im.src, lic: im.lic || 'حقوق الجهة المالكة', by: im.by || '', kind: 'لقطة شاشة' }); });
        });
      });
    });
    return out;
  }
  function sourcesHtml() {
    var list = allSources();
    var nNotes = (window.NOTES || []).filter(function (x) { return x.s; }).length;
    var h = '<div class="src-head"><div class="sh-t">المصادر والاعتمادات</div><div class="sh-n num">' + digits(list.length + nNotes) + '</div></div>' +
      '<p class="note">الصور ولقطات الشاشة المستخدمة فى التطبيق، ومصدر كل واحدة ورخصتها. اضغط الرابط تفتح الصفحة الأصلية.</p>';
    var cur = '';
    for (var i = 0; i < list.length; i++) {
      var o = list[i];
      if (o.sec !== cur) { cur = o.sec; h += '<div class="src-sec">' + window.__MK.rich(cur) + '</div>'; }
      h += '<div class="src-row"><div class="sr-t">' + window.__MK.rich(o.cap || o.lesson) + '</div>' +
        '<div class="sr-m">' + (o.by ? esc2(o.by) + ' · ' : '') + esc2(o.lic || '') + ' · <a href="' + esc2(o.src) + '" target="_blank" rel="noopener">المصدر</a></div></div>';
    }
    var N = window.NOTES || [];
    if (N.length) {
      h += '<div class="src-sec">ملاحظات نوتس يومى</div>';
      for (var n = 0; n < N.length; n++) {
        if (!N[n].s) continue;
        h += '<div class="src-row"><div class="sr-t">' + window.__MK.rich(N[n].t) + '</div>' +
          '<div class="sr-m">' + esc2(N[n].s) + '</div></div>';
      }
    }
    if (!list.length) h += '<p class="note">مفيش مصادر مسجلة.</p>';
    return h;
  }
  function esc2(t) { return String(t == null ? '' : t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function myCertsHtml() {
    var h = '<div class="certs-head"><div class="ch-t">شهاداتى</div><div class="ch-n num">' + digits(G.certs.length) + ' شهادة</div></div>';
    if (!G.certs.length) return h + '<p class="note">لسه مفيش شهادات. خلّص الامتحان النهائى لأى نظام بنتيجة ٩٠٪ أو أكتر والشهادة هتظهر هنا تلقائى.</p>';
    for (var i = 0; i < G.certs.length; i++) h += certCardHtml(G.certs[i], i);
    return h;
  }
  function downloadCert(i) {
    var c = G.certs[i]; if (!c || !window.CERT) return false;
    var p = window.CERT.make(certDataFor(c));
    if (!p) return false;
    try { if (window.Native && window.Native.saveCert) { window.Native.saveCert(p); return true; } } catch (e) { }
    return false;
  }
  function nextLevel(level) { var i = -1; for (var k = 0; k < LEVELS.length; k++) if (LEVELS[k].id === level) i = k; return i >= 0 && i < LEVELS.length - 1 ? LEVELS[i + 1].id : (i === LEVELS.length - 1 ? 'final' : null); }
  function afterPaint() {
    paintBar();
    setTimeout(paintBar, 60);
    var w = document.getElementById('reswrap'); if (!w) return;
    requestAnimationFrame(function () { w.classList.add('go'); });
    var b = document.getElementById('resbar');
    if (b) setTimeout(function () { b.style.width = (RES ? RES.pct : 0) + '%'; }, 120);
    if (RES && RES.stars === 3) confetti();
  }
  function confetti() {
    var c = document.createElement('div'); c.className = 'confetti';
    var cols = ['#f0b429', '#18a86a', '#3b82f6', '#ef6b3a', '#a855f7'];
    for (var i = 0; i < 26; i++) {
      var s = document.createElement('i');
      s.style.left = Math.round(Math.random() * 100) + '%';
      s.style.background = cols[i % cols.length];
      s.style.animationDuration = (1.1 + Math.random() * 1.1).toFixed(2) + 's';
      s.style.animationDelay = (Math.random() * .5).toFixed(2) + 's';
      c.appendChild(s);
    }
    document.body.appendChild(c);
    setTimeout(function () { if (c.parentNode) c.parentNode.removeChild(c); }, 2600);
  }

  /* ---- الأحداث ---- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var el;
    if ((el = t.closest && t.closest('[data-locked]'))) { e.preventDefault(); lockMsg(); return; }
    /* منع فتح درس مقفول من أى مكان */
    if ((el = t.closest && t.closest('[data-open]'))) {
      var lid0 = el.getAttribute('data-open');
      var mp = buildIdx()[lid0];
      if (mp) {
        var ls0 = lessonList(mp.sec);
        if (!lessonUnlocked(mp.sec, mp.i, ls0)) {
          e.preventDefault(); e.stopPropagation();
          if (e.stopImmediatePropagation) e.stopImmediatePropagation();
          lockMsg();
          return;
        }
      }
    }
    if ((el = t.closest('[data-stage]'))) {
      var S = sections(), i = +el.getAttribute('data-stage');
      var sec = S[i];
      if (stageState(i) === 'locked') { toastMsg('المرحلة دى مقفولة — خلّص دروس المرحلة اللى قبلها الأول.'); return; }
      if (window.__MK) {
        if (secReadAll(sec)) window.__MK.go({ v: 'section', sec: sec });
        else { var l0 = firstUnread(sec); if (window.__MK.openLeaf(l0.id)) return; window.__MK.go({ v: 'section', sec: sec }); }
      }
      return;
    }
    if ((el = t.closest('[data-stagedone]'))) {
      var cd = curSec();
      if (cd && window.__MK) window.__MK.go({ v: 'stageDone', sec: cd });
      return;
    }
    if ((el = t.closest('[data-stagequiz]'))) {
      var cq = curSec();
      if (cq && window.__MK) window.__MK.go({ v: 'section', sec: cq });
      return;
    }
    if ((el = t.closest('[data-tab]'))) {
      var tn = el.getAttribute('data-tab');
      var pane1 = document.getElementById('pane-lessons'), pane2 = document.getElementById('pane-quiz');
      if (pane1 && pane2) {
        pane1.hidden = tn !== 'lessons'; pane2.hidden = tn !== 'quiz';
        document.querySelectorAll('.tabs .tab').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-tab') === tn); });
      }
      return;
    }
    if ((el = t.closest('[data-lessons]'))) {
      var cs = curSec();
      if (cs && window.__MK) window.__MK.go({ v: 'lessons', sec: cs });
      return;
    }
    if ((el = t.closest('[data-level]'))) {
      var cs2 = curSec();
      if (cs2) startLevel(cs2.id, el.getAttribute('data-level'));
      return;
    }
    if ((el = t.closest('[data-stagefinal]'))) {
      var cs4 = curSec();
      if (cs4) startFinal(cs4.id);
      return;
    }
    if ((el = t.closest('[data-final]'))) {
      var cs3 = curSec();
      if (cs3) startFinal(cs3.id);
      return;
    }
    if ((el = t.closest('[data-golevel]'))) {
      if (RES) startLevel(RES.sec.id, el.getAttribute('data-golevel'));
      return;
    }
    if ((el = t.closest('[data-mycerts]'))) { if (window.__MK) window.__MK.go({ v: 'mycerts' }); return; }
    if ((el = t.closest('[data-cert-view]'))) { showCert(+el.getAttribute('data-cert-view')); return; }
    if ((el = t.closest('[data-cert-dl]'))) {
      var di = +el.getAttribute('data-cert-dl');
      var ok = downloadCert(di);
      el.textContent = ok ? 'اتنزلت ✓' : 'مش متاح هنا';
      return;
    }
    if ((el = t.closest('[data-lessonquiz]'))) { startLessonQuiz(el.getAttribute('data-lessonquiz')); return; }
    if ((el = t.closest('[data-goretry]'))) { if (RES) startLevel(RES.sec.id, RES.level); return; }
    if ((el = t.closest('[data-gostage]'))) { if (RES && window.__MK) window.__MK.go({ v: 'section', sec: RES.sec }); return; }
    if ((el = t.closest('[data-goback]'))) { if (window.__MK) window.__MK.back(); return; }
  }, true);

  function showCert(i) {
    var c = G.certs[i]; if (!c) return;
    var view = document.getElementById('view');
    var old = document.getElementById('cert-modal'); if (old) old.remove();
    var d = document.createElement('div');
    d.id = 'cert-modal'; d.className = 'cert-modal';
    d.innerHTML = '<div class="cm-in"><div class="cm-h"><span>' + window.__MK.rich(c.secName) + '</span><button class="cm-x" data-cert-close="1">×</button></div>' +
      '<canvas class="certcv" id="cmcv"></canvas>' +
      '<div class="cc-acts"><button class="btn" data-cert-dl="' + i + '">تنزيل الشهادة</button></div></div>';
    document.body.appendChild(d);
    if (window.CERT) {
      var cv = document.getElementById('cmcv');
      var faces = ['700 30px Amiri', '400 15px Amiri'];
      if (document.fonts && document.fonts.load) Promise.all(faces.map(function (f) { return document.fonts.load(f); })).then(function () { window.CERT.paint(cv, certDataFor(c)); }, function () { window.CERT.paint(cv, certDataFor(c)); });
      else window.CERT.paint(cv, certDataFor(c));
    }
  }
  document.addEventListener('click', function (e) {
    if (e.target.closest('[data-cert-close]') || (e.target.id === 'cert-modal')) {
      var m = document.getElementById('cert-modal'); if (m) m.remove();
    }
  }, true);

  /* بعد المزامنة: نعيد تحميل الحالة من التخزين جوه نفس الكائن G */
  function reload() {
    var n = ls(K, null) || {};
    var k;
    for (k in G) if (Object.prototype.hasOwnProperty.call(G, k)) delete G[k];
    for (k in DEF) G[k] = (n && (k in n)) ? n[k] : DEF[k];
    /* مفاتيح مش فى DEF (lq الدروس، الشهادات) لازم تترجع كمان — من غيرها كل تقدّم الدروس بيتمسح عند كل reload */
    if (n) for (k in n) if (Object.prototype.hasOwnProperty.call(n, k) && !(k in G)) G[k] = n[k];
    if (typeof G.lv !== 'object' || !G.lv) G.lv = {};
    if (typeof G.fin !== 'object' || !G.fin) G.fin = {};
    if (typeof G.lessons !== 'object' || !G.lessons) G.lessons = {};
    if (typeof G.lq !== 'object' || !G.lq) G.lq = {};
    G.certs = G.certs || [];
    return G;
  }

  window.GAME = {
    reload: reload,
    openFirstUndone: openFirstUndone,
    lessonCount: function () { return flatLessons().length; },
    firstUndoneId: firstUndoneId,
    isUnlocked: function (id) { return lessonUnlockedById(id); },
    toast: function (t) { toastMsg(t); },
    homeHtml: homeHtml, stageHtml: stageHtml, resultHtml: resultHtml, paintBar: paintBar,
    afterPaint: afterPaint, onLessonOpen: onLessonOpen, lessonNav: lessonNav, stageDoneHtml: stageDoneHtml, startLessonQuiz: startLessonQuiz, startLevel: startLevel, startFinal: startFinal,
    state: function () { return G; }, save: save, myCertsHtml: myCertsHtml, downloadCert: downloadCert, showCert: showCert, sourcesHtml: sourcesHtml
  };
})();
