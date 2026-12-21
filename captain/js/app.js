/* كابتن — منطق التطبيق */
(function () {
  'use strict';
  var app = document.getElementById('app');
  var navEl = document.getElementById('nav');
  var sheet = document.getElementById('sheet');
  var sheetBody = document.getElementById('sheetBody');
  var VERSION = '1.0';
  var live = [];          // رسومات شغالة
  var audioCtx = null;

  /* ---------- تخزين ---------- */
  var DEF = {
    profile: { name: '', age: 25, weight: 75, height: 175, goal: 'fit', focus: 'full', lvl: 1, place: 'home', days: 3, len: 'week' },
    settings: { theme: 'night', accent: 'lime', font: 'cairo', size: 1 },
    plan: null, done: {}, kegel: { level: 0, sessions: 0 }, firstRun: true
  };
  var S = load();
  function load() {
    try { var raw = localStorage.getItem('captain'); if (!raw) return JSON.parse(JSON.stringify(DEF));
      var o = JSON.parse(raw); for (var k in DEF) if (!(k in o)) o[k] = DEF[k];
      for (var k2 in DEF.profile) if (!(k2 in o.profile)) o.profile[k2] = DEF.profile[k2];
      return o; } catch (e) { return JSON.parse(JSON.stringify(DEF)); }
  }
  function save() { try { localStorage.setItem('captain', JSON.stringify(S)); } catch (e) {} }
  function applySettings() {
    document.documentElement.setAttribute('data-theme', S.settings.theme);
    document.documentElement.setAttribute('data-accent', S.settings.accent);
    document.documentElement.setAttribute('data-font', S.settings.font);
    var m = document.querySelector('meta[name=theme-color]');
    if (m) m.setAttribute('content', S.settings.theme === 'day' ? '#F4F6F9' : '#080C11');
  }
  function beep(freq, dur) {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      var o = audioCtx.createOscillator(), g = audioCtx.createGain();
      o.connect(g); g.connect(audioCtx.destination);
      o.frequency.value = freq || 880; o.type = 'sine';
      g.gain.setValueAtTime(0.001, audioCtx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.16, audioCtx.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + (dur || 0.16));
      o.start(); o.stop(audioCtx.currentTime + (dur || 0.18));
    } catch (e) {}
  }
  function buzz(ms) { if (navigator.vibrate) navigator.vibrate(ms || 20); }

  /* ---------- أدوات ---------- */
  function bmi() { var p = S.profile; var h = p.height / 100; return h > 0 ? (p.weight / (h * h)) : 0; }
  function bmiTxt() {
    var b = bmi(); if (!b) return '—';
    var t = b < 18.5 ? 'نحيف' : b < 25 ? 'وزن طبيعى' : b < 30 ? 'زيادة بسيطة' : 'محتاج تخس';
    return b.toFixed(1) + ' · ' + t;
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function exById(id) { for (var i = 0; i < DATA.EX.length; i++) if (DATA.EX[i].id === id) return DATA.EX[i]; return null; }
  function todayKey() { var d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); }
  function toast(msg) {
    var t = document.createElement('div');
    t.textContent = msg;
    t.style.cssText = 'position:fixed;bottom:90px;left:50%;transform:translateX(-50%);background:var(--accent);color:var(--accent-ink);padding:11px 18px;border-radius:14px;font-weight:800;font-size:13px;z-index:200;box-shadow:0 8px 30px -8px #000';
    document.body.appendChild(t);
    setTimeout(function () { t.style.transition = 'opacity .3s'; t.style.opacity = 0; }, 1400);
    setTimeout(function () { t.remove(); }, 1750);
  }
  function clearFigs() { live.forEach(function (f) { try { f.destroy(); } catch (e) {} }); live = []; }
  function mountFig(host, ex, opts) {
    opts = opts || {};
    var view = opts.view || ex.view;
    var mus = [];
    (ex.m || []).forEach(function (k) { mus.push({ key: k, op: 0.62 }); });
    (ex.s || []).forEach(function (k) { if (!ex.m || ex.m.indexOf(k) < 0) mus.push({ key: k, op: 0.3 }); });
    var f = (window.FIG3D)
      ? FIG3D.build(host, ex.pat, { view: view, muscles: mus })
      : FIG.build(host, ex.pat, { primary: ex.m, secondary: ex.s, view: view });
    if (location.search.indexOf('still') >= 0) f.set(opts.still || 0.8, false);
    live.push(f);
    return f;
  }

  /* صور مصغرة: رسم واحد لكل حركة على مخزن مشترك، بعدين بنستخدمها كصور */
  var THUMBS = {}, thumbQ = [], thumbBusy = false;
  function pumpThumbs() {
    if (thumbBusy || !thumbQ.length || !window.FIG3D) return;
    thumbBusy = true;
    var item = thumbQ.shift();
    var host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-9999px;top:0;width:150px;height:180px;pointer-events:none';
    document.body.appendChild(host);
    var f = null;
    try { f = FIG3D.build(host, item.pat, { preserve: true }); } catch (e) { }
    var tries = 0;
    var iv = setInterval(function () {
      var c = host.querySelector('canvas');
      if (!(c && c.dataset.ready) && ++tries < 120) return;
      clearInterval(iv);
      try { if (f) f.set(0.55, false); } catch (e) { }
      var url = '';
      try { url = c.toDataURL('image/png'); } catch (e) { }
      try { if (f) f.destroy(); } catch (e) { }
      if (host.parentNode) host.parentNode.removeChild(host);
      if (url) {
        THUMBS[item.pat] = url;
        item.cbs.forEach(function (cb) { try { cb(url); } catch (e) { } });
      }
      thumbBusy = false;
      pumpThumbs();
    }, 50);
  }
  function mountThumb(host, ex) {
    var url = THUMBS[ex.pat] || (window.THUMBS && window.THUMBS[ex.pat]);
    if (url) { host.innerHTML = '<img src="' + url + '" alt="">'; return; }
    host.innerHTML = '';
    thumbQ.push({
      pat: ex.pat, cbs: [function (u) {
        if (document.body.contains(host)) host.innerHTML = '<img src="' + u + '" alt="">';
      }]
    });
    pumpThumbs();
  }

  /* ---------- أيقونات ---------- */
  var I = {
    home: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5.5 9.5V20h13V9.5"/><path d="M9.5 20v-5.5h5V20"/></svg>',
    house: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11 12 4l8 7"/><path d="M6 10v9h12v-9"/><path d="M10 19v-4h4v4"/></svg>',
    dumbbell: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/></svg>',
    plan: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4.5" width="16" height="16" rx="3"/><path d="M8 9.5h8M8 13h5M8 16.5h3"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20s-7-4.4-7-9.2A4 4 0 0 1 12 8a4 4 0 0 1 7 2.8C19 15.6 12 20 12 20Z"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-1.8-.3 1.6 1.6 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.6 1.6 0 0 0-1-1.5 1.6 1.6 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.6 1.6 0 0 0 .3-1.8 1.6 1.6 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.6 1.6 0 0 0 1.5-1 1.6 1.6 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.6 1.6 0 0 0 1.8.3H9a1.6 1.6 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 1 1.5 1.6 1.6 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0-.3 1.8V9a1.6 1.6 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.5v13l11-6.5z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="5" width="3.6" height="14" rx="1.2"/><rect x="13.4" y="5" width="3.6" height="14" rx="1.2"/></svg>',
    rotate: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.5"/><path d="M20 4v4.5h-4.5"/><path d="M20 12a8 8 0 0 1-13.7 5.6L4 15.5"/><path d="M4 20v-4.5h4.5"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>',
    fire: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M12 3s5 4.2 5 9a5 5 0 0 1-10 0c0-2 1-3.4 2-4.4 0 2 1 3 2 3 0-3 1-5.6 1-7.6Z"/></svg>',
    timer: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="13" r="7.5"/><path d="M12 9.5V13l2.5 2M9.5 3h5"/></svg>'
  };

  /* ---------- التنقل ---------- */
  var TABS = [
    { h: '#/home', t: 'الرئيسية', i: 'home' },
    { h: '#/home-work', t: 'البيت', i: 'house' },
    { h: '#/gym-work', t: 'الجيم', i: 'dumbbell' },
    { h: '#/plan', t: 'خطتى', i: 'plan' },
    { h: '#/kegel', t: 'كيجل', i: 'heart' }
  ];
  function drawNav(active) {
    navEl.innerHTML = TABS.map(function (t) {
      return '<a href="' + t.h + '" class="' + (active === t.h ? 'on' : '') + '"><span class="pill">' + I[t.i] + '</span>' + t.t + '</a>';
    }).join('');
  }
  function go(h) { location.hash = h; }

  /* ---------- الراوتر ---------- */
  function route() {
    clearFigs();
    var h = location.hash || '#/home';
    var parts = h.replace('#/', '').split('/');
    var p = parts[0], arg = parts[1];
    var navKey = p === 'home' ? '#/home' : p === 'home-work' ? '#/home-work' : p === 'gym-work' ? '#/gym-work' : p === 'plan' ? '#/plan' : p === 'kegel' ? '#/kegel' : '#/home';
    drawNav(navKey);
    window.scrollTo(0, 0);
    if (p === 'home') return renderHome();
    if (p === 'home-work') return renderList('home');
    if (p === 'gym-work') return renderList('gym');
    if (p === 'ex') return renderEx(arg);
    if (p === 'player') return renderPlayer(arg, parts[2]);
    if (p === 'plan') return renderPlan();
    if (p === 'kegel') return renderKegel();
    return renderHome();
  }

  /* ---------- الرئيسية ---------- */
  function topbar(title, sub) {
    return '<div class="topbar"><div class="brand"><div class="logo">' +
      '<svg viewBox="0 0 24 24" fill="none" stroke="#0B1400" stroke-width="2.2" stroke-linecap="round"><path d="M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11"/></svg>' +
      '</div><div><b>' + (title || 'كابتن') + '</b><span>' + (sub || 'تمارين البيت والجيم') + '</span></div></div>' +
      '<button class="iconbtn" onclick="APP.settings()">' + I.gear + '</button></div>';
  }

  function renderHome() {
    var p = S.profile;
    var plan = S.plan;
    var doneToday = (S.done[todayKey()] || []);
    var todayDay = null;
    if (plan) {
      var wk = plan.weeks[0];
      var di = new Date().getDay();
      var idx = Math.min(wk.days.length - 1, Math.max(0, (di + 6) % 7 % wk.days.length));
      todayDay = wk.days[idx];
    }
    var html = topbar();
    html += '<div class="hero"><div class="hi">' + (p.name ? 'إزيك يا ' + esc(p.name) : 'إزيك يا كابتن') + '</div>' +
      '<h1>' + (doneToday.length ? 'كمّل تمرينك النهاردة' : 'جاهز تتمرن؟') + '</h1>' +
      '<div class="statrow">' +
      '<div class="stat"><b>' + p.weight + ' كجم</b><span>الوزن</span></div>' +
      '<div class="stat"><b>' + p.height + ' سم</b><span>الطول</span></div>' +
      '<div class="stat"><b>' + bmi().toFixed(1) + '</b><span>مؤشر الكتلة</span></div>' +
      '</div></div>';

    if (plan && todayDay && todayDay.rest) {
      html += '<div class="today"><div class="in"><div><div class="lbl">تمرين النهاردة</div>' +
        '<b>يوم راحة واستشفاء</b><div class="lbl" style="margin-top:3px">مشى خفيف · سوائل · نوم ٧-٨ ساعات</div></div></div></div>';
    } else if (plan && todayDay) {
      html += '<div class="today"><div class="in"><div><div class="lbl">تمرين النهاردة · ' + esc(plan.goal.name) + '</div>' +
        '<b>' + esc(todayDay.name) + '</b><div class="lbl" style="margin-top:3px">' + todayDay.ex.length + ' تمارين · ' +
        (plan.cfg.len === 'month' ? 'خطة شهر' : 'خطة أسبوع') + '</div></div>' +
        '<button class="go" onclick="APP.startDay(0,' + (plan.weeks[0].days.indexOf(todayDay)) + ')">ابدأ</button></div></div>';
    } else {
      html += '<div class="today"><div class="in"><div><div class="lbl">لسه مفيش خطة</div><b>خلّى الكابتن يبنيها لك</b></div>' +
        '<button class="go" onclick="APP.wizard()">اعمل خطة</button></div></div>';
    }

    html += '<div class="sechead"><h2>اختار قسمك</h2></div><div class="tiles">' +
      '<a class="tile" href="#/home-work"><div class="ic">' + I.house + '</div><div class="fig" id="tileFig1"></div>' +
      '<div><b>تمارين البيت</b><small>' + DATA.EX.filter(function (e) { return e.sec === 'home'; }).length + ' تمرين بدون أدوات</small></div></a>' +
      '<a class="tile" href="#/gym-work"><div class="ic">' + I.dumbbell + '</div><div class="fig" id="tileFig2"></div>' +
      '<div><b>تمارين الجيم</b><small>' + DATA.EX.filter(function (e) { return e.sec === 'gym'; }).length + ' تمرين بأوزان</small></div></a>' +
      '<a class="tile wide" href="#/kegel"><div class="ic">' + I.heart + '</div><div class="txt"><b>تمارين كيجل</b>' +
      '<small>تحكم وتقوية عضلات الحوض · ٥ دقايق فى اليوم</small></div><span class="badge">للرجال</span></a>' +
      '</div>';

    html += '<div class="sechead"><h2>نصايح الكابتن</h2></div>' +
      '<div class="card"><h3>' + I.fire + ' أهم ٣ حاجات قبل ما تبدأ</h3><ul class="checks">' +
      '<li><span class="k">1</span><span>سخّن ٥ دقايق (نط حبل جانبى + دوران كتف وركبة).</span></li>' +
      '<li><span class="k">2</span><span>الوضعية أهم من الوزن. لو الحركة غلط، قلل الوزن لحد ما تظبطها.</span></li>' +
      '<li><span class="k">3</span><span>اشرب مياه ونام ٧ ساعات. العضلة بتكبر وانت نايم.</span></li>' +
      '</ul></div>';
    app.innerHTML = '<div class="screen">' + html + '</div>';
    // شكل صغير على الكروت
    var t1 = document.getElementById('tileFig1'); if (t1) { var f1 = mountFig(t1, exById('squat-bw')); f1.speed(0.8); }
    var t2 = document.getElementById('tileFig2'); if (t2) { var f2 = mountFig(t2, exById('barbell-row')); f2.speed(0.8); }
  }

  /* ---------- قائمة التمارين ---------- */
  var FILTER = { home: 'all', gym: 'all' };
  var GROUPS = [
    { k: 'all', n: 'الكل' }, { k: 'chest', n: 'صدر' }, { k: 'back', n: 'ظهر' }, { k: 'shoulders', n: 'كتف' },
    { k: 'arms', n: 'ذراع' }, { k: 'legs', n: 'رجل' }, { k: 'core', n: 'بطن' }
  ];
  function gOf(e) {
    var m = e.m;
    if (m.indexOf('chest') >= 0) return 'chest';
    if (m.indexOf('lats') >= 0 || m.indexOf('lowerback') >= 0) return 'back';
    if (m.indexOf('delts') >= 0 || m.indexOf('traps') >= 0) return 'shoulders';
    if (m.indexOf('quads') >= 0 || m.indexOf('glutes') >= 0 || m.indexOf('hamstrings') >= 0 || m.indexOf('calves') >= 0) return 'legs';
    if (m.indexOf('abs') >= 0 || m.indexOf('obliques') >= 0) return 'core';
    return 'arms';
  }
  function renderList(sec) {
    var f = FILTER[sec];
    var all = DATA.EX.filter(function (e) { return e.sec === sec; });
    var list = all.filter(function (e) { return f === 'all' || gOf(e) === f; });
    var html = '<div class="topbar"><div class="brand"><div class="logo">' + (sec === 'home' ? I.house : I.dumbbell) +
      '</div><div><b>' + (sec === 'home' ? 'تمارين البيت' : 'تمارين الجيم') + '</b><span>' + all.length + ' تمرين · ' +
      (sec === 'home' ? 'بدون أدوات' : 'أوزان وأجهزة') + '</span></div></div>' +
      '<button class="iconbtn" onclick="history.back()">' + I.back + '</button></div>';
    html += '<div class="chips">' + GROUPS.map(function (g) {
      return '<button class="chip ' + (f === g.k ? 'on' : '') + '" onclick="APP.filter(\'' + sec + '\',\'' + g.k + '\')">' + g.n + '</button>';
    }).join('') + '</div>';
    html += '<div class="list">' + list.map(function (e) {
      var mm = e.m.concat(e.s).slice(0, 3).map(function (x) { return DATA.M[x]; }).filter(Boolean).join(' · ');
      return '<a class="exrow" href="#/ex/' + e.id + '"><div class="thumb" data-fig="' + e.id + '"></div><div class="txt">' +
        '<b>' + esc(e.n) + '</b><div class="meta">' + mm + '<span class="dot"></span>' +
        (e.type === 'time' ? I.timer.replace('width="1.8"', 'width="2"') + e.reps : e.reps) + '</div>' +
        '<div class="meta"><span class="lvl">' + ['مبتدئ', 'متوسط', 'متقدم'][e.lvl - 1] + '</span><span>' + esc(e.eq) + '</span></div>' +
        '</div><span class="chev">‹</span></a>';
    }).join('') + '</div>';
    app.innerHTML = '<div class="screen" style="padding:0">' + html + '</div>';
    // صور مصغرة
    Array.prototype.forEach.call(document.querySelectorAll('[data-fig]'), function (h) {
      var e = exById(h.getAttribute('data-fig')); if (!e) return;
      mountThumb(h, e);
    });
  }

  /* ---------- تفاصيل التمرين ---------- */
  function renderEx(id) {
    var e = exById(id); if (!e) return go('#/home');
    var goal = DATA.GOALS[S.profile.goal] || DATA.GOALS.fit;
    var prim = e.m.map(function (m) { return DATA.M[m]; }).join(' · ');
    var sec2 = e.s.map(function (m) { return DATA.M[m]; }).join(' · ');
    var html = '<div class="topbar"><div class="brand"><div class="logo">' + I.dumbbell + '</div><div><b>' + esc(e.n) + '</b>' +
      '<span>' + (e.sec === 'home' ? 'تمرين بيت' : 'تمرين جيم') + ' · ' + esc(e.eq) + '</span></div></div>' +
      '<button class="iconbtn" onclick="history.back()">' + I.back + '</button></div>';

    html += '<div class="figpanel"><div class="figwrap" id="exfig"></div><div class="overlay">' +
      '<div class="phase"><i></i><span id="phaseTxt">بيتحرك</span></div>' +
      '<div class="figtools">' +
      '<button class="ftool on" id="btnPlay" onclick="APP.togglePlay()">' + I.pause + '</button>' +
      '<button class="ftool" id="btnView" onclick="APP.flipView()">' + I.rotate + '</button>' +
      '<button class="ftool" id="btnAnn" onclick="APP.toggleAnn()" style="font-size:11px">زوايا</button>' +
      '</div></div></div>';

    html += '<div class="legend"><span><i class="swatch p"></i>أعلى ضغط: ' + prim + '</span>' +
      (sec2 ? '<span><i class="swatch s"></i>بتتأثر: ' + sec2 + '</span>' : '') + '</div>';

    html += '<div class="card"><h3><span class="n">◎</span> التمرين حسب هدفك (' + goal.name + ')</h3>' +
      '<div class="kv"><div><b>' + (e.sets || goal.sets) + '</b><span>مجموعات</span></div>' +
      '<div><b>' + (e.type === 'time' ? e.reps : (e.reps || goal.repA + '-' + goal.repB)) + '</b><span>عدات</span></div>' +
      '<div><b>' + (e.rest || goal.rest) + ' ث</b><span>راحة</span></div></div>' +
      '<div class="sub" style="padding:8px 0 0">' + (e.note || '') + '</div></div>';

    html += '<div class="card"><h3><span class="n">✓</span> الوضعية الصح</h3><ul class="checks">' +
      e.cues.map(function (c, i) { return '<li><span class="k">' + (i + 1) + '</span><span>' + esc(c) + '</span></li>'; }).join('') +
      '</ul></div>';

    if (e.bad.length) html += '<div class="card"><h3><span class="n" style="background:rgba(255,90,90,.14);color:#FF7B7B">✕</span> أخطاء شائعة</h3>' +
      '<ul class="checks bad">' + e.bad.map(function (c) { return '<li><span class="k">✕</span><span>' + esc(c) + '</span></li>'; }).join('') + '</ul></div>';

    if (e.breath) html += '<div class="card"><h3><span class="n">~</span> التنفس</h3><div class="sub" style="padding:0;font-size:13.5px;color:var(--txt)">' + esc(e.breath) + '</div></div>';

    html += '<div class="btnrow"><button class="btn" onclick="APP.startEx(\'' + e.id + '\')">ابدأ التمرين</button></div>';
    app.innerHTML = '<div class="screen" style="padding:0">' + html + '</div>';

    var host = document.getElementById('exfig');
    var fig = mountFig(host, e);
    window.APP._fig = fig; window.APP._ex = e;
    window.APP._phaseEl = document.getElementById('phaseTxt');
    window.APP._phaseTick = setInterval(function () {
      var p = fig.pattern; var t = fig.getT ? fig.getT() : 0;
      var el = document.getElementById('phaseTxt');
      if (el) el.textContent = t > 0.5 ? (p.labelB || 'تحت') : (p.labelA || 'فوق');
    }, 220);
  }

  /* ---------- مشغّل التمرين ---------- */
  var P = null;
  function renderPlayer(id, seq) {
    var e = exById(id); if (!e) return go('#/home');
    P = { ex: e, set: 1, reps: 0, target: 10, rest: 0, timer: null, mode: 'work', seq: seq ? seq.split(',').map(exById).filter(Boolean) : null, idx: 0 };
    if (P.seq) { P.idx = P.seq.findIndex(function (x) { return x.id === id; }); if (P.idx < 0) P.idx = 0; }
    var rep = parseInt((e.reps || '10').replace(/[^0-9].*$/, ''), 10) || 10;
    P.target = rep;
    drawPlayer();
  }
  function drawPlayer() {
    var e = P.ex;
    var isTime = e.type === 'time';
    var html = '<div class="topbar"><div class="brand"><div class="logo">' + I.fire + '</div><div><b>' + esc(e.n) + '</b>' +
      '<span>' + (P.seq ? 'تمرين ' + (P.idx + 1) + ' من ' + P.seq.length : 'تمرين فردى') + '</span></div></div>' +
      '<button class="iconbtn" onclick="APP.endPlayer()">✕</button></div>';
    html += '<div class="figpanel" style="margin-top:4px"><div class="figwrap player-fig" id="pfig"></div></div>';
    html += '<div class="player">';
    html += '<div class="setdots">' + Array.from({ length: e.sets || 3 }, function (_, i) {
      return '<i class="' + (i < P.set - 1 ? 'done' : '') + '"></i>';
    }).join('') + '</div>';
    if (P.mode === 'rest') {
      html += '<div class="timerring"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44" fill="none" stroke="var(--line)" stroke-width="6"/>' +
        '<circle id="ring" cx="50" cy="50" r="44" fill="none" stroke="var(--accent)" stroke-width="6" stroke-linecap="round" ' +
        'stroke-dasharray="276" stroke-dashoffset="0" transform="rotate(-90 50 50)"/></svg>' +
        '<div class="t" id="restT">' + P.rest + '</div></div>' +
        '<div class="sub" style="text-align:center">راحة · المجموعة اللى جاية ' + P.set + '</div>' +
        '<div class="btnrow"><button class="btn ghost" onclick="APP.skipRest()">تخطى الراحة</button></div>';
    } else {
      html += '<div class="bigcount" id="repC">' + (isTime ? (P.rest || e.reps) : P.reps) + '</div>' +
        '<div class="sub" style="text-align:center">' + (isTime ? 'ثانية' : 'من ' + P.target + ' عدة') + '</div>' +
        '<div class="btnrow"><button class="btn" style="padding:22px" onclick="APP.countRep()">' + (isTime ? 'خلصت' : 'عدّة ✓') + '</button></div>' +
        '<div class="btnrow"><button class="btn ghost" onclick="APP.skipSet()">خلصت المجموعة</button></div>';
    }
    html += '</div>';
    app.innerHTML = '<div class="screen" style="padding:0">' + html + '</div>';
    var host = document.getElementById('pfig');
    var f = mountFig(host, e); live.push(f);
    if (P.mode === 'rest') startRest();
  }
  function startRest() {
    clearInterval(P.timer);
    var total = P.rest, left = total;
    P.timer = setInterval(function () {
      left--;
      var t = document.getElementById('restT'); if (t) t.textContent = Math.max(0, left);
      var r = document.getElementById('ring');
      if (r) r.setAttribute('stroke-dashoffset', (276 * (1 - left / total)).toFixed(1));
      if (left <= 3 && left > 0) beep(660, 0.1);
      if (left <= 0) { clearInterval(P.timer); beep(980, 0.25); buzz(60); P.mode = 'work'; drawPlayer(); }
    }, 1000);
  }

  /* ---------- الخطة ---------- */
  function renderPlan() {
    var plan = S.plan;
    var html = topbar('خطتى', plan ? 'خطة ' + (plan.cfg.len === 'month' ? 'شهر' : 'أسبوع') : 'مفيش خطة لسه');
    if (!plan) {
      html += '<div class="card" style="text-align:center;padding:26px 18px"><div style="display:flex;justify-content:center;color:var(--accent)"><svg viewBox=\"0 0 24 24\" width=\"46\" height=\"46\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"1.6\" stroke-linecap=\"round\"><path d=\"M6.5 7v10M3.5 9.5v5M17.5 7v10M20.5 9.5v5M6.5 12h11\"/></svg></div>' +
        '<h3 style="justify-content:center;margin:10px 0 6px">الكابتن جاهز يبنى لك خطة</h3>' +
        '<div class="sub" style="padding:0 0 14px">هيسألك على الوزن والطول والهدف، ويطلع لك خطة أسبوع أو شهر بالتمارين والعدات بالظبط.</div>' +
        '<button class="btn" onclick="APP.wizard()">اعمل خطتى</button></div>';
      app.innerHTML = '<div class="screen" style="padding:0">' + html + '</div>';
      return;
    }
    var wk = plan.weeks[0];
    html += '<div class="sub">' + plan.goal.name + ' · ' + (plan.cfg.days) + ' أيام فى الأسبوع · ' +
      ['مبتدئ', 'متوسط', 'متقدم'][(plan.cfg.lvl || 1) - 1] + ' · ' + (plan.cfg.place === 'home' ? 'البيت' : 'الجيم') + '</div>';
    if (plan.weeks.length > 1) {
      html += '<div class="chips">' + plan.weeks.map(function (w, i) {
        return '<button class="chip ' + (i === 0 ? 'on' : '') + '" onclick="APP.showWeek(' + i + ')">أسبوع ' + w.n + (w.deload ? ' (تخفيف)' : '') + '</button>';
      }).join('') + '</div>';
    }
    html += '<div id="weekBox">' + weekHTML(wk, 0) + '</div>';
    html += '<div class="btnrow"><button class="btn ghost" onclick="APP.wizard()">تعديل الخطة</button></div>';
    app.innerHTML = '<div class="screen" style="padding:0">' + html + '</div>';
  }
  function weekHTML(wk, wi) {
    return wk.days.map(function (d, di) {
      if (d.rest) {
        return '<div class="card" style="margin-top:12px;opacity:.72"><h3><span class="n">' + (di + 1) + '</span>' +
          esc(d.name) + '<span style="margin-inline-start:auto;font-size:11px;color:var(--muted);font-weight:600">يوم راحة</span></h3>' +
          '<div class="sub" style="padding:0;font-size:12.5px">نوم كويس · مشى خفيف · سوائل وبروتين. العضلة بتكبر فى الراحة.</div></div>';
      }
      var mins = Math.round(d.ex.reduce(function (a, e) { return a + (e.sets || 3) * ((e.rest || 60) + 40); }, 0) / 60);
      return '<div class="card" style="margin-top:12px"><h3><span class="n">' + (di + 1) + '</span>' + esc(d.name) +
        '<span style="margin-inline-start:auto;font-size:11px;color:var(--muted);font-weight:600">' + d.ex.length + ' تمارين · ~' + mins + ' د</span></h3>' +
        d.ex.map(function (e, i) {
          return '<a class="exrow" style="margin:8px 0;padding:6px 10px 6px 6px" href="#/ex/' + e.id + '">' +
            '<div class="thumb" style="width:56px;height:56px" data-fig="' + e.id + '"></div><div class="txt">' +
            '<b style="font-size:13.5px">' + esc(e.n) + '</b><div class="meta">' +
            (e.sets || 3) + ' × ' + (e.type === 'time' ? e.reps : e.reps) + ' · راحة ' + (e.rest || 60) + 'ث</div></div>' +
            '<span class="chev">‹</span></a>';
        }).join('') +
        '<button class="btn" style="margin-top:10px;padding:12px;font-size:14px" onclick="APP.startDay(' + wi + ',' + di + ')">ابدأ اليوم</button></div>';
    }).join('');
  }

  /* ---------- كيجل ---------- */
  function renderKegel() {
    var lvl = S.kegel.level || 0;
    var html = topbar('تمارين كيجل', 'للرجال · قاع الحوض');
    html += '<div class="card"><h3>' + I.heart + ' إيه هى العضلة؟</h3>' +
      '<div class="sub" style="padding:0;font-size:13.5px;line-height:1.65;color:var(--txt)">' +
      'هى العضلة اللى بتوقف بيها البول فى النص. اقبضها كأنك بتمنع نفسك من التبول، وارتخيها. ' +
      'متحبسش نفسك ولا تقبض بطنك أو مؤخرتك، ومتقبضهاش وانت بتبول فعلاً.</div>' +
      '<div class="kv"><div><b>٣</b><span>جلسات يومياً</span></div><div><b>' + (S.kegel.sessions || 0) + '</b><span>جلسات عملتها</span></div>' +
      '<div><b>' + (lvl + 1) + '</b><span>المستوى</span></div></div></div>';

    html += '<div class="card" style="padding:0;overflow:hidden"><div class="figpanel" style="margin:0;border:0;border-radius:0"><div class="figwrap" style="height:210px" id="kfig"></div></div></div>';

    html += '<div class="sechead" style="margin:16px 0 8px"><h2>برنامج ١٢ أسبوع</h2></div>';
    html += DATA.KEGEL.map(function (k, i) {
      return '<div class="card" style="margin-top:10px;opacity:' + (i > lvl ? .55 : 1) + '">' +
        '<h3><span class="n">' + (i + 1) + '</span>' + k.n + (i === lvl ? '<span class="lvl" style="margin-inline-start:auto">الحالى</span>' : '') + '</h3>' +
        '<div class="kv"><div><b>' + k.hold + ' ث</b><span>قبض</span></div><div><b>' + k.rest + ' ث</b><span>راحة</span></div>' +
        '<div><b>' + k.reps + '×' + k.sets + '</b><span>مجموعات</span></div><div><b>' + k.quick + '</b><span>سريع</span></div></div>' +
        '<div class="sub" style="padding:8px 0 0;font-size:12.5px">' + k.note + '</div>' +
        '<button class="btn" style="margin-top:10px;padding:11px;font-size:13.5px" onclick="APP.kegelRun(' + i + ')">ابدأ الجلسة</button></div>';
    }).join('');
    app.innerHTML = '<div class="screen" style="padding:0">' + html + '</div>';
    var kf = document.getElementById('kfig');
    if (kf) { var f = mountFig(kf, exById('bridge')); f.speed(0.6); }
  }

  var KG = null;
  function kegelRun(i) {
    var k = DATA.KEGEL[i];
    KG = { i: i, k: k, set: 1, rep: 0, phase: 'contract', left: k.hold, timer: null };
    drawKegel();
  }
  function drawKegel() {
    var k = KG.k;
    var label = KG.phase === 'contract' ? 'اقبض' : KG.phase === 'relax' ? 'ارتخى' : 'سريع';
    var col = KG.phase === 'contract' ? 'var(--accent)' : 'var(--accent2)';
    var html = '<div class="topbar"><div class="brand"><div class="logo">' + I.heart + '</div><div><b>' + k.n + '</b>' +
      '<span>مجموعة ' + KG.set + ' من ' + k.sets + '</span></div></div><button class="iconbtn" onclick="APP.endKegel()">✕</button></div>';
    html += '<div class="player" style="text-align:center;padding-top:20px">' +
      '<div style="width:200px;height:200px;margin:0 auto;border-radius:50%;display:grid;place-items:center;' +
      'background:radial-gradient(circle,' + col + '33,transparent 70%);border:2px solid ' + col + '">' +
      '<div><div style="font-size:56px;font-weight:900;line-height:1" id="kCount">' + KG.left + '</div>' +
      '<div style="font-size:14px;color:' + col + ';font-weight:800">' + label + '</div></div></div>' +
      '<div class="sub" style="margin-top:18px;font-size:14px">عدة ' + (KG.rep + 1) + ' من ' + k.reps + '</div>' +
      '<div class="btnrow"><button class="btn ghost" onclick="APP.endKegel()">إيقاف</button></div>' +
      '<div class="sub" style="margin-top:8px">' + (KG.phase === 'contract' ? 'متقبضش بطنك ولا مؤخرتك' : 'سيب العضلة ترتخى تماماً') + '</div>' +
      '</div>';
    app.innerHTML = '<div class="screen" style="padding:0">' + html + '</div>';
    clearInterval(KG.timer);
    KG.timer = setInterval(function () {
      KG.left--;
      var el = document.getElementById('kCount'); if (el) el.textContent = Math.max(0, KG.left);
      if (KG.left <= 0) {
        beep(KG.phase === 'contract' ? 880 : 520, 0.14); buzz(30);
        if (KG.phase === 'contract') { KG.phase = 'relax'; KG.left = KG.k.rest; drawKegel(); }
        else if (KG.phase === 'relax') {
          KG.rep++;
          if (KG.rep >= KG.k.reps) {
            KG.set++; KG.rep = 0;
            if (KG.set > KG.k.sets) { finishKegel(); return; }
          }
          KG.phase = 'contract'; KG.left = KG.k.hold; drawKegel();
        }
      }
    }, 1000);
  }
  function finishKegel() {
    clearInterval(KG.timer);
    S.kegel.sessions = (S.kegel.sessions || 0) + 1;
    if (KG.i === S.kegel.level && S.kegel.sessions % 6 === 0 && S.kegel.level < DATA.KEGEL.length - 1) S.kegel.level++;
    save(); beep(1200, 0.3);
    app.innerHTML = '<div class="screen"><div class="card" style="text-align:center;padding:34px 20px;margin-top:40px">' +
      '<div style="font-size:40px;color:var(--accent)">✓</div><h3 style="justify-content:center;margin:12px 0">خلصت الجلسة</h3>' +
      '<div class="sub" style="padding:0 0 16px">الاستمرار هو السر. ٣ جلسات فى اليوم وهتحس بالفرق فى ٤ أسابيع.</div>' +
      '<button class="btn" onclick="location.hash=\'#/kegel\'">تمام</button></div></div>';
    KG = null;
  }

  /* ---------- شيت الإعدادات ---------- */
  function openSheet(html) { sheetBody.innerHTML = html; sheet.classList.add('on'); }
  function closeSheet() { sheet.classList.remove('on'); }
  sheet.addEventListener('click', function (e) { if (e.target === sheet) closeSheet(); });

  function settings() {
    var th = S.settings;
    openSheet('<h3 style="font-size:18px;margin-bottom:14px">الإعدادات</h3>' +
      '<div class="field"><label>الوضع</label><div class="opts">' +
      '<button class="opt ' + (th.theme === 'night' ? 'on' : '') + '" onclick="APP.setTheme(\'night\')">ليل</button>' +
      '<button class="opt ' + (th.theme === 'day' ? 'on' : '') + '" onclick="APP.setTheme(\'day\')">نهار</button></div></div>' +
      '<div class="field"><label>الثيم</label><div class="opts" style="grid-template-columns:repeat(5,1fr)">' +
      ['lime', 'blue', 'gold', 'violet', 'mint'].map(function (a) {
        return '<button class="opt ' + (th.accent === a ? 'on' : '') + '" style="padding:14px 0" onclick="APP.setAccent(\'' + a + '\')">' +
          '<span style="display:block;width:18px;height:18px;border-radius:6px;margin:0 auto;background:' +
          ({ lime: '#C6F24E', blue: '#5CB3FF', gold: '#F5C24B', violet: '#B49CFF', mint: '#5FE3B0' })[a] + '"></span></button>';
      }).join('') + '</div></div>' +
      '<div class="field"><label>الخط</label><div class="opts">' +
      '<button class="opt ' + (th.font === 'cairo' ? 'on' : '') + '" onclick="APP.setFont(\'cairo\')">كايرو</button>' +
      '<button class="opt ' + (th.font === 'amiri' ? 'on' : '') + '" onclick="APP.setFont(\'amiri\')">أميرى</button></div></div>' +
      '<div class="field"><label>ملفك</label><button class="btn ghost" onclick="APP.profileSheet()">تعديل الوزن والطول والهدف</button></div>' +
      '<div class="field"><label>التحديث</label><button class="btn ghost" onclick="APP.checkUpdate()">أحدث نسخة: ' + VERSION + ' · دور على تحديث</button></div>' +
      '<div class="field"><label>المصادر</label><div class="sub" style="padding:0;font-size:12.5px;line-height:1.7">' +
      'التمارين والوضعيات مكتوبة على أساس الإرشادات المعروفة فى تدريب المقاومة (ACSM/NSCA) ومعلومات صحة الحوض للرجال (NHS). ' +
      'التطبيق مش بديل عن دكتور أو مدرب، ولو عندك إصابة أو وجع استشر دكتور الأول.</div></div>' +
      '<button class="btn" onclick="APP.closeSheet()">تمام</button>');
  }

  /* ---------- معالج الخطة ---------- */
  var W = null;
  function wizard() {
    W = JSON.parse(JSON.stringify(S.profile));
    drawWizard();
  }
  function drawWizard() {
    var p = W;
    openSheet('<h3 style="font-size:18px;margin-bottom:4px">خطة الكابتن</h3>' +
      '<div class="sub" style="padding:0 0 14px;font-size:12.5px">جاوب على ٦ أسئلة وهو يبنى الخطة</div>' +
      '<div class="field"><label>الاسم (اختيارى)</label><input id="wName" value="' + esc(p.name) + '" placeholder="اسمك"></div>' +
      '<div style="display:flex;gap:10px"><div class="field" style="flex:1"><label>الوزن (كجم)</label><input id="wW" type="text" inputmode="numeric" dir="ltr" style="text-align:center" value="' + toAr(String(p.weight)) + '"></div>' +
      '<div class="field" style="flex:1"><label>الطول (سم)</label><input id="wH" type="text" inputmode="numeric" dir="ltr" style="text-align:center" value="' + toAr(String(p.height)) + '"></div>' +
      '<div class="field" style="flex:1"><label>السن</label><input id="wA" type="text" inputmode="numeric" dir="ltr" style="text-align:center" value="' + toAr(String(p.age)) + '"></div></div>' +
      '<div class="field"><label>هدفك</label><div class="opts">' +
      [['bulk', 'تضخيم'], ['cut', 'تنشيف'], ['strength', 'قوة'], ['fit', 'لياقة']].map(function (g) {
        return '<button class="opt ' + (p.goal === g[0] ? 'on' : '') + '" onclick="APP.wSet(\'goal\',\'' + g[0] + '\')">' + g[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="field"><label>التركيز على إيه؟</label><div class="opts">' +
      [['full', 'جسم كامل'], ['upper', 'النصف العلوى'], ['chest', 'الصدر'], ['back', 'الظهر'], ['legs', 'الرجل'], ['shoulders', 'الكتف'], ['arms', 'الذراع'], ['core', 'البطن']].map(function (g) {
        return '<button class="opt ' + (p.focus === g[0] ? 'on' : '') + '" onclick="APP.wSet(\'focus\',\'' + g[0] + '\')">' + g[1] + '</button>';
      }).join('') + '</div></div>' +
      '<div class="field"><label>هتتمرن فين؟</label><div class="opts">' +
      '<button class="opt ' + (p.place === 'home' ? 'on' : '') + '" onclick="APP.wSet(\'place\',\'home\')">البيت</button>' +
      '<button class="opt ' + (p.place === 'gym' ? 'on' : '') + '" onclick="APP.wSet(\'place\',\'gym\')">الجيم</button></div></div>' +
      '<div class="field"><label>مستواك</label><div class="opts" style="grid-template-columns:repeat(3,1fr)">' +
      ['مبتدئ', 'متوسط', 'متقدم'].map(function (l, i) {
        return '<button class="opt ' + (p.lvl === i + 1 ? 'on' : '') + '" onclick="APP.wSet(\'lvl\',' + (i + 1) + ')">' + l + '</button>';
      }).join('') + '</div></div>' +
      '<div class="field"><label>كام يوم فى الأسبوع؟</label><div class="opts" style="grid-template-columns:repeat(5,1fr)">' +
      [2, 3, 4, 5, 6].map(function (d) {
        return '<button class="opt ' + (p.days === d ? 'on' : '') + '" onclick="APP.wSet(\'days\',' + d + ')">' + d + '</button>';
      }).join('') + '</div></div>' +
      '<div class="field"><label>مدة الخطة</label><div class="opts">' +
      '<button class="opt ' + (p.len === 'week' ? 'on' : '') + '" onclick="APP.wSet(\'len\',\'week\')">أسبوع</button>' +
      '<button class="opt ' + (p.len === 'month' ? 'on' : '') + '" onclick="APP.wSet(\'len\',\'month\')">شهر (٤ أسابيع)</button></div></div>' +
      '<button class="btn" onclick="APP.makePlan()">ابنِ الخطة</button>');
  }
  function wSet(k, v) {
    W[k] = v;
    ['wName', 'wW', 'wH', 'wA'].forEach(function (id) { var el = document.getElementById(id); if (!el) return; var k = { wName: 'name', wW: 'weight', wH: 'height', wA: 'age' }[id]; W[k] = (k === 'name') ? el.value : (+toNum(el.value) || 0); });
    drawWizard();
  }
  function makePlan() {
    ['wName', 'wW', 'wH', 'wA'].forEach(function (id) { var el = document.getElementById(id); if (!el) return; var k = { wName: 'name', wW: 'weight', wH: 'height', wA: 'age' }[id]; W[k] = (k === 'name') ? el.value : (+toNum(el.value) || 0); });
    S.profile = W; S.firstRun = false;
    S.plan = DATA.buildPlan(W);
    save(); closeSheet();
    if (location.hash === '#/plan') route(); else go('#/plan');
    toast('الخطة جاهزة 💪');
  }

  /* ---------- التحديث ---------- */
  function checkUpdate() {
    toast('بيدور على تحديث...');
    fetch('https://sirat-apps.surge.sh/gym/version.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) { toast(j.version && j.version !== VERSION ? 'فيه نسخة أحدث: ' + j.version : 'انت على أحدث نسخة ' + VERSION); })
      .catch(function () { toast('مفيش نت · نسختك ' + VERSION); });
  }

  /* ---------- API ---------- */
  window.APP = {
    filter: function (sec, k) { FILTER[sec] = k; route(); },
    settings: settings, closeSheet: closeSheet, wizard: wizard, wSet: wSet, makePlan: makePlan,
    profileSheet: function () { wizard(); },
    setTheme: function (v) { S.settings.theme = v; save(); applySettings(); settings(); },
    setAccent: function (v) { S.settings.accent = v; save(); applySettings(); settings(); },
    setFont: function (v) { S.settings.font = v; save(); applySettings(); settings(); },
    checkUpdate: checkUpdate,
    togglePlay: function () {
      var f = this._fig; if (!f) return;
      var on = f.toggle();
      var b = document.getElementById('btnPlay'); if (b) b.innerHTML = on ? I.pause : I.play;
    },
    flipView: function () {
      var e = this._ex; if (!e) return;
      e.view = e.view === 'front' ? 'side' : 'front';
      var host = document.getElementById('exfig'); if (!host) return;
      clearFigs(); var f = mountFig(host, e); this._fig = f;
      var b = document.getElementById('btnView'); if (b) b.classList.toggle('on');
    },
    toggleAnn: function () {
      var f = this._fig; if (!f) return;
      this._ann = !this._ann; f.annotate(this._ann);
      var b = document.getElementById('btnAnn'); if (b) b.classList.toggle('on');
    },
    startEx: function (id) { go('#/player/' + id); },
    startDay: function (wi, di) {
      var wk = S.plan.weeks[wi], d = wk.days[di];
      var ids = d.ex.map(function (e) { return e.id; }).join(',');
      go('#/player/' + d.ex[0].id + '/' + ids);
    },
    countRep: function () {
      if (!P) return;
      P.reps++; buzz(12);
      if (P.ex.type === 'time') { P.reps = 0; this.skipSet(); return; }
      var c = document.getElementById('repC'); if (c) c.textContent = P.reps;
      if (P.reps >= P.target) { beep(1000, 0.18); this.skipSet(); }
    },
    skipSet: function () {
      if (!P) return;
      P.rest = P.ex.rest || 60;
      if (P.set >= (P.ex.sets || 3)) { return this.nextEx(); }
      P.set++; P.reps = 0; P.mode = 'rest'; drawPlayer();
    },
    skipRest: function () { clearInterval(P.timer); P.mode = 'work'; drawPlayer(); },
    nextEx: function () {
      clearInterval(P.timer);
      var k = todayKey(); S.done[k] = S.done[k] || []; if (S.done[k].indexOf(P.ex.id) < 0) S.done[k].push(P.ex.id);
      save();
      if (P.seq && P.idx < P.seq.length - 1) {
        var nx = P.seq[P.idx + 1];
        go('#/player/' + nx.id + '/' + P.seq.map(function (e) { return e.id; }).join(','));
      } else { this.endPlayer(); }
    },
    endPlayer: function () { clearInterval(P && P.timer); go('#/home'); },
    kegelRun: kegelRun, endKegel: function () { if (KG) clearInterval(KG.timer); KG = null; go('#/kegel'); },
    showWeek: function (i) {
      var box = document.getElementById('weekBox');
      if (box) box.innerHTML = weekHTML(S.plan.weeks[i], i);
      Array.prototype.forEach.call(box.querySelectorAll('[data-fig]'), function (h) {
        var e = exById(h.getAttribute('data-fig')); if (!e) return; mountThumb(h, e);
      });
      Array.prototype.forEach.call(document.querySelectorAll('.chips .chip'), function (c, j) { c.classList.toggle('on', j === i); });
    }
  };

  /* ---------- أرقام عربية ---------- */
  var ARD = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function toAr(t) { return t.replace(/[0-9]/g, function (d) { return ARD[+d]; }); }
  function toNum(t) { return String(t).replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }).replace(/[^0-9.]/g, ''); }
  function isolate(t) {
    if (!/[A-Za-z]/.test(t)) return t;
    return t.replace(/([0-9\u0660-\u0669][0-9\u0660-\u0669\u066B\u066C\-\u2013.,\u00D7x:\/]*[0-9\u0660-\u0669]|[0-9\u0660-\u0669])/g, '\u2066$1\u2069');
  }
  function arabize(root) {
    if (!root) return;
    if (root.nodeType === 3) { if (/[0-9]/.test(root.nodeValue)) root.nodeValue = isolate(toAr(root.nodeValue)); return; }
    if (root.nodeType !== 1) return;
    var tag = root.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SCRIPT' || tag === 'STYLE') return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false), n;
    var list = [];
    while ((n = w.nextNode())) { if (/[0-9]/.test(n.nodeValue)) list.push(n); }
    for (var i = 0; i < list.length; i++) list[i].nodeValue = isolate(toAr(list[i].nodeValue));
  }
  try {
    new MutationObserver(function (ms) {
      for (var i = 0; i < ms.length; i++) {
        var m = ms[i];
        if (m.type === 'characterData') arabize(m.target);
        else for (var j = 0; j < m.addedNodes.length; j++) arabize(m.addedNodes[j]);
      }
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  } catch (e) {}

  /* ---------- تشغيل ---------- */
  if (location.search.indexOf('demo') >= 0) {
    S.profile = { name: 'محمود', age: 32, weight: 82, height: 178, goal: 'bulk', focus: 'full', lvl: 2, place: 'home', days: 4, len: 'month' };
    S.plan = DATA.buildPlan(S.profile); S.firstRun = false;
    if (location.search.indexOf('wiz') >= 0) setTimeout(function () { try { wizard(); } catch (e) { } }, 400);
  }
  applySettings();
  window.addEventListener('hashchange', function () { route(); setTimeout(function () { arabize(app); arabize(navEl); }, 0); });
  route();
  setTimeout(function () { arabize(app); arabize(navEl); }, 0);
  if (!S.firstRun && S.firstRun !== false) { }
  // أول مرة: افتح المعالج بعد لحظة
  setTimeout(function () { if (S.firstRun) wizard(); }, 700);
})();
  /* dev: freeze WebGL canvases to images so a static page screenshot shows them */
  if (location.search.indexOf('freeze') >= 0) {
    var frozen = false;
    function tryFreeze() {
      if (frozen) return;
      var cs = document.querySelectorAll('canvas');
      if (!cs.length) return;
      for (var k = 0; k < cs.length; k++) if (!cs[k].dataset.ready) return;
      frozen = true;
      var info = [];
      for (var m = 0; m < cs.length; m++) {
        var r = cs[m].getBoundingClientRect();
        info.push({ w: cs[m].width, h: cs[m].height, rw: Math.round(r.width), rh: Math.round(r.height) });
      }
      fetch('/diag?freeze=' + encodeURIComponent(JSON.stringify(info)));
      for (var i = 0; i < cs.length; i++) {
        (function (c) {
          try {
            var im = document.createElement('img');
            im.src = c.toDataURL('image/png');
            im.style.cssText = 'width:' + (c.clientWidth || 320) + 'px;height:' + (c.clientHeight || 300) + 'px;display:block';
            if (c.parentNode) c.parentNode.replaceChild(im, c);
          } catch (e) { }
        })(cs[i]);
      }
      document.title = 'FROZEN';
    }
    document.addEventListener('figready', function () { setTimeout(tryFreeze, 0); });
    window.addEventListener('load', function () { setTimeout(tryFreeze, 0); });
  }
