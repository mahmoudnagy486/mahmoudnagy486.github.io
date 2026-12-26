/* charts.js — رسومات SVG مرسومة بالكود (مفيش صور). */
const Charts = (function () {
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]; }); }
  function fmtShort(n) {
    const v = Math.abs(n);
    if (v >= 1000000) return (n / 1000000).toFixed(1).replace(/\.0$/, '') + 'م';
    if (v >= 1000) return (n / 1000).toFixed(1).replace(/\.0$/, '') + 'ألف';
    return String(Math.round(n));
  }

  /* أعمدة مزدوجة: مشتريات (برتقالي) ومدفوعات (أخضر) */
  function bars(seriesIn, opts) {
    opts = opts || {};
    const series = seriesIn.slice().reverse();
    const W = 340, H = 170, padB = 26, padT = 12, padX = 6;
    const n = series.length || 1;
    const max = Math.max(1, Math.max.apply(null, series.map(function (s) { return Math.max(s.purchases || 0, s.payments || 0); })));
    const slot = (W - padX * 2) / n;
    const bw = Math.min(14, slot / 3);
    let svg = '<svg viewBox="0 0 ' + W + ' ' + H + '" width="100%" style="display:block" role="img" aria-label="إحصائيات شهرية" style="direction:ltr">';
    for (let i = 0; i <= 3; i++) {
      const y = padT + (H - padT - padB) * i / 3;
      svg += '<line x1="' + padX + '" x2="' + (W - padX) + '" y1="' + y.toFixed(1) + '" y2="' + y.toFixed(1) + '" stroke="currentColor" stroke-opacity=".09"/>';
    }
    series.forEach(function (s, i) {
      const cx = padX + slot * i + slot / 2;
      const ph = (H - padT - padB) * ((s.purchases || 0) / max);
      const ph2 = (H - padT - padB) * ((s.payments || 0) / max);
      const base = H - padB;
      svg += '<rect x="' + (cx - bw - 1.5).toFixed(1) + '" y="' + (base - ph).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(ph, 1).toFixed(1) + '" rx="3" fill="var(--purchase)"/>';
      svg += '<rect x="' + (cx + 1.5).toFixed(1) + '" y="' + (base - ph2).toFixed(1) + '" width="' + bw.toFixed(1) + '" height="' + Math.max(ph2, 1).toFixed(1) + '" rx="3" fill="var(--payment)"/>';
      svg += '<text x="' + cx.toFixed(1) + '" y="' + (H - 8) + '" font-size="9.5" fill="currentColor" fill-opacity=".55" text-anchor="middle">' + esc(s.label) + '</text>';
    });
    svg += '</svg>';
    const legend = '<div class="row-between small muted" style="margin-top:6px">' +
      '<span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:var(--purchase);margin-inline-end:5px"></i>مشتريات</span>' +
      '<span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:var(--payment);margin-inline-end:5px"></i>مدفوعات</span>' +
      '<span class="muted">أقصى قيمة: ' + fmtShort(max) + '</span></div>';
    return svg + legend;
  }

  /* دونات لتوزيع المصروفات على التصنيفات */
  const PALETTE = ['#0e7c66', '#c26a06', '#1f5fd0', '#0e7490', '#7c3aed', '#b91c1c', '#15803d', '#a16207', '#be185d', '#475569'];
  function donut(items) {
    const total = items.reduce(function (a, b) { return a + b.value; }, 0);
    if (!total) return '';
    const R = 52, r = 32, C = 60;
    let angle = -Math.PI / 2, svg = '<svg viewBox="0 0 120 120" width="120" height="120" role="img" aria-label="توزيع المصروفات">';
    if (items.length === 1) {
      svg += '<circle cx="60" cy="60" r="42" fill="none" stroke="' + PALETTE[0] + '" stroke-width="20"/>';
    }
    items.forEach(function (it, i) {
      if (items.length === 1) return;
      const frac = it.value / total;
      const a2 = angle + frac * Math.PI * 2;
      const large = frac > 0.5 ? 1 : 0;
      const x1 = C + R * Math.cos(angle), y1 = C + R * Math.sin(angle);
      const x2 = C + R * Math.cos(a2), y2 = C + R * Math.sin(a2);
      const x3 = C + r * Math.cos(a2), y3 = C + r * Math.sin(a2);
      const x4 = C + r * Math.cos(angle), y4 = C + r * Math.sin(angle);
      svg += '<path d="M' + x1.toFixed(2) + ' ' + y1.toFixed(2) + ' A' + R + ' ' + R + ' 0 ' + large + ' 1 ' + x2.toFixed(2) + ' ' + y2.toFixed(2) +
        ' L' + x3.toFixed(2) + ' ' + y3.toFixed(2) + ' A' + r + ' ' + r + ' 0 ' + large + ' 0 ' + x4.toFixed(2) + ' ' + y4.toFixed(2) + ' Z" fill="' + PALETTE[i % PALETTE.length] + '"/>';
      angle = a2;
    });
    svg += '</svg>';
    let legend = '<div style="flex:1;display:flex;flex-direction:column;gap:6px">';
    items.slice(0, 6).forEach(function (it, i) {
      legend += '<div class="row-between small"><span><i style="display:inline-block;width:8px;height:8px;border-radius:2px;background:' + PALETTE[i % PALETTE.length] + ';margin-inline-end:6px"></i>' + esc(it.label) + '</span>' +
        '<b style="direction:ltr;unicode-bidi:isolate">' + Model.money(it.value, false) + '</b></div>';
    });
    legend += '</div>';
    return '<div style="display:flex;align-items:center;gap:14px">' + svg + legend + '</div>';
  }

  /* شريط تقدم للميزانية */
  function budgetBar(spent, budget) {
    if (!budget) return '';
    const pct = Math.min(100, Math.round(spent / budget * 100));
    const cls = pct >= 100 ? 'over' : (pct >= 80 ? 'warn' : '');
    return '<div class="bar ' + cls + '"><i style="width:' + pct + '%"></i></div>' +
      '<div class="row-between small muted" style="margin-top:5px"><span>' + pct + '% من الميزانية</span><span>' + Model.money(budget - spent) + ' متبقي</span></div>';
  }

  /* رسومات الحالات الفاضية */
  const art = {
    receipts: '<svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="34" y="12" width="52" height="64" rx="6" stroke-opacity=".55"/><path d="M44 28h32M44 40h32M44 52h20" stroke-opacity=".45"/>' +
      '<circle cx="88" cy="66" r="14" fill="var(--card)"/><path d="M88 60v7M88 71.5v.6"/></svg>',
    merchants: '<svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<circle cx="46" cy="32" r="12" stroke-opacity=".6"/><path d="M24 70c0-11 10-18 22-18s22 7 22 18" stroke-opacity=".6"/>' +
      '<circle cx="84" cy="38" r="9" stroke-opacity=".35"/><path d="M70 68c0-8 6-13 14-13s14 5 14 13" stroke-opacity=".35"/>' +
      '<path d="M96 24v10M91 29h10" stroke-opacity=".8"/></svg>',
    money: '<svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<rect x="22" y="26" width="76" height="42" rx="7" stroke-opacity=".6"/><path d="M22 40h76" stroke-opacity=".4"/>' +
      '<circle cx="60" cy="55" r="9" stroke-opacity=".55"/><path d="M34 34h10" stroke-opacity=".4"/></svg>',
    chart: '<svg viewBox="0 0 120 90" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">' +
      '<path d="M26 70V44M46 70V30M66 70V52M86 70V22" stroke-opacity=".6"/><path d="M20 76h80" stroke-opacity=".4"/>' +
      '<path d="M26 34l20-12 20 8 20-14" stroke-opacity=".35" stroke-dasharray="3 3"/></svg>'
  };

  return { bars: bars, donut: donut, budgetBar: budgetBar, art: art, esc: esc, PALETTE: PALETTE };
})();
