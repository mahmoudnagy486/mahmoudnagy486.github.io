/* ملخصاتي — التطبيق. كل حاجة محلية: IndexedDB + محرك التلخيص. */
(function () {
  'use strict';
  var M = globalThis.M;
  var S = {
    view: 'home',
    settings: { theme: 'light', lang: 'ar', fontSize: 17, lineHeight: 1.9, dailyGoal: 20, monthlyGoal: 12, ttsRate: 1.0, apiKey: '', apiModel: '', autoTts: false },
    books: [], summaries: [], notes: [], highlights: [], sessions: [],
    filter: { q: '', cat: 'all', status: 'all', author: '' },
    libMode: 'mine',          // mine | catalog
    currentBook: null, currentSummary: null, currentLevel: 'medium',
    readingStart: 0
  };
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function fmtNum(n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function today() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); }
  function monthKey() { var d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); }
  function uid(p) { return M.db.newId(p); }
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('show');
    clearTimeout(toast._t); toast._t = setTimeout(function () { t.classList.remove('show'); }, 2200);
  }

  var T = {
    ar: {
      home: 'الرئيسية', library: 'مكتبتي', add: 'إضافة كتاب', summaries: 'ملخصاتي', favorites: 'المفضلة',
      stats: 'الإحصائيات', settings: 'الإعدادات', catalog: 'دليل الكتب', myBooks: 'كتبي',
      summarize: 'لخص الكتاب', listen: 'استماع', stop: 'إيقاف', export: 'تصدير', notes: 'ملاحظات',
      highlight: 'تعليم', read: 'اقرأ', search: 'ابحث', all: 'الكل', authors: 'المؤلفون', books: 'كتب',
      noBooks: 'مفيش كتب هنا لسه', addFirst: 'أضف كتابك الأول وابدأ التلخيص', saved: 'اتحفظ',
      brief: 'مختصر', medium: 'متوسط', detailed: 'تفصيلي', ideas: 'أهم الأفكار', quotes: 'اقتباسات',
      recs: 'توصيات', facts: 'معلومات وأرقام', ask: 'اسأل عن الكتاب', askPh: 'اكتب سؤالك عن محتوى الكتاب…',
      answer: 'الإجابة من الكتاب', chapters: 'الفصول', progress: 'الإنجاز', pages: 'صفحة', delete: 'حذف',
      fav: 'أضف للمفضلة', unfav: 'شيل من المفضلة', generating: 'بيتلخص…', done: 'الملخص جاهز'
    },
    en: {
      home: 'Home', library: 'Library', add: 'Add book', summaries: 'Summaries', favorites: 'Favorites',
      stats: 'Statistics', settings: 'Settings', catalog: 'Book guide', myBooks: 'My books',
      summarize: 'Summarize', listen: 'Listen', stop: 'Stop', export: 'Export', notes: 'Notes',
      highlight: 'Highlight', read: 'Read', search: 'Search', all: 'All', authors: 'Authors', books: 'Books',
      noBooks: 'No books yet', addFirst: 'Add your first book and start summarizing', saved: 'Saved',
      brief: 'Brief', medium: 'Medium', detailed: 'Detailed', ideas: 'Key ideas', quotes: 'Quotes',
      recs: 'Recommendations', facts: 'Facts & numbers', ask: 'Ask the book', askPh: 'Ask about this book…',
      answer: 'Answer from the book', chapters: 'Chapters', progress: 'Progress', pages: 'pages', delete: 'Delete',
      fav: 'Add to favorites', unfav: 'Remove from favorites', generating: 'Summarizing…', done: 'Summary ready'
    }
  };
  function t(k) { return (T[S.settings.lang] || T.ar)[k] || k; }

  /* ---------- theme & settings ---------- */
  function applySettings() {
    document.documentElement.setAttribute('data-theme', S.settings.theme);
    var rtl = S.settings.lang !== 'en';
    document.documentElement.setAttribute('dir', rtl ? 'rtl' : 'ltr');
    document.documentElement.setAttribute('lang', rtl ? 'ar' : 'en');
    document.documentElement.style.setProperty('--fs', S.settings.fontSize + 'px');
    document.documentElement.style.setProperty('--lh', S.settings.lineHeight);
    $('#brand-text').innerHTML = (rtl ? 'ملخصاتي' : 'Molakhasaty') + '<small>' + (rtl ? 'تلخيص الكتب' : 'Book summarizer') + '</small>';
  }
  function saveSettings() { M.db.kvSet('settings', S.settings); }
  function loadSettings() {
    return M.db.kvGet('settings', null).then(function (s) {
      if (s) S.settings = Object.assign(S.settings, s);
      applySettings();
    });
  }

  /* ---------- router ---------- */
  var VIEWS = {
    home: renderHome, library: renderLibrary, add: renderAdd, summaries: renderSummaries,
    favorites: renderFavorites, stats: renderStats, settings: renderSettings,
    book: renderBook, summary: renderSummary
  };
  function go(view, arg) {
    if (S.view === 'book' && view !== 'book') stopReadingTimer();
    S.view = view;
    $$('.view').forEach(function (v) { v.classList.remove('active'); });
    var el = $('#view-' + view);
    if (!el) { el = $('#view-home'); view = 'home'; S.view = 'home'; }
    el.classList.add('active');
    $$('.tab').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-go') === view); });
    renderDrawer();
    window.scrollTo({ top: 0 });
    return (VIEWS[view] || renderHome)(arg);
  }
  function renderDrawer() {
    var items = [
      ['home', t('home'), 'M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1Z'],
      ['library', t('library'), 'M5 4h4v16H5zM11 4h4v16h-4zM17 5l3 15'],
      ['add', t('add'), 'M12 5v14M5 12h14'],
      ['summaries', t('summaries'), 'M6 3h9l4 4v14H6zM15 3v4h4M9 12h7M9 16h5'],
      ['favorites', t('favorites'), 'M12 20s-7-4.4-7-9.3A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 7 2.7C19 15.6 12 20 12 20Z'],
      ['stats', t('stats'), 'M5 20V10M12 20V4M19 20v-7'],
      ['settings', t('settings'), 'M12 15.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7ZM19.4 15a7.6 7.6 0 0 0 0-6l1.4-1-1.8-3-1.7.7a7.6 7.6 0 0 0-5.2-3L11.8 1h-3.6l-.3 1.7a7.6 7.6 0 0 0-5.2 3L1 5 0 8l1.4 1a7.6 7.6 0 0 0 0 6L0 16l1.8 3 1.7-.7a7.6 7.6 0 0 0 5.2 3l.3 1.7h3.6l.3-1.7a7.6 7.6 0 0 0 5.2-3l1.7.7 1.8-3Z']
    ];
    $('#drawer-panel').innerHTML = '<div class="row" style="padding:6px 10px 14px"><span class="brand-mark">م</span><div><b>ملخصاتي</b><div class="eyebrow">' + (S.settings.lang === 'en' ? 'Offline book summarizer' : 'تلخيص الكتب — أوفلاين') + '</div></div></div>' +
      items.map(function (it) {
        return '<button class="tab-row ' + (S.view === it[0] ? 'active' : '') + '" data-go="' + it[0] + '"><svg viewBox="0 0 24 24"><path d="' + it[2] + '"/></svg><span>' + it[1] + '</span></button>';
      }).join('');
  }

  /* ---------- data ---------- */
  function loadAll() {
    return Promise.all([M.db.all('books'), M.db.all('summaries'), M.db.all('notes'), M.db.all('highlights'), M.db.all('sessions')])
      .then(function (r) {
        S.books = r[0] || []; S.summaries = r[1] || []; S.notes = r[2] || []; S.highlights = r[3] || []; S.sessions = r[4] || [];
        S.books.sort(function (a, b) {
          var sa = (a.downloaded || a.source === 'builtin' || a.source === 'upload') ? 1 : 0;
          var sb = (b.downloaded || b.source === 'builtin' || b.source === 'upload') ? 1 : 0;
          if (sa !== sb) return sb - sa;
          return (b.lastOpenedAt || b.addedAt || 0) - (a.lastOpenedAt || a.addedAt || 0);
        });
        S.summaries.sort(function (a, b) { return (b.createdAt || 0) - (a.createdAt || 0); });
      });
  }
  function bookById(id) { for (var i = 0; i < S.books.length; i++) if (S.books[i].id === id) return S.books[i]; return null; }
  function summaryFor(bookId) { for (var i = 0; i < S.summaries.length; i++) if (S.summaries[i].bookId === bookId) return S.summaries[i]; return null; }
  function isFav(bookId) { return S.books.some(function (b) { return b.id === bookId && b.favorite; }); }

  function docOf(book) {
    if (book._doc) return book._doc;
    var doc = M.text.build(book.blocks || [], { defaultChapterTitle: (S.settings.lang === 'en' ? 'Beginning' : 'البداية') });
    book._doc = doc;
    return doc;
  }

  /* ---------- boot ---------- */
  function boot() {
    return M.db.open().then(loadSettings).then(loadAll).then(function () {
      bindShell();
      renderDrawer();
      go('home');
      if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      }
    }).catch(function (e) {
      document.body.innerHTML = '<div class="loading">حصلت مشكلة في التشغيل: ' + esc(e && e.message) + '</div>';
    });
  }

  function bindShell() {
    $('#btn-drawer').onclick = function () { $('#drawer').classList.add('open'); };
    document.addEventListener('click', function (e) {
      var close = e.target.closest('[data-close]');
      if (close) { $('#' + close.getAttribute('data-close')).classList.remove('open'); return; }
      var nav = e.target.closest('[data-go]');
      if (nav) {
        $('#drawer').classList.remove('open');
        go(nav.getAttribute('data-go'));
      }
    });
    $('#btn-theme').onclick = function () {
      S.settings.theme = S.settings.theme === 'dark' ? 'light' : 'dark';
      applySettings(); saveSettings();
      if (S.view === 'settings') renderSettings();
    };
  }

  /* ---------- shared bits ---------- */
  function bookRow(b, opts) {
    opts = opts || {};
    var initial = (b.title || '?').trim().charAt(0);
    var prog = Math.round((b.progress || 0) * 100);
    var meta = [];
    if (b.author) meta.push(esc(b.author));
    if (b.categoryLabel) meta.push(esc(b.categoryLabel));
    if (b.chaptersCount) meta.push(b.chaptersCount + ' ' + (S.settings.lang === 'en' ? 'ch.' : 'فصل'));
    if (b.pages) meta.push(fmtNum(b.pages) + ' ' + t('pages'));
    return '<div class="book" data-book="' + b.id + '">' +
      '<div class="book-cover">' + esc(initial) + '</div>' +
      '<div class="book-main"><div class="book-title">' + esc(b.title || 'بدون عنوان') + '</div>' +
      '<div class="book-meta">' + (meta.join(' · ') || '&nbsp;') + '</div>' +
      (opts.desc && b.description ? '<div class="book-desc">' + esc(b.description) + '</div>' : '') +
      (prog > 0 ? '<div class="progress"><i style="width:' + prog + '%"></i></div>' : '') +
      '</div>' +
      '<div class="row" style="gap:6px;flex:none">' +
        '<button class="btn btn-sm" data-book="' + b.id + '">' + (S.settings.lang === 'en' ? 'Read' : 'قراءة') + '</button>' +
        '<button class="btn btn-primary btn-sm" data-summarize="' + b.id + '">' + t('summarize') + '</button>' +
      '</div></div>';
  }

  function emptyBox(text, sub) {
    return '<div class="empty"><svg viewBox="0 0 24 24"><path d="M5 4h9l5 5v11H5z"/><path d="M14 4v5h5"/></svg><div>' + esc(text) + '</div>' + (sub ? '<div class="eyebrow" style="margin-top:6px">' + esc(sub) + '</div>' : '') + '</div>';
  }

  window.MK = { S: S, go: go, boot: boot, toast: toast, t: t, loadAll: loadAll, downloadWikisource: downloadWikisource, summarizeBook: summarizeBook };

  /* ================= الرئيسية ================= */
  function renderHome() {
    var el = $('#view-home');
    var recent = S.books.slice(0, 4);
    var reading = S.books.filter(function (b) { return (b.progress || 0) > 0 && (b.progress || 0) < 1; })
      .sort(function (a, b) { return (b.lastOpenedAt || 0) - (a.lastOpenedAt || 0); })[0];
    var done = S.books.filter(function (b) { return (b.progress || 0) >= 1; }).length;
    var sumCount = S.summaries.length;
    var mins = todayMinutes();
    var goalPct = Math.min(100, Math.round(mins / Math.max(1, S.settings.dailyGoal) * 100));

    el.innerHTML =
      '<div class="hero">' +
        '<div class="eyebrow" style="color:rgba(255,255,255,.8)">' + (S.settings.lang === 'en' ? 'Welcome back' : 'أهلًا بيك') + '</div>' +
        '<h2>' + (reading ? esc(reading.title) : (S.settings.lang === 'en' ? 'Start with a book' : 'ابدأ بكتاب')) + '</h2>' +
        '<p>' + (reading
          ? (S.settings.lang === 'en' ? 'You are ' + Math.round((reading.progress || 0) * 100) + '% through it. Keep going.' : 'خلصت ' + Math.round((reading.progress || 0) * 100) + '% منه. كمّل من حيث ما وقفت.')
          : (S.settings.lang === 'en' ? 'Upload a PDF, EPUB or TXT and get an Arabic summary that never invents anything.' : 'ارفع PDF أو EPUB أو TXT وهتلاقي ملخص عربي منظم — كل جملة فيه من الكتاب نفسه.')) + '</p>' +
        '<div class="row" style="gap:8px;flex-wrap:wrap">' +
          (reading ? '<button class="btn btn-solid" data-open-book="' + reading.id + '">' + (S.settings.lang === 'en' ? 'Continue reading' : 'كمّل القراءة') + '</button>' : '') +
          '<button class="btn" data-go="add">+ ' + t('add') + '</button>' +
          '<button class="btn" data-go="library">' + t('catalog') + '</button>' +
        '</div>' +
      '</div>' +
      '<div class="grid grid-3" style="margin-top:12px">' +
        '<div class="stat"><b>' + fmtNum(S.books.length) + '</b><span>' + (S.settings.lang === 'en' ? 'Books' : 'كتاب') + '</span></div>' +
        '<div class="stat"><b>' + fmtNum(sumCount) + '</b><span>' + (S.settings.lang === 'en' ? 'Summaries' : 'ملخص') + '</span></div>' +
        '<div class="stat"><b>' + fmtNum(mins) + '</b><span>' + (S.settings.lang === 'en' ? 'min today' : 'دقيقة النهاردة') + '</span></div>' +
      '</div>' +
      '<div class="card" style="margin-top:12px"><div class="row"><div style="flex:1"><b>' + (S.settings.lang === 'en' ? 'Daily goal' : 'هدف النهاردة') + '</b>' +
        '<div class="eyebrow">' + (S.settings.lang === 'en' ? mins + ' of ' + S.settings.dailyGoal + ' minutes' : mins + ' من ' + S.settings.dailyGoal + ' دقيقة') + '</div></div>' +
        '<div class="badge badge-ok mono">' + goalPct + '%</div></div>' +
        '<div class="progress" style="margin-top:9px"><i style="width:' + goalPct + '%"></i></div></div>' +
      '<h2 class="h2">' + (S.settings.lang === 'en' ? 'Your books' : 'كتبك') + '</h2>' +
      (recent.length ? '<div class="grid">' + recent.map(function (b) { return bookRow(b, { desc: true }); }).join('') + '</div>'
        : emptyBox(t('noBooks'), t('addFirst'))) +
      '<h2 class="h2">' + (S.settings.lang === 'en' ? 'Latest summaries' : 'آخر الملخصات') + '</h2>' +
      (S.summaries.length ? '<div class="grid">' + S.summaries.slice(0, 3).map(summaryRow).join('') + '</div>'
        : '<div class="card"><div class="eyebrow">' + (S.settings.lang === 'en' ? 'No summaries yet — open a book and press summarize.' : 'مفيش ملخصات لسه — افتح كتاب واضغط «لخص الكتاب».') + '</div></div>') +
      '<div style="height:8px"></div>';
  }

  function summaryRow(s) {
    var b = bookById(s.bookId);
    return '<div class="book" data-open-summary="' + s.id + '">' +
      '<div class="book-cover" style="background:linear-gradient(150deg,#b4690e,#8a4f08)">' + esc((s.levelLabel || 'م').charAt(0)) + '</div>' +
      '<div class="book-main"><div class="book-title">' + esc(b ? b.title : s.bookTitle || 'ملخص') + '</div>' +
      '<div class="book-meta">' + esc(s.levelLabel || '') + ' · ' + (s.stats ? s.stats.chosen + ' ' + (S.settings.lang === 'en' ? 'sentences' : 'جملة') : '') + '</div></div>' +
      '<span class="badge badge-accent">' + esc(s.levelLabel || '') + '</span></div>';
  }

  /* ================= مكتبتي + دليل الكتب ================= */
  function renderLibrary() {
    var el = $('#view-library');
    var cat = (globalThis.CATALOG || { sections: [], books: [] });
    var mode = S.libMode;
    var head =
      '<h1 class="h1">' + t('library') + '</h1>' +
      '<p class="sub">' + (mode === 'mine' ? (S.settings.lang === 'en' ? 'Everything you added, organized.' : 'كل الكتب اللي ضفتها، مرتبة بالمجلد والمؤلف وحالة القراءة.') : (S.settings.lang === 'en' ? 'A guide of public-domain Arabic books. Download yours, then summarize it here.' : 'دليل كتب التراث والأدب. نزّل نسختك من أي مصدر، وبعدين لخصها هنا.')) + '</p>' +
      '<div class="row" style="margin:12px 0 8px;gap:8px">' +
        '<button class="btn ' + (mode === 'mine' ? 'btn-primary' : '') + '" data-libmode="mine">' + t('myBooks') + ' (' + S.books.length + ')</button>' +
        '<button class="btn ' + (mode === 'catalog' ? 'btn-primary' : '') + '" data-libmode="catalog">' + t('catalog') + ' (' + fmtNum(cat.books ? cat.books.length : 0) + ')</button>' +
      '</div>' +
      '<div class="search" style="margin:8px 0"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>' +
      '<input class="input" id="lib-q" placeholder="' + t('search') + '…" value="' + esc(S.filter.q) + '"></div>';

    var body = '';
    if (mode === 'mine') {
      var list = S.books.filter(function (b) {
        if (S.filter.cat !== 'all' && b.category !== S.filter.cat) return false;
        if (S.filter.status === 'reading' && !((b.progress || 0) > 0 && (b.progress || 0) < 1)) return false;
        if (S.filter.status === 'done' && (b.progress || 0) < 1) return false;
        if (S.filter.status === 'new' && (b.progress || 0) > 0) return false;
        if (S.filter.q) {
          var q = S.filter.q.toLowerCase();
          if ((b.title || '').toLowerCase().indexOf(q) === -1 && (b.author || '').toLowerCase().indexOf(q) === -1) return false;
        }
        return true;
      });
      body = '<div class="chips" style="margin-bottom:10px">' +
        [['all', t('all')], ['new', (S.settings.lang === 'en' ? 'Not started' : 'لسه ما بدأتش')], ['reading', (S.settings.lang === 'en' ? 'Reading' : 'بتقرأ')], ['done', (S.settings.lang === 'en' ? 'Finished' : 'خلصت')]]
          .map(function (c) { return '<button class="chip ' + (S.filter.status === c[0] ? 'active' : '') + '" data-status="' + c[0] + '">' + c[1] + '</button>'; }).join('') +
        '</div>' +
        (list.length ? '<div class="grid">' + list.map(function (b) { return bookRow(b, { desc: true }); }).join('') + '</div>'
          : emptyBox(t('noBooks'), t('addFirst')) + '<div style="margin-top:10px"><button class="btn btn-primary btn-block" data-go="add">+ ' + t('add') + '</button></div>');
    } else {
      var sections = cat.sections || [];
      var books = (cat.books || []).slice();
      var builtinTitles = {};
      (cat.builtin || []).forEach(function (x) { builtinTitles[x.t] = 1; });
      function rankOf(b) {
        if (builtinTitles[b.t]) return 0;
        if (S.books.some(function (x) { return x.catalogTitle === b.t || x.title === b.t || (x.title && x.title.indexOf(b.t) === 0); })) return 1;
        if (b.w) return 2;
        return 3;
      }
      books.forEach(function (b, i) { b._r = rankOf(b); b._i = i; });
      books.sort(function (a, b) { return (a._r - b._r) || (a._i - b._i); });
      var q = (S.filter.q || '').trim();
      if (q) {
        var hits = books.filter(function (b) {
          return (b.t || '').indexOf(q) !== -1 || (b.a || '').indexOf(q) !== -1;
        }).slice(0, 120);
        body = '<div class="eyebrow" style="margin-bottom:8px">' + hits.length + ' ' + (S.settings.lang === 'en' ? 'results' : 'نتيجة') + '</div>' +
          '<div class="grid">' + hits.map(function (b) { return catalogRow(b, cat); }).join('') + '</div>';
      } else {
        var bi = (cat.builtin || []);
        body = (bi.length ? '<div class="card" style="margin-bottom:12px;border-color:var(--primary)"><div class="row"><b>' +
          (S.settings.lang === 'en' ? 'Ready inside the app' : 'كتب جاهزة داخل التطبيق') + '</b><span class="spacer"></span><span class="badge badge-ok">' + bi.length + '</span></div>' +
          '<div class="eyebrow" style="margin:6px 0 8px">' + (S.settings.lang === 'en' ? 'Tap Read to open the book, or Summarize — no download.' : 'دوس «قراءة» تفتح الكتاب، أو «لخص الكتاب» يتلخص على طول من غير ما تحمّل حاجة.') + '</div>' +
          bi.map(function (x) {
            return '<div class="list-row"><div style="flex:1;min-width:0"><div class="book-title">' + esc(x.t) + '</div>' +
              '<div class="book-meta">' + esc(x.a) + ' · ' + esc((sections.filter(function (y) { return y.id === x.s; })[0] || {}).name || '') + '</div></div>' +
              '<div class="row" style="gap:6px;flex:none"><button class="btn btn-sm" data-builtin-read="' + x.id + '">' + (S.settings.lang === 'en' ? 'Read' : 'قراءة') + '</button>' +
              '<button class="btn btn-primary btn-sm" data-builtin="' + x.id + '">' + t('summarize') + '</button></div></div>';
          }).join('') + '</div>' : '') +
          '<div class="chips" style="margin-bottom:12px">' + sections.map(function (s) {
          return '<button class="chip ' + (S.filter.cat === s.id ? 'active' : '') + '" data-cat="' + s.id + '">' + esc(s.name) + '</button>';
        }).join('') + '</div>';
        var secId = S.filter.cat === 'all' ? (sections[0] && sections[0].id) : S.filter.cat;
        var sec = sections.filter(function (s) { return s.id === secId; })[0];
        if (sec) {
          var secBooks = books.filter(function (b) { return b.s === secId; });
          var byAuthor = {};
          secBooks.forEach(function (b) { (byAuthor[b.a || 'غير معروف'] = byAuthor[b.a || 'غير معروف'] || []).push(b); });
          var authors = Object.keys(byAuthor).sort(function (a, b) { return byAuthor[b].length - byAuthor[a].length || (a < b ? -1 : 1); });
          body += '<div class="card" style="margin-bottom:10px"><div class="row"><b>' + esc(sec.name) + '</b><span class="spacer"></span>' +
            '<span class="badge">' + secBooks.length + ' ' + (S.settings.lang === 'en' ? 'books' : 'كتاب') + ' · ' + authors.length + ' ' + (S.settings.lang === 'en' ? 'authors' : 'مؤلف') + '</span></div></div>' +
            authors.slice(0, 60).map(function (a) {
              return '<div class="card"><div class="row" style="margin-bottom:6px"><b>' + esc(a) + '</b><span class="spacer"></span><span class="badge">' + byAuthor[a].length + '</span></div>' +
                byAuthor[a].slice(0, 40).map(function (b) { return catalogRow(b, cat); }).join('') + '</div>';
            }).join('');
        }
      }
    }
    el.innerHTML = head + body + '<div style="height:10px"></div>';

    var qEl = $('#lib-q');
    if (qEl) {
      qEl.oninput = function () {
        S.filter.q = qEl.value;
        clearTimeout(renderLibrary._t);
        renderLibrary._t = setTimeout(function () { renderLibrary(); var e2 = $('#lib-q'); if (e2) { e2.focus(); e2.setSelectionRange(e2.value.length, e2.value.length); } }, 220);
      };
    }
  }

  function catalogRow(b, cat) {
    var secName = '';
    (cat.sections || []).forEach(function (s) { if (s.id === b.s) secName = s.name; });
    var ownedRec = S.books.filter(function (x) { return (x.catalogTitle && x.catalogTitle === b.t) || (x.title && b.t && (x.title === b.t || x.title.indexOf(b.t) === 0)); })[0];
    var owned = !!ownedRec;
    var bi = (globalThis.CATALOG.builtin || []).filter(function (x) { return x.t === b.t; })[0];
    var statusBadge = bi ? '<span class="badge badge-ok">مدمج</span>'
      : (owned ? '<span class="badge badge-ok">متحمّل</span>' : '<span class="badge">مش متحمّل</span>');
    return '<div class="book" style="margin:8px 0">' +
      '<div class="book-cover" style="background:linear-gradient(150deg,#3a4a6b,#26314a)">' + esc((b.t || '?').charAt(0)) + '</div>' +
      '<div class="book-main"><div class="book-title">' + esc(b.t) + ' ' + statusBadge + '</div>' +
      '<div class="book-meta">' + esc(b.a || '') + (b.p ? ' · ' + fmtNum(b.p) + ' ' + t('pages') : '') + (secName ? ' · ' + esc(secName) : '') + '</div>' +
      (b.d ? '<div class="book-desc">' + esc(b.d) + '</div>' : '') + '</div>' +
      (bi ? '<div class="row" style="gap:6px;flex:none">' +
          '<button class="btn btn-sm" data-builtin-read="' + bi.id + '">' + (S.settings.lang === 'en' ? 'Read' : 'قراءة') + '</button>' +
          '<button class="btn btn-primary btn-sm" data-builtin="' + bi.id + '">' + t('summarize') + '</button></div>'
        : (owned ? '<div class="row" style="gap:6px;flex:none"><button class="btn btn-sm" data-book="' + ownedRec.id + '">قراءة</button>' +
            '<button class="btn btn-primary btn-sm" data-summarize="' + ownedRec.id + '">' + t('summarize') + '</button></div>'
          : (b.w ? '<div style="flex:none;text-align:center"><button class="btn btn-soft btn-sm" data-download="' + esc(b.t) + '" data-dl-author="' + esc(b.a || '') + '" data-dl-sec="' + esc(b.s || '') + '">تحميل</button>' +
              '<div class="eyebrow" style="font-size:10px;margin-top:3px">ملك عام · ويكي مصدر</div></div>'
            : '<div style="flex:none;text-align:center"><button class="btn btn-sm" data-addcopy="' + esc(b.t) + '" data-author="' + esc(b.a || '') + '">أضف نسختك</button>' +
              '<div class="eyebrow" style="font-size:10px;margin-top:3px">مش متاح قانونيًا للتحميل</div></div>'))) + '</div>';
  }

  /* ================= إضافة كتاب ================= */
  function renderAdd(prefill) {
    var el = $('#view-add');
    prefill = prefill || {};
    el.innerHTML =
      '<h1 class="h1">' + t('add') + '</h1>' +
      '<p class="sub">' + (S.settings.lang === 'en' ? 'PDF, EPUB or TXT. The file never leaves your device.' : 'PDF أو EPUB أو TXT. الملف بيفضل على جهازك، مفيش أي رفع لأي سيرفر.') + '</p>' +
      '<div class="card" style="margin-top:12px">' +
        '<label class="field"><span>' + (S.settings.lang === 'en' ? 'Book file' : 'ملف الكتاب') + '</span>' +
        '<input class="input" type="file" id="file-input" accept=".pdf,.epub,.txt,application/pdf,application/epub+zip,text/plain"></label>' +
        '<label class="field"><span>' + (S.settings.lang === 'en' ? 'Title' : 'اسم الكتاب') + '</span><input class="input" id="f-title" value="' + esc(prefill.title || '') + '" placeholder="' + (S.settings.lang === 'en' ? 'Auto from the file' : 'هيتاخد من الملف لو سيبته فاضي') + '"></label>' +
        '<label class="field"><span>' + (S.settings.lang === 'en' ? 'Author' : 'المؤلف') + '</span><input class="input" id="f-author" value="' + esc(prefill.author || '') + '" placeholder="' + (S.settings.lang === 'en' ? 'Optional' : 'اختياري') + '"></label>' +
        '<label class="field"><span>' + (S.settings.lang === 'en' ? 'Category' : 'القسم') + '</span><select class="input" id="f-cat">' +
          CATEGORIES.map(function (c) { return '<option value="' + c.id + '">' + esc(c.name) + '</option>'; }).join('') + '</select></label>' +
        '<button class="btn btn-primary btn-block" id="btn-extract" disabled>' + (S.settings.lang === 'en' ? 'Extract text' : 'استخرج النص') + '</button>' +
        '<div id="add-status" class="eyebrow" style="margin-top:10px"></div>' +
        '<div id="add-progress" class="progress hidden"><i style="width:0%"></i></div>' +
      '</div>' +
      '<div class="card"><div class="eyebrow">' + (S.settings.lang === 'en' ? 'Tip: for best results use a PDF with a real text layer (not a scan).' : 'ملحوظة: أفضل نتيجة مع PDF فيه طبقة نص حقيقية (مش صورة ممسوحة).') + '</div></div>';
    var fileEl = $('#file-input'), btn = $('#btn-extract');
    fileEl.onchange = function () {
      var f = fileEl.files && fileEl.files[0];
      btn.disabled = !f;
      if (f) {
        var t0 = $('#f-title');
        if (!t0.value) t0.value = f.name.replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ');
        $('#add-status').textContent = f.name + ' · ' + (f.size / 1024 / 1024).toFixed(1) + ' MB';
      }
    };
    btn.onclick = function () { doExtract(fileEl.files[0]); };
  }

  function doExtract(file) {
    var status = $('#add-status'), bar = $('#add-progress');
    bar.classList.remove('hidden');
    var setP = function (p) { bar.firstElementChild.style.width = Math.round(p * 100) + '%'; };
    status.textContent = (S.settings.lang === 'en' ? 'Reading the file…' : 'بيقرأ الملف…');
    M.extract.fromFile(file, setP).then(function (res) {
      status.textContent = (S.settings.lang === 'en' ? 'Text extracted: ' : 'اتقرأ النص: ') + res.blocks.length + ' ' + (S.settings.lang === 'en' ? 'pages' : 'صفحة');
      var title = ($('#f-title').value || res.title || file.name).trim();
      var author = ($('#f-author').value || res.author || '').trim();
      var catId = $('#f-cat').value;
      var doc = M.text.build(res.blocks, { defaultChapterTitle: 'البداية' });
      var book = {
        id: uid('book'), title: title, author: author, category: catId,
        categoryLabel: (CATEGORIES.filter(function (c) { return c.id === catId; })[0] || {}).name || '',
        kind: res.kind, pages: res.pages || res.blocks.length, blocks: res.blocks,
        chaptersCount: doc.chapters.length, sentences: doc.sentences.length,
        addedAt: Date.now(), progress: 0, favorite: false, source: 'upload',
        description: (res.blocks[0] ? res.blocks[0].text.slice(0, 140) : '')
      };
      return M.db.put('books', book).then(function () { return book; });
    }).then(function (book) {
      return loadAll().then(function () {
        toast(t('saved'));
        S.currentBook = book;
        return summarizeBook(book.id);
      });
    }).catch(function (e) {
      var msg = (e && e.code === 'no_text')
        ? (S.settings.lang === 'en' ? 'No readable text found. This looks like a scanned book.' : 'مالقيتش نص مقروء في الملف. يبان كتاب مصور (سكانر) — محتاج PDF فيه نص.')
        : (S.settings.lang === 'en' ? 'Could not read this file.' : 'مقدرتش أقرا الملف ده.');
      status.textContent = msg;
      bar.classList.add('hidden');
    });
  }

  var CATEGORIES = [
    { id: 'religion', name: 'ديني' }, { id: 'history', name: 'تاريخي' }, { id: 'literature', name: 'أدب' },
    { id: 'novel', name: 'روايات' }, { id: 'selfhelp', name: 'تنمية بشرية' }, { id: 'science', name: 'علمي' },
    { id: 'management', name: 'إداري' }, { id: 'language', name: 'لغة' }, { id: 'philosophy', name: 'فلسفة' },
    { id: 'travel', name: 'رحلات' }, { id: 'biography', name: 'سير وتراجم' }, { id: 'other', name: 'غير ذلك' }
  ];

  /* ================= ملخصاتي ================= */
  function renderSummaries() {
    var el = $('#view-summaries');
    el.innerHTML = '<div class="row" style="align-items:flex-start"><div style="flex:1"><h1 class="h1">' + t('summaries') + '</h1>' +
      '<p class="sub">' + (S.settings.lang === 'en' ? 'Every summary is built only from sentences inside the book.' : 'كل ملخص مبني على جمل من الكتاب نفسه — مفيش أي معلومة مخترعة.') + '</p></div>' +
      '<button class="btn btn-primary" id="sum-add" style="flex:none">+ ' + (S.settings.lang === 'en' ? 'Add book' : 'أضف كتاب') + '</button></div>' +
      '<div style="margin-top:12px"></div>' +
      (S.summaries.length ? '<div class="grid">' + S.summaries.map(summaryRow).join('') + '</div>'
        : emptyBox(S.settings.lang === 'en' ? 'No summaries yet' : 'مفيش ملخصات لسه', S.settings.lang === 'en' ? 'Press + to add a book from your device.' : 'دوس + وأضف كتاب من جهازك، وهيتلخص على طول.'));
    var addBtn = $('#sum-add');
    if (addBtn) addBtn.onclick = function () { go('add'); };
  }

  /* ================= التلخيص ================= */
  function summarizeBook(bookId, level) {
    var book = bookById(bookId);
    if (!book) return Promise.resolve();
    level = level || 'medium';
    return new Promise(function (resolve) {
      setTimeout(function () {
        var doc = docOf(book);
        var sum = M.summarize.summarize(doc, level);
        var scored = sum.scored;
        var payload = {
          id: uid('sum'), bookId: book.id, bookTitle: book.title, level: level, levelLabel: sum.levelLabel,
          createdAt: Date.now(), sections: sum.sections, stats: sum.stats,
          ideas: M.summarize.keyIdeas(doc, scored, 10),
          quotes: M.summarize.quotes(doc, scored, 6),
          recs: M.summarize.recommendations(doc, scored, 6),
          facts: M.summarize.facts(doc, scored, 6),
          chapters: M.summarize.chapterSummaries(doc, level),
          terms: M.summarize.topTerms(doc, 12)
        };
        M.db.put('summaries', payload).then(function () { return loadAll(); }).then(function () {
          S.currentSummary = payload; S.currentBook = book;
          go('summary', payload);
          resolve(payload);
        });
      }, 30);
    });
  }

  function renderSummary(sum) {
    if (sum && sum.id) S.currentSummary = sum;
    var s = S.currentSummary;
    var el = $('#view-summary');
    if (!s) { el.innerHTML = emptyBox('مفيش ملخص', ''); return; }
    var book = bookById(s.bookId) || { title: s.bookTitle };
    var lvl = s.level;
    var body = '';

    s.sections.forEach(function (sec) {
      body += '<div class="sec-title">' + esc(sec.title) + (sec.page ? '<span class="ref">ص ' + sec.page + '</span>' : '') + '</div>';
      body += '<div class="sum-body">' + sec.sentences.map(function (x) { return '<p>' + esc(x.text) + '</p>'; }).join('') + '</div>';
    });

    function block(title, arr, cls) {
      if (!arr || !arr.length) return '';
      return '<div class="sec-title">' + title + '</div>' + arr.map(function (x, i) {
        if (cls === 'quote') return '<div class="quote">' + esc(x.text) + '<div class="ref">' + esc(x.chapter || '') + (x.page ? ' · ص ' + x.page : '') + '</div></div>';
        return '<div class="idea"><i>' + (i + 1) + '</i><div>' + esc(x.text) + '<div class="ref">' + esc(x.chapter || '') + (x.page ? ' · ص ' + x.page : '') + '</div></div></div>';
      }).join('');
    }

    el.innerHTML =
      '<div class="row" style="margin-bottom:8px"><button class="icon-btn" data-back="1"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg></button>' +
      '<div style="flex:1;min-width:0"><div class="book-title" style="font-size:17px">' + esc(book.title) + '</div>' +
      '<div class="book-meta">' + esc(book.author || '') + ' · ' + s.stats.chosen + ' ' + (S.settings.lang === 'en' ? 'sentences' : 'جملة') + ' · ' + s.stats.chapters + ' ' + t('chapters') + '</div></div>' +
      '<button class="icon-btn" id="btn-fav"><svg viewBox="0 0 24 24" width="18" height="18" fill="' + (book.favorite ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.8"><path d="M12 20s-7-4.4-7-9.3A4.2 4.2 0 0 1 12 8a4.2 4.2 0 0 1 7 2.7C19 15.6 12 20 12 20Z"/></svg></button></div>' +
      '<div class="chips wrap" style="margin-bottom:6px">' +
        ['brief', 'medium', 'detailed'].map(function (L) {
          return '<button class="chip ' + (lvl === L ? 'active' : '') + '" data-level="' + L + '">' + t(L) + '</button>';
        }).join('') +
        '<button class="chip" id="btn-listen">▶ ' + t('listen') + '</button>' +
        '<button class="chip" id="btn-export">' + t('export') + '</button>' +
        '<button class="chip" id="btn-openbook">' + t('read') + '</button>' +
      '</div>' +
      '<div id="summary-content">' + body +
        block(t('ideas'), s.ideas, 'idea') +
        block(t('quotes'), s.quotes, 'quote') +
        block(t('recs'), s.recs, 'idea') +
        block(t('facts'), s.facts, 'idea') +
      '</div>' +
      '<div class="card" style="margin-top:14px"><b>' + t('ask') + '</b>' +
        '<div class="search" style="margin-top:8px"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="6.5"/><path d="m16 16 4 4"/></svg>' +
        '<input class="input" id="ask-q" placeholder="' + t('askPh') + '"></div>' +
        '<div id="ask-out"></div></div>' +
      '<div style="height:12px"></div>';

    $$('[data-level]', el).forEach(function (b) {
      b.onclick = function () { summarizeBook(s.bookId, b.getAttribute('data-level')); };
    });
    $('#btn-listen').onclick = function () { listenSummary(s); };
    $('#btn-export').onclick = function () { openExportSheet(s, book); };
    $('#btn-openbook').onclick = function () { go('book', s.bookId); };
    $('#btn-fav').onclick = function () {
      var b = bookById(s.bookId); if (!b) return;
      b.favorite = !b.favorite; M.db.put('books', b).then(function () { loadAll().then(function () { renderSummary(s); }); });
    };
    var qEl = $('#ask-q');
    qEl.onkeydown = function (e) { if (e.key === 'Enter') askBook(qEl.value); };
  }

  function askBook(question) {
    var s = S.currentSummary, b = bookById(s.bookId);
    if (!b) return;
    var doc = docOf(b);
    var res = M.summarize.ask(doc, question);
    var out = $('#ask-out');
    if (!res.ok) {
      out.innerHTML = '<div class="answer" style="background:var(--surface2)"><div class="eyebrow">' +
        (S.settings.lang === 'en' ? 'No passage in the book answers this. Nothing was invented.' : 'مالقيتش مقطع في الكتاب يجاوب على السؤال ده. مش هخترع إجابة.') + '</div></div>';
      return;
    }
    out.innerHTML = res.passages.map(function (p) {
      return '<div class="answer"><div class="src">' + t('answer') + ' · ' + esc(p.chapter || '') + (p.page ? ' · ص ' + p.page : '') + '</div>' +
        '<div>' + esc(p.text) + '</div>' + (p.next ? '<div class="eyebrow" style="margin-top:6px">' + esc(p.next) + '</div>' : '') + '</div>';
    }).join('');
  }

  function summaryToText(s, book) {
    var lines = [];
    lines.push((book.title || s.bookTitle) + (book.author ? ' — ' + book.author : ''));
    lines.push('ملخص ' + (s.levelLabel || '') + ' · ' + new Date(s.createdAt).toLocaleDateString('ar-EG'));
    lines.push('');
    s.sections.forEach(function (sec) {
      lines.push('## ' + sec.title);
      sec.sentences.forEach(function (x) { lines.push('• ' + x.text); });
      lines.push('');
    });
    if (s.ideas && s.ideas.length) { lines.push('## أهم الأفكار'); s.ideas.forEach(function (x) { lines.push('• ' + x.text); }); lines.push(''); }
    if (s.quotes && s.quotes.length) { lines.push('## اقتباسات'); s.quotes.forEach(function (x) { lines.push('«' + x.text + '»'); }); lines.push(''); }
    if (s.recs && s.recs.length) { lines.push('## توصيات'); s.recs.forEach(function (x) { lines.push('• ' + x.text); }); lines.push(''); }
    lines.push('— ملخصاتي · ملخص استخلاصي، كل الجمل من الكتاب نفسه.');
    return lines.join('\n');
  }

  function openExportSheet(s, book) {
    var body = $('#sheet-body');
    body.innerHTML = '<div class="sheet-handle"></div><h3 class="h2" style="margin-top:0">' + t('export') + '</h3>' +
      '<button class="btn btn-block" id="ex-txt" style="margin-bottom:8px">TXT — ' + (S.settings.lang === 'en' ? 'text file' : 'ملف نصي') + '</button>' +
      '<button class="btn btn-block" id="ex-pdf" style="margin-bottom:8px">PDF</button>' +
      '<button class="btn btn-block" id="ex-share">' + (S.settings.lang === 'en' ? 'Share text' : 'مشاركة النص') + '</button>';
    $('#sheet').classList.add('open');
    var txt = summaryToText(s, book);
    $('#ex-txt').onclick = function () { saveText((book.title || 'ملخص') + '-ملخص.txt', txt); $('#sheet').classList.remove('open'); };
    $('#ex-pdf').onclick = function () {
      if (globalThis.AndroidExport && AndroidExport.savePdf) { AndroidExport.savePdf((book.title || 'ملخص') + '-ملخص.pdf', txt); }
      else { printPdf(txt, book); }
      $('#sheet').classList.remove('open');
    };
    $('#ex-share').onclick = function () {
      if (globalThis.AndroidExport && AndroidExport.share) AndroidExport.share((book.title || 'ملخص'), txt);
      else if (navigator.share) navigator.share({ title: book.title, text: txt });
      else { saveText('ملخص.txt', txt); }
      $('#sheet').classList.remove('open');
    };
  }

  function saveText(name, text) {
    if (globalThis.AndroidExport && AndroidExport.saveText) { AndroidExport.saveText(name, text); toast('اتحفظ في التنزيلات'); return; }
    var blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 3000);
  }

  function printPdf(txt, book) {
    var w = window.open('', '_blank');
    if (!w) { toast('المتصفح منع نافذة الطباعة'); return; }
    w.document.write('<!doctype html><html dir="rtl" lang="ar"><head><meta charset="utf-8"><title>' + esc(book.title || 'ملخص') + '</title>' +
      '<style>body{font-family:system-ui,Tahoma,sans-serif;line-height:1.9;padding:28px;max-width:760px;margin:auto;color:#111}' +
      'h1{font-size:22px}h2{font-size:17px;margin-top:22px;color:#0d6e63}p{margin:0 0 10px}</style></head><body>' +
      '<h1>' + esc(book.title || '') + '</h1><div>' + esc(txt).replace(/\n## (.*)/g, '<h2>$1</h2>').replace(/\n/g, '<br>') + '</div></body></html>');
    w.document.close();
    setTimeout(function () { w.print(); }, 400);
  }

  function listenSummary(s) {
    if (M.tts.isSpeaking()) { M.tts.stop(); toast(t('stop')); return; }
    var parts = [];
    s.sections.forEach(function (sec) { parts.push(sec.title); sec.sentences.forEach(function (x) { parts.push(x.text); }); });
    M.tts.speak(parts.join('. '), { rate: S.settings.ttsRate, lang: 'ar-SA' });
    toast(S.settings.lang === 'en' ? 'Reading aloud…' : 'بيقرأ بصوت عالي…');
  }

  /* ================= قراءة الكتاب ================= */
  function renderBook(bookId) {
    var b = bookById(bookId);
    var el = $('#view-book');
    if (!b) { el.innerHTML = emptyBox('الكتاب مش موجود', ''); return; }
    S.currentBook = b;
    var doc = docOf(b);
    var chIdx = Math.min(b.chapterIdx || 0, Math.max(0, doc.chapters.length - 1));
    var ch = doc.chapters[chIdx];
    if (!ch) { el.innerHTML = emptyBox('الكتاب فاضي', ''); return; }
    startReadingTimer();
    var sents = doc.sentences.slice(ch.start, ch.end);
    var hls = S.highlights.filter(function (h) { return h.bookId === b.id; });
    var html = sents.map(function (s) {
      var txt = esc(s.text);
      hls.forEach(function (h) {
        if (h.text && txt.indexOf(esc(h.text).slice(0, 40)) !== -1) {
          txt = txt.split(esc(h.text)).join('<span class="hl">' + esc(h.text) + '</span>');
        }
      });
      return '<p>' + txt + '</p>';
    }).join('');
    var prog = doc.chapters.length ? Math.round(((chIdx + 1) / doc.chapters.length) * 100) : 0;
    el.innerHTML =
      '<div class="row" style="margin-bottom:8px"><button class="icon-btn" data-go="library"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg></button>' +
      '<div style="flex:1;min-width:0"><div class="book-title" style="font-size:17px">' + esc(b.title) + '</div><div class="book-meta">' + esc(b.author || '') + ' · ' + (chIdx + 1) + '/' + doc.chapters.length + ' ' + t('chapters') + '</div></div>' +
      '<button class="icon-btn" id="rb-listen"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M4 10v4h3l4 4V6L7 10H4Z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg></button>' +
      '<button class="icon-btn" id="rb-sum"><svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M6 3h9l4 4v14H6z"/></svg></button></div>' +
      '<div class="progress" style="margin-bottom:12px"><i style="width:' + prog + '%"></i></div>' +
      '<div class="sec-title">' + esc(ch.title) + (ch.page ? '<span class="ref">ص ' + ch.page + '</span>' : '') + '</div>' +
      '<div class="sum-body" id="rb-text">' + html + '</div>' +
      '<div class="row" style="justify-content:space-between;margin-top:14px">' +
        '<button class="btn btn-sm" id="rb-prev" ' + (chIdx === 0 ? 'disabled' : '') + '>‹ السابق</button>' +
        '<button class="btn btn-sm btn-soft" id="rb-note">+ ' + t('notes') + '</button>' +
        '<button class="btn btn-sm" id="rb-next" ' + (chIdx >= doc.chapters.length - 1 ? 'disabled' : '') + '>التالي ›</button>' +
      '</div>' +
      (notesFor(b.id).length ? '<div class="card" style="margin-top:12px"><b>' + t('notes') + '</b>' + notesFor(b.id).map(function (n) {
        return '<div class="list-row"><div style="flex:1"><div>' + esc(n.text) + '</div><div class="eyebrow">' + esc(n.chapter || '') + ' · ' + new Date(n.createdAt).toLocaleDateString('ar-EG') + '</div></div>' +
          '<button class="btn btn-ghost btn-sm btn-danger" data-delnote="' + n.id + '">' + t('delete') + '</button></div>';
      }).join('') + '</div>' : '');
    $('#rb-prev').onclick = function () { b.chapterIdx = Math.max(0, chIdx - 1); b.progress = (b.chapterIdx + 1) / doc.chapters.length; b.lastOpenedAt = Date.now(); M.db.put('books', b).then(function () { renderBook(b.id); }); };
    $('#rb-next').onclick = function () { b.chapterIdx = Math.min(doc.chapters.length - 1, chIdx + 1); b.progress = (b.chapterIdx + 1) / doc.chapters.length; b.lastOpenedAt = Date.now(); M.db.put('books', b).then(function () { renderBook(b.id); }); };
    $('#rb-sum').onclick = function () { summarizeBook(b.id); };
    $('#rb-listen').onclick = function () {
      if (M.tts.isSpeaking()) { M.tts.stop(); return; }
      M.tts.speak(sents.map(function (s) { return s.text; }).join('. '), { rate: S.settings.ttsRate, lang: 'ar-SA' });
    };
    $('#rb-note').onclick = function () {
      var body = $('#sheet-body');
      body.innerHTML = '<div class="sheet-handle"></div><h3 class="h2" style="margin-top:0">' + t('notes') + '</h3>' +
        '<textarea class="input" id="note-text" rows="4" placeholder="' + (S.settings.lang === 'en' ? 'Your note…' : 'اكتب ملاحظتك…') + '"></textarea>' +
        '<button class="btn btn-primary btn-block" id="note-save" style="margin-top:10px">' + t('saved') + '</button>';
      $('#sheet').classList.add('open');
      $('#note-save').onclick = function () {
        var txt = $('#note-text').value.trim();
        if (!txt) return;
        M.db.put('notes', { id: uid('note'), bookId: b.id, text: txt, chapter: ch.title, page: ch.page, createdAt: Date.now() })
          .then(function () { return loadAll(); }).then(function () { $('#sheet').classList.remove('open'); renderBook(b.id); toast(t('saved')); });
      };
    };
    $$('[data-delnote]', el).forEach(function (btn) {
      btn.onclick = function () {
        M.db.del('notes', btn.getAttribute('data-delnote')).then(function () { return loadAll(); }).then(function () { renderBook(b.id); });
      };
    });
    // تعليم الفقرات: تحديد نص → حفظ
    $('#rb-text').onmouseup = function () { saveHighlight(b, ch); };
    $('#rb-text').ontouchend = function () { setTimeout(function () { saveHighlight(b, ch); }, 120); };
  }

  function notesFor(bookId) { return S.notes.filter(function (n) { return n.bookId === bookId; }).sort(function (a, b) { return b.createdAt - a.createdAt; }); }

  function saveHighlight(b, ch) {
    var sel = globalThis.getSelection && getSelection();
    if (!sel || sel.isCollapsed) return;
    var txt = String(sel.toString() || '').trim();
    if (txt.length < 12 || txt.length > 400) return;
    M.db.put('highlights', { id: uid('hl'), bookId: b.id, text: txt, chapter: ch.title, page: ch.page, createdAt: Date.now() })
      .then(function () { loadAll(); toast(S.settings.lang === 'en' ? 'Highlighted' : 'اتعلمت'); });
  }

  /* ---------- وقت القراءة ---------- */
  function startReadingTimer() { S.readingStart = Date.now(); }
  function stopReadingTimer() {
    if (!S.readingStart) return;
    var secs = Math.round((Date.now() - S.readingStart) / 1000);
    S.readingStart = 0;
    if (secs < 5 || secs > 7200) return;
    M.db.put('sessions', { id: uid('sess'), day: today(), bookId: S.currentBook ? S.currentBook.id : '', seconds: secs, createdAt: Date.now() }).then(function () { loadAll(); });
  }
  function todayMinutes() {
    var m = 0;
    S.sessions.forEach(function (s) { if (s.day === today()) m += s.seconds; });
    return Math.round(m / 60);
  }
  function monthMinutes() {
    var mk = monthKey(), m = 0;
    S.sessions.forEach(function (s) { if ((s.day || '').indexOf(mk) === 0) m += s.seconds; });
    return Math.round(m / 60);
  }

  /* ================= المفضلة ================= */
  function renderFavorites() {
    var favs = S.books.filter(function (b) { return b.favorite; });
    var notes = S.notes.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 20);
    var hls = S.highlights.slice().sort(function (a, b) { return b.createdAt - a.createdAt; }).slice(0, 20);
    $('#view-favorites').innerHTML = '<h1 class="h1">' + t('favorites') + '</h1>' +
      '<p class="sub">' + (S.settings.lang === 'en' ? 'Favorite books, notes and highlights.' : 'الكتب اللي حفظتها، وملاحظاتك، والفقرات اللي علّمتها.') + '</p>' +
      '<h2 class="h2">' + (S.settings.lang === 'en' ? 'Books' : 'كتب') + '</h2>' +
      (favs.length ? '<div class="grid">' + favs.map(function (b) { return bookRow(b); }).join('') + '</div>' : '<div class="card"><div class="eyebrow">' + (S.settings.lang === 'en' ? 'Nothing yet — tap the heart on a summary.' : 'مفيش حاجة لسه — دوس القلب في شاشة الملخص.') + '</div></div>') +
      '<h2 class="h2">' + t('notes') + '</h2>' +
      (notes.length ? '<div class="card">' + notes.map(function (n) {
        var b = bookById(n.bookId);
        return '<div class="list-row"><div style="flex:1"><div>' + esc(n.text) + '</div><div class="eyebrow">' + esc(b ? b.title : '') + ' · ' + esc(n.chapter || '') + '</div></div></div>';
      }).join('') + '</div>' : '<div class="card"><div class="eyebrow">' + (S.settings.lang === 'en' ? 'No notes yet.' : 'مفيش ملاحظات لسه.') + '</div></div>') +
      '<h2 class="h2">' + (S.settings.lang === 'en' ? 'Highlights' : 'فقرات معلّمة') + '</h2>' +
      (hls.length ? '<div class="card">' + hls.map(function (h) {
        var b = bookById(h.bookId);
        return '<div class="list-row"><div style="flex:1"><div>' + esc(h.text) + '</div><div class="eyebrow">' + esc(b ? b.title : '') + ' · ' + esc(h.chapter || '') + (h.page ? ' · ص ' + h.page : '') + '</div></div></div>';
      }).join('') + '</div>' : '<div class="card"><div class="eyebrow">' + (S.settings.lang === 'en' ? 'Select any sentence while reading to highlight it.' : 'حدد أي جملة وانت بتقرأ عشان تعلّمها.') + '</div></div>');
  }

  /* ---------- تحميل كتاب ملك عام من ويكي مصدر (بيتخزن في التخزين الداخلي بس) ---------- */
  function wsClean(src) {
    var s = String(src);
    // شيل القوالب المتداخلة
    var out = [], depth = 0;
    for (var i = 0; i < s.length; i++) {
      if (s.substr(i, 2) === '{{') { depth++; i++; continue; }
      if (s.substr(i, 2) === '}}' && depth > 0) { depth--; i++; continue; }
      if (depth === 0) out.push(s.charAt(i));
    }
    s = out.join('');
    s = s.replace(/\[\[(?:[^\]|]*\|)?([^\]]*)\]\]/g, '$1');
    s = s.replace(/<ref[^>]*>[\s\S]*?<\/ref>/g, '').replace(/<[^>]+>/g, '');
    s = s.replace(/'{2,}/g, '').replace(/^__.*__$/gm, '');
    s = s.replace(/^=+\s*(.*?)\s*=+$/gm, '## $1');
    s = s.replace(/^[ \t]+/gm, '').replace(/\n{3,}/g, '\n\n');
    return s.trim();
  }

  function blocksFromText(txt) {
    var paras = txt.split(/\n\n+/), blocks = [], buf = [], len = 0, page = 1;
    for (var i = 0; i < paras.length; i++) {
      buf.push(paras[i]); len += paras[i].length;
      if (len > 2600) { blocks.push({ page: page++, text: buf.join('\n\n') }); buf = []; len = 0; }
    }
    if (buf.length) blocks.push({ page: page, text: buf.join('\n\n') });
    return blocks;
  }

  function downloadWikisource(book, onDone) {
    var title = book.t;
    var url = 'https://ar.wikisource.org/w/api.php?action=query&prop=revisions&rvslots=main&rvprop=content&redirects=1&format=json&formatversion=2&origin=*&titles=' + encodeURIComponent(title);
    toast(S.settings.lang === 'en' ? 'Downloading…' : 'بينزّل الكتاب…');
    return fetch(url).then(function (r) {
      if (!r.ok) { var e = new Error('http_' + r.status); e.kind = 'http'; e.status = r.status; throw e; }
      return r.json();
    }).then(function (data) {
      var pages = (data.query && data.query.pages) || [];
      var revs = pages[0] && pages[0].revisions;
      if (!revs || !revs.length) { var e2 = new Error('not_found'); e2.kind = 'missing'; throw e2; }
      var txt = wsClean(revs[0].slots.main.content);
      if (txt.length < 2000) { var e3 = new Error('too_short'); e3.kind = 'short'; throw e3; }
      var blocks = blocksFromText(txt);
      var doc = M.text.build(blocks, { defaultChapterTitle: 'البداية' });
      var rec = {
        id: uid('book'), title: book.t, author: book.a || '', category: book.s || 'other',
        categoryLabel: (CATEGORIES.filter(function (c) { return c.id === (book.s || 'other'); })[0] || {}).name || '',
        kind: 'wikisource', pages: blocks.length, blocks: blocks, chaptersCount: doc.chapters.length,
        sentences: doc.sentences.length, addedAt: Date.now(), progress: 0, favorite: false,
        source: 'download', downloaded: true, catalogTitle: book.t, description: book.d || ''
      };
      return M.db.put('books', rec).then(function () { return loadAll(); }).then(function () {
        toast(S.settings.lang === 'en' ? 'Downloaded — saved in your library' : 'اتحمّل واتحفظ في مكتبتك');
        if (onDone) onDone(rec);
      });
    }).catch(function (e) {
      var kind = e && e.kind;
      var msg;
      if (kind === 'missing') msg = (S.settings.lang === 'en' ? 'Not on the source — use “Add your copy”' : 'مش موجود على المصدر — استخدم «أضف نسختك»');
      else if (kind === 'short') msg = (S.settings.lang === 'en' ? 'Source has no full text for this title — add your copy' : 'المصدر عنده نص ناقص للكتاب ده — استخدم «أضف نسختك»');
      else if (kind === 'http') msg = (S.settings.lang === 'en' ? 'Source refused (HTTP ' + e.status + ') — try again later' : 'المصدر رفض الطلب (HTTP ' + e.status + ') — جرّب بعد شوية');
      else msg = (S.settings.lang === 'en' ? 'No connection — check your network and retry' : 'الشبكة قطعت — اتأكد من الاتصال وجرّب تاني');
      toast(msg);
      if (onDone) onDone(null);
    });
  }

  /* ---------- كتب مدمجة: تتفتح وتتلخص من غير تحميل ---------- */
  function openBuiltin(id, mode) {
    var meta = ((globalThis.CATALOG || {}).builtin || []).filter(function (x) { return x.id === id; })[0];
    if (!meta) return;
    var existing = S.books.filter(function (b) { return b.builtinId === id; })[0];
    if (existing) { if (mode === 'read') go('book', existing.id); else summarizeBook(existing.id); return; }
    toast(S.settings.lang === 'en' ? 'Opening the book…' : 'بيفتح الكتاب…');
    fetch('js/data/books/' + id + '.txt.gz').then(function (r) {
      if (!r.ok) throw new Error('gz_missing');
      return r.arrayBuffer();
    }).then(function (buf) {
      var bytes = new Uint8Array(buf);
      return new TextDecoder('utf-8').decode(globalThis.fflate.gunzipSync(bytes));
    }).catch(function () {
      return fetch('js/data/books/' + id + '.txt').then(function (r) { return r.text(); });
    }).then(function (txt) {
      var paras = txt.split(/\n\n+/), blocks = [], buf = [], len = 0, page = 1;
      for (var i = 0; i < paras.length; i++) {
        buf.push(paras[i]); len += paras[i].length;
        if (len > 2600) { blocks.push({ page: page++, text: buf.join('\n\n') }); buf = []; len = 0; }
      }
      if (buf.length) blocks.push({ page: page, text: buf.join('\n\n') });
      var doc = M.text.build(blocks, { defaultChapterTitle: 'البداية' });
      var book = {
        id: uid('book'), builtinId: id, title: meta.t, author: meta.a, category: meta.s,
        categoryLabel: (CATEGORIES.filter(function (c) { return c.id === meta.s; })[0] || {}).name || '',
        kind: 'txt', pages: blocks.length, blocks: blocks, chaptersCount: doc.chapters.length,
        sentences: doc.sentences.length, addedAt: Date.now(), progress: 0, favorite: false,
        source: 'builtin', description: meta.d || ''
      };
      return M.db.put('books', book).then(function () { return loadAll(); }).then(function () {
        if (mode === 'read') go('book', book.id); else summarizeBook(book.id);
      });
    }).catch(function () { toast(S.settings.lang === 'en' ? 'Could not open the book' : 'مقدرتش أفتح الكتاب'); });
  }

  /* ================= الإحصائيات ================= */
  function renderStats() {
    var done = S.books.filter(function (b) { return (b.progress || 0) >= 1; }).length;
    var reading = S.books.filter(function (b) { return (b.progress || 0) > 0 && (b.progress || 0) < 1; }).length;
    var minsToday = todayMinutes(), minsMonth = monthMinutes();
    var byCat = {};
    S.books.forEach(function (b) { byCat[b.categoryLabel || 'غير ذلك'] = (byCat[b.categoryLabel || 'غير ذلك'] || 0) + 1; });
    var maxCat = 1;
    Object.keys(byCat).forEach(function (k) { if (byCat[k] > maxCat) maxCat = byCat[k]; });
    var days = {};
    S.sessions.forEach(function (s) { days[s.day] = (days[s.day] || 0) + s.seconds; });
    var streak = 0, d = new Date();
    for (var i = 0; i < 400; i++) {
      var key = d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
      if (days[key]) streak++; else if (i > 0) break;
      d.setDate(d.getDate() - 1);
    }
    $('#view-stats').innerHTML = '<h1 class="h1">' + t('stats') + '</h1>' +
      '<p class="sub">' + (S.settings.lang === 'en' ? 'Your reading, measured on this device.' : 'قراءتك، محسوبة على جهازك.') + '</p>' +
      '<div class="grid grid-3" style="margin-top:12px">' +
        '<div class="stat"><b>' + S.books.length + '</b><span>' + (S.settings.lang === 'en' ? 'Books' : 'كتب') + '</span></div>' +
        '<div class="stat"><b>' + done + '</b><span>' + (S.settings.lang === 'en' ? 'Finished' : 'خلصت') + '</span></div>' +
        '<div class="stat"><b>' + S.summaries.length + '</b><span>' + (S.settings.lang === 'en' ? 'Summaries' : 'ملخصات') + '</span></div>' +
      '</div>' +
      '<div class="grid grid-3" style="margin-top:10px">' +
        '<div class="stat"><b>' + minsToday + '</b><span>' + (S.settings.lang === 'en' ? 'min today' : 'دقيقة النهاردة') + '</span></div>' +
        '<div class="stat"><b>' + minsMonth + '</b><span>' + (S.settings.lang === 'en' ? 'min this month' : 'دقيقة الشهر') + '</span></div>' +
        '<div class="stat"><b>' + streak + '</b><span>' + (S.settings.lang === 'en' ? 'day streak' : 'يوم متواصل') + '</span></div>' +
      '</div>' +
      '<div class="card" style="margin-top:12px"><b>' + (S.settings.lang === 'en' ? 'Daily goal' : 'الهدف اليومي') + '</b>' +
        '<div class="progress" style="margin-top:8px"><i style="width:' + Math.min(100, Math.round(minsToday / Math.max(1, S.settings.dailyGoal) * 100)) + '%"></i></div>' +
        '<div class="eyebrow" style="margin-top:6px">' + (S.settings.lang === 'en' ? minsToday + ' of ' + S.settings.dailyGoal + ' minutes' : minsToday + ' من ' + S.settings.dailyGoal + ' دقيقة') + '</div></div>' +
      '<div class="card" style="margin-top:10px"><b>' + (S.settings.lang === 'en' ? 'Monthly goal' : 'الهدف الشهري') + '</b>' +
        '<div class="progress" style="margin-top:8px"><i style="width:' + Math.min(100, Math.round(done / Math.max(1, S.settings.monthlyGoal) * 100)) + '%"></i></div>' +
        '<div class="eyebrow" style="margin-top:6px">' + (S.settings.lang === 'en' ? done + ' of ' + S.settings.monthlyGoal + ' books' : done + ' من ' + S.settings.monthlyGoal + ' كتاب') + '</div></div>' +
      '<div class="card" style="margin-top:10px"><b>' + (S.settings.lang === 'en' ? 'By category' : 'بالتصنيف') + '</b>' +
        (Object.keys(byCat).length ? Object.keys(byCat).map(function (k) {
          return '<div class="bar-row"><span class="lbl">' + esc(k) + '</span><span class="track"><i style="width:' + Math.round(byCat[k] / maxCat * 100) + '%"></i></span><span class="mono">' + byCat[k] + '</span></div>';
        }).join('') : '<div class="eyebrow">' + (S.settings.lang === 'en' ? 'No data yet.' : 'مفيش بيانات لسه.') + '</div>') + '</div>' +
      '<div class="card" style="margin-top:10px"><b>' + (S.settings.lang === 'en' ? 'Reading now' : 'بتقرأ دلوقتي') + '</b>' +
        '<div class="eyebrow" style="margin-top:4px">' + reading + ' ' + (S.settings.lang === 'en' ? 'books in progress' : 'كتاب قيد القراءة') + '</div></div>';
  }

  /* ================= الإعدادات ================= */
  function renderSettings() {
    var el = $('#view-settings');
    var s = S.settings;
    function sw(on, id) { return '<div class="switch ' + (on ? 'on' : '') + '" id="' + id + '"><i></i></div>'; }
    el.innerHTML = '<h1 class="h1">' + t('settings') + '</h1>' +
      '<div class="card" style="margin-top:12px">' +
        '<div class="list-row"><div style="flex:1"><b>' + (s.lang === 'en' ? 'Dark mode' : 'الوضع الليلي') + '</b></div>' + sw(s.theme === 'dark', 'sw-theme') + '</div>' +
        '<div class="list-row"><div style="flex:1"><b>' + (s.lang === 'en' ? 'English interface' : 'واجهة إنجليزي') + '</b><div class="eyebrow">' + (s.lang === 'en' ? 'Switch between Arabic and English' : 'بدّل بين العربي والإنجليزي') + '</div></div>' + sw(s.lang === 'en', 'sw-lang') + '</div>' +
      '</div>' +
      '<div class="card"><b>' + (s.lang === 'en' ? 'Reading' : 'القراءة') + '</b>' +
        '<label class="field"><span>' + (s.lang === 'en' ? 'Font size' : 'حجم الخط') + ' — <span id="fs-val">' + s.fontSize + '</span></span>' +
        '<input class="range" type="range" min="14" max="26" step="1" id="rg-fs" value="' + s.fontSize + '"></label>' +
        '<label class="field"><span>' + (s.lang === 'en' ? 'Line spacing' : 'تباعد السطور') + ' — <span id="lh-val">' + s.lineHeight + '</span></span>' +
        '<input class="range" type="range" min="1.5" max="2.4" step="0.1" id="rg-lh" value="' + s.lineHeight + '"></label>' +
      '</div>' +
      '<div class="card"><b>' + (s.lang === 'en' ? 'Listening' : 'الاستماع') + '</b>' +
        '<label class="field"><span>' + (s.lang === 'en' ? 'Speed' : 'سرعة القراءة') + ' — <span id="rt-val">' + s.ttsRate + '</span></span>' +
        '<input class="range" type="range" min="0.6" max="1.6" step="0.1" id="rg-rate" value="' + s.ttsRate + '"></label>' +
        '<div class="eyebrow">' + (M.tts.nativeAvailable() ? (s.lang === 'en' ? 'Using the phone\'s built-in text-to-speech engine.' : 'بيستخدم محرك النطق المدمج في أندرويد.') : (s.lang === 'en' ? 'Uses the browser speech engine.' : 'بيستخدم محرك النطق بتاع المتصفح.')) + '</div>' +
      '</div>' +
      '<div class="card"><b>' + (s.lang === 'en' ? 'Goals' : 'الأهداف') + '</b>' +
        '<label class="field"><span>' + (s.lang === 'en' ? 'Daily minutes' : 'دقايق في اليوم') + '</span><input class="input" type="number" min="5" max="240" id="in-daily" value="' + s.dailyGoal + '"></label>' +
        '<label class="field"><span>' + (s.lang === 'en' ? 'Books per month' : 'كتب في الشهر') + '</span><input class="input" type="number" min="1" max="60" id="in-monthly" value="' + s.monthlyGoal + '"></label>' +
      '</div>' +
      '<div class="card"><b>' + (s.lang === 'en' ? 'Optional: generative summary' : 'اختياري: تلخيص توليدي') + '</b>' +
        '<div class="eyebrow" style="margin:6px 0 8px">' + (s.lang === 'en'
          ? 'Off by default. The app works fully without it. If you add a key, only then would text be sent to that provider.'
          : 'مقفول افتراضيًا والتطبيق شغال كامل من غيره. لو حطيت مفتاح، ساعتها بس النص بيتبعت للمزوّد اللي تختاره.') + '</div>' +
        '<label class="field"><span>API key</span><input class="input" id="in-key" dir="ltr" value="' + esc(s.apiKey) + '" placeholder="sk-…"></label>' +
        '<div class="eyebrow">' + (s.apiKey ? '⚠️ ' + (s.lang === 'en' ? 'A key is saved. Generative mode is still not used by the offline engine.' : 'فيه مفتاح محفوظ. المحرك المحلي مش بيستخدمه.') : (s.lang === 'en' ? 'No key — everything stays offline.' : 'مفيش مفتاح — كل حاجة أوفلاين.')) + '</div>' +
      '</div>' +
      '<div class="card"><b>' + (s.lang === 'en' ? 'Data' : 'البيانات') + '</b>' +
        '<div class="list-row"><div style="flex:1"><b>' + S.books.length + '</b> ' + (s.lang === 'en' ? 'books' : 'كتاب') + ' · <b>' + S.summaries.length + '</b> ' + (s.lang === 'en' ? 'summaries' : 'ملخص') + '</div>' +
        '<button class="btn btn-sm btn-danger" id="btn-clear">' + (s.lang === 'en' ? 'Clear all' : 'امسح كل حاجة') + '</button></div>' +
        '<div class="eyebrow" style="margin-top:8px">' + (s.lang === 'en' ? 'Everything is stored on this device only. Nothing is uploaded.' : 'كل حاجة متخزنة على الجهاز بس. مفيش أي رفع.') + '</div>' +
      '</div>' +
      '<div class="card"><b>ملخصاتي</b><div class="eyebrow" style="margin-top:6px">' +
        (s.lang === 'en' ? 'Version ' : 'الإصدار ') + (globalThis.APP_VERSION || '1.0.0') + ' · ' +
        (s.lang === 'en' ? 'Offline Arabic extractive summarizer. No ads, no watermark.' : 'محرك تلخيص استخلاصي عربي، أوفلاين. مفيش إعلانات ولا علامة مائية.') + '</div></div>' +
      '<div style="height:12px"></div>';

    $('#sw-theme').onclick = function () { s.theme = s.theme === 'dark' ? 'light' : 'dark'; applySettings(); saveSettings(); renderSettings(); };
    $('#sw-lang').onclick = function () { s.lang = s.lang === 'en' ? 'ar' : 'en'; applySettings(); saveSettings(); renderSettings(); renderDrawer(); };
    $('#rg-fs').oninput = function () { s.fontSize = +this.value; $('#fs-val').textContent = this.value; applySettings(); saveSettings(); };
    $('#rg-lh').oninput = function () { s.lineHeight = +this.value; $('#lh-val').textContent = this.value; applySettings(); saveSettings(); };
    $('#rg-rate').oninput = function () { s.ttsRate = +this.value; $('#rt-val').textContent = this.value; saveSettings(); };
    $('#in-daily').onchange = function () { s.dailyGoal = Math.max(5, +this.value || 20); saveSettings(); };
    $('#in-monthly').onchange = function () { s.monthlyGoal = Math.max(1, +this.value || 12); saveSettings(); };
    $('#in-key').onchange = function () { s.apiKey = this.value.trim(); saveSettings(); renderSettings(); };
    $('#btn-clear').onclick = function () {
      if (!confirm(s.lang === 'en' ? 'Delete all books, summaries and notes?' : 'تمسح كل الكتب والملخصات والملاحظات؟')) return;
      Promise.all(['books', 'summaries', 'notes', 'highlights', 'sessions'].map(function (st) {
        return M.db.all(st).then(function (rows) { return Promise.all(rows.map(function (r) { return M.db.del(st, r.id); })); });
      })).then(function () { return loadAll(); }).then(function () { renderSettings(); toast('اتمسح'); });
    };
  }

  /* ================= أحداث عامة ================= */
  document.addEventListener('click', function (e) {
    var el;
    if ((el = e.target.closest('[data-book]'))) { go('book', el.getAttribute('data-book')); return; }
    if ((el = e.target.closest('[data-open-book]'))) { go('book', el.getAttribute('data-open-book')); return; }
    if ((el = e.target.closest('[data-summarize]'))) { e.stopPropagation(); summarizeBook(el.getAttribute('data-summarize')); return; }
    if ((el = e.target.closest('[data-open-summary]'))) {
      var s = S.summaries.filter(function (x) { return x.id === el.getAttribute('data-open-summary'); })[0];
      if (s) { S.currentSummary = s; go('summary', s); }
      return;
    }
    if ((el = e.target.closest('[data-libmode]'))) { S.libMode = el.getAttribute('data-libmode'); S.filter.q = ''; S.filter.cat = 'all'; renderLibrary(); return; }
    if ((el = e.target.closest('[data-status]'))) { S.filter.status = el.getAttribute('data-status'); renderLibrary(); return; }
    if ((el = e.target.closest('[data-cat]'))) { S.filter.cat = el.getAttribute('data-cat'); renderLibrary(); return; }
    if ((el = e.target.closest('[data-download]'))) {
      var tb = el.getAttribute('data-download');
      el.disabled = true; el.textContent = '…';
      downloadWikisource({ t: tb, a: el.getAttribute('data-dl-author'), s: el.getAttribute('data-dl-sec') }, function (rec) {
        if (S.libMode === 'catalog') { renderLibrary(); return; }
        el.disabled = false; el.textContent = 'تحميل';
      });
      return;
    }
    if ((el = e.target.closest('[data-builtin-read]'))) { openBuiltin(el.getAttribute('data-builtin-read'), 'read'); return; }
    if ((el = e.target.closest('[data-builtin]'))) { openBuiltin(el.getAttribute('data-builtin')); return; }
    if ((el = e.target.closest('[data-addcopy]'))) {
      go('add', { title: el.getAttribute('data-addcopy'), author: el.getAttribute('data-author') });
      toast(S.settings.lang === 'en' ? 'Pick your copy of this book' : 'اختار ملف نسختك من الكتاب ده');
      return;
    }
    if ((el = e.target.closest('[data-back]'))) { go('home'); return; }
  });

  globalThis.addEventListener('beforeunload', function () { stopReadingTimer(); });
  document.addEventListener('visibilitychange', function () { if (document.hidden) stopReadingTimer(); else if (S.view === 'book') startReadingTimer(); });

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
