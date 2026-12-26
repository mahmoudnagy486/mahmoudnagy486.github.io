/* ui.js — الشاشات والتفاعل. كل حاجة مبنية يدويًا بدون مكتبات. */
const $ = function (s, r) { return (r || document).querySelector(s); };
const $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
    return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
  });
}
function ico(name, cls) { return '<svg class="ico ' + (cls || '') + '"><use href="#i-' + name + '"/></svg>'; }

let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(function () { t.classList.add('hidden'); }, 2800);
}

const S = {
  screen: 'home', merchantId: null, mTab: 'purchases', month: null, kind: 'all',
  period: 'month', from: null, to: null, sortBy: 'name', q: '', reportMonth: null, reportYear: null,
  aMonth: null, pFrom: null, pTo: null, mFrom: null, mTo: null
};
S.month = Model.monthKey(Model.today());
S.reportMonth = S.month;
S.reportYear = S.month.slice(0, 4);

function go(screen, patch) {
  if (patch) Object.assign(S, patch);
  S.screen = screen;
  render();
}

/* ================= الشيت (النماذج) ================= */
function openSheet(opts) {
  $('#sheetTitle').textContent = opts.title || '';
  $('#sheetBody').innerHTML = opts.body || '';
  $('#sheetFoot').innerHTML = opts.foot || '';
  $('#sheetFoot').classList.toggle('hidden', !opts.foot);
  $('#sheet').classList.remove('hidden');
  if (opts.after) setTimeout(function () { opts.after(); }, 30);
}
function closeSheet() {
  $('#sheet').classList.add('hidden');
  $('#sheetBody').innerHTML = '';
  $('#sheetFoot').innerHTML = '';
}

/* ================= أدوات نماذج ================= */
function field(label, inner, hint) {
  return '<div class="field"><label>' + esc(label) + '</label>' + inner + (hint ? '<div class="hint">' + esc(hint) + '</div>' : '') + '</div>';
}
function inputText(id, value, ph, type) {
  return '<input id="' + id + '" type="' + (type || 'text') + '" value="' + esc(value == null ? '' : value) + '" placeholder="' + esc(ph || '') + '" autocomplete="off">';
}
function inputNum(id, value, ph) {
  return '<input id="' + id + '" type="number" inputmode="decimal" step="0.01" value="' + (value === 0 || value ? value : '') + '" placeholder="' + esc(ph || '0') + '">';
}
function inputDate(id, value) {
  return '<input id="' + id + '" type="date" value="' + esc(value || Model.today()) + '">';
}
function val(id) { const e = $('#' + id); return e ? e.value.trim() : ''; }
function valNum(id) { return Model.num(val(id)); }

/* ضغط صور المستندات قبل تخزينها (عشان الحجم والسرعة) */
function readImageFile(file, maxSide) {
  return new Promise(function (res, rej) {
    const fr = new FileReader();
    fr.onload = function () {
      const img = new Image();
      img.onload = function () {
        const ms = maxSide || 1000;
        let w = img.naturalWidth, h = img.naturalHeight;
        if (Math.max(w, h) > ms) { const k = ms / Math.max(w, h); w = Math.round(w * k); h = Math.round(h * k); }
        const c = document.createElement('canvas');
        c.width = w; c.height = h;
        const x = c.getContext('2d');
        x.fillStyle = '#fff'; x.fillRect(0, 0, w, h);
        x.drawImage(img, 0, 0, w, h);
        res(c.toDataURL('image/jpeg', 0.72));
      };
      img.onerror = function () { rej(new Error('bad image')); };
      img.src = fr.result;
    };
    fr.onerror = function () { rej(new Error('read error')); };
    fr.readAsDataURL(file);
  });
}

let pendingImage = null;
function imageFieldHtml(imageId) {
  const has = imageId || pendingImage;
  return '<div class="field"><label>صورة المستند (اختياري)</label>' +
    '<input id="imgPick" type="file" accept="image/*" capture="environment" style="display:none">' +
    '<button type="button" class="btn wide sm" data-act="pickImage">' + ico('camera') + ' ' + (has ? 'تغيير الصورة' : 'إضافة صورة') + '</button>' +
    '<div class="thumbs" id="imgThumb">' + (has ? '<div class="thumb"><img src="' + (pendingImage || '') + '" alt="مرفق"><button data-act="clearImage" aria-label="حذف الصورة">' + ico('x') + '</button></div>' : '') + '</div></div>';
}
function attachImageHandlers(onPicked) {
  const pick = $('#imgPick');
  if (pick) pick.addEventListener('change', async function () {
    const f = pick.files && pick.files[0];
    if (!f) return;
    try {
      pendingImage = await readImageFile(f, 1000);
      const th = $('#imgThumb');
      if (th) th.innerHTML = '<div class="thumb"><img src="' + pendingImage + '" alt="مرفق"><button data-act="clearImage" aria-label="حذف الصورة">' + ico('x') + '</button></div>';
      if (onPicked) onPicked(pendingImage);
    } catch (e) { toast('مش قادر أقرا الصورة'); }
  });
}

/* ================= شاشة الرئيسية ================= */
function screenHome() {
  const o = Model.overall();
  const mk = S.month;
  const range = Model.monthRange(mk);
  const ms = Model.statsIn(range.from, range.to);
  const series = Model.monthsSeries(6, mk);
  const ops = Model.latestOps(8);
  const rem = Model.reminders();
  const overdue = rem.filter(function (r) { return r.state === 'overdue'; }).length;
  const soon = rem.length - overdue;
  let h = '<div class="screen">';

  if (rem.length) {
    h += '<div class="alert" data-act="openReminders" style="cursor:pointer">' + ico('bell') +
      '<div style="flex:1"><b>' + (overdue ? overdue + ' تاجر متأخر عن السداد' : soon + ' موعد سداد قريب') + '</b>' +
      '<span>' + rem.slice(0, 2).map(function (r) {
        return esc(r.merchant.name) + ' — ' + Model.money(r.due) + (r.days < 0 ? ' (متأخر ' + Math.abs(r.days) + ' يوم)' : ' (بعد ' + r.days + ' يوم)');
      }).join(' • ') + '</span></div>' + ico('left') + '</div>';
  }

  const cash = Model.cashStatement(null, null);
  const cashM = Model.cashStatement(range.from, range.to);
  h += '<div class="card acct tap" data-act="openAccount">' +
    '<div class="row-between"><div style="display:flex;align-items:center;gap:9px;min-width:0">' +
    '<span class="bubble b-primary" style="width:34px;height:34px;border-radius:11px;display:grid;place-items:center">' + ico('wallet') + '</span>' +
    '<div style="min-width:0"><b style="font-size:14px">رصيد الحساب</b>' +
    '<div class="small muted">' + (cash.closing < -0.001 ? 'الحساب بالسالب' : 'اللي معاك دلوقتي') + '</div></div></div>' +
    '<span class="chev">' + ico('left') + '</span></div>' +
    '<div class="acct-val ' + (cash.closing < -0.001 ? 't-due' : 't-payment') + '">' + Model.money(cash.closing) + '</div>' +
    '<div class="small muted">الشهر ده: داخل <b class="t-payment">+' + Model.money(cashM.in, false) + '</b> • خارج <b class="t-due">−' + Model.money(cashM.out, false) + '</b></div>' +
    '</div>';

  h += '<div class="grid2" style="margin-top:10px">' +
    stat('المشتريات', Model.money(o.purchases), 'b-purchase', 'box', o.purchases ? 'من ' + Data.merchants.length + ' تاجر' : 'مفيش مشتريات بعد', '', 'listPurchases', 'all') +
    stat('المدفوعات', Model.money(o.payments), 'b-payment', 'down', o.payments ? 'إجمالي اللي اتدفع' : 'مفيش مدفوعات بعد', '', 'listPayments', 'all') +
    stat('المستحق للتجار', Model.money(o.due), 'b-due', 'receipt',
      o.due < -0.001 ? 'عليك للتجار' : o.due > 0.001 ? 'ليه عند التجار' : 'مفيش مستحقات',
      o.due < -0.001 ? 't-due' : o.due > 0.001 ? 't-payment' : '', 'listDues', 'all') +
    stat('مصروفات شخصية', Model.money(o.expenses), 'b-expense', 'wallet', 'هذا الشهر: ' + Model.money(ms.expenses), '', 'listExpenses', 'all') +
    '</div>';

  h += '<div class="grid2" style="margin-top:10px">' +
    '<button class="btn sm" data-act="newPurchase">' + ico('receipt') + ' فاتورة شراء</button>' +
    '<button class="btn sm" data-act="newPayment">' + ico('down') + ' تسجيل دفعة</button>' +
    '<button class="btn sm" data-act="newExpense">' + ico('wallet') + ' مصروف</button>' +
    '<button class="btn sm" data-act="newMerchant">' + ico('users') + ' تاجر جديد</button>' +
    '</div>';

  h += '<div class="card" style="margin-top:14px">' +
    '<div class="row-between"><div><b style="font-size:14.5px">' + esc(Model.monthLabel(mk)) + '</b>' +
    '<div class="small muted">إحصائيات الشهر</div></div>' +
    '<div class="chips" style="padding:0">' +
    '<button class="chip" data-act="monthPrev" aria-label="الشهر السابق">' + ico('right') + '</button>' +
    '<button class="chip" data-act="monthNext" aria-label="الشهر التالي">' + ico('left') + '</button>' +
    '</div></div>' +
    '<div class="summary">' +
    '<div class="box tap" data-act="listPurchases" data-id="' + esc(mk) + '"><small>مشتريات</small><b class="t-purchase">' + Model.money(ms.purchases, false) + '</b></div>' +
    '<div class="box tap" data-act="listPayments" data-id="' + esc(mk) + '"><small>مدفوعات</small><b class="t-payment">' + Model.money(ms.payments, false) + '</b></div>' +
    '<div class="box tap" data-act="listExpenses" data-id="' + esc(mk) + '"><small>مصروفات</small><b class="t-expense">' + Model.money(ms.expenses, false) + '</b></div>' +
    '</div>' +
    '<div style="margin-top:14px;color:var(--muted)">' +
    (series.some(function (x) { return x.purchases || x.payments; }) ? Charts.bars(series) : '<div class="center small muted" style="padding:18px 0">مفيش حركة في الشهور الأخيرة</div>') + '</div>' +
    '</div>';

  h += '<div class="sec-title"><h2>آخر العمليات</h2>' +
    (ops.length > 6 ? '<span class="small muted">آخر ' + ops.length + ' عملية</span>' : '') + '</div>';
  if (!ops.length) {
    h += emptyState(Charts.art.receipts, 'لسه مفيش عمليات', 'ابدأ بإضافة تاجر أو سجّل أول مصروف، وكل حاجة بتتحفظ على جهازك.', 'newMerchant', 'إضافة تاجر');
  } else {
    h += '<div class="list">' + ops.map(opRow).join('') + '</div>';
  }
  h += '</div>';
  return h;
}

function stat(label, value, bubbleCls, iconName, sub, valueCls, act, id) {
  return '<div class="stat' + (act ? ' tap' : '') + '"' + (act ? ' data-act="' + act + '" data-id="' + esc(id || 'all') + '"' : '') + '>' +
    '<div class="row-between"><span class="lab">' + esc(label) + '</span>' +
    '<span class="bubble ' + bubbleCls + '">' + ico(iconName) + '</span></div>' +
    '<span class="val ' + (valueCls || '') + '">' + esc(value) + '</span><span class="sub">' + esc(sub || '') + '</span>' +
    (act ? '<span class="stat-chev">' + ico('left') + '</span>' : '') + '</div>';
}
function emptyState(art, title, text, act, btnLabel) {
  return '<div class="empty">' + art + '<b>' + esc(title) + '</b><p>' + esc(text) + '</p>' +
    (act ? '<button class="btn primary sm" data-act="' + act + '">' + esc(btnLabel) + '</button>' : '') + '</div>';
}
function opRow(op) {
  const isIncome = op.amount >= 0;
  const cls = op.kind === 'expense' ? (op.type === 'income' ? 't-income' : 't-expense') : (op.type === 'purchase' ? 't-purchase' : op.type === 'payment' ? 't-payment' : 't-income');
  const badgeCls = op.type === 'purchase' ? 'purchase' : op.type === 'payment' ? 'payment' : op.type === 'return' ? 'return' : op.type === 'discount' ? 'discount' : (op.type === 'income' ? 'ok' : '');
  const act = op.kind === 'tx' ? 'openMerchant' : 'openExpenseMonth';
  const id = op.kind === 'tx' ? op.merchantId : op.id;
  return '<div class="item" data-act="' + act + '" data-id="' + esc(id) + '">' +
    '<div class="av">' + ico(op.type === 'purchase' ? 'box' : op.type === 'payment' ? 'down' : op.type === 'income' ? 'up' : 'wallet') + '</div>' +
    '<div class="mid"><b>' + esc(op.title) + '</b><small>' + esc(op.sub) + ' • ' + esc(Model.fmtDateShort(op.date)) + '</small></div>' +
    '<div class="end"><span class="amt ' + cls + '">' + (isIncome ? '+' : '−') + Model.money(Math.abs(op.amount), false) + '</span>' +
    '<span class="badge ' + badgeCls + '">' + esc(op.type === 'purchase' ? 'شراء' : op.type === 'payment' ? 'دفعة' : op.type === 'return' ? 'مرتجع' : op.type === 'discount' ? 'خصم' : op.type === 'income' ? 'دخل' : 'مصروف') + '</span></div>' +
    '</div>';
}

/* ================= قوائم التفاصيل: كل رقم بيتفتح ================= */
function parseScope(id) {
  if (!id || id === 'all') return { from: null, to: null, merchantId: null, label: '' };
  if (id.indexOf('m:') === 0) return { from: null, to: null, merchantId: id.slice(2), label: '' };
  if (id.indexOf('p:') === 0) {
    const p = id.slice(2).split('|');
    return { from: p[0] || null, to: p[1] || null, merchantId: null,
      label: (p[0] ? Model.fmtDateShort(p[0]) : '') + ' — ' + (p[1] ? Model.fmtDateShort(p[1]) : '') };
  }
  return { from: Model.monthRange(id).from, to: Model.monthRange(id).to, merchantId: null, label: Model.monthLabel(id) };
}

function listSheet(o) {
  const rows = o.rows || [];
  let body = '';
  if (o.total !== null && o.total !== undefined && rows.length) {
    body += '<div class="card tight" style="margin-bottom:10px"><div class="row-between"><span class="muted small">' + esc(o.totalLabel || 'الإجمالي') + '</span>' +
      '<b class="' + (o.totalCls || '') + '">' + Model.money(o.total) + '</b></div>' +
      '<div class="small muted">' + rows.length + ' ' + esc(o.countLabel || 'عملية') + '</div></div>';
  }
  body += rows.length
    ? '<div class="list">' + rows.map(function (r) {
        return '<div class="item" data-act="' + esc(r.act || 'noop') + '" data-id="' + esc(r.id || '') + '">' +
          '<div class="av ' + (r.av || '') + '">' + ico(r.icon || 'file') + '</div>' +
          '<div class="mid"><b>' + esc(r.title) + '</b><small>' + esc(r.sub || '') + '</small></div>' +
          '<div class="end"><span class="amt ' + (r.cls || '') + '">' + esc((r.sign || '') + r.amount) + '</span></div></div>';
      }).join('') + '</div>'
    : '<div class="empty" style="padding:26px 10px"><b>' + esc(o.emptyTitle || 'مفيش حاجة هنا') + '</b><p>' + esc(o.emptyText || '') + '</p></div>';
  openSheet({ title: o.title, body: body });
}

function sheetPurchases(scope) {
  const sc = parseScope(scope);
  const list = Data.tx.filter(function (t) {
    return t.type === 'purchase' && (!sc.merchantId || t.merchantId === sc.merchantId) && Model.inRange(t.date, sc.from, sc.to);
  }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  let total = 0;
  const rows = list.map(function (t) {
    total = Model.round2(total + t.amount);
    const m = Data.merchant(t.merchantId);
    const items = (t.items || []).map(function (i) { return i.name; }).filter(Boolean).join('، ');
    return {
      title: m ? m.name : 'تاجر محذوف',
      sub: Model.fmtDateShort(t.date) + ' • ' + (t.items || []).length + ' صنف' + (t.invoiceNo ? ' • #' + t.invoiceNo : '') + (items ? ' • ' + items : ''),
      amount: Model.money(t.amount, false), sign: '−', cls: 't-purchase', av: 'b-purchase', icon: 'receipt',
      act: 'openTxFromList', id: t.id
    };
  });
  listSheet({ title: 'المشتريات' + (sc.label ? ' — ' + sc.label : ''), rows: rows, total: total, totalCls: 't-purchase',
    countLabel: 'فاتورة', emptyTitle: 'مفيش مشتريات', emptyText: 'أول ما تسجّل فاتورة شراء هتظهر هنا بالتفاصيل.' });
}

function sheetPayments(scope) {
  const sc = parseScope(scope);
  const list = Data.tx.filter(function (t) {
    return t.type === 'payment' && (!sc.merchantId || t.merchantId === sc.merchantId) && Model.inRange(t.date, sc.from, sc.to);
  }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  let total = 0;
  const rows = list.map(function (t) {
    total = Model.round2(total + t.amount);
    const m = Data.merchant(t.merchantId);
    return {
      title: m ? m.name : 'تاجر محذوف',
      sub: Model.fmtDateShort(t.date) + (t.method ? ' • ' + t.method : '') + (t.note ? ' • ' + t.note : ''),
      amount: Model.money(t.amount, false), sign: '+', cls: 't-payment', av: 'b-payment', icon: 'down',
      act: 'openTxFromList', id: t.id
    };
  });
  listSheet({ title: 'المدفوعات' + (sc.label ? ' — ' + sc.label : ''), rows: rows, total: total, totalCls: 't-payment',
    countLabel: 'دفعة', emptyTitle: 'مفيش مدفوعات', emptyText: 'كل دفعة تسجّلها للتاجر هتظهر هنا.' });
}

function sheetDues() {
  const list = Model.merchantsSorted('due', '');
  const rows = list.filter(function (m) { return Math.abs(m._due) > 0.001; }).map(function (m) {
    const pos = Model.position(m._due);
    return {
      title: m.name, sub: (m.phone || 'بدون رقم') + ' • ' + pos.full,
      amount: Model.money(m._due, false), sign: '', cls: pos.cls, av: 'b-due', icon: 'users',
      act: 'openMerchantFromList', id: m.id
    };
  });
  const total = Model.round2(list.reduce(function (a, m) { return a + m._due; }, 0));
  listSheet({ title: 'المستحق للتجار', rows: rows, total: total, totalCls: total < 0 ? 't-due' : 't-payment',
    totalLabel: 'الصافي', countLabel: 'تاجر', emptyTitle: 'مفيش مستحقات', emptyText: 'كل الحسابات مسددة.' });
}

function sheetExpenses(scope, kind) {
  const sc = parseScope(scope);
  const wantIncome = kind === 'income';
  const list = Data.expenses.filter(function (e) {
    if (Model.inRange(e.date, sc.from, sc.to) === false) return false;
    return wantIncome ? e.kind === 'income' : e.kind !== 'income';
  }).sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  let total = 0;
  const rows = list.map(function (e) {
    total = Model.round2(total + e.amount);
    const c = Data.category(e.categoryId);
    return {
      title: c ? c.name : 'بدون تصنيف', sub: Model.fmtDateShort(e.date) + (e.note ? ' • ' + e.note : ''),
      amount: Model.money(e.amount, false), sign: wantIncome ? '+' : '−',
      cls: wantIncome ? 't-income' : 't-expense', av: wantIncome ? 'b-income' : 'b-expense', icon: wantIncome ? 'up' : 'tag',
      act: 'openExpenseFromList', id: e.id
    };
  });
  listSheet({ title: (wantIncome ? 'الدخل' : 'المصروفات') + (sc.label ? ' — ' + sc.label : ''), rows: rows, total: total,
    totalCls: wantIncome ? 't-income' : 't-expense', countLabel: 'عملية',
    emptyTitle: wantIncome ? 'مفيش دخل مسجّل' : 'مفيش مصروفات', emptyText: 'سجّل عملياتك وهتظهر هنا.' });
}

function cashRowHtml(r) {
  const pos = r.amount >= 0;
  const act = r.ref === 'payment' ? 'openTxFromList' : 'openExpenseFromList';
  return '<div class="item" data-act="' + act + '" data-id="' + esc(r.id) + '">' +
    '<div class="av ' + (pos ? 'b-income' : 'b-expense') + '">' + ico(pos ? 'up' : 'down') + '</div>' +
    '<div class="mid"><b>' + esc(r.label) + '</b><small>' + esc(Model.fmtDateShort(r.date) + (r.note ? ' • ' + r.note : '')) + '</small></div>' +
    '<div class="end"><span class="amt ' + (pos ? 't-payment' : 't-due') + '">' + (pos ? '+' : '−') + Model.money(Math.abs(r.amount), false) + '</span>' +
    '<small>الرصيد: ' + Model.money(r.balance, false) + '</small></div></div>';
}

/* ================= شاشة الحساب ================= */
function screenAccount() {
  const mk = S.aMonth || S.month;
  const range = Model.monthRange(mk);
  const all = Model.cashStatement(null, null);
  const ms = Model.cashStatement(range.from, range.to);
  const open = Model.cashOpening();
  let h = '<div class="screen">';
  h += '<div class="card acct">' +
    '<div class="small muted">رصيد الحساب دلوقتي</div>' +
    '<div class="acct-val ' + (all.closing < -0.001 ? 't-due' : 't-payment') + '">' + Model.money(all.closing) + '</div>' +
    '<div class="summary" style="margin-top:10px;grid-template-columns:1fr 1fr">' +
    '<div class="box"><small>إجمالي الداخل</small><b class="t-payment">+' + Model.money(Model.round2(all.in + open), false) + '</b></div>' +
    '<div class="box"><small>إجمالي الخارج</small><b class="t-due">−' + Model.money(all.out, false) + '</b></div>' +
    '</div>' +
    '<div class="row-between" style="margin-top:10px"><span class="small muted">رصيد افتتاحي: <b>' + Model.money(open) + '</b></span>' +
    '<button class="link" data-act="cashOpeningForm">تعديل</button></div>' +
    '</div>';
  h += '<div class="grid2" style="margin-top:10px">' +
    '<button class="btn primary sm" data-act="addMoney">' + ico('up') + ' أضف فلوس</button>' +
    '<button class="btn sm" data-act="newExpense">' + ico('wallet') + ' مصروف / سحب</button>' +
    '</div>';
  h += '<div class="sec-title"><h2>كشف الحساب</h2><span class="small muted">' + esc(Model.monthLabel(mk)) + '</span></div>';
  h += '<div class="row-between" style="margin-bottom:8px">' +
    '<button class="icon-btn" data-act="acctPrev" aria-label="الشهر السابق">' + ico('right') + '</button>' +
    '<div class="small muted">داخل <b class="t-payment">+' + Model.money(ms.in, false) + '</b> • خارج <b class="t-due">−' + Model.money(ms.out, false) + '</b></div>' +
    '<button class="icon-btn" data-act="acctNext" aria-label="الشهر التالي">' + ico('left') + '</button>' +
    '</div>';
  if (!ms.rows.length) {
    h += emptyState(Charts.art.money, 'مفيش حركة الشهر ده', 'أضف فلوس للحساب (زي المرتب) أو سجّل مصروف، وكل حاجة بتتخصم أول بأول.', 'addMoney', 'أضف فلوس');
  } else {
    h += '<div class="list">' + ms.rows.slice().reverse().map(cashRowHtml).join('') + '</div>';
  }
  h += '<div class="card" style="margin-top:12px"><div class="row-between"><span class="muted small">رصيد آخر الشهر</span>' +
    '<b class="' + (ms.closing < -0.001 ? 't-due' : 't-payment') + '">' + Model.money(ms.closing) + '</b></div></div>';
  h += '<button class="btn wide sm" style="margin-top:10px" data-act="openPeriod">' + ico('calendar') + ' كشف حساب بفترة مخصصة</button>';
  h += '<div class="small muted center" style="margin-top:10px">المدفوعات للتجار والمصروفات بتتخصم من الحساب أول بأول.</div>';
  h += '</div>';
  return h;
}

/* ================= كشف حساب فترة ================= */
function screenPeriod() {
  const from = S.pFrom || Model.monthRange(S.month).from;
  const to = S.pTo || Model.today();
  const s = Model.statsIn(from, to);
  const cash = Model.cashStatement(from, to);
  const txList = Data.tx.filter(function (t) { return Model.inRange(t.date, from, to); })
    .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  const expList = Data.expenses.filter(function (e) { return Model.inRange(e.date, from, to); })
    .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : 0; });
  const bad = from > to;
  let h = '<div class="screen">';
  h += '<div class="card"><div class="field-row">' +
    '<div class="field"><label>من</label><input id="pFrom" type="date" value="' + esc(from) + '"></div>' +
    '<div class="field"><label>إلى</label><input id="pTo" type="date" value="' + esc(to) + '"></div></div>' +
    '<button class="btn wide primary sm" data-act="applyPeriod">اعرض الكشف</button>' +
    (bad ? '<div class="small t-due" style="margin-top:8px">التاريخ «من» بعد «إلى»</div>' : '') +
    '<div class="chips" style="margin-top:10px;padding:0">' +
    '<button class="chip" data-act="periodQuick" data-id="month">الشهر ده</button>' +
    '<button class="chip" data-act="periodQuick" data-id="last30">آخر ٣٠ يوم</button>' +
    '<button class="chip" data-act="periodQuick" data-id="year">السنة دي</button>' +
    '</div></div>';

  h += '<div class="grid2" style="margin-top:10px">' +
    stat('المشتريات', Model.money(s.purchases), 'b-purchase', 'box', '', '', 'listPurchases', 'p:' + from + '|' + to) +
    stat('المدفوعات', Model.money(s.payments), 'b-payment', 'down', '', '', 'listPayments', 'p:' + from + '|' + to) +
    stat('المرتجعات', Model.money(s.returns), 'b-income', 'refresh', 'خصومات: ' + Model.money(s.discounts)) +
    stat('المصروفات', Model.money(s.expenses), 'b-expense', 'wallet', 'الدخل: ' + Model.money(s.income), '', 'listExpenses', 'p:' + from + '|' + to) +
    '</div>';

  h += '<div class="card" style="margin-top:12px">' +
    '<div class="row-between"><span class="muted small">صافي الفترة (دخل − مصروف)</span>' +
    '<b class="' + (s.net >= 0 ? 't-payment' : 't-due') + '">' + Model.money(s.net) + '</b></div>' +
    '<div class="hr"></div>' +
    '<div class="row-between"><span class="muted small">الرصيد أول الفترة</span><b>' + Model.money(cash.opening) + '</b></div>' +
    '<div class="row-between" style="margin-top:6px"><span class="muted small">داخل الفترة</span><b class="t-payment">+' + Model.money(cash.in, false) + '</b></div>' +
    '<div class="row-between" style="margin-top:6px"><span class="muted small">خارج الفترة</span><b class="t-due">−' + Model.money(cash.out, false) + '</b></div>' +
    '<div class="hr"></div>' +
    '<div class="row-between"><span class="muted small">الرصيد آخر الفترة</span><b class="' + (cash.closing < -0.001 ? 't-due' : 't-payment') + '">' + Model.money(cash.closing) + '</b></div>' +
    '</div>';

  h += '<div class="sec-title"><h2>عمليات التجار</h2><span class="small muted">' + txList.length + '</span></div>';
  if (!txList.length) h += '<div class="card tight small muted center">مفيش عمليات في الفترة</div>';
  else h += '<div class="card tight"><div class="stmt">' + txList.map(function (t) {
    const m = Data.merchant(t.merchantId);
    const d = Model.txDelta(t);
    const color = t.type === 'purchase' ? 'var(--purchase)' : 'var(--payment)';
    return '<div class="r" data-act="openTxFromList" data-id="' + esc(t.id) + '"><span class="d" style="background:' + color + '"></span>' +
      '<div class="n"><b>' + esc((m ? m.name : 'تاجر محذوف') + ' — ' + d.label) + '</b><small>' + esc(Model.fmtDateShort(t.date)) + '</small></div>' +
      '<div class="v"><span style="color:' + color + '">' + (d.delta >= 0 ? '+' : '−') + Model.money(Math.abs(d.delta), false) + '</span></div></div>';
  }).join('') + '</div></div>';

  h += '<div class="sec-title"><h2>المصروفات والدخل</h2><span class="small muted">' + expList.length + '</span></div>';
  if (!expList.length) h += '<div class="card tight small muted center">مفيش مصروفات في الفترة</div>';
  else h += '<div class="list">' + expList.map(function (e) {
    const c = Data.category(e.categoryId);
    const isInc = e.kind === 'income';
    return '<div class="item" data-act="openExpenseFromList" data-id="' + esc(e.id) + '">' +
      '<div class="av ' + (isInc ? 'b-income' : 'b-expense') + '">' + ico(isInc ? 'up' : 'tag') + '</div>' +
      '<div class="mid"><b>' + esc(c ? c.name : 'بدون تصنيف') + '</b><small>' + esc(Model.fmtDateShort(e.date) + (e.note ? ' • ' + e.note : '')) + '</small></div>' +
      '<div class="end"><span class="amt ' + (isInc ? 't-income' : 't-expense') + '">' + (isInc ? '+' : '−') + Model.money(e.amount, false) + '</span></div></div>';
  }).join('') + '</div>';

  h += '<div class="sec-title"><h2>تصدير الكشف</h2></div>';
  h += '<div class="grid2">' +
    '<button class="btn" data-act="exportPeriodPdf">' + ico('file') + ' PDF</button>' +
    '<button class="btn" data-act="exportPeriodXlsx">' + ico('sheet') + ' Excel</button>' +
    '</div>';
  h += '</div>';
  return h;
}

/* ================= شاشة التجار ================= */
function screenMerchants() {
  const list = Model.merchantsSorted(S.sortBy, S.q);
  let h = '<div class="screen">';
  h += '<div class="field" style="margin-bottom:10px"><input id="mq" type="search" placeholder="ابحث بالاسم أو التليفون أو العنوان" value="' + esc(S.q) + '"></div>';
  h += '<div class="chips">' +
    '<button class="chip ' + (S.sortBy === 'name' ? 'on' : '') + '" data-act="sortBy" data-id="name">الاسم</button>' +
    '<button class="chip ' + (S.sortBy === 'due' ? 'on' : '') + '" data-act="sortBy" data-id="due">المبلغ المستحق</button>' +
    '</div>';
  if (!list.length) {
    h += emptyState(Charts.art.merchants, S.q ? 'مفيش نتائج' : 'مفيش تجار لسه',
      S.q ? 'جرّب كلمة تانية أو امسح البحث.' : 'أضف تجارك وموردينك، وسجّل معاهم المشتريات والمدفوعات، والرصيد بيتحسب لوحده.',
      S.q ? '' : 'newMerchant', 'إضافة تاجر');
  } else {
    h += '<div class="list" style="margin-top:10px">' + list.map(function (m) {
      const due = m._due;
      return '<div class="item" data-act="openMerchant" data-id="' + esc(m.id) + '">' +
        '<div class="av">' + esc((m.name || '؟').trim().charAt(0)) + '</div>' +
        '<div class="mid"><b>' + esc(m.name) + '</b><small>' + esc(m.phone || 'بدون رقم') + (m.dueDate ? ' • سداد: ' + Model.fmtDateShort(m.dueDate) : '') + '</small></div>' +
        '<div class="end"><span class="amt ' + Model.position(due).cls + '">' + Model.money(due, false) + '</span>' +
        '<small>' + Model.position(due).label + '</small></div>' +
        '<span class="chev">' + ico('left') + '</span></div>';
    }).join('') + '</div>';
    h += '<div class="small muted center" style="margin-top:12px">' + list.length + ' تاجر</div>';
  }
  h += '</div>';
  h += '<button class="fab" data-act="newMerchant" aria-label="تاجر جديد">' + ico('plus') + '</button>';
  return h;
}

/* ================= ملف التاجر ================= */
function screenMerchant() {
  const m = Data.merchant(S.merchantId);
  if (!m) { return '<div class="screen">' + emptyState(Charts.art.merchants, 'التاجر مش موجود', 'يمكن اتحذف.', '', '') + '</div>'; }
  const t = Model.totals(m.id);
  const st = Model.statement(m.id, S.mFrom, S.mTo);
  const pos = Model.position(t.due);
  let h = '<div class="screen">';
  h += '<div class="card">' +
    '<div class="row-between" style="align-items:flex-start">' +
    '<div style="display:flex;gap:11px;align-items:center;min-width:0">' +
    '<div class="av" style="width:46px;height:46px;border-radius:14px;display:grid;place-items:center;background:var(--primary-soft);color:var(--primary);font-weight:700;font-size:18px">' + esc((m.name || '؟').charAt(0)) + '</div>' +
    '<div style="min-width:0"><div style="display:flex;align-items:center;gap:8px;flex-wrap:wrap">' +
    '<b style="font-size:16px">' + esc(m.name) + '</b>' +
    '<span class="net-badge ' + pos.cls + '">' + Model.money(t.due, false) + ' <small>' + pos.label + '</small></span></div>' +
    '<div class="small muted">' + esc(m.phone || 'بدون رقم') + (m.address ? ' • ' + esc(m.address) : '') + '</div></div></div>' +
    '<div style="display:flex;gap:4px">' +
    (m.phone ? '<button class="icon-btn" data-act="callMerchant" data-id="' + esc(m.id) + '" aria-label="اتصال">' + ico('phone') + '</button>' : '') +
    '<button class="icon-btn" data-act="merchantMenu" data-id="' + esc(m.id) + '" aria-label="خيارات">' + ico('settings') + '</button>' +
    '</div></div>' +
    (m.notes ? '<div class="inline-note" style="margin:10px 0 0">' + esc(m.notes) + '</div>' : '') +
    '<div class="summary" style="grid-template-columns:1fr 1fr">' +
    '<div class="box tap" data-act="listPayments" data-id="m:' + esc(m.id) + '"><small>إجمالي المدفوعات</small><b class="t-payment">+' + Model.money(t.payments, false) + '</b></div>' +
    '<div class="box tap" data-act="listPurchases" data-id="m:' + esc(m.id) + '"><small>إجمالي المشتريات</small><b class="t-purchase">−' + Model.money(t.purchases, false) + '</b></div>' +
    '</div>' +
    '<div class="small muted" style="margin-top:8px">' +
    'مرتجعات <b class="t-payment">+' + Model.money(t.returns, false) + '</b> • ' +
    'خصومات <b class="t-payment">+' + Model.money(t.discounts, false) + '</b> • ' +
    'رصيد افتتاحي <b class="t-purchase">−' + Model.money(t.opening, false) + '</b></div>' +
    (m.dueDate ? '<div class="badge ' + (new Date(m.dueDate) < new Date(Model.today()) && t.due > 0 ? 'due' : '') + '" style="margin-top:8px">' + ico('calendar') + ' موعد السداد: ' + Model.fmtDate(m.dueDate) + '</div>' : '') +
    '</div>';

  h += '<div class="grid2" style="margin-top:10px">' +
    '<button class="btn sm" data-act="newPurchaseFor" data-id="' + esc(m.id) + '">' + ico('receipt') + ' فاتورة شراء</button>' +
    '<button class="btn sm" data-act="newPaymentFor" data-id="' + esc(m.id) + '">' + ico('down') + ' دفعة</button>' +
    '</div>';

  h += '<div class="tabs">' +
    '<button class="' + (S.mTab === 'purchases' ? 'on' : '') + '" data-act="mTab" data-id="purchases">المشتريات (' + Model.merchantTx(m.id, 'purchase').length + ')</button>' +
    '<button class="' + (S.mTab === 'payments' ? 'on' : '') + '" data-act="mTab" data-id="payments">المدفوعات (' + Model.merchantTx(m.id, 'payment').length + ')</button>' +
    '<button class="' + (S.mTab === 'statement' ? 'on' : '') + '" data-act="mTab" data-id="statement">كشف الحساب</button>' +
    '</div>';

  if (S.mTab === 'purchases') {
    const list = Model.merchantTx(m.id, 'purchase').slice().reverse();
    h += list.length ? '<div class="list">' + list.map(function (x) {
      return '<div class="item" data-act="openTx" data-id="' + esc(x.id) + '">' +
        '<div class="av b-purchase">' + ico('receipt') + '</div>' +
        '<div class="mid"><b>' + (x.invoiceNo ? 'فاتورة #' + esc(x.invoiceNo) : 'فاتورة شراء') + '</b>' +
        '<small>' + esc(Model.fmtDateShort(x.date)) + ' • ' + (x.items || []).length + ' صنف' + (x.discount ? ' • خصم ' + Model.money(x.discount, false) : '') + '</small>' +
        ((x.items || []).length ? '<small class="items-line">' + esc((x.items || []).map(function (i) { return i.name; }).join('، ')) + '</small>' : '') + '</div>' +
        '<div class="end"><span class="amt t-purchase">−' + Model.money(x.amount, false) + '</span>' +
        (x.imageId ? '<small>' + ico('file') + ' مرفق</small>' : '') + '</div></div>';
    }).join('') + '</div>' : emptyState(Charts.art.receipts, 'مفيش مشتريات', 'سجّل أول فاتورة شراء من التاجر ده.', 'newPurchaseFor', 'فاتورة شراء');
  } else if (S.mTab === 'payments') {
    const list = Model.merchantTx(m.id, 'payment').slice().reverse();
    h += list.length ? '<div class="list">' + list.map(function (x) {
      return '<div class="item" data-act="openTx" data-id="' + esc(x.id) + '">' +
        '<div class="av b-payment">' + ico('down') + '</div>' +
        '<div class="mid"><b>دفعة' + (x.method ? ' — ' + esc(x.method) : '') + '</b>' +
        '<small>' + esc(Model.fmtDateShort(x.date)) + (x.note ? ' • ' + esc(x.note) : '') + '</small></div>' +
        '<div class="end"><span class="amt t-payment">+' + Model.money(x.amount, false) + '</span></div></div>';
    }).join('') + '</div>' : emptyState(Charts.art.money, 'مفيش مدفوعات', 'سجّل دفعة للتاجر ده عشان الرصيد يقل.', 'newPaymentFor', 'تسجيل دفعة');
  } else {
    const hasRange = !!(S.mFrom || S.mTo);
    h += '<div class="row-between" style="margin-bottom:8px"><span class="small muted">' +
      (hasRange ? 'من ' + (S.mFrom ? Model.fmtDateShort(S.mFrom) : 'البداية') + ' إلى ' + (S.mTo ? Model.fmtDateShort(S.mTo) : 'النهاردة') : 'كل الفترة') +
      '</span><button class="link" data-act="stmtRange" data-id="' + esc(m.id) + '">' + (hasRange ? 'تغيير الفترة' : 'تصفية بالفترة') + '</button></div>';
    h += '<div class="card tight"><div class="stmt">' + st.rows.slice().reverse().map(function (r) {
      const isOpening = r.type === 'opening' || r.type === 'carry';
      const color = r.type === 'purchase' ? 'var(--purchase)' : (r.amount >= 0 ? 'var(--payment)' : 'var(--muted)');
      const items = (r.type === 'purchase' && r.items && r.items.length)
        ? '<div class="items-mini">' + r.items.map(function (it) {
            return '<div class="im"><span class="nm">' + esc(it.name) + '</span><span class="vl">' + it.qty + ' × ' + Model.money(it.unitPrice, false) + ' = ' + Model.money(it.total, false) + '</span></div>';
          }).join('') + (r.discount ? '<div class="im disc"><span class="nm">خصم الفاتورة</span><span class="vl">−' + Model.money(r.discount, false) + '</span></div>' : '') + '</div>'
        : '';
      return '<div class="r"><span class="d" style="background:' + color + '"></span>' +
        '<div class="n"><b>' + esc(r.label) + '</b><small>' + esc(Model.fmtDateShort(r.date)) + (r.note ? ' • ' + esc(r.note) : '') + '</small>' + items + '</div>' +
        '<div class="v">' + (isOpening ? '' : '<span style="color:' + color + '">' + (r.amount >= 0 ? '+' : '−') + Model.money(Math.abs(r.amount), false) + '</span>') +
        '<small>الرصيد: <span dir="ltr" style="unicode-bidi:isolate">' + Model.money(r.balance, false) + '</span></small></div></div>';
    }).join('') + '</div></div>';
    h += '<button class="btn wide sm" style="margin-top:10px" data-act="exportStatement" data-id="' + esc(m.id) + '">' + ico('download') + ' تصدير كشف الحساب PDF</button>';
  }

  h += '<div class="grid2" style="margin-top:10px">' +
    '<button class="btn sm" data-act="newReturnFor" data-id="' + esc(m.id) + '">' + ico('refresh') + ' مرتجع / خصم</button>' +
    '<button class="btn sm" data-act="setDueDate" data-id="' + esc(m.id) + '">' + ico('calendar') + ' موعد السداد</button>' +
    '</div>';
  h += '</div>';
  if (S.mTab !== 'statement') {
    h += '<button class="fab" data-act="newPurchaseFor" data-id="' + esc(m.id) + '" aria-label="فاتورة شراء">' + ico('plus') + '</button>';
  }
  return h;
}

/* ================= شاشة المصروفات ================= */
function screenExpenses() {
  const mk = S.month;
  const range = Model.monthRange(mk);
  const list = Data.expenses.filter(function (e) { return Model.inRange(e.date, range.from, range.to); })
    .filter(function (e) { return S.kind === 'all' || (S.kind === 'expense' ? e.kind !== 'income' : e.kind === 'income'); })
    .sort(function (a, b) { return a.date < b.date ? 1 : a.date > b.date ? -1 : (String(a.createdAt) < String(b.createdAt) ? 1 : -1); });
  const monthAll = Data.expenses.filter(function (e) { return Model.inRange(e.date, range.from, range.to); });
  let exp = 0, inc = 0;
  monthAll.forEach(function (e) { if (e.kind === 'income') inc += Model.round2(e.amount); else exp += Model.round2(e.amount); });
  const budget = Number(Data.settings.budget || 0);
  const cats = {};
  monthAll.forEach(function (e) { if (e.kind !== 'income') cats[e.categoryId] = (cats[e.categoryId] || 0) + Model.round2(e.amount); });
  const catList = Object.keys(cats).map(function (id) {
    const c = Data.category(id);
    return { id: id, label: c ? c.name : 'بدون تصنيف', value: cats[id] };
  }).sort(function (a, b) { return b.value - a.value; });

  let h = '<div class="screen">';
  h += '<div class="row-between" style="margin-bottom:10px">' +
    '<button class="icon-btn" data-act="monthPrev" aria-label="الشهر السابق">' + ico('right') + '</button>' +
    '<b style="font-size:15px">' + esc(Model.monthLabel(mk)) + '</b>' +
    '<button class="icon-btn" data-act="monthNext" aria-label="الشهر التالي">' + ico('left') + '</button>' +
    '</div>';
  h += '<div class="seg" style="margin-bottom:12px">' +
    '<button class="' + (S.kind === 'all' ? 'on' : '') + '" data-act="expKind" data-id="all">الكل</button>' +
    '<button class="' + (S.kind === 'expense' ? 'on' : '') + '" data-act="expKind" data-id="expense">مصروف</button>' +
    '<button class="' + (S.kind === 'income' ? 'on' : '') + '" data-act="expKind" data-id="income">دخل</button>' +
    '</div>';
  h += '<div class="grid2">' +
    stat('الدخل', Model.money(inc), 'b-income', 'up', 'الشهر ده', '', 'listIncome', mk) +
    stat('المصروف', Model.money(exp), 'b-expense', 'down', 'الشهر ده', '', 'listExpenses', mk) +
    '</div>';
  h += '<div class="card tap" data-act="openAccount" style="margin-top:10px"><div class="row-between"><b style="font-size:14px">رصيد الحساب</b>' +
    '<b class="' + (inc - exp >= 0 ? 't-payment' : 't-due') + '" style="direction:ltr;unicode-bidi:isolate">' + Model.money(inc - exp) + '</b></div>' +
    (budget ? '<div class="hr"></div><div class="row-between small"><span class="muted">الميزانية الشهرية</span><b>' + Model.money(budget) + '</b></div>' + Charts.budgetBar(exp, budget) : '') +
    '</div>';
  if (catList.length) {
    h += '<div class="sec-title"><h2>حسب التصنيف</h2><button class="link" data-act="newCategory">تصنيف جديد</button></div>';
    h += '<div class="card tight">' + Charts.donut(catList) + '</div>';
  }
  h += '<div class="sec-title"><h2>العمليات</h2><span class="small muted">' + list.length + '</span></div>';
  if (!list.length) {
    h += emptyState(Charts.art.money, 'مفيش عمليات الشهر ده', 'سجّل مصروفاتك اليومية والدخل، وتابع الميزانية.', 'newExpense', 'تسجيل مصروف');
  } else {
    let lastDate = '';
    h += '<div class="list">';
    list.forEach(function (e) {
      if (e.date !== lastDate) {
        lastDate = e.date;
        h += '<div class="small muted" style="margin:6px 4px 0">' + esc(Model.dayName(e.date) + ' ' + Model.fmtDateShort(e.date)) + '</div>';
      }
      const c = Data.category(e.categoryId);
      const isInc = e.kind === 'income';
      h += '<div class="item" data-act="openExpense" data-id="' + esc(e.id) + '">' +
        '<div class="av ' + (isInc ? 'b-income' : 'b-expense') + '">' + ico(isInc ? 'up' : 'tag') + '</div>' +
        '<div class="mid"><b>' + esc(c ? c.name : 'بدون تصنيف') + '</b><small>' + esc(e.note || (isInc ? 'دخل' : 'مصروف')) + '</small></div>' +
        '<div class="end"><span class="amt ' + (isInc ? 't-income' : 't-expense') + '">' + (isInc ? '+' : '−') + Model.money(e.amount, false) + '</span></div></div>';
    });
    h += '</div>';
  }
  h += '</div>';
  h += '<button class="fab" data-act="newExpense" aria-label="مصروف جديد">' + ico('plus') + '</button>';
  return h;
}

/* ================= التقارير ================= */
function currentPeriod() {
  if (S.period === 'day') {
    return { from: Model.today(), to: Model.today(), label: 'تقرير يومي — ' + Model.fmtDate(Model.today()) };
  }
  if (S.period === 'year') {
    const y = S.reportYear;
    return { from: y + '-01-01', to: y + '-12-31', label: 'تقرير سنوي — ' + y };
  }
  if (S.period === 'custom') {
    const f = S.from || Model.monthRange(S.month).from, t = S.to || Model.today();
    return { from: f, to: t, label: 'من ' + Model.fmtDateShort(f) + ' إلى ' + Model.fmtDateShort(t) };
  }
  const r = Model.monthRange(S.reportMonth);
  return { from: r.from, to: r.to, label: 'تقرير شهري — ' + Model.monthLabel(S.reportMonth) };
}

function screenReports() {
  const p = currentPeriod();
  const s = Model.statsIn(p.from, p.to);
  const series = Model.monthsSeries(6, S.period === 'year' ? S.reportYear + '-12' : Model.monthKey(p.to));
  const cats = Object.keys(s.byCat).map(function (id) {
    const c = Data.category(id);
    return { label: c ? c.name : 'بدون تصنيف', value: s.byCat[id] };
  }).sort(function (a, b) { return b.value - a.value; });
  const byM = Object.keys(s.byMerchant).map(function (id) {
    const m = Data.merchant(id);
    return { m: m, name: m ? m.name : 'تاجر محذوف', v: s.byMerchant[id] };
  }).sort(function (a, b) { return b.v - a.v; });

  let h = '<div class="screen">';
  h += '<div class="seg" style="margin-bottom:10px">' +
    ['day:يومي', 'month:شهري', 'year:سنوي', 'custom:مخصص'].map(function (x) {
      const k = x.split(':')[0], l = x.split(':')[1];
      return '<button class="' + (S.period === k ? 'on' : '') + '" data-act="period" data-id="' + k + '">' + l + '</button>';
    }).join('') + '</div>';

  if (S.period === 'month') {
    h += '<div class="row-between" style="margin-bottom:10px">' +
      '<button class="icon-btn" data-act="reportPrev">' + ico('right') + '</button>' +
      '<b>' + esc(Model.monthLabel(S.reportMonth)) + '</b>' +
      '<button class="icon-btn" data-act="reportNext">' + ico('left') + '</button></div>';
  } else if (S.period === 'year') {
    h += '<div class="row-between" style="margin-bottom:10px">' +
      '<button class="icon-btn" data-act="yearPrev">' + ico('right') + '</button>' +
      '<b>' + esc(S.reportYear) + '</b>' +
      '<button class="icon-btn" data-act="yearNext">' + ico('left') + '</button></div>';
  } else if (S.period === 'custom') {
    h += '<div class="field-row"><div class="field"><label>من</label><input id="rFrom" type="date" value="' + esc(S.from || Model.monthRange(S.month).from) + '"></div>' +
      '<div class="field"><label>إلى</label><input id="rTo" type="date" value="' + esc(S.to || Model.today()) + '"></div></div>' +
      '<button class="btn wide sm" data-act="applyRange">تطبيق الفترة</button>';
  }

  const pScope = 'p:' + p.from + '|' + p.to;
  h += '<div class="grid2" style="margin-top:4px">' +
    stat('المشتريات', Model.money(s.purchases), 'b-purchase', 'box', '', '', 'listPurchases', pScope) +
    stat('المدفوعات', Model.money(s.payments), 'b-payment', 'down', '', '', 'listPayments', pScope) +
    stat('المرتجعات', Model.money(s.returns), 'b-income', 'refresh', 'خصومات: ' + Model.money(s.discounts)) +
    stat('المصروفات', Model.money(s.expenses), 'b-expense', 'wallet', 'الدخل: ' + Model.money(s.income), '', 'listExpenses', pScope) +
    '</div>';
  h += '<button class="btn wide sm" style="margin-top:10px" data-act="openPeriod">' + ico('calendar') + ' كشف حساب الفترة بالتفاصيل</button>';

  h += '<div class="card" style="margin-top:12px"><div class="row-between"><b style="font-size:14px">صافي الفترة</b>' +
    '<b class="' + (s.net >= 0 ? 't-payment' : 't-due') + '" style="direction:ltr;unicode-bidi:isolate">' + Model.money(s.net) + '</b></div>' +
    '<div class="small muted">إجمالي الدخل ناقص المصروفات الشخصية في الفترة</div></div>';

  h += '<div class="sec-title"><h2>آخر ٦ شهور</h2></div><div class="card" style="color:var(--muted)">' +
    (series.some(function (x) { return x.purchases || x.payments; }) ? Charts.bars(series) : '<div class="center small muted" style="padding:18px 0">مفيش حركة في الشهور الأخيرة</div>') + '</div>';

  if (cats.length) {
    h += '<div class="sec-title"><h2>المصروفات حسب التصنيف</h2></div><div class="card">' + Charts.donut(cats) + '</div>';
  }
  if (byM.length) {
    h += '<div class="sec-title"><h2>مشتريات التجار في الفترة</h2></div><div class="card tight"><div class="stmt">' +
      byM.map(function (x) {
        const tt = x.m ? Model.totals(x.m.id) : null;
        return '<div class="r"><span class="d" style="background:var(--purchase)"></span><div class="n"><b>' + esc(x.name) + '</b>' +
          '<small>' + (tt ? Model.money(tt.due) + ' ' + Model.position(tt.due).label : '') + '</small></div>' +
          '<div class="v">' + Model.money(x.v, false) + '</div></div>';
      }).join('') + '</div></div>';
  }

  h += '<div class="sec-title"><h2>تصدير التقرير</h2></div>';
  h += '<div class="grid2">' +
    '<button class="btn" data-act="exportPdf">' + ico('file') + ' PDF</button>' +
    '<button class="btn" data-act="exportXlsx">' + ico('sheet') + ' Excel</button>' +
    '</div>';
  h += '<button class="btn wide sm" style="margin-top:8px" data-act="exportPdfShare">' + ico('share') + ' مشاركة التقرير PDF</button>';
  h += '<div class="small muted center" style="margin-top:8px">التصدير بيشتغل بدون إنترنت — الملفات بتتحفظ على جهازك.</div>';
  h += '</div>';
  return h;
}

/* ================= الإعدادات ================= */
function screenSettings() {
  const st = Data.settings;
  const theme = st.theme || 'auto';
  const native = !!(window.AndroidMasrofaty && window.AndroidMasrofaty.platform);
  let h = '<div class="screen">';
  h += '<div class="sec-title"><h2>المظهر</h2></div>';
  h += '<div class="card"><div class="seg">' +
    [['light', 'فاتح'], ['dark', 'ليلي'], ['auto', 'تلقائي']].map(function (x) {
      return '<button class="' + (theme === x[0] ? 'on' : '') + '" data-act="theme" data-id="' + x[0] + '">' + x[1] + '</button>';
    }).join('') + '</div></div>';

  h += '<div class="sec-title"><h2>العملة والميزانية</h2></div>';
  h += '<div class="card">' +
    '<div class="field"><label>العملة</label><input id="setCurrency" value="' + esc(st.currency || 'ج.م') + '" placeholder="ج.م"></div>' +
    '<div class="field"><label>الميزانية الشهرية للمصروفات</label>' + inputNum('setBudget', st.budget || '', 'مثال: 5000') + '<div class="hint">سيبها فاضية لو مش عايز ميزانية</div></div>' +
    '<div class="field"><label>تذكير قبل موعد السداد بعدد أيام</label>' + inputNum('setRemind', st.remindDays || 3) + '</div>' +
    '<button class="btn wide primary" data-act="saveSettings">حفظ الإعدادات</button>' +
    '</div>';

  h += '<div class="sec-title"><h2>الحماية</h2></div>';
  h += '<div class="card">' +
    '<div class="row-between" style="padding:4px 0"><div><b style="font-size:14px">قفل التطبيق برقم سري</b><div class="small muted">' + (st.pinHash ? 'مفعّل' : 'غير مفعّل') + '</div></div>' +
    '<button class="btn sm ' + (st.pinHash ? 'danger' : 'primary') + '" data-act="pinToggle">' + (st.pinHash ? 'إلغاء' : 'تفعيل') + '</button></div>' +
    (st.pinHash ? '<div class="hr"></div><button class="btn wide sm" data-act="pinChange">تغيير الرقم السري</button>' : '') +
    (native ? '<div class="hr"></div><div class="row-between" style="padding:4px 0"><div><b style="font-size:14px">فتح ببصمة / قفل الجهاز</b><div class="small muted">' + (st.bio ? 'مفعّل' : 'غير مفعّل') + '</div></div>' +
      '<button class="btn sm" data-act="bioToggle">' + (st.bio ? 'إلغاء' : 'تفعيل') + '</button></div>' : '') +
    '</div>';

  h += '<div class="sec-title"><h2>النسخ الاحتياطي</h2></div>';
  h += '<div class="card">' +
    '<div class="small muted" style="margin-bottom:10px">نسخة كاملة من بياناتك في ملف JSON — تحفظها على الهاتف أو السحابة وترجعها في أي وقت.</div>' +
    '<div class="grid2"><button class="btn" data-act="backup">' + ico('download') + ' تصدير نسخة</button>' +
    '<button class="btn" data-act="restore">' + ico('upload') + ' استعادة</button></div>' +
    '<input id="restoreFile" type="file" accept="application/json,.json" style="display:none">' +
    '<div class="small muted" style="margin-top:10px">آخر نسخة: ' + (st.lastBackup ? esc(Model.fmtDateTime(st.lastBackup)) : 'مفيش') + '</div>' +
    '</div>';

  h += '<div class="sec-title"><h2>عن التطبيق</h2></div>';
  h += '<div class="card">' +
    '<div class="row-between"><span class="muted small">الإصدار</span><b class="small">' + esc(window.APP_VERSION || '1.0.0') + '</b></div>' +
    '<div class="row-between" style="margin-top:8px"><span class="muted small">التخزين</span><b class="small">' + Data.merchants.length + ' تاجر • ' + Data.tx.length + ' عملية • ' + Data.expenses.length + ' مصروف</b></div>' +
    (native ? '<div class="hr"></div><button class="btn wide" data-act="openWeb">' + ico('cloud') + ' فتح الويب</button>' : '') +
    '<div class="hr"></div><button class="btn wide danger" data-act="wipe">حذف كل البيانات</button>' +
    '<div class="small muted center" style="margin-top:10px">مصروفاتى — بياناتك على جهازك فقط، مفيش أي رفع لأي سيرفر.</div>' +
    '</div>';
  h += '</div>';
  return h;
}

/* ================= البحث ================= */
function screenSearch() {
  const r = Model.search(S.q);
  let h = '<div class="screen">';
  h += '<div class="field"><input id="sq" type="search" placeholder="ابحث في التجار، الأصناف، الفواتير، العمليات" value="' + esc(S.q) + '" autofocus></div>';
  if (!S.q.trim()) {
    h += '<div class="empty">' + Charts.art.chart + '<b>ابحث في كل حاجة</b><p>اكتب اسم تاجر أو صنف أو رقم فاتورة أو مبلغ، وهتلاقي كل العمليات المرتبطة.</p></div>';
  } else if (!r.merchants.length && !r.tx.length && !r.expenses.length) {
    h += emptyState(Charts.art.chart, 'مفيش نتائج', 'جرّب كلمة تانية أو رقم أقل.', '', '');
  } else {
    if (r.merchants.length) {
      h += '<div class="sec-title"><h2>تجار</h2><span class="small muted">' + r.merchants.length + '</span></div><div class="list">' +
        r.merchants.map(function (m) {
          const t = Model.totals(m.id);
          return '<div class="item" data-act="openMerchant" data-id="' + esc(m.id) + '"><div class="av">' + esc((m.name || '؟').charAt(0)) + '</div>' +
            '<div class="mid"><b>' + esc(m.name) + '</b><small>' + esc(m.phone || '') + '</small></div>' +
            '<div class="end"><span class="amt ' + Model.position(t.due).cls + '">' + Model.money(t.due, false) + '</span></div></div>';
        }).join('') + '</div>';
    }
    if (r.tx.length) {
      h += '<div class="sec-title"><h2>عمليات</h2><span class="small muted">' + r.tx.length + '</span></div><div class="list">' +
        r.tx.map(function (t) {
          const m = Data.merchant(t.merchantId);
          const items = (t.items || []).map(function (i) { return i.name; }).filter(Boolean).join('، ');
          return '<div class="item" data-act="openTx" data-id="' + esc(t.id) + '">' +
            '<div class="av ' + (t.type === 'purchase' ? 'b-purchase' : 'b-payment') + '">' + ico(t.type === 'purchase' ? 'box' : 'down') + '</div>' +
            '<div class="mid"><b>' + esc(m ? m.name : 'تاجر محذوف') + '</b><small>' + esc(Model.fmtDateShort(t.date)) + (items ? ' • ' + esc(items) : '') + '</small></div>' +
            '<div class="end"><span class="amt">' + Model.money(t.amount, false) + '</span></div></div>';
        }).join('') + '</div>';
    }
    if (r.expenses.length) {
      h += '<div class="sec-title"><h2>مصروفات ودخل</h2><span class="small muted">' + r.expenses.length + '</span></div><div class="list">' +
        r.expenses.map(function (e) {
          const c = Data.category(e.categoryId);
          return '<div class="item" data-act="openExpense" data-id="' + esc(e.id) + '">' +
            '<div class="av ' + (e.kind === 'income' ? 'b-income' : 'b-expense') + '">' + ico('tag') + '</div>' +
            '<div class="mid"><b>' + esc(c ? c.name : 'بدون تصنيف') + '</b><small>' + esc(Model.fmtDateShort(e.date)) + (e.note ? ' • ' + esc(e.note) : '') + '</small></div>' +
            '<div class="end"><span class="amt">' + Model.money(e.amount, false) + '</span></div></div>';
        }).join('') + '</div>';
    }
  }
  h += '</div>';
  return h;
}

/* ================= النماذج ================= */
function upsert(arr, rec) {
  const i = arr.findIndex(function (x) { return x.id === rec.id; });
  if (i >= 0) arr[i] = rec; else arr.push(rec);
}
function removeById(arr, id) {
  const i = arr.findIndex(function (x) { return x.id === id; });
  if (i >= 0) arr.splice(i, 1);
}
function merchantOptions(selected) {
  return Data.merchants.map(function (m) {
    return '<option value="' + esc(m.id) + '"' + (m.id === selected ? ' selected' : '') + '>' + esc(m.name) + '</option>';
  }).join('');
}
function categoryOptions(kind, selected) {
  return Data.categories.filter(function (c) { return (c.kind || 'expense') === kind; }).map(function (c) {
    return '<option value="' + esc(c.id) + '"' + (c.id === selected ? ' selected' : '') + '>' + esc(c.name) + '</option>';
  }).join('');
}

function merchantForm(id) {
  const m = id ? Data.merchant(id) : null;
  const body =
    field('اسم التاجر *', inputText('fName', m ? m.name : '', 'مثال: شركة النور')) +
    field('رقم التليفون', inputText('fPhone', m ? m.phone : '', '01xxxxxxxxx', 'tel')) +
    field('العنوان', inputText('fAddress', m ? m.address : '', 'العنوان أو المنطقة')) +
    field('الرصيد الافتتاحي (اللي عليك للتاجر)', inputNum('fOpening', m ? m.openingBalance : '', '0'), 'المبلغ اللي عليك للتاجر قبل ما تبدأ تسجّل. لو هو اللي ليه عندك، اكتبه بالسالب.') +
    field('ملاحظات', '<textarea id="fNotes" placeholder="أي ملاحظات عن التاجر">' + esc(m ? m.notes : '') + '</textarea>');
  openSheet({
    title: m ? 'تعديل التاجر' : 'تاجر جديد',
    body: body,
    foot: '<button class="btn" data-act="closeSheet">إلغاء</button><button class="btn primary" data-act="saveMerchant" data-id="' + (m ? esc(m.id) : '') + '">حفظ</button>',
    after: function () { const n = $('#fName'); if (n) n.focus(); }
  });
}

function saveMerchant(id) {
  const name = val('fName');
  if (!name) { toast('اكتب اسم التاجر'); return; }
  const rec = {
    id: id || ('m' + Model.uid()),
    name: name,
    phone: val('fPhone'),
    address: val('fAddress'),
    notes: val('fNotes'),
    openingBalance: valNum('fOpening'),
    createdAt: id && Data.merchant(id) ? Data.merchant(id).createdAt : new Date().toISOString(),
    updatedAt: new Date().toISOString()
  };
  const old = id ? Data.merchant(id) : null;
  if (old) { rec.dueDate = old.dueDate || ''; rec.remindDays = old.remindDays || ''; }
  DB.put('merchants', rec).then(function () {
    upsert(Data.merchants, rec);
    closeSheet();
    toast(id ? 'اتعدّل التاجر' : 'اتضاف التاجر');
    render();
  });
}

function itemRowHtml(it) {
  it = it || { name: '', qty: 1, unitPrice: 0 };
  return '<div class="itrow" style="border:1px solid var(--line);border-radius:12px;padding:8px;margin-bottom:8px">' +
    '<div style="display:flex;gap:6px;align-items:center">' +
    '<input class="it-name" placeholder="اسم الصنف" value="' + esc(it.name || '') + '" style="flex:1;border:1px solid var(--line);border-radius:9px;padding:8px;background:var(--card2);font-family:inherit;font-size:14px">' +
    '<button type="button" class="icon-btn" data-act="delItem" aria-label="حذف الصنف">' + ico('x') + '</button></div>' +
    '<div style="display:flex;gap:8px;margin-top:7px">' +
    '<label style="flex:1"><span class="small muted">الكمية</span><input class="it-qty" type="number" inputmode="decimal" step="0.01" value="' + (it.qty || 1) + '" style="width:100%;border:1px solid var(--line);border-radius:9px;padding:7px;background:var(--card2);font-family:inherit;font-size:14px"></label>' +
    '<label style="flex:1"><span class="small muted">سعر الوحدة</span><input class="it-price" type="number" inputmode="decimal" step="0.01" value="' + (it.unitPrice || '') + '" style="width:100%;border:1px solid var(--line);border-radius:9px;padding:7px;background:var(--card2);font-family:inherit;font-size:14px"></label>' +
    '<label style="flex:1"><span class="small muted">الإجمالي</span><div class="it-total" style="padding:7px 0;font-weight:700;direction:ltr">0</div></label>' +
    '</div></div>';
}

function purchaseForm(merchantId, txId) {
  if (!Data.merchants.length) { toast('أضف تاجر الأول'); merchantForm(); return; }
  const tx = txId ? Data.tx.find(function (t) { return t.id === txId; }) : null;
  pendingImage = null;
  const mid = tx ? tx.merchantId : (merchantId || Data.merchants[0].id);
  const items = tx && tx.items && tx.items.length ? tx.items : [{ name: '', qty: 1, unitPrice: 0 }];
  const body =
    '<div class="field"><label>التاجر</label><select id="pMerchant">' + merchantOptions(mid) + '</select></div>' +
    '<div class="field-row">' +
    '<div class="field"><label>التاريخ</label>' + inputDate('pDate', tx ? tx.date : Model.today()) + '</div>' +
    '<div class="field"><label>رقم الفاتورة</label>' + inputText('pInvoice', tx ? tx.invoiceNo : '', 'اختياري') + '</div></div>' +
    '<div class="field"><label>الأصناف</label><div id="itemsBox">' + items.map(itemRowHtml).join('') + '</div>' +
    '<button type="button" class="btn wide sm" data-act="addItem">' + ico('plus') + ' إضافة صنف</button></div>' +
    '<div class="field-row">' +
    '<div class="field"><label>خصم على الفاتورة</label>' + inputNum('pDiscount', tx ? tx.discount : '', '0') + '</div>' +
    '<div class="field"><label>إجمالي الفاتورة</label><div id="pTotal" style="padding:11px 0;font-weight:700;font-size:16px;direction:ltr">0</div></div></div>' +
    field('ملاحظات', '<textarea id="pNote" placeholder="ملاحظات على الفاتورة">' + esc(tx ? tx.note : '') + '</textarea>') +
    imageFieldHtml(tx ? tx.imageId : null);
  openSheet({
    title: tx ? 'تعديل فاتورة شراء' : 'فاتورة شراء',
    body: body,
    foot: '<button class="btn" data-act="closeSheet">إلغاء</button><button class="btn primary" data-act="savePurchase" data-id="' + (tx ? esc(tx.id) : '') + '">حفظ</button>',
    after: function () {
      attachImageHandlers();
      const box = $('#itemsBox');
      box.addEventListener('input', calcPurchase);
      calcPurchase();
    }
  });
}

function calcPurchase() {
  let sum = 0;
  $$('#itemsBox .itrow').forEach(function (r) {
    const q = Model.num(r.querySelector('.it-qty').value);
    const p = Model.num(r.querySelector('.it-price').value);
    const t = Model.round2(q * p);
    r.querySelector('.it-total').textContent = Model.money(t, false);
    sum += t;
  });
  const d = Model.num($('#pDiscount') ? $('#pDiscount').value : 0);
  const total = Math.max(0, Model.round2(sum - d));
  const el = $('#pTotal');
  if (el) el.textContent = Model.money(total);
  return total;
}

async function savePurchase(id) {
  const items = [];
  $$('#itemsBox .itrow').forEach(function (r) {
    const name = r.querySelector('.it-name').value.trim();
    const qty = Model.num(r.querySelector('.it-qty').value);
    const price = Model.num(r.querySelector('.it-price').value);
    if (name || price) items.push({ name: name || 'صنف', qty: qty, unitPrice: price, total: Model.round2(qty * price) });
  });
  if (!items.length) { toast('أضف صنف واحد على الأقل'); return; }
  const discount = valNum('pDiscount');
  const total = Model.round2(items.reduce(function (a, i) { return a + i.total; }, 0) - discount);
  if (total < 0) { toast('الخصم أكبر من إجمالي الفاتورة'); return; }
  const old = id ? Data.tx.find(function (t) { return t.id === id; }) : null;
  let imageId = old ? old.imageId : null;
  if (pendingImage) { imageId = 'img' + Model.uid(); await Data.saveImage(imageId, pendingImage); }
  const rec = {
    id: id || ('t' + Model.uid()),
    merchantId: val('pMerchant'),
    type: 'purchase',
    date: val('pDate') || Model.today(),
    invoiceNo: val('pInvoice'),
    items: items,
    discount: discount,
    amount: total,
    note: val('pNote'),
    imageId: imageId,
    createdAt: old ? old.createdAt : new Date().toISOString()
  };
  await DB.put('tx', rec);
  upsert(Data.tx, rec);
  pendingImage = null;
  closeSheet();
  toast('اتحفظت الفاتورة — الرصيد اتحدّث');
  render();
}

function paymentForm(merchantId, txId) {
  if (!Data.merchants.length) { toast('أضف تاجر الأول'); merchantForm(); return; }
  const tx = txId ? Data.tx.find(function (t) { return t.id === txId; }) : null;
  pendingImage = null;
  const mid = tx ? tx.merchantId : (merchantId || Data.merchants[0].id);
  const t = Model.totals(mid);
  const methods = ['كاش', 'فودافون كاش', 'انستاباي', 'تحويل بنكي', 'شيك', 'أخرى'];
  const body =
    '<div class="field"><label>التاجر</label><select id="yMerchant">' + merchantOptions(mid) + '</select></div>' +
    '<div class="inline-note">المستحق الحالي: <b>' + Model.money(t.due) + '</b></div>' +
    '<div class="field"><label>المبلغ المدفوع *</label>' + inputNum('yAmount', tx ? tx.amount : '', '0') + '</div>' +
    '<div class="field-row">' +
    '<div class="field"><label>التاريخ</label>' + inputDate('yDate', tx ? tx.date : Model.today()) + '</div>' +
    '<div class="field"><label>طريقة الدفع</label><select id="yMethod">' + methods.map(function (x) {
      return '<option' + (tx && tx.method === x ? ' selected' : '') + '>' + x + '</option>';
    }).join('') + '</select></div></div>' +
    field('ملاحظات', '<textarea id="yNote" placeholder="ملاحظات على الدفعة">' + esc(tx ? tx.note : '') + '</textarea>') +
    imageFieldHtml(tx ? tx.imageId : null);
  openSheet({
    title: tx ? 'تعديل الدفعة' : 'تسجيل دفعة',
    body: body,
    foot: '<button class="btn" data-act="closeSheet">إلغاء</button><button class="btn primary" data-act="savePayment" data-id="' + (tx ? esc(tx.id) : '') + '">حفظ</button>',
    after: attachImageHandlers
  });
}

async function savePayment(id) {
  const amount = valNum('yAmount');
  if (amount <= 0) { toast('اكتب مبلغ الدفعة'); return; }
  const old = id ? Data.tx.find(function (t) { return t.id === id; }) : null;
  let imageId = old ? old.imageId : null;
  if (pendingImage) { imageId = 'img' + Model.uid(); await Data.saveImage(imageId, pendingImage); }
  const rec = {
    id: id || ('t' + Model.uid()),
    merchantId: val('yMerchant'),
    type: 'payment',
    date: val('yDate') || Model.today(),
    amount: Model.round2(amount),
    method: val('yMethod'),
    note: val('yNote'),
    imageId: imageId,
    createdAt: old ? old.createdAt : new Date().toISOString()
  };
  await DB.put('tx', rec);
  upsert(Data.tx, rec);
  pendingImage = null;
  closeSheet();
  toast('اتسجلت الدفعة — الرصيد اتحدّث');
  render();
}

function returnForm(merchantId, txId) {
  const tx = txId ? Data.tx.find(function (t) { return t.id === txId; }) : null;
  pendingImage = null;
  const mid = tx ? tx.merchantId : (merchantId || (Data.merchants[0] && Data.merchants[0].id));
  if (!mid) { toast('أضف تاجر الأول'); merchantForm(); return; }
  const body =
    '<div class="field"><label>التاجر</label><select id="rMerchant">' + merchantOptions(mid) + '</select></div>' +
    '<div class="field"><label>النوع</label><select id="rType">' +
    '<option value="return"' + (tx && tx.type === 'return' ? ' selected' : '') + '>مرتجع بضاعة</option>' +
    '<option value="discount"' + (tx && tx.type === 'discount' ? ' selected' : '') + '>خصم من الرصيد</option>' +
    '</select></div>' +
    '<div class="field"><label>المبلغ *</label>' + inputNum('rAmount', tx ? tx.amount : '', '0') + '</div>' +
    '<div class="field"><label>التاريخ</label>' + inputDate('rDate', tx ? tx.date : Model.today()) + '</div>' +
    field('ملاحظات', '<textarea id="rNote" placeholder="سبب المرتجع أو الخصم">' + esc(tx ? tx.note : '') + '</textarea>') +
    imageFieldHtml(tx ? tx.imageId : null);
  openSheet({
    title: tx ? 'تعديل العملية' : 'مرتجع / خصم',
    body: body,
    foot: '<button class="btn" data-act="closeSheet">إلغاء</button><button class="btn primary" data-act="saveReturn" data-id="' + (tx ? esc(tx.id) : '') + '">حفظ</button>',
    after: attachImageHandlers
  });
}

async function saveReturn(id) {
  const amount = valNum('rAmount');
  if (amount <= 0) { toast('اكتب المبلغ'); return; }
  const old = id ? Data.tx.find(function (t) { return t.id === id; }) : null;
  let imageId = old ? old.imageId : null;
  if (pendingImage) { imageId = 'img' + Model.uid(); await Data.saveImage(imageId, pendingImage); }
  const rec = {
    id: id || ('t' + Model.uid()),
    merchantId: val('rMerchant'),
    type: val('rType') || 'return',
    date: val('rDate') || Model.today(),
    amount: Model.round2(amount),
    note: val('rNote'),
    imageId: imageId,
    createdAt: old ? old.createdAt : new Date().toISOString()
  };
  await DB.put('tx', rec);
  upsert(Data.tx, rec);
  pendingImage = null;
  closeSheet();
  toast('اتحفظت العملية — الرصيد اتحدّث');
  render();
}

async function txDetail(txId) {
  const t = Data.tx.find(function (x) { return x.id === txId; });
  if (!t) return;
  const m = Data.merchant(t.merchantId);
  const items = (t.items || []).map(function (i) {
    return '<div class="r"><div class="n"><b>' + esc(i.name) + '</b><small>' + i.qty + ' × ' + Model.money(i.unitPrice, false) + '</small></div>' +
      '<div class="v">' + Model.money(i.total, false) + '</div></div>';
  }).join('');
  let img = '';
  if (t.imageId) {
    const d = await Data.getImage(t.imageId);
    if (d) img = '<div style="margin-top:10px"><img src="' + d + '" alt="مستند" style="width:100%;border-radius:12px;border:1px solid var(--line)"></div>';
  }
  const typeName = t.type === 'purchase' ? 'فاتورة شراء' : t.type === 'payment' ? 'دفعة' : t.type === 'return' ? 'مرتجع' : 'خصم';
  const body =
    '<div class="row-between"><span class="badge ' + (t.type === 'purchase' ? 'purchase' : t.type === 'payment' ? 'payment' : 'return') + '">' + typeName + '</span>' +
    '<b style="font-size:18px;direction:ltr">' + Model.money(t.amount) + '</b></div>' +
    '<div class="stmt" style="margin-top:10px">' +
    '<div class="r"><div class="n"><b>التاجر</b></div><div class="v">' + esc(m ? m.name : '—') + '</div></div>' +
    '<div class="r"><div class="n"><b>التاريخ</b></div><div class="v">' + esc(Model.fmtDate(t.date)) + '</div></div>' +
    (t.invoiceNo ? '<div class="r"><div class="n"><b>رقم الفاتورة</b></div><div class="v">' + esc(t.invoiceNo) + '</div></div>' : '') +
    (t.method ? '<div class="r"><div class="n"><b>طريقة الدفع</b></div><div class="v">' + esc(t.method) + '</div></div>' : '') +
    (t.discount ? '<div class="r"><div class="n"><b>خصم</b></div><div class="v">' + Model.money(t.discount, false) + '</div></div>' : '') +
    (t.note ? '<div class="r"><div class="n"><b>ملاحظات</b></div><div class="v" style="max-width:60%">' + esc(t.note) + '</div></div>' : '') +
    '</div>' + (items ? '<div class="sec-title"><h2>الأصناف</h2></div><div class="stmt">' + items + '</div>' : '') + img;
  openSheet({
    title: 'تفاصيل العملية',
    body: body,
    foot: '<button class="btn danger" data-act="delTx" data-id="' + esc(t.id) + '">حذف</button>' +
      '<button class="btn primary" data-act="editTx" data-id="' + esc(t.id) + '">تعديل</button>'
  });
}

function expenseForm(id, presetKind) {
  const e = id ? Data.expenses.find(function (x) { return x.id === id; }) : null;
  pendingImage = null;
  const kind = e ? (e.kind === 'income' ? 'income' : 'expense') : (presetKind === 'income' ? 'income' : 'expense');
  const body =
    '<div class="seg" id="eKindSeg" style="margin-bottom:12px">' +
    '<button class="' + (kind === 'expense' ? 'on' : '') + '" data-act="eKind" data-id="expense">مصروف</button>' +
    '<button class="' + (kind === 'income' ? 'on' : '') + '" data-act="eKind" data-id="income">دخل</button></div>' +
    '<div class="field"><label>التصنيف</label><select id="eCat">' + categoryOptions(kind, e ? e.categoryId : null) + '</select>' +
    '<button type="button" class="btn wide sm" style="margin-top:7px" data-act="toggleNewCat">' + ico('plus') + ' تصنيف جديد</button>' +
    '<div id="newCatWrap" class="hidden" style="margin-top:7px"><input id="eCatNew" placeholder="اسم التصنيف الجديد" style="width:100%;border:1px solid var(--line);border-radius:10px;padding:9px;background:var(--card2);font-family:inherit"></div></div>' +
    '<div class="field"><label>المبلغ *</label>' + inputNum('eAmount', e ? e.amount : '', '0') + '</div>' +
    '<div class="field"><label>التاريخ</label>' + inputDate('eDate', e ? e.date : Model.today()) + '</div>' +
    field('ملاحظات', '<textarea id="eNote" placeholder="ملاحظات">' + esc(e ? e.note : '') + '</textarea>') +
    imageFieldHtml(e ? e.imageId : null);
  openSheet({
    title: e ? 'تعديل العملية' : (presetKind === 'income' ? 'أضف فلوس للحساب' : 'مصروف / دخل جديد'),
    body: body,
    foot: '<button class="btn" data-act="closeSheet">إلغاء</button><button class="btn primary" data-act="saveExpense" data-id="' + (e ? esc(e.id) : '') + '">حفظ</button>',
    after: attachImageHandlers
  });
}

async function saveExpense(id) {
  const amount = valNum('eAmount');
  if (amount <= 0) { toast('اكتب المبلغ'); return; }
  const seg = $('#eKindSeg button.on');
  const kind = seg ? seg.getAttribute('data-id') : 'expense';
  let catId = val('eCat');
  const newName = val('eCatNew');
  if (newName) {
    let c = Data.categories.find(function (x) { return x.name === newName && (x.kind || 'expense') === kind; });
    if (!c) {
      c = { id: 'c' + Model.uid(), name: newName, kind: kind };
      await DB.put('categories', c);
      Data.categories.push(c);
    }
    catId = c.id;
  }
  if (!catId) { toast('اختار تصنيف'); return; }
  const old = id ? Data.expenses.find(function (x) { return x.id === id; }) : null;
  let imageId = old ? old.imageId : null;
  if (pendingImage) { imageId = 'img' + Model.uid(); await Data.saveImage(imageId, pendingImage); }
  const rec = {
    id: id || ('e' + Model.uid()),
    kind: kind, categoryId: catId, amount: Model.round2(amount),
    date: val('eDate') || Model.today(), note: val('eNote'), imageId: imageId,
    createdAt: old ? old.createdAt : new Date().toISOString()
  };
  await DB.put('expenses', rec);
  upsert(Data.expenses, rec);
  pendingImage = null;
  closeSheet();
  toast('اتحفظ');
  render();
}

function dueDateForm(id) {
  const m = Data.merchant(id);
  if (!m) return;
  const body = '<div class="inline-note">المستحق الحالي: <b>' + Model.money(Model.totals(id).due) + '</b></div>' +
    '<div class="field"><label>موعد السداد</label>' + inputDate('dDate', m.dueDate || '') + '</div>' +
    '<div class="field"><label>التذكير قبل الموعد (أيام)</label>' + inputNum('dRemind', m.remindDays || Data.settings.remindDays || 3) + '</div>' +
    '<div class="small muted">هيظهر تنبيه على الرئيسية لما يقرب الموعد أو يتأخر.</div>';
  openSheet({
    title: 'موعد السداد — ' + m.name,
    body: body,
    foot: '<button class="btn" data-act="closeSheet">إلغاء</button><button class="btn primary" data-act="saveDueDate" data-id="' + esc(id) + '">حفظ</button>'
  });
}

function merchantMenu(id) {
  const m = Data.merchant(id);
  if (!m) return;
  const body = '<div style="display:flex;flex-direction:column;gap:8px">' +
    '<button class="btn wide" data-act="editMerchant" data-id="' + esc(id) + '">' + ico('edit') + ' تعديل بيانات التاجر</button>' +
    '<button class="btn wide" data-act="exportStatement" data-id="' + esc(id) + '">' + ico('download') + ' تصدير كشف الحساب PDF</button>' +
    (m.phone ? '<button class="btn wide" data-act="whatsapp" data-id="' + esc(id) + '">' + ico('whats') + ' إرسال كشف الحساب على واتساب</button>' : '') +
    '<button class="btn wide" data-act="setDueDate" data-id="' + esc(id) + '">' + ico('calendar') + ' موعد السداد والتذكير</button>' +
    '<button class="btn wide danger" data-act="delMerchant" data-id="' + esc(id) + '">' + ico('trash') + ' حذف التاجر</button>' +
    '</div>';
  openSheet({ title: m.name, body: body });
}

function remindersSheet() {
  const rem = Model.reminders();
  let body = '';
  if (!rem.length) {
    body = '<div class="empty">' + Charts.art.money + '<b>مفيش مستحقات قريبة</b><p>كل المدفوعات تحت السيطرة.</p></div>';
  } else {
    body = '<div class="list">' + rem.map(function (r) {
      return '<div class="item" data-act="openMerchant" data-id="' + esc(r.merchant.id) + '">' +
        '<div class="av ' + (r.state === 'overdue' ? 'b-due' : 'b-purchase') + '">' + ico('bell') + '</div>' +
        '<div class="mid"><b>' + esc(r.merchant.name) + '</b><small>' + (r.days < 0 ? 'متأخر ' + Math.abs(r.days) + ' يوم' : (r.days === 0 ? 'النهاردة' : 'بعد ' + r.days + ' يوم')) + ' • ' + esc(Model.fmtDateShort(r.merchant.dueDate)) + '</small></div>' +
        '<div class="end"><span class="amt t-due">' + Model.money(r.due, false) + '</span></div></div>';
    }).join('') + '</div>';
  }
  openSheet({ title: 'تنبيهات السداد', body: body });
}

/* ================= التصدير ================= */
async function hashPin(pin) {
  try {
    const enc = new TextEncoder();
    const salt = enc.encode('masrofaty.pin.v1');
    const key = await crypto.subtle.importKey('raw', enc.encode(pin), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: 120000, hash: 'SHA-256' }, key, 256);
    return Array.from(new Uint8Array(bits)).map(function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  } catch (e) {
    let h = 2166136261;
    const s = 'masrofaty' + pin;
    for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = (h * 16777619) >>> 0; }
    return 'fnv' + h.toString(16);
  }
}

function periodMerchants(p) {
  const map = {};
  Data.tx.forEach(function (t) {
    if (!Model.inRange(t.date, p.from, p.to)) return;
    const k = t.merchantId;
    if (!map[k]) map[k] = { purchases: 0, payments: 0, returns: 0 };
    if (t.type === 'purchase') map[k].purchases += Model.round2(t.amount);
    else if (t.type === 'payment') map[k].payments += Model.round2(t.amount);
    else if (t.type === 'return') map[k].returns += Model.round2(t.amount);
  });
  return map;
}

function buildReportDoc(p, s) {
  const R = Export.Report({ title: 'تقرير مالي', subtitle: 'إدارة الحسابات والمصروفات', period: p.label });
  R.summary([
    { label: 'المشتريات', value: Model.money(s.purchases) },
    { label: 'المدفوعات', value: Model.money(s.payments) },
    { label: 'المصروفات', value: Model.money(s.expenses) }
  ]);
  R.summary([
    { label: 'المرتجعات', value: Model.money(s.returns) },
    { label: 'الدخل', value: Model.money(s.income) },
    { label: 'صافي الفترة', value: Model.money(s.net) }
  ]);
  R.space(8);

  const pm = periodMerchants(p);
  const mrows = Data.merchants.map(function (m) {
    const t = Model.totals(m.id);
    const x = pm[m.id] || { purchases: 0, payments: 0 };
    return [m.name, Model.money(x.purchases, false), Model.money(x.payments, false), Model.money(t.due, false)];
  });
  if (mrows.length) {
    R.title('حسابات التجار في الفترة');
    R.table([
      { t: 'التاجر', w: 0.36 }, { t: 'مشتريات', w: 0.21 }, { t: 'مدفوعات', w: 0.21 }, { t: 'المستحق حاليًا', w: 0.22 }
    ], mrows);
  }

  const cats = Object.keys(s.byCat).map(function (id) {
    const c = Data.category(id);
    return [c ? c.name : 'بدون تصنيف', s.byCat[id]];
  }).sort(function (a, b) { return b[1] - a[1]; });
  if (cats.length) {
    R.title('المصروفات حسب التصنيف');
    R.table([{ t: 'التصنيف', w: 0.55 }, { t: 'المبلغ', w: 0.25 }, { t: 'النسبة', w: 0.2 }],
      cats.map(function (c) { return [c[0], Model.money(c[1], false), Math.round(c[1] / (s.expenses || 1) * 100) + '%']; }));
  }

  const ops = [];
  Data.tx.forEach(function (t) {
    if (!Model.inRange(t.date, p.from, p.to)) return;
    const m = Data.merchant(t.merchantId);
    const nm = t.type === 'purchase' ? 'شراء' : t.type === 'payment' ? 'دفعة' : t.type === 'return' ? 'مرتجع' : 'خصم';
    const detail = (m ? m.name : '—') + (t.invoiceNo ? ' #' + t.invoiceNo : '') + (t.note ? ' — ' + t.note : '');
    ops.push({ date: t.date, nm: nm, detail: detail, amount: t.type === 'purchase' ? t.amount : -t.amount });
  });
  Data.expenses.forEach(function (e) {
    if (!Model.inRange(e.date, p.from, p.to)) return;
    const c = Data.category(e.categoryId);
    ops.push({ date: e.date, nm: e.kind === 'income' ? 'دخل' : 'مصروف', detail: (c ? c.name : '') + (e.note ? ' — ' + e.note : ''), amount: e.kind === 'income' ? e.amount : -e.amount });
  });
  ops.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
  if (ops.length) {
    R.title('العمليات (' + ops.length + ')');
    R.table([{ t: 'التاريخ', w: 0.17 }, { t: 'النوع', w: 0.14 }, { t: 'البيان', w: 0.47 }, { t: 'المبلغ', w: 0.22 }],
      ops.slice(0, 120).map(function (o) {
        return [Model.fmtDateShort(o.date), o.nm, o.detail, (o.amount >= 0 ? '' : '−') + Model.money(Math.abs(o.amount), false)];
      }));
    if (ops.length > 120) R.note('تم عرض أول ١٢٠ عملية. الملف الكامل موجود في تصدير Excel.');
  }
  R.note('تم إنشاء التقرير بواسطة تطبيق مصروفاتى — ' + Model.fmtDate(Model.today()));
  return R.finish();
}

async function exportPdf(share) {
  try {
    const p = currentPeriod();
    const s = Model.statsIn(p.from, p.to);
    const pages = buildReportDoc(p, s);
    const bytes = Export.pagesToPdf(pages);
    const name = 'masrofaty-report-' + p.from + '_' + p.to + '.pdf';
    const how = await Export.deliver(bytes, name, 'application/pdf');
    if (how !== 'abort') toast(how === 'share' ? 'التقرير جاهز للمشاركة' : 'اتحفظ التقرير PDF');
  } catch (e) { toast('مشكلة في التصدير: ' + (e && e.message ? e.message : '')); }
}

async function exportXlsx() {
  try {
    const p = currentPeriod();
    const s = Model.statsIn(p.from, p.to);
    const pm = periodMerchants(p);
    const summary = [
      ['مصروفاتى — تقرير مالي'], ['الفترة', p.label], ['تاريخ التصدير', Model.fmtDateShort(Model.today())], [],
      ['البند', 'المبلغ'],
      ['المشتريات', s.purchases], ['المدفوعات', s.payments], ['المرتجعات', s.returns],
      ['الخصومات', s.discounts], ['المصروفات الشخصية', s.expenses], ['الدخل', s.income], ['صافي الفترة', s.net]
    ];
    const merchants = [['التاجر', 'التليفون', 'مشتريات الفترة', 'مدفوعات الفترة', 'المستحق حاليًا']].concat(
      Data.merchants.map(function (m) {
        const t = Model.totals(m.id);
        const x = pm[m.id] || { purchases: 0, payments: 0 };
        return [m.name, m.phone || '', x.purchases, x.payments, t.due];
      }));
    const ops = [['التاريخ', 'النوع', 'التاجر/التصنيف', 'البيان', 'المبلغ']];
    Data.tx.forEach(function (t) {
      if (!Model.inRange(t.date, p.from, p.to)) return;
      const m = Data.merchant(t.merchantId);
      ops.push([t.date, t.type === 'purchase' ? 'شراء' : t.type === 'payment' ? 'دفعة' : t.type === 'return' ? 'مرتجع' : 'خصم',
        m ? m.name : '', (t.invoiceNo ? '#' + t.invoiceNo + ' ' : '') + (t.note || ''), t.type === 'purchase' ? t.amount : -t.amount]);
    });
    const exps = [['التاريخ', 'النوع', 'التصنيف', 'الملاحظات', 'المبلغ']];
    Data.expenses.forEach(function (e) {
      if (!Model.inRange(e.date, p.from, p.to)) return;
      const c = Data.category(e.categoryId);
      exps.push([e.date, e.kind === 'income' ? 'دخل' : 'مصروف', c ? c.name : '', e.note || '', e.kind === 'income' ? e.amount : -e.amount]);
    });
    ops.sort(function (a, b) { return a[0] < b[0] ? 1 : -1; });
    const bytes = Export.buildXlsx([
      { name: 'الملخص', cols: [28, 22], rows: summary },
      { name: 'التجار', cols: [26, 16, 16, 16, 16], rows: merchants },
      { name: 'العمليات', cols: [12, 10, 24, 34, 14], rows: ops },
      { name: 'المصروفات', cols: [12, 10, 18, 34, 14], rows: exps }
    ]);
    const name = 'masrofaty-report-' + p.from + '_' + p.to + '.xlsx';
    const how = await Export.deliver(bytes, name, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    if (how !== 'abort') toast(how === 'share' ? 'ملف Excel جاهز للمشاركة' : 'اتحفظ ملف Excel');
  } catch (e) { toast('مشكلة في التصدير: ' + (e && e.message ? e.message : '')); }
}

async function exportStatement(id) {
  const m = Data.merchant(id);
  if (!m) return;
  try {
    const st = Model.statement(id, S.mFrom, S.mTo);
    const per = (S.mFrom || S.mTo) ? ('من ' + (S.mFrom ? Model.fmtDateShort(S.mFrom) : 'البداية') + ' إلى ' + (S.mTo ? Model.fmtDateShort(S.mTo) : Model.fmtDateShort(Model.today()))) : '';
    const R = Export.Report({ title: 'كشف حساب', subtitle: 'مصروفاتى — إدارة الحسابات', period: m.name + (per ? ' — ' + per : '') });
    let pur = 0, pay = 0, ret = 0;
    Data.tx.forEach(function (x) {
      if (x.merchantId !== id || !Model.inRange(x.date, S.mFrom, S.mTo)) return;
      if (x.type === 'purchase') pur = Model.round2(pur + x.amount);
      else if (x.type === 'payment') pay = Model.round2(pay + x.amount);
      else ret = Model.round2(ret + x.amount);
    });
    const inRangeOnly = !!(S.mFrom || S.mTo);
    const dueNow = inRangeOnly ? st.closing : st.totals.due;
    const pst = Model.position(dueNow);
    R.summary([
      { label: 'إجمالي المشتريات', value: '−' + Model.money(pur, false) },
      { label: 'إجمالي المدفوعات', value: '+' + Model.money(pay, false) },
      { label: 'الرصيد (' + pst.label + ')', value: Model.money(dueNow, false) }
    ]);
    R.note('التاجر: ' + m.name + (m.phone ? ' — ' + m.phone : '') + (m.address ? ' — ' + m.address : '') +
      (m.dueDate ? ' | موعد السداد: ' + Model.fmtDate(m.dueDate) : ''));
    R.title('كشف الحساب التفصيلي');
    const rows = [];
    st.rows.slice().reverse().forEach(function (r) {
      const debit = r.type === 'purchase' ? Model.money(-r.amount, false) : (r.type === 'opening' && r.amount < 0 ? Model.money(-r.amount, false) : '');
      const credit = (r.type === 'payment' || r.type === 'return' || r.type === 'discount') ? Model.money(r.amount, false) : '';
      rows.push([Model.fmtDateShort(r.date), r.label + (r.note ? ' — ' + r.note : ''), debit, credit, Model.money(r.balance, false)]);
      if (r.type === 'purchase' && r.items && r.items.length) {
        r.items.forEach(function (it) {
          rows.push(['', '   • ' + it.name + ' — ' + it.qty + ' × ' + Model.money(it.unitPrice, false) + ' = ' + Model.money(it.total, false), '', '', '']);
        });
        if (r.discount) rows.push(['', '   • خصم على الفاتورة', '', Model.money(r.discount, false), '']);
      }
    });
    R.table([{ t: 'التاريخ', w: 0.15 }, { t: 'البيان والتفاصيل', w: 0.42 }, { t: 'مدين (عليه)', w: 0.14 }, { t: 'دائن (دفع)', w: 0.14 }, { t: 'الرصيد', w: 0.15 }], rows);
    R.note('مدين = اللي عليه للتاجر، دائن = اللي دفعه أو اتخصم. موجب في الرصيد = ليه عند التاجر، سالب = عليه.');
    R.note('تم إنشاء الكشف بواسطة تطبيق مصروفاتى — ' + Model.fmtDate(Model.today()));
    const bytes = Export.pagesToPdf(R.finish());
    const how = await Export.deliver(bytes, 'masrofaty-statement-' + (S.mFrom || 'all') + '_' + (S.mTo || Model.today()) + '.pdf', 'application/pdf');
    if (how !== 'abort') toast('كشف الحساب جاهز');
  } catch (e) { toast('مشكلة في التصدير'); }
}

/* ================= النسخ الاحتياطي ================= */
async function doBackup() {
  try {
    const payload = {
      app: 'masrofaty', version: window.APP_VERSION || '1.0.0', exportedAt: new Date().toISOString(),
      merchants: Data.merchants, tx: Data.tx, expenses: Data.expenses, categories: Data.categories,
      settings: Object.assign({}, Data.settings), images: {}
    };
    const ids = {};
    Data.tx.forEach(function (t) { if (t.imageId) ids[t.imageId] = 1; });
    Data.expenses.forEach(function (e) { if (e.imageId) ids[e.imageId] = 1; });
    const keys = Object.keys(ids);
    for (let i = 0; i < keys.length; i++) {
      const d = await Data.getImage(keys[i]);
      if (d) payload.images[keys[i]] = d;
    }
    const bytes = new TextEncoder().encode(JSON.stringify(payload));
    const how = await Export.deliver(bytes, 'masrofaty-backup-' + Model.today() + '.json', 'application/json');
    if (how !== 'abort') {
      await Data.set('lastBackup', new Date().toISOString());
      toast('اتعملت النسخة الاحتياطية');
      render();
    }
  } catch (e) { toast('مش قادر أعمل النسخة'); }
}

async function doRestore(file) {
  try {
    const text = await file.text();
    const data = JSON.parse(text);
    if (!data || data.app !== 'masrofaty') { toast('الملف ده مش نسخة من مصروفاتى'); return; }
    const ok = window.confirm('استعادة النسخة هتمسح البيانات الحالية كلها وتستبدلها باللي في الملف. تكمل؟');
    if (!ok) return;
    const keepPin = Data.settings.pinHash;
    await Promise.all(['merchants', 'tx', 'expenses', 'categories', 'images'].map(function (s) { return DB.clear(s); }));
    await DB.putMany('merchants', data.merchants || []);
    await DB.putMany('tx', data.tx || []);
    await DB.putMany('expenses', data.expenses || []);
    if (data.categories && data.categories.length) await DB.putMany('categories', data.categories);
    const imgs = data.images || {};
    const imgRecs = Object.keys(imgs).map(function (k) { return { id: k, data: imgs[k] }; });
    if (imgRecs.length) await DB.putMany('images', imgRecs);
    if (data.settings) {
      const st = Object.assign({}, data.settings);
      delete st.pinHash;
      if (keepPin) st.pinHash = keepPin;
      const recs = Object.keys(st).map(function (k) { return { id: k, value: st[k] }; });
      if (recs.length) await DB.putMany('settings', recs);
    }
    await Data.load();
    toast('اترجعت النسخة');
    render();
  } catch (e) { toast('الملف مش صالح'); }
}

/* ================= الأوامر ================= */
const ACTIONS = {
  closeSheet: closeSheet,
  noop: function () { },
  listPurchases: function (t, id) { sheetPurchases(id); },
  listPayments: function (t, id) { sheetPayments(id); },
  listDues: function () { sheetDues(); },
  listExpenses: function (t, id) { sheetExpenses(id, 'expense'); },
  listIncome: function (t, id) { sheetExpenses(id, 'income'); },
  openTxFromList: function (t, id) { closeSheet(); setTimeout(function () { txDetail(id); }, 60); },
  openExpenseFromList: function (t, id) { closeSheet(); setTimeout(function () { expenseForm(id); }, 60); },
  openMerchantFromList: function (t, id) { closeSheet(); go('merchant', { merchantId: id, mTab: 'purchases' }); },
  openAccount: function () { S.aMonth = S.aMonth || S.month; go('account'); },
  addMoney: function () { closeSheet(); expenseForm(null, 'income'); },
  acctPrev: function () { S.aMonth = Model.addMonths(S.aMonth || S.month, -1); render(); },
  acctNext: function () { S.aMonth = Model.addMonths(S.aMonth || S.month, 1); render(); },
  cashOpeningForm: function () {
    openSheet({
      title: 'رصيد افتتاحي للحساب',
      body: '<div class="small muted" style="margin-bottom:10px">الفلوس اللي معاك قبل ما تبدأ تسجل على التطبيق، والدخل والمصروف بيتحسبوا عليها.</div>' +
        field('الرصيد الافتتاحي', inputNum('cOpen', Model.cashOpening(), '0')),
      foot: '<button class="btn" data-act="closeSheet">إلغاء</button><button class="btn primary" data-act="saveCashOpening">حفظ</button>'
    });
  },
  saveCashOpening: function () {
    Data.set('cashOpening', valNum('cOpen')).then(function () { closeSheet(); toast('اتحفظ'); render(); });
  },
  openPeriod: function (t, id) {
    if (id === 'acct') {
      const r = Model.monthRange(S.aMonth || S.month);
      S.pFrom = r.from; S.pTo = r.to;
    } else {
      const p = currentPeriod();
      S.pFrom = p.from; S.pTo = p.to;
    }
    go('period');
  },
  applyPeriod: function () {
    const f = val('pFrom'), tt = val('pTo');
    if (f && tt && f > tt) { toast('التاريخ «من» بعد «إلى»'); return; }
    S.pFrom = f; S.pTo = tt;
    render();
  },
  periodQuick: function (t, id) {
    if (id === 'month') { const r = Model.monthRange(Model.monthKey(Model.today())); S.pFrom = r.from; S.pTo = r.to; }
    else if (id === 'year') { const y = Model.today().slice(0, 4); S.pFrom = y + '-01-01'; S.pTo = y + '-12-31'; }
    else {
      const d = Model.parseISO(Model.today()); d.setDate(d.getDate() - 29);
      S.pFrom = Model.localISO(d); S.pTo = Model.today();
    }
    render();
  },
  stmtRange: function (t, id) {
    openSheet({
      title: 'كشف الحساب بفترة',
      body: '<div class="field-row"><div class="field"><label>من</label><input id="sFrom" type="date" value="' + esc(S.mFrom || '') + '"></div>' +
        '<div class="field"><label>إلى</label><input id="sTo" type="date" value="' + esc(S.mTo || '') + '"></div></div>' +
        '<div class="small muted">سيبهم فاضيين لو عايز الكشف كله.</div>',
      foot: '<button class="btn" data-act="clearStmtRange">مسح الفترة</button><button class="btn primary" data-act="saveStmtRange">حفظ</button>'
    });
  },
  saveStmtRange: function () {
    const f = val('sFrom'), tt = val('sTo');
    if (f && tt && f > tt) { toast('التاريخ من بعد إلى'); return; }
    S.mFrom = f || null; S.mTo = tt || null;
    closeSheet(); render();
  },
  clearStmtRange: function () { S.mFrom = null; S.mTo = null; closeSheet(); render(); },
  exportPeriodPdf: function () { S.period = 'custom'; S.from = S.pFrom; S.to = S.pTo; exportPdf(false); },
  exportPeriodXlsx: function () { S.period = 'custom'; S.from = S.pFrom; S.to = S.pTo; exportXlsx(); },
  newMerchant: function () { merchantForm(); },
  editMerchant: function (t, id) { closeSheet(); merchantForm(id); },
  saveMerchant: function (t, id) { saveMerchant(id || ''); },
  delMerchant: function (t, id) {
    const m = Data.merchant(id);
    if (!m) return;
    if (!window.confirm('حذف التاجر «' + m.name + '» وكل عملياته؟ مينفعش ترجع بعد كده.')) return;
    const ids = Data.tx.filter(function (x) { return x.merchantId === id; }).map(function (x) { return x.id; });
    Promise.all(ids.map(function (x) { return DB.del('tx', x); })).then(function () {
      ids.forEach(function (x) { removeById(Data.tx, x); });
      return DB.del('merchants', id);
    }).then(function () {
      removeById(Data.merchants, id);
      closeSheet();
      go('merchants');
      toast('اتحذف التاجر');
    });
  },
  openMerchant: function (t, id) { go('merchant', { merchantId: id, mTab: 'purchases' }); },
  callMerchant: function (t, id) {
    const m = Data.merchant(id);
    if (m && m.phone) window.location.href = 'tel:' + m.phone.replace(/\s/g, '');
  },
  merchantMenu: function (t, id) { merchantMenu(id); },
  mTab: function (t, id) { S.mTab = id; render(); },

  newPurchase: function () { purchaseForm(); },
  newPurchaseFor: function (t, id) { purchaseForm(id); },
  savePurchase: function (t, id) { savePurchase(id || ''); },
  newPayment: function () { paymentForm(); },
  newPaymentFor: function (t, id) { paymentForm(id); },
  savePayment: function (t, id) { savePayment(id || ''); },
  newReturnFor: function (t, id) { returnForm(id); },
  saveReturn: function (t, id) { saveReturn(id || ''); },
  openTx: function (t, id) { txDetail(id); },
  editTx: function (t, id) {
    const x = Data.tx.find(function (y) { return y.id === id; });
    closeSheet();
    if (!x) return;
    if (x.type === 'purchase') purchaseForm(x.merchantId, id);
    else if (x.type === 'payment') paymentForm(x.merchantId, id);
    else returnForm(x.merchantId, id);
  },
  delTx: function (t, id) {
    if (!window.confirm('حذف العملية نهائيًا؟')) return;
    DB.del('tx', id).then(function () {
      removeById(Data.tx, id);
      closeSheet();
      toast('اتحذفت العملية');
      render();
    });
  },
  addItem: function () {
    const box = $('#itemsBox');
    if (!box) return;
    box.insertAdjacentHTML('beforeend', itemRowHtml());
    calcPurchase();
  },
  delItem: function (t) {
    const row = t.closest('.itrow');
    const box = $('#itemsBox');
    if (row && box && box.querySelectorAll('.itrow').length > 1) { row.remove(); calcPurchase(); }
    else toast('لازم صنف واحد على الأقل');
  },
  pickImage: function () { const p = $('#imgPick'); if (p) p.click(); },
  clearImage: function () {
    pendingImage = null;
    const th = $('#imgThumb');
    if (th) th.innerHTML = '';
  },

  newExpense: function () { expenseForm(); },
  openExpense: function (t, id) {
    const e = Data.expenses.find(function (x) { return x.id === id; });
    if (!e) return;
    S.month = Model.monthKey(e.date);
    go('expenses');
    setTimeout(function () { expenseForm(id); }, 60);
  },
  openExpenseMonth: function (t, id) {
    const e = Data.expenses.find(function (x) { return x.id === id; });
    if (e) S.month = Model.monthKey(e.date);
    go('expenses');
  },
  saveExpense: function (t, id) { saveExpense(id || ''); },
  eKind: function (t, id) {
    const seg = $('#eKindSeg');
    if (seg) $$('button', seg).forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-id') === id); });
    const cat = $('#eCat');
    if (cat) cat.innerHTML = categoryOptions(id, null);
  },
  toggleNewCat: function () { const w = $('#newCatWrap'); if (w) w.classList.toggle('hidden'); },
  newCategory: function () { categoryForm(); },
  saveCategory: function () {
    const name = val('cName');
    if (!name) { toast('اكتب اسم التصنيف'); return; }
    const kind = val('cKind') || 'expense';
    const c = { id: 'c' + Model.uid(), name: name, kind: kind };
    DB.put('categories', c).then(function () {
      Data.categories.push(c);
      closeSheet();
      toast('اتضاف التصنيف');
      render();
    });
  },

  sortBy: function (t, id) { S.sortBy = id; render(); },
  monthPrev: function () { S.month = Model.addMonths(S.month, -1); render(); },
  monthNext: function () { S.month = Model.addMonths(S.month, 1); render(); },
  expKind: function (t, id) { S.kind = id; render(); },
  period: function (t, id) { S.period = id; render(); },
  reportPrev: function () { S.reportMonth = Model.addMonths(S.reportMonth, -1); render(); },
  reportNext: function () { S.reportMonth = Model.addMonths(S.reportMonth, 1); render(); },
  yearPrev: function () { S.reportYear = String(Number(S.reportYear) - 1); render(); },
  yearNext: function () { S.reportYear = String(Number(S.reportYear) + 1); render(); },
  applyRange: function () {
    S.from = val('rFrom'); S.to = val('rTo');
    if (S.from && S.to && S.from > S.to) { toast('التاريخ من بعد إلى'); return; }
    render();
  },
  exportPdf: function () { exportPdf(false); },
  exportPdfShare: function () { exportPdf(true); },
  exportXlsx: function () { exportXlsx(); },
  exportStatement: function (t, id) { closeSheet(); exportStatement(id); },
  goReports: function () { go('reports'); },
  openReminders: function () { remindersSheet(); },
  setDueDate: function (t, id) { closeSheet(); dueDateForm(id); },
  saveDueDate: function (t, id) {
    const m = Data.merchant(id);
    if (!m) return;
    m.dueDate = val('dDate');
    m.remindDays = valNum('dRemind');
    DB.put('merchants', m).then(function () { closeSheet(); toast('اتحفظ الموعد'); render(); });
  },
  whatsapp: function (t, id) {
    const m = Data.merchant(id);
    if (!m) return;
    let phone = String(m.phone || '').replace(/[^\d+]/g, '');
    if (phone.indexOf('+') === 0) phone = phone.slice(1);
    if (phone.length === 11 && phone.charAt(0) === '0') phone = '20' + phone.slice(1);
    if (phone.length < 10) { toast('رقم التليفون مش صحيح'); return; }
    const tt = Model.totals(id);
    const msg = 'حساب ' + m.name + ':\nالمشتريات: ' + Model.money(tt.purchases) + '\nالمدفوعات: ' + Model.money(tt.payments) +
      '\nالمتبقي: ' + Model.money(tt.due);
    openExternal('https://wa.me/' + phone + '?text=' + encodeURIComponent(msg));
  },

  theme: function (t, id) { Data.set('theme', id).then(function () { applyTheme(id); render(); }); },
  saveSettings: function () {
    const cur = val('setCurrency') || 'ج.م';
    const budget = valNum('setBudget');
    const rem = valNum('setRemind') || 3;
    Promise.all([Data.set('currency', cur), Data.set('budget', budget), Data.set('remindDays', rem)]).then(function () {
      toast('اتحفظت الإعدادات');
      render();
    });
  },
  savePin: function () { savePin(); },
  pinToggle: function () {
    if (Data.settings.pinHash) {
      if (!window.confirm('إلغاء قفل التطبيق؟')) return;
      Data.set('pinHash', null).then(function () { toast('اتلغى القفل'); render(); });
    } else pinSetup();
  },
  pinChange: function () { pinSetup(); },
  bioToggle: function () {
    const next = !Data.settings.bio;
    Data.set('bio', next).then(function () { toast(next ? 'اتفعّل فتح الجهاز' : 'اتلغى'); render(); });
  },
  backup: function () { doBackup(); },
  restore: function () { const f = $('#restoreFile'); if (f) f.click(); },
  wipe: function () {
    if (!window.confirm('حذف كل البيانات نهائيًا؟ (التصنيفات هترجع افتراضية)')) return;
    Promise.all(['merchants', 'tx', 'expenses', 'categories', 'images'].map(function (s) { return DB.clear(s); })).then(function () {
      Data.merchants = []; Data.tx = []; Data.expenses = []; Data.categories = []; Data.images = {};
      return Data.seedCategories();
    }).then(function () { toast('اتمسحت كل البيانات'); go('home'); });
  },
  openWeb: function () { openExternal(window.WEB_URL || 'https://mahmoudnagy486.github.io/apps/masrofaty/'); }
};

function categoryForm() {
  openSheet({
    title: 'تصنيف جديد',
    body: field('اسم التصنيف', inputText('cName', '', 'مثال: بنزين')) +
      '<div class="field"><label>النوع</label><select id="cKind"><option value="expense">مصروف</option><option value="income">دخل</option></select></div>',
    foot: '<button class="btn" data-act="closeSheet">إلغاء</button><button class="btn primary" data-act="saveCategory">حفظ</button>',
    after: function () { const n = $('#cName'); if (n) n.focus(); }
  });
}

function pinSetup() {
  openSheet({
    title: Data.settings.pinHash ? 'تغيير الرقم السري' : 'تفعيل قفل التطبيق',
    body: '<div class="field"><label>الرقم السري (٤ أرقام)</label><input id="pin1" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></div>' +
      '<div class="field"><label>تأكيد الرقم</label><input id="pin2" type="password" inputmode="numeric" maxlength="4" autocomplete="new-password"></div>' +
      '<div class="small muted">الرقم بيتحفظ مشفّر على جهازك بس. لو نسيته مش هتقدر تفتح التطبيق.</div>',
    foot: '<button class="btn" data-act="closeSheet">إلغاء</button><button class="btn primary" data-act="savePin">حفظ</button>',
    after: function () { const p = $('#pin1'); if (p) p.focus(); }
  });
}

async function savePin() {
  const a = val('pin1'), b = val('pin2');
  if (a.length !== 4) { toast('الرقم لازم ٤ أرقام بالظبط'); return; }
  if (a !== b) { toast('الرقمين مش زي بعض'); return; }
  const h = await hashPin(a);
  await Data.set('pinHash', h);
  closeSheet();
  toast('اتفعّل القفل');
  render();
}

function openExternal(url) {
  const native = window.AndroidMasrofaty;
  if (native && native.openWeb) { try { native.openWeb(url); return; } catch (e) { } }
  window.open(url, '_blank', 'noopener');
}

/* ================= الرسم والتنقل ================= */
const SCREEN_FN = {
  home: screenHome, merchants: screenMerchants, merchant: screenMerchant,
  expenses: screenExpenses, reports: screenReports, settings: screenSettings, search: screenSearch,
  account: screenAccount, period: screenPeriod
};
const SCREEN_TITLE = {
  home: 'مصروفاتى', merchants: 'التجار', merchant: 'ملف التاجر', expenses: 'المصروفات',
  reports: 'التقارير', settings: 'الإعدادات', search: 'بحث',
  account: 'الحساب', period: 'كشف حساب فترة'
};

function applyTheme(mode) {
  const m = mode || Data.settings.theme || 'auto';
  let dark = false;
  if (m === 'dark') dark = true;
  else if (m === 'auto' && window.matchMedia) dark = window.matchMedia('(prefers-color-scheme: dark)').matches;
  document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
  const btn = $('#btnTheme');
  if (btn) btn.innerHTML = '<svg class="ico"><use href="#i-' + (dark ? 'sun' : 'moon') + '"/></svg>';
}

function render() {
  const navKey = S.screen === 'merchant' ? 'merchants' : (S.screen === 'search' || S.screen === 'account' ? 'home' : (S.screen === 'period' ? 'reports' : S.screen));
  $$('#nav .nav-btn').forEach(function (b) { b.classList.toggle('on', b.getAttribute('data-screen') === navKey); });
  $('#topTitle').textContent = SCREEN_TITLE[S.screen] || 'مصروفاتى';
  $('#btnBack').classList.toggle('hidden', !(S.screen === 'merchant' || S.screen === 'search' || S.screen === 'account' || S.screen === 'period'));
  $('#btnLock').classList.toggle('hidden', !Data.settings.pinHash);
  const view = $('#view');
  view.innerHTML = (SCREEN_FN[S.screen] || screenHome)();
  view.scrollTop = 0;
  bindScreenInputs();
}

function bindScreenInputs() {
  const mq = $('#mq');
  if (mq) {
    mq.addEventListener('input', function () {
      const pos = mq.selectionStart;
      S.q = mq.value;
      render();
      const n = $('#mq');
      if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } }
    });
  }
  const sq = $('#sq');
  if (sq) {
    sq.addEventListener('input', function () {
      const pos = sq.selectionStart;
      S.q = sq.value;
      render();
      const n = $('#sq');
      if (n) { n.focus(); try { n.setSelectionRange(pos, pos); } catch (e) { } }
    });
  }
  const rf = $('#restoreFile');
  if (rf) rf.addEventListener('change', function () {
    if (rf.files && rf.files[0]) doRestore(rf.files[0]);
  });
}

document.addEventListener('click', function (e) {
  const t = e.target.closest('[data-act]');
  if (!t) return;
  const act = t.getAttribute('data-act');
  const fn = ACTIONS[act];
  if (!fn) return;
  e.preventDefault();
  e.stopPropagation();
  fn(t, t.getAttribute('data-id'), e);
});

document.addEventListener('click', function (e) {
  const nav = e.target.closest('#nav .nav-btn');
  if (nav) { go(nav.getAttribute('data-screen')); }
});

document.addEventListener('DOMContentLoaded', function () {
  const b = $('#btnBack');
  if (b) b.addEventListener('click', function () {
    if (S.screen === 'merchant') go('merchants');
    else if (S.screen === 'search') go('home');
    else if (S.screen === 'account') go('home');
    else if (S.screen === 'period') go('reports');
  });
  const s = $('#btnSearch');
  if (s) s.addEventListener('click', function () { S.q = ''; go('search'); });
  const th = $('#btnTheme');
  if (th) th.addEventListener('click', function () {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    const next = dark ? 'light' : 'dark';
    Data.set('theme', next).then(function () { applyTheme(next); render(); });
  });
  const lk = $('#btnLock');
  if (lk) lk.addEventListener('click', function () { if (window.lockApp) window.lockApp(); });
  const sc = $('#sheetClose');
  if (sc) sc.addEventListener('click', closeSheet);
  const sb = $('#sheet');
  if (sb) sb.addEventListener('click', function (e) { if (e.target === sb) closeSheet(); });
});
