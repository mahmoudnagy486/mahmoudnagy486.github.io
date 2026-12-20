/* شفاء — شريط علوي: زرار الوضع (نهاري/ليلي) جنب ترس الإعدادات، في كل صفحة.
   Reusable: no dependencies, no framework. Include the script in <head> and it
   mounts itself on DOMContentLoaded into the page's own header.

   window.SHAFA_TOPBAR_OPTS = {href:'settings.html', label:'الإعدادات', host:'.dhdr'}
   window.SHAFA_TOPBAR.mount(opts)  // manual mount, optional

   Host lookup order: opts.host, '.dhdr' (detail pages), '.hdr', 'header'.
   If the page has no header at all, it creates a small <div class="topbar">.

   الترس والزرار مجموعة واحدة (#shafa-btns) في طرف الشريط: الترس عنده
   margin-inline-start:auto في CSS الموقع، فلو الزرار اتحط لوحده كان بيسيب فراغ
   كبير بينهم. دلوقتي الاتنين جوه صندوق واحد بمسافة ثابتة ٨px، والعنوان بياخد
   باقي المساحة زي ما هو.

   زرار الوضع: حالتين بس، بنفس شكل المكتبة الشاملة — مربع ٤٢px من غير برواز
   وخلفية شفافة، والرمز ☾ في النهاري و☀ في الليلي (الرمز للوضع اللي هتروح له).
   أول دوسة بتقلب للوضع التاني وبتثبّت الاختيار (shafa_mode)، و«تلقائي» بيفضل
   موجود في الإعدادات. */
(function () {
  var GEAR = '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>';
  var SUN = '\u2600';   /* ☀ */
  var MOON = '\u263E';  /* ☾ */
  var BOX = 42;         /* نفس مقاس .icon في المكتبة الشاملة */
  var GLYPH = 24;       /* 1.2em من قاعدة ٢٠px عندهم = ٢٤px */
  var GAP = 8;          /* المسافة بين الترس والزرار */
  var MID = 'shafa-mode', GID = 'shafa-btns';

  function ensureStyle() {
    if (document.getElementById('shafa-modestyle')) return;
    var st = document.createElement('style');
    st.id = 'shafa-modestyle';
    st.textContent =
      /* الصندوق هو اللي بياخد auto margin بدل الترس، فالزرار يفضل لازق فيه */
      '#' + GID + '{display:flex;align-items:center;gap:' + GAP + 'px;margin-inline-start:auto;flex:0 0 auto}' +
      '#' + GID + ' #shafa-gear{margin-inline-start:0;margin-inline-end:0}' +
      '#' + MID + '{width:' + BOX + 'px;height:' + BOX + 'px;border-radius:12px;border:0;background:transparent;display:flex;align-items:center;justify-content:center;font-size:' + GLYPH + 'px;line-height:1;color:var(--ink);flex:0 0 auto;padding:0;margin:0;font-family:inherit;cursor:pointer;-webkit-tap-highlight-color:transparent}' +
      '#' + MID + ':active{background:var(--line)}';
    (document.head || document.documentElement).appendChild(st);
  }

  function tone() {
    try { if (window.SHAFA_THEME && SHAFA_THEME.tone) return SHAFA_THEME.tone(); } catch (e) {}
    return 'light';
  }

  function sync() {
    var b = document.getElementById(MID);
    if (!b) return;
    var dark = tone() === 'dark';
    b.textContent = dark ? SUN : MOON;
    b.dataset.tone = dark ? 'dark' : 'light';
  }

  function flip(e) {
    if (e) e.preventDefault();
    var next = tone() === 'dark' ? 'light' : 'dark';
    try { if (window.SHAFA_THEME && SHAFA_THEME.setMode) SHAFA_THEME.setMode(next); } catch (err) {}
    sync();
  }

  function modeBtn() {
    var b = document.getElementById(MID);
    if (b) return b;
    ensureStyle();
    b = document.createElement('button');
    b.type = 'button';
    b.id = MID;
    b.className = 'modebtn';
    b.setAttribute('aria-label', 'الوضع الليلي أو النهاري');
    b.addEventListener('click', flip);
    return b;
  }

  function group() {
    var g = document.getElementById(GID);
    if (!g) {
      g = document.createElement('div');
      g.id = GID;
    }
    return g;
  }

  function mount(opts) {
    opts = opts || {};
    var host = null;
    try {
      host = (opts.host && document.querySelector(opts.host)) ||
             document.querySelector('.dhdr') ||
             document.querySelector('.hdr') ||
             document.querySelector('header');
    } catch (e) { host = null; }

    ensureStyle();
    var wrap = group();

    /* الصندوق نفسه بيتحط في الشريط (أو في شريط صغير لو الصفحة مفيهاش هيدر) */
    if (host) {
      if (wrap.parentNode !== host) host.appendChild(wrap);
    } else if (wrap.parentNode !== document.body) {
      var bar = document.createElement('div');
      bar.className = 'topbar';
      bar.appendChild(wrap);
      document.body.insertBefore(bar, document.body.firstChild);
    }

    var a = document.getElementById('shafa-gear');
    if (opts.gear !== false) {
      if (!a) {
        a = document.createElement('a');
        a.id = 'shafa-gear';
        a.className = 'iconbtn gearbtn';
        a.href = opts.href || 'settings.html';
        a.setAttribute('aria-label', opts.label || 'الإعدادات');
        a.setAttribute('title', opts.label || 'الإعدادات');
        a.innerHTML = GEAR;
      }
      if (a.parentNode !== wrap) wrap.appendChild(a);
    } else if (a && a.parentNode) {
      a.parentNode.removeChild(a);
      a = null;
    }

    var m = modeBtn();
    if (m.parentNode !== wrap) wrap.insertBefore(m, a || null);

    sync();
    return m;
  }

  window.SHAFA_TOPBAR = { mount: mount, sync: sync };
  document.addEventListener('DOMContentLoaded', function () {
    mount(window.SHAFA_TOPBAR_OPTS || {});
  });
  document.addEventListener('visibilitychange', function () { if (!document.hidden) sync(); });
  window.addEventListener('pageshow', sync);
  if (window.matchMedia) {
    try { matchMedia('(prefers-color-scheme: dark)').addEventListener('change', sync); } catch (e) {}
  }
})();
