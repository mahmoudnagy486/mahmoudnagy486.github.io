/* شفاء — طبقة الفهرس (بحث بس، مش صفحات).
   بتشتغل مع search.js القديم من غير أي تعديل عليه.
   بتحتاج قبلها: drugindex.js + disindex.js (لو مش موجودين بتحمّلهم لوحدها). */
(function () {
  var D = window.SHAFA_DIX, X = window.SHAFA_DISIX;
  var CATN = window.SHAFA_IX_CATS || {};

  /* --- تطبيع سريع (جدول حروف، مش سلاسل regex) --- */
  var TBL = (function () {
    var t = new Array(0x10000);
    function set(from, to, n) { for (var i = 0; i < n; i++) t[from + i] = to; }
    set(0x64B, '', 8); t[0x670] = ''; t[0x640] = '';
    t[0x622] = 'ا'; t[0x623] = 'ا'; t[0x625] = 'ا'; t[0x649] = 'ي'; t[0x629] = 'ه';
    t[0x624] = 'و'; t[0x626] = 'ي'; t[0x67E] = 'ب'; t[0x6A4] = 'ف'; t[0x686] = 'ج'; t[0x6AF] = 'ك';
    t[0x6CC] = 'ي'; t[0x671] = 'ا';
    return t;
  })();
  function isOk(c) {
    return (c >= 0x621 && c <= 0x64A) || (c >= 97 && c <= 122) || (c >= 48 && c <= 57) || (c >= 65 && c <= 90);
  }
  function norm(s) {
    s = String(s).toLowerCase();
    var out = '', sp = true;
    for (var i = 0; i < s.length; i++) {
      var c = s.charCodeAt(i), r = TBL[c];
      if (r !== undefined) c = r ? r.charCodeAt(0) : -1;
      if (c < 0 || !isOk(c)) { if (!sp) { out += ' '; sp = true; } continue; }
      out += String.fromCharCode(c); sp = false;
    }
    return sp ? out.slice(0, -1) : out;
  }
  function skel(s) {
    s = s.replace(/[اويى]/g, '').replace(/(.)\1+/g, '$1');
    return ' ' + s + ' ';
  }
  var STOP = { 'فيه': 1, 'فيها': 1, 'عندي': 1, 'عندى': 1, 'حاسس': 1, 'حاسه': 1, 'من': 1, 'في': 1, 'على': 1, 'انا': 1, 'حاجه': 1, 'حاجة': 1, 'و': 1, 'او': 1, 'مع': 1, 'كمان': 1, 'شويه': 1, 'شوية': 1, 'جدا': 1, 'يا': 1, 'بقى': 1, 'بقي': 1, 'لسه': 1, 'دلوقتي': 1, 'مش': 1, 'ولا': 1, 'كل': 1, 'عايز': 1, 'محتاج': 1, 'دوا': 1, 'دواء': 1, 'عشب': 1, 'عشان': 1, 'هو': 1, 'هي': 1, 'عند': 1, 'ليه': 1 };
  function toks(q) {
    var out = [], t = norm(q).split(' '), seen = {};
    for (var i = 0; i < t.length; i++) {
      var w = t[i];
      if (!w || STOP[w]) continue;
      if (w.length < 2) continue;
      if (w.length > 3 && w.indexOf('ال') === 0) w = w.slice(2);
      if (w && !STOP[w] && !seen[w]) { seen[w] = 1; out.push(w); }
    }
    return out;
  }
  /* بدائل إملائية للمصري: بنادول/بانادول، اسبرين/أسبرين (بعد التطبيع)، الخ */
  function variants(t) {
    var v = [t];
    if (t.length > 2 && 'اوي'.indexOf(t[0]) < 0 && t[1] !== 'ا') v.push(t[0] + 'ا' + t.slice(1));
    if (t.length > 2 && t[0] === 'ا') v.push(t.slice(1));
    return v;
  }

  var dflat = null, dskel = null, dline = null, dmeta = null;
  var xflat = null, xskel = null, xline = null, xmeta = null;
  var WRITTEN = null, WDIS = null;
  function writtenDis() {
    if (WDIS) return WDIS;
    WDIS = {};
    var arr = window.SHAFA_DISEASES || [];
    for (var i = 0; i < arr.length; i++) { if (arr[i].name) WDIS[norm(arr[i].name)] = arr[i].id; }
    return WDIS;
  }

  function writtenNames() {
    if (WRITTEN) return WRITTEN;
    WRITTEN = {};
    var arr = window.SHAFA_DRUGS || [];
    for (var i = 0; i < arr.length; i++) { if (arr[i].name) WRITTEN[norm(arr[i].name)] = 1; }
    return WRITTEN;
  }

  function buildDrugs() {
    if (dflat || !D) return;
    dline = D.rows.split('\n');
    var n = dline.length;
    dflat = new Array(n); dskel = new Array(n); dmeta = new Array(n);
    for (var i = 0; i < n; i++) {
      var p = dline[i].split('\t');
      var sci = D.sci[+p[3]] || '', cls = D.cls[+p[4]] || '', mk = D.mk[+p[6]] || '';
      var nar = norm(p[0]);
      dmeta[i] = { ar: p[0], ar2: p[1], en: p[2], sci: sci, cls: cls, route: p[5], mk: mk, nar: nar };
      dflat[i] = nar + ' ' + norm(p[1]) + ' ' + norm(p[2]) + ' ' + norm(sci) + ' ' + cls + ' ' + mk;
      dskel[i] = skel(nar);
    }
  }
  function buildDis() {
    if (xflat || !X) return;
    xline = X.rows.split('\n');
    var n = xline.length;
    xflat = new Array(n); xskel = new Array(n); xmeta = new Array(n);
    for (var i = 0; i < n; i++) {
      var p = xline[i].split('\t'), nn = norm(p[0]);
      xmeta[i] = { name: p[0], cat: p[1], path: p[2], nn: nn };
      xflat[i] = nn; xskel[i] = skel(nn);
    }
  }

  var ING = window.SHAFA_INGMAP || {}, INGTOK = Object.keys(ING);
  function ingDrug(sci) {
    if (!sci) return null;
    var up = ' ' + sci.toUpperCase().replace(/[^A-Z0-9]+/g, ' ') + ' ';
    for (var i = 0; i < INGTOK.length; i++) if (up.indexOf(' ' + INGTOK[i] + ' ') > -1) return ING[INGTOK[i]];
    return null;
  }

  function scanDrugs(qt, lim) {
    buildDrugs();
    if (!dflat || !qt.length) return [];
    var out = [], W = writtenNames(), exact = 0, i, k, sc;
    var vars = [], qsk = [];
    for (i = 0; i < qt.length; i++) {
      var vv0 = variants(qt[i]); vars.push(vv0);
      var sk0 = [];
      for (var y = 0; y < vv0.length; y++) { var s3 = skel(vv0[y]).slice(1, -1); if (s3.length > 2) sk0.push(s3); }
      qsk.push(sk0);
    }
    for (i = 0; i < dflat.length; i++) {
      var h = dflat[i], ok = true;
      for (k = 0; k < vars.length; k++) {
        var vv = vars[k], hit = false;
        for (var z = 0; z < vv.length; z++) if (h.indexOf(vv[z]) > -1) { hit = true; break; }
        if (!hit) { ok = false; break; }
      }
      var m = dmeta[i], ar = m.nar;
      if (ok) {
        if (W[ar]) continue;
        exact++;
        sc = 10;
        if (ar === qt.join(' ')) sc += 40; else if (ar.indexOf(qt[0]) === 0) sc += 14; else if (h.indexOf(qt[0]) === 0) sc += 6;
      } else {
        if (exact >= lim) continue;
        var sk = dskel[i], ok2 = true;
        for (k = 0; k < qsk.length; k++) {
          var cand = qsk[k], h2 = false;
          for (var z2 = 0; z2 < cand.length; z2++) if (sk.indexOf(' ' + cand[z2]) > -1) { h2 = true; break; }
          if (!h2) { ok2 = false; break; }
        }
        if (!ok2) continue;
        sc = 3;
      }
      out.push([sc, i]);
      if (out.length > 400) break;
    }
    out.sort(function (a, b) { return b[0] - a[0]; });
    var res = [], seen = {};
    for (var j = 0; j < out.length && res.length < lim; j++) {
      var mm = dmeta[out[j][1]], wd = ingDrug(mm.sci), dk = mm.nar + '|' + mm.sci;
      if (seen[dk]) continue; seen[dk] = 1;
      res.push({
        ix: 1, name: mm.ar || mm.en, name2: mm.ar2, en: mm.en, ing: mm.sci, cls: mm.cls,
        form: mm.route, maker: mm.mk, src: D.src, srcLabel: D.srcLabel,
        link: wd ? 'drug-' + wd + '.html' : null, inter: wd, noIng: mm.sci ? 0 : 1, score: out[j][0]
      });
    }
    return res;
  }

  function scanDis(qt, lim) {
    buildDis();
    if (!xflat || !qt.length) return [];
    var out = [], exact = 0, i, k;
    var vars = [], qsk = [];
    for (i = 0; i < qt.length; i++) {
      var vv0 = variants(qt[i]); vars.push(vv0);
      var sk0 = [];
      for (var y = 0; y < vv0.length; y++) { var s3 = skel(vv0[y]).slice(1, -1); if (s3.length > 2) sk0.push(s3); }
      qsk.push(sk0);
    }
    for (i = 0; i < xflat.length; i++) {
      var h = xflat[i], ok = true;
      for (k = 0; k < vars.length; k++) {
        var vv = vars[k], hit = false;
        for (var z = 0; z < vv.length; z++) if (h.indexOf(vv[z]) > -1) { hit = true; break; }
        if (!hit) { ok = false; break; }
      }
      var sc = -1, nm = xmeta[i].nn;
      if (ok) {
        sc = 6; exact++;
        if (nm === qt.join(' ')) sc += 30; else if (nm.indexOf(qt[0]) === 0) sc += 12;
      } else {
        if (exact >= lim) continue;
        var sk = xskel[i], ok2 = true;
        for (k = 0; k < qsk.length; k++) {
          var cand = qsk[k], h2 = false;
          for (var z2 = 0; z2 < cand.length; z2++) if (sk.indexOf(' ' + cand[z2]) > -1) { h2 = true; break; }
          if (!h2) { ok2 = false; break; }
        }
        if (!ok2) continue;
        sc = 2;
      }
      out.push([sc, i]);
    }
    out.sort(function (a, b) { return b[0] - a[0]; });
    var res = [], seen = {};
    for (var j = 0; j < out.length && res.length < lim; j++) {
      var m = xmeta[out[j][1]];
      if (seen[m.name]) continue; seen[m.name] = 1;
      var wid = writtenDis()[m.nn] || null;
      res.push({ ix: 1, name: m.name, cat: m.cat, catName: CATN[m.cat] || '', src: X.base + m.path, srcLabel: X.srcLabel,
        link: wid ? 'dis-' + wid + '.html' : null, score: out[j][0] });
    }
    return res;
  }

  var DISAGE = null, DRUGFORM = null;
  function pedsGuard(r) {
    if (!DISAGE) {
      DISAGE = {}; DRUGFORM = {};
      var dd = window.SHAFA_DISEASES || [];
      for (var i = 0; i < dd.length; i++) DISAGE[dd[i].id] = dd[i].age || 'adult';
      var dg = window.SHAFA_DRUGS || [];
      for (var j = 0; j < dg.length; j++) DRUGFORM[dg[j].id] = { f: dg[j].form || 'solid', m: (dg[j].minAgeM || 999) };
    }
    var top = (r.dis && r.dis[0]) ? r.dis[0] : null;
    if (!top) return r;
    var age = DISAGE[top.id];
    if (age !== 'baby' && age !== 'child') return r;
    var out = [];
    for (var k = 0; k < (r.drugs || []).length; k++) {
      var d = r.drugs[k], g = DRUGFORM[d.id];
      if (!g) { out.push(d); continue; }
      var okForm = (g.f === 'liquid' || g.f === 'topical' || g.f === 'inhaler');
      if (age === 'baby' && g.m > 2) okForm = false;
      if (okForm) out.push(d); else r.pedsHidden = (r.pedsHidden || 0) + 1;
    }
    r.drugs = out;
    if (r.pedsHidden) r.pedsNote = 'أدوية الكبار اتشالت من نتايج البحث ده — الصفحة دي عن ' + (age === 'baby' ? 'الرضع' : 'الأطفال') + '.';
    return r;
  }

  var DISBYID = null, DRUGBYNAME = null;
  function refine(r, q) {
    var qn = norm(q);
    if (!DISBYID) { DISBYID = {}; var dd = (window.SHAFA_DIS && window.SHAFA_DIS.length ? window.SHAFA_DIS : (window.SHAFA_DISEASES || [])); for (var i = 0; i < dd.length; i++) DISBYID[dd[i].id] = dd[i]; }
    /* 0) لو الاستعلام مطابق بالحرف لاسم مرض أو كلمة مفتاحية، دخّله في النتيجة */
    if (r.dis) {
      var add = [], seen = {};
      for (var z = 0; z < r.dis.length; z++) seen[r.dis[z].id] = 1;
      for (var id in DISBYID) {
        var e = DISBYID[id], hit = false;
        if (norm(e.name) === qn || norm(e.name) === 'ال' + qn) hit = true;
        if (!hit && e.kw) for (var w2 = 0; w2 < e.kw.length; w2++) { if (norm(e.kw[w2]) === qn) { hit = true; break; } }
        if (hit && !seen[id]) { add.push({ id: e.id, name: e.name, cat: e.cat, score: 0, b: 100 }); seen[id] = 1; }
      }
      if (add.length) r.dis = add.concat(r.dis);
    }
    /* 1) إعادة ترتيب الأمراض: الاسم المطابق للاستعلام يفوز */
    if (r.dis && r.dis.length > 1) {
      for (var a = 0; a < r.dis.length; a++) {
        var nm = norm(r.dis[a].name || '');
        var b = (nm === qn || nm === 'ال' + qn) ? 100 : (nm.indexOf(qn) === 0 ? 50 : (nm.indexOf(qn) > -1 ? 30 : 0));
        var kws = (DISBYID[r.dis[a].id] && DISBYID[r.dis[a].id].kw) || [];
        for (var w = 0; w < kws.length; w++) { if (norm(kws[w]) === qn) { b += 80; break; } }
        r.dis[a].b = b;
      }
      r.dis.sort(function (x, y) { return (y.b + y.score) - (x.b + x.score); });
    }
    /* 1b) الأدوية: الاسم المطابق بالحرف يفوز، ولو مش في النتيجة يتضاف */
    if (r.drugs) {
      if (!DRUGBYNAME) { DRUGBYNAME = {}; var gA = window.SHAFA_DRUGS || []; for (var qA = 0; qA < gA.length; qA++) DRUGBYNAME[(gA[qA].n || gA[qA].name)] = gA[qA]; }
      var seenD = {}, addD = [];
      for (var a2 = 0; a2 < r.drugs.length; a2++) seenD[norm(r.drugs[a2].name)] = 1;
      for (var nmD in DRUGBYNAME) {
        if (norm(nmD) === qn) {
          if (!seenD[qn]) { var g2 = DRUGBYNAME[nmD]; addD.push({ id: g2.id, name: g2.n || g2.name, ing: g2.ing, cls: g2.cls, rx: g2.rx, score: 0, exact: 1 }); }
        }
      }
      /* كلمة الشكل في الاستعلام: الدوا اللي اسمه فيه نفس الشكل يفوز */
      var FORMS = { 'شراب': 1, 'اقراص': 1, 'أقراص': 1, 'قرص': 1, 'كبسولة': 1, 'كبسولات': 1, 'نقط': 1, 'كريم': 1, 'مرهم': 1, 'جل': 1, 'بخاخ': 1, 'لبوس': 1, 'تحاميل': 1 };
      var qtok = qn.split(' ');
      var fTok = null;
      for (var t2 = 0; t2 < qtok.length; t2++) if (FORMS[qtok[t2]]) { fTok = qtok[t2]; break; }
      if (fTok) {
        for (var nm2 in DRUGBYNAME) {
          var nn2 = norm(nm2), all = true;
          for (var t3 = 0; t3 < qtok.length; t3++) { if (qtok[t3].length > 1 && nn2.indexOf(qtok[t3]) < 0) { all = false; break; } }
          if (all && !seenD[nn2]) {
            var g3 = DRUGBYNAME[nm2];
            addD.push({ id: g3.id, name: g3.n || g3.name, ing: g3.ing, cls: g3.cls, rx: g3.rx, score: 5, exact: 1 });
            seenD[nn2] = 1;
          }
        }
      }
      if (fTok) {
        var brandTok = null;
        for (var t7 = 0; t7 < qtok.length; t7++) { if (qtok[t7] !== fTok && qtok[t7].length > 1) { brandTok = qtok[t7]; break; } }
        var withForm = [];
        for (var d8 = 0; d8 < r.drugs.length; d8++) {
          var nd8 = norm(r.drugs[d8].name);
          if (nd8.indexOf(fTok) > -1 && (!brandTok || nd8.indexOf(brandTok) > -1)) withForm.push(r.drugs[d8]);
        }
        if (withForm.length) r.drugs = withForm;
        for (var d9 = 0; d9 < r.drugs.length; d9++) {
          if (norm(r.drugs[d9].name).indexOf(fTok) > -1) { r.directDrug = 1; break; }
        }
      }
      if (addD.length) { r.drugs = addD.concat(r.drugs); r.directDrug = 1; }
      for (var a3 = 0; a3 < r.drugs.length; a3++) {
        if (norm(r.drugs[a3].name) === qn) r.drugs[a3].exact = 1;
      }
      r.drugs.sort(function (x, y) { return (y.exact ? 1 : 0) - (x.exact ? 1 : 0) || (y.score || 0) - (x.score || 0); });
    }
    /* 2) الأدوية: لو الاستعلام عرض مش اسم دوا، اعرض بس أدوية الصفحة اللي فوق */
    var top = r.dis && r.dis[0] ? r.dis[0] : null;
    if (top && r.drugs && r.drugs.length && !r.directDrug) {
      var drugNameHit = false;
      for (var k = 0; k < r.drugs.length; k++) { if (norm(r.drugs[k].name) === qn) { drugNameHit = true; break; } }
      if (!drugNameHit) {
        var want = (DISBYID[top.id] && DISBYID[top.id].dr) || [];
        var keep = [];
        for (var j = 0; j < r.drugs.length; j++) if (want.indexOf(r.drugs[j].name) > -1) keep.push(r.drugs[j]);
        r.offTopicDrugs = r.drugs.length - keep.length;
        if (!keep.length && want.length) {
          /* مفيش تطابق: اعرض أدوية الصفحة نفسها بدل أدوية مالها علاقة */
          if (!DRUGBYNAME) { DRUGBYNAME = {}; var g0 = window.SHAFA_DRUGS || []; for (var q0 = 0; q0 < g0.length; q0++) DRUGBYNAME[g0[q0].n || g0[q0].name] = g0[q0]; }
          for (var w1 = 0; w1 < want.length; w1++) {
            var g1 = DRUGBYNAME[want[w1]];
            if (g1) keep.push({ id: g1.id, name: (g1.n || g1.name), ing: g1.ing, cls: g1.cls, rx: g1.rx, score: 0, fromPage: 1 });
          }
        }
        r.drugs = keep;   /* الصفحة اللي فوق هي اللي بتحدد الأدوية — مش الكلمات المفتاحية */
      }
    }
    return r;
  }

  var base = window.shafaMatch;
  window.shafaMatch = function (q) {
    var r = base ? base(q) : { flag: null, dis: [], drugs: [], herbs: [] };
    r = refine(r, q);
    r = pedsGuard(r);
    var qt = toks(q);
    if (!qt.length) return r;
    try { r.drugsIx = scanDrugs(qt, 8); r.disIx = scanDis(qt, 5); }
    catch (e) { r.drugsIx = []; r.disIx = []; }
    return r;
  };

  /* كل أدوية الفهرس اللي فيها نفس المادة الفعالة — للاتجاه التاني */
  window.shafaIxByIngredient = function (sci, lim) {
    buildDrugs();
    if (!dflat || !sci) return [];
    var key = sci.toUpperCase(), res = [];
    for (var i = 0; i < dmeta.length && res.length < (lim || 40); i++) {
      var m = dmeta[i];
      if (m.sci && m.sci.toUpperCase().indexOf(key) > -1) {
        res.push({ ix: 1, name: m.ar || m.en, en: m.en, ing: m.sci, cls: m.cls, form: m.route, maker: m.mk, noIng: m.sci ? 0 : 1, src: D.src, srcLabel: D.srcLabel });
      }
    }
    return res;
  };
  window.shafaWarm = function () { buildDrugs(); buildDis(); };
  window.SHAFA_IX_CATS = CATN;
})();
