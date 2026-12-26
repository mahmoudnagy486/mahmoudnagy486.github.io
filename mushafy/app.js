/* خطط التسميع — تطبيق أوفلاين بالكامل */
(function () {
  'use strict';

  // ================= نص المصحف =================
  var Q = window.QURAN, SU = Q.surahs, PG = Q.pages, JZ = Q.juzs, LAYOUT = Q.layout;
  // السور المدنية (٢٨ سورة) — من تصنيف quran.com (revelation_place)
  var MADANI = {}; [2, 3, 4, 5, 8, 9, 13, 22, 24, 33, 47, 48, 49, 55, 57, 58, 59, 60, 61, 62, 63, 64, 65, 66, 76, 98, 99, 110].forEach(function (n) { MADANI[n] = 1; });
  var SAJDA = {}; (Q.sajda || []).forEach(function (g) { SAJDA[g + 1] = 1; });
  var RUB = {}; (window.RUBS || []).forEach(function (g) { RUB[g] = 1; });
var TX = buildTexts();
var TOP = (window.TOPICS || []).map(function (t) {
  var su = SU[t.s - 1];
  return { s: su.start + t.from - 1, e: su.start + t.to - 1, name: t.name, su: su.name, from: t.from, to: t.to };
});
function buildTexts() {
  var T = new Array(6236), g = 0;
  for (var p = 0; p < LAYOUT.length; p++) {
    g = PG[p];
    var lines = LAYOUT[p];
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      if (!ln || (ln.charCodeAt(0) === 0 && (ln.charAt(1) === 'h' || ln.charAt(1) === 'b'))) continue;
      var parts = ln.split(/(\u0000e[^\u0000]+\u0000)/);
      for (var k = 0; k < parts.length; k++) {
        var seg = parts[k];
        if (!seg) continue;
        if (seg.charCodeAt(0) === 0) { g++; continue; }
        var t = seg.trim();
        if (!t) continue;
        // البسملة الملزوقة في أول آية من السورة بتتشال من نص الآية
        if (!T[g] && SU[surahIdxOf(g)].start === g && surahIdxOf(g) > 0 && t.indexOf(Q.basmala) === 0) {
          t = t.slice(Q.basmala.length).trim();
          if (!t) continue;
        }
        T[g] = T[g] ? T[g] + ' ' + t : t;
      }
    }
  }
  for (var j = 0; j < T.length; j++) if (!T[j]) T[j] = '';
  return T;
}
  var TOTAL = TX.length, LAST = TOTAL - 1;
  var ARD = '٠١٢٣٤٥٦٧٨٩';
  function ay(n) { n = +n || 0; if (n === 1) return 'آية'; if (n === 2) return 'آيتين'; if (n >= 3 && n <= 10) return 'آيات'; return 'آية'; }
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return ARD[+d]; }); }
  function toNum(s) { return String(s || '').replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x660); }).replace(/[^0-9]/g, ''); }
  var _offNote = 0;
  function offlineNote() {
    if (_offNote) return; _offNote = 1;
    toast(navigator.onLine === false ? 'مفيش نت — الصفحة دي بالنص العادي' : 'الصفحة دي مش متحمّلة — بالنص العادي');
  }

  // ---------- خطوط ----------
  var QFMAP = {
    mushaf: "'AmiriQuran','Scheherazade','Amiri',serif",
    naskh:  "'Scheherazade','AmiriQuran','Amiri',serif",
    kufi:   "'ReemKufi','Amiri',serif",
    thin:   "'Lateef','Amiri',serif"
  };
  var HFMAP = {
    amiri: "'Amiri',serif",
    naskh: "'Scheherazade','Amiri',serif",
    kufi:  "'ReemKufi','Amiri',serif",
    thin:  "'Lateef','Amiri',serif"
  };
  var QFONTS = [
    { id: 'mushaf', name: 'المصحف (أميري قرآن)', sample: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ' },
    { id: 'naskh',  name: 'نسخ واضح', sample: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ' },
    { id: 'kufi',   name: 'كوفي هندسي', sample: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ' },
    { id: 'thin',   name: 'رفيع', sample: 'الْحَمْدُ لِلَّهِ رَبِّ الْعَالَمِينَ' }
  ];
  var HFONTS = [
    { id: 'amiri', name: 'أميري (الافتراضي)', sample: 'سورة مريم • ٣٠٨' },
    { id: 'naskh', name: 'نسخ', sample: 'سورة مريم • ٣٠٨' },
    { id: 'kufi',  name: 'كوفي', sample: 'سورة مريم • ٣٠٨' },
    { id: 'thin',  name: 'رفيع', sample: 'سورة مريم • ٣٠٨' }
  ];
  var JUZW = ['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون','الحادي والعشرون','الثاني والعشرون','الثالث والعشرون','الرابع والعشرون','الخامس والعشرون','السادس والعشرون','السابع والعشرون','الثامن والعشرون','التاسع والعشرون','الثلاثون'];
  function bare(s) { return String(s || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/^سورة\s+/, '').replace(/\s+/g, ' ').trim(); }
  function juzWord(n) { return JUZW[n - 1] || ar(n); }
  function qfontKey() { return localStorage.getItem('hifz.qfont2') || 'mushaf'; }
  function hfontKey() { return localStorage.getItem('hifz.hfont') || 'amiri'; }
  var WEEK = ['الأحد', 'الاتنين', 'التلات', 'الأربع', 'الخميس', 'الجمعة', 'السبت'];
  var WEEKS = ['أحد', 'اتنين', 'تلات', 'أربع', 'خميس', 'جمعة', 'سبت'];
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];

  function surahIdxOf(g) {
    var lo = 0, hi = SU.length - 1;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (SU[m].start <= g) lo = m; else hi = m - 1; }
    return lo;
  }
  function pageOf(g) {
    var lo = 0, hi = PG.length - 1;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (PG[m] <= g) lo = m; else hi = m - 1; }
    return lo + 1;
  }
  function juzOf(g) {
    var lo = 0, hi = JZ.length - 1;
    while (lo < hi) { var m = (lo + hi + 1) >> 1; if (JZ[m] <= g) lo = m; else hi = m - 1; }
    return lo + 1;
  }
  function refOf(g) { var s = SU[surahIdxOf(g)]; return { name: s.name, ayah: g - s.start + 1, page: pageOf(g) }; }
  function refText(g) { var r = refOf(g); return r.name + ': ' + ar(r.ayah); }
  function rangeText(s, e) {
    var a = refOf(s), b = refOf(e);
    if (a.name === b.name) return a.name + ': ' + ar(a.ayah) + (b.ayah > a.ayah ? ' إلى ' + ar(b.ayah) : '');
    return a.name + ': ' + ar(a.ayah) + ' إلى ' + b.name + ': ' + ar(b.ayah);
  }
  function firstWord(t) {
    var parts = t.split(/\s+/);
    for (var i = 0; i < parts.length; i++) if (/[\u0621-\u064A]/.test(parts[i])) return parts[i];
    return '';
  }

  // ================= تواريخ =================
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function dkey(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return dkey(new Date()); }
  function parseKey(k) { var p = k.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(k, n) { var d = parseKey(k); d.setDate(d.getDate() + n); return dkey(d); }
  function dow(k) { return parseKey(k).getDay(); }
  function diffDays(a, b) { return Math.round((parseKey(b) - parseKey(a)) / 86400000); }
  function fmtDate(k) { var d = parseKey(k); return WEEK[d.getDay()] + ' ' + ar(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ' ' + ar(d.getFullYear()); }
  function fmtShort(k) { var d = parseKey(k); return ar(d.getDate()) + ' ' + MONTHS[d.getMonth()]; }

  // ================= الحالة =================
  var KEY = 'hifz.v1';
  var st = null, view = { tab: 'today', draft: null, test: null, sheet: null, page: null, sel: null, ovl: false, index: false };

  function load() {
    try { var raw = localStorage.getItem(KEY); if (!raw) return null; var s = JSON.parse(raw); if (s && s.plan && s.schedule) return s; } catch (e) { }
    return null;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { toast('مش قادر أحفظ على الجهاز'); } }

  // ================= الخطة =================
  function portionEnd(g, amount, mode) {
    if (mode === 'pages') {
      var p = pageOf(g), last = Math.min(604, p + amount - 1);
      var end = last >= 604 ? LAST : PG[last] - 1;
      return Math.max(g, Math.min(LAST, end));
    }
    return Math.min(LAST, g + amount - 1);
  }
  function nextActive(k, days) {
    if (!days || days.length >= 7) return k;
    var d = k;
    for (var i = 0; i < 21; i++) { if (days.indexOf(dow(d)) >= 0) return d; d = addDays(d, 1); }
    return k;
  }
  function topicPortions(plan) {
    var out = [], i = plan.topicFrom || 0, per = plan.perDay || 1;
    while (i < TOP.length) {
      var j = Math.min(TOP.length - 1, i + per - 1);
      out.push({ s: TOP[i].s, e: TOP[j].e, names: TOP.slice(i, j + 1).map(function (t) { return t.name; }), ti: i });
      i = j + 1;
    }
    return out;
  }
  function buildTopicSchedule(plan, fromPortion, startKey) {
    var ps = topicPortions(plan).slice(fromPortion || 0), out = [], k = startKey;
    for (var i = 0; i < ps.length; i++) {
      k = nextActive(k, plan.days);
      out.push({ date: k, s: ps[i].s, e: ps[i].e, names: ps[i].names, ti: ps[i].ti, status: 'pending', doneAt: null, rNear: false, rFar: false });
      k = addDays(k, 1);
    }
    return out;
  }
  function buildSchedule(plan, fromG, startKey) {
    if (plan.mode === 'topics') {
      var idx = 0;
      if (fromG > (plan.start || 0)) {
        var ps = topicPortions(plan);
        for (var q = 0; q < ps.length; q++) if (ps[q].s >= fromG) { idx = q; break; }
      }
      return buildTopicSchedule(plan, idx, startKey);
    }
    var out = [], g = fromG, k = startKey, guard = 0;
    while (g <= plan.end && guard++ < 3000) {
      k = nextActive(k, plan.days);
      var e = Math.min(portionEnd(g, plan.amount, plan.mode), plan.end);
      out.push({ date: k, s: g, e: e, status: 'pending', doneAt: null, rNear: false, rFar: false });
      g = e + 1; k = addDays(k, 1);
    }
    return out;
  }
  function amountForTarget(plan, target) {
    for (var a = plan.amount; a <= 604; a++) {
      var p2 = { start: plan.start, end: plan.end, mode: plan.mode, amount: a, days: plan.days };
      var sch = buildSchedule(p2, plan.start, today());
      if (sch.length && sch[sch.length - 1].date <= target) return a;
    }
    return 604;
  }
  function planStats(plan) {
    if (plan.mode === 'topics') {
      var ps = topicPortions(plan);
      var days = Math.ceil(ps.length / 1);
      var sch0 = buildTopicSchedule(plan, 0, today());
      return { sessions: sch0.length, finish: sch0.length ? sch0[sch0.length - 1].date : today(),
        pages: pageOf(plan.end) - pageOf(plan.start) + 1, ayahs: plan.end - plan.start + 1, topics: ps.length };
    }
    var sch = buildSchedule(plan, plan.start, today());
    var pages = pageOf(plan.end) - pageOf(plan.start) + 1;
    return { sessions: sch.length, finish: sch.length ? sch[sch.length - 1].date : today(), pages: pages, ayahs: plan.end - plan.start + 1 };
  }

  function reconcile() {
    var t = today(), missed = 0, firstMissed = null;
    st.schedule.forEach(function (p) {
      if (p.status === 'pending' && p.date < t) { p.status = 'missed'; missed++; if (!firstMissed) firstMissed = p.date; }
    });
    var idx = -1;
    for (var i = 0; i < st.schedule.length; i++) {
      if (st.schedule[i].status === 'pending' || st.schedule[i].status === 'missed') { idx = i; break; }
    }
    if (missed > 0 && idx >= 0) {
      var oldFinish = st.schedule[st.schedule.length - 1].date;
      var rest = buildSchedule(st.plan, st.schedule[idx].s, t);
      st.schedule = st.schedule.slice(0, idx).concat(rest);
      st.change = {
        days: missed, from: firstMissed, at: new Date().toISOString(),
        newFinish: rest.length ? rest[rest.length - 1].date : oldFinish, oldFinish: oldFinish
      };
      save();
    } else if (missed > 0) {
      save();
    }
  }

  function doneList() { return st.schedule.filter(function (p) { return p.status === 'done' || p.status === 'late'; }); }
  function doneAyahs() { return doneList().reduce(function (a, p) { return a + (p.e - p.s + 1); }, 0); }
  function planAyahs() { return st.plan.end - st.plan.start + 1; }
  function pctDone() { return Math.min(100, doneAyahs() / planAyahs() * 100); }
  function pctText() {
    var v = pctDone();
    if (v >= 10) return ar(Math.round(v));
    if (v > 0) return ar(Math.floor(v)) + '٫' + ar(Math.round((v - Math.floor(v)) * 10));
    return ar(0);
  }
  function frontier() {
    var g = st.plan.start - 1;
    doneList().sort(function (a, b) { return a.s - b.s; }).forEach(function (p) {
      if (p.s <= g + 1) g = Math.max(g, p.e);
    });
    return g;
  }
  function pageStart(p) { return PG[p - 1]; }
  function pageEnd(p) { return p >= 604 ? LAST : PG[p] - 1; }
  function pagesDone() {
    var f = frontier(), n = 0;
    for (var p = pageOf(st.plan.start); p <= pageOf(st.plan.end); p++) {
      var a = Math.max(pageStart(p), st.plan.start), b = Math.min(pageEnd(p), st.plan.end);
      if (b <= f) n++;
    }
    return n;
  }
  function juzDone() {
    var f = frontier(), n = 0;
    for (var j = juzOf(st.plan.start); j <= juzOf(st.plan.end); j++) {
      var a = JZ[j - 1], b = (j >= 30 ? LAST : JZ[j] - 1);
      a = Math.max(a, st.plan.start); b = Math.min(b, st.plan.end);
      if (b <= f) n++;
    }
    return n;
  }
  function streak() {
    var t = today(), n = 0, k = t;
    var byDate = {};
    doneList().forEach(function (p) { byDate[p.date] = 1; });
    if (!byDate[t]) k = addDays(t, -1);
    for (var i = 0; i < 400; i++) {
      if (st.plan.days.indexOf(dow(k)) < 0) { k = addDays(k, -1); continue; }
      if (byDate[k]) { n++; k = addDays(k, -1); } else break;
    }
    return n;
  }

  function ward() {
    var t = today();
    var todayP = null, nextP = null;
    st.schedule.forEach(function (p) {
      if (p.date === t && !todayP) todayP = p;
      if (!nextP && p.status === 'pending') nextP = p;
    });
    var done = doneList();
    var near = [], far = [];
    done.forEach(function (p) {
      if (diffDays(p.date, t) <= 6 && diffDays(p.date, t) >= -1) near.push(p); else far.push(p);
    });
    var slot = Math.floor(parseKey(t).getTime() / 86400000) % 7;
    var farToday = far.filter(function (_, i) { return i % 7 === slot; });
    return { today: todayP, next: nextP, near: near.slice(-7).reverse(), far: farToday, farAll: far.length };
  }

  // ================= واجهة =================
  var mainEl = document.getElementById('main');
  var tabsEl = document.getElementById('tabs');
  var toastEl = document.getElementById('toast');
  var toastT = null;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('show');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('show'); }, 2200);
  }
  var ICO = {
    flame: '<svg viewBox="0 0 24 24" width="14" height="14" fill="currentColor" style="vertical-align:-2.5px;margin-inline-end:5px"><path d="M12 1.7c.5 3.2 2.2 4.7 3.7 6.4 1.5 1.7 2.8 3.4 2.8 5.7A6.5 6.5 0 0 1 12 20.3a6.5 6.5 0 0 1-6.5-6.5c0-1.7.6-3.2 1.7-4.5.2 1 .7 1.8 1.5 2.3.2-3.4 1.6-6.6 3.3-9.9Z"/></svg>',
    page: '<svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align:-2px;margin-inline-end:4px"><path d="M6 3h9l4 4v14H6z"/></svg>'
  };
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }

  function renderTabs() {
    var IC = {
      today: '<path d="M12 21c0-6 3-9 8-10-1 6-4 9-8 10Z"/><path d="M12 21c0-5-3-8-7-9 1 5 3 8 7 9Z"/>',
      plan: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H19v15H6.5A2.5 2.5 0 0 0 4 20.5V5.5Z"/><path d="M8 7h7M8 11h5"/>',
      test: '<path d="M4 13a8 8 0 0 1 16 0"/><rect x="2.5" y="13" width="4.5" height="7" rx="2"/><rect x="17" y="13" width="4.5" height="7" rx="2"/>',
      stats: '<path d="M5 20V10M12 20V4M19 20v-7"/>'
    };
    var items = [
      { id: 'today', label: 'وردي' },
      { id: 'plan', label: 'الخطة' },
      { id: 'test', label: 'تسميع' },
      { id: 'stats', label: 'إحصائيات' }
    ];
    tabsEl.innerHTML = items.map(function (it) {
      return '<button class="tab ' + (view.tab === it.id ? 'on' : '') + '" data-act="tab" data-tab="' + it.id + '">' +
        '<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">' + IC[it.id] + '</svg>' +
        it.label + '</button>';
    }).join('');
  }

  function planPages() { return pageOf(st.plan.end) - pageOf(st.plan.start) + 1; }
  function ring(pct) {
    var r = 42, c = 2 * Math.PI * r, off = c * (1 - Math.min(100, pct) / 100);
    var A = ' text-anchor="middle" direction="rtl" style="direction:rtl;unicode-bidi:isolate"';
    // أقل من ١٪ الرقم مش بيقول حاجة — نعرض الصفحات. فوق كده النسبة هي الأوضح.
    var inner = pct >= 1
      ? '<text x="50" y="56"' + A + '>' + pctText() + '٪</text>'
      : '<text class="r1" x="50" y="55"' + A + '>' + ar(pagesDone()) + '</text>' +
        '<text class="r2" x="50" y="71"' + A + '>من ' + ar(planPages()) + '</text>';
    return '<svg class="ring" viewBox="0 0 100 100"><circle class="bg" cx="50" cy="50" r="' + r + '" fill="none" stroke-width="9"/>' +
      '<circle class="fg" cx="50" cy="50" r="' + r + '" fill="none" stroke-width="9" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + off.toFixed(1) + '" transform="rotate(-90 50 50)"/>' +
      inner + '</svg>';
  }

  function viewToday() {
    var w = ward(), pct = pctDone(), t = today();
    var h = '';
    if (st.change) {
      var ch = st.change;
      h += '<div class="banner">' +
        '<b>عدّلت الخطة عليك.</b> فاتك ' + ar(ch.days) + ' يوم، فوزّعت اللي ورا على الأيام الجاية. ' +
        'الختمة المتوقعة بقت <b>' + fmtShort(ch.newFinish) + '</b>' + (ch.oldFinish && ch.oldFinish !== ch.newFinish ? ' بدل ' + fmtShort(ch.oldFinish) : '') + '.' +
        '<div style="margin-top:8px"><button class="btn sm" data-act="dismiss-change">تمام</button></div></div>';
    }
    h += '<div class="card hero"><div class="row between"><div class="grow">' +
      '<p class="muted small">' + WEEK[dow(t)] + '، ' + ar(parseKey(t).getDate()) + ' ' + MONTHS[parseKey(t).getMonth()] + '</p>' +
      '<h2>ورد النهاردة</h2>' +
      '<p class="small" style="margin-top:6px;opacity:.85">' + (w.today ? ((w.today.status === 'done' || w.today.status === 'late') ? 'خلصت ورد النهاردة ✓' : 'عليك ' + ar(w.today.e - w.today.s + 1) + ' ' + ay(w.today.e - w.today.s + 1) + ' جديدة') : 'مفيش ورد جديد النهاردة') + '</p>' +
      '</div>' + ring(pct) + '</div>' +
      '<div class="row" style="margin-top:16px;gap:8px;flex-wrap:wrap">' +
      '<span class="streak">' + ar(streak()) + ' يوم متواصل</span>' +
      '<span class="streak">' + ar(pagesDone()) + ' صفحة</span></div></div>';

    if (w.today) {
      var p = w.today;
      var pa = pageOf(p.s), pb = pageOf(p.e);
      var doneToday = (p.status === 'done' || p.status === 'late');
      h += '<div class="card"><div class="row between"><span class="pill">حفظ جديد</span>' +
        '<span class="tiny muted">' + ar(pb - pa + 1) + ' صفحة • ' + ar(p.e - p.s + 1) + ' ' + ay(p.e - p.s + 1) + '</span></div>' +
        '<p class="range">' + esc(rangeText(p.s, p.e)) + '</p>' +
        (p.names ? '<p class="small muted">' + p.names.map(esc).join(' • ') + '</p>' : '') +
        '<p class="small muted">صفحة ' + ar(pa) + (pb !== pa ? ' إلى ' + ar(pb) : '') + '</p>' +
        '<div class="row" style="margin-top:12px;gap:8px">' +
        (doneToday
          ? '<button class="btn done grow" data-act="undo-new">✓ خلصت الحفظ</button>'
          : '<button class="btn primary grow" data-act="done-new">خلصت الحفظ</button>') + '</div>' +
        '<div class="row" style="margin-top:8px;gap:8px">' +
        '<button class="btn sm grow" data-act="open-page" data-p="' + pageOf(p.s) + '">افتح الصفحة</button>' +
        '<button class="btn sm grow" data-act="test-portion">تسميع</button></div></div>';
    } else {
      h += '<div class="card"><div class="row between"><span class="pill line">يوم راحة</span></div>' +
        '<p style="margin-top:8px">النهاردة مش من أيام الحفظ في خطتك.</p>' +
        (w.next ? '<p class="small muted" style="margin-top:4px">أقرب ورد: ' + WEEK[dow(w.next.date)] + ' ' + fmtShort(w.next.date) + ' — ' + esc(rangeText(w.next.s, w.next.e)) + '</p>' : '') +
        '<button class="btn ghost wide" style="margin-top:12px" data-act="add-today">عايز أحفظ النهاردة برضه</button></div>';
    }

    h += '<div class="card"><div class="row between"><span class="pill gold">مراجعة قريبة</span>' +
      '<span class="tiny muted">آخر ٧ أيام</span></div>';
    if (!w.near.length) h += '<p class="empty">لسه مفيش حاجة قريبة تراجعها.</p>';
    else {
      h += '<ul class="list">';
      w.near.forEach(function (p) {
        h += '<li><div class="grow">' + esc(rangeText(p.s, p.e)) + '</div>' +
          '<button class="btn sm ' + (p.rNear ? 'done' : '') + '" data-act="r-near" data-date="' + p.date + '">' + (p.rNear ? '✓' : 'راجع') + '</button></li>';
      });
      h += '</ul>';
    }
    h += '</div>';

    h += '<div class="card"><div class="row between"><span class="pill line">مراجعة بعيدة</span>' +
      '<span class="tiny muted">' + (w.farAll ? 'حصة النهاردة من ' + ar(w.farAll) + ' مقطع' : '') + '</span></div>';
    if (!w.far.length) h += '<p class="empty">' + (w.farAll ? 'مفيش حصة مراجعة بعيدة النهاردة.' : 'لسه مفيش مراجعة بعيدة.') + '</p>';
    else {
      h += '<ul class="list">';
      w.far.forEach(function (p) {
        h += '<li><div class="grow">' + esc(rangeText(p.s, p.e)) + '</div>' +
          '<button class="btn sm ' + (p.rFar ? 'done' : '') + '" data-act="r-far" data-date="' + p.date + '">' + (p.rFar ? '✓' : 'راجع') + '</button></li>';
      });
      h += '</ul>';
    }
    h += '</div>';
    return h;
  }

  function viewPlan() {
    var pct = pctDone(), ps = planStats(st.plan), w = ward();
    var h = '';
    h += '<div class="card"><div class="row between"><h3>التقدم</h3><span class="pill">' + pctText() + '٪</span></div>' +
      '<div class="progress" style="margin-top:12px"><i style="width:' + pct + '%"></i></div>' +
      '<p class="small muted" style="margin-top:8px">خلصت ' + ar(doneAyahs()) + ' ' + ay(doneAyahs()) + ' من ' + ar(planAyahs()) + '</p></div>';

    h += '<div class="grid2">' +
      '<div class="stat"><b>' + ar(pagesDone()) + '</b><span>صفحة خلصت</span></div>' +
      '<div class="stat"><b>' + ar(juzDone()) + '</b><span>جزء خلص</span></div>' +
      '<div class="stat"><b>' + ar(streak()) + '</b><span>يوم متواصل</span></div>' +
      '<div class="stat"><b>' + fmtShort(ps.finish) + '</b><span>الختمة المتوقعة</span></div></div>';

    h += '<h2>الأيام الجاية</h2><div class="card">';
    var upcoming = st.schedule.filter(function (x) { return x.status === 'pending'; }).slice(0, 7);
    if (!upcoming.length) h += '<p class="empty">خطتك خلصت. مبروك!</p>';
    else {
      h += '<ul class="list">';
      upcoming.forEach(function (p) {
        h += '<li data-act="open-page" data-p="' + pageOf(p.s) + '" style="cursor:pointer"><div class="grow">' + WEEK[dow(p.date)] + ' ' + fmtShort(p.date) + ' • ' + esc(rangeText(p.s, p.e)) + '</div><span class="tiny muted">صفحة ' + ar(pageOf(p.s)) + '</span></li>';
      });
      h += '</ul>';
    }
    h += '</div>';

    h += '<h2>آخر ١٤ يوم</h2><div class="card"><div class="days">';
    var byDate = {};
    st.schedule.forEach(function (p) { if (byDate[p.date] === undefined || p.status !== 'pending') byDate[p.date] = p; });
    for (var i = 13; i >= 0; i--) {
      var k = addDays(today(), -i), rec = byDate[k], cls = 'day';
      if (!rec) cls += ' rest';
      else if (rec.status === 'done') cls += ' done';
      else if (rec.status === 'late') cls += ' late';
      else if (rec.status === 'missed') cls += ' miss';
      h += '<div class="' + cls + '">' + WEEKS[dow(k)] + '<b>' + ar(parseKey(k).getDate()) + '</b></div>';
    }
    h += '</div><p class="tiny muted" style="margin-top:10px">أخضر = تم • برتقالي = متأخر • أحمر = فايت</p></div>';

    h += '<div class="row" style="gap:8px;margin-top:6px">' +
      '<button class="btn grow" data-act="edit-plan">تعديل الخطة</button>' +
      '<button class="btn grow" data-act="reset">خطة جديدة</button></div>';
    return h;
  }

  function viewStats() {
    var done = doneList(), t = today();
    var byDay = {};
    done.forEach(function (p) { var k = p.doneAt ? p.doneAt.slice(0, 10) : p.date; byDay[k] = (byDay[k] || 0) + (p.e - p.s + 1); });
    var week = [], max = 1;
    for (var i = 6; i >= 0; i--) { var k = addDays(t, -i); var v = byDay[k] || 0; week.push({ k: k, v: v }); if (v > max) max = v; }
    var monthTotal = 0, monthDays = 0;
    for (var j = 0; j < 30; j++) { var kk = addDays(t, -j); if (byDay[kk]) { monthTotal += byDay[kk]; monthDays++; } }

    var h = '<h2>آخر ٧ أيام</h2><div class="card"><div class="row" style="align-items:flex-end;gap:6px;height:120px">';
    week.forEach(function (d) {
      var hh = Math.max(4, Math.round(d.v / max * 96));
      h += '<div style="flex:1;text-align:center"><div style="height:96px;display:flex;align-items:flex-end">' +
        '<div style="width:100%;height:' + hh + 'px;background:var(--accent);border-radius:8px 8px 3px 3px;opacity:' + (d.v ? 1 : .18) + '"></div></div>' +
        '<div class="tiny muted" style="margin-top:4px">' + WEEKS[dow(d.k)] + '</div></div>';
    });
    h += '</div></div>';

    h += '<div class="grid2">' +
      '<div class="stat"><b>' + ar(monthTotal) + '</b><span>آية في ٣٠ يوم</span></div>' +
      '<div class="stat"><b>' + ar(monthDays) + '</b><span>يوم حفظ في الشهر</span></div>' +
      '<div class="stat"><b>' + ar(monthDays ? Math.round(monthTotal / monthDays) : 0) + '</b><span>متوسط الآيات في اليوم</span></div>' +
      '<div class="stat"><b>' + pctText() + '٪</b><span>من الخطة</span></div></div>';

    var weak = st.weak || [];
    var byS = {};
    weak.forEach(function (g) { var s = SU[surahIdxOf(g)].name; byS[s] = (byS[s] || 0) + 1; });
    var top = Object.keys(byS).sort(function (a, b) { return byS[b] - byS[a]; }).slice(0, 4);
    h += '<h2>أكتر حاجة محتاجة مراجعة</h2><div class="card">';
    if (!top.length) h += '<p class="empty">لسه معملتش تسميع. جرّب التسميع وبعدها هقولك إيه اللي محتاج مراجعة.</p>';
    else {
      h += '<ul class="list">';
      top.forEach(function (s) { h += '<li><div class="grow">' + esc(s) + '</div><span class="pill warn">' + ar(byS[s]) + ' ' + ay(byS[s]) + '</span></li>'; });
      h += '</ul>';
    }
    h += '</div>';
    return h;
  }

  // ---------- إعداد الخطة ----------
  function draftFromPlan(plan) {
    var r = refOf(plan.start);
    if (plan.mode === 'topics') {
      return { mode: 'topics', topic: plan.topicFrom || 0, perDay: plan.perDay || 1, surah: 1, ayah: 1, juz: 1, page: 1,
        unit: 'pages', amount: 1, days: plan.days.slice(), target: plan.target || '' };
    }
    var scope = plan.scope || (plan.end >= LAST ? 'full' : 'range');
    var er = refOf(plan.end);
    return {
      scope: scope,
      mode: 'surah', surah: surahIdxOf(plan.start) + 1, ayah: r.ayah, juz: juzOf(plan.start), page: pageOf(plan.start),
      toSurah: surahIdxOf(plan.end) + 1, toAyah: er.ayah,
      unit: plan.mode, amount: plan.amount, days: plan.days.slice(), target: plan.target || ''
    };
  }
  function draftEnd(d) {
    var sc = d.scope || 'full';
    if (sc === 'full') return LAST;
    if (sc === 'juz') return (d.juz >= 30 ? LAST : JZ[d.juz] - 1);
    if (sc === 'surah') { var s = SU[d.surah - 1]; return s.start + s.ayas - 1; }
    if (sc === 'topics') return LAST;
    var ti = Math.max(1, Math.min(114, d.toSurah || 114));
    var ts = SU[ti - 1];
    var ta = Math.max(1, Math.min(ts.ayas, d.toAyah || ts.ayas));
    var e = ts.start + ta - 1;
    return Math.max(draftStart(d), e);
  }
  function draftStart(d) {
    if (d.mode === 'topics') return (TOP[d.topic || 0] || TOP[0]).s;
    if (d.mode === 'juz') return JZ[d.juz - 1];
    if (d.mode === 'page') return PG[d.page - 1];
    return SU[d.surah - 1].start + Math.max(1, Math.min(d.ayah, SU[d.surah - 1].ayas)) - 1;
  }
  function viewSetup() {
    var d = view.draft;
    var startG = draftStart(d);
    var endG = draftEnd(d);
    var plan = { start: startG, end: endG, mode: d.unit, amount: d.amount, days: d.days, target: d.target || null };
    var ps = planStats(plan);
    var sc = d.scope || 'full';
    var h = '';
    // ١) نوع الختمة — بيحدد نطاق الخطة (من/إلى) والباقي بيتحسب عليه
    h += '<div class="card"><h3>نوع الختمة</h3>' +
      '<div class="scopegrid">' +
      [['full', 'ختمة كاملة'], ['juz', 'جزء'], ['surah', 'سورة'], ['range', 'موضع لموضع'], ['topics', 'موضوعات']].map(function (x) {
        return '<button class="' + (sc === x[0] ? 'on' : '') + '" data-act="d-scope" data-v="' + x[0] + '">' + x[1] + '</button>';
      }).join('') + '</div>' +
      '<p class="small muted" style="margin-top:10px">' + (sc === 'full'
        ? 'من الفاتحة لآخر الناس • ٦٠٤ صفحة.'
        : 'من ' + esc(refText(startG)) + ' إلى ' + esc(refText(endG)) + ' • ' +
          (pageOf(startG) === pageOf(endG) ? 'صفحة ' + ar(pageOf(startG)) : 'من صفحة ' + ar(pageOf(startG)) + ' لصفحة ' + ar(pageOf(endG)))) + '</p></div>';
    if (sc !== 'full') {
    h += '<div class="card"><h3>تبدأ من فين؟</h3>' +
      '<div class="seg" style="margin-top:10px">' +
      ['surah', 'juz', 'page'].map(function (m) {
        return '<button class="' + (d.mode === m ? 'on' : '') + '" data-act="d-mode" data-v="' + m + '">' +
          ({ surah: 'سورة', juz: 'جزء', page: 'صفحة' })[m] + '</button>';
      }).join('') + '</div>';
    if (d.mode === 'topics') {
      h += '<label class="fld"><span>تبدأ من موضوع</span><select data-act="d-topic">' +
        TOP.map(function (t, i) { return '<option value="' + i + '"' + (i === (d.topic || 0) ? ' selected' : '') + '>' + esc(t.name) + ' • ' + esc(t.su) + ' من ' + ar(t.from) + ' لـ ' + ar(t.to) + '</option>'; }).join('') +
        '</select></label></div>';
    } else if (d.mode === 'surah') {
      h += '<label class="fld"><span>السورة</span><select data-act="d-surah">' +
        SU.map(function (s) { return '<option value="' + s.n + '"' + (s.n === d.surah ? ' selected' : '') + '>' + ar(s.n) + ' • ' + esc(s.name) + '</option>'; }).join('') +
        '</select></label>' +
        '<label class="fld"><span>من آية</span><input type="number" min="1" max="' + SU[d.surah - 1].ayas + '" value="' + d.ayah + '" data-act="d-ayah"></label>';
    } else if (d.mode === 'juz') {
      h += '<label class="fld"><span>الجزء</span><select data-act="d-juz">' +
        JZ.map(function (_, i) { return '<option value="' + (i + 1) + '"' + (i + 1 === d.juz ? ' selected' : '') + '>' + ar(i + 1) + '</option>'; }).join('') +
        '</select></label>';
    } else {
      h += '<label class="fld"><span>الصفحة</span><input type="number" min="1" max="604" value="' + d.page + '" data-act="d-page"></label>';
    }
    h += '<p class="small muted" style="margin-top:10px">هتبدأ من ' + esc(refText(startG)) + ' • صفحة ' + ar(pageOf(startG)) + '</p>';
    if (sc === 'range') {
      h += '<div class="row" style="gap:8px;margin-top:8px">' +
        '<label class="fld grow"><span>لِسورة</span><select data-act="d-tosurah">' +
        SU.map(function (s) { return '<option value="' + s.n + '"' + (s.n === (d.toSurah || 114) ? ' selected' : '') + '>' + ar(s.n) + ' • ' + esc(s.name) + '</option>'; }).join('') +
        '</select></label>' +
        '<label class="fld" style="width:96px"><span>لآية</span><input type="number" min="1" max="' + SU[Math.max(1, Math.min(114, d.toSurah || 114)) - 1].ayas + '" value="' + (d.toAyah || 1) + '" data-act="d-toayah"></label>' +
        '</div>';
    }
    h += '</div>';
    }

    if (d.mode === 'topics') {
      h += '<div class="card"><h3>٢. كام موضوع في اليوم؟</h3>' +
        '<div class="stepper"><button data-act="t-minus">−</button><div class="val">' + ar(d.perDay || 1) + '<div class="tiny muted">موضوع</div></div><button data-act="t-plus">+</button></div>' +
        '<p class="small muted" style="text-align:center">الورد ما بيتقطعش في نص موضوع: بيبدأ من أول موضوع ويخلص في آخره.</p></div>';
    } else {
    h += '<div class="card"><h3>٢. كم في اليوم؟</h3>' +
      '<div class="seg" style="margin-top:10px">' +
      ['pages', 'ayahs'].map(function (u) {
        return '<button class="' + (d.unit === u ? 'on' : '') + '" data-act="d-unit" data-v="' + u + '">' + (u === 'pages' ? 'صفحات' : 'آيات') + '</button>';
      }).join('') + '</div>' +
      '<div class="stepper"><button data-act="d-minus">−</button><div class="val">' + ar(d.amount) + '<div class="tiny muted">' + (d.unit === 'pages' ? 'صفحة' : 'آية') + '</div></div><button data-act="d-plus">+</button></div>' +
      '<p class="small muted" style="text-align:center">' + (d.unit === 'pages' ? 'حوالي ' + ar(Math.round(d.amount * 12)) + ' آية في اليوم' : 'حوالي ' + ar(Math.max(1, Math.round(d.amount / 12))) + ' صفحة في اليوم') + '</p></div>';
    }

    h += '<div class="card"><h3>٣. أيام الحفظ</h3><div class="chips" style="margin-top:10px">' +
      [6, 0, 1, 2, 3, 4, 5].map(function (i) {
        return '<button class="chip ' + (d.days.indexOf(i) >= 0 ? 'on' : '') + '" data-act="d-day" data-v="' + i + '">' + WEEKS[i] + '</button>';
      }).join('') + '</div></div>';

    h += '<div class="card"><h3>٤. تاريخ هدف؟ <span class="tiny muted">(اختياري)</span></h3>' +
      '<label class="fld"><input type="date" value="' + (d.target || '') + '" data-act="d-target"></label></div>';

    if (d.target && ps.finish > d.target) {
      var need = amountForTarget(plan, d.target);
      h += '<div class="banner"><b>تاريخ الهدف مش هيتحقق بالمعدل ده.</b> عشان توصل ' + fmtShort(d.target) +
        ' محتاج حوالي ' + ar(need) + ' ' + (d.unit === 'pages' ? 'صفحة' : ay(need)) + ' في اليوم.' +
        (need <= (d.unit === 'pages' ? 40 : 300) ? '<div style="margin-top:8px"><button class="btn sm" data-act="fit-target">ظبّط المعدل على الهدف</button></div>' : '') +
        '</div>';
    } else if (d.target) {
      h += '<div class="banner">بمعدلك ده هتوصل قبل تاريخ الهدف. تمام.</div>';
    }
    h += '<div class="card flat" style="background:var(--accent-soft);border:none">' +
      '<p style="font-weight:700">الخطة: ' + (ps.topics ? ar(ps.topics) + ' موضوع • ' : ar(ps.pages) + ' صفحة • ') + ar(ps.sessions) + ' يوم حفظ</p>' +
      '<p class="small" style="margin-top:4px">الختمة المتوقعة <b>' + fmtDate(ps.finish) + '</b></p></div>';

    h += '<button class="btn primary wide" data-act="start-plan">يلا نبدأ</button>';
    return h;
  }

  // ---------- صفحة المصحف ----------
  function qfs() { return +(localStorage.getItem('hifz.qfs') || 21); }
  function markShort(body) {
    var lns = body.querySelectorAll('.ln');
    for (var i = 0; i < lns.length; i++) {
      var el = lns[i];
      if (el.classList.contains('ln-h') || el.classList.contains('ln-b')) continue;
      var c = el.clientWidth;
      el.style.textAlign = 'right'; el.style.textAlignLast = 'right';
      var rg = document.createRange(); rg.selectNodeContents(el);
      var w = rg.getBoundingClientRect().width;
      el.style.textAlign = ''; el.style.textAlignLast = '';
      el.classList.toggle("short", false);
    }
  }

  // ---------- كشيدة: تمديد الحروف بدل توسيع الفراغات ----------
  var NONCONN = 'اأإآٱٲٳٵدذرزوؤةىء';
  var MARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;
  function kashidaWord(word, n) {
    if (n <= 0) return word;
    word = word.replace(/\s+$/, '').replace(/^\s+/, '');
    var cl = [], i, ch;
    for (i = 0; i < word.length; i++) {
      ch = word.charAt(i);
      if (MARK.test(ch) && cl.length) cl[cl.length - 1] += ch; else cl.push(ch);
    }
    var pos = [];
    for (i = 1; i < cl.length - 1; i++) {
      var c0 = cl[i].charAt(0);
      if (c0 === ' ' || c0 === '\u00a0') continue;
      if (NONCONN.indexOf(c0) < 0) pos.push(i);
    }
    if (!pos.length) return word;
    for (var k = 0; k < n; k++) cl[pos[k % pos.length]] += '\u0640';
    return cl.join('');
  }
  function rangeW(el) { var r = document.createRange(); r.selectNodeContents(el); return r.getBoundingClientRect().width; }
  function kashidaFit(body) {
    var lns = body.querySelectorAll('.ln'), fs = parseFloat(getComputedStyle(body).fontSize) || 18;
    for (var i = 0; i < lns.length; i++) {
      var el = lns[i];
      if (el.classList.contains('ln-h') || el.classList.contains('ln-b')) continue;
      var ws = el.querySelectorAll('.w');
      if (!ws.length) continue;
      var j, total = 0;
      for (j = 0; j < ws.length; j++) {
        if (ws[j].dataset.noKd === '1') continue;
        if (ws[j].children.length) { ws[j].dataset.noKd = '1'; continue; }
        if (ws[j].dataset.orig === undefined) ws[j].dataset.orig = ws[j].textContent;
        else ws[j].textContent = ws[j].dataset.orig;
        ws[j].dataset.kd = '0';
        total += ws[j].dataset.orig.length;
      }
      el.style.wordSpacing = '';
      el.style.textAlign = 'right';
      var cont = el.clientWidth, nat = rangeW(el), deficit = cont - nat;
      el.style.textAlign = '';
      if (deficit < 2) continue;
      var pxPer = fs * 0.42;
      for (var pass = 0; pass < 2 && deficit > 1.5; pass++) {
        var need = Math.max(1, Math.round(deficit / pxPer)), left = need;
        for (j = 0; j < ws.length && left > 0; j++) {
          if (ws[j].dataset.noKd === '1' || !ws[j].dataset.orig) continue;
          var share = Math.max(0, Math.round(need * (ws[j].dataset.orig.length / total)));
          share = Math.min(share, left, 1);
          if (!share) continue;
          if (ws[j].dataset.noKd === '1') continue;
          ws[j].textContent = kashidaWord(ws[j].dataset.orig, (+ws[j].dataset.kd || 0) + share);
          ws[j].dataset.kd = (+ws[j].dataset.kd || 0) + share;
          left -= share;
        }
        el.style.textAlign = 'right';
        deficit = cont - rangeW(el);
        el.style.textAlign = '';
      }
      if (deficit > 2) {
        var gaps = Math.max(1, ws.length - 1);
        el.style.wordSpacing = Math.min(fs * 0.30, deficit / gaps).toFixed(2) + 'px';
      }
    }
  }

  function resetKashida(body) {
    var ws = body.querySelectorAll('.w');
    for (var i = 0; i < ws.length; i++) {
      var e = ws[i];
      if (e.dataset.noKd === '1') continue;
      if (e.dataset.orig !== undefined) e.textContent = e.dataset.orig;
      e.dataset.kd = '0';
    }
    var lns = body.querySelectorAll('.ln');
    for (var k = 0; k < lns.length; k++) lns[k].style.wordSpacing = '';
  }
  function fitPage() {
    var body = document.querySelector('.mf-body');
    if (!body) return;
    var LH = 1.75;
    function apply(sz) {
      body.style.fontSize = sz + 'px';
      body.style.lineHeight = (sz * LH).toFixed(1) + 'px';
    }
    function ok(sz) {
      apply(sz);
      var els = body.querySelectorAll('.ln');
      for (var i = 0; i < els.length; i++) {
        els[i].style.wordSpacing = '';
        if (els[i].scrollWidth > els[i].clientWidth + 1) return false;
      }
      if (body.scrollHeight > body.clientHeight + 1) return false;
      return true;
    }
    var lo = 8, hi = 40, best = 8;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (ok(mid)) { best = mid; lo = mid + 1; } else { hi = mid - 1; }
    }
    var zf2 = Math.min(1.35, Math.max(0.75, qfs() / 21));
    best = Math.max(8, Math.round(best * zf2));
    apply(best);
    // تمطيط كل سطر لعرض الصفحة بالظبط بالمسافات (مش كشيدة) — زي المصحف المطبوع
    var lns = body.querySelectorAll('.ln');
    for (var i = 0; i < lns.length; i++) {
      var el = lns[i];
      if (el.classList.contains('ln-h') || el.classList.contains('ln-b')) continue;
      el.style.wordSpacing = '';
      el.style.textAlign = 'right'; el.style.textAlignLast = 'right';
      var avail = el.clientWidth, nat = rangeW(el);
      var spaces = (el.textContent.match(/ /g) || []).length;
      if (spaces > 0 && nat < avail - 0.5) {
        el.style.wordSpacing = ((avail - nat) / spaces).toFixed(2) + 'px';
      }
      el.style.textAlign = ''; el.style.textAlignLast = '';
    }
  }

  // ---------- برواز الصفحة المعتمد (BF-1) ----------
  function drawFrame() {
    var mf = document.getElementById('mf');
    if (!mf) return;
    var W = mf.clientWidth, H = mf.clientHeight;
    var M = 6, G1 = 1, BW = 11, TOPH = 28, BOTH = 28, INSET = 7;
    var FB = M + G1 + BW + 1 + INSET;
    var x0 = M + G1, y0 = M + G1, w0 = W - 2 * (M + G1), h0 = H - 2 * (M + G1);
    var ELLW = 132, CAPW = 96, GAP = 20, CH = 20, ryE = 10;
    var gL = (w0 - (ELLW + CAPW + GAP)) / 2;
    var cxE = x0 + gL + ELLW / 2, capRight = x0 + w0 - gL, cyE = y0 + TOPH / 2;
    var jw = CAPW, jh = CH, jx = capRight - CAPW, jy = cyE - jh / 2;
    var pcy = H - (M + G1 + (BOTH - 20) / 2) - 10;
    var GOLD = '#c8a03c', GREEN = '#14532d';
    var defs = '<pattern id="pt" width="12" height="12" patternUnits="userSpaceOnUse">' +
      '<rect width="12" height="12" fill="' + GREEN + '"/>' +
      '<path d="M6 1.6 L10.4 6 L6 10.4 L1.6 6 Z" fill="none" stroke="' + GOLD + '" stroke-width=".55" opacity=".85"/>' +
      '<circle cx="6" cy="6" r=".9" fill="' + GOLD + '" opacity=".9"/></pattern>';
    var geo = '';
    geo += '<rect x="' + M + '" y="' + M + '" width="' + (W - 2 * M) + '" height="' + (H - 2 * M) + '" fill="none" stroke="' + GOLD + '" stroke-width="' + G1 + '"/>';
    geo += '<rect x="' + x0 + '" y="' + y0 + '" width="' + w0 + '" height="' + TOPH + '" fill="url(#pt)"/>';
    geo += '<rect x="' + x0 + '" y="' + (y0 + h0 - BOTH) + '" width="' + w0 + '" height="' + BOTH + '" fill="url(#pt)"/>';
    geo += '<rect x="' + x0 + '" y="' + (y0 + TOPH) + '" width="' + BW + '" height="' + (h0 - TOPH - BOTH) + '" fill="url(#pt)"/>';
    geo += '<rect x="' + (x0 + w0 - BW) + '" y="' + (y0 + TOPH) + '" width="' + BW + '" height="' + (h0 - TOPH - BOTH) + '" fill="url(#pt)"/>';
    geo += '<rect x="' + (x0 + BW) + '" y="' + (y0 + TOPH) + '" width="' + (w0 - 2 * BW) + '" height="' + (h0 - TOPH - BOTH) + '" fill="none" stroke="' + GOLD + '" stroke-width=".9"/>';
    geo += '<ellipse cx="' + cxE + '" cy="' + cyE + '" rx="' + (ELLW / 2) + '" ry="' + ryE + '" fill="' + GREEN + '" stroke="' + GOLD + '" stroke-width="1.3"/>';
    geo += '<ellipse cx="' + cxE + '" cy="' + cyE + '" rx="' + (ELLW / 2 - 6) + '" ry="' + (ryE - 3) + '" fill="none" stroke="' + GOLD + '" stroke-width=".5" opacity=".75"/>';
    geo += '<rect x="' + jx + '" y="' + jy + '" width="' + jw + '" height="' + jh + '" rx="' + (jh / 2) + '" fill="' + GREEN + '" stroke="' + GOLD + '" stroke-width="1.1"/>';
    geo += '<ellipse cx="' + (W / 2) + '" cy="' + pcy + '" rx="24" ry="10" fill="' + GREEN + '" stroke="' + GOLD + '" stroke-width="1.1"/>';
    var d = document.getElementById('fdefs'), g = document.getElementById('fgeo');
    if (!d || !g) return;
    d.innerHTML = defs; g.innerHTML = geo;
    var sv = mf.querySelector('svg.frame');
    if (sv) sv.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
    var cs = document.getElementById('cs'), cj = document.getElementById('cj'), pn = document.getElementById('pn');
    if (cs) {
      cs.style.top = (y0 + (TOPH - CH) / 2) + 'px'; cs.style.height = CH + 'px'; cs.style.lineHeight = CH + 'px';
      cs.style.left = cxE + 'px'; cs.style.width = ELLW + 'px';
    }
    if (cj) {
      cj.style.top = (y0 + (TOPH - CH) / 2) + 'px'; cj.style.height = CH + 'px'; cj.style.lineHeight = CH + 'px';
      cj.style.right = (W - capRight) + 'px'; cj.style.width = CAPW + 'px';
    }
    if (pn) {
      pn.style.left = (W / 2) + 'px'; pn.style.bottom = (M + G1 + (BOTH - 20) / 2) + 'px';
      pn.style.height = '20px'; pn.style.lineHeight = '20px';
    }
    var b = mf.querySelector('.mf-body');
    if (b) {
      b.style.top = (FB + TOPH + 1 + 9) + 'px'; b.style.bottom = (FB + BOTH + 1 + 10) + 'px';
      b.style.left = FB + 'px'; b.style.right = FB + 'px';
    }
  }

  function viewPage() {
    var p = view.page, sel = view.sel;
    var lines = LAYOUT[p - 1], g = PG[p - 1];
    var body = '', M = /(\u0000e[^\u0000]+\u0000)/;
    for (var i = 0; i < lines.length; i++) {
      var ln = lines[i];
      if (!ln) continue;
      if (ln.charCodeAt(0) === 0 && (ln.charAt(1) === 'h' || ln.charAt(1) === 'b')) {
        if (ln.charAt(1) === 'h') {
          var sn = +ln.slice(2), S = SU[sn - 1];
          body += '<div class="ln ln-h"><i class="h-orn"></i><span>سورة ' + esc(bare(S.name)) + '</span>' +
            '<em>' + (MADANI[sn] ? 'مدنية' : 'مكية') + ' • ' + ar(S.ayas) + ' ' + ay(S.ayas) + '</em><i class="h-orn"></i></div>';
        } else {
          body += '<div class="ln ln-b">' + esc(Q.basmala) + '</div>';
        }
        continue;
      }
      var parts = ln.split(M), out = '', firstW = (i === 0 || !/ e/.test(lines[i - 1] || ''));
      for (var k = 0; k < parts.length; k++) {
        var seg = parts[k];
        if (!seg) continue;
        if (seg.charCodeAt(0) === 0) {
          out += '<span class="ay-end' + (sel === g ? ' on' : '') + (view.aud && view.aud.on && view.aud.g === g ? ' playing' : '') + '" data-act="sel-ayah" data-g="' + g + '">' + ar(refOf(g).ayah) + '</span>' +
            (SAJDA[g] ? '<span class="sajda">۩</span>' : '') + ' ';
          g++; firstW = true;
        } else {
          firstW = false;
          var txt = seg.trim().replace(/\u06DF/g, '<span class="sm">\u06DF</span>');
          var rc = view.recite, inRange = rc && g >= rc.s && g <= rc.e;
          if (rc && inRange) {
            out += txt.split(/\s+/).map(function (wd) {
              var wi = rc.wi++;
              return '<span class="w rw' + (rc.rev[wi] ? ' rev' : '') + '"' +
                ' data-act="recite-word" data-wi="' + wi + '" data-g="' + g + '">' + wd + '</span>';
            }).join(' ') + ' ';
          } else {
            out += '<span class="w' + (sel === g ? ' on' : '') + (view.aud && view.aud.on && view.aud.g === g ? ' playing' : '') + '" data-act="sel-ayah" data-g="' + g + '">' + txt + '</span> ';
          }
        }
      }
      body += '<div class="ln">' + out + '</div>';
    }
    var surahName = SU[surahIdxOf(PG[p - 1])].name;
    var h = '<div class="pageview' + (view.ovl ? ' ovl' : '') + '">' +
      '<div class="mf-scroll" data-act="pv-tap"><div class="mf" id="mf">' +
      '<svg class="frame" xmlns="http://www.w3.org/2000/svg"><defs id="fdefs"></defs><g id="fgeo"></g></svg>' +
      '<div class="cart sura" id="cs">سورة ' + esc(bare(surahName)) + '</div>' +
      '<div class="cart juz" id="cj">الجزء ' + juzWord(juzOf(PG[p - 1])) + '</div>' +
      '<div class="mf-body">' + body + '</div>' +
      '<div class="pnum" id="pn">' + ar(p) + '</div>' +
      '</div></div>' +
      '<div class="pv-ovl' + (view.ovl ? ' on' : '') + '">' +
      '<div class="ovl-top">' +
      '<button data-act="page-close" aria-label="قفل">✕</button>' +
      '<button class="ovl-sura" data-act="open-index">' + esc(surahName) + '</button>' +
      '<button class="ovl-info" data-act="go-open">الجزء ' + ar(juzOf(PG[p - 1])) + ' • صفحة ' + ar(p) + ' ▾</button>' +
      '</div>' +
      '<div class="ovl-bot">' +
      '<button data-act="aud-page">تلاوة</button>' +
      '<button data-act="page-prev"' + (p <= 1 ? ' disabled' : '') + '>› السابقة</button>' +
      '<button data-act="font-minus">A−</button>' +
      '<button data-act="font-plus">A+</button>' +
      '<button data-act="page-next"' + (p >= 604 ? ' disabled' : '') + '>التالية ‹</button>' +
      '</div></div></div>';
    if (view.aud && view.aud.on) {
      h += '<div class="audbar"><span class="grow">بتتلا: ' + esc(refText(view.aud.g)) + '</span>' +
        '<button data-act="aud-rep" class="' + (view.aud.rep ? 'on' : '') + '">تكرار</button>' +
        '<button data-act="aud-stop">وقف</button></div>';
    }
    if (sel !== null) {
      h += '<div class="selbar"><span class="grow small">' + esc(refText(sel)) + '</span>' +
        '<button class="btn sm primary" data-act="test-from-here">تسميع من هنا</button>' +
        '<button class="btn sm" data-act="sel-clear">✕</button></div>';
    }
    return h;
  }

  // ================= التلاوة =================
  // everyayah: SSS = رقم السورة، AAA = رقم الآية (متحقق: 001001.mp3 و002255.mp3 بيرجعوا audio/mpeg + CORS *)
  var RECITERS = {
    husary:   { n: 'الحصري',   d: 'Husary_128kbps' },
    minshawy: { n: 'المنشاوي', d: 'Minshawy_Murattal_128kbps' }
  };
  function reciterKey() { var k = localStorage.getItem('hifz.reciter'); return RECITERS[k] ? k : 'husary'; }
  function ayahAudio(g) {
    var i = surahIdxOf(g), r = refOf(g);
    var d = RECITERS[reciterKey()].d;
    return 'https://everyayah.com/data/' + d + '/' + ('00' + (i + 1)).slice(-3) + ('00' + r.ayah).slice(-3) + '.mp3';
  }
  var _htmlAudio = null;
  function playG(g) {
    if (!(g >= 0)) return;
    view.aud = view.aud || { on: false, rep: false, g: null };
    view.aud.g = g; view.aud.on = true;
    render();
    var url = ayahAudio(g);
    if (window.AndroidBridge && window.AndroidBridge.playAudio) {
      try { window.AndroidBridge.playAudio(url); } catch (e) { toast('مش قادر أشغّل الصوت'); }
    } else {
      try {
        if (!_htmlAudio) _htmlAudio = new Audio();
        _htmlAudio.src = url;
        _htmlAudio.onended = function () { window.__audio && window.__audio('end'); };
        _htmlAudio.onerror = function () { window.__audio && window.__audio('error'); };
        var pr = _htmlAudio.play();
        if (pr && pr.catch) pr.catch(function () { toast('مش قادر أشغّل الصوت'); });
      } catch (e) { toast('مش قادر أشغّل الصوت'); }
    }
  }
  function stopAudio() {
    if (view.aud) { view.aud.on = false; view.aud.g = null; }
    if (window.AndroidBridge && window.AndroidBridge.stopAudio) { try { window.AndroidBridge.stopAudio(); } catch (e) { } }
    if (_htmlAudio) { try { _htmlAudio.pause(); } catch (e) { } }
    render();
  }
  window.__audio = function (ev) {
    var a = view.aud;
    if (!a || !a.on) return;
    if (ev === 'error') { a.on = false; toast('التلاوة محتاجة إنترنت'); render(); return; }
    if (ev !== 'end') return;
    if (a.rep) { playG(a.g); return; }
    var i = a.q ? a.q.indexOf(a.g) : -1;
    if (i >= 0 && i + 1 < a.q.length) { playG(a.q[i + 1]); return; }
    a.on = false; a.g = null; render();
  };

  // ================= مقارنة التسميع =================
  function normAr(t) {
    return String(t || '')
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\u06DF]/g, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
      .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
      .replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A')
      .replace(/[\u200C-\u200F]/g, '')
      .replace(/\s+/g, ' ').trim();
  }
  function wordsOf(t) { var n = normAr(t); return n ? n.split(' ') : []; }
  // LCS بين كلمات المتوقع والمسموع → ناقص/زايد/غلط
  function cmpWords(exp, got) {
    var n = exp.length, m = got.length, i, j;
    var dp = [];
    for (i = 0; i <= n; i++) { dp.push(new Array(m + 1).fill(0)); }
    for (i = 1; i <= n; i++) for (j = 1; j <= m; j++)
      dp[i][j] = exp[i - 1] === got[j - 1] ? dp[i - 1][j - 1] + 1 : Math.max(dp[i - 1][j], dp[i][j - 1]);
    var keep = {}, x = n, y = m;
    while (x > 0 && y > 0) {
      if (exp[x - 1] === got[y - 1]) { keep[x - 1] = 1; x--; y--; }
      else if (dp[x - 1][y] >= dp[x][y - 1]) x--; else y--;
    }
    var missing = [], extra = [];
    for (i = 0; i < n; i++) if (!keep[i]) missing.push(exp[i]);
    for (j = 0; j < m; j++) if (exp.indexOf(got[j]) < 0) extra.push(got[j]);
    return { missing: missing, extra: extra, ok: !missing.length && !extra.length };
  }

  // ---------- التسميع ----------
  function viewTest() {
    var t = view.test;
    if (!t && view.result) {
      var r = view.result, pct = Math.round((r.ok / Math.max(1, r.n)) * 100);
      return '<div class="card" style="text-align:center">' +
        '<p class="tiny muted">نتيجة التسميع</p>' +
        '<div style="font-size:2.6rem;font-weight:700;line-height:1.1;margin:10px 0 2px">' + ar(r.ok) + ' من ' + ar(r.n) + '</div>' +
        '<p class="small muted">آيات متقنة • ' + ar(pct) + '٪</p>' +
        '<div class="progress" style="margin:14px 0 4px"><i style="width:' + pct + '%"></i></div>' +
        '<p class="small" style="margin-top:10px">' + (r.weak ? ar(r.weak) + ' ' + ay(r.weak) + ' محتاجة مراجعة، ضفتها لقائمة المراجعة' : 'كل الآيات متقنة، ما شاء الله') + '</p>' +
        '<div class="row" style="gap:8px;margin-top:14px">' +
        '<button class="btn grow" data-act="result-close">تمام</button>' +
        '<button class="btn primary grow" data-act="test-again">تسميع تاني</button></div></div>';
    }
    if (!t) {
      var w = ward();
      return '<h2>اختار مقطع تتسمّع فيه</h2>' +
        '<div class="card"><p class="small muted">هخفّي الآيات وأسيب أول كلمة تلميح، وتفتكر الباقي. بعدها قيّم نفسك.</p></div>' +
        (w.today ? '<div class="card"><div class="row between"><div><b>ورد النهاردة</b><p class="small muted">' + esc(rangeText(w.today.s, w.today.e)) + '</p></div>' +
          '<button class="btn primary sm" data-act="test-start" data-s="' + w.today.s + '" data-e="' + w.today.e + '">ابدأ</button></div></div>' : '') +
        '<div class="card"><label class="fld"><span>أو اختار سورة</span><select data-act="test-surah">' +
        SU.map(function (s) { return '<option value="' + s.n + '">' + ar(s.n) + ' • ' + esc(s.name) + '</option>'; }).join('') +
        '</select></label><button class="btn wide" style="margin-top:10px" data-act="test-by-surah">ابدأ السورة</button></div>';
    }
    var p = t;
    var ayah = p.list[p.i];
    var shown = p.shown;
    var total = p.list.length;
    var h = '<div class="card"><div class="row between"><span class="pill">تسميع</span>' +
      '<span class="tiny muted">' + ar(p.i + 1) + ' من ' + ar(total) + '</span></div>' +
      '<div class="progress" style="margin-top:10px"><i style="width:' + Math.round((p.i) / total * 100) + '%"></i></div></div>';
    var suI = surahIdxOf(ayah), isFirst = SU[suI].start === ayah, showB = isFirst && SU[suI].n !== 1 && SU[suI].n !== 9;
    h += '<div class="card" data-act="reveal" style="cursor:pointer">' +
      '<p class="tiny muted" style="text-align:center;margin-bottom:8px">' + esc(refText(ayah)) + '</p>' +
      (showB ? '<p class="quran" style="font-size:1.05rem;opacity:.75;margin-bottom:6px">' + esc(Q.basmala) + '</p>' : '') +
      (shown
        ? '<p class="quran">' + esc(TX[ayah]) + '</p>'
        : '<p class="quran" style="opacity:.9">' + esc(firstWord(TX[ayah])) + ' <span class="muted">…</span></p>' +
        '<p class="tiny muted" style="text-align:center;margin-top:10px">دوس على الكارت تشوف الآية</p>') +
      '</div>';
    if (shown) {
      h += '<div class="row" style="gap:8px"><button class="btn grow" data-act="rate" data-v="weak">محتاجة مراجعة</button>' +
        '<button class="btn primary grow" data-act="rate" data-v="ok">متقنة</button></div>' +
        '<button class="btn wide micbtn" data-act="mic-listen">' + (view.sp && view.sp.on ? 'بسمعك… اتكلم'
          : (window.AndroidBridge && window.AndroidBridge.speechStart ? 'سمّعني بصوتك' : 'التسميع بالصوت في تطبيق الأندرويد')) + '</button>' +
        '<p class="tiny muted" style="text-align:center;margin-top:6px">بيصحّح الكلمة الغلط أو الناقصة أو الزيادة. مش بيحكم التجويد.</p>';
    }
    return h;
  }

  // ---------- شيت الإعدادات ----------
  function viewSettings() {
    var theme = localStorage.getItem('hifz.theme') || 'light';
    var n = st.plan.notify || { on: true, h: 5, m: 0 };
    return '<div class="sheet-wrap" data-act="close-sheet"><div class="sheet" data-act="noop">' +
      '<h3>الإعدادات</h3>' +
      '<p class="small muted" style="margin-top:4px">مصحفى ' + (window.APP_VERSION || '') + ' • أوفلاين بالكامل</p>' +
      '<div class="hr"></div>' +
      '<p class="small muted">المظهر</p><div class="seg" style="margin-top:8px">' +
      ['light', 'dark'].map(function (m) {
        return '<button class="' + (theme === m ? 'on' : '') + '" data-act="theme" data-v="' + m + '">' + ({ light: 'فاتح', dark: 'ليلي' })[m] + '</button>';
      }).join('') + '</div>' +
      '<div class="hr"></div>' +
      '<p class="small muted">القارئ (مرتل)</p><div class="seg" style="margin-top:8px">' +
      ['husary', 'minshawy'].map(function (k) {
        return '<button class="' + (reciterKey() === k ? 'on' : '') + '" data-act="reciter" data-v="' + k + '">' + RECITERS[k].n + '</button>';
      }).join('') + '</div>' +
      '<div class="hr"></div>' +
      '<p class="small muted">نسخة احتياطية من تقدمك</p>' +
      '<div class="row" style="gap:8px;margin-top:8px">' +
      '<button class="btn grow" data-act="bk-export">طلّع نسخة</button>' +
      '<button class="btn grow" data-act="bk-import">رجّع نسخة</button></div>' +
      '<div class="hr"></div>' +
      '<p class="small muted">خط أسماء السور والأجزاء والأرقام</p>' +
      HFONTS.map(function (f) {
        return '<button class="fontrow' + (hfontKey() === f.id ? ' on' : '') + '" data-act="hfont" data-v="' + f.id + '">' +
          '<span class="fr-name">' + f.name + '</span>' +
          '<span class="fr-smp" style="font-family:' + HFMAP[f.id] + '">' + f.sample + '</span></button>';
      }).join('') +
      '<div class="hr"></div>' +
      '<p class="small muted">تنبيه الورد اليومي</p>' +
      '<div class="row" style="margin-top:8px;gap:10px">' +
      '<input type="time" style="flex:1" value="' + pad(n.h) + ':' + pad(n.m) + '" data-act="notify-time">' +
      '<button class="btn ' + (n.on ? 'primary' : '') + '" data-act="notify-toggle">' + (n.on ? 'شغال' : 'متوقف') + '</button></div>' +
      '<p class="tiny muted" style="margin-top:6px">' + (window.AndroidBridge ? 'إشعار محلي من غير إنترنت.' : 'الإشعار اليومي في نسخة الأندرويد بس.') + '</p>' +
      '<p class="tiny muted" style="margin-top:8px">النص العثماني وخطوط الصفحات من مجمع الملك فهد لطباعة المصحف الشريف.</p>' +
      '<p class="tiny muted" style="margin-top:6px;direction:ltr;text-align:left;unicode-bidi:isolate">Quran fonts provided by the King Fahd Glorious Quran Printing Complex, via Quran Foundation.</p>' +
      '<p class="tiny muted" style="margin-top:6px">تقسيم السطور على مصحف المدينة (٦٠٤ صفحة).</p>' +
      '<div class="hr"></div>' +
      '<button class="btn wide" data-act="close-sheet">قفل</button>' +
      '</div></div>';
  }


  // ---------- نسخة احتياطية (مودال) ----------
  function viewBackup() {
    var out = view.bk === 'out';
    var val = out ? (localStorage.getItem(KEY) || '') : '';
    return '<div class="sheet-wrap bk" data-act="bk-close"><div class="sheet bks" data-act="noop">' +
      '<h3>' + (out ? 'نسخة احتياطية' : 'استرجاع نسخة') + '</h3>' +
      '<p class="small muted" style="margin-top:4px">' + (out
        ? 'انسخ الكلام ده واحفظه في مكان آمن (ملاحظة أو ملف).'
        : 'الصق النسخة اللي حفظتها، وهترجع خطتك وتقدمك زي ما كانوا.') + '</p>' +
      '<textarea id="bktext" class="bktext" spellcheck="false"' + (out ? ' readonly' : '') + ' placeholder="الصق هنا">' + esc(val) + '</textarea>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
      (out ? '<button class="btn primary grow" data-act="bk-copy">انسخ</button>'
        : '<button class="btn primary grow" data-act="bk-do">رجّع النسخة</button>') +
      '<button class="btn grow" data-act="bk-close">قفل</button></div>' +
      '</div></div>';
  }

  // ---------- انتقال لصفحة (رقم / أجزاء / أرباع) ----------
  function viewGoto() {
    var t = view.goTab || 'juz', i, h;
    h = '<div class="sheet-wrap go" data-act="go-close"><div class="sheet gos" data-act="noop">' +
      '<h3>انتقل لصفحة</h3>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
      '<input id="gopin" class="goin" type="text" inputmode="numeric" autocomplete="off" placeholder="رقم الصفحة">' +
      '<button class="btn primary" data-act="go-do">روح</button></div>' +
      '<div class="seg" style="margin-top:12px">' +
      '<button class="' + (t === 'juz' ? 'on' : '') + '" data-act="go-tab" data-v="juz">أجزاء</button>' +
      '<button class="' + (t === 'rub' ? 'on' : '') + '" data-act="go-tab" data-v="rub">أرباع</button></div>' +
      '<div class="gogrid' + (t === 'rub' ? ' rub' : '') + '">';
    if (t === 'juz') {
      for (i = 0; i < 30; i++) h += '<button class="gobtn" data-act="go-p" data-p="' + pageOf(JZ[i]) + '"><b>' + ar(i + 1) + '</b><span>ص ' + ar(pageOf(JZ[i])) + '</span></button>';
    } else {
      for (i = 0; i < RUBS.length; i++) h += '<button class="gobtn" data-act="go-p" data-p="' + pageOf(RUBS[i]) + '"><b>' + ar(i + 1) + '</b><span>ص ' + ar(pageOf(RUBS[i])) + '</span></button>';
    }
    h += '</div></div></div>';
    return h;
  }

  // ---------- فهرس السور ----------

  // ================= QCF4: صفحة المصحف بخطوط المجمع =================
  // كاش أوفلاين في IndexedDB (صفحات + خطوط) — localStorage بيتعبّي بسرعة
  var IDB = (function () {
    var pr = null;
    function open() {
      if (pr) return pr;
      pr = new Promise(function (res, rej) {
        if (!window.indexedDB) return rej(new Error('no idb'));
        var r = indexedDB.open('mushafy', 1);
        r.onupgradeneeded = function () { try { r.result.createObjectStore('c'); } catch (e) { } };
        r.onsuccess = function () { res(r.result); };
        r.onerror = function () { rej(r.error); };
      });
      return pr;
    }
    function get(k) {
      return open().then(function (d) {
        return new Promise(function (res) {
          var q = d.transaction('c').objectStore('c').get(k);
          q.onsuccess = function () { res(q.result === undefined ? null : q.result); };
          q.onerror = function () { res(null); };
        });
      });
    }
    function put(k, v) {
      return open().then(function (d) {
        return new Promise(function (res) {
          var q = d.transaction('c', 'readwrite').objectStore('c').put(v, k);
          q.onsuccess = function () { res(1); };
          q.onerror = function () { res(0); };
        });
      });
    }
    return { get: get, put: put };
  })();
  function idbGet(k) { try { return IDB.get(k).catch(function () { return null; }); } catch (e) { return Promise.resolve(null); } }
  function idbPut(k, v) { try { IDB.put(k, v).catch(function () { }); } catch (e) { } }
  // fetch بمهلة: من غيرها الصفحة بتعلّق على نت ضعيف بدل ما ترجع للنص العادي
  function tfetch(url, ms) {
    return Promise.race([fetch(url), new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms || 8000); })]);
  }

  var QCF_CDN = 'https://cdn.jsdelivr.net/gh/MohamadHajjRabee/quran-qcf4@main/fonts-woff2/';
  var QCF_RAW = 'https://raw.githubusercontent.com/MohamadHajjRabee/quran-qcf4/main/pages/';
  var qcfPages = {}, qcfFaces = {}, qcfBusy = {};

  // الخطوط بقت ملفات محلية مسجّلة في qcf.css — مفيش أي تنزيل
  function qcfFont(fam) {
    if (qcfFaces[fam]) return qcfFaces[fam];
    var pr;
    if (document.fonts && document.fonts.load) {
      pr = document.fonts.load('16px "' + fam + '"').then(function () {
        if (!document.fonts.check('16px "' + fam + '"')) throw new Error('no font ' + fam);
        return true;
      });
    } else { pr = Promise.resolve(true); }
    qcfFaces[fam] = pr.catch(function (e) { delete qcfFaces[fam]; throw e; });
    return qcfFaces[fam];
  }

  // صفحات المصحف بقت جوه التطبيق: ١٣ ملف، كل ملف ٥٠ صفحة، بيتحمّلوا بـ<script> محلي
  var QP_CHUNK = 50, qpChunks = {};
  function loadChunk(c) {
    if (qpChunks[c]) return qpChunks[c];
    qpChunks[c] = new Promise(function (res, rej) {
      var sc = document.createElement('script');
      sc.src = 'data/qcfp/c' + c + '.js' + (window.QCFP_V ? '?v=' + window.QCFP_V : '');
      sc.onload = function () { res(1); };
      sc.onerror = function () { delete qpChunks[c]; rej(new Error('chunk ' + c)); };
      document.head.appendChild(sc);
    });
    return qpChunks[c];
  }
  function qcfGet(p) {
    if (qcfPages[p]) return Promise.resolve(qcfPages[p]);
    var c = Math.floor((p - 1) / QP_CHUNK) + 1;
    return loadChunk(c).then(function () {
      var d = window.QP && window.QP[p];
      if (!d) throw new Error('missing page ' + p);
      qcfPages[p] = d;
      return d;
    });
  }

  function qcfView() {
    var q = view.qcf, d = q.data, p = q.p;
    var body = '';
    (d.lines || []).forEach(function (l) {
      var hdr = (l.words || []).some(function (w) { return w.type === 'surah_header' || w.type === 'bismillah'; });
      // جليفات QCF كلها PUA وbidi بتاعتها L، فالمتصفح بيرتّب الكلمات من الشمال لليمين.
      // بنعكس ترتيب الكلمات بس (جوّه الكلمة نفسه سليم) عشان السطر يتقري من اليمين.
      body += '<div class="lnwrap' + (hdr ? ' hc' : '') + '"><span class="ln' + (hdr ? ' hdr' : '') + '" style="direction:ltr">' +
        (l.words || []).slice().reverse().map(function (w) {
          return '<span class="w" style="font-family:\'' + w.font + '\'">' + (w.char || '') + '</span>';
        }).join('') + '</span></div>';
    });
    if (view.aud && view.aud.on) {
      body += '<div class="audbar qaud"><span class="grow">بتتلا: ' + esc(refText(view.aud.g)) + '</span>' +
        '<button data-act="aud-rep" class="' + (view.aud.rep ? 'on' : '') + '">تكرار</button>' +
        '<button data-act="aud-stop">وقف</button></div>';
    }
    var s0 = (d.surahs && d.surahs[0]) || {};
    var suraNo = s0.id || 1;
    return '<div class="pageview qview"><div class="mf" id="mf">' +
      '<svg class="frame" xmlns="http://www.w3.org/2000/svg"><defs id="fdefs"></defs><g id="fgeo"></g></svg>' +
      '<div class="cart sura" id="cs">سورة ' + esc(bare(SU[suraNo - 1].name)) + '</div>' +
      '<div class="cart juz" id="cj">الجزء ' + juzWord(juzOf(PG[p - 1])) + '</div>' +
      '<div class="mf-body" id="qbody">' + body + '</div>' +
      '<div class="pnum" id="pn">' + ar(p) + '</div>' +
      '</div>' +
      '<div class="qnav">' +
      '<button data-act="q-close">رجوع</button>' +
      '<button data-act="aud-page">تلاوة</button>' +
      '<button class="qi qgoto" data-act="go-open">صفحة <bdi>' + ar(p) + '</bdi> من <bdi>٦٠٤</bdi> <i class="gt">▾</i></button>' +
      '<button data-act="q-prev">السابقة</button>' +
      '<button data-act="q-next">التالية</button>' +
      '<button data-act="font-minus" class="qfs">A−</button>' +
      '<button data-act="font-plus" class="qfs">A+</button>' +
      '</div></div>';
  }

  function fitQcf() {
    var mf = document.getElementById('mf'), body = document.getElementById('qbody');
    if (!mf || !body) return;
    var lns = [].slice.call(body.querySelectorAll('.ln'));
    if (!lns.length) return;
    var vw = document.documentElement.clientWidth || window.innerWidth || 390;
    var zf = Math.min(1.3, Math.max(0.8, qfs() / 21));
    var W = fitQcf._forceW || Math.min(mf.clientWidth || (vw - 8), vw - 8, 560) * zf;
    if (!(W > 100)) W = vw;
    var FB = 6 + 1 + 11 + 1 + 7;
    var innerW = W - 2 * FB - 6;

    // قياس حقيقي في حاوية معزولة بعرض max-content (مش متأثر بعرض الصفحة)
    var box = document.getElementById('qmeas');
    if (!box) {
      box = document.createElement('div');
      box.id = 'qmeas';
      box.setAttribute('aria-hidden', 'true');
      box.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1';
      document.body.appendChild(box);
    }
    box.innerHTML = '<div id="qprobe" style="display:inline-block;width:max-content;white-space:nowrap;' +
      'direction:rtl;line-height:1;font-size:100px"></div>';
    var probe = box.firstChild;
    var bodyFF = getComputedStyle(body).fontFamily;
    if (bodyFF) probe.style.fontFamily = bodyFF;

    function nat(e) { probe.innerHTML = e.innerHTML; return probe.getBoundingClientRect().width || 0; }

    var mx = 0;
    lns.forEach(function (e) { var w = nat(e); if (w > mx) mx = w; });
    if (!(mx > 20)) { clearTimeout(fitQcf._t); fitQcf._t = setTimeout(fitQcf, 150); return; }

    var fsBase = innerW * 100 / mx;
    var fs = fsBase * (fitQcf._fmul || 1);
    body.style.fontSize = fs + 'px';
    probe.style.fontSize = fs + 'px';

    lns.forEach(function (e) {
      var w = nat(e);
      // سطر قصير (بسملة/عنوان/آخر سورة) بيتساب بعرضه الطبيعي مش يتمطّط
      if (e.classList.contains('hdr') || (w && w < innerW * 0.75)) {
        e.style.width = 'max-content'; e.style.transform = 'none'; return;
      }
      if (!w || w < 2) { e.style.transform = 'none'; return; }
      var k = innerW / w;
      e.style.width = 'max-content';
      e.style.transformOrigin = 'right center';
      e.style.transform = (Math.abs(k - 1) < 0.002 ? 'none' : 'scaleX(' + k.toFixed(4) + ')');
    });

    var lh = 1.75 * fs;
    var Mt = FB + 28 + 1 + 9, Mb = FB + 28 + 1 + 10;
    var Htarget = Math.round(W * 1.72);          // مقاس صفحة المصحف ثابت لكل الصفحات
    var avail = Htarget - Mt - Mb;
    var per = avail / lns.length;
    body.style.position = 'absolute';
    body.style.right = (FB + 2) + 'px';
    body.style.left = (FB + 2) + 'px';
    body.style.top = Mt + 'px';
    body.style.height = avail + 'px';
    body.style.overflow = 'visible';
    body.style.lineHeight = Math.min(per, lh * 2.4).toFixed(2) + 'px';
    mf.style.height = Htarget + 'px';
    mf.style.flex = '0 0 auto';
    mf.style.width = W + 'px';
    fitQcf._lastW = W;
    drawFrame();
    // لو الصفحة أطول من الشاشة (موبايل بالعرضي/شاشة قصيرة) صغّرها لتدخل
    // صفحة قصيرة: كبّر الخط شوية (بحد ١٨٪ عشان الجليف ما يتضغطش) وأعد الملاءمة مرة
    if (!fitQcf._fmul && lns.length < 15) {
      var kk = per / lh;
      if (kk > 1.05) {
        fitQcf._fmul = Math.min(1.18, Math.pow(kk, 0.4));
        fitQcf();
        fitQcf._fmul = 0;
        return;
      }
    }
    var availH = (mf.parentElement && mf.parentElement.clientHeight || window.innerHeight) - 70;
    if (!fitQcf._guard && !localStorage.getItem('hifz.qfsManual') && availH > 120 && mf.offsetHeight > availH) {
      fitQcf._guard = 1;
      fitQcf._forceW = Math.max(140, Math.floor(W * availH / mf.offsetHeight) - 2);
      fitQcf();
      fitQcf._forceW = 0;
      fitQcf._guard = 0;
    }
  }

  // إعادة الملاءمة بعد تحميل الخطوط وأي تغيّر في المقاس
  function scheduleFit() {
    var run = function () { if (!document.getElementById('qbody')) return; try { fitQcf(); } catch (e) { } };
    run();
    requestAnimationFrame(function () { requestAnimationFrame(run); });
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(run).catch(function () { });
    if (document.fonts && !scheduleFit._ls) {
      scheduleFit._ls = 1;
      try { document.fonts.addEventListener('loadingdone', run); } catch (e) { document.fonts.onloadingdone = run; }
    }
    clearTimeout(scheduleFit._t1); clearTimeout(scheduleFit._t2); clearTimeout(scheduleFit._t3);
    scheduleFit._t1 = setTimeout(run, 200);
    scheduleFit._t2 = setTimeout(run, 700);
    scheduleFit._t3 = setTimeout(run, 1600);
  }
  // سحب لقلب الصفحة (المصحف من اليمين للشمال: سحب لليمين = الصفحة اللي بعدها)
  var _tx = 0, _ty = 0;
  document.addEventListener('touchstart', function (e) {
    if (!view.qcf) return; _tx = e.touches[0].clientX; _ty = e.touches[0].clientY;
  }, { passive: true });
  document.addEventListener('touchend', function (e) {
    if (!view.qcf) return;
    var dx = e.changedTouches[0].clientX - _tx, dy = e.changedTouches[0].clientY - _ty;
    if (Math.abs(dx) > 55 && Math.abs(dy) < 70) goPage(view.qcf.p + (dx > 0 ? 1 : -1));
  }, { passive: true });

  window.addEventListener('resize', function () {
    if (document.getElementById('qbody')) fitQcf();
    else if (document.querySelector('.mf-body')) fitPage();
  });
  window.addEventListener('orientationchange', function () { if (document.getElementById('qbody')) setTimeout(fitQcf, 300); });

  async function openQcf(p) {
    try {
      var d = await qcfGet(p);
      var fams = { 'QCF4_QBSML': 1 };
      (d.lines || []).forEach(function (l) { (l.words || []).forEach(function (w) { if (w.font) fams[w.font] = 1; }); });
      var loaded = await Promise.all(Object.keys(fams).map(function (f) {
        return qcfFont(f).then(function () { return 1; }).catch(function () { return 0; });
      }));
      // أي خط ناقص (أوفلاين مثلًا) = صفحة فاضية، فالأفضل النص العادي
      if (loaded.indexOf(0) >= 0) throw new Error('fonts');
      view.qcf = { p: p, data: d };
      view.page = p;
      render();
      scheduleFit();
      return true;
    } catch (e) {
      view.qcf = null;
      return false;
    }
  }
  window.__qcf = openQcf;

  // تحميل مسبق في الخلفية: صفحات ورد الأسبوع الجاي عشان تشتغل أوفلاين
  var pfBusy = false, pfDone = 0;
  async function prefetchWard(nDays) {
    // كل حاجة بقت محلية — مفيش تحميل مسبق
    return 0;
    if (pfBusy || !st || !st.schedule || !st.schedule.length) return 0;
    if (navigator.onLine === false) return 0;
    pfBusy = true;
    var pages = [], t = today();
    st.schedule.filter(function (x) { return x.date >= t && x.status === 'pending'; })
      .slice(0, nDays || 7).forEach(function (x) {
        var a = pageOf(x.s), b = pageOf(x.e);
        for (var p = a; p <= b && pages.length < 14; p++) if (pages.indexOf(p) < 0) pages.push(p);
      });
    var got = 0;
    try {
      for (var i = 0; i < pages.length; i++) {
        var pg = pages[i];
        if (await idbGet('ok:' + pg)) continue;
        try {
          var d = await qcfGet(pg);
          var fams = { 'QCF4_QBSML': 1 };
          (d.lines || []).forEach(function (l) { (l.words || []).forEach(function (w) { if (w.font) fams[w.font] = 1; }); });
          var okAll = true;
          for (var f in fams) {
            try { await qcfFont(f); } catch (e) { okAll = false; }
          }
          if (okAll) { idbPut('ok:' + pg, 1); got++; }
        } catch (e) { }
        await new Promise(function (r) { setTimeout(r, 40); });
      }
    } finally { pfBusy = false; }
    pfDone += got;
    return got;
  }
  window.__prefetch = prefetchWard;

  function goPage(p) {
    p = Math.max(1, Math.min(604, +p || 1));
    view.qcf = null; view.page = null; view.index = false; view.sel = null; view.go = false;
    openQcf(p).then(function (ok) {
      if (!ok) { view.page = p; render(); offlineNote(); }
    }).catch(function () { view.page = p; render(); offlineNote(); });
  }
  window.__goPage = goPage;

  // نتيجة التعرّف على الكلام من الجسر الأصلي
  window.__speech = function (o) {
    if (!o) return;
    if (o.event === 'result' || o.event === 'partial') {
      var heard = o.event === 'result' ? (o.text && o.text[0] || '') : (o.text || '');
      window.__speechHeard = heard;
      if (o.event === 'partial') return;
      var t = view.test;
      if (!t || !view.sp || !view.sp.on) return;
      var g = view.sp.g;
      var cmp = cmpWords(wordsOf(TX[g]), wordsOf(heard));
      view.sp.on = false;
      if (!heard) { toast('مسمعتش حاجة — جرّب تاني'); render(); return; }
      if (cmp.ok) { toast('الآية صح ✓'); }
      else {
        var msg = [];
        if (cmp.missing.length) msg.push('ناقص: ' + cmp.missing.slice(0, 3).join(' '));
        if (cmp.extra.length) msg.push('زايد: ' + cmp.extra.slice(0, 3).join(' '));
        toast(msg.join(' • ') || 'في كلمة غلط');
        st.weak = st.weak || []; st.weak.push(g); save();
        t.weak = (t.weak || 0) + 1;
      }
      if (cmp.ok) t.ok = (t.ok || 0) + 1;
      t.i++; t.shown = false;
      if (t.i >= t.list.length) {
        view.result = { n: t.list.length, ok: t.ok || 0, weak: t.weak || 0, list: t.list.slice() };
        view.test = null;
      }
      render();
      return;
    }
    if (o.event === 'error' || o.event === 'unavailable') {
      view.sp = null;
      toast(o.event === 'unavailable' ? 'التعرّف على الصوت مش متاح على الجهاز' : 'مش سامع — جرّب تاني أو قيّم بنفسك');
      render();
    }
  };

  function startRecite(s, e) {
    if (!(s > 0)) return;
    var total = 0;
    for (var g = s; g <= e; g++) total += (TX[g] || '').split(/\s+/).filter(Boolean).length;
    view.recite = { s: s, e: e, rev: {}, err: {}, wi: 0, total: total };
    view.page = pageOf(s);
    view.sel = null; view.ovl = false; view.index = false;
    render();
  }

  function surahMem(s) {
    var a = s.start, b = s.start + s.ayas - 1, done = 0;
    doneList().forEach(function (p) {
      var x = Math.max(a, p.s), y = Math.min(b, p.e);
      if (y >= x) done += y - x + 1;
    });
    var weak = 0;
    (st.weak || []).forEach(function (g) { if (g >= a && g <= b) weak++; });
    return { done: done, total: s.ayas, pct: Math.round(done / s.ayas * 100), weak: weak };
  }

  function viewIndex() {
    var h = '<div class="pageview idx">' +
      '<div class="idx-bar"><div class="title">فهرس السور</div><button data-act="close-index" aria-label="قفل">✕</button></div>' +
      '<div class="idx-list">';
    for (var i = 0; i < SU.length; i++) {
      var s = SU[i], pg = pageOf(s.start), m = surahMem(s);
      h += '<button class="idx-row" data-act="idx-go" data-p="' + pg + '">' +
        '<span class="idx-n">' + ar(s.n) + '</span>' +
        '<span class="idx-mid">' +
        '<span class="idx-glyph">' + String.fromCharCode(0xE000 + s.n) + '</span>' +
        '<span class="idx-name">' + esc(s.name) + '</span>' +
        '<span class="idx-prog"><i style="width:' + m.pct + '%"></i></span>' +
        '</span>' +
        '<span class="idx-right">' +
        '<span class="idx-pct">' + (m.done ? ar(m.pct) + '٪' : '—') + '</span>' +
        '<span class="idx-meta"><bdi>' + ar(s.ayas) + ' ' + ay(s.ayas) + '</bdi> • <bdi>ص ' + ar(pg) + '</bdi></span>' +
        (m.weak ? '<span class="idx-weak">⚠ ' + ar(m.weak) + '</span>' : '') +
        '</span>' +
        '</button>';
    }
    return h + '</div></div>';
  }

  var suraFontChecked = false;
  async function checkSuraNamesFont() {
    if (suraFontChecked) return;
    suraFontChecked = true;
    try { await document.fonts.load('64px "SuraNames"'); } catch (e) { }
    try { if (document.fonts && document.fonts.ready) await document.fonts.ready; } catch (e) { }
    try {
      var cv = document.createElement('canvas'); cv.width = 200; cv.height = 120;
      var c = cv.getContext('2d', { willReadFrequently: true });
      c.fillStyle = '#000'; c.font = '64px "SuraNames"';
      c.fillText(String.fromCharCode(0xE000), 10, 90);
      var d = c.getImageData(0, 0, 200, 120).data, ink = 0;
      for (var i = 3; i < d.length; i += 4) if (d[i] > 40) ink++;
      if (ink < 40) document.documentElement.classList.add('noglyph');
      else document.documentElement.classList.remove('noglyph');
    } catch (e) { document.documentElement.classList.add('noglyph'); }
    if (view.index) { mainEl.innerHTML = viewIndex(); }
  }

  // ================= رندر =================
  window.__recite = function (s, e) { startRecite(+s, +e); };
  window.__openPage = function (p) { view.page = +p; view.sel = null; render(); };
  function modals() {
    return (view.bk ? viewBackup() : '') + (view.go ? viewGoto() : '');
  }
  function render() {
    if (view.index) {
      checkSuraNamesFont();
      mainEl.innerHTML = viewIndex() + modals();
      tabsEl.innerHTML = '';
      document.getElementById('tabbar').style.display = 'none';
      applyTheme();
      return;
    }
    if (view.qcf) {
      mainEl.innerHTML = qcfView() + modals();
      applyFont();
      tabsEl.innerHTML = '';
      document.getElementById('tabbar').style.display = 'none';
      applyTheme();
      scheduleFit();
      return;
    }
    if (view.page) {
      mainEl.innerHTML = viewPage() + modals();
      if (view.recite) {
        var rb = document.createElement('div');
        rb.className = 'recite-bar';
        rb.innerHTML = '<button class="btn sm" data-act="recite-exit">خروج</button>' +
          '<span class="rb-info">دوس على الكلمة اللي وقفت عندها • <b>' + ar(Object.keys(view.recite.rev).length) + '</b></span>' +
          '<button class="btn sm primary" data-act="recite-done">خلصت</button>';
        mainEl.appendChild(rb);
      }
      applyFont();
      drawFrame();
      fitPage();
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { if (view.page) fitPage(); });
      tabsEl.innerHTML = '';
      document.getElementById('tabbar').style.display = 'none';
      applyTheme();
      return;
    }
    if (!st) {
      mainEl.innerHTML = viewSetup() + modals();
      tabsEl.innerHTML = '';
      document.getElementById('tabbar').style.display = 'none';
      return;
    }
    document.getElementById('tabbar').style.display = '';
    renderTabs();
    var h = '';
    if (view.tab === 'today') h = viewToday();
    else if (view.tab === 'plan') h = viewPlan();
    else if (view.tab === 'test') h = viewTest();
    else h = viewStats();
    if (view.sheet) h += viewSettings();
    h += modals();
    mainEl.innerHTML = h;
    mainEl.classList.toggle('centered', view.tab === 'test');
    applyTheme();
    applyFont();
  }
  function applyFont() {
    var f = localStorage.getItem('hifz.font') || 'uthmani';
    if (f === 'system') document.documentElement.setAttribute('data-font', 'system');
    else document.documentElement.removeAttribute('data-font');
    document.documentElement.style.setProperty('--qfont', "'AmiriQuran','Amiri',serif");
    document.documentElement.style.setProperty('--hfont', HFMAP[hfontKey()] || HFMAP.amiri);
  }
  function applyTheme() {
    var t = localStorage.getItem('hifz.theme') || 'light';
    if (t === 'auto') t = 'light';
    document.documentElement.setAttribute('data-theme', t === 'dark' ? 'dark' : 'light');
  }

  // ================= أفعال =================
  document.addEventListener('click', function (ev) {
    var el = ev.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'noop') return;
    if (act === 'close-sheet') { view.sheet = false; render(); return; }

    switch (act) {
      case 'tab': view.tab = el.getAttribute('data-tab'); view.test = null; view.page = null; view.sel = null; render(); break;
      case 'open-page': goPage(+el.getAttribute('data-p')); break;
      case 'q-prev': goPage((view.qcf ? view.qcf.p : view.page) - 1); break;
      case 'q-next': goPage((view.qcf ? view.qcf.p : view.page) + 1); break;
      case 'q-close': view.qcf = null; view.page = null; render(); break;
      case 'aud-page': {
        var ap = view.qcf ? view.qcf.p : view.page;
        var a0 = pageStart(ap), a1 = pageEnd(ap), q = [];
        for (var ag = a0; ag <= a1; ag++) q.push(ag);
        view.aud = { on: true, rep: false, g: null, q: q };
        playG(q[0]);
        break;
      }
      case 'aud-stop': stopAudio(); break;
      case 'aud-rep': {
        view.aud = view.aud || { on: false, rep: false, g: null };
        view.aud.rep = !view.aud.rep;
        render(); toast(view.aud.rep ? 'تكرار الآية شغال' : 'التكرار وقف');
        break;
      }
      case 'mic-listen': {
        if (!(window.AndroidBridge && window.AndroidBridge.speechStart)) { toast('التسميع بالصوت في تطبيق الأندرويد — قيّم نفسك بالزرارين فوق'); break; }
        if (!view.test) break;
        view.sp = { g: view.test.list[view.test.i], on: true };
        window.__speechHeard = '';
        try { AndroidBridge.speechStart(); } catch (e) { toast('مش قادر أشغّل الميكروفون'); }
        render();
        break;
      }
      case 'page-close': view.page = null; view.sel = null; view.ovl = false; render(); break;
      case 'pv-tap': view.ovl = !view.ovl; render(); break;
      case 'open-index': view.index = true; render(); break;
      case 'close-index': view.index = false; render(); break;
      case 'idx-go': view.index = false; view.page = +el.getAttribute('data-p'); view.sel = null; view.ovl = false; render(); break;
      case 'page-prev': if (view.page > 1) { view.page--; view.sel = null; render(); } break;
      case 'page-next': if (view.page < 604) { view.page++; view.sel = null; render(); } break;
      case 'font-plus': localStorage.setItem('hifz.qfsManual', '1'); localStorage.setItem('hifz.qfs', Math.min(34, qfs() + 3)); render(); break;
      case 'font-minus': localStorage.setItem('hifz.qfsManual', '1'); localStorage.setItem('hifz.qfs', Math.max(15, qfs() - 3)); render(); break;
      case 'sel-ayah': {
        var gsel = +el.getAttribute('data-g');
        view.sel = (view.sel === gsel) ? null : gsel; render(); break;
      }
      case 'sel-clear': view.sel = null; render(); break;
      case 'test-from-here': {
        var g0 = view.sel, pEnd = view.page >= 604 ? LAST : PG[view.page] - 1;
        view.page = null; view.sel = null; view.tab = 'test';
        view.test = { list: rangeList(g0, Math.min(pEnd, g0 + 9)), i: 0, shown: false };
        render(); break;
      }
      case 'go-open': view.go = true; render(); break;
      case 'go-close': view.go = false; render(); break;
      case 'go-tab': view.goTab = el.getAttribute('data-v'); render(); break;
      case 'go-p': view.go = false; goPage(+el.getAttribute('data-p')); break;
      case 'go-do': {
        var gi = document.getElementById('gopin');
        var pn = toNum(gi ? gi.value : '');
        if (!pn || +pn < 1 || +pn > 604) { toast('اكتب رقم صفحة من ١ لـ ٦٠٤'); break; }
        view.go = false; goPage(+pn); break;
      }
      case 'settings': view.sheet = !view.sheet; render(); break;
      case 'bk-export': view.bk = 'out'; render(); break;
      case 'bk-import': view.bk = 'in'; render(); break;
      case 'bk-close': view.bk = null; render(); break;
      case 'bk-copy': {
        var ta = document.getElementById('bktext');
        if (!ta) break;
        var done = function () { toast('اتنسخ. احفظه في مكان آمن'); };
        var manual = function () {
          try { ta.removeAttribute('readonly'); ta.focus(); ta.select(); document.execCommand('copy'); ta.setAttribute('readonly', ''); done(); }
          catch (e) { toast('علّم على الكلام وانسخه بإيدك'); }
        };
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(ta.value).then(done).catch(manual);
        else manual();
        break;
      }
      case 'bk-do': {
        var tb = document.getElementById('bktext');
        var btxt = tb ? tb.value.trim() : '';
        var good = false;
        try { var obj = JSON.parse(btxt); if (obj && obj.plan && obj.schedule) good = true; } catch (e) { good = false; }
        if (!good) { toast('النص مش نسخة صالحة'); break; }
        try { localStorage.setItem(KEY, btxt); } catch (e) { toast('مش قادر أحفظ على الجهاز'); break; }
        location.reload();
        break;
      }
      case 'theme': localStorage.setItem('hifz.theme', el.getAttribute('data-v')); render(); break;
      case 'reciter': localStorage.setItem('hifz.reciter', el.getAttribute('data-v')); render(); break;
      case 'font': localStorage.setItem('hifz.font', el.getAttribute('data-v')); render(); break;
      case 'qfont': localStorage.setItem('hifz.qfont2', el.getAttribute('data-v')); applyFont(); render(); break;
      case 'hfont': localStorage.setItem('hifz.hfont', el.getAttribute('data-v')); applyFont(); render(); break;

      // إعداد
      case 'd-scope': {
        var sv = el.getAttribute('data-v');
        view.draft.scope = sv;
        if (sv === 'juz') view.draft.mode = 'juz';
        else if (sv === 'surah') view.draft.mode = 'surah';
        else if (sv === 'range') view.draft.mode = 'surah';
        else if (sv === 'topics') view.draft.mode = 'topics';
        else { view.draft.mode = 'surah'; view.draft.surah = 1; view.draft.ayah = 1; }
        if (sv === 'range' && !view.draft.toSurah) { view.draft.toSurah = 114; view.draft.toAyah = 6; }
        render(); break;
      }
      case 'd-mode': view.draft.mode = el.getAttribute('data-v'); if (view.draft.mode === 'topics' && !view.draft.perDay) view.draft.perDay = 1; render(); break;
      case 't-plus': view.draft.perDay = Math.min(5, (view.draft.perDay || 1) + 1); render(); break;
      case 't-minus': view.draft.perDay = Math.max(1, (view.draft.perDay || 1) - 1); render(); break;
      case 'd-unit': view.draft.unit = el.getAttribute('data-v'); view.draft.amount = view.draft.unit === 'pages' ? Math.min(view.draft.amount, 20) : Math.max(view.draft.amount * 12, 3); render(); break;
      case 'd-plus': view.draft.amount = Math.min(view.draft.unit === 'pages' ? 20 : 100, view.draft.amount + 1); render(); break;
      case 'd-minus': view.draft.amount = Math.max(1, view.draft.amount - 1); render(); break;
      case 'd-day': {
        var v = +el.getAttribute('data-v'), i = view.draft.days.indexOf(v);
        if (i >= 0) { if (view.draft.days.length > 1) view.draft.days.splice(i, 1); } else view.draft.days.push(v);
        render(); break;
      }
      case 'fit-target': {
        var dd = view.draft;
        var p0 = { start: draftStart(dd), end: LAST, mode: dd.unit, amount: dd.amount, days: dd.days, target: dd.target || null };
        view.draft.amount = amountForTarget(p0, dd.target); render(); break;
      }
      case 'start-plan': {
        var d = view.draft, plan, sch;
        if (d.mode === 'topics') {
          var tp = topicPortions({ topicFrom: d.topic || 0, perDay: d.perDay || 1 });
          plan = { start: tp[0].s, end: tp[tp.length - 1].e, mode: 'topics', topicFrom: d.topic || 0, perDay: d.perDay || 1,
            amount: 1, days: d.days.slice().sort(), target: d.target || null, createdAt: today(), notify: { on: true, h: 5, m: 0 } };
          sch = buildTopicSchedule(plan, 0, today());
        } else {
          plan = { start: draftStart(d), end: draftEnd(d), mode: d.unit, amount: d.amount, days: d.days.slice().sort(), target: d.target || null, scope: d.scope || 'full', createdAt: today(), notify: { on: true, h: 5, m: 0 } };
          sch = buildSchedule(plan, plan.start, today());
        }
        var kp = view.keep || null; view.keep = null;
        if (kp) {
          sch.forEach(function (x) {
            if (x.e <= kp.frontier) { x.status = 'done'; x.doneAt = x.doneAt || today(); }
            else if (x.status === 'done' || x.status === 'late') { x.status = 'pending'; delete x.doneAt; }
          });
        }
        st = { plan: plan, schedule: sch, weak: kp ? kp.weak : [], change: null, created: new Date().toISOString() };
        save(); syncNotify();
        view.tab = 'today'; render();
        setTimeout(function () { prefetchWard(7); }, 2500);
        toast('خطتك جاهزة. الختمة المتوقعة ' + fmtShort(sch[sch.length - 1].date));
        break;
      }
      case 'edit-plan': {
        var fr = 0; (st.schedule || []).forEach(function (x) { if (x.status === 'done' || x.status === 'late') fr = Math.max(fr, x.e); });
        view.draft = draftFromPlan(st.plan);
        view.keep = { weak: (st.weak || []).slice(), frontier: fr };
        render(); break;
      }
      case 'reset': if (confirm('هتبدأ خطة جديدة وتمسح التقدم الحالي؟')) {
        st = null; localStorage.removeItem(KEY); view.tab = 'today'; view.sheet = false;
        view.draft = { mode: 'surah', surah: 1, ayah: 1, juz: 1, page: 1, unit: 'pages', amount: 1, days: [0, 1, 2, 3, 4, 5, 6], target: '' };
        render();
      } break;

      // ورد اليوم
      case 'done-new': {
        var w = ward(); if (!w.today) break;
        w.today.status = w.today.date < today() ? 'late' : 'done';
        w.today.doneAt = new Date().toISOString();
        save(); render(); toast('بارك الله فيك. اتسجّل ورد النهاردة ✓');
        break;
      }
      case 'undo-new': {
        var w2 = ward(); if (!w2.today) break;
        w2.today.status = 'pending'; w2.today.doneAt = null; save(); render(); break;
      }
      case 'add-today': {
        var g = st.schedule.filter(function (p) { return p.status === 'pending'; })[0];
        if (!g) { toast('مفيش حاجة متبقية'); break; }
        g.date = today();
        st.schedule.sort(function (a, b) { return a.date < b.date ? -1 : a.date > b.date ? 1 : 0; });
        save(); render(); toast('نقلت أقرب ورد النهاردة'); break;
      }
      case 'r-near': case 'r-far': {
        var dt = el.getAttribute('data-date');
        var rec = st.schedule.filter(function (p) { return p.date === dt; })[0];
        if (rec) { if (act === 'r-near') rec.rNear = !rec.rNear; else rec.rFar = !rec.rFar; save(); render(); }
        break;
      }
      case 'dismiss-change': st.change = null; save(); render(); break;

      // تسميع
      case 'test-portion': {
        var wp = ward();
        if (wp.today) startRecite(wp.today.s, wp.today.e);
        break;
      }
      case 'recite-start': startRecite(+el.getAttribute('data-s'), +el.getAttribute('data-e')); break;
      case 'recite-word': {
        var rc = view.recite;
        if (!rc) break;
        var wi = +el.getAttribute('data-wi'), gg = +el.getAttribute('data-g');
        rc.rev[wi] = 1; rc.err[gg] = 1; render(); break;
      }
      case 'recite-exit': view.recite = null; view.page = null; render(); break;
      case 'recite-done': {
        var r = view.recite;
        if (!r) break;
        var errs = Object.keys(r.err).map(Number);
        st.weak = st.weak || [];
        errs.forEach(function (g) { if (st.weak.indexOf(g) < 0) st.weak.push(g); });
        save();
        view.recite = null; view.page = null; view.tab = 'test';
        view.result = { n: r.total, ok: Math.max(0, r.total - errs.length), weak: errs.length, list: rangeList(r.s, r.e), errList: errs };
        render(); break;
      }
      case 'test-errors': {
        var L = view.result && view.result.errList;
        if (L && L.length) { view.test = { list: L.slice(), i: 0, shown: false }; view.result = null; render(); }
        break;
      }
      case 'test-start': {
        view.tab = 'test';
        view.test = { list: rangeList(+el.getAttribute('data-s'), +el.getAttribute('data-e')), i: 0, shown: false };
        render(); break;
      }
      case 'test-by-surah': {
        var sel = mainEl.querySelector('[data-act="test-surah"]');
        var s = SU[+sel.value - 1];
        view.tab = 'test'; view.test = { list: rangeList(s.start, s.start + s.ayas - 1), i: 0, shown: false }; render(); break;
      }
      case 'reveal': view.test.shown = true; render(); break;
      case 'rate': {
        var t = view.test, a = t.list[t.i];
        if (el.getAttribute('data-v') === 'weak') { st.weak = st.weak || []; st.weak.push(a); t.weak = (t.weak || 0) + 1; save(); }
        else t.ok = (t.ok || 0) + 1;
        t.i++; t.shown = false;
        if (t.i >= t.list.length) {
          var n = t.list.length;
          view.result = { n: n, ok: t.ok || 0, weak: t.weak || 0, list: t.list.slice() };
          view.test = null;
        }
        render(); break;
      }
      case 'test-again': {
        if (view.result) { view.test = { list: view.result.list, i: 0, shown: false }; view.result = null; }
        render(); break;
      }
      case 'result-close': view.result = null; render(); break;
      case 'notify-toggle': {
        var nn = st.plan.notify; nn.on = !nn.on; save(); syncNotify(); render(); break;
      }
    }
  });

  document.addEventListener('change', function (ev) {
    var el = ev.target.closest('[data-act]');
    if (!el) return;
    var act = el.getAttribute('data-act');
    if (act === 'd-surah') { view.draft.surah = +el.value; view.draft.ayah = 1; render(); }
    else if (act === 'd-ayah') { view.draft.ayah = Math.max(1, +el.value || 1); render(); }
    else if (act === 'd-juz') { view.draft.juz = +el.value; render(); }
    else if (act === 'd-page') { view.draft.page = Math.max(1, Math.min(604, +el.value || 1)); render(); }
    else if (act === 'd-topic') { view.draft.topic = +el.value || 0; render(); }
    else if (act === 'd-tosurah') { view.draft.toSurah = +el.value; view.draft.toAyah = SU[view.draft.toSurah - 1].ayas; render(); }
    else if (act === 'd-toayah') { view.draft.toAyah = Math.max(1, +el.value || 1); render(); }
    else if (act === 'd-target') { view.draft.target = el.value; render(); }
    else if (act === 'notify-time') {
      var p = el.value.split(':');
      st.plan.notify.h = +p[0]; st.plan.notify.m = +p[1]; save(); syncNotify(); toast('اتحفظ ميعاد التنبيه');
    }
  });

  function rangeList(s, e) { var out = []; for (var i = s; i <= e && out.length < 400; i++) out.push(i); return out; }

  function syncNotify() {
    if (!st || !window.AndroidBridge) return;
    var n = st.plan.notify || { on: false, h: 5, m: 0 };
    try { window.AndroidBridge.setReminder(!!n.on, n.h, n.m); } catch (e) { }
  }

  // ================= بدء =================
  st = load();
  if (st) { reconcile(); view.draft = draftFromPlan(st.plan); }
  else { view.draft = { mode: 'surah', surah: 1, ayah: 1, juz: 1, page: 1, unit: 'pages', amount: 1, days: [0, 1, 2, 3, 4, 5, 6], target: '' }; }
  applyTheme();
  applyFont();
  render();
  if (st) { syncNotify(); setTimeout(function () { prefetchWard(7); }, 4000); }
})();
