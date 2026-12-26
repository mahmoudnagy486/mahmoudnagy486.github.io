/* digits.js — قراءة الأرقام بمطابقة قوالب مرسومة بالكانفس (بدون أي ملفات إضافية) */
const Digits = (function () {

  const AR = '٠١٢٣٤٥٦٧٨٩';
  const LA = '0123456789';
  const FONTS = ['Cairo', 'Noto Naskh Arabic', 'Amiri', 'Tajawal', 'Tahoma', 'Arial', 'sans-serif', 'serif'];
  const SIZES = [32, 48, 64, 80, 96, 120];
  let TEMPLATES = null;

  /* ثنائية بـOtsu */
  function binarize(data, n) {
    const hist = new Array(256).fill(0);
    for (let i = 0; i < n; i++) hist[data[i]]++;
    let total = n, sum = 0;
    for (let t = 0; t < 256; t++) sum += t * hist[t];
    let sumB = 0, wB = 0, best = 0, thr = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (!wB) continue;
      const wF = total - wB;
      if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; thr = t; }
    }
    const out = new Uint8Array(n);
    for (let i = 0; i < n; i++) out[i] = data[i] <= thr ? 1 : 0;
    return out;
  }

  function maskOf(canvas) {
    const w = canvas.width, h = canvas.height;
    const cx = canvas.getContext('2d', { willReadFrequently: true });
    const d = cx.getImageData(0, 0, w, h).data;
    const g = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < w * h; i++, j += 4) g[i] = (0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2]) | 0;
    return { m: binarize(g, w * h), w: w, h: h };
  }

  /* مكوّنات متصلة (٤ اتجاهات) */
  function components(mask, w, h) {
    const lab = new Int32Array(w * h).fill(-1);
    const out = [];
    const stack = [];
    for (let i = 0; i < w * h; i++) {
      if (!mask[i] || lab[i] >= 0) continue;
      const id = out.length;
      const box = { x0: w, y0: h, x1: -1, y1: -1, n: 0 };
      stack.length = 0; stack.push(i); lab[i] = id;
      while (stack.length) {
        const p = stack.pop();
        const x = p % w, y = (p - x) / w;
        box.n++;
        if (x < box.x0) box.x0 = x;
        if (x > box.x1) box.x1 = x;
        if (y < box.y0) box.y0 = y;
        if (y > box.y1) box.y1 = y;
        if (x > 0 && mask[p - 1] && lab[p - 1] < 0) { lab[p - 1] = id; stack.push(p - 1); }
        if (x < w - 1 && mask[p + 1] && lab[p + 1] < 0) { lab[p + 1] = id; stack.push(p + 1); }
        if (y > 0 && mask[p - w] && lab[p - w] < 0) { lab[p - w] = id; stack.push(p - w); }
        if (y < h - 1 && mask[p + w] && lab[p + w] < 0) { lab[p + w] = id; stack.push(p + w); }
      }
      out.push(box);
    }
    return { boxes: out, lab: lab };
  }

  /* تطبيع لـ28×28 مع الحفاظ على النسبة */
  function normalize(mask, w, h, box) {
    const bw = box.x1 - box.x0 + 1, bh = box.y1 - box.y0 + 1;
    const N = 28, inner = 22;
    const k = Math.min(inner / bw, inner / bh);
    const tw = Math.max(1, Math.round(bw * k)), th = Math.max(1, Math.round(bh * k));
    const ox = Math.floor((N - tw) / 2), oy = Math.floor((N - th) / 2);
    const out = new Uint8Array(N * N);
    for (let y = 0; y < th; y++) {
      for (let x = 0; x < tw; x++) {
        const sx = box.x0 + Math.min(bw - 1, Math.floor(x / k));
        const sy = box.y0 + Math.min(bh - 1, Math.floor(y / k));
        if (mask[sy * w + sx]) out[(oy + y) * N + (ox + x)] = 1;
      }
    }
    return out;
  }

  function iou(a, b) {
    let inter = 0, uni = 0;
    for (let i = 0; i < a.length; i++) {
      const x = a[i], y = b[i];
      if (x & y) inter++;
      if (x | y) uni++;
    }
    return uni ? inter / uni : 0;
  }

  function renderTemplate(ch, font, size) {
    const cv = document.createElement('canvas');
    cv.width = size * 2; cv.height = size * 2;
    const cx = cv.getContext('2d', { willReadFrequently: true });
    cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
    cx.fillStyle = '#000';
    cx.font = 'bold ' + size + 'px "' + font + '", sans-serif';
    cx.textAlign = 'center'; cx.textBaseline = 'middle';
    cx.fillText(ch, size, size);
    const mk = maskOf(cv);
    const cc = components(mk.m, mk.w, mk.h);
    let best = null;
    for (const b of cc.boxes) {
      if (b.n < 20) continue;
      if (!best || b.n > best.n) best = b;
    }
    if (!best) return null;
    return normalize(mk.m, mk.w, mk.h, best);
  }

  function build(force) {
    if (TEMPLATES && !force) return TEMPLATES;
    TEMPLATES = [];
    for (const f of FONTS) {
      for (const s of SIZES) {
        for (let d = 0; d < 10; d++) {
          const ta = renderTemplate(AR[d], f, s);
          if (ta) TEMPLATES.push({ d: d, m: ta });
          const tl = renderTemplate(LA[d], f, s);
          if (tl) TEMPLATES.push({ d: d, m: tl });
        }
      }
    }
    return TEMPLATES;
  }

  /* يقرا رقم من صورة خلية → {text, ok, score, margin, parts} */
  function read(canvas) {
    const T = build();
    const mk = maskOf(canvas);
    const cc = components(mk.m, mk.w, mk.h);
    let boxes = cc.boxes.filter(function (b) { return b.n > 10; });
    if (!boxes.length) return { ok: false, text: '', reason: 'مفيش حبر' };
    // شيل بقايا الخطوط: خط أفقي (عريض وقصير) أو رأسي (طويل ورفيع)
    const noLines = boxes.filter(function (b) {
      const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
      if (bw > mk.w * 0.55 && bh < Math.max(14, mk.h * 0.22)) return false;
      if (bh > mk.h * 0.55 && bw < Math.max(14, mk.w * 0.05)) return false;
      return true;
    });
    if (noLines.length) boxes = noLines;
    const touched = boxes.some(function (b) {
      return b.x0 <= 1 || b.y0 <= 1 || b.x1 >= mk.w - 2 || b.y1 >= mk.h - 2;
    });
    const maxH = Math.max.apply(null, boxes.map(function (b) { return b.y1 - b.y0 + 1; }));
    let keep = boxes.filter(function (b) { return (b.y1 - b.y0 + 1) >= maxH * 0.15; });
    // لو في مكوّن عريض جدًا يبقى رقمين ملزوقين → نقسمه
    const split = [];
    for (const b of keep) {
      const bw = b.x1 - b.x0 + 1, bh = b.y1 - b.y0 + 1;
      if (bw / bh > 1.35) {
        const mid = b.x0 + Math.floor(bw / 2);
        split.push({ x0: b.x0, y0: b.y0, x1: mid, y1: b.y1, n: b.n / 2 });
        split.push({ x0: mid + 1, y0: b.y0, x1: b.x1, y1: b.y1, n: b.n / 2 });
      } else split.push(b);
    }
    keep = split.sort(function (a, b) { return a.x0 - b.x0; });
    if (keep.length > 4) keep = keep.slice(0, 4);
    let text = '', minScore = 1, minMargin = 1;
    const parts = [];
    for (const b of keep) {
      const nm = normalize(mk.m, mk.w, mk.h, b);
      let b1 = -1, b1d = -1, b2 = -1;
      for (const t of T) {
        const s = iou(nm, t.m);
        if (s > b1) { if (t.d !== b1d) b2 = b1; b1 = s; b1d = t.d; }
        else if (t.d !== b1d && s > b2) b2 = s;
      }
      const margin = b1 - Math.max(0, b2);
      parts.push({ d: b1d, s: +b1.toFixed(3), margin: +margin.toFixed(3) });
      text += String(b1d);
      if (b1 < minScore) minScore = b1;
      if (margin < minMargin) minMargin = margin;
    }
    const ok = minScore >= 0.45 && minMargin >= 0.06 && text.length >= 1 && text.length <= 4;
    return { ok: ok, text: text, score: +minScore.toFixed(3), margin: +minMargin.toFixed(3), parts: parts, touched: touched };
  }

  return { read: read, build: build, _normalize: normalize, _components: components, _maskOf: maskOf };
})();
