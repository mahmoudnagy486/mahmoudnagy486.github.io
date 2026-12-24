/* شغلى — واجهة التطبيق */
(function () {
  'use strict';

  var REMOTE_DATA = 'https://mahmoudnagy486.github.io/shaghly/jobs.json';
  var REMOTE_VERSION = 'https://mahmoudnagy486.github.io/shaghly/app/version.json';
  var APK_URL = 'https://mahmoudnagy486.github.io/shaghly/app/shaghly.apk';
  var VERSION_URL = 'https://mahmoudnagy486.github.io/shaghly/app/version.json';
  var LS_SET = 'shaghly.settings.v1';
  var LS_CACHE = 'shaghly.cache.v1';
  var LS_SAVED = 'shaghly.saved.v1';
  var LS_APPLIED = 'shaghly.applied.v1';
  var REMOTE_APPLIED = 'https://mahmoudnagy486.github.io/shaghly/applied.json';
  var REMOTE_TASKS = 'https://mahmoudnagy486.github.io/shaghly/freelance.json';
  var REMOTE_ACCOUNTS = 'https://mahmoudnagy486.github.io/shaghly/accounts.json';
  var LS_TASKS = 'shaghly.tasks.v1';
  var LS_ACCOUNTS = 'shaghly.accounts.v1';
  var REMOTE_APPLIED_JS = 'https://mahmoudnagy486.github.io/shaghly/applied.js';

  var state = {
    tab: 'arab',
    q: '',
    chip: 'all',
    savedOnly: false,
    shown: 0,
    data: null,
    saved: {},
    tasks: null,
    accounts: null,
    showAr: {},
    arOff: {},
    settings: { mode: 'auto', theme: 'gold', font: 'amiri', fs: 'm' }
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function norm(s) {
    return String(s == null ? '' : s).toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/\s+/g, ' ').trim();
  }

  /* ---------------- settings ---------------- */
  function loadSettings() {
    try {
      var raw = localStorage.getItem(LS_SET);
      if (raw) { var o = JSON.parse(raw); for (var k in o) if (o[k]) state.settings[k] = o[k]; }
    } catch (e) {}
  }
  function saveSettings() {
    try { localStorage.setItem(LS_SET, JSON.stringify(state.settings)); } catch (e) {}
  }
  function effectiveMode() {
    var m = state.settings.mode;
    if (m === 'auto') {
      var h = new Date().getHours();
      return (h >= 19 || h < 6) ? 'dark' : 'light';
    }
    return m;
  }
  function applySettings() {
    var root = document.documentElement;
    var mode = effectiveMode();
    root.setAttribute('data-mode', mode);
    root.setAttribute('data-theme', state.settings.theme);
    root.setAttribute('data-font', state.settings.font);
    root.setAttribute('data-fs', state.settings.fs);
    var meta = $('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', mode === 'dark' ? '#0b1526' : '#FBF8F1');
    if (window.Native && window.Native.setBars) {
      try { window.Native.setBars(mode === 'dark' ? '#0b1526' : '#FBF8F1', mode === 'light'); } catch (e) {}
    }
    var mi = $('#modeIcon');
    if (mi) mi.innerHTML = mode === 'dark'
      ? '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/>'
      : '<circle cx="12" cy="12" r="4.2" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M12 3v2.2M12 18.8V21M3 12h2.2M18.8 12H21M5.6 5.6l1.6 1.6M16.8 16.8l1.6 1.6M18.4 5.6l-1.6 1.6M7.2 16.8l-1.6 1.6" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>';
    markSettingsUI();
  }
  function markSettingsUI() {
    $$('.seg').forEach(function (seg) {
      var key = seg.getAttribute('data-setting');
      $$('button', seg).forEach(function (b) {
        b.classList.toggle('on', b.getAttribute('data-v') === state.settings[key]);
      });
    });
    $$('.swatches button').forEach(function (b) {
      b.classList.toggle('on', b.getAttribute('data-v') === state.settings.theme);
    });
  }

  /* ---------------- saved ---------------- */
  function loadSaved() {
    try { state.saved = JSON.parse(localStorage.getItem(LS_SAVED) || '{}') || {}; } catch (e) { state.saved = {}; }
  }
  function toggleSaved(id) {
    if (state.saved[id]) delete state.saved[id]; else state.saved[id] = 1;
    try { localStorage.setItem(LS_SAVED, JSON.stringify(state.saved)); } catch (e) {}
    render(); updateSavedBtn();
  }
  function updateSavedBtn() {
    var n = Object.keys(state.saved).length;
    var b = $('#btnSaved');
    b.classList.toggle('on', state.savedOnly);
    b.title = n ? (n + ' محفوظة') : 'المحفوظة';
  }

  /* ---------------- data ---------------- */
  function parseTs(s) { var t = Date.parse(s || ''); return isNaN(t) ? 0 : t; }

  function betterData(a, b) {
    if (!a) return b; if (!b) return a;
    return parseTs(a.generated_at) >= parseTs(b.generated_at) ? a : b;
  }

  /* لو الـfetch اترفض (دومين تاني من غير CORS)، بنجيب نفس البيانات كـscript — الـscript tag مش بيتحكم فيه CORS */
  var REMOTE_SCRIPT = REMOTE_DATA.replace(/jobs\.json$/, 'jobs.js');
  var scriptSeq = 0;
  function fetchViaScript() {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script');
      var n = ++scriptSeq;
      s.src = REMOTE_SCRIPT + '?t=' + Date.now() + '&n=' + n;
      s.async = true;
      s.onload = function () {
        var d = window.__JOBS || null;
        if (s.parentNode) s.parentNode.removeChild(s);
        if (d && d.jobs) resolve(d); else reject(new Error('empty jobs.js'));
      };
      s.onerror = function () { if (s.parentNode) s.parentNode.removeChild(s); reject(new Error('script failed')); };
      document.head.appendChild(s);
    });
  }

  function loadData() {
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem(LS_CACHE) || 'null'); } catch (e) {}
    fetch('jobs.json', { cache: 'no-store' }).then(function (r) { return r.json(); })
      .then(function (bundled) { start(betterData(cached, bundled)); })
      .catch(function () {
        fetchViaScript()
          .then(function (remote) { start(betterData(cached, remote)); })
          .catch(function () { start(cached || { jobs: [] }); });
      });
  }

  function start(data) {
    state.data = data || { jobs: [] };
    render(); updateStatus();
    var last = 0;
    try { last = parseInt(localStorage.getItem('shaghly.lastFetch') || '0', 10) || 0; } catch (e) { last = 0; }
    if (Date.now() - last > 30 * 60 * 1000) refreshRemote(true);
  }

  function refreshRemote(silent) {
    var before = state.data ? parseTs(state.data.generated_at) : 0;
    var knownIds = {};
    ((state.data && state.data.jobs) || []).forEach(function (x) { knownIds[x.id] = 1; });
    return fetch(REMOTE_DATA + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .catch(function () { return fetchViaScript(); })
      .then(function (fresh) {
        if (!fresh || !fresh.jobs) throw new Error('bad data');
        var changed = parseTs(fresh.generated_at) > before;
        if (changed) {
          var newCount = (fresh.jobs || []).filter(function (x) { return !knownIds[x.id]; }).length;
          state.data = fresh;
          try { localStorage.setItem(LS_CACHE, JSON.stringify(fresh)); localStorage.setItem('shaghly.lastFetch', String(Date.now())); } catch (e) {}
          render(); updateStatus();
          if (newCount > 0) showNewBanner(newCount);
        } else if (!silent) {
          toast('مفيش جديد، البيانات محدّثة');
        }
        return changed;
      })
      .catch(function (e) {
        if (!silent) toast('مش قادر أوصل للسيرفر، بتشوف آخر نسخة محفوظة');
      });
  }

  function showNewBanner(n) {
    var b = document.getElementById('newbanner');
    if (!b) return;
    document.getElementById('newbannerText').textContent =
      n === 1 ? 'نزل إعلان جديد' : (ARN(n) + ' إعلانات جديدة ظهرت');
    b.hidden = false;
  }

  function updateStatus() {
    var d = state.data || {};
    var n = (d.jobs || []).length;
    var t = parseTs(d.generated_at);
    var when = t ? new Date(t) : null;
    var AR_D = function (x) { return String(x).replace(/[0-9]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'[+c]; }); };
    var txt = n ? (AR_D(n) + ' إعلان') : 'مفيش إعلانات';
    if (when) {
      var d2 = Math.round((Date.now() - when.getTime()) / 60000);
      var ago = d2 < 60 ? 'من ' + AR_D(d2) + ' دقيقة' : (d2 < 1440 ? 'من ' + AR_D(Math.round(d2 / 60)) + ' ساعة' : 'من ' + AR_D(Math.round(d2 / 1440)) + ' يوم');
      txt += ' · آخر تحديث ' + ago;
    }
    var u = $('#updated'); if (u) u.textContent = txt;
    var info = $('#dataInfo');
    if (info) {
      var seenS = {};
      var srcs = (d.sources || []).filter(function (s) { return s.ok; }).map(function (s) { return SOURCE_AR[s.id] || s.name; })
        .filter(function (nm) { if (seenS[nm]) return false; seenS[nm] = 1; return true; });
      info.textContent = txt + (srcs.length ? (' · المصادر: ' + srcs.join('، ')) : '');
    }
    var sub = $('#subtitle');
    if (sub) {
      var c = d.counts || {};
      sub.textContent = AR_D(c.arab || 0) + ' وظيفة في الدول العربية والخليج · ' + AR_D(c.local || 0) + ' في مصر والمنصورة';
    }
  }

  /* ---------------- filtering ---------------- */
  function items() {
    var d = state.data || { jobs: [] };
    var list = (d.jobs || []).filter(function (j) { return j.section === state.tab; });
    if (state.savedOnly) list = list.filter(function (j) { return state.saved[j.id]; });
    if (state.chip === 'new') {
      /* «الجديد» شريحة زمنية مش دولة ولا تاج: بنفلتر بالتاريخ بس */
      var cut = Date.now() - 48 * 3600 * 1000;
      list = list.filter(function (j) { return parseTs(j.posted_at || j.posted) >= cut; });
    } else if (state.chip !== 'all') {
      list = list.filter(function (j) {
        return (j.country_key === state.chip) || (j.tag_key === state.chip);
      });
    }
    if (state.q) {
      var q = norm(state.q);
      list = list.filter(function (j) {
        return norm([j.title, j.title_ar, j.company, j.city, j.country, j.summary, (j.tags || []).join(' ')].join(' ')).indexOf(q) >= 0;
      });
    }
    list.sort(function (a, b) { return parseTs(b.posted) - parseTs(a.posted); });
    return list;
  }

  function chipsFor() {
    var d = state.data || { jobs: [] };
    var list = (d.jobs || []).filter(function (j) { return j.section === state.tab; });
    var map = {};
    list.forEach(function (j) {
      var key = state.tab === 'arab' ? j.country_key : j.tag_key;
      var label = state.tab === 'arab' ? j.country : j.tag;
      if (!key) return;
      if (!map[key]) map[key] = { key: key, label: label, n: 0 };
      map[key].n++;
    });
    var arr = Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) { return b.n - a.n; });
    return arr.slice(0, 10);
  }

  /* ---------------- مهمات الفريلانس وحساباته ----------------
     البيانات من ملفين JSON على نفس الدومين، فبتتحدّث كمحتوى من غير أي APK. */

  function loadJson(url, key, cb) {
    var cached = null;
    try { cached = JSON.parse(localStorage.getItem(key) || 'null'); } catch (e) { cached = null; }
    if (cached) cb(cached);
    fetch(url + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (o) { try { localStorage.setItem(key, JSON.stringify(o)); } catch (e) { } cb(o); })
      .catch(function () { if (!cached) cb(null); });
  }
  function loadTasks() {
    loadJson(REMOTE_TASKS, LS_TASKS, function (o) {
      state.tasks = (o && o.tasks) || [];
      if (state.tab === 'tasks') render();
    });
  }
  function loadAccounts() {
    loadJson(REMOTE_ACCOUNTS, LS_ACCOUNTS, function (o) {
      state.accounts = (o && o.accounts) || [];
      if (state.tab === 'accounts') render();
    });
  }

  /* التابات دي مش وظايف: نشيل البحث والفلتر والشرائح */
  function chromeFor(show) {
    try {
      var sb = document.getElementById('scopebar'); if (sb) sb.style.display = show ? '' : 'none';
      var ch = document.getElementById('chips'); if (ch) ch.style.display = show ? '' : 'none';
      var sw = document.querySelector('.searchwrap'); if (sw) sw.style.display = show ? '' : 'none';
      var nb = document.getElementById('newbanner'); if (nb && !show) nb.hidden = true;
    } catch (e) { }
  }

  function fDate(v) {
    if (!v) return '—';
    var t = Date.parse(v);
    if (!t) return String(v);
    var d = new Date(t);
    return AR_D(d.getDate()) + ' ' + AR_MONTHS[d.getMonth()] + ' ' + AR_D(d.getFullYear());
  }
  function fMoney(v, cur) {
    if (v == null || v === '') return '—';
    var n = Number(v);
    var txt = isNaN(n) ? String(v) : AR_D(n.toLocaleString('en-US'));
    return txt + ' ' + (cur || '');
  }

  function renderTasks() {
    chromeFor(false);
    var el = $('#list'), em = $('#empty');
    var tasks = (state.tasks || []).slice();
    if (!tasks.length) {
      el.innerHTML = '';
      em.hidden = false;
      $('#emptyTitle').textContent = 'مفيش مهمات مسجلة';
      $('#emptyNote').textContent = 'المهمات بتتضاف في ملف freelance.json على السيرفر، وبتظهر هنا أول ما تفتح القسم.';
      return;
    }
    em.hidden = true;
    tasks.sort(function (a, b) {
      var da = (a.status === 'delivered') ? 1 : 0, db = (b.status === 'delivered') ? 1 : 0;
      if (da !== db) return da - db;
      return String(a.due || '9999-99-99').localeCompare(String(b.due || '9999-99-99'));
    });
    el.innerHTML = tasks.map(taskHTML).join('');
  }

  function taskHTML(t) {
    var done = t.status === 'delivered';
    var bits = [];
    if (t.platform) bits.push('<span class="chip">' + esc(t.platform) + '</span>');
    if (t.client) bits.push('<span class="chip">' + esc(t.client) + '</span>');
    var rows = [];
    if (t.amount != null && t.amount !== '') rows.push('المبلغ: ' + esc(fMoney(t.amount, t.currency || '')));
    if (t.received) rows.push('الاستلام: ' + esc(fDate(t.received)));
    if (t.due) rows.push('آخر ميعاد تسليم: ' + esc(fDate(t.due)));
    return '<article class="card ftask' + (done ? ' fdone' : '') + '">' +
      '<div class="fhead"><h3 class="cardtitle">' + esc(t.title || t.name || 'مهمة') + '</h3>' +
      '<span class="fstat' + (done ? ' done' : '') + '">' + (done ? '✓ تم التسليم' : 'شغال عليه') + '</span></div>' +
      (bits.length ? '<div class="cardmeta">' + bits.join(' ') + '</div>' : '') +
      (rows.length ? '<ul class="fmeta">' + rows.map(function (r) { return '<li>' + r + '</li>'; }).join('') + '</ul>' : '') +
      (t.note ? '<p class="muted small">' + esc(t.note) + '</p>' : '') +
      '</article>';
  }

  function renderAccounts() {
    chromeFor(false);
    var el = $('#list'), em = $('#empty');
    var arr = (state.accounts || []).slice();
    if (!arr.length) {
      el.innerHTML = '';
      em.hidden = false;
      $('#emptyTitle').textContent = 'مفيش حسابات مسجلة';
      $('#emptyNote').textContent = 'الحسابات بتتضاف في ملف accounts.json على السيرفر.';
      return;
    }
    em.hidden = true;
    el.innerHTML = arr.map(function (a) {
      var st = a.state || '';
      var badge = st === 'active' ? 'شغال' : (st === 'blocked' ? 'واقف' : 'تحت المراجعة');
      var who = a.handle || a.email || '';
      return '<article class="card facct">' +
        '<div class="fhead"><h3 class="cardtitle">' + esc(a.platform || '') + '</h3>' +
        '<span class="fstat' + (st === 'active' ? ' done' : '') + '">' + esc(badge) + '</span></div>' +
        (who ? '<p class="fmuted">' + esc(who) + '</p>' : '') +
        (a.status ? '<p class="muted small">' + esc(a.status) + '</p>' : '') +
        (a.url ? '<div class="frow"><button class="btn ghost" data-acct="' + esc(a.url) + '">افتح الموقع</button></div>' : '') +
        '</article>';
    }).join('');
  }

  /* ---------------- render ---------------- */
  var PAGE = 15;
  function render() {
    if (state.tab === 'applied') { renderApplied(); return; }
    if (state.tab === 'tasks') { renderTasks(); return; }
    if (state.tab === 'accounts') { renderAccounts(); return; }
    chromeFor(true);
    updateStatus();
    try { if (typeof syncScope === 'function') syncScope(); } catch (e) { }
    var list = items();
    var chips = chipsFor();
    var chipsEl = $('#chips');
    var html = '<button class="chip' + (state.chip === 'all' ? ' active' : '') + '" data-chip="all">الكل</button>';
    html += '<button class="chip' + (state.chip === 'new' ? ' active' : '') + '" data-chip="new">🆕 الجديد</button>';
    chips.forEach(function (c) {
      html += '<button class="chip' + (state.chip === c.key ? ' active' : '') + '" data-chip="' + esc(c.key) + '">' + esc(c.label) + ' <span style="opacity:.6">' + ARN(c.n) + '</span></button>';
    });
    chipsEl.innerHTML = html;

    var el = $('#list');
    if (!list.length) {
      el.innerHTML = '';
      var em = $('#empty');
      em.hidden = false;
      $('#emptyTitle').textContent = state.savedOnly ? 'مفيش وظايف محفوظة' : 'مفيش نتايج هنا';
      $('#emptyNote').textContent = state.savedOnly ? 'دوس النجمة على أي إعلان تحبه يتحفظ هنا.' : 'جرّب كلمة بحث تانية أو شيل الفلتر.';
      return;
    }
    $('#empty').hidden = true;
    if (!state.shown || state.shown < PAGE) state.shown = PAGE;
    var shown = list.slice(0, state.shown);
    el.innerHTML = shown.map(cardHTML).join('');
    if (list.length > shown.length) {
      var sentinel = document.createElement('div');
      sentinel.className = 'sentinel';
      el.appendChild(sentinel);
      if (window.IntersectionObserver) {
        if (state.io) state.io.disconnect();
        state.io = new IntersectionObserver(function (ents) {
          if (ents[0] && ents[0].isIntersecting) {
            state.io.disconnect();
            state.shown += PAGE;
            render();
          }
        }, { rootMargin: '600px' });
        state.io.observe(sentinel);
      }
    }
    // ترجمة تلقائية لللي ناقص، بالتدريج عشان ما نغرقش الشبكة
    var pending = shown.filter(function (j) { return isAr(j) && needsAr(j); }).slice(0, 6);
    if (pending.length) {
      var i = 0;
      (function next() {
        if (i >= pending.length) return;
        var j = pending[i++];
        fillAr(j, function () { refreshCard(j); setTimeout(next, 60); });
      })();
    }
  }


  /* تحديث كارت واحد بعد الترجمة — من غير إعادة رسم القائمة كلها */
  function refreshCard(j) {
    var el = document.querySelector('.card[data-id="' + j.id + '"]');
    if (!el) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = cardHTML(j);
    if (tmp.firstChild) el.parentNode.replaceChild(tmp.firstChild, el);
  }

  var AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  function ARN(x) { return String(x).replace(/[0-9]/g, function (c) { return '٠١٢٣٤٥٦٧٨٩'[+c]; }); }
  function fmtPosted(j) {
    var iso = j.posted_at || j.posted || '';
    var t = Date.parse(iso);
    if (isNaN(t)) return '';
    var d = new Date(t);
    var out = ARN(d.getDate()) + ' ' + AR_MONTHS[d.getMonth()] + ' ' + ARN(d.getFullYear());
    if (j.time_known) {
      var hh = d.getHours(), mm = d.getMinutes();
      var ap = hh < 12 ? 'ص' : 'م';
      var h12 = hh % 12; if (h12 === 0) h12 = 12;
      out += ' · ' + ARN(h12) + ':' + ARN(mm < 10 ? '0' + mm : mm) + ' ' + ap;
    }
    return out;
  }


  var TR_CACHE = {};
  try { TR_CACHE = JSON.parse(localStorage.getItem('shaghly.tr') || '{}'); } catch (e) {}
  function needsAr(j) {
    return (/[A-Za-z]{3}/.test(j.place || '') && !j.place_ar) ||
           (/[A-Za-z]{3}/.test(j.title || '') && !j.title_ar) ||
           (/[A-Za-z]{3}/.test(j.summary || '') && !j.summary_ar);
  }
  function trOne(text) {
    if (!text || !/[A-Za-z]{3}/.test(text)) return Promise.resolve('');
    if (TR_CACHE[text]) return Promise.resolve(TR_CACHE[text]);
    var url = 'https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=ar&dt=t&q=' + encodeURIComponent(text.slice(0, 1400));
    return fetch(url).then(function (r) { return r.json(); }).then(function (d) {
      var out = (d[0] || []).map(function (x) { return x[0]; }).filter(Boolean).join('');
      if (out) { TR_CACHE[text] = out; try { localStorage.setItem('shaghly.tr', JSON.stringify(TR_CACHE)); } catch (e) {} }
      return out;
    }).catch(function () { return ''; });
  }
  function fillAr(j, cb) {
    if (!needsAr(j)) { cb(); return; }
    Promise.all([
      j.title_ar ? Promise.resolve(j.title_ar) : trOne(j.title),
      j.place_ar ? Promise.resolve(j.place_ar) : trOne(j.place),
      j.summary_ar ? Promise.resolve(j.summary_ar) : trOne(j.summary)
    ]).then(function (v) {
      if (v[0]) j.title_ar = v[0];
      if (v[1]) j.place_ar = v[1];
      if (v[2]) j.summary_ar = v[2];
      cb();
    });
  }

  var SOURCE_AR = { wuzzuf: 'وظِّف', forasna: 'فرصنا', akhtaboot: 'اختَبوت', linkedin: 'لينكدإن',
    remotive: 'ريموتيف', remoteok: 'ريموت أوك', arbeitnow: 'أربايت ناو', jobicy: 'جوبيسي', himalayas: 'هيمالاياس', 'li-gulf': 'لينكدإن', bayt: 'بيت.كوم', indeed: 'إنديد',
    tanqeeb: 'تنقيب', bayt: 'بيت.كوم', muse: 'ذا ميوز' };
  function srcLabel(j) { return SOURCE_AR[j.source] || j.source_name || 'المصدر'; }
  function isAr(j) { return !state.arOff[j.id]; }
  function hasEn(j) {
    return /[A-Za-z]{3}/.test((j.title || '') + (j.company || '') + (j.place || '') + (j.summary || ''));
  }

  function cardHTML(j) {
    var saved = !!state.saved[j.id];
    var when = fmtPosted(j);
    return '' +
      '<article class="card" data-id="' + esc(j.id) + '">' +
        '<div class="row1"><h3>' + esc(isAr(j) && j.title_ar ? j.title_ar : j.title) + '</h3>' +
        (when ? '<span class="when">' + esc(when) + '</span>' : '') + '</div>' +
        (j.country ? '<p class="cline">' + esc(j.country) + '</p>' : '') +
        '<p class="meta">' +
          (j.company ? '<b>' + esc(isAr(j) && j.company_ar ? j.company_ar : j.company) + '</b>' : '') +
          ((isAr(j) && j.place_ar ? j.place_ar : j.place) && String(isAr(j) && j.place_ar ? j.place_ar : j.place).trim() !== String(j.country || '').trim()
            ? '<span>' + esc(isAr(j) && j.place_ar ? j.place_ar : j.place) + '</span>' : '') +
          (j.salary ? '<span>' + esc(j.salary) + '</span>' : '') +
        '</p>' +
        '<div class="foot">' +
          '<span class="badge">' + esc(srcLabel(j)) + '</span>' +
          '<span class="spacer"></span>' +
          '<button class="minibtn' + (saved ? ' on' : '') + '" data-save="' + esc(j.id) + '" aria-label="حفظ">' +
            '<svg viewBox="0 0 24 24" width="16" height="16"><path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8L3.5 9.7l5.9-.9z" fill="' + (saved ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"/></svg>' +
          '</button>' +
          cardCTA(j) +
        '</div>' +
      '</article>';
  }

  /* ---------------- لينك الإعلان الأصلي ---------------- */
  function adUrl(j) {
    var u = (j && j.url) ? String(j.url).trim() : '';
    if (!/^https?:\/\//i.test(u)) return '';
    var host = u.replace(/^https?:\/\//i, '').split('/')[0];
    if (host.indexOf('.') < 0 || /\s/.test(u)) return '';
    return u;
  }
  /* ---------------- وسيلة التقديم: إيميل أو واتساب ---------------- */
  var EMAIL_RE = /[A-Za-z0-9._%+\-]+@[A-Za-z0-9.\-]+\.[A-Za-z]{2,}/;
  function contactEmail(j) {
    if (j && j.contact_email) return String(j.contact_email).trim();
    var t = ((j && (j.summary || '')) + ' ' + (j && (j.title || '')) + ' ' + (j && (j.email || '')));
    var m = t.match(EMAIL_RE);
    return m ? m[0] : '';
  }
  /* توحيد الرقم لصيغة wa.me: 01097096357 ← 201097096357 */
  function normPhone(raw) {
    var d = String(raw || '').replace(/\D/g, '');
    if (d.indexOf('00') === 0) d = d.slice(2);
    if (d.length === 11 && d.charAt(0) === '0') d = '20' + d.slice(1);
    return (d.length >= 9 && d.length <= 15) ? d : '';
  }
  function contactPhone(j) {
    if (j && j.contact_phone) { var p0 = normPhone(j.contact_phone); if (p0) return p0; }
    var t = ((j && (j.summary || '')) + ' ' + (j && (j.title || '')) + ' ' + (j && (j.whatsapp || '')));
    /* موبايل مصري مكتوب في نص الإعلان — ده أوضح دليل إن التواصل واتساب */
    var mm = t.match(/(?:\+?20|0020)?(01[0125]\d{8})(?!\d)/);
    if (mm) { var p1 = normPhone(mm[1]); if (p1) return p1; }
    var m = t.match(/(?:\+|00)?\d[\d\s\-()]{7,15}\d/);
    if (!m) return '';
    return normPhone(m[0]);
  }
  function waLink(j) {
    var d = contactPhone(j);
    if (!d) return '';
    var txt = 'السلام عليكم،\nأرغب في التقديم على وظيفة ' + (j.title_ar || j.title || '') +
      (j.company ? (' في ' + (j.company_ar || j.company)) : '') + '.\nسيرتي الذاتية مرفقة.';
    return 'https://wa.me/' + d + '?text=' + encodeURIComponent(txt);
  }
  function mailLink(j) {
    var e = contactEmail(j);
    if (!e) return '';
    var subj = 'التقديم على وظيفة ' + (j.title || '');
    return 'mailto:' + e + '?subject=' + encodeURIComponent(subj);
  }
  function para(t) { return esc(String(t || '').replace(/^[\s\u200f\u200e]+/, '').replace(/[\s\u200f\u200e]+$/, '')).replace(/\n/g, '<br>'); }
  function flat(t) { return esc(String(t || '').replace(/\s+/g, ' ').trim()); }
  function applyTarget(j) { return (j && j.apply_url) ? String(j.apply_url) : adUrl(j); }

  /* زرار تقديم واحد بس: رابط التقديم أولًا، وبعده الإيميل، وبعده واتساب */
  function cardCTA(j) {
    var u = adUrl(j);
    /* قاعدة محمود: أي إعلان تواصله رقم موبايل يبقى زراره واتساب، مش لينك موقع */
    if (contactPhone(j)) return '<button class="applybtn wa" type="button" data-apply="' + esc(j.id) + '">تقديم واتساب</button>';
    if (u) return '<button class="applybtn" type="button" data-open="' + esc(j.id) + '">تقديم</button>';
    if (contactEmail(j)) return '<button class="applybtn" type="button" data-apply="' + esc(j.id) + '">تقديم بالإيميل</button>';
    if (contactPhone(j)) return '<button class="applybtn" type="button" data-apply="' + esc(j.id) + '">تقديم واتساب</button>';
    return '<button class="applybtn off" type="button" disabled aria-disabled="true" title="الإعلان مش منشور بلينك">الرابط مش متاح</button>';
  }

  /* ---------------- detail ---------------- */
  function findJob(id) {
    var d = state.data || { jobs: [] };
    for (var i = 0; i < d.jobs.length; i++) if (d.jobs[i].id === id) return d.jobs[i];
    return null;
  }

  /* الوصف الكامل بيتحمّل مرة واحدة عند أول فتح إعلان، ومش بيتحلّل مع الفيد */
  var DESC = {}, DESC_LOADING = false, DESC_TRIED = false, DESC_WAIT = [];
  /* الوصف الكامل: محاولة واحدة بس — على file:// (جوه الـAPK) الـfetch بيرفض، فبنجيب نفس الملف كـscript.
     لو الاتنين فشلوا بنكمّل بالمقتطف القصير، ومفيش أي إعادة محاولة تلقائية (ده اللي كان بيعمل تجميد). */
  function loadDesc(cb) {
    if (Object.keys(DESC).length) { cb(); return; }
    DESC_WAIT.push(cb);
    if (DESC_LOADING || DESC_TRIED) return;
    DESC_LOADING = true;
    function finish() {
      DESC_LOADING = false; DESC_TRIED = true;
      if (window.__DESC) { DESC = window.__DESC || {}; window.__DESC = null; }
      var q = DESC_WAIT; DESC_WAIT = [];
      q.forEach(function (f) { try { f(); } catch (e) {} });
    }
    function viaScript() {
      var sc = document.createElement('script');
      sc.src = 'desc.js';
      sc.onload = finish;
      sc.onerror = finish;
      document.head.appendChild(sc);
    }
    try {
      fetch('desc.json', { cache: 'force-cache' })
        .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
        .then(function (d) { DESC = d || {}; finish(); })
        .catch(viaScript);
    } catch (e) { viaScript(); }
  }
  function descOf(j) {
    var d = DESC[j.id];
    if (!d) return null;
    var ar = isAr(j) ? (d.a || d.s) : (d.s || d.a);
    return ar || '';
  }

  function openDetail(id) {
    var j = findJob(id); if (!j) return;
    var saved = !!state.saved[j.id];
    var b = $('#detailBody');
    var kv = [];
    var arOn = isAr(j);
    if (j.company) kv.push('<span>الشركة: <b>' + esc(arOn && j.company_ar ? j.company_ar : j.company) + '</b></span>');
    if (j.place) kv.push('<span>المكان: <b>' + esc(arOn && j.place_ar ? j.place_ar : j.place) + '</b></span>');
    if (j.salary) kv.push('<span>الراتب: <b>' + esc(j.salary) + '</b></span>');
    if (j.type) kv.push('<span>النوع: <b>' + esc(j.type) + '</b></span>');
    if (fmtPosted(j)) kv.push('<span>النشر: <b>' + esc(fmtPosted(j)) + '</b></span>' + (j.time_known ? '' : ' <span style="opacity:.7">(الوقت مش معلن من المصدر)</span>'));
    kv.push('<span>المصدر: <b>' + esc(srcLabel(j)) + '</b></span>');

    var actions = '';
    var adU = adUrl(j);
    if (contactEmail(j)) actions += '<button class="btn" data-act="mail">تقديم بالإيميل</button>';
    else if (contactPhone(j)) actions += '<button class="btn wa" data-act="waapply">تقديم واتساب</button>';
    if (adU && j.url_is_search) actions += '<button class="btn" data-act="open">افتح البحث على ' + esc(srcLabel(j)) + '</button>';
    else if (adU) actions += '<button class="btn" data-act="open">تقديم على ' + esc(srcLabel(j)) + '</button>';
    else actions += '<button class="btn off" type="button" disabled aria-disabled="true">' + NO_SOURCE + '</button>';
    if (j.email) actions += '<button class="btn mail" data-act="email">قدّم بالإيميل' + (cvName() ? ' (بالسيرة مرفقة)' : '') + '</button>';
    if (j.whatsapp) actions += '<button class="btn wa" data-act="whatsapp">كلّمهم واتساب</button>';
    if (cvName()) actions += '<button class="btn ghost" data-act="wacv">ابعت السيرة على واتساب</button>';
    actions += '<div class="actionrow">' +
      (hasEn(j) ? '<button class="btn ghost" data-act="translate">' + (isAr(j) ? 'الأصل بالإنجليزي' : 'ترجمة للعربي') + '</button>' : '') +
      '<button class="btn ghost" data-act="share">مشاركة</button>' +
      '<button class="btn ghost" data-act="save">' + (saved ? 'شيل من المحفوظة' : 'حفظ') + '</button>' +
      '</div>';

    b.innerHTML = '<div class="detail">' +
      '<h2>' + esc(isAr(j) && j.title_ar ? j.title_ar : j.title) + '</h2>' +
      '<p class="sub">' + esc([(isAr(j) && j.company_ar ? j.company_ar : j.company), (isAr(j) && j.place_ar ? j.place_ar : j.place)].filter(Boolean).join(' · ')) + '</p>' +
      '<div class="kv">' + kv.join('') + '</div>' +
      '<div class="desc">' + para(descOf(j) || (isAr(j) && j.summary_ar ? j.summary_ar : j.summary) || '') + '</div>' +
      '<div class="actions">' + actions + '</div>' +
      '<p class="srcnote">الإعلان منشور على ' + esc(j.source_name || 'المصدر') + '. لو اللينك مش فاتح، افتحه من المتصفح.</p>' +
      '</div>';
    b.setAttribute('data-job', j.id);
    $('#detail').hidden = false;
    document.body.style.overflow = 'hidden';
    if (j.desc && !descOf(j) && !DESC_TRIED) loadDesc(function () { if (b.getAttribute('data-job') === j.id) openDetail(j.id); });
  }

  function closeSheets() {
    $('#detail').hidden = true; $('#settings').hidden = true;
    document.body.style.overflow = '';
  }

  function openUrl(u) {
    if (!u) return;
    if (window.Native && window.Native.openUrl) { try { window.Native.openUrl(u); return; } catch (e) {} }
    window.open(u, '_blank');
  }
  /* مصدر الوظيفة: لو مفيش رابط سليم بنقول للمستخدم بدل ما نفتح صفحة فاضية */
  var NO_SOURCE = 'مصدر الوظيفة غير متاح';
  function isHttp(u) { return /^https?:\/\//i.test(String(u || '').trim()); }
  function openSource(u) {
    var v = String(u || '').trim();
    if (!isHttp(v)) { toast(NO_SOURCE); return false; }
    openUrl(v);
    return true;
  }
  function sendMail(to, subject, body) {
    if (window.Native && window.Native.mail) { try { window.Native.mail(to || '', subject || '', body || ''); return; } catch (e) {} }
    var href = 'mailto:' + (to || '') + '?subject=' + encodeURIComponent(subject || '') + '&body=' + encodeURIComponent(body || '');
    window.location.href = href;
  }
  function shareText(t) {
    if (navigator.share) { navigator.share({ text: t }).catch(function () {}); return; }
    if (window.Native && window.Native.share) { try { window.Native.share(t); return; } catch (e) {} }
    if (navigator.clipboard) navigator.clipboard.writeText(t).then(function () { toast('اتنسخ'); });
  }
  function yourName() { return state.settings.name || ''; }
  function yourPhone() { return state.settings.phone || ''; }
  function waText(j) {
    var isEn = /[A-Za-z]{3}/.test(j.title);
    if (isEn) return 'Hello, I am applying for the ' + j.title + ' position' + (j.company ? (' at ' + j.company) : '') + '.' + (yourName() ? ('\n' + yourName()) : '') + (yourPhone() ? ('\n' + yourPhone()) : '');
    return 'السلام عليكم، بخصوص وظيفة ' + j.title + (j.company ? (' في ' + j.company) : '') + '.' + (yourName() ? ('\n' + yourName()) : '') + (yourPhone() ? ('\n' + yourPhone()) : '');
  }

  function cvName() {
    try { return (window.Native && window.Native.cvName) ? window.Native.cvName() : (localStorage.getItem('shaghly.cv') || ''); } catch (e) { return ''; }
  }
  window.__onCvSaved = function (name) {
    try { localStorage.setItem('shaghly.cv', name); } catch (e) {}
    var el = document.getElementById('cvInfo');
    if (el) el.textContent = 'محفوظة: ' + name;
    toast('السيرة اتحفظت');
  };

  function toast(msg) {
    var t = $('#toast');
    t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.hidden = true; }, 2400);
  }

  /* ---------------- events ---------------- */
  function bind() {
    $('#tabs').addEventListener('click', function (e) {
      var b = e.target.closest('.tab'); if (!b) return;
      state.tab = b.getAttribute('data-tab'); state.chip = 'all'; state.savedOnly = false; state.shown = PAGE;
      $$('.tab').forEach(function (t) { t.classList.toggle('active', t === b); });
      if (state.tab === 'applied' && (!APL.at || Date.now() - APL.at > 5 * 60 * 1000)) loadApplied(true);
      updateSavedBtn(); render();
    });

    $('#list').addEventListener('click', function (e) {
      var b = e.target.closest('[data-acct]');
      if (b) { e.preventDefault(); openUrl(b.getAttribute('data-acct')); }
    });

    $('#chips').addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      state.chip = b.getAttribute('data-chip'); state.shown = PAGE; render();
    });

    /* زرارين بحث منفصلين: كل واحد بيفتح البحث في نطاقه بس، والنتايج مابتتخلطش */
    var PH = { local: 'ابحث في وظايف مصر والمنصورة', arab: 'ابحث في وظايف الخليج والدول العربية' };
    function setScope(scope) {
      if (scope !== 'local' && scope !== 'arab') return;
      state.tab = scope;
      state.chip = 'all';
      state.q = '';
      state.shown = PAGE;
      var qq = $('#q'); if (qq) { qq.value = ''; qq.placeholder = PH[scope]; }
      try { document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-tab') === scope); }); } catch (e) { }
      try { document.querySelectorAll('.scope').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-scope') === scope); }); } catch (e) { }
      render();
      try { if (qq) qq.focus(); } catch (e) { }
    }
    var sb = $('#scopebar');
    if (sb) sb.addEventListener('click', function (e) {
      var b = e.target.closest('.scope'); if (!b) return;
      e.preventDefault(); setScope(b.getAttribute('data-scope'));
    });
    /* لما يغيّر التاب بإيده، خانة البحث تتكتب بنطاق التاب */
    function syncScope() {
      var t = state.tab === 'local' ? 'local' : (state.tab === 'arab' ? 'arab' : '');
      try { document.querySelectorAll('.scope').forEach(function (b) { b.classList.toggle('active', !!t && b.getAttribute('data-scope') === t); }); } catch (e) { }
      var qq = $('#q'); if (qq && PH[t]) qq.placeholder = PH[t];
    }

    var qi = $('#q');
    var qt = null;
    qi.addEventListener('input', function () {
      state.q = qi.value; state.shown = PAGE;
      clearTimeout(qt); qt = setTimeout(render, 120);
    });

    $('#list').addEventListener('click', function (e) {
      var trb = e.target.closest('[data-tr]');
      if (trb) {
        e.stopPropagation();
        var tid = trb.getAttribute('data-tr');
        state.arOff[tid] = !state.arOff[tid];
        var jj = findJob(tid);
        if (!state.arOff[tid] && jj) { fillAr(jj, render); } else { render(); }
        return;
      }
      var save = e.target.closest('[data-save]');
      if (save) { e.stopPropagation(); toggleSaved(save.getAttribute('data-save')); return; }
      var op = e.target.closest('[data-open]');
      if (op) { e.stopPropagation(); var jo = findJob(op.getAttribute('data-open'));
        if (jo) { recordApplied(jo); openSource(applyTarget(jo)); } return; }
      var ap = e.target.closest('[data-apply]');
      if (ap) { e.stopPropagation(); var jj2 = findJob(ap.getAttribute('data-apply'));
        if (jj2) { recordApplied(jj2); openUrl(mailLink(jj2) || waLink(jj2) || adUrl(jj2)); } return; }
      var apd = e.target.closest('[data-applied-detail]');
      if (apd) { e.stopPropagation(); openAppliedRow(apd.getAttribute('data-applied-detail')); return; }
      var aplo = e.target.closest('[data-applied-open]');
      if (aplo) { e.stopPropagation(); openSource(aplo.getAttribute('data-applied-open')); return; }
      var apc = e.target.closest('[data-applied-id]');
      if (apc) {
        var akey = apc.getAttribute('data-applied-id');
        var arow = aplFind(akey);
        if (arow && arow.url) { openSource(arow.url); return; }   /* الضغط على الإعلان بيفتح الإعلان الأصلي */
        openAppliedRow(akey); return;
      }
      var card = e.target.closest('.card');
      if (card) { openDetail(card.getAttribute('data-id')); }
    });

    $('#btnSaved').addEventListener('click', function () {
      state.savedOnly = !state.savedOnly; state.shown = PAGE; updateSavedBtn(); render();
    });
    $('#btnMode').addEventListener('click', function () {
      state.settings.mode = effectiveMode() === 'dark' ? 'light' : 'dark';
      saveSettings(); applySettings();
    });
    $('#btnSettings').addEventListener('click', function () {
      $('#settings').hidden = false; document.body.style.overflow = 'hidden';
    });
    $$('[data-close]').forEach(function (el) { el.addEventListener('click', closeSheets); });

    $('#settings').addEventListener('click', function (e) {
      var b = e.target.closest('.seg button, .swatches button');
      if (!b) return;
      var seg = b.parentElement;
      var key = seg.getAttribute('data-setting');
      state.settings[key] = b.getAttribute('data-v');
      saveSettings(); applySettings();
    });

    var rf2 = $('#btnRefresh2');
    if (rf2) rf2.addEventListener('click', function () { refreshRemote(false); });

    var cku = $('#btnCheckUpdate');
    if (cku) cku.addEventListener('click', function () { updCheck(true); });

    $('#detailBody').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var act = b.getAttribute('data-act');
      if (act === 'applied-open') { openSource($('#detailBody').getAttribute('data-applied-link') || ''); return; }
      var id = $('#detailBody').getAttribute('data-job');
      var j = findJob(id); if (!j) return;
      if (['apply', 'open', 'mail', 'waapply', 'email', 'whatsapp', 'wacv'].indexOf(act) >= 0) recordApplied(j);
      if (act === 'apply' || act === 'open') {
        var tgt = applyTarget(j) || mailLink(j) || waLink(j);
        if (!tgt) { toast(NO_SOURCE); return; }
        openUrl(tgt);
      }
      if (act === 'mail') openUrl(mailLink(j) || waLink(j));
      if (act === 'waapply') openUrl(waLink(j) || mailLink(j));
      if (act === 'email') {
        var isEn = /[A-Za-z]{3}/.test(j.title);
        var me = yourName() ? ('\n\n' + yourName()) : '';
        var ph = yourPhone() ? ('\n' + yourPhone()) : '';
        var subj, bodyTxt;
        if (isEn) {
          subj = 'Application for ' + j.title + (j.company ? (' - ' + j.company) : '');
          bodyTxt = 'Dear Hiring Team,\n\nI would like to apply for the ' + j.title + ' position'
            + (j.company ? (' at ' + j.company) : '') + '.\nMy CV is attached for your review.\n\n'
            + 'Source: ' + (j.url || '') + '\n\nBest regards,' + me + ph;
        } else {
          subj = 'التقديم على وظيفة ' + j.title + (j.company ? (' - ' + j.company) : '');
          bodyTxt = 'السلام عليكم،\n\nأرغب في التقديم على وظيفة ' + j.title + (j.company ? (' في ' + j.company) : '') + '.\n'
            + 'سيرتي الذاتية مرفقة.\n\nالمصدر: ' + (j.url || '') + '\n\nمع الشكر،' + me + ph;
        }
        if (window.Native && window.Native.applyByEmail) window.Native.applyByEmail(j.email, subj, bodyTxt);
        else sendMail(j.email, subj, bodyTxt);
      }
      if (act === 'whatsapp') openUrl('https://wa.me/' + String(j.whatsapp).replace(/[^0-9]/g, '') + '?text=' + encodeURIComponent(waText(j)));
      if (act === 'wacv') {
        if (window.Native && window.Native.shareCv) window.Native.shareCv(waText(j));
        else toast('مشاركة الملف متاحة في تطبيق الأندرويد');
      }
      if (act === 'share') shareText(j.title + (j.company ? (' — ' + j.company) : '') + (j.url ? ('\n' + j.url) : ''));
      if (act === 'save') { toggleSaved(j.id); openDetail(j.id); }
      if (act === 'translate') {
        state.arOff[j.id] = !state.arOff[j.id];
        if (!state.arOff[j.id]) { fillAr(j, function () { openDetail(j.id); render(); }); }
        else { openDetail(j.id); render(); }
      }
    });

    var rtry = document.getElementById('updRetry');
    if (rtry) rtry.addEventListener('click', function () { updStart(); });
    var brw = document.getElementById('updBrowser');
    if (brw) brw.addEventListener('click', function () { updBrowser(); });
    var cnc = document.getElementById('updCancel');
    if (cnc) cnc.addEventListener('click', function () { updCancel(); });
    document.addEventListener('visibilitychange', function () { if (!document.hidden) updAutoCheck(); });

    var nb = document.getElementById('newbanner');
    if (nb) nb.addEventListener('click', function () {
      nb.hidden = true;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    var nm = $('#yourName'), phEl = $('#yourPhone');
    if (nm) { nm.value = yourName(); nm.addEventListener('input', function () { state.settings.name = nm.value; saveSettings(); }); }
    if (phEl) { phEl.value = yourPhone(); phEl.addEventListener('input', function () { state.settings.phone = phEl.value; saveSettings(); }); }

    var pick = $('#btnPickCv');
    if (pick) pick.addEventListener('click', function () {
      if (window.Native && window.Native.pickCv) window.Native.pickCv();
      else toast('اختيار الملف متاح في تطبيق الأندرويد');
    });
    var cvEl = $('#cvInfo');
    if (cvEl) { var n0 = cvName(); cvEl.textContent = n0 ? ('محفوظة: ' + n0) : 'مفيش سيرة محفوظة'; }

    /* إلغاء آخر تحديث: رجوع فوري للنسخة القديمة المحفوظة جوه التطبيق */
    var cu = $('#btnCancelUpd');
    if (cu) cu.addEventListener('click', function () {
      if (!(window.Native && window.Native.cancelLastUpdate)) { toast('إلغاء التحديث متاح جوه تطبيق الأندرويد'); return; }
      var has = true;
      try { if (window.Native.hasLastUpdate) has = !!window.Native.hasLastUpdate(); } catch (e) { has = true; }
      if (!has) { toast('مفيش نسخة قديمة محفوظة ترجع لها'); return; }
      var r = '';
      try { r = String(window.Native.cancelLastUpdate() || ''); } catch (e) { r = ''; }
      if (r.indexOf('"ok":true') >= 0) {
        toast('رجعت للنسخة اللي قبل التحديث');
        setTimeout(function () { try { location.reload(); } catch (e) {} }, 700);
      } else {
        toast('مقدرتش أرجع النسخة القديمة');
      }
    });
    var lui = $('#lastUpdInfo');
    if (lui) {
      var cvv = '';
      try { cvv = (window.Native && window.Native.codeVersion) ? String(window.Native.codeVersion() || '') : ''; } catch (e) { cvv = ''; }
      lui.textContent = cvv ? ('النسخة الشغّالة دلوقتي: ' + cvv) : 'النسخة الشغّالة: النسخة الأساسية اللي جوه التطبيق';
    }

    var info = $('#appInfo');
    if (info) {
      var v = (window.Native && window.Native.version) ? window.Native.version() : 'ويب';
      info.textContent = 'النسخة ' + v + ' · يعمل على أندرويد والمتصفح';
    }

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheets(); });
  }

  /* ---------------- وظايف تم التقديم عليها ----------------
     السجل بييجي من applied.json على نفس سيرفر الفيد، وأي تقديم بيتعمل من التطبيق
     بيتسجل محليًا كمان (لو السيرفر لسه مايعرفش عنه). الأحدث الأول. */
  var APL = { rows: null, tried: false };

  function aplDate(v) {
    var t = Date.parse(v || '');
    if (!t) return '';
    var d = new Date(t);
    return ARN(d.getDate()) + ' ' + AR_MONTHS[d.getMonth()] + ' ' + ARN(d.getFullYear());
  }
  /* وقت التقديم بالعربي: ٥:٤٢ م — ولو مفيش وقت في الصف مبنزوّدش حاجة */
  function aplTime(r) {
    var raw = (r && (r.applied_at || r.applied_time || r.time || r.applied)) || '';
    var m = String(raw).match(/T(\d{1,2}):(\d{2})/);
    if (!m) return '';
    var h = parseInt(m[1], 10), mi = m[2];
    if (isNaN(h)) return '';
    var pm = h >= 12;
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    var AR = '٠١٢٣٤٥٦٧٨٩';
    var d = function (n) { return String(n).replace(/[0-9]/g, function (c) { return AR[+c]; }); };
    return d(h12) + ':' + d(mi) + ' ' + (pm ? 'م' : 'ص');
  }
  function aplWhen(r) {
    var day = aplDate(r.applied || r.applied_at || r.date);
    var t = aplTime(r);
    return t ? (day ? day + ' · ' + t : t) : day;
  }
  function aplStatus(s) {
    var m = { applied: 'اتقدّم', sent: 'اتقدّم', submitted: 'اتقدّم', interview: 'مقابلة', rejected: 'مرفوض', offer: 'عرض شغل', pending: 'مستني رد', 'under consideration': 'تحت المراجعة', reviewing: 'تحت المراجعة', draft: 'مسودة', withdrawn: 'اتسحب' };
    var k = String(s || 'applied').toLowerCase();
    return m[k] || String(s || 'اتقدّم');
  }
  /* بيقبل أي شكل للملف: job_title/city/country/date_applied/site/posting_url/job_description
     أو الشكل المختصر title/company/place/applied/source/url/desc. */
  function aplNorm(r) {
    if (!r || typeof r !== 'object') return null;
    var g = function () { for (var i = 0; i < arguments.length; i++) { var v = arguments[i]; if (v !== null && v !== undefined && String(v).trim()) return String(v).trim(); } return ''; };
    var url = g(r.url, r.posting_url, r.apply_url);
    var title = g(r.title, r.job_title, r.position);
    var company = g(r.company, r.employer);
    var place = g(r.place, r.location) || [g(r.city), g(r.country)].filter(Boolean).join(' - ');
    var applied = g(r.applied, r.date_applied, r.applied_at, r.date);
    var source = g(r.source, r.site);
    var desc = g(r.desc, r.job_description, r.description, r.text);
    var id = g(r.id, r.job_id) || ('u:' + (url || (title + '|' + company + '|' + applied)));
    return {
      id: id, title: title, title_ar: g(r.title_ar), company: company, place: place, applied: applied,
      source: source, source_name: g(r.source_name) || source, url: url, desc: desc, status: g(r.status) || 'applied',
      applied_at: g(r.applied_at, r.applied_time, r.time)
    };
  }
  function aplLocal() {
    try { return JSON.parse(localStorage.getItem(LS_APPLIED) || '{}') || {}; } catch (e) { return {}; }
  }
  function recordApplied(j) {
    if (!j || !j.id) return;
    try {
      var all = aplLocal();
      if (!all[j.id]) {
        all[j.id] = {
          id: j.id, title: j.title || '', title_ar: j.title_ar || '', company: j.company || '',
          place: j.place || '', applied: new Date().toISOString(), source: j.source || '',
          source_name: j.source_name || '', status: 'applied', url: j.url || ''
        };
        localStorage.setItem(LS_APPLIED, JSON.stringify(all));
      }
    } catch (e) { }
  }
  /* دمج: صفوف السيرفر + الصفوف المحلية، بلا تكرار، الأحدث الأول */
  function aplRows() {
    var byId = {};
    (APL.rows || []).forEach(function (raw) {
      var r = aplNorm(raw);
      if (!r || !(r.title || r.url)) return;
      var hit = matchFeed(r);
      if (hit) r.id = hit.id;   /* الإعلان اللي في الفيد بيفتح صفحته العادية */
      byId[String(r.id)] = r;
    });
    var loc = aplLocal();
    Object.keys(loc).forEach(function (k) {
      if (!byId[k]) byId[k] = aplNorm(loc[k]);
      else if (!byId[k].applied) byId[k].applied = loc[k].applied;
    });
    var arr = Object.keys(byId).map(function (k) { return byId[k]; });
    arr.sort(function (a, b) { return parseTs(b.applied || b.applied_at || b.date) - parseTs(a.applied || a.applied_at || a.date); });
    return arr;
  }
  /* مطابقة صف تقديم بإعلان في الفيد: باللينك الأول، وبعدها بالمسمى + الشركة */
  function matchFeed(r) {
    var d = state.data || { jobs: [] };
    if (r.id && findJob(r.id)) return findJob(r.id);
    var i, j, u = String(r.url || '');
    if (u) { for (i = 0; i < d.jobs.length; i++) { j = d.jobs[i]; if (j.url && String(j.url) === u) return j; if (j.apply_url && String(j.apply_url) === u) return j; } }
    var t = String(r.title || '').toLowerCase(), c = String(r.company || '').toLowerCase();
    if (t && c) {
      for (i = 0; i < d.jobs.length; i++) {
        j = d.jobs[i];
        if (String(j.title || '').toLowerCase() === t && String(j.company || '').toLowerCase() === c) return j;
      }
    }
    return null;
  }
  function loadApplied(force) {
    if (APL.tried && !force) return;
    APL.tried = true;
    APL.at = Date.now();
    fetch(REMOTE_APPLIED + '?t=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.json(); })
      .catch(function () {
        /* file:// جوه التطبيق: fetch ممنوع، فبنجيب نفس الملف كـscript */
        return new Promise(function (res, rej) {
          var sc = document.createElement('script');
          sc.src = REMOTE_APPLIED_JS + '?t=' + Date.now();
          sc.onload = function () { res(window.__APPLIED || []); };
          sc.onerror = function () { rej(new Error('no applied')); };
          document.head.appendChild(sc);
        });
      })
      .then(function (arr) { APL.rows = Array.isArray(arr) ? arr : []; APL.at = Date.now(); if (state.tab === 'applied') render(); })
      .catch(function () { APL.rows = APL.rows || []; if (state.tab === 'applied') render(); });
  }

  /* نص الحالة في تاب «تم التقديم عليها»: «اتقدّم عليا ١٩ ديسمبر» — مش زرار تقديم */
  function aplStateText(r) {
    var st = aplStatus(r && r.status);
    var when = aplDate((r && (r.applied_at || r.applied)) || '');
    if (st === 'اتقدّم') return 'اتقدّم عليا' + (when ? ' ' + when : '');
    return st + (when ? ' · ' + when : '');
  }
  function aplCardHTML(r) {
    var when = aplWhen(r);
    var t = isAr(r) && r.title_ar ? r.title_ar : (r.title || '');
    return '<article class="card" data-applied-id="' + esc(String(r.id || r.url || t)) + '">' +
      '<div class="row1"><h3>' + esc(t) + '</h3>' + (when ? '<span class="when">' + esc(when) + '</span>' : '') + '</div>' +
      '<p class="meta">' + (r.company ? '<b>' + esc(r.company) + '</b>' : '') +
        (r.place ? '<span>' + esc(r.place) + '</span>' : '') + '</p>' +
      '<div class="foot"><span class="badge state">' + esc(aplStateText(r)) + '</span>' +
        '<span class="spacer"></span>' +
        (r.source_name || r.source ? '<span class="badge">' + esc(r.source_name || srcLabel({ source: r.source })) + '</span>' : '') +
      '</div>' +
      '<div class="actionrow">' +
        (isHttp(r.url) ? '<button class="btn small" data-applied-open="' + esc(r.url) + '">افتح الإعلان الأصلي ↗</button>'
                       : '<button class="btn off small" type="button" disabled aria-disabled="true">' + NO_SOURCE + '</button>') +
        '<button class="btn ghost small" data-applied-detail="' + esc(String(r.id || r.url || t)) + '">تفاصيل</button></div>' +
      '</article>';
  }
  function renderApplied() {
    $('#chips').innerHTML = '';
    var rows = aplRows();
    var el = $('#list');
    if (!rows.length) {
      el.innerHTML = '';
      var em = $('#empty');
      em.hidden = false;
      $('#emptyTitle').textContent = 'مفيش وظايف تم التقديم عليها لسه';
      var u1 = $('#updated'); if (u1) u1.textContent = '';
      $('#emptyNote').textContent = 'أي وظيفة تدوس عليها «تقديم» هتتسجّل هنا بترتيب تاريخ التقديم.';
      return;
    }
    $('#empty').hidden = true;
    el.innerHTML = rows.map(aplCardHTML).join('');
    var u0 = $('#updated'); if (u0) u0.textContent = ARN(rows.length) + ' وظيفة قدّمت عليها · الأحدث الأول';
  }
  function aplFind(key) {
    var r = null;
    aplRows().forEach(function (x) { if (String(x.id || x.url || x.title) === String(key)) r = x; });
    return r;
  }
  function openAppliedRow(key) {
    var r = aplFind(key);
    if (!r) return;
    var j = r.id ? findJob(r.id) : null;
    if (j) { openDetail(j.id); return; }   /* نفس صفحة الإعلان بتاعة الفيد */
    var b = $('#detailBody');
    var kv = [];
    if (r.company) kv.push('<span>الشركة: <b>' + esc(r.company) + '</b></span>');
    if (r.place) kv.push('<span>المكان: <b>' + esc(r.place) + '</b></span>');
    var when = aplWhen(r);
    if (when) kv.push('<span>تاريخ التقديم: <b>' + esc(when) + '</b></span>');
    if (r.status) kv.push('<span>الحالة: <b>' + esc(aplStatus(r.status)) + '</b></span>');
    if (r.source || r.source_name) kv.push('<span>المصدر: <b>' + esc(r.source_name || r.source) + '</b></span>');
    var link = r.apply_url || r.url || '';
    var actions = link
      ? '<button class="btn" data-act="applied-open">افتح الإعلان الأصلي</button>'
      : '<button class="btn off" type="button" disabled aria-disabled="true">' + NO_SOURCE + '</button>';
    var body = r.desc || r.description || r.text || '';
    b.innerHTML = '<div class="detail">' +
      '<h2>' + esc(r.title || '') + '</h2>' +
      '<p class="sub">' + esc([r.company, r.place].filter(Boolean).join(' · ')) + '</p>' +
      '<div class="kv">' + kv.join('') + '</div>' +
      '<div class="desc">' + (body ? para(body) : 'الإعلان ده مش في الفيد الحالي، ومفيش نص وصف محفوظ له.') + '</div>' +
      '<div class="actions">' + actions + '</div>' +
      '<p class="srcnote">من سجل التقديمات.</p></div>';
    b.setAttribute('data-job', String(r.id || ''));
    b.setAttribute('data-applied-link', link);
    $('#detail').hidden = false;
    document.body.style.overflow = 'hidden';
  }

  /* ---------------- التحديث من الإنترنت ----------------
     زي تطبيق المكتبة الشاملة: تنبيه ظاهر على الشاشة الرئيسية، والتغييرات جاية من
     ملف النسخة نفسه (changes) مش مكتوبة في الكود، وتنزيل بنسبة وميجا بايت،
     واستكمال لو وقف، وبديل «نزّل من المتصفح» لو التنزيل رفض يكمّل. */
  var UPD = { site: null, has: false, busy: false, dismissed: '', manual: false, last: 0 };
  var UPD_GAP = 0;   /* كل فتح أو رجوع للتطبيق يفحص التحديث — عشان الجديد يبان على طول */
  var LS_UPD_LAST = 'shaghly.upd.last';
  var LS_UPD_AVAIL = 'shaghly.upd.avail';

  function updMB(n) { return (Math.round((n || 0) / 104857.6) / 10).toFixed(1); }
  function updInstalled() {
    try { if (window.Native && window.Native.version) return String(window.Native.version()); } catch (e) { }
    return '';
  }
  function updCode() {
    try {
      if (window.Native && window.Native.updateInfo) {
        var o = JSON.parse(window.Native.updateInfo());
        return (o && +o.versionCode) || 0;
      }
    } catch (e) { }
    return 0;
  }
  function updApkInfo(site) {
    return {
      url: (site && site.apk) || APK_URL,
      size: (site && +site.apkSize) || 0,
      sha256: (site && site.apkSha256) || ''
    };
  }
  /* التغييرات: changes (الشكل الجديد) وإلا notes (الشكل القديم) */
  function updList(site) {
    var a = (site && (site.changes || site.notes)) || [];
    if (typeof a === 'string') a = a.split('\n');
    return a.map(function (x) { return String(x == null ? '' : x).replace(/^\s*[-•*]\s*/, '').trim(); })
            .filter(function (x) { return x.length > 0; });
  }
  function updNewer(site) {
    if (!site || !site.appVersion) return false;
    var mine = updCode();
    if (mine > 0 && site.appVersionCode) return +site.appVersionCode > mine;
    var v = updInstalled();
    return !!v && String(site.appVersion) !== v;
  }
  function updKeep(site) {
    try {
      if (site) localStorage.setItem(LS_UPD_AVAIL, JSON.stringify({
        appVersion: site.appVersion, appVersionCode: site.appVersionCode,
        apk: site.apk, apkSize: site.apkSize, apkSha256: site.apkSha256,
        changes: updList(site)
      }));
      else localStorage.removeItem(LS_UPD_AVAIL);
    } catch (e) { }
  }
  function updRestore() {
    try {
      var c = JSON.parse(localStorage.getItem(LS_UPD_AVAIL) || 'null');
      if (c && c.appVersion && updNewer(c)) { UPD.site = c; UPD.has = true; updPaint(); }
    } catch (e) { }
  }

  /* التنبيه اللي على الشاشة الرئيسية */
  function updPaint() {
    var box = document.getElementById('updnotice');
    if (!box) return;
    var site = UPD.site;
    if (!UPD.has || !site) { box.hidden = true; box.innerHTML = ''; return; }
    var a = updApkInfo(site), list = updList(site).slice(0, 4);
    box.innerHTML =
      '<div class="uh"><span class="ubadge">تحديث</span><span>نسخة جديدة ' + esc(site.appVersion) + '</span></div>' +
      (list.length ? '<ul class="updlist">' + list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="uf"><span class="usz">' + (a.size > 0 ? ('الحجم ' + updMB(a.size) + ' ميجا') : '') + '</span>' +
      '<button class="ugo" id="updNoticeGo">تحديث الآن</button></div>';
    box.hidden = false;
    var go = document.getElementById('updNoticeGo');
    if (go) go.addEventListener('click', function () { updStart(); });
  }

  /* نافذة «فيه نسخة جديدة»: مرة واحدة لكل نسخة في الجلسة */
  function updDialog(site) {
    var ovl = document.getElementById('upddlg');
    if (!ovl || !site) return;
    var a = updApkInfo(site), list = updList(site);
    ovl.innerHTML = '<div class="updcard" role="dialog">' +
      '<h3>فيه نسخة جديدة ' + esc(site.appVersion) + '</h3>' +
      (list.length ? '<ul class="updlist">' + list.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      '<div class="usz">' + (a.size > 0 ? ('هينزل ' + updMB(a.size) + ' ميجا') : '') +
      ' · التحديث مش بيمسح إعداداتك ولا السيرة الذاتية المحفوظة</div>' +
      '<div class="ub"><button class="btn" id="updNow">تحديث الآن</button>' +
      '<button class="btn ghost" id="updLater">ليس الآن</button></div></div>';
    ovl.hidden = false;
    var now = document.getElementById('updNow'), later = document.getElementById('updLater');
    if (now) now.addEventListener('click', function () { updCloseDlg(); updStart(); });
    var skip = function () { UPD.dismissed = String(site.appVersion); updCloseDlg(); };
    if (later) later.addEventListener('click', skip);
    ovl.addEventListener('click', function (e) { if (e.target === ovl) skip(); });
  }
  function updCloseDlg() {
    var o = document.getElementById('upddlg');
    if (o) { o.hidden = true; o.innerHTML = ''; }
  }

  /* شريط النسبة */
  function updProgShow(title) {
    var p = document.getElementById('updprog');
    if (!p) return;
    document.getElementById('updprogT').textContent = title || 'بنزّل التحديث…';
    document.getElementById('updbarI').style.width = '2%';
    document.getElementById('updprogM').textContent = '';
    document.getElementById('updprogB').hidden = true;
    var cbox = document.getElementById('updCancelBox');
    if (cbox) cbox.hidden = false;
    p.hidden = false;
  }
  function updProgHide() {
    var p = document.getElementById('updprog');
    if (p) p.hidden = true;
    var cbox = document.getElementById('updCancelBox');
    if (cbox) cbox.hidden = true;
  }
  function updProgFail(msg, got, tot) {
    var p = document.getElementById('updprog');
    if (!p) return;
    p.hidden = false;
    document.getElementById('updprogT').textContent = msg;
    document.getElementById('updprogM').textContent =
      (got > 0 ? (updMB(got) + ' ميجا اتنزلوا' + (tot > 0 ? (' من ' + updMB(tot)) : '')) : '');
    document.getElementById('updbarI').style.width =
      (tot > 0 && got > 0 ? Math.max(2, Math.min(100, Math.round(got * 100 / tot))) : 100) + '%';
    var cbox2 = document.getElementById('updCancelBox');
    if (cbox2) cbox2.hidden = true;
    document.getElementById('updprogB').hidden = false;
  }

  /* إيقاف التحديث: بيوقف التنزيل فورًا والتطبيق بيفضل زي ما هو */
  function updCancel() {
    if (window.Native && window.Native.cancelUpdate) { try { window.Native.cancelUpdate(); } catch (e) { } }
    UPD.busy = false;
    updProgHide();
    var st = document.getElementById('updState');
    if (st) st.textContent = 'اتوقف التنزيل، التطبيق زي ما هو';
    toast('اتوقف التنزيل، التطبيق زي ما هو');
  }

  function updBrowser() {
    var a = updApkInfo(UPD.site || {});
    openUrl(a.url || APK_URL);
  }
  function updStart() {
    var site = UPD.site;
    if (!site) return;
    updCloseDlg();
    var a = updApkInfo(site);
    if (!(window.Native && window.Native.updateApk)) { updBrowser(); return; }
    UPD.busy = true;
    updProgShow('بنزّل النسخة ' + (site.appVersion || '') + (a.size > 0 ? (' — ' + updMB(a.size) + ' ميجا') : '') + '…');
    try { window.Native.updateApk(a.url, a.sha256, a.size); }
    catch (e) { UPD.busy = false; updProgFail('مش قادر أبدأ التنزيل', 0, a.size); }
  }

  function updCheck(manual) {
    var st = document.getElementById('updState');
    if (!(window.Native && window.Native.updateCheck)) {
      if (manual) {
        toast('فحص التحديث شغّال جوه تطبيق الأندرويد بس');
        if (st) st.textContent = 'الفحص والتنزيل جوه تطبيق الأندرويد.';
      }
      return;
    }
    UPD.manual = !!manual;
    if (manual && st) st.textContent = 'بجرّب أشوف فيه جديد…';
    try { window.Native.updateCheck(REMOTE_VERSION + '?t=' + Date.now()); }
    catch (e) { if (manual) toast('مش قادر أفحص التحديث'); }
  }
  function updAutoCheck() {
    if (!(window.Native && window.Native.updateCheck)) return;
    if (UPD.busy) return;
    var now = Date.now();
    if (now - UPD.last < UPD_GAP) return;
    UPD.last = now;
    try { localStorage.setItem(LS_UPD_LAST, String(now)); } catch (e) { }
    updCheck(false);
  }

  window.__updInfo = function (body, err) {
    var st = document.getElementById('updState');
    var manual = UPD.manual; UPD.manual = false;
    if (err || !body) {
      if (manual) { if (st) st.textContent = 'مش قادر أتأكد من النسخة — اتأكد من النت وجرب تاني'; toast('مش قادر أتأكد من النسخة'); }
      return;
    }
    var site = null;
    try { site = JSON.parse(body); } catch (e) { site = null; }
    if (!site || !site.appVersion) {
      if (manual) { if (st) st.textContent = 'رد الموقع ناقص، فمش ممكن أقولك إنك على آخر نسخة'; toast('رد الموقع ناقص'); }
      return;
    }
    UPD.site = site;
    UPD.has = updNewer(site);
    updKeep(UPD.has ? site : null);
    updPaint();
    var a = updApkInfo(site);
    if (!UPD.has) {
      var cur = updInstalled() || site.appVersion;
      if (st) st.textContent = 'إنت على آخر نسخة (' + cur + ')';
      if (manual) toast('إنت على آخر نسخة (' + cur + ')');
      return;
    }
    if (st) st.textContent = 'فيه نسخة جديدة ' + site.appVersion + (a.size > 0 ? (' · ' + updMB(a.size) + ' ميجا') : '');
    if (manual || UPD.dismissed !== String(site.appVersion)) updDialog(site);
  };
  window.__updProg = function (pct, got, tot) {
    var p = document.getElementById('updprog');
    if (!p || p.hidden) updProgShow();
    var bar = document.getElementById('updbarI'), m = document.getElementById('updprogM');
    if (bar && pct >= 0) bar.style.width = Math.max(2, Math.min(100, pct)) + '%';
    if (m) m.textContent = (pct >= 0 ? (pct + '٪ · ') : '') + updMB(got) + ' ميجا' + (tot > 0 ? (' من ' + updMB(tot)) : '');
  };
  window.__updApk = function (ok, err, got, tot) {
    UPD.busy = false;
    var st = document.getElementById('updState');
    if (ok) {
      updProgHide();
      if (st) st.textContent = 'نزلت النسخة الجديدة — باقي التثبيت';
      toast('نزلت النسخة — اضغط «تثبيت» في الشاشة اللي هتفتح');
      return;
    }
    if (String(err || '') === 'CANCELLED') {
      updProgHide();
      if (st) st.textContent = 'اتوقف التنزيل، التطبيق زي ما هو';
      toast('اتوقف التنزيل، التطبيق زي ما هو');
      return;
    }
    updProgFail('التنزيل وقف' + (err ? (' — ' + err) : ''), got, tot);
    if (st) st.textContent = 'التنزيل وقف — تقدر تكمّل أو تنزّل من المتصفح';
  };

  /* ---------------- boot ---------------- */
  loadSettings(); applySettings(); loadSaved(); bind(); updateSavedBtn();
  try { UPD.last = parseInt(localStorage.getItem(LS_UPD_LAST) || '0', 10) || 0; } catch (e) { UPD.last = 0; }
  updRestore();
  loadApplied();
  loadTasks();
  loadAccounts();
  setTimeout(function () { updAutoCheck(); }, 1200);
  if (state.settings.mode === 'auto') setInterval(function () { applySettings(); }, 60000);
  setInterval(function () { refreshRemote(true); }, 30 * 60 * 1000);
  /* التقديمات بتتكتب من برّه: نحدّثها كل ١٥ دقيقة طول ما التاب مفتوح، وأول ما يفتحه */
  setInterval(function () { if (state.tab === 'applied') loadApplied(true); }, 15 * 60 * 1000);
  loadData();
})();

/* used by the Android back button */
window.__closeSheets = function () {
  var d = document.getElementById('detail'), s = document.getElementById('settings');
  if (d) d.hidden = true;
  if (s) s.hidden = true;
  document.body.style.overflow = '';
};
