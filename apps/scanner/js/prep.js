/* prep.js — تحضير الصفحة قبل الـOCR: قص الحدود، تصحيح الميل، تكبير لدقة أعلى، ثنائية. */
const Prep = (function () {

  function gray(canvas) {
    const w = canvas.width, h = canvas.height;
    const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    const g = new Uint8Array(w * h);
    for (let i = 0, j = 0; i < w * h; i++, j += 4) g[i] = (d[j] * 299 + d[j + 1] * 587 + d[j + 2] * 114) / 1000;
    return { g: g, w: w, h: h };
  }

  /* قص الحدود الفاضية: نشيل الشرائط اللي لونها زي لون الحد */
  function contentCrop(canvas, tol) {
    tol = tol || 26;
    const w = canvas.width, h = canvas.height;
    const d = canvas.getContext('2d', { willReadFrequently: true }).getImageData(0, 0, w, h).data;
    function rowIsBorder(y) {
      let n = 0, bad = 0;
      for (let x = 0; x < w; x += 2) {
        const i = (y * w + x) * 4;
        const j = (y * w + 2) * 4;
        if (Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]) > tol * 3) bad++;
        n++;
      }
      return bad / n < 0.06;
    }
    function colIsBorder(x) {
      let n = 0, bad = 0;
      for (let y = 0; y < h; y += 2) {
        const i = (y * w + x) * 4;
        const j = (2 * w + x) * 4;
        if (Math.abs(d[i] - d[j]) + Math.abs(d[i + 1] - d[j + 1]) + Math.abs(d[i + 2] - d[j + 2]) > tol * 3) bad++;
        n++;
      }
      return bad / n < 0.06;
    }
    let top = 0, bottom = h - 1, left = 0, right = w - 1;
    while (top < bottom && rowIsBorder(top)) top++;
    while (bottom > top && rowIsBorder(bottom)) bottom--;
    while (left < right && colIsBorder(left)) left++;
    while (right > left && colIsBorder(right)) right--;
    if (top < 4 && left < 4 && bottom > h - 6 && right > w - 6) return canvas;
    const o = document.createElement('canvas');
    o.width = Math.max(32, right - left + 1);
    o.height = Math.max(32, bottom - top + 1);
    o.getContext('2d').drawImage(canvas, left, top, o.width, o.height, 0, 0, o.width, o.height);
    return o;
  }

  /* تقدير الميل من تباين مجموع الصفوف */
  function skewAngle(canvas) {
    const W = 420;
    const k = Math.min(1, W / canvas.width);
    const sw = Math.round(canvas.width * k), sh = Math.round(canvas.height * k);
    const c = document.createElement('canvas');
    c.width = sw; c.height = sh;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, sw, sh);
    const src = gray(c);
    const bin = new Uint8Array(sw * sh);
    let mean = 0;
    for (let i = 0; i < bin.length; i++) mean += src.g[i];
    mean /= bin.length;
    for (let i = 0; i < bin.length; i++) bin[i] = src.g[i] < mean * 0.82 ? 1 : 0;

    let best = 0, bestScore = -1;
    for (let deg = -7; deg <= 7; deg += 0.5) {
      const rad = deg * Math.PI / 180, cos = Math.cos(rad), sin = Math.sin(rad);
      const rows = new Float64Array(sh);
      for (let y = 0; y < sh; y += 2) {
        for (let x = 0; x < sw; x += 2) {
          if (!bin[y * sw + x]) continue;
          const yy = Math.round(-sin * x + cos * y + sh / 2 + (sin * sw) / 2);
          if (yy >= 0 && yy < sh) rows[yy]++;
        }
      }
      let m = 0;
      for (let i = 0; i < sh; i++) m += rows[i];
      m /= sh;
      let v = 0;
      for (let i = 0; i < sh; i++) { const d2 = rows[i] - m; v += d2 * d2; }
      if (v > bestScore) { bestScore = v; best = deg; }
    }
    return best;
  }

  function deskew(canvas, deg) {
    if (!deg || Math.abs(deg) < 0.4) return canvas;
    return Scan.rotate(canvas, -deg);
  }

  function upscale(canvas, targetW) {
    if (canvas.width >= targetW) return canvas;
    const k = targetW / canvas.width;
    const o = document.createElement('canvas');
    o.width = Math.round(canvas.width * k);
    o.height = Math.round(canvas.height * k);
    const ctx = o.getContext('2d');
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(canvas, 0, 0, o.width, o.height);
    return o;
  }

  /* المسار الكامل اللي بيتغذّى عليه الـOCR */
  function forOCR(canvas, opts) {
    opts = opts || {};
    let c = canvas;
    if (opts.crop !== false) c = contentCrop(c);
    if (opts.deskew !== false) {
      const a = skewAngle(c);
      c = deskew(c, a);
      c._skew = a;
    }
    if (opts.upscale !== false) c = upscale(c, opts.targetW || 2400);
    if (opts.mode === 'bw') c = Scan.applyFilter(c, 'bw');
    else if (opts.mode === 'shadow') c = Scan.applyFilter(c, 'shadow');
    else if (opts.mode !== 'none') c = Scan.applyFilter(c, 'text');
    return c;
  }

  return { contentCrop: contentCrop, skewAngle: skewAngle, deskew: deskew, upscale: upscale, forOCR: forOCR };
})();
