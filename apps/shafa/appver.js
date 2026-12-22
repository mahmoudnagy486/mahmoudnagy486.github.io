window.SHAFA_APP_VERSION="0.4.71";
window.SHAFA_CONTENT_VERSION="0.4.19.86";
/* شفاء — سهم الرجوع بيرجع لفوق بس، ومستحيل يلف.
   القسم بيرجع للرئيسية دايمًا. صفحة المرض بترجع لقسمها. صفحة الدوا أو العشبة
   بترجع للمرض اللي جيت منه لو جيت من صفحة مرض، وإلا لليستتها. مفيش صفحة
   تفاصيل بترجع لصفحة تفاصيل تانية، فمفيش طريق يرجعك لنفس المكان. */
(function () {
  var me = location.pathname.split('/').pop() || 'index.html';
  if (!/^(drug|herb)-/.test(me)) return;
  function fromDisease() {
    try {
      var r = document.referrer;
      if (!r) return null;
      var u = new URL(r, location.href);
      if (u.origin !== location.origin) return null;
      var f = u.pathname.split('/').pop() || '';
      return /^dis-[A-Za-z0-9-]+\.html$/i.test(f) ? f : null;
    } catch (e) { return null; }
  }
  function fix() {
    var t = fromDisease();
    if (!t) return;
    var a = document.querySelector('.dhdr a.iconbtn');
    if (!a) return;
    a.setAttribute('href', t);
    a.setAttribute('data-back', t);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', fix);
  else fix();
})();
/* شفاء — كلمة الشكل بتختار الشكل الصح وما تجيبش حاجات تانية معاها.
   «زيثروماكس شراب» كان بيرجّع الزيثروماكس وبعده شرابين ملهمش علاقة، لأن كلمة
   «شراب» لوحدها كانت بتطابق أي شراب. هنا: لو الاستعلام فيه اسم دوا + كلمة شكل،
   والنتايج فيها اللي بشكلها، بنسيب اللي بشكلها بس. الاستعلام اللي فيه شكل لوحده
   («شراب») مابنلمسوش. */
(function () {
  var FORMS = ['شراب', 'اقراص', 'قرص', 'كبسول', 'جيل', 'كريم', 'مرهم', 'لبوس',
               'قطره', 'قطر', 'حقن', 'امبول', 'فوار', 'بخاخ', 'سبراي', 'نقط', 'شامبو', 'غسول'];

  function norm(s) {
    return String(s).toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .replace(/[^\u0621-\u064Aa-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }

  function formIn(s) {
    var n = norm(s);
    for (var i = 0; i < FORMS.length; i++) {
      if (n.indexOf(FORMS[i]) > -1) return FORMS[i];
    }
    return null;
  }

  function textOf(d) {
    return [d.name, d.n, d.syn, d.ing, (d.kw || []).join(' ')].join(' ');
  }

  function byId(id) {
    var a = window.SHAFA_DRUGS || [];
    for (var i = 0; i < a.length; i++) if (a[i].id === id) return a[i];
    return null;
  }

  function patch() {
    if (window.__shafaFormPatched) return;
    if (typeof window.shafaMatch !== 'function' || !window.SHAFA_DRUGS) return;
    window.__shafaFormPatched = true;
    var base = window.shafaMatch;
    window.shafaMatch = function (q) {
      var r = base.apply(this, arguments);
      try {
        var f = formIn(q);
        if (!f || !r || !r.drugs || r.drugs.length < 2) return r;
        var rest = norm(q).split(' ').filter(function (t) { return t && t.indexOf(f) === -1; });
        if (!rest.length) return r;                     // شكل لوحده: سيب النتايج زي ما هي
        /* اللي مطابق لاسم الدوا يفضل، واللي جاي من كلمة الشكل لوحدها يتشال.
           مش العكس — الدوا الصح ساعات مكتوب فيه شكله وساعات لأ
           (بنادول 500 مش مكتوب فيه «اقراص»، وزيثروماكس مش مكتوب فيه «شراب»). */
        function named(d) {
          var it = byId(d.id);
          if (!it) return false;
          var txt = norm(textOf(it));
          for (var i = 0; i < rest.length; i++) {
            if (txt.indexOf(rest[i]) > -1) return true;
          }
          return false;
        }
        var keep = r.drugs.filter(named);
        if (keep.length) r.drugs = keep;
      } catch (e) { }
      return r;
    };
  }

  document.addEventListener('DOMContentLoaded', patch);
  window.addEventListener('load', patch);
  setTimeout(patch, 0);
})();

/* شفاء — الأرقام العربية في النص المرسوم بس.
   الصفحات الثابتة متحوّلة في الملفات، والنصوص اللي بترسمها الجافاسكريبت (نتايج
   البحث، شرايط الدوا، فاحص التفاعلات، أدويتي) كانت لسه بتطلع أرقام لاتينية.
   هنا بنحوّل أي نص بيتحط في الصفحة، وبنسيب: اللينكات، أرقام الإصدار (DDInter 2.0،
   v3.0)، والـattributes، والـscript/style/code/pre/a. الفاصلة العشرية ٫. */
(function () {
  var MAP = '\u0660\u0661\u0662\u0663\u0664\u0665\u0666\u0667\u0668\u0669';
  var DEC = '\u066B';
  var SKIP = { A: 1, SCRIPT: 1, STYLE: 1, CODE: 1, PRE: 1, TEXTAREA: 1, INPUT: 1 };
  var URLTOK = /^(?:https?:\/\/|www\.)/i;
  var DOMTOK = /^[a-z0-9][a-z0-9.-]*\.[a-z]{2,}(?:\/|$)/i;

  function convToken(tok, off, whole) {
    if (URLTOK.test(tok) || DOMTOK.test(tok)) return tok;   // لينك: سيبيه زي ما هو
    if (/^v\d/i.test(tok)) return tok;                      // v3.0
    return tok.replace(/[0-9]+(?:[.,][0-9]+)?/g, function (m, o2, w2) {
      var before = w2.slice(Math.max(0, o2 - 16), o2);
      if (/DDInter\s*$/i.test(before) || /\bv$/i.test(before)) return m;  // رقم إصدار
      var out = m.replace(/[0-9]/g, function (d) { return MAP.charAt(+d); });
      return out.replace(/\./g, DEC).replace(/,/g, DEC);
    });
  }

  function conv(s) {
    var parts = s.split(/(\s+)/), out = [], off = 0, i, tok;
    for (i = 0; i < parts.length; i++) {
      tok = parts[i];
      out.push(tok ? convToken(tok, off, s) : tok);
      off += tok.length;
    }
    return out.join('');
  }

  function one(node) {
    var p = node.parentNode;
    if (!p || SKIP[(p.nodeName || '').toUpperCase()]) return;
    var v = node.nodeValue;
    if (!v || !/[0-9]/.test(v)) return;
    var nv = conv(v);
    if (nv !== v) node.nodeValue = nv;
  }

  function walk(root) {
    if (!root) return;
    if (root.nodeType === 3) { one(root); return; }
    if (root.nodeType !== 1) return;
    var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null, false);
    var n, list = [];
    while ((n = w.nextNode())) list.push(n);
    for (var i = 0; i < list.length; i++) one(list[i]);
  }

  var obs = new MutationObserver(function (muts) {
    for (var i = 0; i < muts.length; i++) {
      var m = muts[i];
      if (m.type === 'characterData') one(m.target);
      else for (var j = 0; j < m.addedNodes.length; j++) walk(m.addedNodes[j]);
    }
  });

  function start() {
    if (!document.body) return;
    walk(document.body);
    obs.observe(document.body, { childList: true, subtree: true, characterData: true });
  }
  if (document.body) start();
  else document.addEventListener('DOMContentLoaded', start);
})();
