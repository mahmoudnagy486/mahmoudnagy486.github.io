/* شدّ — تمارين كيجل. كل المنطق هنا، وبيتحدّث من غير نسخة جديدة. */
(function () {
  'use strict';

  var LS = 'kegel.v1';
  var AR = '٠١٢٣٤٥٦٧٨٩';
  var MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var DAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];
  var DAYL = ['س', 'ح', 'ن', 'ث', 'ر', 'خ', 'ج'];

  var DEFAULTS = {
    v: 1,
    settings: { reminders: ['07:30', '14:00', '21:00'], remOn: true, sound: true, vib: true, voice: true, night: false, font: 'f2', goal: 3 },
    sessions: [],
    gym: { week: 1, done: 0, sessions: [] },
    seen: false
  };

  /* ---------- أدوات ---------- */
  function num(x) { return String(x).replace(/[0-9]/g, function (c) { return AR.charAt(+c); }); }
  function $(id) { return document.getElementById(id); }
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dayKey(d) { return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate()); }
  function today() { return dayKey(new Date()); }
  function addDays(d, n) { var x = new Date(d.getTime()); x.setDate(x.getDate() + n); return x; }
  function startOfDay(d) { var x = new Date(d.getTime()); x.setHours(0, 0, 0, 0); return x; }
  function fmtDate(ts) {
    var d = new Date(ts);
    return num(d.getDate()) + ' ' + MONTHS[d.getMonth()] + ' ' + num(d.getFullYear());
  }
  function fmtDur(sec) {
    sec = Math.round(sec);
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m <= 0) return num(s) + ' ثانية';
    return num(m) + ':' + num(pad2(s));
  }
  function fmtDurWords(sec) {
    sec = Math.round(sec);
    var m = Math.floor(sec / 60), s = sec % 60;
    if (m <= 0) return num(s) + ' ثانية';
    var t = num(m) + (m === 1 ? ' دقيقة' : (m === 2 ? ' دقيقتين' : ' دقايق'));
    if (s) t += ' و' + num(s) + ' ثانية';
    return t;
  }

  /* ---------- تخزين ---------- */
  function load() {
    var d;
    try { d = JSON.parse(localStorage.getItem(LS)); } catch (e) { d = null; }
    if (!d || typeof d !== 'object') d = JSON.parse(JSON.stringify(DEFAULTS));
    if (!d.settings) d.settings = JSON.parse(JSON.stringify(DEFAULTS.settings));
    else for (var k in DEFAULTS.settings) if (d.settings[k] === undefined) d.settings[k] = DEFAULTS.settings[k];
    if (!Array.isArray(d.sessions)) d.sessions = [];
    return d;
  }
  var DB = load();
  function save() {
    try { localStorage.setItem(LS, JSON.stringify(DB)); } catch (e) { }
  }

  /* ---------- حساب الحالة ---------- */
  function progById(id) {
    for (var i = 0; i < PROGRAMS.length; i++) if (PROGRAMS[i].id === id) return PROGRAMS[i];
    return PROGRAMS[0];
  }
  function planLen(p) {
    var t = 6;
    for (var i = 0; i < p.blocks.length; i++) {
      var b = p.blocks[i], hold = 0;
      for (var r = 0; r < b.reps; r++) hold += (b.holds ? b.holds[Math.min(r, b.holds.length - 1)] : b.hold) + b.rest;
      t += hold + (i > 0 ? p.gap : 0);
    }
    return t;
  }
  function stats() {
    var s = { total: 0, mins: 0, days: {}, best: 0, cur: 0, pids: [], byDay: {} };
    for (var i = 0; i < DB.sessions.length; i++) {
      var x = DB.sessions[i];
      s.total++;
      s.mins += (x.s || 0) / 60;
      var k = dayKey(new Date(x.t));
      s.days[k] = (s.days[k] || 0) + 1;
      s.byDay[k] = (s.byDay[k] || 0) + 1;
      if (s.pids.indexOf(x.p) < 0) s.pids.push(x.p);
    }
    s.mins = Math.round(s.mins);
    var keys = Object.keys(s.days).sort();
    var run = 0, prev = null;
    for (var j = 0; j < keys.length; j++) {
      if (prev) {
        var d0 = new Date(prev + 'T00:00:00'), d1 = new Date(keys[j] + 'T00:00:00');
        run = (Math.round((d1 - d0) / 86400000) === 1) ? run + 1 : 1;
      } else run = 1;
      if (run > s.best) s.best = run;
      prev = keys[j];
    }
    var cur = 0, d = startOfDay(new Date());
    if (!s.days[dayKey(d)]) d = addDays(d, -1);
    while (s.days[dayKey(d)]) { cur++; d = addDays(d, -1); }
    s.cur = cur;
    return s;
  }
  function todayCount() {
    var st = stats();
    return st.days[today()] || 0;
  }
  function pickToday(st) {
    if (st.total < 3) return progById('start');
    var order = ['hold', 'quick', 'start', 'ladder', 'hold', 'full'];
    var i = st.total % order.length;
    return progById(order[i]);
  }

  /* ---------- صوت + اهتزاز ---------- */
  var AC = null;
  function beep(freq, dur, vol) {
    if (!DB.settings.sound) return;
    try {
      if (!AC) AC = new (window.AudioContext || window.webkitAudioContext)();
      var o = AC.createOscillator(), g = AC.createGain();
      o.type = 'sine';
      o.frequency.value = freq;
      var t = AC.currentTime;
      g.gain.setValueAtTime(0, t);
      g.gain.linearRampToValueAtTime(vol || 0.07, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + (dur || 0.12));
      o.connect(g); g.connect(AC.destination);
      o.start(t); o.stop(t + (dur || 0.12) + 0.02);
    } catch (e) { }
  }
  var SPK = { v: null, ok: ('speechSynthesis' in window) };
  function pickVoice() {
    try {
      if (!SPK.ok) return;
      var vs = speechSynthesis.getVoices() || [];
      for (var i = 0; i < vs.length; i++) {
        var l = (vs[i].lang || '').toLowerCase();
        if (l.indexOf('ar') === 0) { SPK.v = vs[i]; if (l.indexOf('eg') > -1) break; }
      }
    } catch (e) { }
  }
  if (SPK.ok) { try { pickVoice(); speechSynthesis.onvoiceschanged = pickVoice; } catch (e) { } }
  function say(txt) {
    if (!DB.settings.voice || !txt) return;
    if (!SPK.ok) return;
    try {
      var u = new SpeechSynthesisUtterance(txt);
      u.lang = 'ar-EG';
      if (SPK.v) u.voice = SPK.v;
      u.rate = 1.08; u.pitch = 1.0; u.volume = 1;
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) { }
  }
  function shutUp() { try { if (SPK.ok) speechSynthesis.cancel(); } catch (e) { } }

  function buzz(pat) {
    if (!DB.settings.vib) return;
    try {
      if (window.ANDROID && ANDROID.vibrate) {
        var ms = Array.isArray(pat) ? pat[0] : pat;
        ANDROID.vibrate(ms || 40);
        return;
      }
      if (navigator.vibrate) navigator.vibrate(pat);
    } catch (e) { }
  }

  /* ---------- إشعارات (في تطبيق الأندرويد) ---------- */
  function native() { return !!(window.ANDROID && window.ANDROID.setReminders); }
  function syncReminders() {
    if (!native()) return;
    try {
      if (DB.settings.remOn) {
        ANDROID.setReminders(DB.settings.reminders.join(','));
        if (ANDROID.askNotify) ANDROID.askNotify();
      } else {
        ANDROID.clearReminders();
      }
    } catch (e) { }
  }

  /* ---------- واجهة: أدوات ---------- */
  function toast(msg) {
    var t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(t._h);
    t._h = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function openSheet(html) {
    $('sheet').innerHTML = '<div class="grip"></div>' + html;
    $('sheetWrap').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() {
    if (sheetTimer) { clearInterval(sheetTimer); sheetTimer = 0; }
    if (typeof stopCoachDemo === 'function') stopCoachDemo();
    $('sheetWrap').hidden = true;
    $('sheet').innerHTML = '';
    document.body.style.overflow = '';
  }
  function applyTheme() {
    document.body.classList.toggle('night', !!DB.settings.night);
    document.body.classList.remove('f1', 'f2', 'f3');
    document.body.classList.add(DB.settings.font || 'f2');
    var b = $('nightBtn');
    b.innerHTML = DB.settings.night
      ? '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><circle cx="12" cy="12" r="4.4" fill="none" stroke="currentColor" stroke-width="1.7"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M18.4 5.6L17 7M7 17l-1.4 1.4" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>'
      : '<svg viewBox="0 0 24 24" width="19" height="19" aria-hidden="true"><path d="M20 14.4A8.4 8.4 0 0 1 9.6 4a8.4 8.4 0 1 0 10.4 10.4z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg>';
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', DB.settings.night ? '#0F1514' : '#1F6F5C');
  }

  /* ---------- شاشة الرئيسية ---------- */
  function heroRing(done, goal) {
    var r = 34, c = 2 * Math.PI * r;
    var frac = goal ? Math.min(1, done / goal) : 0;
    var mid = done
      ? '<text x="40" y="47" text-anchor="middle" font-size="19" font-weight="700" fill="#fff">' + num(done) + '</text>'
      : '<path d="M35.5 31.6l12.4 8.4-12.4 8.4z" fill="#fff"/>';
    return '<svg class="ring" viewBox="0 0 80 80" aria-hidden="true">' +
      '<circle cx="40" cy="40" r="' + r + '" fill="none" stroke="rgba(255,255,255,.22)" stroke-width="7"/>' +
      '<circle cx="40" cy="40" r="' + r + '" fill="none" stroke="#fff" stroke-width="7" stroke-linecap="round" ' +
      'stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (c * (1 - frac)).toFixed(1) + '" transform="rotate(-90 40 40)"/>' +
      mid + '</svg>';
  }
  /* ===== الخطة ===== */
  function planState() {
    var PL = window.PLAN || [];
    if (!PL.length) return null;
    if (!DB.sessions.length) return { idx: 0, week: PL[0], count: 0, started: false };
    var first = DB.sessions[0].t;
    for (var i = 1; i < DB.sessions.length; i++) if (DB.sessions[i].t < first) first = DB.sessions[i].t;
    var idx = 0;
    for (var w = 0; w < PL.length; w++) {
      var ws = first + w * 7 * 86400000, we = ws + 7 * 86400000, c = 0;
      for (var j = 0; j < DB.sessions.length; j++) {
        var t = DB.sessions[j].t;
        if (t >= ws && t < we) c++;
      }
      idx = w;
      if (c < PL[w].per) return { idx: w, week: PL[w], count: c, started: true };
    }
    return { idx: PL.length - 1, week: PL[PL.length - 1], count: PL[PL.length - 1].per, started: true, done: true };
  }

  function planCard() {
    var ps = planState();
    if (!ps) return '';
    var PL = window.PLAN, wk = ps.week;
    var dots = '';
    for (var i = 0; i < wk.per; i++) dots += '<i class="' + (i < ps.count ? 'on' : '') + '"></i>';
    var prog = progById(wk.prog) || PROGRAMS[0];
    return '<div class="sec"><div class="sech"><h2>خطتك</h2><em>أسبوع ' + num(wk.w) + ' من ' + num(PL.length) + '</em></div>' +
      '<div class="card plan">' +
      '<div class="ptop"><b>' + esc(wk.title) + '</b><span>' + num(Math.min(ps.count, wk.per)) + ' من ' + num(wk.per) + ' جلسات</span></div>' +
      '<div class="pdots">' + dots + '</div>' +
      '<p class="pask">' + esc(wk.ask) + '</p>' +
      '<p class="pwhy">' + esc(wk.why) + '</p>' +
      '<div class="prow"><button class="cta" data-act="start" data-p="' + prog.id + '">جلسة النهاردة · ' + esc(prog.name) + '</button>' +
      '<button class="ghost" data-act="openplan">شوف الـ٦ أسابيع</button></div>' +
      '</div></div>';
  }

  function openPlan() {
    var ps = planState();
    var rows = '';
    for (var i = 0; i < PLAN.length; i++) {
      var w = PLAN[i];
      var now = ps && ps.idx === i;
      var past = ps && ps.idx > i;
      rows += '<div class="wk' + (now ? ' now' : '') + (past ? ' past' : '') + '">' +
        '<div class="wkh"><b>الأسبوع ' + num(w.w) + '</b><span>' + esc(w.title) + '</span></div>' +
        '<div class="wka">' + esc(w.ask) + '</div>' +
        '<div class="wkw">' + esc(w.why) + '</div>' +
        (now ? '<div class="wkn">انت هنا · ' + num(ps.count) + ' من ' + num(w.per) + ' جلسات</div>' : '') +
        '</div>';
    }
    openSheet('<h2>خطتك · ٦ أسابيع</h2><div class="sub">البرنامج بيمشي بالجلسات مش بالتاريخ: خلّص جلسات الأسبوع وتطلع للي بعده.</div>' +
      '<div class="weeks">' + rows + '</div>' +
      '<p class="small muted">لو أسبوع كامل عدّى من غير ما تخلّص جلساته، التطبيق بيسيبك في نفس الأسبوع — مفيش تعويض مطلوب، كمّل من مكانك.</p>' +
      '<button class="btn btn-main" style="margin-top:12px" data-close="1">تمام</button>');
  }

  function viewHome() {
    var st = stats(), done = st.days[today()] || 0, goal = DB.settings.goal || 3;
    var rec = pickToday(st);
    var h = '';
    h += '<div class="hello"><h1>' + (done >= goal ? 'خلصت النهاردة' : (done > 0 ? 'كمّل جميل' : 'يلا نبدأ')) + '</h1>' +
      '<p>' + (done >= goal ? 'هدفك النهاردة اتحقق — جلسة زيادة مش مطلوبة.' : (done > 0 ? 'فاضل ' + num(Math.max(0, goal - done)) + ' جلسة على هدف النهاردة.' : 'جلسة واحدة بتفرق، والوقت مش هياخد ٥ دقايق.')) + '</p></div>';

    h += '<div class="hero"><div class="hero-top">' + heroRing(done, goal) +
      '<div><h2>' + num(done) + ' من ' + num(goal) + ' جلسات</h2>' +
      '<div class="hsub">هدف النهاردة</div>' +
      '<div class="hgoal">' + (st.cur > 0 ? 'سلسلة ' + num(st.cur) + ' يوم' : 'ابدأ سلسلتك النهاردة') + '</div></div></div>' +
      '<button class="cta" data-act="start" data-p="' + rec.id + '">ابدأ جلسة · ' + esc(rec.name) + '</button>' +
      '<button class="ghost" data-act="tab" data-tab="progs">اختار تمرين تاني</button></div>';

    h += '<div class="sec"><button class="coachcard" data-act="coach">' +
      '<span class="ci">?</span><span class="ct"><b>مش متأكد إنك بتعملها صح؟</b><i>المدرب هيشرحلك خطوة بخطوة: تلاقي العضلة، تعمل تكرار واحد، وتصلّح الأخطاء</i></span>' +
      '<span class="cg">‹</span></button></div>';
    h += '<div class="sec"><div class="sech"><h2>تمارين مساندة</h2><em>اختياري</em></div>' +
      '<div class="card pad"><p class="small muted" style="margin:0 0 10px">بطن عميق ومؤخرة بيساعدوا العضلة تشتغل في الحركة الحقيقية: البلانك، جسر المؤخرة، والحشرة. كلهم في قسم «البيت».</p>' +
      '<button class="btn btn-soft" data-act="tab" data-tab="gym">افتح تمارين البيت</button></div></div>';
    h += '<div class="stats"><div><b>' + num(st.cur) + '</b><i>يوم متتالي</i></div>' +
      '<div><b>' + num(st.total) + '</b><i>إجمالي الجلسات</i></div>' +
      '<div><b>' + num(st.mins) + '</b><i>دقيقة تمرين</i></div></div>';

    h += '<div class="sec"><div class="sech"><h2>تمرين النهاردة</h2><em>مقترح ليك</em></div>' +
      '<div class="plist">' + pcard(rec) + '</div></div>';

    h += planCard();

    var nextRem = nextReminder();
    h += '<div class="sec"><div class="sech"><h2>التذكير</h2></div>' +
      '<div class="card inforow"><div class="ic"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 4.4a5.4 5.4 0 0 0-5.4 5.4v3l-1.4 2.6h13.6L17.4 12.8v-3A5.4 5.4 0 0 0 12 4.4z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M10 18.2a2 2 0 0 0 4 0" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></div>' +
      '<div class="tx"><h3>' + (DB.settings.remOn ? (nextRem ? 'التذكير الجاي ' + nextRem : 'مفيش تذكير باقي النهاردة') : 'التذكير مقفول') + '</h3>' +
      '<p>' + (DB.settings.remOn ? DB.settings.reminders.map(num).join(' · ') : 'تقدر تشغّله وتحدّد المواعيد') + '</p></div>' +
      '<button class="go" data-act="settings" style="background:none;border:0;cursor:pointer">ظبط</button></div></div>';

    var tip = TIPS[Math.floor(Date.now() / 86400000) % TIPS.length];
    h += '<div class="sec"><div class="sech"><h2>نصيحة النهاردة</h2></div>' +
      '<div class="card inforow"><div class="ic b"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3.6a5.6 5.6 0 0 0-3.2 10.2v2.2h6.4v-2.2A5.6 5.6 0 0 0 12 3.6z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/><path d="M9.8 19h4.4" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg></div>' +
      '<div class="tx"><h3>خد بالك</h3><p>' + esc(tip) + '</p></div></div></div>';

    return h;
  }
  function nextReminder() {
    if (!DB.settings.remOn) return '';
    var now = new Date(), cur = now.getHours() * 60 + now.getMinutes();
    var list = DB.settings.reminders.slice().sort();
    for (var i = 0; i < list.length; i++) {
      var p = list[i].split(':'), m = (+p[0]) * 60 + (+p[1]);
      if (m > cur) return num(list[i]);
    }
    return '';
  }
  function pcard(p) {
    var lv = p.level === 1 ? '' : (p.level === 2 ? ' l2' : ' l3');
    var dur = planLen(p);
    return '<button class="pcard" data-act="openprog" data-p="' + p.id + '">' +
      '<div class="pic' + lv + '">' + num(p.level) + '</div>' +
      '<div class="ptxt"><h3>' + esc(p.name) + '</h3><p>' + esc(p.desc) + '</p>' +
      '<div class="pmeta"><span class="badge gray">' + esc(p.label) + '</span><span>' + num(Math.ceil(dur / 60)) + ' دقايق</span></div></div>' +
      '<div class="parrow"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M14 6l-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></div></button>';
  }

  /* ---------- شاشة التمارين ---------- */
  function viewProgs() {
    var st = stats();
    var h = '<div class="hello"><h1>التمارين</h1><p>٦ برامج من أول مرة لحد التمرين الكامل. ابدأ من الأول وزوّد لما تحس إنك جاهز.</p></div>';
    h += '<div class="sec"><div class="plist">';
    for (var i = 0; i < PROGRAMS.length; i++) h += pcard(PROGRAMS[i]);
    h += '</div></div>';
    h += '<div class="sec"><div class="card pad"><div class="warn">لو أول مرة تتمرّن، ابدأ بـ «البداية» ٣ أيام على الأقل. لو عندك ألم أو عملية حديثة في الحوض، كلّم الدكتور الأول.</div></div></div>';
    return h;
  }

  /* ---------- شاشة التقدّم ---------- */
  function viewProg() {
    var st = stats();
    var h = '<div class="hello"><h1>التقدّم</h1><p>' + (st.total ? 'إجمالي ' + num(st.total) + ' جلسة من أول مرة.' : 'لسه مفيش جلسات — أول جلسة بتبدأ التقدّم.') + '</p></div>';
    h += '<div class="sec"><div class="big3">' +
      '<div><b>' + num(st.cur) + '</b><i>أيام متتالية</i></div>' +
      '<div><b>' + num(st.best) + '</b><i>أطول سلسلة</i></div>' +
      '<div><b>' + num(st.total) + '</b><i>جلسات</i></div></div></div>';

    /* أسبوع */
    var goal = DB.settings.goal || 3, days = [];
    for (var i = 6; i >= 0; i--) {
      var d = addDays(startOfDay(new Date()), -i);
      days.push({ k: dayKey(d), n: st.days[dayKey(d)] || 0, lab: DAYL[(d.getDay() + 1) % 7], today: i === 0 });
    }
    var maxN = goal;
    for (var j = 0; j < days.length; j++) if (days[j].n > maxN) maxN = days[j].n;
    h += '<div class="sec"><div class="sech"><h2>آخر ٧ أيام</h2><em>' + num(days.reduce(function (a, b) { return a + b.n; }, 0)) + ' جلسة</em></div>' +
      '<div class="card pad"><div class="week">';
    for (var k = 0; k < days.length; k++) {
      var pc = days[k].n ? Math.max(12, Math.round(days[k].n / maxN * 78)) : 4;
      h += '<div><div class="wnum">' + (days[k].n ? num(days[k].n) : '') + '</div>' +
        '<div class="bar' + (days[k].n ? ' on' : '') + (days[k].today ? ' today' : '') + '" style="height:' + pc + '%"></div>' +
        '<div class="lb' + (days[k].n ? ' on' : '') + '">' + days[k].lab + '</div></div>';
    }
    h += '</div></div></div>';

    /* خريطة ٨ أسابيع */
    var now = startOfDay(new Date());
    var sat = addDays(now, -((now.getDay() + 1) % 7));
    h += '<div class="sec"><div class="sech"><h2>آخر ٨ أسابيع</h2><em>كل مربع يوم</em></div><div class="card pad"><div class="heatwrap">' +
      '<div class="hlab">' + DAYL.map(function (c) { return '<i>' + c + '</i>'; }).join('') + '</div><div class="heat">';
    for (var w = 7; w >= 0; w--) {
      var ws = addDays(sat, -w * 7);
      h += '<div class="heatcol">';
      for (var dd = 0; dd < 7; dd++) {
        var day = addDays(ws, dd), key = dayKey(day), n = st.days[key] || 0;
        if (day > now) { h += '<div class="heatcell" style="visibility:hidden"></div>'; continue; }
        var cls = n >= 3 ? ' on3' : (n === 2 ? ' on2' : (n === 1 ? ' on1' : ''));
        h += '<div class="heatcell' + cls + '" title="' + key + '"></div>';
      }
      h += '</div>';
    }
    h += '</div></div><div class="legend"><span>أقل</span><i style="background:var(--bg);border:1px solid var(--line)"></i>' +
      '<i style="background:#CFE3DC"></i><i style="background:#8FBFB0"></i><i style="background:var(--brand)"></i><span>أكتر</span></div></div></div>';

    /* الشارات */
    h += '<div class="sec"><div class="sech"><h2>الشارات</h2><em>' + num(ACHIEVEMENTS.filter(function (a) { return a.test(st); }).length) + ' من ' + num(ACHIEVEMENTS.length) + '</em></div><div class="ach">';
    for (var a = 0; a < ACHIEVEMENTS.length; a++) {
      var ok = ACHIEVEMENTS[a].test(st);
      h += '<div class="achcard' + (ok ? '' : ' lock') + '"><div class="achic">' + (ok ? ACHIEVEMENTS[a].ic : '؟') + '</div>' +
        '<div><h4>' + esc(ACHIEVEMENTS[a].name) + '</h4><p>' + esc(ACHIEVEMENTS[a].desc) + '</p></div></div>';
    }
    h += '</div></div>';

    /* الهيستوري */
    h += '<div class="sec"><div class="sech"><h2>آخر الجلسات</h2><em>' + num(st.mins) + ' دقيقة إجمالي</em></div><div class="card pad">';
    if (!DB.sessions.length) {
      h += '<p class="small muted" style="padding:8px 0">لسه مفيش جلسات متسجلة. أول ما تخلص جلسة هتظهر هنا.</p>';
    } else {
      h += '<div class="hlist">';
      var arr = DB.sessions.slice().sort(function (x, y) { return y.t - x.t; }).slice(0, 20);
      for (var s = 0; s < arr.length; s++) {
        var pr = progById(arr[s].p);
        h += '<div class="hrow"><div class="hdot"></div><div class="tx"><h4>' + esc(pr.name) + '</h4><p>' + fmtDate(arr[s].t) + '</p></div>' +
          '<div class="dur">' + fmtDur(arr[s].s || 0) + '</div></div>';
      }
      h += '</div>';
    }
    h += '</div></div>';
    return h;
  }

  /* ---------- شاشة المعلومات ---------- */
  var openAcc = {};
  function viewLearn() {
    var h = '<div class="hello"><h1>معلومات</h1><p>اللي محتاج تعرفه عن العضلة والتمرين، بالعربي وببساطة.</p></div><div class="sec">';
    for (var i = 0; i < ARTICLES.length; i++) {
      var a = ARTICLES[i], on = !!openAcc[i];
      h += '<div class="acc' + (on ? ' open' : '') + '"><button type="button" data-act="acc" data-i="' + i + '">' + esc(a.q) +
        '<span class="pm"><svg viewBox="0 0 24 24" width="17" height="17" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg></span></button>' +
        '<div class="body">' + a.a.map(function (p) { return '<p>' + p + '</p>'; }).join('') + '</div></div>';
    }
    h += '</div><div class="sec"><div class="card pad"><p class="small muted">التطبيق ده للتمرين والمتابعة، ومش بديل عن تشخيص أو علاج. لو عندك ألم أو مشكلة مستمرة، كلّم دكتور.</p></div></div>';
    return h;
  }

  /* ================= قسم تمارين البيت (بدون معدات) ================= */
  function gymDB() {
    if (!DB.gym || typeof DB.gym !== 'object') DB.gym = { week: 1, done: 0, sessions: [] };
    return DB.gym;
  }
  function gymWeek() {
    var w = gymDB().week || 1;
    return HOMEPLAN[Math.max(0, Math.min(HOMEPLAN.length - 1, w - 1))];
  }
  function exById(id) {
    for (var i = 0; i < EX.length; i++) if (EX[i].id === id) return EX[i];
    return null;
  }
  var SESS_NAME = { A: 'دفع وبطن', B: 'رجل ومؤخرة', C: 'جسم كامل' };
  function todaySession() {
    var keys = ['A', 'B', 'C'];
    return keys[(gymDB().done || 0) % 3];
  }
  function exSet(ex, wk) {
    var lv = ex.lv[Math.min(ex.lv.length - 1, wk.lvl || 0)];
    return { name: lv.n, sets: lv.sets, v: lv.v + (wk.add || 0), cue: lv.cue, unit: ex.unit };
  }
  function gymList(key, wk) {
    var ids = (wk.days[key] || []), out = [];
    for (var i = 0; i < ids.length; i++) {
      var ex = exById(ids[i]);
      if (ex) out.push({ ex: ex, pr: exSet(ex, wk) });
    }
    return out;
  }
  function viewGym() {
    var wk = gymWeek(), key = todaySession(), list = gymList(key, wk), g = gymDB();
    var h = '<div class="hello"><h1>تمارين البيت</h1><p>بوزن الجسم، من غير أي معدات. ٣ جلسات في الأسبوع، والمستوى بيزيد كل أسبوعين.</p></div>';
    h += '<div class="sec"><div class="card plan"><div class="ptop"><b>أسبوع ' + num(wk.w) + ' · ' + esc(wk.title) + '</b>' +
      '<span>' + num(wk.per) + ' جلسات</span></div><p class="pwhy">' + esc(wk.note) + '</p>' +
      '<div class="wkbar"><i style="width:' + Math.round(((g.done || 0) % wk.per) / wk.per * 100) + '%"></i></div>' +
      '<small>خلصت ' + num((g.done || 0) % wk.per) + ' من ' + num(wk.per) + ' جلسات الأسبوع ده</small></div></div>';
    h += '<div class="sec"><div class="sech"><h2>جلسة النهاردة</h2><em>' + SESS_NAME[key] + '</em></div>';
    for (var i = 0; i < list.length; i++) {
      var pr = list[i].pr;
      h += '<div class="card ex"><div class="hd"><b>' + esc(list[i].ex.name) + '</b><span>' + esc(pr.name) + '</span></div>' +
        '<div class="meta">' + num(pr.sets) + ' مجموعات · ' + num(pr.v) + (pr.unit === 'sec' ? ' ثانية' : ' تكرار') + '</div>' +
        '<p class="small muted">' + esc(pr.cue) + '</p></div>';
    }
    h += '<button class="btn btn-main" style="margin-top:12px" data-act="gymstart">ابدأ جلسة النهاردة</button></div>';
    h += '<div class="sec"><div class="sech"><h2>كل التمارين</h2><em>' + num(EX.length) + ' تمرين</em></div>';
    for (var j = 0; j < EX.length; j++) {
      var e = EX[j], p2 = exSet(e, wk);
      h += '<div class="card ex"><div class="hd"><b>' + esc(e.name) + '</b><span>' + esc(e.part) + '</span></div>' +
        '<div class="meta">' + esc(p2.name) + ' · ' + num(p2.sets) + ' مجموعات · ' + num(p2.v) + (p2.unit === 'sec' ? ' ثانية' : ' تكرار') + '</div>' +
        '<p class="small muted">' + esc(e.why) + '</p></div>';
    }
    h += '</div>';
    return h;
  }

  /* ---------- جلسة تمارين البيت ---------- */
  var G = null;
  function startGym() {
    var wk = gymWeek(), key = todaySession(), list = gymList(key, wk), plan = [];
    for (var i = 0; i < list.length; i++) {
      var pr = list[i].pr;
      for (var st = 0; st < pr.sets; st++) {
        plan.push({ kind: 'work', ex: list[i].ex, pr: pr, set: st, sets: pr.sets,
          dur: pr.unit === 'sec' ? pr.v : Math.max(20, pr.v * 3), label: 'تمرين' });
        var last = (i === list.length - 1 && st === pr.sets - 1);
        if (!last) plan.push({ kind: 'rest', dur: wk.rest, label: 'راحة', next: (st + 1 < pr.sets) ? list[i].ex : (list[i + 1] ? list[i + 1].ex : null) });
      }
    }
    var t = 0;
    for (var k = 0; k < plan.length; k++) { plan[k].start = t; t += plan[k].dur; }
    G = { plan: plan, total: t, idx: -1, t0: 0, paused: false, pausedTotal: 0, pauseAt: 0, lastSec: -1, raf: 0, done: false };
    var w = $('runWrap');
    w.hidden = false;
    document.body.style.overflow = 'hidden';
    w.innerHTML = gymShell(key);
    G.t0 = performance.now();
    gStep();
    G.raf = requestAnimationFrame(gLoop);
    requestLock();
  }
  function gymShell(key) {
    return '<div class="run-top"><div class="nm">' + SESS_NAME[key] + '</div>' +
      '<button class="x" data-act="gexit" aria-label="خروج"><svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></div>' +
      '<div class="gym-stage" id="gstage"><div class="gname" id="gname">—</div><div class="gcue" id="gcue"></div>' +
      '<div class="gset" id="gset"></div></div>' +
      '<div class="run-clock"><div class="stage-ring" style="position:relative;bottom:auto;left:auto;transform:none">' +
      '<svg viewBox="0 0 160 160" aria-hidden="true"><circle class="rt" cx="80" cy="80" r="70" stroke-width="8"/>' +
      '<circle class="rf" id="gfill" cx="80" cy="80" r="70" stroke-width="8" stroke-dasharray="439.8" stroke-dashoffset="439.8"/></svg>' +
      '<div class="inner"><div class="count" id="gcount">0</div><div class="unit" id="gunit">ثانية</div></div></div></div>' +
      '<div class="run-hint" id="ghint"></div>' +
      '<div class="run-prog" id="gmeta"></div>' +
      '<div class="run-bot"><button data-act="gpause" id="gpause" class="main">إيقاف مؤقت</button><button data-act="gskip">تخطّي</button></div>';
  }
  function gElapsed() {
    if (!G) return 0;
    return (performance.now() - G.t0 - G.pausedTotal) / 1000;
  }
  function gIdxAt(e) {
    for (var i = 0; i < G.plan.length; i++) if (e < G.plan[i].start + G.plan[i].dur) return i;
    return -1;
  }
  function gStep() {
    var e = gElapsed(), i = gIdxAt(e);
    if (i < 0) { gFinish(); return; }
    if (i !== G.idx) { G.idx = i; gOnPhase(i); }
    var ph = G.plan[i], left = Math.max(0, ph.start + ph.dur - e), sec = Math.ceil(left - 0.0001);
    if (sec !== G.lastSec) {
      G.lastSec = sec;
      var c = $('gcount'); if (c) c.textContent = num(sec);
    }
    var frac = ph.dur ? Math.min(1, (e - ph.start) / ph.dur) : 0;
    var f = $('gfill'); if (f) f.setAttribute('stroke-dashoffset', (439.8 * (1 - frac)).toFixed(1));
  }
  function gOnPhase(i) {
    var ph = G.plan[i], nm = $('gname'), cue = $('gcue'), set = $('gset'), hint = $('ghint'), meta = $('gmeta'), fill = $('gfill');
    if (!nm) return;
    if (ph.kind === 'work') {
      nm.textContent = ph.ex.name;
      cue.textContent = ph.pr.cue;
      set.textContent = 'مجموعة ' + num(ph.set + 1) + ' من ' + num(ph.sets);
      hint.textContent = ph.pr.unit === 'sec' ? num(ph.pr.v) + ' ثانية' : num(ph.pr.v) + ' تكرار';
      fill.style.stroke = '#fff';
      say(ph.ex.name);
    } else {
      nm.textContent = 'راحة';
      cue.textContent = ph.next ? 'اللي بعده: ' + ph.next.name : 'آخر مجموعة، خد نفسك';
      set.textContent = '';
      hint.textContent = 'خد نفسك';
      fill.style.stroke = 'rgba(255,255,255,.5)';
      say('سيب وارتاح');
    }
    var doneN = 0, totalN = 0, q;
    for (q = 0; q <= i; q++) if (G.plan[q].kind === 'work') doneN++;
    for (q = 0; q < G.plan.length; q++) if (G.plan[q].kind === 'work') totalN++;
    meta.textContent = 'تمرين ' + num(doneN) + ' من ' + num(totalN);
    buzz(ph.kind === 'work' ? 45 : 22);
  }
  function gLoop() {
    if (!G || G.done) return;
    if (!G.paused) gStep();
    if (G && !G.done) G.raf = requestAnimationFrame(gLoop);
  }
  function gPause() {
    if (!G || G.done) return;
    G.paused = !G.paused;
    var b = $('gpause');
    if (G.paused) { G.pauseAt = performance.now(); if (b) b.textContent = 'كمّل'; }
    else { G.pausedTotal += performance.now() - G.pauseAt; if (b) b.textContent = 'إيقاف مؤقت'; }
  }
  function gSkip() {
    if (!G || G.done) return;
    var e = gElapsed(), i = gIdxAt(e);
    if (i < 0) return;
    var ph = G.plan[i];
    G.t0 -= ((ph.start + ph.dur) - e) * 1000;
    G.lastSec = -1;
    gStep();
  }
  function gFinish() {
    if (!G || G.done) return;
    G.done = true;
    cancelAnimationFrame(G.raf);
    releaseLock();
    var g = gymDB(), wk = gymWeek();
    g.done = (g.done || 0) + 1;
    g.sessions = g.sessions || [];
    g.sessions.push({ t: Date.now(), w: wk.w });
    if (g.sessions.length > 500) g.sessions = g.sessions.slice(-500);
    if ((g.done % wk.per) === 0 && g.week < HOMEPLAN.length) g.week = g.week + 1;
    save();
    shutUp();
    buzz([40, 60, 40, 60, 90]);
    var el = document.createElement('div');
    el.className = 'done-wrap';
    el.innerHTML = '<div class="done-ic"><svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M5 12.8l4.4 4.4L19 7.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
      '<h2>خلصت جلسة البيت</h2><p>' + num(Math.round(G.total / 60)) + ' دقيقة · أسبوع ' + num(gymDB().week) + '</p>' +
      '<div class="big"><button data-act="gclose">تمام</button></div>';
    $('runWrap').appendChild(el);
    say('خلصت. شغل عالي.');
  }
  function gClose() {
    shutUp();
    if (G) { cancelAnimationFrame(G.raf); G.done = true; }
    G = null;
    releaseLock();
    $('runWrap').hidden = true;
    $('runWrap').innerHTML = '';
    document.body.style.overflow = '';
    render(false);
  }

  /* ================= المدرب: الشرح خطوة بخطوة ================= */
  var CO = null, coTimer = 0;
  function openCoach(step) {
    CO = { step: step || 0, rep: null };
    renderCoach();
  }
  function stopCoachDemo() {
    if (coTimer) { clearInterval(coTimer); coTimer = 0; }
    if (CO) CO.rep = null;
    shutUp();
  }
  function renderCoach() {
    stopCoachDemo();
    var steps = window.COACH_STEPS || [];
    var st = steps[CO.step] || steps[0];
    var dots = '';
    for (var i = 0; i < steps.length; i++) dots += '<i class="' + (i <= CO.step ? 'on' : '') + '"></i>';
    var body = '';
    if (st.list) {
      body = '<ul class="clist">' + st.list.map(function (x) { return '<li>' + x + '</li>'; }).join('') + '</ul>';
    } else {
      body = (st.body || []).map(function (p) { return '<p>' + p + '</p>'; }).join('');
    }
    if (st.pics) {
      body += '<div class="copics">' + st.pics.map(function (p) {
        return '<figure class="copic"><img src="' + p.src + '" alt="' + esc(p.t) + '" loading="lazy">' +
          '<figcaption><b>' + esc(p.t) + '</b><span>' + esc(p.d) + '</span></figcaption></figure>';
      }).join('') + '</div>';
    }
    if (st.warn) body += '<div class="warn">' + esc(st.warn) + '</div>';
    if (st.k === 'rep') {
      body += '<div class="corep"><div class="coring">' +
        '<svg viewBox="0 0 120 120" aria-hidden="true"><circle class="cot" cx="60" cy="60" r="52" stroke-width="7"/>' +
        '<circle class="cof" id="cofill" cx="60" cy="60" r="52" stroke-width="7" stroke-dasharray="326.7" stroke-dashoffset="326.7"/></svg>' +
        '<div class="cin"><b id="cocount">٣</b><span id="colab">استعد</span></div></div>' +
        '<div class="cobr" id="cobr">خد نفس من أنفك وسيبه من بقك</div></div>';
    }
    if (st.k === 'help' && st.branches) {
      body += '<div class="cobr2">';
      for (var b = 0; b < st.branches.length; b++) {
        body += '<button class="cobtn" data-act="cobranch" data-i="' + b + '">' + esc(st.branches[b].q) + '</button>';
      }
      body += '</div><div id="coanswer"></div>';
    }
    var nav = '<div class="conav">' +
      (CO.step > 0 ? '<button class="btn btn-ghost" data-act="coback">رجوع</button>' : '') +
      (CO.step < steps.length - 1 ? '<button class="btn btn-main" data-act="conext">اللي بعده</button>'
        : '<button class="btn btn-main" data-close="1">خلصت، يلا نتمرّن</button>') + '</div>';
    openSheet('<div class="coh"><div class="codots">' + dots + '</div><h2>' + esc(st.t) + '</h2>' + body + '</div>' + nav);
    if (st.k === 'rep') startRepDemo();
  }
  function startRepDemo() {
    var seq = [], i;
    for (i = 0; i < 3; i++) { seq.push({ k: 'hold', d: 5 }); seq.push({ k: 'rest', d: 5 }); }
    var idx = 0, left = 3, started = false;
    var lab = $('colab'), cnt = $('cocount'), br = $('cobr'), fill = $('cofill');
    if (!cnt) return;
    cnt.textContent = num(3);
    coTimer = setInterval(function () {
      if (!CO) return;
      if (!started) {
        left--;
        if (left <= 0) { started = true; idx = 0; left = seq[0].d; applyPhase(0); }
        else { if (cnt) cnt.textContent = num(left); }
        return;
      }
      left--;
      var ph = seq[idx];
      if (left <= 0) {
        idx++;
        if (idx >= seq.length) {
          clearInterval(coTimer); coTimer = 0;
          if (lab) lab.textContent = 'خلصت';
          if (cnt) cnt.textContent = '✓';
          if (br) br.textContent = 'دي كانت ٣ تكرارات. كرّرها ١٠ مرات في الجلسة.';
          say('خلصت. شغل عالي.');
          return;
        }
        left = seq[idx].d;
        applyPhase(idx);
      } else {
        if (cnt) cnt.textContent = num(left);
        if (ph.k === 'hold' && left <= 5) say(VOICE && VOICE.count ? VOICE.count[left] : '');
      }
      if (fill) {
        var frac = 1 - (left / ph.d);
        fill.setAttribute('stroke-dashoffset', (326.7 * (1 - frac)).toFixed(1));
      }
    }, 1000);
    function applyPhase(k) {
      var p = seq[k];
      if (p.k === 'hold') {
        if (lab) lab.textContent = 'اشدّ';
        if (cnt) cnt.textContent = num(p.d);
        if (br) br.textContent = 'اسحب لفوق وجوه، والنفس عادي — متحبسش';
        if (fill) fill.style.stroke = '#fff';
        say(VOICE && VOICE.hold ? VOICE.hold : 'اشدّ');
        buzz(50);
      } else {
        if (lab) lab.textContent = 'سيب';
        if (cnt) cnt.textContent = num(p.d);
        if (br) br.textContent = 'سيبها ترجع لطبيعي بالكامل — الإرخاء ده نص التمرين';
        if (fill) fill.style.stroke = 'rgba(255,255,255,.45)';
        say(VOICE && VOICE.rest ? VOICE.rest : 'سيب');
        buzz(20);
      }
    }
  }

  /* ---------- راوتر ---------- */
  var tab = 'home';
  function render(keepScroll) {
    var v = $('view');
    var y = window.scrollY;
    if (tab === 'home') v.innerHTML = viewHome();
    else if (tab === 'progs') v.innerHTML = viewProgs();
    else if (tab === 'prog') v.innerHTML = viewProg();
    else if (tab === 'gym') v.innerHTML = viewGym();
    else v.innerHTML = viewLearn();
    var btns = document.querySelectorAll('#nav button');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-tab') === tab);
    if (keepScroll) window.scrollTo(0, y); else window.scrollTo(0, 0);
  }
  function go(t) { tab = t; render(false); }

  /* ---------- ورقة التمرين ---------- */
  function openProg(id) {
    var p = progById(id), dur = planLen(p), i;
    var rows = '';
    for (i = 0; i < p.blocks.length; i++) {
      var b = p.blocks[i];
      var holdTxt = b.holds ? b.holds.map(num).join(' · ') : num(b.hold);
      rows += '<div class="field"><div class="lab">' + esc(b.name || 'مجموعة') +
        '<small>' + num(b.reps) + ' تكرار · شدّ ' + holdTxt + ' ثانية · راحة ' + num(b.rest) + ' ثانية</small></div></div>';
    }
    var html = '<h2>' + esc(p.name) + '</h2><div class="sub">' + esc(p.desc) + '</div>' +
      (p.pos ? '<div class="posrow"><span class="pospill2">الوضع: ' + esc(p.pos) + '</span></div>' : '') +
      '<div class="card pad" style="margin-bottom:12px"><div class="row2" style="text-align:center">' +
      '<div><b style="font-size:17px">' + fmtDur(dur) + '</b><div class="small muted">دقيقة : ثانية</div></div>' +
      '<div><b style="font-size:17px">' + esc(p.label) + '</b><div class="small muted">المستوى</div></div></div></div>' +
      rows +
      '<div class="warn">' + esc(p.tip) + '</div>' +
      '<button class="btn btn-soft" style="margin-top:14px" data-act="openfig">شوف الحركة الأول</button>' +
      '<button class="btn btn-main" style="margin-top:8px" data-act="start" data-p="' + p.id + '">ابدأ الجلسة</button>' +
      '<button class="btn btn-ghost" style="margin-top:8px" data-close="1">إلغاء</button>';
    openSheet(html);
  }

  /* ---------- الإعدادات ---------- */
  function openSettings() {
    var s = DB.settings;
    var rems = '';
    for (var i = 0; i < 3; i++) {
      var parts = (s.reminders[i] || '08:00').split(':'), hh = +parts[0] || 0, mm = +parts[1] || 0;
      var ho = '', mo = '';
      for (var h = 0; h < 24; h++) ho += '<option value="' + h + '"' + (h === hh ? ' selected' : '') + '>' + num(pad2(h)) + '</option>';
      for (var m = 0; m < 60; m += 5) mo += '<option value="' + m + '"' + (m === mm ? ' selected' : '') + '>' + num(pad2(m)) + '</option>';
      rems += '<div class="field"><div class="lab">التذكير ' + num(i + 1) + '</div>' +
        '<div class="tsel"><select data-remh="' + i + '" aria-label="الساعة">' + ho + '</select>' +
        '<span>:</span><select data-remm="' + i + '" aria-label="الدقيقة">' + mo + '</select></div></div>';
    }
    var html = '<h2>الإعدادات</h2><div class="sub">كل حاجة بتتظبط على جهازك وبس.</div>' +
      '<div class="field"><div class="lab">التذكير اليومي<small>إشعار في المواعيد اللي تحت</small></div>' +
      '<button class="sw' + (s.remOn ? ' on' : '') + '" data-act="tog" data-k="remOn" aria-label="التذكير"></button></div>' +
      rems +
      '<div class="field"><div class="lab">الصوت<small>تنبيه بسيط مع كل مرحلة</small></div>' +
      '<button class="sw' + (s.sound ? ' on' : '') + '" data-act="tog" data-k="sound" aria-label="الصوت"></button></div>' +
      '<div class="field"><div class="lab">المدرب الصوتي<small>بيعدّ معاك بالمصري في كل ثانية</small></div>' +
      '<button class="sw' + (s.voice ? ' on' : '') + '" data-act="tog" data-k="voice" aria-label="المدرب الصوتي"></button></div>' +
      '<div class="field"><div class="lab">الاهتزاز</div>' +
      '<button class="sw' + (s.vib ? ' on' : '') + '" data-act="tog" data-k="vib" aria-label="الاهتزاز"></button></div>' +
      '<div class="field"><div class="lab">هدف اليوم<small>عدد الجلسات</small></div>' +
      '<div class="seg" data-seg="goal">' +
      [1, 2, 3].map(function (n) { return '<button data-v="' + n + '" class="' + (s.goal === n ? 'on' : '') + '">' + num(n) + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="field"><div class="lab">حجم الخط</div><div class="seg" data-seg="font">' +
      [['f1', 'صغير'], ['f2', 'وسط'], ['f3', 'كبير']].map(function (f) { return '<button data-v="' + f[0] + '" class="' + (s.font === f[0] ? 'on' : '') + '">' + f[1] + '</button>'; }).join('') +
      '</div></div>' +
      '<div class="field"><div class="lab">الوضع الليلي</div>' +
      '<button class="sw' + (s.night ? ' on' : '') + '" data-act="tog" data-k="night" aria-label="الوضع الليلي"></button></div>' +
      '<div class="field"><div class="lab">نسخة التطبيق<small id="verLine">' + esc(appVerText()) + '</small></div>' +
      '<button class="btn btn-ghost" style="width:auto;padding:8px 12px;font-size:12px" data-act="checkupd">تحقّق</button></div>' +
      '<button class="btn btn-danger" style="margin-top:14px" data-act="reset">امسح بياناتي</button>' +
      '<button class="btn btn-ghost" style="margin-top:8px" data-close="1">تمام</button>';
    openSheet(html);
  }

  function appVerText() {
    if (window.APP_VERSION) return 'الإصدار ' + num(window.APP_VERSION) + (window.APP_VCODE ? ' · كود ' + num(window.APP_VCODE) : '');
    return 'نسخة الويب';
  }

  /* ---------- محرّك الجلسة ---------- */
  var R = null;

  function buildPlan(p) {
    var plan = [];
    plan.push({ kind: 'prep', dur: 6, label: 'استعد', hint: 'اقعد مرتاح وخد نفس هادي', block: -1, rep: 0, reps: 0, blocks: p.blocks.length });
    for (var bi = 0; bi < p.blocks.length; bi++) {
      if (bi > 0) plan.push({ kind: 'gap', dur: p.gap || 20, label: 'راحة بين المجموعات', hint: 'سيب العضلة ترتاح خالص', block: bi, rep: 0, reps: 0, blocks: p.blocks.length });
      var b = p.blocks[bi];
      for (var r = 0; r < b.reps; r++) {
        var hold = b.holds ? b.holds[Math.min(r, b.holds.length - 1)] : b.hold;
        plan.push({ kind: 'hold', dur: hold, label: 'اشدّ', hint: 'شدّ العضلة لفوق — من غير ما تحبس نفسك', block: bi, rep: r, reps: b.reps, blocks: p.blocks.length, bname: b.name });
        plan.push({ kind: 'rest', dur: b.rest, label: 'ارتخي', hint: 'سيب العضلة ترجع لطبيعي بالكامل', block: bi, rep: r, reps: b.reps, blocks: p.blocks.length, bname: b.name });
      }
    }
    var t = 0;
    for (var i = 0; i < plan.length; i++) { plan[i].start = t; t += plan[i].dur; }
    return { plan: plan, total: t };
  }

  function startSession(id) {
    closeSheet();
    var p = progById(id);
    var built = buildPlan(p);
    R = {
      p: p, plan: built.plan, total: built.total, idx: -1,
      t0: 0, offset: 0, paused: false, pausedTotal: 0, pauseAt: 0,
      raf: 0, lastSec: -1, done: false, started: false, lock: null
    };
    var w = $('runWrap');
    w.hidden = false;
    document.body.style.overflow = 'hidden';
    w.innerHTML = runnerShell(p);
    showReady();
    requestLock();
  }

  function runnerShell(p) {
    var FC = (window.COACH && COACH.angles && COACH.angles.front) || { mk: [[41.5, 72], [58.5, 72], [50, 73.5]], link: 'M41.5,72 L50,73.5 L58.5,72' };
    var ring = '<svg viewBox="0 0 160 160" aria-hidden="true">' +
      '<circle class="rt" cx="80" cy="80" r="70" stroke-width="8"/>' +
      '<circle class="rf" id="rfill" cx="80" cy="80" r="70" stroke-width="8" stroke-dasharray="439.8" stroke-dashoffset="439.8"/>' +
      '</svg>';
    return '<div class="run-top"><div class="nm">' + esc(p.name) + '</div>' +
      '<button class="x" data-act="exitrun" aria-label="خروج">' +
      '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></button></div>' +
      '<div class="run-stage photo" id="rstage">' +
      '<video class="pimg pvid" id="pvid" muted playsinline loop preload="auto" poster="' + (COACH.angles.front.poster || '') + '">' +
      '<source src="' + COACH.angles.front.src + '" type="video/mp4"></video>' +
      '<img class="pimg pstill" id="pstill" src="img/coach-side.jpg" alt="" hidden>' +
      '<div class="pgrade"></div>' +
      '<svg class="plinks" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">' +
      '<path id="plink" d="' + FC.link + '" fill="none" stroke="#F0A24B" stroke-width="0.5" stroke-dasharray="1.5 1.6" stroke-linecap="round"/>' +
      '</svg>' +
      '<div class="pmk" id="pmkL" style="left:' + FC.mk[0][0] + '%;top:' + FC.mk[0][1] + '%"></div>' +
      '<div class="pmk" id="pmkR" style="left:' + FC.mk[1][0] + '%;top:' + FC.mk[1][1] + '%"></div>' +
      '<div class="pmk main" id="pmkmain" style="left:' + FC.mk[2][0] + '%;top:' + FC.mk[2][1] + '%"></div>' +
      '<div class="stage-top"><b id="rphase">استعد</b><i class="pospill" id="rpos">' + esc(p.pos || '') + '</i></div>' +
      '<div class="angletools"><button data-act="angle" data-a="front" class="on">قدام</button>' +
      '<button data-act="angle" data-a="side">من الجنب</button></div>' +
      '<div class="figcap" id="figcap"><i></i><span>العضلة مرتخية</span></div>' +
      '</div>' +
      '<div class="run-clock"><div class="stage-ring" style="position:relative;bottom:auto;left:auto;transform:none">' +
      ring + '<div class="inner"><div class="count" id="rcount">٦</div><div class="unit" id="runit">ثانية</div></div></div></div>' +
      '<div class="run-hint" id="rhint"></div>' +
      '<div class="run-prog" id="rmeta"></div>' +
      '<div class="run-dots" id="rdots"></div>' +
      '<div class="run-bot"><button data-act="pause" id="rpause" class="main">إيقاف مؤقت</button>' +
      '<button data-act="skip">تخطّي</button></div>';
  }

  var ANGLE = (window.COACH && COACH.angles) || {};
  function setAngle(a) {
    var cfg = ANGLE[a] || ANGLE.front;
    var vid = $('pvid'), still = $('pstill'), st = $('rstage');
    if (vid && still) {
      var isVid = cfg.kind === 'video';
      vid.hidden = !isVid;
      still.hidden = isVid;
      if (isVid) {
        vid.style.objectPosition = cfg.pos;
        if (st) st.style.setProperty('--org', cfg.origin || '50% 84%');
        playVid();
      } else {
        still.src = cfg.src;
        still.style.objectPosition = cfg.pos;
        if (st) st.style.setProperty('--org', cfg.origin || '50% 50%');
        pauseVid();
      }
    }
    var L = $('pmkL'), Rr = $('pmkR'), M = $('pmkmain'), ln = $('plink');
    if (L) { L.style.left = cfg.mk[0][0] + '%'; L.style.top = cfg.mk[0][1] + '%'; }
    if (Rr) { Rr.style.left = cfg.mk[1][0] + '%'; Rr.style.top = cfg.mk[1][1] + '%'; }
    if (M) { M.style.left = cfg.mk[2][0] + '%'; M.style.top = cfg.mk[2][1] + '%'; }
    if (ln) ln.setAttribute('d', cfg.link);
    var btns = document.querySelectorAll('[data-act="angle"]');
    for (var i = 0; i < btns.length; i++) btns[i].classList.toggle('on', btns[i].getAttribute('data-a') === a);
  }

  /* ===== حركة المدرب: الفيديو بيتنفّس، وبيتشدّ مع مرحلة الشدّ ===== */
  function playVid() {
    var v = $('pvid');
    if (!v) return;
    var pr = v.play();
    if (pr && pr.catch) pr.catch(function () { });
  }
  function pauseVid() {
    var v = $('pvid');
    if (v && !v.paused) { try { v.pause(); } catch (e) { } }
  }
  function coachMotion(kind) {
    var v = $('pvid'), st = $('rstage');
    if (!st) return;
    var r = (window.COACH && COACH.rate) || { ready: 0.45, hold: 1.1, rest: 0.55 };
    st.classList.toggle('tension', kind === 'hold');
    if (v && !v.hidden) {
      try { v.playbackRate = kind === 'hold' ? r.hold : (kind === 'rest' ? r.rest : r.ready); } catch (e) { }
      if (R && R.paused) pauseVid(); else playVid();
    }
  }
  function coachStop() {
    var st = $('rstage');
    if (st) st.classList.remove('tension');
    pauseVid();
  }

  function showReady() {
    var p = R.p;
    var steps = READY_STEPS.map(function (s) { return '<li>' + esc(s) + '</li>'; }).join('');
    var el = document.createElement('div');
    el.className = 'ready';
    el.id = 'readyBox';
    el.innerHTML = '<h2>' + esc(p.name) + '</h2><p>' + fmtDur(R.total) + ' · ' + num(p.blocks.length) + ' مجموعات</p>' +
      '<div class="steps"><b>قبل ما تبدأ</b><ol>' + steps + '</ol></div>' +
      '<div class="big"><button data-act="begin">يلا نبدأ</button></div>';
    $('runWrap').appendChild(el);
  }

  function beginRun() {
    var b = $('readyBox');
    if (b) b.parentNode.removeChild(b);
    R.started = true;
    say(window.VOICE ? VOICE.ready : '');
    R.t0 = performance.now();
    R.lastSec = -1;
    step();
    R.raf = requestAnimationFrame(loop);
  }

  function elapsed() {
    if (!R) return 0;
    var e = (performance.now() - R.t0 - R.pausedTotal) / 1000 + R.offset;
    return e;
  }

  function idxAt(e) {
    for (var i = 0; i < R.plan.length; i++) {
      if (e < R.plan[i].start + R.plan[i].dur) return i;
    }
    return -1;
  }

  function step() {
    var e = elapsed();
    var i = idxAt(e);
    if (i < 0) { finish(); return; }
    if (i !== R.idx) { R.idx = i; onPhase(i); }
    paintPhase(i, e);
  }

  function onPhase(i) {
    var ph = R.plan[i];
    var el = $('rphase'), hint = $('rhint'), meta = $('rmeta'), fill = $('rfill');
    if (!el) return;
    el.textContent = ph.label;
    hint.textContent = (ph.hint || '') + (ph.kind === 'hold' && R.p.pos ? ' · ' + R.p.pos : '');
    fill.style.stroke = ph.kind === 'hold' ? '#fff' : (ph.kind === 'rest' ? 'rgba(255,255,255,.5)' : '#F0D9A8');
    var parts = [];
    if (ph.block >= 0) parts.push('مجموعة ' + num(ph.block + 1) + ' من ' + num(ph.blocks));
    if (ph.reps) parts.push('تكرار ' + num(ph.rep + 1) + ' من ' + num(ph.reps));
    meta.textContent = parts.join(' · ');
    /* النقط */
    var dots = '';
    for (var d = 0; d < R.p.blocks.length; d++) {
      dots += '<i class="' + (ph.block > d ? 'done' : (ph.block === d ? 'now' : '')) + '"></i>';
    }
    var dd = $('rdots'); if (dd) dd.innerHTML = dots;
    var mk = $('pmkmain');
    if (mk) mk.classList.toggle('on', ph.kind === 'hold');
    coachMotion(ph.kind);
    var cap = $('figcap');
    if (cap) {
      var isHold = ph.kind === 'hold';
      cap.classList.toggle('on', isHold);
      var sp = cap.querySelector('span');
      if (sp) sp.textContent = isHold ? 'العضلة مشدودة' : 'العضلة مرتخية';
    }
    if (ph.kind === 'hold') { buzz(55); beep(660, 0.1, 0.08); say(window.VOICE ? VOICE.hold : ''); }
    else if (ph.kind === 'rest') { buzz(25); beep(430, 0.09, 0.055); say(window.VOICE ? VOICE.rest : ''); }
    else { buzz(20); beep(520, 0.1, 0.05); }
  }

  function paintPhase(i, e) {
    var ph = R.plan[i];
    var left = Math.max(0, ph.start + ph.dur - e);
    var sec = Math.ceil(left - 0.0001);
    if (sec !== R.lastSec) {
      R.lastSec = sec;
      var c = $('rcount');
      if (c) c.textContent = num(sec);
      if (ph.kind === 'hold' && sec >= 1 && sec <= 10 && window.VOICE) say(VOICE.count[sec]);
    }
    var frac = ph.dur ? Math.min(1, (e - ph.start) / ph.dur) : 0;
    var f = $('rfill');
    if (f) f.setAttribute('stroke-dashoffset', (439.8 * (1 - frac)).toFixed(1));
  }

  function loop() {
    if (!R || R.done) return;
    if (!R.paused) step();
    if (R && !R.done) R.raf = requestAnimationFrame(loop);
  }

  function togglePause() {
    if (!R || !R.started || R.done) return;
    R.paused = !R.paused;
    var b = $('rpause');
    if (R.paused) {
      R.pauseAt = performance.now();
      if (b) b.textContent = 'كمّل';
      pauseVid();
      buzz(15);
    } else {
      R.pausedTotal += performance.now() - R.pauseAt;
      if (b) b.textContent = 'إيقاف مؤقت';
      playVid();
    }
  }

  function skip() {
    if (!R || !R.started || R.done) return;
    var e = elapsed(), i = idxAt(e);
    if (i < 0) return;
    R.offset += (R.plan[i].start + R.plan[i].dur) - e;
    R.lastSec = -1;
    step();
  }

  function finish() {
    if (!R || R.done) return;
    R.done = true;
    coachStop();
    cancelAnimationFrame(R.raf);
    releaseLock();
    var p = R.p, secs = Math.round(R.total);
    DB.sessions.push({ t: Date.now(), p: p.id, s: secs });
    if (DB.sessions.length > 800) DB.sessions = DB.sessions.slice(-800);
    save();
    buzz([40, 60, 40, 60, 90]);
    beep(880, 0.16, 0.08);
    setTimeout(function () { beep(1100, 0.2, 0.07); }, 170);
    var st = stats(), doneToday = st.days[today()] || 0;
    var newly = [];
    for (var i = 0; i < ACHIEVEMENTS.length; i++) {
      if (ACHIEVEMENTS[i].test(st) && !DB['ach_' + ACHIEVEMENTS[i].id]) {
        DB['ach_' + ACHIEVEMENTS[i].id] = 1;
        newly.push(ACHIEVEMENTS[i].name);
      }
    }
    save();
    var el = document.createElement('div');
    el.className = 'done-wrap';
    el.id = 'doneBox';
    el.innerHTML = '<div class="done-ic"><svg viewBox="0 0 24 24" width="34" height="34" aria-hidden="true"><path d="M5 12.8l4.4 4.4L19 7.6" fill="none" stroke="#fff" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/></svg></div>' +
      '<h2>خلصت الجلسة</h2>' +
      '<p>' + esc(p.name) + ' · ' + fmtDurWords(secs) + '</p>' +
      '<div class="done-stats"><div><b>' + num(doneToday) + '</b><i>جلسات النهاردة</i></div>' +
      '<div><b>' + num(st.cur) + '</b><i>يوم متتالي</i></div>' +
      '<div><b>' + num(st.total) + '</b><i>إجمالي</i></div></div>' +
      (newly.length ? '<p style="margin-top:14px">شارة جديدة: ' + esc(newly.join(' · ')) + '</p>' : '') +
      '<div class="acts"><button class="main" data-act="closerun">تمام</button>' +
      '<button data-act="start" data-p="' + p.id + '">جلسة تانية</button></div>';
    $('runWrap').appendChild(el);
  }

  function closeRun() {
    shutUp();
    coachStop();
    if (R) { cancelAnimationFrame(R.raf); R.done = true; }
    releaseLock();
    $('runWrap').hidden = true;
    $('runWrap').innerHTML = '';
    document.body.style.overflow = '';
    R = null;
    render(false);
  }

  function requestLock() {
    try { if (window.ANDROID && ANDROID.keepAwake) ANDROID.keepAwake(true); } catch (e) { }
    try {
      if ('wakeLock' in navigator && navigator.wakeLock.request) {
        navigator.wakeLock.request('screen').then(function (l) { if (R) R.lock = l; }).catch(function () { });
      }
    } catch (e) { }
  }
  function releaseLock() {
    try { if (R && R.lock && R.lock.release) R.lock.release(); } catch (e) { }
    try { if (window.ANDROID && ANDROID.keepAwake) ANDROID.keepAwake(false); } catch (e) { }
  }

  /* ---------- شاشة الحركة ---------- */
  var sheetTimer = 0;
  function openMove() {
    var C = (window.COACH && COACH.angles && COACH.angles.front) || {};
    openSheet('<h2>شوف الحركة</h2><div class="sub">المدرب بيتنفّس وبيشدّ مع نفس إيقاع الجلسة: شدّة قصيرة، وبعدها إرخاء كامل.</div>' +
      '<div class="moviewrap"><video id="mvid" src="' + (C.src || '') + '" poster="' + (C.poster || '') + '" muted playsinline loop autoplay></video>' +
      '<div class="figcap on" id="figcap2"><i></i><span>العضلة مشدودة</span></div></div>' +
      '<p class="small muted">بص على وسط الجسم: مفيش حركة في البطن أو المؤخرة. الشدّة من جوه، والإرخاء كامل بين كل تكرار.</p>' +
      '<button class="btn btn-main" style="margin-top:12px" data-close="1">تمام</button>');
    var v = document.getElementById('mvid');
    var hold = true;
    sheetTimer = setInterval(function () {
      hold = !hold;
      if (v) { try { v.playbackRate = hold ? 1.15 : 0.55; } catch (e) { } }
      var cap = document.getElementById('figcap2');
      if (cap) {
        cap.classList.toggle('on', hold);
        var sp = cap.querySelector('span');
        if (sp) sp.textContent = hold ? 'العضلة مشدودة' : 'العضلة مرتخية';
      }
    }, 4000);
  }

  /* ---------- التحديث ---------- */
  var upd = { remote: null, busy: false };
  function checkUpdate(manual) {
    var url = 'version.json?t=' + Date.now();
    fetch(url, { cache: 'no-store' }).then(function (r) { return r.json(); }).then(function (j) {
      upd.remote = j;
      var cur = window.APP_VCODE || 0;
      if (native() && j.versionCode && j.versionCode > cur) {
        showUpdBanner(j);
        if (manual) toast('فيه نسخة جديدة: ' + num(j.version));
      } else if (manual) {
        toast(native() ? 'التطبيق محدّث' : 'نسخة الويب بتتحدّث لوحدها');
      }
    }).catch(function () { if (manual) toast('مفيش نت'); });
  }
  function showUpdBanner(j) {
    if ($('updbar')) return;
    var box = document.createElement('div');
    box.id = 'updbar';
    box.className = 'updbar';
    box.innerHTML = '<div class="tx">فيه نسخة جديدة (' + num(j.version) + ') — نزّلها وثبّتها من هنا.</div>' +
      '<button data-act="doUpd">تحديث</button>';
    var v = $('view');
    if (v) v.insertBefore(box, v.firstChild.nextSibling);
  }
  function doUpdate() {
    if (!upd.remote || !native() || upd.busy) return;
    var j = upd.remote;
    upd.busy = true;
    var btn = document.querySelector('[data-act=doUpd]');
    if (btn) btn.textContent = 'بينزّل…';
    try { ANDROID.startDownload(j.apk); } catch (e) { upd.busy = false; toast('مش قادر أبدأ التنزيل'); return; }
    var iv = setInterval(function () {
      var p = 0;
      try { p = +ANDROID.downloadProgress() || 0; } catch (e) { p = 0; }
      var b = document.querySelector('[data-act=doUpd]');
      if (b) b.textContent = p > 0 ? num(p) + '٪' : 'بينزّل…';
      if (p >= 100) {
        clearInterval(iv);
        upd.busy = false;
        try { ANDROID.installDownloaded(); } catch (e) { }
        if (b) b.textContent = 'ثبّت';
      }
    }, 800);
    setTimeout(function () { clearInterval(iv); upd.busy = false; }, 180000);
  }

  /* ---------- أحداث ---------- */
  document.addEventListener('click', function (ev) {
    var t = ev.target.closest ? ev.target.closest('[data-act],[data-close],[data-tab],[data-v]') : null;
    if (!t) return;

    if (t.hasAttribute('data-close')) { closeSheet(); return; }

    if (t.hasAttribute('data-v') && t.parentNode.hasAttribute('data-seg')) {
      var seg = t.parentNode.getAttribute('data-seg'), v = t.getAttribute('data-v');
      var kids = t.parentNode.querySelectorAll('button');
      for (var i = 0; i < kids.length; i++) kids[i].classList.remove('on');
      t.classList.add('on');
      if (seg === 'goal') DB.settings.goal = +v; else DB.settings.font = v;
      save(); applyTheme();
      return;
    }

    if (t.hasAttribute('data-tab')) {
      var tb = t.getAttribute('data-tab');
      if (tb) { closeSheet(); go(tb); }
      return;
    }

    var act = t.getAttribute('data-act');
    if (!act) return;

    if (act === 'start') { startSession(t.getAttribute('data-p')); }
    else if (act === 'openprog') { openProg(t.getAttribute('data-p')); }
    else if (act === 'settings') { openSettings(); }
    else if (act === 'tab') { closeSheet(); go(t.getAttribute('data-tab')); }
    else if (act === 'acc') {
      var idx = +t.getAttribute('data-i');
      openAcc[idx] = !openAcc[idx];
      render(true);
    }
    else if (act === 'tog') {
      var k = t.getAttribute('data-k');
      DB.settings[k] = !DB.settings[k];
      t.classList.toggle('on', !!DB.settings[k]);
      save(); applyTheme();
      if (k === 'remOn') syncReminders();
    }
    else if (act === 'reset') {
      openSheet('<h2>امسح بياناتي؟</h2><div class="sub">هيتمسح كل الهيستوري والسلسلة والشارات من الجهاز. مفيش رجوع بعد كده.</div>' +
        '<button class="btn btn-danger" data-act="reset2">أيوه، امسح</button>' +
        '<button class="btn btn-ghost" style="margin-top:8px" data-close="1">لا، خلاص</button>');
    }
    else if (act === 'reset2') {
      DB = JSON.parse(JSON.stringify(DEFAULTS));
      save(); applyTheme(); syncReminders(); closeSheet(); render(false);
      toast('اتمسحت البيانات');
    }
    else if (act === 'checkupd') { checkUpdate(true); }
    else if (act === 'doUpd') { doUpdate(); }
    else if (act === 'openplan') { openPlan(); }
    else if (act === 'coach') { openCoach(0); }
    else if (act === 'conext') { CO.step++; renderCoach(); }
    else if (act === 'coback') { CO.step = Math.max(0, CO.step - 1); renderCoach(); }
    else if (act === 'cobranch') {
      var bi = +t.getAttribute('data-i'), stc = COACH_STEPS[CO.step], brn = stc.branches[bi];
      var box = document.getElementById('coanswer');
      if (box) box.innerHTML = '<div class="coans">' + brn.a.map(function (p) { return '<p>' + p + '</p>'; }).join('') + '</div>';
      var bs = document.querySelectorAll('.cobtn');
      for (var z = 0; z < bs.length; z++) bs[z].classList.toggle('on', z === bi);
    }
    else if (act === 'gymstart') { startGym(); }
    else if (act === 'gpause') { gPause(); }
    else if (act === 'gskip') { gSkip(); }
    else if (act === 'gclose') { gClose(); }
    else if (act === 'gexit') {
      openSheet('<h2>تسيب الجلسة؟</h2><div class="sub">الجلسة مش هتتحسب لو خرجت دلوقتي.</div>' +
        '<button class="btn btn-danger" data-act="gexit2">اخرج</button><button class="btn btn-ghost" data-close="1">كمّل تمرين</button>');
    }
    else if (act === 'gexit2') { closeSheet(); gClose(); }
    else if (act === 'openfig') { openMove(); }
    else if (act === 'angle') {
      setAngle(t.getAttribute('data-a'));
    }
    else if (act === 'begin') { beginRun(); }
    else if (act === 'pause') { togglePause(); }
    else if (act === 'skip') { skip(); }
    else if (act === 'exitrun') {
      if (R && R.started && !R.done) {
        openSheet('<h2>تسيب الجلسة؟</h2><div class="sub">الجلسة مش هتتحسب لو خرجت دلوقتي.</div>' +
          '<button class="btn btn-danger" data-act="exitrun2">اخرج</button>' +
          '<button class="btn btn-ghost" style="margin-top:8px" data-close="1">كمّل</button>');
      } else closeRun();
    }
    else if (act === 'exitrun2') { closeSheet(); closeRun(); }
    else if (act === 'closerun') { closeRun(); }
  });

  document.addEventListener('change', function (ev) {
    var t = ev.target;
    if (!t || !t.hasAttribute) return;
    var i = -1, sel = null;
    if (t.hasAttribute('data-remh')) { i = +t.getAttribute('data-remh'); sel = t; }
    else if (t.hasAttribute('data-remm')) { i = +t.getAttribute('data-remm'); sel = t; }
    if (i < 0) return;
    var box = sel.parentNode;
    var h = +box.querySelector('[data-remh]').value, m = +box.querySelector('[data-remm]').value;
    DB.settings.reminders[i] = pad2(h) + ':' + pad2(m);
    save();
    syncReminders();
  });

  $('nightBtn').addEventListener('click', function () {
    DB.settings.night = !DB.settings.night;
    save(); applyTheme();
  });
  $('setBtn').addEventListener('click', function () { openSettings(); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { if (!$('sheetWrap').hidden) closeSheet(); }
  });
  document.addEventListener('visibilitychange', function () {
    if (document.hidden && R && R.started && !R.paused && !R.done) togglePause();
  });

  /* ---------- تشغيل ---------- */
  applyTheme();
  render(false);
  syncReminders();
  setTimeout(function () { checkUpdate(false); }, 1200);
  if (!DB.seen) {
    DB.seen = true; save();
    setTimeout(function () {
      openCoach(0);
    }, 500);
  }
})();
