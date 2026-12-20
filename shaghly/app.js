/* شغلى — واجهة التطبيق */
(function () {
  'use strict';

  var REMOTE_DATA = 'https://shaghly-data2.surge.sh/jobs.json';
  var REMOTE_VERSION = 'https://shaghly-data2.surge.sh/app/version.json';
  var APK_URL = 'https://shaghly-data2.surge.sh/app/shaghly.apk';
  var VERSION_URL = 'https://shaghly-data2.surge.sh/app/version.json';
  var LS_SET = 'shaghly.settings.v1';
  var LS_CACHE = 'shaghly.cache.v1';
  var LS_SAVED = 'shaghly.saved.v1';

  var state = {
    tab: 'arab',
    q: '',
    chip: 'all',
    savedOnly: false,
    shown: 0,
    data: null,
    saved: {},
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
      n === 1 ? 'نزل إعلان جديد' : (n + ' إعلانات جديدة ظهرت');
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
    if (state.chip !== 'all') {
      list = list.filter(function (j) {
        return (j.country_key === state.chip) || (j.tag_key === state.chip);
      });
    }
    if (state.chip === 'new') {
      var cut = Date.now() - 48 * 3600 * 1000;
      list = list.filter(function (j) { return parseTs(j.posted_at || j.posted) >= cut; });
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

  /* ---------------- render ---------------- */
  var PAGE = 15;
  function render() {
    var list = items();
    var chips = chipsFor();
    var chipsEl = $('#chips');
    var html = '<button class="chip' + (state.chip === 'all' ? ' active' : '') + '" data-chip="all">الكل</button>';
    html += '<button class="chip' + (state.chip === 'new' ? ' active' : '') + '" data-chip="new">🆕 الجديد</button>';
    chips.forEach(function (c) {
      html += '<button class="chip' + (state.chip === c.key ? ' active' : '') + '" data-chip="' + esc(c.key) + '">' + esc(c.label) + ' <span style="opacity:.6">' + c.n + '</span></button>';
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
  function fmtPosted(j) {
    var iso = j.posted_at || j.posted || '';
    var t = Date.parse(iso);
    if (isNaN(t)) return '';
    var d = new Date(t);
    var out = d.getDate() + ' ' + AR_MONTHS[d.getMonth()] + ' ' + d.getFullYear();
    if (j.time_known) {
      var hh = d.getHours(), mm = d.getMinutes();
      var ap = hh < 12 ? 'ص' : 'م';
      var h12 = hh % 12; if (h12 === 0) h12 = 12;
      out += ' · ' + h12 + ':' + (mm < 10 ? '0' + mm : mm) + ' ' + ap;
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
      if (v[2]) j.place_ar = v[2];
      if (v[3]) j.summary_ar = v[3];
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
  function contactPhone(j) {
    var raw = (j && j.contact_phone) ? String(j.contact_phone) : '';
    var t = raw || ((j && (j.summary || '')) + ' ' + (j && (j.whatsapp || '')));
    var m = t.match(/(?:\+|00)?\d[\d\s\-()]{7,15}\d/);
    if (!m) return '';
    var d = m[0].replace(/\D/g, '');
    if (d.length < 9 || d.length > 15) return '';
    if (d.indexOf('00') === 0) d = d.slice(2);
    return d;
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
    if (fmtPosted(j)) kv.push('<span>النشر: <b>' + esc(fmtPosted(j)) + '</b></span>' + (j.time_known ? '' : ' <span style="opacity:.7">(تاريخ النشر غير معلن من المصدر)</span>'));
    kv.push('<span>المصدر: <b>' + esc(srcLabel(j)) + '</b></span>');

    var actions = '';
    var adU = adUrl(j);
    if (contactEmail(j)) actions += '<button class="btn" data-act="mail">تقديم بالإيميل</button>';
    else if (contactPhone(j)) actions += '<button class="btn wa" data-act="waapply">تقديم واتساب</button>';
    if (adU && j.url_is_search) actions += '<button class="btn" data-act="open">افتح البحث على ' + esc(srcLabel(j)) + '</button>';
    else if (adU) actions += '<button class="btn" data-act="open">تقديم على ' + esc(srcLabel(j)) + '</button>';
    else actions += '<button class="btn off" type="button" disabled aria-disabled="true">الرابط مش متاح</button>';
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
      updateSavedBtn(); render();
    });

    $('#chips').addEventListener('click', function (e) {
      var b = e.target.closest('.chip'); if (!b) return;
      state.chip = b.getAttribute('data-chip'); state.shown = PAGE; render();
    });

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
      if (op) { e.stopPropagation(); var jo = findJob(op.getAttribute('data-open')); if (jo) openUrl(applyTarget(jo)); return; }
      var ap = e.target.closest('[data-apply]');
      if (ap) { e.stopPropagation(); var jj2 = findJob(ap.getAttribute('data-apply'));
        if (jj2) openUrl(mailLink(jj2) || waLink(jj2) || adUrl(jj2)); return; }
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

    $('#btnRefresh2').addEventListener('click', function () { refreshRemote(false); });

    $('#btnCheckUpdate').addEventListener('click', function () { updCheck(true); });

    $('#detailBody').addEventListener('click', function (e) {
      var b = e.target.closest('[data-act]'); if (!b) return;
      var id = $('#detailBody').getAttribute('data-job');
      var j = findJob(id); if (!j) return;
      var act = b.getAttribute('data-act');
      if (act === 'apply' || act === 'open') openUrl(applyTarget(j) || mailLink(j) || waLink(j));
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

    var info = $('#appInfo');
    if (info) {
      var v = (window.Native && window.Native.version) ? window.Native.version() : 'ويب';
      info.textContent = 'النسخة ' + v + ' · يعمل على أندرويد والمتصفح';
    }

    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheets(); });
  }

  /* ---------------- التحديث من الإنترنت ----------------
     زي تطبيق المكتبة الشاملة: تنبيه ظاهر على الشاشة الرئيسية، والتغييرات جاية من
     ملف النسخة نفسه (changes) مش مكتوبة في الكود، وتنزيل بنسبة وميجا بايت،
     واستكمال لو وقف، وبديل «نزّل من المتصفح» لو التنزيل رفض يكمّل. */
  var UPD = { site: null, has: false, busy: false, dismissed: '', manual: false, last: 0 };
  var UPD_GAP = 5 * 60 * 1000;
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
    p.hidden = false;
  }
  function updProgHide() {
    var p = document.getElementById('updprog');
    if (p) p.hidden = true;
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
    document.getElementById('updprogB').hidden = false;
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
    updProgShow('بنزّل النسخة ' + (site.appVersion || '') + '…');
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
    updProgFail('التنزيل وقف' + (err ? (' — ' + err) : ''), got, tot);
    if (st) st.textContent = 'التنزيل وقف — تقدر تكمّل أو تنزّل من المتصفح';
  };

  /* ---------------- boot ---------------- */
  loadSettings(); applySettings(); loadSaved(); bind(); updateSavedBtn();
  try { UPD.last = parseInt(localStorage.getItem(LS_UPD_LAST) || '0', 10) || 0; } catch (e) { UPD.last = 0; }
  updRestore();
  setTimeout(function () { updAutoCheck(); }, 1200);
  if (state.settings.mode === 'auto') setInterval(function () { applySettings(); }, 60000);
  setInterval(function () { refreshRemote(true); }, 30 * 60 * 1000);
  loadData();
})();

/* used by the Android back button */
window.__closeSheets = function () {
  var d = document.getElementById('detail'), s = document.getElementById('settings');
  if (d) d.hidden = true;
  if (s) s.hidden = true;
  document.body.style.overflow = '';
};
