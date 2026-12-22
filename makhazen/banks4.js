/* تحويل الأسئلة الكتابية (كمّل الفراغ / الحساب) لأسئلة اختيار باللمس — مفيش كتابة في الاختبارات */
(function () {
  var POOL = {
    docs: ['GRN', 'SIV', 'STN', 'RTV', 'COA', 'PO', 'PR', 'ورقة جرد', 'فاتورة', 'بطاقة الصنف'],
    grn: ['GRN', 'SIV', 'STN', 'RTV', 'COA', 'بوليصة الشحن'],
    iqc: ['COA', 'GRN', 'تقرير فحص', 'إذن مرتجع'],
    count: ['ورقة جرد', 'إذن صرف', 'أمر شراء', 'محضر فروقات'],
    post: ['فاتورة', 'إذن استلام', 'أمر شراء', 'إذن صرف'],
    ret: ['RTV', 'GRN', 'SIV', 'إذن تحويل'],
    issue: ['SIV', 'STN', 'GRN', 'RTV'],
    flow: ['تحويل', 'صرف', 'مرتجع', 'جرد', 'قيد'],
    kpi: ['دقة المخزون', 'معدل الدوران', 'أيام التغطية', 'نسبة النفاد', 'قيمة الفاقد', 'نسبة الركود', 'تغطية الجرد الدوري'],
    analysis: ['مخزون الأمان', 'حد الطلب', 'EOQ', 'ABC', 'التغطية', 'الدوران'],
    daily: ['تسجيل الحركة في نفس اليوم', 'ترتيب الرفوف', 'مراجعة النواقص', 'تسليم الوردية'],
    handover: ['تسليم شهري', 'إقرار استلام', 'محضر جرد', 'تقرير نواقص'],
    storage: ['FIFO', 'FEFO', 'LIFO', '5S'],
    put: ['ورقة جرد', 'إذن إدخال', 'ملصق الرف', 'سجل الوردية'],
    safety: ['5S', 'PPE', 'HACCP', 'ISO'],
    role: ['مراقب المخزون', 'أمين المخزن', 'المشتريات', 'الجودة', 'الحسابات'],
    limits: ['مراقب المخزون', 'المدير', 'أمين المخزن', 'المشتريات']
  };
  var ROLE = ['أمين المخزن', 'مراقب المخزون', 'المشتريات', 'الجودة', 'الحسابات', 'الإدارة', 'المورد', 'فريق الجرد المستقل'];
  var DOCS = ['أمر شراء (PO)', 'إذن استلام (GRN)', 'إذن صرف (SIV)', 'إذن تحويل (STN)', 'إذن مرتجع (RTV)', 'ورقة جرد', 'فاتورة المورد', 'بطاقة الصنف', 'محضر فروقات', 'تقرير فحص'];
  var CONCEPT = ['مخزون الأمان', 'حد الطلب', 'الكمية الاقتصادية (EOQ)', 'تحليل ABC', 'الرصيد المتاح', 'الفاقد', 'الجرد الدوري', 'التسوية', 'مركز التكلفة', 'التشغيلة', 'الصلاحية', 'معدل الدوران'];

  function norm(s) {
    return String(s).replace(/\([^)]*\)/g, '').replace(/[\u064B-\u0652]/g, '')
      .replace(/(^|\s)ال(?=[\u0600-\u06FF])/g, '$1').replace(/\s+/g, '').toLowerCase();
  }
  function hasAr(s) { return /[\u0600-\u06FF]/.test(String(s)); }
  /* اختصار جوه القوسين — عشان «إذن استلام (GRN)» و«GRN» يبقوا نفس الاختيار */
  function parens(s) {
    var m = String(s).match(/\(([^)]+)\)/g) || [];
    return m.map(function (x) { return norm(x.replace(/[()]/g, '')); });
  }
  /* اختيار مكرر أو جزء من التاني = مش اختيار حقيقي */
  function clash(a, b) {
    var x = norm(a), y = norm(b);
    if (!x || !y) return true;
    if (x === y) return true;
    if (x.length >= 4 && y.indexOf(x) >= 0) return true;
    if (y.length >= 4 && x.indexOf(y) >= 0) return true;
    var pa = parens(a), pb = parens(b);
    if (pa.indexOf(y) >= 0 || pb.indexOf(x) >= 0) return true;
    for (var i = 0; i < pa.length; i++) if (pb.indexOf(pa[i]) >= 0) return true;
    return false;
  }

  function seed(str) {
    var h = 5381;
    for (var i = 0; i < str.length; i++) h = ((h * 33) ^ str.charCodeAt(i)) >>> 0;
    return h;
  }
  function topicOf(q) {
    if (q.topic && POOL[q.topic]) return q.topic;
    var k = String(q.link || '').split('-').pop();
    if (POOL[k]) return k;
    return q.topic || '';
  }
  /* بدائل من نفس نوع السؤال، ومافيش اختصار لاتينى وسط سؤال إجابته عربية */
  function candidates(q, answer) {
    var t = topicOf(q), base;
    if (q.type === 'who') base = ROLE;
    else if (q.type === 'doc') base = DOCS;
    else base = (POOL[t] || []).slice();
    var ansAr = hasAr(answer), same = [], other = [];
    base.forEach(function (x) {
      if (clash(x, answer)) return;
      if (hasAr(x) === ansAr) { if (same.indexOf(x) < 0) same.push(x); }
      else if (other.indexOf(x) < 0) other.push(x);
    });
    var concept = [];
    if (ansAr && q.type !== 'who' && q.type !== 'doc') {
      CONCEPT.forEach(function (x) {
        if (!clash(x, answer) && same.indexOf(x) < 0 && other.indexOf(x) < 0) concept.push(x);
      });
    }
    var s = seed(q.q || '');
    function rot(arr) {
      var o = [];
      for (var i = 0; i < arr.length; i++) o.push(arr[(s + i * 7) % arr.length]);
      return o;
    }
    return rot(same).concat(rot(concept), rot(other));
  }
  function pickDistractors(q, answer, n) {
    var out = [];
    candidates(q, answer).forEach(function (c) {
      if (out.length < n && out.indexOf(c) < 0) out.push(c);
    });
    return out;
  }
  function numDistractors(ans, n) {
    var cands = [];
    var int = Math.abs(ans - Math.round(ans)) < 0.001;
    var raw = [ans * 0.9, ans * 1.1, ans + 10, ans - 10, ans * 2, ans / 2, ans + 1, ans - 1, ans + 5];
    for (var i = 0; i < raw.length; i++) {
      var v = raw[i];
      if (v <= 0 || Math.abs(v - ans) < 0.001) continue;
      v = int ? Math.round(v) : Math.round(v * 10) / 10;
      if (v === ans || v <= 0) continue;
      if (cands.indexOf(v) < 0) cands.push(v);
      if (cands.length >= n) break;
    }
    while (cands.length < n) cands.push(ans + cands.length + 1);
    return cands;
  }

  function convert(q) {
    if (q.type === 'fill') {
      var opts = [{ x: q.answer, ok: true, why: q.why || '' }];
      pickDistractors(q, q.answer, 3).forEach(function (w) { opts.push({ x: w, ok: false, why: '' }); });
      q.type = 'mcq';
      q.label = 'اختار الكلمة الصح';
      q.opts = opts;
      q.q = String(q.q).replace(/_{2,}/, '«…»');
      return q;
    }
    if (q.type === 'calc') {
      var opts2 = [{ x: String(q.answer) + (q.unit ? ' ' + q.unit : ''), ok: true, why: q.why || '' }];
      numDistractors(q.answer, 3).forEach(function (v) {
        opts2.push({ x: String(v) + (q.unit ? ' ' + q.unit : ''), ok: false, why: '' });
      });
      q.type = 'mcq';
      q.label = 'اختار الرقم الصح';
      q.opts = opts2;
      return q;
    }
    return q;
  }

  var n = 0;
  Object.keys(window.QBANK || {}).forEach(function (sec) {
    window.QBANK[sec] = window.QBANK[sec].map(function (q) {
      if (q.type === 'fill' || q.type === 'calc') { n++; q = convert(q); }
      if (q.type === 'tf' && q.opts) {
        /* صح/غلط لازم يبقى فيها الاختيارين — مش زر واحد */
        var hasT = false, hasF = false;
        q.opts.forEach(function (o) {
          if (norm(o.x) === 'صح' || norm(o.x) === 'صحيح') hasT = true;
          if (norm(o.x) === 'غلط' || norm(o.x) === 'خطأ') hasF = true;
        });
        if (!hasT) q.opts.push({ x: 'صح', ok: false, why: '' });
        if (!hasF) q.opts.push({ x: 'غلط', ok: false, why: '' });
        return q;
      }
      if ((q.type === 'mcq' || q.type === 'who' || q.type === 'doc' || q.type === 'scenario' || q.type === 'error') && q.opts) {
        var right = '';
        q.opts.forEach(function (o) { if (o.ok) right = o.x; });
        /* شيل الاختيارات المكررة أو اللي جوه بعض */
        var kept = [];
        q.opts.forEach(function (o) {
          var bad = false;
          kept.forEach(function (k) { if (!bad && clash(o.x, k.x)) bad = true; });
          if (!bad) kept.push(o);
        });
        q.opts = kept;
        var have = q.opts.map(function (o) { return String(o.x); });
        var need = 4 - q.opts.length;
        if (need > 0) {
          candidates(q, right).forEach(function (w) {
            if (need <= 0) return;
            var dup = false;
            have.forEach(function (h) { if (!dup && clash(h, w)) dup = true; });
            if (dup) return;
            q.opts.push({ x: w, ok: false, why: '' });
            have.push(w);
            need--;
          });
        }
      }
      return q;
    });
  });
  window.QBANK_CONVERTED = n;
})();
