(function(){
'use strict';
var IDX = window.IDX;
var APP_VERSION = (typeof window !== 'undefined' && window.APP_VERSION) || '1.1.0';
var $ = function(s){ return document.querySelector(s); };
var IS_APP = !!(window.App && window.App.platform && window.App.platform() === 'android');
/* إصدار البيانات: بيتزود كل مرة الداتا تتغير، وكل كاش الفهرس مربوط بيه */
var DATA_V = '2026-12-23-14';
function dataKey(base){ return base + '_v' + DATA_V; }
function purgeOldCaches(){
  try {
    var kill = [];
    for (var i = 0; i < localStorage.length; i++){
      var k = localStorage.key(i);
      if (!k) continue;
      if (k.indexOf('qm_') !== 0) continue;
      if (k === 'qm_settings') continue;
      if (k.indexOf('_v' + DATA_V) === k.length - ('_v' + DATA_V).length) continue;
      kill.push(k);
    }
    kill.forEach(function(k){ try { localStorage.removeItem(k); } catch(e){} });
  } catch(e){}
  try {
    if (window.DB && DB.keys) DB.keys().then(function(keys){
      keys.forEach(function(k){
        if (String(k).indexOf('evp:') === 0 && String(k).indexOf('evp:v' + DATA_V + ':') !== 0){
          try { DB.del(k); } catch(e){}
        }
      });
    }).catch(function(){});
  } catch(e){}
}
var ENV = IS_APP ? 'تطبيق أندرويد' : (/iPhone|iPad|iPod/.test(navigator.userAgent) ? 'متصفح iOS' : 'متصفح');
var RECS = {};

/* ---------------- events (حفلات ونوادر) ---------------- */
var SECBASE = {
  events: 'https://mahmoudnagy486.github.io/quraa/data/events',
  radio:  'https://mahmoudnagy486.github.io/quraa/data/radio',
  ruqyah: 'https://mahmoudnagy486.github.io/quraa/data/ruqyah',
  ibtihalat: 'https://mahmoudnagy486.github.io/quraa/data/ibtihalat',
  moshaf: 'https://mahmoudnagy486.github.io/quraa/data/moshaf',
  moshaf_long: 'https://mahmoudnagy486.github.io/quraa/data/moshaf_long',
  short: 'https://mahmoudnagy486.github.io/quraa/data/short',
  ayat:  'https://mahmoudnagy486.github.io/quraa/data/ayat'
};
var EV = { list: [], version: '', index: [], base: SECBASE.events };
var EVENTS_REMOTE = 'https://mahmoudnagy486.github.io/quraa/data/events.json';
var EVPAGE = {};   /* slug -> {items:[], page:0, total:0, loading:false, done:false} */
/* every list section (events · radio · ruqyah) keeps its own index + pages */
var SEC = { events: EV };
var CURSEC = 'events';
/* قايمة مختصرة مدمجة جوه البرنامج — القوايم تفتح فورًا من غير نت، والتحديث بيجى فى الخلفية */
function snapIndex(sid){
  var list = (window.IDX_SNAP && window.IDX_SNAP[sid]) || [];
  return list.map(normReciter).filter(function(x){ return x.slug && x.name && !x.alias_of; });
}
function sameIndex(a, b){
  if (!a || !b || a.length !== b.length) return false;
  for (var i = 0; i < a.length; i++){ if (a[i].slug !== b[i].slug || a[i].count !== b[i].count) return false; }
  return true;
}
function secState(sid){
  sid = sid || 'events';
  if (sid === 'events'){ EV.base = SECBASE.events; if (!EV.index.length) EV.index = snapIndex('events'); return EV; }
  if (!SEC[sid]) SEC[sid] = { list: [], version: '', index: snapIndex(sid), base: SECBASE[sid] || SECBASE.events, pages: {} };
  if (!SEC[sid].pages) SEC[sid].pages = {};
  return SEC[sid];
}
function secPages(sid){ return (sid && sid !== 'events') ? secState(sid).pages : EVPAGE; }
function secIndex(sid){ return (sid && sid !== 'events') ? secState(sid).index : EV.index; }

/* بيطلّع الرابط بره التطبيق: intent مباشر لـ1DM لو موجود، وإلا external view
   intent (openUrl) اللى 1DM بيلقطه، وإلا نافذة المتصفح فى نسخة الويب. */
function sendTo1DM(url){
  if (!url) return false;
  if (IS_APP && window.App){
    if (window.App.openDownloader){
      try { if (window.App.openDownloader(url)) return true; } catch(e){}
    }
    if (window.App.openUrl){
      try { window.App.openUrl(url); return true; } catch(e){}
    }
  }
  try { window.open(url, '_blank'); return true; } catch(e){ return false; }
}
var QVER = {};   /* نسخة كل قسم — مفتاح كسر الكاش */
function vurl(url, key){
  var v = QVER[key] || '0';
  return url + (url.indexOf('?') > -1 ? '&' : '?') + 'v=' + encodeURIComponent(v);
}
function fetchJson(url, noBridge){
  /* ملفات النسخة (الفهارس/الساعات/المقاطع) بتتقري من غير كاش عشان النسخة تبان فوراً */
  var isVer = /(index|hours|segments|programs|generations|ibtihal)\.json(\?|$)/.test(url);
  return fetch(url, { cache: isVer ? 'no-store' : 'default' }).then(function(r){
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).catch(function(err){
    /* httpGet جسر متزامن على خيط الواجهة — مبنستدعيهوش لحاجات الخلفية (المانيفست/التحديث) */
    if (IS_APP && !noBridge){
      try {
        var t = window.App.httpGet(url);
        if (t) return JSON.parse(t);
      } catch(e){}
    }
    throw err;
  });
}
function loadEvents(){
  var bundled = (window.EVENTS && window.EVENTS.events) || [];
  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(dataKey('qm_events')) || 'null'); } catch(e){}
  var list = bundled.slice();
  if (cached && cached.events && cached.events.length >= list.length){
    var seen = {};
    list.forEach(function(e){ seen[e.id] = 1; });
    cached.events.forEach(function(e){ if (!seen[e.id]) list.push(e); });
  }
  EV.list = list;
  EV.version = (window.EVENTS && window.EVENTS.version) || '';
}
function saveEventsCache(){
  try { localStorage.setItem(dataKey('qm_events'), JSON.stringify({ events: EV.list })); } catch(e){}
}
function normReciter(x){
  return {
    slug: x.slug || x.id || x.key || x.folder || '',
    name: x.name || x.reciter || x.title || x.slug || '',
    count: x.count || x.total || x.items || 0,
    surahs: x.surahs || 0,
    years: x.years || '',
    local: x.local || 0,
    gen: (x.gen && x.gen !== 'غير محدد') ? x.gen : 'المعاصرين',
    added_at: x.added_at || x.addedAt || ''
  };
}
function normEvent(x, fallbackId){
  return {
    id: x.id || x.key || fallbackId,
    title: x.title || x.name || x.label || '',
    reciter: x.reciter || x.reader || x.qari || '',
    type: x.type || x.kind || x.occasion || '',
    place: x.place || x.location || x.city || '',
    year: x.year || x.date || '',
    surah: x.surah || x.sura || '',
    duration_sec: x.duration_sec || x.duration || x.dur || 0,
    size_bytes: x.size_bytes || x.size || x.bytes || 0,
    url: x.url || x.audio || x.src || x.link || '',
    quality: x.quality || '',
    n: x.n || 0,
    start: x.start || x.offset || 0,
    added_at: x.added_at || x.addedAt || ''
  };
}
function loadEventsIndex(sid){
  sid = sid || 'events';
  var st = secState(sid);
  var local = snapIndex(sid);
  if (sid === 'events'){
    ((window.EVENTS_INDEX && window.EVENTS_INDEX.reciters) || []).forEach(function(x){
      var n = normReciter(x);
      if (n.slug && n.name && !local.some(function(y){ return y.slug === n.slug; })) local.push(n);
    });
  }
  var ck = dataKey('qm_' + sid + '_index');
  var cached = null;
  try { cached = JSON.parse(localStorage.getItem(ck) || 'null'); } catch(e){}
  st.index = (cached && cached.length > local.length) ? cached : local;
  if (!isOnline()) return Promise.resolve(st.index);
  return fetchJson(st.base + '/index.json').then(function(remote){
    var list = (remote && remote.reciters) || (Array.isArray(remote) ? remote : []);
    list = list.map(normReciter).filter(function(x){ return x.slug && x.name && !x.alias_of; });
    if (remote && remote.version){
      QVER[sid] = String(remote.version);
      var vk = 'qm_ver_' + sid;
      var oldv = '';
      try { oldv = localStorage.getItem(vk) || ''; } catch(e){}
      if (oldv !== String(remote.version)){
        try {
          localStorage.setItem(vk, String(remote.version));
          var pref = 'evp:v' + DATA_V + ':' + sid + ':';
          for (var li = localStorage.length - 1; li >= 0; li--){
            var kk = localStorage.key(li);
            if (kk && kk.indexOf(pref) === 0) localStorage.removeItem(kk);
          }
        } catch(e){}
      }
    }
    if (list.length){
      var changed = !sameIndex(st.index, list);
      st.index = list;
      try { localStorage.setItem(ck, JSON.stringify(list)); } catch(e){}
      if (changed){ var c = cur(); if (c.v === 'home' || (c.v === 'section' && c.sid === sid) || (c.v === 'evreciter' && c.sid === sid)) render(); }
    }
    return st.index;
  }).catch(function(err){
    var msg = String((err && err.message) || '');
    if (msg.indexOf('404') > -1 || msg.indexOf('HTTP 4') > -1){ st.remoteMissing = 1; var c2 = cur(); if (c2.v === 'section' && c2.sid === sid) render(); }
    return st.index;
  });
}

function evReciterState(slug, sid){
  var pages = secPages(sid);
  if (!pages[slug]) pages[slug] = { items: [], page: 0, total: 0, loading: false, done: false };
  return pages[slug];
}

function loadEventPage(slug, pageNo, sid){
  sid = sid || 'events';
  var st = evReciterState(slug, sid);
  if (st.loading) return Promise.resolve(st);
  st.loading = true;
  var url = vurl(secState(sid).base + '/' + slug + '/page-' + pageNo + '.json', sid);
  var cacheKey = 'evp:v' + DATA_V + ':' + sid + ':' + slug + ':' + pageNo;
  return DB.get(cacheKey).then(function(hit){
    if (hit) return hit;
    if (!isOnline()) throw new Error('offline');
    return fetchJson(url).then(function(data){
      try { DB.put(cacheKey, data); } catch(e){}
      return data;
    });
  }).then(function(data){
    var rawItems = ((data && data.items) || (Array.isArray(data) ? data : []));
    if (sid === 'radio' && pageNo === 1){
      var extra = radioApiItemsFor(slug);
      if (extra.length){ var ids = {}; rawItems.forEach(function(x){ ids[x.id] = 1; }); rawItems = extra.filter(function(x){ return !ids[x.id]; }).concat(rawItems); }
    }
    if (sid === 'events'){
      /* الابتهالات مكانها قسم الابتهالات مش الحفلات */
      rawItems = rawItems.filter(function(x){ return !/ابتهال/.test(String((x && (x.type || x.kind)) || '')); });
    }
    var items = rawItems.filter(function(x){ return !x.hidden; }).map(function(x, i){ return normEvent(x, slug + '-' + ((pageNo-1)*300 + i + 1)); });
    if (sid === 'radio'){
      /* تسجيلات المصحف الكامل (مرتل/مجود) مكانها قسم المصحف، مش الإذاعة */
      var beforeN = items.length;
      items = items.filter(function(x){ return !isMoshafSeg({ title: x.title, prog: x.prog || x.programme }); });
      st.hidden = (st.hidden || 0) + (beforeN - items.length);
    }
    var seen = {};
    st.items.forEach(function(x){ seen[x.id] = 1; });
    var added = 0;
    items.forEach(function(x){ if (!seen[x.id]){ st.items.push(x); seen[x.id] = 1; added++; } });
    st.page = pageNo;
    /* القاعدة: بنكمل لحد ما السيرفر يقول خلاص (صفحة فاضية أو 404)، مش لحد ما
       صفحة تيجى قصيرة ولا لحد رقم الفهرس. الصفحة بتعلن إجمالى نفسها بس،
       والفهرس المدمج فى البرنامج ممكن يكون أقدم من الصفحات. */
    var idxRec = null, idxList = secIndex(sid) || [];
    for (var ii = 0; ii < idxList.length; ii++){ if (idxList[ii].slug === slug){ idxRec = idxList[ii]; break; } }
    var declared = (idxRec && idxRec.count) ? idxRec.count : 0;
    var pageTotal = (data && (data.total || data.count)) || 0;
    var have = st.items.length + (st.hidden || 0);
    st.total = Math.max(0, Math.max(declared, pageTotal, have) - (st.hidden || 0));
    st.done = (items.length === 0) || (pageNo > 1 && added === 0);
    st.loading = false;
    if (items.length >= 300) st.probe = 0;
    /* صفحة قصيرة مش نهاية القايمة: بنكمّل لوحدنا بدل ما نستنى ضغطة «حمّل المزيد» */
    if (!st.done && items.length < 300 && (st.probe || 0) < 3){
      st.probe = (st.probe || 0) + 1;
      return loadEventPage(slug, pageNo + 1, sid);
    }
    st.probe = 0;
    return st;
  }).catch(function(err){
    st.loading = false;
    var em = String((err && err.message) || '');
    /* صفحة مش موجودة بعد الأولى = آخر القايمة، مش خطأ */
    if (pageNo > 1 && em.indexOf('404') > -1){ st.done = true; st.error = null; return st; }
    st.error = em === 'offline' ? 'محتاج نت لتحميل هذه الصفحة'
      : (em.indexOf('404') > -1 ? 'تسجيلات القارئ ده لسه مش مرفوعة على السيرفر' : 'مش قادر أحمّل الصفحة');
    return st;
  });
}

function refreshEvents(){
  if (!isOnline()) return;
  fetch(EVENTS_REMOTE, { cache: 'no-store' }).then(function(r){ return r.json(); }).then(function(remote){
    if (!remote || !remote.events || !remote.events.length) return;
    var seen = {}; EV.list.forEach(function(e){ seen[e.id] = 1; });
    var added = 0;
    remote.events.forEach(function(e){ if (!seen[e.id]){ EV.list.push(e); added++; } });
    if (added){ saveEventsCache(); var c = cur(); if (c.v === 'home' || c.v === 'reciter') render(); }
  }).catch(function(){});
}
function eventsOf(reciterName){
  return EV.list.filter(function(e){ return !reciterName || e.reciter === reciterName; });
}

/* ---------------- offline ---------------- */
function isOnline(){ return (typeof navigator !== 'undefined' && navigator.onLine !== false); }
function offlineBanner(){
  var el = document.getElementById('offlineBar');
  if (!el){
    el = document.createElement('div');
    el.id = 'offlineBar';
    el.className = 'offline-bar';
    el.innerHTML = '&#9888; أنت أوف لاين — البرنامج والقوايم والمقاطع المحمّلة شغالين. المعاينة والتحميل محتاجين نت.';
    var app = document.getElementById('app');
    app.insertBefore(el, document.getElementById('view'));
  }
  el.hidden = isOnline();
}
window.addEventListener('online', function(){ offlineBanner(); toast('رجعت أونلاين'); });
window.addEventListener('offline', function(){ offlineBanner(); });

/* ---------------- settings ---------------- */
var S = { dark:false, theme:'t-zumurrud', fs:17, pv:30, follow:{}, lastOpen:'', prevOpen:'', plMini:false };
try { var raw = localStorage.getItem('qm_settings'); if (raw) S = Object.assign(S, JSON.parse(raw)); } catch(e){}
if (!S.follow || typeof S.follow !== 'object') S.follow = {};
/* آخر مرة فتح البرنامج: بنحفظ اللى قبلها عشان نعرف إيه اللى نزل بعدها */
(function(){ var _t = ymdLocal(new Date()); if (S.lastOpen !== _t){ S.prevOpen = S.lastOpen || _t; S.lastOpen = _t; saveS(); } })();
function saveS(){ try{ localStorage.setItem('qm_settings', JSON.stringify(S)); }catch(e){} }
function applyLook(){
  document.body.className = S.theme + (S.dark ? ' dark' : '');
  document.body.style.setProperty('--fs', S.fs + 'px');
  $('#nightBtn').innerHTML = S.dark ? '&#9728;' : '&#9790;';
}

/* ---------------- helpers ---------------- */
var AR_D = '٠١٢٣٤٥٦٧٨٩';
function ar(s){
  return String(s).replace(/[0-9]/g, function(d){ return AR_D.charAt(+d); })
                  .replace(/,/g, '٬').replace(/\./g, '٫');
}
function fmtSize(bytes){
  var b = bytes || 0;
  if (b >= 1000000000) return ar((b/1000000000).toFixed(2)) + ' جيجا';
  if (b >= 1000000) return ar((b/1000000).toFixed(1)) + ' ميجا';
  if (b >= 1000) return ar(Math.round(b/1000)) + ' ك.ب';
  return ar(b) + ' بايت';
}
function fmtMB(mb){
  if (mb >= 1000) return ar((mb/1000).toFixed(1)) + ' جيجا';
  return ar(mb.toFixed(1)) + ' ميجا';
}
function fmtDur(sec){
  sec = Math.max(0, Math.round(sec));
  var h = Math.floor(sec/3600), m = Math.floor((sec%3600)/60), s = sec%60;
  var mm = (h ? String(m).padStart(2,'0') : String(m));
  return ar((h ? h + ':' : '') + mm + ':' + String(s).padStart(2,'0'));
}
function esc(s){ return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;'); }
function toast(msg, ms){
  var t = $('#toast'); t.textContent = msg; t.hidden = false;
  clearTimeout(toast._t); toast._t = setTimeout(function(){ t.hidden = true; }, ms || 2600);
}
function surahName(n){ return IDX.surahs[n-1]; }
function reciterById(id){ for (var i=0;i<IDX.reciters.length;i++) if (IDX.reciters[i].id === id) return IDX.reciters[i]; return null; }
function moshafOf(rec, mid){ for (var i=0;i<rec.moshafs.length;i++) if (rec.moshafs[i].mid === mid) return rec.moshafs[i]; return null; }
function keyOf(rid, mid, n){ return rid + '_' + mid + '_' + n; }
function extOf(url, fallback){
  var m = String(url || '').split('?')[0].match(/\.([a-z0-9]{2,5})$/i);
  var e = m ? m[1].toLowerCase() : '';
  if (e === 'mp3' || e === 'm4a' || e === 'aac' || e === 'ogg' || e === 'opus' || e === 'wav' || e === 'flac') return e;
  return fallback || 'mp3';
}
function fileNameOf(rid, mid, n){
  var rec = reciterById(rid), m = moshafOf(rec, mid);
  var f = surahFile(rid, mid, n);
  return rec.name + ' - ' + m.label + ' - ' + String(n).padStart(3,'0') + ' - ' + surahName(n) + '.' + extOf(f);
}
var TOTALS = (function(){
  var segs = 0, mb = 0, mos = 0;
  IDX.reciters.forEach(function(r){ mos += r.moshafs.length; r.moshafs.forEach(function(m){ segs += m.count; mb += m.mb; }); });
  return { reciters: IDX.reciters.length, moshafs: mos, segs: segs, mb: mb };
})();

/* ---------------- storage adapters ---------------- */
var DL = {};           /* key -> size in bytes */
var WEBURL = {};       /* key -> blob url */

var DB = {
  p: null,
  open: function(){
    if (DB.p) return DB.p;
    DB.p = new Promise(function(res, rej){
      var r = indexedDB.open('quraa_misr', 1);
      r.onupgradeneeded = function(){ r.result.createObjectStore('files'); };
      r.onsuccess = function(){ res(r.result); };
      r.onerror = function(){ rej(r.error); };
    });
    return DB.p;
  },
  tx: function(mode){ return DB.open().then(function(db){ return db.transaction('files', mode).objectStore('files'); }); },
  put: function(k, v){ return DB.tx('readwrite').then(function(st){ return new Promise(function(res, rej){ var q = st.put(v, k); q.onsuccess = function(){ res(true); }; q.onerror = function(){ rej(q.error); }; }); }); },
  get: function(k){ return DB.tx('readonly').then(function(st){ return new Promise(function(res, rej){ var q = st.get(k); q.onsuccess = function(){ res(q.result); }; q.onerror = function(){ rej(q.error); }; }); }); },
  del: function(k){ return DB.tx('readwrite').then(function(st){ return new Promise(function(res, rej){ var q = st.delete(k); q.onsuccess = function(){ res(true); }; q.onerror = function(){ rej(q.error); }; }); }); },
  keys: function(){ return DB.tx('readonly').then(function(st){ return new Promise(function(res, rej){ var q = st.getAllKeys(); q.onsuccess = function(){ res(q.result); }; q.onerror = function(){ rej(q.error); }; }); }); }
};

function loadDownloaded(){
  if (IS_APP){
    try {
      var obj = JSON.parse(window.App.listDownloaded() || '{}') || {};
      Object.keys(obj).forEach(function(k){
        var v = obj[k];
        if (typeof v !== 'number') obj[k] = (v && (v.size || v.bytes)) || 0;
      });
      DL = obj;
    } catch(e){ DL = {}; }
    return Promise.resolve(DL);
  }
  return DB.keys().then(function(keys){
    return Promise.all(keys.map(function(k){ return DB.get(k).then(function(b){ return [k, b ? b.size : 0]; }); }));
  }).then(function(pairs){
    DL = {}; pairs.forEach(function(p){ DL[p[0]] = p[1]; }); return DL;
  }).catch(function(){ DL = {}; return DL; });
}

/* ---------------- generic download/preview (events) ---------------- */
function dlGeneric(key, url, fileName, title){
  if (!isOnline()){ toast('التحميل محتاج نت — المقاطع المحمّلة بتشتغل أوف لاين'); return; }
  if (dlStateOf(key) === 'running'){ dlPause(key); return; }
  if (dlStateOf(key) === 'paused'){ dlResume(key); return; }
  if (PROG[key] !== undefined){ dlCancel(key); return; }
  PROG[key] = 0; paintDownload(key);
  if (title) DLTITLES[key] = title;
  dlEnqueue(key, url, fileName, title || '');
}
function streamUrl(u){
  /* المتصفح: الرابط المباشر (archive.org بيدعمه وبيحوّل لوحده).
     التطبيق: السيرفر المحلى بيمشى ورا التحويلات ويخلى الصوت من نفس أصل الصفحة. */
  if (!IS_APP) return u;
  try {
    if (window.App && window.App.streamUrl){
      var s = window.App.streamUrl(u);
      if (s && /^https?:\/\//.test(s)) return s;
    }
  } catch(e){}
  return u;
}
/* فحص دعم التنقل (HEAD) بيتأجل لما الصوت يشتغل — عشان مايزاحمش أول طلب للصوت نفسه */
var RANGEQ = {};
function deferRangeProbe(u){
  var h = hostOf(u);
  if (!h || RANGE[h] !== undefined || RANGEQ[h]) return;
  RANGEQ[h] = 1;
  setTimeout(function(){ RANGEQ[h] = 0; try { rangeProbe(u); } catch(e){} }, 1500);
}
/* مكان البداية جوه الملف (المقاطع) بيتحط فى الرابط نفسه، فأول طلب للصوت بيبدأ من
   مكان المقطع على طول بدل طلب من أول الملف وبعدين تنقل */
function withStart(u, s){
  s = Math.floor(s || 0);
  if (!(s > 0)) return u;
  if (/#t=/.test(u) || /\.m3u8(\?|$)/i.test(u)) return u;
  return u + '#t=' + s;
}
/* كل رابط ليه صوت بيتشغل — mp3 مباشر أو m3u8 عن طريق hls.js */
function canStream(e){ return !!(e && e.url); }
function playFull(key, url, title, sub){
  if (!url){ toast('المقطع ده مش متاح للتشغيل'); return; }
  if (!isOnline()){ toast('التشغيل محتاج نت — المقاطع المحمّلة بتشتغل أوف لاين'); return; }
  var wasPrev = (PLAY.mode === 'preview');
  PLAY = { key:key, mode:'full', cap:0, start:0, skipped:true, retried:false, triedAlt:false, direct:url, label:'تشغيل كامل', t0:Date.now() };
  window.__audioStart = null;
  /* التشغيل أول حاجة: الرابط على المشغل والصوت يبدأ من الشبكة فورًا.
     أى شغل شبكة تانى (فحص التنقل) بيتأجل لما الصوت يشتغل */
  showPlayer(title, sub, 'تشغيل كامل');
  armSrc(url);
  if (wasPrev){ try { AU.currentTime = 0; } catch(e){} }
  playGuarded();
  $('#plSeek').classList.remove('noseek');
  $('#plPlay').innerHTML = '&#10074;&#10074;';
  deferRangeProbe(url);
}
function prevGeneric(key, url, title, sub, start){
  if (!url){ toast('المقطع ده مش متاح للتشغيل'); return; }
  if (!isOnline()){ toast('المعاينة محتاجة نت — المقاطع المحمّلة بتشتغل أوف لاين'); return; }
  PLAY = { key:key, mode:'preview', cap:S.pv, start:start || 0, skipped:false, retried:false, triedAlt:false, direct:url,
           label:'معاينة ' + ar(S.pv) + ' ثانية', t0:Date.now() };
  window.__audioStart = null;
  showPlayer(title, sub, PLAY.label);
  armSrc(url);
  playGuarded();
  $('#plSeek').classList.add('noseek');
  $('#plPlay').innerHTML = '&#10074;&#10074;';
  deferRangeProbe(url);
}

/* ---------------- download ---------------- */
var PROG = {};     /* key -> pct */
var WEBCTRL = {};
var DLI = {};      /* key -> {pct,got,total,speed,eta,state,ranges,resume,note} */
var DLQ = [];      /* طابور التحميل */
var DLMAX = 2;     /* كام تحميل ينزلوا فى نفس الوقت */
var DLMETA = {};   /* key -> {url,name,title} */
var DLTITLES = {}; /* key -> عنوان للعرض: «القارئ — السورة» */
function dlLabel(key){
  if (DLTITLES[key]) return DLTITLES[key];
  if (DLMETA[key] && DLMETA[key].title) return DLMETA[key].title;
  var ev = evLabelFor(key);
  if (ev) return ev;
  return '';
}

function dlTime(sec){
  if (!(sec >= 0)) return '—';
  sec = Math.round(sec);
  var m = Math.floor(sec / 60), s2 = sec % 60;
  return ar(m) + ':' + (s2 < 10 ? '٠' : '') + ar(s2);
}
function dlText(key){
  var d = DLI[key];
  if (!d) return '';
  var parts = [];
  parts.push(ar(d.pct || 0) + '٪');
  if (d.total > 0) parts.push(fmtSize(d.got || 0) + ' من ' + fmtSize(d.total));
  else parts.push(fmtSize(d.got || 0));
  if (d.speed > 0) parts.push(fmtSize(d.speed) + '/ث');
  if (d.eta >= 0) parts.push('باقى ' + dlTime(d.eta));
  if (d.ranges === 0) parts.push('تحميل عادى');
  else if (d.parts) parts.push(ar(d.parts) + ' أجزاء');
  if (d.resume === 0) parts.push('مش بيدعم الاستكمال');
  return parts.join(' · ');
}
function dlStateOf(key){ return (DLI[key] && DLI[key].state) || (PROG[key] !== undefined ? 'running' : ''); }
function dlEnqueue(key, url, name, title){
  DLMETA[key] = { url:url, name:name, title:title || '' };
  var found = false;
  DLQ.forEach(function(q){ if (q.key === key){ found = true; q.url = url; q.name = name; q.title = title || q.title; } });
  if (!found) DLQ.push({ key:key, url:url, name:name, title:title || '' });
  DLI[key] = DLI[key] || { pct:0, got:0, total:0, speed:0, eta:-1, state:'waiting' };
  if (DLI[key].state !== 'paused') DLI[key].state = 'waiting';
  dlPump();
  paintDownload(key);
  if (cur() && cur().v === 'downloads') render();
}
function dlPump(){
  var running = 0;
  Object.keys(DLI).forEach(function(k){ if (DLI[k].state === 'running') running++; });
  for (var i = 0; i < DLQ.length && running < DLMAX; i++){
    var q = DLQ[i];
    var st = (DLI[q.key] || {}).state;
    if (st === 'running' || st === 'done' || st === 'paused' || st === 'failed') continue;
    DLI[q.key] = DLI[q.key] || { pct:0, got:0, total:0, speed:0, eta:-1 };
    DLI[q.key].state = 'running';
    PROG[q.key] = DLI[q.key].pct || 0;
    running++;
    if (IS_APP){ try { window.App.resumeDownload(q.url, q.key, q.name); } catch(e){} }
    else webDownload(q.key, q.url);
    paintDownload(q.key);
  }
}
function isQuotaErr(err){
  if (!err) return false;
  var n = err.name || '', m = String(err.message || '');
  return n === 'QuotaExceededError' || n === 'NS_ERROR_DOM_QUOTA_REACHED' ||
         /quota/i.test(m) || /no space|ENOSPC/i.test(m);
}
/* أخطاء التحميل من الطبقة الأصلية بتيجى إنجليزى — بنترجم اللى بيفرق */
function dlErrText(err){
  var e = String(err || '');
  if (/ENOSPC|no space|quota|space left/i.test(e)) return 'مساحة التخزين خلصت — امسح تحميلات قديمة وجرّب تانى';
  if (/network|timeout|unreachable|connect/i.test(e)) return 'النت قطع — التحميل وقف، اضغط كمّل لما يرجع';
  if (/permission|denied/i.test(e)) return 'التطبيق مش مسموح له يكتب ملفات — اسمح له من إعدادات الموبايل';
  return 'فشل التحميل: ' + e;
}
function dlPause(key){
  if (IS_APP){ try { window.App.pauseDownload(key); } catch(e){} }
  else if (WEBCTRL[key]){ try { WEBCTRL[key].abort(); } catch(e){} }
  DLI[key] = DLI[key] || {};
  DLI[key].state = 'paused';
  delete PROG[key];
  paintDownload(key);
  if (cur() && cur().v === 'downloads') render();
}
function dlResume(key){
  var m = DLMETA[key];
  if (!m) return;
  DLI[key] = DLI[key] || {};
  DLI[key].state = 'waiting';
  if (!DLQ.some(function(q){ return q.key === key; })) DLQ.push({ key:key, url:m.url, name:m.name, title:m.title });
  dlPump();
  if (cur() && cur().v === 'downloads') render();
}
function dlCancel(key){
  if (IS_APP){ try { window.App.cancelDownload(key); } catch(e){} }
  else if (WEBCTRL[key]){ try { WEBCTRL[key].abort(); } catch(e){} }
  delete PROG[key]; delete DLI[key];
  DLQ = DLQ.filter(function(q){ return q.key !== key; });
  paintDownload(key);
  if (cur() && cur().v === 'downloads') render();
}
function dlRestore(){
  if (!IS_APP || !window.App || !window.App.pendingDownloads) return;
  var raw = '{}';
  try { raw = window.App.pendingDownloads() || '{}'; } catch(e){ return; }
  var obj = {};
  try { obj = JSON.parse(raw) || {}; } catch(e){ return; }
  Object.keys(obj).forEach(function(k){
    var p = k.split('_');
    var rid = parseInt(p[0],10), mid = parseInt(p[1],10), n = parseInt(p[2],10);
    var rec = reciterById(rid); if (!rec) return;
    var m = moshafOf(rec, mid); if (!m) return;
    DLMETA[k] = { url: m.server + surahFile(rid, mid, n), name: fileNameOf(rid, mid, n),
                  title: 'سورة ' + surahName(n) + ' — ' + rec.name };
    DLI[k] = { pct:0, got:obj[k] || 0, total:0, speed:0, eta:-1, state:'paused' };
    if (!DLQ.some(function(q){ return q.key === k; })) DLQ.push({ key:k, url:DLMETA[k].url, name:DLMETA[k].name, title:DLMETA[k].title });
  });
}

function startDownload(rid, mid, n){
  var rec = reciterById(rid), m = moshafOf(rec, mid);
  var key = keyOf(rid, mid, n);
  var url = srcUrl(m, n, false, surahFile(rid, mid, n));
  var name = fileNameOf(rid, mid, n);
  if (!isOnline()){ toast('التحميل محتاج نت'); return; }
  var st = (DLI[key] || {}).state;
  if (st === 'running' || st === 'waiting'){ dlCancel(key); return; }   /* نفس الزرار بتوقف */
  dlChoice('تحميل: ' + name, function(){
    dlEnqueue(key, url, name, 'سورة ' + surahName(n));
    toast('بينزل — شوف شاشة التحميلات', 2500);
  }, url);
}

function webDownload(key, url){
  var ctrl = new AbortController();
  WEBCTRL[key] = ctrl;
  fetch(url, { signal: ctrl.signal }).then(function(resp){
    if (!resp.ok) throw new Error('HTTP ' + resp.status);
    var total = parseInt(resp.headers.get('content-length') || '0', 10);
    var reader = resp.body.getReader();
    var chunks = [], got = 0;
    function pump(){
      return reader.read().then(function(r){
        if (r.done) return;
        chunks.push(r.value); got += r.value.length;
        PROG[key] = total ? Math.min(99, Math.round(got*100/total)) : Math.min(99, Math.round(got/40000));
        var now = Date.now();
        var d0 = DLI[key] = DLI[key] || {};
        if (!d0.t0){ d0.t0 = now; d0.b0 = 0; }
        var el2 = Math.max(1, (now - d0.t0) / 1000);
        d0.got = got; d0.total = total; d0.pct = PROG[key]; d0.state = 'running';
        d0.speed = (got - d0.b0) / el2;
        d0.eta = d0.speed > 1 && total ? (total - got) / d0.speed : -1;
        d0.ranges = 0; d0.resume = 0; d0.parts = 0;
        paintDownload(key);
        if (total > 0 && got >= total){
          setTimeout(function(){
            var dd = DLI[key] || {};
            if (dd.state === 'running' && dd.total > 0 && dd.got >= dd.total){
              try { ctrl.abort(); } catch(e){}
            }
          }, 5000);
        }
        return pump();
      });
    }
    return pump().then(function(){
      var blob = new Blob(chunks, { type: (resp.headers.get('content-type') || 'audio/mpeg') });
      try { WEBURL[key] = URL.createObjectURL(blob); } catch(e){}
      return DB.put(key, blob).catch(function(e){ if (isQuotaErr(e)) { e.storage = 1; } throw e; }).then(function(){
        DL[key] = blob.size;
        delete PROG[key]; delete WEBCTRL[key];
        var d2 = DLI[key] || {};
        d2.state = 'done'; d2.pct = 100; d2.got = blob.size; d2.total = blob.size;
        DLI[key] = d2;
        DLQ = DLQ.filter(function(q){ return q.key !== key; });
        paintDownload(key);
        toast('تم التحميل داخل البرنامج');
        var cv2 = cur(); if (cv2.v === 'surah' || cv2.v === 'downloads') render();
        dlPump();
      });
    });
  }).catch(function(err){
    delete PROG[key]; delete WEBCTRL[key];
    if (err && err.name === 'AbortError') { paintDownload(key); return; }
    paintDownload(key);
    if (isQuotaErr(err)){
      DLI[key] = DLI[key] || {};
      DLI[key].state = 'failed'; DLI[key].note = 'storage';
      toast('مساحة التخزين خلصت — امسح تحميلات قديمة وجرّب تانى', 4200);
      return;
    }
    toast('فشل التحميل — اتأكد من الاتصال');
  });
}

/* callbacks from Android */
window.__dl = function(key, pct, done, err, bytes){
  if (done){
    delete PROG[key];
    var d = DLI[key] || {};
    if (!err && bytes) DL[key] = bytes;
    if (err === 'paused'){ d.state = 'paused'; }
    else if (err === 'cancelled'){ delete DLI[key]; DLQ = DLQ.filter(function(q){ return q.key !== key; }); }
    else if (err){ d.state = 'failed'; d.note = String(err); }
    else { d.state = 'done'; d.pct = 100; }
    DLI[key] = d;
    paintDownload(key);
    if (err && err !== 'paused' && err !== 'cancelled') toast(dlErrText(err), 4200);
    else if (!err) { toast('تم التحميل داخل البرنامج'); var cv = cur(); if (cv.v === 'surah' || cv.v === 'downloads') render(); }
    dlPump();
  } else {
    PROG[key] = pct;
    paintDownload(key);
  }
};
window.__dl2 = function(key, json){
  var d = json || {};
  DLI[key] = { pct: d.pct || 0, got: d.got || 0, total: d.total || 0, speed: d.speed || 0,
               eta: (d.eta === undefined ? -1 : d.eta), state: d.state || 'running',
               ranges: d.ranges, resume: d.resume, parts: d.parts, note: d.note || '' };
  if (DLI[key].state === 'running') PROG[key] = DLI[key].pct;
  if (d.total > 0 && d.got >= d.total && d.state === 'running'){
    setTimeout(function(){
      var cur2 = DLI[key] || {};
      if (cur2.state === 'running' && cur2.total > 0 && cur2.got >= cur2.total){
        try { window.__dl(key, 100, true, '', cur2.total); } catch(e){}
      }
    }, 4000);
  }
  paintDownload(key);
  if (cur() && cur().v === 'downloads'){
    var box = document.querySelector('[data-qkey="' + key + '"]');
    if (box){ var tx = box.querySelector('.qmeta'); if (tx) tx.textContent = dlText(key); }
  }
};
window.__save = function(key, ok, path, err){
  if (ok) toast('اتحفظ فى الموبايل: ' + path, 4200);
  else toast('مش قادر أحفظ: ' + (err || 'خطأ غير معروف'), 3600);
};

function paintDownload(key){
  var el = document.querySelector('[data-key="' + key + '"]');
  if (!el) return;
  if (el.classList.contains('evrow')) el.classList.toggle('hasdl', !!DL[key]);
  var bar = el.querySelector('.bar'), txt = el.querySelector('.pct');
  var btn = el.querySelector('[data-act="dl"]');
  var p = PROG[key];
  var st = dlStateOf(key);
  if (p !== undefined || st === 'running' || st === 'paused' || st === 'waiting'){
    el.classList.add('prog');
    var dd = DLI[key] || {};
    if (bar) bar.style.width = (dd.pct || p || 0) + '%';
    if (txt){
      if (st === 'paused') txt.textContent = 'متوقف — اضغط كمّل';
      else if (st === 'waiting') txt.textContent = 'فى الطابور…';
      else txt.textContent = 'تحميل ' + ar(dd.pct || p || 0) + '٪  ·  وقف';
    }
    if (btn) { btn.classList.add('primary'); btn.classList.remove('ghost'); }
    var meta = el.querySelector('.dlmeta');
    if (meta && (st === 'running' || st === 'paused')) meta.textContent = dlText(key);
  } else {
    el.classList.remove('prog');
    if (bar) bar.style.width = '0';
    if (txt) txt.textContent = DL[key] ? 'محمّل' : 'تحميل';
    if (btn) { btn.classList.toggle('ghost', !!DL[key]); btn.classList.remove('primary'); }
  }
}

/* ---------------- save to phone ---------------- */
function saveToPhone(rid, mid, n){
  var key = keyOf(rid, mid, n);
  var name = fileNameOf(rid, mid, n);
  if (IS_APP){ window.App.saveToPhone(key, name); return; }
  var hit = function(url){
    var a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    toast('بيتحفظ فى الموبايل');
  };
  if (WEBURL[key]) { hit(WEBURL[key]); return; }
  DB.get(key).then(function(blob){
    if (!blob) { toast('الملف مش موجود'); return; }
    WEBURL[key] = URL.createObjectURL(blob);
    hit(WEBURL[key]);
  });
}

function deleteLocal(rid, mid, n){
  var key = keyOf(rid, mid, n);
  if (IS_APP){ try{ window.App.deleteLocal(key); }catch(e){} delete DL[key]; render(); return; }
  DB.del(key).then(function(){ delete DL[key]; render(); toast('اتحذف'); });
}

function evFileName(e){
  var parts = [e.reciter || '', e.type || '', e.title || ''].filter(function(x){ return x; });
  return parts.join(' - ') + '.' + extOf(e.url || (e.file || ''));
}
function playLocalKey(key, who, what){
  PLAY = { key:key, mode:'local', cap:0, start:0, skipped:true, retried:false, triedAlt:false, label:'' };
  $('#plSeek').classList.remove('noseek');
  if (IS_APP){ AU.src = window.App.localUrl(key); var p1 = AU.play(); if (p1 && p1.catch) p1.catch(function(){}); }
  else {
    if (WEBURL[key]) { AU.src = WEBURL[key]; var p2 = AU.play(); if (p2 && p2.catch) p2.catch(function(){}); }
    else DB.get(key).then(function(blob){ if (!blob){ toast('الملف مش موجود'); return; } WEBURL[key] = URL.createObjectURL(blob); AU.src = WEBURL[key]; var p3 = AU.play(); if (p3 && p3.catch) p3.catch(function(){}); });
  }
  $('#plPlay').innerHTML = '&#10074;&#10074;';
  showPlayer(who || '', what || '', 'من البرنامج');
}
function saveKeyToPhone(key, name){
  if (IS_APP){ window.App.saveToPhone(key, name); return; }
  var hit = function(url){
    var a = document.createElement('a');
    a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove();
    toast('بيتحفظ فى الموبايل');
  };
  if (WEBURL[key]) { hit(WEBURL[key]); return; }
  DB.get(key).then(function(blob){ if (!blob){ toast('الملف مش موجود'); return; } WEBURL[key] = URL.createObjectURL(blob); hit(WEBURL[key]); });
}
function deleteKey(key){
  if (IS_APP){ try { window.App.deleteLocal(key); } catch(e){} }
  else { DB.del(key); }
  delete DL[key]; render(); toast('اتحذف');
}

/* ---------------- audio player ---------------- */
var AU = new Audio();
window.__au = AU;
AU.preload = 'metadata';
var PLAY = { key:null, mode:null, cap:0, label:'' };

/* ---------------- صور الأشخاص + الأفاتار ---------------- */
var PIMGMAP = window.PIMG || {};
var PCREDM = window.PCRED || {};
function pnorm(s){
  s = String(s === null || s === undefined ? '' : s);
  s = s.replace(/[\u064B-\u0652\u0640]/g, '');
  s = s.replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
  s = s.replace(/\s+/g, ' ').trim();
  for (var i = 0; i < 3; i++) s = s.replace(HONOR, '');
  s = s.replace(/\s*[0-9٠-٩]+\s*$/, '');
  return s.toLowerCase().replace(/[^0-9a-z\u0600-\u06FF]+/g, ' ').trim();
}
/* مطابقة الأسماء بالكلمات مش بالنص الحرفى: كل كلمة فى البحث لازم تبدأ كلمة فى
   الاسم، بأى ترتيب، ومن غير القارئ/الشيخ/بن/بنت والهمزات. فـ«محمد الطبلاوي»
   بيلاقى «محمد محمود الطبلاوي»، و«الطبلاوي محمد» بيلاقيه برضه، و«الطبلا»
   بيلاقى «الطبلاوي». الـsubstring القديم كان بيضيّع الأسماء الطويلة. */
var NAME_SKIP = { 'بن': 1, 'بنت': 1, 'ابن': 1, 'ابنه': 1, 'ابنة': 1 };
function stripAl(w){ return (w.length > 3 && w.indexOf('\u0627\u0644') === 0) ? w.slice(2) : w; }
function nameMatch(name, q){
  var nq = pnorm(q), nn = pnorm(name);
  if (!nq) return true;
  if (nn.indexOf(nq) > -1) return true;
  var nw = nn.split(' ').filter(Boolean), qw = nq.split(' ').filter(Boolean);
  if (!nw.length || !qw.length) return false;
  if (nw.join('').indexOf(qw.join('')) > -1) return true;
  qw = qw.filter(function(w){ return !NAME_SKIP[w]; });
  if (!qw.length) return false;
  return qw.every(function(q){
    var sq = stripAl(q);
    return nw.some(function(w){
      var sw = stripAl(w);
      return w.indexOf(q) === 0 || sw.indexOf(sq) === 0;
    });
  });
}
function personId(name){
  var k = pnorm(name);
  if (!k || !PIMGMAP[k]) {
    var t = k.split(' ');
    while (t.length > 2){
      t.pop();
      if (PIMGMAP[t.join(' ')]) return PIMGMAP[t.join(' ')];
    }
    return '';
  }
  return PIMGMAP[k];
}
function personPhoto(name, px){
  var id = personId(name);
  if (!id) return '';
  if (id.indexOf('/') > -1) return id;          /* مسار جاهز (صورة نسخة واحدة) */
  return 'people/' + id + '-' + (px || 96) + '.webp';
}
function nameHue(s){
  var t = pnorm(s) || String(s || ''), h = 0;
  for (var i = 0; i < t.length; i++) h = (h * 31 + t.charCodeAt(i)) % 360;
  return h;
}
var NO_PHOTOS = false;   /* القوايم الطويلة بترسم حرف بدل الصورة — أخف بكتير على الموبايل */
function pavHtml(name, cls){
  var ph = (NO_PHOTOS && cls !== 'pav-big') ? '' : personPhoto(name, cls === 'pav-big' ? 192 : 96);
  var h = nameHue(name);
  var inner = ph ? '<img src="' + ph + '" alt="" loading="lazy">' : '<b>' + esc(avatarLetter(name)) + '</b>';
  return '<span class="pav ' + (cls || '') + (ph ? ' ph' : '') + '" style="--h:' + h + '">' + inner + '</span>';
}
/* ---------------- الأجيال ---------------- */
var PGEN = window.PGEN || {};
var GEN_ORDER = ['الرواد', 'الجيل الذهبي', 'جيل السبعينات والثمانينات', 'المعاصرين'];
var PGEN_N = (function(){ var o = {}; for (var k in PGEN){ if (PGEN.hasOwnProperty(k)) o[pnorm(k)] = PGEN[k]; } return o; })();
function genOf(name){ return PGEN_N[pnorm(name)] || 'المعاصرين'; }
function genChips(present, cur, attr){
  var h = '<div class="chips gchips"><button class="chip' + (cur ? '' : ' on') + '" data-' + attr + '="">الكل</button>';
  GEN_ORDER.forEach(function(g){
    if (!present[g]) return;
    h += '<button class="chip' + (cur === g ? ' on' : '') + '" data-' + attr + '="' + g + '">' + g +
         ' <span class="gcount">' + ar(present[g]) + '</span></button>';
  });
  return h + '</div>';
}
function genCounts(list, nameOf){
  var p = {};
  list.forEach(function(x){ var g = genOf(nameOf(x)); p[g] = (p[g] || 0) + 1; });
  return p;
}

/* دعم التنقل جوه المقطع (Range) — بنسأل السيرفر مرة واحدة لكل دومين */
var RANGE = {};
function hostOf(u){ var m = String(u || '').match(/^https?:\/\/([^\/]+)/i); return m ? m[1].toLowerCase() : ''; }
function rangeProbe(u){
  var h = hostOf(u);
  if (!h || RANGE[h] !== undefined) return;
  RANGE[h] = 1;
  if (/archive\.org$/.test(h)) return;   /* معروف إنه بيدعم Range — مش محتاجين HEAD */
  if (/\.m3u8(\?|$)/i.test(String(u || ''))) return;  /* HLS مش بيتنقل جواه بالـRange — الطلب ده مش بيفيد */

  /* النتيجة بتتحفظ: طلب واحد لكل دومين مرة واحدة، مش كل فتحة */
  try {
    var saved = localStorage.getItem('qm_range_' + h);
    if (saved === '0' || saved === '1'){ RANGE[h] = parseInt(saved, 10); return; }
  } catch(e){}

  if (!isOnline() || !window.fetch) return;
  try {
    fetch(u, { method: 'HEAD', cache: 'no-store' }).then(function(r){
      var ar = (r.headers.get('accept-ranges') || '').toLowerCase();
      RANGE[h] = (ar === 'none') ? 0 : 1;
      try { localStorage.setItem('qm_range_' + h, String(RANGE[h])); } catch(e){}
    }).catch(function(){});
  } catch(e){}
}


/* ===== جسر التطبيق (أندرويد): موضع التشغيل لإشعار الميديا + أمر التقديم من الشل ===== */
var NATIVE_LAST = 0;
function nativeProgress(){
  try {
    if (!window.App || !window.App.mediaProgress) return;
    var now = Date.now();
    if (now - NATIVE_LAST < 900) return;   /* حوالى مرة كل ثانية */
    NATIVE_LAST = now;
    var pos = (AU && AU.currentTime) || 0;
    var dur = (AU && isFinite(AU.duration)) ? AU.duration : 0;
    /* المقطع المقصوص: الإشعار بيشوف المقطع نفسه مش التسجيل الكبير */
    if (PLAY && PLAY.fixed && PLAY.cap){ pos = Math.max(0, pos - (PLAY.start || 0)); dur = PLAY.cap; }
    window.App.mediaProgress(Math.max(0, Math.round(pos * 1000)), Math.max(0, Math.round(dur * 1000)));
  } catch(e){}
}
function nativeSeek(ms){
  try {
    ms = parseInt(ms, 10);
    if (isNaN(ms) || ms < 0) return false;
    if (!AU) return false;
    var sec = ms / 1000;
    if (PLAY && PLAY.fixed && PLAY.cap){
      var s0 = PLAY.start || 0;
      sec = Math.max(s0, Math.min(s0 + PLAY.cap, sec));
    } else if (AU.duration && isFinite(AU.duration)){
      sec = Math.min(AU.duration, sec);
    }
    AU.currentTime = sec;
    if (PLAY && PLAY.key && AU.paused){ var pr = AU.play(); if (pr && pr.catch) pr.catch(function(){}); }
    NATIVE_LAST = 0;
    return true;
  } catch(e){ return false; }
}
/* الشل بيكلم الويب بواحدة من الطرق دى — كلها بتوصل لنفس الحكاية */
window.quraaSeek = nativeSeek;
window.quraaNativeMessage = function(raw){
  try {
    var v = String(raw == null ? '' : raw).trim();
    if (!v) return false;
    if (v.charAt(0) === '{'){ var o = JSON.parse(v); if (o && o.seek != null) return nativeSeek(o.seek); return false; }
    if (v.indexOf('seek:') === 0) return nativeSeek(v.slice(5));
    return false;
  } catch(e){ return false; }
};
try {
  window.addEventListener('message', function(ev){
    var d = ev && ev.data;
    if (typeof d === 'string'){ window.quraaNativeMessage(d); }
    else if (d && d.seek != null){ nativeSeek(d.seek); }
  });
} catch(e){}

AU.addEventListener('timeupdate', function(){
  nativeProgress();
  if (!PLAY.key) return;   /* مفيش تشغيل مفتوح: مفيش تحديث للشريط */
  if (!AU.duration || isNaN(AU.duration)) return;
  /* المقطع المقصوص: الوقت والشريط بيتقاسوا على المقطع نفسه مش على التسجيل الكبير */
  if (PLAY.fixed && PLAY.cap){
    var rel = AU.currentTime - (PLAY.start || 0);
    if (rel < 0) rel = 0;
    $('#plCur').textContent = fmtDur(rel);
    $('#plDur').textContent = fmtDur(PLAY.cap);
    $('#plSeek').value = Math.min(1000, Math.round(rel / PLAY.cap * 1000));
    if (rel >= PLAY.cap - 0.25){
      AU.pause();
      try { AU.currentTime = PLAY.start || 0; } catch(e){}
      $('#plPlay').innerHTML = '&#9654;';
      $('#plCur').textContent = fmtDur(0);
      $('#plSeek').value = 0;
    }
    return;
  }
  $('#plCur').textContent = fmtDur(AU.currentTime);
  $('#plSeek').value = Math.round(AU.currentTime / AU.duration * 1000);
  if (PLAY.mode === 'full' && AU.duration && isFinite(AU.duration)) $('#plDur').textContent = fmtDur(AU.duration);
  if (PLAY.mode === 'preview' && PLAY.cap && AU.currentTime >= (PLAY.start || 0) + PLAY.cap){
    AU.pause();
    toast('خلصت المعاينة (' + ar(PLAY.cap) + ' ثانية) — حمّل المقطع تسمعه كامل');
    $('#plPlay').innerHTML = '&#9654;';
  }
});
AU.addEventListener('loadedmetadata', function(){
  if (PLAY.mode === 'preview') $('#plDur').textContent = fmtDur(PLAY.cap);
  else $('#plDur').textContent = isFinite(AU.duration) ? fmtDur(AU.duration) : 'مباشر';
});

/* skip the silent intro only after playback has actually started — seeking during
   loadedmetadata on a slow connection aborts the media request and kills playback */
AU.addEventListener('playing', function(){
  clearStall();
  if (PLAY.label) $('#plBadge').textContent = PLAY.label;
  if (PLAY.t0 && !window.__audioStart) window.__audioStart = (Date.now() - PLAY.t0) / 1000;
  if (PLAY.mode === 'preview' && !PLAY.skipped){
    PLAY.skipped = true;
    var d = AU.duration, st = 0;
    if (PLAY.fixed) st = PLAY.start || 0;
    else if (isFinite(d) && d > 2) st = (d > PLAY.cap * 1.6) ? (d * 0.45) : (d / 2);
    else st = PLAY.start || 0;
    if (st > 0.6){
      if (RANGE[hostOf(PLAY.direct || '')] === 0){
        $('#plBadge').textContent = 'السيرفر مش بيدعم التنقل — المعاينة من الأول';
      } else {
        PLAY.start = st;
        PLAY.seekedAt = Date.now();
        try { AU.currentTime = st; } catch(e){}
      }
    }
  }
});
/* مؤشر «بيستنى النت…» بيظهر بس لو التأخير حقيقى (أكتر من نص ثانية) —
   عشان مايبقاش كل تشغيل عادى بادئ بحالة انتظار */
var STALLT = null;
function armStall(){
  if (!PLAY.key || STALLT) return;
  STALLT = setTimeout(function(){
    STALLT = null;
    if (!PLAY.key) return;
    if (!AU.paused && AU.readyState >= 3) return;
    var b = $('#plBadge'); if (b) b.textContent = 'بيستنى النت…';
  }, 900);
}
function clearStall(){ if (STALLT){ clearTimeout(STALLT); STALLT = null; } }
AU.addEventListener('waiting', function(){
  armStall();
  /* لو الشبكة بطيئة بعد التنقل لنص المقطع: نرجع نبدأ من الأول بدل ما يعلّق */
  if (PLAY.mode === 'preview' && PLAY.seekedAt && !PLAY.stallFix){
    PLAY.stallFix = 1;
    setTimeout(function(){
      if (PLAY.mode !== 'preview' || AU.paused) return;
      if (AU.readyState < 3){
        try {
          PLAY.start = 0;
          AU.currentTime = 0;
          $('#plBadge').textContent = 'الشبكة بطيئة — المعاينة من الأول';
          var pp = AU.play(); if (pp && pp.catch) pp.catch(function(){});
        } catch(e){}
      }
    }, 3500);
  }
});
AU.addEventListener('stalled', function(){ armStall(); });
AU.addEventListener('ended', function(){ paintPlayBtn(); });
AU.addEventListener('play', function(){ paintPlayBtn(); });
AU.addEventListener('pause', function(){ paintPlayBtn(); });
AU.addEventListener('error', function(){
  if (!PLAY.key) return;
  if (!PLAY.triedAlt && PLAY.mode === 'preview' && PLAY.rid){
    var rec = reciterById(PLAY.rid), m = moshafOf(rec, PLAY.mid);
    if (m && m.alt){
      PLAY.triedAlt = true;
      PLAY.start = 0;
      var altU = srcUrl(m, PLAY.n, true);
      PLAY.direct = altU;
      try { AU.src = streamUrl(altU); AU.play(); return; } catch(e){}
    }
  }
  if (!PLAY.retried && AU.src){
    PLAY.retried = true;
    PLAY.start = 0;
    try {
      /* لو فشل عبر السيرفر المحلى، جرّب الرابط المباشر مرة واحدة (والعكس) */
      if (PLAY.direct && AU.src !== PLAY.direct){ AU.src = PLAY.direct; }
      AU.load(); AU.play(); return;
    } catch(e){}
  }
  $('#plBadge').textContent = 'مش شغال';
  toast('مش قادر أشغّل الملف — اتأكد من الاتصال وجرّب تاني');
});

/* إغلاق كامل: يوقف الصوت، يقفل المشغل، ويقفل إشعار التشغيل فى الخلفية */
/* ---------------- مؤقت النوم ---------------- */
var SLEEP_T = { end: 0, iv: 0 };
function sleepLeftSec(){ return SLEEP_T.end ? Math.max(0, Math.round((SLEEP_T.end - Date.now()) / 1000)) : 0; }
function sleepPaint(){
    var lab = document.getElementById('plSleepL');
    if (!lab) return;
    var n = sleepLeftSec();
    if (!n){ lab.hidden = true; lab.textContent = ''; return; }
    var m = Math.floor(n / 60), sec = n % 60;
    lab.hidden = false;
    lab.textContent = '\u23F1 ' + ar(m) + ':' + (sec < 10 ? '٠' : '') + ar(sec);
}
function sleepClear(){
    if (SLEEP_T.iv){ clearInterval(SLEEP_T.iv); SLEEP_T.iv = 0; }
    SLEEP_T.end = 0;
    try { AU.volume = 1; } catch(e){}
    sleepPaint();
}
function sleepSet(mins){
    sleepClear();
    if (!mins) return;
    SLEEP_T.end = Date.now() + mins * 60000;
    SLEEP_T.iv = setInterval(function(){
        var n = sleepLeftSec();
        if (n <= 0){
            sleepClear();
            try { AU.pause(); } catch(e){}
            closePlayback();
            toast('مؤقت النوم خلص — وقفنا التشغيل', 3000);
            return;
        }
        /* تلاشى الصوت فى آخر ٨ ثوانى */
        try { AU.volume = n <= 8 ? Math.max(0, n / 8) : 1; } catch(e){}
        sleepPaint();
    }, 1000);
    sleepPaint();
    toast('مؤقت النوم: ' + ar(mins) + ' دقيقة', 2500);
}
function sleepMenu(){
    var cur = sleepLeftSec();
    openSheet('مؤقت النوم' + (cur ? ' — فاضل ' + ar(Math.ceil(cur / 60)) + ' دقيقة' : ''), [
        { label:'١٥ دقيقة', fn:function(){ sleepSet(15); } },
        { label:'٣٠ دقيقة', fn:function(){ sleepSet(30); } },
        { label:'٦٠ دقيقة', fn:function(){ sleepSet(60); } },
        { label: cur ? 'إلغاء المؤقت' : 'بدون مؤقت', danger: !!cur, fn:function(){ sleepClear(); } }
    ]);
}
/* ---- نافذة التشغيل: طى/فتح + رجوع الحالة بعد الخروج من التطبيق ---- */
var PL_LAST = 'qm_pl_last';
function setPlayerMini(on, silent){
  S.plMini = !!on; saveS();
  var pl = $('#player');
  if (pl) pl.classList.toggle('mini', !!on);
  var b = $('#plMini');
  if (b){
    b.innerHTML = on ? '&#9652;' : '&#9662;';
    b.setAttribute('aria-label', on ? 'فتح المشغل' : 'طي المشغل');
    b.setAttribute('title', on ? 'فتح المشغل' : 'طي المشغل');
  }
  if (!silent){ try { savePlayState(); } catch(e){} }
}
function savePlayState(){
  if (!PLAY || !PLAY.key) return;
  var st = {
    url: PLAY.direct || AU.src || '', t: Math.round((AU.currentTime || 0) * 10) / 10,
    mode: PLAY.mode, key: PLAY.key, cap: PLAY.cap, start: PLAY.start,
    rid: PLAY.rid, mid: PLAY.mid, n: PLAY.n,
    title: LAST_META.t || '', sub: LAST_META.s || '',
    badge: (document.getElementById('plBadge') || {}).textContent || '',
    mini: !!S.plMini, ts: Date.now()
  };
  try { localStorage.setItem(PL_LAST, JSON.stringify(st)); } catch(e){}
}
function restorePlayState(){
  var st = null;
  try { st = JSON.parse(localStorage.getItem(PL_LAST) || 'null'); } catch(e){}
  if (!st || !st.url || !st.title) return false;
  if (Date.now() - (st.ts || 0) > 12 * 3600 * 1000) return false;
  PLAY = { key: st.key || 'restore', mode: st.mode || 'full', cap: st.cap || 0, start: st.start || 0,
           rid: st.rid, mid: st.mid, n: st.n, direct: st.url, label: '', skipped: true };
  showPlayer(st.title, st.sub || '', st.badge || '');
  setPlayerMini(!!st.mini, true);
  var pl = $('#player'); if (pl) pl.hidden = false;
  try { armSrc(st.url); } catch(e){}
  var seekTo = st.t || 0;
  var applySeek = function(){ try { AU.currentTime = seekTo; } catch(e){} };
  if (AU.readyState >= 1) applySeek();
  else { try { AU.addEventListener('loadedmetadata', applySeek, { once: true }); } catch(e){} }
  paintPlayBtn();
  return true;
}
function closePlayback(skipNative){
  sleepClear();
  clearStall();
  detachHls();
  PLAY = { key:null, mode:null, cap:0, start:0, label:'' };
  try { AU.pause(); } catch(e){}
  try { AU.removeAttribute('src'); AU.__warm = ''; AU.load(); } catch(e){}
  try { if (WARMAU){ WARMAU.removeAttribute('src'); WARMAU.__warm = ''; WARMAU.load(); } } catch(e){}
  var pp = $('#plPlay'); if (pp) pp.innerHTML = '&#9654;';
  var sk = $('#plSeek'); if (sk){ sk.value = 0; sk.classList.remove('noseek'); }
  var cu = $('#plCur'); if (cu) cu.textContent = fmtDur(0);
  var pl = $('#player'); if (pl) pl.hidden = true;
  try { if (navigator.mediaSession) navigator.mediaSession.playbackState = 'none'; } catch(e){}
  if (!skipNative && !MEDIA_ECHO && IS_APP && window.App && window.App.mediaStop){ try { window.App.mediaStop(); } catch(e){} }
  NAT.on = false; NAT.want = false; NAT.playing = false;
  if (NAT.timer){ clearTimeout(NAT.timer); NAT.timer = null; }
}

/* زرار التشغيل بيعكس حالة الصوت الحقيقية — سواء اتغيّرت من الشاشة أو من إشعار الخلفية */
function paintPlayBtn(){
  var b = $('#plPlay'); if (!b) return;
  b.innerHTML = enginePlaying() ? '&#10074;&#10074;' : '&#9654;';
  b.setAttribute('aria-label', enginePlaying() ? 'إيقاف مؤقت' : 'تشغيل');
  var m = document.getElementById('plPlayMini');
  if (m){ m.innerHTML = b.innerHTML; m.setAttribute('aria-label', b.getAttribute('aria-label')); }
}
/* كل مسارات التشغيل بتمر من هنا: لو التشغيل اترفض، الشاشة تقول الحقيقة بدل ما تفضل "بيحمّل…" */
/* ===== محرك التشغيل: باك-إند أصلي جوه التطبيق، وAU للويب =====
   الأصلي بيشغّل من السيرفس (فالشاشة المقفولة تشتغل). لو السيرفس ما ردّتش
   على أمر التشغيل فى 1200 مللى، بنرجع لـAU على طول — أسوأ حالة هى سلوك 1.1.66. */
var NAT = { on:false, want:false, playing:false, pos:0, dur:0, key:'', title:'', sub:'', err:'', timer:null };
function nativeReady(){
  try { return !!(IS_APP && window.App && window.App.nativePlay); } catch(e){ return false; }
}
function natSend(obj){
  if (!nativeReady()) return false;
  try { window.App.nativePlay(JSON.stringify(obj)); return true; } catch(e){ return false; }
}
function natCmd(cmd, extra){
  var o = { cmd: cmd };
  if (extra) for (var k in extra) o[k] = extra[k];
  return natSend(o);
}
function enginePlaying(){
  return NAT.on ? !!NAT.playing : !AU.paused;
}
function enginePause(){
  if (NAT.on){ NAT.playing = false; natCmd('pause'); paintPlayBtn(); return; }
  try { AU.pause(); } catch(e){}
  paintPlayBtn();
}
/* رجوع كامل لسلوك النسخة الحالية */
function natFallback(why){
  if (NAT.timer){ clearTimeout(NAT.timer); NAT.timer = null; }
  var wasOn = NAT.on;
  NAT.on = false; NAT.want = false; NAT.playing = false; NAT.err = why || '';
  try { if (window.App && window.App.mediaStop) window.App.mediaStop(); } catch(e){}
  if (wasOn){ toast('رجعت للتشغيل العادى'); }
  try {
    if (PLAY && PLAY.key && AU.src && AU.paused) playGuarded();
  } catch(e){}
  paintPlayBtn();
}
function natApplyState(json){
  var o = null;
  try { o = JSON.parse(json); } catch(e){ return; }
  if (!o) return;
  NAT.on = true;
  NAT.playing = !!o.playing;
  NAT.pos = +o.pos || 0;
  NAT.dur = +o.dur || 0;
  NAT.err = o.err || '';
  if (o.title) NAT.title = o.title;
  if (o.sub) NAT.sub = o.sub;
  if (NAT.timer){ clearTimeout(NAT.timer); NAT.timer = null; }
  try { AU.pause(); } catch(e){}          /* الأصلي هو اللي بيشغّل: منسيبش الاتنين */
  if (NAT.dur){
    var c = $('#plCur'), d = $('#plDur'), sk = $('#plSeek');
    if (c) c.textContent = fmtDur(NAT.pos / 1000);
    if (d && !PLAY.cap) d.textContent = fmtDur(NAT.dur / 1000);
    if (sk) sk.value = Math.min(1000, Math.round(NAT.pos / Math.max(1, NAT.dur) * 1000));
  }
  if (NAT.err && !NAT.playing && NAT.want) natFallback(NAT.err);
  paintPlayBtn();
}
function playGuarded(){
  /* جوه التطبيق: جرّب السيرفس الأول، وبمهلة قصيرة، وإلا ارجع لـAU */
  if (nativeReady() && !NAT.on && PLAY && PLAY.key && AU.src){
    NAT.want = true;
    var sent = natSend({ items: [{ url: AU.src, title: LAST_META.t || '', sub: LAST_META.s || '', key: PLAY.key }],
                         index: 0, play: true });
    if (sent){
      if (NAT.timer) clearTimeout(NAT.timer);
      NAT.timer = setTimeout(function(){
        NAT.timer = null;
        if (!NAT.on && NAT.want) natFallback('no-response');
      }, 1200);
      paintPlayBtn();
      return null;
    }
  }
  var pr = null;
  try { pr = AU.play(); } catch(e){}
  if (pr && pr.catch) pr.catch(function(){
    if (!PLAY.key || HLSBUSY) return;
    var b = $('#plBadge'); if (b) b.textContent = 'دوس \u25B6 للتشغيل';
    paintPlayBtn();
  });
  return pr;
}

/* ===== المسجّل الأصلى جوه التطبيق =====
   getUserMedia جوه الـWebView مش مضمون، فبنستخدم مسجّل أندرويد نفسه
   وبعد ما نوقف بنقرا الملف ونكمّل بيه على طول. */
var NREC = { on:false, flow:'', timer:null };
function natRecOk(){
  try { return !!(window.App && window.App.recStart && window.App.recStop); } catch(e){ return false; }
}
function natRecStart(cb){
  var r = '';
  try { r = String(window.App.recStart() || ''); } catch(e){ r = 'error'; }
  if (r === 'ok'){ NREC.on = true; cb(true, ''); return; }
  if (r === 'ask'){ cb(false, 'اسمح للتطبيق بالمايك من الرسالة اللى ظهرت، وبعدين دوس «سجّل» تانى.'); return; }
  if (r === 'denied'){ cb(false, 'المايك مرفوض — اسمح للتطبيق بالمايك من إعدادات الموبايل وجرّب تانى.'); return; }
  cb(false, 'مش قادر أفتح المايك جوه التطبيق — اختار ملف صوت بدل التسجيل.');
}
function natRecStop(cb){
  NREC.on = false;
  var raw = '', o = null;
  try { raw = String(window.App.recStop() || ''); } catch(e){}
  try { o = JSON.parse(raw); } catch(e){ o = null; }
  if (!o || o.error){ cb(null, 'التسجيل فشل — جرّب تانى.'); return; }
  if (!o.size || o.size < 1024){ cb(null, 'التسجيل طلع فاضى — المايك اتفتح بس مفيش صوت وصلك. جرّب تانى.'); return; }
  try {
    var bin = atob(o.b64 || ''), u8 = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    cb(new Blob([u8], { type: 'audio/mp4' }), '');
  } catch(e){ cb(null, 'مقدرتش أقرا التسجيل — جرّب تانى.'); }
}
function showPlayer(title, sub, badge){
  $('#plTitle').textContent = title;
  $('#plSub').textContent = sub;
  $('#plBadge').textContent = badge;
  $('#player').hidden = false;

  try { mediaMeta(title, sub); mediaSync(true, title, sub); } catch(e){}
}
function recInfo(rid, mid, n){
  var data = RECS[rid], out = null;
  if (data) data.surahs.forEach(function(r){ if (r[0] === n) r[1].forEach(function(x){ if (x[0] === mid) out = x; }); });
  return out;
}
function surahFile(rid, mid, n){
  var data = RECS[rid], f = '';
  if (data) data.surahs.forEach(function(r){
    if (r[0] === n) r[1].forEach(function(x){ if (x[0] === mid && x[3]) f = x[3]; });
  });
  return f || (String(n).padStart(3,'0') + '.mp3');
}
function srcUrl(m, n, alt, file){
  if (alt && m.alt) return 'https://download.quranicaudio.com/quran/' + m.alt + '/' + String(n).padStart(3,'0') + '.mp3';
  return m.server + (file || String(n).padStart(3,'0') + '.mp3');
}
function playFullSurah(rid, mid, n){
  var rec = reciterById(rid), m = moshafOf(rec, mid);
  var url = srcUrl(m, n, false, surahFile(rid, mid, n));
  playFull(keyOf(rid, mid, n), url, arD(rec.name + ' — سورة ' + surahName(n)), arD(m.label));
}
function playPreview(rid, mid, n){
  if (!isOnline()){ toast('المعاينة محتاجة نت — المقاطع المحمّلة بتشتغل أوف لاين'); return; }
  var rec = reciterById(rid), m = moshafOf(rec, mid);
  var key = keyOf(rid, mid, n);
  var url = srcUrl(m, n, false, surahFile(rid, mid, n));
  var info = recInfo(rid, mid, n);
  var st = m.st || 0;
  PLAY = { key:key, mode:'preview', cap:S.pv, start:st, skipped:false, retried:false, triedAlt:false, rid:rid, mid:mid, n:n,
           direct:url, label:'معاينة ' + ar(S.pv) + ' ثانية', t0:Date.now() };
  window.__audioStart = null;
  showPlayer(rec.name + ' — سورة ' + surahName(n),
    m.label + (info ? ' · ' + fmtSize(info[1]) + ' · ' + fmtDur(info[2]) : ''),
    PLAY.label);
  armSrc(url);
  playGuarded();
  $('#plSeek').classList.add('noseek');
  $('#plPlay').innerHTML = '&#10074;&#10074;';
  deferRangeProbe(url);
}
function playLocal(rid, mid, n){
  var rec = reciterById(rid), m = moshafOf(rec, mid);
  var key = keyOf(rid, mid, n);
  PLAY = { key:key, mode:'local', cap:0, start:0, skipped:true, retried:false, label:'' };
  $('#plSeek').classList.remove('noseek');
  if (IS_APP){ AU.src = window.App.localUrl(key); var p1 = AU.play(); if (p1 && p1.catch) p1.catch(function(){}); }
  else {
    if (WEBURL[key]) { AU.src = WEBURL[key]; var p2 = AU.play(); if (p2 && p2.catch) p2.catch(function(){}); }
    else DB.get(key).then(function(blob){ if (!blob) { toast('الملف مش موجود'); return; } WEBURL[key] = URL.createObjectURL(blob); AU.src = WEBURL[key]; var p3 = AU.play(); if (p3 && p3.catch) p3.catch(function(){}); });
  }
  $('#plPlay').innerHTML = '&#10074;&#10074;';
  showPlayer(rec.name + ' — سورة ' + surahName(n), m.label + ' · ' + fmtSize(DL[key] || 0), 'من البرنامج');
}

/* التالى/السابق من إشعار الخلفية: نروح للسورة اللى بعدها أو اللى قبلها عند نفس القارئ */
function neighborOf(dir){
  if (!PLAY || !PLAY.key) return null;
  var p = String(PLAY.key).split('_');
  if (p.length < 3) return null;
  var rid = parseInt(p[0], 10), mid = parseInt(p[1], 10), n = parseInt(p[2], 10);
  if (!rid || !mid || !n) return null;
  var data = RECS[rid];
  if (!data) return null;
  var has = function(num){
    var ok = false;
    data.surahs.forEach(function(r){ if (r[0] === num) r[1].forEach(function(x){ if (x[0] === mid) ok = true; }); });
    return ok;
  };
  for (var num = n + dir; num >= 1 && num <= 114; num += dir){
    if (has(num)) return { rid:rid, mid:mid, n:num };
  }
  return null;
}
function playNeighbor(dir){
  var nb = neighborOf(dir);
  if (!nb) return false;
  if (PLAY.mode === 'preview') playPreview(nb.rid, nb.mid, nb.n);
  else playFullSurah(nb.rid, nb.mid, nb.n);
  return true;
}

/* ---------------- navigation ---------------- */
var stack = [{ v:'home' }];
function cur(){ return stack[stack.length-1]; }
/* ---------------- روابط (hash routing) ---------------- */
/* #/section/<sid> · #/reciter/<rid> · #/ev/<sid>/<slug> · #/radio/<group>[/<item>]
   · #/new · #/follow · #/fav · #/downloads · #/settings */
function routeHash(){
  var s = cur(), h = '#/';
  if (!s || s.v === 'home') h = '#/';
  else if (s.v === 'section') h = '#/section/' + encodeURIComponent(s.sid || '');
  else if (s.v === 'reciter') h = '#/reciter/' + encodeURIComponent(s.rid || '');
  else if (s.v === 'evreciter') h = '#/ev/' + encodeURIComponent(s.sid || 'events') + '/' + encodeURIComponent(s.slug || '');
  else if (s.v === 'surah') h = '#/surah/' + encodeURIComponent(s.rid || '') + '/' + encodeURIComponent(s.n || '');
  else if (s.v === 'new' || s.v === 'follow' || s.v === 'fav' || s.v === 'downloads' || s.v === 'settings' || s.v === 'fp' || s.v === 'who') h = '#/' + s.v;
  else if (s.v === 'archour') h = '#/hour/' + encodeURIComponent(s.date || '') + '/' + encodeURIComponent(s.hour || '');
  try { if (location.hash !== h) history.replaceState(null, '', h); } catch(e){}
}
var PENDING_ITEM = '';
function scrollToItem(id){
  if (!id) return;
  setTimeout(function(){
    var el = null;
    ['[data-arc="' + id + '"]', '[data-seg="' + id + '"]', '[data-evrec="' + id + '"]',
     '[data-hseg="' + id + '"]', '[data-mbt="' + id + '"]', '[data-ibt="' + id + '"]'].forEach(function(sel){
      if (el) return;
      try { el = document.querySelector(sel); } catch(e){}
    });
    if (!el){
      var all = document.querySelectorAll('[data-evrec],[data-arc],[data-seg],[data-hseg]');
      for (var i = 0; i < all.length; i++){
        var v = all[i].getAttribute('data-evrec') || all[i].getAttribute('data-arc') || '';
        if (v && v.indexOf(id) > -1){ el = all[i]; break; }
      }
    }
    if (!el) return;
    try { el.scrollIntoView({ block: 'center' }); } catch(e){}
    el.classList.add('flashrow');
    setTimeout(function(){ el.classList.remove('flashrow'); }, 2200);
  }, 700);
}
function openFromHash(){
  var raw = String(location.hash || '').replace(/^#\/?/, '');
  if (!raw) return false;
  var p = raw.split('/').map(function(x){ try { return decodeURIComponent(x); } catch(e){ return x; } });
  var root = { v: 'home' };
  if (p[0] === 'section' && p[1]){ stack = [root, { v: 'section', sid: p[1] }]; render(); scrollTopReset(); return true; }
  if (p[0] === 'reciter' && p[1]){ stack = [root, { v: 'reciter', rid: parseInt(p[1], 10) || 0 }]; render(); scrollTopReset(); return true; }
  if (p[0] === 'ev' && p[1] && p[2]){ stack = [root, { v: 'evreciter', sid: p[1], slug: p[2] }]; render(); scrollTopReset(); return true; }
  if (p[0] === 'surah' && p[1]){ stack = [root, { v: 'surah', rid: parseInt(p[1], 10) || 0, n: parseInt(p[2], 10) || 1 }]; render(); scrollTopReset(); return true; }
  if (p[0] === 'radio'){
    renderSection.rg = p[1] || 'quran';
    stack = [root, { v: 'section', sid: 'radio' }];
    render(); scrollTopReset();
    if (p[2]) scrollToItem(p[2]);
    return true;
  }
  if (p[0] === 'hour' && p[1]){ stack = [root, { v: 'archour', date: p[1], hour: p[2] || '', url: '', name: '' }]; render(); scrollTopReset(); return true; }
  if (['new','follow','fav','downloads','settings','fp','who'].indexOf(p[0]) > -1){ stack = [root, { v: p[0] }]; render(); scrollTopReset(); return true; }
  return false;
}
function scrollTopReset(){
  /* أى شاشة جديدة بتبدأ من أولها — الشاشة القديمة كانت ممكن تكون متسكرولة
     فالمحتوى يبان تحت شريط الهيدر */
  try { var m = document.querySelector('main'); if (m) m.scrollTop = 0; } catch(e){}
  try { if (document.scrollingElement) document.scrollingElement.scrollTop = 0; } catch(e){}
}
/* موضع السكرول لكل شاشة فى الـstack: الرجوع بيرجّعك لنفس المكان فى القايمة */
function saveScroll(){
  try { var m = document.querySelector('main'); var s = cur(); if (m && s) s.__st = m.scrollTop || 0; } catch(e){}
}
function restoreScroll(){
  try {
    var m = document.querySelector('main'); var s = cur();
    if (!m || !s) return;
    var y = s.__st || 0;
    m.scrollTop = y;
    if (document.scrollingElement) document.scrollingElement.scrollTop = y;
  } catch(e){}
}
function go(v, params){
  saveScroll();
  params = params || {};
  params.v = v;
  stack.push(params);
  render();
  restoreScroll();
  try { routeHash(); } catch(e){}
}
function back(){
  saveScroll();
  if (stack.length > 1){ stack.pop(); render(); restoreScroll(); try { routeHash(); } catch(e){} return true; }
  return false;
}
window.__back = function(){ return back(); };

function setTop(title, sub, showBack){
  $('#pageTitle').textContent = title;
  $('#pageSub').textContent = sub || '';
  $('#backBtn').hidden = !showBack;
  /* هيرو كبير فى الرئيسية وصغير (compact) فى شاشات الأقسام */
  var tb = document.getElementById('topbar');
  var cv = (typeof cur === 'function' && cur()) ? cur().v : 'home';
  if (tb) tb.classList.toggle('compact', !!showBack || cv !== 'home');
}

/* ---------------- views ---------------- */
var view = $('#view');

function updateFpBar(){
  var bar = document.getElementById('fpBar');
  if (!bar) return;
  var s = cur();
  var show = (s.v === 'home');   /* الزرار فى الرئيسية بس — مش جوه أى قسم */
  bar.hidden = !show;
  if (show){
    var tb = document.getElementById('topbar');
    if (tb) bar.style.top = tb.offsetHeight + 'px';
  }
}
function safeView(msg, backTo){
  try {
    view.innerHTML = '<div class="empty" style="padding:26px 16px"><span class="big">&#9888;</span>' +
      (msg || 'حصلت مشكلة في الشاشة دى') +
      '<div style="margin-top:14px"><button class="btn primary" data-go="' + (backTo || 'home') + '">رجوع للرئيسية</button></div></div>';
  } catch(e){}
}
function render(){
  var s = cur();
  try { view.classList.toggle('homeview', s.v === 'home'); } catch(e){}
  try {
    if (s.v === 'home') renderHome();
    else if (s.v === 'reciter') renderReciter(s.rid);
    else if (s.v === 'surah') renderSurah(s.rid, s.n);
    else if (s.v === 'evreciter') renderEventsReciter(s.slug, s.sid || 'events');
    else if (s.v === 'section') renderSection(s.sid);
    else if (s.v === 'fp') renderFp();
    else if (s.v === 'downloads') renderDownloads();
    else if (s.v === 'settings') renderSettings();
    else if (s.v === 'fav') renderFav();
    else if (s.v === 'new') renderNew();
    else if (s.v === 'archour') renderArchour(s);
    else if (s.v === 'follow') renderFollow();
    else if (s.v === 'who') renderWho();
    /* الهيرو الكبير للرئيسية بس — أى شاشة داخلية تاخد هيدر صغير */
    var _tb = document.getElementById('topbar');
    if (_tb) _tb.classList.toggle('compact', s.v !== 'home');
    updateFpBar();
  } catch(err){
    try { console.log('render error: ' + (err && err.message)); } catch(e){}
    safeView('تعذّر فتح الشاشة دى — جرّب تانى', 'home');
  }
}

var GSEC_ORDER = [ ['radio','تسجيلات إذاعة القرآن الكريم'], ['events','الحفلات والنوادر'],
                   ['short','مقاطع قصيرة'], ['ibtihalat','الابتهالات'], ['ruqyah','الرقية الشرعية'] ];
function ensureIndexes(){
  var jobs = [];
  GSEC_ORDER.forEach(function(p){
    var st = secState(p[0]);
    if (!st.index.length && isOnline()) jobs.push(loadEventsIndex(p[0]).catch(function(){}));
  });
  return jobs.length ? Promise.all(jobs) : Promise.resolve();
}
function recName(x){
  if (x.__ln == null) x.__ln = lfNorm(x.name || '');
  return x.__ln;
}
function globalHits(nq){
  var out = [];
  var ms = IDX.reciters.filter(function(r){
    return nameMatch(r.name, nq) && r.moshafs.some(function(m){ return m.count >= 114; });
  }).sort(byName);
  if (ms.length) out.push({ sid:'moshaf', t:'المصحف الكامل', rows: ms.map(function(r){
    var full = r.moshafs.filter(function(m){ return m.count >= 114; });
    return { name:r.name, go:'reciter', rid:r.id, n:full.length, unit:'مصحف' };
  }) });
  GSEC_ORDER.forEach(function(p){
    var idx = secIndex(p[0]) || [];
    var hits = idx.filter(function(x){ return nameMatch(x.name, nq); }).sort(byName);
    if (hits.length) out.push({ sid:p[0], t:p[1], rows: hits.map(function(x){
      return { name:x.name, go:'evreciter', slug:x.slug, sid:p[0], n:x.count || 0, unit:'مقطع' };
    }) });
  });
  return out;
}
/* كروت الأقسام الستة فى نتايج البحث: كل قسم وعدد مقاطع القارئ فيه (صفر لو
   مفيش) — من نفس فهارس الأقسام، فالأرقام ما تقدرش تختلف عن اللى القسم بيعرضه. */
var GCARDS = [
  { sid:'moshaf',    t:'المصحف الكامل', ic:'&#9770;', unit:'مصحف' },
  { sid:'radio',     t:'تسجيلات إذاعة القرآن الكريم', ic:'&#9834;', unit:'مقطع' },
  { sid:'events',    t:'الحفلات والنوادر', ic:'&#9835;', unit:'مقطع' },
  { sid:'short',     t:'مقاطع قصيرة', ic:'&#9834;', unit:'مقطع' },
  { sid:'ruqyah',    t:'الرقية الشرعية', ic:'&#65018;', unit:'مقطع' },
  { sid:'ibtihalat', t:'الابتهالات', ic:'&#9834;', unit:'مقطع' }
];
function globalCounts(nq, raw){
  return GCARDS.map(function(c){
    if (c.sid === 'moshaf'){
      var ms = IDX.reciters.filter(function(r){
        return nameMatch(r.name, nq) && r.moshafs.some(function(m){ return m.count >= 114; });
      });
      var full = 0;
      ms.forEach(function(r){ full += r.moshafs.filter(function(m){ return m.count >= 114; }).length; });
      return { sid:c.sid, t:c.t, ic:c.ic, unit:c.unit, n:full, q:(ms.length === 1 ? ms[0].name : (raw || '')) };
    }
    var idx = secIndex(c.sid) || [];
    var hits = idx.filter(function(x){ return nameMatch(x.name, nq); }).sort(byName);
    var n = 0; hits.forEach(function(x){ n += (x.count || 0); });
    return { sid:c.sid, t:c.t, ic:c.ic, unit:c.unit, n:n, q:(hits.length === 1 ? hits[0].name : (raw || '')) };
  });
}
/* اقتراحات الأسماء تحت خانة البحث فى الرئيسية: اسم + القسم، وبتقفل
   لما يختار أو يفضّى الخانة. بتظهر فوق المحتوى من غير ما تزقّ الصفحة. */
function sugHits(qq){
  var nq = pnorm(qq);
  if (!nq) return [];
  var seen = {}, out = [];
  var push = function(name, sec){
    var k = pnorm(name);
    if (!k || seen[k]) return;
    seen[k] = 1;
    out.push({ name: cleanName(name), raw: name, sec: sec });
  };
  IDX.reciters.forEach(function(r){
    if (nameMatch(r.name, qq)) push(r.name, 'المصحف الكامل');
  });
  GSEC_ORDER.forEach(function(p){
    (secIndex(p[0]) || []).forEach(function(x){
      if (nameMatch(x.name || '', qq)) push(x.name, p[1]);
    });
  });
  /* الترتيب أبجدى جوه كل قسم، والأقسام بترتيبها — نفس byName/arKey بتاع باقى التطبيق */
  var bySec = {}, secs = [];
  out.forEach(function(x){
    if (!bySec[x.sec]){ bySec[x.sec] = []; secs.push(x.sec); }
    bySec[x.sec].push(x);
  });
  var sorted = [];
  secs.forEach(function(sc){
    bySec[sc].sort(function(a, b){ return arCmp(a.name, b.name); });
    sorted = sorted.concat(bySec[sc]);
  });
  return sorted.slice(0, 24);
}
function paintSug(qq){
  var box = document.getElementById('gsug');
  if (!box) return;
  var list = sugHits(qq);
  if (!list.length || !String(qq || '').trim()){ box.hidden = true; box.innerHTML = ''; return; }
  box.innerHTML = list.map(function(x){
    return '<div class="sugrow" data-sug="' + esc(x.raw) + '">' +
      '<span class="sugn">' + esc(x.name) + '</span><span class="sugs">' + esc(x.sec) + '</span></div>';
  }).join('');
  box.hidden = false;
  /* على الموبايل الكيبورد بيغطى اللى تحت الخانة، فالقايمة بتفتح فوقها.
     بنعرف إن الكيبورد مفتوح من فرق ارتفاع visualViewport. */
  try {
    var vv = window.visualViewport;
    var kbUp = !!(vv && (window.innerHeight - vv.height) > 120);
    box.classList.toggle('above', kbUp);
    box.style.height = '';
    if (kbUp){
      var fitAbove = function(){
        var inp = document.getElementById('gq');
        if (!inp) return;
        var room = inp.getBoundingClientRect().top - 8;
        var vh = (window.visualViewport && window.visualViewport.height) || window.innerHeight;
        box.style.maxHeight = Math.max(120, Math.round(Math.min(room, vh - 8))) + 'px';
      };
      fitAbove();
      setTimeout(fitAbove, 80);
      setTimeout(fitAbove, 240);
    } else {
      var stripEl = document.querySelector('.strip');
      var top = box.getBoundingClientRect().top;
      var limit = (stripEl ? stripEl.getBoundingClientRect().top : window.innerHeight) - top;
      box.style.maxHeight = Math.max(120, Math.round(limit)) + 'px';
      if (box.scrollHeight >= limit) box.style.height = Math.round(limit) + 'px';
    }
  } catch(e){}
}
function closeSug(){ var b = document.getElementById('gsug'); if (b){ b.hidden = true; b.innerHTML = ''; } }
function paintGlobal(qq){
  var host = $('#gres');
  if (!host) return;
  var nq = pnorm(qq);
  if (!nq){ host.innerHTML = ''; return; }
  var groups = globalHits(nq);
  var cards = globalCounts(nq, qq);
  var html = '<div class="menu gcards">';
  cards.forEach(function(c){
    html += '<div class="mitem" data-sec="' + c.sid + '"' + (c.q ? ' data-q="' + esc(c.q) + '"' : '') + '>' +
      '<div class="mico">' + c.ic + '</div>' +
      '<div class="mbody"><div class="mt">' + c.t + '</div><div class="md">' + ar(c.n) + ' ' + c.unit + '</div></div>' +
      '<div class="chev">&#8249;</div></div>';
  });
  html += '</div>';
  if (!groups.length){
    html = '<div class="empty" style="padding:22px 14px"><span class="big">&#9906;</span>' +
      'مفيش قارئ بالاسم ده فى الأقسام' + (isOnline() ? '' : '<br><span style="font-size:.85em">محتاج نت علشان الأدوار التانية</span>') + '</div>';
  } else {
    var total = 0; groups.forEach(function(g){ total += g.rows.length; });
    html += '<div class="hint" style="padding:2px 4px 8px">' + ar(total) + ' نتيجة فى ' + ar(groups.length) + ' قسم</div>';
    groups.forEach(function(g){
      html += '<div class="sec-title" style="margin-top:10px">' + esc(g.t) + ' — ' + ar(g.rows.length) + '</div>';
      html += '<div class="list">';
      g.rows.slice(0, 40).forEach(function(r){
        html += '<div class="row" data-go="' + r.go + '" data-rid="' + (r.rid || '') + '" data-slug="' + esc(r.slug || '') +
          '" data-sid="' + (r.sid || '') + '">' + pavHtml(r.name, 'pav-row') +
          '<div class="body"><div class="nm">' + esc(cleanName(r.name)) + '</div>' +
          '<div class="meta">' + ar(r.n) + ' ' + r.unit + '</div></div>' +
          '<div class="chev">&#8249;</div></div>';
      });
      html += '</div>';
    });
  }
  host.innerHTML = html;
}

/* ---------------- تنزيل وتثبيت التحديث جوه التطبيق ---------------- */
var APK_DL = { running: false, pct: 0 };
function updBarEl(){ return document.querySelector('.updbar'); }
function paintUpdBar(){
  var el = updBarEl();
  if (!el) return;
  var t = el.querySelector('.upd-t');
  var go = el.querySelector('.upd-go');
  if (!t || !go) return;
  if (APK_DL.running){
    t.innerHTML = '<b>بينزّل التحديث… ' + ar(APK_DL.pct) + '٪</b><span>استنى لحد ما يخلص ويفتح التثبيت</span>';
    go.textContent = ar(APK_DL.pct) + '٪';
  } else {
    t.innerHTML = '<b>فيه تحديث جديد' + (UPD && UPD.version ? ' — ' + ar(UPD.version) : '') + '</b>' +
      '<span>دوس هنا تنزّل النسخة الجديدة' + (UPD && UPD.size ? ' (' + fmtSize(UPD.size) + ')' : '') + '</span>';
    go.textContent = 'نزّل';
  }
}
/* شريط التحديث: يظهر فور الضغط، يبدأ من ٠٪، ويتحرك لحد ١٠٠٪ ويفضل ظاهر */
function updFillPaint(){
  var b = document.querySelector('[data-updbar]');
  if (!b) return;
  b.hidden = false;
  var i = b.querySelector('i');
  if (i) i.style.width = Math.max(0, Math.min(100, APK_DL.pct || 0)) + '%';
  var t = b.querySelector('b');
  if (t) t.textContent = ar(APK_DL.pct) + '٪';
}
function startApkUpdate(){
  if (!UPD || !UPD.url) return;
  if (APK_DL.running) { toast('التنزيل شغال — ' + ar(APK_DL.pct) + '٪', 2000); return; }
  if (IS_APP && window.App && window.App.downloadApk){
    APK_DL.running = true; APK_DL.pct = 0;
    paintUpdBar(); updFillPaint();
    try { window.App.downloadApk(UPD.url); }
    catch(e){ APK_DL.running = false; paintUpdBar(); toast('مش قادر أبدأ التنزيل', 3000); }
    return;
  }
  window.open(UPD.url, '_blank');
}
window.__apk = function(pct, done, err){
  if (pct >= 0){ APK_DL.pct = pct; if (!done && !err) APK_DL.running = true; }
  if (err){ APK_DL.running = false; paintUpdBar(); updFillPaint(); toast(err, 4000); return; }
  if (done){
    APK_DL.pct = 100;
    APK_DL.running = false;
    paintUpdBar(); updFillPaint();
    toast('خلص التنزيل — بيفتح التثبيت', 3000);
    try { if (window.App && window.App.installApk) window.App.installApk(); } catch(e){}
    return;
  }
  paintUpdBar();
};


/* ---------------- تشغيل فى الخلفية (إشعار + MediaSession) ---------------- */
var MEDIA_ECHO = false;   /* بننفّذ أمر جاي من الإشعار: مش هنبعته تانى لنفس المكان */
function mediaSync(playing, title, sub){
  if (MEDIA_ECHO) return;
  if (!IS_APP || !window.App) return;
  try {
    if (playing && window.App.mediaStart) window.App.mediaStart(title || 'قراء مصر', sub || '');
    else if (window.App.mediaUpdate) window.App.mediaUpdate(title || 'قراء مصر', sub || '', !!playing);
  } catch(e){}
}
window.__media = function(cmd){
  if (typeof cmd === 'string' && cmd.indexOf('state:') === 0){
    natApplyState(cmd.slice(6));
    return;
  }
  var echo = (cmd === 'play' || cmd === 'pause' || cmd === 'stop');
  if (echo) MEDIA_ECHO = true;
  try {
    if (cmd === 'play'){
      if (!AU.src && PLAY && PLAY.direct){ try { armSrc(PLAY.direct, true); } catch(e){} }
      if (!AU.src) return;                       /* مفيش حاجة نكمّلها */
      if ($('#player').hidden && LAST_META.t) showPlayer(LAST_META.t, LAST_META.s, PLAY.label || 'تشغيل');
      playGuarded();
      paintPlayBtn();
      mediaSync(true, LAST_META.t, LAST_META.s);
    }
    else if (cmd === 'pause'){                    /* إيقاف مؤقت: الصوت بس، والمشغل يفضل مفتوح */
      try { AU.pause(); } catch(e){}
      paintPlayBtn();
      mediaSync(false, LAST_META.t, LAST_META.s);
    }
    else if (cmd === 'stop'){ closePlayback(); }   /* إغلاق كامل: بيقفل الإشعار كمان */
    else if (cmd === 'next'){ if (!playNeighbor(1)){ var n = $('#plNext'); if (n) n.click(); } }
    else if (cmd === 'prev'){ if (!playNeighbor(-1)){ var pr = $('#plPrev'); if (pr) pr.click(); } }
  } catch(e){}
  MEDIA_ECHO = false;
};
var LAST_META = { t: '', s: '' };
function mediaMeta(title, sub){ LAST_META.t = title || LAST_META.t; LAST_META.s = sub || LAST_META.s; return LAST_META; }

function renderHome(){
  setTop('قراء مصر', 'القرآن الكريم — تسجيلات القراء المصريين', false);
  if (UPD){
    var bh = '<div class="updline" data-upd="1">' +
      '<div class="updrow"><span class="updline-t">&#8681; تحديث جديد' + (UPD.version ? ' — ' + ar(UPD.version) : '') +
      (UPD.size ? ' · ' + fmtSize(UPD.size) : '') + '</span>' +
      '<b class="updline-go">نزّل</b></div>' +
      '<div class="updbar2" data-updbar hidden><i></i><b>0٪</b></div></div>';
    setTimeout(function(){
      var v = document.getElementById('view');
      if (!v || cur().v !== 'home' || document.querySelector('.updline')) return;
      /* البحث أول حاجة خالص — سطر التحديث بيتحط بعده على طول */
      var anchorEl = v.querySelector('#onAirNow') || v.querySelector('.searchwrap');
      if (anchorEl) anchorEl.insertAdjacentHTML('afterend', bh);
      else v.insertAdjacentHTML('afterbegin', bh);
    }, 0);
  }
  var items = [
    { id:'moshaf', t:'المصحف الكامل', d:'مصاحف كاملة للقراء اللى قرأوا القرآن كله', ic:'&#9770;' },
    { id:'radio',  t:'تسجيلات إذاعة القرآن الكريم', d:'كل اللى اتسجل فى الإذاعة', ic:'&#9834;' },
    { id:'events', t:'الحفلات والنوادر', d:'حفلات ونوادر وتسجيلات نادرة', ic:'&#9835;' },
    { id:'short', t:'مقاطع قصيرة', d:'آيات فردية ومقاطع قصيرة من الحفلات والإذاعة', ic:'&#9834;' },
    { id:'ruqyah', t:'الرقية الشرعية', d:'رقية بالقرآن والأدعية النبوية', ic:'&#65018;' },
    { id:'ibtihalat', t:'الابتهالات', d:'ابتهالات المنشدين والمبتهلين', ic:'&#9834;' },
    { id:'who', t:'الباحث بالبصمة', d:'ارفع مقطع ونقولك مين القارئ', ic:'', fp:true }
  ];
  var q = (renderHome.q || '').trim();
  /* مفيش أي اختصار بصمة فى الرئيسية — البصمة كلها جوه أيقونة «الباحث بالبصمة» فى قسم الإذاعة */
  var html = '<div class="searchwrap"><div class="search homeq"><input id="gq" placeholder="دوّر على قارئ بالاسم فى كل الأقسام…" value="' + esc(q) + '"><span class="mag">&#9906;</span></div>' +
    '<div id="gsug" class="sug" hidden></div></div>';
  /* البث المباشر و«شغال دلوقتي» بقوا فى الرئيسية تحت البحث على طول */
  html += renderLive();
  html += '<div class="onair" id="onAirNow"></div>';
  html += '<div class="favrow"><button class="favgo" data-favgo="1"><span class="fstar">\u2605</span> المفضلة' +
    (favCount() ? ' <b>' + ar(favCount()) + '</b>' : '') + '</button>' +
    '<button class="favgo newgo" data-newgo="1"><span class="fstar">\u2726</span> اللي اتضاف النهاردة</button>' +
    '<button class="favgo" data-followgo="1"><span class="fstar">\uFF0B</span> متابعاتى' +
    (followNewCount() ? ' <b>' + ar(followNewCount()) + '</b>' : '') + '</button></div>';
  html += '<div id="gres"></div>';
  html += '<div class="menu"' + (q ? ' hidden' : '') + ' id="hmenu">';
  items.forEach(function(it){
    html += '<div class="mitem" ' + (it.id === 'who' ? 'data-go="who"' : 'data-sec="' + it.id + '"') + '>' +
      '<div class="mico">' + (it.fp ? ICO.fp : it.ic) + '</div>' +
      '<div class="mbody"><div class="mt">' + it.t + '</div><div class="md">' + it.d + '</div></div>' +
      '<div class="chev">&#8249;</div></div>';
  });
  html += '</div>';
  view.innerHTML = html;
  /* كارت البث المباشر بقى فى الرئيسية — لازم يتوصل بنفس معالج التشغيل */
  Array.prototype.forEach.call(view.querySelectorAll('[data-live]'), function(el){
    el.addEventListener('click', function(){ playLive(el.getAttribute('data-lname'), el.getAttribute('data-lsub'), el.getAttribute('data-live')); });
  });
  setTimeout(function(){ try { loadOnAir(); } catch(e){} }, 350);
  var qi = $('#gq');
  if (qi){
    qi.addEventListener('input', function(){
      renderHome.q = qi.value;
      var pos = qi.selectionStart;
      var menu = $('#hmenu');
      if (menu) menu.hidden = !!qi.value.trim();
      paintSug(qi.value);
      paintGlobal(qi.value);
      var n = $('#gq');
      if (n){ n.focus(); try{ n.setSelectionRange(pos, pos); }catch(e){} }
    });
    if (q){
      paintGlobal(q);
      ensureIndexes().then(function(){ if ((renderHome.q || '').trim() === q) paintGlobal(q); });
    }
  }
}
/* الأسماء بتيجى من المصادر فيها أرقام زايدة أو «الشيخ» فى الأول — ننضّفها للعرض بس */
var HONOR = /^(الشيخ|القارئ|المنشد|المبتهل|الحاج|الأستاذ|الاستاذ|المهندس|الدكتور|دكتور|الشيخ الدكتور|الشيخ د\.|د\.)\s+/;
function cleanName(n){
  var s = String(n === null || n === undefined ? '' : n);
  s = s.replace(/\s+/g, ' ').trim();
  s = s.replace(/\s+[0-9٠-٩]+(\s*[-–]?\s*[0-9٠-٩]+)*\s*$/, '');   /* أرقام ملزوقة فى الآخر */
  s = s.replace(/^[0-9٠-٩]+\s+/, '');
  s = s.replace(/\s*[-–—]\s*$/, '').replace(/\s+/g, ' ').trim();
  return s || String(n || '');
}
function avatarLetter(n){
  var s = cleanName(n);
  var t = s;
  for (var i = 0; i < 3 && HONOR.test(t); i++) t = t.replace(HONOR, '');
  t = t.trim();
  return (t || s || '؟').charAt(0);
}
function arD(v){ return String(v === null || v === undefined ? '' : v).replace(/[0-9]/g, function(d){ return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); }); }
/* تنضيف عنوان التسجيل للعرض فقط — البيانات الأصلية ما بتتغيرش */
var PROMO_PHRASES = ['بجودة رهيبة', 'بجودة عالية', 'بجودة ممتازة', 'جودة ممتازة', 'جودة عالية',
  'من أجمل ما سمعت', 'من اجمل ما سمعت', 'بأعلى جودة', 'باعلى جودة', 'نسخة أصلية', 'نسخة اصلية',
  'مقسم اثمان', 'مقسم أثمان', 'مقسم أجزاء', 'مقسم اجزاء', 'مقسم سور', 'مقسمة اثمان', 'مقسمة أجزاء'];
var PROMO_WORDS = ['حصري', 'حصرى', 'حصرية', 'HD', 'HQ', 'mp3', 'كاملة', 'كامل'];
var SPLIT_PART = /مقسم(ة|ه)?\s*(اثمان|أثمان|ثمان|أجزاء|اجزاء|جزء|سور|سورة)/gi;
function stripWord(x, w){
  var re = new RegExp('(^|[\\s\\(\\[\\-–—])' + w + '(?=[\\s\\)\\]\\-–—،,.]|$)', 'gi');
  return x.replace(re, ' ');
}
/* إصلاح العناوين المقطوعة: «قالون عن نا» -> «قالون عن نافع» وهكذا.
   البيانات الأصلية ما بتتغيرش — التصحيح للعرض بس، ومحدود على أسماء الرواة المعروفة. */
var TRUNC_FIX = [
  [/(^|\s)عن\s+نا($|\s)/g, '$1عن نافع$2'],
  [/(^|\s)عن\s+ناف($|\s)/g, '$1عن نافع$2'],
  [/(^|\s)عن\s+عاص($|\s)/g, '$1عن عاصم$2'],
  [/(^|\s)عن\s+ابن\s+كث($|\s)/g, '$1عن ابن كثير$2'],
  [/(^|\s)عن\s+أبي\s+عم($|\s)/g, '$1عن أبي عمرو$2'],
  [/(^|\s)عن\s+ابي\s+عم($|\s)/g, '$1عن أبي عمرو$2'],
  [/(^|\s)عن\s+الكسا($|\s)/g, '$1عن الكسائي$2'],
  [/(^|\s)عن\s+ابن\s+ذك($|\s)/g, '$1عن ابن ذكوان$2'],
  [/(^|\s)عن\s+شع($|\s)/g, '$1عن شعبة$2'],
  [/(^|\s)عن\s+حف($|\s)/g, '$1عن حفص$2'],
  [/(^|\s)عن\s+قال($|\s)/g, '$1عن قالون$2'],
  [/(^|\s)عن\s+ورش($|\s)/g, '$1عن ورش$2'],
  [/(^|\s)رواية\s*$/g, '$1']
];
function fixTrunc(t){
  var x = ' ' + String(t || '') + ' ';
  for (var i = 0; i < TRUNC_FIX.length; i++) x = x.replace(TRUNC_FIX[i][0], TRUNC_FIX[i][1]);
  return x.replace(/\s{2,}/g, ' ').trim();
}
function cleanTitle(t){
  var x = ' ' + String(t || '') + ' ';
  PROMO_PHRASES.forEach(function(ph){
    x = x.split(ph).join(' ');
    x = x.split(ph.replace(/أ/g, 'ا')).join(' ');
  });
  PROMO_WORDS.forEach(function(w){ x = stripWord(x, w); });
  x = x.replace(SPLIT_PART, ' ');
  x = x.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}\u{200E}\u{200F}]/gu, ' ');
  x = x.replace(/[_*#|]+/g, ' ');
  x = x.replace(/\(\s*\)/g, ' ').replace(/\[\s*\]/g, ' ');
  x = x.replace(/\s*[-–—]\s*(?=[-–—]|$)/g, ' ');
  x = x.replace(/\s{2,}/g, ' ');
  x = x.replace(/^\s*[-–—:،,.]\s*/, '').replace(/\s*[-–—:،,.]\s*$/, '').trim();
  /* لو فاضى بعد التنضيف نرجّع النص الأصلى زى ما هو */
  if (!x) x = String(t || '').trim();
  return fixTrunc(x);
}
function evPlayTitle(e){
  var base = arD(cleanName(e.reciter || ''));
  var sr = String(e.surah || '').trim();
  if (sr) return base ? (base + ' — ' + arD(sr)) : arD(sr);
  return base ? (base + ' — ' + evTitle(e)) : evTitle(e);
}
function evTitle(e){
  var t = String(e.title || '');
  var r = String(e.reciter || '');
  if (r && t.indexOf(r) === 0) t = t.slice(r.length).replace(/^\s*[—–-]\s*/, '');
  t = t.replace(/_up_by_[A-Za-z0-9._-]+/gi, '');
  t = t.replace(/\.(mp3|ogg|m4a|wav|opus|flac|aac)\b/gi, '');
  t = t.replace(/\(\s*\d*\s*kbps\s*\)/gi, '').replace(/\s*\(\s*\)/g, '');
  t = t.replace(/[-_]{2,}/g, '-').replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  t = t.replace(/[-\s]+$/, '');
  t = cleanTitle(t);
  if (!t) t = cleanTitle(r) || 'تسجيل';
  return t;
}
function evById(id, sid){
  if (id === null || id === undefined) return null;
  var found = null;
  var secs = sid ? [sid] : ['events', 'radio', 'ruqyah', 'ibtihalat', 'short', 'moshaf', 'moshaf_long'];
  secs.forEach(function(s){
    if (found) return;
    secState(s).list.forEach(function(x){ if (!found && String(x.id) === String(id)) found = x; });
    var pages = secPages(s);
    Object.keys(pages).forEach(function(k){
      if (found) return;
      (pages[k].items || []).forEach(function(x){ if (!found && String(x.id) === String(id)) found = x; });
    });
  });
  return found;
}
function evKindExtra(e){
  var m = String(e.title || '').match(SPLIT_PART);
  return m ? 'مقسم' : '';
}
function evFacts(e){
  var f = [];
  if (e.type) f.push(arD(e.type));
  if (e.place) f.push(e.place);
  if (e.year) f.push(e.year);
  return f.join(' · ');
}
function eventCard(e){
  var key = 'ev_' + e.id;
  var isDl = !!DL[key];
  return '<div class="rec" data-key="' + key + '" data-ev="' + esc(e.id) + '">' +
    '<div class="top"><div style="flex:1"><div class="label">' + esc(arD(evTitle(e))) + '</div>' +
    '<div class="facts"><span>' + esc(arD(e.reciter || '')) + '</span>' +
    (evFacts(e) ? '<span>' + esc(arD(evFacts(e))) + '</span>' : '') +
    '<span>' + fmtDur(e.duration_sec || 0) + '</span>' +
    (e.size_bytes ? '<span>' + fmtSize(e.size_bytes) + '</span>' : '') + '</div></div></div>' +
    '<div class="actions">' +
    (canStream(e) ? '<button class="btn primary" data-act="evplay"><span class="ic">&#9654;</span>تشغيل</button>' : '') +
    '<button class="btn ghost" data-act="evprev"><span class="ic">&#9654;</span>معاينة</button>' +
    '<button class="btn' + (isDl ? ' ghost' : '') + '" data-act="evdl"><span class="pct" style="position:relative;z-index:1">' + (isDl ? 'محمّل' : 'تحميل') + '</span></button>' +
    '</div></div>';
}
function eventsHomeBlock(){
  var html = '<div class="sec-title" style="margin-top:2px">الحفلات والنوادر</div>';
  html += '<div class="card fpcall" data-go="fp" style="padding:14px;margin-bottom:10px;display:flex;align-items:center;gap:12px;cursor:pointer">' +
    '<div style="flex:1"><div class="lbl" style="font-weight:700">بصمة صوت</div>' +
    '<div class="hint">سجّل ٢٠ ثانية من أى تلاوة والتطبيق يقولك التسجيل الأصلى</div></div>' +
    '<div class="mono" style="background:var(--accent-soft);color:var(--accent)">&#9835;</div></div>';
  var idx = EV.index || [];
  if (idx.length){
    var total = 0;
    idx.forEach(function(x){ total += (x.count || 0); });
    html += '<div class="card" style="padding:12px 14px"><div class="line" style="border:0;padding:0">' +
      '<div><div class="lbl">مكتبة الحفلات والنوادر</div><div class="hint">' + ar(idx.length) + ' قارئ · ' + ar(total) + ' مقطع</div></div>' +
      '<b style="color:var(--accent)">&#9834;</b></div></div>';
    html += '<div class="list">';
    idx.forEach(function(x){
      html += '<div class="row" data-evrec="' + esc(x.slug) + '">' +
        '<div class="mono">' + esc((x.name || '').charAt(0)) + '</div>' +
        '<div class="body"><div class="nm">' + esc(x.name) + '</div>' +
        '<div class="meta">' + ar(x.count || 0) + ' مقطع' + (x.years ? ' · ' + esc(x.years) : '') + '</div></div>' +
        favBtn('rec:' + (CURSEC || 'events') + ':' + x.slug, {kind:'rec', name:x.name, slug:x.slug, sid:(CURSEC || 'events'), secName:''}) +
        '<div class="chev">&#8249;</div></div>';
    });
    html += '</div>';
    return html;
  }
  if (!EV.list.length){
    return html + '<div class="empty" style="padding:22px 16px"><span class="big">&#9834;</span>' +
      'لسه بنجمع الحفلات والنوادر.<br><span style="font-size:.85em">أول ما توصل هتظهر هنا فوق على طول.</span></div>';
  }
  html += '<div class="list">';
  EV.list.slice(0, 30).forEach(function(e){ html += eventCard(e); });
  html += '</div>';
  return html;
}

function evDescLine(label, value){
  if (!value) return '';
  if (String(value).trim() === 'غير معروف') return '';
  return '<div class="ev-line"><span>' + esc(label) + '</span> ' + esc(value) + '</div>';
}
function eventCardFull(e){
  var key = 'ev_' + e.id;
  var isDl = !!DL[key];
  return '<div class="rec" data-key="' + key + '" data-ev="' + esc(e.id) + '">' +
    '<div class="top"><div style="flex:1"><div class="label">' + esc(arD(evTitle(e))) +
      (e.__dup ? ' <span class="ev-line" style="font-size:.8em">(نسخة ' + ar(e.__dup) + ')</span>' : '') + '</div>' +
    '<div class="ev-desc">' +
      evDescLine('القارئ:', arD(e.reciter)) +
      evDescLine('المناسبة:', arD(e.type)) +
      evDescLine('المكان:', arD(e.place)) +
      evDescLine('السنة:', arD(e.year)) +
      evDescLine('السورة:', arD(e.surah)) +
      evDescLine('المدة:', fmtDur(e.duration_sec || 0)) +
      evDescLine('الجودة:', (e.quality && String(e.quality) !== 'unknown') ? arD(e.quality) : 'غير مقيسة') +
      evDescLine('الحجم:', e.size_bytes ? fmtSize(e.size_bytes) : '') +
      (e.url && e.url.indexOf('archive.org') > -1 ? '<div class="ev-src">المصدر: archive.org</div>' : '') +
    '</div></div></div>' +
    '<div class="actions">' +
    (canStream(e) ? '<button class="btn primary" data-act="evplay"><span class="ic">&#9654;</span>تشغيل</button>' : '') +
    '<button class="btn ghost" data-act="evprev"><span class="ic">&#9654;</span>معاينة</button>' +
    '<button class="btn' + (isDl ? ' ghost' : '') + '" data-act="evdl"><span class="pct" style="position:relative;z-index:1">' + (isDl ? 'محمّل' : 'تحميل') + '</span></button>' +
    '</div></div>';
}

function evQKey(q){
  var t = String(q || '');
  if (/ضعيف|منخفض|رديء|سيئ/.test(t)) return 'low';
  if (/متوسط/.test(t)) return 'mid';
  if (/جيد|عال|ممتاز/.test(t)) return 'hi';
  return 'hi';
}
function evDir(t){ return /[\u0621-\u064A]/.test(String(t)) ? 'rtl' : 'ltr'; }
function evLtr(t){
  t = String(t);
  if (/[\u0621-\u064A]/.test(t)) return t;
  return t.replace(/-/g, '-\u200E');
}
function evRow(e){
  var key = 'ev_' + e.id;
  var isDl = !!DL[key];
  var ttl = evLtr(arD(String(e.surah || '').trim() || evTitle(e)));
  return '<div class="evrow' + (isDl ? ' hasdl' : '') + '" data-ev="' + esc(e.id) + '" data-key="' + esc(key) + '">' +
    '<div class="evrow-main">' +
      '<div class="evrow-top"><div class="evrow-t" dir="' + evDir(ttl) + '">' + esc(ttl) +
        (e.__dup ? ' <span class="evdup">\u2068(نسخة ' + ar(e.__dup) + ')\u2069</span>' : '') + '</div>' +
      newTag(e.added_at) + '</div>' +
      (e.quality && e.quality_measured !== false && String(e.quality) !== 'unknown'
        ? '<div class="evq evq-' + evQKey(e.quality) + '">' + esc(arD(e.quality)) + '</div>'
        : '<div class="evq evq-none">غير مقيسة</div>') +
      '<div class="evrow-d">' + fmtDur(e.duration_sec || 0) + '</div>' +
      (e.size_bytes ? '<div class="evrow-s">' + fmtSize(e.size_bytes) + '</div>' : '') +
      (canStream(e) ? '<button class="evplay" data-act="evplay" aria-label="تشغيل">&#9654;</button>' : '') +
      '<button class="evdlbtn" data-act="evdl" aria-label="تحميل">&#8681;</button>' +
      favBtn('clip:' + (e.section || '') + ':' + e.id, {kind:'clip', t:arD(evTitle(e)), s:fmtDur(e.duration_sec||0), u:e.url, sid:e.section||''}) +
      '<div class="evrow-x">&#8249;</div>' +
    '</div>' +
    '<div class="evrow-body" hidden></div>' +
  '</div>';
}
function secLabels(sid){
  if (sid === 'ibtihalat') return { reciter:'المنشد', type:'النوع', place:'المكان', year:'السنة' };
  if (sid === 'radio') return { reciter:'القارئ', type:'النوع', place:'المكان', year:'السنة' };
  if (sid === 'ruqyah') return { reciter:'القارئ', type:'النوع', place:'', year:'' };
  return { reciter:'القارئ', type:'المناسبة', place:'المكان', year:'السنة' };
}
function evBodyHtml(e){
  var isDl = !!DL['ev_' + e.id];
  var L = secLabels(CURSEC);
  var h = '<div class="ev-desc">' +
      evDescLine(L.reciter + ':', arD(cleanName(e.reciter))) +
      evDescLine(L.type ? L.type + ':' : '', arD(e.type)) +
      evDescLine(L.place ? L.place + ':' : '', arD(e.place)) +
      evDescLine(L.year ? L.year + ':' : '', arD(e.year)) +
      evDescLine('السورة:', arD(e.surah)) +
      evDescLine('المدة:', fmtDur(e.duration_sec || 0)) +
      evDescLine('الجودة:', arD(e.quality)) +
      evDescLine('الحجم:', e.size_bytes ? fmtSize(e.size_bytes) : '') +
      (e.url && e.url.indexOf('archive.org') > -1 ? '<div class="ev-src">المصدر: archive.org</div>' : '') +
    '</div>' +
    '<div class="ev-actions">' +
      '<button class="btn ghost" data-act="evprev"><span class="ic">&#9654;</span>معاينة</button>' +
      '<button class="btn ghost" data-act="evplay"><span class="ic">&#9654;</span>تشغيل أونلاين</button>' +
      '<button class="btn' + (isDl ? ' ghost' : '') + '" data-act="evdl"><span class="pct" style="position:relative;z-index:1">' + (isDl ? 'محمّل' : 'تحميل') + '</span></button>' +
    '</div>';
  return h;
}
var WARM = {};
function preconnect(u){
  var h = hostOf(u);
  if (!h || WARM[h]) return;
  WARM[h] = 1;
  try {
    var l = document.createElement('link');
    l.rel = 'preconnect'; l.href = 'https://' + h; l.crossOrigin = '';
    document.head.appendChild(l);
  } catch(e){}
}
/* بنجهّز الاتصال والترويسة بس (مش تحميل الملف) قبل ما المستخدم يدوس تشغيل — البث التدريجى يبدأ فورًا.
   التسخين على عنصر صوت منفصل: عمره ما بيلمس AU، عشان المقطع اللى بيتسمع مايفصلش
   لما تفتح تفاصيل مقطع تانى أو تتنقل بين الشاشات. */
var WARMAU = null;
function warmClip(url){
  if (!url || !isOnline()) return;
  preconnect(url);
  try {
    var s = streamUrl(url);
    if (AU.__warm === s) return;
    if (PLAY.key) return;   /* فيه تشغيل مفتوح: ممنوع أى حاجة تلمس الصوت */
    if (!WARMAU){ WARMAU = new Audio(); WARMAU.preload = 'metadata'; }
    if (WARMAU.__warm === s) return;
    WARMAU.__warm = s;
    WARMAU.src = s;
    if (window.App && window.App.warmStream){ try { window.App.warmStream(url); } catch(e){} }
  } catch(e){}
}
/* تسجيلات الإذاعة الرسمية بترجع m3u8 مشفّر (AES-128 على مقاطع ts) — عنصر <audio>
   ما بيشغّلهوش لوحده، فبنشغّله بـhls.js مستضاف على موقعنا (مش CDN) وبنستخدمه
   للمصادر دى بس؛ كل مقطع mp3 عادى بيفضل على المسار الأصلى. */
var HLSOBJ = null, HLSP = null, HLSBUSY = 0;
function isHls(u){ return /\.m3u8(\?|$)/i.test(String(u)); }
function loadHls(cb){
  if (window.Hls) return cb(null);
  if (!HLSP){
    HLSP = new Promise(function(res, rej){
      var sc = document.createElement('script');
      sc.src = 'vendor/hls.min.js?v=1';
      sc.onload = function(){ res(true); };
      sc.onerror = function(){ HLSP = null; rej(new Error('hls')); };
      document.head.appendChild(sc);
    });
  }
  HLSP.then(function(){ cb(null); }).catch(function(e){ cb(e || new Error('hls')); });
}
function detachHls(){
  HLSBUSY = 0;
  if (HLSOBJ){ try { HLSOBJ.destroy(); } catch(e){} HLSOBJ = null; }
}
function armHls(u, force){
  if (!force && AU.__hls === u) return;
  AU.__hls = u; AU.__warm = '';
  detachHls();
  HLSBUSY = 1;
  try { AU.removeAttribute('src'); AU.load(); } catch(e){}
  loadHls(function(err){
    if (err || !window.Hls || !window.Hls.isSupported()){
      HLSBUSY = 0;
      try { AU.src = u; } catch(e){}
      playGuarded();
      return;
    }
    try {
      HLSOBJ = new window.Hls({ maxBufferLength: 30 });
      HLSOBJ.loadSource(u);
      HLSOBJ.attachMedia(AU);
      HLSOBJ.on(window.Hls.Events.MANIFEST_PARSED, function(){ HLSBUSY = 0; playGuarded(); });
      HLSOBJ.on(window.Hls.Events.ERROR, function(ev, d){
        if (d && d.fatal){
          HLSBUSY = 0;
          var b = $('#plBadge'); if (b) b.textContent = 'مش شغال';
        }
      });
    } catch(e){ HLSBUSY = 0; }
  });
}
/* بنستخدم نفس العنصر المسخّن بدل ما نطلب الملف تانى — من غير لمس preload */
function armSrc(u, force){
  if (isHls(u)) return armHls(u, force);
  detachHls();
  AU.__hls = '';
  var s = streamUrl(u);
  if (!force && AU.__warm === s) return;
  AU.__warm = s;
  try { AU.preload = 'auto'; } catch(e){}
  AU.src = s;
  if (force){ try { AU.load(); } catch(e){} }
}
function toggleEvRow(row){
  var body = row.querySelector('.evrow-body');
  if (!body) return;
  var ev = evById(row.getAttribute('data-ev'));
  if (ev && ev.url) warmClip(ev.url);
  if (row.classList.contains('open')){
    row.classList.remove('open');
    body.hidden = true;
    return;
  }
  if (!body.innerHTML && ev) body.innerHTML = evBodyHtml(ev);
  body.hidden = false;
  row.classList.add('open');
}
function paintList(host, items, rowFn, chunk){
  if (!host) return;
  NO_PHOTOS = (items.length > 80);
  chunk = chunk || 30;
  var i = 0, token = (host.__pt = (host.__pt || 0) + 1);
  function step(){
    if (host.__pt !== token) return;
    var html = '', end = Math.min(items.length, i + chunk);
    for (; i < end; i++) html += rowFn(items[i]);
    host.insertAdjacentHTML('beforeend', html);
    if (host.__lf) host.__lf();
    if (i < items.length) requestAnimationFrame(step);
  }
  step();
}

/* ---------------- نبذة القارئ (data/bios.json) ---------------- */
var BIOS = null, BIOS_P = null;
function loadBios(){
  if (BIOS_P) return BIOS_P;
  BIOS_P = fetchJson('data/bios.json?v=1').then(function(d){ BIOS = d || {}; return BIOS; })
    .catch(function(){ BIOS = {}; return BIOS; });
  return BIOS_P;
}
/* مطابقة النبذة: بالـ slug الأول، وبعده الاسم. سلاجات ابتهالات الإذاعة
   بتبقى «ibt_» + الاسم من غير مسافات، فبنشيل البادئة والمسافات ونقارن. */
function bioCompact(v){ return pnorm(v || '').replace(/\s+/g, ''); }
/* مطابقة النبذة: بالمفتاح بالظبط، وبعده الاسم بالظبط بعد التنضيف.
   ممنوع أي تخمين: لا تشابه أسماء، ولا مقارنة مفاتيح منضّفة — pnorm بيشيل
   الأرقام من آخر الـ slug فبيحوّل rece46671 و rece93139 الاتنين لـ«rece»،
   وده اللي كان بيلبس نبذة محمد أيوب لابراهيم البرادعي. النبذة تظهر بس لما
   تكون متطابقة مع نفس القارئ، وغير كده مفيش نبذة خالص. */
function bioFor(slug, name){
  if (!BIOS) return null;
  if (slug && BIOS[slug]) return BIOS[slug];
  var bare = String(slug || '').replace(/^ibt_/, '');
  if (bare && BIOS[bare]) return BIOS[bare];
  var nk = bioCompact(name || '');
  if (!nk) return null;
  var hit = null;
  Object.keys(BIOS).forEach(function(k){
    if (hit) return;
    var b = BIOS[k] || {};
    if (bioCompact(b.name || '') === nk) hit = b;
  });
  return hit;
}
/* سطر نبذة قصير يتحط جنب اسم القارئ فى القوايم */
function bioLine(slug, name){
  var b = bioFor(slug, name);
  if (!b) return '';
  var t = String(b.known_for || '').trim();
  if (!t && b.birth_year) t = 'مولود ' + ar(b.birth_year);
  if (!t) return '';
  if (t.length > 70) t = t.slice(0, 68).replace(/[\s،,]+$/, '') + '…';
  return '<div class="meta bioline">' + esc(t) + '</div>';
}
function bioHtml(slug, name){
  var b = bioFor(slug, name);
  if (!b) return '';
  var bits = [];
  if (b.birth_year) bits.push('مولود ' + ar(b.birth_year));
  if (b.birth_place) bits.push(esc(b.birth_place));
  if (b.school) bits.push(esc(b.school));
  if (b.death_year) bits.push('توفى ' + ar(b.death_year));
  var h = '<div class="biocard">';
  h += '<div class="bioh">نبذة</div>';
  if (b.name && pnorm(b.name) !== pnorm(name || '')) h += '<div class="bion">' + esc(b.name) + '</div>';
  if (b.known_for) h += '<div class="biot">' + esc(b.known_for) + '</div>';
  if (bits.length) h += '<div class="biom">' + bits.join(' · ') + '</div>';
  return h + '</div>';
}

/* اسم القارئ من الـslug: بنشيل بادئة off وبندوّر على الاسم في الفهرس أو في
   حقل reciter جوه المقاطع، عشان الشاشة ما تعرضش slug خام زي offمحمودخليلالحصري */
function reciterNameFromSlug(slug, sid){
  var raw = String(slug || '');
  var s = raw.replace(/^off/i, '');
  var idx = secIndex(sid) || [];
  for (var i = 0; i < idx.length; i++){
    if (idx[i].slug === raw || idx[i].slug === s) return idx[i].name || s;
  }
  try {
    for (var k = 0; k < (SEGS || []).length; k++){
      var x = SEGS[k];
      if (String(x.slug || '') === raw && x.reciter) return x.reciter;
    }
  } catch(e){}
  return s || raw;
}
function renderEventsReciter(slug, sid){
  sid = sid || 'events';
  CURSEC = sid;
  var meta = null;
  (secIndex(sid) || []).forEach(function(x){ if (x.slug === slug) meta = x; });
  var name = cleanName(meta ? meta.name : reciterNameFromSlug(slug, sid));
  /* سلاج مش موجود فى فهرس القسم: ممنوع نطبع السلاج نفسه كعنوان */
  if (!meta && (!name || name === String(slug))){
    setTop(secMeta(sid).t, '', true);
    safeView('مفيش قارئ بالاسم ده فى القسم ده.', 'home');
    return;
  }
  setTop(name, secMeta(sid).t, true);
  var st = evReciterState(slug, sid);
  if (!st.page && !st.loading) loadEventPage(slug, 1, sid).then(function(){ render(); });
  if (!BIOS) loadBios().then(function(){ var c = cur(); if (c.v === 'evreciter' && c.slug === slug) render(); });
  var eq = (renderEventsReciter.q || '').trim();
  var mosHead = '';
  if (sid === 'moshaf' || sid === 'moshaf_long'){
    var sn = 0;
    (st.items || []).forEach(function(e){ if (e.n) sn++; });
    if (!sn) sn = (meta && meta.surahs) || 0;
    mosHead = sn ? (ar(sn) + ' سورة' + (sn >= 114 ? ' · مصحف كامل' : ' · ناقص ' + ar(114 - sn) + ' سورة')) : '';
  }
  var segHtml = '';
  if (sid === 'radio'){
    if (!SEGS){ loadSegs().then(function(){ var c0 = cur(); if (c0.v === 'evreciter' && c0.slug === slug) render(); }); }
    else {
      var sgs = segsFor('quran', slug).slice().sort(function(a,b){ var da=String(a.date).split('-').reverse().join(''), db=String(b.date).split('-').reverse().join(''); if (da!==db) return db.localeCompare(da); return (b.start||0)-(a.start||0); });
      if (sgs.length) segHtml = '<div class="hint" style="padding:8px 6px 4px">مقاطع من الإذاعة</div>' + sgs.map(segRow).join('');
    }
  }
  var html = '<div class="rhead rh-pav">' + pavHtml(name, 'pav-big') + '<div class="rh-body"><h2>' + esc(name) + '</h2>' +
    '<div class="sub">' + (mosHead || secMeta(sid).t) + '</div></div>' +
    favBtn('rec:' + sid + ':' + slug, {kind:'rec', name:(meta ? meta.name : name), slug:slug, sid:sid, secName:secMeta(sid).t}) +
    followBtn(sid, slug, meta ? meta.name : name, secMeta(sid).t) + '</div>' + bioHtml(slug, meta ? meta.name : name) + segHtml;
  if (!st.items.length){
    /* صفحة رجعت فاضية من غير خطأ = القسم فاضى فعلًا، مش تحميل شغال */
    var emptyMsg = st.error ? esc(st.error) : (st.page ? 'مفيش مقاطع فى القسم ده لسه' : 'بيحمّل…');
    html += '<div class="empty" style="padding:30px 16px"><span class="big">&#9834;</span>' + emptyMsg + '</div>';
  } else {
    html += '<div class="search"><input id="q3" placeholder="دوّر فى مقاطعه…" value="' + esc(eq) + '"><span class="mag">&#9906;</span></div>';
    var shown = eq ? st.items.filter(function(e){ return (e.title || '').indexOf(eq) > -1 || (e.surah || '').indexOf(eq) > -1; }) : st.items;
    html += '<div class="sec-title" id="lfCount_evList" data-total="' + (st.total ? ar(st.total) : '') + '">' + ar(shown.length) + (st.total ? ' من ' + ar(st.total) : '') + ' مقطع</div>';
    var tcount = {}, tseen = {};
    shown.forEach(function(e){ var k = evTitle(e); tcount[k] = (tcount[k] || 0) + 1; });
    shown.forEach(function(e){ var k = evTitle(e); if (tcount[k] > 1){ tseen[k] = (tseen[k] || 0) + 1; e.__dup = tseen[k]; } else { e.__dup = 0; } });
    if (eq && !shown.length) html += '<div class="empty" style="padding:18px 12px">مفيش نتايج</div>';
    html += '<div class="evlist" id="evList"></div>';
    if (!st.done){
      html += '<button class="btn primary" id="moreBtn" style="margin:14px 0">' + (st.loading ? 'بيحمّل…' : 'حمّل المزيد') + '</button>';
    } else {
      html += '<div class="small" style="text-align:center;margin:14px 0">خلصت التسجيلات المتاحة</div>';
    }
  }
  if ((sid === 'moshaf' || sid === 'moshaf_long') && typeof shown !== 'undefined'){
    shown.sort(function(a, b){ return (a.n || 999) - (b.n || 999); });
  }
  view.innerHTML = html;
  if (segHtml) wireSegs(view);
  var evHost = document.getElementById('evList');
  if (evHost) paintList(evHost, (typeof shown !== 'undefined' ? shown : st.items), evRow, 30);
  var q3 = $('#q3');
  if (q3 && evHost) liveFilter(q3, evHost, '.evrow');
  var mb = $('#moreBtn');
  if (mb) mb.addEventListener('click', function(){
    var s2 = evReciterState(slug, sid);
    if (s2.loading) return;
    loadEventPage(slug, s2.page + 1, sid).then(function(){ render(); });
  });
}

function secMeta(sid){
  if (sid === 'moshaf') return { t:'المصحف الكامل', d:'مصاحف كاملة — مرتل · مجود · قراءات' };
  if (sid === 'short') return { t:'مقاطع قصيرة', d:'آيات فردية ومقاطع قصيرة من الحفلات والإذاعة — المصاحف الكاملة بتفضل كاملة' };
  if (sid === 'radio') return { t:'تسجيلات إذاعة القرآن الكريم', d:'كل اللى اتسجل فى الإذاعة' };
  if (sid === 'events') return { t:'الحفلات والنوادر', d:'حفلات ونوادر وتسجيلات نادرة' };
  if (sid === 'ruqyah') return { t:'الرقية الشرعية', d:'رقية بالقرآن والأدعية النبوية' };
  if (sid === 'ibtihalat') return { t:'الابتهالات', d:'ابتهالات المنشدين والمبتهلين' };
  return { t:'', d:'' };
}
function renderSection(sid){
  var meta = secMeta(sid);
  /* قسم مش معروف (اتشال أو اتغيّر اسمه) — نرجع للرئيسية بدل صفحة فاضية */
  if (!meta.t && sid !== 'moshaf_long'){ back(); return; }
  setTop(meta.t, meta.d, true);
  if (sid === 'events' || sid === 'radio' || sid === 'ruqyah' || sid === 'ibtihalat' || sid === 'short') return renderEventsSection(sid);
  var q = (renderSection.q || '').trim();
  var rowsAll = (sid === 'moshaf' ? moshafRows() : []);
  if (!renderSection.gf) renderSection.gf = {};
  var gfm = renderSection.gf[sid] || '';
  var presM = genCounts(rowsAll, function(r){ return r.name; });
  if (gfm && !presM[gfm]) gfm = '';
  var rows = gfm ? rowsAll.filter(function(r){ return genOf(r.name) === gfm; }) : rowsAll;
  var html = '<div class="search"><input id="q" placeholder="دوّر على قارئ…" value="' + esc(q) + '"><span class="mag">&#9906;</span></div>';
  html += clearQChip(q);
  if (!rows.length){
    html += '<div class="empty" style="padding:26px 16px"><span class="big">&#9834;</span>' +
      (q ? 'مفيش قارئ بالاسم ده' : 'بنجهّز تسجيلات القسم ده.<br><span style="font-size:.85em">هتظهر هنا أول ما توصل.</span>') + '</div>';
    view.innerHTML = html;
  } else {
    html += genChips(presM, gfm, 'gen');
    html += '<div class="hint" style="padding:2px 4px 8px;display:flex;align-items:center;gap:8px">' +
      '<span id="secCount">' + ar(rows.length) + ' قارئ</span></div>';
    html += '<div class="list" id="secList"></div>';
    view.innerHTML = html;
    var host = document.getElementById('secList');
    if (host) paintList(host, rows.slice().sort(byName), moshafRow, 20);
  }

  var qi = $('#q');
  if (sid === 'moshaf' && !q){
    /* تسجيلات قسم المصحف الكامل بتيجى من فهرسين — بنعيد الرسم لما يوصلوا */
    ['moshaf','moshaf_long'].forEach(function(sd){
      var s2 = secState(sd);
      if (!s2.index.length && !s2.tried && isOnline()){
        s2.tried = 1;
        loadEventsIndex(sd).then(function(){ var c = cur(); if (c.v === 'section' && c.sid === sid) render(); });
      }
    });
  }
  wireReciterFilter(qi, document.getElementById('secCount'), 'قارئ');
}
/* قايمة واحدة لقراء المصحف الكامل: فهرس المصحف + تسجيلات قسم المصحف، بلا تكرار.
   القارئ اللى موجود فى الاتنين بيبقى صف واحد، والتسجيل الكامل بيبان شعار على صفه. */
function moshafRows(){
  var out = [], by = {};
  IDX.reciters.forEach(function(r){
    if (!r.moshafs || !r.moshafs.length) return;
    var full = r.moshafs.filter(function(m){ return m.count >= 114; });
    if (!full.length) return;
    var mb = 0; full.forEach(function(m){ mb += (m.mb || 0); });
    var e = { key: pnorm(r.name), name: r.name, rid: r.id, slug: '', sid: '',
              moshafs: full.length, mb: mb, surahs: 114, full: true, extra: null };
    if (!by[e.key]){ by[e.key] = e; out.push(e); }
  });
  ['moshaf','moshaf_long'].forEach(function(sd){
    (secState(sd).index || []).forEach(function(x){
      var k = pnorm(x.name);
      var sur = x.surahs || 0;
      var e = by[k];
      if (!e){
        /* نفس القارئ باسم أطول/أقصر: آخر اسم (العيلة) واحد وكل كلمة فى الأقصر
           موجودة فى الأطول — زى «إبراهيم الجرمي» و«إبراهيم محمد الجرمي» */
        for (var i = 0; i < out.length; i++){
          if (out[i].rid && samePersonName(out[i].name, x.name)){ e = out[i]; break; }
        }
      }
      if (e){
        if (sur >= 114) e.full = true;
        if (!e.extra) e.extra = { slug: x.slug, sid: sd, surahs: sur, count: x.count || 0 };
      } else {
        e = { key: k, name: x.name, rid: 0, slug: x.slug, sid: sd,
              moshafs: 0, mb: 0, surahs: sur, full: sur >= 114, extra: null };
        by[k] = e; out.push(e);
      }
    });
  });
  return out;
}
function nameWords(n){ return pnorm(n).split(' ').filter(Boolean); }
function samePersonName(a, b){
  var A = nameWords(a), B = nameWords(b);
  if (!A.length || !B.length) return false;
  var s = A.length <= B.length ? A : B, l = A.length <= B.length ? B : A;
  if (s.length >= 2 && s.every(function(w, i){ return l[i] === w; })) return true; /* الاسم الأقصر بداية الأطول */
  if (A[A.length - 1] !== B[B.length - 1]) return false;      /* اسم العيلة لازم يطابق */
  return s.every(function(w){ return l.indexOf(w) > -1; });
}
function moshafRow(e){
  var bits = [];
  if (e.moshafs) bits.push(ar(e.moshafs) + ' مصحف · ' + fmtMB(e.mb));
  if (e.slug) bits.push(ar(e.surahs || 0) + ' سورة');
  var open = e.rid
    ? ' data-go="reciter" data-rid="' + e.rid + '"'
    : ' data-go="evreciter" data-slug="' + esc(e.slug) + '" data-sid="' + esc(e.sid) + '"';
  return '<div class="row"' + open + '>' +
    pavHtml(e.name, 'pav-row') +
    '<div class="body"><div class="nm">' + esc(cleanName(e.name)) +
      (e.full ? '<span class="badge">مصحف كامل</span>' : '') + '</div>' +
    '<div class="meta">' + bits.join(' · ') + '</div></div>' +
    (e.rid && e.extra
      ? '<button class="icobtn" data-go="evreciter" data-slug="' + esc(e.extra.slug) + '" data-sid="' + esc(e.extra.sid) +
        '" aria-label="تسجيل المصحف التانى" title="تسجيل المصحف التانى">&#9834;</button>'
      : '') +
    favBtn('rec:moshaf:' + (e.rid || e.slug), {kind:'rec', name:e.name, slug:e.slug || '', sid:'moshaf', secName:'المصحف الكامل'}) +
    '<div class="chev">&#8249;</div></div>';
}
/* بلوك إضافى جوه المصحف الكامل (مصاحف جديدة أو آيات) */
function paintExtra(sid, title){
  var host = document.getElementById(sid === 'moshaf_long' ? 'extraLong' : 'extraMoshaf');
  if (!host) return;
  var st = secState(sid);
  var draw = function(){
    var list = (st.index || []).slice().sort(byName);
    if (!list.length){ host.innerHTML = ''; return; }
    var isMos = (sid === 'moshaf' || sid === 'moshaf_long');
    var total = 0, full = 0;
    list.forEach(function(x){ total += (x.count || 0); if ((x.surahs || 0) >= 114) full++; });
    var h = '<div class="sec-title" style="margin-top:14px">' + esc(title) + '</div>' +
      '<div class="hint" style="display:flex;align-items:center;gap:8px;padding:0 4px 8px">' +
      '<span>' + ar(list.length) + ' قارئ' + (isMos ? ' · ' + ar(full) + ' مصحف كامل' : ' · ' + ar(total) + ' مقطع') + '</span>' +
      '</div>';
    h += '<div class="list">';
    list.forEach(function(x){
      h += '<div class="row" data-go="evreciter" data-slug="' + esc(x.slug) + '" data-sid="' + sid + '">' +
        pavHtml(x.name, 'pav-row') +
        '<div class="body"><div class="nm">' + esc(cleanName(x.name)) + '</div>' +
        '<div class="meta">' + (isMos ? ar(x.surahs || x.count || 0) + ' سورة' + ((x.surahs || 0) >= 114 ? ' · مصحف كامل' : '')
                                  : ar(x.count || 0) + ' مقطع') + '</div></div>' +
        favBtn('rec:' + sid + ':' + x.slug, {kind:'rec', name:x.name, slug:x.slug, sid:sid, secName:secMeta(sid).t}) +
        '<div class="chev">&#8249;</div></div>';
    });
    h += '</div>';
    host.innerHTML = h;
  };
  if (!st.index.length && isOnline()){
    host.innerHTML = '<div class="hint" style="padding:10px 4px">بيحمّل…</div>';
    loadEventsIndex(sid).then(draw).catch(function(){ host.innerHTML = ''; });
  } else draw();
}

/* ---------------- تفاصيل ساعة من الأرشيف ---------------- */
/* كل ساعة مسجّلة ليها مقاطع فى segments.json (اسم البرنامج، من/إلى، وبداية ونهاية
   بالثانية جوه ملف الساعة). الضغط على الساعة بيعرض اللى اتذاع فيها بالترتيب. */
function hourTo24(h){
  var m = String(h || '').match(/(\d{1,2}):(\d{2})/);
  if (!m) return 0;
  var hh = parseInt(m[1], 10);
  if (/PM/i.test(h) && hh < 12) hh += 12;
  if (!/PM/i.test(h) && hh === 12) hh = 0;
  return hh;
}
/* التواريخ بتيجي بصيغتين (2026-12-23 و23-12-2026) والساعات مرة بـ.mp3 ومرة من غيره —
   بنوحّد الاتنين قبل أي مقارنة، وإلا الساعة تفضل فاضية */
function sameHour(a, b){
  if (String(a) === String(b)) return true;
  var x = parseClock(String(a || '').replace(/\.mp3$/i, '')), y = parseClock(String(b || '').replace(/\.mp3$/i, ''));
  return !!(x && y && x.h === y.h && x.m === y.m);
}
function sameDate(a, b){
  var x = isoFromAnyDate(a), y = isoFromAnyDate(b);
  return !!(x && y && x === y);
}
function hourSegments(date, hour, url){
  var out = (SEGS || []).filter(function(x){
    if (isMoshafSeg(x)) return false;
    if (url && x.url === url) return true;
    return !!(date && hour && sameDate(x.date, date) && sameHour(x.hour, hour));
  });
  out.sort(function(a, b){ return (a.start || 0) - (b.start || 0); });
  return out;
}
function renderArchour(p){
  var title = p.name || (p.hour ? ('تسجيل الساعة ' + arClock(hourTo24(p.hour)) + ' ' + arDayPart(hourTo24(p.hour))) : 'تسجيل من الأرشيف');
  var hourAr = p.hour ? ('الساعة ' + arClock(hourTo24(p.hour)) + ' ' + arDayPart(hourTo24(p.hour))) : '';
  setTop(title, [arDM(p.date), hourAr].filter(Boolean).join(' · '), true);
  view.innerHTML = '<div class="empty" style="padding:26px 16px"><span class="spin"></span>بجيب تفاصيل الساعة…</div>';
  var st = secState('radio');
  var hoursP = fetchJson(st.base + '/hours.json').catch(function(){ return null; });
  var segsP = loadSegs().catch(function(){ return []; });
  Promise.all([hoursP, segsP]).then(function(res){
    var c = cur(); if (c.v !== 'archour') return;
    var hours = (res[0] && res[0].items) || [];
    var item = null;
    for (var i = 0; i < hours.length; i++){
      if (p.url && hours[i].url === p.url){ item = hours[i]; break; }
      if (!item && p.date && p.hour && sameDate(hours[i].date, p.date) && sameHour(hours[i].hour, p.hour)) item = hours[i];
    }
    /* البرامج بتيجى جوه الساعة نفسها (item.programs). لو مش موجودة بنجرّب
       المقاطع القديمة، ولو الاتنين مش موجودين بنقول «غير محدد» بصراحة. */
    var progs = (item && item.programs) || [];
    /* المقاطع المقصوصة الأول: عليها اسم القارئ/المبتهل واسم السورة وتاريخ البث */
    var cutSegs = hourSegments(p.date, p.hour, p.url);
    var rowsData = cutSegs.map(function(x){
      var who = cleanName(x.reciter || '');
      var sub = [arTimeRange(x.from, x.to), who].filter(Boolean).join(' · ');
      return { id: x.id, title: segTitle(x), from: x.from || '', to: x.to || '',
               start: x.start || 0, end: x.end || 0, desc: '', url: x.url || p.url,
               date: x.date || p.date, sub: sub };
    });
    if (rowsData.length) progs = [];
    var rowsData2 = progs.map(function(x, k){
      return { id: 'hp_' + (item && item.id ? item.id : p.date + '_' + p.hour) + '_' + k,
               title: x.title || x.prog || 'غير محدد',
               from: x.from || '', to: x.to || '',
               start: (x.start_sec !== undefined ? x.start_sec : x.start) || 0,
               end: (x.end_sec !== undefined ? x.end_sec : x.end) || 0,
               desc: x.description || '',
               url: (item && item.url) || p.url,
               date: (item && item.date) || p.date };
    });
    if (!rowsData.length) rowsData = rowsData2;
    var dur = (item && item.duration_sec) || 0;
    var sizeMb = (item && item.size_mb) || p.size || '';
    var html = '<div class="card" style="padding:12px 14px">' +
      '<div class="line" style="display:block;border:0;padding:0"><div class="lbl">' + esc(title) + '</div>' +
      '<div class="hint" style="margin-top:4px">' +
        [esc(arDM((item && item.date) || p.date)), hourAr,
         dur ? fmtDur(dur) : '', sizeMb ? esc(arD(String(sizeMb))) + ' ميجا' : ''].filter(Boolean).join(' · ') + '</div></div>' +
      '<div class="fphome" style="margin-top:10px">' +
      '<button class="btn primary" data-arcplay="1"><span class="ic">&#9654;</span> شغّل الساعة</button>' +
      (rowsData.length ? '<button class="btn ghost" data-arcall="1">شغّل من أول برنامج</button>' : '') +
      '</div></div>';
    if (!rowsData.length){
      html += '<div class="sec-title">اللى اتذاع فيها — غير محدد</div>' +
        '<div class="empty" style="padding:22px 16px"><span class="big">&#9834;</span>' +
        'الساعة متسجلة، بس مفيش جدول برامج ليها.</div>';
    } else {
      html += '<div class="sec-title">اللى اتذاع فيها — ' + ar(rowsData.length) + '</div><div class="list" id="hourList">';
      rowsData.forEach(function(x){
        html += '<div class="row" data-hseg="' + esc(x.id) + '">' +
          '<span class="lplay">&#9654;</span><div class="body" style="flex:1">' +
          '<div class="nm">' + esc(x.title) + '</div>' +
          '<div class="meta">' + esc(x.sub || arTimeRange(x.from, x.to)) + '</div>' +
          dateLine(x.date || (cur() && cur().date) || '') +
          (x.desc ? '<div class="meta" style="opacity:.8">' + esc(x.desc) + '</div>' : '') +
          '</div></div>';
      });
      html += '</div>';
    }
    html += '<div style="height:104px"></div>';
    view.innerHTML = html;
    var byId = {};
    rowsData.forEach(function(x){ byId[x.id] = x; });
    Array.prototype.forEach.call(view.querySelectorAll('[data-hseg]'), function(el){
      el.addEventListener('click', function(){
        var it = byId[el.getAttribute('data-hseg')];
        if (!it) return;
        playSegment({ id: it.id, url: it.url, start: it.start, end: it.end, from: it.from, to: it.to,
                      date: it.date, title: it.title });
      });
    });
    Array.prototype.forEach.call(view.querySelectorAll('[data-arcplay]'), function(b){
      b.addEventListener('click', function(){
        playFull('arc:' + p.url, p.url, p.name || title, 'أرشيف الإذاعة');
      });
    });
    Array.prototype.forEach.call(view.querySelectorAll('[data-arcall]'), function(b){
      b.addEventListener('click', function(){
        var it = rowsData[0];
        if (it) playSegment({ id: it.id, url: it.url, start: it.start, end: it.end, from: it.from, to: it.to, date: it.date, title: it.title });
      });
    });
  });
}

/* ---------------- الترتيب الأبجدي العربي ---------------- */
/* مفتاح واحد لكل الترتيب في التطبيق: بيشيل التشكيل والتطويل، ويوحّد الهمزات
   (أ إ آ ← ا) والألف المقصورة (ى ← ي) والتاء المربوطة (ة ← ه) والهمزة على الواو/الياء،
   ويشيل «الشيخ/القارئ» والمسافات وأل التعريف في أول الاسم.
   يعني «عبد الباسط» و«عبدالرحمن» يترتبوا كأنهم كلمة واحدة. */
function arKey(str){
  var t = String(str === null || str === undefined ? '' : str);
  t = t.replace(/[\u064B-\u0652\u0640\u0670]/g, '');
  t = t.replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي');
  t = t.replace(/[٠-٩]/g, function(d){ return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); });
  try { t = t.replace(HONOR, ''); } catch(e){}
  t = t.replace(/\s+/g, '').replace(/^ال/, '');
  return t.toLowerCase();
}
function arCmp(a, b){
  var ka = arKey(a), kb = arKey(b);
  if (ka === kb) return 0;
  return ka < kb ? -1 : 1;
}
function byName(a, b){ return arCmp(a && a.name, b && b.name); }

/* ---------------- أيقونات (الواجهة أيقونات بدل أزرار نصية) ---------------- */
var ICO = {
  spark: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linejoin="round"><path d="M12 3.2l1.7 4.4 4.4 1.7-4.4 1.7L12 15.4l-1.7-4.4L5.9 9.3l4.4-1.7z"/><path d="M18.2 15.6l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/></svg>',
  mic: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><rect x="9" y="2.8" width="6" height="11" rx="3"/><path d="M5.4 11.2a6.6 6.6 0 0 0 13.2 0"/><path d="M12 17.8V21"/></svg>',
  fp: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M12 3.4c-2.3 0-4.3 1.3-5.4 3.1"/><path d="M5.1 9.6A7.2 7.2 0 0 0 4.9 12c0 2.1-.4 4-1 5.4"/><path d="M8.9 8.7A3.5 3.5 0 0 1 15.5 12c0 3-.6 5.8-1.7 8"/><path d="M8.2 12c0 3.3-.7 6.1-1.7 8.2"/><path d="M11.9 11.4a1 1 0 0 1 1 1c0 3.1-.7 5.9-1.8 8.1"/><path d="M18.6 9.8A7.2 7.2 0 0 1 19 12c0 2.1.3 4 .8 5.4"/></svg>',
  upload: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4"/><path d="M7.5 8.5L12 4l4.5 4.5"/><path d="M4.5 15v3.5A1.5 1.5 0 0 0 6 20h12a1.5 1.5 0 0 0 1.5-1.5V15"/></svg>',
  rec: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.6"><circle cx="12" cy="12" r="6.4"/><circle cx="12" cy="12" r="2.4" fill="currentColor" stroke="none"/></svg>',
  again: '<svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M20 12a8 8 0 1 1-2.6-5.9"/><path d="M20 4v4.4h-4.4"/></svg>',
  link: '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M10.5 13.5a3.5 3.5 0 0 0 5 0l2.6-2.6a3.5 3.5 0 0 0-5-5l-1.2 1.2"/><path d="M13.5 10.5a3.5 3.5 0 0 0-5 0l-2.6 2.6a3.5 3.5 0 0 0 5 5l1.2-1.2"/></svg>'
};
/* ---------------- مين القارئ؟ (بصمة صوت) ---------------- */
/* الموديل ٢٧.٦ ميجا مبيتحمّلش غير لما المستخدم يضغط ويختار مقطع — أول مرة بس،
   والمتصفح بيكاشّه بعد كده. بنحمّله بنفسنا عشان نعرض نسبة تحميل حقيقية
   بدل شاشة واقفة على نت بطيء. */
var SPK_ST = { promise:null, ready:false, busy:false, pct:0, got:0, total:0, err:'' };
function spkInit(onProgress){
  if (window.SPK && SPK.ready){ SPK_ST.ready = true; return Promise.resolve(true); }
  if (!window.SPK) return Promise.reject(new Error('no-spk'));
  if (SPK_ST.promise) return SPK_ST.promise;
  SPK_ST.err = '';
  var modelUrl = 'campplus.onnx';
  var getModel = function(){
    if (!window.fetch || !window.ReadableStream) return Promise.resolve(null);
    return fetch(modelUrl).then(function(r){
      if (!r.ok || !r.body || !r.body.getReader) return null;
      var total = parseInt(r.headers.get('content-length') || '0', 10) || 0;
      SPK_ST.total = total;
      var chunks = [], got = 0, reader = r.body.getReader();
      return (function pump(){
        return reader.read().then(function(x){
          if (x.done){
            var blob = new Blob(chunks, { type: 'application/octet-stream' });
            return URL.createObjectURL(blob);
          }
          chunks.push(x.value); got += x.value.length;
          SPK_ST.got = got;
          SPK_ST.pct = total ? Math.min(99, Math.round(got * 100 / total)) : 0;
          if (onProgress) onProgress(SPK_ST);
          return pump();
        });
      })();
    }).catch(function(){ return null; });
  };
  SPK_ST.promise = getModel().then(function(url){
    var opts = url ? { modelUrl: url } : null;
    return SPK.init(opts);
  }).then(function(){
    SPK_ST.ready = true; SPK_ST.pct = 100;
    return true;
  }).catch(function(e){
    SPK_ST.promise = null;
    SPK_ST.err = (e && e.message) || 'fail';
    throw e;
  });
  return SPK_ST.promise;
}
function spkProgressText(st){
  if (!st.total) return 'بنجهّز الموديل… (٢٧٫٦ ميجا، مرة واحدة بس)';
  var mb = ar((st.got / 1048576).toFixed(1)).replace('.', '٫');
  return 'بنحمّل الموديل… ' + ar(st.pct) + '٪ · ' + mb + ' من ٢٧٫٦ ميجا';
}
/* لينك النسخة الكاملة: نسبى على نفس الدومين اللى التطبيق شغال عليه (مش دومين ثابت) */
function whoLink(hash){
  try {
    var base = location.pathname.replace(/[^\/]*$/, '');   /* مجلد التطبيق */
    return location.host + base + hash;
  } catch(e){ return hash; }
}
/* اسم القارئ من نتيجة البصمة → مدخل مكتبة (صفحة قارئ أو صفحة مقاطع) */
/* كام مقطع متحمّل فعلاً على الجهاز للقارئ ده */
function downloadedClipsOf(hit){
  var n = 0;
  try {
    Object.keys(DL || {}).forEach(function(k){
      if (hit && hit.rid && String(k).indexOf(hit.rid + '_') === 0) n++;
      else if (hit && hit.slug && String(k).indexOf('rec:' + (hit.sid || 'radio') + ':' + hit.slug) === 0) n++;
    });
  } catch(e){}
  return n;
}
/* ===== مطابقة المقطع مع اللي محمّل على الجهاز: فهرس بصمات لكل مقطع =====
   الفكرة: بنقسّم كل مقطع محمّل لمدّات ١٠ ثوانى كل ثانيتين، وبنحسب بصمة صوت لكل نافذة،
   فبنعرف المقطع الرفيع ده جوه أنهى دقيقة بالظبط في المقطع الكامل. */
var M_WIN = 10, M_HOP = 2, M_MIN = 0.60, M_NEAR = 0.45;
var MIDX = {};                       /* كاش في الذاكرة للفهارس */
function mIdxKey(key){ return 'spkidx:' + key; }
function mXhrBuf(u){
  return new Promise(function(res){
    try {
      var x = new XMLHttpRequest();
      x.open('GET', u, true); x.responseType = 'arraybuffer';
      x.onload = function(){ res((x.status === 200 || x.status === 0) ? x.response : null); };
      x.onerror = function(){ res(null); };
      setTimeout(function(){ try { x.abort(); } catch(e){} res(null); }, 20000);
      x.send();
    } catch(e){ res(null); }
  });
}
function mClipBuf(key){
  return new Promise(function(res){
    function done(v){ res(v || null); }
    var tries = [];
    /* ١) من طبقة الأندرويد لو فيه دالة تقرا الملف مباشرة */
    try {
      if (IS_APP && window.App && window.App.readBase64){
        var b64 = window.App.readBase64(key);
        if (b64){ var bin = atob(b64), u8 = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i); done(u8.buffer); return; }
      }
    } catch(e){}
    /* ٢) رابط الملف المحلى (أندرويد) أو الـblob (ويب) */
    try {
      if (IS_APP && window.App && window.App.localUrl){
        var u = window.App.localUrl(key);
        if (u) tries.push(u);
      }
    } catch(e){}
    if (WEBURL[key]) tries.push(WEBURL[key]);
    var k = 0;
    function next(){
      if (k >= tries.length){ fromDb(); return; }
      var u = tries[k++];
      fetch(u).then(function(r){ return r.ok ? r.arrayBuffer() : null; }).then(function(b){ if (b && b.byteLength) done(b); else next(); }, function(){ mXhrBuf(u).then(function(b){ if (b && b.byteLength) done(b); else next(); }); });
    }
    function fromDb(){
      DB.get(key).then(function(b){ if (!b){ done(null); return; } b.arrayBuffer().then(done, function(){ done(null); }); }, function(){ done(null); });
    }
    next();
  });
}
function mCos(a, b){ var s = 0, i, n = Math.min(a.length, b.length); for (i = 0; i < n; i++) s += a[i] * b[i]; return s; }
function mQ8(v){ var o = new Int8Array(v.length), i, x; for (i = 0; i < v.length; i++){ x = Math.round(v[i] * 127); o[i] = x > 127 ? 127 : (x < -127 ? -127 : x); } return o; }
function mDq8(q){ var o = new Float32Array(q.length), i; for (i = 0; i < q.length; i++) o[i] = q[i] / 127; return o; }
function mFmt(sec){ sec = Math.max(0, Math.round(+sec || 0)); var m = Math.floor(sec / 60), s = sec % 60; return ar(m) + ':' + (s < 10 ? '٠' + ar(s) : ar(s)); }
function clipIndex(key, onProg){
  if (MIDX[key]) return Promise.resolve(MIDX[key]);
  return DB.get(mIdxKey(key)).then(function(hit){
    if (hit && hit.v === 1 && hit.win === M_WIN && hit.hop === M_HOP && hit.q && hit.q.length){ MIDX[key] = hit; return hit; }
    return mClipBuf(key).then(function(buf){
      if (!buf) return null;
      return SPK.decodeToMono16k(buf).then(function(pcm){
        var win = M_WIN * 16000, hop = M_HOP * 16000;
        var n = Math.max(0, Math.floor((pcm.length - win) / hop) + 1);
        var ts = [], vecs = [], i = 0, dim = 0;
        function step(){
          if (i >= n){
            var flat = new Int8Array(vecs.length * dim), k = 0, j, q;
            for (j = 0; j < vecs.length; j++){ q = vecs[j]; for (k = 0; k < dim; k++) flat[j * dim + k] = q[k]; }
            var idx = { v: 1, win: M_WIN, hop: M_HOP, t: ts, q: flat, dim: dim, n: vecs.length, at: Date.now() };
            MIDX[key] = idx;
            try { DB.put(mIdxKey(key), idx); } catch(e){}
            return idx;
          }
          var seg = pcm.subarray(i * hop, i * hop + win);
          return SPK.embed(seg).then(function(v){
            if (!dim) dim = v.length;
            ts.push(i * M_HOP); vecs.push(mQ8(v)); i++;
            if (onProg && (i % 8 === 0)) { try { onProg(i, n); } catch(e){} }
            return step();
          }, function(){ i++; return step(); });
        }
        return step();
      });
    });
  }).catch(function(){ return null; });
}
function clipWindows(idx, i){
  var d = idx.dim, q = idx.q, o = new Float32Array(d), k;
  for (k = 0; k < d; k++) o[k] = q[i * d + k] / 127;
  return o;
}
/* بيدوّر بصمة المقطع المرفوع جوه كل مقطع محمّل، ويرجّع أفضل مكان لكل واحد */
function whoMatchLocal(pcm, onProg){
  var keys = Object.keys(DL || {}).filter(function(k){ return DL[k]; });
  var info = { clips: keys.length, indexed: 0, best: 0, why: '' };
  if (!keys.length){ info.why = 'no-clips'; var e0 = []; e0.info = info; return Promise.resolve(e0); }
  return SPK.embed(pcm).then(function(v){
    var out = [];
    return keys.reduce(function(chain, k){
      return chain.then(function(){
        return clipIndex(k, function(i, n){ if (onProg) onProg(k, i, n); }).then(function(idx){
          if (!idx || !idx.n) return;
          info.indexed++;
          var best = -2, bi = -1, i, s;
          for (i = 0; i < idx.n; i++){ s = mCos(clipWindows(idx, i), v); if (s > best){ best = s; bi = i; } }
          if (best > info.best) info.best = +best.toFixed(3);
          if (bi >= 0 && best >= M_NEAR) out.push({ key: k, at: idx.t[bi] || 0, score: +best.toFixed(3), hit: best >= M_MIN });
        }).catch(function(){ info.why = 'read-fail'; });
      });
    }, Promise.resolve()).then(function(){
      out.sort(function(a, b){ return b.score - a.score; });
      out.info = info;
      return out;
    });
  }).catch(function(){ info.why = 'embed-fail'; var e1 = []; e1.info = info; return e1; });
}
/* فتح المقطع من نتيجة «موجود على جهازك»: نروح صفحة القارئ، نعلّم السطر، والمشغّل يفتح واقف على الثانية */
function openHitSegment(rid, mid, n, t, key){
  var row = document.querySelector('.row[data-rid="' + rid + '"][data-n="' + n + '"]');
  if (row){
    row.classList.add('hitseg');
    row.setAttribute('data-hitseg', '1');
    var meta = row.querySelector('.meta');
    if (meta && meta.textContent.indexOf('الدقيقة') < 0) meta.textContent = 'الدقيقة ' + mFmt(t) + ' · ' + meta.textContent;
    try { row.scrollIntoView({ block: 'center' }); } catch(e){}
  }
  playLocalPaused(rid, mid, n, t, key);
}
function playLocalPaused(rid, mid, n, t, key){
  key = key || keyOf(rid, mid, n);
  if (typeof playLocal === 'function') playLocal(rid, mid, n);
  function seek(){
    try { AU.currentTime = t; } catch(e){}
    try { AU.pause(); } catch(e){}
    try { $('#plPlay').innerHTML = '&#9654;'; } catch(e){}
    try { $('#plBadge').textContent = 'واقف عند ' + mFmt(t); } catch(e){}
  }
  if (AU.readyState >= 1) setTimeout(seek, 150);
  else {
    var once = function(){ AU.removeEventListener('loadedmetadata', once); setTimeout(seek, 250); };
    AU.addEventListener('loadedmetadata', once);
    setTimeout(seek, 1500);
  }
}
function playLocalAt(key, at){
  var p = String(key).split('_');
  var rid = parseInt(p[0], 10), mid = parseInt(p[1], 10), n = parseInt(p[2], 10);
  if (!rid || !n) return;
  var t = Math.max(0, +at || 0);
  HIT = { rid: rid, mid: mid, n: n, at: t, key: key };
  try { go('reciter', { rid: rid }); } catch(e){}
  var tries = 0;
  (function waitRow(){
    tries++;
    var row = document.querySelector('.row[data-rid="' + rid + '"][data-n="' + n + '"]');
    if (row || tries > 25){ openHitSegment(rid, mid, n, t, key); return; }
    setTimeout(waitRow, 160);
  })();
}
var HIT = null;
/* ===== بصمة الصوت: تقول المقطع نفسه والدقيقة، مش القارئ بس ===== */
function playUrlPaused(url, title, sub, t){
  if (!url) return;
  PLAY = { key: '', mode: 'fp', cap: 0, start: 0, skipped: true, retried: false, label: '' };
  try { $('#plSeek').classList.remove('noseek'); } catch(e){}
  armSrc(url);
  showPlayer(title || '', sub || '', 'واقف عند ' + mFmt(t));
  /* الإزاحة بتتحط لما الملف يبقى جاهز فعلاً — قبل كده المتصفح بيرميها */
  var tries = 0;
  function seek(){
    tries++;
    var landed = false;
    try {
      if (AU.readyState >= 1){ AU.currentTime = t; landed = Math.abs(AU.currentTime - t) < 2; }
    } catch(e){}
    try { AU.pause(); } catch(e){}
    try { $('#plPlay').innerHTML = '&#9654;'; } catch(e){}
    try { $('#plBadge').textContent = (landed ? 'واقف عند ' : 'بنوصّل لـ ') + mFmt(t); } catch(e){}
    if (landed){
      /* المشغّل واقف، فمفيش timeupdate — لازم نحدّث الوقت والمؤشر بإيدينا */
      try { $('#plCur').textContent = fmtDur(AU.currentTime); } catch(e){}
      try { if (isFinite(AU.duration) && AU.duration > 0) $('#plDur').textContent = fmtDur(AU.duration); } catch(e){}
      try { var sk = $('#plSeek'); if (sk && isFinite(AU.duration) && AU.duration > 0) sk.value = Math.round(1000 * AU.currentTime / AU.duration); } catch(e){}
    }
    if (!landed && tries < 30) setTimeout(seek, 300);
  }
  setTimeout(seek, 150);
}
function fpPickPack(name){
  var packs = (FPS.idx || []).filter(function(x){ return x.reciter === name; });
  if (!packs.length) return null;
  packs.sort(function(a, b){
    var sa = a.section === 'moshaf' ? 0 : 1, sb = b.section === 'moshaf' ? 0 : 1;
    if (sa !== sb) return sa - sb;
    return (b.count || 0) - (a.count || 0);
  });
  return packs[0];
}
/* تنزيل باك البصمة بهدوء (من غير ما نعيد رسم الشاشة اللى واقف عليها المستخدم) */
function fpFetchPackQuiet(entry){
  return fetch(FPBASE + '/' + entry.file).then(function(r){
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.arrayBuffer();
  }).then(function(buf){
    return DB.put(fpPackKey(entry.file), buf).then(function(){ FPS.packs[entry.file] = 1; return buf.byteLength; });
  });
}
function fpWhoMatch(r, file){
  if (!r || !r.known) return Promise.resolve(r);
  function afterSearch(res){
    if (!res || !res.ok){ r.fpState = 'no-match'; r.fpVotes = (res && res.votes) || 0; return r; }
    var info = fpSongInfo(res.key);
    return fpSongMeta(info.file, info.song).then(function(m){
      var fr = parseInt(String(res.key).split('#')[2], 10);
      /* الإزاحة في الباك بعدد فريمات (هوب 256 على ٨ كيلو = ٣٢ مللى ثانية للفريم) */
      var at = (isFinite(fr) && fr > 0) ? Math.round(fr * 32 / 1000) : 0;
      r.fpState = 'hit';
      r.fp = { reciter: info.reciter || r.name, songNo: info.from + info.song,
               at: isFinite(at) && at > 0 ? at : 0,
               title: (m && m.title) || ('مقطع ' + ar(info.from + info.song)),
               url: (m && m.url) || '', id: (m && m.id) || null,
               dur: (m && m.dur) || 0, votes: res.votes };
      return r;
    });
  }
  function search(){ return file.arrayBuffer().then(fpDecode).then(fpSearch).then(afterSearch); }
  return fpIndex().then(function(){
    var packs = (FPS.idx || []).filter(function(x){ return x.reciter === r.name; });
    r.fpPacks = packs.length;
    if (!packs.length){ r.fpState = 'no-pack'; return r; }
    return Promise.all(packs.map(function(p){ return fpPackReady(p.file); })).then(function(flags){
      var ready = packs.filter(function(p, i){ return flags[i]; });
      r.fpReady = ready.length;
      if (ready.length) return search().catch(function(){ r.fpState = 'error'; return r; });
      /* مفيش باك على الجهاز: أونلاين بنجيب باك القارئ لوحدنا ونكمل، أوفلاين بنقول نزّله */
      var pick = fpPickPack(r.name);
      r.fpEntry = pick;
      if (!pick) { r.fpState = 'no-pack'; return r; }
      if (navigator.onLine === false){ r.fpState = 'not-downloaded'; return r; }
      r.fpState = 'fetching';
      return fpFetchPackQuiet(pick).then(function(bytes){
        r.fpPackBytes = bytes; r.fpPackFile = pick.file;
        return search();
      }).catch(function(){ r.fpState = 'not-downloaded'; return r; });
    });
  }).catch(function(){ return r; });
}
function findReciterByName(name){
  var key = pnorm(name);
  if (!key) return null;
  var i, r;
  for (i = 0; i < (IDX.reciters || []).length; i++){
    r = IDX.reciters[i];
    if (pnorm(r.name) === key && r.moshafs && r.moshafs.some(function(m){ return m.count >= 114; })){
      return { rid:r.id, url: whoLink('#/reciter/' + r.id) };
    }
  }
  var secs = ['radio', 'events', 'short', 'ibtihalat', 'ruqyah'];
  for (var k = 0; k < secs.length; k++){
    var idx = secIndex(secs[k]) || [];
    for (i = 0; i < idx.length; i++){
      if (pnorm(idx[i].name) === key){
        return { sid: secs[k], slug: idx[i].slug, url: whoLink('#/ev/' + secs[k] + '/' + encodeURIComponent(idx[i].slug)) };
      }
    }
  }
  return null;
}
function whoPaintStatus(){
  var el = document.querySelector('.whostat');
  if (!el) return;
  var on = isOnline();
  el.className = 'whostat' + (on ? ' on' : ' off');
  el.innerHTML = on
    ? '&#9679; متصل — التعرّف على جهازك، وبعدها هنجيبلك المقطع الأصلي'
    : '&#9679; مش متصل — التعرّف هيشتغل على جهازك من الموديل المتكاش، واللينك هيفتح لما النت يرجع';
}
try {
  window.addEventListener('online', function(){ whoPaintStatus(); });
  window.addEventListener('offline', function(){ whoPaintStatus(); });
} catch(e){}
function whoBox(html){ var b = document.getElementById('whoBox'); if (b) b.innerHTML = html; whoPaintStatus(); }
function whoIdle(){
  whoBox('<div class="whocard">' +
    '<div class="whodrop"><div class="whomic">&#9834;</div>' +
    '<b>ارفع مقطع صوتي أو سجّل من الموبايل</b>' +
    '<span>MP3 / M4A / WAV — ١٠ ثواني كفاية، ومش لازم المقطع يكون موجود في المكتبة</span></div>' +
    '<div class="icorow whoricorow">' +
      '<button class="icobtn wide" data-who="pick" aria-label="اختار ملف" title="اختار ملف">' + ICO.upload + '<span>اختار ملف</span></button>' +
      '<button class="icobtn wide" data-who="rec" aria-label="سجّل من الموبايل" title="سجّل من الموبايل">' + ICO.rec + '<span>سجّل</span></button>' +
    '</div>' +
    '<div class="hint">التعرّف بيحصل على جهازك — المقطع مش بيتبعت لأي سيرفر</div>' +
    '</div>');
  wireWho();
}
function whoBusy(msg){
  whoBox('<div class="whocard"><div class="whoload"><span class="spin"></span><div id="whoMsg">' + esc(msg) + '</div>' +
    '<div class="whobar"><i id="whoBar" style="width:0%"></i></div>' +
    '<div class="hint" style="font-size:11.5px">أول مرة بس — بعد كده الموديل متخزّن على جهازك. على نت بطيء ممكن ياخد دقيقة.</div></div></div>');
}
function whoResultHtml(r, secs, ms, fromCache){
  var h = '<div class="whocard whores">';
  /* الأول خالص: بصمة الصوت — المقطع نفسه والدقيقة جوه المقطع الكامل */
  if (r && r.fpState === 'hit' && r.fp){
    h += '<div class="wholocal wholocal-fp"><div class="wholocal-t">المقطع اللي رفعته</div>' +
      '<button class="wholocal-i hitseg" data-who="fpopen" data-url="' + esc(r.fp.url || '') + '" data-at="' + Math.round(r.fp.at || 0) + '" data-title="' + esc((r.fp.reciter || '') + ' — ' + (r.fp.title || '')) + '">' +
      '<span class="wholocal-n">' + esc(r.fp.reciter || '') + ' — ' + esc(r.fp.title || '') + '</span>' +
      '<span class="wholocal-t2">الدقيقة ' + mFmt(r.fp.at || 0) + ' من المقطع الكامل</span>' +
      '<span class="wholocal-p">افتح المقطع من هنا</span></button>' +
      (r.fpPackFile ? '<div class="wholocal-n" style="font-size:.75em;opacity:.7">فهرس البصمة اتجاب تلقائى (' + esc(r.fpPackFile) + ' · ' + ar(Math.round((r.fpPackBytes || 0) / 1024)) + ' ك.ب)</div>' : '') +
      '</div>';
  } else if (r && r.known && r.fpState){
    var fpm = '';
    if (r.fpState === 'no-pack') fpm = 'مفيش فهرس بصمة للقارئ ده على السيرفر لسه';
    else if (r.fpState === 'not-downloaded') fpm = 'فهرس بصمة ' + esc(r.name || '') + ' مش متحمّل على جهازك — نزّله عشان أعرفك المقطع والدقيقة';
    else if (r.fpState === 'fetching') fpm = 'بنجيب فهرس بصمة ' + esc(r.name || '') + ' ونطابق المقطع…';
    else if (r.fpState === 'no-match') fpm = 'المقطع مش مطابق لأى حاجة فى فهرس ' + esc(r.name || '') + ' (أصوات متطابقة: ' + ar(r.fpVotes || 0) + ')';
    else if (r.fpState === 'error') fpm = 'حصلت مشكلة فى قراءة الملف للبصمة';
    if (fpm){
      h += '<div class="wholocal wholocal-none"><div class="wholocal-t">مش عارف المقطع</div>' +
        '<div class="wholocal-n" style="font-size:.85em;opacity:.85">' + fpm + '</div>' +
        (r.fpState === 'not-downloaded' && r.fpEntry ? '<button class="icobtn wide" data-who="fpdl" data-file="' + esc(r.fpEntry.file) + '">نزّل فهرس البصمة</button>' : '') +
        '</div>';
    }
  }
  /* الأول خالص: المقطع نفسه لو موجود على جهازك، ومعاه الدقيقة بالظبط جوه المقطع الكامل */
  var loc = r.local || [];
  if (loc.length){
    h += '<div class="wholocal"><div class="wholocal-t">موجود على جهازك</div>';
    loc.slice(0, 3).forEach(function(m){
      var lab = dlLabel(m.key) || 'مقطع محمّل';
      h += '<button class="wholocal-i' + (m.hit ? ' hitseg' : '') + '" data-who="playseg" data-key="' + esc(m.key) + '" data-at="' + Math.round(m.at || 0) + '">' +
        '<span class="wholocal-n">' + esc(lab) + '</span>' +
        '<span class="wholocal-t2">الدقيقة ' + mFmt(m.at || 0) + ' من المقطع الكامل</span>' +
        '<span class="wholocal-p">' + (m.hit ? 'افتح من هنا' : 'قريب — ' + ar(Math.round((m.score || 0) * 100)) + '٪') + '</span>' +
        '</button>';
    });
    h += '</div>';
  }

  if (r && r.known){
    h += '<div class="whobadge">نتيجة التعرّف</div>' +
      '<div class="wholabel">القارئ الأقرب للمقطع</div>' +
      '<div class="whoname">' + esc(r.name) + '</div>' +
      '<div class="whobar"><i style="width:' + Math.max(4, Math.min(100, r.confidence || 0)) + '%"></i></div>' +
      '<div class="whopct"><span>نسبة الثقة ' + ar(r.confidence || 0) + '٪</span><span>' + ar(secs || 10) + ' ثواني</span></div>' +
      (ms != null ? '<div class="whotime">' + (fromCache ? 'من الكاش فورًا' : 'النتيجة في ' + ar((ms / 1000).toFixed(1)).replace('.', '٫') + ' ثانية') + '</div>' : '');
    if (r.close) h += '<div class="whoclose">قريب منه: ' + esc(r.close) + '</div>';
  } else {
    h += '<div class="whobadge">نتيجة التعرّف</div>' +
      '<div class="whoname" style="font-size:20px">مش متأكد من القارئ</div>' +
      '<div class="wholabel">المقطع مش واضح كفاية، أو القارئ مش من الـ' + ar(97) + ' اللي في المكتبة. دي أقرب الاحتمالات:</div>';
  }
  /* مفيش مطابقة؟ نقول بالظبط الفهرس فيه إيه — عشان السبب يبان من غير تخمين */
  if (!loc.length && r.localInfo){
    var li = r.localInfo;
    var line = li.clips === 0
      ? 'مفيش مقاطع صوت محمّلة على جهازك — نزّل تسجيل من المكتبة (أو من التحميلات) عشان المطابقة تشتغل'
      : ('فهرس جهازك: ' + ar(li.indexed) + ' من ' + ar(li.clips) + ' مقاطع' +
         (li.best ? ' · أقرب تطابق ' + ar(Math.round(li.best * 100)) + '٪' : '') +
         (li.why === 'read-fail' ? ' · مش قادر أقرا ملفات التحميل' : (li.why === 'embed-fail' ? ' · البصمة مش اشتغلت' : '')));
    h += '<div class="wholocal wholocal-none"><div class="wholocal-t">مفيش مقطع مطابق على جهازك</div>' +
      '<div class="wholocal-n" style="font-size:.85em;opacity:.85">' + line + '</div></div>';
  }
  /* المقطع الأصلي: أونلاين = المكتبة كلها · أوفلاين = اللي متحمّل على الجهاز بس */
  if (r && r.known){
    var hit = findReciterByName(r.name);
    var online = isOnline();
    var dcount = hit ? downloadedClipsOf(hit) : 0;
    h += '<div class="wholink">';
    h += '<div class="whomode">' + (online
      ? '&#9679; البحث ده في المكتبة كلها (أونلاين)'
      : '&#9679; البحث ده في اللي متحمّل على جهازك بس (أوفلاين)') + '</div>';
    if (!online && !dcount){
      h += '<div class="wholink-t">مفيش نتائج في المحمّل</div>' +
        '<div class="wholink-off">التعرّف اشتغل على جهازك، بس مفيش تسجيلات محمّلة للقارئ ده. البحث في المكتبة كلها محتاج نت — أول ما النت يرجع هتلاقي المقطع واللينك.</div>';
    } else if (hit && hit.url){
      h += '<div class="wholink-t">المقطع الأصلي الكامل' + (!online ? ' · ' + ar(dcount) + ' محمّل على جهازك' : '') + '</div>' +
        '<div class="wholink-u">' + esc(hit.url) + '</div>';
      if (online){
        h += '<button class="icobtn wide wholink-b" data-who="open" data-rid="' + esc(hit.rid || '') + '" data-slug="' + esc(hit.slug || '') + '" data-sid="' + esc(hit.sid || '') + '" aria-label="افتح المقطع" title="افتح المقطع">' + ICO.link + '<span>افتح المقطع</span></button>';
      } else {
        h += '<div class="wholink-off">اللينك محفوظ — بيفتح لما النت يرجع</div>';
      }
    } else {
      h += '<div class="wholink-t">' + (online ? 'مش لاقي القارئ في مكتبة التطبيق' : 'مفيش نتائج في المحمّل') + '</div>';
    }
    if (online){
      var qn = encodeURIComponent(r.name + ' تلاوة قرآن');
      h += '<div class="whoout"><div class="whoout-t">بحث بره التطبيق — نتايج من مواقع تانية، مش من مكتبتنا</div>' +
        '<div class="whoout-b">' +
        '<button class="icobtn wide" data-who="out" data-out="https://archive.org/search?query=' + encodeURIComponent(r.name) + '" aria-label="بحث في أرشيف.org" title="بحث في أرشيف.org">&#8599;<span>أرشيف.org</span></button>' +
        '<button class="icobtn wide" data-who="out" data-out="https://www.youtube.com/results?search_query=' + qn + '" aria-label="بحث في يوتيوب" title="بحث في يوتيوب">&#8599;<span>يوتيوب</span></button>' +
        '</div></div>';
    }
    h += '</div>';
  }
  var t3 = (r && r.top3) || [];
  if (t3.length){
    h += '<div class="whoalt">';
    var lbl = ['الأقرب', 'اقتراح تاني', 'اقتراح تالت'];
    t3.forEach(function(x, i){
      h += '<div class="whoaltrow"><span>' + lbl[i] + '</span><b>' + esc(x.name) + '</b></div>';
    });
    h += '</div>';
  }
  h += '<button class="icobtn wide whoagain" data-who="again" aria-label="جرّب مقطع تاني" title="جرّب مقطع تاني">' + ICO.again + '<span>جرّب مقطع تاني</span></button></div>';
  return h;
}
function whoErr(msg){
  whoBox('<div class="whocard"><div class="whoerr">' + esc(msg) + '</div>' +
    '<button class="icobtn wide whoagain" data-who="again" aria-label="جرّب تاني" title="جرّب تاني">' + ICO.again + '<span>جرّب تاني</span></button></div>');
  wireWho();
}
/* كاش النتايج: نفس الملف لو اتحلّل تانى بيرجع فورًا من غير حساب */
function whoCacheGet(key){
  try { var raw = localStorage.getItem('who:' + key); return raw ? JSON.parse(raw) : null; } catch(e){ return null; }
}
function whoCacheSet(key, r){
  try { localStorage.setItem('who:' + key, JSON.stringify({ r: r, ts: Date.now() })); } catch(e){}
}
function whoFileKey(file){
  return [file.name || '', file.size || 0, file.lastModified || 0].join('|');
}
function whoIdentify(file){
  var T0 = performance.now();
  SPK_ST.busy = true;
  var ck = whoFileKey(file);
  var cached = whoCacheGet(ck);
  if (cached && cached.r){
    whoBox(whoResultHtml(cached.r, 10, Math.round(performance.now() - T0), true));
    wireWho();
    /* الكاش بيحفظ اسم القارئ بس — مطابقة «موجود على جهازك» بتتحسب كل مرة */
    if (Object.keys(DL || {}).length && !cached.r.local){
      whoBusy('بندوّر على المقطع في اللي محمّل على جهازك…');
      file.arrayBuffer().then(function(buf){ return SPK.decodeToMono16k(buf); })
        .then(function(pcm){ return whoMatchLocal(pcm); })
        .then(function(m){
          cached.r.local = m || [];
          cached.r.localInfo = (m && m.info) || null;
          whoBox(whoResultHtml(cached.r, 10, Math.round(performance.now() - T0), true));
          wireWho();
          SPK_ST.busy = false;
        }, function(){
          whoBox(whoResultHtml(cached.r, 10, Math.round(performance.now() - T0), true));
          wireWho();
          SPK_ST.busy = false;
        });
      return;
    }
    SPK_ST.busy = false;
    return;
  }
  whoBusy('بنجهّز الموديل… (٢٧.٦ ميجا، مرة واحدة بس)');
  spkInit(function(st){
    var m = document.getElementById('whoMsg'), b = document.getElementById('whoBar');
    if (m) m.textContent = spkProgressText(st);
    if (b && st.pct) b.style.width = st.pct + '%';
  }).then(function(){
    whoBusy('بنحلّل المقطع…');
    return SPK.identifyFile(file);
  }).then(function(r){
    /* بصمة الصوت الأول: بتقول المقطع نفسه والدقيقة جوه المقطع الكامل */
    return fpWhoMatch(r, file).then(function(){ return r; }, function(){ return r; });
  }).then(function(r){
    /* بعد معرفة القارئ: بندوّر المقطع نفسه جوه اللي محمّل على الجهاز */
    if (!Object.keys(DL || {}).length) { r.localInfo = { clips: 0, indexed: 0, best: 0, why: 'no-clips' }; return r; }
    whoBusy('بندوّر على المقطع في اللي محمّل على جهازك…');
    return file.arrayBuffer().then(function(buf){ return SPK.decodeToMono16k(buf); })
      .then(function(pcm){ return whoMatchLocal(pcm); })
      .then(function(m){ r.local = m || []; r.localInfo = (m && m.info) || null; return r; }, function(){ return r; });
  }).then(function(r){
    SPK_ST.busy = false;
    whoCacheSet(ck, r);
    whoBox(whoResultHtml(r, 10, Math.round(performance.now() - T0), false));
    wireWho();
  }).catch(function(e){
    SPK_ST.busy = false;
    var msg = (e && e.message) || '';
    if (msg === 'too-short') whoErr('المقطع قصير جدًا — محتاج ثانيتين على الأقل.');
    else if (msg === 'no-spk') whoErr('وحدة التعرّف مش محمّلة. جرّب تحدّث الصفحة.');
    else whoErr('حصلت مشكلة في تحليل المقطع. جرّب مقطع تاني.');
  });
}
/* جوه التطبيق مستكشف الملفات مش موجود (الـWebView مش بيفتحه)، والمايك بيقف
   على طبقة الويب. بدل زرار مبيعملش حاجة، بنقول الحقيقة ونعرض الصفحة فى المتصفح. */
function inAppBlocked(){
  try {
    if (window.App && window.App.platform && window.App.platform() === 'android') return true;
  } catch(e){}
  return IS_APP || location.protocol === 'file:';
}
function micAvailable(){
  return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
}
/* سبب فشل المايك بالنص الحقيقى بدل «هيتظبط فى التحديث الجاى» */
function micFailReason(err){
  var n = (err && err.name) || '';
  if (n === 'NotAllowedError' || n === 'SecurityError' || n === 'PermissionDeniedError')
    return 'المايك مرفوض — اسمح للتطبيق بالمايك من إعدادات الموبايل وجرّب تانى.';
  if (n === 'NotFoundError' || n === 'DevicesNotFoundError')
    return 'مفيش مايك متاح على الجهاز ده.';
  if (n === 'NotReadableError' || n === 'TrackStartError')
    return 'مش قادر أفتح المايك — يا إما تطبيق تاني شغال عليه، يا إما الجهاز مانع التسجيل للتطبيق من إعدادات الخصوصية. اقفل أى تطبيق بيستخدم المايك وجرّب تاني، ولو فضل كده بص على صلاحية المايك للتطبيق.';
  if (n === 'OverconstrainedError')
    return 'المايك مش بيدعم التسجيل بالشكل المطلوب.';
  if (location.protocol === 'file:')
    return 'الصفحة شغالة من ملف محلى والمايك مش مسموح هنا — افتحها من المتصفح.';
  return 'مش قادر أفتح المايك' + (n ? ' (' + n + ')' : '') + ' — اختار ملف صوت بدل التسجيل.';
}
function browserAltUrl(hash){
  if (location.protocol === 'file:') return 'https://mahmoudnagy486.github.io/quraa/' + (hash || '');
  return location.href;
}
function helpCardHtml(hash, kind, reason, code){
  var url = browserAltUrl(hash);
  var line = reason || (kind === 'mic'
    ? 'التسجيل من جوه التطبيق مش شغال فى النسخة دى — هيتظبط فى التحديث الجاى.'
    : 'رفع ملف من جوه التطبيق مش شغال فى النسخة دى — هيتظبط فى التحديث الجاى.');
  return '<div class="whocard"><div class="whoerr">' + line + '</div>' +
    '<div class="hint" style="line-height:1.8;text-align:center">افتح نفس الصفحة من المتصفح واعملها من هناك</div>' +
    '<div class="hint" style="direction:ltr;word-break:break-all;text-align:center;font-size:11.5px">' + esc(url) + '</div>' +
    (code ? '<div class="hint" style="text-align:center;font-size:11px;opacity:.7;direction:ltr">' + esc(code) + '</div>' : '') +
    '<div class="icorow whoricorow">' +
      (kind === 'mic' ? '<button class="icobtn wide" data-micretry="1">جرّب تاني</button>' : '') +
      '<button class="icobtn wide" data-openurl="' + esc(url) + '">افتح فى المتصفح</button>' +
      '<button class="icobtn wide" data-helpclose="1">تمام</button>' +
    '</div></div>';
}
function showHelpCard(hash, kind, reason, code){
  var old = document.getElementById('helpCard');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  var wrap = document.createElement('div');
  wrap.id = 'helpCard';
  wrap.innerHTML = helpCardHtml(hash, kind, reason, code);
  var host = document.querySelector('.whowrap') || document.getElementById('view');
  if (!host) return;
  host.insertBefore(wrap, host.firstChild);
  try { window.scrollTo(0, 0); } catch(e){}
}
document.addEventListener('click', function(e){
  var t = e.target;
  if (!t || !t.closest) return;
  var o = t.closest('[data-openurl]');
  if (o){ try { window.open(o.getAttribute('data-openurl'), '_blank'); } catch(err){} return; }
  var c = t.closest('[data-helpclose]');
  if (c){ var card = document.getElementById('helpCard'); if (card && card.parentNode) card.parentNode.removeChild(card); return; }
  var mr2 = t.closest('[data-micretry]');
  if (mr2){
    var card2 = document.getElementById('helpCard'); if (card2 && card2.parentNode) card2.parentNode.removeChild(card2);
    /* المسار كامل من أوله: getUserMedia جديد، مش إعادة رسم الكارت */
    try { fpStartRecord(); } catch(e){}
  }
});

var WHO_PICKED = false;
function whoPick(){
  /* بنحاول الأول. الكارت بيظهر بس لو المستكشف ما فتحش فعلًا (الصفحة رجعت
     للتركيز من غير ما ملف يتختار) — زى زرار «اختار ملف» فى بصمة الصوت. */
  var inp = document.getElementById('whoFile');
  if (!inp){ showHelpCard('#/who', 'pick'); return; }
  WHO_PICKED = false;
  var onBack = function(){
    window.removeEventListener('focus', onBack);
    setTimeout(function(){
      var el = document.getElementById('whoFile');
      if (!WHO_PICKED && !(el && el.files && el.files.length)) showHelpCard('#/who', 'pick');
    }, 1200);
  };
  window.addEventListener('focus', onBack);
  try { inp.click(); }
  catch(e){ window.removeEventListener('focus', onBack); showHelpCard('#/who', 'pick'); }
}
var WHOREC = null, WHOSTREAM = null;
function whoStopStream(){
  try { if (WHOSTREAM && WHOSTREAM.getTracks) WHOSTREAM.getTracks().forEach(function(t){ try{ t.stop(); }catch(e){} }); } catch(e){}
  WHOSTREAM = null;
}
function natWhoRec(){
  natRecStart(function(ok, why){
    if (!ok){ whoErr(why); return; }
    NREC.flow = 'who';
    whoBox('<div class="whocard"><div class="whoload"><div class="whorecdot"></div>' +
      '<div>بنسجّل… دوس «وقف» لما تخلص (٢٠ ثانية بالكتير)</div>' +
      '<button class="icobtn wide whoagain" data-who="recstop" aria-label="وقف" title="وقف">&#9632;<span>وقف</span></button></div></div>');
    wireWho();
    NREC.timer = setTimeout(function(){ try { natWhoStop(); } catch(e){} }, 20000);
  });
}
function natWhoStop(){
  if (NREC.timer){ clearTimeout(NREC.timer); NREC.timer = null; }
  if (!NREC.on) return;
  whoBusy('بنجهّز التسجيل…');
  natRecStop(function(blob, why){
    if (!blob){ whoErr(why); return; }
    whoIdentify(new File([blob], 'rec.m4a', { type: 'audio/mp4' }));
  });
}
function whoRec(){
  if (NREC.on){ natWhoStop(); return; }
  if (WHOREC && WHOREC.state === 'recording'){ WHOREC.stop(); return; }
  if (natRecOk()){ natWhoRec(); return; }
  var md = (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ? navigator.mediaDevices : null;
  if (!md || !window.MediaRecorder){ whoErr(micFailReason(null)); return; }
  whoStopStream();
  md.getUserMedia({ audio: true }).catch(function(err){
    var n = (err && err.name) || '';
    if (n === 'NotReadableError' || n === 'TrackStartError'){
      whoStopStream();
      return new Promise(function(res){ setTimeout(res, 350); }).then(function(){
        return navigator.mediaDevices.getUserMedia({ audio: true });
      });
    }
    throw err;
  }).then(function(stream){
    WHOSTREAM = stream;
    var chunks = [], mr;
    try { mr = new MediaRecorder(stream); }
    catch(e){ whoStopStream(); whoErr(micFailReason(e)); return; }
    WHOREC = mr;
    mr.ondataavailable = function(e){ if (e.data && e.data.size) chunks.push(e.data); };
    mr.onstop = function(){
      try { stream.getTracks().forEach(function(t){ t.stop(); }); } catch(e){}
      WHOSTREAM = null;
      var blob = new Blob(chunks, { type: (chunks[0] && chunks[0].type) || 'audio/webm' });
      if (blob.size < 2000){ whoErr('التسجيل قصير جدًا.'); return; }
      whoIdentify(new File([blob], 'rec.webm', { type: blob.type }));
    };
    mr.start();
    whoBox('<div class="whocard"><div class="whoload"><div class="whorecdot"></div>' +
      '<div>بنسجّل… دوس «وقف» لما تخلص (٢٠ ثانية بالكتير)</div>' +
      '<button class="icobtn wide whoagain" data-who="recstop" aria-label="وقف" title="وقف">&#9632;<span>وقف</span></button></div></div>');
    wireWho();
    setTimeout(function(){ try { if (mr.state === 'recording') mr.stop(); } catch(e){} }, 20000);
  }).catch(function(err){ whoErr(micFailReason(err)); });
}
function wireWho(){
  var inp = document.getElementById('whoFile');
  if (inp && !inp.__wired){
    inp.__wired = 1;
    inp.addEventListener('change', function(){
      WHO_PICKED = true;
      var f = inp.files && inp.files[0];
      inp.value = '';
      if (f) whoIdentify(f);
    });
  }
  var host = document.getElementById('whoBox');
  if (!host) return;
  Array.prototype.forEach.call(host.querySelectorAll('[data-who]'), function(b){
    b.addEventListener('click', function(){
      var k = b.getAttribute('data-who');
      if (k === 'pick') whoPick();
      else if (k === 'rec') whoRec();
      else if (k === 'recstop'){ if (NREC.on) natWhoStop(); else if (WHOREC && WHOREC.state === 'recording') WHOREC.stop(); }
      else if (k === 'playseg'){ playLocalAt(b.getAttribute('data-key'), +b.getAttribute('data-at')); }
      else if (k === 'fpopen'){ playUrlPaused(b.getAttribute('data-url'), b.getAttribute('data-title'), '', +b.getAttribute('data-at')); }
      else if (k === 'fpdl'){
        var f = b.getAttribute('data-file');
        fpIndex().then(function(){
          var e = (FPS.idx || []).filter(function(x){ return x.file === f; })[0];
          if (e) fpDownloadPack(e);
        });
      }
      else if (k === 'again') whoIdle();
      else if (k === 'out'){ var u = b.getAttribute('data-out'); if (u){ try { window.open(u, '_blank'); } catch(e){} } }
      else if (k === 'open'){
        var rid = b.getAttribute('data-rid'), slug = b.getAttribute('data-slug'), sid = b.getAttribute('data-sid');
        if (rid) go('reciter', { rid: parseInt(rid, 10) });
        else if (slug) go('evreciter', { slug: slug, sid: sid || 'radio' });
      }
    });
  });
}
function renderWho(){
  setTop('مين القارئ؟', 'ارفع مقطع ونقولك اسم القارئ', true);
  var online = isOnline();
  view.innerHTML = '<div class="whowrap"><input type="file" id="whoFile" accept="audio/*" hidden>' +
    '<div class="whostat' + (online ? ' on' : ' off') + '">' + (online
      ? '&#9679; متصل — التعرّف على جهازك، وبعدها هنجيبلك المقطع الأصلي'
      : '&#9679; مش متصل — التعرّف هيشتغل على جهازك من الموديل المتكاش، واللينك هيفتح لما النت يرجع') + '</div>' +
    '<div id="whoBox"></div>' +
    '<div class="hint whonote">التعرّف بيشتغل على ٩٧ قارئ من مكتبة التطبيق. النتيجة دايمًا بتعرض أقرب ٣ احتمالات — لو القارئ مش واضح بنقول «مش متأكد» بدل ما نخمّن.</div>' +
    /* الباكات: نفس صفحة «بصمة صوت» فيها قايمة باكات القراء وبحث بالاسم —
       بنوصّلها من هنا عشان تبقى فى وش المستخدم بدل ما يدوّر عليها. */
    '<div class="card" data-go="fp" style="padding:14px;margin-top:12px;display:flex;align-items:center;gap:12px;cursor:pointer">' +
      '<div style="flex:1"><div class="lbl" style="font-weight:700">باكات القراء — للبحث أوف لاين</div>' +
      '<div class="hint">نزّل باك أى قارئ مرة واحدة، وبعدها التعرّف والبحث بيشتغلوا من غير نت. وفيه بحث باسم القارئ<span id="whoPacksN"></span></div></div>' +
      '<div class="mono" style="background:var(--accent-soft);color:var(--accent)">&#8681;</div></div>' +
    '</div>';
  whoIdle();
  fpIndex().then(function(list){
    var el = document.getElementById('whoPacksN');
    if (el && list && list.length) el.textContent = ' · ' + ar(list.length) + ' باك';
  }).catch(function(){});
}

/* ---------------- اتضاف النهاردة (الإذاعة) ---------------- */
/* الملف بيتحمّل بس لما الزرار يتضغط — ومفيش أى طلب وقت فتح القسم. */
var TODAY_DATA = null, TODAY_TRIED = false, TODAY_BY_ID = {};
/* تاريخ الملف ممكن يبقى DD-MM-YYYY أو YYYY-MM-DD — بنوحّده لـ YYYY-MM-DD */
function isoFromAnyDate(dstr){
  var s = String(dstr || '').trim();
  var m = s.match(/^(\d{2})-(\d{2})-(\d{4})$/);
  if (m) return m[3] + '-' + m[2] + '-' + m[1];
  m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? (m[1] + '-' + m[2] + '-' + m[3]) : '';
}
/* كل صف = مقطع مقصوص من بث النهاردة: بيعرض من–لـ وبيشتغل من مكانه بالظبط */
function todayRow(x){ return segRow(x); }
function renderTodayPanel(){
  var host = document.getElementById('todayPanel');
  if (!host) return;
  var wrap = document.getElementById('todayBtn');
  var all = (TODAY_DATA && (TODAY_DATA.items || TODAY_DATA.entries)) || [];
  var items = all.filter(function(x){ return x && x.url && typeof x.start === 'number' && typeof x.end === 'number'; });
  var fd = isoFromAnyDate(TODAY_DATA && TODAY_DATA.date);
  var stale = !!(fd && fd !== todayISO());
  if (!items.length || stale){
    if (wrap) wrap.hidden = true;
    host.innerHTML = '';
    if (stale) toast('مفيش مقاطع لليوم', 2200);
    return;
  }
  if (wrap) wrap.hidden = false;
  TODAY_BY_ID = {};
  items.forEach(function(x){ TODAY_BY_ID[x.id] = x; });
  var groups = { reader: [], mubtahil: [], program: [] };
  items.forEach(function(x){
    var kind = String(x.type || x.kind || '');
    var g = /mubtahil|مبتهل/i.test(kind) ? 'mubtahil' : (/program|برنامج/i.test(kind) ? 'program' : 'reader');
    groups[g].push(x);
  });
  var cnt = (TODAY_DATA && TODAY_DATA.counts) || null;
  var html = '';
  if (cnt){
    var bits = [];
    if (cnt.reciter) bits.push(ar(cnt.reciter) + ' تلاوات');
    if (cnt.mubtahil) bits.push(ar(cnt.mubtahil) + ' ابتهالات');
    if (cnt.program) bits.push(ar(cnt.program) + ' برامج');
    bits.push(ar(cnt.total || items.length) + ' مقطع');
    html += '<div class="hint" style="padding:2px 4px 4px">' + bits.join(' · ') + '</div>';
  }
  html += '<div class="hint" style="padding:0 4px 8px">مقاطع مقصوصة من بث النهاردة — دوس على أى مقطع يشتغل من مكانه</div>';
  var titles = { reader: 'تلاوات', mubtahil: 'ابتهالات', program: 'برامج' };
  ['reader', 'mubtahil', 'program'].forEach(function(g){
    if (!groups[g].length) return;
    html += '<div class="sec-title">' + titles[g] + ' — ' + ar(groups[g].length) + '</div><div class="list">';
    groups[g].forEach(function(x){ html += todayRow(x); });
    html += '</div>';
  });
  host.innerHTML = html;
  wireSegs(host);
}
function loadToday(){
  var host = document.getElementById('todayPanel');
  if (!host) return;
  if (TODAY_DATA){ renderTodayPanel(); return; }
  host.innerHTML = '<div class="empty" style="padding:16px"><span class="spin"></span>بجيب جديد النهاردة…</div>';
  fetchJson(secState('radio').base + '/today.json', true).then(function(d){
    TODAY_DATA = d || { items: [] };
    TODAY_TRIED = true;
    renderTodayPanel();
  }).catch(function(){
    TODAY_TRIED = true;
    TODAY_DATA = { items: [] };
    renderTodayPanel();
  });
}

/* ---------------- شغال دلوقتى (جدول الإذاعة) ---------------- */
/* بنقرا schedule-index.json، ولو أحدث يوم هو النهاردة (بتاريخ الموبايل) بنجيب
   جدول اليوم ونطابق fromTime/toTime مع الساعة الحالية. مفيش تطابق = «غير محدد»،
   والملف لو مش لليوم = «غير محدد» برضه (عمرنا ما نعرض اسم قديم). */
var ON_AIR = null, ON_AIR_DAY = '', ON_AIR_ITEMS = null, onAirTimer = null;
function todayISO(){
  var d = new Date(), m = d.getMonth() + 1, dd = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
}
function clockToMin(t){
  var pc = parseClock(t);
  if (!pc) return null;
  return pc.h * 60 + pc.m;
}
function onAirFromSchedule(items, nowMin){
  for (var i = 0; i < items.length; i++){
    var a = clockToMin(items[i].fromTime), b = clockToMin(items[i].toTime);
    if (a === null || b === null) continue;
    var hit = (b >= a) ? (nowMin >= a && nowMin < b) : (nowMin >= a || nowMin < b);
    if (hit) return items[i];
  }
  return null;
}
/* الميعاد الجاي: أول ميعاد لسه ما بدأش. أي ميعاد بدأ وخلص بيتخطى — ممنوع
   يظهر على الشاشة ميعاد فات. */
function onAirNext(items, nowMin){
  var best = null, bestMin = null;
  for (var i = 0; i < items.length; i++){
    var a = clockToMin(items[i].fromTime);
    if (a === null) continue;
    if (a <= nowMin) continue;               /* بدأ خلاص أو فات */
    var d = a - nowMin;
    if (bestMin === null || d < bestMin){ bestMin = d; best = items[i]; }
  }
  return best ? { item: best, inMin: bestMin } : null;
}
function paintOnAir(){
  var el = document.getElementById('onAirNow');
  if (!el) return;
  if (!ON_AIR){
    var nx = ON_AIR_ITEMS ? onAirNext(ON_AIR_ITEMS, nowMinutes()) : null;
    if (nx){
      el.innerHTML = '<span class="onair-t">' + (nx.inMin <= 90 ? 'اللى جاي بعد قليل' : 'اللى جاي') + '</span>' +
        '<span class="onair-n">' + esc(nx.item.title || 'غير محدد') + '</span>' +
        '<span class="onair-d">' + arTimeShort(nx.item.fromTime) + ' – ' + arTimeShort(nx.item.toTime) + '</span>';
      return;
    }
    /* مفيش ميعاد شغال ولا جاي النهاردة: بنقول اللي نعرفه بالظبط، من غير ما نوهم
       إن المحطة قافلة ولا نعرض ميعاد فات */
    el.innerHTML = '<span class="onair-t">جدول النهاردة خلص</span>' +
      '<span class="onair-n">مفيش ميعاد باقي على جدول النهاردة</span>';
    return;
  }
  el.innerHTML = '<span class="onair-t">شغال دلوقتي · ' + arTimeRange(ON_AIR.fromTime, ON_AIR.toTime) + '</span>' +
    '<span class="onair-n">' + esc(ON_AIR.title || 'غير محدد') + '</span>' +
    (ON_AIR.description ? '<span class="onair-d">' + esc(String(ON_AIR.description).slice(0, 90)) + '</span>' : '');
}
function nowMinutes(){ var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
function tickOnAir(){
  if (!ON_AIR_ITEMS) return;
  ON_AIR = onAirFromSchedule(ON_AIR_ITEMS, nowMinutes());
  paintOnAir();
}
var ON_AIR_REQ = null;
function loadOnAir(){
  var st = secState('radio');
  var today = todayISO();
  if (ON_AIR_DAY === today){ paintOnAir(); return; }
  if (ON_AIR_REQ) return ON_AIR_REQ;                 /* طلب واحد بس مهما اتنادى */
  ON_AIR_DAY = today;
  ON_AIR_REQ = fetchJson(st.base + '/schedule-index.json', true).then(function(idx){
    var latest = (idx && idx.latest) || '';
    if (!latest || latest !== today) throw new Error('old');
    return fetchJson(st.base + '/schedule-' + today + '.json', true);
  }).then(function(d){
    var items = (d && d.items) || [];
    ON_AIR_ITEMS = items;
    ON_AIR = onAirFromSchedule(items, nowMinutes());
    paintOnAir();
    if (!onAirTimer) onAirTimer = setInterval(tickOnAir, 30000);
  }).catch(function(){ ON_AIR = null; ON_AIR_ITEMS = null; paintOnAir(); });
  ON_AIR_REQ.then(function(){ ON_AIR_REQ = null; }, function(){ ON_AIR_REQ = null; });
  return ON_AIR_REQ;
}

/* ---------------- بث مباشر ---------------- */
/* البث المباشر: المصدر الرسمى للإذاعة (HLS على https) الأول، وبعده ريلاى
   radiojar. ريلاى radiojar بيرجّع redirect على http وده WebView أندرويد بيمنعه،
   فمكانه احتياطى بس. */
/* المصادر بالترتيب: radiojar (MP3 مباشر، شغال) الأول، وHLS الرسمى احتياطى —
   الرابط الرسمى بيرجّع 404 من المصدر نفسه. الاسم متعمّد إنه «بث مباشر» لحد ما نتحقق
   إن الستريم هو إذاعة القرآن الكريم من القاهرة بالفعل. */
var LIVE_STREAMS = [
  { name: 'بث مباشر', sub: 'إذاعة القرآن الكريم', url: 'https://service.webvideocore.net/CL1olYogIrDWvwqiIKK7eCxOS4PStqG9DuEjAr2ZjZQtvS3d4y9r0cvRhvS17SGN/a_7a4vuubc6mo8.m3u8' },
  { name: 'بث مباشر', sub: 'البث البديل', hidden: true, url: 'https://stream.radiojar.com/8s5u5tpdtwzuv' }
];
function playLive(name, sub, url){
  if (!isOnline()){ toast('البث المباشر محتاج نت'); return; }
  if (!url) url = LIVE_STREAMS[0].url;
  var idx = 0;
  for (var i = 0; i < LIVE_STREAMS.length; i++){ if (LIVE_STREAMS[i].url === url) idx = i; }
  PLAY = { key:'live:' + url, mode:'live', cap:0, start:0, skipped:true, retried:false, triedAlt:false, direct:url, label:'بث مباشر', t0:Date.now() };
  window.__audioStart = null;
  try { AU.pause(); } catch(e){}
  if (isHls(url)){
    armHls(url, true);                 /* البث الرسمى HLS — بيتشغل بـhls.js */
  } else {
    detachHls();
    AU.src = url;
    var pr = AU.play(); if (pr && pr.catch) pr.catch(function(){ setTimeout(function(){ try { AU.play(); } catch(e){} }, 400); });
  }
  var sk = $('#plSeek'); if (sk) sk.classList.add('noseek');
  var pp = $('#plPlay'); if (pp) pp.innerHTML = '&#10074;&#10074;';
  showPlayer(name, sub || 'بث مباشر', 'لايف');
  toast('بث مباشر: ' + name, 2000);
  /* لو مفيش صوت خلال ٨ ثوانى: جرّب المصدر التانى، ولو الاتنين فشلوا قول للمستخدم */
  try { clearTimeout(window.__liveWD); } catch(e){}
  window.__liveWD = setTimeout(function(){
    if (!PLAY || PLAY.mode !== 'live') return;
    var playing = AU && !AU.paused && AU.currentTime > 0;
    if (playing) return;
    var next = LIVE_STREAMS[(idx + 1) % LIVE_STREAMS.length];
    if (next && next.url !== url){
      toast('البث مش بيشتغل — بنجرب مصدر تاني', 2500);
      playLive(next.name, next.sub, next.url);
    } else {
      toast('اللايف مش متاح دلوقتي', 4000);
    }
  }, 8000);
}
function renderLive(){
  var h = '<div class="livebar"><div class="lvt">&#9679; بث مباشر</div>';
  LIVE_STREAMS.forEach(function(x, i){
    if (x.hidden) return;               /* المصدر البديل مش بيتعرض كصف تانى */
    h += '<div class="lrow" data-live="' + esc(x.url) + '" data-lname="' + esc(x.name) + '" data-lsub="' + esc(x.sub) + '">' +
      '<span class="lplay">&#9654;</span>' +
      '<span class="lbody"><span class="lnm">' + esc(x.name) + '</span><span class="lsub">' + esc(x.sub) + '</span></span>' +
      '<span class="llive">لايف</span></div>';
  });
  return h + '</div>';
}


/* ---------------- مزامنة مباشرة من API الإذاعة ---------------- */
var RADIO_API = 'https://API.misrquran.gov.eg/api';
function radioApiPage(page){
  var u = RADIO_API + '/QuraanRecordings/GetAll?pageSize=20&pageNumber=' + page + '&pioneerId=&recitationId=&narrationId=';
  return fetch(u, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })
    .then(function(r){ return r.json(); })
    .then(function(d){ return (d && d.data) || {}; });
}
function radioApiItem(r){
  var nm = ((r.pioneer || {}).name || '').trim();
  var t = String(r.title || r.details || '').trim();
  if (t.indexOf(nm) === 0) t = t.slice(nm.length).replace(/^[\s\-—]+/, '');
  var nar = ((r.narration || {}).name || '').trim();
  if (nar && t.indexOf(nar) < 0) t = t + ' — ' + nar;
  return { id: 'off_' + r.id, title: nm + ' — ' + t, reciter: nm, type: 'تسجيل إذاعي',
           duration_sec: ((r.mediaService || {}).durationInSec || 0), size_bytes: 0,
           quality: '', url: '', ref: String(((r.mediaService || {}).audioRef) || '') };
}
function radioApiSync(){
  if (!isOnline()) return;
  var st = secState('radio');
  if (st.syncing) return;
  var last = 0;
  try { last = parseInt(localStorage.getItem('qm_radio_ts') || '0', 10); } catch(e){}
  if (Date.now() - last < 600000) return;
  st.syncing = 1;
  try { localStorage.setItem('qm_radio_ts', String(Date.now())); } catch(e){}
  radioApiPage(0).then(function(d0){
    var total = d0.count || 0;
    var known = 0;
    try { known = parseInt(localStorage.getItem('qm_radio_count') || '0', 10); } catch(e){}
    if (total && total === known){ st.syncing = 0; return; }
    /* سحب أول ٥ صفحات (١٠٠ سجل) للجديد، والباقى بيوصله السحب الدورى */
    var pages = [0, 1, 2, 3, 4], out = [];
    return Promise.all(pages.map(function(n){ return radioApiPage(n).catch(function(){ return {}; }); })).then(function(res){
      res.forEach(function(d){ (d.responseObject || []).forEach(function(r){ out.push(radioApiItem(r)); }); });
      var by = {};
      try { by = JSON.parse(localStorage.getItem('qm_radio_items') || '{}'); } catch(e){ by = {}; }
      var slugOf = {};
      (st.index || []).forEach(function(r){ slugOf[normReciter(r).name] = r.slug; });
      out.forEach(function(it){
        var slug = slugOf[it.reciter];
        if (!slug){ slug = 'api' + String(it.reciter).replace(/\W/g, '').slice(0, 18); slugOf[it.reciter] = slug; }
        (by[slug] = by[slug] || []).push(it);
      });
      try { localStorage.setItem('qm_radio_items', JSON.stringify(by)); localStorage.setItem('qm_radio_count', String(total)); } catch(e){}
      radioApiResolve(by);
      /* ضم الجديد لقايمة القراء */
      var idx = st.index || [], seen = {};
      idx.forEach(function(r){ seen[r.slug] = 1; });
      Object.keys(by).forEach(function(slug){
        if (seen[slug]) return;
        var nm = (by[slug][0] || {}).reciter || slug;
        idx.push({ slug: slug, name: nm, count: by[slug].length, gen: 'القرآن الكريم' });
      });
      /* الأعداد من الداتا المنشورة — الجديد بيتضم لصفحة القارئ وبيتخصم بالـid */
      st.index = idx;
      st.syncing = 0;
      var c = cur(); if (c.v === 'section' && c.sid === 'radio') render();
    });
  }).catch(function(){ st.syncing = 0; });
}

function radioApiResolve(by){
  var todo = [];
  Object.keys(by).forEach(function(sl){ by[sl].forEach(function(it){ if (it.ref && !it.url && todo.length < 40) todo.push(it); }); });
  if (!todo.length) return;
  Promise.all(todo.map(function(it){
    return fetch(RADIO_API + '/MediaService/GetVideoHlsUrl?videoRefno=' + encodeURIComponent(it.ref))
      .then(function(r){ return r.json(); })
      .then(function(d){ var u = ((d || {}).response || {}).video_url; if (u) it.url = u; })
      .catch(function(){});
  })).then(function(){
    try { localStorage.setItem('qm_radio_items', JSON.stringify(by)); } catch(e){}
    var c = cur(); if (c.v === 'section' && c.sid === 'radio') render();
  });
}
function radioApiItemsFor(slug){
  try {
    var by = JSON.parse(localStorage.getItem('qm_radio_items') || '{}');
    return (by[slug] || []).filter(function(x){ return x && x.url; });
  } catch(e){ return []; }
}


/* ---------------- مجموعات قسم الإذاعة ---------------- */
var RGROUPS = [
  { id: 'quran', name: 'القرآن الكريم' },
  { id: 'programs', name: 'البرامج' },
  { id: 'ibtihalat', name: 'الابتهالات' },
  { id: 'hours', name: 'أرشيف البث' }
];

/* ---------------- مقاطع أرشيف البث (تقطيع من جدول الإذاعة) ---------------- */
var SEGS = null;
function loadSegs(){
  if (SEGS) return Promise.resolve(SEGS);
  return fetchJson(secState('radio').base + '/segments.json').then(function(d){
    SEGS = (d && d.items) || [];
    return SEGS;
  }).catch(function(){ SEGS = []; return SEGS; });
}
/* تسجيلات المصحف الكامل (مرتل/مجود) مكانها قسم المصحف مش الإذاعة — بنستبعدها هنا
   حتى لو رجعت في البيانات بالغلط */
var MOSHAF_SEG = /مصحف\s*(المرتل|المجود)/;
function isMoshafSeg(x){
  if (!x) return false;
  return MOSHAF_SEG.test(String(x.title || '')) || MOSHAF_SEG.test(String(x.prog || ''));
}
function segsFor(group, slug){
  if (!SEGS) return [];
  return SEGS.filter(function(x){ return x.group === group && (!slug || x.slug === slug) && !isMoshafSeg(x); });
}
function arDM(date){
  var d = String(date || '').split('-');
  var day = d[0] ? arNum(parseInt(d[0], 10)) : '';
  var mon = d[1] ? (AR_MONTHS[parseInt(d[1], 10) - 1] || '') : '';
  return day + ' ' + mon;
}
function playSegment(it){
  if (!isOnline()){ toast('التشغيل محتاج نت'); return; }
  var dur = Math.max(5, (it.end || 0) - (it.start || 0));
  PLAY = { key:'seg:' + it.id, mode:'preview', cap:dur, start:it.start || 0, fixed:true, skipped:false, retried:false, triedAlt:false, direct:it.url, label:'مقطع', t0:Date.now() };
  window.__audioStart = null;
  showPlayer(segTitle(it), [segMeta(it), arDM(it.date)].filter(Boolean).join(' · '), 'مقطع');
  /* مكان المقطع فى الرابط نفسه (#t=): أول طلب للصوت يبدأ من المقطع على طول */
  armSrc(withStart(it.url, it.start), true);
  playGuarded();
  var sk = $('#plSeek'); if (sk) sk.classList.remove('noseek');
  var pp = $('#plPlay'); if (pp) pp.innerHTML = '&#10074;&#10074;';
  deferRangeProbe(it.url);
}
/* سطر التاريخ الصغير تحت المقطع (ملاحظة خفيفة على الشمال) */
function dateLine(dateStr){
  var d = String(dateStr || '').trim();
  if (!d) return '';
  var p = d.split('-');
  var txt;
  if (p.length === 3){
    txt = ar(parseInt(p[0], 10)) + ' ' + (AR_MONTHS[parseInt(p[1], 10) - 1] || '') + ' ' + ar(p[2]);
  } else { txt = d; }
  return '<div class="dateline">' + esc(txt) + '</div>';
}
/* اسم المقطع في الواجهة: السورة والقارئ لما البيانات فيهم.
   مفيش تخمين ومفيش بدايل: لو مفيش سورة السطر بيفضل زي ما هو بالظبط،
   ولو مفيش قارئ مبنكتبش اسم من الـslug ولا من اسم المجلد. */
function segHasSurah(it){ return !!String((it && it.surah) || '').trim(); }
function segTitle(it){ return segHasSurah(it) ? String(it.surah).trim() : String((it && it.title) || ''); }
function segMeta(it){
  var bits = [];
  var t = arTimeRange(it && it.from, it && it.to);
  if (t) bits.push(t);
  var r = String((it && it.reciter) || '').trim();
  if (r && segHasSurah(it)) bits.push(r);
  return bits.join(' · ');
}
function segRow(it){
  return '<div class="row" data-seg="' + esc(it.id) + '">' +
    '<span class="lplay">&#9654;</span><div class="body" style="flex:1">' +
    '<div class="nm">' + esc(segTitle(it)) + '</div>' +
    '<div class="meta">' + esc(segMeta(it)) + '</div>' +
    dateLine(it.date) + '</div></div>';
}
function wireSegs(host){
  Array.prototype.forEach.call(host.querySelectorAll('[data-seg]'), function(el){
    el.addEventListener('click', function(){
      var id = el.getAttribute('data-seg');
      var it = (SEGS || []).filter(function(x){ return x.id === id; })[0] || (TODAY_BY_ID && TODAY_BY_ID[id]);
      if (it) playSegment(it);
    });
  });
}


/* ---- البرامج: قايمة برامج ثم حلقات كل برنامج ---- */
function radioProgramsView(htmlHead){
  var html = htmlHead;
  var cur = renderSection.rprog || '';
  loadSegs().then(function(){
    var host = document.getElementById('secList');
    if (!host) return;
    var segs = segsFor('programs');
    /* برامج القرآن والابتهال مش برامج: التلاوة تروح للقارئ باسم السورة، والابتهال للمبتهل.
       وبنستبعدها هنا لحد ما تتنسخ وتتوزع على أصحابها. */
    var NOTPROG = /المجود|المرتل|الختمة|تقدمه التلاوه|^ابتهال$|تسابيح/;
    var moved = segs.filter(function(it){ return NOTPROG.test(String(it.prog || it.title || '')); }).length;
    segs = segs.filter(function(it){ return !NOTPROG.test(String(it.prog || it.title || '')); });
    if (!cur){
      var map = {};
      segs.forEach(function(it){ var k = it.prog || it.title; (map[k] = map[k] || []).push(it); });
      /* البحث في قسم البرامج بأسماء البرامج بس */
      var pq = (renderSection.q || '').trim();
      var keys = Object.keys(map).filter(function(k){ return !pq || String(k).indexOf(pq) > -1; })
        .sort(function(a, b){ return map[b].length - map[a].length; });
      if (!keys.length){ host.innerHTML = '<div class="empty" style="padding:26px">مفيش برامج لسه</div>'; return; }
      var rows = keys.map(function(k){
        var name = map[k][0].title;
        return '<div class="row" data-prog="' + esc(k) + '">' +
          pavHtml(name, 'pav-row') +
          '<div class="body"><div class="nm">' + esc(name) + '</div>' +
          '<div class="meta">' + ar(map[k].length) + ' حلقة</div></div>' +
          '<div class="chev">&#8249;</div></div>';
      }).join('');
      host.innerHTML = '<div class="hint" style="padding:2px 6px 8px">' + ar(keys.length) + ' برنامج · ' + ar(segs.length) + ' حلقة</div>' + rows;
      Array.prototype.forEach.call(host.querySelectorAll('[data-prog]'), function(el){
        el.addEventListener('click', function(){ renderSection.rprog = el.getAttribute('data-prog'); render(); });
      });
      return;
    }
    var list = segs.filter(function(it){ return (it.prog || it.title) === cur; })
      .sort(function(a, b){ var da = String(a.date).split('-').reverse().join(''), db = String(b.date).split('-').reverse().join(''); if (da !== db) return db.localeCompare(da); return (b.start || 0) - (a.start || 0); });
    var name = list.length ? list[0].title : cur;
    /* كل يوم لوحده: عنوان تاريخ قبل حلقات اليوم عشان تختار حلقة اليوم بالظبط */
    var rowsHtml = '', lastDate = '';
    list.forEach(function(it){
      var d = String(it.date || '');
      if (d !== lastDate){
        lastDate = d;
        rowsHtml += '<div class="sec-title" style="margin-top:12px">' + esc(arDM(d)) + '</div>';
      }
      rowsHtml += segRow(it);
    });
    host.innerHTML = '<div class="row" data-progback="1" style="margin-bottom:6px"><div class="body"><div class="nm">' + esc(name) + '</div><div class="meta">' + ar(list.length) + ' حلقة — دوس للرجوع</div></div></div>' +
      rowsHtml;
    wireSegs(host);
    var back = host.querySelector('[data-progback]');
    if (back) back.addEventListener('click', function(){ renderSection.rprog = ''; render(); });
  });
}
/* ---- الابتهالات: من الإذاعة بس ---- */
function ibtihalatSegView(){
  CURSEC = 'ibtihalat';
  setTop('الابتهالات', 'ابتهالات اتقالت فى إذاعة القرآن الكريم', true);
  var html = '<div class="hint" style="padding:6px 4px 10px">المصدر: تسجيلات الإذاعة نفسها</div>';
  html += '<div id="secList"><div class="empty" style="padding:26px"><span class="spin"></span></div></div>';
  view.innerHTML = html;
  loadSegs().then(function(){
    var host = document.getElementById('secList');
    if (!host) return;
    var segs = segsFor('ibtihalat').slice().sort(function(a, b){ var da = String(a.date).split('-').reverse().join(''), db = String(b.date).split('-').reverse().join(''); if (da !== db) return db.localeCompare(da); return (b.start || 0) - (a.start || 0); });
    if (!segs.length){ host.innerHTML = '<div class="empty" style="padding:26px">مفيش ابتهالات متسجلة من الإذاعة لحد دلوقتى</div>'; return; }
    host.innerHTML = '<div class="hint" style="padding:2px 6px 8px">' + ar(segs.length) + ' ابتهال</div>' + segs.map(segRow).join('');
    wireSegs(host);
  });
}


/* ---- الابتهالات: قايمة مبتهلين، وتحت كل مبتهل ابتهالاته باسم الابتهال ---- */
/* ابتهالات الإذاعة بس (data/radio/ibtihal.json) — بتترسم جوه جروب الابتهالات فى قسم
   الإذاعة، والتابات والهيدر بتوع القسم فاضلين. قسم الابتهالات من الرئيسية بيعرض
   مكتبة المبتهلين (data/ibtihalat) عن طريق مسار الأقسام العادى. */
function renderMubtahilList(){
  CURSEC = 'radio';
  if (!BIOS) loadBios().then(function(){ var c = cur(); if (c.v === 'section') render(); });
  var q = (renderSection.q || '').trim();
  var st = secState('ibtihalat');
  var open = renderSection.rmin || '';
  /* المصدر: تسجيلات الإذاعة بس (radio/ibtihal.json) — ممنوع نملأ القسم من
     مكتبة الابتهالات الخارجية (حفلات وتسجيلات مش من الإذاعة). */
  var ready = fetchJson(vurl(secState('radio').base + '/ibtihal.json', 'radio')).then(function(d){
    st.rad = (d && d.mubtahilin) || [];
    if (d && d.version) QVER['radio'] = String(d.version);
    return st.rad;
  }).catch(function(){ st.rad = []; return []; });
  ready.then(function(idx){
    var host = document.getElementById('secList');
    if (!host) return;
    if (open){
      /* المبتهل الواحد ممكن يكون له أكتر من صفحة — بنجيب الصفحات كلها
         لحد ما نغطى الإجمالى المعلن أو نلاقى صفحة فاضية أو 404. */
      var ibItems = [], ibTotal = 0;
      function ibLoad(pageNo){
        return fetchJson(vurl(secState('radio').base + '/ibtihal/' + open + '/page-' + pageNo + '.json', 'radio')).then(function(d){
          var its = (d && d.items) || [];
          if (d && d.total) ibTotal = d.total;
          if (its.length) ibItems = ibItems.concat(its);
          if (!its.length || pageNo >= 60) return;
          return ibLoad(pageNo + 1);
        }).catch(function(){});
      }
      ibLoad(1).then(function(){
        var items = ibItems;
        var total = idxCount || ibTotal || items.length;
        var who = '', idxCount = 0;
        for (var i = 0; i < idx.length; i++){ if (idx[i].slug === open){ who = idx[i].name; idxCount = idx[i].count || 0; } }
        var rows = items.map(function(it){
          return '<div class="row" data-ibt="' + esc(it.id) + '">' +
            '<span class="lplay">&#9654;</span><div class="body">' +
            '<div class="nm">' + esc(it.title || '') + '</div>' +
            '<div class="meta">' + esc(it.size_bytes ? fmtSize(it.size_bytes) : (it.duration_sec ? fmtDur(it.duration_sec) : '')) + '</div>' +
            dateLine(it.date || it.broadcast_date || '') + '</div></div>';
        }).join('');
        host.innerHTML = '<div class="row" data-ibtback="1" style="margin-bottom:6px"><div class="body">' +
          '<div class="nm">' + esc(who || open) + '</div>' +
          '<div class="meta">' + ar(total) + ' ابتهال — دوس للرجوع</div></div></div>' + rows;
        Array.prototype.forEach.call(host.querySelectorAll('[data-ibt]'), function(el){
          el.addEventListener('click', function(){
            var id = el.getAttribute('data-ibt');
            var it = items.filter(function(x){ return x.id === id; })[0];
            if (it && it.url){ playSegment({ id: it.id, title: it.title, url: it.url, start: 0, end: it.duration_sec || 0, from: '', to: '', date: '' }); }
          });
        });
        var back = host.querySelector('[data-ibtback]');
        if (back) back.addEventListener('click', function(){ renderSection.rmin = ''; render(); });
        /* المقاطع المقصوصة من الإذاعة واللي عليها اسم المبتهل: بتيجي الأول وبسطر تاريخ البث */
        try {
          loadSegs().then(function(){
            var segs = segsFor('ibtihalat').filter(function(it){ return String(it.slug || '') === open; });
            if (!segs.length || !document.getElementById('secList')) return;
            var head = '<div class="sec-title">من الإذاعة — ' + ar(segs.length) + '</div>' + segs.map(segRow).join('');
            host.insertAdjacentHTML('afterbegin', head);
            wireSegs(host);
          }).catch(function(){});
        } catch(e){}
      }).catch(function(){ host.innerHTML = '<div class="empty" style="padding:26px">مفيش ابتهالات للمبتهل ده</div>'; });
      return;
    }
    var list = idx.slice().sort(byName);   /* نفس ترتيب القراء والسور: arKey بيهمل الهمزات و«ال» وى/ي */
    if (!list.length){ host.innerHTML = '<div class="empty" style="padding:26px">' + (q ? 'مفيش مبتهل بالاسم ده' : 'لسه مفيش ابتهالات إذاعة مربوطة بأسماء المبتهلين.<br><span style="font-size:.85em">الابتهالات اللي اتقالت في الإذاعة بتتضاف باسم صاحبها أول ما تتنسخ.</span>') + '</div>'; return; }
    var total = 0; list.forEach(function(x){ total += (x.count || 0); });
    host.innerHTML = '<div class="hint" style="padding:2px 6px 8px">' + ar(list.length) + ' مبتهل · ' + ar(total) + ' ابتهال</div>' +
      list.map(function(x){
        return '<div class="row" data-mbt="' + esc(x.slug) + '">' + pavHtml(x.name, 'pav-row') +
          '<div class="body"><div class="nm">' + esc(x.name) + '</div>' +
          '<div class="meta">' + ar(x.count || 0) + ' ابتهال</div>' + bioLine(x.slug, x.name) + '</div>' +
          '<div class="chev">&#8249;</div></div>';
      }).join('');
    Array.prototype.forEach.call(host.querySelectorAll('[data-mbt]'), function(el){
      el.addEventListener('click', function(){ renderSection.rmin = el.getAttribute('data-mbt'); render(); });
    });
  }).catch(function(){});
}

function radioGroup(){ return renderSection.rg || 'quran'; }
function radioGroupChips(){
  var g = radioGroup(), h = '<div class="gchips rgroups">';
  RGROUPS.forEach(function(x){
    h += '<button class="gchip' + (g === x.id ? ' on' : '') + '" data-rg="' + x.id + '">' + x.name + '</button>';
  });
  return h + '</div>';
}

/* ---- تنسيق الوقت بالعربى ---- */
var AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function arNum(n){ return ar(n); }
function arClock(h24){
  var h = h24 % 12; if (h === 0) h = 12;
  return arNum(h);
}
function arDayPart(h24){
  if (h24 === 0 || h24 === 12) return 'بالليل';
  if (h24 < 12) return 'الصبح';
  if (h24 < 17) return 'الضهر';
  if (h24 < 20) return 'المغرب';
  return 'بالليل';
}
function parseClock(t){
  var m = String(t || '').match(/(\d{1,2}):(\d{2})(?::\d{2})?\s*(AM|PM)?/i);
  if (!m) return null;
  var h = parseInt(m[1], 10), mi = parseInt(m[2], 10), mer = (m[3] || '').toUpperCase();
  if (mer === 'PM' && h < 12) h += 12;
  if (mer === 'AM' && h === 12) h = 0;
  return { h: h, m: mi, mer: mer };
}
function arTimeShort(t){
  var c = parseClock(t);
  if (!c) return String(t || '');
  var suf = c.h < 12 ? 'ص' : 'م';
  return arNum(c.h % 12 === 0 ? 12 : c.h % 12) + ':' + (c.m < 10 ? '٠' + arNum(c.m) : arNum(c.m)) + ' ' + suf;
}
function arTimeRange(a, b){
  var ca = parseClock(a), cb = parseClock(b);
  if (!ca || !cb) return String((a || '') + ' — ' + (b || ''));
  var same = (ca.h < 12) === (cb.h < 12);
  var sa = arNum(ca.h % 12 === 0 ? 12 : ca.h % 12) + ':' + (ca.m < 10 ? '٠' + arNum(ca.m) : arNum(ca.m));
  var sb = arNum(cb.h % 12 === 0 ? 12 : cb.h % 12) + ':' + (cb.m < 10 ? '٠' + arNum(cb.m) : arNum(cb.m));
  var suf = cb.h < 12 ? 'ص' : 'م';
  return sa + ' – ' + sb + ' ' + suf;
}
function arArchiveTitle(name, date){
  var c = parseClock(name);
  var d = String(date || '').split('-');
  var day = d[0] ? arNum(parseInt(d[0], 10)) : '';
  var mon = d[1] ? (AR_MONTHS[parseInt(d[1], 10) - 1] || '') : '';
  if (!c) return 'تسجيل الساعة · ' + day + ' ' + mon;
  return 'تسجيل الساعة ' + arClock(c.h) + ' ' + arDayPart(c.h) + ' · ' + day + ' ' + mon;
}

function clearQChip(q){
  if (!q) return '';
  return '<div class="hint qchip" style="padding:2px 4px 8px;display:flex;align-items:center;gap:8px">' +
    '<span>مفلتر على «' + esc(q) + '»</span>' +
    '<button class="btn tiny" data-clearq="1">امسح الفلتر &#10005;</button></div>';
}
function renderRadioGroup(){
  if (!BIOS) loadBios().then(function(){ var c = cur(); if (c.v === 'section') render(); });
  var sid = 'radio', g = radioGroup();
  var st = secState('radio');
  var rq = (renderSection.q || '').trim();
  var html = '<div class="rgwrap">';
  html += '<div class="search"><input id="rq" placeholder="دوّر على شيخ أو برنامج…" value="' + esc(renderSection.q || '') + '"><span class="mag">&#9906;</span></div>';
  html += clearQChip(rq);
  html += '<div class="icorow" id="todayWrap">' +
    '<button class="icobtn" id="todayBtn" data-today="1" aria-label="اتضاف النهاردة" title="اتضاف النهاردة">' + ICO.spark + '</button>' +
    '</div>';
  html += radioGroupChips();
  html += '<div id="todayPanel"></div>';
  if (IS_APP && window.App && window.App.warmStream && LIVE_STREAMS[0]) {
    try { window.App.warmStream(LIVE_STREAMS[0].url); } catch(e){}
  }
  if (g === 'quran'){
    var idxAll = (st.index || []).slice().sort(byName);
    var total = 0; idxAll.forEach(function(x){ total += (x.count || 0); });
    /* القراء اللي عندهم تسجيل واحد بس بيتجمعوا فى آخر القايمة تحت «تسجيلات فردية»
       كمجموعة مقفولة بعددها — مش بيتشالوا، كل تسجيل لسه بيوصل منه. */
    var singles = rq ? [] : idxAll.filter(function(x){ return (x.count || 0) <= 1; });
    var idx = rq ? idxAll : idxAll.filter(function(x){ return (x.count || 0) > 1; });
    var openSingles = !!renderSection.singles;
    if (singles.length){ idx = idx.concat([{ __singles: true, n: singles.length }]); if (openSingles) idx = idx.concat(singles); }
    html += '<div class="hint" style="padding:2px 4px 8px"><span id="secCount">' + ar(idxAll.length) + ' قارئ · ' + ar(total) + ' تسجيل</span></div>';
    html += '<div class="list" id="secList"></div></div>';
    view.innerHTML = html;
    var host = document.getElementById('secList');
    /* تحميل بيانات القوايم فى الخلفية — للمستخدم اللى فتح قارئ قبل كده بس،
       عشان الزائر الجديد ما يتحمّلش ١٫٢ ميجا وهو لسه بيتفرج على القايمة */
    setTimeout(function(){
      try {
        if (isOnline() && !window.ALL && localStorage.getItem('qm_all_used')) loadAllData().catch(function(){});
      } catch(e){}
    }, 1500);
    if (host) paintList(host, idx, function(x){
      if (x && x.__singles){
        return '<div class="row" data-singles="1"><div class="body" style="flex:1">' +
          '<div class="nm">تسجيلات فردية</div>' +
          '<div class="meta">' + ar(x.n) + ' قارئ · تسجيل واحد لكل واحد</div></div>' +
          '<div class="chev">' + (openSingles ? '&#9662;' : '&#8249;') + '</div></div>';
      }
      return '<div class="row" data-evrec="' + esc(x.slug) + '" data-sid="radio">' +
        pavHtml(x.name, 'pav-row') +
        '<div class="body"><div class="nm">' + esc(cleanName(x.name)) + '</div>' +
        '<div class="meta">' + ar(x.count || 0) + ' تسجيل</div>' + bioLine(x.slug, x.name) + '</div>' +
        favBtn('rec:radio:' + x.slug, {kind:'rec', name:x.name, slug:x.slug, sid:'radio', secName:'تسجيلات إذاعة القرآن الكريم'}) +
        '<div class="chev">&#8249;</div></div>';
    }, 24);
    if (host) host.addEventListener('click', function(e){
      var t = e.target && e.target.closest ? e.target.closest('[data-singles]') : null;
      if (!t) return;
      e.preventDefault(); e.stopPropagation();
      renderSection.singles = !renderSection.singles;
      render();
    });
    wireRadioGroups();
    loadOnAir();
    return;
  }
  /* groups loaded from json */
  var file = g === 'programs' ? 'programs.json' : (g === 'hours' ? 'hours.json' : null);
  if (g === 'ibtihalat'){
    /* جوه الإذاعة: نفس التابات والهيدر، والقايمة تحتيهم — مفيش شاشة لوحدها */
    html += '<div id="secList"><div class="empty" style="padding:26px"><span class="spin"></span></div></div></div>';
    view.innerHTML = html;
    wireRadioGroups();
    renderMubtahilList();
    return;
  }
  html += '<div id="secList"><div class="empty" style="padding:26px"><span class="spin"></span></div></div></div>';
  view.innerHTML = html;
  wireRadioGroups();
  loadOnAir();
  if (g === 'programs'){
    radioProgramsView(html);
    return;
  }
  fetchJson(secState('radio').base + '/' + file).then(function(d){
    var items = (d && d.items) || [];
    if (rq) items = items.filter(function(it){
      return String((it.title || it.name || it.hour || '')).indexOf(rq) > -1;
    });
    var host = document.getElementById('secList');
    if (!host) return;
    if (!items.length){ host.innerHTML = '<div class="empty" style="padding:26px">' + (rq ? 'مفيش حاجة بالاسم ده' : 'مفيش حاجة هنا لسه') + '</div>'; return; }
    var rows = '';
    items.forEach(function(it, i){
      if (g === 'programs'){
        rows += '<div class="row" data-prog="' + i + '"><div class="body" style="flex:1">' +
          '<div class="nm">' + esc(it.title || '') + '</div>' +
          '<div class="meta">' + esc(arTimeRange(it.from, it.to)) + '</div>' +
          dateLine(it.date || '') + '</div></div>';
      } else {
        var mb = it.size_mb ? ar(Math.round(it.size_mb)) + ' ميجا' : '';
        var arcTitle = arArchiveTitle(it.hour || it.name || '', it.date || '');
        rows += '<div class="row" data-arc="' + esc(it.url) + '" data-arcname="' + esc(arcTitle) + '"' +
          ' data-arcdate="' + esc(it.date || '') + '" data-archour="' + esc(it.hour || '') + '"' +
          ' data-arcsize="' + esc(String(it.size_mb || '')) + '">' +
          '<span class="lplay">&#9654;</span><div class="body" style="flex:1">' +
          '<div class="nm">' + esc(arcTitle) + '</div>' +
          '<div class="meta">' + mb + '</div>' + dateLine(it.date || '') + '</div></div>';
      }
    });
    host.innerHTML = rows;
    Array.prototype.forEach.call(host.querySelectorAll('[data-arc]'), function(el){
      el.addEventListener('click', function(){
        /* الضغط على الساعة بيفتح تفاصيلها: اللى اتذاع فيها برنامج برنامج */
        go('archour', {
          url: el.getAttribute('data-arc'),
          name: el.getAttribute('data-arcname') || '',
          date: el.getAttribute('data-arcdate') || '',
          hour: el.getAttribute('data-archour') || '',
          size: el.getAttribute('data-arcsize') || ''
        });
      });
    });
  }).catch(function(){ var host = document.getElementById('secList'); if (host) host.innerHTML = '<div class="empty" style="padding:26px">مش قادر أجيب القايمة</div>'; });
}
function wireRadioGroups(){
  var qi = document.getElementById('rq');
  if (qi && !qi.__wired){
    qi.__wired = 1;
    qi.addEventListener('input', function(){
      renderSection.q = qi.value;
      reciterFilterApply(qi, document.getElementById('secCount'), 'قارئ');
    });
  }
  Array.prototype.forEach.call(view.querySelectorAll('[data-rg]'), function(el){
    el.addEventListener('click', function(){
      var g = el.getAttribute('data-rg');
      if (g !== renderSection.rg){ renderSection.rmin = ''; }
      renderSection.rg = g;
      render();
    });
  });
  Array.prototype.forEach.call(view.querySelectorAll('[data-live]'), function(el){
    el.addEventListener('click', function(){ playLive(el.getAttribute('data-lname'), el.getAttribute('data-lsub'), el.getAttribute('data-live')); });
  });
}

function renderEventsSection(sid){
  sid = sid || 'events';
  if (!BIOS) loadBios().then(function(){ var c = cur(); if (c.v === 'section') render(); });
  CURSEC = sid;
  if (sid === 'radio'){ return renderRadioGroup(); }
  /* قسم الابتهالات من الرئيسية = مكتبة المبتهلين (data/ibtihalat) وصفحاتها.
     ابتهالات الإذاعة (data/radio/ibtihal.json) مكانها جروب الابتهالات جوه الإذاعة بس. */
  var q = (renderSection.q || '').trim();
  var st = secState(sid);
  if (!st.index.length && !st.tried && isOnline()){
    st.tried = 1;
    loadEventsIndex(sid).then(function(){ var c = cur(); if (c.v === 'section' && c.sid === sid) render(); });
  }
  var idxAll = (st.index || []);
  if (!renderSection.gf) renderSection.gf = {};
  var gf = renderSection.gf[sid] || '';
  var present = genCounts(idxAll, function(x){ return x.name; });
  if (gf && !present[gf]) gf = '';
  var idx = gf ? idxAll.filter(function(x){ return genOf(x.name) === gf; }) : idxAll;
  var html = '';
  var ph = sid === 'ruqyah' ? 'دوّر على قارئ أو رقية…'
    : (sid === 'ibtihalat' ? 'دوّر على منشد أو مبتهل…' : 'دوّر على قارئ…');
  html += '<div class="search"><input id="q" placeholder="' + ph + '" value="' + esc(q) + '"><span class="mag">&#9906;</span></div>';
  html += clearQChip(q);
  if (sid === 'radio' && !q){ html += renderLive(); radioApiSync(); }
  if (st.remoteMissing && !q){
    html += '<div class="empty" style="padding:26px 16px"><span class="big">&#9888;</span>' +
      'تسجيلات القسم ده لسه مش مرفوعة على السيرفر.<br><span style="font-size:.85em">القايمة جاهزة، والمقاطع هتفتح أول ما تترفع.</span></div>';
    view.innerHTML = html;
    return;
  }
  if (!idx.length){
    var msg = q ? 'مفيش حد بالاسم ده' : (st.index.length || !isOnline() ? 'بنجهّز تسجيلات القسم ده.<br><span style="font-size:.85em">هتظهر هنا أول ما توصل.</span>' : '<span class="spin"></span>بنحمّل القايمة…');
    html += '<div class="empty" style="padding:26px 16px"><span class="big">&#9834;</span>' + msg + '</div>';
  } else {
    var total = 0; idx.forEach(function(x){ total += (x.count || 0); });
    html += genChips(present, gf, 'gen');
    html += '<div class="hint" style="padding:2px 4px 8px;display:flex;align-items:center;gap:8px">' +
      '<span id="secCount">' + ar(idx.length) + ' قارئ · ' + ar(total) + ' مقطع</span>' + '</div>';
    html += '<div class="list" id="secList"></div>';
  }
  view.innerHTML = html;
  Array.prototype.forEach.call(view.querySelectorAll('[data-live]'), function(el){
    el.addEventListener('click', function(){ playLive(el.getAttribute('data-lname'), el.getAttribute('data-lsub'), el.getAttribute('data-live')); });
  });
  var host = document.getElementById('secList');
  if (host) paintList(host, idx, function(x){
    if (x.local) return '<div class="row" data-go="reciter" data-short="1" data-rid="' + x.local + '">' +
      pavHtml(x.name, 'pav-row') +
      '<div class="body"><div class="nm">' + esc(cleanName(x.name)) + '</div>' +
      '<div class="meta">' + ar(x.count || 0) + ' مقطع · المصحف الكامل</div></div>' +
      favBtn('rec:moshaf:' + x.local, {kind:'rec', name:x.name, slug:'', sid:'moshaf', secName:'المصحف الكامل'}) +
      '<div class="chev">&#8249;</div></div>';
    return '<div class="row" data-evrec="' + esc(x.slug) + '" data-sid="' + esc(sid) + '">' +
      pavHtml(x.name, 'pav-row') +
      '<div class="body"><div class="nm">' + esc(cleanName(x.name)) + '</div>' +
      '<div class="meta">' + ar(x.count || 0) + ' مقطع</div>' + bioLine(x.slug, x.name) + '</div>' +
      favBtn('rec:' + sid + ':' + x.slug, {kind:'rec', name:x.name, slug:x.slug, sid:sid, secName:secMeta(sid).t}) +
      '<div class="chev">&#8249;</div></div>';
  }, 24);
  wireReciterFilter($('#q'), document.getElementById('secCount'), 'قارئ');
  if (!q){
  }
}

function moshafStyle(label, form){
  if (form === 'mujawwad') return 'moj';
  if (form === 'qiraat') return 'qiraat';
  if (form === 'murattal') return 'mur';
  if (/المجود/.test(label)) return 'moj';
  if (/قالون|ورش|الدوري|شعبة|يعقوب|قراءة/.test(label)) return 'qiraat';
  return 'mur';
}
var STYLES = [ { k:'mur', n:'مرتل' }, { k:'moj', n:'مجود' }, { k:'qiraat', n:'قراءات' } ];
function renderReciter(rid){
  var rec = reciterById(rid);
  var shortMode = !!(cur() && cur().short);
  if (shortMode) setTop('مقاطع قصيرة — ' + rec.name, 'أقل من ٥ دقايق', true);
  else setTop(rec.name, 'المصحف الكامل', true);
  /* رسم فورى من الفهرس الموجود فى الذاكرة — الشاشة ما تستناش النت */
  var full0 = (rec.moshafs || []).filter(function(m){ return m.count >= 114; });
  var mb0 = 0; full0.forEach(function(m){ mb0 += (m.mb || 0); });
  view.innerHTML = '<div class="rhead rh-pav" id="recHead">' + pavHtml(rec.name, 'pav-big') + '<div class="rh-body">' +
    '<h2>' + esc(rec.name) + '</h2>' +
    '<div class="sub">' + (shortMode ? 'أقل من ٥ دقايق' : (ar(full0.length) + ' مصحف كامل · ' + fmtMB(mb0))) + '</div>' +
    '</div>' + favBtn('rec:moshaf:' + rid, {kind:'rec', name:rec.name, slug:'', sid:'moshaf', secName:'المصحف الكامل'}) + '</div>' +
    '<div id="recBody"><div class="empty" style="padding:18px"><span class="spin"></span>بجيب السور…</div></div>';
  restoreScroll();
  loadReciter(rid).then(function(){
    var full = rec.moshafs.filter(function(m){ return m.count >= 114; });
    var avail = {};
    full.forEach(function(m){ avail[moshafStyle(m.label, m.form)] = 1; });
    var filt = renderReciter.f || 0;
    if (filt && !avail[filt]) filt = 0;
    var q = (renderReciter.q || '').trim();
    var mb = 0;
    full.forEach(function(m){ mb += m.mb; });
    var headHtml = '<div class="rhead rh-pav" id="recHead">' + pavHtml(rec.name, 'pav-big') + '<div class="rh-body">' +
      '<h2>' + esc(rec.name) + '</h2>' +
      '<div class="sub">' + (shortMode ? shortInfo(rid) : (ar(full.length) + ' مصحف كامل · ' + fmtMB(mb))) + '</div>' +
      '<div class="chips"><button class="chip' + (filt ? '' : ' on') + '" data-style="0">الكل</button>' +
      STYLES.filter(function(st){ return avail[st.k]; }).map(function(st){
        return '<button class="chip' + (filt === st.k ? ' on' : '') + '" data-style="' + st.k + '">' + st.n + '</button>';
      }).join('') + '</div></div>' + favBtn('rec:moshaf:' + rid, {kind:'rec', name:rec.name, slug:'', sid:'moshaf', secName:'المصحف الكامل'}) + '</div>';
    /* الهيدر بيتستبدل مكانه — مينفعش يترسم تانى جوه recBody فيطلع كارتين فوق بعض */
    var oldHead = document.getElementById('recHead');
    if (oldHead){ oldHead.outerHTML = headHtml; }
    else { view.insertAdjacentHTML('afterbegin', headHtml); }
    var html = '<div class="search"><input id="q2" placeholder="دوّر على سورة…" value="' + esc(q) + '"><span class="mag">&#9906;</span></div>';
    var shown = full.filter(function(m){ return !filt || moshafStyle(m.label, m.form) === filt; });
    shown.forEach(function(m){
      html += '<div class="sec-title" style="margin-top:14px">' + esc(m.label) +
        (m.kbps ? ' <span style="font-size:.8em;font-weight:400;color:var(--muted)">' + ar(m.kbps) + ' ك.ب/ث</span>' : '') + '</div>';
      if (m.note) html += '<div class="hint" style="padding:0 4px 6px;line-height:1.7">' + esc(m.note) + '</div>';
      html += '<div class="list" data-mid="' + esc(m.mid) + '"></div>';
    });
    if (!shown.length) html += '<div class="empty">مفيش مصاحف فى الفلتر ده</div>';
    var rb = document.getElementById('recBody');
    if (rb){ rb.innerHTML = html; }
    else { var oh = document.getElementById('recHead'); if (oh && oh.parentNode) oh.parentNode.removeChild(oh); view.innerHTML = headHtml + html; }
    restoreScroll();
    /* السور بترسم على دفعات: أول ٣٠ سورة فورًا والباقى بعد كده — الشاشة ما تتجمّدش */
    var hosts = Array.prototype.slice.call(document.querySelectorAll('#recBody .list[data-mid]'));
    hosts.forEach(function(h0){
      var mid = h0.getAttribute('data-mid');
      var items = (RECS[rid] && RECS[rid].surahs) || [];
      items = items.slice().sort(function(a, b){ return arCmp(surahName(a[0]), surahName(b[0])); });
      paintSurahList(h0, items, rid, mid, q, 30);
    });
    var q2 = $('#q2');
    if (q2){
      Array.prototype.forEach.call(document.querySelectorAll('.list'), function(l){ liveFilter(q2, l, '.row'); });
    }
    /* لو جايين من نتيجة «موجود على جهازك»: السطر يتعلّم تانى بعد الرسم ويترجع له */
    if (HIT && HIT.rid === rid){
      var tries2 = 0;
      (function reMark(){
        tries2++;
        var r2 = document.querySelector('.row[data-rid="' + rid + '"][data-n="' + HIT.n + '"]');
        if (r2){
          r2.classList.add('hitseg'); r2.setAttribute('data-hitseg','1');
          var mt = r2.querySelector('.meta');
          if (mt && mt.textContent.indexOf('الدقيقة') < 0) mt.textContent = 'الدقيقة ' + mFmt(HIT.at) + ' · ' + mt.textContent;
          try { r2.scrollIntoView({ block: 'center' }); } catch(e){}
          return;
        }
        if (tries2 < 30) setTimeout(reMark, 150);
      })();
    }
  }).catch(function(){ view.innerHTML = '<div class="empty">مش قادر أحمّل البيانات</div>'; });
}

/* ملخص المقاطع القصيرة لقارئ من بيانات المصحف المحلى */
function shortInfo(rid){
  var data = RECS[rid];
  if (!data) return 'أقل من ٥ دقايق';
  var n = 0, bytes = 0;
  data.surahs.forEach(function(row){
    row[1].forEach(function(x){
      if ((x[2] || 0) < 300){ n++; bytes += (x[1] || 0); }
    });
  });
  return ar(n) + ' مقطع قصير · ' + fmtSize(bytes);
}

/* فلترة فورية فى المكان — من غير نت ومن غير إعادة رسم */
/* فلتر القراء: بيفلتر الصفوف فى مكانها (مش بيعيد رسم الشاشة كل حرف)،
   وبيطابق بالعربى المطبَّع (ى/ي، ة/ه، الهمزات، التشكيل، الأرقام الهندية). */
/* فهرس موحّد لكل القراء فى كل الأقسام — بيتحسب مرة واحدة، وكل اسم متطبَّع
   مرة واحدة كمان، عشان الفلتر يبقى فورى على أى موبايل. */
var FILT_IDX = null;
function filtIndex(){
  if (FILT_IDX) return FILT_IDX;
  var out = [];
  var push = function(list, sid, secName, kind){
    (list || []).forEach(function(x){
      if (!x || !x.name) return;
      out.push({ name: x.name, slug: x.slug || '', rid: x.id || 0, sid: sid, secName: secName,
                 kind: kind, count: x.count || 0, n: lfNorm(x.name) });
    });
  };
  var ms = (IDX && IDX.reciters ? IDX.reciters : []).filter(function(r){
    return r.moshafs && r.moshafs.some(function(m){ return m.count >= 114; });
  });
  push(ms.map(function(r){
    var full = (r.moshafs || []).filter(function(m){ return m.count >= 114; }).length;
    return { name: r.name, id: r.id, slug: '', count: full };
  }), 'moshaf', 'المصحف الكامل', 'moshaf');
  GSEC_ORDER.forEach(function(p){ push(secIndex(p[0]) || [], p[0], p[1], 'ev'); });
  FILT_IDX = out;
  return out;
}
function reciterFilterApply(input, countEl, unit){
  var raw = (input.value || '').trim();
  var q = lfNorm(raw.replace(/^(الشيخ|القارئ|الشيخه|الدكتور|دكتور|الحاج|الاستاذ|الأستاذ)\s*/g, '').trim());
  var qc = q.replace(/\s+/g, '');
  var box = input.closest ? input.closest('.search') : null;
  if (!box || !box.parentNode) return;
  var panel = document.getElementById('filterPanel');
  if (!panel){
    panel = document.createElement('div');
    panel.id = 'filterPanel';
    box.parentNode.insertBefore(panel, box.nextSibling);
  }
  if (!q){
    panel.innerHTML = '';
    panel.hidden = true;
    var n0 = panel.nextElementSibling;
    while (n0){ n0.hidden = false; n0 = n0.nextElementSibling; }
    if (countEl) countEl.textContent = (countEl.__orig === undefined ? '' : countEl.__orig);
    return;
  }
  /* القايمة بتيجى من كل الأقسام: كل قارئ اسمه فيه اللى كتبته = صف لوحده */
  var all = filtIndex(), hits = [];
  for (var i = 0; i < all.length; i++){
    var x = all[i];
    if (x.n.indexOf(q) > -1 || (qc && x.n.replace(/\s+/g, '').indexOf(qc) > -1)) hits.push(x);
  }
  var html = '<div class="hint" style="padding:2px 4px 8px"><span id="secCount">' +
    ar(hits.length) + ' قارئ بالاسم ده</span></div>';
  if (!hits.length){
    html += '<div class="empty" style="padding:22px 12px"><span class="big">&#9906;</span>مفيش قارئ بالاسم ده</div>';
  } else {
    html += '<div class="list">';
    hits.slice(0, 120).forEach(function(x){
      html += '<div class="row"' +
        (x.kind === 'moshaf'
          ? ' data-go="reciter" data-rid="' + x.rid + '"'
          : ' data-go="evreciter" data-slug="' + esc(x.slug) + '" data-sid="' + esc(x.sid) + '"') + '>' +
        pavHtml(x.name, 'pav-row') +
        '<div class="body"><div class="nm">' + esc(cleanName(x.name)) + '</div>' +
        '<div class="meta">' + esc(x.secName) + ' · ' + ar(x.count || 0) + (x.kind === 'moshaf' ? ' مصحف' : ' مقطع') + '</div></div>' +
        '<div class="chev">&#8249;</div></div>';
    });
    html += '</div>';
    if (hits.length > 120) html += '<div class="hint" style="padding:8px 4px">بيظهر أول ١٢٠ — اكتب حرف زيادة</div>';
  }
  panel.innerHTML = html;
  panel.hidden = false;
  var n = panel.nextElementSibling;
  while (n){ n.hidden = true; n = n.nextElementSibling; }
  var ce = document.getElementById('secCount');
  if (ce) ce.textContent = ar(hits.length) + ' قارئ بالاسم ده';
}
function wireReciterFilter(input, countEl, unit){
  if (!input || input.__rw) return;
  input.__rw = 1;
  if (countEl && countEl.__orig === undefined) countEl.__orig = countEl.textContent;
  var t = 0;
  var run = function(){ reciterFilterApply(input, countEl, unit); };
  input.addEventListener('input', function(){
    renderSection.q = input.value;
    clearTimeout(t);
    t = setTimeout(run, 50);
  });
  /* الصفوف بتترسم على دفعات — بعد كل دفعة بنعيد تطبيق الفلتر */
  Array.prototype.forEach.call(document.querySelectorAll('.list'), function(h){
    h.__lf = run;
  });
  if (input.value) run();
}
function lfNorm(v){
  return String(v == null ? '' : v)
    .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627')
    .replace(/\u0649/g, '\u064A')
    .replace(/\u0629/g, '\u0647')
    .replace(/[\u0660-\u0669]/g, function(d){ return String('\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669'.indexOf(d)); })
    .replace(/[\u06F0-\u06F9]/g, function(d){ return String('\u06F0\u06F1\u06F2\u06F3\u06F4\u06F5\u06F6\u06F7\u06F8\u06F9'.indexOf(d)); })
    .toLowerCase();
}
/* يخفى عناوين المجموعات اللى فضلت من غير صفوف ظاهرة */
function lfTidyGroups(){
  if (typeof view === 'undefined' || !view) return;
  var titles = view.querySelectorAll('.sec-title');
  for (var i = 0; i < titles.length; i++){
    var t = titles[i];
    if (t.id && t.id.indexOf('lfCount_') === 0) continue;
    var n = t.nextElementSibling, list = null, hint = null;
    while (n){
      if (n.classList && n.classList.contains('list')){ list = n; break; }
      if (n.classList && n.classList.contains('sec-title')) break;
      if (n.classList && n.classList.contains('hint')) hint = n;
      n = n.nextElementSibling;
    }
    if (!list) continue;
    var any = false, rows = list.querySelectorAll('.row');
    for (var j = 0; j < rows.length; j++){ if (rows[j].style.display !== 'none'){ any = true; break; } }
    t.style.display = any ? '' : 'none';
    if (hint) hint.style.display = any ? '' : 'none';
  }
}
function liveFilter(input, host, rowSel){
  if (!input || !host) return;
  rowSel = rowSel || '.row';
  var emptyId = 'lfEmpty_' + host.id;
  var apply = function(){
    var q = lfNorm((input.value || '').trim());
    var isNum = !!q && /^[0-9]+$/.test(q);
    var rows = host.querySelectorAll(rowSel);
    var shown = 0;
    for (var i = 0; i < rows.length; i++){
      var r = rows[i];
      var ok;
      if (!q){
        ok = true;
      } else if (isNum){
        var dn = r.getAttribute('data-n');
        if (dn !== null && dn !== ''){
          ok = String(dn) === String(parseInt(q, 10));
        } else {
          if (r.__lf == null) r.__lf = lfNorm(r.textContent);
          ok = r.__lf.indexOf(q) > -1;
        }
      } else {
        if (r.__lf == null) r.__lf = lfNorm(r.textContent);
        ok = r.__lf.indexOf(q) > -1;
      }
      r.style.display = ok ? '' : 'none';
      if (ok) shown++;
    }
    var em = document.getElementById(emptyId);
    if (!shown && q){
      if (!em){
        em = document.createElement('div');
        em.id = emptyId; em.className = 'empty';
        em.style.padding = '18px 12px';
        em.textContent = 'مفيش نتايج';
        host.parentNode.insertBefore(em, host.nextSibling);
      }
      em.hidden = false;
    } else if (em) em.hidden = true;
    var ce = document.getElementById('lfCount_' + host.id);
    if (ce) ce.textContent = ar(shown) + (ce.getAttribute('data-total') ? ' \u0645\u0646 ' + ce.getAttribute('data-total') : '') + ' \u0645\u0642\u0637\u0639';
    lfTidyGroups();
  };
  host.__lf = apply;
  input.addEventListener('input', apply);
  if (input.value) apply();
}
/* صف سورة واحد — نفس شكل surahRows بالظبط، بس منفصل عشان نقدر نرسم على دفعات */
function surahRowHtml(rid, row, filt, q){
  var n = row[0], recs = row[1] || [];
  if (filt) recs = recs.filter(function(x){ return String(x[0]) === String(filt); });
  if (cur() && cur().short) recs = recs.filter(function(x){ return (x[2] || 0) < 300; });
  if (!recs.length) return '';
  var nm = surahName(n);
  if (q){
    var qq = String(q).replace(/[٠-٩]/g, function(d){ return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }).trim();
    var numOk = qq && /^[0-9]+$/.test(qq) && String(n).indexOf(qq) === 0;
    var nameOk = nm.indexOf(q) > -1 || nm.indexOf(qq) > -1;
    if (!numOk && !nameOk) return '';
  }
  var mb = 0, cnt = recs.length;
  recs.forEach(function(x){ mb += x[1]; });
  return '<div class="row" data-go="surah" data-rid="' + rid + '" data-n="' + n + '">' +
    '<div class="num">' + ar(n) + '</div>' +
    '<div class="body"><div class="nm">سورة ' + esc(nm) + '</div>' +
    '<div class="meta">' + (cnt > 1 ? ar(cnt) + ' تسجيلات' : 'تسجيل واحد') + ' · ' + fmtSize(mb) + '</div></div>' +
    '<div class="chev">&#8249;</div></div>';
}
function paintSurahList(host, items, rid, mid, q, first){
  if (!host) return;
  var n = items.length, i = 0;
  var render = function(from, count){
    var out = '';
    var end = Math.min(from + count, n);
    for (var k = from; k < end; k++){
      var h = surahRowHtml(rid, items[k], mid, q);
      if (h) out += h;
    }
    return out;
  };
  host.innerHTML = render(0, first);
  i = Math.min(first, n);
  if (i >= n) return;
  var step = function(){
    if (!document.body.contains(host)) return;
    host.insertAdjacentHTML('beforeend', render(i, 60));
    i += 60;
    if (i < n) setTimeout(step, 0);
  };
  setTimeout(step, 30);
}
function surahRows(rid, filt, q){
  var data = RECS[rid];
  var rec = reciterById(rid);
  var shortMode = !!(cur() && cur().short);
  var out = '';
  var rowsS = data.surahs.slice().sort(function(a, b){ return arCmp(surahName(a[0]), surahName(b[0])); });
  rowsS.forEach(function(row){
    var n = row[0], recs = row[1];
    if (filt) recs = recs.filter(function(x){ return x[0] === filt; });
    if (shortMode) recs = recs.filter(function(x){ return (x[2] || 0) < 300; });
    if (!recs.length) return;
    var nm = surahName(n);
    if (q){
      var qq = String(q).replace(/[٠-٩]/g, function(d){ return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); }).trim();
      var numOk = qq && /^[0-9]+$/.test(qq) && String(n).indexOf(qq) === 0;
      var nameOk = nm.indexOf(q) > -1 || nm.indexOf(qq) > -1;
      if (!numOk && !nameOk) return;
    }
    var mb = 0, cnt = recs.length;
    recs.forEach(function(x){ mb += x[1]; });
    out += '<div class="row" data-go="surah" data-rid="' + rid + '" data-n="' + n + '">' +
      '<div class="num">' + ar(n) + '</div>' +
      '<div class="body"><div class="nm">سورة ' + esc(nm) + '</div>' +
      '<div class="meta">' + (cnt > 1 ? ar(cnt) + ' تسجيلات' : 'تسجيل واحد') + ' · ' + fmtSize(mb) + '</div></div>' +
      '<div class="chev">&#8249;</div></div>';
  });
  if (!out) out = '<div class="empty" style="padding:18px 12px">مفيش نتايج</div>';
  return out;
}

function eventsBlock(rec, q){
  var evs = eventsOf(rec.name);
  if (!evs.length){
    return '<div class="empty" style="padding:22px 16px"><span class="big">&#9834;</span>' +
      'لسه مفيش تسجيلات حفلات أو نوادر لهذا القارئ.<br><span style="font-size:.85em">' +
      '(الحفلات والعزاء وقرآن الفجر والجمعة بتتضاف هنا لما تتجمع من المصادر.)</span></div>';
  }
  var out = '';
  evs.forEach(function(e){
    var title = e.title || '';
    if (q && (title + ' ' + (e.type || '') + ' ' + (e.place || '')).indexOf(q) === -1) return;
    var facts = [];
    if (e.type) facts.push(e.type);
    if (e.place) facts.push(e.place);
    if (e.date) facts.push(e.date);
    out += eventCard(e);
  });
  return out || '<div class="empty">مفيش نتايج</div>';
}

function renderSurah(rid, n){
  var rec = reciterById(rid);
  setTop('سورة ' + surahName(n), rec.name, true);
  view.innerHTML = '<div class="empty">…</div>';
  loadReciter(rid).then(function(){
    var row = null;
    RECS[rid].surahs.forEach(function(r){ if (r[0] === n) row = r; });
    var html = '<div class="sec-title">التسجيلات المتاحة لسورة ' + esc(surahName(n)) + ' — ' + ar(row[1].length) + '</div>';
    row[1].forEach(function(x){
      var mid = x[0], size = x[1], dur = x[2];
      var m = moshafOf(rec, mid);
      var key = keyOf(rid, mid, n);
      var isDl = !!DL[key];
      html += '<div class="rec" data-key="' + key + '">' +
        '<div class="top"><div style="flex:1"><div class="label">' + esc(m.label) + '</div>' +
        '<div class="facts"><span class="fn">' + esc(surahName(n)) + '</span><span>' + fmtSize(size) + '</span><span>' + fmtDur(dur) + '</span>' +
        (isDl ? '<span class="done-tag">&#10003; محمّل داخل البرنامج</span>' : '') + '</div></div></div>' +
        '<div class="actions">' +
        '<button class="btn ghost" data-act="prev"><span class="ic">&#9654;</span>معاينة</button>' +
        '<button class="btn ghost" data-act="full"><span class="ic">&#9654;</span>تشغيل أونلاين</button>' +
        '<button class="btn' + (isDl ? ' ghost' : '') + '" data-act="dl"><span class="pct" style="position:relative;z-index:1">' + (isDl ? 'محمّل' : 'تحميل') + '</span><span class="bar" style="position:absolute;inset-inline-start:0;top:0;bottom:0;width:0;background:var(--accent-soft)"></span></button>' +
        '</div></div>';
    });
    view.innerHTML = html;
    paintAll();
  }).catch(function(){
    /* لو بيانات القارئ ما وصلتش (نت قطع / all.js مش متاح) الشاشة ما تفضلش «…» */
    view.innerHTML = '<div class="empty" style="padding:26px 16px"><span class="big">&#9888;</span>' +
      'مش قادر أحمّل بيانات القارئ ده.<br><span style="font-size:.85em">اتأكد من النت وجرّب تانى.</span></div>' +
      '<div style="padding:0 16px 20px"><button class="btn primary" data-act="retry" style="width:100%">جرّب تانى</button></div>';
  });
}
function bindQueue(){
  Array.prototype.forEach.call(document.querySelectorAll('[data-qact]'), function(b){
    b.addEventListener('click', function(){
      var k = b.getAttribute('data-qk'), a = b.getAttribute('data-qact');
      if (a === 'pause') dlPause(k);
      else if (a === 'resume') dlResume(k);
      else dlCancel(k);
    });
  });
}
function paintAll(){ Object.keys(DL).forEach(function(k){ if (PROG[k] === undefined) return; paintDownload(k); }); Object.keys(PROG).forEach(paintDownload); }

function renderDownloads(){
  try { renderDownloadsInner(); } catch(err){
    try { console.log('downloads error: ' + (err && err.message)); } catch(e){}
    try {
      view.innerHTML = '<div class="empty" style="padding:26px 16px"><span class="big">&#8681;</span>' +
        'تعذّر قراءة قايمة التحميلات.<br><span style="font-size:.85em">جرّب تفتح الصفحة تانى.</span></div>';
    } catch(e2){}
  }
}
function evLabelFor(key){
  if (!key || key.indexOf('ev_') !== 0) return '';
  var e = evById(key.slice(3));
  return e ? evPlayTitle(e) : '';
}
function renderDownloadsInner(){
  setTop('التحميلات', 'المقاطع اللى نزّلتها جوه البرنامج', false);
  dlRestore();
  var keys = Object.keys(DL);
  var act = Object.keys(DLI).filter(function(k){
    var st = DLI[k].state;
    return st === 'running' || st === 'paused' || st === 'waiting' || st === 'failed';
  });
  var qhtml = '';
  if (act.length){
    qhtml = '<div class="card"><div class="line"><div><div class="lbl">طابور التحميل</div>' +
      '<div class="hint">' + ar(act.length) + ' فى الطابور · بينزل ' + ar(DLMAX) + ' فى نفس الوقت</div></div></div>';
    act.forEach(function(k){
      var d = DLI[k] || {};
      var st = d.state;
      var nm = dlLabel(k) || 'مقطع';
      var label = st === 'running' ? 'بينزل' : st === 'paused' ? 'متوقف' : st === 'waiting' ? 'فى الطابور' : 'فشل';
      qhtml += '<div class="qrow" data-qkey="' + k + '" style="padding:10px 0;border-top:1px solid var(--line)">' +
        '<div style="display:flex;justify-content:space-between;gap:8px;align-items:center">' +
        '<div style="flex:1"><div class="label" style="font-size:.95em">' + esc(nm) + '</div>' +
        '<div class="qmeta hint" style="font-size:.8em">' + (st === 'failed' ? esc(d.note || 'فشل') : esc(dlText(k) || label)) + '</div></div>' +
        '<span class="chip" style="font-size:.75em">' + label + '</span></div>' +
        '<div style="height:6px;background:var(--line);border-radius:99px;margin:8px 0;overflow:hidden">' +
        '<div style="height:100%;width:' + (d.pct || 0) + '%;background:var(--accent)"></div></div>' +
        '<div class="qbtns">' +
        (st === 'running' ? '<button class="icobtn" data-qact="pause" data-qk="' + k + '" aria-label="وقف التحميل" title="وقف التحميل">&#10074;&#10074;</button>' : '') +
        (st === 'paused' || st === 'failed' ? '<button class="icobtn" data-qact="resume" data-qk="' + k + '" aria-label="كمّل التحميل" title="كمّل التحميل">&#9654;</button>' : '') +
        '<button class="icobtn" data-qact="cancel" data-qk="' + k + '" aria-label="إلغاء التحميل" title="إلغاء التحميل">&#10005;</button>' +
        '</div></div>';
    });
    qhtml += '</div>';
  }
  if (!keys.length){
    if (qhtml){ view.innerHTML = qhtml; bindQueue(); return; }
    view.innerHTML = '<div class="empty"><span class="big">&#8681;</span>لسه مفيش مقاطع محمّلة.<br>افتح أى قارئ واختار سورة واضغط «تحميل».</div>';
    return;
  }
  var total = 0;
  keys.forEach(function(k){ var v = DL[k]; total += (typeof v === 'number' ? v : ((v && (v.size || v.bytes)) || 0)); });
  var html = qhtml + '<div class="card"><div class="line"><div><div class="lbl">إجمالى المحمّل</div><div class="hint">' + ar(keys.length) + ' مقطع</div></div><b>' + fmtSize(total) + '</b></div></div>';
  var q = (renderDownloads.q || '').trim();
  html += '<div class="search"><input id="qdl" placeholder="دوّر على سورة أو قارئ…" value="' + esc(q) + '"><span class="mag">&#9906;</span></div>';
  var shown = 0;
  html += '<div class="list">';
  keys.sort().forEach(function(k){
    if (k.indexOf('ev_') === 0){
      var lbl = dlLabel(k) || 'مقطع';
      if (q && lbl.indexOf(q) === -1) return;
      shown++;
      var szv = (typeof DL[k] === 'number') ? DL[k] : 0;
      html += '<div class="rec" data-key="' + k + '">' +
        '<div class="top"><div style="flex:1"><div class="label">' + esc(lbl) + '</div>' +
        '<div class="facts"><span>' + fmtSize(szv) + '</span><span>محمّل داخل البرنامج</span></div></div></div>' +
        '<div class="actions">' +
        '<button class="btn primary" data-act="evplaylocal"><span class="ic">&#9654;</span>تشغيل من الجهاز</button>' +
        '<button class="btn tiny" data-act="evdel"><span class="ic">&#128465;</span></button>' +
        '</div></div>';
      return;
    }
    var p = k.split('_'); var rid = parseInt(p[0],10), mid = parseInt(p[1],10), n = parseInt(p[2],10);
    var rec = reciterById(rid); if (!rec) return;
    var m = moshafOf(rec, mid); if (!m) return;
    if (q && (surahName(n) + ' ' + rec.name + ' ' + m.label).indexOf(q) === -1) return;
    shown++;
    html += '<div class="rec" data-key="' + k + '">' +
      '<div class="top"><div style="flex:1"><div class="label">سورة ' + esc(surahName(n)) + '</div>' +
      '<div class="facts"><span>' + esc(rec.name) + '</span><span>' + esc(m.label) + '</span><span>' + fmtSize(DL[k]||0) + '</span></div></div></div>' +
      '<div class="actions">' +
      '<button class="btn primary" data-act="play"><span class="ic">&#9654;</span>تشغيل</button>' +
      '<button class="btn gold slim" data-act="save"><span class="ic">&#8681;</span>حفظ فى الموبايل</button>' +
      '<button class="btn tiny" data-act="del"><span class="ic">&#128465;</span></button>' +
      '</div></div>';
  });
  html += '</div>';
  if (q && !shown) html += '<div class="empty">مفيش نتايج بالاسم ده</div>';
  view.innerHTML = html;
  bindQueue();
  var qd = $('#qdl');
  if (qd) qd.addEventListener('input', function(){
    renderDownloads.q = qd.value;
    var pos = qd.selectionStart;
    render();
    var n2 = $('#qdl');
    if (n2){ n2.focus(); try { n2.setSelectionRange(pos, pos); } catch(e){} }
  });
}


/* ---------------- بصمة صوت ---------------- */
var FPBASE = window.FP_BASE || 'https://mahmoudnagy486.github.io/quraa/data/fp';
var FPS = { idx: null, packs: {}, busy: '', msg: '', res: null };
var FP_RULE = { votes: 3, frames: 2, ratio: 1.5 };

function fpIndex(){
  if (FPS.idx) return Promise.resolve(FPS.idx);
  return fetchJson(FPBASE + '/index.json').then(function(d){
    FPS.idx = (d && d.packs) || [];
    return FPS.idx;
  }).catch(function(){ FPS.idx = []; return FPS.idx; });
}
function fpPackKey(f){ return 'fp:' + f; }
function fpPackReady(f){
  return DB.get(fpPackKey(f)).then(function(hit){ FPS.packs[f] = hit ? 1 : 0; return !!hit; }).catch(function(){ return false; });
}
function fpDownloadPack(entry){
  FPS.busy = 'dl:' + entry.file; FPS.msg = 'بينزّل باك ' + entry.reciter + '…'; render();
  return fetch(FPBASE + '/' + entry.file).then(function(r){
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.arrayBuffer();
  }).then(function(buf){
    return DB.put(fpPackKey(entry.file), buf).then(function(){
      FPS.packs[entry.file] = 1; FPS.busy = ''; FPS.msg = ''; toast('الباك اتنزّل'); render();
    });
  }).catch(function(){
    FPS.busy = ''; FPS.msg = ''; toast('مش قادر أنزّل الباك — اتأكد من النت'); render();
  });
}
function fpDeletePack(entry){ DB.del(fpPackKey(entry.file)); FPS.packs[entry.file] = 0; render(); }

function fpSearch(pcm){
  var q = FP.fingerprint(pcm).hashes;
  var votes = {}, frames = {};
  var names = Object.keys(FPS.packs).filter(function(f){ return FPS.packs[f]; });
  return Promise.all(names.map(function(f){
    return DB.get(fpPackKey(f)).then(function(buf){
      if (!buf) return null;
      var dv = new DataView(buf), n = dv.getUint32(4, true);
      var keys = new Uint32Array(n), vals = new Uint32Array(n);
      for (var i = 0; i < n; i++){ keys[i] = dv.getUint32(16 + i*8, true); vals[i] = dv.getUint32(20 + i*8, true); }
      for (var k = 0; k < q.length; k += 2){
        var h = q[k], t = q[k+1];
        var lo = 0, hi = n - 1, pos = -1;
        while (lo <= hi){ var mid = (lo + hi) >> 1; var v = keys[mid];
          if (v === h){ pos = mid; break; } else if (v < h) lo = mid + 1; else hi = mid - 1; }
        if (pos < 0) continue;
        var a = pos; while (a > 0 && keys[a-1] === h) a--;
        for (var i2 = a; i2 < n && keys[i2] === h; i2++){
          var pay = vals[i2], song = pay >>> 18, ts = pay & 0x3ffff;
          var key = f + '#' + song + '#' + (ts - t);
          votes[key] = (votes[key] || 0) + 1;
          if (!frames[key]) frames[key] = {};
          frames[key][t] = 1;
        }
      }
    });
  })).then(function(){
    var ranked = Object.keys(votes).map(function(k){ return [k, votes[k], Object.keys(frames[k]).length]; })
      .sort(function(a,b){ return b[1]-a[1]; });
    if (!ranked.length) return { ok:false, votes:0, frames:0, second:0, hashes: q.length/2 };
    var top = ranked[0];
    var topSong = top[0].split('#').slice(0,2).join('#');
    var other = 0;
    ranked.forEach(function(r){ var s2 = r[0].split('#').slice(0,2).join('#'); if (s2 !== topSong && r[1] > other) other = r[1]; });
    var ok = top[1] >= FP_RULE.votes && top[2] >= FP_RULE.frames && top[1] >= FP_RULE.ratio * Math.max(1, other);
    var offFrames = parseInt(String(top[0]).split('#')[2], 10) || 0;
    return { ok: ok, votes: top[1], frames: top[2], second: Math.round(offFrames * 32 / 1000),
             other: other, hashes: q.length/2, key: top[0] };
  });
}
function fpDecode(ab){
  var AC = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  var ctx = new AC(1, 8000, 8000);
  return new Promise(function(res, rej){
    ctx.decodeAudioData(ab, function(buf){ res(buf.getChannelData(0)); }, function(e){ rej(e); });
  });
}
function fpSongInfo(key){
  var parts = key.split('#'), file = parts[0], song = parseInt(parts[1], 10);
  var e = (FPS.idx || []).filter(function(x){ return x.file === file; })[0];
  return { file: file, song: song, reciter: e ? e.reciter : '', from: e ? (e.from || 1) : 1,
           section: (e && e.section) || 'events' };
}
function fpSongMeta(file, song){
  var key = 'fpmeta:' + file;
  var load = function(){
    if (FPS.meta && FPS.meta[file]) return Promise.resolve(FPS.meta[file]);
    return fetchJson(FPBASE + '/' + file.replace(/\.bin$/, '.json')).then(function(d){
      FPS.meta = FPS.meta || {}; FPS.meta[file] = (d && d.songs) || [];
      return FPS.meta[file];
    }).catch(function(){ return []; });
  };
  return load().then(function(list){
    var hit = list.filter(function(x){ return x.i === song; })[0];
    return hit || null;
  });
}
function fpRun(ab, label){
  FPS.busy = 'search'; FPS.msg = 'بيسمع ويقارن…'; FPS.res = null;
  FPS.q = { name: label || '', dur: 0 };
  render();
  fpDecode(ab).then(function(pcm){
    if (FPS.q) FPS.q.dur = Math.round(pcm.length / FP.SR);
    return fpSearch(pcm).then(function(r){
      FPS.busy = ''; FPS.msg = '';
      if (r.ok){
        var info = fpSongInfo(r.key);
        FPS.res = { ok:true, votes:r.votes, frames:r.frames, reciter: info.reciter, songNo: info.from + info.song,
                    file: info.file, song: info.song, section: info.section };
        fpSongMeta(info.file, info.song).then(function(m){
          if (m){ FPS.res.title = m.title; FPS.res.dur = m.dur; FPS.res.url = m.url; FPS.res.id = m.id;
            if (m.section) FPS.res.section = m.section; }
          var c = cur(); if (c.v === 'fp') render();
        });
      } else {
        FPS.res = { ok:false, votes:r.votes||0, frames:r.frames||0 };
      }
      render();
    });
  }).catch(function(){ FPS.busy = ''; FPS.msg = ''; toast('مش قادر أقرا الملف الصوتى'); render(); });
}
var FPREC = { mr: null, chunks: [], timer: null, left: 0, stream: null, cancel: false };
var fpPicked = false;
/* قفل أى ستريم مفتوح: مسار التسجيل كان بيسيب التراك مفتوح لو المحاولة فشلت
   فى النص أو المستخدم مشى من الصفحة، والتراك المعلّق هو أشهر سبب لـNotReadableError
   فى المحاولة اللى بعدها. cancel = وقفة مقصودة، مش تسجيل خلص. */
function fpStopStream(cancel){
  try { if (FPREC.mr && FPREC.mr.state !== 'inactive'){ if (cancel) FPREC.cancel = true; FPREC.mr.stop(); } } catch(e){}
  try { if (FPREC.stream && FPREC.stream.getTracks) FPREC.stream.getTracks().forEach(function(t){ try{ t.stop(); }catch(e){} }); } catch(e){}
  FPREC.stream = null;
  if (FPREC.timer){ clearInterval(FPREC.timer); FPREC.timer = null; }
}
/* المايك مشغول (NotReadableError) بيرجع كتير لما يكون فيه ستريم قديم معلّق من
   محاولة سابقة فى نفس الصفحة. بنقفل أى حاجة مفتوحة، نستنى لحظة، ونجرب مرة
   واحدة كمان قبل ما نطلع الكارت. */
/* قبل التسجيل: لو فيه صوت شغال نقفله. المايك بيترفض على أجهزة كتير والتطبيق
   بيشغّل صوت، والصوت الشغال بيخلّى الـWebView ماسك تركيز الصوت. بنوقف ونستنى
   لحظة قبل ما نطلب المايك. */
function fpQuietAudio(){
  try { if (AU && !AU.paused) AU.pause(); } catch(e){}
  try { if (WARMAU && !WARMAU.paused) WARMAU.pause(); } catch(e){}
  try { if (IS_APP && window.App && window.App.mediaStop) window.App.mediaStop(); } catch(e){}
  try { paintPlayBtn(); } catch(e){}
}
function fpMicGet(attempt){
  return navigator.mediaDevices.getUserMedia({ audio: true }).catch(function(err){
    var n = (err && err.name) || '';
    if ((n === 'NotReadableError' || n === 'TrackStartError') && attempt === 0){
      fpStopStream();
      return new Promise(function(res){ setTimeout(res, 350); }).then(function(){
        return navigator.mediaDevices.getUserMedia({ audio: true });
      });
    }
    throw err;
  });
}
function natFpRecord(){
  fpStopStream(); fpQuietAudio();
  natRecStart(function(ok, why){
    if (!ok){ showHelpCard('#/fp', 'mic', why); return; }
    NREC.flow = 'fp';
    FPREC.cancel = false;
    FPREC.left = 20; FPS.busy = 'rec'; FPS.msg = 'بيسمع… ' + ar(20) + ' ثانية'; render();
    if (NREC.timer){ clearInterval(NREC.timer); NREC.timer = null; }
    NREC.timer = setInterval(function(){
      FPREC.left--;
      if (FPREC.left <= 0){ clearInterval(NREC.timer); NREC.timer = null; natFpStop(); return; }
      FPS.msg = 'بيسمع… ' + ar(FPREC.left) + ' ثانية';
      var el = document.getElementById('fpMsg'); if (el) el.textContent = FPS.msg;
    }, 1000);
  });
}
function natFpStop(){
  if (NREC.timer){ clearInterval(NREC.timer); NREC.timer = null; }
  if (!NREC.on) return;
  natRecStop(function(blob, why){
    FPS.busy = ''; FPS.msg = '';
    if (!blob){ render(); showHelpCard('#/fp', 'mic', why); return; }
    render();
    blob.arrayBuffer().then(function(ab){ fpRun(ab, 'تسجيل من المايك'); });
  });
}
function fpStartRecord(){
  if (natRecOk()){ natFpRecord(); return; }
  var md = (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) ? navigator.mediaDevices : null;
  if (!md || !window.MediaRecorder){ showHelpCard('#/fp', 'mic', micFailReason(null), (!md ? 'no-getUserMedia' : 'no-MediaRecorder') + ' / ' + (location.protocol || '?')); return; }
  fpStopStream();                       /* مفيش محاولتين شغالين فى نفس الوقت */
  fpQuietAudio();                       /* مفيش صوت شغال وقت ما بنطلب المايك */
  new Promise(function(res){ setTimeout(res, 250); }).then(function(){ return fpMicGet(0); }).then(function(stream){
    FPREC.stream = stream;
    var mr;
    try { mr = new MediaRecorder(stream); }
    catch(e){ fpStopStream(); showHelpCard('#/fp', 'mic', micFailReason(e)); return; }
    FPREC.mr = mr; FPREC.chunks = []; FPREC.cancel = false;
    mr.ondataavailable = function(e){ if (e.data && e.data.size) FPREC.chunks.push(e.data); };
    mr.onerror = function(){
      FPS.busy = ''; FPS.msg = ''; fpStopStream(); render();
      showHelpCard('#/fp', 'mic', 'التسجيل وقف فى النص — جرّب تاني.');
    };
    mr.onstop = function(){
      var parts = FPREC.chunks, cancelled = FPREC.cancel;
      FPREC.cancel = false;
      fpStopStream();
      if (cancelled){ FPS.busy = ''; FPS.msg = ''; render(); return; }
      var blob = new Blob(parts, { type: mr.mimeType || 'audio/webm' });
      /* تسجيل فاضى = المايك اتفتح وماوصلش صوت. منبعتش بلوب صفر للتحليل ونسكت. */
      if (!blob.size || blob.size < 1000){
        FPS.busy = ''; FPS.msg = ''; render();
        showHelpCard('#/fp', 'mic', 'التسجيل طلع فاضى — المايك اتفتح بس مفيش صوت وصلك. جرّب تاني.',
                     'empty-recording / ' + (mr.mimeType || 'audio/webm'));
        return;
      }
      blob.arrayBuffer().then(function(ab){ fpRun(ab, "تسجيل من المايك"); });
    };
    try { mr.start(); }
    catch(e){ fpStopStream(); showHelpCard('#/fp', 'mic', micFailReason(e)); return; }
    FPREC.left = 20; FPS.busy = 'rec'; FPS.msg = 'بيسمع… ' + ar(FPREC.left) + ' ثانية'; render();
    FPREC.timer = setInterval(function(){
      FPREC.left--;
      if (FPREC.left <= 0){ if (FPREC.timer){ clearInterval(FPREC.timer); FPREC.timer = null; } try{ mr.stop(); }catch(e){} return; }
      FPS.msg = 'بيسمع… ' + ar(FPREC.left) + ' ثانية';
      var el = document.getElementById('fpMsg'); if (el) el.textContent = FPS.msg;
    }, 1000);
  }).catch(function(err){ fpStopStream(); showHelpCard('#/fp', 'mic', micFailReason(err), (err && err.name) || 'Error'); });
}
/* لو المستخدم مشى من صفحة بصمة الصوت والتسجيل شغال، التراك يتقفل */
window.addEventListener('hashchange', function(){
  if ((location.hash || '') !== '#/fp' && (FPREC.mr || FPREC.stream)) fpStopStream(true);
});
/* صف باك واحد. compact = جوّه قارئ عنده أكتر من باك، فالصف بيبقى سطر القسم
   وعدده من غير صورة — عشان القايمة تفضل مقروءة على الموبايل بإيد واحدة. */
var FP_SEC_SHORT = { radio: 'الإذاعة', moshaf: 'المصحف', events: 'الحفلات',
                     short: 'مقاطع قصيرة', ibtihalat: 'الابتهالات', ruqyah: 'الرقية' };
function fpSecName(sid){
  var k = sid || 'events';
  return FP_SEC_SHORT[k] || secMeta(k).t;
}
/* مدة الباك بالنص: الساعات لو ساعة أو أكتر، ودقايق لو أقل، ومفيش حاجة خالص
   لو صفر — «٠.٠ ساعة» كانت بتتقري كأنها عطل. */
function fpDurText(hours){
  var h = hours || 0;
  if (h >= 1) return ar(Math.round(h)) + ' ساعة';
  var m = Math.round(h * 60);
  if (m < 1) return '';
  return ar(m) + ((m >= 3 && m <= 10) ? ' دقائق' : ' دقيقة');
}
function fpPackRow(e, compact){
  var isReady = FPS.packs[e.file];
  var dur = fpDurText(e.hours);
  var meta = ar(e.count || 0) + ' تسجيل' + (dur ? ' · ' + dur : '') + ' · ' + fmtSize(e.bytes || 0) +
    (isReady ? ' · محمّل' : '');
  if (compact){
    return '<div class="row" style="margin:0 0 6px;padding:8px 10px;gap:9px">' +
      '<div class="body"><div class="nm" style="font-size:.92em">' + esc(fpSecName(e.section)) + '</div>' +
      '<div class="meta" style="white-space:normal;line-height:1.55">' + meta + '</div></div>' +
      '<button class="btn slim ' + (isReady ? 'ghost' : 'primary') + '" style="flex:0 0 auto;padding:8px 14px" data-fpdl="' + esc(e.file) + '">' +
      (FPS.busy === 'dl:' + e.file ? 'بينزّل…' : (isReady ? 'منزّل ✓' : 'نزّل')) + '</button>' +
      (isReady ? '<button class="icobtn" data-fpdel="' + esc(e.file) + '" aria-label="مسح الملف" title="مسح الملف">&#128465;</button>' : '') +
      '</div>';
  }
  return '<div class="row" style="margin-bottom:8px">' +
    pavHtml(e.reciter, 'pav-row') +
    '<div class="body"><div class="nm">' + esc(cleanName(e.reciter)) + '</div>' +
    '<div class="meta" style="white-space:normal;line-height:1.65">' + meta + '</div></div>' +
    '<button class="btn ' + (isReady ? 'ghost' : 'primary') + '" data-fpdl="' + esc(e.file) + '">' +
    (FPS.busy === 'dl:' + e.file ? 'بينزّل…' : (isReady ? 'منزّل ✓' : 'نزّل')) + '</button>' +
    (isReady ? '<button class="icobtn" data-fpdel="' + esc(e.file) + '" aria-label="مسح الملف" title="مسح الملف">&#128465;</button>' : '') +
    '</div>';
}
function renderFp(){
  setTop('بصمة صوت', 'سجّل أو اختار مقطع ونقولك التسجيل الأصلى', true);
  if (!FPS.idx) fpIndex().then(function(){ render(); });
  var html = '';
  html += '<div class="card" style="padding:14px;margin-bottom:10px">' +
    '<div class="hint" style="line-height:1.9">سجّل ٢٠ ثانية من أى تلاوة (أو اختار ملف صوت) والتطبيق يدوّر فى كل مكتبات التطبيق — المصحف الكامل والإذاعة والحفلات والرقية — ويقولك التسجيل الأصلى والقسم اللى هو منه. لو مش واثق هيقول «مش لاقى» بدل ما يغلط.</div>' +
    '<div style="display:flex;gap:8px;margin-top:12px">' +
    '<button class="btn primary" id="fpRec" style="flex:1">' + (FPS.busy === 'rec' ? 'بيسجّل…' : 'سجّل ٢٠ ثانية') + '</button>' +
    '<button class="btn ghost" id="fpPick" style="flex:1">اختار ملف صوت</button>' +
    '<input type="file" id="fpFile" accept="audio/*" hidden></div>' +
    (FPS.msg ? '<div class="hint" id="fpMsg" style="margin-top:10px;text-align:center">' + esc(FPS.msg) + '</div>' : '') +
    '</div>';
  if (FPS.res){
    if (FPS.res.ok){
      html += '<div class="card" style="padding:14px;margin-bottom:10px">' +
        '<div style="color:var(--accent);font-weight:700;margin-bottom:6px">لقيت التسجيل &#10003;</div>' +
        '<div class="ev-desc">' +
          (FPS.q && FPS.q.name ? evDescLine('الصوت اللى رفعته:', arD(FPS.q.name) + (FPS.q.dur ? ' · ' + fmtDur(FPS.q.dur) : '')) : '') +
          evDescLine('القارئ:', arD(cleanName(FPS.res.reciter))) +
          evDescLine('القسم:', arD(secMeta(FPS.res.section || 'events').t)) +
          evDescLine('التسجيل:', arD(evTitle({ title: FPS.res.title || '', reciter: FPS.res.reciter || '' }))) +
          evDescLine('المدة:', FPS.res.dur ? fmtDur(FPS.res.dur) : '') +
          evDescLine('تأكيد المطابقة:', ar(FPS.res.votes) + ' بصمة') +
        '</div>' +
        (FPS.res.url ? '<div class="ev-actions"><button class="btn ghost" data-fpprev="1"><span class="ic">&#9654;</span>معاينة</button>' +
          '<button class="btn ghost" data-fpplay="1"><span class="ic">&#9654;</span>تشغيل أونلاين</button>' +
          '<button class="btn" data-fpdl2="1"><span class="ic">&#8681;</span>تحميل</button></div>' : '') +
        '</div>';
    } else {
      html += '<div class="card" style="padding:16px;text-align:center;margin-bottom:10px">' +
        '<div style="font-weight:700;margin-bottom:4px">مفيش مطابقة</div>' +
        '<div class="hint">مفيش مطابقة واثقة للصوت ده' +
          (FPS.q && FPS.q.name ? ' (' + esc(arD(FPS.q.name)) + (FPS.q.dur ? ' · ' + fmtDur(FPS.q.dur) : '') + ')' : '') +
          '. جرّب تسجيل أوضح أو أطول، أو نزّل باك بصمات أكتر.</div></div>';
    }
  }
  var allIdx = FPS.idx || [];
  var qraw = (FPS.packQ || '').trim();
  var pq = pnorm(qraw);
  var SEC_ORDER = ['radio', 'moshaf', 'events', 'ibtihalat', 'ruqyah'];
  /* قارئ واحد = صف واحد: باكات القارئ من كل الأقسام بتتجمع تحت اسمه، والصف
     بيتفتح ويتقفل. القارئ اللي عنده باك واحد صفه زى ما هو بالحرف. */
  var gmap = {}, glist = [];
  allIdx.forEach(function(e){
    var gk = pnorm(e.reciter || '');
    var g = gmap[gk];
    if (!g){ g = gmap[gk] = { key: gk, name: cleanName(e.reciter || ''), packs: [] }; glist.push(g); }
    g.packs.push(e);
  });
  glist.forEach(function(g){
    g.packs.sort(function(a, b){
      var ia = SEC_ORDER.indexOf(a.section || 'events'), ib = SEC_ORDER.indexOf(b.section || 'events');
      if (ia < 0) ia = 9;
      if (ib < 0) ib = 9;
      return (ia - ib) || String(a.file).localeCompare(String(b.file));
    });
    g.count = 0; g.hours = 0; g.bytes = 0; g.ready = 0;
    g.packs.forEach(function(e){
      g.count += (e.count || 0); g.hours += (e.hours || 0); g.bytes += (e.bytes || 0);
      if (FPS.packs[e.file]) g.ready++;
    });
  });
  glist.sort(function(a, b){ return arCmp(a.name, b.name); });
  var shown = pq ? glist.filter(function(g){ return nameMatch(g.name, qraw); }) : glist;
  html += '<div class="search"><input id="qfp" placeholder="دوّر على قارئ…" value="' + esc(FPS.packQ || '') + '"><span class="mag">&#9906;</span></div>';
  html += '<div class="sec-title" id="fpCount">باكات البصمات' +
    (pq ? ' — ' + ar(shown.length) + ' من ' + ar(glist.length) + ' قارئ'
        : ' — ' + ar(glist.length) + ' قارئ · ' + ar(allIdx.length) + ' باك') + '</div>';
  if (!allIdx.length) html += '<div class="hint" style="padding:8px 4px">مفيش باكات متاحة دلوقتى.</div>';
  else if (pq && !shown.length) html += '<div class="empty" style="padding:18px 12px">مفيش نتايج</div>';
  shown.forEach(function(g){
    if (g.packs.length === 1){ html += fpPackRow(g.packs[0], false); return; }
    var open = !!(FPS.open && FPS.open[g.key]);
    html += '<div class="row" data-fpg="' + esc(g.key) + '" style="margin-bottom:8px">' +
      pavHtml(g.name, 'pav-row') +
      '<div class="body"><div class="nm">' + esc(g.name) + '</div>' +
      '<div class="meta" style="white-space:normal;line-height:1.65">' + ar(g.packs.length) + ' باكات · ' +
      ar(g.count) + ' تسجيل · ' + fmtSize(g.bytes) + (g.ready ? ' · محمّل ' + ar(g.ready) : '') + '</div></div>' +
      '<span class="chev" style="display:inline-block;transition:transform .15s;transform:rotate(' + (open ? '90' : '0') + 'deg)">&#8250;</span>' +
      '</div>';
    if (open){
      html += '<div style="margin:0 10px 10px 0;padding-right:9px;border-right:2px solid var(--line)">';
      g.packs.forEach(function(e){ html += fpPackRow(e, true); });
      html += '</div>';
    }
  });
  view.innerHTML = html;
  var qf = document.getElementById('qfp');
  if (qf) qf.addEventListener('input', function(){
    FPS.packQ = qf.value;
    var pos = qf.selectionStart;
    renderFp.q = pos;
    renderFp.value = qf.value;
    render();
    var n2 = document.getElementById('qfp');
    if (n2){ n2.focus(); try { n2.setSelectionRange(pos, pos); } catch(e){} }
  });
  var rb = document.getElementById('fpRec'); if (rb) rb.addEventListener('click', fpStartRecord);
  var pb = document.getElementById('fpPick'); if (pb) pb.addEventListener('click', function(){
    var fi = document.getElementById('fpFile');
    if (!fi){ showHelpCard('#/fp', 'pick'); return; }
    fpPicked = false;
    var onBack = function(){
      window.removeEventListener('focus', onBack);
      setTimeout(function(){
        var el = document.getElementById('fpFile');
        if (!fpPicked && !(el && el.files && el.files.length)) showHelpCard('#/fp', 'pick');
      }, 1200);
    };
    window.addEventListener('focus', onBack);
    try { fi.click(); }
    catch(e){ window.removeEventListener('focus', onBack); showHelpCard('#/fp', 'pick'); }
  });
  var fi = document.getElementById('fpFile'); if (fi) fi.addEventListener('change', function(){
    fpPicked = true;
    var f = fi.files && fi.files[0];
    if (!f){ showHelpCard('#/fp', 'pick'); return; }
    f.arrayBuffer().then(function(ab){ fpRun(ab, f.name); })
      .catch(function(){ showHelpCard('#/fp', 'pick'); });
  });
  allIdx.forEach(function(e){ fpPackReady(e.file); });
}

function renderSettings(){
  setTop('الإعدادات', '', false);
  var keys = Object.keys(DL), total = 0;
  keys.forEach(function(k){ total += DL[k] || 0; });
  var themes = [
    { id:'t-zumurrud', name:'زمردى', c:'#0e6b4d' },
    { id:'t-azraq', name:'أزرق', c:'#14518f' },
    { id:'t-anabi', name:'عنابى', c:'#7c1f36' },
    { id:'t-ramadi', name:'رمادى', c:'#3a4a55' }
  ];
  var html = '';
  html += '<div class="card"><h3>الشكل</h3>' +
    '<div class="line" style="display:block"><div class="lbl" style="margin-bottom:9px">مدة المعاينة</div><div class="sizes">' +
    [[30,'٣٠ ثانية'],[45,'٤٥ ثانية'],[60,'دقيقة']].map(function(x){ return '<button class="' + (S.pv === x[0] ? 'on' : '') + '" data-pv="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
    '</div></div>' +
    '<div class="line" style="display:block"><div class="lbl" style="margin-bottom:9px">حجم الخط</div><div class="sizes">' +
    [[15,'صغير'],[17,'عادى'],[20,'كبير'],[23,'أكبر']].map(function(x){ return '<button class="' + (S.fs === x[0] ? 'on' : '') + '" data-fs="' + x[0] + '">' + x[1] + '</button>'; }).join('') +
    '</div></div></div>';

  html += '<div class="card"><h3>التخزين</h3>' +
    '<div class="line"><div><div class="lbl">المحمّل داخل البرنامج</div><div class="hint">' + ar(keys.length) + ' مقطع · ' + fmtSize(total) + '</div></div></div>' +
    '<div class="line"><button class="icobtn" data-act="clearAll" style="flex:0 0 auto" aria-label="مسح كل المحمّل" title="مسح كل المحمّل">&#128465;</button><div class="lbl" style="margin-inline-start:9px">مسح كل المحمّل</div></div></div>';

  html += updCardHtml();

  html += '<div class="card"><h3>المصادر</h3>' +
    '<div class="line"><div><div class="lbl">المقاطع الصوتية</div><div class="hint">mp3quran.net — خادم الصوتيات</div></div></div>' +
    '<div class="line"><div><div class="lbl">أسماء السور وترتيبها</div><div class="hint">المصحف الشريف — ' + ar(114) + ' سورة</div></div></div>' +
    '<div class="small" style="margin-top:8px">كل التسجيلات الصوتية ملك أصحابها، والبرنامج بيجيبها من الخادم الرسمى لموقع mp3quran.</div></div>';

  html += '<div class="card"><h3>عن البرنامج</h3><div class="small">قراء مصر — تطبيق يجمع تسجيلات قرّاء مصر لكل سورة. ' +
    'التحميل بيحصل جوه البرنامج، وبعد كده تقدر تحفظ المقطع فى ذاكرة الموبايل.</div></div>';
  view.innerHTML = html;
  if (UPD_STATE === 'idle') checkUpdateSilent();
}

/* ---------------- المفضلة والنجوم ---------------- */
var QFAV = {};
try { QFAV = JSON.parse(localStorage.getItem('q_fav') || '{}') || {}; } catch(e){ QFAV = {}; }
function favSave(){ try { localStorage.setItem('q_fav', JSON.stringify(QFAV)); } catch(e){} }
function favHas(k){ return !!QFAV[k]; }
function favBtn(k, meta){
  meta = meta || {};
  var attrs = '';
  Object.keys(meta).forEach(function(mk){ if (meta[mk] !== undefined && meta[mk] !== null) attrs += ' data-fav-' + mk + '="' + esc(String(meta[mk])) + '"'; });
  return '<button class="favbtn' + (favHas(k) ? ' on' : '') + '" data-fav="' + esc(k) + '"' + attrs + ' aria-label="مفضلة">' +
    (favHas(k) ? '\u2605' : '\u2606') + '</button>';
}
function favToggle(k, meta){
  if (!k) return;
  if (QFAV[k]){ delete QFAV[k]; toast('اتشال من المفضلة', 1800); }
  else { QFAV[k] = meta || {}; toast('اتضاف للمفضلة', 1800); }
  favSave();
  render();
}
function favCount(){ return Object.keys(QFAV).length; }
/* ---------------- متابعة القراء ---------------- */
/* «تابع» = قايمة محلية فى الجهاز. القارئ بيبقى عليه جديد لما أحدث added_at
   بتاعه يبقى بعد آخر مرة المستخدم فتح فيها البرنامج. */
function ymdToday(){ return ymdLocal(new Date()); }
/* شارة «جديد»: أى مقطع added_at بتاعه النهاردة */
function isNewToday(d){ return !!d && d === ymdToday(); }
function newTag(d){
  return isNewToday(d) ? '<span class="newtag">جديد</span>' : '';
}
function followKey(sid, slug){ return String(sid || 'events') + ':' + String(slug || ''); }
function followHas(k){ return !!(S.follow && S.follow[k]); }
function followSave(){ saveS(); }
function followToggle(k, meta){
  if (!k) return;
  if (!S.follow) S.follow = {};
  if (S.follow[k]){ delete S.follow[k]; toast('مش بتتابعه خلاص', 1800); }
  else { S.follow[k] = meta || {}; toast('بقيت بتتابعه — هيظهرلك الجديد أول ما ينزل', 2200); }
  followSave(); render();
}
function followBtn(sid, slug, name, secName){
  var k = followKey(sid, slug);
  var on = followHas(k);
  return '<button class="btn ghost slim fbtn' + (on ? ' on' : '') + '" style="flex:0 0 auto;align-self:center;padding:8px 12px;height:auto;min-height:0;font-size:12.5px" data-follow="' + esc(k) + '"' +
    ' data-f-name="' + esc(name || '') + '" data-f-sec="' + esc(secName || '') + '">' +
    (on ? '\u2713 متابع' : '\uFF0B تابع') + '</button>';
}
/* بنلاقى القارئ فى الفهرس: بالـ slug الأول، ولو مالقيش بالاسم.
   سلاجات قسم المقاطع بتتغيّر (s000 كان قارئ تانى الصبح)، فالاسم هو الثابت. */
function idxFind(sid, slug, name){
  var list = secIndex(sid) || [];
  var nn = pnorm(name || ''), byName = null;
  for (var i = 0; i < list.length; i++){
    if (slug && list[i].slug === slug) return list[i];
    if (!byName && nn && pnorm(list[i].name || '') === nn) byName = list[i];
  }
  return byName;
}
function followResolve(k){
  if (!S.follow) S.follow = {};
  var f = S.follow[k] || {};
  var parts = String(k).split(':');
  var sid = f.sid || parts[0], slug = f.slug || parts[1];
  var it = idxFind(sid, slug, f.name);
  if (it && it.slug && it.slug !== slug){
    /* الاسم لقاه بسلاج جديد: بننقل المتابعة للمفتاح الجديد */
    delete S.follow[k];
    f.slug = it.slug;
    if (!f.name) f.name = it.name || '';
    var nk = followKey(sid, it.slug);
    S.follow[nk] = f;
    followSave();
    return { key: nk, sid: sid, slug: it.slug, name: f.name, item: it };
  }
  return { key: k, sid: sid, slug: (it && it.slug) || slug, name: f.name || (it && it.name) || slug, item: it };
}
function followIsNew(k){
  var r = followResolve(k);
  if (!r.item || !r.item.added_at) return false;
  var base = S.prevOpen || S.lastOpen || '';
  if (!base) return false;
  return r.item.added_at > base;
}
function followNewCount(){
  var n = 0;
  Object.keys(S.follow || {}).forEach(function(k){ if (followIsNew(k)) n++; });
  return n;
}
function renderFollow(){
  setTop('متابعاتى', 'الجديد من القراء اللى بتتابعهم', true);
  var keys = Object.keys(S.follow || {});
  if (!keys.length){
    view.innerHTML = '<div class="empty" style="padding:26px 16px"><span class="big">\uFF0B</span>' +
      'لسه مش بتتابع حد.<br><span style="font-size:.85em">افتح أى قارئ ودوس «تابع» — وأول ما ينزلله جديد هتلاقيه هنا.</span></div>';
    return;
  }
  var rows = keys.map(function(k){
    var f = S.follow[k] || {};
    var r = followResolve(k);
    return { k: r.key, sid: r.sid, slug: r.slug, name: r.name || (r.item && r.item.name) || r.slug,
             secName: f.secName || (secMeta(r.sid) || {}).t || '', count: (r.item && r.item.count) || 0,
             added_at: (r.item && r.item.added_at) || '', isNew: followIsNew(r.key) };
  });
  /* الترتيب الأبجدي بالاسم (نفس دالة الترتيب المستخدمة في كل التطبيق) */
  rows.sort(function(a, b){ return arCmp(a.name, b.name); });
  var html = '<div class="hint" style="padding:2px 4px 10px">' + ar(rows.length) + ' قارئ فى المتابعة</div><div class="list">';
  rows.forEach(function(r){
    html += '<div class="row" data-evrec="' + esc(r.slug) + '" data-sid="' + esc(r.sid) + '">' +
      pavHtml(r.name, 'pav-row') +
      '<div class="body"><div class="nm">' + esc(cleanName(r.name)) +
      (r.isNew ? ' <span style="background:var(--q-gold);color:#1b2340;font-size:10.5px;font-weight:800;border-radius:8px;padding:1px 6px;margin-inline-start:6px">جديد</span>' : '') + '</div>' +
      '<div class="meta">' + esc(r.secName) + (r.added_at ? ' · ' + esc(arDate(r.added_at)) : '') + '</div></div>' +
      '<button class="icobtn" style="flex:0 0 auto;align-self:center" data-unfollow="' + esc(r.k) + '" aria-label="إلغاء المتابعة" title="إلغاء المتابعة">&#10005;</button>' +
      '<div class="chev">&#8249;</div></div>';
  });
  html += '</div><div style="height:104px"></div>';
  view.innerHTML = html;
}

/* ---------------- اللي اتضاف جديد ---------------- */
/* بنعتمد على added_at اللى جاي مع بيانات كل قسم — مفيش تواريخ مصطنعة:
   أى قسم مش باعت added_at بيتخطى، وأى تاريخ مش فى آخر ٧ أيام مبيظهرش. */
var NEW_SIDS = ['events', 'moshaf', 'radio', 'ibtihalat', 'short', 'ruqyah'];
var NEW_CAP = 6;
function ymdLocal(d){
  var m = d.getMonth() + 1, dd = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' : '') + m + '-' + (dd < 10 ? '0' : '') + dd;
}
var AR_MONTHS = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function arDate(ymd){
  var p = String(ymd || '').split('-');
  if (p.length < 3) return '';
  var m = parseInt(p[1], 10), d = parseInt(p[2], 10);
  if (!m || !d) return '';
  return ar(d) + ' ' + (AR_MONTHS[m - 1] || '');
}
function newCutoff(days){
  var d = new Date();
  d.setDate(d.getDate() - ((days || 7) - 1));
  return ymdLocal(d);
}
/* الشاشة: كل مقطع/تسجيل اتضاف النهاردة، مجموعة بالقسم، الأحدث الأول.
   الفهارس بتقولنا مين القارئ اللى عليه إضافة النهاردة، وبعدين بنجيب أول صفحة
   من كل واحد فيهم ونفلتر بالمقطع نفسه. السقف: ٢٤ قارئ لكل قسم، ٦ طلبات فى نفس
   الوقت — عشان الموبايل ما يتخنقش. */
var NEW_CAP = 6;        /* كام صف بيظهر لكل قسم */
var NEW_FETCH_CAP = 24; /* كام قارئ بنجيب صفحاتهم لكل قسم */
var NEW_PARALLEL = 6;
function stripReciterPrefix(title, reciter){
  var t = String(title || ''), r = String(reciter || '');
  if (r && t.indexOf(r) === 0){
    t = t.slice(r.length).replace(/^\s*[—\-–:]\s*/, '');
  }
  return t.trim() || String(title || '');
}
function fetchNewIndex(sid){
  var st = secState(sid);
  return fetchJson(st.base + '/index.json', true).then(function(j){
    var list = (j && j.reciters) || (Array.isArray(j) ? j : []);
    list = list.map(normReciter).filter(function(x){ return x.slug && x.name && !x.alias_of; });
    return list.length ? list : (secIndex(sid) || []);
  }).catch(function(){ return secIndex(sid) || []; });
}
function fetchNewPage(sid, slug){
  var st = secState(sid);
  return fetchJson(st.base + '/' + slug + '/page-1.json', true).then(function(d){
    return (d && d.items) || [];
  }).catch(function(){ return []; });
}
function poolRun(jobs, limit){
  var i = 0, out = [];
  function next(){
    if (i >= jobs.length) return Promise.resolve();
    var j = i++;
    return jobs[j]().then(function(r){ out[j] = r; return next(); });
  }
  var lanes = [];
  for (var k = 0; k < Math.min(limit, jobs.length); k++) lanes.push(next());
  return Promise.all(lanes).then(function(){ return out; });
}
function renderNew(){
  setTop('اللي اتضاف النهاردة', 'جديد النهاردة بس', true);
  var today = ymdToday();
  view.innerHTML = '<div class="empty" style="padding:30px 16px"><span class="spin"></span>بنجهّز جديد النهاردة…</div>';
  Promise.all(NEW_SIDS.map(fetchNewIndex)).then(function(lists){
    var plan = [];
    NEW_SIDS.forEach(function(sid, i){
      var list = lists[i] || [];
      var due = list.filter(function(x){ return x.added_at && x.added_at === today; });
      if (!due.length) return;
      plan.push({ sid: sid, name: (secMeta(sid) || {}).t || sid, due: due });
    });
    if (!plan.length){
      var c0 = cur(); if (c0.v !== 'new') return;
      view.innerHTML = '<div class="empty" style="padding:26px 16px"><span class="big">\u2726</span>' +
        'مفيش حاجة اتضافت النهاردة.<br><span style="font-size:.85em">أول ما ينزل جديد هيظهر هنا.</span></div>';
      return;
    }
    var jobs = [], keys = [];
    plan.forEach(function(g){
      g.due.slice(0, NEW_FETCH_CAP).forEach(function(x){
        keys.push({ sid: g.sid, slug: x.slug, name: x.name });
        jobs.push(function(){ return fetchNewPage(g.sid, x.slug); });
      });
    });
    return poolRun(jobs, NEW_PARALLEL).then(function(pages){
      var c = cur(); if (c.v !== 'new') return;
      var bySid = {};
      keys.forEach(function(k, i){
        var items = (pages[i] || []).filter(function(e){ return e && e.added_at === today; });
        if (!items.length) return;
        (bySid[k.sid] = bySid[k.sid] || []).push({ k: k, items: items });
      });
      var html = '';
      var totalSections = 0;
      NEW_SIDS.forEach(function(sid){
        var g = null;
        for (var i = 0; i < plan.length; i++){ if (plan[i].sid === sid) g = plan[i]; }
        if (!g) return;
        var hits = bySid[sid] || [];
        if (!hits.length) return;
        var rows = [];
        hits.forEach(function(h){
          h.items.forEach(function(e){
            rows.push({ e: e, slug: h.k.slug, name: h.k.name });
          });
        });
        if (!rows.length) return;
        totalSections++;
        html += '<div class="sec-title">' + esc(g.name) + ' — ' + ar(rows.length) +
          (g.due.length > NEW_FETCH_CAP ? ' (من أول ' + ar(NEW_FETCH_CAP) + ' قارئ)' : '') + '</div><div class="list">';
        rows.slice(0, NEW_CAP).forEach(function(r){
          var t = stripReciterPrefix(r.e.title, r.e.reciter || r.name);
          html += '<div class="row" data-evrec="' + esc(r.slug) + '" data-sid="' + esc(sid) + '">' +
            '<div class="body"><div class="nm">' + esc(t) + newTag(r.e.added_at) + '</div>' +
            '<div class="meta">' + esc(cleanName(r.e.reciter || r.name)) + ' · ' + esc(g.name) +
            (r.e.duration_sec ? ' · ' + fmtDur(r.e.duration_sec) : '') + '</div></div>' +
            '<div class="chev">&#8249;</div></div>';
        });
        html += '</div>';
        if (rows.length > NEW_CAP){
          html += '<div class="hint" style="padding:6px 4px 10px"><button class="btn tiny" data-sec="' + esc(sid) + '">' +
            'و' + ar(rows.length - NEW_CAP) + ' كمان فى القسم &#8249;</button></div>';
        }
      });
      if (!html){
        html = '<div class="empty" style="padding:26px 16px"><span class="big">\u2726</span>' +
          'مفيش حاجة اتضافت النهاردة.<br><span style="font-size:.85em">أول ما ينزل جديد هيظهر هنا.</span></div>';
      } else {
        html += '<div style="height:104px"></div>';
      }
      view.innerHTML = html;
    });
  });
}

function renderFav(){
  setTop('المفضلة', 'اللى علّمت عليه بنجمة', false);
  var keys = Object.keys(QFAV);
  var recs = keys.filter(function(k){ return (QFAV[k] || {}).kind === 'rec'; })
    .sort(function(a, b){ return arCmp((QFAV[a]||{}).name, (QFAV[b]||{}).name); });
  var clips = keys.filter(function(k){ return (QFAV[k] || {}).kind === 'clip'; })
    .sort(function(a, b){ return arCmp((QFAV[a]||{}).name || (QFAV[a]||{}).title, (QFAV[b]||{}).name || (QFAV[b]||{}).title); });
  var html = '<div class="favhead"><span class="hint">' + ar(keys.length) + ' فى المفضلة</span></div>';
  if (!keys.length){
    view.innerHTML = html + '<div class="empty" style="padding:26px 16px"><span class="big">\u2606</span>' +
      'لسه مفيش حاجة فى المفضلة.<br><span style="font-size:.85em">دوس النجمة جنب أى قارئ أو مقطع.</span></div>';
    return;
  }
  if (recs.length){
    html += '<div class="sec-title">قراء ومبتهلين — ' + ar(recs.length) + '</div><div class="list">';
    recs.forEach(function(k){
      var m = QFAV[k] || {};
      var moshafId = (k.indexOf('rec:moshaf:') === 0) ? k.slice('rec:moshaf:'.length) : '';
      html += '<div class="row"' + (moshafId
        ? ' data-go="reciter" data-rid="' + esc(moshafId) + '"'
        : ' data-go="evreciter" data-slug="' + esc(m.slug || '') + '" data-sid="' + esc(m.sid || 'events') + '"') + '>' +
        pavHtml(m.name || '', 'pav-row') +
        '<div class="body"><div class="nm">' + esc(cleanName(m.name || '')) + '</div>' +
        '<div class="meta">' + esc(m.secName || '') + '</div></div>' + favBtn(k) + '</div>';
    });
    html += '</div>';
  }
  if (clips.length){
    html += '<div class="sec-title">مقاطع — ' + ar(clips.length) + '</div><div class="list">';
    clips.forEach(function(k){
      var m = QFAV[k] || {};
      html += '<div class="row" data-favplay="' + esc(k) + '">' +
        '<span class="pav pav-row"><b>\u266b</b></span>' +
        '<div class="body"><div class="nm">' + esc(arD(m.t || '')) + '</div>' +
        '<div class="meta">' + esc(m.s || '') + '</div></div>' + favBtn(k) + '</div>';
    });
    html += '</div>';
  }
  view.innerHTML = html;
}
/* ---------------- sheet ---------------- */
function openSheet(title, items){
  $('#sheetTitle').textContent = title;
  $('#sheetBody').innerHTML = items.map(function(it, i){
    return '<button data-i="' + i + '"' + (it.danger ? ' class="danger"' : '') + '>' + it.label + '</button>';
  }).join('');
  $('#sheet').hidden = false;
  $('#sheetBody').onclick = function(e){
    var b = e.target.closest('button[data-i]');
    if (!b) return;
    var it = items[parseInt(b.getAttribute('data-i'), 10)];
    closeSheet();
    if (it.fn) it.fn();
  };
}
function closeSheet(){ $('#sheet').hidden = true; }

/* كل زرار تحميل بيسأل: 1DM ولا المتصفح ولا جوه البرنامج.
   الاتنين الأولانيين بيطلّعوا الرابط بره التطبيق (مش طابور التحميل)، والأجزاء
   بتتسلّم بالترتيب. */
function dlSizeNote(bytes, parts){
  var s = '';
  if (parts && parts > 1) s += ' · ' + ar(parts) + ' أجزاء';
  if (bytes) s += ' · ' + fmtSize(bytes);
  return s;
}
function headSize(url){
  return fetch(url, { method:'HEAD' }).then(function(r){
    if (!r.ok) return 0;
    return parseInt(r.headers.get('content-length') || '0', 10) || 0;
  }).catch(function(){ return 0; });
}
function dlChoice(title, inApp, urls, opt){
  var list = [].concat(urls || []).filter(function(u){ return !!u; });
  opt = opt || {};
  var parts = opt.parts || (list.length > 1 ? list.length : 0);
  var head = title + dlSizeNote(opt.bytes || 0, parts);
  /* الحجم جنب الاسم فى هيدر الشيت (مش اختيار رابع). لو مش معروف من الداتا
     بنجيب Content-Length بـHEAD والاختيارات الثلاثة بتفضل زى ما هي. */
  if (!opt.bytes && list.length === 1 && typeof fetch === 'function'){
    headSize(list[0]).then(function(n){
      if (!n) return;
      var el = document.getElementById('sheetTitle');
      if (el && el.textContent === head) el.textContent = title + dlSizeNote(n, parts);
    });
  }
  openSheet(head, [
    { label:'تحميل بواسطة 1DM', fn: function(){ handOut(list, 'dm'); } },
    { label:'تحميل من المتصفح', fn: function(){ handOut(list, 'browser'); } },
    { label:'تحميل في البرنامج', fn: function(){ inApp(); } }
  ]);
}
function openInBrowser(url){
  if (IS_APP && window.App && window.App.openUrl){ try { window.App.openUrl(url); return true; } catch(e){} }
  try { window.open(url, '_blank'); return true; } catch(e){ return false; }
}
function handOut(list, mode){
  if (!list.length){ toast('مفيش رابط للتحميل'); return; }
  var ok = 0, n = list.length;
  /* أول رابط بيتسلّم فوراً جوه نفس اللمسة: كده المتصفح بيعتبره download
     مش popup، فبينزل على طول من غير تاب فاضى. الأجزاء اللى بعده بفاصل. */
  var fire = function(u, i){
    var done = (mode === 'dm') ? sendTo1DM(u) : openInBrowser(u);
    if (done) ok++;
    if (i === n - 1){
      toast(ok ? (mode === 'dm' ? ('اتحوّل ' + ar(ok) + ' على 1DM') : ('اتفتح ' + ar(ok) + ' فى المتصفح'))
               : 'مش قادر أفتح الرابط', 3000);
    }
  };
  fire(list[0], 0);
  for (var i = 1; i < n; i++) (function(u, k){ setTimeout(function(){ fire(u, k); }, 900 * k); })(list[i], i);
}

/* ---------------- events ---------------- */
view.addEventListener('click', function(e){
  var fb = e.target.closest('[data-fav]');
  if (fb){
    e.stopPropagation();
    var fk = fb.getAttribute('data-fav');
    var fm = { kind: fb.getAttribute('data-fav-kind') || 'rec',
               name: fb.getAttribute('data-fav-name') || '', t: fb.getAttribute('data-fav-t') || '',
               s: fb.getAttribute('data-fav-s') || '', u: fb.getAttribute('data-fav-u') || '',
               slug: fb.getAttribute('data-fav-slug') || '', sid: fb.getAttribute('data-fav-sid') || '',
               secName: fb.getAttribute('data-fav-secName') || '' };
    favToggle(fk, fm);
    return;
  }
  if (e.target.closest('[data-favgo]')){ go('fav'); return; }
  if (e.target.closest('[data-newgo]')){ go('new'); return; }
  if (e.target.closest('[data-followgo]')){ go('follow'); return; }
  if (e.target.closest('[data-today]')){ loadToday(); return; }
  var uf = e.target.closest('[data-unfollow]');
  if (uf){ followToggle(uf.getAttribute('data-unfollow')); return; }
  var fb = e.target.closest('[data-follow]');
  if (fb){
    var fk = fb.getAttribute('data-follow'), fp = fk.split(':');
    followToggle(fk, { sid: fp[0], slug: fp[1], name: fb.getAttribute('data-f-name') || '', secName: fb.getAttribute('data-f-sec') || '' });
    return;
  }
  if (e.target.closest('[data-favplay]')){
    var pk = e.target.closest('[data-favplay]').getAttribute('data-favplay');
    var pm = QFAV[pk] || {};
    if (pm.u) prevGeneric(pk, pm.u, pm.t || '', pm.s || '', 0);
    return;
  }

  var fppl = e.target.closest('[data-fpplay]');
  if (fppl && FPS.res && FPS.res.url){
    playFull('fp_' + FPS.res.id, FPS.res.url, arD(FPS.res.reciter + ' — ' + evTitle({title:FPS.res.title||'',reciter:FPS.res.reciter||''})), '');
    return;
  }
  var fpp = e.target.closest('[data-fpprev]');
  if (fpp && FPS.res && FPS.res.url){
    prevGeneric('fp_' + FPS.res.id, FPS.res.url, arD(FPS.res.reciter + ' — ' + (FPS.res.title || '')), '', 0);
    return;
  }
  var fpd2 = e.target.closest('[data-fpdl2]');
  if (fpd2 && FPS.res && FPS.res.url){
    dlChoice('تحميل المقطع', function(){
      dlGeneric('fp_' + FPS.res.id, FPS.res.url, 'quraa-' + FPS.res.id + '.mp3');
    }, FPS.res.url, { bytes: FPS.res.size_bytes || FPS.res.size || 0 });
    return;
  }
  var fpg = e.target.closest('[data-fpg]');
  if (fpg && !e.target.closest('button')){
    var gk = fpg.getAttribute('data-fpg');
    FPS.open = FPS.open || {};
    FPS.open[gk] = FPS.open[gk] ? 0 : 1;
    var gsc = 0;
    try { var gmain = document.querySelector('main'); gsc = gmain ? gmain.scrollTop : 0; } catch(e){}
    render();
    try { var gmain2 = document.querySelector('main'); if (gmain2) gmain2.scrollTop = gsc; } catch(e){}
    return;
  }
  var fdel = e.target.closest('[data-fpdel]');
  if (fdel){
    var ff = fdel.getAttribute('data-fpdel');
    var ent = (FPS.idx || []).filter(function(x){ return x.file === ff; })[0];
    if (ent) fpDeletePack(ent);
    return;
  }
  var fpb = e.target.closest('[data-fpdl]');
  if (fpb){
    var f = fpb.getAttribute('data-fpdl');
    var entry = (FPS.idx || []).filter(function(x){ return x.file === f; })[0];
    if (entry){ if (FPS.packs[f]) fpDeletePack(entry); else fpDownloadPack(entry); }
    return;
  }
  var rowHit = e.target.closest('.evrow-main');
  if (rowHit && !e.target.closest('button')){ toggleEvRow(rowHit.closest('.evrow')); return; }
  var t = e.target.closest('[data-act]');
  if (t){
    var box = t.closest('.rec');
    var key = box ? box.getAttribute('data-key') : null;
    var p = key ? key.split('_') : null;
    var rid = p ? parseInt(p[0],10) : null, mid = p ? parseInt(p[1],10) : null, n = p ? parseInt(p[2],10) : null;
    var act = t.getAttribute('data-act');
    if (act === 'retry'){ ALL_P = null; render(); return; }
    if (act === 'prev'){ playPreview(rid, mid, n); return; }
    if (act === 'full'){ playFullSurah(rid, mid, n); return; }
    if (act === 'dl'){ if (DL[key]) { openSheet('سورة ' + surahName(n), [
        { label:'تشغيل من البرنامج', fn:function(){ playLocal(rid, mid, n); } },
        { label:'حفظ فى الموبايل', fn:function(){ saveToPhone(rid, mid, n); } },
        { label:'حذف من البرنامج', danger:true, fn:function(){ deleteLocal(rid, mid, n); } }
      ]); } else { startDownload(rid, mid, n); } return; }
    if (act === 'play'){ playLocal(rid, mid, n); return; }
    if (act === 'save'){ saveToPhone(rid, mid, n); return; }
    if (act === 'del'){ deleteLocal(rid, mid, n); return; }
    if (act === 'evplay'){
      var evP = evById(t.closest('[data-ev]') ? t.closest('[data-ev]').getAttribute('data-ev') : null);
      if (!evP) return;
      if (!canStream(evP)){ toast('التسجيل ده مش بيتشغّل مباشر — جرّب المعاينة أو التحميل'); return; }
      playFull('ev_' + evP.id, evP.url, evPlayTitle(evP), arD(evFacts(evP)));
      return;
    }
    if (act === 'evprev' || act === 'evdl'){
      var evBox = t.closest('[data-ev]');
      var evId = evBox ? evBox.getAttribute('data-ev') : null;
      var ev = evById(evId);
      if (!ev) return;
      if (act === 'evprev') prevGeneric('ev_' + ev.id, ev.url, evPlayTitle(ev), arD(evFacts(ev)), ev.start || 0);
      else if (DL['ev_' + ev.id]) {
        openSheet(arD(evTitle(ev)), [
          { label:'تشغيل من البرنامج', fn:function(){ playLocalKey('ev_' + ev.id, evPlayTitle(ev), arD(evFacts(ev))); } },
          { label:'حفظ فى الموبايل', fn:function(){ saveKeyToPhone('ev_' + ev.id, evFileName(ev)); } },
          { label:'حذف من البرنامج', danger:true, fn:function(){ deleteKey('ev_' + ev.id); } }
        ]);
      } else {
        dlChoice('تحميل: ' + arD(evTitle(ev)), function(){
          dlGeneric('ev_' + ev.id, ev.url, evFileName(ev), evPlayTitle(ev));
        }, ev.url, { bytes: ev.size_bytes || ev.size || 0 });
      }
      return;
    }
    if (act === 'evplaylocal'){
      var lk = t.closest('[data-key]') ? t.closest('[data-key]').getAttribute('data-key') : '';
      if (lk){ playLocalKey(lk, dlLabel(lk), 'من البرنامج'); }
      return;
    }
    if (act === 'evdel'){
      var dk = t.closest('[data-key]') ? t.closest('[data-key]').getAttribute('data-key') : '';
      if (dk){
        openSheet('تحذف «' + dlLabel(dk) + '» من البرنامج؟', [{ label:'امسح', danger:true, fn:function(){ deleteKey(dk); } }]);
      }
      return;
    }
    if (act === 'checkUpd'){ checkUpdate(); return; }
    if (act === 'clearAll'){
      openSheet('مسح كل المقاطع المحمّلة؟', [{ label:'امسح الكل', danger:true, fn:function(){
        var ks = Object.keys(DL);
        ks.forEach(function(k){ if (IS_APP){ try{ window.App.deleteLocal(k); }catch(e){} } else { DB.del(k); } delete DL[k]; });
        toast('اتمسح'); render();
      }}, { label:'إلغاء', fn:null }]);
      return;
    }
    return;
  }
  var recBox = e.target.closest('.rec');
  if (recBox && !e.target.closest('button')){
    var k2 = recBox.getAttribute('data-key');
    var evId2 = recBox.getAttribute('data-ev');
    if (evId2 && k2 && DL[k2]){
      var ev2 = evById(evId2);
      if (ev2){
        openSheet(arD(evTitle(ev2)), [
          { label:'تشغيل من البرنامج', fn:function(){ playLocalKey(k2, arD(ev2.reciter), arD(evTitle(ev2))); } },
          { label:'حفظ فى الموبايل', fn:function(){ saveKeyToPhone(k2, evFileName(ev2)); } },
          { label:'حذف من البرنامج', danger:true, fn:function(){ deleteKey(k2); } }
        ]);
        return;
      }
    }
    if (evId2) return;
    if (k2 && DL[k2]){
      var pp = k2.split('_'); var r2 = parseInt(pp[0],10), m2 = parseInt(pp[1],10), n2 = parseInt(pp[2],10);
      openSheet('سورة ' + surahName(n2), [
        { label:'تشغيل من البرنامج', fn:function(){ playLocal(r2, m2, n2); } },
        { label:'حفظ فى الموبايل', fn:function(){ saveToPhone(r2, m2, n2); } },
        { label:'حذف من البرنامج', danger:true, fn:function(){ deleteLocal(r2, m2, n2); } }
      ]);
      return;
    }
  }
  var evr = e.target.closest('[data-evrec]');
  if (evr){ go('evreciter', { slug: evr.getAttribute('data-evrec'), sid: evr.getAttribute('data-sid') || 'events' }); return; }
  var cqf = e.target.closest('[data-clearq]');
  if (cqf){ renderSection.q = ''; render(); return; }
  var secHit = e.target.closest('[data-sec]');
  if (secHit){
    var sq = secHit.getAttribute('data-q') || '';
    renderSection.q = sq;
    if (renderSection.gf) renderSection.gf[secHit.getAttribute('data-sec')] = '';
    go('section', { sid: secHit.getAttribute('data-sec') });
    return;
  }
  var stc = e.target.closest('[data-style]');
  if (stc){
    var k = stc.getAttribute('data-style');
    renderReciter.f = (k && k !== '0') ? k : 0;
    render(); return;
  }
  var chip = e.target.closest('[data-filter]');
  if (chip){
    renderReciter.f = parseInt(chip.getAttribute('data-filter'), 10) || 0;
    render(); return;
  }
  var sw = e.target.closest('[data-theme]');
  if (sw){ S.theme = sw.getAttribute('data-theme'); saveS(); applyLook(); render(); return; }
  var fsb = e.target.closest('[data-fs]');
  if (fsb){ S.fs = parseInt(fsb.getAttribute('data-fs'), 10); saveS(); applyLook(); render(); return; }
  var sug = e.target.closest('[data-sug]');
  if (sug){
    var val = sug.getAttribute('data-sug') || '';
    var gi = document.getElementById('gq');
    if (gi){ gi.value = val; }
    renderHome.q = val;
    closeSug();
    var mn = document.getElementById('hmenu'); if (mn) mn.hidden = true;
    paintGlobal(val);
    return;
  }
  if (e.target.closest('[data-fpopen]')){ go('fp'); return; }
  var fg = e.target.closest('[data-fpgo]');
  if (fg){
    var what = fg.getAttribute('data-fpgo');
    go('fp');
    setTimeout(function(){
      if (what === 'rec'){ var r = document.getElementById('fpRec'); if (r) r.click(); }
      else { var pk = document.getElementById('fpPick'); if (pk) pk.click(); }
    }, 350);
    return;
  }
  var gb = e.target.closest('[data-gen]');
  if (gb){
    var c = cur();
    if (!renderSection.gf) renderSection.gf = {};
    renderSection.gf[c.sid || 'moshaf'] = gb.getAttribute('data-gen') || '';
    render();
    return;
  }
  var pvb = e.target.closest('[data-pv]');
  if (pvb){ S.pv = parseInt(pvb.getAttribute('data-pv'), 10); saveS(); render(); return; }
  var st = e.target.closest('[data-set]');
  if (st && st.getAttribute('data-set') === 'dark'){ S.dark = !S.dark; saveS(); applyLook(); render(); return; }
  var g = e.target.closest('[data-go]');
  if (g){
    var kind = g.getAttribute('data-go');
    if (kind === 'fp'){ go('fp'); return; }
    if (kind === 'who'){ go('who'); return; }
    if (kind === 'section'){ renderSection.q = ''; go('section', { sid: g.getAttribute('data-sid') }); return; }
    if (kind === 'reciter'){ renderReciter.f = 0; renderReciter.q = '';
      go('reciter', { rid: parseInt(g.getAttribute('data-rid'),10), short: g.getAttribute('data-short') ? 1 : 0 }); }
    if (kind === 'evreciter'){ go('evreciter', { slug: g.getAttribute('data-slug'), sid: g.getAttribute('data-sid') || 'events' }); return; }
    if (kind === 'surah'){ go('surah', { rid: parseInt(g.getAttribute('data-rid'),10), n: parseInt(g.getAttribute('data-n'),10) }); }
    return;
  }
});

$('#backBtn').addEventListener('click', function(){ back(); });
var _fpBar = document.getElementById('fpBar');
if (_fpBar) _fpBar.addEventListener('click', function(){ go('fp'); });
$('#nightBtn').addEventListener('click', function(){ S.dark = !S.dark; saveS(); applyLook(); if (cur().v === 'settings') render(); });
$('#sheetClose').addEventListener('click', closeSheet);
$('.sheet-bg').addEventListener('click', closeSheet);
$('#plClose').addEventListener('click', function(){ closePlayback(); });
var _plMiniPlay = document.getElementById('plPlayMini');
if (_plMiniPlay) _plMiniPlay.addEventListener('click', function(e){
  e.stopPropagation();
  if (!AU.src && PLAY && PLAY.direct){ try { armSrc(PLAY.direct, true); } catch(err){} }
  if (!enginePlaying()) playGuarded(); else enginePause();
  paintPlayBtn();
});
var _plMiniBtn = document.getElementById('plMini');
if (_plMiniBtn) _plMiniBtn.addEventListener('click', function(e){ e.stopPropagation(); setPlayerMini(!S.plMini); });
var _plTop = document.querySelector('#player .pl-top');
if (_plTop) _plTop.addEventListener('click', function(){ if (S.plMini) setPlayerMini(false); });
setInterval(function(){ try { savePlayState(); } catch(e){} }, 5000);
window.addEventListener('pagehide', function(){ try { savePlayState(); } catch(e){} });
document.addEventListener('visibilitychange', function(){
  try {
    if (document.visibilityState === 'hidden'){ savePlayState(); return; }
    /* رجعنا للتطبيق: لو فيه تشغيل شغال والنافذة مختفية نرجّعها زي ما كانت */
    if (PLAY && PLAY.key){
      var pl = document.getElementById('player');
      if (pl && pl.hidden){ pl.hidden = false; }
      setPlayerMini(!!S.plMini, true);
    } else {
      restorePlayState();
    }
  } catch(e){}
});

var _plSleep = document.getElementById('plSleep');
if (_plSleep) _plSleep.addEventListener('click', function(){ sleepMenu(); });
$('#plPlay').addEventListener('click', function(){
  /* لو الصوت اتفصل والمشغل لسه مفتوح: نرجّع المصدر بدل ما الزرار يبقى ميت */
  if (!AU.src && PLAY && PLAY.direct){ try { armSrc(PLAY.direct, true); } catch(e){} }
  if (!AU.src) return;
  /* جوه البرنامج: إيقاف = وقف الصوت بس والنافذة تفضل مفتوحة */
  if (!enginePlaying()){ playGuarded(); }
  else { AU.pause(); mediaSync(false, LAST_META.t, LAST_META.s); }
  paintPlayBtn();
});
$('#plSeek').addEventListener('input', function(){
  if (!AU.duration) return;
  if (PLAY.fixed && PLAY.cap){ AU.currentTime = (PLAY.start || 0) + (this.value / 1000) * PLAY.cap; return; }
  AU.currentTime = this.value / 1000 * AU.duration;
});
document.querySelectorAll('#tabs .tab').forEach(function(b){
  b.addEventListener('click', function(){
    var tab = b.getAttribute('data-tab');
    document.querySelectorAll('#tabs .tab').forEach(function(x){ x.classList.remove('active'); });
    b.classList.add('active');
    if (tab === 'home'){ stack = [{ v:'home' }]; render(); }
    else { stack = [{ v:tab }]; render(); }
  });
});

function verParts(v){ return String(v || '0').split(/[^0-9]+/).filter(function(x){ return x !== ''; }).map(function(x){ return parseInt(x, 10) || 0; }); }
function verCmp(a, b){
  var x = verParts(a), y = verParts(b);
  for (var i = 0; i < Math.max(x.length, y.length); i++){
    var p = x[i] || 0, q = y[i] || 0;
    if (p !== q) return p > q ? 1 : -1;
  }
  return 0;
}
/* مصدر واحد للحقيقة: version.json المنشور على GitHub Pages بس.
   مفيش أى احتياطى تانى — أى مسار بديل ممكن يرجّع نسخة قديمة وخلاص. */
var UPDATE_ORIGIN = 'https://mahmoudnagy486.github.io/quraa/';
var UPDATE_JSON = UPDATE_ORIGIN + 'version.json';
var UPDATE_ICON = UPDATE_ORIGIN + 'icon-512.png';
/* رقم النسخة المثبّتة فعليًا على الموبايل — مش رقم الويب، عشان التحديث يبان */
function installedCode(){
  var c = parseInt(window.APP_VCODE || 0, 10);
  if (IS_APP && window.App && window.App.apkVersion){
    try { var a = parseInt(window.App.apkVersion(), 10); if (a > 0) c = a; } catch(e){}
  }
  return c;
}
var UPD = null;            /* {version, code, url, size} لما يبقى فيه تحديث */
var UPD_PUB = null;        /* النسخة المنشورة على الموقع: version/code/updated/size/notes */
var UPD_STATE = 'idle';    /* idle | checking | ok | fail */
var UPD_TRIED = false;
function fetchPublished(){
  var url = UPDATE_JSON + '?t=' + Date.now();
  return fetch(url, { cache: 'no-store' }).then(function(r){
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return r.json();
  }).then(function(j){
    if (!j || !j.version) throw new Error('bad-json');
    var code = parseInt(j.versionCode || j.code || 0, 10);
    var apk = j.apk || (UPDATE_ORIGIN + 'quraa-latest.apk');
    try { apk = new URL(apk, UPDATE_JSON).href; } catch(e){}
    UPD_PUB = {
      version: String(j.version),
      code: code,
      updated: j.updated ? String(j.updated) : '',
      size: parseInt(j.size || 0, 10) || 0,
      notes: j.notes ? String(j.notes) : '',
      url: apk
    };
    var local = installedCode();
    var newer = code ? (local ? code > local : true)
                     : (j.version ? verCmp(j.version, APP_VERSION) > 0 : false);
    UPD = newer ? { version: UPD_PUB.version, code: code, url: apk, size: UPD_PUB.size } : null;
    UPD_STATE = 'ok';
    return UPD_PUB;
  }).catch(function(e){
    UPD_STATE = 'fail';
    throw e;
  });
}
function refreshUpdView(){
  var c = cur();
  if (c && (c.v === 'settings' || c.v === 'home')) render();
}
function checkUpdateSilent(){
  if (UPD_TRIED) return;
  UPD_TRIED = true;
  UPD_STATE = 'checking';
  fetchPublished().then(refreshUpdView, function(){ refreshUpdView(); });
}
/* بطاقة التحديث: بتعرض النسخة المنشورة على الموقع دايمًا، ولو النت قطع بتقول مش قادرة تتأكد */
function updCardHtml(){
  var ic = '<img src="' + UPDATE_ICON + '" alt="" style="width:46px;height:46px;border-radius:12px;flex:0 0 auto;object-fit:cover">';
  var body;
  if (UPD_PUB){
    body = '<div class="hint">المنشور: ' + ar(UPD_PUB.version) + (UPD_PUB.code ? ' (' + ar(UPD_PUB.code) + ')' : '') +
      (UPD_PUB.updated ? ' · ' + esc(UPD_PUB.updated) : '') +
      (UPD_PUB.size ? ' · ' + fmtSize(UPD_PUB.size) : '') + '</div>' +
      '<div class="hint">نسختك: ' + ar(APP_VERSION) + (installedCode() ? ' (' + ar(installedCode()) + ')' : '') +
      (UPD ? ' — فيه تحديث جديد' : ' — آخر إصدار') + '</div>' +
      (UPD_PUB.notes ? '<div class="small" style="margin-top:6px">' + esc(UPD_PUB.notes) + '</div>' : '');
  } else if (UPD_STATE === 'checking'){
    body = '<div class="hint">بيدوّر على النسخة المنشورة…</div>';
  } else if (UPD_STATE === 'fail'){
    body = '<div class="hint">مش قادر أتأكد من التحديث دلوقتي — نسختك ' + ar(APP_VERSION) + '</div>';
  } else {
    body = '<div class="hint">نسختك: ' + ar(APP_VERSION) + '</div>';
  }
  return '<div class="card"><h3>التحديث</h3><div class="line">' + ic +
    '<div style="flex:1 1 auto">' + body + '</div>' +
    '<button class="icobtn" data-act="checkUpd" style="flex:0 0 auto" aria-label="اتأكد من التحديث" title="اتأكد من التحديث">' + ICO.again + '</button></div></div>';
}
function checkUpdate(){
  toast('بيدوّر على تحديث…', 1500);
  UPD_STATE = 'checking'; refreshUpdView();
  var done = false;
  var timer = setTimeout(function(){ if (!done){ done = true; toast('مش قادر أتأكد من التحديث دلوقتي — نسختك ' + ar(APP_VERSION), 3600); } }, 9000);
  fetchPublished().then(function(pub){
    if (done) return; done = true; clearTimeout(timer);
    toast(UPD ? ('فيه نسخة أحدث: ' + ar(pub.version) + ' — نزّلها من تحت')
              : ('أنت على آخر إصدار (' + ar(pub.version) + ')'), 4000);
    refreshUpdView();
  }).catch(function(){
    if (done) return; done = true; clearTimeout(timer);
    toast('مش قادر أتأكد من التحديث دلوقتي — نسختك ' + ar(APP_VERSION), 3600);
    refreshUpdView();
  });
}

document.addEventListener('click', function(e){
  var up = e.target && e.target.closest ? e.target.closest('[data-upd]') : null;
  if (up && UPD && UPD.url){
    e.preventDefault(); e.stopPropagation();
    startApkUpdate();
    return;
  }
}, true);

/* ---------------- boot ---------------- */
var ALL_P = null;
function loadAllData(){
  if (window.ALL) return Promise.resolve(window.ALL);
  if (ALL_P) return ALL_P;
  ALL_P = new Promise(function(res, rej){
    var s = document.createElement('script');
    s.src = 'data/all.js';
    s.onload = function(){ res(window.ALL); };
    s.onerror = function(){ ALL_P = null; rej(new Error('all.js')); };
    document.head.appendChild(s);
  });
  return ALL_P;
}
function loadReciter(id){
  try { localStorage.setItem('qm_all_used', '1'); } catch(e){}
  if (RECS[id]) return Promise.resolve(RECS[id]);
  if (window.ALL && window.ALL[id]){ RECS[id] = window.ALL[id]; return Promise.resolve(RECS[id]); }
  /* data is loaded once, on demand: nothing bulky sits in memory at startup */
  return loadAllData().then(function(all){
    if (all && all[id]){ RECS[id] = all[id]; return RECS[id]; }
    throw new Error('no data');
  });
}

/* source labels may contain digits (e.g. 1387 هـ) — render them in Arabic numerals too */
try {
  IDX.reciters.forEach(function(r){
    r.moshafs.forEach(function(m){ m.label = ar(m.label); });
  });
} catch(e){}
purgeOldCaches();
loadEvents();
applyLook();
offlineBanner();
/* بيانات الحفلات بقت من data/events — الطلب القديم لـevents.json كان بيعمل CORS error فى الكونسول */
loadEventsIndex();
/* مفيش تحميل مسبق لـ all.js (٣٦٠ كيلو) — بيتحمّل أول ما تفتح قارئ فعلاً */
loadDownloaded().then(function(){
  /* لو الصفحة اتفتحت على لينك (#/...) نفتح الشاشة اللى فيه، وإلا الرئيسية */
  var opened = false;
  try { opened = openFromHash(); } catch(e){ opened = false; }
  if (!opened) render();
  try { setPlayerMini(!!S.plMini, true); restorePlayState(); } catch(e){}
  try {
    window.addEventListener('hashchange', function(){
      if (location.hash === routeHash.__last) return;
      openFromHash();
    });
  } catch(e){}
  setTimeout(checkUpdateSilent, 1200);
  if (IS_APP && window.App.ready) { try { window.App.ready(); } catch(e){} }
});
})();
