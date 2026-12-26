'use strict';
/* ================= data ================= */
var M = window.META || {}, X = window.IDX || null, SEP = '\u0001';
var BOOKS = M.books || [], TOPICS = M.topics || [], GRADES = M.grades || [];
var N = BOOKS.length ? (BOOKS[BOOKS.length - 1].start + BOOKS[BOOKS.length - 1].n) : 0;
/* the hadith metadata is not needed to show the home list: it loads after the first
   frame, and any screen that needs it waits for it behind a loading line */
var METAP = null, META_APPLIED = !!(window.META && window.META.books);
function metaReady() {
  if (META_APPLIED || !window.META) return false;
  M = window.META;
  BOOKS = M.books || []; TOPICS = M.topics || []; GRADES = M.grades || [];
  N = BOOKS.length ? (BOOKS[BOOKS.length - 1].start + BOOKS[BOOKS.length - 1].n) : 0;
  SEC = b64(M.sec); HNO = new Uint16Array(b64(M.h).buffer); GRD = new Uint16Array(b64(M.g).buffer);
  TPC = b64(M.tp); CUT = new Uint16Array(b64(M.cut).buffer); NAR = new Uint16Array(b64(M.nar).buffer);
  NARRATORS = M.narrators || [];
  NUMS = M.num ? M.num.split(',') : [];
  NBYTES = (N + 7) >> 3;
  META_APPLIED = true;
  return true;
}
function ensureMeta() {
  if (META_APPLIED) return Promise.resolve();
  if (window.META && metaReady()) return Promise.resolve();
  if (!METAP) METAP = loadJS('data/meta.js').then(function () {
    if (metaReady()) return true;
    return loadJS('data/meta.js').then(function () { return metaReady(); }, function () { return false; });
  }, function () {
    return loadJS('data/meta.js').then(function () { return metaReady(); }, function () { return false; });
  });
  return METAP;
}

function b64(s) {
  var bin = atob(s), a = new Uint8Array(bin.length);
  for (var i = 0; i < bin.length; i++) a[i] = bin.charCodeAt(i);
  return a;
}
var SEC = M.sec ? b64(M.sec) : new Uint8Array(0);
var HNO = M.h ? new Uint16Array(b64(M.h).buffer) : new Uint16Array(0);
var GRD = M.g ? new Uint16Array(b64(M.g).buffer) : new Uint16Array(0);
var TPC = M.tp ? b64(M.tp) : new Uint8Array(0);
var CUT = M.cut ? new Uint16Array(b64(M.cut).buffer) : new Uint16Array(0);
var NAR = M.nar ? new Uint16Array(b64(M.nar).buffer) : new Uint16Array(0);
var NARRATORS = M.narrators || [];
var GLOSS = window.GLOSS || {};
/* معاني مربوطة بالحديث نفسه: GLOSSDOC["<book>:<رقم>"] = { كلمة مجرّدة: [الكلمة، المعنى، المرجع] } */
var GLOSSDOC = window.GLOSSDOC || {};
/* قاموس قسم السنة كله: كلمة مجرّدة ← معنى. ملفه مولَّد آليًا (data/gloss_sunna.js)،
   فأي دفعة جديدة تتركّب من غير تعديل كود. */
var GLOSSSUNNA = window.GLOSSSUNNA || {};
function docGloss(docKey, word) {
  var d = GLOSSDOC[docKey];
  return (d && d[word]) ? d[word] : null;
}
/* صور الكلمة التي تُجرَّب قبل الحكم بأنها غير موجودة، بالترتيب:
   الكلمة كما هي، ثم بلا «ال»، ثم بلا حرف عطف/جر ملزوق (و ف ب ل ك) مرة واحدة،
   ثم بلا ضمير في الآخر (ها هم كم نا ه) مرة واحدة.
   ولا تُجرَّب صورة بعد التجريد طولها ٣ حروف أو أقل. */
function glossForms(w) {
  var out = [w], seen = {};
  seen[w] = 1;
  function add(x) { if (x && x.length > 3 && !seen[x]) { seen[x] = 1; out.push(x); } }
  var noAl = w.replace(/^ال/, '');
  add(noAl);
  var noPre = w.replace(/^[وفبلك]/, '');
  add(noPre);
  add(noPre.replace(/^ال/, ''));
  out.slice().forEach(function (b) {
    var prons = ['ها', 'هم', 'كم', 'نا', 'ه'];
    for (var i = 0; i < prons.length; i++) {
      var pn = prons[i];
      if (b.length - pn.length > 3 && b.slice(-pn.length) === pn) {
        add(b.slice(0, b.length - pn.length));
        add(b.slice(0, b.length - pn.length).replace(/^ال/, ''));
      }
    }
  });
  return out;
}
/* معنى الحديث نفسه أولًا، ثم قاموس القسم، ثم القاموس العام — بأول صورة تُطابق */
/* صيغ الفعل والاسم بتوصل لنفس المادة: يتثاقل ← تثاقل ← ثاقل ← ثقل.
   بنجرّد السوابق واللواحق المعروفة، وبعدين حروف العلّة، وبندوّر على كل صيغة. */
var GLOSS_PRE = ['است', 'مست', 'يت', 'تت', 'ان', 'من', 'ي', 'ت', 'ن', 'أ', 'م', 'س'];
var GLOSS_SUF = ['تم', 'تن', 'وا', 'ون', 'ين', 'ات', 'ان', 'ها', 'هم', 'كم', 'نا', 'ة', 'ه', 'ت'];
function glossRootForms(w) {
  var out = [w], seen = {}, i;
  seen[w] = 1;
  function add(x) { if (x && x.length >= 3 && !seen[x]) { seen[x] = 1; out.push(x); } }
  var base = [w];
  for (i = 0; i < GLOSS_PRE.length; i++) {
    if (w.indexOf(GLOSS_PRE[i]) === 0 && w.length - GLOSS_PRE[i].length >= 3) add(w.slice(GLOSS_PRE[i].length));
  }
  base = out.slice();
  for (var b = 0; b < base.length; b++) {
    for (i = 0; i < GLOSS_SUF.length; i++) {
      var suf = GLOSS_SUF[i];
      if (base[b].length - suf.length >= 3 && base[b].slice(-suf.length) === suf) add(base[b].slice(0, base[b].length - suf.length));
    }
  }
  /* حروف العلّة جوه الكلمة: ثاقل ← ثقل، يقول ← قل */
  base = out.slice();
  for (var c = 0; c < base.length; c++) {
    var x = base[c];
    if (x.length < 4) continue;
    for (var j = 1; j < x.length - 1; j++) {
      if ('اوي'.indexOf(x.charAt(j)) >= 0) add(x.slice(0, j) + x.slice(j + 1));
    }
  }
  return out;
}
function glossLookup(docKey, word) {
  var forms = glossForms(word).concat(glossRootForms(word));
  if (docKey) {
    for (var i = 0; i < forms.length; i++) {
      var d = docGloss(docKey, forms[i]);
      if (d) return d;
    }
  }
  for (var j = 0; j < forms.length; j++) {
    if (GLOSSSUNNA[forms[j]]) return [word, GLOSSSUNNA[forms[j]]];
  }
  for (var k2 = 0; k2 < forms.length; k2++) {
    if (GLOSS[forms[k2]]) return GLOSS[forms[k2]];
  }
  return null;
}
/* the same normalisation the dictionary index was built with: no diacritics,
   alef/ya/ta-marbuta unified, and only the letters kept */
function nzw(x) {
  return x.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
    .replace(/[^\u0621-\u064A]+/g, '');
}
var GWORDS = [];
/* the first n words of the passage, cut at a sentence boundary; nothing is reworded */
function firstSentences(text, n) {
  var parts = text.split(/(?<=[\.\u061F\u06D4])\s+/);
  var out = '', words = 0;
  for (var i = 0; i < parts.length; i++) {
    out += (out ? ' ' : '') + parts[i];
    words += parts[i].split(/\s+/).length;
    if (words >= n) return { text: out, more: i < parts.length - 1 };
  }
  return { text: out, more: false };
}
var NAME_WORDS = null;
function nameWords() {
  if (NAME_WORDS) return NAME_WORDS;
  NAME_WORDS = {};
  for (var i = 0; i < NARRATORS.length; i++) {
    var ws = norm(NARRATORS[i] || '').split(' ');
    for (var j = 0; j < ws.length; j++) if (ws[j].length > 2) NAME_WORDS[ws[j]] = 1;
  }
  return NAME_WORDS;
}
function isName(tok) {
  var k = norm(tok);
  if (!k) return false;
  var nw = nameWords();
  if (nw[k]) return true;
  var parts = k.split(' ');
  for (var i = 0; i < parts.length; i++) if (nw[parts[i]]) return true;
  return false;
}
/* ================= حدّ المتن =================
   الداتا فيها نص واحد: السند والمتن في حقل واحد. السند مبني على الفواصل، كل حلقة
   صيغة (حدثنا/أخبرنا/عن/سمعت/قال) وبعدها اسم. فالحدّ = أول مقطع مش صيغة سند.
   الحدّ للتعلّم فقط: النص المعروض يبقى كاملًا كما هو، وما يتقصّ منه حرف. */
var CHAIN_FORM = /^(?:و|ف)?(?:حدثنا|حدثني|حدثناه|اخبرنا|اخبرني|اخبرناه|انبانا|انباني|عن|سمعت|سمع|قال|قالت|قالا|قالوا|يقول|يحدث|ذكر|ح)$/;
var CHAIN_VERB = /^(?:قال|قالت|قالا|قالوا|يقول|فقال|رايت|راي|رايته|سمعت|كان|كانت|جاء|اتي|دخل|خرج|صلي|صام|امر|نهي|ذكر|سال|سئل|حدث|اخبر|لعن|قام|رجع|ذهب|كنا|كنت|لقد|قد|ثم|قلت|قلنا)$/;
function chainSeg(seg) {
  var t = String(seg || '').split(/\s+/).map(nzw).filter(Boolean);
  if (!t.length || t.length > 14) return false;
  var i = 0, saw = false;
  while (i < t.length && CHAIN_FORM.test(t[i])) { i++; saw = true; }
  if (!saw) return false;
  for (var j = i; j < t.length; j++) if (CHAIN_VERB.test(t[j])) return false;
  return (t.length - i) <= 8;
}
function matnCut(txt) {
  var s = String(txt || '');
  if (!s) return 0;
  var segs = [], start = 0, i;
  for (i = 0; i < s.length; i++) { if (s.charAt(i) === '\u060C') { segs.push([start, i]); start = i + 1; } }
  segs.push([start, s.length]);
  for (var k = 0; k < segs.length; k++) {
    var seg = s.slice(segs[k][0], segs[k][1]);
    if (chainSeg(seg)) continue;
    var off = segs[k][0];
    var m = /^\s*(?:و|ف)?(?:قال|قالت|يقول|فقال|أن|أنه|أنها|عن|سمعت)\s*:?\s*/.exec(seg);
    if (m && m[0].trim()) off = segs[k][0] + m[0].length;
    return off;
  }
  return 0;   /* لا سند ظاهر: كل النص متن، والتعلّم كما هو */
}
/* الكلمة المعلّمة تُعلَّم مرة واحدة في الحديث: التكرار في نفس الحديث لا يُكرّر العلامة،
   وأسماء الرواة لا تُعلَّم، ولا تُعلَّم أي كلمة قبل بداية المتن (السند كله خارج التعلّم).
   ومعاني الحديث نفسه (GLOSSDOC) تُقدَّم على القاموس العام. */
/* اسم علم بعد الكلمة: «سهل بن حنيف» — الكلمة هنا اسم، فلا تُعلَّم.
   القاعدة عن الموضع فقط: لا تُعلَّم، ولا ينتقل المعنى لكلمة مجاورة. */
var GLOSS_NAME_NEXT = { 'بن': 1, 'ابن': 1, 'بنت': 1, 'اب': 1, 'ابي': 1, 'ابو': 1, 'ابنة': 1 };
var GLOSS_GUARD_SUPPRESSED = 0;
function glossNameNext(parts, i) {
  var j = i + 1, seen = 0;
  while (j < parts.length && seen < 1) {
    if (!parts[j] || /^\s+$/.test(parts[j])) { j++; continue; }
    seen++;
  }
  return j < parts.length ? !!GLOSS_NAME_NEXT[nzw(parts[j])] : false;
}
var GWCYC = 0;   /* عدّاد دورة ألوان الكلمات الغريبة داخل النص الواحد */
function linkWords(txt, docKey) {
  var parts = txt.split(/(\s+)/), out = [], seen = {}, pos = 0, cut = matnCut(txt);
  GWCYC = 0;
  for (var i = 0; i < parts.length; i++) {
    var tok = parts[i];
    if (!tok || /^\s+$/.test(tok)) { out.push(tok); pos += tok.length; continue; }
    /* علامة الترقيم تبقى خارج الكلمة المعلّمة، فلا يصير الفاصل جزءًا من اللون */
    var core = tok, tail = '';
    var tm = /[\u060C\u061B\u061F.,!?:؛]+$/.exec(tok);
    if (tm) { tail = tm[0]; core = tok.slice(0, tok.length - tail.length); }
    var k = nzw(core), hit = k ? glossLookup(docKey, k) : null;
    if (hit && glossNameNext(parts, i)) { GLOSS_GUARD_SUPPRESSED++; hit = null; }
    if (hit && !seen[k] && pos >= cut) {   /* فلتر الأسماء اتشال: السند كله خارج التعلّم بالموضع */
      seen[k] = 1;
      GWORDS.push(k);
      GWCYC = (GWCYC % 4) + 1;   /* ألوان متدورة: الكلمة اللي بعدها بلون مختلف */
      out.push('<span class="gw gwc' + GWCYC + '" data-gw="' + k + '" data-doc="' + esc(docKey) + '">' + esc(core) + '</span>' + esc(tail));
    } else out.push(esc(tok));
    pos += tok.length;
  }
  return out.join('');
}
function openSheet(key, listMode) {
  var sh = document.getElementById('gsheet');
  if (!sh) {
    sh = document.createElement('div');
    sh.id = 'gsheet'; sh.className = 'gsheet';
    sh.innerHTML = '<div class="gshead"><span class="gword"></span><button class="gx" aria-label="إغلاق">×</button></div>' +
      '<div class="gsrc"></div><div class="gmean"></div>';
    document.body.appendChild(sh);
    sh.querySelector('.gx').onclick = function (ev) { ev.stopPropagation(); closeSheet(); };
    sh.onclick = function (ev) { ev.stopPropagation(); };
  }
  var word = sh.querySelector('.gword'), src = sh.querySelector('.gsrc'), mean = sh.querySelector('.gmean');
  if (listMode) {
    word.textContent = 'كلمات هذا الحديث';
    src.textContent = ar(listMode.length) + ' كلمة لها معنى';
    var h = '<div class="glist">';
    listMode.forEach(function (k, n) {
      h += '<button class="gitem" data-gw="' + k + '"><b>' + esc(k) + '</b><span>' + esc(GLOSS[k][0].slice(0, 60)) + '…</span></button>';
    });
    mean.innerHTML = h + '</div>';
    mean.querySelectorAll('.gitem').forEach(function (b) {
      b.onclick = function () { openSheet(b.dataset.gw); };
    });
  } else {
    var e = GLOSS[key];
    if (!e) return;
    word.textContent = key;
    src.textContent = '';   /* لا مصدر ولا مرجع في الواجهة */
    mean.textContent = e[0];
  }
  sh.classList.add('on');
  document.body.classList.add('sheetopen');
  var el = document.querySelector('.gw[data-gw="' + key + '"]');
  if (el && !listMode && el.getBoundingClientRect().bottom > window.innerHeight * 0.55) {
    el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }
}
function closeSheet() {
  var sh = document.getElementById('gsheet');
  if (sh) sh.classList.remove('on');
  document.body.classList.remove('sheetopen');
}
document.addEventListener('click', function () { closeSheet(); });
var BID = null, BABS = {}, babsP = null, SEARCHMODE = 'word';
var NUMS = M.num ? M.num.split(',') : [];
var VOCAB = null;
var OFF = null;
var POST = null;
var IDXP = null;
function ensureIndex() {
  if (VOCAB) return Promise.resolve();
  if (!IDXP) {
    var one = function (bust) {
      return loadJS('data/index.js' + (bust ? '?r=' + Date.now() : '')).then(function () {
        var X0 = window.IDX;
        /* ملف ناقص أو صفحة خطأ: من غير الفحص ده كان بيكسر البحث نهائيًا */
        if (!X0 || typeof X0.v !== 'string' || !X0.o) throw new Error('index-broken');
        X = X0; VOCAB = X.v.split('\n'); OFF = new Uint32Array(b64(X.o).buffer); POST = b64(X.p);
      });
    };
    IDXP = one(0).catch(function () { return one(1); }).catch(function () { IDXP = null; throw new Error('index-broken'); });
  }
  return IDXP;
}
/* ===== فهرس البحث مقسوم على حروف: أول بحث بينزّل حزمة الحروف اللي فيه بس ===== */
var IDXK = null, IDXKP = null, SHV = {}, SHP = {};
function idxHex(ch) { return ch.charCodeAt(0).toString(16); }
function idxKeyFor(t) {
  if (!t || !IDXK) return null;
  if (t.length >= 2) { var k2 = idxHex(t.charAt(0)) + '-' + idxHex(t.charAt(1)); if (IDXK[k2]) return k2; }
  var k1 = idxHex(t.charAt(0)); if (IDXK[k1]) return k1;
  if (t.length >= 2) { var k2b = idxHex(t.charAt(0)) + '-' + idxHex(t.charAt(1)); if (IDXK[k2b]) return k2b; }
  return null;
}
function loadShard(k) {
  if (SHP[k]) return SHP[k];
  var one = function (bust) {
    return loadJS('data/idx/' + k + '.js' + (bust ? '?r=' + Date.now() : '')).then(function () {
      var o = window.IDXSH && window.IDXSH[k];
      /* حزمة ناقصة = فهرس مكسور: بنرفضها بدل ما نبني فهرس فاضي */
      if (!o || typeof o.v !== 'string' || !o.o) throw new Error('shard-broken');
      SHV[k] = { words: String(o.v).split('\n'), offs: new Uint32Array(b64(o.o).buffer), post: b64(o.p) };
      return SHV[k];
    });
  };
  return SHP[k] = one(0).catch(function () { return one(1); }).catch(function () { SHP[k] = null; return null; });
}
function buildIndexFromShards() {
  var keys = Object.keys(SHV);
  if (!keys.length) return;
  var rows = [], i, j;
  for (i = 0; i < keys.length; i++) {
    var sh = SHV[keys[i]];
    for (j = 0; j < sh.words.length; j++) rows.push([sh.words[j], sh.post, sh.offs[j], sh.offs[j + 1]]);
  }
  rows.sort(function (a, b) { return a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0; });
  var total = 0;
  for (i = 0; i < rows.length; i++) total += rows[i][3] - rows[i][2];
  var post = new Uint8Array(total), offs = new Uint32Array(rows.length + 1), p = 0;
  VOCAB = [];
  for (i = 0; i < rows.length; i++) {
    VOCAB.push(rows[i][0]); offs[i] = p;
    post.set(rows[i][1].subarray(rows[i][2], rows[i][3]), p); p += rows[i][3] - rows[i][2];
  }
  offs[rows.length] = p; OFF = offs; POST = post;
}
function ensureIndexFor(q) {
  if (VOCAB) return Promise.resolve();
  if (!IDXKP) {
    var mone = function (bust) {
      return loadJS('data/idx/manifest.js' + (bust ? '?r=' + Date.now() : '')).then(function () {
        var L = window.IDXKEYS || [];
        if (!L.length) throw new Error('idx-manifest');
        IDXK = {};
        for (var i = 0; i < L.length; i++) IDXK[L[i]] = 1;
      });
    };
    IDXKP = mone(0).catch(function () { return mone(1); }).catch(function () { IDXK = null; IDXKP = null; throw new Error('idx-manifest'); });
  }
  return IDXKP.then(function () {
    var words = String(q || '').trim().split(/\s+/).filter(Boolean), keys = {}, any = false;
    for (var i = 0; i < words.length; i++) {
      var base = norm(words[i]);
      var forms = [base].concat(variants(base));
      for (var j = 0; j < forms.length; j++) { var k = idxKeyFor(forms[j]); if (k) { keys[k] = 1; any = true; } }
    }
    if (!any) { var k0 = idxKeyFor(norm(words[0] || '')); if (k0) keys[k0] = 1; }
    var ks = Object.keys(keys);
    if (!ks.length) return;
    return Promise.all(ks.map(loadShard)).then(function () {
      buildIndexFromShards();
      if (!VOCAB) throw new Error('index-broken');
    });
  });
}
/* إعادة محاولة من المستخدم: نصفّر كل حاجة والفهرس بيتبني من جديد */
function idxReset() {
  VOCAB = null; OFF = null; POST = null; IDXP = null; IDXKP = null; IDXK = null;
  SHP = {}; SHV = {}; try { window.IDXSH = {}; } catch (e) { }
}
function idxRetryLine() {
  return '<div class="hint" data-idxretry="1" style="text-decoration:underline;cursor:pointer">تعذّر تحضير الفهرس. اضغط لتحديثه</div>';
}
document.addEventListener('click', function (e) {
  var el = e.target && e.target.closest ? e.target.closest('[data-idxretry]') : null;
  if (!el) return;
  e.preventDefault(); e.stopPropagation();
  idxReset();
  var qi = document.getElementById('q');
  if (qi && qi.value.trim()) { qi.dispatchEvent(new Event('input', { bubbles: true })); return; }
  var top = stack[stack.length - 1];
  if (top && top.fn) top.fn();
}, true);
var GLOSSP = null, GLOSSL = false;
function ensureGlossary() { GLOSSL = true; return Promise.resolve(); }   /* meanings removed on request */
var SHARHP = null, SHARHF = null;
var FBP = null, FBL = false;
function ensureFbMap() {
  if (FBL || window.FBMAP) { FBL = true; return Promise.resolve(); }
  if (!FBP) FBP = loadJS('data/fb_status.js').then(function () { FBL = true; });
  return FBP;
}
function fbStatus(d) {
  var M2 = window.FBMAP;
  if (!M2 || !M2.st) return null;
  var c = M2.st.charAt(d);
  if (c === '0' || c === '' || c === '9') return null;
  var key = ['row', 'no_commentary', 'pending', 'unlocated'][+c];
  return (M2.lines && M2.lines[key]) || null;
}
function ensureSharhFull() { return Promise.resolve(); }   /* replaced by the chunk system */
function ensureSharh() { return Promise.resolve(); }   /* bundled commentary removed on request */
var NBYTES = (N + 7) >> 3;   /* recomputed in metaReady() */

/* ================= helpers ================= */
function norm(s) {
  return s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0622\u0623\u0625]/g, '\u0627')
    .replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
    .replace(/\u0624/g, '\u0648').replace(/\u0626/g, '\u064A')
    .replace(/[^\u0621-\u064A\u0660-\u0669a-zA-Z0-9]+/g, ' ')
    .replace(/\s+/g, ' ').trim();
}
/* Arabic count grammar in one place: ١ و٢ المفرد، ٣–١٠ الجمع، ١١+ المفرد المنصوب */
function arCount(n, one, two, few, many) {
  n = Math.abs(Math.round(+n || 0));
  var w = (n === 1) ? one : (n === 2) ? two : (n >= 3 && n <= 10) ? few : many;
  return ar(n) + ' ' + w;
}
function nHadith(n) { return arCount(n, 'حديث', 'حديثان', 'أحاديث', 'حديثًا'); }
function nBook(n) { return arCount(n, 'كتاب', 'كتابان', 'كتب', 'كتابًا'); }
function nBab(n) { return arCount(n, 'باب', 'بابان', 'أبواب', 'بابًا'); }
function nDhikr(n) { return arCount(n, 'ذكر', 'ذكران', 'أذكار', 'ذكرًا'); }
function nTopic(n) { return arCount(n, 'موضوع', 'موضوعان', 'موضوعات', 'موضوعًا'); }
function nMasala(n) { return arCount(n, 'مسألة', 'مسألتان', 'مسائل', 'مسألة'); }
function nAthar(n) { return arCount(n, 'أثر', 'أثران', 'آثار', 'أثرًا'); }
function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
function cite(s) {
  return String(s == null ? '' : s)
    .replace(/([صج])[\s\u00A0]*([0-9]+)/g, function (m, a, b) { return a + '\u00A0' + b; })
    .replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; });
}
function saw(t) { return esc(t).replace(/\uFDFA/g, '<span class="saw">\uFDFA</span>'); }
/* أرقام عربية-هندية لأي نص جاي من البيانات (مراجع، سنوات، أعداد) */
function arD(s) { return String(s == null ? '' : s).replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }); }
function esc(s) { return s.replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

/* ================= cross-reference links ================= */
/* A text field may hold {{display|target}}. Targets resolve against data this
   build actually ships; anything that does not resolve renders as plain text. */
var XLRE = /\{\{([^{}|\n]{1,160})\|([^{}\n]{1,200})\}\}/g;
var XLIDS = null, XLH = null;
function xlIds() {
  if (XLIDS) return XLIDS;
  XLIDS = window.XL || { s: [], gz: [], sr: [] };
  XLIDS.s = XLIDS.s || []; XLIDS.gz = XLIDS.gz || []; XLIDS.sr = XLIDS.sr || [];
  XLIDS._s = {}; XLIDS._gz = {}; XLIDS._sr = {};
  XLIDS.s.forEach(function (i) { XLIDS._s[i] = 1; });
  XLIDS.gz.forEach(function (i) { XLIDS._gz[i] = 1; });
  XLIDS.sr.forEach(function (i) { XLIDS._sr[i] = 1; });
  return XLIDS;
}
function xlDocFor(bid, num) {
  if (!XLH) {
    XLH = {};
    for (var d = 0; d < NUMS.length; d++) {
      var b = BOOKS[bookIndex(d)].id;
      (XLH[b] || (XLH[b] = {}))[NUMS[d]] = d;
    }
  }
  var t = XLH[bid];
  if (t && t[num] !== undefined) return t[num];
  /* بعض الأرقام في هذه النسخة تحمل لاحقة الرواية (2652a/b/c/d)؛ الرقم المجرد يُحال إلى أول رواية له */
  if (t && /^[0-9]+$/.test(String(num))) {
    var suf = 'abcd';
    for (var i = 0; i < suf.length; i++) {
      var v = t[num + suf.charAt(i)];
      if (v !== undefined) return v;
    }
  }
  return null;
}
function xlFiqhQ(id) {
  var M = window.FIQHQMAP;
  if (!M) return null;
  for (var k in M) {
    var J = M[k];
    if (!J || !J.questions) continue;
    for (var i = 0; i < J.questions.length; i++) if (String(J.questions[i].id) === String(id)) return J.questions[i];
  }
  return null;
}
function xlResolve(t) {
  var i = t.indexOf(':');
  if (i < 0) return null;
  var kind = t.slice(0, i), rest = t.slice(i + 1).trim();
  if (!rest) return null;
  if (kind === 'h') {
    var j = rest.lastIndexOf(':');
    if (j < 0) return null;
    var d = xlDocFor(rest.slice(0, j), rest.slice(j + 1));
    if (d === null) return null;
    return { title: 'حديث', pre: function () { return hadithReady(d); }, run: function () { hadithView(d); } };
  }
  /* the old مواقف / الغزوات / السرايا pools are no longer in the build: a link to one of
     them renders as plain text instead of opening an empty screen */
  if (kind === 'b') {
    var p = rest.split(':');
    if (p.length < 2) return null;
    var bi = -1;
    for (var k = 0; k < BOOKS.length; k++) if (BOOKS[k].id === p[0]) bi = k;
    if (bi < 0) return null;
    var si = +p[1];
    if (!(si >= 0 && si < (BOOKS[bi].sections || []).length)) return null;
    var bai = p.length > 2 ? +p[2] : -1;
    return { title: BOOKS[bi].sections[si], pre: function () { return Promise.resolve(); },
             run: function () { if (bai >= 0) babView(p[0], si, bai); else sectionView(p[0], si); } };
  }
  if (kind === 'bab') {
    var IB = window.FIQHIDX;
    if (!IB) return null;
    var bb = (IB.babs || []).filter(function (x) { return x.id === rest; })[0];
    if (!bb) return null;
    return { title: bb.title || '', pre: function () { return fiqhLoadAll(); },
             run: function () { fiqhBab(rest, bb.file); } };
  }
  if (kind === 'topic') {
    var IT = window.FIQHIDX;
    if (!IT) return null;
    var tt = (IT.topics || []).filter(function (x) { return x.id === rest; })[0];
    if (!tt) return null;
    return { title: tt.title || '', pre: function () { return fiqhLoadAll(); },
             run: function () { fiqhTopic(rest); } };
  }
  if (kind === 'm') {
    var q = xlFiqhQ(rest);
    if (!q) return null;
    return { title: 'مسألة', pre: function () { return fiqhLoadAll(); }, run: function () { fiqhQ(q); } };
  }
  if (kind === 't') {
    var z = rest.split(':');
    if (z.length < 2) return null;
    return { title: '', pre: function () { return Promise.resolve(); }, run: function () { openTafsirAyah(+z[0], +z[1]); } };
  }
  return null;
}
/* إحالة الحديث في الكلام: «البخاري (1359)» تصير رابطًا يفتح الحديث في السنة النبوية،
   وترجع منها إلى نفس الموضع. ما لا يُوجد له حديث بعينه يبقى كلامًا عاديًا، لا رابطًا فارغًا. */
var CITE_BOOKS = [
  ['صحيح البخاري', 'bukhari'], ['البخاري', 'bukhari'],
  ['صحيح مسلم', 'muslim'], ['مسلم', 'muslim'],
  ['سنن أبي داود', 'abudawud'], ['أبي داود', 'abudawud'], ['أبو داود', 'abudawud'],
  ['سنن الترمذي', 'tirmidhi'], ['جامع الترمذي', 'tirmidhi'], ['الترمذي', 'tirmidhi'],
  ['سنن النسائي', 'nasai'], ['النسائي', 'nasai'],
  ['سنن ابن ماجه', 'ibnmajah'], ['ابن ماجه', 'ibnmajah'], ['ابن ماجة', 'ibnmajah'],
  ['موطأ مالك', 'malik'], ['الدارمي', 'darimi'],
  ['الأدب المفرد', 'adab'], ['بلوغ المرام', 'bulugh'], ['مشكاة المصابيح', 'mishkat'],
  ['رياض الصالحين', 'riyad'], ['الشمائل المحمدية', 'shamail'],
  ['الأربعون النووية', 'nawawi40'], ['الأربعون القدسية', 'qudsi40']
];
var CITE_MAP = (function () { var o = {}; CITE_BOOKS.forEach(function (b) { o[b[0]] = b[1]; }); return o; })();
var CITE_RE = new RegExp('(' + CITE_BOOKS.map(function (b) { return b[0].replace(/\s+/g, '\\s+'); }).join('|') +
  ')[\\s\\(\\:\u2013\\-]{0,3}(?:برقم\\s*)?([0-9\u0660-\u0669]{1,5})(\\)?)', 'g');
function citeNum(t) {
  return String(t).replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); });
}
function citeLinks(plain) {
  var html = esc(plain);
  try {
    if (!window.BOOKS || !window.NUMS) return html;
    CITE_RE.lastIndex = 0;
    html = html.replace(CITE_RE, function (m, book, num) {
      var id = CITE_MAP[String(book).replace(/\s+/g, ' ')];
      if (!id) return m;
      var n = citeNum(num);
      var d = xlDocFor(id, n);
      if (d === null) return m;
      return '<a class="xlk" data-xl="h:' + id + ':' + n + '">' + m + '</a>';
    });
  } catch (e) { }
  return html;
}
/* العدد الفعّال للعدّاد: بلا عدد = ١، وأكثر من ١٠ يُعامَل كأنه ١، وما بينهما كما هو */
function adhEff(n) { n = +n || 0; if (n <= 0) return 1; return n > 10 ? 1 : n; }

/* البسملة والاستعاذة إذا بدأ بهما الكلام: سطر أول في وسط السطر، والكلام بعده */
var HEAD_MARKS = '[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]*';
function headWord(w) {
  return w.split('').map(function (c) {
    var cls = c === 'ا' ? '[اأإآٱ]' : c === 'ه' ? '[هة]' : c === 'ي' ? '[يى]' : c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return cls + HEAD_MARKS;
  }).join('');
}
function headRe(words) { return new RegExp('^\\s*' + words.split(' ').map(headWord).join('\\s+') + '\\s*'); }
var HEAD_RES = [headRe('بسم الله الرحمن الرحيم'), headRe('اعوذ بالله من الشيطان الرجيم')];
function headLine(html) {
  var s0 = String(html);
  if (s0.indexOf('<span class="bline">') === 0) return s0;
  for (var i = 0; i < HEAD_RES.length; i++) {
    var m = s0.match(HEAD_RES[i]);
    if (m) return '<span class="bline">' + m[0].replace(/\s+$/, '') + '</span>' + s0.slice(m[0].length);
  }
  return s0;
}/* أرقام السور من أسمائها (الجدول مولّد من ملفات التفسير) */
var SURAH_NUM = null;
function qSurahNum(name) {
  if (!SURAH_NUM) {
    SURAH_NUM = {};
    var M = window.SURAH_NAMES || {};
    for (var k in M) SURAH_NUM[String(M[k]).replace(/\s+/g, ' ').trim()] = +k;
  }
  /* طبقة التشكيل بتشكّل اسم السورة كمان، فالمقارنة بلا تشكيل */
  var k = String(name || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '').replace(/\s+/g, ' ').trim();
  return SURAH_NUM[k] || 0;
}
/* آيات متتالية مطبوعة واحدة واحدة «﴿نص﴾ السورة:رقم،» بتتجمع مقطع واحد: قوسين اتنين
   للمقطع كله، ورقم كل آية في دايرة بين الآيات، ومرجع واحد «السورة: من–إلى».
   التجميع من أرقام الآيات المطبوعة نفسها (متتالية في نفس السورة)، بلا تخمين. */
function mergeVerseRuns(raw) {
  var s = String(raw || '');
  if (s.indexOf('\uFD3F') < 0) return s;
  /* القوسان ممكن ييجوا بأي ترتيب في طبقة التشكيل، فالمطابقة على الاتنين */
  var re = /[\uFD3E\uFD3F]([^\uFD3E\uFD3F]{2,400})[\uFD3E\uFD3F]\s*([\u0600-\u06FF][\u0600-\u06FF\s]{0,24}?)\s*:\s*([0-9\u0660-\u0669]{1,3})\s*[،,]?/g;
  var hits = [], m;
  while ((m = re.exec(s))) {
    var num = +String(m[3]).replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); });
    var su = qSurahNum(m[2]);
    if (!su || !num) continue;
    hits.push({ start: m.index, end: m.index + m[0].length, text: m[1].trim(), su: su, n: num });
  }
  if (hits.length < 2) return s;
  var out = '', last = 0, i = 0;
  while (i < hits.length) {
    var j = i;
    while (j + 1 < hits.length && hits[j + 1].su === hits[i].su && hits[j + 1].n === hits[j].n + 1) j++;
    if (j > i) {
      var parts = [], k;
      for (k = i; k <= j; k++) parts.push(hits[k].text);
      /* المرجع جوه المقطع نفسه: لا اعتماد على مطابقة نص بعد التنعيم أو التشكيل */
      out += s.slice(last, hits[i].start) + '{' + hits[i].su + ':' + hits[i].n + '-' + hits[j].n + '|' + parts.join(' * ') + '}';
      last = hits[j].end;
    }
    i = j + 1;
  }
  return out + s.slice(last);
}
function linkify(text) {
  if (text === null || text === undefined) return '';
  var s = mergeVerseRuns(String(text)), out = '', last = 0, m;
  XLRE.lastIndex = 0;
  while ((m = XLRE.exec(s))) {
    out += citeLinks(s.slice(last, m.index));
    var disp = m[1], tgt = m[2].trim();
    if (xlResolve(tgt)) out += '<a class="xlk" data-xl="' + esc(tgt) + '">' + esc(disp) + '</a>';
    else out += esc(disp);
    last = m.index + m[0].length;
  }
  out += citeLinks(s.slice(last));
  return headLine(verseLayout(out));
}

/* ===== الآيات زي المصحف =====
   أي مقطع قرآني في أي شاشة: ياخد سطره لوحده، ويتحط في آخره رقم الآية من المرجع
   المحفوظ في data/qspans.js (مفيش رقم من عندنا). */
var QMAP = null;
function qAutoParts(txt) {
  var key = String(txt || '').replace(/\s+/g, ' ').trim();
  var A = window.QSPANS_AUTO || [];
  for (var i = 0; i < A.length; i++) {
    if (String(A[i].t).replace(/\s+/g, ' ').trim() === key) return A[i].p || null;
  }
  return null;
}
function qRefFor(txt) {
  if (!window.QSPANS && !window.QSPANS_AUTO) return '';
  if (!QMAP) {
    QMAP = {};
    /* المقطع بيتطابق برسم المصحف أو بطبعة الكتاب: النص اللي بيوصل للعرض ممكن
       يكون واحد منهم حسب ترتيب التحميل، والمرجع واحد. */
    window.QSPANS.forEach(function (x) {
      if (!x || !x.r) return;
      if (x.t) QMAP[String(x.t).replace(/\s+/g, ' ').trim()] = String(x.r);
      if (x.b) QMAP[String(x.b).replace(/\s+/g, ' ').trim()] = String(x.r);
    });
    (window.QSPANS_AUTO || []).forEach(function (x) {
      if (x && x.t && x.r) QMAP[String(x.t).replace(/\s+/g, ' ').trim()] = String(x.r);
    });
  }
  return QMAP[String(txt).replace(/\s+/g, ' ').trim()] || '';
}
function qRefLabel(r) {
  var m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(String(r || ''));
  if (!m) return '';
  return ar(+m[1]) + ':' + ar(+m[2]) + (m[3] ? '-' + ar(+m[3]) : '');
}
/* مرجع الآية بالشكل المطلوب: اسم السورة ثم رقمها بالأرقام العربية-الهندية */
function qRefName(r) {
  var m = /^(\d+):(\d+)(?:-(\d+))?$/.exec(String(r || ''));
  if (!m) return '';
  var nm = (window.SURAH_NAMES || {})[+m[1]] || ('سورة ' + ar(+m[1]));
  return nm + ':' + ar(+m[2]) + (m[3] ? '–' + ar(+m[3]) : '');
}
/* مرجع آية واحدة: اسم السورة ثم رقمها بالأرقام العربية-الهندية */
function surahRefName(su, ay) {
  var nm = (window.SURAH_NAMES || {})[+su] || ('سورة ' + ar(+su));
  return nm + ':' + ar(+ay);
}
function verseLayout(html) {
  if (!html || html.indexOf('{') < 0 && html.indexOf('\uFDFC') < 0 && html.indexOf('﴿') < 0 && html.indexOf('\uFD3F') < 0) return html;
  /* نقطة واحدة لكل الشاشات: أي آيات متتالية مطبوعة واحدة واحدة بتتجمع هنا قبل الرسم */
  try { html = mergeVerseRuns(html); } catch (e) { }
  var out = '', i = 0, n = html.length;
  while (i < n) {
    var c = html.charAt(i), open = null, close = null;
    if (c === '{') { open = '{'; close = '}'; }
    else if (c === '﴿') { open = '﴿'; close = '﴾'; }
    if (open) {
      var e = html.indexOf(close, i + 1);
      if (e > 0) {
        var inner = html.slice(i + 1, e);
        if (inner.indexOf('<') < 0 && inner.length > 3) {
          var blk = verseBlocks(inner);
          i = e + 1;
          /* مرجع مكتوب في النص بعد قوس الإغلاق (السورة:الآية): يتلمّ في سطر لوحده جوه البلوك،
             ما يلزقش في أول سطر الشرح اللي بعده. النص نفسه ما بيتغيّرش. */
          if (blk.indexOf('class="qn"') < 0) {
            var rm = /^[\s\u00A0]*([\u0600-\u06FF][\u0600-\u06FF\s\u00A0]{1,24}?)\s*:\s*([0-9\u0660-\u0669]{1,3}(?:\s*[\u2013-]\s*[0-9\u0660-\u0669]{1,3})?)\s*[.\u060C,]?/.exec(html.slice(i));
            if (rm) {
              blk = blk.replace(/<span class="qn">[\s\S]*?<\/span>|<\/span>$/, function (m) { return m; });
              blk = blk.replace(/<\/span>$/, '<span class="qn qnline">' + rm[1].replace(/\s+/g, ' ').trim() + ':' +
                String(rm[2]).replace(/[0-9]/g, function (d) { return String.fromCharCode(0x0660 + (+d)); }) + '</span></span>');
              i += rm[0].length;
            }
          }
          out += blk;
          continue;
        }
      }
    }
    out += c;
    i++;
  }
  return out;
}

/* مقطع واحد جواه أكتر من آية: الكتاب نفسه بيفصل بين الآيات بـ«*»، فالتقسيم من
   النص المنشور مش تخمين. ورقم كل آية من مرجع المقطع (سورة:من-إلى) اللي اتأكد من
   data/qspans.js. لو المرجع مش موجود أو عدد المقاطع ما يطابقش عدد الآيات،
   النص بيفضل زي ما هو بمرجعه، وما بيتخمّنش رقم. */
/* نص الآية بالحرف من المصحف المحفوظ (data/ayah_text.js): التقسيم من نص الآيات نفسها،
   مش بإزاحات حروف. لو النص مش متاح أو العدد مش مطابق، المقطع يفضل زي ما هو بلا تخمين. */
var AYMAP = null;
function ayMap() {
  if (!AYMAP) {
    AYMAP = {};
    var A = window.AYAHS || [];
    for (var i = 0; i < A.length; i++) AYMAP[A[i].s + ':' + A[i].a] = A[i].t;
  }
  return AYMAP;
}
function ayParts(su, from, to) {
  var M = ayMap(), out = [];
  for (var a = from; a <= to; a++) { var t = M[su + ':' + a]; if (!t) return null; out.push(t); }
  return out.length ? out : null;
}
function ayNorm(s) {
  return String(s || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g, '').replace(/[\s\u00A0\u200F\u200E]/g, '');
}
function isBasmala(t) {
  var M = ayMap(), b = M['1:1'];
  return !!b && ayNorm(t) === ayNorm(b);
}
function verseBlocks(inner) {
  var ref = qRefFor(inner);
  var mref = /^(\d+):(\d+)(?:-(\d+))?\|/.exec(String(inner || ''));
  if (mref) {
    ref = mref[1] + ':' + mref[2] + (mref[3] ? '-' + mref[3] : '');
    inner = inner.slice(mref[0].length);
  }
  var r = /^(\d+):(\d+)(?:-(\d+))?$/.exec(String(ref || ''));
  var parts = String(inner).split(/\s*\*\s*/).map(function (x) { return x.trim(); }).filter(Boolean);
  var basm = '';
  if (r) {
    var su = +r[1], from = +r[2], to = r[3] ? +r[3] : from;
    var ay = ayParts(su, from, to);
    if (ay && ay.length === (to - from + 1)) {
      /* البسملة في الفاتحة آية أولى في عدّ المصحف، وبتتطبع سطر مستقل فوق المقطع بره الأقواس */
      if (su === 1 && from === 1 && ay.length > 1 && isBasmala(ay[0])) {
        basm = '<div class="aybasmala">' + esc(ay[0]) + '</div>';
        ay = ay.slice(1); from = 2;
      }
      parts = ay;
    }
    if (parts.length > 1 && parts.length === (to - from + 1)) {
        var body = '';
        for (var k = 0; k < parts.length; k++) {
          body += esc(parts[k]);
          if (k < parts.length - 1) body += '<span class="qcir">' + ar(from + k) + '</span>';
        }
        return basm + '<span class="qv qrun"><span class="qbr">\uFD3F</span>' + body + '<span class="qbr">\uFD3E</span><span class="qn">' + qRefName(ref) + '</span></span>';
    }
    if (parts.length === 1 && ay && parts[0] !== inner) {
      var l1 = qRefName(ref);
      return basm + '<span class="qv"><span class="qbr">\uFD3F</span>' + esc(parts[0]) + '<span class="qbr">\uFD3E</span>' + (l1 ? '<span class="qn">' + l1 + '</span>' : '') + '</span>';
    }
  }
  var lab = qRefName(ref);
  return basm + '<span class="qv"><span class="qbr">\uFD3F</span>' + inner + '<span class="qbr">\uFD3E</span>' + (lab ? '<span class="qn">' + lab + '</span>' : '') + '</span>';
}
/* كلمة قرآنية ما تتقسمش على سطرين: لو أوسع كلمة أوسع من السطر، الخط بيصغر للمقطع كله */
function fitVerses(root) {
  var els = (root || document).querySelectorAll ? (root || document).querySelectorAll('.qv') : [];
  Array.prototype.forEach.call(els, function (el) {
    if (el.__fit) return;
    el.style.fontSize = '';
    var avail = el.clientWidth - 2;
    if (!avail || avail < 40) return;
    var words = String(el.textContent || '').split(/\s+/).filter(Boolean);
    if (!words.length) return;
    var probe = document.createElement('span');
    probe.style.cssText = 'position:absolute;visibility:hidden;white-space:nowrap;font:inherit';
    el.appendChild(probe);
    var maxW = 0;
    for (var i = 0; i < words.length; i++) {
      probe.textContent = words[i];
      var w = probe.getBoundingClientRect().width;
      if (w > maxW) maxW = w;
    }
    el.removeChild(probe);
    if (maxW > avail) {
      var base = parseFloat(getComputedStyle(el).fontSize) || 20;
      var f = base * avail / maxW;
      if (f < base * 0.55) f = base * 0.55;
      el.style.fontSize = f.toFixed(2) + 'px';
    }
    el.__fit = 1;
  });
}
(function () {
  var pend = null;
  function run() { pend = null; try { fitVerses(document.getElementById('view')); } catch (e) { } }
  function schedule() { if (!pend) pend = setTimeout(run, 60); }
  try {
    var v = document.getElementById('view');
    if (v) new MutationObserver(schedule).observe(v, { childList: true, subtree: true });
    window.addEventListener('resize', function () {
      Array.prototype.forEach.call(document.querySelectorAll('.qv'), function (el) { el.__fit = 0; });
      schedule();
    });
    schedule();
  } catch (e) { }
})();
/* آيات الرقية: مرجعها وحدود آياتها محسوبة من نص المصحف (data/ruqya_spans).
   المقطع المتصل = قوسين اتنين ورقم كل آية في دايرة ومرجع واحد، والمفردة = قوسين ومرجعها. */
function rqSpanFor(i) {
  var A = window.RQSPANS || [];
  for (var k = 0; k < A.length; k++) if (+A[k].i === +i) return A[k];
  return null;
}
function rqVerseHTML(sp) {
  if (!sp || !sp.parts || !sp.parts.length) return '';
  var inner = sp.ref + '|' + sp.parts.map(function (x) { return String(x).trim(); }).join(' * ');
  var html = '';
  if (sp.b && sp.bm) html += '<div class="aybasmala">' + esc(sp.bm) + '</div>';
  return html + verseLayout('{' + esc(inner) + '}');
}
/* ---- overlay stack: opens over the reading screen, which stays alive ---- */
var OVL = [];
function xlWithView(el, fn) {
  var ov = view, ot = titleEl.textContent, ob = backBtn.hidden, opush = push;
  view = el;
  push = function (f) { try { f(); } catch (e) { } };
  try { fn(); } catch (e) { }
  push = opush;
  var got = titleEl.textContent;
  view = ov; titleEl.textContent = ot; backBtn.hidden = ob;
  return got;
}
function xlOpen(t) {
  var d = xlResolve(t);
  if (!d) return false;
  var root = document.getElementById('ovlroot');
  if (!root) return false;
  var node = document.createElement('div');
  node.className = 'ovl';
  node.innerHTML = '<div class="ovlbar"><button class="ovb" data-xlb="1" aria-label="رجوع">›</button>' +
    '<div class="ovt"></div><span class="ovb" style="visibility:hidden">›</span></div>' +
    '<div class="ovlbody"></div>';
  root.appendChild(node);
  var body = node.querySelector('.ovlbody');
  var fin = function () {
    var ttl = xlWithView(body, d.run);
    node.querySelector('.ovt').textContent = ttl || d.title || '';
    OVL.push({ node: node });
    void node.offsetWidth;
    node.classList.add('in');
    node.querySelector('[data-xlb]').onclick = function (e) { e.stopPropagation(); xlClose(); };
  };
  Promise.resolve(d.pre ? d.pre() : null).then(fin, fin);
  return true;
}
function xlClose() {
  if (!OVL.length) return false;
  var top = OVL.pop();
  top.node.classList.remove('in');
  setTimeout(function () { if (top.node.parentNode) top.node.parentNode.removeChild(top.node); }, 300);
  return true;
}
document.addEventListener('click', function (e) {
  var a = e.target.closest ? e.target.closest('[data-xl]') : null;
  if (!a) return;
  e.preventDefault(); e.stopPropagation();
  xlOpen(a.dataset.xl);
}, true);
document.addEventListener('keydown', function (e) { if (e.key === 'Escape') xlClose(); });

function bookIndex(doc) {
  var lo = 0, hi = BOOKS.length - 1;
  while (lo < hi) { var m = (lo + hi + 1) >> 1; if (BOOKS[m].start <= doc) lo = m; else hi = m - 1; }
  return lo;
}

/* ================= search ================= */
var PRE = ['\u0648\u0627\u0644', '\u0628\u0627\u0644', '\u0643\u0627\u0644', '\u0641\u0627\u0644', '\u0648\u0644', '\u0641\u0644', '\u0627\u0644', '\u0648', '\u0641', '\u0628', '\u0643', '\u0644'];
function variants(w) {
  var out = [w], seen = {}; seen[w] = 1;
  for (var pass = 0; pass < 2; pass++) {
    for (var i = 0; i < out.length; i++) {
      for (var p = 0; p < PRE.length; p++) {
        var pre = PRE[p];
        if (out[i].lastIndexOf(pre, 0) === 0 && out[i].length - pre.length >= 3) {
          var v = out[i].slice(pre.length);
          if (!seen[v]) { seen[v] = 1; out.push(v); }
        }
      }
    }
  }
  return out;
}
function lowerBound(t) {
  var lo = 0, hi = VOCAB.length;
  while (lo < hi) { var m = (lo + hi) >> 1; if (VOCAB[m] < t) lo = m + 1; else hi = m; }
  return lo;
}
function rangeEnd(t, lo) {
  var hi = lo;
  while (hi < VOCAB.length && VOCAB[hi].lastIndexOf(t, 0) === 0) hi++;
  return hi;
}
/* OR all postings of token range [lo,hi) into a bitmap */
function paint(bm, lo, hi) {
  for (var v = lo; v < hi; v++) {
    var p = OFF[v], end = OFF[v + 1], n = 0;
    while (p < end) {
      var shift = 0, val = 0, b;
      do { b = POST[p++]; val |= (b & 0x7f) << shift; shift += 7; } while (b & 0x80);
      n += val;
      bm[n >> 3] |= 1 << (n & 7);
    }
  }
}
/* البحث بيرجّع أحاديث مش كتب: كل كلمة بتوسّع النتائج، والحديث اللي فيه أكتر كلمات
   بيطلع الأول. الجملة الحرفية (بين علامتي تنصيص) بتغلب أي تطابق مفرّق. */
var COUNTBUF = null;
function searchQuery(q) {
  var t0 = (window.performance || Date).now();
  var raw = (q || '').trim();
  if (!raw) return { hits: null, ms: 0, terms: [], phrases: [] };
  var phrases = [];
  var rest = raw.replace(/"([^"]+)"/g, function (_, p) { phrases.push(norm(p)); return ' '; });
  var terms = norm(rest).split(' ').filter(function (w) { return w.length >= 2; });
  phrases.forEach(function (p) {
    p.split(' ').forEach(function (w) { if (w.length >= 2 && terms.indexOf(w) < 0) terms.push(w); });
  });
  phrases = phrases.filter(function (p) { return p.indexOf(' ') > 0; });
  if (!terms.length) return { hits: null, ms: 0, terms: [], phrases: [] };

  if (!COUNTBUF || COUNTBUF.length !== N) COUNTBUF = new Uint16Array(N);
  else COUNTBUF.fill(0);

  var anyTerm = false, matched = 0;
  for (var i = 0; i < terms.length; i++) {
    var t = terms[i], vs = variants(t), bm = new Uint8Array(NBYTES), any = false, exact = false;
    for (var j = 0; j < vs.length; j++) {
      var lo = lowerBound(vs[j]);
      if (lo >= VOCAB.length || VOCAB[lo].lastIndexOf(vs[j], 0) !== 0) continue;
      var hi = rangeEnd(vs[j], lo);
      if (VOCAB[lo] === vs[j]) exact = true;
      if (t.length < 3) hi = lo + 1;                 // short query: exact token only
      if (hi - lo > 60) hi = lo + 60;                // cap prefix fan-out
      paint(bm, lo, hi); any = true;
    }
    if (!any) {
      /* كلمة زي «باب» مش هتلاقي توكن «بباب»: لو مفيش تطابق بالبادئة، ندوّر على
         أي توكن فيه الكلمة نفسها. مش بيتعمل غير لما البادئة تفشل، فالتكلفة بتدفع مرة واحدة */
      var cont = 0;
      for (var vi = 0; vi < VOCAB.length && cont < 2000; vi++) {
        if (VOCAB[vi].indexOf(t) >= 0) { paint(bm, vi, vi + 1); any = true; cont++; }
      }
    }
    if (!any) continue;
    anyTerm = true; matched++;
    var n = 0;
    for (var b = 0; b < NBYTES; b++) {
      var byte = bm[b];
      if (!byte) { n += 8; continue; }
      for (var bit = 0; bit < 8; bit++) {
        if (byte & (1 << bit)) { if (n < N) COUNTBUF[n]++; }
        n++;
      }
    }
  }
  if (!anyTerm) return { hits: [], ms: (window.performance || Date).now() - t0, terms: terms, phrases: phrases, counts: COUNTBUF };

  /* أكتر الكلمات مطابقة أولًا: النتيجة بتضيق كل ما يكتب كلمة زيادة، مش بتوسّع.
     حديث فيه كلمتين من تلاتة بيفضل ظاهر لما مفيش حديث فيه التلاتة */
  var maxC = 0, d;
  for (d = 0; d < N; d++) if (COUNTBUF[d] > maxC) maxC = COUNTBUF[d];
  /* الطبقة الأعلى بس: لو فيه حديث فيه التلات كلمات، مش بنعرض اللي فيه اتنين.
     ولو مفيش غير اتنين، دي الطبقة الأعلى وهي اللي بتظهر */
  var need = maxC;
  var hits = [];
  for (d = 0; d < N; d++) if (COUNTBUF[d] >= need) hits.push(d);
  hits.sort(function (a, b) { return COUNTBUF[b] - COUNTBUF[a] || a - b; });
  return { hits: hits, counts: COUNTBUF, matched: matched, terms: terms, phrases: phrases,
           ms: (window.performance || Date).now() - t0 };
}

/* ================= highlight / snippet ================= */
var rxCache = {};
function hlRegex(term) {
  if (rxCache[term]) return rxCache[term];
  var chars = term.split('').map(function (c) {
    if (c === '\u0627') return '[\u0627\u0623\u0625\u0622]';
    if (c === '\u064A') return '[\u064A\u0649]';
    if (c === '\u0647') return '[\u0647\u0629]';
    if (c === '\u0648') return '[\u0648\u0624]';
    return c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  });
  var rx = new RegExp('(' + chars.join('[\u064B-\u0652\u0670\u0640]*') + ')', 'g');
  rxCache[term] = rx;
  return rx;
}
function snippet(text, terms) {
  var pos = -1;
  for (var i = 0; i < terms.length && pos < 0; i++) pos = text.search(hlRegex(terms[i]));
  if (pos < 0) pos = 0;
  var start = Math.max(0, pos - 50), end = Math.min(text.length, start + 150);
  var s = text.slice(start, end);
  if (start > 0) s = '…' + s;
  if (end < text.length) s += '…';
  for (var j = 0; j < terms.length; j++) s = s.replace(hlRegex(terms[j]), '<mark>$1</mark>');
  return s;
}

/* ================= book text ================= */
var TEXT = {};
/* كل كتاب مقسوم مقاطع ٥٠٠ حديث: الشاشة بتفتح بمقطع واحد بس، مش بالكتاب كله.
   النص نفسه ما اتغيّرش: نفس الترتيب ونفس الفاصل، والمقاطع بتتجمّع في نفس الفهرس. */
var SEGN = 500, SEGP = {};
/* حالة فتح/قفل عُقد الشجر: محفوظة على الجهاز، فالعقدة اللي فتحتها تفضل مفتوحة لما ترجع */
function treeOpenMap() {
  try { return JSON.parse(localStorage.getItem('treeopen') || '{}') || {}; } catch (e) { return {}; }
}
function treeIsOpen(k) { return treeOpenMap()[k] === 1; }
function treeSetOpen(k, v) {
  var m = treeOpenMap();
  if (v) m[k] = 1; else delete m[k];
  try { localStorage.setItem('treeopen', JSON.stringify(m)); } catch (e) { }
}
function bookById(id) {
  for (var i = 0; i < BOOKS.length; i++) if (BOOKS[i].id === id) return BOOKS[i];
  return null;
}
function segCount(b) { return Math.max(1, Math.ceil((b && b.n ? b.n : 1) / SEGN)); }
function b64bytes(t) {
  var bin = atob(t), n = bin.length, u = new Uint8Array(n);
  for (var i = 0; i < n; i++) u[i] = bin.charCodeAt(i);
  return u;
}
/* فك الضغط جوّه الصفحة نفسها: مفيش طلب شبكة ولا ملف وسيط */
function gunzipText(u) {
  if (typeof DecompressionStream !== 'function') return Promise.reject(new Error('no-decompression'));
  var ds = new DecompressionStream('gzip'), w = ds.writable.getWriter();
  w.write(u); w.close();
  return new Response(ds.readable).text();
}
function segLoad(id, seg) {
  var key = id + ':' + seg;
  if (SEGP[key]) return SEGP[key];
  return SEGP[key] = loadJS('data/books/' + id + '-' + seg + '.js').then(function () {
    var b64 = window.BSZ && window.BSZ[key];
    if (typeof b64 !== 'string' || b64.length < 16) throw new Error('data/books/' + id + '-' + seg + '.js');
    try { window.BSZ[key] = null; } catch (e) { }
    return gunzipText(b64bytes(b64));
  }).then(function (raw) {
    var arr = String(raw).split(SEP), b = bookById(id), base = seg * SEGN;
    var t = TEXT[id] || (TEXT[id] = []);
    for (var i = 0; i < arr.length; i++) t[base + i] = arr[i];
    return t;
  }, function () { throw new Error('data/books/' + id + '-' + seg + '.js'); });
}
/* المقطع اللي فيه الحديث المطلوب بس */
function loadBookFor(doc) {
  var b = bookById(BOOKS[bookIndex(doc)].id);
  return segLoad(b.id, Math.floor((doc - b.start) / SEGN));
}
/* الكتاب كله مقطع ورا مقطع: للبحث بس، وبيتقدّم بهدوء */
function loadBookAll(id) {
  var b = bookById(id);
  if (!b) return Promise.reject(new Error(id));
  if (TEXT[id] && TEXT[id].length >= b.n) return Promise.resolve(TEXT[id]);
  var k = 0, n = segCount(b);
  var step = function () {
    if (k >= n) return Promise.resolve(TEXT[id]);
    return segLoad(id, k++).then(step);
  };
  return step();
}
function loadBook(id) { return loadBookAll(id); }
/* فهرس الأبواب مقسوم: ملف صغير للأرقام (٤٥ كيلو) + ملف لكل كتاب (٢٩–١١٧ كيلو).
   فتح كتاب بيطلب ملفه هو بس، مش الفهرس كله (١٫٥ ميجا). */
var BIDP = null, BABP = {}, BABT = {}, BABSX = {};
function loadBid() {
  if (BID) return Promise.resolve(true);
  if (BIDP) return BIDP;
  BIDP = loadJS('data/bid.js').then(function () {
    var raw = window.BIDZ;
    window.BIDZ = null;
    if (typeof raw !== 'string') throw new Error('bid');
    return gunzipText(b64bytes(raw));          /* مضغوط: بيفك لسلسلة base64 للأرقام */
  }).then(function (txt) {
    BID = new Uint16Array(b64(txt).buffer);
    return !!BID;
  }).then(null, function () { BIDP = null; BID = null; return false; });
  return BIDP;
}
function loadBabsFor(id) {
  if (BABS[id]) return Promise.resolve(true);
  if (BABP[id]) return BABP[id];
  BABP[id] = loadJS('data/babs/' + id + '.js').then(function () {
    var raw = window.BABZ;
    window.BABZ = null;
    if (typeof raw !== 'string') throw new Error('babs');
    return gunzipText(b64bytes(raw));
  }).then(function (txt) {
    var o = JSON.parse(txt);
    BABS[id] = (o && o.n) || (Array.isArray(o) ? o : []);
    BABT[id] = (o && o.t) || null;
    BABSX[id] = (o && o.s) || null;
    return true;
  }).then(null, function () { BABP[id] = null; return false; });
  return BABP[id];
}
function loadBabs(id) {
  if (!id) {
    /* مسار نادر (بحث في موضوع): بيحتاج كل الكتب، وبيتحمّل كتاب ورا كتاب */
    var ids = (window.TREE && window.TREE.books ? window.TREE.books : BOOKS).map(function (b) { return b.id; });
    return loadBid().then(function () {
      return ids.reduce(function (pr, x) { return pr.then(function () { return loadBabsFor(x); }); }, Promise.resolve(true));
    }).then(function () { return !!BID; });
  }
  return loadBid().then(function () { return loadBabsFor(id); }).then(function () { return !!BID; });
}
/* تحميل هادي لبيانات الكتب: فهرس الأحاديث وأبواب الكتب اللي على الشاشة،
   عشان أول ضغطة على كتاب أو باب تبقى من غير انتظار شبكة */
function warmBookData(ids) {
  if (!ids || !ids.length) return;
  afterPaint(function () {
    loadBid().then(function () {
      ids.slice(0, 4).reduce(function (pr, id) {
        return pr.then(function () { return loadBabsFor(id); });
      }, Promise.resolve(true));
    }).then(null, function () { });
  });
}
function textOf(doc) {
  var b = BOOKS[bookIndex(doc)], arr = TEXT[b.id];
  return arr ? arr[doc - b.start] : null;
}
function matnOf(doc) { return textOf(doc); }   /* لم يبقَ إخفاء للسند: المتن والنص واحد */
function narratorOf(doc) { var n = NAR[doc]; return n === 65535 ? null : NARRATORS[n]; }
function currentFont() {
  var f = localStorage.getItem('font');
  return ['amiri', 'scheherazade', 'noto'].indexOf(f) >= 0 ? f : 'amiri';
}
function applyFont() {
  var f = currentFont();
  if (f === 'amiri') document.documentElement.removeAttribute('data-font');
  else document.documentElement.setAttribute('data-font', f);
}
function defOpen(k) { return localStorage.getItem('def' + k) === '1'; }
/* السند يظهر كاملًا دائمًا: أُلغي إخفاؤه بقرار المستخدم (كان يقطع أجزاءً من السند غلط). */
function showFullText() { return true; }
try { localStorage.removeItem('fullIsnad'); } catch (e) { }
function showTashkeel() { return localStorage.getItem('tashkeel') !== '0'; }
var DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
function maybeStrip(s) { return showTashkeel() ? s : s.replace(DIAC, ''); }
/* ================= طبقة التشكيل =================
   التشكيل لا يُدسّ في النصّ الأصلي: لكل قسم ملف طبقة جانبي
   data/tashkeel-<sec>.js فيه window.TKLAYER['<sec>'] = { معرّف السجل: {title?, body?, sections?} }.
   الزرار مفتوح: يُقرأ من الطبقة. مقفول أو السجل غائب: يُقرأ الأصل بهدوء. */
var TKMAP = {}, TKWAIT = {};
function tkLoad(sec) {
  if (!showTashkeel()) return Promise.resolve(null);
  if (TKMAP[sec]) return Promise.resolve(TKMAP[sec]);
  if (TKWAIT[sec]) return TKWAIT[sec];
  TKWAIT[sec] = loadJS('data/tashkeel-' + sec + '.js').then(function () {
    TKMAP[sec] = (window.TKLAYER || {})[sec] || null;
    return TKMAP[sec];
  }, function () { TKMAP[sec] = null; return null; });
  return TKWAIT[sec];
}
/* ===== طبقة التشكيل لبقية الأقسام: فقه، أذكار، أقوال، تفسير =====
   تُقرأ بالمعرّف والحقل؛ الحقل الغائب من الطبقة يُقرأ من الأصل بهدوء. */
function tkNeed(sec, draw) {
  if (!showTashkeel() || Object.prototype.hasOwnProperty.call(TKMAP, sec)) return false;
  var tok = NAV;
  tkLoad(sec).then(function () { if (tok === NAV) draw(); });
  return true;
}
function tkField(sec, id, field, text) {
  var s0 = (text === null || text === undefined) ? '' : String(text);
  if (!showTashkeel()) return tkStripText(s0);
  var L = TKMAP[sec], e = (L && id !== null && id !== undefined) ? L[id] : null;
  if (!e) return s0;
  var v = e[field];
  return (v === undefined || v === null || v === '') ? s0 : String(v);
}
/* النص القرآني لا يُشال تشكيله: ما بين ﴿﴾ أو داخل {} (رسم المصحف) يبقى كما هو في الحالتين.
   أما روابط {{العرض|الهدف}} فتُشال حركاتها كبقية الكلام. */
function tkStripText(t) {
  var s = String(t === null || t === undefined ? '' : t), out = '', i = 0;
  while (i < s.length) {
    if (s.charAt(i) === '{' && s.charAt(i + 1) === '{') {
      var e0 = s.indexOf('}}', i + 2);
      if (e0 > 0) { out += s.slice(i, e0 + 2).replace(DIAC, ''); i = e0 + 2; continue; }
    }
    if (s.charAt(i) === '{') {
      var e1 = s.indexOf('}', i + 1);
      if (e1 > 0 && s.slice(i + 1, e1).indexOf('{') < 0) { out += s.slice(i, e1 + 1); i = e1 + 1; continue; }
    }
    if (s.charAt(i) === '﴿') {
      var e2 = s.indexOf('﴾', i + 1);
      if (e2 > 0) { out += s.slice(i, e2 + 1); i = e2 + 1; continue; }
    }
    out += s.charAt(i).replace(DIAC, '');
    i++;
  }
  return out;
}
/* ===== أذكار: حركات الطبقة على حروف الأصل =====
   حروف المصدر وترتيبها لا تتغير (تقسيم المقاطع القرآنية والعدّ يعتمدان عليها)،
   والحركات تُؤخذ من الطبقة لأنها الأكمل. */
var ADHMARK = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/;
function adhIsMark(c) { return c !== '' && ADHMARK.test(c); }
function adhMergeMarks(src, lay) {
  var out = '', i = 0, j = 0, n = src.length, m = lay.length, a;
  while (i < n) {
    a = src.charAt(i);
    if (adhIsMark(a)) { i++; continue; }
    while (j < m && adhIsMark(lay.charAt(j))) j++;
    if (j >= m || lay.charAt(j) !== a) return null;
    out += a; j++;
    while (j < m && adhIsMark(lay.charAt(j))) { out += lay.charAt(j); j++; }
    i++;
  }
  while (j < m) { if (!adhIsMark(lay.charAt(j))) return null; j++; }
  return out;
}
function adhCaptureSrc() {
  var A = window.ADHKAR;
  if (!A) return;
  (A.chapters || []).forEach(function (ch) {
    (ch.items || []).forEach(function (it) { if (it && typeof it.text === 'string' && it.__src === undefined) it.__src = it.text; });
  });
}
function adhApplyTk() {
  var A = window.ADHKAR;
  if (!A) return;
  var L = (window.TKLAYER || {}).adhkar || null;
  (A.chapters || []).forEach(function (ch) {
    (ch.items || []).forEach(function (it, i) {
      if (!it || typeof it.__src !== 'string') return;
      if (!showTashkeel()) { it.text = tkStripText(it.__src); return; }
      var e = L && L['adh-' + ch.id + '-' + (i + 1)];
      it.text = (e && e.text) ? (adhMergeMarks(it.__src, e.text) || it.__src) : it.__src;
    });
  });
}

/* التشكيل مقفول: يُعرض الأصل بلا علامات (الأصل نفسه فيه شوية تشكيل أصلي).
   مفتوح: الطبقة تحلّ محل الحقل بالكامل، لا تُركَّب فوقه */
function tkStripRec(rec) {
  var out = {}, k;
  for (k in rec) out[k] = rec[k];
  if (rec.title != null) out.title = tkStripText(rec.title);
  if (rec.body != null) out.body = tkStripText(rec.body);
  if (rec.question != null) out.question = tkStripText(rec.question);
  if (rec.answer != null) out.answer = tkStripText(rec.answer);
  if ((rec.sections || []).length) {
    out.sections = rec.sections.map(function (s) {
      var s2 = {}, k2;
      for (k2 in s) s2[k2] = s[k2];
      if (s.heading !== undefined) s2.heading = tkStripText(s.heading);
      if (s.h !== undefined) s2.h = tkStripText(s.h);
      if (s.text !== undefined) s2.text = tkStripText(s.text);
      if (s.t !== undefined) s2.t = tkStripText(s.t);
      return s2;
    });
  }
  return out;
}
function tkRec(sec, rec) {
  if (!rec) return rec;
  if (!showTashkeel()) return tkStripRec(rec);
  var L = TKMAP[sec];
  if (!L || !L[rec.id]) return rec;
  var e = L[rec.id], out = {}, k;
  for (k in rec) out[k] = rec[k];
  if (e.title) out.title = e.title;
  if (e.body) out.body = e.body;
  /* بطاقة الشبهة: سؤال وجواب */
  if (e.question) out.question = e.question;
  if (e.answer) out.answer = e.answer;
  if (e.sections && (rec.sections || []).length) {
    out.sections = rec.sections.map(function (s, i) {
      var es = e.sections[i];
      if (!es) return s;
      var s2 = {}, k2;
      for (k2 in s) s2[k2] = s[k2];
      /* السجل قد يحمل المفتاحين معًا (h وheading)، والقارئ يقرأ أحدَّهما: يُكتب التشكيل في الاثنين */
      if (es.h) { if (s.heading !== undefined) s2.heading = es.h; if (s.h !== undefined) s2.h = es.h; }
      if (es.t) { if (s.text !== undefined) s2.text = es.t; if (s.t !== undefined) s2.t = es.t; }
      return s2;
    });
  }
  return out;
}
function tkTitle(sec, rec) { return tkRec(sec, rec).title || ''; }
/* عرض عناوين الشجرة فقط. تبقى أسماء العهود ومعرّفات العقد الأصلية للتنقّل والبحث. */
function tkSiraLabel(id, original) {
  var plain = String(original || '').replace(DIAC, '');
  var layer = window.SIRATKLABELS || {};
  return showTashkeel() ? (layer[id] || original || '') : plain;
}
var SIRA_LINK_LABELS = {"ui-linkheading":"ربطه بمن بعده","ui-next":"التالي:","ui-seerah":"السيرة النبوية","ui-search":"ابحث في السيرة…","ui-search-title":"البحث في السيرة","ui-pending":"يُحمَّل عند الفتح","ui-empty-branch":"لم يُكتب بعد","ui-count-event":"حدثًا","ui-until":"حتى","ui-verses":"الآيات","ui-figures":"الأعلام","ui-from":"من","ui-section-first":"أول عنوان","ui-section-last":"آخر عنوان","ui-section-all":"كل عناوين","ui-recent":"آخر ما قرأت · السيرة"};
function tkSiraLink(id) { return tkSiraLabel(id, SIRA_LINK_LABELS[id]); }
function tkSiraPeriod(name, id) {
  if (!id) {
    var match = siraManifest().filter(function (p) { return p.name === name; })[0];
    if (match) id = match.id;
  }
  return tkSiraLabel(id ? 'per-' + id : 'per-base-' + name, name);
}
function tkSiraBranch(br) { return tkSiraLabel('br-' + br.id, br.title || ''); }
function tkSiraMeta(kind, text) {
  if (!text) return '';
  if (!showTashkeel()) return String(text).replace(DIAC, '');
  var map = ((window.SIRATKMETA || {})[kind] || {});
  return Object.prototype.hasOwnProperty.call(map, text) ? map[text] : text;
}
function tkSiraWait(draw) {
  if (!showTashkeel() || Object.prototype.hasOwnProperty.call(TKMAP, 'seerah')) return false;
  var token = NAV;
  tkLoad('seerah').then(function () { if (token === NAV) draw(); });
  return true;
}
/* قسم السجل: السيرة والقصص والعقيدة تُرسم بدالّة واحدة */
function tkSecOf(ev) { var s = ev && ev._sec; return (s === 'qasas' || s === 'aqeedah' || s === 'athar') ? s : 'seerah'; }
var THEME_IDS = ['shabaka', 'tahriri', 'sikka', 'fihris'];
function currentTheme() {
  var t = localStorage.getItem('theme') || 'shabaka';
  if (THEME_IDS.indexOf(t) < 0) { t = 'shabaka'; try { localStorage.setItem('theme', t); } catch (e) { } }
  return t;
}
/* الوضع: تلقائي (يتبع نظام الهاتف) أو نهاري أو ليلي باختياره */
function modePref() {
  var m = localStorage.getItem('mode');
  return (m === 'day' || m === 'night') ? m : 'auto';
}
function systemNight() {
  try { return !!(window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches); }
  catch (e) { return false; }
}
function themeBgVar() {
  try {
    var v = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
    if (v) return v;
  } catch (e) { }
  return currentMode() === 'night' ? '#12141A' : '#FAF1DE';
}
/* لون شريط النظام والشباك: من نفس ورق الثيم النشط */
function themeChrome() { return themeBgVar(); }
function currentMode() {
  var p = modePref();
  if (p !== 'auto') return p;
  return systemNight() ? 'night' : 'day';
}
function applyMode() {
  if (currentMode() === 'night') document.documentElement.setAttribute('data-mode', 'night');
  else document.documentElement.removeAttribute('data-mode');
  try { if (window.paintModeBtn) window.paintModeBtn(); } catch (e) { }
  /* the status/navigation bar and the window behind the page take the same colour */
  try {
    if (window.Android && window.Android.setChrome) {
      window.Android.setChrome(themeChrome());
    }
  } catch (e) { }
}
function currentBold() { return localStorage.getItem('bold') === '1'; }
function applyBold() {
  if (currentBold()) document.documentElement.setAttribute('data-bold', '');
  else document.documentElement.removeAttribute('data-bold');
}
function isDark() { return currentMode() === 'night'; }
/* الثيمات معرّفة هنا وحدها: لكل ثيم اسمه ووصفه، وشكله كله في style.css بمتغيّراته.
   تبديل الثيم بيغيّر الأسطح كلها: الإطار، الفاصل، الشرائح، العنوان، الكارت، والعلامة. */
var THEMES = [
  ['shabaka', 'شبكة'], ['tahriri', 'تحريري'], ['sikka', 'سكة'], ['fihris', 'فهرس']
];
function applyTheme() {
  document.documentElement.setAttribute('data-theme', currentTheme());
  applyMode();
}
function currentLayout() { return localStorage.getItem('layout') || 'normal'; }
var LAYOUTS = [['normal', 'عادي'], ['compact', 'مضغوط'], ['spacious', 'واسع']];
function applyLayout() {
  var l = currentLayout();
  if (l === 'normal') document.documentElement.removeAttribute('data-layout');
  else document.documentElement.setAttribute('data-layout', l);
}
function layoutChips(cur) {
  var out = '<div class="fontchips">';
  LAYOUTS.forEach(function (l) {
    out += '<button class="fontchip' + (cur === l[0] ? ' sel' : '') + '" data-layout-pick="' + l[0] + '">' + l[1] + '</button>';
  });
  return out + '</div>';
}
var THEMENAME = (function () { var m = {}; THEMES.forEach(function (t) { m[t[0]] = t[1]; }); return m; })();
var THEMEDESC = {
  shabaka: 'الأقسام بطاقات في شبكة عمودين، وكارت المواقيت بطاقة مرتفعة',
  tahriri: 'قائمة تحريرية: أرقام، خطوط فاصلة، وعناوين كبيرة بلا بطاقات',
  sikka: 'اسم القسم في سكة جانبية، والوصف عمود بخط رأسي ملون',
  fihris: 'فهرس كثيف بعمودين وأرقام، بلا وصف ولا بطاقات'
};
var MODES = [['auto', 'تلقائي'], ['day', 'نهاري'], ['night', 'ليلي']];
function modeChips(cur) {
  var out = '<div class="fontchips">';
  MODES.forEach(function (m) {
    out += '<button class="fontchip' + (cur === m[0] ? ' sel' : '') + '" data-mode-pick="' + m[0] + '">' + m[1] + '</button>';
  });
  return out + '</div>';
}
function themeChips(cur) {
  var out = '<div class="fontchips">';
  THEMES.forEach(function (th) {
    out += '<button class="fontchip thchip' + (cur === th[0] ? ' sel' : '') + '" data-theme-pick="' + th[0] + '">' +
      '<span class="thsw th-' + th[0] + '"><i></i><i></i><i></i></span>' + th[1] + '</button>';
  });
  return out + '</div>';
}
/* نصّ الحديث لا يُشال تشكيله ولا يُركَّب عليه: تشكيله ثابت كما في المصدر */
function shownText(doc) { return showFullText() ? (textOf(doc) || '') : (matnOf(doc) || ''); }
function gradeOf(doc) { var g = GRD[doc]; return g === 65535 ? null : GRADES[g]; }

/* ================= router ================= */
var stack = [], view = document.getElementById('view');
/* وقت إقلاع الصفحة: التحديث التلقائي بيستخدمه عشان يعيد التحميل بس لو لسه في أول ثواني
   الفتحة وعلى الرئيسية — مش وهو بيتصفح */
var BOOT_AT = Date.now();
var titleEl = document.getElementById('title'), backBtn = document.getElementById('backBtn');
var NAV = 0;
function homeMode(on) {
  var m = document.querySelector('main');
  if (!m) return;
  if (on) m.classList.add('homemain'); else m.classList.remove('homemain');
  document.body.classList.toggle('shelfmode', !!on);
}

/* ================= the opening =================
   Paper first: the destination renders and fades in from 0ms, behind the shelf.
   The shelf fades from 40ms; the cover lifts to fill the viewport while hinging
   on its spine edge to -150deg, and only then fades (253-391ms). 460ms in all.
   A second tap during the 460ms is swallowed. */
var OPENER_BUSY = false;
function openShelf(btn, go) {
  if (OPENER_BUSY) return;
  OPENER_BUSY = true;
  var grid = btn.closest('.shelfgrid');
  if (!grid) { go(); OPENER_BUSY = false; return; }
  var r = btn.getBoundingClientRect();
  var ov = document.createElement('div');
  ov.className = 'opener';
  var sh = document.createElement('div');
  sh.className = 'op-shelf';
  sh.innerHTML = '<div class="shelfgrid">' + grid.innerHTML + '</div>';
  sh.style.paddingTop = (document.querySelector('.homewrap.shelf') ? document.querySelector('.homewrap.shelf').getBoundingClientRect().top + 14 : 14) + 'px';
  ov.appendChild(sh);
  document.body.appendChild(ov);
  var clone = btn.cloneNode(true);
  clone.className = btn.className + ' op-cover';
  clone.style.cssText = 'position:fixed;left:' + r.left + 'px;top:' + r.top + 'px;width:' + r.width +
    'px;height:' + r.height + 'px;margin:0;transform-origin:right center';
  ov.appendChild(clone);
  go();
  /* the destination is never hidden to fade it in: if a timer is throttled on a slow
     phone the opacity stayed at 0 and the whole app read as a white screen */
  var dest = document.getElementById('view');
  setTimeout(function () {
    sh.style.transition = 'opacity 150ms linear';
    sh.style.opacity = '0';
  }, 40);
  setTimeout(function () {
    var vw = window.innerWidth, vh = window.innerHeight;
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var sc = Math.max(vw / r.width, vh / r.height);
    clone.style.transition = 'transform 460ms cubic-bezier(.32,.72,.25,1), opacity 138ms linear 253ms';
    clone.style.transform = 'translate(' + (vw / 2 - cx) + 'px,' + (vh / 2 - cy) + 'px) scale(' + sc + ') rotateY(-150deg)';
    clone.style.opacity = '0';
  }, 16);
  var clean = function () {
    if (ov.parentNode) ov.parentNode.removeChild(ov);
    dest.style.opacity = ''; dest.style.transition = '';
    document.body.classList.remove('shelfmode');
    OPENER_BUSY = false;
  };
  setTimeout(clean, 470);
  setTimeout(clean, 1500);       /* failsafe: a throttled timer can never leave the overlay behind */
}

function clearOpener() {
  var o = document.querySelector('.opener');
  if (o && o.parentNode) o.parentNode.removeChild(o);
  var v = document.getElementById('view');
  if (v) { v.style.opacity = ''; v.style.transition = ''; }
  OPENER_BUSY = false;
}

/* ================= مشاركة كصورة أو نسخ ================= */
/* واحد لكل الشاشات: بيقرأ النص من الشاشة اللي اتفتحت، فالسيرة الجديدة هتاخده من غير كود */
var SHARE_SEL = ['.hadith .txt', '.qayah', '.qbody', '.srctxt', '.dhktxt', '.inctxt', '.sharhe', '.qwajh'];
var SHARE_REF = ['.ref', '.incbab', '.qtakh', '.qsrc', '.srcname', '.shsrc'];
function shareParts() {
  var txt = '', node = null;
  for (var i = 0; i < SHARE_SEL.length; i++) {
    var el = view.querySelector(SHARE_SEL[i]);
    if (el && (el.innerText || '').trim().length > 20) { node = el; break; }
  }
  if (!node) return null;
  txt = (node.innerText || '').trim();
  /* آية مع تفسيرها: الصورة تحمل الآية وتفسيرها، لا الآية وحدها */
  if (node.classList && node.classList.contains('qayah')) {
    var tf = view.querySelector('.srcblock .srctxt');
    if (tf && (tf.innerText || '').trim().length > 20) txt += '\n\n' + (tf.innerText || '').trim();
  }
  var refs = [];
  for (var j = 0; j < SHARE_REF.length; j++) {
    Array.prototype.forEach.call(view.querySelectorAll(SHARE_REF[j]), function (r) {
      var t = (r.innerText || '').replace(/\u00A0/g, ' ').trim();
      if (t && t.length < 160 && refs.indexOf(t) < 0) refs.push(t);
    });
  }
  return { text: txt, ref: refs.slice(0, 2).join(' · '), title: (document.getElementById('title') || {}).textContent || '' };
}
function shareBarHTML() {
  if (inHisnSection()) return '';
  var p = shareParts();
  if (!p) return '';
  return '<div class="sharebar"><button class="shbtn" data-share="img">مشاركة كصورة</button>' +
    '<button class="shbtn ghost" data-share="copy">نسخ النص</button></div>';
}
function inHisnSection() {
  /* قسم حصن المسلم (الأذكار والرقية): مفيش مشاركة ولا نسخ فيه خالص */
  return !!(view.querySelector('.adhlist, .adhbar, .rqlist, .adhresume, .dhk'));
}
function attachShareBar(tries) {
  if (stack.length <= 1) return;
  if (inHisnSection()) return;
  if (view.querySelector('.sharebar')) return;
  /* الشاشة اللي فيها إجراءاتها بنفسها (نسخ/مشاركة) مالهاش شريط تاني: إجراء واحد لكل شاشة */
  if (view.querySelector('[data-own-share],[data-own-copy]')) return;
  var p = shareParts();
  /* شاشات كتير بترسم بعد تحميل ملف: نستنى المحتوى بدل ما الزرار يغيب */
  if (!p) { if ((tries || 0) < 8) setTimeout(function () { attachShareBar((tries || 0) + 1); }, 300); return; }
  var bar = document.createElement('div');
  bar.className = 'sharebar';
  bar.innerHTML = '<button class="shbtn" data-share="img">مشاركة كصورة</button>' +
    '<button class="shbtn ghost" data-share="copy">نسخ النص</button>';
  view.appendChild(bar);
  bar.onclick = function (e) {
    var b = e.target.closest('[data-share]');
    if (!b) return;
    var d = shareParts();
    if (!d) return;
    if (b.dataset.share === 'copy') {
      var full = d.text + (d.ref ? '\n' + d.ref : '') + '\n— صلى على سيدنا النبي';
      if (window.Android && window.Android.copyText) { window.Android.copyText(full); b.textContent = 'تم النسخ'; }
      else if (navigator.clipboard) { navigator.clipboard.writeText(full).then(function () { b.textContent = 'تم النسخ'; }); }
      return;
    }
    shareImageBtn(b);
  };
}
/* مشاركة كصورة: نفس الكود للشريط السفلي وللزر اللي جوه الشاشة */
function shareImageBtn(b) {
  var d = shareParts();
  if (!d) return;
  b.textContent = 'جارٍ التجهيز…';
  shareImageFor(d).then(function (dataUrl) {
    b.textContent = 'مشاركة كصورة';
    var b64 = String(dataUrl).split(',')[1] || '';
    if (window.Android && window.Android.shareImage) window.Android.shareImage(b64, d.title || 'صلى على سيدنا النبي');
    else { window.__lastShare = dataUrl; }
  }, function () { b.textContent = 'تعذّر'; });
}
/* الصورة تُرسم على canvas بعيدًا عن الشاشة: نصّ ملفوف، والمرجع، واسم التطبيق أسفل الشمال */
function shareImageFor(d) {
  return new Promise(function (resolve, reject) {
    try {
      var W = 1080, PAD = 60, FS = 36, LH = 66;
      var c = document.createElement('canvas'), ctx = c.getContext('2d');
      var family = '"Amiri", serif';
      var prep = Promise.resolve();
      if (document.fonts && document.fonts.load) {
        prep = Promise.all([
          document.fonts.load(FS + 'px Amiri').catch(function () { }),
          document.fonts.load('40px ReemKufi').catch(function () { })
        ]);
      }
      prep.then(function () {
        ctx.font = FS + 'px ' + family;
        var words = d.text.split(/\s+/), lines = [], cur = '';
        var maxW = W - PAD * 2;
        words.forEach(function (w) {
          var t = cur ? cur + ' ' + w : w;
          if (ctx.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
        });
        if (cur) lines.push(cur);
        var refLines = [];
        if (d.ref) {
          ctx.font = '30px ' + family;
          var rw = d.ref.split(/\s+/), rc = '';
          rw.forEach(function (w) {
            var t = rc ? rc + ' ' + w : w;
            if (ctx.measureText(t).width > maxW && rc) { refLines.push(rc); rc = w; } else rc = t;
          });
          if (rc) refLines.push(rc);
        }
        var H = PAD + 28 + lines.length * LH + (refLines.length ? 24 + refLines.length * 46 : 0) + 118;
        c.width = W; c.height = H;
        ctx = c.getContext('2d');
        ctx.fillStyle = '#fbfaf7'; ctx.fillRect(0, 0, W, H);
        /* إطار خفيف يجعلها بطاقة لا نصًا مرمِيًّا */
        ctx.strokeStyle = '#e0dbd1'; ctx.lineWidth = 3;
        ctx.strokeRect(18, 18, W - 36, H - 36);
        ctx.direction = 'rtl'; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
        ctx.fillStyle = '#1c1b19'; ctx.font = FS + 'px ' + family;
        lines.forEach(function (ln, i) { ctx.fillText(ln, W - PAD, PAD + 24 + i * LH); });
        var y = PAD + 24 + lines.length * LH + 20;
        if (refLines.length) {
          ctx.fillStyle = '#0e6b52'; ctx.font = '30px ' + family;
          refLines.forEach(function (ln, i) { ctx.fillText(ln, W - PAD, y + i * 46); });
          y += refLines.length * 46;
        }
        /* التوقيع: خط عربي مزخرف (كوفي) أسفل الشمال */
        ctx.fillStyle = '#0e6b52'; ctx.font = '38px "ReemKufi", "Amiri", serif';
        ctx.textAlign = 'left'; ctx.direction = 'rtl'; ctx.textBaseline = 'alphabetic';
        ctx.fillText('صلى على سيدنا النبي', PAD, H - 40);
        ctx.strokeStyle = '#e7e3db'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.moveTo(PAD, H - 88); ctx.lineTo(W - PAD, H - 88); ctx.stroke();
        resolve(c.toDataURL('image/png'));
      });
    } catch (e) { reject(e); }
  });
}

function push(fn, label, backTo, early) {
  clearOpener();
  closePop();                 /* نافذة المعنى لا تفضل معلّقة على شاشة تانية */
  /* data files that arrive after the first frame: pick them up before drawing.
     الشاشات اللي بتترسم من الفهرس الصغير (homeView/topicView) بتعدّي على طول. */
  if (!META_APPLIED && !early && fn !== sectionsView) {
    view.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>';
    ensureMeta().then(function () {
      if (!META_APPLIED) { failRow('تعذّر تحميل بيانات التطبيق.'); return; }
      push(fn, label);
    });
    return;
  }
  NAV++; homeMode(false); stack.push({ fn: fn, label: label || '', backTo: (typeof backTo === 'number' ? backTo : null) }); fn();
  /* a new screen starts at its first line: the previous page's scroll position used to
     carry over, so a question opened at the bottom of its answer */
  try { window.scrollTo(0, 0); if (view) view.scrollTop = 0; if (document.scrollingElement) document.scrollingElement.scrollTop = 0; } catch (e) { }
  try { attachShareBar(); } catch (e) { }
}
/* فشل تحميل ملف: سطر واضح وزرار محاولة تانية بدل شاشة معلّقة */
function failRow(msg, retry) {
  var again = retry || function () {
    METAP = null;
    var top = stack[stack.length - 1];
    if (top && top.fn) top.fn();
  };
  view.innerHTML = '<div class="emptyline">' + esc(msg) +
    ' <button type="button" class="fontchip" id="failAgain" style="margin-top:10px">جرّب تاني</button></div>';
  var b = document.getElementById('failAgain');
  if (b) b.onclick = function () { again(); };
}
/* أي وعد بيفشل من غير معالج (زي فتح كتاب) بيتحوّل لسطر واضح مش شاشة معلّقة */
try {
  window.addEventListener('unhandledrejection', function (e) {
    var m = (e && e.reason && e.reason.message) ? String(e.reason.message) : '';
    if (m.indexOf('data/books/') === 0) failRow('تعذّر فتح الكتاب.');
  });
} catch (e) { }
function back() {
  if (stack.length <= 1) return;
  closePop();
  homeMode(false);
  /* شاشة تعلن مرجع رجوعها: الرجوع منها يذهب إليه مباشرة، لا درجة واحدة */
  var cur = stack[stack.length - 1];
  var target = (cur && typeof cur.backTo === 'number') ? cur.backTo : stack.length - 2;
  if (target < 0) target = 0;
  if (target > stack.length - 2) target = stack.length - 2;
  while (stack.length - 1 > target) stack.pop();
  stack[stack.length - 1].fn();
  try { window.scrollTo(0, 0); } catch (e) { }
}
/* موضع شجرة السيرة في المكدس، ليعود إليه فتح الحدث أو العنوان مباشرة */
function siraHomeFrame() {
  for (var i = stack.length - 1; i >= 0; i--) if (stack[i].fn === seerahHome) return i;
  return null;
}
function jumpTo(i) { homeMode(false); while (stack.length > i + 1) stack.pop(); stack[stack.length - 1].fn(); }
function crumbBar() {
  if (stack.length < 3) return '';
  var html = '<nav class="crumbs"><a class="clink" data-i="0">الرئيسية</a>';
  for (var i = 1; i < stack.length; i++) {
    var last = i === stack.length - 1;
    html += '<span class="csep">‹</span>';
    html += last ? '<span class="ccur">' + esc(stack[i].label) + '</span>'
                 : '<a class="clink" data-i="' + i + '">' + esc(stack[i].label) + '</a>';
  }
  return html + '</nav>';
}
function bindCrumbs() {
  Array.prototype.forEach.call(view.querySelectorAll('.clink'), function (a) {
    a.onclick = function (e) { e.stopPropagation(); jumpTo(+a.dataset.i); };
  });
}
window.appBack = function () { if (document.getElementById('dictPop')) { dictCloseAll(); return true; } if (xlClose()) return true; if (stack.length > 1) { back(); return true; } return false; };
backBtn.onclick = function () { if (xlClose()) return; back(); };
function setTitle(t) { titleEl.textContent = t; }
function setBack(on) { backBtn.hidden = !on; }

/* ================= views ================= */
function screenHead(title, meta) {
  return '<header class="phead"><h1>' + esc(title) + '</h1>' + (meta ? '<div class="pmeta">' + meta + '</div>' : '') + '</header>';
}
function row(href, main, sub, count, cls, tag) {
  /* tag='button' للعناصر اللي بتفتح شاشة: تبقى عناصر حقيقية تتفتح بالكيبورد وقارئ الشاشة */
  var T = tag === 'button' ? 'button' : 'div';
  var open = '<' + T + (T === 'button' ? ' type="button"' : '') + ' class="row lv ' + (cls || '') + (T === 'button' ? ' rowbtn' : '') + '" ' + href + '>';
  return open + '<div class="lvmain"><span class="lvt">' + main + '</span>' +
    (sub ? '<span class="lvs">' + sub + '</span>' : '') + '</div>' +
    (count !== null && count !== undefined ? '<span class="lvcount">' + count + '</span>' : '') +
    '<span class="chev">‹</span></' + T + '>';
}

function dailyCard() {
  var hi = hijriInfo(1);
  return pickDaily(0, hi ? hi[0] : null);
}

function dateLine() {
  var g0 = new Date(), gs0 = '';
  try { gs0 = g0.toLocaleDateString('ar', { day: 'numeric', month: 'long', year: 'numeric' }); }
  catch (e) { gs0 = ar(g0.getDate()) + ' ' + ar(g0.getMonth() + 1) + ' ' + ar(g0.getFullYear()); }
  var greg = '<span class="dl dg">' + gs0.replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }) + '\u00A0م</span>';
  var sal = '<span class="dls">صلى على سيدنا النبي</span>';
  var hi = hijriInfo(1), hij = '';
  if (hi && hi[0]) {
    var m = hi[0][0], d = hi[0][1], y = hi[0][3];
    hij = '<span class="dl dh">' + ar(d) + ' ' + HIJRI_MONTHS[m - 1] + (y ? ' ' + ar(y) : '') + '\u00A0هـ</span>';
  }
  return '<span class="dlrow">' + greg + hij + '</span>' + sal;
}
function dateLineOld() {
  var out = [];
  var hi = hijriInfo(1);
  if (hi && hi[0]) {
    var m = hi[0][0], d = hi[0][1], y = hi[0][3];
    out.push('<span class="dl">' + ar(d) + ' ' + HIJRI_MONTHS[m - 1] + (y ? ' ' + ar(y) : '') + ' هـ</span>');
  }
  var g = new Date(), gs = '';
  try {
    gs = g.toLocaleDateString('ar', { day: 'numeric', month: 'long', year: 'numeric' });
  } catch (e) {
    gs = ar(g.getDate()) + ' ' + ar(g.getMonth() + 1) + ' ' + ar(g.getFullYear());
  }
  out.push('<span class="dl">' + gs.replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'[+d]; }) + ' م</span>');
  return out.join('');
}


/* ================= sections + seerah ================= */
function loadJS(src) {
  return new Promise(function (res, rej) {
    var el = document.createElement('script'), done = false;
    /* مفيش انتظار مفتوح: أي ملف ما وصلش في الوقت ده بيتقال عليه فشل، والشاشة بتقول حصل إيه */
    var to = setTimeout(function () {
      if (done) return; done = true;
      try { if (el.parentNode) el.parentNode.removeChild(el); } catch (e) { }
      window.__lastLoadFail = src + ' (timeout)';
      rej(new Error(src));
    }, 30000);
    el.src = src;
    el.onload = function () { if (done) return; done = true; clearTimeout(to); res(); };
    el.onerror = function () { if (done) return; done = true; clearTimeout(to); window.__lastLoadFail = src; rej(new Error(src)); };
    document.head.appendChild(el);
  });
}
/* السيرة: أحداثها في ملف، ويُضاف إليه ملف ثانٍ إن وُجد — الخلفاء الراشدون وما بعدهم —
   بلا تعديل كود: يُوضع data/seerah_more.js بنفس شكل الحدث، ويضيف نفسه إلى
   window.SEERAHEV (window.SEERAHEV = (window.SEERAHEV||[]).concat([...])),
   فيظهر عهده في الشجرة بعد «مدني» بنفس التنقّل والرجوع */
function loadSeerah() {
  var base = window.SEERAHEV ? Promise.resolve() : loadJS('data/seerah_events.js').catch(function () { return null; });
  return base.then(function () {
    if (window.SEERAHP) return null;
    return loadJS('data/seerah_manifest.js').catch(function () { return null; });
  }).then(function () { return tkLoad('seerah'); });
}
/* عهود ما بعد السيرة: مانيفست صغير (window.SEERAHP.periods) يعطي اسم كل عهد وعدد
   أحداثه وفرعه، ولا يُحمَّل نص شيء منه. نص الفرع في ملفه: يُحمَّل عند فتح الفرع فقط،
   لا عند الإقلاع ولا عند فتح السيرة.
   عقد ملف الفرع: window.SIRAEVB=window.SIRAEVB||{}; window.SIRAEVB['<branch id>']=[حدث…]
   والحدث بنفس شكل حدث السيرة، وأقسامه تُقبل بـ{h,t} أو {heading,text}. */
var SIRAB = {};
function siraManifest() { return (window.SEERAHP && window.SEERAHP.periods) || []; }
function siraManPeriod(id) {
  var P = siraManifest();
  for (var i = 0; i < P.length; i++) if (P[i].id === id) return P[i];
  return null;
}
function siraNorm(ev) {
  (ev.sections || []).forEach(function (s) {
    if (s.h === undefined && s.heading !== undefined) s.h = s.heading;
    if (s.t === undefined && s.text !== undefined) s.t = s.text;
  });
  return ev;
}
function loadSiraBranch(per, br) {
  var key = per.id + '/' + br.id;
  if (SIRAB[key]) return Promise.resolve(SIRAB[key]);
  var take = function () {
    var raw = (window.SIRAEVB || {})[br.id] || [];
    var evs = raw.map(siraNorm);
    SIRAB[key] = evs;
    window.SEERAHEV = (window.SEERAHEV || []).concat(evs);
    return evs;
  };
  /* ملف العهد يحمل فروع خلفائه كلها: يُحمَّل مرة واحدة، وكل خليفة بعده من الذاكرة.
     وخليفة بلا أحداث بعد لا ملف له: يعود فارغًا بلا خطأ */
  if (window.SIRAEVB && window.SIRAEVB[br.id]) return Promise.resolve(take());
  if (!br.file) return Promise.resolve(take());
  return loadJS(br.file).then(take, function () { return null; });
}
var SEERAH_PARTS = [
  ['الخط الزمنى', 'timeline'], ['الغزوات والسرايا', 'battles'], ['الشمائل', 'shamail'],
  ['تعامله ﷺ', 'taamul'], ['أصحابه', 'sahaba']
];
function stripD(s) { return s.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, ''); }
/* بحث واحد لكل الأقسام: مطابقة واحدة (بلا تشكيل ولا همزات) وربط واحد (مع الكتابة،
   وEnter يعمل). كل قسم يعطي دالّة المطابقة فقط، فالسلوك لا يختلف بينها */
function srchNorm(t) {
  return stripD(String(t || '')).replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').trim();
}
/* بحث محكوم: تطبيع واحد (srchNorm) وترتيب واحد — مطابقة تامة، فبداية كلمة، فاحتواء.
   كل قسم بيدوّر في حقوله هو بس، فما فيش نتيجة بتعدّي قسمها. */
function sq(t) { return srchNorm(t).replace(/\s+/g, ' ').trim(); }
function srchHit(hay, qn) {
  if (!qn || !hay) return 0;
  if (hay === qn) return 3;
  var at = hay.indexOf(qn);
  if (at < 0) return 0;
  if (at === 0 || hay.charAt(at - 1) === ' ') return 2;
  return 1;
}
function srchSort(list) {
  list.sort(function (a, b) { return (b.s || 0) - (a.s || 0) || (a.o || 0) - (b.o || 0); });
  return list;
}
function srchBind(input, box, run, opts) {
  if (!input || !box) return;
  opts = opts || {};
  var timer = null, tok = 0;
  var fire = function () {
    var v = (input.value || '').trim(), my = ++tok;
    if (!v) { box.innerHTML = ''; if (opts.restore) opts.restore(); return; }
    if (opts.hide) opts.hide();
    run(v, srchNorm(v), function (html) { if (my === tok) box.innerHTML = html; });
  };
  input.addEventListener('input', function () { clearTimeout(timer); timer = setTimeout(fire, 200); });
  input.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    e.preventDefault(); clearTimeout(timer); fire();
    if (opts.enter) opts.enter((input.value || '').trim());
  });
}
function teaserFromText(t, words) {
  var lim = words || 6;
  if (!t) return '';
  var i = t.search(/["«“]/);
  if (i < 0) return '';
  var s = t.slice(i + 1);
  var j = s.search(/["»”]/);
  if (j > 0) s = s.slice(0, j);
  var w = s.replace(/\s+/g, ' ').trim().split(' ');
  if (w.length <= lim) return w.join(' ');
  return w.slice(0, lim).join(' ') + ' …';
}
function teaserOf(doc, words) {
  var t = matnOf(doc) || textOf(doc) || '';
  var m = t.match(/(?:قال|يقول|قَالَ|يَقُولُ)\s+(?:رسول|رَسُولُ)\s+الله|قال\s+النبي|قَالَ\s+النَّبِيُّ/);
  var s2 = m ? t.slice(m.index) : t;
  var lim = words || 14;
  var w = s2.split(/\s+/);
  if (w.length <= lim) return w.join(' ');
  return w.slice(0, lim).join(' ') + ' …';
}



/* شرح الحديث: لا نص مضمَّن. الرابط يفتح متصفح الهاتف على بحث درر بالكلمات الأولى من الحديث
   نفسه، وإن لم يكن هناك اتصال قالها صريحة بدل أن يدور */
function sharhUrl(txt) {
  var w = String(txt || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/[^\u0621-\u064A\s]/g, ' ').split(/\s+/).filter(Boolean).slice(0, 9).join(' ');
  return '';
}
function sharhLink(txt) {
  return '<button class="sharhlink" data-sharh="' + esc(sharhUrl(txt)) + '">شرح الحديث ↗</button>';
}
function bindSharhLink(root) {
  if (!root) return;
  root.addEventListener('click', function (e) {
    var b = e.target.closest('[data-sharh]');
    if (!b) return;
    var url = b.dataset.sharh;
    if (navigator.onLine === false) { b.textContent = 'لا يوجد اتصال بالإنترنت الآن'; return; }
    if (window.Android && window.Android.openUrl) window.Android.openUrl(url);
    else { b.textContent = 'يفتح في متصفح الهاتف'; }
  });
}


/* ================= الشرح على الطلب ================= */
/* the commentary is not in the package as text the app reads at launch: a map of which
   hadiths have one, then one ~91 KB chunk read only when the reader asks for it */
var SHMP = null, SHXP = null, SHCH = {}, SHCI = -1;
function ensureSharhMap() {
  if (window.SHM) return Promise.resolve(window.SHM);
  if (!SHMP) SHMP = loadJS('data/sharh_map.js').then(function () { return window.SHM || null; }, function () { return null; });
  return SHMP;
}
function ensureSharhIdx() {
  if (window.SHX) return Promise.resolve(window.SHX);
  if (!SHXP) SHXP = loadJS('data/sharh_idx.js').then(function () { return window.SHX || null; }, function () { return null; });
  return SHXP;
}
function sharhHas(d) { return !!(window.SHM && window.SHM.m && window.SHM.m[d] !== undefined); }
/* شرح متكرر: نفس النص لعدة أحاديث. بدل ما يتكتب تاني، سطر واحد يدل على أول حديث شُرح */
var SHDP = null;
function ensureSharhDup() {
  if (window.SHDUP) return Promise.resolve(window.SHDUP);
  if (!SHDP) SHDP = loadJS('data/sharh_dup.js').then(function () { return window.SHDUP || {}; }, function () { return {}; });
  return SHDP;
}
function sharhDupOf(d) { return (window.SHDUP && window.SHDUP[d]) || 0; }
function sharhDupLine(d) {
  var f = sharhDupOf(d); if (!f) return '';
  return '<button class="shardup" data-dup="' + f + '">تم الشرح في حديث رقم <span class="dupnum">' +
    ar(NUMS[f] || HNO[f] || f) + '</span></button>';
}
function sharhChunkOf(d) {
  var f = (window.SHX && window.SHX.first) || [], i;
  for (i = f.length - 1; i >= 0; i--) if (f[i] <= d) return i;
  return 0;
}
function loadSharhChunk(ci) {
  if (SHCH[ci]) return Promise.resolve(SHCH[ci]);
  return loadJS('data/sharh/c' + ('00' + ci).slice(-3) + '.js').then(function () {
    var s = (window.SH || {})[ci]; if (s) SHCH[ci] = s;
    return s || null;
  }, function () { return null; });
}
function sharhShow(d) {
  setTitle('الشرح'); setBack(true);
  view.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ تحميل الشرح…</span></div>';
  Promise.all([ensureSharhIdx(), ensureSharhMap()]).then(function () {
    var ci = sharhChunkOf(d);
    return loadSharhChunk(ci).then(function (chunk) {
      var rec = chunk && chunk[d];
      if (!rec) { view.innerHTML = '<div class="emptyline">لا يوجد شرح لهذا الحديث.</div>'; return; }
      if (sharhDupOf(d)) {
        var f0 = sharhDupOf(d);
        view.innerHTML = '<div class="sharhwrap">' + sharhDupLine(d) + '</div>';
        var lb = view.querySelector('[data-dup]');
        if (lb) lb.onclick = function () { push(function () { hadithView(+f0); }, 'حديث'); };
        return;
      }
      var html = '<div class="sharhwrap">';
      if (rec.g) html += '<div class="sharhg">' + esc(rec.g) + '</div>';
      html += '<div class="sharhe">' + esc(rec.e || '') + '</div>';
      /* الفوائد تحت زرها: الشرح أولًا، والفائدة تُفتح عند الطلب */
      if (rec.h && rec.h.length) {
        html += '<div class="fawaid"><button class="fawbtn" id="fawBtn">فوائد الحديث' +
          ' <span class="fawc">(' + ar(rec.h.length) + ')</span></button>' +
          '<div class="fawbox" id="fawBox" hidden><ul class="sharhlist">';
        rec.h.forEach(function (x) { html += '<li>' + esc(x) + '</li>'; });
        html += '</ul></div></div>';
      }
      html += '</div>';
      view.innerHTML = html;
      var fb = document.getElementById('fawBtn');
      if (fb) fb.onclick = function () {
        var bx = document.getElementById('fawBox'); if (!bx) return;
        bx.hidden = !bx.hidden;
        fb.classList.toggle('open', !bx.hidden);
      };
    });
  }).catch(function () { view.innerHTML = '<div class="emptyline">تعذّر تحميل الشرح.</div>'; });
}
function sharhAttach(d) {
  Promise.all([ensureSharhMap(), ensureSharhDup()]).then(function () {
    var box = view.querySelector('.hadith');
    if (!box || box.querySelector('.sharhbtn') || box.querySelector('.shardup')) return;
    if (sharhDupOf(d)) {
      var dl = document.createElement('button');
      dl.className = 'shardup';
      dl.innerHTML = 'تم الشرح في حديث رقم <span class="dupnum">' + ar(NUMS[sharhDupOf(d)] || HNO[sharhDupOf(d)] || sharhDupOf(d)) + '</span>';
      dl.onclick = function (ev) { ev.stopPropagation(); push(function () { hadithView(+sharhDupOf(d)); }, 'حديث'); };
      box.appendChild(dl);
      return;
    }
    var local = sharhHas(d);
    var b = document.createElement('button');
    /* two states, same size and place: bundled شرح is plain, a browser link carries an arrow */
    b.className = 'sharhbtn' + (local ? '' : ' ext');
    /* the arrow is drawn from the app's own chevron: Amiri has no ↗ and the box it
       printed looked broken */
    b.innerHTML = local ? 'الشرح' : 'الشرح <span class="arw">‹</span>';
    b.onclick = function (ev) {
      ev.stopPropagation();
      if (local) { push(function () { sharhShow(d); }, 'الشرح'); return; }
      if (navigator.onLine === false) { b.textContent = 'محتاج نت'; return; }
      var url = dorarUrl(textOf(d));
      if (window.Android && window.Android.openUrl) window.Android.openUrl(url);
      else b.textContent = 'يفتح في متصفح الهاتف';
    };
    box.appendChild(b);
  });
}
/* the matn, not the isnad: dorar cannot find a chain of narrators. After «صلى الله عليه وسلم»
   when it is there, otherwise after the last «قال» of the chain, then the first words only */
function sharhMatn(t) {
  var s0 = String(t || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g, '')
    .replace(/\s*:\s*/g, ': ').replace(/\s+/g, ' ');
  /* the isnad ends at the last «قال:» before the matn; everything before it is a chain
     of narrators and dorar cannot match it */
  var cut = -1, idx = -1;
  while ((idx = s0.indexOf('قال:', idx + 1)) >= 0) {
    if (idx > s0.length * 0.7) break;
    cut = idx;
  }
  if (cut >= 0) s0 = s0.slice(cut + 4);
  else {
    var k = s0.indexOf('صلى الله عليه وسلم');
    if (k >= 0 && k < s0.length * 0.5) s0 = s0.slice(k + 'صلى الله عليه وسلم'.length);
  }
  s0 = s0.replace(/[^\u0621-\u064A\s]/g, ' ').replace(/\s+/g, ' ').trim();
  /* still a chain? fall back to the words after «صلى الله عليه وسلم» */
  if (/^(حدثنا|أخبرنا|حدثني|أخبرني|عن |مالك|ابن )/.test(s0)) {
    var k2 = s0.indexOf('صلى الله عليه وسلم');
    if (k2 >= 0) s0 = s0.slice(k2 + 'صلى الله عليه وسلم'.length);
  }
  s0 = s0.replace(/^(قال|قالا|يقول|أن)\s+/, '').replace(/\s+/g, ' ').trim();
  return s0.split(' ').filter(Boolean).slice(0, 11).join(' ');
}
function dorarUrl(t) { return ''; }

/* ================= tafsir ================= */
function tafsirReady() { return !!(window.TAFSIRIDX && (window.TAFSIRIDX.surahs || []).length); }
function tafsirIndex() {
  if (tafsirReady()) return Promise.resolve(window.TAFSIRIDX);
  return loadJS('data/tafsir_index.js').then(function () { return window.TAFSIRIDX || null; }).catch(function () { return null; });
}
function tafsirHome() {
  try { updAutoCheck('tafsir', true); } catch (e) { }
  setTitle('التفسير'); setBack(true);
  var draw = function () {
    var I = window.TAFSIRIDX || { surahs: [] };
    var html = '<div class="search"><input id="tq" type="search" placeholder="ابحث في آيات القرآن…" autocomplete="off"></div>' +
      '<div class="searchrow"><button class="mode" id="tqgo">ابحث</button></div><div id="tqres"></div>' +
      recentBox('tafsir');
    html += '<div class="emptyline">نص الآية، ثم التفسير.</div><div class="rows">';
    (I.surahs || []).forEach(function (s) {
      var sub = ar(s.treated || 0) + ' من ' + ar(s.ayat || 0) + ' آية';
      html += row('data-sr="' + s.n + '"', esc(s.name), sub, null, 'lvbook');
    });
    html += '</div>';
    view.innerHTML = html;
    /* the box is never rewritten while he types: results render underneath it */
    var tq = document.getElementById('tq'), tqres = document.getElementById('tqres'), ttimer = null;
    /* العدد في العنوان هو العدد الحقيقي كله، والمعروض صفحة بصفحة حتى آخر آية */
    var TQPAGE = 40, TQST = { hits: [], shown: 0 };
    var tqHead = function () {
      var n = TQST.hits.length, sh = TQST.shown;
      return '<h2 class="sect">' + (n > sh ? 'أول ' + ar(sh) + ' من ' + nAyah(n) : nAyah(n)) + '</h2>';
    };
    var tqRender = function () {
      if (!tqres || !TQST.hits.length) return;
      var h2 = tqHead() + '<div class="rows">';
      TQST.hits.slice(0, TQST.shown).forEach(function (x, i) {
        h2 += '<div class="qrow" data-tq="' + i + '"><span class="qnum">' + ar(x.s) + ':' + ar(x.a) + '</span>' +
          '<span class="qtxt">' + esc(String(x.t || '').slice(0, 120)) + '</span><span class="chev">‹</span></div>';
      });
      h2 += '</div>';
      var left = TQST.hits.length - TQST.shown;
      if (left > 0) h2 += '<div class="searchrow"><button class="mode" data-more="1">اعرض المزيد · بقي ' + nAyah(left) + '</button></div>';
      tqres.innerHTML = h2;
      tqres.__hits = TQST.hits;
    };
    var runTq = function () {
      var v = tq.value.trim();
      if (!tqres) return;
      if (!v) { TQST = { hits: [], shown: 0 }; tqres.innerHTML = ''; return; }
      if (!window.AYAHS) { tqres.innerHTML = '<div class="hint">جارٍ التحضير…</div>'; ayahsLoad().then(runTq); return; }
      var qn = ayahNorm(v).replace(/\s+/g, ' ').trim(), A = window.AYAHS || [], AN = ayahNormList(), hits = [];
      /* الترتيب: الآية المطابقة تامة الأول، بعدها اللي الكلمة في أولها، بعدها أي احتواء.
         المطابقة على نص الآية وحده — مش على نص التفسير */
      for (var i = 0; i < A.length; i++) {
        var asc = srchHit(AN[i], qn);
        if (asc) hits.push({ s: A[i].s, a: A[i].a, t: A[i].t, sc: asc, oi: i });
      }
      hits.sort(function (x, y) { return y.sc - x.sc || x.oi - y.oi; });
      if (!hits.length) { TQST = { hits: [], shown: 0 }; tqres.innerHTML = '<div class="hint">لا آيات بهذه الكلمة.</div>'; return; }
      TQST = { hits: hits, shown: Math.min(TQPAGE, hits.length) };
      tqRender();
    };
    if (tq) {
      srchBind(tq, document.getElementById('tqres'), function (v, qn, cb) { runTq(); cb(document.getElementById('tqres').innerHTML); });
      var tg = document.getElementById('tqgo');
      if (tg) tg.onclick = runTq;
      ayahsLoad();
    }
    view.onclick = function (e) {
      if (e.target.closest('[data-more]')) {
        TQST.shown = Math.min(TQST.shown + TQPAGE, TQST.hits.length);
        tqRender();
        return;
      }
      var hb = e.target.closest('[data-tq]');
      if (hb) { var hit = (tqres.__hits || [])[+hb.dataset.tq]; if (hit) push(function () { tafsirSurah(hit.s, hit.a); }, 'التفسير'); return; }
      if (e.target.closest('[data-recent="tafsir"]')) return openRecent('tafsir');
      var b = e.target.closest('[data-sr]'); if (!b) return;
      var sr = (window.TAFSIRIDX.surahs || []).filter(function (x) { return +x.n === +b.dataset.sr; })[0];
      push(function () { tafsirSurah(+b.dataset.sr); }, sr ? sr.name : 'التفسير');
    };
  };
  if (tafsirReady()) return draw();
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  tafsirIndex().then(function (I) {
    if (!I) { view.innerHTML = '<div class="emptyline">لم يُضَف التفسير بعد.</div>'; return; }
    draw();
  });
}
/* فتح السورة على آية بعينها: تُظلّل ويُمرَّر إليها، لا أول السورة */
function tafsirSurah(n, ay) {
  try { updAutoCheck('tafsir', true); } catch (e) { }
  setTitle(''); setBack(true);
  var draw = function () {
    var S = (window.TAFSIRQMAP || {})[n];
    if (!S) { view.innerHTML = '<div class="emptyline">لم تُضَف هذه السورة بعد.</div>'; return; }
    setTitle(S.name || '');
    var html = '<div class="rows">';
    (S.ayat || []).forEach(function (a) {
      html += '<button class="row arow" data-ay="' + a.n + '"><div class="lvmain"><span class="lvt">' + ar(a.n) + '</span>' +
        '<span class="lvs ayqs">\uFD3F' + esc(a.text || '') + '\uFD3E<span class="qref">' + esc(surahRefName(n, a.n)) + '</span></span></div>' +
        '</button>';
    });
    html += '</div>';
    view.innerHTML = html;
    if (ay) {
      var hitRow = view.querySelector('[data-ay="' + ay + '"]');
      if (hitRow) {
        hitRow.classList.add('ayhit');
        try { hitRow.scrollIntoView({ block: 'center' }); } catch (e2) { }
      }
    }
    view.onclick = function (e) {
      var b = e.target.closest('[data-ay]'); if (!b) return;
      var a = (S.ayat || []).filter(function (x) { return +x.n === +b.dataset.ay; })[0];
      if (a) push(function () { tafsirAyah(S, a); }, ar(a.n));
    };
  };
  if ((window.TAFSIRQMAP || {})[n]) return draw();
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  loadJS('data/tafsir/s' + ('00' + n).slice(-3) + '.js').then(function () {
    window.TAFSIRQMAP = window.TAFSIRQMAP || {};
    if (window.TAFSIRQ && +window.TAFSIRQ.surah === +n) { window.TAFSIRQMAP[n] = window.TAFSIRQ; window.TAFSIRQ = null; }
    draw();
  }).catch(function () { draw(); });
}
/* كلام التفسير وحده، بلا سطر مصدر ولا إحالة: القسم كله بلا مصادر */
function tafsirSrcs(a) {
  var out = [], srcs = a.srcs || [];
  srcs.forEach(function (s) {
    if ((s.k === 'muyassar' || /الميسر/.test(s.name || '')) && s.text) out.push({ k: 'muyassar', name: 'الميسر', text: s.text, ref: s.ref });
  });
  if (a.muyassar && a.muyassar.text) out.push({ k: 'muyassar', name: 'الميسر', text: a.muyassar.text, ref: a.muyassar.ref });
  return out;
}
/* ===== فلتر المفسرين =====
   الميسر جوّه الحزمة، والأربعة الباقيين ملفات مضغوطة بتنزل مع تحديث المحتوى
   وبتتفك سورة سورة عند العرض. الاختيار محفوظ. */
var TF_NAMES = [['muyassar', 'الميسر']];   /* التفسير الميسر بس */
function tfPick() {
  try { var a = JSON.parse(localStorage.getItem('tf_pick_v2') || '["muyassar"]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function tfPickSet(a) { try { localStorage.setItem('tf_pick_v2', JSON.stringify(a)); } catch (e) { } }
function tfName(k) { var r = TF_NAMES.filter(function (x) { return x[0] === k; })[0]; return r ? r[1] : k; }
var TF_PACK = {};
function tfPackPath(key, surah) { return 'packs/tafsir/' + key + '/s' + ('00' + surah).slice(-3) + '.json.xz'; }
function tfPackGet(key, surah) {
  var ck = key + ':' + surah;
  if (TF_PACK[ck] !== undefined) return TF_PACK[ck];
  Object.keys(TF_PACK).forEach(function (p) { if (p.split(':')[1] !== String(surah)) delete TF_PACK[p]; });
  var txt = '';
  try { if (window.Android && window.Android.packRead) txt = window.Android.packRead(tfPackPath(key, surah)); } catch (e) { }
  var obj = null;
  try { obj = txt ? JSON.parse(txt) : null; } catch (e) { obj = null; }
  if (obj) TF_PACK[ck] = obj;
  return obj;
}
function tfHas(key, surah) {
  try { return !!(window.Android && window.Android.packHas && window.Android.packHas(tfPackPath(key, surah))); } catch (e) { return false; }
}
function tfOptions() {
  var picks = tfPick();
  return TF_NAMES.map(function (x) {
    var on = picks.indexOf(x[0]) >= 0;
    return '<button type="button" class="fontchip' + (on ? ' sel' : '') + '" data-tfsel="' + x[0] + '" aria-pressed="' + on + '"' + '>' + (on ? '✓ ' : '') + esc(x[1]) + '</button>';
  }).join('');
}
function tafsirAyah(S, a, filterOpen) {
  setTitle(ar(a.n)); setBack(true);
  if (tkNeed('tafsir', function () { tafsirAyah(S, a); })) return;
  recPush({ k: 't', sec: 'tafsir', d: S.surah + ':' + a.n, t: (S.name || '') + ' · الآية ' + ar(a.n), s: S.surah, a: a.n });
  /* اسم السورة بعرض الشاشة، ثم البسملة في وسط سطرها، ثم الآية، ثم «صدق الله العظيم».
     البسملة لا تُكتب في براءة (٩) ولا في الفاتحة لأنها آيتها الأولى */
  var html = '<div class="ayhead">' + esc(S.name || '') + '</div>';
  /* البسملة فوق كل آية زي ما اتفقنا؛ وتُستثنى التوبة (لا بسملة لها في المصحف)
     والفاتحة آية ١ (نصّها هو البسملة نفسها) */
  if (+S.surah !== 9 && !(+S.surah === 1 && +a.n === 1)) html += '<div class="aybasmala">بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ</div>';
  if (a.text) html += '<div class="qblock ayblock"><div class="qbody qayah">\uFD3F' + esc(a.text) + '\uFD3E<span class="qref">' + esc(surahRefName(S.surah, a.n)) + '</span></div></div>';
  html += '<div class="aysadaqa">صَدَقَ اللَّهُ الْعَظِيمُ</div>';
  var picks = tfPick();
  var ss = picks.indexOf('muyassar') >= 0 ? tafsirSrcs(a) : [];
  html += '<div class="tfbar"><button class="fontchip" data-tfopen="1" aria-expanded="' + !!filterOpen + '">تفسير</button></div>';
  if (filterOpen) html += '<div class="tfbar" role="group" aria-label="المفسرون">' + tfOptions() + '</div>';
  if (!ss.length && picks.indexOf('muyassar') >= 0) html += '<div class="srcblock"><div class="srcname">الميسر</div><div class="srctxt nosrc">غير متاح تفسير</div></div>';
  ss.forEach(function (x) {
    var spanLbl = '';
    if (x.span) spanLbl = '<div class="spanlbl">' + (x.first ? 'تفسير الآيتين ' + ar(x.span[0]) + ' و' + ar(x.span[1]) : 'داخل تفسير الآيتين ' + ar(x.span[0]) + ' و' + ar(x.span[1])) + '</div>';
    html += '<div class="srcblock src-' + x.k + '"><div class="srcname">' + esc(x.name) + '</div>' + spanLbl +
      '<div class="srctxt">' + esc(tkField('tafsir', S.surah + ':' + a.n, x.k, x.text)) + '</div></div>';
  });
  picks.forEach(function (k) {
    if (k === 'muyassar') return;
    var obj = tfPackGet(k, S.surah);
    var txt = obj && obj.a && obj.t ? (obj.t[obj.a[a.n]] || '') : obj && obj[a.n] ? String(obj[a.n]) : '';
    html += '<div class="srcblock src-' + k + '" id="tfblk_' + k + '"><div class="srcname">' + esc(tfName(k)) + '</div>' +
      '<div class="srctxt">' + (txt ? esc(tkField('tafsir', S.surah + ':' + a.n, k, txt)) : (tfHas(k, S.surah) ? 'غير متاح تفسير' : 'التفسير بيتنزّل مع تحديث المحتوى — هيتاح بعد ما ينزل.')) + '</div></div>';
  });
  if (a.note && /[\u0600-\u06FF]/.test(a.note)) html += '<div class="tnote"><div class="qlab">ملاحظة</div><div class="qwajh">' + esc(a.note) + '</div></div>';
  /* آية قبل وآية بعد: يمشي السورة كلها من غير ما يخرج ويرجع */
  var list = (S.ayat || []), idx = -1;
  for (var qi = 0; qi < list.length; qi++) { if (+list[qi].n === +a.n) { idx = qi; break; } }
  var prev = idx > 0 ? list[idx - 1] : null;
  var next = (idx >= 0 && idx < list.length - 1) ? list[idx + 1] : null;
  html += '<div class="aynav">' +
    '<button class="aybtn' + (prev ? '' : ' off') + '" data-aynav="prev"' + (prev ? '' : ' disabled aria-disabled="true"') + '>السابقة ›</button>' +
    '<span class="aypos">' + esc(S.name || '') + ' · ' + ar(a.n) + ' / ' + ar(list.length) + '</span>' +
    '<button class="aybtn' + (next ? '' : ' off') + '" data-aynav="next"' + (next ? '' : ' disabled aria-disabled="true"') + '>‹ التالية</button>' +
    '</div>';
  view.innerHTML = '<div class="secbody" style="font-size:' + secFs('tafsir') + 'em">' + html + '</div>';
  view.onclick = function (e) {
    if (e.target.closest('[data-tfopen]')) return tafsirAyah(S, a, !filterOpen);
    var choice = e.target.closest('[data-tfsel]');
    if (choice && !choice.disabled) {
      var selected = tfPick(), k = choice.dataset.tfsel, i = selected.indexOf(k);
      if (i >= 0) selected.splice(i, 1); else selected.push(k);
      tfPickSet(selected);
      return tafsirAyah(S, a, false);
    }
    var b = e.target.closest('[data-aynav]');
    if (!b || b.disabled) return;
    var target = b.dataset.aynav === 'prev' ? prev : next;
    if (!target) return;
    tafsirAyah(S, target);
    try { window.scrollTo(0, 0); if (document.scrollingElement) document.scrollingElement.scrollTop = 0; } catch (er) { }
  };
}
/* فهرس البحث في التفسير: **نص الآية وحده**. لا أسماء السور ولا كلام المفسر.
   ملف data/ayah_text.js فيه ٦٢٣٦ آية بنصها. */
var AYAHS_TRIED = false;
function ayahsLoad() {
  if (window.AYAHS) return Promise.resolve(window.AYAHS);
  if (AYAHS_TRIED) return Promise.resolve(window.AYAHS || null);
  AYAHS_TRIED = true;
  return loadJS('data/ayah_text.js').then(function () { return window.AYAHS || null; }).catch(function () { return null; });
}
/* نفس مطابقة الأقسام (srchNorm)، وزائدًا ٱ (ألف الوصل) تُردّ إلى ا */
function ayahNorm(t) { return srchNorm(String(t || '').replace(/\u0671/g, '\u0627')); }
/* النص المطبَّع لكل آية يُحسب مرة واحدة، فالبحث على ٦٢٣٦ آية ما يعيدش التشكيل كل حرف */
var AYAHN = null;
function ayahNormList() {
  var A = window.AYAHS || [];
  if (AYAHN && AYAHN.length === A.length) return AYAHN;
  AYAHN = A.map(function (x) { return ayahNorm(x.t).replace(/\s+/g, ' ').trim(); });
  return AYAHN;
}

function nAyah(n) { return arCount(n, 'آية', 'آيتان', 'آيات', 'آية'); }

/* ===== recent ===== */
function recPush(o) {
  try {
    var a = [];
    try { a = JSON.parse(localStorage.getItem('recent') || '[]'); } catch (e) { a = []; }
    a = a.filter(function (x) { return !(x && x.k === o.k && x.d === o.d); });
    a.unshift(o); a = a.slice(0, 16);
    localStorage.setItem('recent', JSON.stringify(a));
  } catch (e) {}
}
function recGet() {
  try { return JSON.parse(localStorage.getItem('recent') || '[]'); } catch (e) { return []; }
}

function recentBox(sec) {
  var r = recGet().filter(function (x) { return x && (x.sec || 'sunna') === sec; })[0];
  if (!r || !r.t) return '';
  var lbl = sec === 'fiqh' ? 'آخر ما قرأت · الفقه' : sec === 'sira' ? esc(tkSiraLink('ui-recent'))
    : sec === 'tafsir' ? 'آخر ما قرأت · التفسير' : 'آخر ما قرأت';
  return '<div class="recentbox"><div class="qlab">' + lbl + '</div>' +
    '<button class="row recentrow" data-recent="' + sec + '"><span>' + esc(sec === 'sira' ? maybeStrip(r.t) : r.t) + '</span><span>‹</span></button></div>';
}
function openRecent(sec) {
  var r = recGet().filter(function (x) { return x && (x.sec || 'sunna') === sec; })[0];
  if (!r) return;
  if (r.k === 'h') return push(function () { hadithView(+r.d); }, 'آخر ما قرأت');
  if (r.k === 'w') {
    var goSec = function () {
      var ev2 = siraEventById(r.d);
      if (ev2 && (ev2.sections || [])[r.i]) push(function () { seerahSection(ev2, r.i); }, (ev2.sections[r.i].h) || '');
      else if (ev2) push(function () { seerahEvent(ev2); }, ev2.title || '');
    };
    if (window.SEERAHEV) return goSec();
    return loadSeerah().then(goSec, function () { });
  }
  if (r.k === 'v' || r.k === 's') {
    /* 's' is what the old مواقف stored: the id no longer exists, so nothing opens */
    var goEv = function () {
      var ev = siraEventById(r.d);
      if (ev) push(function () { seerahEvent(ev); }, ev.title);
    };
    if (window.SEERAHEV) return goEv();
    return loadSeerah().then(goEv, function () { });
  }
  if (r.k === 'q' && r.o) return push(function () { fiqhQ(r.o); }, 'آخر ما قرأت');
  if (r.k === 't') return push(function () { tafsirSurah(r.s); }, 'آخر ما قرأت');
}
/* ================= المصحف: الكهف والملك بترتيب صفحات مصحف المدينة ================= */
var MUSHAF_SURAHS = {18: 'الكهف', 67: 'الملك'};
function mushafCfg() { try { return JSON.parse(localStorage.getItem('mushafRem') || 'null') || {}; } catch (e) { return {}; } }
function mushafRem(id) {
  var c = mushafCfg()[id] || {};
  return { on: !!c.on, h: (c.h === undefined ? (id === 'kahf' ? 5 : 21) : c.h), m: (c.m === undefined ? 0 : c.m) };
}
function mushafRemSet(id, v) { var c = mushafCfg(); c[id] = v; localStorage.setItem('mushafRem', JSON.stringify(c)); }
function mushafHHMM(v) { return (v.h < 10 ? '0' + v.h : v.h) + ':' + (v.m < 10 ? '0' + v.m : v.m); }
/* وقت عربي بالكامل: ساعة ١٢ + دقائق بالخمسات + ص/م — بلا AM/PM لاتينية */
function arTimeHTML(id, v) {
  var h12 = v.h % 12; if (!h12) h12 = 12;
  var pm = v.h >= 12, out = '<span class="tpick">';
  out += '<select class="tpsel" data-tp-h="' + id + '">';
  for (var i = 1; i <= 12; i++) out += '<option value="' + i + '"' + (i === h12 ? ' selected' : '') + '>' + ar(i) + '</option>';
  out += '</select>';
  out += '<select class="tpsel" data-tp-m="' + id + '">';
  for (var m = 0; m < 60; m += 5) out += '<option value="' + m + '"' + (m === v.m ? ' selected' : '') + '>' + (m < 10 ? '٠' + ar(m) : ar(m)) + '</option>';
  out += '</select>';
  out += '<button class="fontchip tpp' + (pm ? '' : ' sel') + '" data-tp-ap="' + id + ':am">ص</button>';
  out += '<button class="fontchip tpp' + (pm ? ' sel' : '') + '" data-tp-ap="' + id + ':pm">م</button>';
  return out + '</span>';
}

function mushafList() {
  setTitle('الكهف والملك'); setBack(true);
  view.innerHTML = '<div class="rows">' +
    '<button class="row lv" data-surah="18"><span class="lvmain"><span class="lvt">سورة الكهف</span>' +
    '<span class="lvs">اثنتا عشرة صفحة، فواصل الأسطر كما في المصحف</span></span><span class="chev">‹</span></button>' +
    '<button class="row lv" data-surah="67"><span class="lvmain"><span class="lvt">سورة الملك</span>' +
    '<span class="lvs">ثلاث صفحات، فواصل الأسطر كما في المصحف</span></span><span class="chev">‹</span></button>' +
    '</div>';
  view.onclick = function (e) {
    var b = e.target.closest('[data-surah]'); if (!b) return;
    var n = +b.dataset.surah;
    push(function () { surahView(n, 0); }, MUSHAF_SURAHS[n]);
  };
}
function openSurah(n) {
  n = +n;
  if (!MUSHAF_SURAHS[n]) { push(mushafList, 'الكهف والملك'); return; }
  if (!stack.length) push(sectionsView);
  push(function () { surahView(n, 0); }, MUSHAF_SURAHS[n]);
}
/* صفحة مصحف: نص السورة العثماني كما في التطبيق، مقسومًا على حدود صفحات المصحف */
function mushafRowText(row, M) {
  var t = '';
  row.forEach(function (seg) {
    var S = M[seg[0]]; if (!S) return;
    var x = null;
    for (var i = 0; i < S.ayat.length; i++) if (S.ayat[i].n === seg[1]) { x = S.ayat[i]; break; }
    if (!x) return;
    var tk = x.text.split(' ');
    t += esc(tk.slice(seg[2] - 1, seg[3]).join(' '));
    if (seg[4]) t += ' <span class="mayn">﴿' + ar(seg[1]) + '﴾</span>';
    t += ' ';
  });
  return t;
}
function mushafRowHTML(row, M) {
  if (row.h) {
    var sn = (M[row.h] && M[row.h].name) || MUSHAF_SURAHS[row.h] || '';
    return '<div class="mln msu"><span class="mlt">سُورَةُ ' + esc(sn) + '</span></div>';
  }
  if (row.b) return '<div class="mln mb"><span class="mlt">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span></div>';
  return '<div class="mln"><span class="mlt">' + mushafRowText(row, M) + '</span></div>';
}
function surahView(n, pi) {
  var name = MUSHAF_SURAHS[n] || 'سورة';
  setTitle(name); setBack(true);
  var nav = NAV;
  var draw = function () {
    if (nav !== NAV) return;
    var P = (window.MUSHAF_PAGES || {})[n], M = window.TAFSIRQMAP || {};
    if (!P) return mushafList();
    pi = Math.max(0, Math.min(P.pages.length - 1, pi || 0));
    var rows = P.pages[pi];
    if (!rows || !rows.length) { view.innerHTML = '<div class="emptyline">تعذّر تحميل الصفحة.</div>'; return; }
    var html = '<div class="mpagefull"><div class="mlines">';
    rows.forEach(function (row) { html += mushafRowHTML(row, M); });
    html += '</div></div>';
    html += '<div class="mnav"><button class="fontchip" data-mpg="' + (pi - 1) + '"' + (pi ? '' : ' disabled') + '>‹ السابقة</button>' +
      '<span class="mpgn">صفحة ' + ar(pi + 1) + ' من ' + ar(P.pages.length) + '</span>' +
      '<button class="fontchip" data-mpg="' + (pi + 1) + '"' + (pi < P.pages.length - 1 ? '' : ' disabled') + '>التالية ›</button></div>';
    view.innerHTML = html;
    fitMushaf(view, n, P, M, pi);
    view.onclick = function (e) {
      var b = e.target.closest('[data-mpg]'); if (!b || b.disabled) return;
      surahView(n, +b.dataset.mpg);
    };
  };
  var need = [];
  if (!(window.MUSHAF_PAGES || {})[n]) need.push(loadJS('data/mushaf_pages.js'));
  var ensure = function (su) {
    if ((window.TAFSIRQMAP || {})[su]) return Promise.resolve();
    return loadJS('data/tafsir/s' + ('00' + su).slice(-3) + '.js').then(function () {
      window.TAFSIRQMAP = window.TAFSIRQMAP || {};
      if (window.TAFSIRQ && +window.TAFSIRQ.surah === +su) { window.TAFSIRQMAP[su] = window.TAFSIRQ; window.TAFSIRQ = null; }
    });
  };
  var startDraw = function () {
    var P = (window.MUSHAF_PAGES || {})[n];
    if (!P) { draw(); return; }
    Promise.all([ensure(n)]).then(draw, draw);
  };
  if (!need.length) return startDraw();
  Promise.all(need).then(startDraw, startDraw);
}

/* مقاس واحد للسورة كلها: أوسع سطر هو اللي يحدد الحجم، وسطر الصفحة بارتفاع ثابت
   فالصفحة الكاملة تملأ الشاشة، والصفحة الأخيرة الناقصة تنتهي بنفس إيقاع الأسطر */
function fitMushaf(root, n, P, M, pi) {
  var box = root.querySelector('.mlines'); if (!box) return;
  var W = box.clientWidth; if (!W) return;
  var cache = window.__MFC = window.__MFC || {};
  var key = n + ':' + (pi || 0);
  var hit = cache[key];
  var fs;
  if (hit && hit.W === W) { fs = hit.fs; }
  else {
    /* قياس على نسخة مخفية بنفس التنسيق تمامًا، فتكون المقاسات هي المقاسات */
    var host = document.createElement('div');
    host.className = 'mpagefull';
    host.style.cssText = 'position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1';
    var lines = document.createElement('div');
    lines.className = 'mlines';
    lines.style.fontSize = '22px';
    var pageRows = P.pages[Math.max(0, Math.min(P.pages.length - 1, pi || 0))] || [];
    pageRows.forEach(function (row) { if (row.h || row.b) return; lines.insertAdjacentHTML('beforeend', mushafRowHTML(row, M)); });
    host.appendChild(lines); document.body.appendChild(host);
    var W2 = lines.clientWidth || W, k = 1;
    [].forEach.call(lines.querySelectorAll('.mlt'), function (el) {
      el.style.whiteSpace = 'nowrap';
      var w = el.scrollWidth;
      el.style.whiteSpace = '';
      if (w > 0) k = Math.min(k, W2 / w);
    });
    host.parentNode.removeChild(host);
    fs = Math.max(12, Math.min(26, 22 * k * 0.985));
    cache[key] = { W: W, fs: fs };
  }
  box.style.fontSize = fs.toFixed(2) + 'px';
  var H = box.clientHeight || 0;
  if (H > 0) box.style.setProperty('--mlh', (H / 15).toFixed(2) + 'px');
}

function sectionsView() {
  setTitle('المكتبة الشاملة'); setBack(false);
  var n = BOOKS.reduce(function (a, b) { return a + b.n; }, 0);
  var day = dailyCard();
  var seg = localStorage.getItem('seg') || 'all';
  var segs = [['all', 'الكل'], ['sunna', 'السنة'], ['sira', 'السيرة'], ['fiqh', 'الفقه'], ['tafsir', 'التفسير']];
  var SHELF = [
    ['adhkar', 'حصن المسلم', 'bk-adhkar'],
    ['sunna', 'السنة النبوية', 'bk-sunna'],
    ['sira', 'السيرة النبوية', 'bk-sira'],
    ['fiqh', 'الفقه الشافعى', 'bk-fiqh'],
    ['tafsir', 'التفسير', 'bk-tafsir'],
    ['aqeedah', 'العقيدة', 'bk-aqeedah'],
    ['qasas', 'قصص الأنبياء والصالحين', 'bk-qasas'],
    ['athar', 'آثار الصحابة والتابعين', 'bk-athar']
  ];
  /* no search on the home screen: each section carries its own, over its own data */
  var html = '<div class="homewrap shelf">';
  /* التاريخ بقى داخل بطاقة المواقيت، فمافيش سطر تاريخ مكرر فوقها */
  html += prayerStrip();
  html += appUpdBar();
  html += '<div style="padding:0 12px 6px;text-align:left"><button type="button" class="fontchip ghost" data-homeupd="1">تحديث</button></div>';
  /* the shelf is a plain list now: the sections by name, one under another */
  var SUBS = {
    adhkar: 'أذكار الصباح والمساء، وأذكار اليوم كله، والرقية',
    sunna: 'كتب الحديث، والأبواب، والبحث في المتون',
    sira: 'سرد متصل من مكة قبل البعثة إلى وفاته ﷺ',
    fiqh: 'أبواب الفقه الشافعي',
    tafsir: 'القرآن كله، آية آية، مع التفسير',
    aqeedah: 'أصول الدين وأركان الإيمان، بأدلتها',
    qasas: 'من بدء الخلق إلى النبي ﷺ، نبيًّا نبيًّا',
    athar: 'أثر الصحابة والتابعين وتابعيهم، بالدليل'
  };
  html += '<div class="rows homelist">';
  SHELF.forEach(function (b) {
    html += '<button class="row homerow" data-sec="' + b[0] + '">' +
      '<span class="lvt">' + b[1] + '</span>' +
      '<span class="lvs">' + (SUBS[b[0]] || '') + '</span>' +
      '<span class="chev">‹</span></button>';
  });
  html += '</div></div>';
  view.innerHTML = html;
  homeMode(true);
  /* تحميل هادي بعد ما الشاشة ترسم: الأقسام تبقى جاهزة قبل الضغط */
  afterPaint(function () {
    /* الفهرس الأول (البحث أكتر حاجة بتتستخدم)، وبعده الفقه والشجرة */
    /* التحميل الهادي متأخر شوية عشان ميزاحمش أول بحث أو أول ضغطة */
    setTimeout(function () { try { loadBid(); } catch (e) { } }, 2500);
    setTimeout(function () { try { loadTreeManifest(); } catch (e) { } }, 5000);
    /* الفقه ٢٥٥ ملف: تحميلهم كلهم في الخلفية كان بيعمل بلوك نص ثانية على المعالج البطيء.
       بيستنوا أول ما القسم يتفتح، وبعد كده بيفضلوا محمّلين */
    var fu = false; try { fu = localStorage.getItem('fiqhused') === '1'; } catch (e) { }
    if (fu) setTimeout(function () { try { fiqhLoadAll(); } catch (e) { } }, 7000);
  });
  (function () {
    var hw = document.querySelector('.homewrap');
    if (!hw) return;
    var setH = function () { hw.style.height = Math.max(240, window.innerHeight - 84) + 'px'; };
    setH();
    var w0 = window.innerWidth;
    window.addEventListener('resize', function () {
      if (window.innerWidth === w0) return;
      w0 = window.innerWidth; setH();
    });
  })();
  setTimeout(function () {
    try { nasihLoad(); } catch (e) {}
  }, 900);

  view.onclick = function (e) {
    var s = e.target.closest('[data-seg]');
    if (s) {
      localStorage.setItem('seg', s.dataset.seg);
      var val = document.getElementById('q').value;
      sectionsView();
      if (val) { var el = document.getElementById('q'); if (el) el.value = val; }
      return;
    }
    if (e.target.closest('[data-appupd]')) return appUpdOpen();
    if (e.target.closest('[data-homeupd]')) return push(updateView, 'التحديث');
    if (e.target.closest('[data-ptopen]')) return push(ptSettingsHome, 'إعدادات حساب الصلاة');
    var b = e.target.closest('[data-sec]'); if (!b) return;
    var goSec = function () {
      if (b.dataset.sec === 'sunna') push(homeView, 'السنة النبوية', null, true);
      else if (b.dataset.sec === 'sira') push(seerahHome, 'السيرة النبوية');
      else if (b.dataset.sec === 'tafsir') push(tafsirHome, 'التفسير');
      else if (b.dataset.sec === 'nasih') push(nasihHome, 'أحاديث لا تصح');
      else if (b.dataset.sec === 'adhkar') push(adhkarHome, 'حصن المسلم');
      else if (b.dataset.sec === 'aqeedah') push(function () { treeHome('aqeedah'); }, 'العقيدة');
      else if (b.dataset.sec === 'qasas') push(function () { treeHome('qasas'); }, 'قصص الأنبياء والصالحين');
      else if (b.dataset.sec === 'athar') push(function () { treeHome('athar'); }, 'آثار الصحابة والتابعين');
      else push(fiqhHome, 'الفقه الشافعى');
    };
    if (b.classList.contains('bk')) { openShelf(b, goSec); return; }
    goSec();
  };
}


/* ================= التحديث من الإنترنت =================
   الزرار بيشتغل لما المستخدم يضغطه بس. مفيش فحص في الخلفية ولا تنزيل من غير ضغطة.
   المحتوى: يتنزّل اللي اتغيّر فقط. القشرة (كود جافا): تنزيل نسخة كاملة وتثبيت بضغطة. */
var UPD_SITE = 'https://mahmoudnagy486.github.io/apps/sidna/web';
var UPD_PACK_SITES = ['https://mahmoudnagy486.github.io/apps/sidna/web'];
var UPD_PACK_MIRROR = 0;
function updContentSite() { var i = updInfoRead(); return i && +i.versionCode >= 284 ? UPD_PACK_SITES[UPD_PACK_MIRROR] : UPD_SITE; }
function updTryMirror() {
  if (updContentSite() !== UPD_PACK_SITES[0]) return false;
  UPD_PACK_MIRROR = 1; return true;
}
var UPD = { state: 'idle', site: null, bundled: null, changed: [], shellNew: false, bytes: 0, err: null, got: 0 };
function updBytes(n) {
  /* كل الأرقام اللي بيشوفها المستخدم عربية-هندية، حتى في مقاسات التنزيل */
  if (n >= 1048576) {
    /* الفاصل العشري «٫» بالنص: النقطة بين رقمين بتتقرا صفر في الخط الصغير */
    var mb = (Math.round(n / 1048576 * 10) / 10).toFixed(1).split('.');
    return arD(mb[0]) + '\u066B' + arD(mb[1]) + ' ميجا';
  }
  if (n >= 1024) return ar(Math.round(n / 1024)) + ' ك.ب';
  return ar(n) + ' بايت';
}
function updVersionLabel(v) { return '\u2066' + arD(String(v == null ? '' : v)).replace('.', '\u066B') + '\u2069'; }
/* ===== تحديث التطبيق نفسه من جوّه التطبيق =====
   رقم النسخة المثبتة بيتقري من الحزمة نفسها (PackageManager) عن طريق الجسر — مش من
   version.json اللي في الأصول. الفحص بيقرا ملف النسخ المنشور، والتنزيل والتثبيت
   بيحصلوا من جوّه التطبيق: تنزيل بنسبة تقدّم، وفحص للحجم والبصمة، وبعدين شاشة
   التحديث العادية بتاعت أندرويد. نفس المفتاح، فالبيانات ما بتتمسحش. */
var SHELL_MANIFEST = 'https://mahmoudnagy486.github.io/apps/sidna/versions.json';
var SHELL_GAP = 5 * 60 * 1000;
var SHELL = { state: 'idle', busy: false, pct: 0, err: null, done: false };
function shellInst() {
  /* الجسر وحده هو مصدر رقم النسخة المثبتة؛ لو مش موجود مفيش فحص ولا تخمين */
  try {
    if (window.Installer && window.Installer.installed) {
      var j = JSON.parse(window.Installer.installed() || '{}');
      return { code: +j.code || 0, name: String(j.name || '') };
    }
  } catch (e) { }
  return { code: 0, name: '' };
}
function shellManifest() {
  try { return JSON.parse(localStorage.getItem('shell_manifest') || 'null'); } catch (e) { return null; }
}
function shellLatest() {
  var m = shellManifest();
  if (!m) return null;
  var best = null, list = m.versions || [];
  for (var i = 0; i < list.length; i++) {
    var v = list[i];
    if (!v || !(+v.code)) continue;
    if (!best || +v.code > +best.code) best = v;
  }
  if (!best && m.current) best = { v: m.current, code: +m.code || 0 };
  return best;
}
function appSiteCode() { var l = shellLatest(); return l ? (+l.code || 0) : 0; }
function appInstalledCode() { return shellInst().code; }
function appNewer() {
  var have = appInstalledCode(), l = shellLatest();
  return have > 0 && !!l && (+l.code || 0) > have;
}
function shellAllowed() {
  try { return !!(window.Installer && window.Installer.canInstall && window.Installer.canInstall()); } catch (e) { return false; }
}
function shellBarText() {
  var l = shellLatest(), have = shellInst();
  if (!l) return '';
  return 'فيه نسخة جديدة ' + updVersionLabel(l.v) + ' — عندك ' + updVersionLabel(have.name || String(have.code));
}
/* فحص هادي: عند الفتح، وعند الرجوع للتطبيق، وبفاصل خمس دقايق على الأقل */
function shellCheck(force) {
  if (!(window.Installer && window.Installer.check)) return;
  if (SHELL.state === 'checking') return;
  var now = Date.now(), last = +(localStorage.getItem('shell_last') || 0);
  if (!force && last && now - last < SHELL_GAP) { shellSync(); return; }
  SHELL.state = 'checking';
  try {
    localStorage.setItem('shell_last', String(now));
    window.Installer.check(SHELL_MANIFEST);
  } catch (e) { SHELL.state = 'idle'; }
}
window.__shellInfo = function (body, err) {
  SHELL.state = 'idle';
  if (!err && body) {
    try {
      var m = JSON.parse(body);
      if (m && m.versions && m.versions.length) localStorage.setItem('shell_manifest', body);
    } catch (e) { }
  }
  shellSync();
};
function shellSync() {
  try { appUpdSync(); } catch (e) { }
  try { shellPaintScreen(); } catch (e) { }
}
function appUpdBar() {
  if (!appNewer()) return '';
  return '<div class="appupd" role="status"><span class="appupd-t">' + esc(shellBarText()) + '</span>' +
    '<button type="button" class="appupd-b" data-appupd="1">تحديث التطبيق</button></div>';
}
function appUpdOpen() { push(shellView, 'تحديث التطبيق'); }
/* الشريط بيظهر ويختفي في الشاشة المفتوحة من غير إعادة رسم */
function appUpdSync() {
  var view = document.getElementById('view');
  if (!view) return;
  var old = document.querySelector('#view .appupd');
  if (!appNewer()) {
    if (old && old.parentNode) old.parentNode.removeChild(old);
    return;
  }
  if (old) {
    var t0 = old.querySelector('.appupd-t');
    if (t0) t0.textContent = shellBarText();
    return;
  }
  var host = view.querySelector('.homewrap.shelf') || view;
  var bar = document.createElement('div');
  bar.className = 'appupd';
  bar.setAttribute('role', 'status');
  bar.innerHTML = '<span class="appupd-t">' + esc(shellBarText()) + '</span>' +
    '<button type="button" class="appupd-b" data-appupd="1">تحديث التطبيق</button>';
  host.insertBefore(bar, host.firstChild);
  var btn = bar.querySelector('[data-appupd]');
  if (btn) btn.onclick = function (e) { e.preventDefault(); appUpdOpen(); };
}
/* شاشة التحديث: النسختين، الحجم، والإذن لو محتاج يتفتح */
function shellView() {
  setTitle('تحديث التطبيق'); setBack(true);
  var have = shellInst(), l = shellLatest();
  var html = '<div class="rows">' +
    '<div class="row"><span class="lvmain"><span class="lvt">النسخة المثبّتة</span>' +
    '<span class="lvs">' + esc(updVersionLabel(have.name || String(have.code))) + '</span></span></div>';
  if (l) {
    html += '<div class="row"><span class="lvmain"><span class="lvt">النسخة الجديدة</span>' +
      '<span class="lvs">' + esc(updVersionLabel(l.v)) + (l.size ? ' · ' + updBytes(+l.size) : '') + '</span></span></div>';
  }
  html += '</div>';
  if (l && l.notes && l.notes.length) {
    html += '<div class="rows" style="margin-top:10px">';
    for (var i = 0; i < Math.min(6, l.notes.length); i++) {
      html += '<div class="row"><span class="lvmain"><span class="lvs">· ' + esc(String(l.notes[i])) + '</span></span></div>';
    }
    html += '</div>';
  }
  var perm = !shellAllowed();
  html += '<div class="rows" style="margin-top:14px"><button class="row" type="button" id="shellGo">' +
    '<span class="lvmain"><span class="lvt" id="shellGoT">' + (perm ? 'اسمح بالتثبيت الأول' : 'نزّل وثبّت') + '</span>' +
    '<span class="lvs">' + (perm ? 'أندرويد محتاج إذن مرة واحدة: «السماح من هذا المصدر»' : 'التنزيل في الخلفية، وبعدين بتظهر شاشة التحديث العادية') +
    '</span></span></button></div>';
  html += '<div class="note" id="shellNote" role="status"></div>';
  html += '<div class="note">التحديث بنفس مفتاح التطبيق، فالبيانات والمحفوظات بتفضل زي ما هي.</div>';
  view.innerHTML = html;
  var go = document.getElementById('shellGo');
  if (go) go.onclick = function () { if (!shellAllowed()) shellAllow(); else shellStart(); };
  shellPaintScreen();
}
function shellPaintScreen() {
  var t = document.getElementById('shellGoT');
  if (t) t.textContent = shellAllowed() ? 'نزّل وثبّت' : 'اسمح بالتثبيت الأول';
}
function shellNote(msg) { var n = document.getElementById('shellNote'); if (n) n.textContent = msg; }
function shellAllow() {
  try {
    if (window.Installer && window.Installer.openSettings) {
      window.Installer.openSettings();
      shellNote('اتفتحت شاشة الإذن. فعّل «السماح من هذا المصدر» وارجع للتطبيق.');
      return;
    }
  } catch (e) { }
  shellNote('افتح إعدادات الجهاز واسمح للتطبيق بالتثبيت.');
}
function shellProgShow() {
  if (document.getElementById('shellProgBox')) return;
  var box = document.createElement('div');
  box.id = 'shellProgBox';
  box.className = 'updprog';
  box.innerHTML = '<div class="updprogt" id="shellProgT">تنزيل التحديث…</div><div class="updpbar"><i id="shellProgI"></i></div>';
  document.body.appendChild(box);
}
function shellProgHide() {
  var b = document.getElementById('shellProgBox');
  if (b && b.parentNode) b.parentNode.removeChild(b);
}
function shellStart() {
  var l = shellLatest();
  if (!l || !l.url) { shellNote('مفيش رابط نسخة جديدة. جرّب الفحص تاني.'); return; }
  if (!shellAllowed()) { shellAllow(); return; }
  if (!(window.Installer && window.Installer.start)) { shellNote('التحديث من جوّه التطبيق مش متاح في النسخة دي.'); return; }
  if (SHELL.busy) return;
  SHELL.busy = true; SHELL.pct = 0; SHELL.done = false; SHELL.err = null;
  shellProgShow();
  shellNote('بنزّل النسخة الجديدة…');
  try { window.Installer.start(l.url, String(l.sha256 || ''), +(l.size || 0)); }
  catch (e) { SHELL.busy = false; shellProgHide(); shellNote('تعذّر بدء التنزيل.'); }
}
window.__shellProg = function (pct, got, tot) {
  if (!SHELL.busy) return;
  shellProgShow();
  var t = document.getElementById('shellProgT'), i = document.getElementById('shellProgI');
  var txt = 'تنزيل التحديث';
  if (pct >= 0) { SHELL.pct = Math.max(SHELL.pct, Math.min(100, pct)); txt += ' — ' + ar(SHELL.pct) + '٪'; }
  if (got > 0) txt += ' · ' + updBytes(got) + (tot > 0 ? ' من ' + updBytes(tot) : '');
  if (t) t.textContent = txt;
  if (i) i.style.width = Math.max(2, SHELL.pct || 8) + '%';
  shellNote(txt);
};
window.__shellDone = function (ok, err) {
  SHELL.busy = false;
  if (ok) { SHELL.done = true; shellProgHide(); shellNote('خلص التنزيل. لو مظهرش سؤال التحديث، اقفل التطبيق وافتحه تاني.'); return; }
  if (err === 'perm') { shellProgHide(); shellNote('التثبيت مقفول للتطبيق ده. اسمح من الإعدادات وجرّب تاني.'); shellAllow(); return; }
  shellProgHide();
  shellNote('وقف التنزيل' + (err ? ' — ' + String(err) : '') + '. جرّب تاني.');
};
if (!window.__shellHooked) {
  window.__shellHooked = 1;
  /* أول فتحة: فحص من غير انتظار، بعد ما الواجهة تستقر */
  setTimeout(function () { try { shellCheck(true); } catch (e) { } }, 1500);
}
function updVer(o) { return o ? (o.versionName || '?') : '?'; }
/* أسماء مفهومة بدل مسارات الملفات */
var UPD_NAMES = { 'app.js': 'كود التطبيق', 'index.html': 'صفحة البداية', 'style.css': 'التنسيق',
  'data/adhkar.js': 'الأذكار', 'data/gloss_sunna.js': 'معاني الكلمات', 'data/aqeedah.js': 'العقيدة',
  'data/aqeedah_objections.js': 'الشبهات', 'data/babs.js': 'الأبواب', 'data/daily_mix.js': 'محتوى الإشعار اليومي' };
var UPD_TAFSIR = { qurtubi: 'القرطبي', ibnkathir: 'ابن كثير', baghawi: 'البغوي', tabari: 'الطبري', saadi: 'السعدي', misr: 'الميسر' };
function updFriendly(k) {
  if (UPD_NAMES[k]) return esc(UPD_NAMES[k]);
  var m = /^packs\/tafsir\/([a-z]+)\/s(\d+)\./.exec(k);
  if (m) return esc('تفسير ' + (UPD_TAFSIR[m[1]] || m[1]) + ' — سورة ' + ar(+m[2]));
  if (k.indexOf('packs/dict') === 0) return esc('معجم الكلمات');
  if (k.indexOf('packs/') === 0) return esc('ملفات مساندة');
  return esc(String(k).replace(/^data\//, '').replace(/\.js$/, ''));
}
function updLoadBundled() {
  if (UPD.bundled) return Promise.resolve(UPD.bundled);
  /* الملف اللي جوّه الحزمة: من الجسر (assets) — القراءة من file:// بالـfetch مقفولة في WebView */
  var txt = null;
  try { if (window.Android && window.Android.updateBundled) txt = window.Android.updateBundled(); } catch (e) { txt = null; }
  if (txt) { try { UPD.bundled = JSON.parse(txt); return Promise.resolve(UPD.bundled); } catch (e) { } }
  return fetch('version.json', { cache: 'no-cache' }).then(function (r) { return r.json(); }).then(function (j) {
    UPD.bundled = j; return j;
  }).catch(function () { UPD.bundled = null; return null; });
}
function updCompare(site, bundled) {
  var changed = [], bytes = 0;
  if (!site || !site.content || !site.content.files) return { changed: changed, bytes: 0 };
  var sf = site.content.files, bf = (bundled && bundled.content && bundled.content.files) || {};
  var seen = updKnownContent(updInfoRead());
  /* لو بيان الحزمة مش موجود لأي سبب: آخر بيان اتطبّق على الجهاز بيكمّل المقارنة */
  if (!Object.keys(bf).length) {
    try { bf = JSON.parse(localStorage.getItem('upd_manifest') || '{}') || {}; } catch (e) { bf = {}; }
  }
  Object.keys(sf).forEach(function (k) {
    var a = sf[k], b = bf[k];
    var have = seen[k] || (b && (b.sha256 || b.sha));
    if (!have || have !== (a.sha256 || a.sha)) { changed.push(k); bytes += (a.size || 0); }
  });
  return { changed: changed, bytes: bytes };
}
/* شريط تقدّم التنزيل: بيبان أول ما التنزيل يبدأ وبيختفي لما يخلص أو يفشل */
function updProgShow() {
  if (document.getElementById('updProgBox')) return;
  updBarHide();
  var box = document.createElement('div');
  box.id = 'updProgBox';
  box.className = 'updprog';
  box.innerHTML = '<div class="updprogt" id="updProgT">' + 'تحديث محتوى' + '…</div>' +
    '<div class="upds" id="updProgS"></div>' +
    '<div class="updpbar"><i id="updProgI"></i></div>' +
    '<div class="updacts"><button type="button" class="fontchip" id="updStop">إيقاف التحديث</button></div>';
  document.body.appendChild(box);
  var st = box.querySelector('#updStop');
  if (st) st.onclick = function () {
    st.disabled = true; st.textContent = 'بيوقف…';
    try { if (window.Android && window.Android.cancelUpdate) window.Android.cancelUpdate(); } catch (e) { }
  };
  updReserve();
}
function updProgHide() {
  var b = document.getElementById('updProgBox');
  if (b && b.parentNode) b.parentNode.removeChild(b);
  updReserve();
  try { updBar(); } catch (e) { }
}
/* فشل التنزيل: بنقول كم بايت وصل وبنعرض زرار يكمّل من نفس المكان (الملف الناقص محفوظ) */
function updFailBox(msg, again, got, tot) {
  updProgShow();
  var t = document.getElementById('updProgT'), i = document.getElementById('updProgI');
  var box = document.getElementById('updProgBox');
  if (t) t.textContent = msg;
  /* الشريط بيقف عند اللي وصل فعلاً، مش عند ١٠٠٪ */
  if (i) i.style.width = (tot > 0 && got > 0 ? Math.max(2, Math.min(100, Math.round(got * 100 / tot))) : 100) + '%';
  if (!box) return;
  var old = document.getElementById('updRetry');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  var row = document.createElement('div');
  row.className = 'updacts';
  row.style.marginTop = '9px';
  if (again) {
    var b = document.createElement('button');
    b.id = 'updRetry'; b.className = 'fontchip'; b.textContent = 'جرّب تاني';
    b.onclick = function () { updProgHide(); again(); };
    row.appendChild(b);
  }
  box.appendChild(row);
}
var UPD_PCT = 0;                     /* الرقم مينزلش لورا أبدًا مهما كان الملف اللي بينزل */
window.__updProg = function (pct, got, tot) {
  updProgShow();
  var t = document.getElementById('updProgT'), i = document.getElementById('updProgI'), txt;
  if (pct >= 0) {
    pct = Math.max(UPD_PCT, Math.min(100, pct));
    UPD_PCT = pct;
    /* البايتات مع النسبة: الرقم بيتحرك كل نص ثانية حتى لو النسبة لسه ما اتغيرتش */
    txt = 'تحديث محتوى' + ' — ' + ar(pct) + '٪ · ' + updBytes(got) + ' من ' + updBytes(tot);
    if (i) i.style.width = Math.max(2, Math.min(100, pct)) + '%';
  } else {
    txt = 'تحديث محتوى' + ' — ' + updBytes(got || 0);
    if (i) i.style.width = '8%';
  }
  if (t) t.textContent = txt;
  var note = document.getElementById('updNote');
  if (note) note.textContent = txt;
  var sub = document.getElementById('updProgS');
  if (sub) {
    var first = true;
    try { first = !Object.keys(updKnownContent(updInfoRead()) || {}).length; } catch (e) { }
    sub.textContent = first
      ? 'ده حجم أول تحديث كامل. التحديثات اللي بعده بتكون أصغر بكتير.'
      : 'بينزل الملفات اللي اتغيرت بس، فالتحديث ده أصغر.';
  }
  updReserve();
};
function updKnownContent(info) {
  try {
    var r = JSON.parse(localStorage.getItem('upd_applied_hashes') || 'null');
    if (r && info && info.content && r.content === info.content && r.code === +info.versionCode) return r.files || {};
  } catch (e) { }
  return {};
}
function updInstalledCode(bundled, info) {
  var installed = +(info && info.versionCode);
  return installed > 0 ? installed : +(bundled && bundled.versionCode) || 0;
}
function updStart(site, keepPct, automatic, confirmed) {
  if (!site || !window.Android || UPD.patch) return null;
  var info = updInfoRead();
  var cmp = updCompare(site, UPD.bundled || {});
  if (!cmp.changed.length || !window.Android.updateContent) return null;
  /* أكبر من ٢ ميجا: بنوريه نازل إيه وحجمه، ومفيش تنزيل غير لما يوافق */
  if (!confirmed && cmp.bytes > 2 * 1024 * 1024) { updAskConfirm(site, cmp, keepPct, automatic); return 'ask'; }
  UPD_PCT = keepPct ? UPD_PCT : 0;
  var spec = { version: site.content.version || '', files: {} };
  var applied = updKnownContent(info);
  cmp.changed.forEach(function (k) {
    var f = site.content.files[k];
    spec.files[k] = { size: f.size || 0, sha256: f.sha256 || '' };
    applied[k] = f.sha256 || f.sha;
  });
  var bd = site.content.bundle;
  if (bd && bd.name && +bd.size > 0) spec.bundle = { name: String(bd.name), size: +bd.size, sha256: String(bd.sha256 || '') };
  UPD.patch = { site: site, version: spec.version, code: updInstalledCode(UPD.bundled, info), files: applied, auto: !!automatic };
  updProgHide();
  updProgShow();
  try { window.Android.updateContent(updContentSite(), JSON.stringify(spec)); }
  catch (e) { window.__updDone(false, 0, String(e), 0, cmp.bytes); }
  return 'content';
}
/* ===== إلغاء آخر تحديث =====
   النسخة السابقة محفوظة على السيرفر في history/ (ملفات الكود بس)، والرجوع بينزّل الفرق
   الصغير ده ويطبّقه محليًا — مفيش APK ولا تنزيل كبير. */
/* النسخة السابقة محفوظة على السيرفر في history/r17/ — الرجوع بينزّل الفرق الصغير ده بس */
var UPD_PREV = {"version":"14.157-286-r18","base":"https://mahmoudnagy486.github.io/apps/sidna/web","files":{"app.js":{"size":483578,"sha256":"ebfc1d90f7fb2974be05b8d34d9206ec2d6f666e091224c9f3467f4ef8fe1044"},"style.css":{"size":101607,"sha256":"90d6e1178e83c70685baff41caf3d947e9d2d9932c9d55cc452a8377104f0cc3"}}};
function updHoldGet() { try { return localStorage.getItem('upd_hold') || ''; } catch (e) { return ''; } }
function updHoldSet(v) { try { if (v) localStorage.setItem('upd_hold', v); else localStorage.removeItem('upd_hold'); } catch (e) { } }
function updRollbackTarget(cb) {
  var info = updInfoRead(), cur = info ? String(info.content || '') : '';
  if (!UPD_PREV || !UPD_PREV.version || UPD_PREV.version === cur) { cb(null); return; }
  cb(UPD_PREV);
}
function updRollback() {
  var note = document.getElementById('updNote');
  if (!(window.Android && window.Android.updateContent)) { if (note) note.textContent = 'الرجوع يعمل داخل تطبيق أندرويد فقط.'; return; }
  if (UPD.patch) { if (note) note.textContent = 'فيه تحديث شغّال دلوقتي.'; return; }
  if (note) note.textContent = 'بيدوّر على النسخة السابقة…';
  updRollbackTarget(function (t) {
    if (!t) { if (note) note.textContent = 'مفيش نسخة سابقة محفوظة.'; return; }
    var spec = { version: t.version, files: {} };
    Object.keys(t.files).forEach(function (k) {
      spec.files[k] = { size: t.files[k].size || 0, sha256: t.files[k].sha256 || '' };
    });
    UPD.patch = { site: { content: { version: t.version } }, version: t.version, code: 0, files: spec.files, auto: false, rollback: true };
    updProgHide(); updProgShow();
    try { window.Android.updateContent(t.base, JSON.stringify(spec)); }
    catch (e) { if (note) note.textContent = 'تعذّر بدء الرجوع.'; }
  });
}
function updWhen(at) {
  try {
    var d = new Date(+at);
    var f = new Intl.DateTimeFormat('ar-EG', { year: 'numeric', month: 'long', day: 'numeric', hour: 'numeric', minute: 'numeric' });
    return arD(f.format(d));
  } catch (e) { return ''; }
}
/* لو التنزيل كبير: قايمة باللي نازل وحجمه، وزرار موافقة — مفيش تنزيل قبلها */
function updAskConfirm(site, cmp, keepPct, automatic) {
  var old = document.getElementById('updConfirm');
  if (old && old.parentNode) old.parentNode.removeChild(old);
  var items = cmp.changed.map(function (k) { return { k: k, s: (site.content.files[k] || {}).size || 0 }; })
    .sort(function (a, b) { return b.s - a.s; });
  var top = items.slice(0, 5), rest = items.length - top.length;
  var box = document.createElement('div');
  box.className = 'updovl'; box.id = 'updConfirm'; box.dir = 'rtl';
  box.innerHTML = '<div class="updcard" role="dialog" aria-modal="true">' +
    '<div class="updvt">التحديث كبير: ' + esc(updBytes(cmp.bytes)) + '</div>' +
    '<ul class="updnotes">' + top.map(function (o) {
      return '<li>' + esc(updFriendly(o.k)) + ' — ' + esc(updBytes(o.s)) + '</li>';
    }).join('') + (rest > 0 ? '<li>و' + ar(rest) + ' ملفات أصغر</li>' : '') + '</ul>' +
    '<div class="updsize">المجموع ' + esc(updBytes(cmp.bytes)) + ' من أصل ' + esc(updBytes(site.content.bytes || 0)) + '</div>' +
    '<div class="updacts"><button type="button" class="fontchip" id="updConfirmGo">نزّل التحديث</button>' +
    '<button type="button" class="fontchip ghost" id="updConfirmNo">مش دلوقتي</button></div></div>';
  document.body.appendChild(box);
  box.querySelector('#updConfirmNo').onclick = function () {
    if (box.parentNode) box.parentNode.removeChild(box);
    var note = document.getElementById('updNote');
    if (note) note.textContent = 'مفيش تنزيل. التطبيق زي ما هو.';
  };
  box.querySelector('#updConfirmGo').onclick = function () {
    if (box.parentNode) box.parentNode.removeChild(box);
    updStart(site, keepPct, automatic, true);
  };
}
function updContentDate(info) {
  if (!info || !info.content) return 'مفيش تحديث محتوى لسه';
  /* علامات اتجاه عشان رقم النسخة اللاتيني ما يتقلبش جوه النص العربي */
  var ver = '\u2066' + String(info.content) + '\u2069';   /* لاتيني زي ما هو: الأرقام العربية بتقلب الترتيب */
  var r = null;
  try { r = JSON.parse(localStorage.getItem('upd_applied_hashes') || 'null'); } catch (e) { r = null; }
  /* السجل بيتقارن بالنسخة بس: تحديث التطبيق نفسه ما بيمسحش تاريخ المحتوى */
  if (r && r.content === info.content && +r.at > 0) {
    return (r.kind === 'rollback' ? 'رجع للنسخة ' + ver : ver) + ' — ' + updWhen(r.at);
  }
  return ver + ' — التاريخ مش متسجّل على الجهاز';
}
function updReloadPage() { window.location.reload(); }
/* سطر صغير قبل القفل: التطبيق بيتقفل بعد تحديث المحتوى */
function updFarewell() { updFarewellText('تم التحديث، افتح التطبيق تاني'); }
function updFarewellText(txt) {
  try {
    var old = document.getElementById('updFarewell');
    if (old && old.parentNode) old.parentNode.removeChild(old);
    var d = document.createElement('div');
    d.id = 'updFarewell';
    d.setAttribute('dir', 'rtl');
    d.textContent = txt || 'تم التحديث، افتح التطبيق تاني';
    d.style.cssText = 'position:fixed;left:0;right:0;bottom:0;z-index:2147483000;background:#1f2937;color:#fff;'
      + 'font:600 15px/1.7 system-ui,-apple-system,sans-serif;text-align:center;padding:14px 16px;'
      + 'box-shadow:0 -2px 12px rgba(0,0,0,.25)';
    document.body.appendChild(d);
    updReserve();
  } catch (e) { }
}
function dictInstalled() {
  try { return !!(window.Android && window.Android.packHas && window.Android.packHas('packs/dict/fff.json.xz')); } catch (e) { return false; }
}
function dictSizeMb() {
  var M = window.DICTMAN;
  if (!M || !M.files) return '٥٫٢';
  var n = 0; Object.keys(M.files).forEach(function (k) { n += (M.files[k].size || 0); });
  return (Math.round(n / 104857.6) / 10).toFixed(1);
}
function dictInstalled() {
  try { return !!(window.Android && window.Android.packHas && window.Android.packHas('packs/dict/fff.json.xz')); } catch (e) { return false; }
}
function dictBytes() {
  var M = window.DICTMAN; if (!M || !M.files) return 0;
  var n = 0; Object.keys(M.files).forEach(function (k) { n += (M.files[k].size || 0); });
  return n;
}
function mb(n) { return ar((Math.round(n / 100000) / 10).toFixed(1)).replace('.', '\u066B'); }
/* مجموعات المحتوى: كل واحدة بسطرها وحجمها وحالتها */
function updGroups(site, info) {
  var F = (site && site.content && site.content.files) || {};
  var applied = updKnownContent(info);
  var bundled = (UPD.bundled && UPD.bundled.content && UPD.bundled.content.files) || {};
  if (!Object.keys(bundled).length && window.Android && window.Android.updateBundled) {
    try { var _b = JSON.parse(window.Android.updateBundled()); bundled = (_b && _b.content && _b.content.files) || {}; } catch (e) { }
  }
  var G = [
    { id: 'dict', name: 'المعجم', pre: ['packs/dict/'] },
    { id: 'books', name: 'الأحاديث', pre: ['data/books/', 'data/babs/', 'data/bid.js', 'data/meta.js', 'data/tree.js'] },
    { id: 'sharh', name: 'الشروحات', pre: ['data/sharh/'] },
    { id: 'tafsir', name: 'التفسير', pre: ['packs/tafsir/', 'data/tafsir', 'data/ayah_text.js', 'data/tashkeel-tafsir.js'] },
    { id: 'rest', name: 'الواجهة والبيانات', pre: [''], full: true }
  ];
  var used = {};
  G.forEach(function (g) {
    g.size = 0; g.total = 0; g.missing = 0;
    Object.keys(F).forEach(function (k) {
      if (used[k]) return;
      var hit = g.pre.some(function (p2) { return p2 === '' || k.indexOf(p2) === 0; });
      if (!hit) return;
      used[k] = 1;
      var sz = F[k].size || 0;
      g.total += sz;
      var have = applied[k] || (bundled[k] && bundled[k].sha256);
      if (have !== (F[k].sha256 || F[k].sha)) { g.size += sz; g.missing++; }
    });
  });
  return G;
}
function updateView() {
  setTitle('تحديث المحتوى'); setBack(true);
  var info = updInfoRead(), cur = info ? info.versionName : '—';
  var dHas = dictInstalled();
  var G = updGroups(UPD.site, info);
  var html = '<h2 class="sect">تحديثات المحتوى</h2>';
  var anyContent = false;
  html += '<div class="rows">';
  G.filter(function (g) { return !g.full; }).forEach(function (g) {
    var label = g.id === 'dict'
      ? (dHas ? 'منزّل · شغّال من غير نت' : mb(dictBytes()) + ' ميجا · ' + ar(66) + ' حزمة معجم')
      : (g.size ? mb(g.size) + ' ميجا · ' + ar(g.missing) + ' ملف جديد' : 'محدّث');
    if (g.size || (g.id === 'dict' && !dHas)) anyContent = true;
    html += '<div class="row"><span class="lvmain"><span class="lvt">' + esc(g.name) + '</span>' +
      '<span class="lvs">' + esc(label) + '</span></span></div>';
    if (g.id === 'dict' && !dHas) html += '<div class="fontchips" style="margin:-6px 12px 10px"><button class="fontchip" type="button" id="dictGet2">نزّل المعجم</button></div>';
    else if (g.id !== 'dict' && g.size) html += '<div class="fontchips" style="margin:-6px 12px 10px"><button class="fontchip" type="button" id="updCheck">تحديث</button></div>';
  });
  html += '</div>';
  if (!anyContent) html += '<div class="emptyline">كله محدّث.</div>';
  html += '<div class="note" id="updNote" role="status">' + (UPD.patch ? 'تنزيل شغّال دلوقتي.' : (window.Android ? '' : 'الفحص والتنزيل يعملان داخل تطبيق أندرويد فقط.')) + '</div>';
  /* ===== تحديث كامل: نسخة التطبيق بس ===== */
  var appNew = !!(info && UPD.site && +UPD.site.versionCode > +info.versionCode);
  html += '<h2 class="sect">تحديث كامل</h2><div class="rows">';
  var restG = null; G.forEach(function (g) { if (g.full) restG = g; });
  if (restG && restG.size) {
    html += '<div class="row"><span class="lvmain"><span class="lvt">الواجهة والبيانات</span>' +
      '<span class="lvs">' + mb(restG.size) + ' ميجا · ' + ar(restG.missing) + ' ملف جديد</span></span></div>' +
      '<div class="fontchips" style="margin:-6px 12px 10px"><button class="fontchip" type="button" id="updCheck2">تحديث</button></div>';
  }
  html += '<div class="row"><span class="lvmain"><span class="lvt">نسخة التطبيق</span>' +
    '<span class="lvs">' + esc(updVersionLabel(cur)) + (appNew ? ' · فيه نسخة أحدث' : ' · إنت على آخر إصدار') +
    (UPD.site && UPD.site.apk && +UPD.site.apk.size > 0 ? ' · ' + mb(+UPD.site.apk.size) + ' ميجا' : '') + '</span></span>' +
    (appNew ? '<button class="fontchip" type="button" id="appDl">تحميل</button>' : '') + '</div>';
  if (appNew) {
    var notes = (UPD.site && UPD.site.notes) || [];
    html += '<div class="row"><span class="lvmain"><span class="lvt">إيه اللي اتغير</span>';
    if (notes.length) notes.slice(0, 5).forEach(function (n) { html += '<span class="lvs">· ' + esc(String(n)) + '</span>'; });
    else html += '<span class="lvs">نسخة أحدث من التطبيق</span>';
    html += '</span></div>';
  }
  html += '</div>';
  html += '<div class="rows" style="margin-top:14px"><button class="row" type="button" id="updRollback">' +
    '<span class="lvmain"><span class="lvt">إلغاء آخر تحديث</span><span class="lvs">يرجّع النسخة اللي قبل آخر تحديث — من غير تنزيل كبير</span></span></button></div>';
  view.innerHTML = html;
  if (!window.DICTMAN) { try { loadJS('data/dictman.js').then(function () { window.DICTMAN_LOADED = 1; updateView(); }); } catch (e) { } }
  var g2 = document.getElementById('dictGet2');
  if (g2) g2.onclick = function () { dictDownloadStart(); };
  var ad = document.getElementById('appDl');
  if (ad) ad.onclick = function () { shellStart(); };
  var rb = document.getElementById('updRollback');
  if (rb) rb.onclick = function () { updRollback(); };
  var btn2 = document.getElementById('updCheck2');
  if (btn2) btn2.onclick = function () { var b1 = document.getElementById('updCheck'); if (b1) b1.click(); };
  var btn = document.getElementById('updCheck');
  if (btn) btn.onclick = function () {
    var note = document.getElementById('updNote');
    if (!(window.Android && window.Android.updateCheck)) { note.textContent = 'الفحص يعمل داخل تطبيق أندرويد فقط.'; return; }
    if (UPD.patch) { note.textContent = 'تنزيل شغّال دلوقتي.'; return; }
    if (UPD.state === 'manual') return;
    UPD.state = 'manual';
    note.textContent = 'جارٍ الفحص…';
    if (UPD.auto) { UPD.auto = false; return; }
    try { window.Android.updateCheck(updContentSite() + '/version.json'); }
    catch (e) { window.__updInfo(null, 'تعذّر بدء الفحص'); }
  };
}
window.__updInfo = function (body, err) {
  var incoming = null;
  try { if (body) incoming = JSON.parse(body); } catch (e) { }
  if ((UPD.auto || UPD.state === 'manual') && (!incoming || !incoming.content || !incoming.content.files || err) && updTryMirror()) {
    try { window.Android.updateCheck(updContentSite() + '/version.json'); return; } catch (e) { err = String(e); }
  }

  /* رقم نسخة السيرفر بييجي مع نفس الرد، فبنحفظه وبنحدّث شريط «نسخة جديدة» */
  try {
    if (body) {
      var vm0 = JSON.parse(body);
      var vc0 = vm0 ? (+vm0.versionCode || 0) : 0;
      if (vc0 > 0) { localStorage.setItem('app_site_vc', String(vc0)); setTimeout(appUpdSync, 0); }
    }
  } catch (e0) { }
  /* فشل الفحص التلقائي لا يقاطع القراءة؛ فشل التنزيل يظهر في شريط التقدّم. */
  if (UPD.auto) {
    UPD.auto = false;
    if (err || !body) { updSetAvail(''); return; }
    var autoSite = null;
    try { autoSite = JSON.parse(body); } catch (e) { return; }
    if (!autoSite || !autoSite.content || !autoSite.content.files) return;
    updLoadBundled().then(function (b) {
      UPD.bundled = b || UPD.bundled;
      UPD.info = updInfoRead();
      if (!UPD.bundled || !UPD.bundled.content || !UPD.bundled.content.files) return;
      if (updHoldGet() && autoSite.content && autoSite.content.version === updHoldGet()) { updSetAvail(''); return; }
      var cmpA = updCompare(autoSite, UPD.bundled);
      if (cmpA.changed.length) {
        UPD.site = autoSite;
        var what = (autoSite.notes || []).filter(function (x) { return typeof x === 'string' && x.trim(); })[0] || '';
        updSetAvail(autoSite.versionName || '', autoSite, { what: what, bytes: cmpA.bytes, n: cmpA.changed.length });
      } else updSetAvail('');
    });
    return;
  }
  var note = document.getElementById('updNote');
  if (UPD.state !== 'manual') return;
  var finish = function (msg) { UPD.state = 'idle'; if (note && note.isConnected) note.textContent = msg; };
  if (err || !body) { finish('ماعرفتش أفحص التحديث. اتأكد من النت وجرب تاني.'); return; }
  var site;
  try { site = JSON.parse(body); } catch (e) { finish('رد السيرفر مش مفهوم. جرب تاني.'); return; }
  if (!site || !site.content || !site.content.files || !Object.keys(site.content.files).length) {
    finish('رد السيرفر ناقص. جرب تاني.'); return;
  }
  UPD.site = site;
  updLoadBundled().then(function (bundled) {
    if (!bundled || !bundled.content || !bundled.content.files || !Object.keys(bundled.content.files).length) {
      finish('تعذّر التحقق من ملفات النسخة الحالية. جرب تاني.'); return;
    }
    var cmp = updCompare(site, bundled);
    if (!cmp.changed.length) { finish('المحتوى عندك مطابق لآخر تحديث على السيرفر.'); return; }
    finish('فيه تحديث متاح');
    updSetAvail(site.versionName || '', site);
  }, function () { finish('ماعرفتش أقارن الملفات. جرب تاني.'); });
};
window.__updDone = function (ok, bytes, err, got, tot) {
  var result = UPD.patch;
  UPD.patch = null;
  if (!result) return;
  if (!ok && updTryMirror()) {
    setTimeout(function () { updStart(result.site, true, result.auto); }, 0);
    return;
  }
  var note = document.getElementById('updNote');
  if (!ok && String(err || '').indexOf('CANCELLED') >= 0) {
    /* إلغاء من المستخدم: الملفات المؤقتة اتشالت والنسخة الشغّالة ما اتلمستش */
    updProgHide();
    if (note) note.textContent = 'اتوقف التنزيل. التطبيق زي ما هو.';
    updFarewellText('اتوقف التنزيل. التطبيق زي ما هو.');
    return;
  }
  if (ok) {
    /* تحديث تلقائي نزل فعلًا: نعلّم عشان الشاشة تقول له إن التطبيق حدّث نفسه بعد ما يفتح */
    try { localStorage.setItem('upd_applied_hashes', JSON.stringify({ content: result.version, code: result.code, files: result.files, at: Date.now(), kind: result.rollback ? 'rollback' : 'update' })); } catch (e) { }
    try {
      var svc = result.site && (+result.site.versionCode || 0);
      if (svc > 0) localStorage.setItem('app_site_vc', String(svc));
    } catch (e) { }
    if (result.version) {
      try {
        localStorage.setItem('upd_pending_screen', JSON.stringify({
          version: result.version, notes: result.site.notes || [], bytes: bytes || 0
        }));
      } catch (e) { }
    }
    try { if (result.site && result.site.content && result.site.content.files) localStorage.setItem('upd_manifest', JSON.stringify(result.site.content.files)); } catch (e) { }
    updProgHide();
    updSetAvail('');
    var date = document.getElementById('updContentDate');
    if (date) date.textContent = updContentDate(updInfoRead());
    if (result.rollback) {
      updHoldSet(String(result.version || ''));
      if (note) note.textContent = 'رجع للنسخة ' + updVersionLabel(result.version || '');
      updFarewellText('تم الرجوع للنسخة السابقة، افتح التطبيق تاني');
      return;
    }
    if (note) note.textContent = 'تم التحديث، افتح التطبيق تاني';
    /* السطر يبان على الشاشة اللي المستخدم واقف عليها، مش بس جوه شاشة التحديث.
       مفيش قفل ولا إعادة تحميل من نفسنا: هو اللي يقفل التطبيق ويفتحه. */
    updFarewell();
    return;
  }
  /* مفيش حاجة اتغيرت: الملفات النازلة محفوظة، فالزرار بيكمّل من مكانه */
  var msg = 'تحديث محتوى' + ' وقف';
  if (got > 0 && tot > 0) msg = 'تحديث محتوى' + ' وقف عند ' + updBytes(got) + ' من ' + updBytes(tot);
  else if (got > 0) msg = 'تحديث محتوى' + ' وقف عند ' + updBytes(got);
  if (err) msg += ' — ' + err;
  if (note) note.textContent = 'التنزيل ما كمّلش. اتأكد من النت وجرّب تاني.';
  updFailBox(msg, function () { if (note) note.textContent = ''; updStart(result.site, true, result.auto); }, got, tot);
};
/* ===== فحص التحديث التلقائي =====
   بيشتغل من غير ضغط: عند الفتح، وعند الرجوع للتطبيق، ولما الشبكة ترجع.
   فشل صامت تمامًا (مفيش نت، ٤٠٤، رد مكسور، مهلة): الزرار بيفضل زي ما هو.
   وبحد أدنى خمس دقايق بين فحص وفحص عشان مفيش ضرب للسيرفر ولا سحب للبطارية. */
var UPD_MIN_GAP = 5 * 60 * 1000;
function updInfoRead() {
  try { if (window.Android && window.Android.updateInfo) return JSON.parse(window.Android.updateInfo()); } catch (e) { }
  return null;
}
function updLastAt() { return parseInt(localStorage.getItem('upd_last') || '0', 10) || 0; }
function updSetAvail(v, site, info) {
  try {
    if (v) {
      localStorage.setItem('upd_avail', v); localStorage.setItem('upd_kind', 'content');
      if (site) localStorage.setItem('upd_site', JSON.stringify(site));
      if (info) localStorage.setItem('upd_what', JSON.stringify(info));
    } else {
      localStorage.removeItem('upd_avail'); localStorage.removeItem('upd_kind');
      localStorage.removeItem('upd_site'); localStorage.removeItem('upd_what');
    }
  } catch (e) { }
  updPaintBadge();
}
function updPaintBadge() {
  var v = '';
  try { if (localStorage.getItem('upd_kind') === 'content') v = localStorage.getItem('upd_avail') || ''; } catch (e) { }
  var dot = document.getElementById('updDot'), line = document.getElementById('updLine');
  if (dot) dot.hidden = !v;
  if (line) line.textContent = v ? 'فيه تحديث متاح' : '';
  updBar();
}
/* سطر «فيه تحديث متاح» + زرار «تحديث» على الشاشة اللي المستخدم واقف عليها.
   مفيش أي تنزيل غير لما يدوس الزرار بنفسه. */
/* سطر صغير جدًا تحت، بدل شاشة فاضية فيها «جارٍ التحميل» */
function miniLine(txt, again) {
  return '<div class="rows"><div class="miniline" id="miniLine">' + esc(txt) + '</div></div>';
}
function miniShow(txt, again) {
  var host = view.querySelector('.miniline');
  if (!host) {
    var box = document.createElement('div');
    box.className = 'rows';
    box.innerHTML = '<div class="miniline" id="miniLine"></div>';
    view.appendChild(box);
    host = view.querySelector('.miniline');
  }
  if (!host) return;
  host.textContent = txt;
  host.onclick = again || null;
  host.style.cursor = again ? 'pointer' : 'default';
}
function miniHide() {
  var host = view.querySelector('.miniline');
  if (host && host.parentNode && host.parentNode.parentNode) host.parentNode.parentNode.removeChild(host.parentNode);
}
function updBarHide() {
  var b = document.getElementById('updBar');
  if (b && b.parentNode) b.parentNode.removeChild(b);
  updReserve();
}
/* الشريط الثابت بيحجز مساحته تحت المحتوى، فمفيش سطر مغطّى */
function updReserve() {
  try {
    var h = 0;
    ['updBar', 'updProgBox', 'updFarewell'].forEach(function (id) {
      var e = document.getElementById(id);
      if (e && e.getBoundingClientRect) h = Math.max(h, e.getBoundingClientRect().height + 26);
    });
    if (h > 0) { document.body.style.setProperty('--updspace', h + 'px'); document.body.classList.add('updspace'); }
    else { document.body.classList.remove('updspace'); document.body.style.removeProperty('--updspace'); }
    /* المحتوى نفسه (main#view) هو اللي بيتحرّك: مساحة محجوزة في آخره، فمفيش سطر مغطّى */
    var v = document.getElementById('view');
    if (v) { if (h > 0) v.style.paddingBottom = h + 'px'; else v.style.removeProperty('padding-bottom'); }
  } catch (e) { }
}
function updBarReset() {
  var btn = document.getElementById('updBarBtn');
  if (btn) { btn.disabled = false; btn.textContent = 'تحديث'; }
}
function updBar() {
  var v = '';
  try { if (localStorage.getItem('upd_kind') === 'content') v = localStorage.getItem('upd_avail') || ''; } catch (e) { }
  if (!v || document.getElementById('updProgBox')) { updBarHide(); return; }
  if (document.getElementById('updBar')) return;
  var bar = document.createElement('div');
  bar.id = 'updBar'; bar.className = 'updprog'; bar.setAttribute('dir', 'rtl');
  var what = '';
  try { what = JSON.parse(localStorage.getItem('upd_what') || 'null') || {}; } catch (e) { what = {}; }
  var desc = what.what ? esc(what.what) : 'ملفات المحتوى الجديدة';
  var sizeTxt = what.bytes ? (' · ' + updBytes(what.bytes)) : '';
  bar.innerHTML = '<div class="updprogt"><span class="updwhat"><b>فيه تحديث متاح</b>' +
    '<i>' + desc + sizeTxt + '</i></span>' +
    '<button type="button" class="fontchip" id="updBarBtn">تحديث</button></div>';
  /* فوق القايمة جوه التخطيط: بياخد مساحته ومش بيغطي أي نص */
  var vw = document.getElementById('view');
  if (vw && vw.parentNode) vw.parentNode.insertBefore(bar, vw); else document.body.appendChild(bar);
  var b = document.getElementById('updBarBtn');
  if (b) b.onclick = updBarTap;
  updReserve();
}
function updBarTap() {
  var btn = document.getElementById('updBarBtn'), site = null;
  try { site = JSON.parse(localStorage.getItem('upd_site') || 'null'); } catch (e) { }
  if (!(window.Android && window.Android.updateContent)) { updBarReset(); return; }
  if (!site || !site.content) { if (btn) btn.textContent = 'بيفحص…'; updAutoCheck('manual', true); return; }
  if (btn) { btn.disabled = true; btn.textContent = 'بيبدأ…'; }
  updLoadBundled().then(function (bd) {
    UPD.bundled = bd || UPD.bundled;
    UPD.info = updInfoRead();
    UPD.site = site;
    if (!updStart(site, false)) { updBarReset(); }
  }, function () { updBarReset(); });
}
function updAutoCheck(why, force) {
  if (!(window.Android && window.Android.updateCheck)) return;   /* المتصفح: مفيش فحص */
  if (UPD.state === 'manual' || UPD.auto || UPD.patch) return;
  /* الفحص خفيف: بيقرا ملف البيان بس، ومفيش أي تنزيل من غير ما المستخدم يدوس «تحديث» */
  var now = Date.now();
  /* كل مرة يتفتح التطبيق: فحص من غير انتظار. الباقي (الرجوع للتطبيق والشبكة) بفاصل زمني. */
  if (!force && why !== 'open' && now - updLastAt() < UPD_MIN_GAP) return;
  try { localStorage.setItem('upd_last', String(now)); } catch (e) { }
  UPD.auto = true;
  try { window.Android.updateCheck(updContentSite() + '/version.json'); }
  catch (e) { UPD.auto = false; }
}
/* تأكيد التطبيق من الجسر أولاً: التنزيل وحده مش سبب كفاية لعرض الشاشة. */
function updSelfNotice() {
  if (document.getElementById('updAppliedScreen')) return;
  var info = updInfoRead(), cur = info && String(info.content || ''), rec;
  if (!cur) return;
  try {
    rec = JSON.parse(localStorage.getItem('upd_pending_screen') || 'null');
    if (!rec && localStorage.getItem('upd_pending_auto') === cur) {
      rec = { version: cur, notes: JSON.parse(localStorage.getItem('upd_pending_notes') || '[]'),
              bytes: +localStorage.getItem('upd_pending_bytes') || 0 };
    }
    if (!rec || rec.version !== cur) return;
    var seenKey = 'upd_screen_seen:' + cur;
    if (localStorage.getItem(seenKey) || localStorage.getItem('upd_content_seen') === cur) return;
    localStorage.setItem(seenKey, '1');
    localStorage.removeItem('upd_pending_screen');
    localStorage.removeItem('upd_pending_auto');
    localStorage.removeItem('upd_pending_notes');
    localStorage.removeItem('upd_pending_bytes');
  } catch (e) { return; }
  var notes = Array.isArray(rec.notes) ? rec.notes : (typeof rec.notes === 'string' ? rec.notes.split('\n') : []);
  notes = notes.filter(function (x) { return typeof x === 'string' && x.trim(); });
  var before = document.activeElement;
  var box = document.createElement('div');
  box.className = 'updovl';
  box.id = 'updAppliedScreen';
  box.dir = 'rtl';
  box.innerHTML = '<div class="updcard" role="dialog" aria-modal="true" aria-labelledby="updAppliedTitle">' +
    '<div class="updvt" id="updAppliedTitle">تم التحديث</div>' +
    (notes.length ? '<ul class="updnotes">' + notes.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
    (rec.bytes > 0 ? '<div class="updsize">حجم التحديث ' + esc(updBytes(rec.bytes)) + '</div>' : '') +
    '<div class="updacts"><button type="button" class="fontchip" id="updAppliedClose">تم</button></div></div>';
  document.body.appendChild(box);
  var done = box.querySelector('#updAppliedClose');
  var close = function () {
    if (box.parentNode) box.parentNode.removeChild(box);
    if (before && before.focus) before.focus();
  };
  done.onclick = close;
  box.onkeydown = function (e) {
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    if (e.key === 'Tab') { e.preventDefault(); done.focus(); }
  };
  try { done.focus({ preventScroll: true }); } catch (e) { done.focus(); }
}
window.__updWake = function (why) { updAutoCheck(why, false); try { shellCheck(why === 'open'); } catch (e) { } };
window.__updNetBack = function () { try { localStorage.setItem('upd_last', '0'); } catch (e) { } updAutoCheck('net', true); try { shellCheck(true); } catch (e) { } };
if (!window.__updHooked) {
  window.__updHooked = 1;
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) updAutoCheck('resume', false);
  });
  window.addEventListener('online', function () { window.__updNetBack(); });
  window.addEventListener('offline', function () { try { localStorage.setItem('upd_last', '0'); } catch (e) { } });
}
/* ================= حصن المسلم =================
   The section exists and opens; its content is not in this build yet, and it
   says so rather than showing anything we wrote. */

/* ================= حصن المسلم: prayer times ================= */
var CITIES = [
  ['القاهرة', 30.0444, 31.2357], ['الإسكندرية', 31.2001, 29.9187], ['المنصورة', 31.0409, 31.3785],
  ['أسيوط', 27.1809, 31.1837], ['أسوان', 24.0889, 32.8998], ['مكة المكرمة', 21.4225, 39.8262],
  ['المدينة المنورة', 24.4672, 39.6111], ['الرياض', 24.7136, 46.6753], ['جدة', 21.4858, 39.1925]
];
var PRAYERS = [['fajr', 'الفجر'], ['dhuhr', 'الظهر'], ['asr', 'العصر'], ['maghrib', 'المغرب'], ['isha', 'العشاء']];
function ptState() {
  var d = {};
  try { d = JSON.parse(localStorage.getItem('pt') || '{}'); } catch (e) { d = {}; }
  if (!d.city) d.city = CITIES[0][0];
  if (!d.method) d.method = 'egypt';
  if (!d.on) d.on = {};
  if (!d.pre) d.pre = {};
  if (!d.preMin) d.preMin = {};
  /* الإعداد القديم كان رقمًا واحدًا للتنبيه قبل الصلاة، ومدة واحدة للإقامة */
  if (typeof d.remind === 'number' && !d._mig) {
    PRAYERS.forEach(function (pr) {
      d.pre[pr[0]] = d.remind > 0 ? 1 : 0;
      d.preMin[pr[0]] = d.remind > 0 ? d.remind : 15;
    });
    d._mig = 1;
  }
  PRAYERS.forEach(function (pr) {
    var p = pr[0];
    if (d.on[p] === undefined) d.on[p] = 1;
    if (d.pre[p] === undefined) d.pre[p] = 1;
    if (d.preMin[p] === undefined) d.preMin[p] = 15;
  });
  if (d.sound === undefined) d.sound = true;
  if (d.notify === undefined) d.notify = false;
  if (d.silent === undefined) d.silent = 1;
  /* إشعار أذكار ما بعد الصلاة: مفتاح واحد، شغال افتراضيًا */
  if (d.post === undefined) d.post = 1;
  return d;
}
function ptPreview() {
  try { if (window.Android && window.Android.previewReminderTone) window.Android.previewReminderTone('pre'); }
  catch (e) { }
}
function ptSay(t) { var n = document.getElementById('ptNote'); if (n) n.textContent = t; }
function ptSave(d) { localStorage.setItem('pt', JSON.stringify(d)); }
/* الدقائق بأرقام عربية وبصيغة صحيحة: ٥ دقائق / ١٥ دقيقة / دقيقتين */
function arMin(n) {
  n = +n || 0;
  if (n === 0) return 'مع الأذان';
  if (n === 1) return 'دقيقة واحدة';
  if (n === 2) return 'دقيقتين';
  if (n >= 3 && n <= 10) return ar(n) + ' دقائق';
  return ar(n) + ' دقيقة';
}
/* the offset the maths uses: his own pick when he set one, otherwise the phone's.
   His phone does not update its clock by itself, so the pick has to exist. */
function ptTz(d) {
  if (d && typeof d.tz === 'number' && isFinite(d.tz)) return d.tz;
  return -new Date().getTimezoneOffset() / 60;
}
function ptTzLabel(v) {
  var sign = v < 0 ? '-' : '+', a = Math.abs(v);
  var h = Math.floor(a), m = Math.round((a - h) * 60);
  return 'GMT' + sign + ar(h) + (m ? ':' + ar(m < 10 ? '0' + m : m) : '');
}
/* «GMT+2» is a latin run inside Arabic: without an explicit direction the plus and the
   digits come out mirrored, which reads as a different offset */
function ptTzHtml(v) { return '<span dir="ltr">' + ptTzLabel(v) + '</span>'; }
function ptCoords(d) {
  var c = CITIES.filter(function (x) { return x[0] === d.city; })[0] || CITIES[0];
  return { name: c[0], lat: c[1], lng: c[2] };
}
function ptToday(d) {
  var c = ptCoords(d), now = new Date();
  return window.PRAY.timesFor(now.getFullYear(), now.getMonth() + 1, now.getDate(), c.lat, c.lng, ptTz(d), d.method);
}
/* display only: 12-hour with the Arabic marker. The prayer maths stays as it is. */
function hm12(h) {
  if (h === null || h === undefined) return '';
  var mins = Math.round((((h % 24) + 24) % 24) * 60);
  var hh = Math.floor(mins / 60), mm = mins % 60;
  var h12 = hh % 12; if (!h12) h12 = 12;
  return ar(h12) + ':' + (mm < 10 ? '٠' + ar(mm) : ar(mm)) + '\u00A0' + (hh < 12 ? 'ص' : 'م');
}
function ptMinutes(h) { if (h === null || h === undefined) return null; var m = Math.round((((h % 24) + 24) % 24) * 60); return m; }
function ptNext(d, now) {
  now = now || new Date();
  var y = now.getFullYear(), month = now.getMonth(), day = now.getDate();
  var c = ptCoords(d), tz = ptTz(d), nowMs = now.getTime();
  function nextOn(offset) {
    var date = new Date(y, month, day + offset);
    var times = ptTimesFor(date, c, tz, d.method), best = null;
    PRAYERS.forEach(function (p) {
      if (offset && p[0] !== 'fajr') return;
      var m = ptMinutes(times[p[0]]);
      if (m === null || !isFinite(m)) return;
      var at = new Date(date.getFullYear(), date.getMonth(), date.getDate(), 0, m).getTime();
      if (at <= nowMs || (best && best.when <= at)) return;
      best = { key: p[0], name: p[1], at: m, when: at, left: Math.ceil((at - nowMs) / 1000), tomorrow: !!offset };
    });
    return best;
  }
  return nextOn(0) || nextOn(1) || { key: '', name: '', at: null, left: 0 };
}
/* الجافا بتنادي الدالة دي لما جدولة تنبيهات الصلاة تفشل. من غيرها الفشل
   كان بيضيع في صمت: الشاشة بتقول كل حاجة تمام والمنبهات مش متسجّلة أصلًا. */
window.__schedErr = function (m) {
  try { localStorage.setItem('schedErr', JSON.stringify({ m: String(m || ''), at: Date.now() })); } catch (e) { }
};
/* الخطأ بيفضل معروض لحد أول محاولة جدولة جديدة، وبتتمسح قبل النداء */
function schedErrRow() {
  try {
    var x = JSON.parse(localStorage.getItem('schedErr') || 'null');
    if (!x || !x.m) return null;
    if (Date.now() - (x.at || 0) > 7 * 86400000) return null;
    return ['sched', 'آخر محاولة لجدولة تنبيهات الصلاة فشلت، فممكن تنبيهات توصل ناقصة: ' + x.m];
  } catch (e) { return null; }
}
function ptStatus() {
  var out = [];
  if (!window.Android || !window.Android.prayerState) { out.push(['android', 'التنبيهات تعمل في تطبيق أندرويد فقط.']); return out; }
  var st = String(window.Android.prayerState() || '');
  var m = {}; st.split('|').forEach(function (kv) { var a = kv.split('='); m[a[0]] = a[1]; });
  if (m.notifications === '0') out.push(['perm', 'الإشعارات مغلقة لهذا التطبيق، فلن يصلك تنبيه. افتح الإعدادات وأذن بها.']);
  if (m.exact === '0') out.push(['exact', 'التنبيهات غير مضبوطة بدقة، فقد تتأخر بضع دقائق. اضغط لطلب الإذن.']);
  if (m.battery === '0') out.push(['batt', 'قد يوقف نظام الهاتف التنبيهات لتوفير الطاقة. اضغط لاستثناء التطبيق.']);
  var se = schedErrRow();
  if (se) out.push(se);
  return out;
}
/* ================= إشعار صلاة الضحى =================
   هو بيكتب وقت واحد بس، والتطبيق بيتحقق منه على مواقيت اليوم نفسه:
   الضحى من بعد الشروق بعشرين دقيقة لحد قبل الظهر بعشر دقايق.
   والمخزَّن مش الساعة، لا الفرق عن الشروق — فالموعد بيتحرك مع المواقيت كل يوم. */
var DUHA_LEAD = 20, DUHA_TAIL = 10;
function duhaState() {
  var d = {};
  try { d = JSON.parse(localStorage.getItem('duha') || '{}'); } catch (e) { d = {}; }
  if (typeof d.off !== 'number') d.off = 60;         /* افتراضي: بعد الشروق بساعة */
  if (d.on === undefined) d.on = 0;
  return d;
}
function duhaSet(patch) {
  var d = duhaState();
  Object.keys(patch).forEach(function (k) { d[k] = patch[k]; });
  localStorage.setItem('duha', JSON.stringify(d));
  return d;
}
function duhaWindow(d) {
  var t = ptToday(d || ptState());
  if (!t || t.sunrise === undefined || t.dhuhr === undefined) return null;
  var su = ptMinutes(t.sunrise), dh = ptMinutes(t.dhuhr);
  if (su === null || dh === null) return null;
  return { from: su + DUHA_LEAD, to: dh - DUHA_TAIL, sunrise: su, dhuhr: dh };
}
function duhaHHMM(st) {
  var w = duhaWindow();
  var base = w ? w.sunrise : 360;
  var mins = base + (st.off || 0);
  mins = Math.max(0, Math.min(23 * 60 + 59, Math.round(mins)));
  return ('0' + Math.floor(mins / 60)).slice(-2) + ':' + ('0' + (mins % 60)).slice(-2);
}
function duhaWindowText() {
  var w = duhaWindow();
  if (!w) return 'مواقيت اليوم مش متاحة دلوقتي، فمش هقدر أقولك النافذة.';
  return 'الضحى النهاردة من ' + hm12(w.from / 60) + ' لـ' + hm12(w.to / 60) +
    ' — الشروق ' + hm12(w.sunrise / 60) + ' والظهر ' + hm12(w.dhuhr / 60) + '.';
}
/* بيرجّع {ok, msg} — الرفض بيقول السبب بالأرقام، والقبول بيقول جملة مطمّنة */
function duhaCheck(hhmm) {
  var w = duhaWindow();
  if (!w) return { ok: false, msg: 'مش لاقي مواقيت اليوم، فمش هينفع أتأكد من الوقت دلوقتي.' };
  var m = /^(\d{1,2}):(\d{2})$/.exec(String(hhmm || ''));
  if (!m) return { ok: false, msg: 'اكتب الوقت الأول.' };
  var mins = (+m[1]) * 60 + (+m[2]);
  if (mins < w.from) {
    return { ok: false, msg: 'مش هينفع: ' + hm12(mins / 60) + ' قبل الضحى. الشمس بتشرق ' +
      hm12(w.sunrise / 60) + '، والضحى بيبدأ بعدها بعشرين دقيقة (' + hm12(w.from / 60) + ').' };
  }
  if (mins > w.to) {
    return { ok: false, msg: 'مش هينفع: ' + hm12(mins / 60) + ' بعد الضحى. الظهر بيأذن ' +
      hm12(w.dhuhr / 60) + '، والضحى بتخلص قبله بعشر دقايق (' + hm12(w.to / 60) + ').' };
  }
  return { ok: true, msg: 'تمام — هنفكّرك كل يوم بعد الشروق بـ' + ar(mins - w.sunrise) + ' دقيقة (' +
    hm12(mins / 60) + ' النهاردة)، والموعد بيتحرك مع الشروق والظهر كل يوم لوحدُه.' };
}
/* الضغط على أي زرار في الإشعارات كان بينادي الجافا على طول: جدول ١٤ يومًا
   (مئات الإشعارات) بيتعمله serialize وparsing وإلغاء وجدولة على الـUI thread،
   فالزرار مابيلحقش يرسم حالته. بقى: الزرار بيتحرك في نفس اللحظة، والجدول
   بيتبعت بعد ١٥٠ مللي — وضغطات ورا بعض بتتبعت مرة واحدة. */
/* الشغل اللي مش بصري بيتأجّل لبعد ما المتصفح يرسم فعلاً: إطارين ورا بعض
   وبعدهم مهمة عادية. لو الصفحة مخفية والإطار مش بييجي، مؤقت احتياطي بيفتحها. */
function afterPaint(fn) {
  var done = false;
  function go() { if (done) return; done = true; setTimeout(fn, 0); }
  try { requestAnimationFrame(function () { requestAnimationFrame(go); }); } catch (e) { go(); }
  setTimeout(go, 150);
}
var PT_PUSH_TIMER = null, PT_PUSH_IDLE = 0, PT_PUSH_PENDING = null, PT_PUSH_LAST = '';
/* الجدولة مش من جوه الضغطة. الجافا بتستقبل الجدول كله (١٤ يومًا، مئات
   الإشعارات) والنداء عليها بيقف بالجافاسكربت لحد ما ترجع، فلو ندهناها والشاشة
   لسه ما رسمتش، الزرار بيتأخر في الظهور. بقت تتنفّذ في وقت فراغ بعد الرسم. */
function ptPushCancel() {
  if (PT_PUSH_TIMER) { clearTimeout(PT_PUSH_TIMER); PT_PUSH_TIMER = null; }
  if (PT_PUSH_IDLE) { try { cancelIdleCallback(PT_PUSH_IDLE); } catch (e) { } PT_PUSH_IDLE = 0; }
}
function ptPush(d) {
  PT_PUSH_PENDING = d || null;
  ptPushCancel();
  /* سقف التأجيل: الجدول لازم يوصل قبل ما المستخدم يقفل التطبيق */
  PT_PUSH_TIMER = setTimeout(ptPushFlush, 800);
  /* والأصل: بعد ما الشاشة ترسم، وفي وقت فراغ إن كان المتصفح بيدعمه */
  afterPaint(function () {
    if (PT_PUSH_IDLE || !PT_PUSH_TIMER) return;
    if (window.requestIdleCallback) {
      PT_PUSH_IDLE = window.requestIdleCallback(function () { PT_PUSH_IDLE = 0; ptPushFlush(); }, { timeout: 500 });
    } else {
      ptPushFlush();
    }
  });
}
function ptPushFlush() {
  ptPushCancel();
  /* الحالة تتقرأ وقت التنفيذ: مفيش parse على مسار الضغطة، وهي أحدث كده */
  var d = PT_PUSH_PENDING || ptState(); PT_PUSH_PENDING = null;
  if (!d) return;
  try { ptPushNow(d); } catch (e) { }
}
try {
  window.addEventListener('pagehide', ptPushFlush);
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') ptPushFlush(); });
} catch (e) { }

/* مواقيت اليوم الواحد ثابتة، والجدول بيتبني ١٤ مرة في كل ضغطة: بنحسبها مرة
   ونحتفظ بيها، فأي ضغطة تانية مش بتعيد الحساب خالص. */
var PT_TIMES_CACHE = {};
function ptTimesFor(day, c, tz, method) {
  var k = day.getFullYear() + '-' + (day.getMonth() + 1) + '-' + day.getDate() + '|' + c.lat + ',' + c.lng + '|' + tz + '|' + method;
  var v = PT_TIMES_CACHE[k];
  if (v) return v;
  v = window.PRAY.timesFor(day.getFullYear(), day.getMonth() + 1, day.getDate(), c.lat, c.lng, tz, method);
  if (Object.keys(PT_TIMES_CACHE).length > 90) PT_TIMES_CACHE = {};
  PT_TIMES_CACHE[k] = v;
  return v;
}
function ptPostMin(d) {
  var n = d && typeof d.postMin === 'number' ? d.postMin : 10;
  return (n >= 0 && n <= 120) ? n : 10;
}
/* ================= جدول أوقات الصلاة لسنة كاملة =================
   الطريقة القديمة: جدول ١٤ يومًا بيتحوّل في الجافا لمنبه لكل عنصر
   (٥ صلوات × ١٤ يومًا × ٢ = ١٤٠ منبه)، فالتنبيهات كانت بتقف لو التطبيق
   ماتفتحش ١٤ يوم. الطريقة الجديدة: بنبعت أوقات السنة كلها مرة واحدة
   (أرقام، ~٢٠ كيلو)، والجافا بتحتفظ بمنبهين بس — واحد للتنبيه قبل الصلاة
   وواحد لأذكار بعدها — وكل منبه لما يقوم بيقرأ الوقت اللي بعده من الجدول.
   فالجدول محفوظ على الجهاز وبيغطي سنة، ومفيش أي حاجة محتاجة تتجدد. */
var PT_TABLE_DAYS = 365;
var PT_TABLE_REBUILD = 7 * 86400000;   /* الجدول بيتبني تاني كل أسبوع يفتح فيه التطبيق */
function ptDayKey(dt) {
  var m = dt.getMonth() + 1, d = dt.getDate();
  return dt.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d);
}
function ptMinOf(t) {
  if (t === null || t === undefined || !isFinite(t)) return -1;
  return Math.round((((t % 24) + 24) % 24) * 60);
}
/* بصمة الإعدادات: لو اتغيرت (مكان/طريقة/مواعيد/صوت) الجدول بيتبني من جديد */
function ptTableSig(d) {
  var c = ptCoords(d), postOn = d.post !== 0 && d.post !== false;
  var on = PRAYERS.map(function (pr) { return d.on[pr[0]] ? 1 : 0; }).join('');
  var pre = PRAYERS.map(function (pr) {
    var p = pr[0], pOn = (d.pre && d.pre[p] !== undefined) ? (d.pre[p] ? 1 : 0) : 1;
    var pm = (d.preMin && d.preMin[p] !== undefined) ? d.preMin[p] : (typeof d.remind === 'number' ? d.remind : 15);
    return (d.notify && pOn && pm > 0) ? 1 : 0;
  }).join('');
  var pmins = PRAYERS.map(function (pr) {
    var p = pr[0];
    return (d.preMin && d.preMin[p] !== undefined) ? d.preMin[p] : (typeof d.remind === 'number' ? d.remind : 15);
  }).join(',');
  return [c.lat, c.lng, ptTz(d), d.method, on, pre, pmins, postOn ? 1 : 0, ptPostMin(d),
    d.sound === false ? 0 : 1, d.silent ? 1 : 0].join('|');
}
function ptYearTable(d) {
  var c = ptCoords(d), tz = ptTz(d), now = new Date(), days = [];
  var postOn = d.post !== 0 && d.post !== false;
  var cfg = { on: {}, pre: {}, preMin: {}, post: postOn ? 1 : 0, postMin: ptPostMin(d),
    sound: d.sound === false ? 0 : 1, silent: d.silent ? 1 : 0, chapter: '25' };
  PRAYERS.forEach(function (pr) {
    var p = pr[0];
    var pOn = (d.pre && d.pre[p] !== undefined) ? (d.pre[p] ? 1 : 0) : 1;
    var pm = (d.preMin && d.preMin[p] !== undefined) ? d.preMin[p] : (typeof d.remind === 'number' ? d.remind : 15);
    cfg.on[p] = d.on[p] ? 1 : 0;
    cfg.preMin[p] = pm;
    cfg.pre[p] = (d.notify && pOn && pm > 0) ? 1 : 0;
  });
  for (var k = 0; k < PT_TABLE_DAYS; k++) {
    var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
    var t = ptTimesFor(day, c, tz, d.method);
    days.push([ptDayKey(day), ptMinOf(t.fajr), ptMinOf(t.sunrise), ptMinOf(t.dhuhr),
      ptMinOf(t.asr), ptMinOf(t.maghrib), ptMinOf(t.isha)]);
  }
  return JSON.stringify({ v: 1, built: ptDayKey(now), tz: tz, cfg: cfg, days: days });
}
/* بيرجع true لو النسخة الجديدة موجودة واتعامل معاها، false معناها استعمل الطريقة القديمة */
function ptPushTable(d) {
  if (!window.Android || !window.Android.setPrayerTable) return false;
  var sig = ptTableSig(d), now = Date.now(), meta = null;
  try { meta = JSON.parse(localStorage.getItem('ptTableMeta') || 'null'); } catch (e) { meta = null; }
  if (meta && meta.sig === sig && (now - (meta.at || 0)) < PT_TABLE_REBUILD) return true;
  var js = '';
  try { js = ptYearTable(d); } catch (e) { return false; }
  if (!js) return false;
  try { localStorage.setItem('ptTableMeta', JSON.stringify({ sig: sig, at: now })); } catch (e) { }
  window.Android.setPrayerTable(js);
  return true;
}
function ptPushNow(d) {
  if (!window.Android || !window.Android.setPrayerSchedule) return;
  var postOn = d.post !== 0 && d.post !== false;
  /* أذكار بعد الصلاة مستقلة: لو التنبيه قبل الصلاة متوقف، الأذكار بتفضل مجدولة */
  if (!d.notify && !postOn) {
    if (PT_PUSH_LAST !== '[]' && window.Android.cancelPrayerSchedule) window.Android.cancelPrayerSchedule();
    PT_PUSH_LAST = '[]'; return 0;
  }
  /* النسخة الجديدة بتحتفظ بسلسلة منبهات صغيرة من جدول السنة */
  if (window.Android.setPrayerTable) {
    PT_PUSH_LAST = 'table';
    try { localStorage.removeItem('schedErr'); } catch (e) { }
    ptPushTable(d);
    return 0;
  }
  var c = ptCoords(d), now = new Date(), tz = ptTz(d), out = [];
  for (var k = 0; k < 14; k++) {                       // fourteen days ahead
    var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
    var t = ptTimesFor(day, c, tz, d.method);
    var key = day.getFullYear() + '-' + ('0' + (day.getMonth() + 1)).slice(-2) + '-' + ('0' + day.getDate()).slice(-2);
    PRAYERS.forEach(function (pr) {
      var p = pr[0];
      if (d.on[p] === 0 || d.on[p] === false) return;   /* الصلاة نفسها متوقفة */
      var preOn = (d.pre && d.pre[p] !== undefined) ? d.pre[p] : 1;
      var preMin = (d.preMin && d.preMin[p] !== undefined) ? d.preMin[p] : (typeof d.remind === 'number' ? d.remind : 15);
      var m = ptMinutes(t[p]);
      if (m === null) return;
      var at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, m, 0).getTime();
      if (at <= Date.now()) return;
      /* ١) «اقتربت صلاة …»: لكل صلاة تفعيلها ومدتها ومستواها */
      if (d.notify && preOn && preMin > 0) {
        var pre = at - preMin * 60000;
        if (pre > Date.now()) out.push({ id: 'r-' + p + '-' + key, at: pre, prayer_at: at, title: 'اقتربت صلاة ' + pr[1],
          body: 'بعد ' + arMin(preMin), sound: d.sound !== false, chapter: '25', prayer: p,
          file: 'pre-' + p, vibrate: 1, allowSilent: d.silent ? 1 : 0 });
      }
      /* ٢) «أذكار بعد الصلاة»: بعد الأذان بدقايق (١٠ افتراضيًا) عشان المستخدم يكون خلّص صلاته */
      if (postOn) {
        var postAt = at + ptPostMin(d) * 60000;
        if (postAt > Date.now()) out.push({ id: 'p-' + p + '-' + key, at: postAt, prayer_at: 0, title: 'أذكار بعد الصلاة',
          body: 'حان وقت أذكار ما بعد صلاة ' + pr[1], sound: d.sound !== false, chapter: '25', prayer: p,
          file: '', vibrate: 1, allowSilent: 1 });
      }
    });
  }
  if (!out.length) {
    if (PT_PUSH_LAST !== '[]') { PT_PUSH_LAST = '[]'; if (window.Android.cancelPrayerSchedule) window.Android.cancelPrayerSchedule(); }
    return 0;
  }
  var ptJs = JSON.stringify(out);
  /* نفس الجدول بالحرف: مفيش داعي نبعته للجافا تاني — الجافا هي اللي بتقف */
  if (ptJs === PT_PUSH_LAST) return out.length;
  PT_PUSH_LAST = ptJs;
  /* محاولة جديدة: الخطأ القديم يتمسح، ولو دي فشلت الجافا هتكتب واحد جديد */
  try { localStorage.removeItem('schedErr'); } catch (e) { }
  window.Android.setPrayerSchedule(ptJs);
  return out.length;
}
/* ================= تذكير الباب ================= */
/* the reminder belongs to the باب: five slots for the post-prayer باب,
   one for each half of الصباح والمساء, one for any other باب.
   There is no switch over the section. */
var ADH_REM_KEY = 'adh_rem';
var ADH_DELAYS = [0, 10, 15, 20, 30, 45, 60];

/* الصباح والمساء is one باب in the book. Its own notes mark the أذكار that
   belong to one half only ("إذا أصبحَ" / "إذا أمسى"); the rest are said in both.
   The two rows use the book's own words, not a new title. */
var ADH_SPLIT = true;   /* the book's evening wordings are not in the data yet:
                            until they land, الصباح والمساء stays the one باب it is in the book,
                            rather than a مساء chapter that says «أصبحنا» */
var ADH_HALVES = { '27m': { base: '27', title: 'أذكار الصباح', label: 'الصباح', when: 'm' },
                   '27e': { base: '27', title: 'أذكار المساء', label: 'المساء', when: 'e' } };
function adhHalfOf(it) {
  if (it && (it.half === 'e' || it.half === 'm')) return it.half;   /* نصف محدَّد في البيانات */
  var n = stripD(String(it.note || ''));
  if (n.indexOf('إذا أصبح') >= 0) return 'm';
  if (n.indexOf('إذا أمسى') >= 0) return 'e';
  return 'both';
}
function adhBaseChapter(id) {
  var base = ADH_HALVES[id] ? ADH_HALVES[id].base : String(id);
  return (((window.ADHKAR || {}).chapters) || []).filter(function (c) { return String(c.id) === base; })[0];
}
/* what a half shows for one ذكر: the text, and the footnote lines the book prints
   under it. Nothing is assembled: a footnote stays a footnote. */
/* the halves data arrives after the first frame, so the Quran/polish transforms are
   applied to whatever text is about to be drawn; every step is idempotent */
function adhFixText(t) {
  return adhPolishText(adhConvertQuran(t));
}
function adhHalfRender(it, oi, when) {
  /* the half data belongs to باب ٢٧ only: applying it by index to any other باب
     put آية الكرسي under «سورة الفاتحة» in الرقية */
  if (!when) return { text: adhFixText(it.text), foot: [] };
  var d = (window.ADH_HALVES_DATA || {})[String(oi + 1)] || null;
  if (!d) return { text: adhFixText(it.text), foot: [] };
  var text = String(it.text || '');
  if (when === 'e' && d.et) text = String(d.et);
  else if (d.mt) text = String(d.mt);
  var foot = (d.fn || []).map(function (x) { return String(x); });
  return { text: adhFixText(text), foot: foot };
}

/* a ذكر may carry more than one Quran passage (the three surahs). Each one becomes
   its own card with its own counter: the book prints them as a group, but on screen
   one ذكر per card is what is asked for. The text is not changed, only cut at the
   basmala that opens each passage. */
function adhSplitPassages(t) {
  var s0 = String(t || '');
  if ((s0.match(/\{/g) || []).length < 2) return [s0];
  var re = /بِسْمِ اللَّهِ الرَّحْمَنِ الرَّحِيمِ/g, idx = [], m;
  while ((m = re.exec(s0))) idx.push(m.index);
  if (idx.length < 2) return [s0];
  var out = [];
  for (var i = 0; i < idx.length; i++) {
    var end = (i + 1 < idx.length) ? idx[i + 1] : s0.length;
    out.push(s0.slice(idx[i], end).replace(/[\s،.]+$/, ''));
  }
  return out.filter(function (x) { return x.trim(); });
}

/* استكمال أذكار الصباح أو المساء داخل اليوم نفسه: يُحفظ مع التاريخ، فلا ينتقل إلى يوم آخر */
function adhProgKey(id) { return 'adh_prog_' + id; }
function adhToday() { var d = new Date(); return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
function adhProgSave(id, done) {
  if (id !== '27m' && id !== '27e') return;
  try { localStorage.setItem(adhProgKey(id), JSON.stringify({ d: adhToday(), done: done || {} })); } catch (e) { }
}
function adhProgGet(id) {
  if (id !== '27m' && id !== '27e') return null;
  try {
    var o = JSON.parse(localStorage.getItem(adhProgKey(id)) || 'null');
    if (!o || o.d !== adhToday()) return null;      // a new day starts fresh, silently
    return (o.done && Object.keys(o.done).length) ? o : null;
  } catch (e) { return null; }
}
function adhProgClear(id) { try { localStorage.removeItem(adhProgKey(id)); } catch (e) { } }
/* شريط الاستكمال: مكوّن واحد للأذكار والرقية، بنفس الشكل ونفس الزرّين */
function adhResumeBar(label) {
  return '<div class="adhresume"><span>' + esc(label) + '</span>' +
    '<button class="rbtn" data-adhresume="1">استكمال</button>' +
    '<button class="rbtn ghost" data-adhrestart="1">البدء من جديد</button></div>';
}
function adhChapterItems(id) {
  var ch = adhBaseChapter(id), out = [];
  if (!ch) return out;
  (ch.items || ch.adhkar || []).forEach(function (x, i) {
    if (x.held) return;
    if (ADH_HALVES[id]) { var h = adhHalfOf(x); if (h !== 'both' && h !== ADH_HALVES[id].when) return; }
    out.push({ it: x, oi: i });
  });
  return out;
}
/* عدد ما يُعرض في الباب فعلًا: كل مقطع قرآني مستقل بطاقة، والبطاقة هي الوحدة
   التي تُعدّ — في الرأس وصفوف الأبواب وشجرة حصن المسلم، فلا يقول الرأس عددًا
   غير الذي يُعدّه القارئ في الصفحة. لا يتغيّر بالعدّ ولا بالإخفاء. */
function adhCardCount(id, prayer) {
  var when = ADH_HALVES[id] ? ADH_HALVES[id].when : null;
  var items = adhChapterItems(id);
  if (!when && String(id) === '25' && prayer) {
    items = items.filter(function (p) { return adhAllowedAt(p.it, prayer); });
  }
  var n = 0;
  items.forEach(function (p) { n += adhSplitPassages(adhHalfRender(p.it, p.oi, when).text).length; });
  return n;
}
/* a count may differ by prayer; until the book's page is confirmed for each
   prayer, the chapter's own count is used and nothing is invented */
function adhCountFor(it, prayer) {
  if (it && it.counts && prayer && it.counts[prayer] !== undefined) return it.counts[prayer];
  return it ? it.count : null;
}
/* the only two per-prayer numbers the book gives: n.72 ten times after
   المغرب and الصبح, n.73 after السلام من صلاة الفجر. Everything else is
   identical at all five, and a ذكر that does not belong to a prayer is absent
   from it, not greyed out. */
var ADH_PRAYER_ONLY = [
  /* n.72 — the one that carries the stated عشرًا; three أذكار in this باب open with
     the same words, so the stated عدد is what tells it apart. */
  { k: 'لا إله إلا الله وحده لا شريك له', needCount: true, at: ['fajr', 'maghrib'] },
  /* n.73 — its opening words are unique in the باب */
  { k: 'اللهم إني أسألك علما نافعا', at: ['fajr'] }
];
function adhAllowedAt(it, prayer) {
  var t = stripD(String(it.text || ''));
  for (var i = 0; i < ADH_PRAYER_ONLY.length; i++) {
    var r = ADH_PRAYER_ONLY[i], k = stripD(r.k);
    if (t.indexOf(k) !== 0) continue;                       // it must open with these words
    if (r.needCount && !adhCount(it.count)) continue;        // and be the one with a stated عدد
    return r.at.indexOf(prayer) >= 0;
  }
  return true;
}
function nextPrayerKey() {
  var nx = ptNext(ptState());
  return (PRAYERS.filter(function (p) { return p[1] === nx.name; })[0] || ['fajr'])[0];
}

function adhRemAll() { try { return JSON.parse(localStorage.getItem(ADH_REM_KEY) || '{}'); } catch (e) { return {}; } }
function adhRemSaveAll(o) { localStorage.setItem(ADH_REM_KEY, JSON.stringify(o)); }
function adhRemDefaults(id) {
  if (id === '25') return { on: false, slots: PRAYERS.map(function (p) { return { k: 'afterPrayer', p: p[0], d: 20 }; }) };
  if (id === '27') return { on: false, slots: [{ k: 'afterPrayer', p: 'fajr', d: 20, lab: 'الصباح' }, { k: 'afterPrayer', p: 'asr', d: 20, lab: 'المساء' }] };
  if (id === '27m') return { on: false, slots: [{ k: 'afterPrayer', p: 'fajr', d: 20 }] };
  if (id === '27e') return { on: false, slots: [{ k: 'afterPrayer', p: 'asr', d: 20 }] };
  return { on: false, slots: [{ k: 'clock', h: 20, m: 0 }] };
}
function adhRemGet(id) {
  var all = adhRemAll(), d = adhRemDefaults(id), v = all[id];
  if (!v) return d;
  return { on: !!v.on, slots: (v.slots && v.slots.length ? v.slots : d.slots) };
}
function adhRemSet(id, cfg) { var all = adhRemAll(); all[id] = cfg; adhRemSaveAll(all); }
function adhPrayerName(k) { return (PRAYERS.filter(function (p) { return p[0] === k; })[0] || ['', 'الصلاة'])[1]; }
function adhSlotLabel(s) {
  var pre = s.lab ? s.lab + ' · ' : '';
  if (s.k === 'clock') return pre + 'الساعة ' + hm12(s.h + s.m / 60);
  return pre + 'بعد ' + adhPrayerName(s.p) + (s.d ? ' بـ' + ar(s.d) + ' دقيقة' : ' فورًا');
}
/* the notification carries the first dhikr's own words, never a paraphrase */
/* the opening words of a ذكر, used as its label when the text is hidden */
function adhHead(t) {
  var words = String(t || '').replace(/\s+/g, ' ').trim().split(' ');
  var out = words.slice(0, 6).join(' ');
  return out + (words.length > 6 ? '…' : '');
}

/* أول آية من سورة، لنصّ الإشعار: النصّ نفسه مش دعوة لفتح التطبيق.
   الملف بيتحمّل متأخر، فلو مش موجود بنرجع null والإشعار بيفضل بنصّه العام. */
function surahFirstAyah(n) {
  var A = window.AYAHS;
  if (!A || !A.length) return null;
  for (var i = 0; i < A.length; i++) if (A[i].s === +n) return A[i].t;
  return null;
}
function adhFirstText(id, max) {
  var lim = (typeof max === 'number' && max > 40) ? max : 130;
  var items = adhChapterItems(id);
  var t = items.length ? String(items[0].it.text || '') : '';
  t = t.replace(/\{[^}]*\}/g, ' ');            /* الآيات بتتكتب بالرسم في الشاشة؛ الإشعار بيعرض النصّ كما هو */
  t = t.replace(/\s+/g, ' ').trim();
  if (t.length > lim) { t = t.slice(0, lim); t = t.slice(0, Math.max(0, t.lastIndexOf(' '))) + '…'; }
  return t;
}
/* نص ذكر معيّن داخل الباب، بنفس تنضيف نص الإشعار */
function adhTextAt(id, pos, max) {
  var lim = (typeof max === 'number' && max > 40) ? max : 130;
  var items = adhChapterItems(id);
  if (!items.length) return '';
  var x = items[((pos % items.length) + items.length) % items.length];
  var t = String((x && x.it && x.it.text) || '');
  t = t.replace(/\{[^}]*\}/g, ' ').replace(/\s+/g, ' ').trim();
  if (t.length > lim) { t = t.slice(0, lim); t = t.slice(0, Math.max(0, t.lastIndexOf(' '))) + '…'; }
  return t;
}
/* one entry per enabled slot per day, for the same fourteen days as the prayer table */
function adhEntries(day, t, key, sound) {
  var out = [];
  adhOrdered().forEach(function (ent) {
    var cfg = adhRemGet(ent.id);
    if (!cfg.on) return;
    var ch = adhBaseChapter(ent.id);
    if (!ch) return;
    cfg.slots.forEach(function (s, si) {
      var at, title = ent.title || ch.title || '';
      if (s.k === 'clock') at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), s.h, s.m, 0).getTime();
      else { var m = ptMinutes(t[s.p]); if (m === null) return; at = new Date(day.getFullYear(), day.getMonth(), day.getDate(), 0, m, 0).getTime() + (s.d || 0) * 60000; }
      if (at <= Date.now()) return;
      var firstPair = adhChapterItems(ent.id)[0];
      var e = { id: 'a-' + ent.id + '-' + si + '-' + key, at: at, title: title,
        body: adhFirstText(ent.id, 240), sound: sound, chapter: String(ent.id),
        item: firstPair ? firstPair.oi : null };
      if (s.k === 'afterPrayer') { e.prayer = s.p; e.title = title + ' · ' + adhPrayerName(s.p); }
      out.push(e);
    });
  });
  /* التنويع: مفيش إشعارين ورا بعض من نفس القسم. المواعيد ما بتتغيّرش؛ اللي بيتغيّر
     محتوى الإشعار اللي جاي لو القسم بتاعه هو نفسه اللي قبله. */
  out.sort(function (x, y) { return x.at - y.at; });
  var prevCh = '', prevBody = '', used = {}, cur = {};
  for (var q = 0; q < out.length; q++) {
    var e2 = out[q], ch = String(e2.chapter), list = adhChapterItems(ch);
    if (prevCh && ch === prevCh) {
      var nextCh = (q + 1 < out.length) ? String(out[q + 1].chapter) : '';
      var alt = adhAltChapter(prevCh, nextCh, e2.at, used, true);
      if (alt) { adhApplyChapter(e2, alt); ch = String(e2.chapter); list = adhChapterItems(ch); }
    }
    var nextCh2 = (q + 1 < out.length) ? String(out[q + 1].chapter) : '';
    /* جوه الباب: ذكر تاني، مش نفس اللي اتبعت قبله */
    if (list.length > 1) {
      var pos = (cur[ch] || 0) % list.length;
      var body = adhTextAt(ch, pos, 240);
      if (body && body === prevBody) { pos = (pos + 1) % list.length; body = adhTextAt(ch, pos, 240); }
      cur[ch] = pos + 1;
      e2.item = list[pos].oi;
      if (body) e2.body = body;
    }
    /* نفس النص مرتين ورا بعض: نجيب باب تاني لحد ما النص يختلف (بحد أقصى ٦ محاولات) */
    if (prevBody && String(e2.body || '') === prevBody) {
      var L2 = adhOrdered(), hit = null;
      for (var z = 0; z < L2.length; z++) {
        var id2 = String(L2[z].id);
        if (id2 === ch || id2 === nextCh2 || used[id2]) continue;
        if (!adhChapterItems(id2).length) continue;
        var b3 = adhTextAt(id2, 0, 240);
        if (b3 && b3 !== prevBody) { hit = L2[z]; break; }
      }
      if (hit) {
        adhApplyChapter(e2, hit);
        ch = String(e2.chapter);
        var l3 = adhChapterItems(ch);
        if (l3.length > 1) e2.item = l3[0].oi;
        var b4 = adhTextAt(ch, 0, 240);
        if (b4) e2.body = b4;
        used[ch] = 1;
      }
    }
    used[ch] = 1; prevCh = ch; prevBody = String(e2.body || '');
  }
  return out;
}
/* قسم تاني فيه محتوى، مش اللي قبله ولا اللي بعده لو ممكن، والأقرب لوقت الإشعار */
function adhAltChapter(avoid, avoid2, atMs, used, nearOnly) {
  var L = adhOrdered(), i, best = null, bestD = 1e9;
  var mins = null;
  if (atMs) { var dt = new Date(atMs); mins = dt.getHours() * 60 + dt.getMinutes(); }
  function slotMinutes(id) {
    var sl = (adhRemDefaults(id) || {}).slots || [], out = [];
    sl.forEach(function (s) { if (s.k === 'clock') out.push(s.h * 60 + s.m); });
    return out;
  }
  for (i = 0; i < L.length; i++) {
    var id = String(L[i].id);
    if (id === avoid || id === avoid2) continue;
    if (!adhChapterItems(id).length) continue;
    if (mins === null) return L[i];
    if (used && used[id]) continue;   /* الأفضل قسم لسه ما جاش النهاردة */
    var sm = slotMinutes(id), d = 1e9, k;
    for (k = 0; k < sm.length; k++) {
      var diff = Math.abs(sm[k] - mins);
      if (diff > 720) diff = 1440 - diff;   /* أقرب فرق على مدار اليوم */
      if (diff < d) d = diff;
    }
    if (d < bestD) { bestD = d; best = L[i]; }
  }
  /* بديل «مناسب في نفس الوقت»: أقرب موعد ليه على أقل من ساعتين */
  if (best && nearOnly && bestD > 120) return null;
  if (best) return best;
  if (nearOnly) return null;
  for (i = 0; i < L.length; i++) {
    var id2 = String(L[i].id);
    if (id2 === avoid) continue;
    if (!adhChapterItems(id2).length) continue;
    return L[i];
  }
  return null;
}
/* نفس الموعد، ومحتوى قسم تاني */
function adhApplyChapter(e, ent) {
  e.chapter = String(ent.id);
  e.title = ent.title || ((adhBaseChapter(ent.id) || {}).title || '');
  e.body = adhFirstText(ent.id, 240);
  var fp = adhChapterItems(ent.id)[0];
  e.item = fp ? fp.oi : null;
  delete e.prayer;
}

/* the four chapters he named first, in his order; everything else keeps the book's order */
function adhOrdered() {
  var chs = (((window.ADHKAR || {}).chapters) || []).slice();
  var byTitle = {};
  chs.forEach(function (c) { byTitle[stripD(c.title || '')] = c; });
  var out = [], used = {};
  ['أذكار الصباح والمساء', 'أذكار النوم', 'الذكر عند دخول المنزل', 'الذكر عند الخروج من المنزل'].forEach(function (t) {
    var c = byTitle[stripD(t)];
    if (!c || used[c.id]) return;
    used[c.id] = 1;
    if (ADH_SPLIT && stripD(c.title) === stripD('أذكار الصباح والمساء')) {
      out.push({ id: '27m', title: ADH_HALVES['27m'].title });
      out.push({ id: '27e', title: ADH_HALVES['27e'].title });
    } else out.push({ id: String(c.id), title: c.title });
  });
  chs.forEach(function (c) { if (!used[c.id]) out.push({ id: String(c.id), title: c.title }); });
  return out;
}
/* the counts are what each chapter actually lists, nothing typed in */
function adhRowsHtml(q) {
  var list = adhOrdered();
  var qn = srchNorm(q);
  if (!qn) {
    return list.map(function (en) {
      var n = adhCardCount(en.id);
      return row('data-adch="' + esc(en.id) + '"', esc(en.title), '', n ? ar(n) : null, 'lvbook');
    }).join('');
  }
  var out = [], seen = {};
  list.forEach(function (en) {
    if (srchNorm(en.title || '').indexOf(qn) >= 0 && !seen['t' + en.id]) {
      seen['t' + en.id] = 1;
      out.push(row('data-adch="' + esc(en.id) + '"', esc(en.title), 'باب', null, 'lvbook'));
    }
    adhChapterItems(en.id).forEach(function (pair) {
      var body = String(pair.it.text || '');
      if (srchNorm(body).indexOf(qn) < 0) return;
      var k = 'i' + en.id + ':' + pair.oi;
      if (seen[k]) return; seen[k] = 1;
      out.push(row('data-adch="' + esc(en.id) + '"', esc(en.title), esc(body.slice(0, 90)), null, 'lvbook'));
    });
  });
  return out.length ? out.join('') : '<div class="emptyline">لا أذكار بهذه الكلمة.</div>';
}

/* ================= حصن المسلم: شجرة =================
   فرعان، ثم فروعهما، ثم الأبواب كما هي في المصدر. الأبواب التي لم تُذكر في
   الشجرة تُحسب آليًّا تحت «أذكار يومية»، فلا يضيع باب ولا يُذكر باب مرتين. */
var HISN_TREE = [
  { id: 'adhkar', title: 'أذكار المسلم', children: [
    { id: 'sm', title: 'أذكار الصباح والمساء', children: [
      { id: 'sabah', title: 'أذكار الصباح', chapters: ['27m'] },
      { id: 'masa', title: 'أذكار المساء', chapters: ['27e'] }
    ] },
    { id: 'salah', title: 'أذكار الصلاة', chapters: [15, 16, 17, 18, 19, 20, 21, 22, 23, 24, 25, 26, 32, 33, 42] },
    { id: 'yawm', title: 'أذكار يومية', chapters: 'rest' }
  ] },
  { id: 'ruqya', title: 'الرقية الشرعية', children: [
    { id: 'irshad', title: 'إرشادات الرقية', ruqya: 'irshad' },
    { id: 'rquran', title: 'الرقية من القرآن', ruqya: 'quran' },
    { id: 'rsunna', title: 'الرقية من السنة', ruqya: 'sunna' }
  ] }
];
function hisnWalk(nodes, fn) {
  (nodes || []).forEach(function (n) { fn(n); if (n.children) hisnWalk(n.children, fn); });
}
function hisnFind(id) {
  var hit = null;
  hisnWalk(HISN_TREE, function (n) { if (n.id === id) hit = n; });
  return hit;
}
function hisnAllChapterIds() {
  return ((window.ADHKAR && window.ADHKAR.chapters) || []).map(function (c) { return String(c.id); });
}
function hisnNamedChapters() {
  var out = [];
  hisnWalk(HISN_TREE, function (n) {
    if (n.chapters && n.chapters !== 'rest') n.chapters.forEach(function (c) {
      var id = String(c);
      out.push(id);
      if (ADH_HALVES[id]) out.push(ADH_HALVES[id].base);
    });
  });
  return out;
}
function hisnNodeChapters(n) {
  if (!n) return [];
  if (n.chapters === 'rest') {
    var used = hisnNamedChapters();
    return hisnAllChapterIds().filter(function (id) { return used.indexOf(id) < 0 && id !== 'ruqya'; });
  }
  return (n.chapters || []).map(String);
}
/* نصوص الرقية موجودة أصلًا في باب «الرُّقْيَةُ الشَّرْعِيَّةُ» داخل بيانات الأذكار:
   تُقسم هنا إلى قرآني ونبوي بمرجعها، ولا تُنسخ ولا تُزاد. */
function hisnRuqyaItems(key) {
  var ch = ((window.ADHKAR && window.ADHKAR.chapters) || []).filter(function (c) { return String(c.id) === 'ruqya'; })[0];
  var items = (ch && ch.items) || [];
  var isQ = function (it) { return /^سورة/.test(String(it.ref || '').trim()); };
  /* رقم العنصر الأصلي محفوظ معه: حدود الآيات في RQSPANS مربوطة بالرقم الأصلي مش برقم اللستة المفلترة */
  return items.map(function (it, i) {
    try { it._i = i; } catch (e) { }
    return it;
  }).filter(function (it) { return key === 'quran' ? isQ(it) : !isQ(it); });
}
/* صفّ يعدّ كل ما تحته، ورأس صفحة يعدّ ما على الشاشة. والباب الواحد لا يُعدّ
   مرتين في الفرع الأب وإن فتحه فرعان (الصباح والمساء باب واحد في المصدر). */
function hisnNodeCount(n, seen) {
  if (!n) return 0;
  seen = seen || {};
  if (n.ruqya === 'irshad') return ((window.HISNRQ || {}).irshad || []).length;
  if (n.ruqya) return hisnRuqyaItems(n.ruqya).length;
  /* الجذر يعدّ النص المشترك مرة واحدة، والصفان يعدّ كلٌّ منهما بطاقات قراءته. */
  if (n.id === 'sm') {
    if (seen['27']) return 0;
    seen['27'] = 1;
    return adhCardCount('27');
  }
  if (n.children) return n.children.reduce(function (a, c) { return a + hisnNodeCount(c, seen); }, 0);
  return hisnNodeChapters(n).reduce(function (a, id) {
    if (seen[id]) return a;
    seen[id] = 1;
    return a + adhCardCount(id);
  }, 0);
}
function hisnCountLabel(n) {
  var k = hisnNodeCount(n);
  if (!k) return 'لم يُكتب بعد';
  if (n.ruqya === 'irshad') return arCount(k, 'نقطة', 'نقطتان', 'نقاط', 'نقطة');
  if (n.ruqya) return arCount(k, 'نصّ', 'نصّان', 'نصوص', 'نصًّا');
  return nDhikr(k);
}
function hisnRowsHtml(nodes) {
  return (nodes || []).map(function (n) {
    return '<button class="row homerow siraev" data-hisn="' + esc(n.id) + '">' +
      '<span class="lvt">' + esc(n.title) + '</span>' +
      '<span class="lvs">' + hisnCountLabel(n) + '</span>' +
      '<span class="chev">‹</span></button>';
  }).join('');
}
function adhChapterRowsHtml(ids) {
  var list = adhOrdered().filter(function (en) { return ids.indexOf(String(en.id)) >= 0; });
  if (!list.length) return '<div class="emptyline">لا أذكار في هذا الفرع.</div>';
  return list.map(function (en) {
    var n = adhCardCount(en.id);
    return row('data-adch="' + esc(en.id) + '"', esc(en.title), '', n ? ar(n) : null, 'lvbook');
  }).join('');
}
function openHisnNode(id) {
  var n = hisnFind(id);
  if (!n) return;
  if (n.ruqya) return hisnRuqyaView(n);
  if (n.children) {
    setTitle(n.title); setBack(true);
    var resumeShared = n.id === 'sm' && adhSharedPrevious();
    view.innerHTML = '<div class="rows siraevs">' + hisnRowsHtml(n.children) + '</div>' +
      (resumeShared ? '<div class="adhresume"><span>تقدّم محفوظ في باب الصباح والمساء المشترك</span><button class="rbtn" data-adholdshared="1">استكمال الباب السابق</button></div>' : '');
    view.onclick = function (e) {
      if (resumeShared && e.target.closest('[data-adholdshared]')) return push(function () { adhkarChapter('27'); }, 'أذكار الصباح والمساء');
      var b = e.target.closest('[data-hisn]'); if (!b) return;
      var c = hisnFind(b.dataset.hisn);
      push(function () { openHisnNode(b.dataset.hisn); }, c ? c.title : '');
    };
    return;
  }
  /* باب واحد تحت الفرع: تُعرض أذكاره نفسها قائمة تُقرأ، لا صفًّا يُفتح ولا انتظار تذكير */
  var only = hisnNodeChapters(n);
  if (only.length === 1) return adhkarChapter(only[0]);
  setTitle(n.title); setBack(true);
  view.innerHTML = (n.note ? '<div class="emptyline">' + esc(n.note) + '</div>' : '') +
    '<div class="rows">' + adhChapterRowsHtml(only) + '</div>';
  view.onclick = function (e) {
    var ch = e.target.closest('[data-adch]');
    if (ch) return push(function () { adhkarChapter(ch.dataset.adch); }, n.title || 'حصن المسلم');
  };
}
var HISNRQ_TRIED = false;
function hisnRqLoad() {
  if (window.HISNRQ) return Promise.resolve(window.HISNRQ);
  if (HISNRQ_TRIED) return Promise.resolve(window.HISNRQ || null);
  HISNRQ_TRIED = true;
  return loadJS('data/ruqya.js').then(function () { return window.HISNRQ || null; }).catch(function () { return null; });
}
/* العدد المنقول وحده له عداد تنازلي. ولباقي النصوص دائرة لإتمام القراءة بلا عدد. */
/* قراءة الرقية تُحفظ مع التاريخ مثل أذكار الصباح والمساء بالحرف: تقدّم اليوم نفسه
   يُستكمل بسؤاله، واليوم الجديد يبدأ من الأول وحده بلا سؤال */
function ruqyaReadingState(kind) {
  try {
    var o = JSON.parse(localStorage.getItem('ruqya_reads_' + kind) || 'null');
    if (o && o.counts && o.done && typeof o.counts === 'object' && typeof o.done === 'object' && o.d === adhToday()) return o;
  } catch (e) { }
  return { counts: {}, done: {}, last: null, d: adhToday() };
}
function ruqyaSaveReading(kind, state) {
  state.d = adhToday();
  localStorage.setItem('ruqya_reads_' + kind, JSON.stringify(state));
}
function hisnRuqyaView(node) {
  setTitle(node.title); setBack(true);
  view.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>';
  view.onclick = null;
  var nav = NAV, kind = node.ruqya, guide = kind === 'irshad';
  var p = guide ? hisnRqLoad() : Promise.all([
    adhkarLoad(),
    loadJS('data/ruqya_spans.js').catch(function () { return null; }),
    loadJS('data/ayah_text.js').catch(function () { return null; }),
    loadJS('data/surah_names.js').catch(function () { return null; })
  ]);
  p.then(function () {
    if (nav !== NAV) return;
    var state = guide ? null : ruqyaReadingState(kind);
    function draw(restore) {
      if (nav !== NAV) return;
      var html = guide ? '' : '<div class="adhbar rqbar"><span class="rq-count-info">إذا لم يرد عدد، اضغط الدائرة الفارغة عند تمام القراءة.</span>' +
        '<button class="adbbtn" data-rqreset="1"' + (state.last === null ? ' disabled' : '') + '>إعادة آخر قراءة</button></div>';
      if (!guide) {
        /* نفس شرط أذكار الصباح والمساء: فيه تقدّم اليوم ولم يتمّ الباب */
        var rqItems = hisnRuqyaItems(kind), rqStarted = 0;
        rqItems.forEach(function (it, i) { if (state.done[i] || (state.counts[i] || 0) > 0) rqStarted++; });
        if (rqStarted > 0 && rqStarted < rqItems.length) html += adhResumeBar('عندك قراءة من هذا اليوم لم تكملها');
      }
      html += '<div class="adhlist">';
      if (guide) {
        var list = ((window.HISNRQ || {}).irshad || []);
        if (!list.length) { view.innerHTML = '<div class="emptyline">لم يُكتب هذا الفرع بعد.</div>'; return; }
        list.forEach(function (it) {
          var isAdab = it.mark === 'أدب';
          html += '<div class="dhk' + (isAdab ? ' dhkg' : '') + '">' +
            (it.mark ? '<div class="dhkmark' + (isAdab ? ' dhkmarkg' : '') + '">' + esc(it.mark) + '</div>' : '') +
            '<div class="dhklab">' + esc(it.title) + '</div>' +
            (it.evidence ? '<div class="dhktxt">' + verseLayout(saw(it.evidence)) + '</div>' : '') +
            (it.none ? '<div class="dhkref dhk-evidence-note">' + esc(it.none) + '</div>' : '') +
            '</div>';
        });
      } else {
        var items = hisnRuqyaItems(kind);
        if (!items.length) { view.innerHTML = '<div class="emptyline">لا نصوص في هذا الفرع.</div>'; return; }
        var shown = 0;
        items.forEach(function (it, i) {
          if (state.done[i]) return;
          shown++;
          var prescribed = adhCount(it.count), total = adhEff(prescribed && prescribed.n ? prescribed.n : 0);
          var remaining = Math.max(0, total - (state.counts[i] || 0));
          html += '<div class="dhk' + (kind === 'quran' ? ' qcard' : '') + '" data-rqcard="' + i + '">' +
            (it.count ? '<div class="dhkmark">' + esc(String(it.count)) + '</div>' : '') +
            '<div class="dhktxt">' + (function () {
              /* حدود الآيات للقسم القرآني وحده، وبرقم العنصر الأصلي */
              var sp = (kind === 'quran' && it._i != null) ? rqSpanFor(it._i) : null;
              if (sp) return rqVerseHTML(sp);
              return basmalaSplit(String(it.text || '')).split(/\n\n/).map(function (x) { return verseLayout(esc(x)); }).join('<br>');
            })() + '</div>' +
            '<button type="button" class="dhkcnt dot" data-rqcount="' + i + '" data-rqtotal="' + total + '" aria-label="' +
              (total ? 'بقي ' + ar(remaining) + ' من ' + ar(total) : 'تمّت القراءة') + '">' +
            '<span class="dhkleft">' + ar(remaining) + '</span></button>' +
            '</div>';
        });
        if (!shown) html += '<div class="adhfin">خلصت قراءة هذا الباب</div>';
      }
      html += '</div>';
      view.innerHTML = html;
      if (guide) return;
      if (restore != null) {
        var card = view.querySelector('[data-rqcard="' + restore + '"]');
        if (card) card.scrollIntoView({ block: 'nearest' });
      }
      var reset = view.querySelector('[data-rqreset]');
      view.onclick = function (e) {
        if (nav !== NAV) return;
        /* نفس زرّي الأذكار: استكمال يكمل من حيث وقف، والبدء من جديد يمسح تقدّم اليوم */
        if (e.target.closest('[data-adhresume]')) {
          var rbar = view.querySelector('.adhresume');
          if (rbar) rbar.remove();
          return;
        }
        if (e.target.closest('[data-adhrestart]')) {
          state = { counts: {}, done: {}, last: null, d: adhToday() };
          ruqyaSaveReading(kind, state);
          return draw();
        }
        if (e.target.closest('[data-rqreset]')) {
          if (state.last === null) return;
          var last = state.last;
          delete state.counts[last]; delete state.done[last];
          state.last = null;
          ruqyaSaveReading(kind, state);
          draw(last);
          return;
        }
        var b = e.target.closest('[data-rqcount]');
        if (!b) {
          var c = e.target.closest('[data-rqcard]');
          if (c) b = c.querySelector('[data-rqcount]');
        }
        if (!b) return;
        var k = +b.dataset.rqcount, n = +b.dataset.rqtotal;
        state.last = k;
        state.counts[k] = (state.counts[k] || 0) + 1;   /* العدّاد يرقّم كل ضغطة، حتى لو مفيش عدد منصوص */
        if (!n) {
          /* بلا عدد منصوص: الضغطة الواحدة تُتمّها، ويظهر «١» في الدائرة قبل اختفاء البطاقة */
          ruqyaSaveReading(kind, state);
          draw();
          setTimeout(function () {
            if (NAV !== nav) return;
            state.done[k] = true; ruqyaSaveReading(kind, state); draw();
          }, 700);
          return;
        }
        if (state.counts[k] >= n) {
          state.done[k] = true;
          ruqyaSaveReading(kind, state);
          draw();
          return;
        }
        ruqyaSaveReading(kind, state);
        b.querySelector('.dhkleft').textContent = ar(Math.max(0, n - state.counts[k]));
        b.setAttribute('aria-label', 'بقي ' + ar(n - state.counts[k]) + ' من ' + ar(n));
        reset.disabled = false;
      };
    }
    draw();
  });
}

function adhkarHome() {
  setTitle('حصن المسلم'); setBack(true);
  var A = window.ADHKAR;
  if (!(A && A.chapters && A.chapters.length)) {
    view.innerHTML = '<div class="emptyline">…</div>';
    adhkarLoad().then(function () { adhkarHome(); }, function () { adhkarHome(); });
    return;
  }
  view.innerHTML = '<div class="search"><input id="qa" type="search" placeholder="ابحث في الأذكار…" autocomplete="off"></div>' +
    '<div id="adhres"></div>' +
    '<div class="rows siraevs" id="adhtree">' + hisnRowsHtml(HISN_TREE) + '</div>';
  var qa = document.getElementById('qa'), box = document.getElementById('adhres'), tr = document.getElementById('adhtree');
  hisnRqLoad().then(function () {
    var t = document.getElementById('adhtree');
    if (t && !(box && box.innerHTML)) t.innerHTML = hisnRowsHtml(HISN_TREE);
  });
  srchBind(qa, box, function (v, qn, cb) { cb(adhRowsHtml(v)); }, {
    hide: function () { if (tr) tr.hidden = true; },
    restore: function () { if (tr) tr.hidden = false; }
  });
  view.onclick = function (e) {
    var h = e.target.closest('[data-hisn]');
    if (h) {
      var c = hisnFind(h.dataset.hisn);
      return push(function () { openHisnNode(h.dataset.hisn); }, c ? c.title : 'حصن المسلم');
    }
    var ch = e.target.closest('[data-adch]');
    if (ch) return push(function () { adhkarChapter(ch.dataset.adch); }, 'حصن المسلم');
  };
}

/* ================= حصن المسلم: a chapter ================= */
function adhDoneKey() { var d = new Date(); return 'adh2_' + d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
/* نحتفظ بتقدم اليوم القديم عند التحديث كما كان ظاهرًا، لكن لا نكتب في السجل
   القديم المشترك مجددًا. كل باب يكتب في مساحته حتى لا يمسّ عداد باب آخر. */
function adhScopedDone(id) {
  try {
    var raw = localStorage.getItem(adhDoneKey() + '_' + id);
    return raw === null ? null : (JSON.parse(raw) || {});
  } catch (e) { return null; }
}
function adhSharedPrevious() {
  var prev = adhScopedDone('27');
  return !!prev && Object.keys(prev).some(function (k) { return prev[k] > 0; });
}
function adhDone(id) {
  var scoped = adhScopedDone(id);
  if (scoped) return scoped;
  /* الصفحة المفصولة لا ترث عداد الباب المشترك. لقطة قديمة تُردّ إلى بابها فقط. */
  if (id === '27m' || id === '27e') {
    var previous = adhProgGet(id);
    return previous ? previous.done : {};
  }
  try { return JSON.parse(localStorage.getItem(adhDoneKey()) || '{}') || {}; } catch (e) { return {}; }
}
function adhSetDone(id, o) {
  localStorage.setItem(adhDoneKey() + '_' + id, JSON.stringify(o));
  if (id === '27m' || id === '27e') adhProgSave(id, o);
}
function adhLastKey(id, prayer) { return adhDoneKey() + '_last_' + id + (prayer ? '_' + prayer : ''); }
function adhLast(id, prayer, done) {
  var k = localStorage.getItem(adhLastKey(id, prayer));
  return k !== null && (done[k] || 0) > 0 && adhHiddenGet(id).indexOf(k) < 0 ? k : null;
}
function adhNoteLast(id, prayer, k) {
  var key = adhLastKey(id, prayer);
  if (k === null) localStorage.removeItem(key);
  else localStorage.setItem(key, k);
}
function adhScale() { return +(localStorage.getItem('adh_fs') || 0); }
/* التنقل بين الأذكار بالسهمين: من الذكر الواقف عليه (أو اللي عنده آخر علامة) */
function adhNavStep(dir) {
  var list = view.querySelector('.adhlist'), nav = view.querySelector('.adhnavrow');
  if (!list || !nav) return;
  var cards = [].slice.call(list.querySelectorAll('.dhk'));
  if (!cards.length) return;
  var edge = nav.getBoundingClientRect().bottom + 8;
  var scroll = window.scrollY || 0;
  var selected = list.querySelector('.dhk[data-sel="1"]');
  var cur = 0;
  if (selected && selected !== list.__navSelected) {
    cur = cards.indexOf(selected);
    list.__navSelected = selected;
  } else if (list.__navCard && Math.abs(scroll - list.__navScroll) < 2 && cards.indexOf(list.__navCard) >= 0) {
    cur = cards.indexOf(list.__navCard);
  } else {
    for (var i = 0; i < cards.length; i++) {
      if (cards[i].getBoundingClientRect().top <= edge + 2) cur = i;
      else break;
    }
  }
  var next = cards[Math.max(0, Math.min(cards.length - 1, cur + dir))];
  var stickyEdge = (document.getElementById('topbar') || {}).offsetHeight + nav.offsetHeight + 8;
  window.scrollBy(0, next.getBoundingClientRect().top - stickyEdge);
  list.__navCard = next;
  list.__navScroll = window.scrollY || 0;
  var old = list.querySelector('.dhk.adhflash');
  if (old) old.classList.remove('adhflash');
  next.classList.add('adhflash');
  clearTimeout(list.__navFlash);
  list.__navFlash = setTimeout(function () { next.classList.remove('adhflash'); }, 1200);
}
/* hide the text and leave the counter: the mode for a man who knows the ذكر by heart */
/* ترتيب الذكر بضغطات لا بالإصبع: تحديد، ثم ▲ ▼ وإخفاء */
var ADH_SEL = null, ADH_REPEAT_TIMER = null;
/* الذكر اللي اتحرك بالأسهم: بنحفظ مكانه على الشاشة قبل الرسم
   وبنرجّعه لنفس المكان بعده، فالحركة تبان قدام عينه بدل ما تطلع برة الشاشة */
var ADH_KEEP = null;
function adhStopRepeat() { if (ADH_REPEAT_TIMER) { clearInterval(ADH_REPEAT_TIMER); ADH_REPEAT_TIMER = null; } }
if (typeof document !== 'undefined') {
  ['pointerup', 'pointercancel', 'touchend', 'mouseup'].forEach(function (ev) {
    document.addEventListener(ev, adhStopRepeat, true);
  });
}
function adhHiddenGet(id) {
  try { var a = JSON.parse(localStorage.getItem('adh_hidden_' + id) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
}
function adhHiddenSet(id, keys) { try { localStorage.setItem('adh_hidden_' + id, JSON.stringify(keys || [])); } catch (e) { } }
function adhKeysOf(items, keyOf) {
  var out = [];
  items.forEach(function (pair) { out.push(keyOf(pair.oi)); });
  return out;
}
/* الأسهم بتحرّك الذكر المحدد خطوة واحدة، والترتيب بيتحفظ لكل باب لوحده.
   لو مفيش ذكر محدد، الأسهم ما بتعملش حاجة. */
function adhMoveSel(id, dir, items, keyOf) {
  if (!ADH_SEL) return false;
  var selKey = String(ADH_SEL).split('.')[0];      /* الذكر كله، مش المقطع */
  var keys = adhKeysOf(items, keyOf);
  var i = keys.indexOf(selKey);
  if (i < 0) return false;
  var j = i + dir;
  if (j < 0 || j >= keys.length) return false;
  var t = keys[i]; keys[i] = keys[j]; keys[j] = t;
  adhOrderSet(id, keys);
  return true;
}
function adhMoveKey(id, kk, dir, items, keyOf) {
  var keys = adhKeysOf(items, keyOf);
  var i = keys.indexOf(kk);
  if (i < 0) return;
  var j = i + dir;
  if (j < 0 || j >= keys.length) return;
  var t = keys[i]; keys[i] = keys[j]; keys[j] = t;
  adhOrderSet(id, keys);
}
function adhHideText() { return localStorage.getItem('adh_hide') === '1'; }
function adhSetHideText(v) { localStorage.setItem('adh_hide', v ? '1' : '0'); }

/* عدد الذكر: a number, an Arabic word for a number, a phrase, or nothing at all.
   null means the book states no عدد — no counter is drawn, nothing to tap. */
var ADH_WORDS = { 'مرة':1,'مرتين':2,'مرتان':2,'ثلاثًا':3,'ثلاثا':3,'ثلاث':3,'أربعًا':4,'أربعا':4,'أربع':4,
  'خمسًا':5,'خمسا':5,'خمس':5,'ستًا':6,'ستا':6,'سبعًا':7,'سبعا':7,'سبع':7,'ثمانيًا':8,'ثمانيا':8,
  'تسعًا':9,'تسعا':9,'عشرًا':10,'عشرا':10,'عشر':10,'إحدى عشرة':11,'اثنتا عشرة':12,'مائة':100,'مئة':100 };
/* البسملة في أول الذكر/الآية: سطر لوحدها، والنص يبدأ من السطر اللي بعدها */
var BASM_RE = /^(بِسْمِ\s+اللَّهِ\s+الرَّحْمَٰنِ\s+الرَّحِيمِ|بِسْمِ\s+اللَّهِ\s+الرَّحْمَنِ\s+الرَّحِيمِ|بسم\s+الله\s+الرحمن\s+الرحيم)\s*/;
function basmalaSplit(t) {
  var s0 = String(t == null ? '' : t), m = s0.match(BASM_RE);
  if (!m) return s0;
  var rest = s0.slice(m[0].length);
  return rest ? m[1] + '\n\n' + rest : m[1];
}
function adhCount(v) {
  if (v === null || v === undefined) return null;
  if (typeof v === 'number') return v > 0 ? { n: v } : null;
  var t = String(v).replace(/[ًٌٍَُِّْـ]/g, '').trim();
  if (!t) return null;
  if (/^\d+$/.test(t)) { var n = +t; return n > 0 ? { n: n } : null; }
  if (ADH_WORDS[t] !== undefined) return { n: ADH_WORDS[t] };
  if (t === 'مرة') return null;                    // the book's default, not a stated عدد
  return { label: String(v).trim() };
}
/* every ذكر has a عدد: the stated one, or once when the book states none
   («مرة» is the book's default). A عدد we could not read stays unshown rather
   than guessed, so nothing is invented. */
function adhMarksN(it, cur, partsLen) {
  if (partsLen > 1) return 3;                       /* a group split into cards: each counts one */
  var c = adhCount(adhCountFor(it, cur));
  if (c && c.n) return c.n;
  /* the book's غير الرقمي counts are a time of day («الصباح والمساء»), not a عدد:
     the ذكر is said once in that half, so it gets one mark, never a guessed number */
  return 1;
}
/* the ring fills as he taps: empty at zero, complete at the stated عدد */
function adhRing(dn, n) {
  if (!n) return '';
  var p = Math.max(0, Math.min(100, Math.round(dn * 100 / n)));
  if (!p) return ' style="background:transparent"';
  return ' style="background:conic-gradient(rgba(14,107,82,.22) ' + p + '%, rgba(14,107,82,.03) 0)"';
}
/* one slot: a delay after its prayer, or a fixed clock time he picks */
function adhSlotEdit(id, si) {
  var cfg = adhRemGet(String(id));
  var sl = cfg.slots[si];
  if (!sl) return;
  setTitle('تذكير'); setBack(true);
  var html = '<div class="hint">' + esc(adhSlotLabel(sl)) + '</div>';
  if (sl.k === 'clock') {
    html += '<div class="rows"><div class="row lv"><div class="lvmain"><span class="lvt">الوقت</span>' +
      '<input id="adht" type="time" value="' + ('0' + sl.h).slice(-2) + ':' + ('0' + sl.m).slice(-2) + '"></div></div></div>' +
      '<div class="rows"><div class="row lv" data-adhsave="1"><div class="lvmain"><span class="lvt">حفظ</span></div><span class="chev">‹</span></div></div>';
  } else {
    html += '<div class="rows">';
    ADH_DELAYS.forEach(function (m) {
      html += row('data-adhdelay="' + m + '"', m ? 'بعد ' + adhPrayerName(sl.p) + ' بـ' + ar(m) + ' دقيقة' : 'بعد ' + adhPrayerName(sl.p) + ' فورًا', '', sl.d === m ? '✓' : null, 'lvbook');
    });
    html += '</div>';
    if (!sl.lab) {
      html += '<div class="rows"><div class="row lv" data-adhclock="1"><div class="lvmain"><span class="lvt">وقت محدد بدل الصلاة</span>' +
        '<span class="lvs">اختر ساعة ثابتة</span></div><span class="chev">‹</span></div></div>';
    }
  }
  view.innerHTML = html;
  view.onclick = function (e) {
    var d = e.target.closest('[data-adhdelay]');
    if (d) {
      var c2 = adhRemGet(String(id));
      c2.slots[si].d = +d.dataset.adhdelay;
      adhRemSet(String(id), c2); ptPush();
      return back();
    }
    if (e.target.closest('[data-adhclock]')) {
      var c3 = adhRemGet(String(id));
      c3.slots[si] = { k: 'clock', h: 20, m: 0, lab: c3.slots[si].lab || '' };
      adhRemSet(String(id), c3); ptPush();
      return back();
    }
    if (e.target.closest('[data-adhsave]')) {
      var el = document.getElementById('adht');
      var parts = String(el && el.value || '20:00').split(':');
      var c4 = adhRemGet(String(id));
      c4.slots[si] = { k: 'clock', h: +parts[0] || 0, m: +parts[1] || 0, lab: c4.slots[si].lab || '' };
      adhRemSet(String(id), c4); ptPush();
      return back();
    }
  };
}
/* the notification opens the باب itself */
var ADH_LINK_SEQ = 0;
window.openAdhkarChapter = function (id, prayer, item) {
  id = String(id || '');
  var seq = ++ADH_LINK_SEQ;
  var go = function () {
    if (seq !== ADH_LINK_SEQ) return;
    if (!stack.length) push(sectionsView);
    if (!adhBaseChapter(id)) { push(adhkarHome, 'حصن المسلم'); return; }
    push(function () { adhkarChapter(id, prayer ? String(prayer) : null); }, 'حصن المسلم');
    if (item == null || !/^[0-9]+$/.test(String(item))) return;
    var attempts = 0, oi = String(Number(item));
    var reveal = function () {
      if (seq !== ADH_LINK_SEQ) return;
      var list = view.querySelector('.adhlist[data-adhchapter="' + id + '"]');
      var el = list ? list.querySelector('[data-oi="' + oi + '"]') : null;
      if (!el) { if (++attempts < 20) setTimeout(reveal, 80); return; }
      try { el.scrollIntoView({ block: 'center' }); } catch (e) { }
      el.classList.add('adhflash');
      setTimeout(function () { el.classList.remove('adhflash'); }, 2400);
    };
    setTimeout(reveal, 80);
  };
  if (!/^[0-9]+[me]?$/.test(id)) { push(adhkarHome, 'حصن المسلم'); return; }
  if (window.ADHKAR) return go();
  adhkarLoad().then(go, function () { if (seq === ADH_LINK_SEQ) push(adhkarHome, 'حصن المسلم'); });
};
/* طلب الإشعار: الجافا بتنادي __openDeep، وهو اللي بيحطّ الطلب في الطابور ويفتحه.
   من غيره الإشعار بيفتح التطبيق على الرئيسية، وده اللي كان بيحصل. */
window.__openDeep = function (kind, a, b, item) {
  if (!kind) return;
  window.__dlQ = window.__dlQ || [];
  window.__dlQ.push([String(kind), a == null ? '' : String(a), b == null ? '' : String(b),
                     (item === undefined || item === null) ? null : Number(item)]);
  try { if (window.__dlDrain) window.__dlDrain(); } catch (e) { }
};
/* the notification's own request, drained once the app is up; a tap delivered twice
   (page finished + new intent) opens the باب once */
var __dlLast = '', __dlLastAt = 0;
window.__dlDrain = function () {
  var q = window.__dlQ || [];
  window.__dlQ = [];
  q.forEach(function (it) {
    var key = JSON.stringify(it); 
    var now = Date.now();
    if (key === __dlLast && now - __dlLastAt < 1500) return;
    __dlLast = key; __dlLastAt = now;
    if (it[0] === 'adhkar') {
      var dest = String(it[1] || ''), part = /^adhkar:([0-9]+[me]?):([0-9]+)$/.exec(dest);
      if (dest.indexOf('surah:') === 0) return openSurah(dest.slice(6));
      if (dest === 'section:prayers') return push(ptSettingsHome, 'إعدادات حساب الصلاة');
      window.openAdhkarChapter(part ? part[1] : dest, it[2], part ? part[2] : it[3]);
    }
    else if (it[0] === 'surah') window.openSurah(it[1]);
    else if (it[0] === 'doc') window.openDoc(it[1]);
    else if (it[0] === 'aqeedah') window.openDoc('aqeedah:' + it[1] + (it[2] ? ':' + it[2] : ''));
    else push(sectionsView);
  });
};

/* ================= ترتيب الذكر بالسحب ================= */
/* the order is his, per باب, and it survives the disappearances: a ذكر that comes
   back with «إعادة» returns to the place he put it in */
var ADH_ORDER_KEY = 'adh_order';
var ADH_DRAG_SILENT = false;
function adhOrderAll() { try { return JSON.parse(localStorage.getItem(ADH_ORDER_KEY) || '{}'); } catch (e) { return {}; } }
function adhOrderGet(id) { var a = adhOrderAll()[id]; return Array.isArray(a) ? a : null; }
function adhOrderSet(id, keys) {
  var all = adhOrderAll();
  if (keys && keys.length) all[id] = keys; else delete all[id];
  localStorage.setItem(ADH_ORDER_KEY, JSON.stringify(all));
}
function adhApplyOrder(id, pairs) {
  var ord = adhOrderGet(id);
  if (!ord) return pairs;
  var pos = {};
  ord.forEach(function (k, i) { pos[k] = i; });
  return pairs.slice().sort(function (a, b) {
    var pa = pos[String(a.oi)], pb = pos[String(b.oi)];
    if (pa === undefined && pb === undefined) return a.oi - b.oi;
    if (pa === undefined) return 1;
    if (pb === undefined) return -1;
    return pa - pb;
  });
}
function adhBindDrag(list, id) {
  var timer = null, lifted = null, startY = 0, addedHead = false;
  var clear = function () { if (timer) { clearTimeout(timer); timer = null; } };
  var drop = function () {
    clear();
    if (!lifted) return;
    var keys = [];
    [].slice.call(list.querySelectorAll('.dhk')).forEach(function (c) {
      if (keys.indexOf(c.dataset.oi) < 0) keys.push(c.dataset.oi);
    });
    adhOrderSet(id, keys);
    if (addedHead) { var h = lifted.querySelector('.dhkhead'); if (h) h.parentNode.removeChild(h); addedHead = false; }
    lifted.classList.remove('lifted');
    lifted.style.transform = '';
    list.classList.remove('dragging');
    try { list.style.touchAction = ''; } catch (e) { }
    /* لمعة على المكان اللي نزل فيه عشان يعرف وصل فين */
    var landed = lifted;
    landed.classList.add('adhland');
    setTimeout(function () { landed.classList.remove('adhland'); }, 900);
    lifted = null;
    var line = list.querySelector('.adhorder');
    if (line) line.parentNode.removeChild(line);
    ADH_DRAG_SILENT = true;
    setTimeout(function () { ADH_DRAG_SILENT = false; }, 350);
  };
  var liftNow = function (card) {
    if (lifted) return;
    lifted = card;
    card.classList.add('lifted');
    list.classList.add('dragging');
    /* الصفحة ما تتحركش تحت الإصبع */
    try { list.style.touchAction = 'none'; } catch (e) { }
    if (!card.querySelector('.dhkhead') && card.dataset.head) {
      var h = document.createElement('div');
      h.className = 'dhkhead';
      h.textContent = card.dataset.head;
      card.insertBefore(h, card.firstChild);
      addedHead = true;
    }
    if (!list.querySelector('.adhorder')) {
      var line = document.createElement('div');
      line.className = 'adhorder';
      line.innerHTML = '<button data-adhorder="1">رجّع ترتيب الكتاب</button>';
      list.insertBefore(line, list.firstChild);
    }
  };
  var move = function (e) {
    if (!lifted) return;
    /* البطاقة تتبع الإصبع حركة متصلة، مش نقلة كل حد */
    var dy = e.clientY - startY;
    lifted.style.transform = 'translateY(' + dy + 'px)';
    var el = document.elementFromPoint(e.clientX, e.clientY);
    var over = el && el.closest ? el.closest('.dhk') : null;
    if (!over || over === lifted) return;
    var r = over.getBoundingClientRect();
    if (e.clientY < r.top + r.height / 2) over.parentNode.insertBefore(lifted, over);
    else over.parentNode.insertBefore(lifted, over.nextSibling);
    /* بعد ما مكانها في الصفحة اتغيّر، نصفّر الأساس عشان تفضل تحت الإصبع بالظبط */
    lifted.style.transform = 'translateY(0px)';
    startY = e.clientY;
  };
  list.addEventListener('pointerdown', function (e) {
    var card = e.target.closest('.dhk');
    if (!card) return;
    if (e.target.closest('.dhkcnt,.dhktap,.adhmove,.adhselrow')) return;   // the card's controls keep their own tap
    /* مش بنمسك الصفحة غير لما يفضل دايس فعلًا: السحب العادي بيفضل سحب صفحة */
    startY = e.clientY;
    clear();
    if (card.getAttribute('data-sel') === '1') { liftNow(card); return; }
    timer = setTimeout(function () { liftNow(card); }, 450);
  });
  list.addEventListener('pointermove', move);
  list.addEventListener('touchmove', function (e) { if (lifted && e.cancelable) e.preventDefault(); }, { passive: false });
  list.addEventListener('pointerup', drop);
  list.addEventListener('pointercancel', drop);
  list.addEventListener('pointerleave', function () { if (!lifted) clear(); });
  list.addEventListener('click', function (e) {
    var b = e.target.closest('[data-adhorder]');
    if (!b) return;
    if (b.dataset.confirm !== '1') { b.dataset.confirm = '1'; b.textContent = 'اضغط مرة تانية للتأكيد'; return; }
    adhOrderSet(id, null);
    adhkarChapter(id);
  });
}

function adhkarChapter(id, prayer) {
  id = String(id);
  setTitle(''); setBack(true);
  var isPrayerBab = !ADH_HALVES[id] && String(id) === '25';   // the post-prayer باب: one version per prayer
  var cur = isPrayerBab ? (prayer || nextPrayerKey()) : null;
  var draw = function () {
    var ch = adhBaseChapter(id);
    if (!ch) { view.innerHTML = '<div class="emptyline">لا أذكار في هذا الباب.</div>'; return; }
    setTitle(ADH_HALVES[id] ? ADH_HALVES[id].title : (ch.title || ''));
    var items = adhChapterItems(id);
    if (isPrayerBab) items = items.filter(function (pair) { return adhAllowedAt(pair.it, cur); });
    items = adhApplyOrder(String(id), items);
    var done = adhDone(id);
    var keyOf = function (oi) { return isPrayerBab ? (oi + ':' + cur) : String(oi); };
    var hide = adhHideText();
    var head = '<div class="adhhead">' +
      '<div class="t-kicker">حصن المسلم</div>' +
      '<h1 class="t-h1">' + esc(ADH_HALVES[id] ? ADH_HALVES[id].title : (ch.title || '')) + '</h1>' +
      '</div>';
    var top = (document.getElementById('topbar') || {}).offsetHeight || 0;
    var selOn = !!ADH_SEL;
    var html = head + '<div class="adhnavrow" style="top:' + top + 'px"><button class="adbbtn adbnav' + (selOn ? '' : ' off') + '" data-adhnav="-1" aria-label="' +
      (selOn ? 'حرّك الذكر المحدد لأعلى' : 'حدّد ذكرًا الأول') + '">↑</button>' +
      '<button class="adbbtn adbnav' + (selOn ? '' : ' off') + '" data-adhnav="1" aria-label="' +
      (selOn ? 'حرّك الذكر المحدد لأسفل' : 'حدّد ذكرًا الأول') + '">↓</button></div><div class="adhbar">' +
      '<button class="adbbtn" data-adhfs="-1">أ−</button>' +
      '<button class="adbbtn" data-adhfs="1">أ+</button>' +
      '<button class="adbbtn' + (hide ? ' on' : '') + '" data-adhtext="1">' + (hide ? 'النص' : 'نص') + '</button>' +
      '<button class="adbbtn" data-adhreset="1" aria-label="إعادة آخر ذكر"' + (adhLast(id, cur, done) === null ? ' disabled' : '') + '>إعادة آخر ذكر</button>' +
      '<span class="adhcount">' + nDhikr(adhCardCount(id, cur)) + '</span></div>';
    if (isPrayerBab) {
      html += '<div class="adhprays">';
      PRAYERS.forEach(function (pr) {
        html += '<button class="adhpray' + (pr[0] === cur ? ' on' : '') + '" data-adhprayer="' + pr[0] + '">' + pr[1] + '</button>';
      });
      html += '</div>';
    }
    /* قايمة مواعيد التذكير خرجت من صفحة الأذكار: مكانها إعدادات حصن المسلم */
    var prog = adhProgGet(String(id));
    if (prog) {
      var doneN = 0, allN = 0;
      items.forEach(function (pair) {
        var n0 = adhMarksN(pair.it, cur, adhSplitPassages(adhHalfRender(pair.it, pair.oi, ADH_HALVES[id] ? ADH_HALVES[id].when : null).text).length);
        if (n0) { allN += n0; doneN += Math.min(n0, done[keyOf(pair.oi)] || 0); }
      });
      if (doneN > 0 && doneN < allN) html += adhResumeBar('عندك أذكار من هذا اليوم لم تكملها');
    }
    html += '<div class="adhlist' + (hide ? ' adhquiet' : '') + '" data-adhchapter="' + esc(id) + '" style="font-size:' + (1 + adhScale() * 0.08).toFixed(2) + 'em">';
    var shown = 0;
    items.forEach(function (pair) {
      var it = pair.it, oi = pair.oi, k = keyOf(oi);
      var kind = it.kind || 'dhikr';
      var c = (kind === 'guidance') ? null : adhCount(adhCountFor(it, cur));
      var n0 = (c && c.n) ? c.n : 0;
      var hf = adhHalfRender(it, oi, ADH_HALVES[id] ? ADH_HALVES[id].when : null);
      var parts = adhSplitPassages(hf.text);
      parts.forEach(function (ptext, pi) {
        var kk = pi ? (k + '.' + pi) : k;
        /* one ذكر per card: the surahs of a group each get their own card and their own
           counter. The book prints one عدد for the group, so each card counts one. */
        var n = adhMarksN(it, cur, parts.length);
        var dn = done[kk] || 0;
        if (adhHiddenGet(String(id)).indexOf(kk) >= 0) return;
        if (n && dn >= n) return;
        shown++;
        var isQ = kind === 'quran' || ptext.indexOf('{') >= 0;
        html += '<div class="dhk' + (isQ ? ' qcard' : '') + (kind === 'guidance' ? ' dhkg' : '') + (hide ? ' dhknohide' : '') +
          '" data-dhk="' + kk + '" data-oi="' + oi + '" data-head="' + esc(adhHead(ptext)) + '"' +
          (ADH_SEL === kk ? ' data-sel="1"' : '') + '>';
        if (!hide) html += '<div class="dhktxt t-body">' + headLine(linkify(basmalaSplit(ptext))) + '</div>';
        /* the order and the hiding are presses, not a drag: a long press never fires on his screen */
        if (ADH_SEL === kk) {
          /* مفيش أسهم: بعد «تحديد» بيمسك الذكر بإصبعه ويسحبه، والترتيب بيتحفظ لما يسيب */
          html += '<div class="adhmove">' +
            '<button data-adhhide="1">إخفاء</button>' +
            '<button data-adhsel="' + kk + '" class="ghost">تم</button></div>';
        } else {
          html += '<div class="adhselrow"><button data-adhsel="' + kk + '">تحديد</button></div>';
        }
        /* دائرة في وسط أسفل كل بطاقة: الرقم = المتبقي، ولا تظهر فارغة أبدًا */
        var eff = adhEff(n);
        html += '<button class="dhkcnt dot" data-dhkc="' + kk + '" data-n="' + eff + '" data-d="' + dn + '" aria-label="بقي ' + ar(Math.max(0, eff - dn)) + ' من ' + ar(eff) + '">' +
          '<span class="dhkleft">' + ar(Math.max(0, eff - dn)) + '</span></button>';
        /* no عدد we could read: no marks and no invented number */
        html += '</div>';
      });
    });
    /* the باب's own size stays in the header; when the last ذكر goes, the list says so once */
    if (!shown && items.length) html += '<div class="adhfin">خلصت أذكار الباب</div>';
    var hidn = adhHiddenGet(String(id)).length;
    if (hidn) html += '<div class="adhunhide"><button data-adhunhide="1">إظهار ' + ar(hidn) + ' مخفي</button></div>';
    html += '</div>';
    view.innerHTML = html;
    /* بعد الرسم: الذكر المتحرّك يفضل في نفس مكانه على الشاشة، واللي حواليه هما اللي يتحركوا */
    if (ADH_KEEP) {
      var kp = ADH_KEEP; ADH_KEEP = null;
      var moved = view.querySelector('.dhk[data-dhk="' + kp.k + '"]');
      if (moved) {
        var now = moved.getBoundingClientRect().top;
        var dy = now - kp.top;
        if (dy) window.scrollBy(0, dy);
        moved.classList.add('adhland');
        setTimeout(function () { moved.classList.remove('adhland'); }, 700);
      }
    }
    /* السحب بالإصبع: البطاقة المحدَّدة تتبع الإصبع، والترتيب بيتحفظ لما يسيب */
    var adhListEl = view.querySelector('.adhlist');
    if (adhListEl) adhBindDrag(adhListEl, String(id));
    view.onclick = function (e) {
      if (ADH_DRAG_SILENT) return;
      var pb = e.target.closest('[data-adhprayer]');
      if (pb) { cur = pb.dataset.adhprayer; return draw(); }
      var sb = e.target.closest('[data-adhsel]');
      if (sb) { ADH_SEL = (ADH_SEL === sb.dataset.adhsel) ? null : sb.dataset.adhsel; return draw(); }
      if (e.target.closest('[data-adhhide]') && ADH_SEL) {
        var hh = adhHiddenGet(String(id)); hh.push(ADH_SEL); adhHiddenSet(String(id), hh); ADH_SEL = null; return draw();
      }
      if (e.target.closest('[data-adhunhide]')) { adhHiddenSet(String(id), []); return draw(); }
      if (e.target.closest('[data-adhresume]')) { var rb = e.target.closest('.adhresume'); if (rb) rb.remove(); return; }
      if (e.target.closest('[data-adhrestart]')) { adhProgClear(id); adhNoteLast(id, cur, null); adhSetDone(id, {}); return draw(); }
      var fs = e.target.closest('[data-adhfs]');
      if (fs) {
        localStorage.setItem('adh_fs', String(Math.max(-3, Math.min(6, adhScale() + (+fs.dataset.adhfs)))));
        /* الحجم بس: مفيش إعادة رسم، فما بيتغيّرش ذكر ولا موضع، وما يطلعش شريط استكمال */
        var lst = document.querySelector('.adhlist');
        if (lst) lst.style.fontSize = (1 + adhScale() * 0.08).toFixed(2) + 'em';
        return;
      }
      /* السهمين بيحرّكوا الذكر المحدد، والترتيب بيتحفظ لكل باب لوحده */
      var nv = e.target.closest('[data-adhnav]');
      if (nv) {
        if (!ADH_SEL) return;                    /* مفيش تحديد: مفيش حركة */
        var selEl = view.querySelector('.dhk[data-dhk="' + ADH_SEL + '"]');
        var top0 = selEl ? selEl.getBoundingClientRect().top : 0;
        if (adhMoveSel(String(id), +nv.dataset.adhnav, items, keyOf)) {
          ADH_KEEP = { k: ADH_SEL, top: top0 };  /* الذكر المتحرّك يفضل في نفس مكانه */
          draw();
        }
        return;
      }
      if (e.target.closest('[data-adhtext]')) { adhSetHideText(!adhHideText()); return draw(); }
      if (e.target.closest('[data-adhreset]')) {
        var progress = adhDone(id), last = adhLast(id, cur, progress);
        if (last === null) return;
        delete progress[last];
        adhSetDone(id, progress);
        adhNoteLast(id, cur, null);
        draw();
        var restored = Array.prototype.find.call(view.querySelectorAll('[data-dhk]'), function (x) { return x.dataset.dhk === last; });
        if (restored) restored.scrollIntoView({ block: 'nearest' });
        return;
      }
      var fr = e.target.closest('[data-dhkf]');
      if (fr) {
        var fk = fr.dataset.dhkf, fd = adhDone(id);
        fd[fk] = (fd[fk] || 0) + 1; adhSetDone(id, fd);
        adhNoteLast(id, cur, fk);
        view.querySelector('[data-adhreset]').disabled = false;
        var num = fr.querySelector('.dhkfnum');
        if (num) num.textContent = ar(fd[fk]);
        fr.setAttribute('data-d', String(fd[fk]));
        return;
      }
      var c = e.target.closest('[data-dhkc]');
      /* the whole card counts, not just the marks row — but never a tap on its own controls */
      if (!c) {
        var cardEl = e.target.closest('.dhk');
        if (cardEl && !e.target.closest('[data-adhsel],[data-adhmv],[data-adhhide],[data-dhkf],[data-adhorder]')) {
          c = cardEl.querySelector('[data-dhkc]');
        }
      }
      if (!c) return;
      var k = c.dataset.dhkc, d = adhDone(id), n = +c.dataset.n;
      if ((d[k] || 0) >= n) return;
      var dn = Math.min(n, (d[k] || 0) + 1);
      d[k] = dn; adhSetDone(id, d);
      adhNoteLast(id, cur, k);
      view.querySelector('[data-adhreset]').disabled = false;
      if (dn >= n) {
        var el = c.closest('.dhk');
        if (el) {
          el.classList.add('dhkgone');
          setTimeout(function () {
            var list = el.parentNode;
            if (list) list.removeChild(el);
            /* do not touch a later redraw or a different chapter */
            if (list && !list.querySelector('.dhk') && !list.querySelector('.adhfin')) {
              var fin = document.createElement('div');
              fin.className = 'adhfin';
              fin.textContent = 'خلصت أذكار الباب';
              list.appendChild(fin);
            }
          }, 220);
        }
      } else {
        /* الدائرة تعرض المتبقي، وينزل مع كل ضغطة */
        var leftEl = c.querySelector('.dhkleft');
        if (leftEl) leftEl.textContent = ar(Math.max(0, n - dn));
        c.setAttribute('data-d', String(dn));
        c.setAttribute('aria-label', 'بقي ' + ar(Math.max(0, n - dn)) + ' من ' + ar(n));
        c.classList.remove('dhkzero');
      }
    };
  };
  if (window.ADHKAR) return draw();
  adhkarLoad().then(draw, draw);
}

var ADH_TRIED = false;
function adhkarLoad() {
  if (window.ADHKAR) { adhAttachRuqya(); adhAttachQspans(); adhAttachQconv(); adhPolish(); return Promise.resolve(window.ADHKAR); }
  if (ADH_TRIED) return Promise.resolve(window.ADHKAR || null);
  ADH_TRIED = true;
  return loadJS('data/adhkar.js')
    .then(function () { return loadJS('data/raqiya.js').catch(function () { }); })
    .then(function () { return loadJS('data/tashkeel-adhkar.js').catch(function () { return null; }); })
    .then(function () { adhAttachRuqya(); adhAttachQspans(); adhAttachQconv(); adhPolish(); adhCaptureSrc(); adhApplyTk(); return window.ADHKAR || null; })
    .catch(function () { return null; });
}
/* الرقية is its own باب at the end of the book's order, and goes through the same
   renderer: counters, the text toggle, and the saved state all apply without a second path */
function adhAttachRuqya() {
  if (!window.ADHKAR || !window.RUQYA || window.ADHKAR.__ruqya) return;
  (window.RUQYA.chapters || []).forEach(function (c) { window.ADHKAR.chapters.push(c); });
  window.ADHKAR.__ruqya = true;
}

/* النص القرآني داخل الأذكار برسم المصحف: يُستبدل المقطع وحده، والكلام حوله يبقى كما طبعه
   الكتاب حرفاً بحرف. المقاطع محدَّدة ومُتحقَّق منها وقت البناء في data/qspans.js */
function adhAttachQspans() {
  if (!window.ADHKAR || !window.QSPANS || window.ADHKAR.__qsp) return;
  var S = window.QSPANS || [], n = 0;
  var put = function (t) {
    S.forEach(function (s) {
      var needle = '{' + s.b + '}', rep = '{' + s.t + '}', i;
      while ((i = t.indexOf(needle)) >= 0) { t = t.slice(0, i) + rep + t.slice(i + needle.length); n++; }
    });
    return t;
  };
  (window.ADHKAR.chapters || []).forEach(function (ch) {
    (ch.items || []).forEach(function (it) {
      if (it && typeof it.text === 'string') it.text = put(it.text);
    });
  });
  var H = window.ADH_HALVES_DATA || {};
  Object.keys(H).forEach(function (k) {
    ['mt', 'et'].forEach(function (f) { if (typeof H[k][f] === 'string') H[k][f] = put(H[k][f]); });
  });
  window.ADHKAR.__qsp = n;
}

/* مواضع قرآنية يطبعها الكتاب ذكراً بلا قوسين: تُحوَّل حروفها إلى رسم المصحف في مكانها،
   والكلمات نفسها لا تزيد ولا تنقص، وما حولها لا يُمسّ. القائمة في data/qconv.js */
function adhAttachQconv() {
  if (!window.ADHKAR || !window.QCONV || window.ADHKAR.__qcv) return;
  var S = window.QCONV || [], n = 0;
  var put = function (t) {
    S.forEach(function (s) {
      var i = t.indexOf(s.b);
      while (i >= 0) { t = t.slice(0, i) + s.t + t.slice(i + s.b.length); n++; i = t.indexOf(s.b, i + s.t.length); }
    });
    return t;
  };
  (window.ADHKAR.chapters || []).forEach(function (ch) {
    (ch.items || []).forEach(function (it) {
      if (!it || typeof it.text !== 'string') return;
      /* the book's braced passages were converted above; only the plain text is touched here */
      it.text = it.text.split(/(\{[^{}]*\})/).map(function (seg) {
        return seg.charAt(0) === '{' ? seg : put(seg);
      }).join('');
    });
  });
  window.ADHKAR.__qcv = n;
}

/* إعدادات حساب الصلاة: everything that used to sit as six rows in حصن المسلم */
function ptVolChips(kind, p, cur) {
  var h = '<div class="fontchips" style="margin-top:8px">';
  [0, 20, 40, 60, 80, 100].forEach(function (v) {
    h += '<button class="fontchip' + (cur === v ? ' sel' : '') + '" data-ptvol="' + kind + ':' + p + ':' + v + '">' +
      (v === 0 ? 'صامت' : ar(v) + '٪') + '</button>';
  });
  return h + '</div>';
}
function ptPrayerName(p) { return (PRAYERS.filter(function (x) { return x[0] === p; })[0] || ['', 'الصلاة'])[1]; }
/* الأذان مالوش شرايح «اسمع» ولا زرار تجربة إشعار — زرار تجربة إشعار الأذان اتشال من التطبيق */
function ptPlayChip(kind, p) { if (kind === 'adhan') return ''; return '<button class="fontchip" data-ptplay="' + kind + ':' + (p || 'fajr') + '">▶ اسمع</button>'; }
function ptOnOffRow(attr, title, sub, on) {
  return '<div class="row lv" ' + attr + '><div class="lvmain"><span class="lvt">' + title + '</span><span class="lvs">' + sub +
    '</span></div><span class="lvcount">' + (on ? 'مفعّل' : 'متوقف') + '</span></div>';
}
function ptKindOn(d, kind, p) { return !!d.pre[p]; }
function ptKindToggle(d, kind, p) { d.pre[p] = d.pre[p] ? 0 : 1; }
function ptMinOf(d, kind, p) { return d.preMin[p]; }
function ptMinSet(d, kind, p, m) { d.preMin[p] = m; }
function ptArMin(m) { return m ? 'بـ ' + arMin(m) : 'مع الوقت'; }
function ptHomePlay(e) {
  var pl = e.target.closest('[data-ptplay]');
  if (!pl) return false;
  var a = pl.dataset.ptplay.split(':');
  ptPreview(a[0], a[1]);
  return true;
}
/* ================= تشغيل التنبيهات في الخلفية =================
   أندرويد بيوقف تنبيهات التطبيقات اللي مش بتتفتح كتير، وموبايلات شاومي
   وأوبو وسامسونج بتقفل التطبيق من نفسها بعد شوية. الشاشة دي بتقول
   للمستخدم بالظبط يعمل إيه على موبايله، وبتفتحله الإعدادات من زرار. */
function battBrand() {
  var ua = '';
  try { ua = String(navigator.userAgent || ''); } catch (e) { ua = ''; }
  var m = ua.toLowerCase();
  if (/redmi|poco|xiaomi|mi[- ]?[0-9]|m2[0-9]|m3[0-9]/.test(m)) return 'xiaomi';
  if (/sm-|samsung|galaxy/.test(m)) return 'samsung';
  if (/cph[0-9]|oppo|realme|rmx/.test(m)) return 'oppo';
  if (/vivo|iqoo/.test(m)) return 'vivo';
  if (/huawei|honor|lya-|ane-/.test(m)) return 'huawei';
  if (/infinix|tecno|itel/.test(m)) return 'tecno';
  return '';
}
var BATT_GUIDE = {
  xiaomi: ['شاومي / ريدمي (MIUI · HyperOS)',
    'الإعدادات ← التطبيقات ← إدارة التطبيقات ← المكتبة الشاملة ← «التشغيل التلقائي»: شغّله.',
    'في نفس الشاشة: «توفير البطارية» ← «بلا قيود».',
    'الإعدادات ← البطارية ← توفير البطارية ← المكتبة الشاملة ← «بلا قيود».',
    'من قايمة التطبيقات الأخيرة: اسحب كارت المكتبة لتحت واقفل القفل.'],
  samsung: ['سامسونج (One UI)',
    'الإعدادات ← التطبيقات ← المكتبة الشاملة ← البطارية ← «غير مقيد».',
    'الإعدادات ← البطارية ← حدود استخدام الخلفية: شيل المكتبة من «التطبيقات النايمة».',
    'من قايمة التطبيقات الأخيرة: اضغط مطوّل على الكارت واختار «تثبيت». '],
  oppo: ['أوبو / ريلمي (ColorOS)',
    'الإعدادات ← البطارية ← استهلاك الطاقة في الخلفية ← المكتبة الشاملة ← «اسمح بالنشاط في الخلفية».',
    'الإعدادات ← التطبيقات ← إدارة التطبيقات ← المكتبة الشاملة ← «التشغيل التلقائي»: شغّله.',
    'من قايمة التطبيقات الأخيرة: اسحب لتحت على الكارت واقفل القفل.'],
  vivo: ['فيفو (Funtouch · OriginOS)',
    'الإعدادات ← البطارية ← استهلاك الطاقة في الخلفية ← المكتبة الشاملة ← «تشغيل عالي».',
    'الإعدادات ← التطبيقات ← المكتبة الشاملة ← «التشغيل التلقائي» و«التشغيل في الخلفية»: شغّلهم.'],
  huawei: ['هواوي / هونر (EMUI · MagicOS)',
    'الإعدادات ← البطارية ← تشغيل التطبيقات ← المكتبة الشاملة ← «إدارة يدوية»، وشغّل التلات خيارات.',
    'الإعدادات ← التطبيقات ← المكتبة الشاملة ← البطارية ← «تشغيل في الخلفية»: اسمح.'],
  tecno: ['إنفينكس / تكنو / آيتل',
    'الإعدادات ← التطبيقات ← المكتبة الشاملة ← البطارية ← «بدون قيود» أو «اسمح بالنشاط في الخلفية».',
    'من قايمة التطبيقات الأخيرة: اقفل التطبيق بالقفل عشان النظام ما يقفلوش.'],
  '': ['أندرويد',
    'الإعدادات ← التطبيقات ← المكتبة الشاملة ← البطارية ← «غير مقيد».']
};
function battGuideView() {
  setTitle('تشغيل التنبيهات في الخلفية'); setBack(true);
  var g = BATT_GUIDE[battBrand()] || BATT_GUIDE[''];
  var html = '<div class="ptwarn"><div class="ptwline">' +
    'أندرويد بيوقف تنبيهات التطبيقات اللي مش بتتفتح كتير، وبعض الموبايلات بتقفل التطبيق من نفسها. ' +
    'الخطوات اللي تحت بتخلي التنبيهات توصل من غير ما تفتح التطبيق.</div></div>';
  html += '<div class="rows">';
  html += row('data-battdo="exempt"', 'استثناء من توفير البطارية', 'بيفتح شاشة النظام — اختار «السماح»', null, 'lvbook', 'button');
  html += row('data-battdo="notif"', 'إعدادات إشعارات التطبيق', 'للتأكد إن الإشعارات مفعّلة', null, 'lvbook', 'button');
  html += '</div>';
  html += '<div class="sett" style="margin-top:16px">' + esc(g[0]) + '</div>';
  html += '<div class="ptwarn">';
  for (var i = 1; i < g.length; i++) html += '<div class="ptwline">' + ar(i) + '. ' + esc(g[i]) + '</div>';
  html += '</div>';
  view.innerHTML = html;
  view.onclick = function (e) {
    e.stopPropagation();
    var t = e.target.closest('[data-battdo]');
    if (!t || !window.Android) return;
    if (t.dataset.battdo === 'exempt') {
      if (window.Android.askBatteryExemption) window.Android.askBatteryExemption();
    } else if (window.Android.openChannelSettings) {
      window.Android.openChannelSettings('daily');
    } else if (window.Android.askNotificationPermission) {
      window.Android.askNotificationPermission();
    }
  };
}
window.battGuideView = battGuideView;   /* النسخة اللي في app-rest محتاجاها */
function ptSettingsHome() {
  var d = ptState();
  setTitle('إعدادات حساب الصلاة'); setBack(true);
  var html = '';
  var st = ptStatus();
  if (st.length) {
    html += '<div class="ptwarn">';
    st.forEach(function (x) { html += '<div class="ptwline" data-ptw="' + x[0] + '">' + esc(x[1]) + '</div>'; });
    html += '</div>';
  }
  html += '<div class="rows">' + ptOnOffRow('data-ptset="notify"', 'التنبيه قبل الصلاة', d.notify ? 'مفعّل' : 'متوقف', !!d.notify);
  html += '<div class="row lv" data-ptset="place"><div class="lvmain"><span class="lvt">المكان</span><span class="lvs">' +
    esc(ptCoords(d).name) + '</span></div><span class="chev">‹</span></div>';
  html += '<div class="row lv" data-ptset="method"><div class="lvmain"><span class="lvt">طريقة الحساب</span><span class="lvs">' +
    esc((window.PRAY.METHODS[d.method] || {}).name || '') + '</span></div><span class="chev">‹</span></div>';
  html += '<div class="row lv" data-ptset="prayers"><div class="lvmain"><span class="lvt">إعدادات كل صلاة</span><span class="lvs">' +
    PRAYERS.filter(function (pr) { return d.on[pr[0]]; }).map(function (pr) { return pr[1]; }).join(' · ') +
    ' — لكل صلاة إعدادها وحدها</span></div><span class="chev">‹</span></div>';
  html += '</div>';
  html += '<div class="rows" style="margin-top:14px">';
  html += '<div class="row lv" data-ptset="pre"><div class="lvmain"><span class="lvt">التنبيه قبل الصلاة</span><span class="lvs">' +
    ar(PRAYERS.filter(function (pr) { return d.pre[pr[0]]; }).length) + ' من ' + ar(PRAYERS.length) +
    ' · افتراضي قبلها بـ ' + arMin(d.preMin.fajr || 15) + '</span></div>' +
    ptPlayChip('pre', 'fajr') + '<span class="chev">‹</span></div>';
  html += '</div>';
  html += '<div class="rows" style="margin-top:14px">';
  html += ptOnOffRow('data-ptpost="1"', 'أذكار بعد الصلاة', 'إشعار بعد كل صلاة يفتح أذكارها · بعد ' + arMin(ptPostMin(d)), !!d.post);
  html += '</div>';
  html += '<div class="rows" style="margin-top:14px">';
  html += '<div class="row lv" data-ptset="sound"><div class="lvmain"><span class="lvt">الصوت العام</span><span class="lvs">' +
    (d.sound ? 'مفعّل' : 'صامت') + (d.silent ? ' · يشتغل في الوضع الصامت' : '') + '</span></div><span class="chev">‹</span></div>';
  html += '</div>';
  html += '<div class="rows" style="margin-top:14px">';
  html += '<div class="row lv" data-ptguide="1"><div class="lvmain"><span class="lvt">تشغيل التنبيهات في الخلفية</span><span class="lvs">' +
    'خطوات موبايلك بالظبط عشان التنبيهات ماتتوقفش لوحدها</span></div><span class="chev">‹</span></div>';
  html += '</div>';
  view.innerHTML = html;
  view.onclick = function (e) {
    e.stopPropagation();          /* ضغطة الصف لا تطلع لعنصر أب */
    if (ptHomePlay(e)) return;
    var w = e.target.closest('[data-ptw]');
    if (w) {
      if (!window.Android) return;
      /* perm: لو المستخدم رفض قبل كده الطلب مابيظهرش تاني، فبنفتحله شاشة
         إشعارات التطبيق نفسها بدل ما ننده طلب مش هيعمل حاجة */
      if (w.dataset.ptw === 'perm') {
        if (window.Android.openChannelSettings) window.Android.openChannelSettings('daily');
        else if (window.Android.askNotificationPermission) window.Android.askNotificationPermission();
      }
      else if (w.dataset.ptw === 'exact') window.Android.askExactAlarm();
      else if (w.dataset.ptw === 'batt') push(battGuideView, 'تشغيل التنبيهات في الخلفية');
      return;
    }
    if (e.target.closest('[data-ptguide]')) return push(battGuideView, 'تشغيل التنبيهات في الخلفية');
    if (e.target.closest('[data-ptpost]')) {
      var dp = ptState();
      dp.post = dp.post ? 0 : 1;
      localStorage.setItem('pt', JSON.stringify(dp));
      ptPush(dp);
      ptSettingsHome();
      return;
    }
    var b = e.target.closest('[data-ptset]');
    if (b) return push(function () { ptSetting(b.dataset.ptset); }, 'إعدادات حساب الصلاة');
  };
}
function ptSetting(which, arg) {
  var d = ptState();
  setTitle('إعدادات حساب الصلاة'); setBack(true);
  var html = '';
  if (which === 'notify') {
    html = '<div class="rows"><div class="row lv" data-ptdo="notify-on"><div class="lvmain"><span class="lvt">' +
      (d.notify ? 'إيقاف التنبيهات' : 'تشغيل التنبيهات') + '</span><span class="lvs">' +
      (d.notify ? 'ستتوقف التنبيهات' : 'ستُطلب الإشعارات والموقع الآن') + '</span></div></div></div>';
  } else if (which === 'place') {
    html = '<div class="rows">';
    CITIES.forEach(function (c) { html += row('data-ptcity="' + esc(c[0]) + '"', esc(c[0]), '', d.city === c[0] ? '✓' : null, 'lvbook'); });
    html += '</div>';
  } else if (which === 'method') {
    html = '<div class="rows">';
    Object.keys(window.PRAY.METHODS).forEach(function (k) {
      html += row('data-ptmethod="' + k + '"', esc(window.PRAY.METHODS[k].name), '', d.method === k ? '✓' : null, 'lvbook');
    });
    html += '</div>';
  } else if (which === 'sound') {
    html = '<div class="rows">';
    html += row('data-ptsound="1"', 'مفعّل', 'تنبيه بصوت', d.sound ? '✓' : null, 'lvbook');
    html += row('data-ptsound="0"', 'صامت', 'تنبيه بلا صوت', !d.sound ? '✓' : null, 'lvbook');
    html += '</div>';
    html += ptSilentRow(d);
  } else if (which === 'prayers') {
    html = '<div class="rows">';
    PRAYERS.forEach(function (pr) {
      var p = pr[0], bits = [];
      if (d.pre[p]) bits.push('قبلها ' + arMin(d.preMin[p]));
      html += '<div class="row lv" data-ptprayer="' + p + '"><div class="lvmain"><span class="lvt">' + pr[1] + '</span><span class="lvs">' +
        (d.on[p] ? (bits.join(' · ') || 'مفيش تنبيه') : 'الصلاة متوقفة') + '</span></div><span class="chev">‹</span></div>';
    });
    html += '</div>';
  } else if (which === 'prayer') {
    html = ptPagePrayer(d, arg || 'fajr');
  } else if (which === 'pre') {
    html = ptPageKind(d, which);
  } else {
    html = ptPageSound(d);
  }
  view.innerHTML = html;
  ptWire(which, arg);
}
function ptSilentRow(d) {
  return '<div class="row lv" data-ptsilent="1" style="margin-top:14px"><div class="lvmain"><span class="lvt">الصوت في الوضع الصامت</span><span class="lvs">' +
    (d.silent ? 'يشتغل حتى لو الهاتف صامت' : 'مقفول: لو الهاتف صامت أو على الاهتزاز مفيش صوت') +
    '</span></div><span class="lvcount">' + (d.silent ? 'مفعّل' : 'مقفول') + '</span></div>';
}
function ptPagePrayer(d, p) {
  var nm = ptPrayerName(p), kind = 'pre';
  var html = '<div class="rows">' + ptOnOffRow('data-pton="' + p + '"', 'تفعيل ' + nm, 'تنبيه قبل الصلاة', !!d.on[p]) + '</div>';
  html += '<div class="rows" style="margin-top:14px">' + ptOnOffRow('data-ptgen="pre:' + p + '"', 'التنبيه قبل الصلاة', ptArMin(d.preMin[p]), !!d.pre[p]);
  html += '<div class="row set"><div><div class="sett">المدة قبل الصلاة</div><div class="fontchips" style="margin-top:8px">';
  [5, 10, 15, 20, 30, 45, 60].forEach(function (m) {
    html += '<button class="fontchip' + (d.preMin[p] === m ? ' sel' : '') + '" data-ptmin="' + kind + ':' + p + ':' + m + '">' + arMin(m) + '</button>';
  });
  return html + '</div></div></div></div>';
}
function ptPageKind(d) {
  return '<div class="rows">' + PRAYERS.map(function (pr) {
    return ptOnOffRow('data-ptgen="pre:' + pr[0] + '"', pr[1], ptArMin(d.preMin[pr[0]]), !!d.pre[pr[0]]);
  }).join('') + '</div>';
}
function ptPageSound(d) {
  return '<div class="rows">' +
    row('data-ptsound="1"', 'مفعّل', 'تنبيه بصوت', d.sound ? '✓' : null, 'lvbook') +
    row('data-ptsound="0"', 'صامت', 'تنبيه بلا صوت', !d.sound ? '✓' : null, 'lvbook') +
    '</div>' + ptSilentRow(d);
}
function ptWire(which, arg) {
  function save(d) { ptSave(d); if (d.notify) ptPush(d); }
  function again() { ptSetting(which, arg); }
  view.onclick = function (e) {
    e.stopPropagation();          /* كل صف مستقل: الضغطة على عنصر واحد تنفّذ عنصرًا واحدًا */
    if (ptHomePlay(e)) return;
    var t;
    if ((t = e.target.closest('[data-ptgen]'))) {
      var d1 = ptState(), a1 = t.dataset.ptgen.split(':');
      ptKindToggle(d1, a1[0], a1[1]); save(d1); return again();
    }
    if ((t = e.target.closest('[data-pton]'))) {
      var d2 = ptState(), p2 = t.dataset.pton;
      d2.on[p2] = d2.on[p2] ? 0 : 1; save(d2); return again();
    }
    if ((t = e.target.closest('[data-ptmin]'))) {
      var d3 = ptState(), a3 = t.dataset.ptmin.split(':');
      ptMinSet(d3, a3[0], a3[1], +a3[2]); save(d3); return again();
    }
    if ((t = e.target.closest('[data-ptsilent]'))) {
      var d8 = ptState(); d8.silent = d8.silent ? 0 : 1; save(d8); return again();
    }
    if ((t = e.target.closest('[data-ptprayer]'))) {
      var pp = t.dataset.ptprayer;
      return push(function () { ptSetting('prayer', pp); }, 'إعدادات حساب الصلاة');
    }
    if ((t = e.target.closest('[data-ptdo],[data-ptcity],[data-ptmethod],[data-ptsound]'))) {
      var d9 = ptState();
      if (t.dataset.ptdo === 'notify-on') {
        d9.notify = !d9.notify; ptSave(d9);
        if (d9.notify && window.Android) {
          if (window.Android.askNotificationPermission) window.Android.askNotificationPermission();
          if (window.Android.askExactAlarm) window.Android.askExactAlarm();
          ptPush(d9);
        } else if (window.Android && window.Android.cancelPrayerSchedule) window.Android.cancelPrayerSchedule();
        return back();
      }
      if (t.dataset.ptcity) d9.city = t.dataset.ptcity;
      else if (t.dataset.ptmethod) d9.method = t.dataset.ptmethod;
      else if (t.dataset.ptsound) d9.sound = t.dataset.ptsound === '1';
      ptSave(d9); if (d9.notify) ptPush(d9); back();
    }
  };
}

/* ================= المعجم + البحث داخل الموضوع =================
   خانة واحدة فوق الموضوع: بتبحث في نص الموضوع اللي قدامك، ولو الكلمة عايزة معنى
   بتفتح نافذة صغيرة فوق نفس الصفحة. المعجم بيتنزّل مع تحديث المحتوى وبيتفك
   حزمة الحرف عند أول بحث فيه، مش كله مرة واحدة. */
var DICT_TASH = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
function dictNorm(w) {
  var t = String(w || '').replace(DICT_TASH, '').trim();
  t = t.replace(/[أإآٱ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  return t.replace(/\s+/g, ' ');
}
var DICT_CACHE = {};
/* معاني كلمات القرآن والغريب — المفردات للراغب الأصفهاني (حزمة packs/dict/fff.json.xz) */
var GHAREEB = null;
function ghareebGet() {
  if (GHAREEB !== null) return GHAREEB;
  if (window.Android && window.Android.packRead) {
    try {
      var t = window.Android.packRead('packs/dict/fff.json.xz');
      if (t) { GHAREEB = JSON.parse(t); return GHAREEB; }
    } catch (e) { }
    GHAREEB = false; return GHAREEB;
  }
  GHAREEB = loadJS('data/dictjs/fff.js').then(function () {
    var b64 = window.GHAREEBZ;
    if (typeof b64 !== 'string' || b64.length < 8) return false;
    window.GHAREEBZ = null;
    return gunzipText(b64bytes(b64)).then(function (t) { return JSON.parse(t); });
  }).catch(function () { return false; }).then(function (g) { GHAREEB = g; return g; });
  return GHAREEB;
}
function ghareebNorm(w) {
  return (w || '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '').replace(/\s+/g, ' ').trim();
}
function ghareebLookup(word, root) {
  return Promise.resolve(ghareebGet()).then(function (g) {
    if (!g || !g.entries) return null;
    var cands = [], i;
    if (word) cands.push(ghareebNorm(word));
    if (root) cands.push(ghareebNorm(root));
    for (i = 0; i < cands.length; i++) {
      var k = cands[i];
      if (!k) continue;
      if (g.entries[k]) return { key: k, text: g.entries[k], src: g.src };
      if (k.indexOf('ال') === 0 && g.entries[k.slice(2)]) return { key: k.slice(2), text: g.entries[k.slice(2)], src: g.src };
    }
    return null;
  });
}

var DICTP = {};
/* المعجم بيتحمّل كسكربت عادي من أصول الحزمة: مفيش fetch ولا XHR ولا فك ضغط في الـJS */
function dictScript(key) {
  if (DICTP[key]) return DICTP[key];
  return DICTP[key] = loadJS('data/dictjs/' + key + '.js').then(function () {
    var b64 = window.DICTGZ && window.DICTGZ[key];
    if (typeof b64 !== 'string' || b64.length < 8) return null;
    try { window.DICTGZ[key] = null; } catch (e) { }
    return gunzipText(b64bytes(b64)).then(function (t) { return JSON.parse(t); });
  }).catch(function () { return null; });
}
function dictBucket(letter, key) {
  var enc = /^[\u0621-\u064A]$/.test(letter) ? letter.charCodeAt(0).toString(16) : 'other';
  var id = enc, suffix = '';
  if (letter === 'ا' || letter === 'و') {
    var h = 0;
    for (var j = 0; j < key.length; j++) h = (h * 31 + key.charCodeAt(j)) & 15;
    suffix = '-' + h.toString(16); id += suffix;
  }
  if (DICT_CACHE[id] !== undefined) return DICT_CACHE[id];
  /* في التطبيق: الحزمة المنزّلة تُقرأ من مجلد المحتوى (XZ). في المتصفح: سكربت. */
  if (window.Android && window.Android.packRead) {
    var arr = null;
    try {
      var txt = window.Android.packRead('packs/dict/' + id + '.json.xz');
      if (txt) arr = JSON.parse(txt);
    } catch (e) { arr = null; }
    if (arr) { DICT_CACHE = {}; DICT_CACHE[id] = arr; return arr; }
    return null;
  }
  var pr = dictScript(id).then(function (a) {
    if (a) { DICT_CACHE = {}; DICT_CACHE[id] = a; }
    return a;
  });
  DICT_CACHE[id] = pr;
  return pr;
}

async function dictFind(word) {
  var n = dictNorm(word);
  if (!n) return null;
  var first = n.charAt(0);
  var rows = await dictBucket(/[\u0621-\u064A]/.test(first) ? first : '_other', n);
  if (!rows) rows = [];   /* مفيش حزمة للحرف ده: بندوّر بالمادة تحت */
  var exact = [], seenDef = {};
  var collect = function (rows, key) {
  for (var i = 0; i < rows.length; i++) {
    var hn = dictNorm(rows[i][0]);
    if (hn === key) {
      var direct = dictClean(rows[i][1], rows[i][0]);
      if (direct && !Object.prototype.hasOwnProperty.call(seenDef, direct)) { seenDef[direct] = 1; exact.push([rows[i][0], direct, rows[i][2]]); }
    }
  }
  };
  collect(rows, n);
  if (!exact.length && n.length > 2) {
    var alt = n.indexOf('ال') === 0 && n.length > 4 ? n.slice(2) : 'ال' + n;
    collect((await dictBucket(alt.charAt(0), alt)) || [], alt);
  }
  /* «الكفاف» كمان بتجيب مداخل «كفاف» من باقي المعاجم */
  if (exact.length && n.indexOf('ال') === 0 && n.length > 4) {
    collect((await dictBucket(n.charAt(2), n.slice(2))) || [], n.slice(2));
  }
  /* مفيش مدخل بالكلمة زي ما هي: بندوّر بالمادة (الجذر) — يتثاقل ← تثاقل ← ثاقل ← ثقل */
  var rootUsed = '';
  if (!exact.length) {
    var cands = glossRootForms(n).filter(function (x) { return x !== n && x.length >= 3; });
    /* كفافًا ← كفاف: ألف التنوين في الآخر */
    if (n.length > 4 && n.slice(-1) === 'ا') cands.push(n.slice(0, -1));
    /* اثّاقلتم ← اثاقل ← ثاقل ← ثقل: بنشيل حرف البداية كمان (همزة/تاء/ميم الفعل) */
    var extra = [];
    for (var ei = 0; ei < cands.length; ei++) {
      var cc = cands[ei];
      if (cc.length < 4) continue;
      var t = cc.slice(1);
      extra.push(t);
      for (var wi = 1; wi < t.length - 1; wi++) {
        if ('اوي'.indexOf(t.charAt(wi)) >= 0) { extra.push(t.slice(0, wi) + t.slice(wi + 1)); break; }
      }
    }
    cands = cands.concat(extra);
    var bestKey = '', bestRows = [], bestScore = 0;
    for (var ci = 0; ci < cands.length; ci++) {
      var c = cands[ci];
      /* المعاجم كتير منها بيدخل الكلمة بأداة التعريف: كناف ← الكنف */
      var keys = [c, 'ال' + c];
      var got = [], seen2 = {};
      for (var ki = 0; ki < keys.length; ki++) {
        var kk = keys[ki];
        var rows2 = await dictBucket(kk.charAt(0), kk);
        if (!rows2) continue;
        for (var ri = 0; ri < rows2.length; ri++) {
          if (dictNorm(rows2[ri][0]) === kk) {
            var dd = dictClean(rows2[ri][1], rows2[ri][0]);
            if (dd && !Object.prototype.hasOwnProperty.call(seen2, dd)) { seen2[dd] = 1; got.push([rows2[ri][0], dd, rows2[ri][2]]); }
          }
        }
      }
      /* المادة الأقرب هي اللي ليها أكتر مداخل، وعند التساوي الأقصر */
      if (got.length > bestScore || (got.length && got.length === bestScore && c.length < bestKey.length)) {
        bestScore = got.length; bestKey = c; bestRows = got;
      }
    }
    if (bestScore) { exact = bestRows; rootUsed = bestKey.replace(/^ال/, '') || bestKey; }
  }
  /* نعرض من كل معجم بالتناوب، مش كل النتايج من معجم واحد */
  var order = function (list) {
    var bySrc = {}, srcs = [], out = [], i;
    for (i = 0; i < list.length; i++) {
      var s = list[i][2] || '';
      if (!bySrc[s]) { bySrc[s] = []; srcs.push(s); }
      bySrc[s].push(list[i]);
    }
    var r = 0, more = true;
    while (more && out.length < 10) {
      more = false;
      for (var k = 0; k < srcs.length; k++) { if (bySrc[srcs[k]][r]) { out.push(bySrc[srcs[k]][r]); more = true; } }
      r++;
    }
    return out;
  };
  return { missing: false, exact: order(exact).slice(0, 10), near: [], root: rootUsed };
}
function dictClean(t, head) {
  var src = String(t || '').replace(/\r\n?/g, '\n').replace(/^\s*\[[^\]]{0,24}\]\.?\s*/, '');
  var lines = src.split('\n'), result = [];
  var grammar = /^(?:فعل|اسم|مصدر|لازم|متعد[يٍّ]?|جمع|مفرد|صفة|ضمير|حرف|مؤنث|مذكر)(?:$|[\s:،؛])/;
  var grammarLine = /^(?:مصدر|جمع|مفرد|مؤنث|مذكر|المصدر|الجمع|المفرد)(?:$|[\s:،؛])/;
  lines.forEach(function (line) {
    var v = line.trim().replace(/^[•\u2022]\s*/, '').replace(/^[0-9٠-٩]+\s*[.\-–)]\s*/, '');
    v = v.replace(/\(([^()]{1,80})\)|\[([^\[\]]{1,80})\]/g, function (all, a, b) {
      return grammar.test(dictNorm(a || b)) ? '' : all;
    }).replace(/^[.:،؛\s]+/, '');
    var plain = dictNorm(v);
    if (!v || grammarLine.test(plain) || /^[\u0600-\u06ff\s،]+[.:]?$/.test(v) && /(?:^|[\s،])مصدر(?:\s|$)/.test(plain) && !/[:"«]/.test(v)) return;
    if (/(?:^|[\s،])(?:مصدر|مشتق|جذر|جمع|مفرد)(?:[\s:،]|$)/.test(plain) && !/[:：]/.test(v)) return;
    var colon = v.indexOf(':');
    if (colon > 0 && /^["«]/.test(v) && /["»]\s*$/.test(v.slice(0, colon))) v = v.slice(colon + 1).trim();
    if (v && result.indexOf(v) < 0) result.push(v);
  });
  return result.join('\n').trim();
}
var DICTSEQ = 0;
/* تنزيل المعجم مرة واحدة: نفس مسار تحديث المحتوى (استكمال + شريط تقدّم) */
function dictDownloadStart() {
  if (!(window.Android && window.Android.updateContent)) {
    var el = document.querySelector('#dictPop .dictroot');
    if (el) el.textContent = 'التنزيل بيشتغل جوه التطبيق بس.';
    return false;
  }
  var M = window.DICTMAN;
  if (!M || !M.files) return false;
  if (!window.DICTMAN_LOADED) { loadJS('data/dictman.js').then(function () { window.DICTMAN_LOADED = 1; dictDownloadStart(); }); return true; }
  var spec = { version: 'dict-' + (M.version || '1'), files: {} };
  Object.keys(M.files).forEach(function (k) { spec.files[k] = M.files[k]; });
  try { updProgShow(); } catch (e) { }
  try { window.Android.updateContent(M.base, JSON.stringify(spec)); }
  catch (e) { return false; }
  return true;
}

function dictCloseAll() {
  DICTSEQ++;
  var b = document.getElementById('dictPop');
  if (b) b.remove();
}
async function dictPop(word) {
  var my = ++DICTSEQ;
  var old = document.getElementById('dictPop');
  if (old) old.remove();
  var r = await dictFind(word);
  if (my !== DICTSEQ) return;          /* اتقفلت وهو لسه بيحمّل: ما نفتحهاش تاني */
  var gh = await ghareebLookup(word, r && r.root);
  if (my !== DICTSEQ) return;
  var box = document.createElement('div');
  box.id = 'dictPop';
  box.className = 'dictpop';
  box.dir = 'rtl';
  var h = '<div class="dicthead"><span>' + esc(word.replace(DICT_TASH, '')) + '</span><button class="dictx" id="dictClose">✕</button></div>';
  if (!r) h += '<div class="dictbody">اكتب كلمة الأول.</div>';
  else if (r.missing) h += '<div class="dictbody"><div class="dictroot">المعجم مش منزّل على الجهاز</div>' +
    '<div style="margin:6px 0 10px">بينزل مرة واحدة (حوالي ٥ ميجا) وبعد كده يشتغل من غير نت خالص.</div>' +
    '<button class="more" id="dictGet">نزّل المعجم</button></div>';
  else if (!r.exact.length && !r.near.length && !gh) h += '<div class="dictbody">مفيش معنى للكلمة دي في المعجم.</div>';
  else {
    h += '<div class="dictbody">';
    if (r.root) h += '<div class="dictroot">المادة: ' + esc(r.root) + '</div>';
    var list = (r.exact.length ? r.exact : r.near).slice();
    if (gh) list = [[gh.key, gh.text, gh.src]].concat(list);
    list.forEach(function (e) {
      h += '<div class="dictent"><div class="dictm">' + esc(e[1]) + '</div>' +
        '<div class="dictsrc">' + esc(e[2] || '') + '</div></div>';
    });
    if (!r.exact.length) h += '<div class="dictsrc">أقرب كلمة لللي كتبته.</div>';
    h += '</div>';
  }
  box.innerHTML = h;
  view.appendChild(box);
  var cl = document.getElementById('dictClose');
  if (cl) {
    cl.onclick = function (ev) { ev.preventDefault(); ev.stopPropagation(); dictCloseAll(); };
    cl.addEventListener('pointerdown', function (ev) { ev.preventDefault(); ev.stopPropagation(); dictCloseAll(); });
  }
  box.onclick = function (e) { if (e.target === box) { e.stopPropagation(); dictCloseAll(); } };
  var gb = document.getElementById('dictGet');
  if (gb) gb.onclick = function (ev) { ev.stopPropagation(); dictDownloadStart(); };
}
/* البحث في نص الموضوع: تلوين كل مرة وردّك لأول واحدة */
var TMARKS = [];
function topicClearMarks() {
  TMARKS.forEach(function (m) {
    try {
      var t = document.createTextNode(m.textContent);
      var par = m.parentNode;
      if (par) { par.replaceChild(t, m); par.normalize(); }
    } catch (e) { }
  });
  TMARKS = [];
}
function topicFind(word, selector) {
  topicClearMarks();
  var q = String(word || '').trim();
  if (!dictNorm(q)) return 0;
  var roots = view.querySelectorAll(selector);
  if (!roots.length) return 0;
  var nodes = [], n;
  Array.prototype.forEach.call(roots, function (root) {
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
    while ((n = walker.nextNode())) if (n.nodeValue && dictNorm(n.nodeValue).indexOf(dictNorm(q)) >= 0) nodes.push(n);
  });
  var count = 0;
  nodes.forEach(function (node) {
    var txt = node.nodeValue, key = '', offsets = [];
    for (var i = 0; i < txt.length; i++) {
      var ch = /\s/.test(txt[i]) ? ' ' : dictNorm(txt[i]);
      if (!ch || (ch === ' ' && key.slice(-1) === ' ')) continue;
      offsets.push(i); key += ch;
    }
    var needle = dictNorm(q), start = 0, cursor = 0, pos;
    if (!needle) return;
    var frag = document.createDocumentFragment();
    while ((pos = key.indexOf(needle, start)) !== -1) {
      var begin = offsets[pos], end = offsets[pos + needle.length - 1] + 1;
      while (end < txt.length && !/\s/.test(txt[end]) && !dictNorm(txt[end])) end++;
      frag.appendChild(document.createTextNode(txt.slice(cursor, begin)));
      var mk = document.createElement('mark'); mk.className = 'tmark'; mk.textContent = txt.slice(begin, end);
      frag.appendChild(mk); TMARKS.push(mk); count++; cursor = end; start = pos + needle.length;
    }
    if (!cursor) return;
    frag.appendChild(document.createTextNode(txt.slice(cursor)));
    node.parentNode.replaceChild(frag, node);
  });
  if (TMARKS.length) { try { TMARKS[0].scrollIntoView({ block: 'center' }); } catch (e) { } }
  return count;
}
/* الشريط: عنوان الباب فوق يمين (بلون مختلف، بيفتح الباب) + خانة البحث/المعجم */
function topicBar(crumb, selector) {
  var v = document.getElementById('view');
  if (!v || !selector || v.querySelector('.tsearchbar')) return;
  var hasBody = v.querySelector(selector);
  if (!hasBody) return;
  var parentLabel = crumb ? crumb.label : '';
  var bar = document.createElement('div');
  bar.className = 'tsearchbar';
  bar.dir = 'rtl';
  bar.innerHTML = '<button class="tcrumb"' + (parentLabel ? '' : ' hidden') + ' id="tCrumb">' + esc(parentLabel) + '</button>' +
    '<span class="tsearchbox"><input id="tSearch" type="search" autocomplete="off" placeholder="ابحث في الموضوع أو اكتب كلمة">' +
    '<button id="tGo" aria-label="بحث">بحث</button></span>';
  v.insertBefore(bar, v.firstChild);
  var inp = document.getElementById('tSearch'), go = document.getElementById('tGo'), cr = document.getElementById('tCrumb');
  var run = function () {
    var w = inp ? inp.value : '';
    topicFind(w, selector);
    if (w && w.trim() && !/\s/.test(w.trim())) dictPop(w.trim());
  };
  if (go) go.onclick = run;
  if (inp) inp.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); run(); } };
  if (cr && crumb) cr.onclick = crumb.open;
}


function tafsirNotYet() {
  setTitle('التفسير'); setBack(true);
  view.innerHTML = '<div class="emptyline">نصوص التفسير لم تُضمَّن في هذا البناء بعد.</div>';
}
/* ===== أحاديث لا تصح ===== */
var NASIH_ON_HOME = false;
function nasihReady() { return !!(window.NASIH && (window.NASIH.rows || []).length); }
var NASIH_TRIED = false;
function nasihLoad() {
  if (nasihReady()) return Promise.resolve(window.NASIH);
  if (NASIH_TRIED) return Promise.resolve(window.NASIH || null);
  NASIH_TRIED = true;
  return loadJS('data/nasih.js').then(function () { return window.NASIH || null; }).catch(function () { return null; });
}
function nasihHome() {
  setTitle('أحاديث لا تصح'); setBack(true);
  var tok = NAV;
  var draw = function () {
    if (tok !== NAV) return;
    var D = window.NASIH;
    if (!D) { view.innerHTML = '<div class="emptyline">لم تُضمَّن هذه القائمة في هذا البناء.</div>'; return; }
    var html = '<div class="emptyline">أقوال تجري على الألسنة على أنها من كلام النبي ﷺ، وحكم أهل العلم عليها بلفظهم، مع موضع النقل من كتبهم.</div><div class="rows">';
    html += row('data-nall="1"', 'الكل', 'كل الأقوال في قائمة واحدة', ar(D.rows.length), 'lvbook');
    (D.topics || []).forEach(function (t) {
      html += row('data-nt="' + esc(t.name) + '"', esc(t.name), '', ar(t.n), 'lvbook');
    });
    html += '</div>';
    view.innerHTML = html;
    view.onclick = function (e) {
      var b = e.target.closest('[data-nt],[data-nall]'); if (!b) return;
      if (b.dataset.nall) return push(function () { nasihList(null); }, 'الكل');
      push(function () { nasihList(b.dataset.nt); }, b.dataset.nt);
    };
  };
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  nasihLoad().then(draw);
}
function nasihList(topic) {
  setTitle(topic || 'كل الأقوال'); setBack(true);
  if (tkNeed('nasih', function () { nasihList(topic); })) return;
  var tok = NAV;
  var draw = function () {
    if (tok !== NAV) return;
    var D = window.NASIH || { rows: [] };
    var rows = (D.rows || []).filter(function (r) { return !topic || (r.topics || []).indexOf(topic) >= 0; });
    if (!rows.length) { view.innerHTML = '<div class="emptyline">لا أقوال في هذا الموضوع.</div>'; return; }
    var html = '<div class="rows">';
    rows.forEach(function (r) {
      var say = tkField('nasih', 'qawl-' + r.n, 'saying', r.saying), rl = tkField('nasih', 'qawl-' + r.n, 'ruling', r.ruling);
      html += '<div class="nrow" data-n="' + r.n + '"><span class="nsay">' + saw(say) + '</span>' +
        '<span class="nrule">' + esc(rl) + '</span></div>';
    });
    html += '</div>';
    view.innerHTML = html;
    view.onclick = function (e) {
      var b = e.target.closest('[data-n]'); if (!b) return;
      var rec = rows.filter(function (x) { return String(x.n) === b.dataset.n; })[0];
      if (rec) push(function () { nasihEntry(rec); }, rec.saying.slice(0, 26));
    };
  };
  if (nasihReady()) return draw();
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  nasihLoad().then(draw);
}
function nasihEntry(r) {
  setTitle('قول'); setBack(true);
  if (tkNeed('nasih', function () { nasihEntry(r); })) return;
  var id = 'qawl-' + r.n;
  var say = tkField('nasih', id, 'saying', r.saying), rl = tkField('nasih', id, 'ruling', r.ruling),
    qt = tkField('nasih', id, 'quote', r.quote), nt = tkField('nasih', id, 'note', r.note);
  var html = '<div class="qblock"><div class="qhead">القول كما يجري على الألسنة</div>' +
    '<div class="qbody nsaying">' + saw(say) + '</div></div>';
  html += '<div class="qblock"><div class="qhead">الحكم</div>' +
    '<div class="qbody nrule">' + esc(rl) + '</div>' +
    (r.ruled_by ? '<div class="nsrc">قاله: ' + esc(r.ruled_by) + '</div>' : '') + '</div>';
  if (qt) html += '<div class="qblock"><div class="qhead">لفظه</div><div class="qbody nquote">' + saw(qt) + '</div></div>';
  /* سطر التخريج خرج من صفحة القول */
  if (nt) html += '<div class="qlab">إحالة</div><div class="qtakh">' + saw(nt) + '</div>';
  if (r.url && navigator.onLine !== false) {
    html += '<a class="fw-link" href="' + esc(r.url) + '" target="_blank" rel="noopener">افتح الصفحة في المكتبة الشاملة ‹</a>';
  }
  if ((r.topics || []).length) {
    html += '<div class="qlab qlabt">الموضوع</div><div class="tchips">' +
      r.topics.map(function (t) { return '<button class="tchip" data-nt2="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>';
  }
  view.innerHTML = html;
  view.onclick = function (e) {
    var b = e.target.closest('[data-nt2]'); if (!b) return;
    push(function () { nasihList(b.dataset.nt2); }, b.dataset.nt2);
  };
}

/* مطابقة البحث في السيرة: بلا تشكيل ولا همزات، في العنوان والنص وعناوين الأقسام ونصوصها */
function siraNormQ(t) {
  return stripD(String(t || '')).replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه');
}
/* البحث في السيرة على العناوين والمواضيع بس: عنوان الحدث، وعناوين أقسامه،
   واسم الفرع/العهد. الشرح والمتن مش داخلين في البحث.
   وبيغطي أحداث السيرة وعهود الخلفاء والأموية والعباسية كلها. */
var SIRABP = null, SIRAALL = null, SIRAHITS = [];
function siraBranchFiles() {
  var files = [];
  siraManifest().forEach(function (p) {
    (p.branches || []).forEach(function (b) { if (b.file && files.indexOf(b.file) < 0) files.push(b.file); });
  });
  return files;
}
function siraAllLoad() {
  if (SIRABP) return SIRABP;
  SIRABP = Promise.all(siraBranchFiles().map(function (f) { return loadJS(f).catch(function () { return null; }); }));
  return SIRABP;
}
function siraAllEvents() {
  if (SIRAALL) return SIRAALL;
  var out = [];
  siraEvents().forEach(function (e) { out.push({ ev: e, br: '' }); });
  siraManifest().forEach(function (p) {
    (p.branches || []).forEach(function (b) {
      ((window.SIRAEVB || {})[b.id] || []).forEach(function (e) {
        if (typeof siraNorm === 'function') siraNorm(e);
        out.push({ ev: e, br: b.title || '' });
      });
    });
  });
  SIRAALL = out;
  return out;
}
function siraHits(v) {
  var qn = sq(v), out = [];
  if (!qn) { SIRAHITS = []; return []; }
  siraAllEvents().forEach(function (o, i) {
    var e = o.ev, s = srchHit(sq(e.title), qn) * 3;
    if (!s && o.br) s = srchHit(sq(o.br), qn);
    var S = e.sections || [];
    for (var k = 0; k < S.length && s < 6; k++) {
      var hh = srchHit(sq(S[k].h || S[k].heading || ''), qn) * 2;
      if (hh > s) s = hh;
    }
    if (s) out.push({ ev: e, s: s, o: i });
  });
  srchSort(out);
  SIRAHITS = out.map(function (x) { return x.ev; });
  return SIRAHITS;
}
function seerahSearch(v) {
  setTitle(tkSiraLink('ui-search-title')); setBack(true);
  var draw = function () {
    var hits = siraHits(v);
    if (!hits.length) { view.innerHTML = '<div class="emptyline">لا حدث بهذه الكلمة.</div>'; return; }
    var html = '<div class="rows">';
    hits.forEach(function (x) {
      html += row('data-ev="' + esc(x.id) + '"', esc(tkTitle('seerah', x)), '<span class="dts">' + esc(siraMeta(x).join(' · ')) + '</span>', null, 'lvbook');
    });
    html += '</div>';
    view.innerHTML = html;
    view.onclick = function (e) {
      var b = e.target.closest('[data-ev]'); if (!b) return;
      var ev = siraEventById(b.dataset.ev);
      if (ev) push(function () { seerahEvent(ev); }, ev.title);
    };
  };
  var tok = NAV, go = function () { if (tok === NAV) draw(); };
  if (window.SEERAHEV && !tkSiraWait(go)) return go();
  if (window.SEERAHEV) return;
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  loadSeerah().then(go);
}
/* tags and themes are strings in some pages and arrays in others; both must search the same */
function adhJoin(x) { return Array.isArray(x) ? x.join(' ') : String(x || ''); }
function fiqhSearch(v) {
  setTitle('البحث في الفقه'); setBack(true);
  var draw = function () {
    var I = window.FIQHIDX || { babs: [] };
    var out = [];
    (I.babs || []).forEach(function (b) {
      var J = window.FIQHQMAP && window.FIQHQMAP[b.id];
      if (!J) return;
      (J.questions || []).forEach(function (q) {
        var hay = q.q + ' ' + q.a + ' ' + adhJoin(q.tags) + ' ' + adhJoin(q.themes);
        if (hay.indexOf(v) >= 0) out.push({ q: q, bab: b });
      });
    });
    if (!out.length) { view.innerHTML = '<div class="emptyline">لا مسائل بهذه الكلمة.</div>'; return; }
    /* العدد في العنوان هو العدد الحقيقي كله، والمسائل صفحة بصفحة حتى آخر واحدة */
    var FQPAGE = 40, st = { out: out, shown: Math.min(FQPAGE, out.length) };
    var fqHead = function () {
      var n = st.out.length, sh = st.shown;
      return '<h2 class="sect">' + (n > sh ? 'أول ' + ar(sh) + ' من ' + nMasala(n) : nMasala(n)) + '</h2>';
    };
    var fqRender = function () {
      var html = fqHead() + '<div class="rows">';
      st.out.slice(0, st.shown).forEach(function (o, i) {
        html += '<div class="qrow" data-fq="' + i + '"><span class="qnum">' + ar(i + 1) + '</span>' +
          '<span class="qtxt">' + esc(o.q.q) + '<span class="qbab">' + esc(o.bab.title) + '</span></span><span class="chev">‹</span></div>';
      });
      html += '</div>';
      var left = st.out.length - st.shown;
      if (left > 0) html += '<div class="searchrow"><button class="mode" data-fqmore="1">اعرض المزيد · بقي ' + nMasala(left) + '</button></div>';
      view.innerHTML = html;
    };
    fqRender();
    view.onclick = function (e) {
      if (e.target.closest('[data-fqmore]')) {
        st.shown = Math.min(st.shown + FQPAGE, st.out.length);
        fqRender();
        return;
      }
      var b = e.target.closest('[data-fq]'); if (!b) return;
      var o = st.out[+b.dataset.fq];
      if (o) push(function () { fiqhQ(o.q); }, 'مسألة');
    };
  };
  /* no navigation guard here: a search that silently gives up leaves the screen on «…» forever,
     which is what it did before. It draws when the data lands, and says so if it cannot. */
  if (window.FIQHQMAP) { draw(); return; }
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  fiqhLoadAll().then(function () { draw(); }, function () {
    view.innerHTML = '<div class="emptyline">تعذّر تحميل المسائل.</div>';
  });
}

// Every fiqh count is computed from the loaded question rows, never from a stored number.
function fiqhLoadAll() {
  if (window.FIQHQMAP) return Promise.resolve(window.FIQHQMAP);
  if (FIQHLP) return FIQHLP;
  /* ٢٥٥ ملف: بنحمّلهم ٨ في المرة بدل كلهم مرة واحدة، عشان الصفحة ماتتلجّش */
  FIQHLP = new Promise(function (resolve) {
    var start = function () {
      if (!window.FIQHIDX) { loadJS('data/fiqh_index.js').then(start, function () { resolve({}); }); return; }
      var map = {}, babs = (window.FIQHIDX.babs || []).slice(), i = 0;
      var step = function () {
        var batch = babs.slice(i, i + 8); i += 8;
        if (!batch.length) { window.FIQHQMAP = map; resolve(map); return; }
        var left = batch.length;
        batch.forEach(function (b) {
          var el = document.createElement('script');
          el.src = 'data/fiqh/' + b.id + '.js';
          var fin = function () {
            var J = window.FIQHQ;
            if (J && J.questions) J.questions.forEach(function (q) {
              if (!Array.isArray(q.tags)) q.tags = q.tags ? [String(q.tags)] : [];
              if (!Array.isArray(q.themes)) q.themes = q.themes ? [String(q.themes)] : [];
            });
            map[b.id] = J;
            if (--left === 0) setTimeout(step, 0);
          };
          el.onload = fin; el.onerror = fin;
          document.head.appendChild(el);
        });
      };
      step();
    };
    start();
  });
  return FIQHLP;
}
var FIQHLP = null;
function fiqhQCount(map, babId) {
  var J = map && map[babId];
  if (J && J.questions) return J.questions.length;
  var I = window.FIQHIDX;
  if (I && I.babs) for (var i = 0; i < I.babs.length; i++) if (I.babs[i].id === babId) return (+I.babs[i].count || 0);
  return 0;
}
function fiqhTopicCount(map, topicId) {
  var I = window.FIQHIDX || { babs: [] }, n = 0;
  (I.babs || []).forEach(function (b) { if (b.topic === topicId) n += fiqhQCount(map, b.id); });
  return n;
}

function fiqhTotal() {
  var I = window.FIQHIDX;
  if (!I) return 0;
  if (window.FIQHQMAP) {
    var n = 0;
    (I.babs || []).forEach(function (b) { n += fiqhQCount(window.FIQHQMAP, b.id); });
    return n;
  }
  return (I.topics || []).reduce(function (a, t) { return a + (+t.q_count || 0); }, 0);
}

function fiqhTopic(id) {
  var I = window.FIQHIDX || { topics: [], babs: [] };
  var t = (I.topics || []).filter(function (x) { return x.id === id; })[0] || {};
  setTitle(t.title || 'الفقه'); setBack(true);
  var tok = NAV;
  var draw = function (map) {
    if (tok !== NAV) return;
    I = window.FIQHIDX || I;
    t = (I.topics || []).filter(function (x) { return x.id === id; })[0] || t;
    setTitle(t.title || 'الفقه');
    var html = '<div class="rows">';
    (I.babs || []).filter(function (b) { return b.topic === id; }).forEach(function (b) {
      html += row('data-fb="' + esc(b.id) + '" data-file="' + esc(b.file) + '"', esc(b.title), esc(b.desc || ''), ar(fiqhQCount(map, b.id)), 'lvbook');
    });
    html += '</div>';
    view.innerHTML = html;
    view.onclick = function (e) {
      var b = e.target.closest('[data-fb]'); if (!b) return;
      push(function () { fiqhBab(b.dataset.fb, b.dataset.file); }, b.querySelector('.lvt').textContent);
    };
  };
  draw(window.FIQHQMAP || {});
  if (!window.FIQHQMAP) fiqhLoadAll().then(function () { if (tok === NAV) draw(window.FIQHQMAP || {}); }, function () {});
}
function fiqhBab(id, file) {
  setTitle(''); setBack(true);
  var draw = function () {
    var J = window.FIQHQ || {};
    if (J.id !== id) { view.innerHTML = '<div class="emptyline">لم يُحمَّل هذا الباب.</div>'; return; }
    setTitle(J.title || '');
    var ent = ((window.FIQHIDX || {}).babs || []).filter(function (x) { return x.id === id; })[0] || {};
    var html = '<div class="fbabdesc">' + esc(J.desc || '') + '</div>' +
      (ent.coverage ? '<div class="fbabcov">' + esc(ent.coverage) + '</div>' : '') + '<div class="rows">';
    (J.questions || []).forEach(function (q, i) {
      html += '<div class="qrow" data-q="' + esc(q.id) + '"><span class="qnum">' + ar(i + 1) + '</span><span class="qtxt">' + esc(q.q) + '</span><span class="chev">‹</span></div>';
    });
    html += '</div>';
    view.innerHTML = html;
    view.onclick = function (e) {
      var b = e.target.closest('[data-q]'); if (!b) return;
      var q = (J.questions || []).filter(function (x) { return x.id === b.dataset.q; })[0];
      if (q) push(function () { fiqhQ(q); }, 'مسألة');
    };
  };
  var tok = NAV;
  var go = function () { if (tok !== NAV) return; draw(); };
  window.FIQHQ = null;
  loadJS('data/fiqh/' + id + '.js').then(go);
}

/* Every dalil.kind gets its own heading. The دليل is the quoted thing and says
   what it is; «وجه الاستدلال» belongs to the وجه alone, never to the دليل. */
function dalilLabel(kind) {
  var k = String(kind || '').replace(/\s+/g, ' ').trim();
  if (!k) return 'الدليل';
  if (k === 'آية') return 'الدليل من القرآن';
  if (k === 'حديث') return 'الدليل من السنة';
  return 'الدليل — ' + k;
}
function fiqhQ(q) {
  setTitle('مسألة'); setBack(true);
  if (tkNeed('fiqh', function () { fiqhQ(q); })) return;
  var s = q.src || {}, d = q.dalil || {};
  var fq = tkField('fiqh', q.id, 'q', q.q), fa = tkField('fiqh', q.id, 'a', q.a),
    fd = tkField('fiqh', q.id, 'dalil', d.text), ft = tkField('fiqh', q.id, 'takhrij', d.takhrij),
    fw = tkField('fiqh', q.id, 'wajh', d.wajh), fk = tkField('fiqh', q.id, 'khilaf', q.khilaf);
  recPush({ k: 'q', sec: 'fiqh', d: q.id || fq, t: fq, o: q });
  var html = '<div class="qblock"><div class="qhead">السؤال</div><div class="qbody">' + esc(fq) + '</div></div>';
  html += '<div class="qblock"><div class="qhead">الجواب</div><div class="qbody">' + linkify(fa) + '</div></div>';
  if (q.img) html += '<div class="qblock qfig"><div class="qhead">الهيئة</div><img class="qimg" src="' + esc(q.img) + '" alt="' + esc(fq) + '" loading="lazy" decoding="async"></div>';
  if (fd) {
    html += '<div class="qblock"><div class="qhead">' + esc(dalilLabel(d.kind)) + '</div>' +
      '<div class="qbody qdalil">' + esc(fd) + '</div>' +
      (ft ? '<div class="qlab">التخريج</div><div class="qtakh">' + esc(cite(ft)) + '</div>' : '') +
      (fw ? '<div class="qlab">وجه الاستدلال</div><div class="qwajh">' + linkify(fw) + '</div>' : '') + '</div>';
  }
  if (fk) html += '<div class="qblock"><div class="qhead">الخلاف</div><div class="qbody">' + esc(fk) + '</div></div>';
  if (q.issuer || q.fatwa_ref || q.agreement) {
    var ag = q.agreement;
    if (typeof ag === 'string') ag = { status: ag };
    ag = ag || {};
    html += '<div class="fatwa"><div class="qlab">الفتوى والجهة</div>' +
      (q.issuer ? '<div class="fw-iss">' + esc(q.issuer) + '</div>' : '') +
      (q.fatwa_ref ? '<div class="fw-ref">' + esc(cite(q.fatwa_ref)) + '</div>' : '') +
      (ag.status ? '<div class="fw-ag ' + (ag.status === 'مختلف فيه' ? 'ag-kh' : ag.status === 'متفق عليه' ? 'ag-ok' : 'ag-un') + '">' + esc(ag.status) + '</div>' : '') +
      ((ag.parties || []).length ? '<ul class="fw-parties">' + ag.parties.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      (ag.note ? '<div class="fw-note">' + esc(ag.note) + '</div>' : '') +
      ((q.url && navigator.onLine !== false) ? '<a class="fw-link" href="' + esc(q.url) + '" target="_blank" rel="noopener">افتح الفتوى في موقع الجهة ‹</a>' : '') +
      '</div>';
  }
  /* لا سطر مصدر في صفحة المسألة */
  if (s.page_note) html += '<div class="qnote">' + esc(s.page_note) + '</div>';
  if ((q.tags || []).length) html += '<div class="qlab qlabt">الوسوم</div><div class="tchips">' + q.tags.map(function (t) { return '<button class="tchip" data-qt="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>';
  var thm = (q.themes || []).filter(function (t) { return (q.tags || []).indexOf(t) < 0; });
  if (thm.length) html += '<div class="qlab qlabt">موضوعات مشتركة</div><div class="tchips">' + thm.map(function (t) { return '<button class="tchip themechip" data-thm="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>';
  view.innerHTML = html;
}
var TAFSIR_TRIED = false;
function tafsirSearchLoad() {
  if (window.TAFSIRS) return Promise.resolve(window.TAFSIRS);
  if (TAFSIR_TRIED) return Promise.resolve(window.TAFSIRS || null);
  TAFSIR_TRIED = true;
  return loadJS('data/tafsir_search.js').then(function () { return window.TAFSIRS || null; }).catch(function () { return null; });
}
function openTafsirAyah(su, ay) {
  var go = function () {
    var S = (window.TAFSIRQMAP || {})[su];
    if (!S) return;
    var a = (S.ayat || []).filter(function (x) { return +x.n === +ay; })[0];
    if (a) push(function () { tafsirAyah(S, a); }, ar(ay));
  };
  if ((window.TAFSIRQMAP || {})[su]) return go();
  loadJS('data/tafsir/s' + ('00' + su).slice(-3) + '.js').then(function () {
    window.TAFSIRQMAP = window.TAFSIRQMAP || {};
    if (window.TAFSIRQ && +window.TAFSIRQ.surah === +su) { window.TAFSIRQMAP[su] = window.TAFSIRQ; window.TAFSIRQ = null; }
    go();
  }).catch(function () {});
}
/* البحث في كل قسم على محتواه وحده: لا نتائج من قسم آخر داخل قسم.
   البحث الواسع الذي كان يجمع السنة والتفسير والفقه في شاشة واحدة أُزيل. */
function searchAllView(v) { return searchStartView(v); }
/* ================= السيرة النبوية: سرد متصل =================
   الأحداث الستة والأربعون كما وصلت، بترتيبها، بلا إعادة صياغة ولا ترتيب جديد */
function siraEvents() { return window.SEERAHEV || []; }
function siraEventById(id) {
  var E = siraEvents();
  for (var i = 0; i < E.length; i++) if (E[i].id === id) return E[i];
  return null;
}
/* التاريخ والعهد كما هما في الملف: لا نضع تاريخًا لا يوجد ولا شرطة مكانه */
function siraMeta(ev) {
  var m = [];
  if (ev.period) m.push(tkSecOf(ev) === 'seerah' ? tkSiraPeriod(ev.period) : ev.period);
  if (ev.hijri) m.push(tkSecOf(ev) === 'seerah' ? tkSiraMeta('hijri', ev.hijri) : ev.hijri);
  if (ev.miladi) m.push(tkSecOf(ev) === 'seerah' ? tkSiraMeta('miladi', ev.miladi) : ev.miladi);
  return m;
}
/* شجرة السيرة: العهد ← الحدث ← العنوان ← النص. كل مستوى بيفتح اللي تحته،
   والرجوع بيطلع مستوى واحد بالظبط */
function siraPeriods() {
  /* ترتيب العهود من المانيفست لا من ترتيب التحميل: عهد يُفتح لا يتقدّم على عهد
     أقدم منه. عهود السيرة نفسها (ما قبل البعثة، مكي، مدني) بترتيب ورودها في
     ملفها، ثم عهود المانيفست بترتيبها: الراشدون، فالأموية، فالعباسية */
  var man = siraManifest(), manNames = {}, out = [], at = {};
  man.forEach(function (m) { manNames[m.name] = 1; });
  siraEvents().forEach(function (ev) {
    var p = ev.period || 'غير محدد';
    if (manNames[p]) return;
    if (at[p] === undefined) { at[p] = out.length; out.push({ name: p, events: [] }); }
    out[at[p]].events.push(ev);
  });
  /* داخل العهد: ترتيب الحدث كما في الملف (order)، فالملف المضاف لا يقلب الترتيب */
  out.forEach(function (o) {
    o.events.forEach(function (e, i) { if (e.order === undefined) e.order = i + 1; });
    o.events.sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  });
  /* عهود المانيفست: العدد من المانيفست، والنصّ يُحمَّل عند فتح الفرع */
  man.forEach(function (m) {
    var n = 0;
    (m.branches || []).forEach(function (b) { n += (b.count || 0); });
    out.push({ name: m.name, events: [], id: m.id, count: n, branches: m.branches || [], pending: true });
  });
  return out;
}
/* ===== شجرتا العقيدة وقصص الأنبياء: مانيفست صغير + ملف لكل مجموعة، يُحمَّل عند الفتح ===== */
var TREECACHE = {};
function treesManifest() { return window.TREES || {}; }
function treeDef(sec) { return treesManifest()[sec] || null; }
function loadTreeManifest() {
  if (window.TREES) return Promise.resolve();
  return loadJS('data/trees_manifest.js').catch(function () { return null; });
}
function loadTreeBranch(sec, br) {
  var key = sec + '/' + br.id;
  if (TREECACHE[key]) return Promise.resolve(TREECACHE[key]);
  return loadJS(br.file).then(function () {
    var recs = (window.TREEEV || {})[br.id] || [];
    recs.forEach(function (r) { r._sec = sec; siraNorm(r); });
    /* أي عنوان نصه فاضي بيتشال من الفهرس قبل العرض: مفيش صفحة فاضية تظهر لأي سبب */
    recs.forEach(function (r) {
      if (!Array.isArray(r.sections)) return;
      r.sections = r.sections.filter(function (s) {
        return String((s && (s.t || s.text)) || '').trim().length > 0;
      });
    });
    var kept = recs.filter(function (r) {
      if (Array.isArray(r.sections) && r.sections.length === 0 && !String(r.body || '').trim()) return false;
      return true;
    });
    if (kept.length !== recs.length) recs = kept;
    TREECACHE[key] = recs;
    return recs;
  }, function () { return null; });
}
/* بحث الشجرتين: يبحث في عناوين القسم ونصوصه وأدلته، ويجلب ملفات القسم عند أول بحث فقط */
var TREESR = [];
function treeSearchHtml(sec, v, cb) {
  var d = treeDef(sec);
  if (!d) { cb(''); return; }
  var files = [];
  (d.branches || []).forEach(function (b) { if (files.indexOf(b.file) < 0) files.push(b.file); });
  Promise.all(files.map(function (f) { return loadJS(f).catch(function () { return null; }); })).then(function () {
    var qn = sq(v), out = [];
    (d.branches || []).forEach(function (b) {
      ((window.TREEEV || {})[b.id] || []).forEach(function (r) {
        /* نفس تطبيع فرع الشجرة: العناوين بتوصل {heading} والعارض بيقرا {h} */
        if (typeof siraNorm === 'function') siraNorm(r);
        var s;
        if (sec === 'qasas') {
          /* القصص: أسماء صاحب القصة وعناوين الحكايات بس — السرد مش داخل في البحث */
          s = Math.max(srchHit(sq(r.title), qn) * 3, srchHit(sq(b.title), qn));
        } else {
          var hay = [r.title, r.body, r.question, r.answer].concat((r.sections || []).map(function (x) {
            return (x.h || x.heading || '') + ' ' + (x.t || x.text || '');
          })).join(' ');
          s = srchHit(sq(hay), qn);
        }
        if (s) out.push({ rec: r, branch: b.title, s: s });
      });
    });
    out.sort(function (a, b) { return b.s - a.s; });
    TREESR = out;
    if (!out.length) { cb('<div class="hint">لا عناوين بهذه الكلمة.</div>'); return; }
    var h = '<h2 class="sect">' + (out.length > 30 ? 'أول ' + ar(30) + ' من ' + ar(out.length) : ar(out.length) + ' عنوانًا') + '</h2><div class="rows">';
    out.slice(0, 30).forEach(function (o, i) {
      /* homerow هو اللي بيعمل التخطيط: عنوان فوق وتحت الفرع والسهم على الجنب */
      h += '<button class="row homerow siraev" data-tsr="' + i + '"><span class="lvt">' + esc(o.rec.title || '') + '</span>' +
        '<span class="lvs">' + esc(o.branch) + '</span><span class="chev">‹</span></button>';
    });
    cb(h + '</div>');
  });
}
/* ——— العقيدة: القسم يفتح على الأسئلة لا على الأبواب ——— */
var AQLIST = null;
function aqFlat(cb) {
  if (AQLIST) { cb(AQLIST); return; }
  var d = treeDef('aqeedah'), B = (d && d.branches) || [];
  Promise.all(B.map(function (b) { return loadTreeBranch('aqeedah', b); })).then(function () {
    var out = [];
    B.forEach(function (b) {
      ((window.TREEEV || {})[b.id] || []).forEach(function (r0) {
        /* التشكيل طبقة تُطبَّق عند الرسم: العنوان والجواب يُقرآن من نفس السجل المعروض */
        var r = tkRec('aqeedah', r0), S = r.sections || [];
        if (!S.length && r.question && r.answer) {
          out.push({ rec: r, i: -1, br: b, obj: true, q: String(r.title || r.question),
            a: String(r.answer), k: sq(r.title + ' ' + r.question + ' ' + r.answer) });
          return;
        }
        S.forEach(function (s, i) {
          var q = String(s.heading || s.h || '').trim();
          if (!q) return;
          var a = String(s.text || s.t || '');
          out.push({ rec: r, i: i, br: b, q: q, a: a, k: sq(q + ' ' + a + ' ' + (r.title || '')) });
        });
      });
    });
    AQLIST = out; cb(out);
  }, function () { AQLIST = []; cb(AQLIST); });
}
function aqRowsHtml(list) {
  var h = '', cur = null, open = false, count = 0, first = 0;
  var flush = function () {
    if (!open) return;
    var key = 'aq:' + cur, on = treeIsOpen(key);
    h += '</div>';
    open = false;
  };
  list.forEach(function (it, n) {
    if (it.br.id !== cur) {
      flush();
      cur = it.br.id;
      var key0 = 'aq:' + cur, on0 = treeIsOpen(key0);
      var total = 0;
      for (var j = n; j < list.length && list[j].br.id === cur; j++) total++;
      h += '<div class="rows">' + row('data-aqb="' + esc(cur) + '"', esc(it.br.title), '<span class="lvs">' + ar(total) + ' سؤالًا</span>', null, 'lvbook') + '</div>' +
        '<div class="rows siraevs" data-aqbox="' + esc(cur) + '"' + (on0 ? '' : ' hidden') + '>';
      open = true;
    }
    h += '<button class="row homerow siraev" data-aqi="' + n + '">' +
      '<span class="lvt">' + esc(it.q) + '</span><span class="chev">‹</span></button>';
  });
  if (open) h += '</div>';
  return h;
}
function aqHome() {
  setTitle('العقيدة'); setBack(true);
  if (tkNeed('aqeedah', aqHome)) return;
  var nav = NAV;
  if (window.TREES) return aqHomeDraw(nav);
  view.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>';
  loadTreeManifest().then(function () { return tkLoad('aqeedah'); }).then(function () { aqHomeDraw(nav); });
}
function aqHomeDraw(nav) {
  view.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>';
  aqFlat(function (all) {
    if (nav !== NAV) return;
    if (!all.length) { view.innerHTML = '<div class="emptyline">لا محتوى بعد.</div>'; return; }
    view.innerHTML = '<div class="search"><input id="aqq" type="search" placeholder="ابحث في أسئلة العقيدة…" autocomplete="off"></div><div id="aqlist"></div>';
    var box = document.getElementById('aqlist'), shown = all;
    var draw = function () {
      box.innerHTML = shown.length ? aqRowsHtml(shown) : '<div class="hint">لا أسئلة بهذه الكلمة.</div>';
    };
    draw();
    var inp = document.getElementById('aqq');
    if (inp) inp.addEventListener('input', function () {
      var q = sq(this.value || '');
      shown = !q ? all : all.filter(function (it) { return it.k.indexOf(q) >= 0; });
      draw();
    });
    view.onclick = function (e) {
      var br = e.target.closest('[data-aqb]');
      if (br) {
        var id = br.dataset.aqb, key = 'aq:' + id;
        var box = view.querySelector('[data-aqbox="' + id + '"]');
        var now = box ? box.hasAttribute('hidden') : !treeIsOpen(key);
        if (box) { if (now) box.removeAttribute('hidden'); else box.setAttribute('hidden', ''); }
        var chev = br.querySelector('.chev');
        if (chev) chev.classList.toggle('up', now);
        treeSetOpen(key, now);
        return;
      }
      var b = e.target.closest('[data-aqi]'); if (!b) return;
      var it = shown[+b.dataset.aqi]; if (!it) return;
      if (it.obj) { push(function () { aqObjectionView(it.rec); }, it.q); return; }
      push(function () { seerahSection(it.rec, it.i); }, it.q);
    };
  });
}
function aqArticleQuestions(rec) {
  if (!(rec.sections || []).length && rec.question && rec.answer) return aqObjectionView(rec);
  if (tkNeed('aqeedah', function () { aqArticleQuestions(rec); })) return;
  rec = tkRec('aqeedah', rec);
  setTitle(rec.title || 'العقيدة'); setBack(true);
  var S = rec.sections || [], h = '';
  h += '<div class="sevhead"><div class="t-kicker">العقيدة</div>' +
    '<h1 class="t-h1 sevtitle">' + esc(rec.title || '') + '</h1></div>';
  if (S.length) {
    h += '<div class="rows sevtoc">';
    S.forEach(function (s, i) {
      h += '<button class="row homerow sevtocrow" data-aqv="' + i + '">' +
        '<span class="lvt">' + esc(s.heading || s.h || '') + '</span><span class="chev">‹</span></button>';
    });
    h += '</div>';
  } else {
    var ps = String(rec.body || '').split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    h += '<div class="inctxt sevbody">' + ps.map(function (x) { return '<p>' + linkify(x) + '</p>'; }).join('') + '</div>';
  }
  view.innerHTML = h;
  if (!S.length) topicBar(null, '.sevbody');
  view.onclick = function (e) {
    var b = e.target.closest('[data-aqv]'); if (!b) return;
    var i = +b.dataset.aqv;
    push(function () { seerahSection(rec, i); }, ((S[i] || {}).heading || (S[i] || {}).h || rec.title));
  };
}
function treeHome(sec) {
  if (sec === 'aqeedah') return aqHome();
  var draw = function () {
    var d = treeDef(sec);
    setTitle(d ? d.title : 'القسم'); setBack(true);
    var B = (d && d.branches) || [];
    if (!B.length) { view.innerHTML = '<div class="emptyline">لا محتوى بعد.</div>'; return; }
    var html = '<div class="search"><input id="qt" type="search" placeholder="ابحث في ' + esc(d ? d.title : 'القسم') + '…" autocomplete="off"></div><div id="qtres"></div>';
    html += '<div class="rows siraevs" id="qtree">';
    B.forEach(function (b) {
      /* فرعٌ فيه سجل واحد: العدّاد يعرض عدد أقسامه كما ستظهر في صفحته، لا «١ عنوانًا» */
      var unit = d && d.unit;
      var sub = (b.count === 1 && b.sec) ? ar(b.sec) + ' عنوانًا'
        : (b.count ? ar(b.count) + ' عنوانًا' : 'لم يُكتب بعد');
      /* قسم الآثار عدّاده بعدد الآثار لا بعدد الأسماء */
      if (unit === 'athar' && b.secn) sub = nAthar(b.secn);
      html += '<button class="row homerow siraev" data-tbr="' + esc(b.id) + '">' +
        '<span class="lvt">' + esc(b.title) + '</span>' +
        '<span class="lvs">' + sub + '</span>' +
        '<span class="chev">‹</span></button>';
    });
    html += '</div>';
    view.innerHTML = html;
    srchBind(document.getElementById('qt'), document.getElementById('qtres'),
      function (v, qn, cb) { treeSearchHtml(sec, v, cb); },
      { hide: function () { var t = document.getElementById('qtree'); if (t) t.hidden = true; },
        restore: function () { var t = document.getElementById('qtree'); if (t) t.hidden = false; } });
    view.onclick = function (e) {
      var sr = e.target.closest('[data-tsr]');
      if (sr) {
        var o = TREESR[+sr.dataset.tsr];
        if (o) openTreeRecord(sec, o.rec);
        return;
      }
      var b = e.target.closest('[data-tbr]'); if (!b) return;
      /* سجل واحد لا يستحق صفحة وسيطة بعنوان مكرر: يُفتح السجل مباشرة */
      var br1 = null; B.forEach(function (x) { if (x.id === b.dataset.tbr) br1 = x; });
      if (br1 && br1.count === 1) {
        var nav1 = NAV;
        loadTreeBranch(sec, br1).then(function (recs) {
          if (nav1 !== NAV) return;
          if (recs && recs.length) openTreeRecord(sec, recs[0]);
          else view.innerHTML = '<div class="emptyline">لم يُكتب هذا الفرع بعد.</div>';
        });
        return;
      }
      /* الفرع درجة في المكدس: الرجوع من سجلّه يرجع لفرعه، ومن الفرع لشجرة القسم */
      push(function () { openTreeBranch(sec, b.dataset.tbr); }, (b.querySelector('.lvt') || {}).textContent || '');
    };
  };
  if (window.TREES) return draw();
  view.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>';
  loadTreeManifest().then(function () { return tkLoad(sec); }).then(draw);
}
function openTreeBranch(sec, id) {
  var d = treeDef(sec), br = null;
  ((d && d.branches) || []).forEach(function (x) { if (x.id === id) br = x; });
  if (!br) return;
  setTitle(br.title); setBack(true);
  view.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>';
  var nav = NAV;
  loadTreeBranch(sec, br).then(function (recs) {
    if (nav !== NAV) return;
    if (!recs || !recs.length) { view.innerHTML = '<div class="emptyline">لم يُكتب هذا الفرع بعد.</div>'; return; }
    treeRecordList(sec, br, recs);
  });
}
/* عقدة «محمد ﷺ» في قصص الأنبياء إحالة إلى قسم السيرة النبوية، لا سردًا مستقلًا */
function treeRecordGoes(sec, rec) {
  return sec === 'qasas' && srchNorm(rec && rec.title) === srchNorm('محمد ﷺ');
}
/* بطاقة شبهة: قائمة العقيدة تعرض العنوان فقط، والتفاصيل تعرض السؤال والجواب. */
function aqObjectionRecord(sec, rec) {
  return sec === 'aqeedah' && /^aq-objection-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(rec && rec.id || ''));
}
function aqObjectionView(rec) {
  rec = tkRec('aqeedah', rec);
  setTitle(rec.title); setBack(true);
  function block(title, kind, body) {
    return '<div class="qblock aq-objection-' + kind + '"><h2 class="qhead t-h2">' + title + '</h2>' +
      '<div class="qbody t-body">' + String(body || '').split(/\n\s*\n/).map(function (paragraph) {
        return '<p>' + linkify(paragraph) + '</p>';
      }).join('') + '</div></div>';
  }
  view.innerHTML = '<article class="aq-objection">' +
    '<div class="t-kicker">' + esc((rec.topic || rec.branch || 'شبهة')) + '</div>' +
    '<h1 class="t-h1 sevtitle">' + esc(rec.title) + '</h1>' +
    block('السؤال', 'question', rec.question) + block('الإجابة', 'answer', rec.answer) + '</article>';
  topicBar(null, '.aq-objection .qbody');
  view.onclick = null;
}
function openTreeRecord(sec, rec) {
  if (treeRecordGoes(sec, rec)) return push(seerahHome, 'السيرة النبوية');
  if (aqObjectionRecord(sec, rec)) return push(function () { aqObjectionView(rec); }, rec.title || '');
  if (sec === 'aqeedah') return push(function () { aqArticleQuestions(rec); }, rec.title || '');
  return push(function () { seerahEvent(rec); }, rec.title || '');
}
function treeRecordList(sec, br, recs) {
  setTitle(br.title); setBack(true);
  var html = '<div class="rows siraevs">';
  recs.forEach(function (r) {
    html += '<button class="row homerow siraev" data-trec="' + esc(r.id) + '">' +
      '<span class="lvt">' + esc(tkTitle(sec, r)) + '</span>' +
      ((r.sections || []).length ? '<span class="lvs">' + ((treeDef(sec) || {}).unit === 'athar'
        ? nAthar(r.sections.length) : ar(r.sections.length) + ' عنوانًا') + '</span>' : '') +
      '<span class="chev">‹</span></button>';
  });
  html += '</div>';
  view.innerHTML = html;
  view.onclick = function (e) {
    var b = e.target.closest('[data-trec]'); if (!b) return;
    var rec = null;
    recs.forEach(function (x) { if (x.id === b.dataset.trec) rec = x; });
    if (!rec) return;
    openTreeRecord(sec, rec);
  };
}
function seerahHome() {
  setTitle(tkSiraLink('ui-seerah')); setBack(true);
  var tok = NAV;
  var draw = function () {
    if (tok !== NAV) return;
    var P = siraPeriods();
    var html = '<div class="search"><input id="q2" type="search" placeholder="' + esc(tkSiraLink('ui-search')) + '" autocomplete="off"></div>';
    html += '<div id="qres"></div>';
    html += recentBox('sira');
    html += '<div class="rows siraevs" id="qtree">';
    P.forEach(function (per) {
      var last = per.events[per.events.length - 1];
      var sub = per.pending
        ? ar(per.count) + ' ' + esc(tkSiraLink('ui-count-event')) + ' · ' + esc(tkSiraLink('ui-pending'))
        : ar(per.events.length) + ' ' + esc(tkSiraLink('ui-count-event')) + ' · ' + esc(tkSiraLink('ui-until')) + ' ' + esc(last ? tkTitle('seerah', last) : '');
      html += '<button class="row homerow siraev" data-per="' + esc(per.name) + '"' +
        (per.id ? ' data-perid="' + esc(per.id) + '"' : '') + '>' +
        '<span class="lvt">' + esc(tkSiraPeriod(per.name, per.id)) + '</span>' +
        '<span class="lvs">' + sub + '</span>' +
        '<span class="chev">‹</span></button>';
    });
    html += '</div>';
    view.innerHTML = html;
    var q = document.getElementById('q2'), qres = document.getElementById('qres');
    srchBind(q, qres, function (v, qn, cb) {
      /* عهود الخلفاء والأموية والعباسية بتتحمّل مرة واحدة عند أول بحث، عشان البحث يغطيها */
      siraAllLoad().then(function () {
        var hits = siraHits(v);
        if (!hits.length) { cb('<div class="hint">لا أحداث بهذه الكلمة.</div>'); return; }
        var h = '<h2 class="sect">' + (hits.length > 20 ? 'أول ' + ar(20) + ' من ' + ar(hits.length) + ' حدثًا' : ar(hits.length) + ' حدثًا') + '</h2><div class="rows">';
        hits.slice(0, 20).forEach(function (x, i) {
          h += row('data-svh="' + i + '"', esc(tkTitle('seerah', x)), '<span class="dts">' + esc(siraMeta(x).join(' · ')) + '</span>', null, 'lvbook');
        });
        cb(h + '</div>');
      });
    }, {
      hide: function () { var t = document.getElementById('qtree'); if (t) t.hidden = true; },
      restore: function () { var t = document.getElementById('qtree'); if (t) t.hidden = false; },
      enter: function (v) { if (v) push(function () { seerahSearch(v); }, 'البحث في السيرة'); }
    });
    view.onclick = function (e) {
      if (e.target.closest('[data-recent="sira"]')) return openRecent('sira');
      var e0 = e.target.closest('[data-svh],[data-ev]');
      if (e0) {
        var ev0 = e0.dataset.svh !== undefined ? SIRAHITS[+e0.dataset.svh] : siraEventById(e0.dataset.ev);
        if (ev0) push(function () { seerahEvent(ev0); }, ev0.title, stack.length - 1);
        return;
      }
      var b = e.target.closest('[data-per]'); if (!b) return;
      var nm = b.dataset.per, pid = b.dataset.perid || '';
      /* فتح العهد درجة في المكدس: الرجوع منه يرجع لقائمة العهود، لا للرئيسية */
      if (pid) return push(function () { openSiraPeriod(pid); }, nm);
      push(function () { seerahPeriod(nm); }, nm);
    };
  };
  /* المانيفست صغير ويُقرأ مرة واحدة عند فتح السيرة، لا عند الإقلاع */
  if (window.SEERAHEV && window.SEERAHP) {
    if (showTashkeel() && !TKMAP.seerah) return tkLoad('seerah').then(draw);
    return draw();
  }
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  loadSeerah().then(draw, function () {
    view.innerHTML = '<div class="emptyline">تعذّر تحميل السيرة.</div>';
  });
}
/* فتح عهد: فرع واحد (أموي/عباسي) يفتح على أحداثه مباشرة، وأكثر من فرع (الخلفاء
   الراشدون) يفتح على قائمة الفروع، ونص كل فرع لا يُحمَّل إلا عند فتحه */
function openSiraPeriod(pid) {
  var P0 = siraManPeriod(pid);
  if (!P0) return;
  var BR = P0.branches || [];
  if (BR.length === 1) {
    setTitle(tkSiraPeriod(P0.name, P0.id)); setBack(true);
    view.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ تحميل العهد…</span></div>';
    loadSiraBranch(P0, BR[0]).then(function (evs) {
      if (!evs) { view.innerHTML = '<div class="emptyline">تعذّر تحميل هذا العهد.</div>'; return; }
      seerahBranch(P0, BR[0]);
    });
    return;
  }
  seerahCaliphs(pid);
}
/* الخليفة التالي في الشجرة: داخل العهد، ثم أول فرع في العهد الذي بعده.
   فالخط متصل من أول الراشدين إلى آخر العباسية */
function siraNextBranch(P0, br) {
  var BR = (P0 && P0.branches) || [];
  var i = -1;
  for (var k = 0; k < BR.length; k++) if (BR[k].id === br.id) { i = k; break; }
  if (i >= 0 && i + 1 < BR.length) return { per: P0, br: BR[i + 1] };
  var P = siraManifest(), j = -1;
  for (var q = 0; q < P.length; q++) if (P[q].id === P0.id) { j = q; break; }
  for (var n = j + 1; n < P.length; n++) {
    var nb = (P[n].branches || [])[0];
    if (nb) return { per: P[n], br: nb };
  }
  return null;
}
function seerahCaliphs(pid) {
  var P0 = siraManPeriod(pid);
  if (!P0) return;
  setTitle(tkSiraPeriod(P0.name, P0.id)); setBack(true);
  var html = '<div class="rows siraevs">';
  (P0.branches || []).forEach(function (b) {
    /* صفّ الخليفة يعدّ أحداثه؛ المدى الرقمي خرج: لكل خليفة عقده، والترتيب يقرأه في القائمة */
    var sub = b.count ? ar(b.count) + ' ' + esc(tkSiraLink('ui-count-event')) : esc(tkSiraLink('ui-empty-branch'));
    html += '<button class="row homerow siraev calrow" data-br="' + esc(b.id) + '">' +
      '<span class="lvt">' + esc(tkSiraBranch(b)) + '</span>' +
      '<span class="lvs">' + sub + '</span>' +
      '<span class="chev">‹</span></button>';
  });
  html += '</div>';
  view.innerHTML = html;
  view.onclick = function (e) {
    var b = e.target.closest('[data-br]'); if (!b) return;
    openSiraCaliph(P0, b.dataset.br);
  };
}
function openSiraCaliph(P0, brid) {
  if (!P0) return;
  var br = (P0.branches || []).filter(function (x) { return x.id === brid; })[0];
  if (!br) return;
  var go = function () { push(function () { seerahBranch(P0, br); }, br.title); };
  if (SIRAB[P0.id + '/' + br.id]) return go();
  view.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ تحميل…</span></div>';
  loadSiraBranch(P0, br).then(function (evs) {
    if (!evs) { view.innerHTML = '<div class="emptyline">تعذّر تحميل هذا العهد.</div>'; return; }
    go();
  });
}
function seerahBranch(P0, br) {
  if (tkSiraWait(function () { seerahBranch(P0, br); })) return;
  setTitle(br.title ? tkSiraBranch(br) : tkSiraPeriod(P0.name, P0.id)); setBack(true);
  var evs = (SIRAB[P0.id + '/' + br.id] || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
  var html = '<div class="rows siraevs">';
  evs.forEach(function (ev) {
    var m = [];
    if (ev.hijri) m.push(tkSiraMeta('hijri', ev.hijri));
    if (ev.miladi) m.push(tkSiraMeta('miladi', ev.miladi));
    html += '<button class="row homerow siraev" data-ev="' + esc(ev.id) + '">' +
      '<span class="lvt">' + esc(tkTitle('seerah', ev)) + '</span>' +
      (m.length ? '<span class="lvs dts">' + esc(m.join(' · ')) + '</span>' : '') +
      '<span class="chev">‹</span></button>';
  });
  html += '</div>';
  if (!evs.length) html = '<div class="emptyline">لا أحداث في هذا العهد بعد.</div>';
  /* ربطه بمن بعده: قسم ختامي كما في شجرة الأنبياء، وفيه زرّ واحد يفتح العقدة التالية */
  var nx = siraNextBranch(P0, br);
  if (nx) {
    html += '<div class="siranext"><div class="qlab">' + esc(tkSiraLink('ui-linkheading')) + '</div><div class="rows">' +
      '<button class="row homerow" data-nextper="' + esc(nx.per.id) + '" data-nextbr="' + esc(nx.br.id) + '">' +
      '<span class="lvt">' + esc(tkSiraLink('ui-next')) + ' ' + esc(tkSiraBranch(nx.br)) +
        (nx.per.id !== P0.id ? ' <span class="nxdyn">· ' + esc(tkSiraPeriod(nx.per.name, nx.per.id)) + '</span>' : '') +
      '</span><span class="chev">‹</span></button></div></div>';
  }
  view.innerHTML = html;
  view.onclick = function (e) {
    var nb = e.target.closest('[data-nextbr]'); if (nb) return openSiraCaliph(siraManPeriod(nb.dataset.nextper), nb.dataset.nextbr);
    var b = e.target.closest('[data-ev]'); if (!b) return;
    var ev = siraEventById(b.dataset.ev);
    if (ev) push(function () { seerahEvent(ev); }, ev.title);
  };
}
function seerahPeriod(name) {
  if (tkSiraWait(function () { seerahPeriod(name); })) return;
  var all = siraPeriods();
  var per = all.filter(function (x) { return x.name === name; })[0];
  if (per && per.pending && per.id) return openSiraPeriod(per.id);
  setTitle(name ? tkSiraPeriod(name) : 'السيرة'); setBack(true);
  var html = '<div class="rows siraevs">';
  (per ? per.events : []).forEach(function (ev) {
    var m = [];
    if (ev.hijri) m.push(tkSiraMeta('hijri', ev.hijri));
    if (ev.miladi) m.push(tkSiraMeta('miladi', ev.miladi));
    html += '<button class="row homerow siraev" data-ev="' + esc(ev.id) + '">' +
      '<span class="lvt">' + esc(tkTitle('seerah', ev)) + '</span>' +
      (m.length ? '<span class="lvs dts">' + esc(m.join(' · ')) + '</span>' : '') +
      '<span class="chev">‹</span></button>';
  });
  html += '</div>';
  /* آخر عهد في السرد يفتح العهد الذي بعده، فلا تنقطع السلسلة من مدني إلى الراشدين */
  var i = -1;
  for (var q = 0; q < all.length; q++) if (all[q].name === name) { i = q; break; }
  var nx = (i >= 0 && i + 1 < all.length) ? all[i + 1] : null;
  if (nx) {
    html += '<div class="siranext"><div class="qlab">' + esc(tkSiraLink('ui-linkheading')) + '</div><div class="rows">' +
      '<button class="row homerow" data-nextpername="' + esc(nx.name) + '"' +
      (nx.id ? ' data-nextperid="' + esc(nx.id) + '"' : '') + '>' +
      '<span class="lvt">' + esc(tkSiraLink('ui-next')) + ' ' + esc(tkSiraPeriod(nx.name, nx.id)) + '</span><span class="chev">‹</span></button></div></div>';
  }
  view.innerHTML = html;
  view.onclick = function (e) {
    var np = e.target.closest('[data-nextpername]');
    if (np) {
      if (np.dataset.nextperid) return push(function () { openSiraPeriod(np.dataset.nextperid); }, np.dataset.nextpername);
      return push(function () { seerahPeriod(np.dataset.nextpername); }, np.dataset.nextpername);
    }
    var b = e.target.closest('[data-ev]'); if (!b) return;
    var ev = siraEventById(b.dataset.ev);
    if (ev) push(function () { seerahEvent(ev); }, ev.title);
  };
}
function seerahEvent(ev) {
  if (tkSecOf(ev) === 'seerah' && tkSiraWait(function () { seerahEvent(ev); })) return;
  /* الآثار لها طبقة تشكيل مثل غيرها: تُحمَّل قبل الرسم إن كان الزرار مفتوحًا */
  if (tkSecOf(ev) !== 'seerah' && tkNeed(tkSecOf(ev), function () { seerahEvent(ev); })) return;
  var isSira = tkSecOf(ev) === 'seerah';
  ev = tkRec(tkSecOf(ev), ev);
  setTitle(ev.title || 'السيرة'); setBack(true);
  recPush({ k: 'v', sec: ev._sec || 'sira', d: ev.id, t: ev.title || '' });
  var m = siraMeta(ev);
  var html = '<div class="sevhead"><h1 class="sevtitle">' + esc(ev.title || '') + '</h1>' +
    (m.length ? '<div class="incbab sevmeta dts">' + m.map(function (x) { return esc(arD(x)); }).join(' · ') + '</div>' : '') + '</div>';
  var S = ev.sections || [];
  if (S.length) {
    /* الحدث بيعرض عناوينه بس — النص في صفحة كل عنوان */
    html += '<div class="rows sevtoc">';
    S.forEach(function (sec, i) {
      html += '<button class="row homerow sevtocrow" data-sev="' + i + '">' +
        '<span class="lvt">' + esc(sec.h || '') + '</span>' +
        '<span class="lvs">' + ar(i + 1) + ' ' + (isSira ? esc(tkSiraLink('ui-from')) : 'من') + ' ' + ar(S.length) + '</span>' +
        '<span class="chev">‹</span></button>';
    });
    html += '</div>';
  } else {
    /* حدث من غير أقسام: بيفتح على نصه على طول، مش على مستوى فاضي */
    var paras = String(ev.body || '').split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean);
    html += '<div class="inctxt sevbody">' + paras.map(function (x) { return '<p>' + linkify(x) + '</p>'; }).join('') + '</div>';
  }
  if ((ev.quran || []).length) {
    html += '<div class="sevq"><div class="qlab">' + (isSira ? esc(tkSiraLink('ui-verses')) : 'الآيات') + '</div>' + ev.quran.map(function (q) {
      return '<div class="sevqrow"><span class="sevqref">' + esc(arD(isSira ? tkSiraMeta('quranRefs', q.ref) : (q.ref || ''))) + '</span>' +
        (q.note ? '<span class="sevqnote">' + esc(isSira ? tkSiraMeta('quranNotes', q.note) : q.note) + '</span>' : '') + '</div>';
    }).join('') + '</div>';
  }
  if ((ev.figures || []).length) {
    html += '<div class="sevfig"><div class="qlab">' + (isSira ? esc(tkSiraLink('ui-figures')) : 'الأعلام') + '</div><div class="sevfl">' +
      ev.figures.map(function (f) { return '<span class="sevfi">' + esc(isSira ? tkSiraMeta('figures', f) : f) + '</span>'; }).join('') + '</div></div>';
  }
  /* سطر المصادر خرج من الصفحة: ما في المتن يبقى، وقائمة الأعمال لا تُعرض */
  view.innerHTML = html;
  if (!S.length) topicBar(null, '.sevbody');
  view.onclick = function (e) {
    var b = e.target.closest('[data-sev]'); if (!b) return;
    push(function () { seerahSection(ev, +b.dataset.sev); }, (S[+b.dataset.sev] || {}).h || ev.title);
  };
}

function seerahSection(ev, i) {
  if (tkSecOf(ev) === 'seerah' && tkSiraWait(function () { seerahSection(ev, i); })) return;
  if (tkSecOf(ev) !== 'seerah' && tkNeed(tkSecOf(ev), function () { seerahSection(ev, i); })) return;
  var isSira = tkSecOf(ev) === 'seerah';
  ev = tkRec(tkSecOf(ev), ev);
  var S = ev.sections || [];
  var sec = S[i];
  if (!sec) return seerahEvent(ev);
  /* الأقسام في العقيدة والقصص بتسمّي الحقول heading/text، والسيرة h/t — بنقرا الاتنين */
  var sHead = sec.h || sec.heading || ev.title || '';
  var sText = sec.t || sec.text || sec.body || '';
  setTitle(sHead); setBack(true);
  recPush({ k: 'w', sec: ev._sec || 'sira', d: ev.id, i: i, t: sHead });
  var m = siraMeta(ev);
  var html = '<div class="sevhead">' +
    '<div class="t-kicker">' + esc(ev.title || '') + '</div>' +
    '<h1 class="t-h1 sevtitle">' + esc(sHead) + '</h1>' +
    (m.length ? '<div class="t-meta sevmeta">' + m.map(esc).join(' · ') + '</div>' : '') + '</div>';
  var ps = String(sText || '').split(/\n\s*\n/).map(function (x) { return x.trim(); }).filter(Boolean);
  html += '<div class="t-body sevbody" style="margin-top:20px">' + ps.map(function (x) { return '<p>' + linkify(x) + '</p>'; }).join('') + '</div>';
  /* التنقل بين عناوين الحدث نفسه: زر ميّت عند الأول والآخر، زي أسهم الآيات */
  var prev = i > 0 ? S[i - 1] : null, next = i < S.length - 1 ? S[i + 1] : null;
  html += '<div class="aynav sevnav">' +
    '<button class="aybtn' + (prev ? '' : ' off') + '" data-sevn="' + (i - 1) + '"' + (prev ? '' : ' disabled') + '>' +
      '‹ ' + (prev ? esc(prev.h || '') : (isSira ? esc(tkSiraLink('ui-section-first')) : 'أول عنوان')) + '</button>' +
    '<span class="aypos">' + ar(i + 1) + ' / ' + ar(S.length) + '</span>' +
    '<button class="aybtn' + (next ? '' : ' off') + '" data-sevn="' + (i + 1) + '"' + (next ? '' : ' disabled') + '>' +
      (next ? esc(next.h || '') : (isSira ? esc(tkSiraLink('ui-section-last')) : 'آخر عنوان')) + ' ›</button>' +
    '</div>';
  html += '<div class="rows" style="margin-top:16px"><button class="row" data-toc="1">' +
    '<span class="lvt">' + (isSira ? esc(tkSiraLink('ui-section-all')) : 'كل عناوين') + ' ' + esc(ev.title || '') + '</span><span class="chev">‹</span></button></div>';
  view.innerHTML = html;
  var section = tkSecOf(ev);
  topicBar(section === 'athar' ? null : {label: ev.title || '', open: function () {
    push(function () { if (section === 'aqeedah') aqArticleQuestions(ev); else seerahEvent(ev); }, ev.title);
  }}, '.sevbody');
  view.onclick = function (e) {
    var n = e.target.closest('[data-sevn]');
    if (n && !n.disabled) {
      var j = +n.dataset.sevn;
      /* التنقل بين عناوين النص الواحد لا يبني تاريخًا: الرجوع يذهب لصفحة الصحابي/الحدث */
      var curF = stack[stack.length - 1];
      var anchor = (curF && typeof curF.backTo === 'number') ? curF.backTo : stack.length - 2;
      if (j >= 0 && j < S.length) push(function () { seerahSection(ev, j); }, S[j].h || '', anchor);
      return;
    }
    if (e.target.closest('[data-toc]')) return back();
  };
}
function seerahSearch(v) {
  setTitle(tkSiraLink('ui-search-title')); setBack(true);
  var draw = function () {
    var hits = siraHits(v);
    if (!hits.length) { view.innerHTML = '<div class="emptyline">لا حدث بهذه الكلمة.</div>'; return; }
    var html = '<div class="rows">';
    hits.forEach(function (x, i) {
      html += row('data-svh="' + i + '"', esc(tkTitle('seerah', x)), '<span class="dts">' + esc(siraMeta(x).join(' · ')) + '</span>', null, 'lvbook');
    });
    html += '</div>';
    view.innerHTML = html;
    view.onclick = function (e) {
      var b = e.target.closest('[data-svh]'); if (!b) return;
      var ev = SIRAHITS[+b.dataset.svh];
      if (ev) push(function () { seerahEvent(ev); }, ev.title);
    };
  };
  var tok = NAV, go = function () { if (tok === NAV) draw(); };
  if (window.SEERAHEV) { if (!tkSiraWait(go)) go(); return; }
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  loadSeerah().then(function () { return siraAllLoad(); }).then(go);
}
/* tags and themes are strings in some pages and arrays in others; both must search the same */
function adhJoin(x) { return Array.isArray(x) ? x.join(' ') : String(x || ''); }
function fiqhSearch(v) {
  setTitle('البحث في الفقه'); setBack(true);
  var draw = function () {
    var html = fiqhHitsHtml(v);
    view.innerHTML = html || '<div class="emptyline">لا مواضيع بهذه الكلمة.</div>';
    view.onclick = function (e) {
      var b = e.target.closest('[data-fqs]'); if (!b) return;
      var o = FIQHSR[+b.dataset.fqs];
      if (o) push(function () { fiqhBab(o.b.id, o.b.file); }, o.b.title || 'باب');
    };
  };
  if (window.FIQHIDX && window.FIQHQMAP) { draw(); return; }
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  fiqhLoadAll().then(function () { draw(); }, function () {
    view.innerHTML = '<div class="emptyline">تعذّر تحميل المواضيع.</div>';
  });
}

// Every fiqh count is computed from the loaded question rows, never from a stored number.
function fiqhQCount(map, babId) {
  var J = map && map[babId];
  if (J && J.questions) return J.questions.length;
  var I = window.FIQHIDX;
  if (I && I.babs) for (var i = 0; i < I.babs.length; i++) if (I.babs[i].id === babId) return (+I.babs[i].count || 0);
  return 0;
}
function fiqhTopicCount(map, topicId) {
  var I = window.FIQHIDX || { babs: [] }, n = 0;
  (I.babs || []).forEach(function (b) { if (b.topic === topicId) n += fiqhQCount(map, b.id); });
  return n;
}

function fiqhTotal() {
  var I = window.FIQHIDX;
  if (!I) return 0;
  if (window.FIQHQMAP) {
    var n = 0;
    (I.babs || []).forEach(function (b) { n += fiqhQCount(window.FIQHQMAP, b.id); });
    return n;
  }
  return (I.topics || []).reduce(function (a, t) { return a + (+t.q_count || 0); }, 0);
}

function fiqhBranchCount(map, brId) {
  var I = window.FIQHIDX || { topics: [], babs: [] };
  var n = 0;
  (I.topics || []).forEach(function (t) {
    if ((t.branch || '') !== brId) return;
    n += fiqhTopicCount(map, t.id);
  });
  return n;
}
/* بحث الفقه: نص السؤال والجواب والوسوم وموضوعه، بلا تشكيل ولا همزات */
var FIQHSR = [];
/* بحث الفقه على المواضيع بس: عنوان الباب ووسومه ووصفه، وعنوان الموضوع اللي تحته.
   السؤال والجواب والدليل مش داخلين في البحث خالص — النتيجة باب، والضغط عليه يفتحه. */
function fiqhHitsHtml(v) {
  var I = window.FIQHIDX || { topics: [], babs: [] };
  var qn = sq(v), out = [], topics = {};
  if (!qn) { FIQHSR = []; return ''; }
  (I.topics || []).forEach(function (t) { topics[t.id] = t; });
  (I.babs || []).forEach(function (b, i) {
    var tp = topics[b.topic] || {};
    var s = Math.max(
      srchHit(sq(b.title), qn) * 3,
      srchHit(sq(tp.title), qn) * 2,
      srchHit(sq(adhJoin(b.tags)), qn),
      srchHit(sq(b.desc), qn)
    );
    if (s) out.push({ b: b, tp: tp, s: s, o: i });
  });
  srchSort(out);
  FIQHSR = out;
  if (!out.length) return '<div class="hint">لا مواضيع بهذه الكلمة.</div>';
  var M = window.FIQHQMAP || {};
  var h = '<h2 class="sect">' + (out.length > 40 ? 'أول ' + ar(40) + ' من ' + ar(out.length) : ar(out.length) + ' موضوعًا') + '</h2><div class="rows">';
  out.slice(0, 40).forEach(function (o, i) {
    var sub = (o.tp.title ? esc(o.tp.title) + ' · ' : '') + ar(fiqhQCount(M, o.b.id)) + ' مسألة';
    h += row('data-fqs="' + i + '"', esc(o.b.title || ''), sub, null, 'lvbook');
  });
  return h + '</div>';
}
function fiqhHome() {
  try { localStorage.setItem('fiqhused', '1'); } catch (e) { }
  setTitle('الفقه الشافعى'); setBack(true);
  var draw = function (map) {
    var I = window.FIQHIDX || { branches: [], topics: [], babs: [] };
    var html = '<div class="search"><input id="qf" type="search" placeholder="ابحث في مواضيع الفقه…" autocomplete="off"></div><div id="qfres"></div>';
    html += recentBox('fiqh');
    html += '<div class="emptyline">مسائل فقهية بدليلها من كتاب المجموع شرح المهذب للنووي، كل مسألة بسؤالها وجوابها ونص دليلها ووجه الاستدلال.</div>';
    var brs = (I.branches || []).slice().sort(function (a, b) { return (a.order || 0) - (b.order || 0); });
    html += '<div class="rows" id="fbrs">';
    brs.forEach(function (br) {
      var tps = (I.topics || []).filter(function (t) { return (t.branch || '') === br.id; });
      var n = fiqhBranchCount(map, br.id);
      var ready = !!window.FIQHQMAP;        /* الأعداد لسه بتوصل: بنعرض الفروع بشرطة */
      if (ready && !n) return;              /* باب بلا مسائل لا يظهر: صفٌّ باهت وعدٌ */
      html += row('data-fbr="' + esc(br.id) + '"', esc(br.title), ar(tps.length) + ' موضوعًا', ready ? ar(n) : '—', 'lvbook');
    });
    html += '</div>';
    view.innerHTML = html;
    srchBind(document.getElementById('qf'), document.getElementById('qfres'),
      function (v, qn, cb) { cb(fiqhHitsHtml(v)); },
      { hide: function () { var b = document.getElementById('fbrs'); if (b) b.hidden = true; },
        restore: function () { var b = document.getElementById('fbrs'); if (b) b.hidden = false; } });
    view.onclick = function (e) {
      var fs2 = e.target.closest('[data-fqs]');
      if (fs2) { var o2 = FIQHSR[+fs2.dataset.fqs]; if (o2) push(function () { fiqhBab(o2.b.id, o2.b.file); }, o2.b.title || 'باب'); return; }
      if (e.target.closest('[data-recent="fiqh"]')) return openRecent('fiqh');
      var b = e.target.closest('[data-fbr]'); if (!b) return;
      var br = (window.FIQHIDX.branches || []).filter(function (x) { return x.id === b.dataset.fbr; })[0];
      push(function () { fiqhBranch(b.dataset.fbr); }, br ? br.title : 'الفقه');
    };
  };
  var tok = NAV;
  var go = function (map) { if (tok !== NAV) return; draw(map || window.FIQHQMAP || {}); };
  if (window.FIQHQMAP) return go(window.FIQHQMAP);
  /* الشاشة بترسم من الفهرس الصغير على طول، والأعداد بتتملا وهي بتوصل */
  var first = function () {
    if (tok !== NAV) return;
    draw({});
    fiqhLoadAll().then(function (m) {
      if (tok !== NAV) return;
      var I = window.FIQHIDX || { branches: [] };
      (I.branches || []).forEach(function (br) {
        var el = view.querySelector('[data-fbr="' + br.id + '"] .lvcount');
        if (el) { var n = fiqhBranchCount(m, br.id); el.textContent = n ? ar(n) : ''; }
      });
    }, function () { });
  };
  if (window.FIQHIDX) return first();
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  loadJS('data/fiqh_index.js').then(first, function () { view.innerHTML = '<div class="emptyline">تعذّر تحميل مواضيع الفقه.</div>'; });
}
/* الباب ← مواضيعه ← أبوابه الصغيرة ← مسائله ← المسألة. كل مستوى صفحة، والرجوع خطوة واحدة */
function fiqhBranch(id) {
  var I0 = window.FIQHIDX || { branches: [], topics: [] };
  var br = (I0.branches || []).filter(function (x) { return x.id === id; })[0] || {};
  setTitle(br.title || 'الفقه'); setBack(true);
  var tok = NAV;
  var draw = function (map) {
    if (tok !== NAV) return;
    var I = window.FIQHIDX || I0;
    var html = '<div class="rows">';
    (I.topics || []).filter(function (t) { return (t.branch || '') === id; })
      .sort(function (a, b) { return (a.order || 0) - (b.order || 0); })
      .forEach(function (t) {
        var n = fiqhTopicCount(map, t.id);
        if (!n) return;                     /* موضوع بلا مسائل لا يظهر */
        html += row('data-ft="' + esc(t.id) + '"', esc(t.title), esc(t.desc || ''), ar(n), 'lvbook');
      });
    html += '</div>';
    view.innerHTML = html;
    view.onclick = function (e) {
      var b = e.target.closest('[data-ft]'); if (!b) return;
      var t = (window.FIQHIDX.topics || []).filter(function (x) { return x.id === b.dataset.ft; })[0];
      push(function () { fiqhTopic(b.dataset.ft); }, t ? t.title : 'الفقه');
    };
  };
  var go = function (map) { if (tok !== NAV) return; draw(map || window.FIQHQMAP || {}); };
  if (window.FIQHQMAP) return go(window.FIQHQMAP);
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  fiqhLoadAll().then(go);
}
function fiqhTopic(id) {
  var I = window.FIQHIDX || { topics: [], babs: [] };
  var t = (I.topics || []).filter(function (x) { return x.id === id; })[0] || {};
  setTitle(t.title || 'الفقه'); setBack(true);
  var tok = NAV;
  var draw = function (map) {
    if (tok !== NAV) return;
    I = window.FIQHIDX || I;
    t = (I.topics || []).filter(function (x) { return x.id === id; })[0] || t;
    setTitle(t.title || 'الفقه');
    var html = '<div class="rows">';
    (I.babs || []).filter(function (b) { return b.topic === id; }).forEach(function (b) {
      html += row('data-fb="' + esc(b.id) + '" data-file="' + esc(b.file) + '"', esc(b.title), esc(b.desc || ''), ar(fiqhQCount(map, b.id)), 'lvbook');
    });
    html += '</div>';
    view.innerHTML = html;
    view.onclick = function (e) {
      var b = e.target.closest('[data-fb]'); if (!b) return;
      push(function () { fiqhBab(b.dataset.fb, b.dataset.file); }, b.querySelector('.lvt').textContent);
    };
  };
  draw(window.FIQHQMAP || {});
  if (!window.FIQHQMAP) fiqhLoadAll().then(function () { if (tok === NAV) draw(window.FIQHQMAP || {}); }, function () {});
}
function fiqhBab(id, file) {
  setTitle(''); setBack(true);
  var draw = function () {
    var J = window.FIQHQ || {};
    if (J.id !== id) { view.innerHTML = '<div class="emptyline">لم يُحمَّل هذا الباب.</div>'; return; }
    setTitle(J.title || '');
    var ent = ((window.FIQHIDX || {}).babs || []).filter(function (x) { return x.id === id; })[0] || {};
    var html = '<div class="fbabdesc">' + esc(J.desc || '') + '</div>' +
      (ent.coverage ? '<div class="fbabcov">' + esc(ent.coverage) + '</div>' : '') + '<div class="rows">';
    (J.questions || []).forEach(function (q, i) {
      html += '<div class="qrow" data-q="' + esc(q.id) + '"><span class="qnum">' + ar(i + 1) + '</span><span class="qtxt">' + esc(q.q) + '</span><span class="chev">‹</span></div>';
    });
    html += '</div>';
    view.innerHTML = html;
    view.onclick = function (e) {
      var b = e.target.closest('[data-q]'); if (!b) return;
      var q = (J.questions || []).filter(function (x) { return x.id === b.dataset.q; })[0];
      if (q) push(function () { fiqhQ(q, {label: J.title, open: function () { push(function () { fiqhBab(id, file); }, J.title); }}); }, 'مسألة');
    };
  };
  var tok = NAV;
  var go = function () { if (tok !== NAV) return; draw(); };
  window.FIQHQ = null;
  loadJS('data/fiqh/' + id + '.js').then(go);
}

/* Every dalil.kind gets its own heading. The دليل is the quoted thing and says
   what it is; «وجه الاستدلال» belongs to the وجه alone, never to the دليل. */
/* حديث مُستدَلّ به في الفقه: رقمه مكتوب جنبه، والضغط عليه يفتح الحديث في السنة.
   الخريطة اتبنت بمطابقة نصّية على المتون: تُقبل المطابقة الكاملة للنص، أو الجزئية
   الطويلة اللي بتسبق التاني بفارق واضح. اللي مش واضح بيفضل من غير رابط */
var QLP = null;
function ensureQLink() {
  if (window.QLINK) return Promise.resolve(window.QLINK);
  if (!QLP) QLP = loadJS('data/quote_links.js').then(function () { return window.QLINK || {}; }, function () { return {}; });
  return QLP;
}
function qlinkKey(t) {
  return String(t || '').replace(/[«»]/g, '').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
    .replace(/[\u0671\u0622\u0623\u0625]/g, '\u0627').replace(/\u0649/g, '\u064A').replace(/\u0629/g, '\u0647')
    .replace(/[^\u0621-\u064A0-9]+/g, ' ').replace(/\s+/g, ' ').trim();
}
function qlinkOf(t) { var M2 = window.QLINK; if (!M2) return 0; return M2[qlinkKey(t)] || 0; }
function dalilLabel(kind) {
  var k = String(kind || '').replace(/\s+/g, ' ').trim();
  if (!k) return 'الدليل';
  if (k === 'آية') return 'الدليل من القرآن';
  if (k === 'حديث') return 'الدليل من السنة';
  return 'الدليل — ' + k;
}
function fiqhQ(q, crumb) {
  setTitle('مسألة'); setBack(true);
  if (tkNeed('fiqh', function () { fiqhQ(q, crumb); })) return;
  ensureQLink();
  var s = q.src || {}, d = q.dalil || {};
  var fq = tkField('fiqh', q.id, 'q', q.q), fa = tkField('fiqh', q.id, 'a', q.a),
    fd = tkField('fiqh', q.id, 'dalil', d.text), ft = tkField('fiqh', q.id, 'takhrij', d.takhrij),
    fw = tkField('fiqh', q.id, 'wajh', d.wajh), fk = tkField('fiqh', q.id, 'khilaf', q.khilaf);
  recPush({ k: 'q', sec: 'fiqh', d: q.id || fq, t: fq, o: q });
  var html = '<div class="qblock"><div class="qhead">السؤال</div><div class="qbody">' + esc(fq) + '</div></div>';
  html += '<div class="qblock"><div class="qhead">الجواب</div><div class="qbody">' + linkify(fa) + '</div></div>';
  if (q.img) html += '<div class="qblock qfig"><div class="qhead">الهيئة</div><img class="qimg" src="' + esc(q.img) + '" alt="' + esc(fq) + '" loading="lazy" decoding="async"></div>';
  if (fd) {
    html += '<div class="qblock"><div class="qhead">' + esc(dalilLabel(d.kind)) + '</div>' +
      '<div class="qbody qdalil">' + esc(fd) + (function () {
        var qd = qlinkOf(d.text);
        return qd ? ' <button class="hl" data-hl="' + qd + '">حديث ' + ar(NUMS[qd] || qd) + '</button>' : '';
      })() + '</div>' +
      (ft ? '<div class="qlab">التخريج</div><div class="qtakh">' + esc(cite(ft)) + '</div>' : '') +
      (fw ? '<div class="qlab">وجه الاستدلال</div><div class="qwajh">' + linkify(fw) + '</div>' : '') + '</div>';
  }
  if (fk) html += '<div class="qblock"><div class="qhead">الخلاف</div><div class="qbody">' + esc(fk) + '</div></div>';
  if (q.issuer || q.fatwa_ref || q.agreement) {
    var ag = q.agreement;
    if (typeof ag === 'string') ag = { status: ag };
    ag = ag || {};
    html += '<div class="fatwa"><div class="qlab">الفتوى والجهة</div>' +
      (q.issuer ? '<div class="fw-iss">' + esc(q.issuer) + '</div>' : '') +
      (q.fatwa_ref ? '<div class="fw-ref">' + esc(cite(q.fatwa_ref)) + '</div>' : '') +
      (ag.status ? '<div class="fw-ag ' + (ag.status === 'مختلف فيه' ? 'ag-kh' : ag.status === 'متفق عليه' ? 'ag-ok' : 'ag-un') + '">' + esc(ag.status) + '</div>' : '') +
      ((ag.parties || []).length ? '<ul class="fw-parties">' + ag.parties.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul>' : '') +
      (ag.note ? '<div class="fw-note">' + esc(ag.note) + '</div>' : '') +
      ((q.url && navigator.onLine !== false) ? '<a class="fw-link" href="' + esc(q.url) + '" target="_blank" rel="noopener">افتح الفتوى في موقع الجهة ‹</a>' : '') +
      '</div>';
  }
  /* لا سطر مصدر في صفحة المسألة */
  if (s.page_note) html += '<div class="qnote">' + esc(s.page_note) + '</div>';
  if ((q.tags || []).length) html += '<div class="qlab qlabt">الوسوم</div><div class="tchips">' + q.tags.map(function (t) { return '<button class="tchip" data-qt="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>';
  var thm = (q.themes || []).filter(function (t) { return (q.tags || []).indexOf(t) < 0; });
  if (thm.length) html += '<div class="qlab qlabt">موضوعات مشتركة</div><div class="tchips">' + thm.map(function (t) { return '<button class="tchip themechip" data-thm="' + esc(t) + '">' + esc(t) + '</button>'; }).join('') + '</div>';
  view.innerHTML = '<div class="secbody" style="font-size:' + secFs('fiqh') + 'em">' + html + '</div>';
  topicBar(crumb, '.qbody,.qwajh,.qtakh');
  view.onclick = function (e) {
    var hl = e.target.closest('[data-hl]');
    if (hl) { push(function () { hadithView(+hl.dataset.hl); }, 'حديث'); return; }
    /* الوسوم والموضوعات كانت بتترسم من غير أي فعل: بتفتح بحث الفقه بنفس الكلمة */
    var tg = e.target.closest('[data-qt],[data-thm]');
    if (tg) { var w = tg.dataset.qt || tg.dataset.thm; push(function () { fiqhSearch(w); }, w); }
  };
}
var TAFSIR_TRIED = false;
function tafsirSearchLoad() {
  if (window.TAFSIRS) return Promise.resolve(window.TAFSIRS);
  if (TAFSIR_TRIED) return Promise.resolve(window.TAFSIRS || null);
  TAFSIR_TRIED = true;
  return loadJS('data/tafsir_search.js').then(function () { return window.TAFSIRS || null; }).catch(function () { return null; });
}
function openTafsirAyah(su, ay) {
  var go = function () {
    var S = (window.TAFSIRQMAP || {})[su];
    if (!S) return;
    var a = (S.ayat || []).filter(function (x) { return +x.n === +ay; })[0];
    if (a) push(function () { tafsirAyah(S, a); }, ar(ay));
  };
  if ((window.TAFSIRQMAP || {})[su]) return go();
  loadJS('data/tafsir/s' + ('00' + su).slice(-3) + '.js').then(function () {
    window.TAFSIRQMAP = window.TAFSIRQMAP || {};
    if (window.TAFSIRQ && +window.TAFSIRQ.surah === +su) { window.TAFSIRQMAP[su] = window.TAFSIRQ; window.TAFSIRQ = null; }
    go();
  }).catch(function () {});
}
/* البحث في كل قسم على محتواه وحده: لا نتائج من قسم آخر داخل قسم.
   البحث الواسع الذي كان يجمع السنة والتفسير والفقه في شاشة واحدة أُزيل. */
function searchAllView(v) { return searchStartView(v); }
/* ================= السيرة النبوية: سرد متصل =================
   الأحداث الستة والأربعون كما وصلت، بترتيبها، بلا إعادة صياغة ولا ترتيب جديد */
function siraEvents() { return window.SEERAHEV || []; }
function siraEventById(id) {
  var E = siraEvents();
  for (var i = 0; i < E.length; i++) if (E[i].id === id) return E[i];
  return null;
}
/* التاريخ والعهد كما هما في الملف: لا نضع تاريخًا لا يوجد ولا شرطة مكانه */
function siraMeta(ev) {
  var m = [];
  if (ev.period) m.push(tkSecOf(ev) === 'seerah' ? tkSiraPeriod(ev.period) : ev.period);
  if (ev.hijri) m.push(tkSecOf(ev) === 'seerah' ? tkSiraMeta('hijri', ev.hijri) : ev.hijri);
  if (ev.miladi) m.push(tkSecOf(ev) === 'seerah' ? tkSiraMeta('miladi', ev.miladi) : ev.miladi);
  return m;
}
function ptClockText(n) {
  n = n || ptNext(ptState());
  if (n.at === null) return 'موعد الصلاة الجاية مش متاح';
  var l = n.left, h = Math.floor(l / 3600), m = Math.floor((l % 3600) / 60), sec = l % 60;
  var two = function (x) { return x < 10 ? '0' + x : '' + x; };
  return n.name + (n.tomorrow ? ' بكرة' : '') + ' ' + hm12(n.at / 60) + ' · متبقي ' +
    '\u2066' + ar(h) + ':' + ar(two(m)) + ':' + ar(two(sec)) + '\u2069';
}
var PT_TICK = null;
function ptStartTick() {
  var el = document.getElementById('ptlive');
  if (!el) return;
  if (PT_TICK) { clearInterval(PT_TICK); PT_TICK = null; }
  PT_TICK = setInterval(function () {
    var e2 = document.getElementById('ptlive');
    if (!e2 || !document.body.contains(e2)) { clearInterval(PT_TICK); PT_TICK = null; return; }
    var nx = ptNext(ptState());
    e2.textContent = ptClockText(nx);
    var bar = e2.closest('.pthero');
    if (bar) {
      var prev = bar.querySelector('.ptcell2.on');
      if (prev && prev.dataset.ptkey === nx.key) return;
      if (prev) prev.classList.remove('on');
      var next = nx.key ? bar.querySelector('[data-ptkey="' + nx.key + '"]') : null;
      if (next) next.classList.add('on');
    }
  }, 1000);
}
/* علامة الموقع: مسار SVG، لأن الحرف «◈» مش علامة موقع ومش بيترسم زيها في كل خط */
var PINSVG = '<svg class="pin" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  '<path d="M12 2c-3.87 0-7 3.13-7 7 0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5a2.5 2.5 0 1 1 0-5 2.5 2.5 0 0 1 0 5z"/></svg>';
function prayerStrip() {
  if (!window.PRAY) return '';
  var d = ptState(), t = ptToday(d), nx = ptNext(d);
  var g = new Date(), gtxt;
  /* التاريخ بالعربي بأرقام عربية-هندية وبالسنة: toLocaleDateString بيرجّع أرقام لاتينية */
  var WD = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
  var GM = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  /* اليوم لوحده على اليمين، والتاريخين مرتّبين فوق بعض على الشمال — مفيش لزق */
  gtxt = ar(g.getDate()) + ' ' + GM[g.getMonth()] + ' ' + ar(g.getFullYear()) + '\u00A0م';
  var hi = hijriInfo(1), htxt = '';
  if (hi && hi[0]) htxt = ar(hi[0][1]) + ' ' + HIJRI_MONTHS[hi[0][0] - 1] + ' ' + ar(hi[0][3]) + '\u00A0هـ';
  var html = '<div class="pthero" data-ptopen="1" role="button" tabindex="0">' +
    '<div class="phead2">' +
      '<div class="phright">' +
        '<span class="ptday">النهاردة ' + esc(WD[g.getDay()]) + '</span>' +
        '<span class="ptcity">' + PINSVG + esc(ptCoords(d).name) + '</span>' +
      '</div>' +
      '<div class="phleft">' +
        '<span class="ptg">' + esc(gtxt) + '</span>' +
        (htxt ? '<span class="pth">' + esc(htxt) + '</span>' : '') +
      '</div>' +
    '</div>' +
    '<div class="ptbar">';
  PRAYERS.forEach(function (pr) {
    var off = d.on[pr[0]] === false;
    var t12 = hm12(t[pr[0]]).split('\u00A0');
    html += '<span class="ptcell2' + (nx.name === pr[1] ? ' on' : '') + (off ? ' off' : '') + '" data-ptkey="' + pr[0] + '">' +
      '<span class="n">' + pr[1] + '</span><span class="v">' + t12[0] + '</span></span>';
  });
  html += '</div>' +
    /* العدّاد جوه بلوك الصلوات تحته مباشرة ومتمركز: مش بعيد على الشمال */
    '<div class="ptliverow"><span class="ptlive" id="ptlive">' + ptClockText(nx) + '</span></div>' +
    '</div>';
  afterPaint(ptStartTick);
  return html;
}

function homeView() {
  /* قسم الحديث شاشة داخلية: لازم يبقى فيها سهم رجوع للرئيسية،
     وكانت بتسمّي نفسها باسم التطبيق وتخفي السهم فتبان كأنها الرئيسية */
  setTitle('السنة النبوية'); setBack(true);
  afterPaint(warmIndex);            /* the index lands while he browses, before he searches */
  /* تحميل هادي في الخلفية: فقه/شجرة الأقسام تبقى جاهزة قبل ما يدوس عليها */
  afterPaint(function () {
    /* الفهرس الأول (البحث أكتر حاجة بتتستخدم)، وبعده الفقه والشجرة */
    /* التحميل الهادي متأخر شوية عشان ميزاحمش أول بحث أو أول ضغطة */
    setTimeout(function () { try { loadBid(); } catch (e) { } }, 2500);
    setTimeout(function () { try { loadTreeManifest(); } catch (e) { } }, 5000);
    /* الفقه ٢٥٥ ملف: تحميلهم كلهم في الخلفية كان بيعمل بلوك نص ثانية على المعالج البطيء.
       بيستنوا أول ما القسم يتفتح، وبعد كده بيفضلوا محمّلين */
    var fu = false; try { fu = localStorage.getItem('fiqhused') === '1'; } catch (e) { }
    if (fu) setTimeout(function () { try { fiqhLoadAll(); } catch (e) { } }, 7000);
  });
  /* الفهرس الصغير (data/tree.js) بيدي المواضيع وأعدادها من غير ما نستنى ملف البيانات الكبير */
  var TR = window.TREE || null;
  var TP = TOPICS.length ? TOPICS : ((TR && TR.topics) || []);
  var total = BOOKS.length ? BOOKS.reduce(function (a, b) { return a + b.n; }, 0) : ((TR && TR.total) || 0);
  var day = dailyCard();
  var html = '<div class="search"><input id="q" type="search" placeholder="ابحث في كل الأحاديث…" autocomplete="off"></div><div id="qres"></div>';
  var dates = dateLine();
  if (day) {
    var t = day.text;
    if (t.length > 150) { var cut = t.slice(0, 150); cut = cut.slice(0, cut.lastIndexOf(' ')); t = cut + '…'; }
    html += '<div class="daycard" data-day="' + day.doc + '">' +
      '<div class="dayhead"><span class="daylab">حديث اليوم</span></div>' +
      '<div class="daytxt">' + esc(t) + '</div>' +
      '<div class="daygo">اقرأ الحديث ‹</div></div>';
  } else if (dates) {
    html += '<div class="dateline">' + dates + '</div>';
  }
  html += recentBox('sunna');
  html += '<div class="rows nlink"><button class="row" data-nasih="1"><span class="nlt">أحاديث لا تصح</span>' +
    '<span class="nls">أقوال تجري على الألسنة على أنها من كلامه ﷺ، وحكم أهل العلم عليها بلفظهم</span>' +
    '<span class="nlx" id="nasihN"></span></button></div>';
  html += '<div class="countline">' + nHadith(total) + ' · ' + nTopic(TP.length) + ' · بدون إنترنت</div>';
  html += '<h2 class="sect">الموضوعات</h2><div class="tiles">';
  TP.forEach(function (tp, i) {
    if (!tp.n) return;
    html += '<button class="tile" data-topic="' + i + '"><span class="tn">' + esc(tp.name) + '</span><span class="tc">' + ar(tp.n) + '</span></button>';
  });
  html += '</div>';
  view.innerHTML = html;
  /* the box stays where it is: results appear under it. Replacing the view on every
     keystroke destroyed the input mid-typing and the next letter landed in its place. */
  var q = document.getElementById('q'), timer, QTOK = 0;
  var box = document.getElementById('qres');
  var runQ = function () {
    var v = q.value.trim();
    if (!box) return;
    if (!v) { QTOK++; box.innerHTML = ''; return; }
    if (!VOCAB) { box.innerHTML = '<div class="hint">جارٍ التحضير…</div>'; ensureIndexFor(v).then(runQ, function () { box.innerHTML = idxRetryLine(); }); return; }
    var r = searchQuery(v);
    if (!r.hits || !r.hits.length) { box.innerHTML = '<div class="hint">لا أحاديث بهذه الكلمات.</div>'; return; }
    /* النتيجة حديث: نصّه فوق ومرجعه تحته — مش اسم الكتاب */
    var tok = ++QTOK;
    var top = r.hits.slice(0, 20), cnt = {}, ids = [];
    top.forEach(function (d) {
      cnt[d] = r.counts ? r.counts[d] : 1;
      var bid = BOOKS[bookIndex(d)].id;
      if (ids.indexOf(bid) < 0) ids.push(bid);
    });
    Promise.all(ids.map(loadBook)).then(function () {
      if (tok !== QTOK) return;                       /* حرف أحدث اتكتب: النتيجة دي قديمة */
      var ranked = top.map(function (d) {
        var nt = norm(textOf(d) || ''), ph = 0;
        for (var i = 0; i < r.phrases.length; i++) if (nt.indexOf(r.phrases[i]) >= 0) ph++;
        return { d: d, ph: ph, c: cnt[d] || 0, len: nt.length };
      });
      ranked.sort(function (a, b) { return b.ph - a.ph || b.c - a.c || a.len - b.len || a.d - b.d; });
      var html2 = '<h2 class="sect">' + (r.hits.length > ranked.length
        ? 'أول ' + ar(ranked.length) + ' من ' + nHadith(r.hits.length) : nHadith(r.hits.length)) + '</h2><div class="rows">';
      ranked.forEach(function (o) {
        var d = o.d, bk = BOOKS[bookIndex(d)];
        html2 += '<button class="row qhit" data-doc="' + d + '"><span class="snip">' + snippet(shownText(d), r.terms) + '</span>' +
          '<span class="lvs">' + esc(bk.title) + ' · ' + esc(bk.sections[SEC[d]] || '') +
          (NUMS[d] ? ' · حديث ' + ar(NUMS[d]) : '') + '</span></button>';
      });
      box.innerHTML = html2 + '</div>';
    }, function () { if (tok === QTOK) box.innerHTML = '<div class="hint">تعذّر تحميل النصوص.</div>'; });
  };
  if (q) srchBind(q, document.getElementById('qres'), function (v, qn, cb) { runQ(); cb(document.getElementById('qres').innerHTML); });
  view.onclick = function (e) {
    var dc = e.target.closest('[data-day]');
    if (dc) return push(function () { hadithView(+dc.dataset.day); }, 'حديث اليوم');
    var dd = e.target.closest('[data-doc]');
    if (dd) return push(function () { hadithView(+dd.dataset.doc); }, 'حديث');
    var nx = e.target.closest('[data-nasih]');
    if (nx) return push(nasihHome, 'أحاديث لا تصح');
    if (e.target.closest('[data-recent="sunna"]')) return openRecent('sunna');
    var t2 = e.target.closest('[data-topic]');
    if (t2) return push(function () { topicView(+t2.dataset.topic); }, (TP[+t2.dataset.topic] || {}).name || '', null, true);
  };
  nasihLoad().then(function () {
    var el = document.getElementById('nasihN');
    if (el && window.NASIH) el.textContent = ar(window.NASIH.rows.length);
  });
}


/* ================= topic (باب) search ================= */
/* Each concept is a list of options; an option is a set of stems that must ALL be present.
   A synonym maps the concept, not the root: تكبير reaches «افتتاح الصلاة» only as a phrase. */
var TSYN = {
  'جناز': [['جناز'], ['جنائز'], ['جنازه']],
  'ميت': [['جنائز'], ['جنازه']],
  'تكبير': [['تكبير'], 'افتتاح الصلاه', 'تكبيره الاحرام'],
  'افتتاح': [['افتتاح'], ['تكبير']],
  'زواج': [['زواج'], ['نكاح']], 'نكاح': [['نكاح'], ['زواج']],
  'صوم': [['صوم'], ['صيام']], 'صيام': [['صيام'], ['صوم']],
  'صدق': [['صدق'], ['زكا']], 'زكا': [['زكا'], ['صدق']],
  'وضوء': [['وضوء'], ['طهار']], 'طهار': [['طهار'], ['وضوء']],
  'خمر': [['خمر'], ['مسكر']], 'سرق': [['سرق'], ['سارق']],
  'عيد': [['عيد'], ['عيدين']], 'مطر': [['مطر'], ['استسقاء']],
  'كسوف': [['كسوف'], ['خسوف']], 'نذر': [['نذر'], ['نذور']],
  'ذبح': [['ذبح'], ['اضحي'], ['هدي']], 'والد': [['والد'], ['بر']]
};
var TSTOP = {};
'في من على عن الى الي ما هو هي هذا هذه ذلك التي الذي و او ثم باب كتاب حديث احاديث صلى الله رسول النبي'.split(' ').forEach(function (w) { TSTOP[w] = 1; });
var TSUF = ['هما', 'هم', 'ها', 'كم', 'نا', 'ه', 'ي'];
function tStem(w) {
  if (w.length > 4 && w.slice(0, 2) === 'ال') w = w.slice(2);
  for (var i = 0; i < TSUF.length; i++) {
    var s = TSUF[i];
    if (w.length - s.length >= 3 && w.slice(w.length - s.length) === s) return w.slice(0, w.length - s.length);
  }
  return w;
}
(function () {
  var k, i, j, opts, o, v;
  for (k in TSYN) {
    opts = TSYN[k];
    for (i = 0; i < opts.length; i++) {
      o = opts[i];
      if (typeof o === 'string') {
        opts[i] = norm(o).split(' ').map(tStem).join(' ');
        continue;
      }
      for (j = 0; j < o.length; j++) {
        v = norm(o[j]).split(' ')[0];
        if (v) o[j] = tStem(v);
      }
    }
  }
})();
function tConcepts(q) {
  var ws = norm(q).split(' '), out = [];
  for (var i = 0; i < ws.length; i++) {
    var w = ws[i];
    if (!w || w.length < 3 || TSTOP[w]) continue;
    var st = tStem(w);
    out.push(TSYN[st] ? TSYN[st] : [[st]]);
  }
  return out;
}
var TIDX = null, SHOW_WIDER = false;
function buildTopicIdx() {
  if (TIDX) return TIDX;
  var byBab = {}, bySec = {}, d, k, bi, b, si;
  for (d = 0; d < N; d++) {
    bi = bookIndex(d);
    if (BID) { b = BID[d]; if (b !== 65535) { k = bi + ':' + b; (byBab[k] || (byBab[k] = [])).push(d); } }
    si = SEC[d];
    if (si !== 65535) { k = bi + ':' + si; (bySec[k] || (bySec[k] = [])).push(d); }
  }
  function mk(map, titleOf, df) {
    var arr = [], kk, t, ws, st, i, s;
    for (kk in map) {
      t = titleOf(kk);
      if (!t) continue;
      st = {}; ws = norm(t).split(' '); var seq = [];
      for (i = 0; i < ws.length; i++) if (ws[i].length > 1) { var sw = tStem(ws[i]); st[sw] = 1; seq.push(sw); }
      for (s in st) df[s] = (df[s] || 0) + 1;
      arr.push({ k: kk, t: t, st: st, sq: ' ' + seq.join(' ') + ' ', docs: map[kk] });
    }
    return arr;
  }
  var dfb = {}, dfs = {};
  var babs = mk(byBab, function (k) {
    var p = k.split(':'), lst = (BABS && BABS[BOOKS[+p[0]].id]) || [], e = lst[+p[1]];
    return e ? e[1] : '';
  }, dfb);
  var secs = mk(bySec, function (k) {
    var p = k.split(':');
    return (BOOKS[+p[0]].sections || [])[+p[1]] || '';
  }, dfs);
  TIDX = { babs: babs, secs: secs, dfb: dfb, dfs: dfs, nb: babs.length, ns: secs.length };
  return TIDX;
}
function tIdf(df, n, w) { return Math.log(n / ((df[w] || 0) || 1)); }
function optScore(opt, it, idf) {
  var sc = 0, i, ws;
  if (typeof opt === 'string') {
    if (!it.sq || it.sq.indexOf(' ' + opt + ' ') < 0) return -1;
    ws = opt.split(' ');
    for (i = 0; i < ws.length; i++) sc += idf(ws[i]);
    return sc;
  }
  for (i = 0; i < opt.length; i++) {
    if (!it.st[opt[i]]) return -1;
    sc += idf(opt[i]);
  }
  return sc;
}
function conScore(cp, it, idf) {
  var best = -1, sc;
  for (var i = 0; i < cp.length; i++) {
    sc = optScore(cp[i], it, idf);
    if (sc > best) best = sc;
  }
  return best;
}
function tRun(cps, arr, df, n) {
  if (!cps.length) return { hits: [], full: 0 };
  var idf = function (w) { return tIdf(df, n, w); }, i, j;
  var cmax = [], gate = 0;
  for (i = 0; i < cps.length; i++) {
    var top = 0;
    for (j = 0; j < cps[i].length; j++) {
      var o = cps[i][j], sc0 = 0, z;
      if (typeof o === 'string') { var ws2 = o.split(' '); for (z = 0; z < ws2.length; z++) sc0 += idf(ws2[z]); }
      else for (z = 0; z < o.length; z++) sc0 += idf(o[z]);
      if (sc0 > top) top = sc0;
    }
    cmax.push(top);
  }
  var full = 0;
  for (i = 0; i < cps.length; i++) full += cmax[i];
  for (i = 1; i < cps.length; i++) if (cmax[i] > cmax[gate]) gate = i;
  var hits = [];
  for (i = 0; i < arr.length; i++) {
    var it = arr[i], sc = 0, all = true;
    for (j = 0; j < cps.length; j++) {
      var s1 = conScore(cps[j], it, idf);
      if (s1 < 0) { all = false; if (j === gate) { sc = -1; break; } }
      else sc += s1;
    }
    if (sc < 0) continue;
    var gateScore = conScore(cps[gate], it, idf);
    if (gateScore < 0) continue;
    hits.push({ it: it, sc: sc, all: all });
  }
  hits.sort(function (a, b) { return b.sc - a.sc || b.it.docs.length - a.it.docs.length; });
  return { hits: hits, full: full };
}
function topicSearch(q) {
  var idx = buildTopicIdx(), cps = tConcepts(q);
  var out = { chips: [], singles: 0, partial: 0, wider: [], docs: [], widerDocs: [], nb: 0, ns: 0 };
  if (!cps.length) return out;
  var rb = tRun(cps, idx.babs, idx.dfb, idx.nb), seen = {}, i, j, k;
  out.nb = rb.hits.length;
  for (i = 0; i < rb.hits.length; i++) {
    var h = rb.hits[i], n = h.it.docs.length;
    if (h.all && n >= 2) {
      var own = true, need = {};
      for (j = 0; j < cps.length; j++) {
        if (!h.it.st[cps[j][0][0]]) {
          own = false;
          var lit = cps[j][0][0];
          if (TCONCEPT[lit]) {
            var conf = TSCONF[lit] || [lit];
            for (var y3 = 0; y3 < conf.length; y3++) need[conf[y3]] = 1;
          }
        }
      }
      out.chips.push({ title: h.it.t, book: BOOKS[+h.it.k.split(':')[0]].title, docs: h.it.docs.slice(), own: own, need: need, dropped: 0 });
      for (j = 0; j < n; j++) seen[h.it.docs[j]] = 1;
    } else if (h.all) out.singles++;
    else if (n >= 2) out.partial++;
  }
  for (i = 0; i < out.chips.length; i++) {
    for (j = 0; j < out.chips[i].docs.length; j++) out.docs.push(out.chips[i].docs[j]);
  }
  var rs = tRun(cps, idx.secs, idx.dfs, idx.ns), wseen = {}, wdocs = [];
  out.ns = rs.hits.length;
  for (i = 0; i < rs.hits.length; i++) {
    var sc = rs.hits[i], docs = sc.it.docs;
    out.wider.push({ title: sc.it.t, book: BOOKS[+sc.it.k.split(':')[0]].title, count: docs.length });
    for (j = 0; j < docs.length; j++) { if (!seen[docs[j]] && !wseen[docs[j]]) { wseen[docs[j]] = 1; wdocs.push(docs[j]); } }
  }
  wdocs.sort(function (a, b) { return a - b; });
  out.widerDocs = wdocs;
  return out;
}

/* stems that confirm a hadith really belongs to the topic when the باب was reached by a synonym */
var TSCONF = {
  'تكبير': ['تكبير', 'تكبيرة', 'يكبر', 'كبر', 'مكبر', 'كبره'],
  'جناز': ['جناز', 'جنائز', 'جنازه'],
  'ميت': ['جناز', 'جنائز', 'جنازه'],
  'زواج': ['زواج', 'نكاح'], 'نكاح': ['نكاح', 'زواج'],
  'صوم': ['صوم', 'صيام'], 'صيام': ['صيام', 'صوم'],
  'صدق': ['صدق', 'زكا'], 'زكا': ['زكا', 'صدق'],
  'وضوء': ['وضوء', 'طهار'], 'طهار': ['طهار', 'وضوء'],
  'خمر': ['خمر', 'مسكر'], 'سرق': ['سرق', 'سارق'],
  'عيد': ['عيد', 'عيدين'], 'مطر': ['مطر', 'استسقاء'],
  'كسوف': ['كسوف', 'خسوف'], 'نذر': ['نذر', 'نذور'],
  'ذبح': ['ذبح', 'اضحي', 'هدي'], 'والد': ['والد', 'بر'],
  'افتتاح': ['افتتاح', 'تكبير', 'يكبر', 'كبر']
};
(function () {
  for (var k in TSCONF) {
    var out = [];
    for (var i = 0; i < TSCONF[k].length; i++) {
      var w = norm(TSCONF[k][i]).split(' ')[0];
      if (w) out.push(tStem(w));
    }
    TSCONF[k] = out;
  }
})();
var TCONCEPT = { 'تكبير': 1, 'افتتاح': 1, 'زواج': 1, 'نكاح': 1, 'صوم': 1, 'صيام': 1, 'صدق': 1, 'زكا': 1, 'وضوء': 1, 'طهار': 1, 'خمر': 1, 'سرق': 1, 'عيد': 1, 'مطر': 1, 'كسوف': 1, 'نذر': 1, 'ذبح': 1, 'والد': 1 };
function hasNeed(n) { for (var k in n) return true; return false; }
var TMEMO = {};
function tStemsOf(d) {
  if (TMEMO[d]) return TMEMO[d];
  var t = matnOf(d) || textOf(d) || '', ws = norm(t).split(' '), st = {};
  for (var i = 0; i < ws.length; i++) if (ws[i].length > 1) st[tStem(ws[i])] = 1;
  TMEMO[d] = st;
  return st;
}
function gradeOrder(d) {
  var g = gradeOf(d);
  if (!g) return 3;
  if (/صحيح/.test(g[0])) return 0;
  if (/حسن/.test(g[0])) return 1;
  if (/ضعيف/.test(g[0])) return 2;
  return 3;
}
function interleave(docs) {
  var out = [], lastBook = -1, run = 0, pool = docs.slice();
  while (pool.length) {
    var pick = -1;
    for (var i = 0; i < pool.length; i++) {
      var b = bookIndex(pool[i]);
      if (!(b === lastBook && run >= 2)) { pick = i; break; }
    }
    if (pick < 0) pick = 0;
    var d = pool.splice(pick, 1)[0], b2 = bookIndex(d);
    if (b2 === lastBook) run++; else { lastBook = b2; run = 1; }
    out.push(d);
  }
  return out;
}

/* ---------- duplicate removal: identical matn only ---------- */
function dedupKey(d) {
  var t = matnOf(d);
  if (t === null || t === undefined) t = textOf(d) || '';
  return norm(t);
}
function gradeRank(d) {
  var g = gradeOf(d);
  if (!g) return 2;
  return /صحيح/.test(g[0]) ? 0 : 1;
}
function bookRank(d) {
  var id = BOOKS[bookIndex(d)].id;
  return id === 'bukhari' ? 0 : (id === 'muslim' ? 1 : 2);
}
function betterDoc(a, b) {
  var ga = gradeRank(a), gb = gradeRank(b);
  if (ga !== gb) return ga < gb;
  var ba = bookRank(a), bb = bookRank(b);
  if (ba !== bb) return ba < bb;
  return a < b;
}
function dedupDocs(docs) {
  var at = {}, reps = [], order = [], i, d, k;
  for (i = 0; i < docs.length; i++) {
    d = docs[i];
    k = dedupKey(d);
    if (!k) { order.push({ single: d }); continue; }
    if (at[k] === undefined) { at[k] = order.length; order.push({ key: k, best: d, n: 1 }); }
    else { var slot = order[at[k]]; slot.n++; if (betterDoc(d, slot.best)) slot.best = d; }
  }
  for (i = 0; i < order.length; i++) reps.push(order[i].single !== undefined ? order[i].single : order[i].best);
  return reps;
}

/* ---------- short commentary: meaning sentences only ---------- */
var LEXRE = /الائتزار|الاستنجاء|ويقال|يقال:|في اللغة|لغةً|مفرده|مفردها|وجمعه|جمعه:|بكسر|بفتح|بضم|بسكون|مهملة|معجمة|إعراب|اعراب|مصدر|فعيل|مفعول|مثقل|مخفف|قال ابن|ابن القصار|القصّار|تصغير|مخففة|مشددة|تصحيف|بالضم|بالفتح|بالكسر|حكاه|الجوهري|القتبي|الأصيلي|وعاء|الرواية|رواية|في رواية|لفظ|بالباء|بالياء|بالمثناة|جمعه|واحدها|جمعها/;
var READRE = /رويناه|رواية|اختلف فيه رواة|اختلف رواة|قرئ|بالتشديد|بالتخفيف|في بعض الروايات/;
var MEANRE = /أي:|أي |أيَّ|معنى|يعني|المراد|يفيد|يستفاد|فائدة|الحكم|دلّ|دليل|فيه |في الحديث|يدل|يقتضي|الحديث/;
function bal(p) { var o = (p.match(/\x28/g) || []).length, c = (p.match(/\x29/g) || []).length; return o - c; }
function bal(p) { var o = (p.match(/\x28/g) || []).length, c = (p.match(/\x29/g) || []).length; return o - c; }
var PRONRE = /^(هو|هي|هذا|هذه|هذان|ذلك|تلك|أولئك|الذي|التي|أنه|أنها|أنهم|لأن|لأنه|لأنها|لكن|لكنه|لكنها|لكنهم|وهو|وهي|وذلك|وهذا|وكذلك|فإن|فإنه|فإنها|وإن|وإذا|وقد|وفي|ومن|وعن|وأن|وأنه|حتى|إذ|وقال|فقال|قال|قلت|فقلت)\b/;
var STARTRE = /^[\(\s]*(و?\(?)?(قوله|وقوله|معنى|ومعنى|أي|يعني|المراد|هذا|هذه|ذلك|الحديث|و?الحديث|وقد|قد|وفي|ومن|وقال|قال|قالت|قلت|قيل|فيه|يستفاد|يفيد|يدل|دلّ|دليل|ظاهر|الأول|الأصح|الصواب|الحكم|و?المعنى|فمعنى|ومعنى|وقيل|وقوله|الراجح)/;
var GLOSSRE = /(^|\s)و?\([^)]{1,26}\)\s*[:،؛]|(^|\s)و?[\u0621-\u064A]{2,14}\s*:\s/;
function shortSharh(t) {
  var parts = t.split(/(?<=[.\u061B\u061F!])\s+/), i, first = -1, last = -1, gloss = 0, n = 0;
  for (i = 0; i < parts.length; i++) {
    var p1 = parts[i];
    if (!p1) continue;
    var p2 = p1.replace(/^[\s.\u00B7\u061B]+/, '');
    if (!MEANRE.test(p2)) continue;
    if (LEXRE.test(p2.slice(0, 45)) || READRE.test(p2)) continue;
    if (first < 0) first = i;
    last = i;
  }
  if (first < 0) return '';
  var f0 = first, guard = 0;
  while (first > 0 && guard < 3) {
    var f = parts[first].trim();
    if (bal(f) < 0 || PRONRE.test(f) || !STARTRE.test(f)) { first--; guard++; continue; }
    break;
  }
  if (guard >= 3) {
    var g2 = parts[first].trim();
    if (bal(g2) < 0 || PRONRE.test(g2) || !STARTRE.test(g2)) first = f0;
  }
  guard = 0;
  while (last > first + 1 && guard++ < 6) {
    var l = parts[last];
    if (bal(l) > 0 || /[:\u060C]\s*$/.test(l) || /(^|\s)(أي|يعني|المراد|ومعنى|معنى)\s*:?\s*$/.test(l)) { last--; continue; }
    break;
  }
  var run = parts.slice(first, last + 1);
  for (i = 0; i < run.length; i++) {
    n++;
    if (LEXRE.test(run[i].slice(0, 45)) || READRE.test(run[i]) || GLOSSRE.test(run[i])) gloss++;
  }
  if (n && gloss / n >= 0.34) return '';
  var out = run.join(' ').trim();
  var w = out.split(' ').length;
  if (run.length === 1) { if (w < 8) return ''; }
  else if (w < 12) return '';
  if (w > 0.85 * t.split(' ').length) return '';
  return out;
}
function docRow(d, terms) {
  var bk = BOOKS[bookIndex(d)], g = gradeOf(d);
  return '<div class="row" data-doc="' + d + '"><div class="ref"><span>' + esc(bk.title) + '</span><span>·</span><span>' +
    esc(bk.sections[SEC[d]] || '') + '</span>' + (g ? '<span class="grade">' + esc(g[0]) + '</span>' : '') +
    '</div><div class="snip">' + snippet(shownText(d), terms) + '</div></div>';
}
function renderRows(docs, box, terms) {
  if (!box || !docs.length) return;
  var need = {}, ids = [], i;
  for (i = 0; i < docs.length; i++) { var bid = BOOKS[bookIndex(docs[i])].id; if (!need[bid]) { need[bid] = 1; ids.push(bid); } }
  Promise.all(ids.map(loadBook)).then(function () {
    var html = '';
    for (i = 0; i < docs.length; i++) html += docRow(docs[i], terms || []);
    box.innerHTML = html;
  }).catch(function () { box.innerHTML = '<div class="hint">تعذّر تحميل البيانات.</div>'; });
}
function doTopicSearch(q) {
  var box = document.getElementById('res');
  if (!box) return;
  loadBabs().then(function () {
    var r = topicSearch(q), terms = norm(q).split(' ').filter(function (w) { return w.length > 2; });
    var need = {}, ids = [], i, j;
    for (i = 0; i < r.chips.length; i++) {
      for (j = 0; j < r.chips[i].docs.length; j++) {
        var bid = BOOKS[bookIndex(r.chips[i].docs[j])].id;
        if (!need[bid]) { need[bid] = 1; ids.push(bid); }
      }
    }
    return Promise.all(ids.map(loadBook)).then(function () {
      var seen = {}, docs = [], chips = [], singles = r.singles;
      for (i = 0; i < r.chips.length; i++) {
        var c = r.chips[i], keep = [];
        if (!c.own && hasNeed(c.need)) {
          for (j = 0; j < c.docs.length; j++) {
            var st = tStemsOf(c.docs[j]), ok = false, w;
            for (w in c.need) if (st[w]) { ok = true; break; }
            if (ok) keep.push(c.docs[j]); else c.dropped++;
          }
          c.docs = keep;
        }
        if (c.docs.length >= 2) chips.push(c);
        else if (c.docs.length === 1) singles++;
        for (j = 0; j < c.docs.length; j++) if (!seen[c.docs[j]]) { seen[c.docs[j]] = 1; docs.push(c.docs[j]); }
      }
      for (i = 0; i < chips.length; i++) chips[i].docs = dedupDocs(chips[i].docs);
      chips = chips.filter(function (c) { return c.docs.length >= 2; });
      docs = dedupDocs(docs);
      r.chips = chips;
      r.docs = docs;
      r.singles = singles;
      if (!r.docs.length) {
        box.innerHTML = '<div class="hint">لا موضوع بهذا الاسم. جرّب بحث الكلمة.</div>';
        return;
      }
      var base = r.docs.slice();
      base.sort(function (a, b) { return gradeOrder(a) - gradeOrder(b); });
      var tDocs = interleave(base.length > 60 ? base.slice(0, 60) : base);
      var html = '<div class="hint">' + ar(r.docs.length) + ' حديثًا في الموضوع</div><div id="tlist"></div>';
      if (r.chips.length) {
        html += '<h2 class="sect">ضيّق على باب</h2><div class="tiles">';
        r.chips.forEach(function (c, i2) {
          html += '<button class="tile" data-chip="' + i2 + '"><span class="tn">' + esc(c.title) + '</span><span class="tbook">' + esc(c.book) + '</span><span class="tc">' + ar(c.docs.length) + '</span></button>';
        });
        html += '</div>';
      }
      box.innerHTML = html;
      renderRows(tDocs, document.getElementById('tlist'), terms);
      box.onclick = function (e) {
        var c2 = e.target.closest('[data-chip]');
        if (c2) {
          var ch = r.chips[+c2.dataset.chip];
          box.innerHTML = '<div class="hint">' + esc(ch.title) + ' · ' + esc(ch.book) + ' · ' + nHadith(ch.docs.length) + '</div><div id="tlist"></div>';
          renderRows(ch.docs, document.getElementById('tlist'), terms);
          return;
        }
        var el = e.target.closest('[data-doc]');
        if (el) push(function () { hadithView(+el.dataset.doc); }, 'حديث');
      };
    });
  });
}

function searchStartView(q0) {
  setTitle('البحث'); setBack(true);
  /* the box is drawn at once and never redrawn while he types: the index arriving
     later must not swallow or reorder a keystroke */
  view.innerHTML = '<div class="search"><input id="q" type="search" value="' + esc(q0 || '') + '" placeholder="ابحث في كل الأحاديث…" autocomplete="off"></div>' +
    '<div class="searchrow"><button class="mode" id="qgo">ابحث</button></div>' +
    '<div class="hint" id="qhint">' + (VOCAB ? 'اكتب كلمة ثم اضغط «ابحث».' : 'جارٍ التحضير… يمكنك أن تكتب الآن.') + '</div>';
  var input = document.getElementById('q');
  input.focus();
  var hint = document.getElementById('qhint');
  var go = function () {
    var v = input.value.trim();
    if (!v) { input.focus(); return; }
    if (VOCAB) { push(function () { resultsView(v); }, 'البحث'); return; }
    hint.textContent = 'جارٍ التحضير…';
    ensureIndexFor(v).then(function () { push(function () { resultsView(v); }, 'البحث'); },
      function () { hint.textContent = 'تعذّر تحضير فهرس البحث.'; });
  };
  input.onkeydown = function (e) { if (e.key === 'Enter') { e.preventDefault(); go(); } };
  var btn = document.getElementById('qgo');
  if (btn) btn.onclick = go;
  if (!VOCAB) ensureIndexFor('').then(function () { if (hint) hint.textContent = 'اكتب كلمة ثم اضغط «ابحث».'; }, function () { });
}

function resultsView(q) {
  setTitle('نتائج البحث'); setBack(true);
  if (!META_APPLIED) {
    view.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>';
    ensureMeta().then(function () { resultsView(q); });
    return;
  }
  if (!VOCAB) {
    view.innerHTML = '<div class="hint">…</div>';
    ensureIndexFor(q).then(function () { resultsView(q); }, function () {
      view.innerHTML = '<div class="emptyline">' + idxRetryLine() + '</div>';
    });
    return;
  }
  view.innerHTML = '<div class="search"><input id="q" type="search" value="' + esc(q) + '" autocomplete="off"></div><div id="res"><div class="hint">…</div></div>';
  var input = document.getElementById('q'), timer;
  function run(v) { if (SEARCHMODE === 'topic') doTopicSearch(v); else doSearch(v); }
  input.addEventListener('input', function () {
    clearTimeout(timer);
    timer = setTimeout(function () { run(input.value); }, 160);
  });
  run(q);
  input.focus();
}

function doSearch(q) {
  var box = document.getElementById('res');
  if (!box) return;
  if (!META_APPLIED) { box.innerHTML = '<div class="loadrow"><span class="spinner"></span><span>جارٍ البحث…</span></div>'; ensureMeta().then(function () { doSearch(q); }); return; }
  var r = searchQuery(q);
  if (r.hits === null) { box.innerHTML = ''; return; }
  if (!r.hits.length) { box.innerHTML = '<div class="hint">لا نتائج.</div>'; return; }
  var top = r.hits.length > 400 ? r.hits.slice(0, 400) : r.hits;
  /* عدد الكلمات المطابقة لكل حديث يُنسخ الآن: المخزن بيتكتب فوقه مع أول حرف جديد */
  var cnt = {};
  for (var i = 0; i < top.length; i++) cnt[top[i]] = r.counts ? r.counts[top[i]] : 1;
  var need = {}, ids = [];
  for (var i = 0; i < top.length; i++) { var b = BOOKS[bookIndex(top[i])].id; if (!need[b]) { need[b] = 1; ids.push(b); } }
  Promise.all(ids.map(loadBook)).then(function () {
    var ranked = top.map(function (d) {
      var nt = norm(textOf(d) || ''), ph = 0;
      for (var i = 0; i < r.phrases.length; i++) if (nt.indexOf(r.phrases[i]) >= 0) ph++;
      return { d: d, ph: ph, c: cnt[d] || 0, len: nt.length };
    });
    ranked.sort(function (a, b) { return b.ph - a.ph || b.c - a.c || a.len - b.len || a.d - b.d; });
    var dd = dedupDocs(ranked.map(function (o) { return o.d; }));
    var rankOf = {};
    ranked.forEach(function (o, i) { rankOf[o.d] = i; });
    dd.sort(function (a, b) { return rankOf[a] - rankOf[b]; });
    var shown = Math.min(dd.length, 60);
    var html = '<div class="hint">' + (r.hits.length > shown ? 'أول ' + ar(shown) + ' من ' + nHadith(r.hits.length) : nHadith(r.hits.length)) + '</div>';
    dd.slice(0, 60).forEach(function (d) {
      var bk = BOOKS[bookIndex(d)], g = gradeOf(d);
      html += '<div class="row" data-doc="' + d + '"><div class="ref"><span>' + esc(bk.title) + '</span><span>·</span><span>' +
        esc(bk.sections[SEC[d]] || '') + '</span>' + (NUMS[d] ? '<span>·</span><span>حديث ' + ar(NUMS[d]) + '</span>' : '') +
        (g ? '<span class="grade">' + esc(g[0]) + '</span>' : '') +
        '</div><div class="snip">' + snippet(shownText(d), r.terms) + '</div></div>';
    });
    box.innerHTML = html;
    box.onclick = function (e) {
      var el = e.target.closest('[data-doc]');
      if (el) push(function () { hadithView(+el.dataset.doc); }, 'حديث');
    };
  }).catch(function () { box.innerHTML = '<div class="hint">تعذّر تحميل البيانات.</div>'; });
}

/* موضوع -> كتبه مقفولة (اسم الكتاب وعدد أحاديثه في الموضوع)، والكتاب بيتفتح على أبوابه.
   الشاشة بتترسم على طول من الفهرس اللي في الذاكرة (BOOKS + TPC): مفيش أي طلب شبكة ولا انتظار.
   أسماء الأبواب بتيجي بعد كده لوحدها؛ لو ما جتش، بيتقال سطر صغير بدل ما الشاشة تفضل معلّقة. */
function topicView(ti) {
  var TR = window.TREE || null;
  var t = TOPICS[ti] || (TR && TR.topics && TR.topics[ti]) || { name: '', n: 0 };
  setTitle(t.name); setBack(true);
  var head = crumbBar() + screenHead(t.name, nHadith(t.n));
  var html = head, any = 0;
  /* أسماء الكتب وأعدادها من الفهرس الصغير: مفيش أي طلب شبكة ولا انتظار */
  var rowsSrc = null;
  if (TPC && BOOKS.length) {
    rowsSrc = [];
    BOOKS.forEach(function (b) {
      var total = 0;
      for (var d = b.start; d < b.start + b.n; d++) if (TPC[d] === ti) total++;
      if (total) rowsSrc.push({ id: b.id, title: b.title, n: total });
    });
  } else if (TR && TR.topicBooks) rowsSrc = TR.topicBooks[ti] || [];
  (rowsSrc || []).forEach(function (b) {
    any++;
    /* كتاب مافيهوش عناوين أبواب في المصدر: سطر واحد بيفتح أحاديثه على طول */
    if (NOBAB[b.id] || (BABS[b.id] && !BABS[b.id].length)) {
      html += '<div class="rows">' + row('data-tflat="' + b.id + '" data-ti="' + ti + '"', esc(b.title), '', nHadith(b.n), 'lvbook', 'button') + '</div>';
      return;
    }
    var key = 'sunna:' + ti + ':' + b.id, open = treeIsOpen(key);
    html += '<div class="rows">' + row('data-tbook="' + b.id + '"', esc(b.title), '', nHadith(b.n), 'lvbook', 'button') + '</div>';
    html += '<div class="rows" data-tbox="' + b.id + '"' + (open ? '' : ' hidden') + '></div>';
  });
  if (!any) html += '<div class="rows"><div class="hint">لا كتب في هذا الموضوع.</div></div>';
  view.innerHTML = html;
  bindCrumbs();
  view.onclick = function (e) {
    var bk = e.target.closest('[data-tbook]');
    if (bk) {
      var key2 = 'sunna:' + ti + ':' + bk.dataset.tbook;
      var box = view.querySelector('[data-tbox="' + bk.dataset.tbook + '"]');
      var now = box ? box.hasAttribute('hidden') : !treeIsOpen(key2);
      if (box) { if (now) box.removeAttribute('hidden'); else box.setAttribute('hidden', ''); }
      var chev = bk.querySelector('.chev');
      if (chev) chev.classList.toggle('up', now);
      treeSetOpen(key2, now);
      if (now && box && !box.children.length) fillTopicBook(ti, bk.dataset.tbook, box);
      return;
    }
    var fl = e.target.closest('[data-tflat]');
    if (fl) {
      var fb = bookById(fl.dataset.tflat), fti = +fl.dataset.ti, fdocs = [];
      if (fb) for (var fd = fb.start; fd < fb.start + fb.n; fd++) if (TPC && TPC[fd] === fti) fdocs.push(fd);
      var fname = (TOPICS[fti] && TOPICS[fti].name) || '';
      return push(function () { renderList(fdocs, ar(fdocs.length) + ' حديث', fb, 0, fname); }, fname.slice(0, 28));
    }
    var el = e.target.closest('[data-tbab]');
    if (!el) return;
    var q = el.dataset.tbab.split('|');
    push(function () { babView(q[0], +q[2], +q[1]); }, 'باب');
  };
  warmBookData((rowsSrc || []).map(function (b) { return b.id; }));
  fillTopicChapters(ti);
}
function topicChapters(ti, bookId) {
  var bb = BABS[bookId];
  if (!bb) return null;
  /* الأعداد محسوبة سابقًا وجوه ملف الكتاب: مفيش انتظار لأي فهرس تاني */
  var pre = BABT[bookId] && BABT[bookId][ti];
  if (pre) {
    var sx = BABSX[bookId] || {};
    var keys = Object.keys(pre).map(Number).sort(function (a, b) { return a - b; });
    var out = '';
    keys.forEach(function (x) {
      if (!bb[x]) return;
      out += row('data-tbab="' + bookId + '|' + x + '|' + (sx[x] || 0) + '"', esc(bb[x][1]), '', ar(pre[x]), 'lvbab', 'button');
    });
    return out || null;
  }
  var b = bookById(bookId);
  if (!b) return null;
  var per = {}, order = [], total = 0;
  for (var d = b.start; d < b.start + b.n; d++) {
    if (TPC[d] !== ti) continue;
    var x = BID[d];
    if (x === 65535 || !bb[x]) continue;
    if (!per[x]) { per[x] = { n: 0, si: SEC[d] }; order.push(x); }
    per[x].n++; total++;
  }
  if (!order.length) return null;
  var html = '';
  order.forEach(function (x) {
    html += row('data-tbab="' + bookId + '|' + x + '|' + per[x].si + '"', esc(bb[x][1]), '', ar(per[x].n), 'lvbab', 'button');
  });
  return html;
}
/* كتاب مافيهوش عناوين أبواب في المصدر: بنعرض أحاديث الموضوع في سطر واحد،
   بدل رسالة «تعذّر تحميل الأبواب» اللي كانت بتقفل الطريق على الكتاب كله */
/* كتب مالهاش عناوين أبواب في المصدر (٩ من ١٥): سطرها بيفتح أحاديث الموضوع على طول.
   القائمة دي بتخلي أول ضغطة صح من غير ما نستنى ملف الأبواب */
var NOBAB = { malik: 1, darimi: 1, adab: 1, bulugh: 1, mishkat: 1, riyad: 1, shamail: 1, nawawi40: 1, qudsi40: 1 };
function topicFlatRow(ti, bookId) {
  var b = bookById(bookId);
  if (!b || !TPC) return null;
  var n = 0;
  for (var d = b.start; d < b.start + b.n; d++) if (TPC[d] === ti) n++;
  if (!n) return null;
  return row('data-tflat="' + bookId + '" data-ti="' + ti + '"', 'أحاديث الموضوع', '', nHadith(n), 'lvbab');
}
function fillTopicBook(ti, bookId, box) {
  var html = topicChapters(ti, bookId);
  if (html) { box.innerHTML = html; return; }
  box.innerHTML = miniLine('بيفتح الأبواب…');
  loadBabs(bookId).then(function () {
    var paint = function () {
      var h2 = topicChapters(ti, bookId);
      if (!h2 && topicFlatRow(ti, bookId)) {
        /* مفيش عناوين أبواب للكتاب: نفس السطر يفتح أحاديثه، ونشيل خانة الأبواب */
        var host = box.previousElementSibling;
        var rowEl = host && host.querySelector('[data-tbook]');
        if (rowEl) { rowEl.dataset.tflat = bookId; rowEl.dataset.ti = ti; delete rowEl.dataset.tbook; }
        if (box.parentNode) box.parentNode.removeChild(box);
        return;
      }
      box.innerHTML = h2 || miniLine('تعذّر تحميل الأبواب. اضغط هنا وجرّب تاني', function () { fillTopicBook(ti, bookId, box); });
    };
    if (TPC) { paint(); return; }
    ensureMeta().then(paint, paint);      /* أعداد الأبواب محتاجة فهرس الأحاديث؛ الشاشة نفسها ظاهرة خلاص */
  });
}
function fillTopicChapters(ti) {
  if (!view.querySelector('[data-tbox]')) return;
  var paint = function () {
    Array.prototype.forEach.call(view.querySelectorAll('[data-tbox]'), function (box) {
      if (box.children.length || box.hasAttribute('hidden')) return;
      fillTopicBook(ti, box.dataset.tbox, box);
    });
  };
  if (BID && TPC) { paint(); return; }
  Array.prototype.forEach.call(view.querySelectorAll('[data-tbox]'), function (box) {
    if (box.children.length || box.hasAttribute('hidden')) return;
    fillTopicBook(ti, box.dataset.tbox, box);
  });
}
/* book -> أبوابه مباشرة: الضغط على الباب بيفتح أحاديثه، مش على قايمة أبواب تانية.
   اسم القسم بيتكتب كعنوان مجموعة (مش بيتداس) عشان الفهرس الطويل يفضل يتقري. */
function bookView(id) {
  var b = bookOf(id);
  if (!b) return;
  setTitle(b.title); setBack(true);
  var head = crumbBar() + screenHead(b.title, esc(b.author) + ' · ' + nHadith(b.n));
  /* الأقسام بترسم على طول من الفهرس اللي في الذاكرة: مفيش انتظار ولا طلب شبكة */
  var per = {}, order = [];
  for (var d = b.start; d < b.start + b.n; d++) { var si0 = SEC[d]; if (!per[si0]) { per[si0] = 0; order.push(si0); } per[si0]++; }
  var html = head;
  order.forEach(function (si) {
    html += '<h2 class="sect">' + esc(b.sections[si] || b.title) + '</h2>' +
      '<div class="rows">' + row('data-sec="' + si + '"', esc(b.sections[si] || b.title), '', ar(per[si]), 'lvchap') + '</div>';
  });
  view.innerHTML = html;
  bindCrumbs();
  view.onclick = function (e) {
    var el = e.target.closest('[data-bab]');
    if (el) { var x = +el.dataset.bab, si2 = +el.dataset.si; push(function () { babView(id, si2, x); }, 'باب'); return; }
    var s2 = e.target.closest('[data-sec]');
    if (s2) push(function () { sectionView(id, +s2.dataset.sec); }, 'باب');
  };
  bookChapters(id);
}
/* الأبواب بتتحضّر من الفهرس؛ لو الفهرس لسه ما وصلش، الأقسام هي اللي ظاهرة، ومفيش شاشة معلّقة */
function bookChapters(id) {
  var b = bookOf(id);
  if (!b) return;
  loadBabs(id).then(function () {
    if (!view || !document.body.contains(view)) return;
    var bb = BID ? BABS[id] : null;
    if (!bb || !bb.length) return;
    var per = {}, order = [];
    for (var d = b.start; d < b.start + b.n; d++) {
      var x = BID[d];
      if (x === 65535 || !bb[x]) continue;
      if (!per[x]) { per[x] = { n: 0, si: SEC[d] }; order.push(x); }
      per[x].n++;
    }
    if (!order.length) return;
    var head = crumbBar() + screenHead(b.title, esc(b.author) + ' · ' + nHadith(b.n));
    var html = head, cur = null;
    order.forEach(function (x) {
      var si = per[x].si;
      if (si !== cur) { cur = si; html += '<h2 class="sect">' + esc(b.sections[si] || b.title) + '</h2>'; }
      html += '<div class="rows">' + row('data-bab="' + x + '" data-si="' + si + '"', esc(bb[x][1]), '', ar(per[x].n), 'lvbab') + '</div>';
    });
    view.innerHTML = html;
    bindCrumbs();
    view.onclick = function (e) {
      var el = e.target.closest('[data-bab]');
      if (!el) return;
      var x = +el.dataset.bab, lab = bb[x][1];
      push(function () { babView(id, +el.dataset.si, x); }, lab);
    };
  });
}

function bookOf(id) {
  for (var i = 0; i < BOOKS.length; i++) if (BOOKS[i].id === id) return BOOKS[i];
  return null;
}

function sectionView(id, si) {
  var b = bookOf(id);
  setTitle(b.sections[si] || b.title); setBack(true);
  var docs = [];
  for (var d = b.start; d < b.start + b.n; d++) if (SEC[d] === si) docs.push(d);
  loadBabs(id).then(function () {
    var bb = BID ? BABS[id] : null;
    if (!bb || !bb.length) { renderList(docs, nHadith(docs.length), b, si); return; }
    var per = {}, order = [], loose = [];
    docs.forEach(function (d) {
      var x = BID[d];
      if (x === 65535 || !bb[x]) { loose.push(d); return; }
      if (!per[x]) { per[x] = 0; order.push(x); }
      per[x]++;
    });
    var head = crumbBar() + screenHead(b.sections[si] || b.title,
      nHadith(docs.length) + ' · ' + nBab(order.length));
    var html = head + '<div class="rows">';
    order.forEach(function (x) {
      html += row('data-bab="' + x + '"', esc(bb[x][1]), '', ar(per[x]), 'lvbab');
    });
    html += '</div>';
    if (loose.length) {
      html += '<h2 class="sect">أبواب بلا عنوان في المصدر</h2><div class="rows">' +
        row('data-loose="1"', 'أحاديث هذه الأبواب', '', ar(loose.length), 'lvchap') + '</div>';
    }
    view.innerHTML = html;
    bindCrumbs();
    view.onclick = function (e) {
      var el = e.target.closest('[data-bab]');
      if (el) {
        var x = +el.dataset.bab, lab = bb[x][1];
        return push(function () { babView(id, si, x); }, lab.length > 28 ? lab.slice(0, 28) + '…' : lab);
      }
      var lo = e.target.closest('[data-loose]');
      if (lo) return push(function () { renderList(loose, ar(loose.length) + ' حديث', b, si); }, 'أبواب بلا عنوان');
    };
  });
}

function babView(id, si, bai) {
  var b = bookOf(id), bb = BID ? BABS[id] : null;
  if (!b || !bb || !bb[bai]) {
    loadBabs(id).then(function () { if (BID && BABS[id] && BABS[id][bai]) babView(id, si, bai); });
    return;
  }
  var title = bb[bai][1];
  setTitle(title); setBack(true);
  var docs = [];
  for (var d = b.start; d < b.start + b.n; d++) if (BID[d] === bai) docs.push(d);
  renderList(docs, ar(docs.length) + ' حديث', b, si, title);
}


function openingOf(text, max) {
  var t = (text || '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return { t: t, cut: false };
  var slice = t.slice(0, max);
  var sp = slice.lastIndexOf(' ');
  if (sp > max * 0.55) slice = slice.slice(0, sp);
  return { t: slice, cut: true };
}

function renderList(docs, label, bk, si, babTitle) {
  var shown = 0, first = true, head = '';
  head = crumbBar();
  if (bk) head += screenHead(babTitle || bk.sections[si] || bk.title, label + ' · ' + esc(bk.title) + ' · يظهر مطلع كل حديث');
  else head = crumbBar() + screenHead('المحفوظات', label);
  /* الشاشة بترد فورًا: العنوان بيتكتب قبل أي تحميل، والصفوف بتيجي وراه */
  view.innerHTML = head + '<div class="emptyline" id="listWait">…</div>';
  bindCrumbs();
  function rowsHtml(slice) {
    var html = '';
    slice.forEach(function (d) {
      var g = gradeOf(d);
      var op = openingOf(shownText(d), 110);
      html += '<div class="row hrow" data-doc="' + d + '">' +
        '<div class="href"><span>حديث ' + ar(NUMS[d] || HNO[d]) + '</span>' +
        (g ? '<span class="grade">' + esc(g[0]) + '</span>' : '') + '</div>' +
        '<div class="hopen">«' + esc(op.t) + (op.cut ? '…' : '') + '»</div></div>';
    });
    return html;
  }
  function add(slice) {
    if (!slice.length) return;
    var html = rowsHtml(slice);
    var w = document.getElementById('listWait'); if (w) w.remove();
    var old2 = document.getElementById('moreBtn'); if (old2) old2.remove();
    if (first) { view.innerHTML = head + html; bindCrumbs(); first = false; }
    else view.insertAdjacentHTML('beforeend', html);
    shown += slice.length;
    if (shown < docs.length) {
      view.insertAdjacentHTML('beforeend', '<button class="more" id="moreBtn">المزيد (' + ar(docs.length - shown) + ')</button>');
      document.getElementById('moreBtn').onclick = paint;
    }
  }
  /* بنحمّل مقاطع الأحاديث اللي هنعرضها بس — مش الكتاب كله */
  function paint() {
    var slice = docs.slice(shown, shown + 20);
    if (!slice.length) return;
    var segs = {}, jobs = [];
    slice.forEach(function (d) {
      var bb = bookById(BOOKS[bookIndex(d)].id);
      var sg = Math.floor((d - bb.start) / SEGN), k = bb.id + ':' + sg;
      if (!segs[k]) { segs[k] = 1; jobs.push(segLoad(bb.id, sg)); }
    });
    Promise.all(jobs).then(function () { add(slice); }, function () { add(slice); });
  }
  paint();
  view.onclick = function (e) {
    var el = e.target.closest('[data-doc]');
    if (el) push(function () { hadithView(+el.dataset.doc); }, 'حديث');
  };
}

var SAVED = JSON.parse(localStorage.getItem('saved') || '[]');
/* ===== المحفوظات =====
   زرار «حفظ ★» في شاشة الحديث كان بيتنده من غير ما يكون موجود في الشاشة،
   فمكانش فيه حاجة بتتحفظ أبدًا وقائمة المحفوظات تفضل فاضية على طول.
   وكل حديث محفوظ بياخد معاه لقطة من اسم الكتاب ورقمه ومطلعه، فالقائمة
   تفتح وتشتغل ولو مفيش نت أو ملفات الكتاب لسه ما نزلتش. */
var SAVEDINFO = {};
try { SAVEDINFO = JSON.parse(localStorage.getItem('saved_info') || '{}') || {}; } catch (e) { SAVEDINFO = {}; }
function savedInfoWrite() { try { localStorage.setItem('saved_info', JSON.stringify(SAVEDINFO)); } catch (e) { } }
function savedHas(d) {
  for (var i = 0; i < SAVED.length; i++) if (+SAVED[i] === +d) return true;
  return false;
}
/* رقم الحديث زي ما هو في الكتاب: «٨a» بتتقرا في العربية «٨أ» */
function savedNum(n) {
  return String(n == null ? '' : n).replace(/a$/, '\u0623').replace(/b$/, '\u0628').replace(/c$/, '\u062c');
}
function toggleSave(d, info) {
  var k = +d, i;
  for (i = 0; i < SAVED.length; i++) {
    if (+SAVED[i] === k) {
      SAVED.splice(i, 1); delete SAVEDINFO[k]; delete SAVEDINFO[d];
      try { localStorage.setItem('saved', JSON.stringify(SAVED)); } catch (e) { }
      savedInfoWrite();
      return false;
    }
  }
  SAVED.push(k);
  if (info) SAVEDINFO[k] = info;
  try { localStorage.setItem('saved', JSON.stringify(SAVED)); } catch (e) { }
  savedInfoWrite();
  return true;
}


/* ---- tap-to-define ---- */
function stripPre(n) {
  var pre = ['\u0648\u0627\u0644', '\u0628\u0627\u0644', '\u0643\u0627\u0644', '\u0641\u0627\u0644', '\u0648\u0644', '\u0641\u0644', '\u0627\u0644', '\u0648', '\u0641', '\u0628', '\u0643', '\u0644'];
  for (var i = 0; i < pre.length; i++) {
    if (n.lastIndexOf(pre[i], 0) === 0 && n.length - pre[i].length >= 3) return n.slice(pre[i].length);
  }
  return n;
}
function decorateText(txt, words) {
  if (!words || !words.length) return esc(txt);
  var map = {};
  words.forEach(function (w, i) { var k = norm(w[0]); map[k] = i; });
  var parts = txt.split(/(\s+)/), out = [];
  for (var i = 0; i < parts.length; i++) {
    var tok = parts[i];
    if (!tok || /^\s+$/.test(tok)) { out.push(tok); continue; }
    var n = norm(tok), hit = map[n];
    if (hit === undefined) hit = map[stripPre(n)];
    var nameNext = glossNameNext(parts, i);
    if (hit === undefined) {
      var gk = nzw(tok);
      if (gk && GLOSS[gk] && nameNext) { GLOSS_GUARD_SUPPRESSED++; out.push(esc(tok)); }
      else if (gk && GLOSS[gk]) { GWORDS.push(gk); out.push('<span class="gw" data-gw="' + gk + '">' + esc(tok) + '</span>'); }
      else out.push(esc(tok));
    } else out.push('<span class="w" data-g="' + hit + '">' + esc(tok) + '</span>');
  }
  return out.join('');
}
var popEl = null;
function closePop() { if (popEl) { popEl.remove(); popEl = null; } }
function showPop(target, text) {
  closePop();
  var p = document.createElement('div');
  p.className = 'pop';
  p.textContent = text;
  /* تُقاس بعد أن تأخذ عرضها الحقيقي، فتُلزق بالكلمة: فوقها، وإن لم يكن فوقها متسع فتحتها */
  p.style.visibility = 'hidden';
  p.style.top = '0px';
  p.style.left = '0px';
  document.body.appendChild(p);
  var r = target.getBoundingClientRect();
  var pr = p.getBoundingClientRect();
  var left = r.left + r.width / 2 - pr.width / 2;
  left = Math.max(8, Math.min(left, window.innerWidth - pr.width - 8));
  p.style.left = left + 'px';
  var pr2 = p.getBoundingClientRect();
  var top = r.top - pr2.height - 8;
  if (top < 8) top = Math.min(r.bottom + 8, Math.max(8, window.innerHeight - pr2.height - 8));
  p.style.top = top + 'px';
  p.style.visibility = '';
  popEl = p;
}
document.addEventListener('click', function (e) {
  var w = e.target.closest ? e.target.closest('.w') : null;
  if (!w) { closePop(); return; }
  var s = (window.SHARH || {})[+w.dataset.doc];
  var words = (s && typeof s === 'object') ? s[1] : null;
  if (!words) return;
  var g = words[+w.dataset.g];
  if (g) { showPop(w, g[0] + ': ' + g[1]); e.stopPropagation(); }
});
window.addEventListener('scroll', closePop, { passive: true });

var TAKHRE = /}\s*(رَوَاهُ|رَوَاه|أَخْرَجَهُ|أخرجه|مُتَّفَقٌ|متفق عليه|لَهُ شَاهِد|وفي إسناده|وَفِي إِسْنَادِه|وَلَهُ شَاهِد)/;
function splitTakhrij(txt) {
  var m = TAKHRE.exec(txt);
  if (!m) return null;
  var i = txt.indexOf('}', m.index);
  if (i < 0 || i > txt.length - 12) return null;
  var takh = txt.slice(i + 1).trim();
  takh = takh.replace(/(^|\s)(\d{1,2}(\s+|\s*-\s*)){0,3}\d{1,2}\s*-\s+/g, ' ').replace(/\s{2,}/g, ' ').trim();
  if (!takh) return null;
  return { matn: txt.slice(0, i + 1).trim(), takh: takh };
}
var FAIDRE = /(ويستفاد من(?:ه| هذا|ها)|فيستفاد من(?:ه| هذا)|ويستفاد:|وفائدة (?:ذلك|هذا|الحديث|تخصيص|أمره))/;
var RABT = {
  8509: 'المسجد عندنا أول ما يُنظر فيه شكله، والحديث يجعل النقش والزخرفة مكروهين فيه؛ فما نضيفه اليوم زينةً هو الذي نهى عنه ﷺ.',
  13708: 'كثير منا يقسّم وقته بين العمل والأصدقاء ثم يعطي أمه ما بقي؛ والحديث يجعل حقها مقدَّمًا عند التزاحم.',
  14041: 'مجالس الذكر صارت عندنا مقاطع منفردة نسمعها وحدنا؛ والحديث يرغّب في المجلس الذي يجتمع فيه الناس عليه.',
  11014: null
};
function faidaOf(t) {
  var ps = t.split(/(?<=[.:\u061B\u061F!])\s+/), i, out = '', n = 0;
  for (i = 0; i < ps.length; i++) {
    if (!out && !FAIDRE.test(ps[i])) continue;
    var add = (out ? ' ' : '') + ps[i];
    if (out && (n + add.length) > 400) break;
    out += add; n += add.length;
    if (out && /[.\u061F!]\s*$/.test(out) && out.length > 120) break;
  }
  return out.trim();
}
function truncPassage(t, cap) {
  cap = cap || 45;
  var parts = t.split(/(?<=\s)(?=و)/), out = '', n = 0;
  for (var i = 0; i < parts.length; i++) {
    var w = parts[i].split(/\s+/).length;
    if (out && n + w > cap) return { s: out, more: true };
    out += (out ? ' ' : '') + parts[i]; n += w;
  }
  return { s: out, more: false };
}
function simView(d) {
  setTitle('أحاديث متشابهة'); setBack(true);
  var draw = function () {
    var S = (window.SIM || {})[d] || [];
    if (!S.length) { view.innerHTML = '<div class="emptyline">لا أحاديث مشابهة لهذا الحديث.</div>'; return; }
    var html = '<div class="rows">';
    S.forEach(function (pr) {
      var id = pr[0], why = pr[1], bk = BOOKS[bookIndex(id)];
      if (!bk) return;
      html += row('data-sim="' + id + '"', esc(bk.title + ' · حديث ' + ar(NUMS[id] || HNO[id] || id)), 'يشترك في: ' + esc(why), null, 'lvbook');
    });
    html += '</div>';
    view.innerHTML = html;
    view.onclick = function (e) {
      var b = e.target.closest('[data-sim]'); if (!b) return;
      var id = +b.dataset.sim;
      push(function () { hadithView(id); }, 'حديث');
    };
  };
  if (window.SIM) return draw();
  view.innerHTML = '<div class="rows"><div class="row">…</div></div>';
  try { localStorage.setItem('simused', '1'); } catch (e) { }
  loadJS('data/sim.js').then(draw);
}
/* ================= حكم الحديث =================
   الحكم اللي في الكتاب زي ما هو: مفيش استنتاج ولا تكميل ولا تلطيف.
   لو المصدر ماذكرش حكمًا للحديث، مفيش سطر حكم أصلًا. */
var GRADE_DEFS = {
  'صحيح': 'الحديث الصحيح إسناده متصل، ورواته ثقات عدول ضابطون، وما فيه علة خفية ولا شذوذ. يعني كلام ثابت عن النبي ﷺ.',
  'حسن': 'الحسن أقل من الصحيح في إتقان الرواة: ما فيه راوٍ متهم بالكذب، ولا شذوذ، فبيتقبل ويُحتج بيه.',
  'حسن صحيح': 'حديث وصفه بعض أهل العلم بالحسن، وله إسناد آخر يرقى به إلى الصحيح، فيوصف بالوصفين.',
  'صحيح لغيره': 'حديث في أصله ضعيف، لكن كترت طرقه فقوّى بعضها بعضًا وارتقى إلى الصحيح.',
  'حسن لغيره': 'حديث ضعيف في أصله، لكن جاء من طريق آخر فقوّى بعضه فارتقى إلى الحسن.',
  'صحيح الإسناد': 'إسناده على شرط الصحيح، والحكم على السند نفسه لا على الحديث كله.',
  'حسن الإسناد': 'إسناده حسن، والحكم على السند نفسه لا على الحديث كله.',
  'ضعيف': 'الضعيف ما استوفاش شروط الصحيح ولا الحسن: في إسناده انقطاع أو راوٍ ضعيف الحفظ، فما يُحتجش بيه إلا لو اتقوى بغيره.',
  'ضعيف الإسناد': 'الإسناد نفسه ضعيف، والكلام على السند لا على المتن.',
  'موضوع': 'الموضوع كلام مكذوب منسوب إلى النبي ﷺ، وهو شر أنواع الضعيف.',
  'لم تتم دراسته': 'المحقق ما درسش الحديث ده، فمافيش حكم عليه.',
  'مقطوع': 'المقطوع كلام تابعي مش للنبي ﷺ، والحكم هنا على سنده.'
};
function gradeFamily(t) {
  var s = String(t || '');
  if (/موضوع/.test(s)) return 'mawdu';
  if (/لم تتم|لم يدرس|لم يُدرس/.test(s)) return 'other';
  if (/ضعيف|ضعف/.test(s)) return 'daif';
  if (/حسن/.test(s)) return 'hasan';
  if (/صحيح/.test(s)) return 'sahih';
  return 'other';
}
function gradeInfo(d) {
  var g = null;
  try { g = gradeOf(d); } catch (e) { g = null; }
  if (!g) return null;
  var raw = String(g[0] || '').replace(/\s+/g, ' ').trim();
  if (!raw) return null;
  var term = raw, note = '';
  var mm = raw.match(/^(.*?)[.،]\s*(رواه\s.+)$/);
  if (mm) { term = mm[1].trim(); note = mm[2].trim(); }
  /* مش كل خانة في البيانات فيها حكم: فيه خانات فيها كلام فقهي أو «لم أره» بالغلط.
     اللي مش بيبدأ بحكم معروف مايتعرضش أصلًا — ولا نستنتج حكمًا من عندنا. */
  var bare = term.replace(/[\u064B-\u0652\u0670\u0640]/g, '').replace(/\s+/g, ' ').trim();
  if (!/^(صحيح|حسن|ضعيف|موضوع|لم تتم|مقطوع|إسناده|اسناده|صحيح لغيره|حسن لغيره)/.test(bare)) return null;
  var fam = gradeFamily(term);
  var def = GRADE_DEFS[term];
  if (!def) {
    if (fam === 'mawdu') def = GRADE_DEFS['موضوع'];
    else if (fam === 'daif') def = GRADE_DEFS['ضعيف'];
    else if (fam === 'hasan') def = GRADE_DEFS['حسن'];
    else if (fam === 'sahih') def = GRADE_DEFS['صحيح'];
    else def = 'الحكم زي ما هو مذكور في الكتاب: ' + term + '.';
  }
  return { term: term, note: note, fam: fam, def: def };
}
function gradeLineHTML(d) {
  var gi = gradeInfo(d);
  if (!gi) return '';
  return '<div class="gradeline"><button class="gradechip g-' + gi.fam + '" id="gradeChip" type="button" aria-label="معنى الحكم">' + esc(gi.term) + '</button>' +
    (gi.note ? '<span class="gradenote">' + esc(gi.note) + '</span>' : '') + '</div>';
}
function openGradeSheet(gi) {
  if (!gi) return;
  var sh = document.getElementById('gsheet');
  if (!sh) {
    sh = document.createElement('div');
    sh.id = 'gsheet'; sh.className = 'gsheet';
    sh.innerHTML = '<div class="gshead"><span class="gword"></span><button class="gx" aria-label="إغلاق">×</button></div>' +
      '<div class="gsrc"></div><div class="gmean"></div>';
    document.body.appendChild(sh);
    sh.querySelector('.gx').onclick = function (ev) { ev.stopPropagation(); closeSheet(); };
    sh.onclick = function (ev) { ev.stopPropagation(); };
  }
  sh.querySelector('.gword').textContent = gi.term;
  sh.querySelector('.gsrc').textContent = '';
  sh.querySelector('.gmean').textContent = gi.def;
  sh.classList.add('on');
}
function hadithReady(d) {
  var bk = BOOKS[bookIndex(d)];
  return Promise.all([ensureFbMap(), loadBookFor(d)]);   /* المقطع اللي فيه الحديث بس */
}
function hadithView(d) {
  /* only the commentary-status map is still loaded on demand: the word meanings and the
     old bundled شرح are gone, and waiting for them re-entered this function forever */
  if (!window.FBMAP && !FBL) {
    view.innerHTML = '<div class="hint">…</div>';
    ensureFbMap().then(function () { hadithView(d); });
    return;
  }
  var bk = BOOKS[bookIndex(d)];
  setTitle(bk.title); setBack(true);
  loadBookFor(d).then(function () { return isnLoad(); }).then(function () {
    var g = gradeOf(d), full = textOf(d) || '', narr = narratorOf(d);
    recPush({ k: 'h', sec: 'sunna', d: d, t: bk.title + ' · حديث ' + ar(NUMS[d] || HNO[d] || d) });
    /* السند كامل دائمًا: لا قص ولا صندوق سند منفصل ولا زرار */
    var txt = full;   /* الحديث يُعرض بتشكيله الثابت، لا يتأثر بزرار التشكيل */
    GWORDS = [];
    var hDocKey = bk.id + ':' + String(NUMS[d] || HNO[d] || d);
    var sp0 = (bk.title || '').indexOf('بلوغ') >= 0 ? splitTakhrij(txt) : null;
    /* شاشة الحديث: نصّه وكلماته الغريبة فقط — لا مرجع ولا رقم ولا تعليق */
    var body = sp0 ? sp0.matn : txt, isn = isnParts(bk, d, body);
    var html = '<div class="hadith">' +
      '<div class="txt t-quote" id="htxt">' + (isn ? isnHTML(isn, d, hDocKey) : linkWords(body, hDocKey)) + '</div>';

    html += gradeLineHTML(d);
    var acts = [];
    acts.push('<button id="copyBtn" data-own-copy="1">نسخ</button>',
      '<button id="saveBtn" data-own-save="1"' + (savedHas(d) ? ' class="onsave"' : '') + '>' + (savedHas(d) ? 'محفوظ ★' : 'حفظ ★') + '</button>',
      '<button id="simBtn">أحاديث متشابهة</button>',
      '<button id="shareBtn" data-own-share="1">مشاركة كصورة</button>');
    var cols = acts.length === 4 ? 2 : acts.length;
    html += '<div class="t-actions" style="grid-template-columns:repeat(' + cols + ',1fr)">' + acts.join('') + '</div></div>';
    view.innerHTML = html;
    isnBind(d);
    topicBar(null, "#htxt");
    /* الأحاديث المتشابهة: الملف ٥ ميجا، فبيتحضّر في الخلفية بعد ما الشاشة ترسم،
       بدل ما يتلمس أول ما يضغط الزر */
    /* ملف «متشابهة» ٥٫٣ ميجا: بيتحمّل أول مرة بس لو المستخدم طلبه قبل كده،
       بدل ما يتفكّ ويتحلّل على الـmain thread مع كل حديث */
    afterPaint(function () {
      if (window.SIM) return;
      var used = false; try { used = localStorage.getItem('simused') === '1'; } catch (e) { }
      if (used) loadJS('data/sim.js').catch(function () { });
    });
    var gChip = document.getElementById('gradeChip');
    if (gChip) gChip.onclick = function (ev) { ev.stopPropagation(); openGradeSheet(gradeInfo(d)); };
    Array.prototype.forEach.call(view.querySelectorAll('.w'), function (el) { el.dataset.doc = d; });
    Array.prototype.forEach.call(view.querySelectorAll('.gw'), function (el) {
      var tap = function (ev) {
        if (ev) ev.stopPropagation();
        var hit = glossLookup(el.dataset.doc || '', el.dataset.gw);
        if (hit) return showPop(el, hit[1]);              /* نافذة صغيرة ملزوقة بالكلمة، بالمعنى وحده */
        openSheet(el.dataset.gw);                          /* باقي الكلمات: الورقة السفلية كما هي */
      };
      var t = null;
      el.addEventListener('touchstart', function () { t = setTimeout(function () { tap(); t = null; }, 420); }, { passive: true });
      el.addEventListener('touchend', function () { if (t) { clearTimeout(t); t = null; } });
      el.addEventListener('touchmove', function () { if (t) { clearTimeout(t); t = null; } });
      el.addEventListener('contextmenu', function (ev) { ev.preventDefault(); tap(); });
      el.onclick = tap;
    });
    var wb = document.getElementById('wordsBtn');
    if (wb) wb.onclick = function (ev) {
      ev.stopPropagation();
      var uniq = GWORDS.filter(function (v, i, a) { return a.indexOf(v) === i; });
      if (uniq.length) openSheet(null, uniq);
    };
    Array.prototype.forEach.call(view.querySelectorAll('.shFull'), function (b) {
      b.onclick = function (ev) {
        ev.stopPropagation();
        var i = +this.dataset.i, arr = window.SHARH[d] || [], box = document.getElementById('shtxt' + i);
        if (!box || !arr[i]) return;
        var on = this.dataset.full === '1';
        var sc = box.parentNode.querySelector('.shsrc');
        if (on) { box.innerHTML = linkify(truncPassage(arr[i].t, 45).s); if (sc) sc.textContent = arr[i].c || ''; }
        else {
          ensureSharhFull().then(function () {
            var f = (SHARHF && SHARHF[d] && SHARHF[d][i]) || null;
            box.innerHTML = linkify((f && f.t) || arr[i].t);
            if (sc) sc.textContent = (f && f.c) || arr[i].c || '';
          });
        }
        this.dataset.full = on ? '0' : '1';
        this.textContent = on ? 'الشرح كامل' : 'الشرح مختصر';
      };
    });
    var fb = document.getElementById('fwBtn');
    if (fb) fb.onclick = function (ev) {
      ev.stopPropagation();
      var box = document.getElementById('fwBox');
      if (!box) return;
      var show = box.hasAttribute('hidden');
      if (show) box.removeAttribute('hidden'); else box.setAttribute('hidden', '');
    };
    var so = document.getElementById('shOpen');
    if (so) so.onclick = function (ev) {
      ev.stopPropagation();
      var box = document.getElementById('shBox');
      if (!box) return;
      var show = box.hasAttribute('hidden');
      if (show) box.removeAttribute('hidden'); else box.setAttribute('hidden', '');
    };
    var sb = document.getElementById('shSecBtn');
    if (sb) sb.onclick = function (ev) {
      ev.stopPropagation();
      var box = document.getElementById('shSecBox');
      if (!box) return;
      if (box.hasAttribute('hidden')) box.removeAttribute('hidden'); else box.setAttribute('hidden', '');
    };
    var tb = document.getElementById('takhBtn');
    if (tb) tb.onclick = function (ev) {
      ev.stopPropagation();
      var box = document.getElementById('takhBox');
      if (!box) return;
      var show = box.hasAttribute('hidden');
      if (show) box.removeAttribute('hidden'); else box.setAttribute('hidden', '');
    };
    document.getElementById('copyBtn').onclick = function () {
      var t = bk.title + ' — حديث ' + (NUMS[d] || HNO[d]) + '\n' + full + (g ? '\nالحكم: ' + g[0] + (g[1] ? ' (' + g[1] + ')' : '') : '');
      if (navigator.clipboard) navigator.clipboard.writeText(t);
      else { var ta = document.createElement('textarea'); ta.value = t; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); }
      this.textContent = 'تم النسخ';
    };
    var simb = document.getElementById('simBtn');
    if (simb) simb.onclick = function () { push(function () { simView(d); }, 'أحاديث متشابهة'); };
    var shb = document.getElementById('shareBtn');
    if (shb) shb.onclick = function () { shareImageBtn(shb); };
    var svb = document.getElementById('saveBtn');
    if (svb) svb.onclick = function () {
      var on = toggleSave(d, { t: bk.title, n: NUMS[d] || HNO[d] || d, o: openingOf(isn ? isn.rest : full, 110).t, g: g ? g[0] : '' });
      this.textContent = on ? 'محفوظ ★' : 'حفظ ★';
      this.className = on ? 'onsave' : '';
    };
  });
}

function savedView() {
  setTitle('المحفوظات'); setBack(true);
  var ids = SAVED.slice().reverse();
  var html = screenHead('المحفوظات', ids.length
    ? ar(ids.length) + (ids.length === 1 ? ' حديث محفوظ' : ' أحاديث محفوظة') + ' · دوس على النجمة تشيله'
    : '');
  if (!ids.length) {
    view.innerHTML = html + '<div class="hint">مفيش حاجة محفوظة لسه.<br>افتح أي حديث ودوس «حفظ ★» وهو هيظهر هنا.</div>';
    return;
  }
  ids.forEach(function (d) {
    var m = SAVEDINFO[d] || SAVEDINFO[+d] || {};
    html += '<div class="row hrow savedrow" data-sdoc="' + d + '">' +
      '<div class="href"><span>' + esc(m.t || 'حديث') + ' · حديث ' + esc(ar(savedNum(m.n || d))) + '</span>' +
      (m.g ? '<span class="grade">' + esc(m.g) + '</span>' : '') + '</div>' +
      (m.o ? '<div class="hopen">«' + esc(m.o) + '…»</div>' : '') +
      '<button type="button" class="favdel" data-favdel="' + d + '" aria-label="شيل من المحفوظات">★</button>' +
      '</div>';
  });
  view.innerHTML = html;
  view.onclick = function (e) {
    var del = e.target.closest ? e.target.closest('[data-favdel]') : null;
    if (del) { e.preventDefault(); e.stopPropagation(); toggleSave(+del.getAttribute('data-favdel')); savedView(); return; }
    var rw = e.target.closest ? e.target.closest('[data-sdoc]') : null;
    if (rw) push(function () { hadithView(+rw.getAttribute('data-sdoc')); }, 'حديث');
  };
}


/* ---------- daily reminder ---------- */
function dayKey(offset) {
  var d = new Date();
  d.setDate(d.getDate() + (offset || 0));
  var m = d.getMonth() + 1, day = d.getDate();
  return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
}
function hashStr(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0; return Math.abs(h); }
var HIJRI_MONTHS = ['محرم', 'صفر', 'ربيع الأول', 'ربيع الآخر', 'جمادى الأولى', 'جمادى الآخرة', 'رجب', 'شعبان', 'رمضان', 'شوال', 'ذو القعدة', 'ذو الحجة'];
/* Umm al-Qura date for today and the next `days` days, as [[month, day, weekday, year], ...].
   Weekday is JavaScript's (0 = Sunday), so the daily card's Friday test is dow === 5.
   Inside the app the shell answers with ICU's Umm al-Qura calendar; its weekday is Java's
   (1 = Sunday), so it is shifted here. The browser has no shell, and Chrome and the Android
   WebView both carry ICU, so Intl gives the same calendar there. */
function hijriFromShell(days) {
  if (!(window.Android && window.Android.hijriRange)) return null;
  var raw;
  try { raw = JSON.parse(window.Android.hijriRange(days)); } catch (e) { return null; }
  if (!raw || !raw.length) return null;
  for (var i = 0; i < raw.length; i++) raw[i][2] = (raw[i][2] + 6) % 7;
  return raw;
}
function hijriFromIntl(days) {
  var fmt;
  try {
    fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric', year: 'numeric' });
    if (!fmt.formatToParts) return null;
  } catch (e) { return null; }
  var base = new Date();
  base.setHours(12, 0, 0, 0);
  var out = [];
  for (var i = 0; i < days; i++) {
    var d = new Date(base.getTime());
    d.setDate(d.getDate() + i);
    var o = {};
    fmt.formatToParts(d).forEach(function (p) { o[p.type] = p.value; });
    var m = parseInt(o.month, 10), day = parseInt(o.day, 10), y = parseInt(o.year, 10);
    if (!m || !day || !y) return null;
    out.push([m, day, d.getDay(), y]);
  }
  return out;
}
function hijriInfo(days) {
  return hijriFromShell(days) || hijriFromIntl(days);
}
function pickDaily(offset, hijri) {
  var D = window.DAILY;
  if (!D) return null;
  var term = null, label = 'حديث اليوم';
  if (hijri) {
    var m = hijri[0], d = hijri[1], dow = hijri[2];
    if (dow === 5) { term = 'friday'; label = 'حديث يذكر الجمعة'; }
    else if (m === 9) { term = 'ramadan'; label = 'حديث يذكر رمضان'; }
    else if (m === 12 && d >= 8 && d <= 13) { term = 'hajj'; label = 'حديث يذكر الحج'; }
    else if (m === 1 && d === 10) { term = 'ashura'; label = 'حديث يذكر عاشوراء'; }
    else if (m === 7) { term = 'rajab'; label = 'حديث يذكر رجب'; }
    else if (m === 8) { term = 'shaban'; label = 'حديث يذكر شعبان'; }
  }
  var rows = D.pool, used = false;
  if (term && D.occ[term] && D.occ[term].length) { rows = D.occ[term]; used = true; }
  if (!rows || !rows.length) return null;
  var r = rows[hashStr(dayKey(offset)) % rows.length];
  return { doc: r[0], label: used ? label : 'حديث اليوم', text: r[4] };
}
/* ===== الإشعار اليومي العام: عنصر واحد كل يوم من خمسة أقسام =====
   المناسبات (الجمعة، رمضان، الحج، عاشوراء…) تبقى لها الأولوية لحديث مناسب كما كان،
   وما عداها يدور على الأنواع الخمسة بترتيب ثابت من تاريخ اليوم. */
var DAILY_KINDS = ['ayah', 'hadith', 'aqeedah', 'fiqh'];
var DAILY_LABELS = { qasas: 'قصة اليوم', ayah: 'آية اليوم', hadith: 'حديث اليوم', aqeedah: 'سؤال عقيدة', fiqh: 'مسألة فقه' };
/* أسماء القصص من الشجرة نفسها (بدون ملف بيانات جديد) */
var QASAS_STORIES = {"qasas-1":"بدء الخلق","qasas-1-1":"خلق العرش والكرسي","qasas-1-2":"خلق السماوات والأرض","qasas-1-3":"خلق الملائكة","qasas-1-4":"خلق الجن","qasas-2":"إدريس عليه السلام","qasas-3":"نوح عليه السلام","qasas-3-1":"الدعوة في قومه","qasas-3-2":"السفينة","qasas-3-3":"الطوفان وابن نوح","qasas-3-4":"ما بعد الطوفان","qasas-4":"هود عليه السلام","qasas-4-1":"الدعوة إلى الله وحده","qasas-4-2":"عاد وإهلاكها","qasas-5":"صالح عليه السلام","qasas-5-1":"الناقة","qasas-5-2":"ثمود وعقرها","qasas-6":"إبراهيم عليه السلام","qasas-6-1":"النشأة وقومه","qasas-6-2":"تحطيم الأصنام والنار","qasas-6-3":"الهجرة إلى الشام ومصر","qasas-6-4":"البشارة بإسحاق ويعقوب","qasas-6-5":"الذبيح وإسماعيل","qasas-6-6":"بناء البيت والمناسك","qasas-7":"لوط عليه السلام","qasas-8":"إسماعيل عليه السلام","qasas-9":"إسحاق عليه السلام","qasas-10":"يعقوب عليه السلام","qasas-11":"يوسف عليه السلام","qasas-11-1":"الرؤيا","qasas-11-2":"الجب","qasas-11-3":"العزيز وامرأته","qasas-11-4":"السجن وتأويل الرؤى","qasas-11-5":"التمكين في مصر","qasas-11-6":"لقاء الأهل","qasas-12":"أيوب عليه السلام","qasas-13":"شعيب عليه السلام","qasas-13-1":"مدين","qasas-13-2":"أصحاب الأيكة","qasas-1-4b":"إبليس","qasas-1-5":"خلق آدم عليه السلام","qasas-1-5-1":"إخبار الله الملائكة بخلق آدم","qasas-1-5-2":"الخلق ونفخ الروح","qasas-1-5-3":"تعليم الأسماء وسجود الملائكة","qasas-1-5-5":"السكن في الجنة والشجرة","qasas-1-5-6":"الهبوط والتوبة","qasas-1-5-7":"قابيل وهابيل","qasas-1-5-8":"الوصية والذرية","qasas-14":"موسى وهارون عليهما السلام","qasas-14-1":"النشأة في قصر فرعون","qasas-14-2":"الخروج إلى مدين","qasas-14-3":"الوادي المقدس والرسالة","qasas-14-4":"المواجهة: فرعون والسحرة","qasas-14-5":"الخروج والبحر","qasas-14-6":"الطور والمناجاة","qasas-14-7":"العجل والسامري","qasas-14-8":"التيه ومسائل في الطريق","qasas-15":"داود عليه السلام","qasas-15-1":"جالوت والملك","qasas-15-2":"الزبور والقضاء","qasas-16":"سليمان عليه السلام","qasas-16-1":"الملك والجن والريح","qasas-16-2":"الهدهد وملكة سبأ","qasas-16-3":"المسجد والهيكل","qasas-17":"يونس عليه السلام","qasas-18":"إلياس عليه السلام","qasas-19":"اليسع عليه السلام","qasas-20":"ذو الكفل عليه السلام","qasas-21":"زكريا ويحيى عليهما السلام","qasas-22":"عيسى عليه السلام","qasas-22-1":"مولده","qasas-22-2":"المعجزات والدعوة","qasas-22-3":"الحواريون","qasas-22-4":"الرفع والاختلاف بعده","qasas-23":"محمد ﷺ","qasas-23-1":"الإحالة إلى قسم السيرة النبوية","qasas-24":"آسية امرأة فرعون","qasas-25":"مؤمن آل فرعون","qasas-26":"العبد الصالح مع موسى (الخضر)","qasas-27":"أصحاب الكهف","qasas-28":"أصحاب القرية ورجل من أقصى المدينة","qasas-29":"أصحاب الأخدود","qasas-37":"لقمان الحكيم"};
function qasasStoryPick(seed) {
  var M = window.DAILYMIX || {}, arr = M.qasas || [], cands = [], i;
  for (i = 0; i < arr.length; i++) {
    var k = String(arr[i][0] || '');
    if (k.indexOf('qasas:') !== 0 || k.slice(-2) !== ':0') continue;
    var id = k.split(':')[1], t = QASAS_STORIES[id];
    if (!t || !arr[i][2]) continue;
    cands.push({ id: id, title: t, text: arr[i][2] });
  }
  if (!cands.length) return null;
  var c = cands[seed % cands.length];
  var lab = String(c.title).trim();
  if (lab && lab.indexOf('قصة') !== 0) lab = 'قصة ' + lab;
  return { key: 'qasas:' + c.id + ':0', label: lab, text: String(c.text).slice(0, 150) };
}
function dailyMixPick(kind, seed) {
  if (kind === 'qasas') {
    var q = qasasStoryPick(seed);
    if (q) return q;
  }
  if (kind === 'hadith') {
    var D = window.DAILY;
    if (!D || !D.pool || !D.pool.length) return null;
    var r = D.pool[seed % D.pool.length];
    return { key: 'hadith:' + r[0], label: 'حديث اليوم', text: r[4] };
  }
  var M = window.DAILYMIX || {}, arr = M[kind] || [];
  if (!arr.length) return null;
  var it = arr[seed % arr.length];
  var head = it[1] ? it[1] + ' — ' : '';
  return { key: it[0], label: DAILY_LABELS[kind], text: head + it[2] };
}
function dailyItem(offset, hij) {
  var occ = pickDaily(offset, hij);
  if (occ && occ.label && occ.label !== 'حديث اليوم') return { key: 'hadith:' + occ.doc, label: occ.label, text: occ.text };
  var seed = hashStr('appdaily|' + dayKey(offset));
  var kind = DAILY_KINDS[seed % DAILY_KINDS.length];
  return dailyMixPick(kind, seed) || (occ ? { key: 'hadith:' + occ.doc, label: occ.label || 'حديث اليوم', text: occ.text } : null);
}
/* الخانة صفر هي «عنصر اليوم» كما كان. كل خانة بعدها نوع تاني من نفس اليوم،
   فالإشعارات في اليوم الواحد مش نسخة من بعضها. */
/* التنويع: القسم بيتقدّم مع كل إشعار، ومش بيرجع لنفس القسم مرتين ورا بعض.
   الحساب من التاريخ نفسه، مش من عدّاد بيتصفّر: ريستارت أو يوم فايت مش بيكسر التبديل.
   والاختيار بيمشي على الإشعارات بالترتيب، فالقسم اللي اتخطّى لعدم وجود بيانات
   مش بيرجع يتكرر في الإشعار اللي بعده. */
function dailyKindOrder(offset) {
  var d = new Date();
  d.setDate(d.getDate() + (offset || 0));
  var epochDay = Math.floor(new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime() / 86400000);
  var perDay = Math.max(1, remSlots().length || 1);
  var K = DAILY_KINDS, base = (epochDay * perDay) % K.length, out = [];
  for (var k = 0; k < perDay; k++) out.push(K[(base + k) % K.length]);
  return out;
}
function dailyItemSlot(offset, hij, slot, prevKind) {
  var K = DAILY_KINDS;
  var order = dailyKindOrder(offset);
  var want = order[Math.min(slot, order.length - 1)] || K[0];
  var start = K.indexOf(want);
  if (start < 0) start = 0;
  var s2 = hashStr('appdaily|' + dayKey(offset) + '|' + slot);
  for (var j = 0; j < K.length; j++) {
    var kind = K[(start + j) % K.length];
    if (prevKind && kind === prevKind) continue;      /* ممنوع نفس القسم ورا بعضه */
    var p = dailyMixPick(kind, s2);
    if (p) return p;                                   /* قسم ملهوش حاجة النهاردة بيتخطى */
  }
  return dailyItem(offset, hij);
}
function buildReminderPayload(days, slotCount) {
  var hij = hijriInfo(days);
  if (!hij) return null;
  var n = Math.max(1, Math.min(REM_MAX, slotCount || 1));
  var arr = [], prevKind = null;
  for (var i = 0; i < days; i++) {
    for (var k = 0; k < n; k++) {
      var p = dailyItemSlot(i, hij[i], k, prevKind);
      if (!p) continue;
      prevKind = String(p.key || '').split(':')[0];
      arr.push([dayKey(i), k, p.key, p.label, p.text]);
    }
  }
  return JSON.stringify(arr);
}
/* نص إشعار اليوم كما سيصل، من نفس المصدر الذي يبني الجدول */
function remPreviewText() {
  var hij = hijriInfo(1);
  var it = hij ? dailyItemSlot(0, hij[0], 0) : null;
  var n = remSlots().length;
  if (!it) return 'سيصلك عنصر واحد كل يوم من التطبيق.';
  return (n > 1 ? 'أول إشعار النهاردة: ' : 'النهاردة: ') + '«' + it.label + '» — ' + it.text;
}
function reminderOn() { return localStorage.getItem('reminderOn') === '1'; }
/* ===== عدد الإشعارات اليومية والفاصل بينها =====
   محمود هو اللي بيحدد كام إشعار في اليوم والفاصل بينهم. كل الإشعارات اليومية
   بتقع بين ٦:٠٠ صباحًا و٨:٠٠ مساءً، وبتتوزّع على النافذة بالتساوي: أول موعد
   وآخر موعد على نفس المسافة من طرفي النافذة، ومفيش اتنين على نفس الوقت.
   الصلاة والسور لهم مسارهم المستقل، ومش بيتأثروا بالعدد ولا بالنافذة. */
var REM_MAX = 12;                                  /* الأقصى العملي: منبهات اليوم ما تزاحمش منبهات الصلاة */
var REM_WIN_S = 6 * 60, REM_WIN_E = 20 * 60, REM_PAD = 15;
function remCountStored() {
  var n = parseInt(localStorage.getItem('remCount') || '0', 10);
  return n >= 1 ? Math.min(REM_MAX, n) : 0;
}
function remLegacySlots() {
  try { var a = JSON.parse(localStorage.getItem('reminderSlots') || 'null'); return (a && a.length) ? a : null; } catch (e) { return null; }
}
/* أول تشغيل بعد التحديث: العدد اللي كان ظابطه هو عدد مواعيده القديمة */
function remCount() {
  var n = remCountStored();
  if (n) return n;
  var a = remLegacySlots();
  return Math.max(1, Math.min(REM_MAX, a ? a.length : 1));
}
function remGapPref() { var g = parseInt(localStorage.getItem('remGap') || '0', 10); return g > 0 ? g : 0; }
function remSpan() { return (REM_WIN_E - REM_PAD) - (REM_WIN_S + REM_PAD); }
/* الفاصل الفعلي: المختار لو سايع النافذة، وإلا أوسع فاصل يسع العدد كله جواها */
function remGapEff() {
  var n = remCount(), span = remSpan();
  if (n <= 1) return 0;
  var g = remGapPref(), max = span / (n - 1);
  return (g > 0) ? Math.min(g, max) : span / n;
}
function remTimes() {
  var n = remCount();
  if (n <= 1) return [{ h: 8, m: 0 }];
  var span = remSpan(), g = remGapEff();
  var start = (REM_WIN_S + REM_PAD) + (span - (n - 1) * g) / 2, out = [];
  for (var i = 0; i < n; i++) {
    var mm = Math.round(start + i * g);
    out.push({ h: Math.floor(mm / 60), m: mm % 60 });
  }
  return out;
}
/* المواعيد المحفوظة هي المصدر: أي وقت ظبطه محمود بيفضل زي ما هو.
   الحساب من العدد والفاصل بيحصل بس لما هو يغيّر العدد أو الفاصل. */
function remSlots() {
  var a = null;
  try { a = JSON.parse(localStorage.getItem('reminderSlots') || 'null'); } catch (e) { a = null; }
  if (!a || !a.length) {
    a = [{ h: parseInt(localStorage.getItem('reminderH') || '8', 10), m: parseInt(localStorage.getItem('reminderM') || '0', 10) }];
  }
  a = a.slice(0, REM_MAX);
  a.forEach(function (x) {
    x.h = Math.max(0, Math.min(23, parseInt(x.h, 10) || 0));
    x.m = Math.max(0, Math.min(59, parseInt(x.m, 10) || 0));
  });
  a.sort(function (x, y) { return (x.h * 60 + x.m) - (y.h * 60 + y.m); });
  return a;
}
/* توزيع جديد على النافذة: بيتكتب في نفس المفتاح القديم reminderSlots،
   ومفيش مفتاح قديم بيتشال أو بيتغير اسمه. */
function remGenTimes() {
  var a = remTimes();
  try {
    localStorage.setItem('reminderSlots', JSON.stringify(a));
    localStorage.setItem('remCount', String(remCount()));
    localStorage.setItem('remGap', String(remGapPref()));
    if (a[0]) { localStorage.setItem('reminderH', a[0].h); localStorage.setItem('reminderM', a[0].m); }
  } catch (e) { }
  return a;
}
/* صف لكل موعد: وقته، وماذا سيحمل — زي الشاشة القديمة بالحرف */
function remSlotRows() {
  var a = remSlots(), out = '';
  var hij = hijriInfo(1);
  a.forEach(function (x, i) {
    var it = (hij && hij[0]) ? dailyItemSlot(0, hij[0], i) : null;
    out += '<div class="sett"' + (i ? ' style="margin-top:14px"' : '') + '>إشعار ' + ar(i + 1) + '</div>' +
      '<div class="setsub">' + (it ? esc(it.label) : 'عنصر من التطبيق') + '</div>' +
      '<div class="fontchips" style="margin-top:8px">' +
      '<input class="timeinput" type="time" data-slot="' + i + '" value="' + remHHMM(x) + '">' +
      (a.length > 1 ? '<button class="fontchip" data-slotdel="' + i + '">حذف</button>' : '') +
      '</div>';
  });
  return out;
}
function remHHMM(x) { return (x.h < 10 ? '0' + x.h : x.h) + ':' + (x.m < 10 ? '0' + x.m : x.m); }
function remTimeText(x) {
  var h = x.h % 12; if (h === 0) h = 12;
  return ar(h) + ':' + (x.m < 10 ? '٠' + ar(x.m) : ar(x.m)) + (x.h < 12 ? ' ص' : ' م');
}
function remTimesText() { return remTimes().map(remTimeText).join(' · '); }
function remDur(min) {
  var m = Math.round(min);
  if (m < 60) return (m === 1 ? 'دقيقة' : m === 2 ? 'دقيقتين' : (m <= 10 ? ar(m) + ' دقائق' : ar(m) + ' دقيقة'));
  var h = Math.floor(m / 60), r = m % 60;
  var hs = h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : (h <= 10 ? ar(h) + ' ساعات' : ar(h) + ' ساعة');
  if (!r) return hs;
  var rs = r === 1 ? 'دقيقة' : r === 2 ? 'دقيقتين' : (r <= 10 ? ar(r) + ' دقائق' : ar(r) + ' دقيقة');
  return hs + ' و' + rs;
}
/* أفق التسجيل: منبهات اليوم بتتقسم على العدد، والأرضية ٣٠ يوم */
function remHorizonDays() { return Math.max(30, Math.min(183, Math.floor(420 / remCount()))); }
function remCountNote() {
  return 'من ١ إلى ' + ar(REM_MAX) + ' في اليوم — والأقصى ' + ar(REM_MAX) + ' عشان منبهات اليوم تفضل منفصلة عن منبهات الصلاة. ' +
    'بالعدد ده التسجيل بيمشي ' + ar(remHorizonDays()) + ' يوم قدام ويتجدد لوحده.';
}
function remGapChips() {
  var cur = remGapPref();
  var out = '<button class="fontchip' + (cur === 0 ? ' sel' : '') + '" data-gap="0">تلقائي</button>';
  [30, 60, 90, 120, 180, 240].forEach(function (g) {
    out += '<button class="fontchip' + (cur === g ? ' sel' : '') + '" data-gap="' + g + '">' + ar(g) + ' د</button>';
  });
  return out;
}
function remGapNote() {
  var n = remCount();
  if (n <= 1) return 'إشعار واحد في اليوم: ٨:٠٠ صباحًا.';
  var want = remGapPref(), eff = remGapEff();
  if (want > 0 && want > eff + 0.5)
    return 'الفاصل اللي اخترته أوسع من النافذة، فاتظبط على ' + remDur(eff) + ' عشان كل الإشعارات تفضل بين ٦:٠٠ ص و٨:٠٠ م.';
  return 'الفاصل الفعلي ' + remDur(eff) + '، والتوزيع متساوي جوه النافذة.';
}
function remTimesNote() {
  var a = remSlots(), txt = a.map(remTimeText).join(' · ');
  var out = a.filter(function (x) { var m = x.h * 60 + x.m; return m < REM_WIN_S || m > REM_WIN_E; }).length;
  return 'المواعيد: ' + txt + (out ? ' — فيه ' + ar(out) + ' موعد بره نافذة ٦:٠٠ ص — ٨:٠٠ م.' : ' — كلها بين ٦:٠٠ ص و٨:٠٠ م.');
}
function reminderTime() { var a = remSlots(); return a[0] || { h: 8, m: 0 }; }
function pushReminderToShell() {
  if (!(window.Android && window.Android.setReminderSlots)) return;
  var slots = remSlots();
  if (!reminderOn()) { if (window.Android.cancelReminder) window.Android.cancelReminder(); return; }
  /* البيان ممكن يكون فاضي لو تقويم هجري لسه ما اتحمّلش: بنعيد المحاولة،
     لأن تنبيه بلا بيان بيوصل بلا محتوى ويفتح على غير المطلوب */
  var send = function (tries) {
    var payload = null;
    try { payload = buildReminderPayload(14, slots.length); } catch (e) { payload = null; }
    if (!payload && (tries || 0) < 3) {
      setTimeout(function () { send((tries || 0) + 1); }, 900);
      return;
    }
    window.Android.setReminderSlots(JSON.stringify(slots), payload);
  };
  var later = function () { setTimeout(function () { send(0); }, 0); };
  if (window.DAILYMIX) return later();
  loadJS('data/daily_mix.js').then(later, later);
}
window.openDoc = function (d) {
  var s = String(d == null ? '' : d).trim();
  /* الإشعار بيفتح العنصر نفسه. قايمة الأبواب بتيجي بس لو العنصر مش معروف. */
  /* الأرقام القديمة (إشعارات مجدولة قبل التحديث) تبقى تفتح الحديث كما كانت */
  if (/^[0-9]+$/.test(s)) s = 'hadith:' + s;
  var p = s.split(':'), kind = p[0];
  if (kind === 'hadith') {
    var num = Number(p[1]);
    var openHadith = function () {
      var bk = BOOKS[bookIndex(num)];
      if (!/^[0-9]+$/.test(p[1] || '') || !bk || num < bk.start || num >= bk.start + bk.n) push(homeView, 'السنة النبوية');
      else push(function () { hadithView(num); }, 'حديث');
    };
    if (META_APPLIED) openHadith(); else ensureMeta().then(openHadith, function () { push(homeView, 'السنة النبوية'); });
    return;
  }
  if (kind === 'surah') return openSurah(p[1]);
  if (kind === 'qasas') {
    var id = p[1], si = +p[2] || 0;
    loadJS('data/qasas1.js').then(function () { return loadJS('data/qasas2.js'); }).catch(function () { }).then(function () {
      var rec = null, T = window.TREEEV || {};
      for (var k in T) T[k].forEach(function (r) { if (r.id === id) rec = r; });
      if (!rec) { push(function () { treeHome('qasas'); }, 'قصص الأنبياء والصالحين'); return; }
      rec._sec = 'qasas';
      /* الإشعار بيفتح بداية القصة دايمًا: أول موضوع بالترتيب، مش جزء في نصها */
      var sc = (rec.sections || [])[0] || {};
      push(function () { seerahSection(rec, 0); }, sc.heading || sc.h || rec.title || '');
    });
    return;
  }
  if (kind === 'aqeedah') {
    var aid = p[1];
    loadJS('data/aqeedah.js').then(function () {
      var rec = null, T = window.TREEEV || {};
      for (var k in T) T[k].forEach(function (r) { if (r.id === aid) rec = r; });
      if (!rec) { push(function () { treeHome('aqeedah'); }, 'العقيدة'); return; }
      rec._sec = 'aqeedah';
      var aqi = +p[2], aqS = rec.sections || [];
      if (p[2] != null && !isNaN(aqi) && aqS[aqi]) {
        push(function () { seerahSection(rec, aqi); }, (aqS[aqi].heading || aqS[aqi].h || rec.title));
        return;
      }
      /* إشعار بلا رقم قسم: نفتح المحتوى نفسه — أول قسم لو فيه أقسام، وإلا النص */
      if (aqS.length) push(function () { seerahSection(rec, 0); }, (aqS[0].heading || aqS[0].h || rec.title || ''));
      else push(function () { aqArticleQuestions(rec); }, rec.title || '');
    }, function () { push(aqHome, 'العقيدة'); });
    return;
  }
  if (kind === 'fiqh') {
    /* المسألة نفسها: ملف الكتاب يُشتق من المعرّف (ad-adhiya-01 ← ad-adhiya) لا من فهرس
       يومي قد لا يكون محمّلًا وقت الفتح، فالإشعار ما يوصلش لصفحة الفقه العامة */
    var qid = String(p[1] || ''), book = String(qid).replace(/-[0-9]+$/, '');
    if (!/^[a-zA-Z0-9_-]+-[0-9]+$/.test(qid)) return push(fiqhHome, 'الفقه الشافعى');
    var findIn = function (J) {
      var q = null;
      ((J && J.questions) || []).forEach(function (x) { if (String(x.id) === qid) q = x; });
      return q;
    };
    var open = function (q) { push(function () { fiqhQ(q); }, 'مسألة'); };
    var hit = window.FIQHQMAP ? findIn(window.FIQHQMAP[book]) : null;
    if (hit) { open(hit); return; }
    var fmap = (window.DAILYMIX || {}).fiqhFile || {}, file = fmap[qid] || (book + '.js');
    loadJS('data/fiqh/' + file).then(function () {
      var q = findIn(window.FIQHQ);
      if (q && window.FIQHQ && window.FIQHQ.id === book) window.FIQHQ = null;
      if (q) return open(q);
      push(fiqhHome, 'الفقه الشافعى');
    }, function () { push(fiqhHome, 'الفقه الشافعى'); });
    return;
  }
  if (kind === 'ayah') {
    /* المفتاح «ayah:2:255»: السورة والآية في المفتاح، والقفزة على الآية نفسها لا على فهرس السورة */
    var seg = p.slice(1), su = +seg[0], ay = +(seg[1] || 0);
    if (su >= 1 && su <= 114 && Number.isInteger(su)) { openAyah(su, ay); return; }
    return push(tafsirHome, 'التفسير');
  }
  /* مفيش عنصر معروف: قايمة الأبواب أحسن من شاشة فاضية */
  push(sectionsView);
};

/* الآية نفسها: يحمّل السورة ثم يفتح صفحة الآية بتفسيرها، لا قائمة آيات السورة */
function openAyah(su, ay) {
  var go = function () {
    var S = (window.TAFSIRQMAP || {})[su], a = null;
    if (S) (S.ayat || []).forEach(function (x) { if (+x.n === +ay) a = x; });
    if (S && a) { push(function () { tafsirAyah(S, a); }, ar(a.n)); return; }
    push(function () { tafsirSurah(su, ay); }, 'سورة');
  };
  if ((window.TAFSIRQMAP || {})[su]) return go();
  loadJS('data/tafsir/s' + ('00' + su).slice(-3) + '.js').then(function () {
    window.TAFSIRQMAP = window.TAFSIRQMAP || {};
    if (window.TAFSIRQ && +window.TAFSIRQ.surah === +su) { window.TAFSIRQMAP[su] = window.TAFSIRQ; window.TAFSIRQ = null; }
    go();
  }, go);
}

var READING_FONTS = [['amiri', 'الأميري', 'fc-amiri'], ['scheherazade', 'شهرزاد', 'fc-sch'], ['noto', 'نوتو نسخ', 'fc-noto']];
function fontChips(cur) {
  return '<div class="fontchips" role="group" aria-label="نوع الخط">' + READING_FONTS.map(function (it) {
    var selected = cur === it[0];
    return '<button class="fontchip ' + it[2] + (selected ? ' sel' : '') + '" data-font-pick="' + it[0] + '" aria-pressed="' + selected + '">' + it[1] + '</button>';
  }).join('') + '</div>';
}

/* the book's own instructions inside the text: counts and conditions come off the screen,
   and a bracket that only marks a word is opened so the word stays; and the star the book
   prints between آيات becomes the waqf mark of the مصحف inside a Quran passage only */
var ADH_DROP_PARENS = ['(ثلاثاً وثلاثين)', '(ثَلاَثَاً)', '(ثلاثَ مرَّاتٍ)', '(إذا أصبحَ)',
                       '(أربعاً وثلاثينَ)', '(ثلاثاً)', '(ثَلاَثَ مَرَّاتٍ)', '(بِاسْمِهِ)'];
var ADH_POLISH = { parens: 0, stars: 0 };
/* تحويل القرآن (رسم المصحف) قبل أي تنعيم: التنعيم بيغيّر المسافات فيكسر مطابقة
   المقطع مع data/qspans، وكان ده اللي بيسيب مقاطع بلا مرجع. */
function adhConvertQuran(t) {
  var s = String(t || '');
  (window.QSPANS || []).forEach(function (q) {
    var needle = '{' + q.b + '}', rep = '{' + q.t + '}', i;
    while ((i = s.indexOf(needle)) >= 0) s = s.slice(0, i) + rep + s.slice(i + needle.length);
  });
  (window.QCONV || []).forEach(function (q) {
    var i = s.indexOf(q.b);
    while (i >= 0) { s = s.slice(0, i) + q.t + s.slice(i + q.b.length); i = s.indexOf(q.b, i + q.t.length); }
  });
  return s;
}
function adhPolishText(t) {
  /* التنعيم بيمسح المسافات ويحوّل الأقواس، فلو مرجع القرآن لسه ما اتحمّلش
     كان بيكسر مطابقة المقطع ويضييع مرجعه. نستنى qspans وqconv. */
  if (!window.QSPANS || !window.QCONV) return String(t || '');
  var s0 = adhConvertQuran(t), s = s0;
  ADH_DROP_PARENS.forEach(function (p) {
    var n = s.split(p).length - 1;
    if (n) { ADH_POLISH.parens += n; s = s.split(p).join(''); }
  });
  s = s.replace(/\(([^)]{0,80})\)/g, '$1');
  /* الفاصل «*» اللي الكتاب بيطعه بين الآيات بيفضل في مكانه: verseBlocks بيقسم عليه
     سطر لكل آية برقمها. زمان كان بيتحوّل لعلامة وقف فتلزق الآيات في فقرة واحدة. */
  s = s.split(/(\{[^{}]*\})/).map(function (seg) {
    if (seg.charAt(0) !== '{') return seg;
    var n = (seg.match(/\*/g) || []).length;
    if (n) ADH_POLISH.stars += n;
    return seg;
  }).join('');
  return s.replace(/[ \t]{2,}/g, ' ');
}
function adhPolish() {
  if (!window.ADHKAR || !window.QSPANS || !window.QCONV || window.ADHKAR.__pol) return;
  (window.ADHKAR.chapters || []).forEach(function (ch) {
    (ch.items || []).forEach(function (it) { if (it && typeof it.text === 'string') it.text = adhPolishText(it.text); });
  });
  var H = window.ADH_HALVES_DATA || {};
  Object.keys(H).forEach(function (k) {
    ['mt', 'et'].forEach(function (f) { if (typeof H[k][f] === 'string') H[k][f] = adhPolishText(H[k][f]); });
  });
  window.ADHKAR.__pol = ADH_POLISH;
}

/* ================= تنبيه أذكار الصلاة ================= */
/* which prayers, how long after, and the two halves of الصباح والمساء — all of it
   in one place in الإعدادات, not scattered inside the باب */
var ADH_DELAY_SEL = null;
function adhRemDelay() {
  if (ADH_DELAY_SEL === null) {
    var c = adhRemGet('25');
    ADH_DELAY_SEL = (c.slots[0] && c.slots[0].d !== undefined) ? c.slots[0].d : 20;
  }
  return ADH_DELAY_SEL;
}
/* أذكار الصباح والمساء: وقتهما بيده. الافتراضي هو السلوك القديم (بعد الفجر/العصر + ٢٠)
   وهو ظاهر كوقت جاهز، ولو اختار «وقت أحدده» يتخزن ساعة ثابتة بتوقيته هو */
function adhHalfRow(id, label, prayerKey, defDelay) {
  function sw(id2, on) { return '<button id="' + id2 + '" class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '"><span></span></button>'; }
  var c = adhRemGet(id), sl = (c.slots && c.slots[0]) || {};
  var isClock = sl.k === 'clock';
  var tt = ptToday(ptState()), base = ptMinutes(tt[prayerKey]);
  var autoMin = base === null ? 6 * 60 : (base + defDelay) % 1440;
  var hh = isClock ? sl.h : Math.floor(autoMin / 60);
  var mm = isClock ? sl.m : autoMin % 60;
  var pad = function (n) { return (n < 10 ? '0' : '') + n; };
  return '<div class="row set"><div class="setrow"><div><div class="sett">' + label + '</div>' +
    '<div class="setsub">إشعار يفتح ' + label + '. ' +
    (isClock ? 'الوقت اللي حددته.' : 'الافتراضي بعد ' + adhPrayerName(prayerKey) + ' بـ' + ar(defDelay) + ' دقيقة.') +
    '</div></div>' + sw('adh' + id, c.on) + '</div>' +
    '<div id="adhbox_' + id + '"' + (c.on ? '' : ' hidden') + '>' +
      '<div class="setrow" style="margin-top:12px"><div class="sett">الوقت</div>' +
      '<input id="adht_' + id + '" class="timeinput" type="time" value="' + pad(hh) + ':' + pad(mm) + '"></div>' +
      '<div class="fontchips" style="margin-top:8px">' +
        '<button class="fontchip' + (isClock ? '' : ' sel') + '" data-adhauto="' + id + '">بعد ' + adhPrayerName(prayerKey) + ' + ' + ar(defDelay) + ' د</button>' +
        '<button class="fontchip' + (isClock ? ' sel' : '') + '" data-adhclock="' + id + '">وقت أحدده</button>' +
      '</div>' +
    '</div></div>';
}
function adhSw(id, on) { return '<button id="' + id + '" class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '"><span></span></button>'; }
/* إشعارات أذكار ما بعد الصلاة: نفس البلوك بيتعرض في مكانين — قسم الأذكار وشاشة الإشعارات —
   بنفس العناصر ونفس الحفظ، فأي تغيير في مكان بيبان في التاني فورًا */
function adhPrayerBlockHTML() {
  var c25 = adhRemGet('25'), onP = {}, d = adhRemDelay();
  (c25.slots || []).forEach(function (sl) { if (sl.p) onP[sl.p] = true; });
  var h = '<div class="row set"><div class="setrow"><div><div class="sett">تنبيه أذكار الصلاة</div>' +
    '<div class="setsub">إشعار بعد الصلاة يفتح أذكارها. اختر الصلوات والوقت.</div></div>' + adhSw('adh25', c25.on) + '</div></div>';
  h += '<div id="adh25box"' + (c25.on ? '' : ' hidden') + '>';
  PRAYERS.forEach(function (pr) {
    h += '<div class="row set"><div class="setrow"><div><div class="sett">' + pr[1] + '</div></div>' + adhSw('adhP_' + pr[0], !!onP[pr[0]]) + '</div></div>';
  });
  h += '<div class="row set"><div><div class="sett">بعد الصلاة بـ</div>' +
    '<div class="setrow" style="margin-top:8px;gap:8px">' +
      '<input id="adhDelayNum" class="tzsel" type="number" inputmode="numeric" min="0" max="240" step="1" value="' + d + '" style="width:110px;margin:0;text-align:center">' +
      '<span class="setsub" style="flex:1">دقيقة — اكتب أي رقم تريده (٠ = فورًا).</span></div>' +
    '<div class="fontchips" style="margin-top:8px">' +
    ADH_DELAYS.map(function (x) {
      return '<button class="fontchip' + (x === d ? ' sel' : '') + '" data-adhdelay="' + x + '">' + (x ? ar(x) + ' د' : 'فورًا') + '</button>';
    }).join('') + '</div></div></div>';
  h += '</div>';
  return h;
}
function adhRemSettingsHTML() {
  var h = adhPrayerBlockHTML();
  h += adhHalfRow('27m', 'أذكار الصباح', 'fajr', 20);
  h += adhHalfRow('27e', 'أذكار المساء', 'asr', 20);
  h += '<div class="row set"><div><div class="setsub">مكان الحساب وطريقة الحساب وأذونات الإشعارات في «إعدادات حساب الصلاة» أعلى الواجهة.</div></div></div>';
  return h;
}
function adhRemSettingsWire() {
  var dnum = document.getElementById('adhDelayNum');
  if (dnum) {
    var applyNum = function () {
      var v = parseInt(dnum.value, 10);
      if (isNaN(v) || v < 0) v = 0;
      if (v > 240) v = 240;
      dnum.value = v;
      ADH_DELAY_SEL = v;
      var c = adhRemGet('25');
      (c.slots || []).forEach(function (sl) { if (sl.k === 'afterPrayer') sl.d = v; });
      adhRemSet('25', c);
      ptPush();
      Array.prototype.forEach.call(document.querySelectorAll('[data-adhdelay]'), function (b) {
        b.classList.toggle('sel', +b.dataset.adhdelay === v);
      });
    };
    dnum.onchange = applyNum;
    dnum.onblur = applyNum;
  }
  var a25 = document.getElementById('adh25');
  var box = document.getElementById('adh25box');
  var save25 = function () {
    var slots = [];
    PRAYERS.forEach(function (pr) {
      var el = document.getElementById('adhP_' + pr[0]);
      if (el && el.classList.contains('on')) slots.push({ k: 'afterPrayer', p: pr[0], d: adhRemDelay() });
    });
    var on = !!(a25 && a25.classList.contains('on')) && slots.length > 0;
    adhRemSet('25', { on: on, slots: slots.length ? slots : adhRemDefaults('25').slots });
    if (box) box.hidden = !(a25 && a25.classList.contains('on'));
    ptPush();
  };
  if (a25) a25.onclick = function () { this.classList.toggle('on'); this.setAttribute('aria-checked', String(this.classList.contains('on'))); save25(); };
  PRAYERS.forEach(function (pr) {
    var el = document.getElementById('adhP_' + pr[0]);
    if (el) el.onclick = function () { this.classList.toggle('on'); this.setAttribute('aria-checked', String(this.classList.contains('on'))); save25(); };
  });
  Array.prototype.forEach.call(document.querySelectorAll('[data-adhdelay]'), function (b) {
    b.onclick = function () {
      ADH_DELAY_SEL = +b.dataset.adhdelay;
      Array.prototype.forEach.call(document.querySelectorAll('[data-adhdelay]'), function (x) { x.classList.toggle('sel', x === b); });
      save25();
    };
  });
  [['adh27m', '27m', 'fajr'], ['adh27e', '27e', 'asr']].forEach(function (pair) {
    var el = document.getElementById(pair[0]);
    var box = document.getElementById('adhbox_' + pair[1]);
    var inp = document.getElementById('adht_' + pair[1]);
    var paint = function (isClock) {
      Array.prototype.forEach.call(document.querySelectorAll('[data-adhauto="' + pair[1] + '"]'), function (b) { b.classList.toggle('sel', !isClock); });
      Array.prototype.forEach.call(document.querySelectorAll('[data-adhclock="' + pair[1] + '"]'), function (b) { b.classList.toggle('sel', isClock); });
      var sub = el ? el.closest('.row').querySelector('.setsub') : null;
      if (sub) sub.textContent = 'إشعار يفتح ' + (pair[1] === '27m' ? 'أذكار الصباح' : 'أذكار المساء') + '. ' +
        (isClock ? 'الوقت اللي حددته.' : 'الافتراضي بعد ' + adhPrayerName(pair[2]) + ' بـ' + ar(20) + ' دقيقة.');
    };
    var saveClock = function () {
      var v = String(inp.value || '').split(':');
      var hh = parseInt(v[0], 10), mm = parseInt(v[1], 10);
      if (isNaN(hh) || isNaN(mm)) return;
      var cfg = adhRemGet(pair[1]);
      cfg.slots = [{ k: 'clock', h: hh, m: mm }];
      adhRemSet(pair[1], cfg);
      paint(true);
      ptPush();                 /* changing the time reschedules now, not tomorrow */
    };
    if (el) el.onclick = function () {
      var cfg = adhRemGet(pair[1]);
      cfg.on = !cfg.on;
      adhRemSet(pair[1], cfg);
      this.classList.toggle('on', cfg.on);
      this.setAttribute('aria-checked', String(cfg.on));
      if (box) box.hidden = !cfg.on;
      ptPush();
    };
    if (inp) inp.onchange = saveClock;
    Array.prototype.forEach.call(document.querySelectorAll('[data-adhclock="' + pair[1] + '"]'), function (b) {
      b.onclick = saveClock;
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-adhauto="' + pair[1] + '"]'), function (b) {
      b.onclick = function () {
        var cfg = adhRemGet(pair[1]);
        cfg.slots = [{ k: 'afterPrayer', p: pair[2], d: 20 }];
        adhRemSet(pair[1], cfg);
        var tt = ptToday(ptState()), base = ptMinutes(tt[pair[2]]);
        var mins = base === null ? 6 * 60 : (base + 20) % 1440;
        if (inp) inp.value = (Math.floor(mins / 60) < 10 ? '0' : '') + Math.floor(mins / 60) + ':' + (mins % 60 < 10 ? '0' : '') + (mins % 60);
        paint(false);
        ptPush();
      };
    });
  });
}

/* حجم خط خاص بالقسم: نسبة فوق حجم الخط العام، بتتطبق على محتوى الصفحة بس */
function secFs(id) { return parseFloat(localStorage.getItem('fs_' + id) || '1') || 1; }
function secFsRow(id, label, sub) {
  var v = secFs(id);
  return '<div class="row set"><div class="setrow"><div><div class="sett">' + label + '</div>' +
    (sub ? '<div class="setsub">' + sub + '</div>' : '') +
    '<div class="setsub" id="fsl_' + id + '">' + ar(Math.round(v * 100)) + '٪ من حجم الخط</div></div>' +
    '<div class="fsctl"><button class="fsbtn" data-secfs="' + id + '" data-d="-1">أ−</button>' +
    '<button class="fsbtn" data-secfs="' + id + '" data-d="1">أ+</button></div></div></div>';
}
/* ---------- المصادر: سطح واحد يُفتح من أي شاشة، ويُضاف ويُحذف منه ---------- */
var SRC_DEF = [
  { id: 'quran', n: 'القرآن الكريم', d: 'النص العثماني كما في مصحف المدينة، غير معدّل.', p: 'مرجع الآيات في بيانات التطبيق: المكتبة الشاملة، طبعة ١٤٠٧هـ' },
  { id: 'tafsir', n: 'التفسير الميسر', d: 'تفسير الآيات داخل التطبيق.', p: 'مجمع الملك فهد لطباعة المصحف الشريف، عن المكتبة الشاملة' },
  { id: 'hadith', n: 'كتب الحديث', d: 'خمسة عشر كتابًا: الصحيحان، والسنن الأربعة، والموطأ، والدارمي، والأدب المفرد، وبلوغ المرام، ومشكاة المصابيح، ورياض الصالحين، والشمائل، والأربعون النووية، والأربعون القدسية.', p: 'النص العربي من al-eman.com عبر sunnah.com، والأحكام من الألباني ودار السلام' },
  { id: 'sharh', n: 'الشروح', d: 'فتح الباري، وشرح النووي، والمفهم.', p: 'المكتبة الشاملة' },
  { id: 'content', n: 'الأذكار والرقية والعقيدة والفقه والقصص والسيرة', d: 'محتوى مجمّع داخل التطبيق.', p: 'مراجعه مذكورة داخل ملفات المحتوى، وأكثرها من المكتبة الشاملة' },
  { id: 'mushaf', n: 'تخطيط صفحات المصحف', d: 'توزيع الكلمات على خمسة عشر سطرًا كما في المصحف المطبوع.', p: 'طبعة مجمع الملك فهد لطباعة المصحف الشريف' },
  { id: 'fonts', n: 'الخطوط', d: 'Amiri، Scheherazade New، Noto Naskh Arabic، Reem Kufi.', p: 'رخصة SIL Open Font License 1.1' },
  { id: 'prayer', n: 'مواقيت الصلاة', d: 'حساب فلكي داخل التطبيق دون إنترنت.', p: 'طريقة الهيئة المصرية العامة للمساحة، حساب داخلي' }
];
function srcStored(k) {
  try { return JSON.parse(localStorage.getItem(k) || '[]'); } catch (e) { return []; }
}
function srcAll() {
  var hid = srcStored('src_hide'), add = srcStored('src_add');
  return SRC_DEF.filter(function (x) { return hid.indexOf(x.id) < 0; }).concat(add);
}
function sourcesView() {
  setTitle('المصادر'); setBack(true);
  function draw() {
    var list = srcAll();
    var html = '<div class="srcwrap">';
    if (!list.length) html += '<div class="emptyline">لا توجد مصادر.</div>';
    list.forEach(function (x) {
      html += '<div class="srcrow"><div class="srctop"><div class="srcn">' + esc(x.n) + '</div>' +
        '<button class="srcdel" data-srcdel="' + esc(x.id) + '" aria-label="حذف المصدر">✕</button></div>' +
        (x.d ? '<div class="srcd">' + esc(x.d) + '</div>' : '') +
        (x.p ? '<div class="srcp">' + esc(x.p) + '</div>' : '') + '</div>';
    });
    html += '</div>';
    /* نسبة إلزامية: شرط شروط مطوّري مؤسسة القرآن على المحتوى الجاي من الـAPIs */
    html += '<div class="srccredit">تخطيط صفحات المصحف وفواصل الأسطر من مؤسسة القرآن — quran.com</div>';
    html += '<div class="srccredit">معاني مختارة ومحرّرة للتطبيق من ويكاموس العربي، CC BY-SA ٤٫٠.</div>';
    html += '<div class="srccredit">معانٍ كلاسيكية مختارة من islamlab/arabic-lexicons، CC BY-NC-SA ٤٫٠. جرى استخراج تعريفات قصيرة من النصوص.</div>';
    html += '<div class="srccredit">تعريفات منتقاة من المعاجم العربية القديمة في مجموعة مَعاجِم، CC BY-NC ٤٫٠.</div>';
    html += '<div class="srccredit">نصوص التفاسير الأربعة من الموسوعة القرآنية؛ ملفات الكتب من إصدار ٢٠٢٦-٠٨-١٠، باقتصار على الصفوف المتحقّق منها.</div>';
    html += '<div class="srcadd"><div class="srcah">إضافة مصدر</div>' +
      '<input id="srcN" class="srcin" placeholder="اسم المصدر" maxlength="60">' +
      '<input id="srcP" class="srcin" placeholder="الجهة أو الترخيص (اختياري)" maxlength="120">' +
      '<button class="fontchip" id="srcAdd">أضف</button>' +
      '<div class="note" id="srcNote">المصادر تُحفظ على الجهاز، وتظهر في كل مرة تفتح المصادر من أي شاشة.</div></div>';
    view.innerHTML = html;
    var note = view.querySelector('#srcNote');
    view.querySelector('#srcAdd').onclick = function () {
      var nEl = view.querySelector('#srcN'), pEl = view.querySelector('#srcP');
      var n = (nEl.value || '').trim(), pv = (pEl.value || '').trim();
      if (!n) { note.textContent = 'اكتب اسم المصدر أولًا.'; return; }
      var add = srcStored('src_add');
      add.push({ id: 'u' + Date.now(), n: n, d: '', p: pv });
      localStorage.setItem('src_add', JSON.stringify(add));
      draw();
    };
    [].forEach.call(view.querySelectorAll('[data-srcdel]'), function (b) {
      b.onclick = function () {
        var id = b.getAttribute('data-srcdel');
        if (id.charAt(0) === 'u') {
          var add = srcStored('src_add').filter(function (x) { return x.id !== id; });
          localStorage.setItem('src_add', JSON.stringify(add));
        } else {
          var hid = srcStored('src_hide'); if (hid.indexOf(id) < 0) hid.push(id);
          localStorage.setItem('src_hide', JSON.stringify(hid));
        }
        draw();
      };
    });
  }
  draw();
}

/* حالة فتح مجموعات الإعدادات: مقفولة افتراضيًا، ومحفوظة */
function setGrpMap() { try { return JSON.parse(localStorage.getItem('setOpen') || '{}'); } catch (e) { return {}; } }
function setGrpOpen(k) { return setGrpMap()[k] === 1; }
function setGrpSet(k, v) {
  var m = setGrpMap();
  if (v) m[k] = 1; else delete m[k];
  localStorage.setItem('setOpen', JSON.stringify(m));
}
function bindSetGroups() {
  Array.prototype.forEach.call(view.querySelectorAll('[data-setgrp]'), function (b) {
    b.onclick = function () {
      var k = b.getAttribute('data-setgrp'), open = !setGrpOpen(k);
      setGrpSet(k, open);
      var body = b.parentNode.querySelector('.setbody');
      var chev = b.querySelector('.chev');
      if (body) body.hidden = !open;
      if (chev) chev.classList.toggle('up', open);
      b.setAttribute('aria-expanded', open ? 'true' : 'false');
    };
  });
}
  function diagRow() {
    var ua = navigator.userAgent || '', m = ua.match(/Chrome\/([0-9.]+)/);
    var wv = (m ? m[1] : 'غير معروف').replace(/[0-9]/g, function (d) { return '٠١٢٣٤٥٦٧٨٩'.charAt(+d); });
    var last = window.__lastLoadFail || 'لا شيء';
    return '<div class="row set"><div><div class="sett">تشخيص</div>' +
      '<div class="setsub">محرك العرض: ' + esc(wv) + ' · آخر ملف فشل: ' + esc(last) + '</div></div></div>';
  }
function settingsView(sec) {
  /* كل مفتاح بيوصل لعناصره هو؛ اللي مش موجود في الشاشة الحالية بياخد بديل صامت
     فمفيش سطر بيكسر الشاشة لمجرد إن الإعداد بتاعه في فرع تاني */
  function $id(id) {
    var el = document.getElementById(id);
    if (el) return el;
    return { textContent: '', innerHTML: '', value: '', hidden: false, disabled: false,
             classList: { add: function () {}, remove: function () {}, toggle: function () {} },
             setAttribute: function () {}, querySelector: function () { return null; },
             appendChild: function () {}, remove: function () {}, closest: function () { return null; },
             onclick: null, onchange: null, oninput: null };
  }
  setTitle(sec ? 'إعدادات ' + ({ adhkar: 'حصن المسلم', hadith: 'الحديث', sira: 'السيرة', tafsir: 'التفسير', fiqh: 'الفقه' }[sec] || '') : 'الإعدادات'); setBack(true);
  var curTheme = currentTheme(), curLayout = currentLayout(), fs = parseFloat(localStorage.getItem('fs') || '20'), tk = showTashkeel(), cur = currentFont(), t = reminderTime();
  function sw(id, on) { return '<button id="' + id + '" class="switch' + (on ? ' on' : '') + '" role="switch" aria-checked="' + on + '"><span></span></button>'; }
  /* كل مجموعة إعداد مقفولة افتراضيًا: بتفتح بالضغط على عنوانها وبتقفل بسهمها،
     والإعدادات جوّاها شغّالة وهي مقفولة. الحالة بتتحفظ على الجهاز. */
  function grp(title, inner, key) {
    if (!inner) return '';
    var k = key || title;
    var open = setGrpOpen(k);
    return '<div class="setgroup"><button class="sethead" data-setgrp="' + esc(k) + '" aria-expanded="' + (open ? 'true' : 'false') + '">' +
      '<span class="setht">' + title + '</span><span class="chev' + (open ? ' up' : '') + '">‹</span></button>' +
      '<div class="setbody"' + (open ? '' : ' hidden') + '>' + inner + '</div></div>';
  }
  function swrow(id, label, sub, on) { return '<div class="row set"><div class="setrow"><div><div class="sett">' + label + '</div>' + (sub ? '<div class="setsub">' + sub + '</div>' : '') + '</div>' + sw(id, on) + '</div></div>'; }
  var gSunna = swrow('dSanad', 'السند مفتوح افتراضيًا', 'ينطبق على كل حديث فيه سند.', defOpen('Sanad')) +
    swrow('dTakhrij', 'التخريج مفتوح افتراضيًا', 'ينطبق على الأحاديث التي لها تخريج.', defOpen('Takhrij'));
  var gSira = swrow('dDalil', 'الدليل مفتوح افتراضيًا', 'ينطبق على كل موقف فيه دليل.', defOpen('Dalil'));
  var gGeneral =
    '<div class="row set"><div><div class="sett">الثيم</div><div class="setsub" id="thDesc">' + esc(THEMENAME[curTheme] || '') + '</div>' + themeChips(curTheme) + '</div></div>' +
    '<div class="row set"><div><div class="sett">نوع الخط</div>' + fontChips(cur) + '</div></div>' +
    '<div class="row set"><div class="setrow"><div><div class="sett">حجم الخط</div><div class="setsub" id="fsLabel">' + ar(fs) + ' بكسل</div></div>' +
      '<div class="fsctl"><button id="fMinus" class="fsbtn">أ−</button><button id="fPlus" class="fsbtn">أ+</button></div></div></div>' +
    '<div class="row set"><div><div class="sett">الوضع</div>' + modeChips(modePref()) + '</div></div>' +
    '<div class="row set"><div class="setrow"><div><div class="sett">خط عريض</div></div>' + sw('tBold', currentBold()) + '</div></div>' +
    '<div class="row set"><div class="setrow"><div><div class="sett">المصادر</div>' +
      '<div class="fontchips" style="margin-top:10px"><button class="fontchip" id="srcOpen">اعرض المصادر</button></div></div></div></div>' +
    '<div class="row set"><div class="setrow"><div><div class="sett">التشكيل</div></div>' + sw('tTashkeel', tk) + '</div></div>';
  /* الإشعار اليومي العام: مكانه الإعدادات العامة، لا جوه قسم */
  var gNotif =
    '<button class="row lv" id="preNotifSettings"><span class="lvmain"><span class="lvt">التنبيه قبل الصلاة</span><span class="lvs">' + (ptState().notify ? 'مفعّل' : 'متوقف') + ' · المواعيد والصوت</span></span><span class="chev">‹</span></button>' +
    '<div class="row set"><div class="setrow"><div><div class="sett">إشعار يومي من التطبيق</div></div>' + sw('tRemind', reminderOn()) + '</div>' +
      '<div id="remindBox"' + (reminderOn() ? '' : ' hidden') + '>' +
        '<div style="margin-top:12px"><div class="sett">عدد الإشعارات اليومية</div>' +
        '<div class="fontchips" style="margin-top:8px">' +
          '<button class="fontchip" id="cntMinus" aria-label="أقل">−</button>' +
          '<span class="cntval" id="cntVal">' + ar(remCount()) + '</span>' +
          '<button class="fontchip" id="cntPlus" aria-label="أكثر">+</button>' +
        '</div>' +
        '<div class="note" id="cntNote">' + remCountNote() + '</div></div>' +
        '<div style="margin-top:14px"><div class="sett">الفاصل بينهم</div>' +
        '<div class="fontchips" id="gapChips">' + remGapChips() + '</div>' +
        '<div class="note" id="gapNote">' + remGapNote() + '</div></div>' +
        '<div class="note" id="timesNote">' + remTimesNote() + '</div>' +
        '<div style="margin-top:14px"><div class="sett">مواعيد الإشعار</div>' +
        '<div id="slotList">' + remSlotRows() + '</div>' +
        '<div class="fontchips" style="margin-top:8px"><button class="fontchip" id="slotAdd">+ أضف موعدًا</button></div></div>' +
        '<div class="note" id="remPreview">' + remPreviewText() + '</div>' +
        '<div class="fontchips" style="margin-top:10px"><button class="fontchip" id="testRemind">جرّب الإشعار الآن</button></div>' +
        '<div class="note" id="testRemindNote"></div>' +

        '<div class="note" id="alarmState"></div>' +
        '<div class="note" id="hijriNote"></div>' +
      '</div></div>' +
    /* نغمة الإشعارات القصيرة: من نغمات الجهاز نفسه، وقناة لكل صوت */
    toneRowHTML('daily') + toneRowHTML('pre') + soundTuneHTML() + notifDiagHTML();
  var gUpd = '<div class="rows" style="margin-bottom:10px"><button type="button" class="row lv" id="updOpen">' +
    '<span class="lvmain"><span class="lvt">تحديث المحتوى<span class="upddot" id="updDot" hidden></span></span>' +
    '<span class="lvs">النسخة المثبّتة وآخر تحديث من السيرفر</span><span class="updline" id="updLine"></span></span>' +
    '<span class="chev">‹</span></button></div>';
  var gTz = '<div class="row set"><div><div class="sett">التوقيت المستخدم في مواقيت الصلاة</div>' +
    '<div class="setsub" id="tzSub">' + (typeof ptState().tz === 'number'
      ? 'يدوي: ' + ptTzHtml(ptState().tz) + ' — لا يعتمد على ساعة الهاتف.'
      : 'تلقائي من الموبايل' + ' (' + ptTzHtml(ptTz({})) + ')') + '</div>' +
    '<select id="tzSel" class="tzsel">' + (function () {
      var cur = ptState().tz, out = '<option value="auto"' + (typeof cur === 'number' ? '' : ' selected') + '>تلقائي من الموبايل</option>';
      for (var m = -12 * 60; m <= 14 * 60; m += 30) {
        var v = m / 60;
        out += '<option value="' + v + '"' + (typeof cur === 'number' && Math.abs(cur - v) < 0.001 ? ' selected' : '') + '>' + '\u202A' + ptTzLabel(v) + '\u202C' + '</option>';
      }
      return out;
    })() + '</select>' +
    '<div class="note">اختره إذا كانت ساعة الهاتف لا تتحدث تلقائيًا. التغيير يؤثر على المواقيت فقط، والتاريخ يبقى من ساعة الهاتف.</div></div></div>';
  /* شجرة الإعدادات: الإعدادات العامة وحدها في الجذر، ولكل قسم إعداداته هو */
  var html = '';
  if (!sec) {
    /* الشاشة بقت إعدادات التطبيق العامة بس، كل واحدة في مجموعة بتتفتح بالضغط */
    html = appUpdBar() + gUpd + grp('المظهر', gGeneral, 'gGeneral') +
      grp('الإشعارات', gNotif, 'gNotif');
  } else if (sec === 'adhkar') {
    html = grp('مواقيت الصلاة', gTz, 'gTz');
  } else if (sec === 'hadith') {
    html = grp('إعدادات الحديث', gSunna, 'gSunna');
  } else if (sec === 'sira') {
    html = grp('إعدادات السيرة', gSira, 'gSira');
  } else if (sec === 'tafsir') {
    html = grp('إعدادات التفسير', secFsRow('tafsir', 'حجم خط التفسير', ''), 'gTafsir');
  } else if (sec === 'fiqh') {
    html = grp('إعدادات الفقه', secFsRow('fiqh', 'حجم خط المسألة', ''), 'gFiqh');
  }
    html += diagRow();
view.innerHTML = html;
  bindSetGroups();
  bindToneRows();
  toneRowsRefresh();
  bindSoundTune();
  notifDiagWire();
  var preCfg = $id('preNotifSettings');
  if (preCfg) preCfg.onclick = function () { push(ptSettingsHome, 'إعدادات حساب الصلاة'); };
  var tzs = $id('tzSel');
  if (tzs) tzs.onchange = function () {
    var d = ptState();
    if (tzs.value === 'auto') delete d.tz; else d.tz = parseFloat(tzs.value);
    ptSave(d);
    var sub = $id('tzSub');
    if (sub) sub.innerHTML = (typeof d.tz === 'number') ? 'يدوي: ' + ptTzHtml(d.tz) + ' — لا يعتمد على ساعة الهاتف.' : 'تلقائي من الموبايل (' + ptTzHtml(ptTz({})) + ')';
    ptPush(d);
    draw();
  };
  Array.prototype.forEach.call(view.querySelectorAll('[data-font-pick]'), function (b) {
    b.onclick = function () {
      localStorage.setItem('font', b.dataset.fontPick);
      applyFont();
      Array.prototype.forEach.call(view.querySelectorAll('[data-font-pick]'), function (x) { x.classList.toggle('sel', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    };
  });
  if (!sec) {
    view.onclick = function (e) {
      var b = e.target.closest('[data-secset]'); if (!b) return;
      push(function () { settingsView(b.dataset.secset); }, b.querySelector('.lvt').textContent);
    };
  }
  Array.prototype.forEach.call(view.querySelectorAll('[data-secfs]'), function (b) {
    b.onclick = function () {
      var id = b.dataset.secfs, v = secFs(id) + (+b.dataset.d) * 0.05;
      v = Math.max(0.85, Math.min(1.5, Math.round(v * 100) / 100));
      localStorage.setItem('fs_' + id, v);
      var lab = $id('fsl_' + id);
      if (lab) lab.textContent = ar(Math.round(v * 100)) + '٪ من حجم الخط';
      settingsView(sec);
    };
  });
  /* المعاينة من نفس مصدر الجدول: ملف الأنواع الخمسة لازم يكون محمّلًا قبل قراءتها،
     وإلا عرضت «حديث اليوم» بينما الإشعار نفسه يجيء من قسم آخر */
  var rpv = document.getElementById('remPreview');
  if (rpv && !window.DAILYMIX) {
    loadJS('data/daily_mix.js').then(function () {
      var n = document.getElementById('remPreview');
      if (n) n.textContent = remPreviewText();
    }, function () { });
  }
  var rpv2 = $id('remPreview');
  if (rpv2 && !window.DAILYMIX) {
    /* معاينة «أول إشعار» بتحتاج ملف الأنواع محمّلًا؛ الضبط نفسه ما بيستناهاش */
    loadJS('data/daily_mix.js').then(function () { remPaint(); }, function () { });
  }
  /* تحكم الإشعارات اليومية: العدد والفاصل (جديد)، وفوقه/تحته نفس شاشة المواعيد القديمة */
  function remPaint() {
    var cv = $id('cntVal'); if (cv) cv.textContent = ar(remCount());
    var cn = $id('cntNote'); if (cn) cn.textContent = remCountNote();
    var gc = $id('gapChips'); if (gc) gc.innerHTML = remGapChips();
    var gn = $id('gapNote'); if (gn) gn.textContent = remGapNote();
    var tn = $id('timesNote'); if (tn) tn.textContent = remTimesNote();
    var sl = $id('slotList'); if (sl) { sl.innerHTML = remSlotRows(); bindSlots(); }
    var pv = $id('remPreview'); if (pv) pv.textContent = remPreviewText();
    bindGapChips();
  }
  /* تغيير العدد أو الفاصل بيعيد التوزيع على النافذة ويكتبه في نفس مفتاح المواعيد */
  function remApply() {
    remGenTimes();
    remPaint();
    setTimeout(function () { try { pushReminderToShell(); } catch (e) { } }, 0);
  }
  function bindGapChips() {
    Array.prototype.forEach.call(view.querySelectorAll('[data-gap]'), function (b) {
      b.onclick = function () {
        localStorage.setItem('remGap', String(+b.dataset.gap || 0));
        remApply();
      };
    });
  }
  /* تعديل موعد بعينه: بيتحفظ كما هو، من غير أي إعادة توزيع */
  function bindSlots() {
    Array.prototype.forEach.call(view.querySelectorAll('[data-slot]'), function (inp) {
      inp.onchange = function () {
        var parts = (inp.value || '08:00').split(':');
        var i = +inp.dataset.slot, a = remSlots();
        if (!a[i]) return;
        a[i] = { h: parseInt(parts[0], 10), m: parseInt(parts[1] || '0', 10) };
        localStorage.setItem('reminderSlots', JSON.stringify(a));
        localStorage.setItem('reminderH', a[0].h);
        localStorage.setItem('reminderM', a[0].m);
        remPaint();
        setTimeout(function () { try { pushReminderToShell(); } catch (e) { } }, 0);
      };
    });
    Array.prototype.forEach.call(view.querySelectorAll('[data-slotdel]'), function (b) {
      b.onclick = function () {
        var i = +b.dataset.slotdel, a = remSlots();
        if (a.length <= 1) return;
        a.splice(i, 1);
        localStorage.setItem('reminderSlots', JSON.stringify(a));
        localStorage.setItem('remCount', String(a.length));
        remPaint();
        setTimeout(function () { try { pushReminderToShell(); } catch (e) { } }, 0);
      };
    });
  }
  bindSlots();
  bindGapChips();
  var cntMinus = $id('cntMinus'), cntPlus = $id('cntPlus');
  if (cntMinus) cntMinus.onclick = function () {
    localStorage.setItem('remCount', String(Math.max(1, remCount() - 1)));
    remApply();
  };
  if (cntPlus) cntPlus.onclick = function () {
    localStorage.setItem('remCount', String(Math.min(REM_MAX, remCount() + 1)));
    remApply();
  };
  var slotAdd = $id('slotAdd');
  if (slotAdd) slotAdd.onclick = function () {
    var a = remSlots();
    if (a.length >= REM_MAX) return;
    var last = a[a.length - 1] || { h: 8, m: 0 };
    var mins = Math.min(REM_WIN_E, last.h * 60 + last.m + 180);
    a.push({ h: Math.floor(mins / 60), m: mins % 60 });
    localStorage.setItem('reminderSlots', JSON.stringify(a));
    localStorage.setItem('remCount', String(a.length));
    remPaint();
    setTimeout(function () { try { pushReminderToShell(); } catch (e) { } }, 0);
  };
  var st = $id('alarmState');
  if (st && window.Android && window.Android.alarmState) {
    var parts = String(window.Android.alarmState() || '').split('|');
    var txt;
    if (parts[0] === 'off') txt = 'التذكير متوقف.';
    else if (parts[0] === 'lost') txt = 'التذكير مفتوح لكن لا موعد محفوظ في النظام، أعد تشغيل المفتاح.';
    else {
      var cnt = parseInt(parts[4] || '1', 10);
      txt = 'المواعيد محفوظة في النظام: ' + ar(cnt) + (cnt === 1 ? ' إشعار' : ' إشعارات') + ' في اليوم، أولها ' +
        remTimeText({ h: parseInt(parts[1], 10) || 0, m: parseInt(parts[2], 10) || 0 });
      txt += (parts[3] === '0') ? ' (منبّه غير دقيق: الدقة الكاملة غير مسموحة من إعدادات الهاتف).' : ' (منبّه دقيق).';
    }
    st.textContent = txt;
  }
  var hi = hijriInfo(1);
  if (hi && hi[0]) {
    var hn = $id('hijriNote');
    var cal = (window.Android && window.Android.calendarName) ? window.Android.calendarName() : 'تقويم محسوب';
    hn.textContent = 'التاريخ الهجري اليوم: ' + ar(hi[0][1]) + ' ' + HIJRI_MONTHS[hi[0][0] - 1] + ' — تقويم ' + cal + '. وهو تقويم محسوب لا رؤية محلية، فقد يختلف يومًا.';
  }
  /* معاينة نص إشعار اليوم بنفس مصدر الجدول، وزرار يرسل الإشعار الحقيقي */
  var trm = $id('testRemind');
  if (trm) trm.onclick = function () {
    var note = $id('testRemindNote');
    if (!(window.Android && window.Android.testNotification)) { note.textContent = 'هذا الاختبار يعمل داخل التطبيق فقط.'; return; }
    pushReminderToShell();
    window.Android.testNotification();
    note.textContent = 'أُرسل إشعار اليوم. اضغط عليه: لازم يفتح العنصر نفسه.';
  };
  var appUpdBtn = document.querySelector('#view [data-appupd]');
  if (appUpdBtn) appUpdBtn.onclick = function (e) { e.preventDefault(); appUpdOpen(); };
  var updOpen = $id('updOpen');
  if (updOpen) updOpen.onclick = function () { push(updateView, 'التحديث'); };
  /* النقطة والسطر بيترسموا مع الشاشة، مش بس لما تتفتح شاشة التحديث */
  updPaintBadge();
  $id('tRemind').onclick = function () {
    var now = !reminderOn();
    localStorage.setItem('reminderOn', now ? '1' : '0');
    this.classList.toggle('on', now);
    this.setAttribute('aria-checked', String(now));
    $id('remindBox').hidden = !now;
    /* الشاشة تتحدث الأول، والجدولة بعد الرسم */
    setTimeout(function () { try { pushReminderToShell(); } catch (e) { } }, 0);
  };
  Array.prototype.forEach.call(view.querySelectorAll('[data-layout-pick]'), function (b) {
    b.onclick = function () {
      localStorage.setItem('layout', b.dataset.layoutPick);
      applyLayout();
      Array.prototype.forEach.call(view.querySelectorAll('[data-layout-pick]'), function (x) {
        x.classList.toggle('sel', x === b);
      });
    };
  });
  Array.prototype.forEach.call(view.querySelectorAll('[data-mode-pick]'), function (b) {
    b.onclick = function () {
      localStorage.setItem('mode', b.dataset.modePick);
      applyMode();
      Array.prototype.forEach.call(view.querySelectorAll('[data-mode-pick]'), function (x) { x.classList.toggle('sel', x === b); });
    };
  });
  Array.prototype.forEach.call(view.querySelectorAll('[data-theme-pick]'), function (b) {
    b.onclick = function () {
      localStorage.setItem('theme', b.dataset.themePick);
      applyTheme();
      Array.prototype.forEach.call(view.querySelectorAll('[data-theme-pick]'), function (x) {
        x.classList.toggle('sel', x === b);
      });
      var d = $id('thDesc');
      if (d) d.textContent = THEMENAME[b.dataset.themePick] || '';
    };
  });
  [['dSanad','Sanad'],['dSharh','Sharh'],['dTakhrij','Takhrij'],['dDalil','Dalil']].forEach(function (p) {
    var el = $id(p[0]);
    if (!el) return;
    el.onclick = function () {
      var on = localStorage.getItem('def' + p[1]) === '1';
      localStorage.setItem('def' + p[1], on ? '0' : '1');
      this.classList.toggle('on', !on);
      this.setAttribute('aria-checked', String(!on));
    };
  });
  var tn = $id('tNight');
  if (tn) tn.onclick = function () {
    var night = currentMode() === 'night';
    localStorage.setItem('mode', night ? 'day' : 'night');
    applyMode();
    this.classList.toggle('on', !night);
    this.setAttribute('aria-checked', String(!night));
  };
  /* إشعارا السور: مفتاح ووقت لكل واحدة، والجدول يُعاد دفعهما فورًا */
  (function () {
    [['tKahf', 'kahf'], ['tMulk', 'mulk']].forEach(function (pr) {
      var el = document.getElementById(pr[0]);
      if (!el) return;
      el.onclick = function () {
        var v = mushafRem(pr[1]); v.on = !v.on; mushafRemSet(pr[1], v);
        this.classList.toggle('on', v.on); this.setAttribute('aria-checked', String(v.on));
        try { ptPush(); } catch (e) { }
      };
    });
    function tpApply(id) {
      var hs = document.querySelector('[data-tp-h="' + id + '"]'), ms = document.querySelector('[data-tp-m="' + id + '"]');
      var am = document.querySelector('[data-tp-ap="' + id + ':am"]');
      if (!hs || !ms || !am) return;
      var h12 = +hs.value, isAm = am.classList.contains('sel');
      var v = mushafRem(id); v.h = (h12 % 12) + (isAm ? 0 : 12); v.m = +ms.value;
      mushafRemSet(id, v);
      try { ptPush(); } catch (e) { }
    }
    Array.prototype.forEach.call(view.querySelectorAll('[data-tp-h],[data-tp-m]'), function (sel) {
      sel.onchange = function () { tpApply(sel.dataset.tpH || sel.dataset.tpM); };
    });
    Array.prototype.forEach.call(view.querySelectorAll('[data-tp-ap]'), function (b) {
      b.onclick = function () {
        var parts = b.dataset.tpAp.split(':'), id = parts[0], am = parts[1] === 'am';
        var a1 = document.querySelector('[data-tp-ap="' + id + ':am"]'), p1 = document.querySelector('[data-tp-ap="' + id + ':pm"]');
        if (a1) a1.classList.toggle('sel', am);
        if (p1) p1.classList.toggle('sel', !am);
        tpApply(id);
      };
    });
  })();
  var tb = $id('tBold');
  if (tb) tb.onclick = function () {
    var now = !currentBold();
    localStorage.setItem('bold', now ? '1' : '0');
    applyBold();
    this.classList.toggle('on', now); this.setAttribute('aria-checked', String(now));
  };
  function tkToggle(btn) {
    var now = !showTashkeel();
    localStorage.setItem('tashkeel', now ? '1' : '0');
    /* الطبقات ثابتة، وتبقى في الذاكرة عند إخفاء التشكيل. */
    if (btn) { btn.classList.toggle('on', now); btn.setAttribute('aria-checked', String(now)); }
    /* الأذكار تُعاد صياغتها من مصدرها: حركات الطبقة أو شيلها، بلا مساس بالعدّ أو الحفظ */
    try { if (window.ADHKAR) adhApplyTk(); } catch (e) { }
    /* الشاشة التي أمامه تُعاد رسمها بالحالة الجديدة، لا يُترك حتى يخرج ويرجع */
    try { if (stack.length) stack[stack.length - 1].fn(); } catch (e) { }
  }
  $id('tTashkeel').onclick = function () { tkToggle(this); };
  function applyFs(v) {
    v = Math.min(32, Math.max(15, v));
    document.documentElement.style.setProperty('--fs', v + 'px');
    localStorage.setItem('fs', v);
    $id('fsLabel').textContent = ar(v) + ' بكسل';
  }
  $id('fPlus').onclick = function () { applyFs(parseFloat(localStorage.getItem('fs') || '20') + 1); };
  $id('fMinus').onclick = function () { applyFs(parseFloat(localStorage.getItem('fs') || '20') - 1); };
}

document.getElementById('setBtn').onclick = function () { push(settingsView, 'الإعدادات'); };
/* الوضع الليلي/النهاري معاه في كل الشاشات، مش جوه الإعدادات بس */
window.paintModeBtn = function () {
  var b = document.getElementById('modeBtn');
  if (b) b.textContent = (currentMode() === 'night') ? '☀' : '☾';
};
(function bindModeBtn() {
  var b = document.getElementById('modeBtn');
  if (!b) return;
  b.onclick = function () {
    localStorage.setItem('mode', currentMode() === 'night' ? 'day' : 'night');
    applyMode();
    paintModeBtn();
  };
  paintModeBtn();
})();

document.getElementById('savedBtn').onclick = function () { push(savedView, 'المحفوظات'); };
document.getElementById('srcBtn').onclick = function () { push(sourcesView, 'المصادر'); };

/* الجدول المحفوظ ينتهي بعد أربعة عشر يومًا، وعندها كان الإشعار يعود إلى أول صف
   فيتكرر حديث واحد. يُعاد بناء الجدول في كل تشغيل من نفس المختار اليومي. */
function reminderRefresh() {
  if (!reminderOn()) return;
  if (!(window.Android && window.Android.setReminder)) return;
  pushReminderToShell();
}
/* boot */
applyTheme();
/* في الوضع التلقائي: تغيير نظام الهاتف يغيّر التطبيق فورًا بلا إعادة تشغيل */
try {
  if (window.matchMedia) {
    var __mq = matchMedia('(prefers-color-scheme: dark)');
    var __onSys = function () { if (modePref() === 'auto') applyMode(); };
    if (__mq.addEventListener) __mq.addEventListener('change', __onSys);
    else if (__mq.addListener) __mq.addListener(__onSys);
  }
} catch (e) { }
applyBold();
applyFont();
document.documentElement.style.setProperty('--fs', (localStorage.getItem('fs') || '20') + 'px');
push(sectionsView);
if (window.__dlQ && window.__dlQ.length) window.__dlDrain();
/* أول ما التطبيق يقوم: نشوف لو فيه نسخة جديدة، من غير ما نستنى ضغطة */
afterPaint(function () { try { updAutoCheck('open', false); } catch (e) { } });
afterPaint(function () { try { updPaintBadge(); } catch (e) { } });
afterPaint(function () { try { updSelfNotice(); } catch (e) { } });
/* everything below is not needed for the first screen: it loads after the shelf is on
   screen, one file at a time, so the first frame is never held up by it */
function afterPaint(fn) {
  if (window.requestIdleCallback) requestIdleCallback(function () { setTimeout(fn, 1); }, { timeout: 800 });
  else setTimeout(fn, 60);
}
function bootRest() {
  /* the hadith metadata first: every section needs it, the home list does not */
  ensureMeta().then(function () {
    try { reminderRefresh(); } catch (e) { }
    try { if (window.Android && window.Android.setPrayerSchedule && window.PRAY) ptPush(); } catch (e) { }
    /* القاموس والتشكيل مش محتاجينهم في الشاشة الأولى: بيجوا بعد الرسم بدل ما يعطّلوه */
    var rest = ['data/gloss_sunna.js', 'data/tashkeel-seerah-labels.js', 'data/tashkeel-seerah-meta.js',
                'data/daily.js', 'data/daily_teaser.js', 'data/seerah_events.js',
                'data/fiqh_index.js', 'data/adhkar_halves.js', 'data/qspans.js', 'data/qspans_auto.js', 'data/ayah_text.js', 'data/qconv.js', 'data/surah_names.js', 'data/xl_ids.js'];
    (function next() {
      var f = rest.shift();
      if (!f) {
        /* بعد ما مرجع القرآن وأسماؤه بقوا موجودين: ننعّم الأذكار لو كانت اتحمّلت قبلهم */
        try { if (window.ADHKAR) { delete window.ADHKAR.__pol; adhPolish(); } } catch (e) { }
        return;
      }
      loadJS(f).then(next, next);
    })();
  });
}
/* ملفات الإقلاع بتستنى أول لمسة منه (أو ٢.٥ ثانية لو ما لمسش)،
   فالشبكة تفضل فاضية للخط والشاشة الأولى بدل ما تتنافس معاها */
var __bootStarted = false;
function startBootRest() { if (__bootStarted) return; __bootStarted = true; bootRest(); }
['pointerdown', 'keydown', 'touchstart', 'wheel'].forEach(function (ev) {
  window.addEventListener(ev, startBootRest, { once: true, passive: true });
});
setTimeout(startBootRest, 2500);
/* the search index is the only heavy thing left; warm it on intent or when idle,
   so the first keystroke is not the moment it starts */
var IDLE_WARM = false;
function warmIndex() {
  if (IDLE_WARM) return;
  IDLE_WARM = true;
  /* الفهرس بقى أجزاء: بنحمّل دليل الأجزاء الصغير بس (أقل من كيلو)،
     بدل ما نطلب الملف القديم ٤٫٦ ميجا اللي مش موجود أصلًا */
  try { loadJS('data/idx/manifest.js').then(function () {
    var L = window.IDXKEYS || [];
    if (L.length && !IDXK) { IDXK = {}; for (var i = 0; i < L.length; i++) IDXK[L[i]] = 1; }
  }).catch(function () { }); } catch (e) { }
}
document.addEventListener('focusin', function (e) {
  if (e.target && e.target.id === 'q') warmIndex();
}, true);
/* no automatic warm-up: parsing the index is a visible pause, so it happens only
   when the user actually goes to search (focus) and the screen says it is loading */

/* ===== خانة الوقت: منتقي النظام زي ما هو، والنص اللي بيتشاف عربي بأرقام عربية =====
   منتقي الوقت في كروم بيعرض أرقام لاتينية مهما كانت لغة الصفحة (متأكَّد: مع لغة عربية
   بيدّي «08:15 ص»)، فبنحطّ نص عربي فوق الخانة والخانة نفسها شفافة وبتفتح منتقي النظام زي ما هي. */
function arTimePaint(el) {
  var w = el.parentNode;
  if (!w || !w.querySelector) return;
  var v = w.querySelector('.artime-v');
  if (!v) return;
  var s = String(el.value || '').split(':');
  if (s.length < 2 || s[0] === '') { v.textContent = ''; return; }
  var h = parseInt(s[0], 10);
  if (isNaN(h)) { v.textContent = ''; return; }
  var p = h < 12 ? 'ص' : 'م', h12 = h % 12;
  if (h12 === 0) h12 = 12;
  v.textContent = ar(h12) + ':' + ar(s[1]) + ' ' + p;
}
function arTimeWrap(root) {
  var els = (root || document).querySelectorAll('input[type=time]');
  for (var i = 0; i < els.length; i++) {
    var el = els[i];
    if (el.classList.contains('artime-in')) { arTimePaint(el); continue; }
    var w = document.createElement('span'); w.className = 'artime';
    el.parentNode.insertBefore(w, el);
    w.appendChild(el);
    var v = document.createElement('span'); v.className = 'artime-v';
    w.appendChild(v);
    el.classList.add('artime-in');
    (function (e) {
      e.addEventListener('input', function () { arTimePaint(e); });
      e.addEventListener('change', function () { arTimePaint(e); });
    })(el);
    arTimePaint(el);
  }
}
(function arTimeWatch() {
  if (!document.body) return;
  arTimeWrap(document);
  var mo = new MutationObserver(function () {
    if (!document.querySelector('input[type=time]:not(.artime-in)')) return;
    arTimeWrap(document);
  });
  mo.observe(document.body, { childList: true, subtree: true });
})();

/* ================= تشخيص الإشعارات ================= */
/* بدل التخمين: الشاشة بتقرا من الجهاز نفسه حالة التنبيهات والقناة وآخر تنبيه اشتغل،
   وفيها زرار يسجّل تنبيه حقيقي بعد دقيقة عبر نفس مسار التنبيه اليومي. */
function notifDiagHTML() {
  return '<div class="row set"><div><div class="sett">تشخيص الإشعارات</div>' +
    '<div class="setsub">بيقرا الحالة من الجهاز: مواعيد التنبيه، وآخر مرة تنبيه اشتغل فعلًا.</div>' +
    '<div class="fontchips" style="margin-top:8px">' +
      '<button class="fontchip" id="ndRefresh">اقرأ الحالة</button>' +
      '<button class="fontchip" id="ndTest">جرّب إشعار بعد دقيقة</button>' +
      '<button class="fontchip" id="ndBatt">خلّي النظام ما يقفلش التنبيهات</button>' +
      '<button class="fontchip" id="ndDnd">خلّي الإشعارات تتخطى الصامت</button></div>' +
    '<div class="note" id="ndNote"></div></div></div>';
}
function notifDiagWire() {
  var b = document.getElementById('ndRefresh');
  if (!b) return;
  var t = document.getElementById('ndTest'), n = document.getElementById('ndNote');
  var hhmm = function (ms) {
    if (!ms) return '—';
    var d = new Date(ms);
    return ar(d.getHours()) + ':' + ar(('0' + d.getMinutes()).slice(-2));
  };
  var read = function () {
    var d = null;
    try { if (window.Android && window.Android.notifDiag) d = JSON.parse(window.Android.notifDiag() || '{}'); } catch (e) { d = null; }
    if (!d || !d.sdk) { if (n) n.textContent = 'التشخيص ده بيشتغل جوه التطبيق بس.'; return; }
    var slots = [];
    try { slots = JSON.parse(d.slots || '[]'); } catch (e) { slots = []; }
    var lines = [];
    lines.push('التنبيهات: ' + (d.enabled ? 'مفعّلة' : 'مقفولة'));
    lines.push('المواعيد: ' + (slots.length ? slots.map(function (x) { return ar(x.h) + ':' + ar(('0' + x.m).slice(-2)); }).join(' · ') : '—'));
    lines.push('المواعيد المسجلة: ' + ar(d.alarms || 0) + ' منبّه');
    lines.push('أقرب موعد: ' + hhmm(d.nextAt));
    lines.push('آخر موعد اتسجل: ' + hhmm(d.at0));
    lines.push('آخر تنبيه اشتغل فعلًا: ' + (d.lastFire ? hhmm(d.lastFire) + ' (موعد ' + ar(d.lastSlot) + ')' : 'ولا مرة'));
    lines.push('الإشعارات مسموحة: ' + (d.notifOn ? 'أيوه' : 'لأ'));
    lines.push('قناة الإشعار: ' + (d.channel ? 'موجودة' : 'مش موجودة') + (d.importance >= 0 ? ' · أهميتها ' + ar(d.importance) : ''));
    lines.push('المنبّه المضبوط: ' + (d.exact ? 'متاح' : 'مرفوض'));
    lines.push('نسخة التطبيق: ' + ar(appInstalledCode() || 0) + ' · نسخة السيرفر: ' + ar(appSiteCode() || 0) +
      (appNewer() ? ' — فيه أحدث' : ' — محدّث'));
    lines.push('وضع الصوت: ' + ({0:'صامت',1:'اهتزاز',2:'عادي'}[d.ringer] || 'مش معروف'));
    lines.push('عدم الإزعاج: ' + ({1:'مقفول',2:'الأولوية فقط',3:'بدون مقاطعة',4:'المنبهات فقط'}[d.dnd] || 'مقفول'));
    lines.push('صلاحية تخطّي الصامت: ' + (d.policy ? 'ممنوحة' : 'مش ممنوحة'));
    lines.push('أندرويد: ' + ar(d.sdk));
    var bat = null;
    try { if (window.Android && window.Android.batteryInfo) bat = JSON.parse(window.Android.batteryInfo() || '{}'); } catch (e) { bat = null; }
    if (bat && bat.sdk) lines.push('مستثنى من توفير البطارية: ' + (bat.ignoring ? 'أيوه' : 'لأ — ده بيسقّط التنبيهات'));
    if (n) n.innerHTML = lines.map(esc).join('<br>');
  };
  b.onclick = read;
  var dd = document.getElementById('ndDnd');
  if (dd) dd.onclick = function () {
    try { if (window.Android && window.Android.askDnd) window.Android.askDnd(); } catch (e) { }
    if (n) n.textContent = 'فعّل «المكتبة الشاملة» في قايمة صلاحية عدم الإزعاج، وبعدها ارجع واقرأ الحالة تاني.';
  };
  var bt = document.getElementById('ndBatt');
  if (bt) bt.onclick = function () {
    try { if (window.Android && window.Android.askBattery) window.Android.askBattery(); } catch (e) { }
    if (n) n.textContent = 'اختار «سماح» في الشاشة اللي هتفتح، وبعدها ارجع واقرأ الحالة تاني.';
  };
  if (t) t.onclick = function () {
    try { if (window.Android && window.Android.testAlarmIn) window.Android.testAlarmIn(60); } catch (e) { }
    if (n) n.textContent = 'اتسجل تنبيه حقيقي بعد دقيقة، بنفس مسار التنبيه اليومي. اقفل الشاشة وسيبه.';
  };
  read();
}

/* ================= مستوى صوت الإشعار والوضع الصامت ================= */
/* القناة في أندرويد مالهاش مستوى صوت، والوضع الصامت بيسكت مسار الإشعارات.
   فالصوت بقى بيتشغّل من التطبيق نفسه: المستوى هنا، والمسار إشعارات أو منبّه. */
function soundTune() {
  var st = null;
  try {
    if (window.Android && window.Android.toneSettings) st = JSON.parse(window.Android.toneSettings() || '{}');
  } catch (e) { st = null; }
  if (!st || typeof st.vol !== 'number') st = { vol: 70, loud: false, uri: '' };
  return st;
}
function soundTuneHTML() {
  var st = soundTune();
  var app = !!(window.Android && window.Android.setToneSettings);
  return '<div class="row set"><div><div class="sett">مستوى صوت الإشعار</div>' +
    '<div class="setsub">اضبط معاينة النغمة هنا. مستوى الإشعار الفعلي من مستوى صوت الهاتف؛ الصفر هنا يكتم التنبيه.</div>' +
    '<div class="volrow"><input id="volRange" class="volrange" type="range" min="0" max="100" step="5" value="' +
      st.vol + '" aria-label="مستوى صوت الإشعار">' +
    '<span class="volval" id="volVal">' + ar(st.vol) + '٪</span></div>' +
    '<div class="fontchips" style="margin-top:8px"><button class="fontchip" id="volTry">جرّب الصوت</button></div>' +
    '</div></div>' +
    '<div class="row set"><div class="setrow"><div><div class="sett">الصوت في الوضع الصامت</div>' +
    '<div class="setsub">لو شغّال، التنبيه بيصوّت والموبايل على صامت أو اهتزاز. لو مقفول، بيسكت زي أي إشعار.</div>' +
    '</div><button id="loudSw" class="switch' + (st.loud ? ' on' : '') + '" role="switch" aria-checked="' +
    (st.loud ? 'true' : 'false') + '"><span></span></button></div></div>' +
    '<div class="note" id="soundNote">' +
    (app
      ? '«جرّب الصوت» لسماع النغمة. في الوضع الصامت القناة تستخدم مسار المنبّه لو مفعّل؛ عدم الإزعاج يفضل خاضع لإعدادات الهاتف.'
      : 'مستوى الصوت والوضع الصامت بيشتغلوا جوه التطبيق بس.') +
    '</div>';
}
function bindSoundTune() {
  var r = document.getElementById('volRange');
  if (!r) return;
  var lab = document.getElementById('volVal');
  var swi = document.getElementById('loudSw');
  var tryBtn = document.getElementById('volTry');
  function val() { var v = parseInt(r.value, 10); return isNaN(v) ? 0 : v; }
  function isLoud() { return !!(swi && swi.classList.contains('on')); }
  function paint() { if (lab) lab.textContent = ar(val()) + '٪'; }
  function save() {
    try {
      if (window.Android && window.Android.setToneSettings) window.Android.setToneSettings(val(), isLoud());
    } catch (e) { }
  }
  r.oninput = paint;
  r.onchange = function () { paint(); save(); };
  if (swi) swi.onclick = function () {
    var on = !swi.classList.contains('on');
    swi.classList.toggle('on', on);
    swi.setAttribute('aria-checked', on ? 'true' : 'false');
    save();
  };
  if (tryBtn) tryBtn.onclick = function () {
    var st = soundTune();
    try {
      if (window.Android && window.Android.previewToneVol) window.Android.previewToneVol(st.uri || '', val(), isLoud());
    } catch (e) { }
  };
  paint();
}

/* ================= نغمات الإشعارات القصيرة ================= */
/* من نغمات الجهاز نفسه: مفيش تحميل، ومفيش ترخيص، ومفيش صلاحية تخزين.
   صوت القناة بيتثبّت وقت إنشائها في أندرويد 8، فكل صوت بياخد قناة بهوية فيها بصمة،
   والقديمة بتتمسح. ولو جهاز رفض الصوت بيظهر سطر واحد يوصّله لإعدادات النظام. */
function toneName(key) { return key === 'pre' ? 'نغمة التنبيه قبل الصلاة' : 'نغمة التذكير اليومي'; }
/* فتح الإعدادات ما يستناش نداءً أصليًا: صفوف النغمة بتترسم من آخر حالة محفوظة،
   والتحديث بيحصل بعد الرسم. (النداء الأصلي بيسأل MediaStore عن النغمة، وده بطيء.) */
function toneInfoCached(key) {
  try {
    var c = JSON.parse(localStorage.getItem('tone_cache') || '{}');
    return c[key] || null;
  } catch (e) { return null; }
}
function toneInfoCacheSet(key, st) {
  try {
    var c = JSON.parse(localStorage.getItem('tone_cache') || '{}');
    c[key] = st;
    localStorage.setItem('tone_cache', JSON.stringify(c));
  } catch (e) { }
}
function toneInfo(key) {
  try {
    if (window.Android && window.Android.toneInfo) return JSON.parse(window.Android.toneInfo(key) || '{}');
  } catch (e) { }
  return null;
}
function toneRowHTML(key) {
  var st = toneInfoCached(key);
  var sub;
  if (!(window.Android && window.Android.listTones)) sub = 'يشتغل جوه التطبيق بس';
  else if (st && st.custom) sub = 'نغمة من جهازك: ' + (st.title || 'بدون اسم');
  else sub = 'نغمة الجهاز الافتراضية';
  return '<div class="row lv" data-tonekey="' + key + '"><div class="lvmain"><span class="lvt">' + toneName(key) +
    '</span><span class="lvs" data-tonesub="' + key + '">' + esc(sub) + '</span></div><span class="chev">‹</span></div>';
}
/* بعد الرسم: نقرا الحالة الحقيقية ونحدّث السطر لو اتغيّر — من غير ما نوقف الشاشة */
function toneRowsRefresh() {
  if (!(window.Android && window.Android.toneInfo)) return;
  ['daily', 'adhkar'].forEach(function (key) {
    setTimeout(function () {
      var st = null;
      try { st = JSON.parse(window.Android.toneInfo(key) || '{}'); } catch (e) { st = null; }
      if (!st) return;
      toneInfoCacheSet(key, st);
      var el = document.querySelector('[data-tonesub="' + key + '"]');
      if (!el) return;
      var sub = st.custom ? ('نغمة من جهازك: ' + (st.title || 'بدون اسم')) : 'نغمة الجهاز الافتراضية';
      if (el.textContent !== sub) el.textContent = sub;
    }, 0);
  });
}
function bindToneRows() {
  Array.prototype.forEach.call(view.querySelectorAll('[data-tonekey]'), function (el) {
    el.onclick = function () { push(function () { toneView(el.getAttribute('data-tonekey')); }, toneName(el.getAttribute('data-tonekey'))); };
  });
}
function toneView(key) {
  setTitle(toneName(key)); setBack(true);
  if (!(window.Android && window.Android.listTones)) {
    view.innerHTML = '<div class="rows"><div class="note">تغيير النغمة يشتغل جوه التطبيق بس.</div></div>';
    return;
  }
  var st = toneInfo(key) || {};
  var list = [];
  try { list = JSON.parse(window.Android.listTones() || '[]'); } catch (e) { list = []; }
  var html = '';
  if (!list.length) {
    html += '<div class="note">جهازك ما رجّعش أي نغمة. تختار من إعدادات النظام.</div>';
  } else {
    html += '<div class="rows">';
    html += row('data-toneuri="" data-tonetitle=""', 'نغمة الجهاز الافتراضية', 'بلا اختيار', (!st.custom) ? '✓' : null, 'lvbook');
    list.forEach(function (o) {
      html += row('data-toneuri="' + esc(o.u || '') + '" data-tonetitle="' + esc(o.t || '') + '"', esc(o.t || ''), '', (st.uri && st.uri === o.u) ? '✓' : null, 'lvbook');
    });
    html += '</div>';
  }
  html += '<div class="rows"><div class="row lv" data-tonesys="1"><div class="lvmain"><span class="lvt">فتح إعدادات النظام</span>' +
    '<span class="lvs">تختار النغمة من قايمة الجهاز نفسها</span></div><span class="chev">‹</span></div></div>' +
    '<div class="note" id="toneNote">دوس على أي نغمة تسمعها وتتختار.</div>';
  view.innerHTML = html;
  var note = function () { return document.getElementById('toneNote'); };
  Array.prototype.forEach.call(view.querySelectorAll('[data-toneuri]'), function (el) {
    el.onclick = function () {
      var u = el.getAttribute('data-toneuri') || '';
      var t = el.getAttribute('data-tonetitle') || '';
      var res = {};
      try { res = JSON.parse((u ? window.Android.setTone(key, u, t) : window.Android.clearTone(key)) || '{}'); } catch (e) { res = {}; }
      if (u && window.Android.previewTone) { try { window.Android.previewTone(u); } catch (e) { } }
      toneView(key);
      var n = note();
      if (!n) return;
      if (!u) n.textContent = 'رجعت لنغمة الجهاز الافتراضية.';
      else if (res && res.ok === false) n.textContent = 'الجهاز رفض النغمة دي. اختار نغمة تانية، أو غيّرها من إعدادات النظام من تحت.';
      else n.textContent = 'اتظبطت: ' + t + '.';
    };
  });
  Array.prototype.forEach.call(view.querySelectorAll('[data-tonesys]'), function (el) {
    el.onclick = function () { if (window.Android.openChannelSettings) window.Android.openChannelSettings(key); };
  });
}

/* بيانات السنة في أول الإقلاع بدل ما أول ضغطة تستناها */
try { setTimeout(function () { try { ensureMeta(); } catch (e) { } }, 500); } catch (e) { }
