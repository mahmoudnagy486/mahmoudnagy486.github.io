/* مخازن — engine */
(function () {

  /* شبكة أمان: أى خطأ غير متوقع يظهر فى شريط أحمر بدل ما الشاشة تبيض.
     من غير كده الخطأ بيقتل الرسم كله والمستخدم بيشوف صفحة فاضية. */
  /* نسخ بيتأكد إن اللى فى الحافظة هو النص كله */
  function copyVerify(txt, done) {
    var settled = false;
    function finish(ok) { if (settled) return; settled = true; try { done(!!ok); } catch (eF) { } }
    function verify() {
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          /* قراءة الحافظة ساعات بتعلّق (محتاجة صلاحية) — بنستنى ٢ ثانية وبعدها بنقول دوس Ctrl+C */
          var to = setTimeout(function () { finish(false); }, 2000);
          navigator.clipboard.readText().then(function (t2) {
            clearTimeout(to);
            finish(String(t2 || '').replace(/\s+/g, '') === String(txt).replace(/\s+/g, ''));
          }, function () { clearTimeout(to); finish(false); });
          return;
        }
      } catch (e) { }
      finish(false);
    }
    var wrote = false;
    var guard = setTimeout(function () { finish(false); }, 3500);
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(txt).then(function () { clearTimeout(guard); verify(); }, function () { clearTimeout(guard); try { document.execCommand('copy'); } catch (e2) { } verify(); });
        wrote = true;
      }
    } catch (e) { }
    if (!wrote) { try { document.execCommand('copy'); } catch (e3) { } verify(); }
  }
  /* أول ما تفتح الإعدادات: رفع هادى عشان السيرفر يبقى حامل آخر نسخة قبل ما الكود يظهر */
  var mkPushAt = 0;
  function mkPushSoon() {
    if (Date.now() - mkPushAt < 60000) return;
    mkPushAt = Date.now();
    try { if (window.SYNC && window.SYNC.hasCode && window.SYNC.hasCode() && window.SYNC.pushNow) window.SYNC.pushNow(); } catch (e) { }
  }
  function mkFatal(msg) {
    try {
      var d = document.getElementById('mkFatal');
      if (!d) {
        d = document.createElement('div');
        d.id = 'mkFatal';
        d.style.cssText = 'position:fixed;left:8px;right:8px;bottom:8px;z-index:99999;background:#8a1c1c;' +
          'color:#fff;padding:10px 12px;border-radius:12px;font-size:12px;line-height:1.6;direction:rtl';
        document.body.appendChild(d);
      }
      d.textContent = 'حصل خطأ: ' + msg;
    } catch (e) { }
  }
  /* أى خطأ إنجليزى من فك ضغط الكود ما يوصلش للشريط الأحمر — بنحوّله لرسالة عربية مفهومة */
  function arErr(m) {
    var s = String(m || '');
    if (/compressed data|DecompressionStream|CompressionStream|gunzip|invalid distance|unexpected end|incorrect header|not valid|invalid character/i.test(s)) {
      return 'الكود ناقص أو مش سليم — انسخه كامل من «انسخ كود النسخة» على الجهاز التاني.';
    }
    return s;
  }
  window.addEventListener('error', function (e) {
    var m = (e && e.message) ? e.message : 'خطأ غير معروف';
    if (e && e.lineno) m += ' (سطر ' + e.lineno + ')';
    mkFatal(arErr(m));
  });
  window.addEventListener('unhandledrejection', function (e) {
    var r = e && e.reason;
    if (r && r.mk && window.SYNC && window.SYNC.codeMsg) { mkFatal(window.SYNC.codeMsg(r)); return; }
    mkFatal(arErr(r && r.message ? r.message : String(r || 'وعد فشل')));
  });

  var syncReveal = 0;
  'use strict';
  if (!Element.prototype.closest) {
    Element.prototype.closest = function (sel) {
      var el = this;
      while (el && el.nodeType === 1) {
        if (el.matches ? el.matches(sel) : (el.msMatchesSelector && el.msMatchesSelector(sel))) return el;
        el = el.parentElement;
      }
      return null;
    };
  }
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var AR_D = '٠١٢٣٤٥٦٧٨٩';

  var S = {
    theme: 'grid', night: 'auto', font: 'Cairo', size: 2, digits: 'ar', last: null,
    notify: { on: false, times: ['08:00'] }, done: [], fsBody: 18, fsHead: 24, notes: { on: false, times: ['09:00'] }, name: '', ph: {}
  };

  /* fallback for the web preview (no Android bridge) */
  var NATIVE = (typeof Native !== 'undefined') ? Native : null;
  if (!NATIVE) {
    window.Native = {
      version: function () { return window.MK_VERSION || '4.6'; },
      fetchText: function () { return ''; },
      openUrl: function (u) { try { window.open(u, '_blank'); } catch (e) { } },
      goBack: function () { },
      exitApp: function () { },
      saveTopics: function () { },
      notifyState: function () { return '{"enabled":false,"times":[]}'; },
      setProfile: function () { },
      setNotify: function (j) { try { return j; } catch (e) { return ''; } }
    };
    NATIVE = window.Native;
  }
  function appVersion() {
    try { return String(NATIVE.version() || window.MK_VERSION || '4.6'); } catch (e) { return String(window.MK_VERSION || '4.6'); }
  }
  /* رقم النسخة بيتعرض بأرقام لاتينى لأنه معرّف تقنى */
  function verTxt(v) { return String(v == null ? appVersion() : v); }

  var UPDATE_HOSTS = [
    'https://mahmoudnagy486.github.io/makhazen/',
    'https://mahmoudnagy486.github.io/makhazen/'
  ];
  var UP_URL = UPDATE_HOSTS[1] + 'version.json';
  var APK_URL = UPDATE_HOSTS[1] + 'makhazen.apk';
  var UPD = { busy: false, xhr: null, msg: '', host: '' };

  /* ===== تحديث المحتوى: إشعار جوه التطبيق + تنزيل الملفات المتغيرة بس ===== */
  function updOff() { try { return localStorage.getItem('mk_upd_off') === '1'; } catch (e) { return false; } }
  function updSeen() { try { return localStorage.getItem('mk_upd_seen') || ''; } catch (e) { return ''; } }
  function fmtSize(b) {
    b = +b || 0;
    if (b >= 1048576) return digits(String((b / 1048576).toFixed(1))) + ' ميجا';
    return digits(String(Math.max(1, Math.round(b / 1024)))) + ' كيلو';
  }
  function imgCache() { try { return JSON.parse(localStorage.getItem('mk_imgc') || '{}'); } catch (e) { return {}; } }
  function imgManLocal() {
    var m = {};
    var ship = window.__IMG_MAN || {};
    for (var k in ship) m[k] = (ship[k] && ship[k].h) ? ship[k].h : ship[k];
    try {
      var add = JSON.parse(localStorage.getItem('mk_img_man') || '{}');
      for (var k2 in add) m[k2] = add[k2];
    } catch (e) { }
    return m;
  }
  function patchImgs(root) {
    var c = imgCache(), n = 0;
    (root || document).querySelectorAll('img[src]').forEach(function (im) {
      var src = im.getAttribute('src');
      if (!src || src.indexOf('data:') === 0) return;
      if (c[src]) { im.setAttribute('src', c[src]); n++; }
    });
    return n;
  }
  function bootContentVer() {
    try {
      if (!localStorage.getItem('mk_bundle_ver')) localStorage.setItem('mk_bundle_ver', String(window.__APP_CONTENT || '1'));
    } catch (e) { }
  }

  function showUpdCard(info) {
    var old = document.getElementById('upcard');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var cv = String(info.content || '');
    try { localStorage.setItem('mk_upd_seen', cv); } catch (e) { }
    var d = document.createElement('div');
    d.id = 'upcard'; d.className = 'upcard';
    var sz = info.bundleSize ? fmtSize(info.bundleSize) : '';
    d.innerHTML = '<div class="uc-h"><span class="uc-i">\u2b06</span><div class="uc-t">فيه تحديث محتوى جديد</div></div>' +
      '<div class="uc-s">' + (sz ? 'حجمه ' + sz + ' — ' : '') + 'مش محتاج تثبيت، بيتنزّل جوه التطبيق</div>' +
      '<div class="upbar" data-upbar hidden><i style="width:0%"></i></div>' +
      '<div class="uc-a"><button class="btn sm" id="upc-go">تنزيل التحديث</button><button class="btn ghost sm" id="upc-later">بعدين</button></div>';
    document.body.appendChild(d);
    setTimeout(function () { d.classList.add('in'); }, 30);
    var g = document.getElementById('upc-go'), l = document.getElementById('upc-later');
    if (g) g.addEventListener('click', function () { UPD.info = info; upBarShow(0); contentUpdate(); });
    if (l) l.addEventListener('click', function () { d.classList.remove('in'); setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 300); });
    // حجم الصور الجديدة (لو فيه مانيفست) — بيحدّث السطر بعد ما يجيب الفرق
    upFetch('imgs.json', function (raw) {
      var man = null; try { man = JSON.parse(raw); } catch (e) { man = null; }
      if (!man) return;
      var loc = imgManLocal(), add = 0, cnt = 0;
      for (var k in man) { if (!loc[k] || loc[k] !== (man[k] && man[k].h)) { add += (+(man[k] && man[k].s) || 0); cnt++; } }
      if (cnt) {
        var total = (+info.bundleSize || 0) + add;
        var el = d.querySelector('.uc-s');
        if (el) el.innerHTML = 'حجمه ' + fmtSize(total) + ' (' + digits(String(cnt)) + ' صورة جديدة) — مش محتاج تثبيت';
        info.imgDelta = cnt; info.imgBytes = add;
      }
    }, function () { });
  }

  function bootCheck() {
    if (updOff()) return;
    upFetch('version.json', function (raw) {
      var info = null;
      try { info = JSON.parse(raw); } catch (e) { return; }
      if (!info || !info.content) return;
      UPD.info = info;
      var cv = String(info.content);
      if (cmpVer(cv, bundleVer() || '0') > 0 && updSeen() !== cv) showUpdCard(info);
    }, function () { });
  }


  function upFetch(path, cb, onErr, onProgress) {
    var i = 0;
    function next() {
      if (i >= UPDATE_HOSTS.length) { if (onErr) onErr(); return; }
      var url = UPDATE_HOSTS[i++] + path + (path.indexOf('?') >= 0 ? '&' : '?') + 't=' + Date.now();
      var xhr = new XMLHttpRequest();
      UPD.xhr = xhr;
      xhr.open('GET', url, true);
      xhr.timeout = 20000;
      if (onProgress) {
        xhr.onprogress = function (e) {
          try { if (e && e.lengthComputable && e.total) onProgress(e.loaded / e.total); } catch (e2) { }
        };
      }
      xhr.onload = function () {
        UPD.xhr = null;
        if (xhr.status >= 200 && xhr.status < 300 && xhr.responseText) { UPD.host = url.split('/makhazen/')[0] + '/makhazen/'; cb(xhr.responseText); }
        else next();
      };
      xhr.onerror = function () { UPD.xhr = null; next(); };
      xhr.ontimeout = function () { UPD.xhr = null; next(); };
      xhr.send();
    }
    next();
  }

  function loadSettings() {
    try {
      var raw = localStorage.getItem('makhazen.settings');
      if (raw) {
        var o = JSON.parse(raw);
        for (var k in o) if (o.hasOwnProperty(k)) S[k] = o[k];
      }
    } catch (e) { }
  }
  /* ---------- كتابة آمنة: التقدم عمره ما يفشل فى صمت ---------- */
  function storeWarn() {
    try {
      if (document.getElementById('storewarn')) return;
      var d = document.createElement('div');
      d.id = 'storewarn';
      d.style.cssText = 'position:fixed;bottom:10px;left:10px;right:10px;background:#7a1f1f;color:#fff;padding:9px 12px;border-radius:12px;font-size:12px;line-height:1.6;z-index:9999;box-shadow:0 6px 20px rgba(0,0,0,.35)';
      d.textContent = 'مش قادر أحفظ تقدمك — مساحة التخزين على الجهاز مليانة. اقفل التطبيق وافتحه تاني، ولو الحكاية اتكررت بلّغني.';
      document.body.appendChild(d);
    } catch (e) { }
  }
  function freeSpace() {
    try { if (localStorage.getItem('mk_imgc')) localStorage.removeItem('mk_imgc'); } catch (e) { }
    try { if (localStorage.getItem('mk_bundle_prev')) localStorage.removeItem('mk_bundle_prev'); } catch (e) { }
  }
  function safeSet(k, v, critical) {
    try { localStorage.setItem(k, v); return true; } catch (e) { }
    freeSpace();
    try { localStorage.setItem(k, v); return true; } catch (e2) { }
    try { localStorage.removeItem('mk_bundle'); localStorage.setItem(k, v); return true; } catch (e3) { }
    if (critical) storeWarn();
    return false;
  }
  function saveSettings() {
    safeSet('makhazen.settings', JSON.stringify(S), true);
  }

  function firstWord(s) {
    var t = String(s || '').trim().split(/\s+/)[0];
    return t === 'undefined' ? '' : t;
  }
  function userName() {
    var n = (S.name || '').trim();
    return n ? n : 'صاحبي';
  }
  function nextPhrase(kind) {
    var arr = (window.PHRASES && window.PHRASES[kind]) || [];
    if (!arr.length) return '';
    S.ph = S.ph || {};
    var st = S.ph[kind];
    if (!st || !st.order || st.order.length !== arr.length || st.i >= st.order.length) {
      var ord = [];
      for (var i = 0; i < arr.length; i++) ord.push(i);
      for (var j = ord.length - 1; j > 0; j--) {
        var k = Math.floor(Math.random() * (j + 1));
        var tmp = ord[j]; ord[j] = ord[k]; ord[k] = tmp;
      }
      st = { order: ord, i: 0 };
      S.ph[kind] = st;
    }
    var pick = st.order[st.i];
    st.i += 1;
    saveSettings();
    return String(arr[pick]).replace(/\{n\}/g, userName());
  }

  function digits(t) {
    t = String(t);
    if (S.digits === 'ar') return t.replace(/[0-9]/g, function (d) { return AR_D[+d]; });
    return t;
  }

  /* text: **bold**, [[latin]] */
  function esc(t) {
    return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }
  var FSI = '\u2068', PDI = '\u2069';

  /* الاختصارات: أول ظهور في أي موضوع يتكتب جنبه الاسم الإنجليزي كامل */
  var ABBR = {
    'FIFO': 'First In First Out', 'LIFO': 'Last In First Out', 'FEFO': 'First Expired First Out',
    'HIFO': 'Highest In First Out', 'WAC': 'Weighted Average Cost', 'GRN': 'Goods Receipt Note',
    'PO': 'Purchase Order', 'PR': 'Purchase Requisition', 'SIV': 'Store Issue Voucher',
    'STN': 'Stock Transfer Note', 'RTV': 'Return to Vendor', 'MR': 'Material Requisition',
    'DN': 'Delivery Note', 'RFQ': 'Request for Quotation', 'COA': 'Certificate of Analysis',
    'SKU': 'Stock Keeping Unit', 'QR': 'Quick Response Code', 'EAN': 'European Article Number',
    'ERP': 'Enterprise Resource Planning', 'WMS': 'Warehouse Management System', 'WM': 'Warehouse Management',
    'MM': 'Materials Management', 'BOM': 'Bill of Materials', 'MRP': 'Material Requirements Planning',
    'KPI': 'Key Performance Indicator', 'OTIF': 'On Time In Full', 'ROP': 'Reorder Point',
    'EOQ': 'Economic Order Quantity', 'ITR': 'Inventory Turnover Ratio', 'DIO': 'Days Inventory Outstanding',
    'COGS': 'Cost of Goods Sold', 'SDS': 'Safety Data Sheet', 'GHS': 'Globally Harmonized System',
    'PPE': 'Personal Protective Equipment', 'GDP': 'Good Distribution Practice',
    'GMP': 'Good Manufacturing Practice', 'HACCP': 'Hazard Analysis and Critical Control Points',
    'ISO': 'International Organization for Standardization', 'CCP': 'Critical Control Point',
    'QMS': 'Quality Management System', 'LASA': 'Look-Alike Sound-Alike', 'OEM': 'Original Equipment Manufacturer',
    'IGU': 'Insulated Glass Unit', 'DC': 'Distribution Center', 'TMS': 'Transportation Management System',
    'SRM': 'Supplier Relationship Management', 'DRP': 'Distribution Resource Planning',
    'RFID': 'Radio Frequency Identification', 'EDI': 'Electronic Data Interchange', 'QC': 'Quality Control'
  };
  var seenAbbr = {};
  function resetAbbr() { seenAbbr = {}; }
  function expandAbbr(seg) {
    return seg.replace(/\(([A-Z]{2,6})\)|\b([A-Z]{2,6})\b/g, function (m, paren, bare, off, whole) {
      var tok = paren || bare;
      var full = ABBR[tok];
      if (!full) return m;
      if (seenAbbr[tok]) return m;
      var before = whole.slice(Math.max(0, off - 80), off).toLowerCase();
      if (before.indexOf(full.toLowerCase()) >= 0) { seenAbbr[tok] = 1; return m; }
      seenAbbr[tok] = 1;
      return paren ? '(' + full + ' \u2013 ' + tok + ')' : full + ' (' + tok + ')';
    });
  }

  var LRI = '\u2066', RLI = '\u2067', PDI2 = '\u2069', RLM = '\u200F';
  /* الجزء اللاتيني القصير يتقفل كوحدة واحدة: مفيش قطع جوه النص الإنجليزي، والنقطة بتفضل في آخر السطر */
  function lat(t) {
    return t.length <= 30 ? t.replace(/ /g, '\u00A0') : t;
  }
  function isolateLatin(seg) {
    var stash = [];
    seg = seg.replace(/\(([^()]*[A-Za-z][^()]*)\)/g, function (m, inner) {
      stash.push(LRI + '(' + lat(inner) + ')' + PDI2);
      return '\u0001' + (stash.length - 1) + '\u0002';
    });
    seg = seg.replace(/[A-Za-z][A-Za-z0-9 ,.\/&+_\-–:()]*[A-Za-z0-9)]|[A-Za-z]/g, function (m) {
      return LRI + lat(m) + PDI2;
    });
    seg = seg.replace(/\u0001(\d+)\u0002/g, function (m, i) { return stash[+i]; });
    seg = seg.replace(/(\u2066[^\u2069]*)(\u2069)([.،!؟])(\s*)$/, '$1$3$2$4');
    return seg;
  }
  function rich(t, noExpand) {
    var parts = String(t).split(/(\[\[[^\]]*\]\])/);
    var out = '';
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      if (!p) continue;
      if (p.charAt(0) === '[' && p.substr(0, 2) === '[[') {
        out += LRI + lat(esc(p.substr(2, p.length - 4))) + PDI2;
      } else {
        var seg = digits(esc(p));
        if (!noExpand) seg = expandAbbr(seg);
        out += isolateLatin(seg).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
      }
    }
    return out;
  }

  function plainText(t) {
    return String(t).replace(/\[\[|\]\]/g, '').replace(/\*\*/g, '');
  }
  function shortTitle(t) {
    return plainText(t).replace(/\s*\([^)]*\)\s*$/, '');
  }

  /* ---------- index ---------- */
  /* ترتيب الأقسام فى مكان واحد — بيتحكم فى الرئيسية وفى تسلسل الإشعارات */
  var SEC_ORDER = ['storekeeper', 'controller', 'basics', 'terms', 'calc', 'cycle', 'count', 'types', 'systems', 'safety', 'interview'];
  function applyOrder() {
    try {
      var map = {}, i;
      for (i = 0; i < SECTIONS.length; i++) map[SECTIONS[i].id] = SECTIONS[i];
      var out = [];
      for (i = 0; i < SEC_ORDER.length; i++) if (map[SEC_ORDER[i]]) { out.push(map[SEC_ORDER[i]]); delete map[SEC_ORDER[i]]; }
      for (i = 0; i < SECTIONS.length; i++) if (map[SECTIONS[i].id]) { out.push(SECTIONS[i]); delete map[SECTIONS[i].id]; }
      SECTIONS.length = 0;
      for (i = 0; i < out.length; i++) SECTIONS.push(out[i]);
    } catch (e) { }
  }

  var LEAVES = [];
  function walk(nodes, sec, trail) {
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var tr = trail.concat([n.t]);
      if (n.children && n.children.length) walk(n.children, sec, tr);
      else if (n.blocks) {
        LEAVES.push({ id: n.id, t: n.t, sec: sec, trail: trail, node: n });
      }
    }
  }
  function buildIndex() {
    applyOrder();
    LEAVES = [];
    for (var i = 0; i < SECTIONS.length; i++) walk(SECTIONS[i].nodes, SECTIONS[i], []);
  }
  function nodeText(n) {
    var out = [n.t];
    if (n.blocks) for (var i = 0; i < n.blocks.length; i++) {
      var b = n.blocks[i];
      if (b.x) out.push(b.x);
      if (b.items) out.push(b.items.join(' '));
      if (b.head) out.push(b.head.join(' '));
      if (b.rows) for (var j = 0; j < b.rows.length; j++) out.push(b.rows[j].join(' '));
      if (b.q) out.push(b.q + ' ' + b.a);
    }
    return out.join(' ').replace(/\[\[|\]\]|\*\*/g, '');
  }
  function findLeaf(id) {
    for (var i = 0; i < LEAVES.length; i++) if (LEAVES[i].id === id) return LEAVES[i];
    return null;
  }

  /* ---------- إشعارات: قائمة المواضيع اللي بتتبعت للموبايل ---------- */
  function topicSnippet(n) {
    var b = n.blocks || [];
    for (var i = 0; i < b.length; i++) {
      if (b[i].t === 'p' && b[i].x) return plainText(b[i].x).replace(/\s+/g, ' ').slice(0, 180);
    }
    for (var j = 0; j < b.length; j++) {
      if (b[j].items && b[j].items.length) return plainText(b[j].items[0]).slice(0, 180);
    }
    return '';
  }
  function isDone(id) { return (S.done || []).indexOf(id) >= 0; }

  function pushTopics() {
    try {
      if (!NATIVE.saveTopics) return;
      var all = [], firstUndone = -1;
      for (var i = 0; i < LEAVES.length; i++) {
        var lf = LEAVES[i];
        var sn = topicSnippet(lf.node);
        if (!sn) continue;
        if (firstUndone < 0 && !isDone(lf.id)) firstUndone = all.length;
        all.push({ id: lf.id, t: plainText(lf.t), s: lf.sec ? plainText(lf.sec.t) : '', x: sn });
      }
      if (!all.length) return;
      if (firstUndone < 0) firstUndone = 0;
      /* الترتيب بيبدأ من أول درس مش متعلّم عليه، وبيلف على الأول لو خلص كله */
      var out = all.slice(firstUndone).concat(all.slice(0, firstUndone));
      NATIVE.saveTopics(JSON.stringify(out));
      if (NATIVE.setNotify && S.notify) {
        NATIVE.setNotify(JSON.stringify({ enabled: !!S.notify.on, times: S.notify.times || ['08:00'], pos: 0 }));
      }
    } catch (e) { }
  }
  window.__openNote = function (id) {
    stack = [{ v: 'home' }, { v: 'notes' }];
    render();
    try {
      var el = document.getElementById('note-' + id);
      if (el) el.scrollIntoView({ block: 'start' });
    } catch (e) { }
  };
  window.__open = function (id) {
    var lf = findLeaf(id);
    if (!lf) return;
    S.last = id; saveSettings();
    resetAbbr();
    stack = [{ v: 'home' }, { v: 'page', leaf: lf }];
    render();
    try { window.scrollTo(0, 0); } catch (e) { }
  };

  /* ---------- blocks ---------- */
  /* رسومات SVG خطية بالألوان الحالية للثيم */
  var DIA = {
    cycle: '<svg viewBox="0 0 340 120" width="100%" role="img"><g fill="none" stroke="currentColor" stroke-width="1.6"><rect x="6" y="18" width="70" height="34" rx="7"/><rect x="94" y="18" width="70" height="34" rx="7"/><rect x="182" y="18" width="70" height="34" rx="7"/><rect x="270" y="18" width="64" height="34" rx="7"/><path d="M76 35h14M164 35h14M252 35h14" marker-end="url(#ah)"/><path d="M302 52v22H41v-22" marker-end="url(#ah)"/><rect x="6" y="74" width="100" height="34" rx="7"/><rect x="150" y="74" width="100" height="34" rx="7"/><path d="M106 91h40" marker-end="url(#ah)"/></g><defs><marker id="ah" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0 0l6 3-6 3z" fill="currentColor"/></marker></defs><g font-size="11" fill="currentColor" text-anchor="middle"><text x="41" y="39">PR</text><text x="129" y="39">PO</text><text x="217" y="39">GRN</text><text x="302" y="39">تخزين</text><text x="56" y="95">SIV صرف</text><text x="200" y="95">تحويل / مرتجع</text></g></svg>',
    fifo: '<svg viewBox="0 0 320 110" width="100%" role="img"><g fill="none" stroke="currentColor" stroke-width="1.6"><rect x="10" y="20" width="80" height="40" rx="7"/><rect x="110" y="20" width="80" height="40" rx="7"/><rect x="210" y="20" width="80" height="40" rx="7"/><path d="M50 66v22h230" marker-end="url(#a2)"/></g><defs><marker id="a2" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0 0l6 3-6 3z" fill="currentColor"/></marker></defs><g font-size="11" fill="currentColor" text-anchor="middle"><text x="50" y="45">يناير</text><text x="150" y="45">مارس</text><text x="250" y="45">يونيو</text><text x="165" y="104">الخروج من اليمين للشمال</text></g></svg>',
    fefo: '<svg viewBox="0 0 320 110" width="100%" role="img"><g fill="none" stroke="currentColor" stroke-width="1.6"><rect x="10" y="20" width="90" height="40" rx="7"/><rect x="115" y="20" width="90" height="40" rx="7"/><rect x="220" y="20" width="90" height="40" rx="7"/><path d="M260 66v22H50" marker-end="url(#a3)"/></g><defs><marker id="a3" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0 0l6 3-6 3z" fill="currentColor"/></marker></defs><g font-size="11" fill="currentColor" text-anchor="middle"><text x="55" y="45">صلاحية 12/2027</text><text x="160" y="45">صلاحية 06/2027</text><text x="265" y="45">صلاحية 09/2028</text><text x="160" y="104">الأقرب انتهاءً يطلع الأول</text></g></svg>',
    loc: '<svg viewBox="0 0 330 130" width="100%" role="img"><g fill="none" stroke="currentColor" stroke-width="1.6"><rect x="6" y="10" width="318" height="110" rx="9"/><path d="M6 42h318M6 76h318"/><path d="M120 10v110M240 10v110"/></g><g font-size="10.5" fill="currentColor" text-anchor="middle"><text x="60" y="32">منطقة A</text><text x="180" y="32">ممر 03</text><text x="285" y="32">رف R2</text><text x="60" y="66">مستوى 4</text><text x="180" y="66">خانة B07</text><text x="285" y="66">كود: A-03-R2-L4-B07</text><text x="165" y="102">كل مستوى له كود، والكود الكامل هو عنوان الصنف</text></g></svg>',
    count: '<svg viewBox="0 0 330 120" width="100%" role="img"><g fill="none" stroke="currentColor" stroke-width="1.5"><rect x="6" y="12" width="150" height="40" rx="7"/><rect x="174" y="12" width="150" height="40" rx="7"/><rect x="6" y="64" width="150" height="40" rx="7"/><rect x="174" y="64" width="150" height="40" rx="7"/></g><g font-size="10.5" fill="currentColor" text-anchor="middle"><text x="81" y="37">سنوي شامل</text><text x="249" y="37">دوري جزئي (Cycle Count)</text><text x="81" y="89">مفاجئ</text><text x="249" y="89">أعمى (Blind)</text></g></svg>',
    rop: '<svg viewBox="0 0 330 150" width="100%" role="img"><g fill="none" stroke="currentColor" stroke-width="1.5"><path d="M30 10v125h290"/><path d="M30 52h290" stroke-dasharray="6 4"/><path d="M30 98h290" stroke-dasharray="6 4"/><path d="M40 30l40 12 30-6 35 16 30-8 40 22 35 18 40 26" stroke-width="2"/></g><g font-size="10.5" fill="currentColor"><text x="240" y="48">حد الطلب (ROP)</text><text x="240" y="94">مخزون الأمان</text><text x="40" y="146">الزمن ←</text><text x="6" y="18">الرصيد</text></g></svg>',
    move: '<svg viewBox="0 0 330 120" width="100%" role="img"><g fill="none" stroke="currentColor" stroke-width="1.6"><rect x="6" y="30" width="66" height="36" rx="7"/><rect x="88" y="30" width="66" height="36" rx="7"/><rect x="170" y="30" width="66" height="36" rx="7"/><rect x="252" y="30" width="72" height="36" rx="7"/><path d="M72 48h14M154 48h14M236 48h14" marker-end="url(#a4)"/><path d="M48 70v20h240V70" stroke-dasharray="5 4"/></g><defs><marker id="a4" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto"><path d="M0 0l6 3-6 3z" fill="currentColor"/></marker></defs><g font-size="10.5" fill="currentColor" text-anchor="middle"><text x="39" y="52">استلام</text><text x="121" y="52">خانة</text><text x="203" y="52">تجهيز</text><text x="288" y="52">صرف</text><text x="168" y="108">كارت الصنف / النظام بيتحدث مع كل خطوة</text></g></svg>'
  };


  /* ---------- أيقونات ---------- */
  var ICONS = {
    cycle: '<path d="M20.5 12a8.5 8.5 0 1 1-2.6-6.1"/><path d="M20.5 3.5v5h-5"/>',
    doc: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h4"/>',
    cart: '<circle cx="9.5" cy="19" r="1.6"/><circle cx="17.5" cy="19" r="1.6"/><path d="M3 4h2l2.3 10.3a2 2 0 0 0 2 1.6h8.4a2 2 0 0 0 2-1.6L21 7H6"/>',
    truck: '<path d="M3 16V6h11v10"/><path d="M14 9h4l3 3v4h-7"/><circle cx="7.5" cy="18" r="1.7"/><circle cx="17.5" cy="18" r="1.7"/>',
    check: '<circle cx="12" cy="12" r="8.5"/><path d="M8.2 12.4l2.6 2.6 5-5.4"/>',
    box: '<path d="M12 3l8 4.2v9.6L12 21l-8-4.2V7.2z"/><path d="M4 7.2l8 4.2 8-4.2M12 21v-9.6"/>',
    list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2"/><circle cx="4.5" cy="12" r="1.2"/><circle cx="4.5" cy="18" r="1.2"/>',
    calc: '<rect x="5" y="3" width="14" height="18" rx="2.4"/><path d="M8.5 7.5h7"/><path d="M9 12h.01M12 12h.01M15 12h.01M9 16h.01M12 16h.01M15 16h.01"/>',
    scale: '<path d="M12 4v16"/><path d="M6 20h12"/><path d="M12 6l-6 2 3 4z"/><path d="M12 6l6 2-3 4z"/>',
    book: '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 5.5v15"/>',
    chart: '<path d="M4 20V4"/><path d="M4 20h16"/><rect x="7" y="12" width="3" height="5"/><rect x="12" y="9" width="3" height="8"/><rect x="17" y="6" width="3" height="11"/>',
    warn: '<path d="M12 4l9 16H3z"/><path d="M12 10v4.5"/><circle cx="12" cy="17.4" r=".9"/>',
    target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1.2"/>',
    clock: '<circle cx="12" cy="12" r="8.5"/><path d="M12 7.5V12l3 2"/>',
    flag: '<path d="M6 21V4"/><path d="M6 5h10l-1.6 3.5L16 12H6"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20a6 6 0 0 1 12 0"/><path d="M16 5.5a3.2 3.2 0 0 1 0 6"/><path d="M17 20a6 6 0 0 0-2-4.5"/>',
    shield: '<path d="M12 3l7 3v5.5c0 4.2-2.9 7.6-7 9.5-4.1-1.9-7-5.3-7-9.5V6z"/><path d="M9 12l2 2 4-4"/>',
    layers: '<path d="M12 3l8 4-8 4-8-4z"/><path d="M4 12l8 4 8-4"/><path d="M4 17l8 4 8-4"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    spark: '<path d="M12 3a6 6 0 0 0-3.5 10.9V17h7v-3.1A6 6 0 0 0 12 3z"/><path d="M9.5 20.5h5"/>',
    pin: '<path d="M12 21s6.5-6 6.5-10.5a6.5 6.5 0 1 0-13 0C5.5 15 12 21 12 21z"/><circle cx="12" cy="10.5" r="2.4"/>',
    tag: '<path d="M20 12.5L12.5 20a2 2 0 0 1-2.8 0L4 14.3V4h10.3l5.7 5.7a2 2 0 0 1 0 2.8z"/><circle cx="8.5" cy="8.5" r="1.3"/>',
    chev: '<path d="M14 6l-6 6 6 6"/>'
  };
  function lessonTitle(t) { return String(t || '').replace(/^[\u0660-\u0669\d]+\s*·\s*/, ''); }
  function lessonShort(t) { return lessonTitle(t).replace(/\s*\([^)]*\)\s*$/, '').trim(); }
  function ico(n) { return '<svg class="ico" viewBox="0 0 24 24" aria-hidden="true">' + (ICONS[n] || ICONS.doc) + '</svg>'; }
  function chip(i, t) { return '<span class="chip">' + ico(i) + t + '</span>'; }
  function qword(n) { return n === 1 ? 'سؤال واحد' : (n === 2 ? 'سؤالين' : (n >= 3 && n <= 10 ? 'أسئلة' : 'سؤالًا')); }

  function blocks(arr) {
    var h = '';
    for (var i = 0; i < arr.length; i++) {
      var b = arr[i];
      if (b.t === 'p') h += '<p>' + rich(b.x) + '</p>';
      else if (b.t === 'h') h += '<h3>' + rich(b.x) + '</h3>';
      else if (b.t === 'ul') {
        h += '<ul>';
        for (var j = 0; j < b.items.length; j++) h += '<li>' + rich(b.items[j]) + '</li>';
        h += '</ul>';
      } else if (b.t === 'ol') {
        h += '<ol>';
        for (var k = 0; k < b.items.length; k++) h += '<li>' + rich(b.items[k]) + '</li>';
        h += '</ol>';
      } else if (b.t === 'table') {
        var isTerms = (b.head || []).join(' ').indexOf('English') >= 0;
        h += '<div class="tbwrap"><table class="tb"><tr>';
        for (var c = 0; c < b.head.length; c++) h += '<th>' + rich(b.head[c], isTerms) + '</th>';
        h += '</tr>';
        for (var r = 0; r < b.rows.length; r++) {
          h += '<tr>';
          for (var c2 = 0; c2 < b.rows[r].length; c2++) h += '<td>' + rich(b.rows[r][c2], isTerms) + '</td>';
          h += '</tr>';
        }
        h += '</table></div>';
      } else if (b.t === 'path') {
        var steps = '';
        for (var pi = 0; pi < (b.steps || []).length; pi++) {
          steps += '<li>' + rich(b.steps[pi]) + '</li>';
        }
        var figs = '';
        if (b.imgs) {
          for (var fi = 0; fi < b.imgs.length; fi++) {
            var im = b.imgs[fi];
            figs += '<figure class="fig"><img loading="lazy" data-zoom="1" src="' + im.f + '" alt=""><figcaption><span class="z-hint">⤢ اضغط الصورة للتكبير</span> ' + rich(im.cap) +
              '</figcaption></figure>';
          }
        }
        h += '<div class="pth">' +
          '<div class="pth-row"><span class="pth-k">مسار الوصول</span><span class="pth-v">' + rich(b.to) + '</span></div>' +
          '<div class="pth-row"><span class="pth-k">إزاي تشتغل عليها</span><ol class="pth-steps">' + steps + '</ol>' + figs + '</div>' +
          (b.when ? '<div class="pth-row"><span class="pth-k">امتى تروح لها</span><span class="pth-v">' + rich(b.when) + '</span></div>' : '') +
          '</div>';
      } else if (b.t === 'svg') {
        var d = DIA[b.d] || '';
        h += '<figure class="fig dia" style="color:var(--accent)">' + d +
          '<figcaption>' + rich(b.cap || '') + '</figcaption></figure>';
      } else if (b.t === 'img') {        h += '<figure class="fig"><img loading="lazy" data-zoom="1" src="' + b.f + '" alt=""><figcaption><span class="z-hint">⤢ اضغط الصورة للتكبير</span> ' + rich(b.cap) +
          '</figcaption></figure>';
      } else if (b.t === 'photo') {
        h += '<figure class="fig ph"><img loading="lazy" decoding="async" data-zoom="1" src="' + b.f + '" alt="' + esc(b.alt || '') + '">' +
          '<figcaption><div class="ph-cap">' + rich(b.cap) + '</div></figcaption></figure>';
      } else if (b.t === 'ref') {
        h += '<div class="refb"><button class="btn ghost" data-open="' + b.to + '">↪ ' + rich(b.x) + '</button></div>';
      } else if (b.t === 'box') {
        h += '<div class="box"><div class="b-t">' + rich(b.label || '') + '</div><p>' + rich(b.x) + '</p></div>';
      } else if (b.t === 'formula') {
        h += '<div class="box formula"><div class="b-t">' + rich(b.label || 'القانون') + '</div><div class="f-x">' + rich(b.x) + '</div>' +
          (b.note ? '<p style="margin:6px 0 0;font-size:.88rem">' + rich(b.note) + '</p>' : '') + '</div>';
      } else if (b.t === 'ex') {
        h += '<div class="box ex"><div class="b-t">مثال</div><p>' + rich(b.x) + '</p></div>';
      } else if (b.t === 'note') {
        h += '<div class="box"><div class="b-t">' + rich(b.label || 'خد بالك') + '</div><p>' + rich(b.x) + '</p></div>';
      } else if (b.t === 'warn') {
        h += '<div class="box warn"><div class="b-t">' + rich(b.label || 'غلطة شائعة') + '</div><p>' + rich(b.x) + '</p></div>';
      } else if (b.t === 'qa') {
        h += '<div class="qa"><div class="q"><span class="qn">س</span><span>' + rich(b.q) + '</span></div><div class="a"><p>' + rich(b.a) + '</p></div></div>';
      }
      if ((b.svg && DIA[b.svg]) || b.svgRaw) {
        h += '<figure class="fig dia" style="color:var(--accent)">' + (b.svgRaw || DIA[b.svg]) +
          '<figcaption>' + rich(b.svgcap || '') + '</figcaption></figure>';
      }
    }
    return h;
  }

  /* ---------- router ---------- */
  var stack = [{ v: 'home' }];
  var view = $('#view');

  var ICON_MOON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 14.2A8.6 8.6 0 0 1 9.8 3.5a8.6 8.6 0 1 0 10.7 10.7z"/></svg>';
  var ICON_SUN = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.2 5.2l1.4 1.4M17.4 17.4l1.4 1.4M18.8 5.2l-1.4 1.4M6.6 17.4l-1.4 1.4"/></svg>';
  function applyLook() {
    document.body.setAttribute('data-theme', S.theme);
    var night = S.night === 'night' || (S.night === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.body.classList.toggle('night', !!night);
    var nb = document.getElementById('nightbtn');
    if (nb) nb.innerHTML = night ? ICON_SUN : ICON_MOON;
    var fonts = { 'Amiri': 'Amiri', 'Cairo': 'Cairo', 'Reem Kufi': 'Reem Kufi', 'Almarai': 'Almarai', 'Tajawal': 'Tajawal', 'Noto Naskh': 'Noto Naskh', 'Scheherazade New': 'Scheherazade New', 'Lateef': 'Lateef', 'Aref Ruqaa': 'Aref Ruqaa', 'Noto Kufi Arabic': 'Noto Kufi Arabic', 'El Messiri': 'El Messiri', 'Lemonada': 'Lemonada', 'Noto Sans Arabic': 'Noto Sans Arabic', 'IBM Plex Sans Arabic': 'IBM Plex Sans Arabic', 'Alexandria': 'Alexandria', 'Changa': 'Changa', 'Mada': 'Mada', 'Markazi Text': 'Markazi Text' };
    var f = fonts[S.font] || 'Cairo';
    document.documentElement.style.setProperty('--font-body', "'" + f + "',serif");
    document.documentElement.style.setProperty('--font-head', "'" + f + "',serif");
    var fb = +(S.fsBody || 18), fh = +(S.fsHead || 24);
    if (fb < 14) fb = 14; if (fb > 26) fb = 26;
    if (fh < 16) fh = 16; if (fh > 32) fh = 32;
    document.documentElement.style.fontSize = fb + 'px';
    document.documentElement.style.setProperty('--fs-body', fb + 'px');
    document.documentElement.style.setProperty('--fs-head', fh + 'px');
  }

  var MOTIV_MS = 5 * 60 * 1000;
  var motivTimer = null, motivHide = null;
  function motivShow() {
    if (document.hidden) return;
    var cur = stack[stack.length - 1];
    if (cur && cur.v === 'quiz') return;
    var old = document.getElementById('motiv');
    if (old) old.parentNode.removeChild(old);
    var txt = nextPhrase('motiv');
    if (!txt) return;
    var d = document.createElement('div');
    d.id = 'motiv';
    d.className = 'motiv';
    d.innerHTML = '<span class="mv-i">✦</span><span class="mv-t">' + esc(txt) + '</span>';
    document.body.appendChild(d);
    document.body.classList.add('motiv-on');
    setTimeout(function () { d.classList.add('in'); }, 30);
    if (motivHide) clearTimeout(motivHide);
    motivHide = setTimeout(function () {
      d.classList.remove('in');
      document.body.classList.remove('motiv-on');
      setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 400);
    }, 7000);
  }
  function motivStart() {
    motivStop();
    motivTimer = setInterval(motivShow, MOTIV_MS);
  }
  function motivStop() {
    if (motivTimer) { clearInterval(motivTimer); motivTimer = null; }
    var d = document.getElementById('motiv');
    if (d && d.parentNode) d.parentNode.removeChild(d);
    document.body.classList.remove('motiv-on');
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) motivStop();
    else motivStart();
  });

  function pushProfile() {
    try {
      if (!NATIVE.setProfile) return;
      NATIVE.setProfile(JSON.stringify({ name: (S.name || '').trim(), full: (S.full || '').trim(), phrases: (window.PHRASES && window.PHRASES.motiv) || [] }));
    } catch (e) { }
  }

  function applyNotify() {
    try {
      if (!NATIVE.setNotify) return '';
      var NT = S.notify || { on: false, times: [] };
      return NATIVE.setNotify(JSON.stringify({ enabled: !!NT.on, times: NT.times || [] }));
    } catch (e) { return ''; }
  }

  function toggleNight() {
    var isNight = document.body.classList.contains('night');
    S.night = isNight ? 'day' : 'night';
    saveSettings(); applyLook(); render();
  }
  function bindNight() {
    var nb = document.getElementById('nightbtn');
    if (!nb || nb.__mkbound) return;
    nb.__mkbound = 1;
    nb.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); toggleNight(); }, false);
  }

  var lastViewKey = '';
  function viewKey(cur) {
    if (!cur) return '';
    return String(cur.v || '') + '|' + (cur.sec && cur.sec.id ? cur.sec.id : '') + '|' +
      (cur.leaf && cur.leaf.id ? cur.leaf.id : '') + '|' + (cur.unit && cur.unit.t ? cur.unit.t : '');
  }
  function render() {
    var cur = stack[stack.length - 1];
    /* نفس الشاشة؟ نرجع لنفس مكان السكرول بدل ما نطير لأول الصفحة */
    var vk = viewKey(cur);
    var keepY = (vk === lastViewKey) ? (window.scrollY || window.pageYOffset || 0) : 0;
    lastViewKey = vk;
    if (cur && cur.v === 'quiz') {
      var md = document.getElementById('motiv');
      if (md && md.parentNode) md.parentNode.removeChild(md);
      document.body.classList.remove('motiv-on');
    }
    var hdr = $('#hdr');
    $('#back').hidden = stack.length <= 1;
    if (cur.v === 'home') { $('#title').textContent = 'مخازن'; view.innerHTML = viewHome(); }
    else if (cur.v === 'section') { $('#title').textContent = cur.sec.t; view.innerHTML = viewSection(cur.sec); }
    else if (cur.v === 'lessons') { $('#title').textContent = cur.sec.t; view.innerHTML = viewSectionLessons(cur.sec); }
    else if (cur.v === 'sources') { $('#title').textContent = 'المصادر'; view.innerHTML = (window.GAME && window.GAME.sourcesHtml) ? window.GAME.sourcesHtml() : ''; }
    else if (cur.v === 'mycerts') { $('#title').textContent = 'شهاداتى'; view.innerHTML = (window.GAME && window.GAME.myCertsHtml) ? window.GAME.myCertsHtml() : ''; }
    else if (cur.v === 'stageDone') { $('#title').textContent = 'خلصت الدروس'; view.innerHTML = (window.GAME && window.GAME.stageDoneHtml) ? window.GAME.stageDoneHtml(cur.sec) : ''; }
    else if (cur.v === 'unit') { $('#title').textContent = cur.unit.t; view.innerHTML = unitView(cur.unit, cur.sec); }
    else if (cur.v === 'page') { var lt = (window.COURSE && window.COURSE.lessons[cur.leaf.id]) ? lessonShort(cur.leaf.t) : shortTitle(cur.leaf.t); $('#title').textContent = lt; view.innerHTML = viewPage(cur.leaf); }
    else if (cur.v === 'search') { $('#title').textContent = 'بحث'; view.innerHTML = viewSearch(); }
    else if (cur.v === 'settings') { $('#title').textContent = 'الإعدادات'; view.innerHTML = viewSettings(); foldSettings(view); }
    else if (cur.v === 'update') { $('#title').textContent = 'التحديث'; view.innerHTML = viewUpdate(); updRefresh(); }
    else if (cur.v === 'notes') { $('#title').textContent = 'نوتس يومى'; view.innerHTML = viewNotes(); }
    else if (cur.v === 'quiz') { $('#title').textContent = 'اختبار: ' + cur.sec.t; view.innerHTML = viewQuiz(); }
    else if (cur.v === 'q2') { if (window.Q2) window.Q2.render(); if (window.GAME) { window.GAME.paintBar(); window.GAME.afterPaint(); } return; }
    patchImgs(view);
    bindNight();
    window.scrollTo(0, keepY);
    paintCertIfAny();
    if (window.GAME) {
      window.GAME.paintBar();
      if (cur.v === 'page' && cur.leaf && !cur.review) { window.GAME.onLessonOpen(cur.leaf.id); if (window.GAME.lessonNav) window.GAME.lessonNav(cur.leaf); }
      if (cur.v === 'page' && cur.leaf && cur.review) { try { applyReview(cur); } catch (e) { } }
      if (cur.v === 'q2' && window.GAME.afterPaint) window.GAME.afterPaint();
    }
  }

  function go(v) { stack.push(v); render(); }
  function back() {
    if (stack.length > 1) { stack.pop(); render(); return true; }
    return false;
  }
  /* ---------- وقفت هنا: يرجّع لنفس مكان المذاكرة (آخر سؤال أو آخر درس) ---------- */
  function readJSON(k) { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch (e) { return null; } }
  function savePos() {
    var cur = stack[stack.length - 1];
    if (!cur || cur.v !== 'page' || !cur.leaf) return;
    try {
      localStorage.setItem('makhazen.pos', JSON.stringify({ leaf: cur.leaf.id, y: window.scrollY || 0, ts: Date.now() }));
    } catch (e) { }
  }
  function resumeLast() {
    var r = readJSON('makhazen.resume'), p = readJSON('makhazen.pos');
    var quizNewer = r && r.ids && r.ids.length && (r.i || 0) < r.ids.length && (!p || (r.ts || 0) >= (p.ts || 0));
    if (quizNewer && window.Q2 && window.Q2.resume && window.Q2.resume()) return true;
    if (p && p.leaf) {
      var lf = findLeaf(p.leaf);
      var wasPassed = false;
      try { var gs = window.GAME && window.GAME.state && window.GAME.state(); wasPassed = !!(gs && gs.lq && gs.lq[p.leaf] && gs.lq[p.leaf].passed); } catch (e) { }
      if (lf && wasPassed) {
        /* الدرس اللى وقفت عنده خلص خلاص — نكمّل من أول درس لسه ما اتعداش */
        try { if (window.GAME && window.GAME.openFirstUndone && window.GAME.openFirstUndone()) return true; } catch (e) { }
      }
      if (lf) {
        S.last = lf.id; saveSettings();
        go({ v: 'page', leaf: lf });
        var yy = p.y || 0;
        setTimeout(function () { window.scrollTo(0, yy); }, 150);
        return true;
      }
    }
    if (r && r.ids && window.Q2 && window.Q2.resume && window.Q2.resume()) return true;
    if (S.last) { var l2 = findLeaf(S.last); if (l2) { go({ v: 'page', leaf: l2 }); return true; } }
    go({ v: 'home' });
    return false;
  }
  function nextStage() {
    var cur = stack[stack.length - 1] || {};
    var sec = cur.sec || null;
    if (!sec && cur.leaf) { var lf = findLeaf(cur.leaf.id); sec = lf ? lf.sec : null; }
    var idx = -1;
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i] === sec || (sec && SECTIONS[i].id === sec.id)) { idx = i; break; }
    if (idx >= 0 && idx + 1 < SECTIONS.length) { go({ v: 'section', sec: SECTIONS[idx + 1] }); return; }
    go({ v: 'home' });
  }
  window.addEventListener('scroll', function () {
    if (window.__mkPosT) return;
    window.__mkPosT = setTimeout(function () { window.__mkPosT = 0; savePos(); }, 400);
  }, { passive: true });
  /* مزامنة فى الخلفية عند فتح التطبيق (لو فيه كود) */
  try {
    if (window.SYNC) window.SYNC.onchange = function () { try { var v = current(); if (v === 'home') render(); } catch (e) { } };
  } catch (e) { }
  setTimeout(function () {
    try {
      if (window.SYNC && window.SYNC.available()) window.SYNC.syncNow({ full: true });
      if (window.SYNC && window.SYNC.touch) window.SYNC.touch();
      document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && window.SYNC && window.SYNC.touch) window.SYNC.touch(); });
    } catch (e) { }
  }, 1200);

  window.__MK = {
    go: function (v) { go(v); },
    back: function () { back(); },
    render: function () { render(); },
    current: function () { return stack[stack.length - 1]; },
    sections: function () { return SECTIONS; },
    digits: digits, rich: rich, esc: esc, secImg: secImg,
    name: function () { return firstWord(S.name || S.full || ''); },
    reloadSettings: function () { loadSettings(); },
    findLeaf: findLeaf, lessonTitle: lessonTitle,
    openLeaf: function (id) { var lf = findLeaf(id); if (lf) { go({ v: 'page', leaf: lf }); return true; } return false; },
    resumeLast: resumeLast,
    nextStage: nextStage,
    hasResume: function () {
      var r = readJSON('makhazen.resume'), p = readJSON('makhazen.pos');
      return !!((r && r.ids && r.ids.length && (r.i || 0) < r.ids.length) || (p && p.leaf) || S.last);
    },
    savePos: savePos,
    safeSet: safeSet,
    storeWarn: storeWarn
  };
  /* ---------- راجع الجزء: يفتح الدرس، يظلل الجزء الصح، ويكتب «راجع دى» ---------- */
  function normAr(t) {
    return String(t || '').replace(/[\u064B-\u065F\u0670]/g, '').replace(/[إأآا]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();
  }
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
  function applyReview(cur) {
    var view = document.getElementById('view');
    if (!view) return;
    var terms = (cur.terms || []).map(normAr);
    var cands = view.querySelectorAll('p, li, .cd, .card, h2, h3, .step');
    var best = null, bestScore = 0;
    for (var i = 0; i < cands.length; i++) {
      var el = cands[i];
      if (el.closest('.mk-rev')) continue;
      var txt = normAr(el.textContent || '');
      if (txt.length < 20) continue;
      var sc = 0;
      for (var k = 0; k < terms.length; k++) {
        var toks = terms[k].split(' ').filter(function (w) { return w.length >= 4; });
        for (var j = 0; j < toks.length; j++) if (txt.indexOf(toks[j]) >= 0) sc++;
      }
      if (sc > bestScore) { bestScore = sc; best = el; }
    }
    if (!best) best = view.querySelector('p') || view.firstElementChild;
    var lessonName = window.__MK && window.__MK.lessonTitle ? window.__MK.lessonTitle(cur.leaf.t) : cur.leaf.t;
    var snippet = best ? (best.innerText || best.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 70) : '';
    var bar = document.createElement('div');
    bar.className = 'mk-rev';
    var who = 'محمود';
    try { if (window.__MK && window.__MK.name && window.__MK.name()) who = window.__MK.name(); } catch (e) { }
    bar.innerHTML = '<div class="mr-t">راجع الحتة دى يا ' + esc(who) + '</div>' +
      '<div class="mr-l">' + esc(lessonName) + '</div>' +
      (snippet ? '<div class="mr-s">' + esc(snippet) + (snippet.length >= 70 ? '…' : '') + '</div>' : '');
    if (best && best.parentNode) best.parentNode.insertBefore(bar, best);
    else view.insertBefore(bar, view.firstChild);
    if (best) { best.classList.add('mk-hl'); }
    view.querySelectorAll('.pager,.done-bar').forEach(function (n) { n.style.display = 'none'; });
    view.querySelectorAll('[data-quiz]').forEach(function (n) { var w = n.closest('div'); if (w) w.style.display = 'none'; });
    var foot = document.createElement('div');
    foot.className = 'mk-revfoot';
    foot.innerHTML = '<button class="btn" id="mk-revback">رجوع للسؤال ‹</button>';
    view.appendChild(foot);
    var rb = document.getElementById('mk-revback');
    if (rb) rb.addEventListener('click', function (e) { e.preventDefault(); if (window.__back) window.__back(); });
    setTimeout(function () {
      try { (best || bar).scrollIntoView({ block: 'center', behavior: 'smooth' }); } catch (e) { }
    }, 80);
  }
  window.__reviewPart = function (id, terms, label) {
    var lf = findLeaf(id);
    if (!lf) return false;
    var unlocked = true;
    try { if (window.GAME && window.GAME.isUnlocked) unlocked = window.GAME.isUnlocked(id); } catch (e) { }
    if (!unlocked) {
      try { if (window.GAME && window.GAME.toast) window.GAME.toast('الدرس ده مقفول — خلّص اختبار الدرس اللى قبله الأول.'); } catch (e) { }
      return true;
    }
    stack.push({ v: 'page', leaf: lf, review: 1, terms: terms || [], label: label || '' });
    render();
    return true;
  };

  window.__openLeaf = function (id) {
    var lf = findLeaf(id);
    if (lf) { go({ v: 'page', leaf: lf }); return true; }
    return false;
  };
  window.__back = function () {
    if (!back()) { try { NATIVE.exitApp(); } catch (e) { } }
  };

  /* ---------- home ---------- */
  var SEC_IMG = { basics: 'shots/sec_basics.webp', calc: 'shots/sec_calc.webp', cycle: 'shots/sec_cycle.webp', count: 'shots/sec_count.webp', storekeeper: 'shots/sec_storekeeper.webp', types: 'shots/sec_types.webp', systems: 'shots/sec_systems.webp', safety: 'shots/sec_safety.webp', terms: 'shots/sec_terms.webp', interview: 'shots/sec_interview.webp' };
  function secImg(id) { return SEC_IMG[id] || ''; }

  var GROUPS = [
    { id: 'g-roles', t: 'أمين المخزن ومراقب المخزون', sub: 'المهام، الحدود، والمؤشرات', ico: 'user', secs: ['storekeeper', 'controller'] },
    { id: 'g-basics', t: 'الأساسيات والمصطلحات', sub: 'المفاهيم، المستندات، والمصطلحات', ico: 'book', secs: ['basics', 'terms'] },
    { id: 'g-calc', t: 'الحسابات والمؤشرات', sub: 'الرصيد، حد الطلب، الدوران، والتقييم', ico: 'grid', secs: ['calc'] },
    { id: 'g-cycle', t: 'الدورة المستندية', sub: 'من طلب الشراء للقيد فى الدفاتر', ico: 'list', secs: ['cycle'] },
    { id: 'g-count', t: 'الجرد', sub: 'أنواعه، خطواته، وفروقاته', ico: 'check', secs: ['count'] },
    { id: 'g-types', t: 'أنواع المخازن', sub: '١٨ نوع مخزن بكل تفاصيله', ico: 'layers', secs: ['types'] },
    { id: 'g-systems', t: 'الأنظمة', sub: 'Odoo · SAP · Dynamics · Oracle · Zoho', ico: 'grid', secs: ['systems'] },
    { id: 'g-extra', t: 'السلامة والمقابلات', sub: 'الجودة والسلامة، وأسئلة المقابلة', ico: 'shield', secs: ['safety', 'interview'] }
  ];

  function secIndex(id) { for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === id) return i; return -1; }

  function viewHome() {
    if (window.GAME && window.GAME.homeHtml) return window.GAME.homeHtml();
    resetAbbr();
    var h = '<div class="hero home-hero"><h1>مرجع المخازن</h1><p>كل حاجة عن المخزن: المستندات، الحسابات، الجرد، الأنظمة، والسلامة</p></div>';
    h += '<div class="searchbox" id="homeSearch"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="homeQ" placeholder="دوّر على أي حاجة… (مثال: حد الطلب)" readonly></div>';
    if (S.last) {
      var lf = findLeaf(S.last);
      if (lf) h += '<div class="lastread"><div class="lr-t">آخر ما قرأت</div><div class="node" data-open="' + lf.id + '"><div class="n-ico">↺</div><div class="n-body"><div class="n-title">' + rich(lf.t) + '</div><div class="n-sub">' + rich(lf.sec.t) + '</div></div><div class="n-arrow">‹</div></div></div>';
    }
    var used = {}, gi, si;
    h += '<div class="grp-list">';
    for (gi = 0; gi < GROUPS.length; gi++) {
      var g = GROUPS[gi], rows = '', n = 0;
      for (si = 0; si < g.secs.length; si++) {
        var idx = secIndex(g.secs[si]);
        if (idx < 0) continue;
        used[g.secs[si]] = 1; n++;
        var s = SECTIONS[idx];
        rows += '<div class="grp-sec" data-sec="' + idx + '">' + (secImg(s.id) ? '<img class="gs-img" loading="lazy" src="' + secImg(s.id) + '" alt="">' : '<span class="gs-no">' + digits(String(idx + 1)) + '</span>') +
          '<span class="gs-t">' + rich(s.t) + '</span><span class="gs-arrow">‹</span></div>';
      }
      if (!n) continue;
      var open = (S.openGrp === g.id);
      h += '<div class="grp' + (open ? ' open' : '') + '" data-grp="' + g.id + '">' +
        '<div class="grp-head" data-grp-toggle="' + g.id + '">' +
        '<div class="grp-ico">' + (secImg(g.secs[0]) ? '<img loading="lazy" src="' + secImg(g.secs[0]) + '" alt="">' : ico(g.ico || 'book')) + '</div>' +
        '<div class="grp-b"><div class="grp-t">' + rich(g.t) + '</div><div class="grp-s">' + rich(g.sub) + '</div></div>' +
        '<div class="grp-n">' + digits(String(n)) + '<span class="chev">' + (open ? '−' : '+') + '</span></div>' +
        '</div>' +
        '<div class="grp-body"' + (open ? '' : ' hidden') + '>' + rows + '</div></div>';
    }
    /* أى قسم مش داخل مجموعة يظهر لوحده — مفيش قسم بيختفى */
    var rest = '';
    for (si = 0; si < SECTIONS.length; si++) {
      if (used[SECTIONS[si].id]) continue;
      rest += '<div class="grp-sec" data-sec="' + si + '"><span class="gs-no">' + digits(String(si + 1)) + '</span><span class="gs-t">' + rich(SECTIONS[si].t) + '</span><span class="gs-arrow">‹</span></div>';
    }
    if (rest) h += '<div class="grp"><div class="grp-body" style="padding-top:6px">' + rest + '</div></div>';
    h += '</div>';
    return h;
  }

  /* ---------- section tree ---------- */
  function treeNodes(nodes, depth) {
    var h = '<div class="children" style="padding-right:' + (depth ? 10 : 0) + 'px;border-right:' + (depth ? '2px solid var(--line)' : '0') + '">';
    for (var i = 0; i < nodes.length; i++) {
      var n = nodes[i];
      var kids = n.children && n.children.length;
      resetAbbr();
      h += '<div class="node child" data-node="' + n.id + '"' + (kids ? ' data-group="1"' : '') + '>';
      h += '<div class="n-body"><div class="n-title">' + rich(n.t) + '</div>' + (n.sub ? '<div class="n-sub">' + rich(n.sub) + '</div>' : '') + '</div>';
      h += '<div class="n-arrow">' + (kids ? '<span class="chev">+</span>' : '‹') + '</div></div>';
      if (kids) h += '<div class="kids" id="kids-' + n.id + '" hidden>' + treeNodes(n.children, depth + 1) + '</div>';
    }
    h += '</div>';
    return h;
  }
  function unitView(u, sec) {
    var lessons = u.lessons || [];
    var mins = 0, i;
    for (i = 0; i < lessons.length; i++) mins += (lessons[i].course && lessons[i].course.minutes) || 4;
    var h = '<div class="crumb">' + rich(sec.t) + ' · ' + rich('الوحدة ' + digits(String(u.no))) + '</div>';
    h += '<div class="u-head"><div class="u-kick">' + ico('layers') + 'الوحدة ' + digits(String(u.no)) + '</div>' +
      '<div class="u-row"><div class="u-ico">' + ico(u.icon || 'book') + '</div>' +
      '<div><h1 class="u-title">' + rich(u.t) + '</h1><p class="u-sub">' + rich(u.sub || (u.node && u.node.sub) || '') + '</p></div></div>' +
      '<div class="chips">' + chip('list', digits(String(lessons.length)) + ' دروس') +
      chip('clock', digits(String(mins)) + ' دقيقة') + chip('target', 'مستوى ' + u.level) + '</div></div>';
    if (u.objectives && u.objectives.length) {
      h += '<div class="cd"><div class="cd-t">' + ico('target') + 'أهداف الوحدة</div><ul class="obj-list">';
      for (i = 0; i < u.objectives.length; i++) h += '<li>' + ico('check') + '<span>' + rich(u.objectives[i]) + '</span></li>';
      h += '</ul></div>';
    }
    h += '<div class="cd"><div class="cd-t">' + ico('list') + 'دروس الوحدة</div>';
    for (i = 0; i < lessons.length; i++) {
      var n = lessons[i], c = n.course || {};
      h += '<div class="lsn' + (isDone(n.id) ? ' done' : '') + '" data-open="' + n.id + '">' +
        '<div class="lsn-no">' + (isDone(n.id) ? '✓' : digits(String(i + 1))) + '</div>' +
        '<div class="lsn-ico">' + ico(c.icon || 'doc') + '</div>' +
        '<div class="lsn-b"><div class="lsn-t">' + rich(lessonShort(n.t)) + '</div>' +
        '<div class="lsn-s">' + rich(c.steps ? digits(String(c.steps.length)) + ' خطوات · مثال عملي · ' + digits(String((c.keys || []).length)) + ' نقاط تفتكرها' : ((c.keys && c.keys.length) ? 'نقاط ومفاتيح سريعة' : 'مرجع سريع')) + '</div></div>' +
        '<div class="lsn-m">' + ico('clock') + digits(String(c.minutes || 4)) + ' د</div></div>';
    }
    h += '</div>';
    if (u.outcome) {
      h += '<div class="cd keys"><div class="cd-t">' + ico('flag') + 'بعد ما تخلص الوحدة</div>' +
        '<p style="margin:0;font-size:.9rem;color:var(--soft);line-height:1.8">' + rich(u.outcome) + '</p></div>';
    }
    var bn = (window.QBANK && window.QBANK[sec.id]) ? window.QBANK[sec.id].length : 0;
    if (bn) {
      h += '<div class="u-nav"><button class="btn" data-quiz="' + sec.id + '">اختبار النظام (' + digits(String(bn)) + ' أسئلة)</button></div>' +
        '<p class="note">الاختبار ' + digits('28') + ' سؤال من بنك الوحدة، بدون كتابة، ودرجة الإتمام ' + digits('90') + '٪ عشان تطلع الشهادة.</p>';
    }
    return h;
  }

  function unitsView(sec) {
    var us = sec.units, i, j, mins = 0, nlsn = 0;
    for (i = 0; i < us.length; i++) {
      nlsn += us[i].lessons.length;
      for (j = 0; j < us[i].lessons.length; j++) mins += (us[i].lessons[j].course && us[i].lessons[j].course.minutes) || 4;
    }
    var h = '<div class="crumb">' + rich('الوحدات') + ' · ' + rich(sec.t) + '</div>';
    h += '<div class="u-head"><div class="u-kick">' + ico('layers') + 'القسم</div>' +
      '<div class="u-row"><div class="u-ico">' + ico('box') + '</div>' +
      '<div><h1 class="u-title">' + rich(sec.t) + '</h1><p class="u-sub">' + rich(sec.sub || '') + '</p></div></div>' +
      '<div class="chips">' + chip('layers', digits(String(us.length)) + ' وحدات') +
      chip('list', digits(String(nlsn)) + ' درس') + chip('clock', digits(String(mins)) + ' دقيقة') + '</div></div>';
    h += '<div class="cd"><div class="cd-t">' + ico('list') + 'وحدات القسم</div>';
    for (i = 0; i < us.length; i++) {
      var u = us[i], um = 0;
      for (j = 0; j < u.lessons.length; j++) um += (u.lessons[j].course && u.lessons[j].course.minutes) || 4;
      h += '<div class="lsn" data-unit="' + sec.id + ':' + u.no + '">' +
        '<div class="lsn-no">' + digits(String(u.no)) + '</div>' +
        '<div class="lsn-ico">' + ico(u.icon || 'book') + '</div>' +
        '<div class="lsn-b"><div class="lsn-t">' + rich(u.t) + '</div>' +
        '<div class="lsn-s">' + rich(digits(String(u.lessons.length)) + ' دروس · ' + digits(String(um)) + ' دقيقة · مستوى ' + (u.level || 'أساسي')) + '</div></div>' +
        '<div class="lsn-m">' + ico('chev') + '</div></div>';
    }
    h += '</div>';
    var bn = (window.QBANK && window.QBANK[sec.id]) ? window.QBANK[sec.id].length : 0;
    if (bn) {
      h += '<div class="u-nav"><button class="btn" data-quiz="' + sec.id + '">اختبار القسم (' + digits(String(bn)) + ' سؤالًا في البنك)</button></div>' +
        '<p class="note">الاختبار ' + digits('28') + ' سؤال من بنك القسم، بدون كتابة، ودرجة الإتمام ' + digits('90') + '٪ عشان تطلع الشهادة.</p>';
    }
    return h;
  }

  function viewSectionLessons(sec) {
    var _si = secImg(sec.id);
    if (sec.units && sec.units.length === 1) return unitView(sec.units[0], sec);
    if (sec.units && sec.units.length > 1) return unitsView(sec);
    var h = '<div class="crumb">' + rich(sec.t) + '</div>';
    var _img = secImg(sec.id) ? '<div class="sec-hero"><img loading="lazy" src="' + secImg(sec.id) + '" alt=""></div>' : '';
    h += treeNodes(sec.nodes, 0);
    var bn = (window.QBANK && window.QBANK[sec.id]) ? window.QBANK[sec.id].length : 0;
    if (bn) {
      h += '<div style="margin:18px 0 0"><button class="btn" data-quiz="' + sec.id + '">اختبر نفسك في الفصل (' + digits(String(bn)) + ' سؤالًا في البنك)</button><p class="note">كل محاولة بتسحب ' + digits('10') + ' أسئلة عشوائية من البنك، والاختيارات بتتلخبط. الشهادة بتطلع لما تجاوب كل الأسئلة صح.</p></div>';
    } else if (sec.quiz && sec.quiz.length) {
      h += '<div style="margin:18px 0 0"><button class="btn" data-quiz="' + sec.id + '">اختبر نفسك في الفصل (' + digits(String(sec.quiz.length)) + ' أسئلة)</button><p class="note">الأسئلة اللي تغلط فيها تفضل تتكرر عليك لحد ما تجاوبها صح، وكل سؤال بيوديك للجزء اللي فيه الإجابة.</p></div>';
    }
    return _img + h;
  }

  function viewSection(sec) {
    if (window.GAME && window.GAME.stageHtml) return window.GAME.stageHtml(sec);
    return viewSectionLessons(sec);
  }

  /* ---------- page ---------- */
  function viewPage(leaf) {
    var idx = -1;
    for (var i = 0; i < LEAVES.length; i++) if (LEAVES[i].id === leaf.id) { idx = i; break; }
    resetAbbr();
    var crumb = leaf.trail.concat([leaf.sec.t]).reverse().join(' · ');
    var mt = String(leaf.t).match(/^(.*?)\s*\(([^)]*)\)\s*$/);
    var ttl = mt ? mt[1] : leaf.t;
    var en = mt ? mt[2] : '';
    if (en && ABBR[en] && seenAbbr[en] === undefined) { en = ABBR[en] + ' \u2013 ' + en; seenAbbr[en] = 1; }
    var c = leaf.node.course || null;
    var lh = '';
    if (c) {
      var un = leaf.node.unitRef || (leaf.sec.units && leaf.sec.units[0]) || null;
      var total = un ? un.lessons.length : (leaf.sec.nodes || []).length;
      crumb = 'الوحدة ' + digits(String((un && un.no) || 1)) + ' · الدرس ' + digits(String(leaf.node.no || 1)) + ' من ' + digits(String(total));
      var kick = 'الدرس ' + digits(String(leaf.node.no || 1)) + ' · ' + digits(String(c.minutes || 4)) + ' دقايق';
      var tt = rich(lessonTitle(ttl));
      var v = Math.abs(idx) % 5;
      if (v === 0) lh = '<div class="lh lh-1"><div class="lh-kicker">' + kick + '</div><div class="lh-t">' + tt + '</div></div>';
      else if (v === 1) lh = '<div class="lh lh-2"><div class="lh-kicker">' + kick + '</div><div class="lh-t">' + tt + '</div></div>';
      else if (v === 2) lh = '<div class="lh lh-3"><div class="lh-kicker">' + kick + '</div><div class="lh-t">' + tt + '</div></div>';
      else if (v === 3) lh = '<div class="lh lh-4"><div class="lh-t">' + tt + '</div></div>';
      else lh = '<div class="lh lh-5"><div class="lh-kicker">' + kick + '</div><div class="lh-t">' + tt + '</div></div>';
    } else {
      var kick2 = rich(leaf.sec.t);
      var tt2 = rich(lessonTitle(ttl));
      var v2 = Math.abs(idx) % 5;
      if (v2 === 0) lh = '<div class="lh lh-1"><div class="lh-kicker">' + kick2 + '</div><div class="lh-t">' + tt2 + '</div></div>';
      else if (v2 === 1) lh = '<div class="lh lh-2"><div class="lh-kicker">' + kick2 + '</div><div class="lh-t">' + tt2 + '</div></div>';
      else if (v2 === 2) lh = '<div class="lh lh-3"><div class="lh-kicker">' + kick2 + '</div><div class="lh-t">' + tt2 + '</div></div>';
      else if (v2 === 3) lh = '<div class="lh lh-4"><div class="lh-t">' + tt2 + '</div></div>';
      else lh = '<div class="lh lh-5"><div class="lh-kicker">' + kick2 + '</div><div class="lh-t">' + tt2 + '</div></div>';
    }
    var arr = (leaf.node.blocks || []).slice(), lead = [];
    if (c) { while (arr.length && arr[0].t === 'p') lead.push(arr.shift()); }
    var inner = blocks(lead);
    if (c && c.steps) {
      inner += '<div class="cd"><div class="cd-t">' + ico('list') + 'خطوة بخطوة</div><ol class="steps">';
      for (var si = 0; si < c.steps.length; si++) {
        inner += '<li><span class="st-n">' + digits(String(si + 1)) + '</span><div><b>' + rich(c.steps[si].t) + '</b>' +
          '<p>' + rich(c.steps[si].x) + '</p></div></li>';
      }
      inner += '</ol></div>';
    }
    inner += blocks(arr);
    if (c && c.ex) inner += '<div class="cd ex"><div class="cd-t">' + ico('spark') + 'مثال عملي</div><p style="margin:0;color:var(--soft);font-size:.92rem">' + rich(c.ex) + '</p></div>';
    if (c && c.keys) {
      inner += '<div class="cd keys"><div class="cd-t">' + ico('flag') + 'نقاط لازم تفتكرها</div><ul>';
      for (var ki = 0; ki < c.keys.length; ki++) inner += '<li>' + ico('check') + '<span>' + rich(c.keys[ki]) + '</span></li>';
      inner += '</ul></div>';
    }
    var h = '<div class="crumb">' + rich(crumb) + '</div>';
    h += '<div class="page">' + lh + (en ? '<div class="p-en">' + FSI + esc(en) + PDI + '</div>' : '') + inner + '</div>';
    var prev = idx > 0 ? LEAVES[idx - 1] : null;
    var next = idx < LEAVES.length - 1 ? LEAVES[idx + 1] : null;
    h += '<div class="pager">';
    h += prev ? '<button data-open="' + prev.id + '"><b>السابق</b>' + rich(c ? lessonTitle(prev.t) : prev.t) + '</button>' : '<span style="flex:1"></span>';
    h += next ? '<button data-open="' + next.id + '"><b>التالي</b>' + rich(c ? lessonTitle(next.t) : next.t) + '</button>' : '<span style="flex:1"></span>';
    h += '</div>';
    if (leaf.sec.quiz && leaf.sec.quiz.length) {
      h += '<div style="margin:14px 0 0"><button class="btn ghost" data-quiz="' + leaf.sec.id + '">' + ((leaf.sec.units && leaf.sec.units.length ? (leaf.sec.units.length > 1 ? 'اختبر نفسك في القسم' : 'اختبر نفسك في الوحدة') : 'اختبر نفسك في الفصل')) + '</button></div>';
    }
    h += '<div class="done-bar"><button class="btn ' + (isDone(leaf.id) ? '' : 'ghost') + '" id="done-btn" data-done="' + leaf.id + '">' + (isDone(leaf.id) ? '✓ خلصت الدرس ده' : 'وقفت هنا · خلصت الدرس') + '</button></div>';
  return h;
  }

  /* ---------- search ---------- */
  function viewSearch() {
    var h = '<div class="searchbox"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg><input id="q" placeholder="اكتب كلمة… (إذن صرف، FEFO، دوران)" autocomplete="off"></div><div id="res"><div class="empty">اكتب كلمتين وطلعلك من كل الأقسام</div></div>';
    return h;
  }
  function norm(t) {
    return String(t).replace(/[\u064B-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').toLowerCase();
  }
  function doSearch(q) {
    var box = $('#res');
    var query = norm(q).trim();
    if (query.length < 2) { box.innerHTML = '<div class="empty">اكتب كلمتين وطلعلك من كل الأقسام</div>'; return; }
    var words = query.split(/\s+/).filter(Boolean);
    var hits = [];
    for (var i = 0; i < LEAVES.length; i++) {
      var lf = LEAVES[i];
      var txt = norm(nodeText(lf.node));
      var score = 0, all = true;
      for (var w = 0; w < words.length; w++) {
        var at = txt.indexOf(words[w]);
        if (at < 0) { all = false; break; }
        if (norm(lf.t).indexOf(words[w]) >= 0) score += 12;
        score += 3;
      }
      if (!all) continue;
      hits.push({ lf: lf, score: score });
    }
    hits.sort(function (a, b) { return b.score - a.score; });
    if (!hits.length) { box.innerHTML = '<div class="empty">مفيش نتيجة. جرّب كلمة تانية.</div>'; return; }
    var out = '<div class="res-list">';
    for (var j = 0; j < Math.min(hits.length, 40); j++) {
      var lf2 = hits[j].lf;
      var raw = nodeText(lf2.node);
      var low = norm(raw);
      var pos = low.indexOf(words[0]);
      var start = Math.max(0, pos - 40);
      var snip = raw.substr(start, 130);
      out += '<div class="res" data-open="' + lf2.id + '"><div class="r-path">' + rich(lf2.sec.t) + '</div><div class="r-title">' + rich(lf2.t, true) + '</div><div class="r-snip">' + rich(snip, true) + '…</div></div>';
    }
    out += '</div>';
    box.innerHTML = out;
  }

  /* ---------- نوتس يومى ---------- */
  function notesList() { return window.NOTES || []; }

  function viewNotes() {
    var N = notesList(), h = '';
    h += '<div class="hero" style="padding:6px 2px 10px"><h1 style="font-size:1.2rem">نوتس يومى</h1>' +
      '<p>' + digits(String(N.length)) + ' ملاحظة إدارية نظرية، كل واحدة قصيرة ومعاها مصدرها.</p></div>';
    for (var i = 0; i < N.length; i++) {
      var n = N[i];
      h += '<div class="card" id="note-' + n.id + '" style="margin-bottom:12px">' +
        '<div class="b-t" style="margin-bottom:6px">' + rich(n.t) + '</div>' +
        '<div style="color:var(--ink);line-height:1.9;white-space:pre-line">' + rich(n.b) + '</div>' +
        '</div>';
    }
    return h;
  }

  function notesCfg() { if (!S.notes) S.notes = { on: false, times: ['09:00'] }; if (!S.notes.times || !S.notes.times.length) S.notes.times = ['09:00']; return S.notes; }

  function doneSections() {
    var out = {}, d = S.done || [];
    for (var i = 0; i < LEAVES.length; i++) {
      var lf = LEAVES[i];
      if (d.indexOf(lf.id) >= 0 && lf.sec) out[lf.sec.id] = 1;
    }
    return out;
  }

  /* النوتس بتتبعت من الأجزاء اللى خلّصها بس */
  function eligibleNotes() {
    var all = notesList(), ds = doneSections(), out = [];
    for (var i = 0; i < all.length; i++) if (!all[i].sec || ds[all[i].sec]) out.push(all[i]);
    if (!out.length) return all;   /* لسه مخلصش حاجة: يبعت من الكل لحد أول درس */
    return out;
  }

  function applyNotes() {
    var c = notesCfg();
    try {
      if (NATIVE.saveNotes) NATIVE.saveNotes(JSON.stringify(eligibleNotes()));
      if (NATIVE.setNotesNotify) NATIVE.setNotesNotify(JSON.stringify({ enabled: !!c.on, times: c.times }));
    } catch (e) { }
  }

  function notesGroupHtml() {
    var c = notesCfg(), h = '';
    h += '<div class="set-group"><h3>نوتس يومى</h3>' +
      '<div class="row"><div><div class="r-l">إشعار نوتس يومى</div><div class="r-s">ملاحظة إدارية نظرية قصيرة كل يوم — نوع إشعار منفصل عن إشعارات المواد</div></div>' +
      '<div class="seg"><button data-notes-on="1" class="' + (c.on ? 'on' : '') + '">مفعّل</button><button data-notes-on="0" class="' + (!c.on ? 'on' : '') + '">متوقف</button></div></div>';
    h += '<div class="row"><div><div class="r-l">مواعيد النوتس</div><div class="r-s">لحد ٥ مواعيد في اليوم</div></div><button class="btn ghost" id="notes-add">+ ضيف ميعاد</button></div>';
    for (var i = 0; i < c.times.length; i++) {
      h += '<div class="row"><div class="r-l">إشعار ' + digits(String(i + 1)) + '</div><div style="display:flex;gap:8px;align-items:center">' +
        '<input type="time" class="tm-in" data-notes-time="' + i + '" value="' + esc(c.times[i]) + '">' +
        (c.times.length > 1 ? '<button class="nt-del" data-notes-del="' + i + '">×</button>' : '') + '</div></div>';
    }
    h += '<div class="row"><button class="btn" id="notes-open">افتح النوتس (' + digits(String(notesList().length)) + ')</button></div>';
    h += '<div class="r-s" id="notes-res"></div></div>';
    return h;
  }

  /* ---------- settings ---------- */
  var THEMES = [['grid', 'شبكة'], ['edit', 'تحريري'], ['rail', 'سكة'], ['index', 'فهرس']];
  var FONT_AR = {'Cairo':'كايرو','Tajawal':'تجوال','Almarai':'المراعى','Noto Naskh':'نوتو نسخ','Amiri':'أميرى','Scheherazade New':'شهرزاد','Reem Kufi':'ريم كوفى','Lateef':'لطيف','Aref Ruqaa':'عارف رقعة','Noto Kufi Arabic':'نوتو كوفى','El Messiri':'المسيرى','Lemonada':'ليموندا','Rakkas':'رقّاص','IBM Plex Sans Arabic':'IBM بلكس','Noto Sans Arabic':'نوتو سانس','Alexandria':'ألكسندريا','Changa':'تشانجا','Mada':'مادا','Markazi Text':'مركزى'};
  var FONTS = ['Cairo', 'Tajawal', 'Almarai', 'Noto Naskh', 'Noto Kufi Arabic', 'Noto Sans Arabic', 'IBM Plex Sans Arabic', 'Amiri', 'El Messiri', 'Alexandria', 'Changa', 'Mada', 'Markazi Text', 'Scheherazade New', 'Reem Kufi', 'Lateef', 'Lemonada', 'Aref Ruqaa'];
  function foldSettings(view) {
    var groups = view.querySelectorAll('.set-group');
    for (var i = 0; i < groups.length; i++) {
      var g = groups[i];
      if (g.classList.contains('acc')) continue;
      var h3 = g.querySelector('h3');
      if (!h3) continue;
      var id = String(h3.textContent || '').trim();
      var open = (S.acc === id);
      var body = document.createElement('div');
      body.className = 'acc-b';
      var kids = [];
      for (var k = 0; k < g.childNodes.length; k++) if (g.childNodes[k] !== h3) kids.push(g.childNodes[k]);
      for (var j = 0; j < kids.length; j++) body.appendChild(kids[j]);
      var btn = document.createElement('button');
      btn.className = 'acc-h' + (open ? ' on' : '');
      btn.setAttribute('data-acc', id);
      btn.innerHTML = '<span class="acc-t">' + esc(id) + '</span><span class="chev">' + (open ? '\u2212' : '+') + '</span>';
      g.innerHTML = '';
      g.appendChild(btn);
      g.appendChild(body);
      g.classList.add('acc');
      body.hidden = !open;
    }
  }

  function viewSettings() {
    var h = '';
    h += '<div class="set-group"><h3>الثيم</h3><div class="themes">';
    for (var i = 0; i < THEMES.length; i++) {
      var t = THEMES[i];
      h += '<div class="th ' + (S.theme === t[0] ? 'on' : '') + '" data-theme-pick="' + t[0] + '">' +
        '<div class="th-prev" data-prev="' + t[0] + '"><i style="height:12px;width:70%;background:var(--accent)"></i><i style="height:8px;width:100%;background:var(--line)"></i><i style="height:8px;width:88%;background:var(--line)"></i><i style="height:8px;width:60%;background:var(--line)"></i></div>' +
        '<div class="th-name">' + t[1] + '</div></div>';
    }
    h += '</div></div>';

    h += '<div class="set-group"><h3>الوضع</h3><div class="row"><div><div class="r-l">نهاري / ليلي</div><div class="r-s">تلقائي مع إعدادات الموبايل</div></div><div class="seg"><button data-night="auto" class="' + (S.night === 'auto' ? 'on' : '') + '">تلقائي</button><button data-night="day" class="' + (S.night === 'day' ? 'on' : '') + '">نهاري</button><button data-night="night" class="' + (S.night === 'night' ? 'on' : '') + '">ليلي</button></div></div>';
    h += '<div class="row"><div><div class="r-l">حجم الخط</div></div><div class="seg"><button data-size="1" class="' + (S.size === 1 ? 'on' : '') + '">صغير</button><button data-size="2" class="' + (S.size === 2 ? 'on' : '') + '">وسط</button><button data-size="3" class="' + (S.size === 3 ? 'on' : '') + '">كبير</button></div></div>';
    h += '<div class="row"><div><div class="r-l">الأرقام</div></div><div class="seg"><button data-digits="ar" class="' + (S.digits === 'ar' ? 'on' : '') + '">عربية</button><button data-digits="en" class="' + (S.digits === 'en' ? 'on' : '') + '">إنجليزية</button></div></div></div>';

    h += '<div class="set-group"><h3>الخط</h3><div class="fonts">';
    for (var f = 0; f < FONTS.length; f++) {
      h += '<div class="fn ' + (S.font === FONTS[f] ? 'on' : '') + '" data-font="' + FONTS[f] + '"><span class="fn-name" style="font-family:\'' + FONTS[f] + '\';font-weight:700">' + FONTS[f] + ' — إذن استلام وصرف</span>' + (S.font === FONTS[f] ? '<span style="color:var(--accent)">✓</span>' : '') + '</div>';
    }
    h += '</div></div>';

    h += notesGroupHtml();

    /* ---- الاسم ---- */
    h += '<div class="set-group"><h3>اسمك</h3>' +
      '<div class="row"><div><div class="r-l">الاسم ثلاثي</div><div class="r-s">بيتكتب في شهادة الاختبار بس</div></div></div>' +
      '<input type="text" class="nm-in" id="nm3-in" placeholder="الاسم الثلاثي" value="' + esc(S.full || '') + '">' +
      '<div class="row" style="margin-top:12px"><div><div class="r-l">الاسم في الإشعارات والعبارات</div><div class="r-s">اتعبّى تلقائي بأول كلمة من الاسم الثلاثي، وتقدر تعدله</div></div></div>' +
      '<input type="text" class="nm-in" id="nm-in" placeholder="اسمك في الإشعارات" value="' + esc(S.name || '') + '">' +
      '<p class="note">العبارات والإشعارات بتستخدم «الاسم في الإشعارات»، والشهادة بتستخدم الاسم الثلاثي.</p></div>';

    /* ---- الإشعارات اليومية ---- */
    var NT = S.notify || { on: false, times: ['08:00'] };
    if (!NT.times || !NT.times.length) NT.times = ['08:00'];
    h += '<div class="set-group"><h3>الإشعارات اليومية</h3>';
    h += '<div class="row"><div><div class="r-l">إشعار بموضوع كامل</div><div class="r-s">' +
      (NT.on ? 'شغال · ' + digits(String(NT.times.length)) + ' إشعار في اليوم' : 'متوقف — مفيش إشعار بيوصلك قبل ما تفعّله') +
      '</div></div><div class="seg"><button data-nt-on="1" class="' + (NT.on ? 'on' : '') + '">مفعّل</button><button data-nt-on="0" class="' + (!NT.on ? 'on' : '') + '">متوقف</button></div></div>';
    h += '<p class="note">الموضوع بيتبعت كامل (عنوان + شرح)، والضغط على الإشعار بيفتح نفس الموضوع جوه التطبيق. الاختيار بالترتيب من غير تكرار لحد ما اللفة تخلص على كل المواضيع.</p>';
    for (var ti = 0; ti < NT.times.length; ti++) {
      h += '<div class="row nt-time"><div class="r-l">إشعار ' + digits(String(ti + 1)) + '</div>' +
        '<input type="time" class="nt-in" data-nt-i="' + ti + '" value="' + NT.times[ti] + '">' +
        (NT.times.length > 1 ? '<button class="nt-del" data-nt-del="' + ti + '" title="شيل">×</button>' : '') +
        '</div>';
    }
    h += '<div class="nt-actions">' +
      (NT.times.length < 5 ? '<button class="btn ghost" id="nt-add">أضف وقت تاني</button>' : '<div class="note">الحد الأقصى ٥ إشعارات في اليوم.</div>') +
      '<button class="btn" id="nt-save">حفظ الإشعارات</button></div>';
    h += '<div id="nt-res" class="note"></div></div>';

    h += '<div class="set-group"><h3>المصادر</h3><button class="btn ghost" data-sources-row="1">المصادر والاعتمادات</button><p class="note">كل صور الدروس ومصادرها فى صفحة واحدة، عشان حقوق الرخصة محفوظة من غير ما تتكرر تحت كل صورة.</p></div>';
    h += '<div class="set-group"><h3>شهاداتى</h3><button class="btn" data-mycerts-row="1">شهاداتى' + (window.GAME && window.GAME.state && window.GAME.state().certs ? ' (' + digits(String(window.GAME.state().certs.length)) + ')' : '') + '</button><p class="note">كل شهادة بتطلع من الامتحان النهائى بتتسجل هنا، وتقدر تعرضها أو تنزّلها تانى فى أى وقت.</p></div>';
    function mkLastMsg() { try { return localStorage.getItem('mk_last_restore') || ''; } catch (e) { return ''; } }
    function syncStatus() {
      try {
        if (!window.SYNC || !window.SYNC.available()) return '';
        if (!window.SYNC.hasCode()) return navigator.onLine === false ? 'بيشتغل أوفلاين — المزامنة هتجهّز أول ما النت يرجع.' : 'بيجهّز المزامنة…';
        var err = window.SYNC.error ? window.SYNC.error() : '';
        if (err === 'missing') return 'الكود ده مش موجود على السيرفر — خد الكود الحالى من الجهاز التانى وادخله هنا.';
        if (err === 'retry') return 'بيحاول يوصل للمخزن تانى…'
        if (err === 'recreated') return 'الكود القديم خلص — اتعمل كود جديد، ادخل الكود الجديد على الجهاز التانى.';
        if (navigator.onLine === false) return 'مفيش نت دلوقتى — المزامنة هتكمل أول ما يرجع.';
        if (window.SYNC.dirty()) return 'فيه تغييرات لسه بترفع…';
        var t = window.SYNC.last();
        if (!t) return 'الكود اتحفظ — المزامنة بتبدأ لوحدها.';
        var el2 = Math.max(0, Math.round((Date.now() - t) / 1000));
        var when = el2 < 8 ? 'دلوقتى'
          : (el2 < 60 ? 'قبل ' + digits(String(el2)) + ' ثانية'
            : (el2 < 3600 ? 'قبل ' + digits(String(Math.round(el2 / 60))) + ' دقيقة'
              : 'قبل ' + digits(String(Math.round(el2 / 3600))) + ' ساعة'));
        return 'متزامن ✓ · آخر تحديث ' + when;
      } catch (e) { return ''; }
    }
    var myCode = '';
    try { myCode = (window.SYNC && window.SYNC.newCode) ? String(window.SYNC.newCode() || '') : ''; } catch (eMC) { }
    var syncGroup = '<div class="set-group"><h3>المزامنة والنسخة الاحتياطية</h3>' +
      (window.SYNC && window.SYNC.available() ? (
        '<div class="row"><div><div class="r-l">المزامنة التلقائية</div><div class="r-s">' + syncStatus() + '</div></div><button class="btn ghost" data-sync-now="1">زامن دلوقتى</button></div>' +
        '<div class="row" style="flex-wrap:wrap;align-items:flex-start;gap:8px"><div style="flex:1 1 100%;min-width:0">' +
          '<div class="r-l">كودك</div>' +
          '<div class="r-s">كود قصير بيرجّع تقدمك على أى جهاز تانى. «انسخ الكود» بيرفع آخر نسخة للسيرفر الأول، وبعد كده بينسخ الكود.</div>' +
          '<div id="mkShort" dir="ltr" style="margin-top:6px;padding:10px 12px;border-radius:10px;background:rgba(0,0,0,.06);font-family:ui-monospace,Menlo,Consolas,monospace;font-size:17px;letter-spacing:.5px;text-align:center;user-select:all">' + (myCode ? esc(myCode) : '—') + '</div>' +
        '</div></div>' +
        '<div class="row"><button class="btn" data-mk-copy="1" style="flex:1 1 100%">انسخ الكود</button></div>' +
        '<div class="row" style="flex-wrap:wrap;align-items:flex-start;gap:8px"><div style="flex:1 1 100%;min-width:0">' +
          '<div class="r-l">ترجيع بكود</div>' +
          '<div class="r-s">حط الكود القصير من الجهاز التانى. كود النسخة القديم (MK1-…) بيشتغل هنا كمان.</div>' +
          '<input id="mkCode" class="set-in" type="text" spellcheck="false" autocapitalize="off" autocomplete="off" placeholder="مثال: ge2209OnKHDv" style="width:100%;direction:ltr;text-align:left;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:13px;margin-top:6px">' +
          '<div class="r-s" id="mkCodeLen" style="opacity:.7"></div>' +
        '</div></div>' +
        '<div class="row"><button class="btn" data-mk-link="1" style="flex:1 1 100%">اربط</button></div>' +
        '<div class="r-s" id="syncLinkMsg" style="min-height:18px">' + esc(mkLastMsg()) + '</div>' +
        '<div class="row" style="flex:1;flex-wrap:wrap;align-items:flex-start;gap:8px"><div style="flex:1 1 190px;min-width:0"><div class="r-l">استرجع من ملف</div><div class="r-s">لو الكود ضاع بعد إعادة التثبيت: اختار ملف النسخة الاحتياطية وهو بيرجع لك الكود.</div></div><button class="btn ghost" data-sync-fromfile="1" style="flex:0 0 auto;white-space:nowrap;align-self:flex-start">اختار ملف</button></div>' +
        '<div class="row" style="flex:1;flex-wrap:wrap;align-items:flex-start;gap:8px"><div style="flex:1 1 190px;min-width:0"><div class="r-l">احفظ ملف النسخة</div><div class="r-s">بيحفظ ملف النسخة (مشفّر) في المكان اللي تختاره — درايف أو التنزيلات — عشان ترجّعه في أى وقت أو تبعته لنفسك.</div></div><button class="btn ghost" data-sync-savefile="1" style="flex:0 0 auto;white-space:nowrap;align-self:flex-start">احفظ</button></div>' +
        '<div class="r-s" id="syncSaveMsg"></div>' +
        '<div class="r-s" id="syncFileMsg"></div>' +
        '<p class="note">الكود ده هو نسختك وحسابك في نفس الوقت: انسخه أو احفظ ملفه، وعلى أى جهاز تانى الصقه واضغط «اربط» — يرجّع تقدمك وشهاداتك ويربط الجهازين، وبعد كده الاتنين بيتزامنوا لوحدهم. الكود سرّك: أى حد يعرفه يقدر يقرا بياناتك. خلى التطبيق يفتح مرة كل شهر على الأقل: المخزن المجانى بيتمسح لو عدّ ٣٠ يوم من غير كتابة.</p>'
      ) : '') + '</div>';
    h += '<div class="set-group"><h3>تحديث المحتوى</h3>' +
      '<div class="note" id="upset">' + (UPD.msg || ('انت على أحدث نسخة (' + verTxt() + ')' + (bundleVer() ? ' · محتوى ' + verTxt(bundleVer()) : ''))) + '</div>' +
      '<div style="display:flex;flex-direction:column;gap:8px;margin-top:10px">' +
      '<button class="btn" id="up-check">افحص التحديث</button>' +
      '<button class="btn ghost" id="up-content">تحديث المحتوى بس</button>' +
      '<button class="btn ghost" id="up-full">تحديث كامل (APK)</button>' +
      '<button class="btn ghost" id="up-stop">' + (updOff() ? 'تشغيل التحديثات التلقائية' : 'إيقاف التحديث') + '</button>' +
      '<button class="btn ghost" id="up-back">رجوع للنسخة السابقة (prev)</button>' +
      '</div>' +
      '<div class="r-s" style="margin-top:8px">التحديث بينزّل الملفات اللى اتغيرت بس (المحتوى والصور الجديدة)، من غير تثبيت.</div></div>';
    h += '<div class="set-group"><h3>عن التطبيق</h3><div class="row"><div><div class="r-l">مرجع المخازن</div><div class="r-s">' + digits(String(LEAVES.length)) + ' موضوع · ' + digits(String(SECTIONS.length)) + ' أقسام · شغال من غير نت</div></div></div><p class="note">كل حاجة جوه التطبيق مكتوبة ببساطة وبمصطلحاتها الإنجليزية جنب العربي عشان تبقى جاهز للمقابلات والاختبارات.</p></div>';
    h = syncGroup + h;                 /* كارت الكود فوق الإعدادات */
    return h;
  }

  /* ---------- quiz ---------- */
  var QZ = null;
  function startQuiz(secId) {
    var sec = null;
    for (var i = 0; i < SECTIONS.length; i++) if (SECTIONS[i].id === secId) sec = SECTIONS[i];
    if (!sec) return;
    if (window.Q2 && window.Q2.hasBank(sec.id)) { window.Q2.start(sec); go({ v: 'q2', sec: sec }); return; }
    QZ = { sec: sec, order: [], pos: 0, wrong: {}, firstTry: 0, done: 0, total: sec.quiz.length, picked: null, shown: false, retry: [] };
    for (var q = 0; q < sec.quiz.length; q++) QZ.order.push(q);
    go({ v: 'quiz', sec: sec });
  }
  function certData() {
    if (!QZ) return null;
    var pct = QZ.total ? Math.round(QZ.firstTry / QZ.total * 100) : 0;
    var nm = (S.full || '').trim() || (S.name || '').trim();
    return { name: nm, section: QZ.sec.t, score: QZ.firstTry, total: QZ.total, pct: pct };
  }
  function paintCertIfAny() {
    var cv = document.getElementById('certcv');
    if (!cv || !window.CERT) return;
    var d = certData();
    if (!d) return;
    try {
      if (document.fonts && document.fonts.load) {
        Promise.all(['700 31px Amiri', '400 15px Amiri'].map(function (f) { return document.fonts.load(f); }))
          .then(function () { window.CERT.paint(cv, d); }, function () { window.CERT.paint(cv, d); });
      } else {
        window.CERT.paint(cv, d);
      }
    } catch (e) { }
  }
  window.__certSaved = function (ok) {
    var el = document.getElementById('cert-res');
    if (el) el.textContent = ok ? 'اتحفظت على الموبايل.' : 'ماحصلش حفظ. جرّب تاني.';
  };

  function curQ() {
    if (!QZ) return null;
    if (QZ.pos < QZ.order.length) return QZ.sec.quiz[QZ.order[QZ.pos]];
    return null;
  }
  function viewQuiz() {
    resetAbbr();
    if (!QZ) return '<div class="empty">…</div>';
    var q = curQ();
    if (!q) {
      var pct = QZ.total ? Math.round(QZ.firstTry / QZ.total * 100) : 0;
      var wrongN = Object.keys(QZ.wrong).length;
      var h = '<div class="score"><div class="big">\u2066' + digits(pct) + '٪\u2069</div><p>جاوبت ' + digits(QZ.firstTry) + ' صح من أول مرة من ' + digits(QZ.total) + ' سؤال</p>';
      if (wrongN) h += '<p>فيه ' + digits(wrongN) + ' سؤال غلطت فيهم واتكروا عليك لحد ما جبتهم صح.</p>';
      h += '<button class="btn" data-quiz="' + QZ.sec.id + '">أعد الاختبار</button><div style="height:10px"></div><button class="btn ghost" id="qz-back">رجوع للفصل</button>';
      h += '<div class="certwrap"><div class="lr-t">شهادة إتمام الاختبار</div>';
      h += '<canvas id="certcv" class="certcv"></canvas>';
      h += '<button class="btn" id="cert-share">استخرج الشهادة وشاركها</button>';
      h += '<div style="height:10px"></div><button class="btn ghost" id="cert-save">حفظ على الموبايل</button>';
      h += '<div id="cert-res" class="note"></div></div></div>';
      return h;
    }
    var h2 = '<div class="qz-top"><span>سؤال ' + digits(QZ.pos + 1) + ' من ' + digits(QZ.order.length) + '</span><span>' + rich(QZ.sec.t) + '</span></div>';
    h2 += '<div class="bar"><i style="width:' + Math.round(QZ.pos / QZ.order.length * 100) + '%"></i></div>';
    h2 += '<div class="page"><div class="qz-q">' + rich(q.q) + '</div>';
    for (var i = 0; i < q.opts.length; i++) {
      var o = q.opts[i];
      var cls = 'opt';
      if (QZ.shown) {
        if (o.ok) cls += ' ok';
        else if (QZ.picked === i) cls += ' no';
        else cls += ' dim';
      }
      h2 += '<div class="' + cls + '" data-opt="' + i + '"><span class="onum">' + digits(String(i + 1)) + '</span><span>' + rich(o.x) + '</span></div>';
    }
    if (QZ.shown) {
      var good = q.opts[QZ.picked] && q.opts[QZ.picked].ok;
      var correct = null;
      for (var c = 0; c < q.opts.length; c++) if (q.opts[c].ok) correct = q.opts[c];
      h2 += '<div class="qz-fb ' + (good ? 'ok' : 'no') + '">';
      if (good) h2 += '<b>صح.</b> ' + rich(correct.why || '');
      else h2 += '<b>غلط.</b> الصح: <b>' + rich(correct.x) + '</b>. ' + rich(correct.why || '') + '<br><br><b>اللي في اختيارك:</b> ' + rich((q.opts[QZ.picked] || {}).why || 'الاختيار ده مش دقيق.');
      h2 += '</div>';
      if (QZ.msg) {
        h2 += '<div class="qz-msg ' + (good ? 'ok' : 'no') + '">' + esc(QZ.msg) +
          (good ? '' : ' — راجع السؤال والشرح قبل ما تكمّل.') + '</div>';
      }
      h2 += '<div class="qz-actions"><button class="btn qz-next" id="qz-next">' + (good ? 'التالي' : 'كمّل') + '</button><button class="btn ghost" data-open="' + q.link + '">راجع الجزء</button></div>';
      if (!good) h2 += '<p class="note" style="text-align:center">السؤال ده هيتكرر عليك في آخر الاختبار لحد ما تجاوبه صح.</p>';
    }
    h2 += '</div>';
    return h2;
  }
  function pickOpt(i) {
    if (!QZ || QZ.shown) return;
    var q = curQ();
    if (!q) return;
    QZ.picked = i;
    QZ.shown = true;
    QZ.msg = nextPhrase(q.opts[i].ok ? 'praise' : 'encourage');
    if (q.opts[i].ok) {
      QZ.firstTry += 1;
      QZ.done += 1;
    } else {
      QZ.wrong[QZ.order[QZ.pos]] = true;
      QZ.retry.push(QZ.order[QZ.pos]);
    }
    render();
  }
  function quizNext() {
    if (!QZ) return;
    QZ.shown = false;
    QZ.picked = null;
    QZ.msg = null;
    QZ.pos += 1;
    if (QZ.pos >= QZ.order.length && QZ.retry.length) {
      QZ.order = QZ.order.concat(QZ.retry);
      QZ.retry = [];
    }
    render();
  }

  /* ---------- update ---------- */
  function cmpVer(a, b) {
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) {
      var p = parseInt(x[i] || '0', 10), q = parseInt(y[i] || '0', 10);
      if (p !== q) return p > q ? 1 : -1;
    }
    return 0;
  }
  function bundleVer() { try { return localStorage.getItem('mk_bundle_ver') || ''; } catch (e) { return ''; } }
  /* شريط التحميل: بيظهر فورًا عند الضغط، بيبدأ من صفر، وبيفضل ظاهر لحد ١٠٠٪ */
  function upBarShow(pct) {
    var els = document.querySelectorAll('[data-upbar]');
    for (var i = 0; i < els.length; i++) {
      els[i].hidden = false;
      var b = els[i].querySelector('i');
      if (b) b.style.width = Math.max(0, Math.min(100, pct || 0)) + '%';
    }
  }
  function setStatus(t) { UPD.msg = t; var el = $('#upres2'); if (el) el.innerHTML = t; var e2 = document.getElementById('upset'); if (e2) e2.innerHTML = t; }
  function updRefresh() { var el = $('#upstate'); if (el) el.innerHTML = UPD.msg || ('انت على النسخة ' + verTxt() + (bundleVer() ? ' · محتوى ' + verTxt(bundleVer()) : '')); }

  function checkUpdate(silent) {
    if (UPD.busy) return;
    UPD.busy = true;
    setStatus('بيفحص التحديث…');
    upFetch('version.json', function (raw) {
      UPD.busy = false;
      var info = null;
      try { info = JSON.parse(raw); } catch (e) { info = null; }
      if (!info || !info.version) { setStatus('ملف التحديث مش مفهوم. (انت على النسخة ' + verTxt() + ')'); return; }
      UPD.info = info;
      var newer = cmpVer(info.version, appVersion()) > 0;
      var newContent = info.content && cmpVer(String(info.content), bundleVer() || '0') > 0;
      if (newer) {
        setStatus('<b style="color:var(--accent)">فيه تحديث متاح: نسخة ' + verTxt(info.version) + '</b>' +
          (info.notes ? '<br>' + rich(info.notes) : '') +
          '<br><span class="r-s">السيرفر: ' + esc(UPD.host || '') + '</span>');
      } else if (newContent) {
        setStatus('<b style="color:var(--accent)">فيه تحديث محتوى جديد (' + verTxt(String(info.content)) + ')</b>' +
          '<br><span class="r-s">مش محتاج تثبيت — بيتنزّل جوه التطبيق</span>');
      } else {
        setStatus('انت على آخر نسخة (' + verTxt() + ') ومحتوى محدّث.');
      }
    }, function () { UPD.busy = false; setStatus('معرفتش أوصل للسيرفر. اتأكد من النت وجرب تاني. (انت على النسخة ' + verTxt() + ')'); });
  }

  function fetchNewImgs(info, done) {
    upFetch('imgs.json', function (raw) {
      var man = null;
      try { man = JSON.parse(raw); } catch (e) { man = null; }
      if (!man) { done(0); return; }
      var loc = imgManLocal(), cache = imgCache(), add = {}, need = [], bytes = 0, i;

      for (var k in man) { if (!loc[k] || loc[k] !== (man[k] && man[k].h)) { need.push(k); bytes += (+(man[k] && man[k].s) || 0); } }
      if (!need.length) { done(0); return; }
      if (bytes > 3 * 1048576) { setStatus('الصور الجديدة كبيرة (' + fmtSize(bytes) + '). هنزّل المحتوى بس دلوقتى.'); }
      var got = 0, idx = 0;
      function step() {
        if (idx >= need.length) { finish(); return; }
        var p = need[idx++];
        if (bytes > 3 * 1048576) { step(); return; }
        var xhr = new XMLHttpRequest();
        UPD.xhr = xhr;
        var url = (UPD.host || UPDATE_HOSTS[1]) + p + '?t=' + Date.now();
        xhr.open('GET', url, true);
        xhr.responseType = 'arraybuffer';
        xhr.timeout = 25000;
        xhr.onload = function () {
          if (xhr.status >= 200 && xhr.status < 300 && xhr.response && xhr.response.byteLength) {
            try {
              var u8 = new Uint8Array(xhr.response), bin = '';
              for (var j = 0; j < u8.length; j += 4096) bin += String.fromCharCode.apply(null, u8.subarray(j, j + 4096));
              cache[p] = 'data:image/webp;base64,' + btoa(bin);
              add[p] = man[p].h;
              got++;
            } catch (e) { }
          }
          step();
        };
        xhr.onerror = xhr.ontimeout = function () { step(); };
        xhr.send();
      }
      function finish() {
        try {
          /* سقف كاش الصور: 400 كيلو، والأحدث بس هو اللى يفضل */
          try {
            var CAP = 400 * 1024, tot = 0, ks = [], ii;
            for (ii in cache) if (cache.hasOwnProperty(ii)) ks.push(ii);
            for (ii = ks.length - 1; ii >= 0; ii--) { tot += (cache[ks[ii]] || '').length; if (tot > CAP) delete cache[ks[ii]]; }
          } catch (e0) { }
          safeSet('mk_imgc', JSON.stringify(cache), false);
          var prev = {};
          try { prev = JSON.parse(localStorage.getItem('mk_img_man') || '{}'); } catch (e) { }
          for (var kk in add) prev[kk] = add[kk];
          localStorage.setItem('mk_img_man', JSON.stringify(prev));
        } catch (e) { }
        done(got);
      }
      step();
    }, function () { done(0); });
  }

  function contentUpdate() {
    if (UPD.busy) return;
    var info = UPD.info;
    if (!info) { setStatus('اعمل فحص الأول.'); return; }
    if (!info.bundle) { setStatus('مفيش حزمة محتوى على السيرفر.'); return; }
    UPD.busy = true;
    upBarShow(0);                       /* الشريط بيظهر قبل أى طلب شبكة */
    setStatus('بينزّل تحديث المحتوى…');
    upFetch(String(info.bundle), function (txt) {
      UPD.busy = false;
      if (!txt || txt.length < 500) { setStatus('حزمة المحتوى مش مكتملة.'); return; }
      try {
        localStorage.setItem('mk_bundle_prev', localStorage.getItem('mk_bundle') || '');
        localStorage.setItem('mk_bundle_prev_ver', bundleVer());
        localStorage.setItem('mk_bundle', txt);
        localStorage.setItem('mk_bundle_ver', String(info.content || info.version || ''));
      } catch (e) { setStatus('مساحة التخزين مش كافية.'); return; }
      upBarShow(90);
      setStatus('اتحدّث المحتوى. بيجيب الصور الجديدة…');
      fetchNewImgs(info, function (n) {
        upBarShow(100);
        setStatus('اتحدّث المحتوى' + (n ? ' و' + digits(String(n)) + ' صورة جديدة' : '') + '. بيعيد التحميل…');
        setTimeout(function () { try { location.reload(); } catch (e) { } }, 800);
      });
    }, function () { UPD.busy = false; setStatus('فشل تنزيل المحتوى. جرب تاني.'); },
       function (r) { upBarShow(Math.round(Math.min(1, r) * 90)); });
  }

  function fullUpdate() {
    var info = UPD.info;
    var url = (info && info.apk) || APK_URL;
    var name = 'makhazen-' + ((info && info.version) || verTxt()) + '.apk';
    if (window.UPDB && window.UPDB.download) {
      setStatus('بينزّل النسخة الجديدة…');
      window.UPDB.download(url, name, 'تحديث مخازن', (info && info.size) || 0);
      return;
    }
    setStatus('بيفتح رابط النسخة الجديدة (' + digits((((info && info.size) || 0) / 1048576).toFixed(1)) + ' ميجا)…');
    try { NATIVE.openUrl(url); } catch (e) { }
  }

  function stopUpdate() {
    try { if (UPD.xhr) { UPD.xhr.abort(); UPD.xhr = null; } } catch (e) { }
    UPD.busy = false;
    setStatus('اتوقف التحديث. انت لسه على النسخة ' + verTxt() + '.');
  }

  function rollback() {
    var prev = null, pv = '';
    try { prev = localStorage.getItem('mk_bundle_prev'); pv = localStorage.getItem('mk_bundle_prev_ver') || ''; } catch (e) { }
    if (!prev) { setStatus('مفيش نسخة محتوى سابقة محفوظة.'); return; }
    try {
      var cur = localStorage.getItem('mk_bundle'), cv = bundleVer();
      localStorage.setItem('mk_bundle', prev);
      localStorage.setItem('mk_bundle_ver', pv);
      localStorage.setItem('mk_bundle_prev', cur || '');
      localStorage.setItem('mk_bundle_prev_ver', cv);
    } catch (e) { setStatus('الرجوع فشل.'); return; }
    setStatus('رجعت للنسخة السابقة. بيعيد التحميل…');
    setTimeout(function () { try { location.reload(); } catch (e) { } }, 600);
  }

  function viewUpdate() {
    var h = '';
    h += '<div class="hero" style="padding:4px 2px 10px"><h1 style="font-size:1.2rem">التحديث</h1>' +
      '<p>نسخة التطبيق ' + verTxt() + (bundleVer() ? ' · محتوى ' + verTxt(bundleVer()) : '') + '</p></div>';
    h += '<div class="card"><div id="upstate" style="line-height:1.9">' + (UPD.msg || 'اعمل فحص عشان تعرف فيه تحديث ولا لأ.') + '</div>' +
      '<div class="upbar" data-upbar hidden><i style="width:0%"></i></div>' +
      '<div id="upres2" style="margin-top:10px;line-height:1.9"></div></div>';
    h += '<div class="set-group"><h3>إيه اللي عايز تعمله</h3>' +
      '<div style="display:flex;flex-direction:column;gap:10px">' +
      '<button class="btn" id="up-check">اتأكد من التحديث</button>' +
      '<button class="btn ghost" id="up-content">تحديث المحتوى (بدون تثبيت)</button>' +
      '<button class="btn ghost" id="up-full">تحديث كامل (نسخة جديدة من التطبيق)</button>' +
      '<button class="btn ghost" id="up-stop">إيقاف التحديث</button>' +
      '<button class="btn ghost" id="up-back">الرجوع للنسخة السابقة</button>' +
      '</div></div>';
    h += '<div class="r-s" style="margin:10px 2px">السيرفرات: جيت هوب (mahmoudnagy486.github.io) وسيرات (mahmoudnagy486.github.io). بيجرّب الأول ولو مش متاح بينتقل للتانى.</div>';
    return h;
  }

  /* ---------- حجم الخط: ورقة سفلية ---------- */
  function sheetOpen() {
    var sh = document.getElementById('sheet');
    if (!sh) return;
    var b = +(S.fsBody || 18), hh = +(S.fsHead || 24);
    var inner = document.querySelector('.sheet-in');
    inner.innerHTML =
      '<div class="sh-t">حجم الخط</div>' +
      '<div class="sh-row"><div><div class="sh-l">العنوان</div><div class="sh-v">' + digits(String(hh)) + '</div></div>' +
      '<div class="sh-btns"><button class="sh-b" data-fs="head" data-d="-2">A−</button><button class="sh-b" data-fs="head" data-d="2">A+</button></div></div>' +
      '<div class="sh-row"><div><div class="sh-l">الشرح</div><div class="sh-v">' + digits(String(b)) + '</div></div>' +
      '<div class="sh-btns"><button class="sh-b" data-fs="body" data-d="-1">A−</button><button class="sh-b" data-fs="body" data-d="1">A+</button></div></div>' +
      '<button class="btn ghost sh-close" id="sh-close">قفل</button>';
    sh.hidden = false;
    sh.style.display = 'flex';
    sh.classList.add('on');
  }
  function sheetClose() {
    var sh = document.getElementById('sheet');
    if (sh) { sh.hidden = true; sh.style.display = 'none'; sh.classList.remove('on'); }
  }
  function fontStep(kind, d) {
    if (kind === 'head') {
      S.fsHead = Math.min(32, Math.max(16, (+(S.fsHead || 24)) + d));
    } else {
      S.fsBody = Math.min(26, Math.max(14, (+(S.fsBody || 18)) + d));
    }
    saveSettings(); applyLook(); sheetOpen();
  }

  /* ---------- zoom ---------- */
  function toggleZoom(img) {
    var fig = img.closest('.fig');
    if (!fig) return;
    fig.classList.toggle('zoomed');
    var hint = fig.querySelector('.z-hint');
    if (hint) hint.textContent = fig.classList.contains('zoomed') ? '⤢ اضغط الصورة للتصغير' : '⤢ اضغط الصورة للتكبير';
    if (fig.classList.contains('zoomed')) fig.scrollLeft = 0;
  }

  /* ---------- events ---------- */
  document.addEventListener('click', function (ev) {
    var t = ev.target;
    var el;
    if ((el = t.closest('[data-home]'))) { go({ v: 'home' }); return; }
    if ((el = t.closest('[data-resume]'))) { resumeLast(); return; }
    if ((el = t.closest('[data-nextstage]'))) { nextStage(); return; }
    if ((el = t.closest('[data-backup-out]'))) {
      if (!window.SYNC) return;
      window.SYNC.exportCode().then(function (code) {
        var box = document.getElementById('bkOut');
        if (!box) return;
        box.innerHTML = '<textarea id="bkCode" class="set-in" readonly rows="4" style="width:100%;direction:ltr;font-size:12px">' + esc(code) + '</textarea>' +
          '<button class="btn" data-copy-code="1">انسخ الكود</button>';
      });
      return;
    }
    if ((el = t.closest('[data-copy-code]'))) {
      var ta = document.getElementById('bkCode');
      if (ta) { ta.select(); try { document.execCommand('copy'); } catch (e) { } if (navigator.clipboard) navigator.clipboard.writeText(ta.value); }
      try { if (window.GAME && window.GAME.toast) window.GAME.toast('الكود اتنسخ.'); } catch (e) { }
      return;
    }
    if ((el = t.closest('[data-mk-copy]'))) {
      var m2 = document.getElementById('syncLinkMsg');
      if (!window.SYNC) return;
      if (m2) { m2.style.color = ''; m2.textContent = 'بيرفع آخر نسخة للسيرفر…'; }
      window.SYNC.pushNow().then(function (r) {
        m2 = document.getElementById('syncLinkMsg');
        if (!r || !r.ok) {
          if (m2) {
            m2.style.color = '#B4544B';
            m2.textContent = (r && r.reason === 'verify-failed')
              ? 'الرفع مش متأكد إنه وصل — جرّب «زامن دلوقتى» تانى، أو استخدم «احفظ ملف».'
              : 'مش قادر أرفع النسخة دلوقتى — جرّب تانى، أو استخدم «احفظ ملف».';
          }
          return;
        }
        var sc = String(r.code || (window.SYNC.newCode ? window.SYNC.newCode() : ''));
        var box = document.getElementById('mkShort'); if (box) box.textContent = sc;
        var inp = document.getElementById('mkCode'); if (inp) { inp.value = sc; try { inp.focus(); inp.select(); } catch (e0) { } }
        var ln2 = document.getElementById('mkCodeLen'); if (ln2) { ln2.textContent = digits(String(sc.length)) + ' حرف'; ln2.style.color = ''; }
        copyVerify(sc, function (okCopy) {
          m2 = document.getElementById('syncLinkMsg');
          var msgC = okCopy
            ? ('الكود اتنسخ ✓ · ' + sc + ' · XP ' + digits(String(r.xp || 0)) + ' · شهادات ' + digits(String(r.certs || 0)))
            : ('الكود جاهز ومحدد (' + sc + ') — اضغط Ctrl+C أو ضغطة طويلة ← نسخ');
          try { localStorage.setItem('mk_last_restore', msgC); } catch (eL3) { }
          if (m2) m2.textContent = msgC;
        });
      }).catch(function () {
        if (m2) { m2.style.color = '#B4544B'; m2.textContent = 'مش قادر أطلع الكود دلوقتى — جرّب تانى.'; }
      });
      return;
    }
    if ((el = t.closest('[data-mk-link]'))) {
      var ta = document.getElementById('mkCode');
      var lmsg = document.getElementById('syncLinkMsg');
      function sayLink(x, bad) { if (lmsg) { lmsg.textContent = x; lmsg.style.color = bad ? '#B4544B' : ''; } }
      if (!ta || !window.SYNC) return;
      var lc = String(ta.value || '').trim();
      if (!lc) { sayLink('الصق الكود الأول.', 1); return; }
      function restored() {
        var pl = {};
        try { pl = window.SYNC.payload() || {}; } catch (eP) { pl = {}; }
        var xpN = pl.xp || 0, crN = (pl.certs || []).length;
        var msg2 = 'اترجعت ✓ · XP ' + digits(String(xpN)) + ' · شهادات ' + digits(String(crN));
        try { localStorage.setItem('mk_last_restore', msg2); } catch (eL) { }
        if (navigator.onLine !== false && window.SYNC.syncNow) { try { window.SYNC.syncNow({ full: true }); } catch (eS) { } }
        sayLink(msg2);
        try { setTimeout(function () { location.reload(); }, 900); } catch (eR) { }
      }
      if (/^MK1-/i.test(lc.replace(/\s+/g, ''))) {
        sayLink('بيرجّع نسختك…');
        window.SYNC.importCode(lc).then(restored).catch(function (eI) {
          sayLink((window.SYNC && window.SYNC.codeMsg) ? window.SYNC.codeMsg(eI) : 'الكود مش سليم — راجع إنك نسخته كامل (لازم يبدأ بـMK1-).', 1);
        });
        return;
      }
      sayLink('بيربط الجهاز…');
      window.SYNC.link(lc).then(function (r) {
        if (r && r.ok) {
          var pl2 = {};
          try { pl2 = window.SYNC.payload() || {}; } catch (eP2) { pl2 = {}; }
          var msgL = 'اتربط ✓ · XP ' + digits(String(pl2.xp || 0)) + ' · شهادات ' + digits(String((pl2.certs || []).length));
          try { localStorage.setItem('mk_last_restore', msgL); } catch (eL2) { }
          sayLink(msgL);
          try { setTimeout(function () { location.reload(); }, 900); } catch (eR2) { }
        } else if (r && r.reason === 'missing') {
          sayLink('الكود ده مش موجود على السيرفر — راجع الكود من الجهاز التانى.', 1);
        } else {
          sayLink('مش قادر أربط دلوقتى — جرّب تانى.', 1);
        }
      }).catch(function () { sayLink('مش قادر أربط دلوقتى — جرّب تانى.', 1); });
      return;
    }
    if ((el = t.closest('[data-backup-in]'))) {
      var inp = document.getElementById('bkIn');
      if (!inp || !window.SYNC) return;
      window.SYNC.importCode(inp.value).then(function () {
        try { if (window.GAME && window.GAME.toast) window.GAME.toast('اترجعت كل حاجة ✓'); } catch (e) { }
        render();
      }).catch(function (e) {
        try { if (window.GAME && window.GAME.toast) window.GAME.toast('الكود مش سليم — راجع إنك نسخته كامل.'); } catch (e2) { }
      });
      return;
    }
    if ((el = t.closest('[data-sync-reveal]'))) {
      syncReveal = 1;
      render();
      return;
    }
    if ((el = t.closest('[data-sync-savefile]'))) {
      var smsg = document.getElementById('syncSaveMsg');
      function saySave(x) { if (smsg) smsg.textContent = x; }
      if (!(window.Native && window.Native.exportSyncFile)) { saySave('حفظ الملف بيشتغل جوه التطبيق بس — انسخ الكود من فوق.'); return; }
      if (!window.SYNC || !window.SYNC.hasCode || !window.SYNC.hasCode()) { saySave('لسه مفيش كود — استنى ثانية وجرب تانى.'); return; }
      try { window.Native.exportSyncFile(String(window.SYNC.code())); } catch (e) { saySave('مش قادر يفتح مكان الحفظ.'); return; }
      saySave('اختار مكان الحفظ…');
      var stries = 0;
      var siv = setInterval(function () {
        stries++;
        var st = '';
        try { st = String(window.Native.exportState() || ''); } catch (e2) { }
        if (st === 'ok') { clearInterval(siv); saySave('الملف اتحفظ ✓ — خليه في درايف أو ابعته لنفسك.'); return; }
        if (st === 'cancel') { clearInterval(siv); saySave('اتلغى الحفظ.'); return; }
        if (st === 'fail') { clearInterval(siv); saySave('مقدرتش أكتب الملف في المكان ده — جرب مكان تانى.'); return; }
        if (stries > 240) { clearInterval(siv); saySave(''); }
      }, 500);
      return;
    }
    if ((el = t.closest('[data-sync-fromfile]'))) {
      var msg = document.getElementById('syncFileMsg');
      function say(x) { if (msg) msg.textContent = x; }
      if (!(window.Native && window.Native.pickSyncFile)) { say('الاسترجاع من ملف بيشتغل جوه التطبيق بس — على الويب الصق الكود.'); return; }
      try { window.Native.pickSyncFile(); } catch (e) { say('مش قادر يفتح اختيار الملف.'); return; }
      say('اختار الملف…');
      var tries = 0;
      var iv = setInterval(function () {
        tries++;
        var got = '';
        try { got = String(window.Native.pickedSyncCode() || '').trim(); } catch (e) { }
        if (got) {
          clearInterval(iv);
          try { window.SYNC.setCode(got, false); } catch (e) { }
          try { if (window.SYNC.syncNow) window.SYNC.syncNow({ full: true }); } catch (e) { }
          say('اتقرا الكود من الملف ✓');
          render();
          return;
        }
        if (tries > 120) { clearInterval(iv); say('مفيش ملف اتقرا. جرب تانى أو الصق الكود بيدك.'); }
      }, 500);
      return;
    }
    if ((el = t.closest('[data-copy-homecode]'))) {
      if (!window.SYNC) return;
      try { if (navigator.clipboard) navigator.clipboard.writeText(window.SYNC.code()); } catch (e) { }
      try { if (window.GAME && window.GAME.toast) window.GAME.toast('الكود اتنسخ.'); } catch (e) { }
      return;
    }
    if ((el = t.closest('[data-copy-synccode]'))) {
      if (!window.SYNC) return;
      try { if (navigator.clipboard) navigator.clipboard.writeText(window.SYNC.code()); } catch (e) { }
      try { if (window.GAME && window.GAME.toast) window.GAME.toast('الكود اتنسخ.'); } catch (e) { }
      return;
    }
    if ((el = t.closest('[data-sync-link]'))) {
      var sc = document.getElementById('syncCodeIn');
      if (!sc || !window.SYNC) return;
      var c = String(sc.value || '').trim();
      if (!c) return;
      /* كود النسخة الاحتياطية (MK1-…) مش كود ربط: بنقول للمستخدم يحطه فين */
      if (/^MK1-/i.test(c.replace(/\s+/g, ''))) {
        try { if (window.GAME && window.GAME.toast) window.GAME.toast('ده كود نسخة احتياطية، حطه في خانة «استرجع من ملف» أو «الصق كود النسخة الاحتياطية» تحت.', 6000); } catch (e0) { }
        return;
      }
      try { if (window.GAME && window.GAME.toast) window.GAME.toast('بيتم الربط…'); } catch (e0) { }
      window.SYNC.link(c).then(function (r) {
        var msg = 'الكود اتحفظ — المزامنة هتشتغل أول ما النت يرجع';
        if (r && r.ok) msg = 'الكود اتربط ✓ — البيانات اتزامنت';
        else if (r && r.reason === 'missing') msg = 'الكود ده مش موجود — راجع الكود من الجهاز التانى';
        try { if (window.GAME && window.GAME.toast) window.GAME.toast(msg); } catch (e) { }
        render();
      });
      return;
    }
    if ((el = t.closest('[data-sync-now]'))) {
      if (!window.SYNC) return;
      window.SYNC.syncNow({ full: true }).then(function (r) {
        try { if (window.GAME && window.GAME.toast) window.GAME.toast(r && r.ok ? 'اتزامن ✓' : 'معرفتش أزامن دلوقتى — جرب تانى'); } catch (e) { }
        render();
      });
      return;
    }
    if ((el = t.closest('[data-savepos]'))) {
      savePos();
      try { if (window.GAME && window.GAME.toast) window.GAME.toast('اتحفظ مكانك — ارجع له من «وقفت هنا» فى الرئيسية.'); } catch (e) { }
      return;
    }
    if (t && t.tagName === 'IMG' && t.getAttribute('data-zoom')) { toggleZoom(t); return; }
    if ((el = t.closest('[data-unit]'))) {
      var up = String(el.getAttribute('data-unit')).split(':'), us = null, si;
      for (si = 0; si < SECTIONS.length; si++) if (SECTIONS[si].id === up[0]) { us = SECTIONS[si]; break; }
      if (us && us.units) { for (si = 0; si < us.units.length; si++) if (String(us.units[si].no) === up[1]) { go({ v: 'unit', sec: us, unit: us.units[si] }); return; } }
      return;
    }
    if (t.id === 'fontbtn' || (t.closest && t.closest('#fontbtn'))) { sheetOpen(); return; }
    if (t.id === 'sh-close' || t.id === 'sheet' || (t.closest && t.closest('#sh-close'))) { sheetClose(); return; }
    if ((el = t.closest('[data-fs]'))) { fontStep(el.getAttribute('data-fs'), +el.getAttribute('data-d')); return; }
    if (t.id === 'nightbtn' || (t.closest && t.closest('#nightbtn'))) { toggleNight(); return; }
    if ((el = t.closest('[data-grp-toggle]'))) {
      var gid = el.getAttribute('data-grp-toggle');
      S.openGrp = (S.openGrp === gid) ? '' : gid;
      saveSettings(); render(); return;
    }
    if ((el = t.closest('[data-sec]'))) { go({ v: 'section', sec: SECTIONS[+el.getAttribute('data-sec')] }); return; }
    if ((el = t.closest('[data-open]'))) {
      var id = el.getAttribute('data-open');
      var lf = findLeaf(id);
      if (lf) { S.last = id; saveSettings(); go({ v: 'page', leaf: lf }); }
      return;
    }
    if ((el = t.closest('[data-node]'))) {
      var id2 = el.getAttribute('data-node');
      if (el.getAttribute('data-group')) {
        var kids = document.getElementById('kids-' + id2);
        if (kids) {
          kids.hidden = !kids.hidden;
          var chev = el.querySelector('.chev');
          if (chev) chev.textContent = kids.hidden ? '+' : '−';
        }
      } else {
        var lf2 = findLeaf(id2);
        if (lf2) { S.last = id2; saveSettings(); go({ v: 'page', leaf: lf2 }); }
      }
      return;
    }
    if ((el = t.closest('[data-mycerts-row]'))) { go({ v: 'mycerts' }); return; }
    if ((el = t.closest('[data-sources-row]'))) { go({ v: 'sources' }); return; }
    if ((el = t.closest('[data-quiz]'))) { startQuiz(el.getAttribute('data-quiz')); return; }
    if ((el = t.closest('[data-opt]'))) { pickOpt(+el.getAttribute('data-opt')); return; }
    if (t.id === 'cert-share' || t.id === 'cert-save') {
      var cd = certData();
      var res = document.getElementById('cert-res');
      if (!cd) return;
      var path = window.CERT ? window.CERT.make(cd) : '';
      if (!path) {
        if (res) res.textContent = 'توليد الشهادة محتاج تشغّل التطبيق على الموبايل.';
        return;
      }
      try {
        if (t.id === 'cert-share') NATIVE.shareCert(path); else NATIVE.saveCert(path);
        if (res) res.textContent = t.id === 'cert-share' ? 'الشهادة اتولدت — اختار التطبيق اللي تبعتها عليه.' : 'اختار مكان الحفظ.';
      } catch (e) { if (res) res.textContent = 'حصلت مشكلة في الشهادة.'; }
      return;
    }
    if (t.id === 'qz-next') { quizNext(); return; }
    if (t.id === 'qz-back') { back(); return; }
    if ((el = t.closest('[data-theme-pick]'))) { S.theme = el.getAttribute('data-theme-pick'); saveSettings(); applyLook(); render(); return; }
    if ((el = t.closest('[data-acc]'))) {
      var aid = el.getAttribute('data-acc');
      S.acc = (S.acc === aid) ? '' : aid;
      saveSettings(); render();
      var ab = document.querySelector('.set-group.acc .acc-b');
      return;
    }
    if ((el = t.closest('[data-night]'))) { S.night = el.getAttribute('data-night'); saveSettings(); applyLook(); render(); return; }
    if ((el = t.closest('[data-size]'))) { S.size = +el.getAttribute('data-size'); saveSettings(); applyLook(); render(); return; }
    if ((el = t.closest('[data-digits]'))) { S.digits = el.getAttribute('data-digits'); saveSettings(); applyLook(); render(); return; }
    if ((el = t.closest('[data-font]'))) { S.font = el.getAttribute('data-font'); saveSettings(); applyLook(); render(); return; }
    if (t.closest('.qa')) { var qa = t.closest('.qa'); qa.classList.toggle('open'); return; }

    if ((el = t.closest('[data-done]'))) {
      var did = el.getAttribute('data-done');
      S.done = S.done || [];
      var ix = S.done.indexOf(did);
      if (ix >= 0) S.done.splice(ix, 1); else S.done.push(did);
      saveSettings(); pushTopics(); render(); return;
    }
    if ((el = t.closest('[data-notes-on]'))) { notesCfg().on = el.getAttribute('data-notes-on') === '1'; saveSettings(); applyNotes(); render(); return; }
    if (t.id === 'notes-add') { var nc = notesCfg(); if (nc.times.length < 5) { nc.times.push('20:00'); saveSettings(); render(); } return; }
    if ((el = t.closest('[data-notes-del]'))) { var nd = +el.getAttribute('data-notes-del'); notesCfg().times.splice(nd, 1); if (!notesCfg().times.length) notesCfg().times = ['09:00']; saveSettings(); applyNotes(); render(); return; }
    if (t.id === 'notes-open') { go({ v: 'notes' }); return; }
    if (t.id === 'upbtn' || t.id === 'up-check') { if (t.id === 'upbtn') go({ v: 'update' }); else checkUpdate(); return; }
    if (t.id === 'up-content') { contentUpdate(); return; }
    if (t.id === 'up-full') { fullUpdate(); return; }
    if (t.id === 'up-stop') { stopUpdate(); return; }
    if (t.id === 'up-back') { rollback(); return; }
    if ((el = t.closest('[data-nt-on]'))) { S.notify = S.notify || {}; S.notify.on = el.getAttribute('data-nt-on') === '1'; saveSettings(); applyNotify(); render(); return; }
    if (t.id === 'nt-add') { S.notify = S.notify || {}; if (!S.notify.times) S.notify.times = []; if (S.notify.times.length < 5) { S.notify.times.push('20:00'); saveSettings(); render(); } return; }
    if ((el = t.closest('[data-nt-del]'))) { var di = +el.getAttribute('data-nt-del'); S.notify.times.splice(di, 1); if (!S.notify.times.length) S.notify.times = ['08:00']; saveSettings(); applyNotify(); render(); return; }
    if (t.id === 'nt-save') { saveSettings(); var st = applyNotify(); var r = $('#nt-res'); if (r) r.textContent = (S.notify && S.notify.on) ? 'اتحفظت. أول إشعار جاي في ' + digits((S.notify.times || [])[0] || '') : 'الإشعارات متوقفة، ومفيش أي إشعار هيتبعت.'; return; }
    if (t.id === 'homeSearch' || t.id === 'homeQ') { go({ v: 'search' }); setTimeout(function () { var q = $('#q'); if (q) q.focus(); }, 50); return; }
  });

  document.addEventListener('input', function (ev) {
    if (ev.target.id === 'q') doSearch(ev.target.value);
  });

  document.addEventListener('input', function (ev) {
    var el = ev.target;
    if (!el || !el.id) return;
    if (el.id === 'nm3-in') {
      var oldFirst = firstWord(S.full || '');
      S.full = el.value;
      if (!S.name || S.name === oldFirst) {
        S.name = firstWord(S.full);
        var nin = document.getElementById('nm-in');
        if (nin) nin.value = S.name;
      }
      S.nameAt = Date.now(); S.fullAt = Date.now();
      saveSettings(); pushProfile(); return;
    }
    if (el.id === 'nm-in') { S.name = el.value; S.nameAt = Date.now(); saveSettings(); pushProfile(); }
    if (el.id === 'mkCode') {
      var lcEl = document.getElementById('mkCodeLen');
      if (lcEl) {
        var raw = String(el.value || '').replace(/\s+/g, '');
        var wm = /~(\d{4})$/.exec(raw);
        if (wm && +wm[1] > raw.length) {
          lcEl.textContent = digits(String(raw.length)) + ' من ' + digits(String(+wm[1])) + ' — الكود ناقص';
          lcEl.style.color = '#B4544B';
        } else {
          lcEl.textContent = digits(String(raw.length)) + ' حرف';
          lcEl.style.color = '';
        }
      }
      return;
    }
  });

  document.addEventListener('change', function (ev) {
    var tn = ev.target.closest ? ev.target.closest('[data-notes-time]') : null;
    if (tn) { notesCfg().times[+tn.getAttribute('data-notes-time')] = tn.value; saveSettings(); applyNotes(); return; }
    var el = ev.target;
    if (el && el.classList && el.classList.contains('nt-in')) {
      var i = +el.getAttribute('data-nt-i');
      S.notify = S.notify || { on: false, times: [] };
      if (!S.notify.times) S.notify.times = [];
      S.notify.times[i] = el.value;
      saveSettings();
      applyNotify();
    }
  });

  $('#back').addEventListener('click', function () { window.__back(); });
  $('#searchbtn').addEventListener('click', function () { go({ v: 'search' }); setTimeout(function () { var q = $('#q'); if (q) q.focus(); }, 50); });
  $('#setbtn').addEventListener('click', function () { go({ v: 'settings' }); mkPushSoon(); });

  /* ---------- boot ---------- */
  loadSettings();
  bootContentVer();
  applyLook();
  buildIndex();
  pushTopics();
  pushProfile();
  motivStart();
  try {
    var ns = NATIVE.notifyState ? JSON.parse(NATIVE.notifyState()) : null;
    if (ns && typeof ns.enabled === 'boolean') {
      if (!S.notify) S.notify = { on: false, times: ['08:00'] };
      S.notify.on = ns.enabled;
      if (ns.times && ns.times.length) S.notify.times = ns.times;
    }
  } catch (e) { }
  applyNotify();
  bindNight();
  render();
  /* الفتح: نروح على أول درس لسه ما نجحش فيه — بنستنى المحتوى يجهز، وبنعيد المحاولة لحد ما يطابق */
  (function () {
    var tries = 0, moves = 0, done = false;
    function attempt() {
      if (done) return;
      tries++;
      try {
        var ready = !!(window.SECTIONS && window.SECTIONS.length >= 11 && window.GAME && window.GAME.firstUndoneId && window.GAME.lessonCount);
        if (ready) {
          var want = window.GAME.firstUndoneId();
          var cur = window.__MK.current && window.__MK.current();
          if (want && cur) {
            if (cur.v === 'page' && cur.leaf && cur.leaf.id === want) { done = true; return; }
            if ((cur.v === 'home' || (cur.v === 'page' && moves < 2)) && window.GAME.openFirstUndone) {
              if (window.GAME.openFirstUndone()) { moves++; if (moves >= 2) { done = true; return; } }
            } else if (cur.v !== 'home' && cur.v !== 'page') { done = true; return; }
          }
        }
      } catch (e) { }
      if (tries < 30) setTimeout(attempt, 200);
    }
    setTimeout(attempt, 120);
  })();  /* فحص التحديث فى الخلفية — مش بيعطّل الفتح */
  setTimeout(function () { try { bootCheck(); } catch (e) { } }, 1800);
})();
