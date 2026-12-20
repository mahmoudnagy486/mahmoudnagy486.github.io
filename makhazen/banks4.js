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
    daily: ['Handover', '5S', 'GRN', 'SIV'],
    handover: ['Handover', 'Shift Handover', 'تسليم وردية', 'تسليم شهري'],
    storage: ['FIFO', 'FEFO', 'LIFO', '5S'],
    safety: ['5S', 'PPE', 'HACCP', 'ISO'],
    role: ['مراقب المخزون', 'أمين المخزن', 'المشتريات', 'الجودة', 'الحسابات'],
    limits: ['مراقب المخزون', 'المدير', 'أمين المخزن', 'المشتريات']
  };
  var GENERIC = ['GRN', 'SIV', 'STN', 'RTV', 'دقة المخزون', 'مخزون الأمان', 'Handover', '5S', 'مراقب المخزون', 'أمين المخزن'];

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
  function pickDistractors(q, answer, n) {
    var pool = (POOL[topicOf(q)] || GENERIC).filter(function (x) {
      return String(x).trim() !== String(answer).trim();
    });
    var out = [];
    var s = seed(q.q || '');
    for (var i = 0; i < pool.length && out.length < n; i++) {
      var idx = (s + i * 7) % pool.length;
      var cand = pool[idx];
      if (out.indexOf(cand) < 0) out.push(cand);
    }
    for (var j = 0; GENERIC.length && out.length < n; j++) {
      var g = GENERIC[(s + j * 5) % GENERIC.length];
      if (out.indexOf(g) < 0 && g !== answer) out.push(g);
      if (j > 40) break;
    }
    return out.slice(0, n);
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
      if ((q.type === 'mcq' || q.type === 'who' || q.type === 'doc' || q.type === 'scenario' || q.type === 'error' || q.type === 'tf') && q.opts) {
        if (q.type === 'tf') return q;
        var right = '';
        q.opts.forEach(function (o) { if (o.ok) right = o.x; });
        var have = q.opts.map(function (o) { return String(o.x).trim(); });
        var need = 4 - q.opts.length;
        if (need > 0) {
          pickDistractors(q, right, 6).forEach(function (w) {
            if (need <= 0) return;
            if (have.indexOf(String(w).trim()) >= 0) return;
            q.opts.push({ x: w, ok: false, why: '' });
            have.push(String(w).trim());
            need--;
          });
        }
      }
      return q;
    });
  });
  window.QBANK_CONVERTED = n;
})();
