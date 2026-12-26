/* model.js — الحسابات: الأرصدة، كشف الحساب، الإحصائيات. كلها محسوبة من العمليات نفسها. */
const Model = (function () {
  const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function localISO(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return localISO(new Date()); }
  function parseISO(s) {
    if (!s) return new Date();
    const p = String(s).slice(0, 10).split('-');
    return new Date(Number(p[0]), Number(p[1]) - 1, Number(p[2]));
  }
  function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
  function num(v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    const s = String(v == null ? '' : v).replace(/[٠-٩]/g, function (d) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(d)); })
      .replace(/[^\d.-]/g, '');
    const n = Number(s);
    return isFinite(n) ? n : 0;
  }
  function round2(n) { return Math.round((Number(n) || 0) * 100) / 100; }
  function money(n, cur) {
    const v = round2(n);
    const s = Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: (v % 1 ? 2 : 0), maximumFractionDigits: 2 });
    return (v < 0 ? '-' : '') + s + (cur === false ? '' : ' ' + (Data.settings.currency || 'ج.م'));
  }
  function money0(n) {
    const v = Math.round(Number(n) || 0);
    return v.toLocaleString('en-US');
  }
  function fmtDate(iso) {
    if (!iso) return '—';
    const d = parseISO(iso);
    return d.getDate() + ' ' + MONTHS[d.getMonth()] + ' ' + d.getFullYear();
  }
  function fmtDateShort(iso) {
    if (!iso) return '—';
    const d = parseISO(iso);
    return pad(d.getDate()) + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear();
  }
  function fmtDateTime(isoTs) {
    if (!isoTs) return '';
    const d = new Date(isoTs);
    return fmtDateShort(localISO(d)) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes());
  }
  function dayName(iso) { return DAYS[parseISO(iso).getDay()]; }
  function monthKey(iso) { return String(iso || '').slice(0, 7); }
  function monthLabel(key) {
    const p = String(key).split('-');
    return MONTHS[Number(p[1]) - 1] + ' ' + p[0];
  }
  function addMonths(key, delta) {
    const p = String(key).split('-');
    const d = new Date(Number(p[0]), Number(p[1]) - 1 + delta, 1);
    return d.getFullYear() + '-' + pad(d.getMonth() + 1);
  }
  function monthRange(key) {
    const p = String(key).split('-');
    const y = Number(p[0]), m = Number(p[1]);
    const from = y + '-' + pad(m) + '-01';
    const last = new Date(y, m, 0).getDate();
    return { from: from, to: y + '-' + pad(m) + '-' + pad(last) };
  }
  function inRange(iso, from, to) {
    const d = String(iso || '').slice(0, 10);
    if (from && d < from) return false;
    if (to && d > to) return false;
    return true;
  }
  function sortByDate(a, b) {
    if (a.date !== b.date) return a.date < b.date ? -1 : 1;
    return String(a.createdAt || '') < String(b.createdAt || '') ? -1 : 1;
  }

  /* حركات تاجر معيّن مرتبة زمنيًا */
  function merchantTx(id, type) {
    return Data.tx.filter(function (t) { return t.merchantId === id && (!type || t.type === type); }).sort(sortByDate);
  }

  function totals(id) {
    const m = Data.merchant(id) || {};
    let purchases = 0, payments = 0, returns = 0, discounts = 0, count = 0;
    Data.tx.forEach(function (t) {
      if (t.merchantId !== id) return;
      const a = round2(t.amount);
      if (t.type === 'purchase') { purchases += a; count++; }
      else if (t.type === 'payment') payments += a;
      else if (t.type === 'return') returns += a;
      else if (t.type === 'discount') discounts += a;
    });
    const opening = round2(m.openingBalance || 0);
    /* اتفاقية الإشارة: موجب = ليه فلوس عند التاجر، سالب = عليه فلوس.
       المشتريات بالسالب، المدفوعات والمرتجعات والخصومات بالموجب، والرصيد الافتتاحي (اللي عليه) بالسالب. */
    const due = round2(payments + returns + discounts - purchases - opening);
    return {
      opening: opening, purchases: round2(purchases), payments: round2(payments),
      returns: round2(returns), discounts: round2(discounts), due: due, count: count
    };
  }

  /* كشف الحساب: كل العمليات بالترتيب مع الرصيد بعد كل عملية */
  function txDelta(x) {
    const a = round2(x.amount);
    if (x.type === 'purchase') return { delta: -a, label: 'فاتورة شراء' + (x.invoiceNo ? ' #' + x.invoiceNo : '') };
    if (x.type === 'payment') return { delta: a, label: 'دفعة' + (x.method ? ' — ' + x.method : '') };
    if (x.type === 'return') return { delta: a, label: 'مرتجع بضاعة' };
    return { delta: a, label: 'خصم على الحساب' };
  }

  function statement(id, from, to) {
    const m = Data.merchant(id);
    if (!m) return { rows: [], totals: totals(id) };
    const t = totals(id);
    const all = merchantTx(id);
    let start = round2(-t.opening);
    if (from) {
      all.forEach(function (x) { if (x.date < from) start = round2(start + txDelta(x).delta); });
    }
    const rows = [from
      ? { date: from, type: 'carry', label: 'الرصيد قبل الفترة', amount: 0, balance: start }
      : {
        date: m.createdAt ? localISO(new Date(m.createdAt)) : m.firstDate || today(),
        type: 'opening', label: t.opening ? 'رصيد افتتاحي (اللي عليه للتاجر)' : 'بداية الحساب',
        amount: -t.opening, balance: -t.opening, sortKey: '0'
      }];
    let bal = start;
    all.forEach(function (x) {
      if (!inRange(x.date, from, to)) return;
      const d = txDelta(x);
      bal = round2(bal + d.delta);
      rows.push({
        id: x.id, date: x.date, type: x.type, label: d.label, amount: d.delta, balance: bal,
        note: x.note || '', imageId: x.imageId || null, invoiceNo: x.invoiceNo || '', method: x.method || '',
        items: x.items || [], discount: round2(x.discount || 0)
      });
    });
    return { rows: rows, totals: t, from: from || null, to: to || null, opening: start, closing: bal };
  }

  /* ================= الحساب (الكاش) ================= */
  function cashOpening() { return round2(Number(Data.settings.cashOpening || 0)); }

  function cashRows(from, to) {
    const rows = [];
    Data.expenses.forEach(function (e) {
      if (!inRange(e.date, from, to)) return;
      const c = Data.category(e.categoryId);
      const isInc = e.kind === 'income';
      rows.push({
        ref: 'expense', id: e.id, date: e.date, createdAt: e.createdAt || '',
        label: (isInc ? 'دخل — ' : '') + (c ? c.name : 'بدون تصنيف'), note: e.note || '',
        amount: isInc ? round2(e.amount) : -round2(e.amount)
      });
    });
    Data.tx.forEach(function (t) {
      if (t.type !== 'payment' || !inRange(t.date, from, to)) return;
      const m = Data.merchant(t.merchantId);
      rows.push({
        ref: 'payment', id: t.id, date: t.date, createdAt: t.createdAt || '', merchantId: t.merchantId,
        label: 'دفعة للتاجر ' + (m ? m.name : 'محذوف'), note: t.method || '', amount: -round2(t.amount)
      });
    });
    rows.sort(sortByDate);
    return rows;
  }

  function cashBefore(dateISO) {
    let bal = cashOpening();
    if (dateISO) cashRows(null, null).forEach(function (r) { if (r.date < dateISO) bal = round2(bal + r.amount); });
    return bal;
  }

  function cashStatement(from, to) {
    let bal = cashBefore(from);
    const opening = bal;
    let ins = 0, outs = 0;
    const rows = cashRows(from, to).map(function (r) {
      bal = round2(bal + r.amount);
      if (r.amount >= 0) ins = round2(ins + r.amount); else outs = round2(outs - r.amount);
      return { ref: r.ref, id: r.id, date: r.date, label: r.label, note: r.note, amount: r.amount, balance: bal, merchantId: r.merchantId || null };
    });
    return { opening: opening, rows: rows, in: ins, out: outs, net: round2(ins - outs), closing: bal };
  }

  /* كل التجار مرتبين */
  function merchantsSorted(by, q) {
    let list = Data.merchants.slice();
    if (q) {
      const s = q.trim().toLowerCase();
      list = list.filter(function (m) {
        return (m.name || '').toLowerCase().indexOf(s) >= 0 ||
          (m.phone || '').indexOf(s) >= 0 ||
          (m.address || '').toLowerCase().indexOf(s) >= 0 ||
          (m.notes || '').toLowerCase().indexOf(s) >= 0;
      });
    }
    list.forEach(function (m) { m._due = totals(m.id).due; });
    if (by === 'due') list.sort(function (a, b) { return b._due - a._due; });
    else list.sort(function (a, b) { return String(a.name).localeCompare(String(b.name), 'ar'); });
    return list;
  }

  /* إجماليات كل التطبيق */
  function overall() {
    let purchases = 0, payments = 0, due = 0, returns = 0, discounts = 0;
    Data.merchants.forEach(function (m) {
      const t = totals(m.id);
      purchases += t.purchases; payments += t.payments; due += t.due;
      returns += t.returns; discounts += t.discounts;
    });
    let exp = 0, inc = 0;
    Data.expenses.forEach(function (e) {
      if (e.kind === 'income') inc += round2(e.amount); else exp += round2(e.amount);
    });
    return {
      purchases: round2(purchases), payments: round2(payments), due: round2(due),
      returns: round2(returns), discounts: round2(discounts), expenses: round2(exp), income: round2(inc)
    };
  }

  function statsIn(from, to) {
    let purchases = 0, payments = 0, returns = 0, discounts = 0, expenses = 0, income = 0;
    const byMerchant = {};
    Data.tx.forEach(function (t) {
      if (!inRange(t.date, from, to)) return;
      const a = round2(t.amount);
      if (t.type === 'purchase') { purchases += a; byMerchant[t.merchantId] = (byMerchant[t.merchantId] || 0) + a; }
      else if (t.type === 'payment') payments += a;
      else if (t.type === 'return') returns += a;
      else if (t.type === 'discount') discounts += a;
    });
    const byCat = {};
    Data.expenses.forEach(function (e) {
      if (!inRange(e.date, from, to)) return;
      const a = round2(e.amount);
      if (e.kind === 'income') { income += a; }
      else { expenses += a; byCat[e.categoryId] = (byCat[e.categoryId] || 0) + a; }
    });
    return {
      purchases: round2(purchases), payments: round2(payments), returns: round2(returns),
      discounts: round2(discounts), expenses: round2(expenses), income: round2(income),
      net: round2(income - expenses), byMerchant: byMerchant, byCat: byCat
    };
  }

  function monthsSeries(n, endKey) {
    const out = [];
    let key = endKey || monthKey(today());
    for (let i = 0; i < n; i++) {
      const r = monthRange(key);
      const s = statsIn(r.from, r.to);
      out.unshift({ key: key, label: MONTHS[Number(key.split('-')[1]) - 1], purchases: s.purchases, payments: s.payments, expenses: s.expenses });
      key = addMonths(key, -1);
    }
    return out;
  }

  function latestOps(limit) {
    const ops = [];
    Data.tx.forEach(function (t) {
      const m = Data.merchant(t.merchantId);
      ops.push({
        kind: 'tx', type: t.type, id: t.id, merchantId: t.merchantId, date: t.date,
        createdAt: t.createdAt || '', title: m ? m.name : 'تاجر محذوف',
        sub: t.type === 'purchase' ? ('فاتورة شراء' + (t.invoiceNo ? ' #' + t.invoiceNo : '')) : (t.type === 'payment' ? 'دفعة' : (t.type === 'return' ? 'مرتجع' : 'خصم')),
        amount: t.type === 'purchase' ? round2(t.amount) : -round2(t.amount)
      });
    });
    Data.expenses.forEach(function (e) {
      const c = Data.category(e.categoryId);
      ops.push({
        kind: 'expense', type: e.kind === 'income' ? 'income' : 'expense', id: e.id, date: e.date,
        createdAt: e.createdAt || '', title: c ? c.name : 'مصروف',
        sub: e.note || (e.kind === 'income' ? 'دخل' : 'مصروف'),
        amount: e.kind === 'income' ? round2(e.amount) : -round2(e.amount)
      });
    });
    ops.sort(function (a, b) {
      if (a.date !== b.date) return a.date < b.date ? 1 : -1;
      return String(a.createdAt) < String(b.createdAt) ? 1 : -1;
    });
    return ops.slice(0, limit || 8);
  }

  /* تنبيهات السداد */
  function reminders() {
    const t = today();
    const defDays = Number(Data.settings.remindDays || 3);
    const out = [];
    Data.merchants.forEach(function (m) {
      const tt = totals(m.id);
      if (tt.due >= -0.001) return;
      if (!m.dueDate) return;
      const days = Math.round((parseISO(m.dueDate) - parseISO(t)) / 86400000);
      const win = Number(m.remindDays || defDays);
      if (days < 0) out.push({ merchant: m, due: -tt.due, days: days, state: 'overdue' });
      else if (days <= win) out.push({ merchant: m, due: -tt.due, days: days, state: 'soon' });
    });
    out.sort(function (a, b) { return a.days - b.days; });
    return out;
  }

  function search(q) {
    const s = String(q || '').trim().toLowerCase();
    if (!s) return { merchants: [], tx: [], expenses: [] };
    const merchants = Data.merchants.filter(function (m) {
      return (m.name || '').toLowerCase().indexOf(s) >= 0 || (m.phone || '').indexOf(s) >= 0 || (m.address || '').toLowerCase().indexOf(s) >= 0;
    });
    const tx = Data.tx.filter(function (t) {
      const m = Data.merchant(t.merchantId);
      const items = (t.items || []).map(function (i) { return i.name || ''; }).join(' ');
      return (t.invoiceNo || '').toLowerCase().indexOf(s) >= 0 || (t.note || '').toLowerCase().indexOf(s) >= 0 ||
        items.toLowerCase().indexOf(s) >= 0 || (m && (m.name || '').toLowerCase().indexOf(s) >= 0) ||
        String(t.amount) === s;
    }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 60);
    const expenses = Data.expenses.filter(function (e) {
      const c = Data.category(e.categoryId);
      return (e.note || '').toLowerCase().indexOf(s) >= 0 || (c && (c.name || '').toLowerCase().indexOf(s) >= 0) || String(e.amount) === s;
    }).sort(function (a, b) { return a.date < b.date ? 1 : -1; }).slice(0, 60);
    return { merchants: merchants, tx: tx, expenses: expenses };
  }

  /* وصف الرصيد: موجب = ليه عند التاجر، سالب = عليه */
  function position(due) {
    if (due > 0.001) return { label: 'ليه', cls: 't-payment', full: 'ليه عند التاجر' };
    if (due < -0.001) return { label: 'عليه', cls: 't-due', full: 'عليه للتاجر' };
    return { label: 'مسدد', cls: 't-muted', full: 'الحساب مسدد' };
  }

  return {
    position: position,
    MONTHS: MONTHS, pad: pad, localISO: localISO, today: today, parseISO: parseISO, uid: uid, num: num,
    round2: round2, money: money, money0: money0, fmtDate: fmtDate, fmtDateShort: fmtDateShort,
    fmtDateTime: fmtDateTime, dayName: dayName, monthKey: monthKey, monthLabel: monthLabel,
    addMonths: addMonths, monthRange: monthRange, inRange: inRange, sortByDate: sortByDate,
    merchantTx: merchantTx, totals: totals, statement: statement, txDelta: txDelta, merchantsSorted: merchantsSorted,
    cashOpening: cashOpening, cashRows: cashRows, cashBefore: cashBefore, cashStatement: cashStatement,
    overall: overall, statsIn: statsIn, monthsSeries: monthsSeries, latestOps: latestOps,
    reminders: reminders, search: search
  };
})();
