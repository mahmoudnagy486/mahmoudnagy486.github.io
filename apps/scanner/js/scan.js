/* scan.js — كشف حواف الورقة، تصحيح المنظور، والفلاتر. كله من غير مكتبات خارجية. */
const Scan = (function () {
  const USE_REFINE = false;

  function grayFromImageData(d) {
    const n = d.width * d.height, g = new Float32Array(n), p = d.data;
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      g[i] = 0.299 * p[j] + 0.587 * p[j + 1] + 0.114 * p[j + 2];
    }
    return g;
  }

  function boxBlur(g, w, h, r) {
    if (r < 1) return g;
    const tmp = new Float32Array(w * h), out = new Float32Array(w * h);
    for (let y = 0; y < h; y++) {
      let sum = 0, cnt = 0; const row = y * w;
      for (let x = -r; x <= r; x++) { if (x >= 0 && x < w) { sum += g[row + x]; cnt++; } }
      for (let x = 0; x < w; x++) {
        tmp[row + x] = sum / cnt;
        const ox = x - r, ix = x + r + 1;
        if (ox >= 0) { sum -= g[row + ox]; cnt--; }
        if (ix < w) { sum += g[row + ix]; cnt++; }
      }
    }
    for (let x = 0; x < w; x++) {
      let sum = 0, cnt = 0;
      for (let y = -r; y <= r; y++) { if (y >= 0 && y < h) { sum += tmp[y * w + x]; cnt++; } }
      for (let y = 0; y < h; y++) {
        out[y * w + x] = sum / cnt;
        const oy = y - r, iy = y + r + 1;
        if (oy >= 0) { sum -= tmp[oy * w + x]; cnt--; }
        if (iy < h) { sum += tmp[iy * w + x]; cnt++; }
      }
    }
    return out;
  }

  function otsu(hist) {
    let total = 0;
    for (let i = 0; i < 256; i++) total += hist[i];
    if (!total) return 128;
    let sum = 0;
    for (let i = 0; i < 256; i++) sum += i * hist[i];
    let sumB = 0, wB = 0, best = 0, bestT = 128;
    for (let t = 0; t < 256; t++) {
      wB += hist[t]; if (!wB) continue;
      const wF = total - wB; if (!wF) break;
      sumB += t * hist[t];
      const mB = sumB / wB, mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > best) { best = between; bestT = t; }
    }
    return bestT;
  }

  function histOf(g, lo, hi) {
    const hist = new Float64Array(256);
    const span = (hi - lo) || 1;
    for (let i = 0; i < g.length; i++) {
      let v = Math.round((g[i] - lo) * 255 / span);
      if (v < 0) v = 0; else if (v > 255) v = 255;
      hist[v]++;
    }
    return hist;
  }

  function largestComponentQuad(mask, w, h) {
    const n = w * h;
    const seen = new Uint8Array(n);
    const q = new Int32Array(n);
    let bestArea = 0, bestPts = null;
    for (let start = 0; start < n; start++) {
      if (!mask[start] || seen[start]) continue;
      let head = 0, tail = 0, area = 0;
      q[tail++] = start; seen[start] = 1;
      let minSum = 1e9, maxSum = -1e9, minDiff = 1e9, maxDiff = -1e9;
      const tl = [0, 0], br = [0, 0], tr = [0, 0], bl = [0, 0];
      while (head < tail) {
        const p = q[head++], x = p % w, y = (p - x) / w;
        area++;
        const s = x + y, df = x - y;
        if (s < minSum) { minSum = s; tl[0] = x; tl[1] = y; }
        if (s > maxSum) { maxSum = s; br[0] = x; br[1] = y; }
        if (df > maxDiff) { maxDiff = df; tr[0] = x; tr[1] = y; }
        if (df < minDiff) { minDiff = df; bl[0] = x; bl[1] = y; }
        if (x > 0 && mask[p - 1] && !seen[p - 1]) { seen[p - 1] = 1; q[tail++] = p - 1; }
        if (x < w - 1 && mask[p + 1] && !seen[p + 1]) { seen[p + 1] = 1; q[tail++] = p + 1; }
        if (y > 0 && mask[p - w] && !seen[p - w]) { seen[p - w] = 1; q[tail++] = p - w; }
        if (y < h - 1 && mask[p + w] && !seen[p + w]) { seen[p + w] = 1; q[tail++] = p + w; }
      }
      if (area > bestArea) {
        bestArea = area;
        bestPts = [[tl[0], tl[1]], [tr[0], tr[1]], [br[0], br[1]], [bl[0], bl[1]]];
      }
    }
    if (!bestPts) return null;
    return { quad: bestPts, area: bestArea / (w * h) };
  }

  function quadArea(q) {
    let a = 0;
    for (let i = 0; i < 4; i++) {
      const p = q[i], n = q[(i + 1) % 4];
      a += p[0] * n[1] - n[0] * p[1];
    }
    return Math.abs(a) / 2;
  }

  /* دعم الحواف: نسبة نقاط محيط الرباعي اللي فيها حافة فعلية */
  function edgeSupport(mask, w, h, quad) {
    let hits = 0, total = 0;
    for (let e = 0; e < 4; e++) {
      const a = quad[e], b = quad[(e + 1) % 4];
      const steps = 60;
      for (let i = 0; i <= steps; i++) {
        const x = Math.round(a[0] + (b[0] - a[0]) * i / steps);
        const y = Math.round(a[1] + (b[1] - a[1]) * i / steps);
        let found = 0;
        for (let dy = -2; dy <= 2 && !found; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx >= 0 && yy >= 0 && xx < w && yy < h && mask[yy * w + xx]) { found = 1; break; }
          }
        }
        hits += found; total++;
      }
    }
    return total ? hits / total : 0;
  }

  /* فصل الخلفية: تعبئة من حدود الصورة بمقارنة محلية (بتتبع التدرّج والإضاءة) */
  function backgroundQuad(data, w, h, tol, barrier) {
    const n = w * h;
    const bg = new Uint8Array(n);
    const stack = new Int32Array(n);
    let sp = 0;
    function seed(i) { if (!bg[i]) { bg[i] = 1; stack[sp++] = i; } }
    for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
    const tol2 = tol * tol;
    while (sp > 0) {
      const i = stack[--sp];
      const x = i % w, y = (i - x) / w;
      const r = data[i * 4], g = data[i * 4 + 1], b = data[i * 4 + 2];
      if (x > 0 && !bg[i - 1] && (!barrier || !barrier[i - 1]) && colorNear(data, i - 1, r, g, b, tol2)) { bg[i - 1] = 1; stack[sp++] = i - 1; }
      if (x < w - 1 && !bg[i + 1] && (!barrier || !barrier[i + 1]) && colorNear(data, i + 1, r, g, b, tol2)) { bg[i + 1] = 1; stack[sp++] = i + 1; }
      if (y > 0 && !bg[i - w] && (!barrier || !barrier[i - w]) && colorNear(data, i - w, r, g, b, tol2)) { bg[i - w] = 1; stack[sp++] = i - w; }
      if (y < h - 1 && !bg[i + w] && (!barrier || !barrier[i + w]) && colorNear(data, i + w, r, g, b, tol2)) { bg[i + w] = 1; stack[sp++] = i + w; }
    }
    const mask = new Uint8Array(n);
    let fg = 0;
    for (let i = 0; i < n; i++) { if (!bg[i]) { mask[i] = 1; fg++; } }
    if (fg < n * 0.03) return null;
    return largestComponentQuad(mask, w, h);
  }

  function colorNear(data, j, r, g, b, tol2) {
    const dr = data[j * 4] - r, dg = data[j * 4 + 1] - g, db = data[j * 4 + 2] - b;
    return dr * dr + dg * dg + db * db < tol2;
  }

  /* كشف حواف الورقة → ٤ نقاط بإحداثيات الصورة الأصلية، أو null */
  function detectQuad(srcCanvas) {
    if (typeof Detect !== 'undefined' && Detect.find) {
      const q = Detect.find(srcCanvas);
      if (q) return q;
    }
    return detectQuadLegacy(srcCanvas);
  }

  function detectQuadLegacy(srcCanvas) {
    const SW = 420;
    const scale = Math.min(1, SW / srcCanvas.width);
    const w = Math.max(40, Math.round(srcCanvas.width * scale));
    const h = Math.max(40, Math.round(srcCanvas.height * scale));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(srcCanvas, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h);
    const g = grayFromImageData(d);
    const blur = boxBlur(g, w, h, 2);

    const mag = new Float32Array(w * h);
    let maxMag = 1;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx = (blur[i - w + 1] + 2 * blur[i + 1] + blur[i + w + 1]) - (blur[i - w - 1] + 2 * blur[i - 1] + blur[i + w - 1]);
        const gy = (blur[i + w - 1] + 2 * blur[i + w] + blur[i + w + 1]) - (blur[i - w - 1] + 2 * blur[i - w] + blur[i - w + 1]);
        const m = Math.sqrt(gx * gx + gy * gy);
        mag[i] = m; if (m > maxMag) maxMag = m;
      }
    }
    const mh = histOf(mag, 0, maxMag);
    const mt = otsu(mh) * maxMag / 255;
    const edges = new Uint8Array(w * h);
    const border = 3;
    for (let y = border; y < h - border; y++) {
      for (let x = border; x < w - border; x++) {
        const i = y * w + x;
        if (mag[i] > mt) {
          edges[i] = 1;
          if (x > 0) edges[i - 1] = 1;
          if (x < w - 1) edges[i + 1] = 1;
          if (y > 0) edges[i - w] = 1;
          if (y < h - 1) edges[i + w] = 1;
        }
      }
    }

    const hist = histOf(blur, 0, 255);
    let acc = 0; const n = w * h; let loV = 0, hiV = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > n * 0.1) { loV = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > n * 0.1) { hiV = v; break; } }

    const cands = [];
    const barrier = new Uint8Array(w * h);
    for (let i = 0; i < barrier.length; i++) barrier[i] = mag[i] > mt * 1.6 ? 1 : 0;
    for (let bi = 0; bi < 4; bi++) {
      const tols = [8, 13, 20, 30];
      const bgq = backgroundQuad(d.data, w, h, tols[bi], bi >= 2 ? barrier : null);
      if (bgq) cands.push({ name: 'bg' + bi, quad: bgq.quad });
    }
    const ring = largestComponentQuad(edges, w, h);
    if (ring) cands.push({ name: 'ring', quad: ring.quad });
    const otsuT = otsu(hist);
    const levels = [otsuT, loV + (hiV - loV) * 0.5, loV + (hiV - loV) * 0.68, loV + (hiV - loV) * 0.82];
    for (let li = 0; li < levels.length; li++) {
      const t = levels[li];
      const mask = new Uint8Array(n);
      for (let i = 0; i < n; i++) mask[i] = blur[i] > t ? 1 : 0;
      const cc = largestComponentQuad(mask, w, h);
      if (cc) cands.push({ name: 'lum' + li, quad: cc.quad });
    }

    let best = null, bestScore = 0;
    const dbg = [];
    for (let qi = 0; qi < cands.length; qi++) {
      const quad = cands[qi].quad;
      const ar = quadArea(quad) / n;
      const sup = edgeSupport(edges, w, h, quad);
      const ok = ar >= 0.055 && ar <= 0.985 && sup >= 0.42;
      const score = ok ? ar * sup * sup : 0;
      dbg.push({ name: cands[qi].name, ar: +ar.toFixed(3), sup: +sup.toFixed(3), score: +score.toFixed(3), quad: quad });
      if (score > bestScore) { bestScore = score; best = quad; }
    }
    Scan._last = dbg;
    Scan._lastBest = best ? { quad: best, score: bestScore } : null;
    if (!best) return null;
    const k = 1 / scale;
    let out = best.map(p => ({ x: p[0] * k, y: p[1] * k }));
    if (Scan.USE_REFINE) {
      try {
        const refined = refineQuad(srcCanvas, out);
        if (refined) out = refined;
      } catch (e) {}
    }
    return out;
  }

  function solve(A, b) {
    const n = b.length;
    for (let i = 0; i < n; i++) {
      let piv = i;
      for (let r = i + 1; r < n; r++) if (Math.abs(A[r][i]) > Math.abs(A[piv][i])) piv = r;
      if (Math.abs(A[piv][i]) < 1e-9) return null;
      const tA = A[i]; A[i] = A[piv]; A[piv] = tA;
      const tb = b[i]; b[i] = b[piv]; b[piv] = tb;
      for (let r = i + 1; r < n; r++) {
        const f = A[r][i] / A[i][i];
        if (!f) continue;
        for (let c = i; c < n; c++) A[r][c] -= f * A[i][c];
        b[r] -= f * b[i];
      }
    }
    const x = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) {
      let s = b[i];
      for (let c = i + 1; c < n; c++) s -= A[i][c] * x[c];
      x[i] = s / A[i][i];
    }
    return x;
  }

  function warp(srcCanvas, quad, maxSide) {
    maxSide = maxSide || 1800;
    const TL = quad[0], TR = quad[1], BR = quad[2], BL = quad[3];
    const dist = (p, q) => Math.hypot(p.x - q.x, p.y - q.y);
    let W = Math.round(Math.max(dist(TL, TR), dist(BL, BR)));
    let H = Math.round(Math.max(dist(TL, BL), dist(TR, BR)));
    if (!W || !H) { W = srcCanvas.width; H = srcCanvas.height; }
    const k = Math.min(1, maxSide / Math.max(W, H));
    W = Math.max(16, Math.round(W * k)); H = Math.max(16, Math.round(H * k));

    const dst = [[0, 0], [W, 0], [W, H], [0, H]];
    const src = [[TL.x, TL.y], [TR.x, TR.y], [BR.x, BR.y], [BL.x, BL.y]];
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const x = dst[i][0], y = dst[i][1], u = src[i][0], v = src[i][1];
      A.push([x, y, 1, 0, 0, 0, -u * x, -u * y]); b.push(u);
      A.push([0, 0, 0, x, y, 1, -v * x, -v * y]); b.push(v);
    }
    const h = solve(A, b);
    if (!h) return null;

    const sctx = srcCanvas.getContext('2d', { willReadFrequently: true });
    const sd = sctx.getImageData(0, 0, srcCanvas.width, srcCanvas.height);
    const sp = sd.data, sw = sd.width, sh = sd.height;

    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    const octx = out.getContext('2d');
    const od = octx.createImageData(W, H);
    const op = od.data;
    const maxX = sw - 1, maxY = sh - 1;

    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const den = h[6] * x + h[7] * y + 1;
        let sx = (h[0] * x + h[1] * y + h[2]) / den;
        let sy = (h[3] * x + h[4] * y + h[5]) / den;
        if (!(sx >= 0)) sx = 0; else if (sx > maxX) sx = maxX;
        if (!(sy >= 0)) sy = 0; else if (sy > maxY) sy = maxY;
        const x0 = sx | 0, y0 = sy | 0;
        const x1 = x0 < maxX ? x0 + 1 : x0, y1 = y0 < maxY ? y0 + 1 : y0;
        const fx = sx - x0, fy = sy - y0;
        const i00 = (y0 * sw + x0) * 4, i10 = (y0 * sw + x1) * 4;
        const i01 = (y1 * sw + x0) * 4, i11 = (y1 * sw + x1) * 4;
        const o = (y * W + x) * 4;
        for (let c = 0; c < 3; c++) {
          const a1 = sp[i00 + c] + (sp[i10 + c] - sp[i00 + c]) * fx;
          const a2 = sp[i01 + c] + (sp[i11 + c] - sp[i01 + c]) * fx;
          op[o + c] = a1 + (a2 - a1) * fy;
        }
        op[o + 3] = 255;
      }
    }
    octx.putImageData(od, 0, 0);
    return out;
  }

  function stretch(arr) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < arr.length; i++) hist[arr[i]]++;
    const total = arr.length, cut = Math.floor(total * 0.02);
    let acc = 0, minV = 0, maxV = 255;
    for (let v = 0; v < 256; v++) { acc += hist[v]; if (acc > cut) { minV = v; break; } }
    acc = 0;
    for (let v = 255; v >= 0; v--) { acc += hist[v]; if (acc > cut) { maxV = v; break; } }
    if (maxV - minV < 8) return;
    const span = maxV - minV;
    for (let i = 0; i < arr.length; i++) {
      let v = Math.round((arr[i] - minV) * 255 / span);
      arr[i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
  }

  function flatten(g, w, h, radius) {
    const bg = boxBlur(g, w, h, Math.max(8, Math.round(radius)));
    const out = new Float32Array(w * h);
    for (let i = 0; i < out.length; i++) {
      const b = bg[i] || 1;
      const v = g[i] / b * 235;
      out[i] = v > 255 ? 255 : v;
    }
    return out;
  }

  function unsharp(g, w, h, amount) {
    const blur = boxBlur(g, w, h, 1);
    const out = new Float32Array(g.length);
    for (let i = 0; i < g.length; i++) {
      const v = g[i] + (g[i] - blur[i]) * amount;
      out[i] = v < 0 ? 0 : v > 255 ? 255 : v;
    }
    return out;
  }

  function sauvola(g, w, h, win, k) {
    const r = Math.max(3, win >> 1);
    const out = new Float32Array(w * h);
    const I = new Float64Array((w + 1) * (h + 1)), I2 = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let s = 0, s2 = 0;
      for (let x = 0; x < w; x++) {
        const v = g[y * w + x];
        s += v; s2 += v * v;
        I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s;
        I2[(y + 1) * (w + 1) + x + 1] = I2[y * (w + 1) + x + 1] + s2;
      }
    }
    const rect = (II, x0, y0, x1, y1) => II[(y1 + 1) * (w + 1) + x1 + 1] - II[y0 * (w + 1) + x1 + 1] - II[(y1 + 1) * (w + 1) + x0] + II[y0 * (w + 1) + x0];
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r), y1 = Math.min(h - 1, y + r);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r), x1 = Math.min(w - 1, x + r);
        const area = (x1 - x0 + 1) * (y1 - y0 + 1);
        const m = rect(I, x0, y0, x1, y1) / area;
        const v2 = rect(I2, x0, y0, x1, y1) / area;
        const sd = Math.sqrt(Math.max(0, v2 - m * m));
        const t = m * (1 + k * (sd / 128 - 1));
        out[y * w + x] = g[y * w + x] > t ? 255 : 0;
      }
    }
    return out;
  }

  const FILTERS = [
    { id: 'original', label: 'أصلي' },
    { id: 'text', label: 'توضيح النص' },
    { id: 'shadow', label: 'إزالة ظل' },
    { id: 'bw', label: 'أبيض وأسود' },
    { id: 'gray', label: 'رمادي' },
    { id: 'color', label: 'ملوّن' },
    { id: 'glossy', label: 'ورق لامع' },
    { id: 'thermal', label: 'فاتورة حرارية' }
  ];


  /* تثبيت الحواف: نزحلق كل ضلع على أقوى حافة قريبة ونعيد بناء الزوايا */
  function refineQuad(srcCanvas, quad, scaleW) {
    const W = scaleW || 900;
    const k = Math.min(1, W / srcCanvas.width);
    const w = Math.max(60, Math.round(srcCanvas.width * k));
    const h = Math.max(60, Math.round(srcCanvas.height * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(srcCanvas, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h);
    const g = boxBlur(grayFromImageData(d), w, h, 1);
    const mag = new Float32Array(w * h);
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx = (g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1]) - (g[i - w - 1] + 2 * g[i - 1] + g[i + w - 1]);
        const gy = (g[i + w - 1] + 2 * g[i + w] + g[i + w + 1]) - (g[i - w - 1] + 2 * g[i - w] + g[i - w + 1]);
        mag[i] = Math.sqrt(gx * gx + gy * gy);
      }
    }
    const q = quad.map(p => ({ x: p.x * k, y: p.y * k }));
    const lines = [];
    for (let e = 0; e < 4; e++) {
      const a = q[e], b = q[(e + 1) % 4];
      const dx = b.x - a.x, dy = b.y - a.y;
      const len = Math.hypot(dx, dy) || 1;
      const nx = -dy / len, ny = dx / len;
      const pts = [];
      const R = Math.max(6, Math.round(Math.min(w, h) * 0.02));
      for (let t = 0.12; t <= 0.88; t += 0.04) {
        const px = a.x + dx * t, py = a.y + dy * t;
        let bestM = 0, bestO = 0;
        for (let o = -R; o <= R; o++) {
          const xx = Math.round(px + nx * o), yy = Math.round(py + ny * o);
          if (xx < 1 || yy < 1 || xx >= w - 1 || yy >= h - 1) continue;
          const m = mag[yy * w + xx];
          if (m > bestM) { bestM = m; bestO = o; }
        }
        if (bestM > 22) pts.push({ x: px + nx * bestO, y: py + ny * bestO });
      }
      if (pts.length < 6) { lines.push(null); continue; }
      let mx = 0, my = 0;
      for (const p of pts) { mx += p.x; my += p.y; }
      mx /= pts.length; my /= pts.length;
      let sxx = 0, syy = 0, sxy = 0;
      for (const p of pts) { const ux = p.x - mx, uy = p.y - my; sxx += ux * ux; syy += uy * uy; sxy += ux * uy; }
      const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
      lines.push({ px: mx, py: my, dx: Math.cos(th), dy: Math.sin(th) });
    }
    function intersect(l1, l2) {
      if (!l1 || !l2) return null;
      const det = l1.dx * (-l2.dy) - l1.dy * (-l2.dx);
      if (Math.abs(det) < 1e-6) return null;
      const rx = l2.px - l1.px, ry = l2.py - l1.py;
      const t = (rx * (-l2.dy) - ry * (-l2.dx)) / det;
      return { x: l1.px + l1.dx * t, y: l1.py + l1.dy * t };
    }
    const out = [
      intersect(lines[3], lines[0]),
      intersect(lines[0], lines[1]),
      intersect(lines[1], lines[2]),
      intersect(lines[2], lines[3])
    ];
    if (out.some(p => !p)) return quad;
    const a0 = quadArea(quad.map(p => [p.x * k, p.y * k]));
    const a1 = quadArea(out.map(p => [p.x, p.y]));
    if (!a1 || a1 < a0 * 0.6 || a1 > a0 * 1.6) return quad;
    for (const p of out) {
      if (p.x < -w * 0.03 || p.y < -h * 0.03 || p.x > w * 1.03 || p.y > h * 1.03) return quad;
    }
    return out.map(p => ({ x: p.x / k, y: p.y / k }));
  }

  /* ===== المعالجة الأوتوماتيك: كشف → قص → فلتر تلقائي ===== */
  function analyze(canvas) {
    const W = 220;
    const k = Math.min(1, W / canvas.width);
    const w = Math.max(20, Math.round(canvas.width * k)), h = Math.max(20, Math.round(canvas.height * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(canvas, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    let sum = 0, sum2 = 0, sat = 0, hi = 0, n = w * h;
    const blocks = [];
    const BW = 6, BH = 6;
    for (let by = 0; by < BH; by++) for (let bx = 0; bx < BW; bx++) blocks.push({ s: 0, n: 0 });
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        const r = d[i], g = d[i + 1], b = d[i + 2];
        const lum = 0.299 * r + 0.587 * g + 0.114 * b;
        sum += lum; sum2 += lum * lum;
        const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
        sat += mx ? (mx - mn) / mx : 0;
        if (lum > 246) hi++;
        const bi = Math.min(BH - 1, Math.floor(y / h * BH)) * BW + Math.min(BW - 1, Math.floor(x / w * BW));
        blocks[bi].s += lum; blocks[bi].n++;
      }
    }
    const mean = sum / n;
    const std = Math.sqrt(Math.max(0, sum2 / n - mean * mean));
    const bm = blocks.map(b => b.n ? b.s / b.n : mean);
    const shadow = (Math.max.apply(null, bm) - Math.min.apply(null, bm)) / 255;
    return { mean: mean, std: std, sat: sat / n, highlight: hi / n, shadow: shadow, aspect: canvas.width / canvas.height };
  }

  /* اختيار الفلتر الأنسب من غير تدخّل */
  function pickFilter(st) {
    if (st.aspect > 2.1 && st.std < 90) return 'thermal';
    if (st.highlight > 0.02 && st.highlight < 0.16 && st.mean < 215) return 'glossy';
    if (st.shadow > 0.34) return 'shadow';
    if (st.sat > 0.16) return 'color';
    if (st.std < 46) return 'text';
    return 'text';
  }

  /* توسيع الرباعي للخارج شوية عشان ما نقصّش حاجة عند حدود الورقة */
  function expandQuad(quad, f) {
    f = f === undefined ? 0.015 : f;
    if (!quad || quad.length < 4) return quad;
    let cx = 0, cy = 0;
    for (const p of quad) { cx += p.x; cy += p.y; }
    cx /= quad.length; cy /= quad.length;
    return quad.map(function (p) {
      return { x: p.x + (p.x - cx) * f, y: p.y + (p.y - cy) * f };
    });
  }

  function insetQuad(canvas, f) {
    f = f || 0.025;
    return [
      { x: canvas.width * f, y: canvas.height * f },
      { x: canvas.width * (1 - f), y: canvas.height * f },
      { x: canvas.width * (1 - f), y: canvas.height * (1 - f) },
      { x: canvas.width * f, y: canvas.height * (1 - f) }
    ];
  }

  /* المسار الأوتوماتيك الكامل: بيرجّع {canvas, filter, confidence, note, quad} */
  function autoProcess(srcCanvas, opts) {
    opts = opts || {};
    let quad = null;
    try { quad = detectQuad(srcCanvas); } catch (e) {}
    const best = Scan._lastBest;
    const conf = (quad && best) ? best.score : 0;
    let cropped = null, note = '';
    let quadFrac = 0;
    if (quad) {
      let a = 0;
      for (let i = 0; i < quad.length; i++) {
        const p1 = quad[i], p2 = quad[(i + 1) % quad.length];
        a += p1.x * p2.y - p2.x * p1.y;
      }
      quadFrac = Math.abs(a / 2) / (srcCanvas.width * srcCanvas.height);
    }
    if (quad && conf >= 0.35 && quadFrac >= 0.55) {
      cropped = warp(srcCanvas, expandQuad(quad, 0.018), opts.maxSide || 1800);
    }
    if (!cropped) {
      cropped = warp(srcCanvas, insetQuad(srcCanvas, 0.02), opts.maxSide || 1800) || srcCanvas;
      note = (quadFrac > 0 && quadFrac < 0.55)
        ? 'الكشف لقى جزء من الورقة بس — استخدمت الإطار الكامل، تقدر تعدّل'
        : 'الكشف مش واثق — اتقص بإطار احتياطي، تقدر تعدّل';
    }
    try {
      if (typeof Prep !== 'undefined') {
        const a = Prep.skewAngle(cropped);
        if (Math.abs(a) > 0.35 && Math.abs(a) < 8) cropped = Prep.deskew(cropped, a);
        if (cropped.width < 1500) cropped = Prep.upscale(cropped, 2000);
      }
    } catch (e) {}
    const st = analyze(cropped);
    const filter = opts.filter || pickFilter(st);
    const out = applyFilter(cropped, filter);
    return { canvas: out, filter: filter, confidence: conf, note: note, quad: quad, stats: st };
  }

  /* نسخة مخصّصة للـOCR: نشيل خطوط الجدول (بتقطع النص) + ثنائية محلية.
     مش بنعرضها للمستخدم — الصورة المعروضة تفضل زي ما هي. */
  function ocrCanvas(processed) {
    let c = clone(processed);
    try {
      if (typeof Table !== 'undefined' && Table.detectGrid) {
        const grid = Table.detectGrid(processed);
        if (grid && grid.h && grid.h.length >= 3) {
          const cx = c.getContext('2d');
          cx.fillStyle = '#fff';
          const ht = grid.hT || [], vt = grid.vT || [];
          for (let i = 0; i < grid.h.length; i++) {
            const t = Math.max(1, ht[i] || 2) + 1;
            cx.fillRect(0, grid.h[i] - t / 2, c.width, t);
          }
          for (let i = 0; i < (grid.v || []).length; i++) {
            const t = Math.max(1, vt[i] || 2) + 1;
            cx.fillRect(grid.v[i] - t / 2, 0, t, c.height);
          }
        }
      }
    } catch (e) {}
    try { c = applyFilter(c, 'bw'); } catch (e) {}
    return c;
  }

  function clone(c) {
    const o = document.createElement('canvas');
    o.width = c.width; o.height = c.height;
    o.getContext('2d').drawImage(c, 0, 0);
    return o;
  }

  function applyFilter(srcCanvas, id) {
    if (!id || id === 'original') return clone(srcCanvas);
    const w = srcCanvas.width, h = srcCanvas.height;
    const sctx = srcCanvas.getContext('2d', { willReadFrequently: true });
    const sd = sctx.getImageData(0, 0, w, h);
    const p = sd.data;
    const out = document.createElement('canvas');
    out.width = w; out.height = h;
    const octx = out.getContext('2d');
    const od = octx.createImageData(w, h);
    const op = od.data;

    if (id === 'color' || id === 'glossy') {
      const chans = [new Float32Array(w * h), new Float32Array(w * h), new Float32Array(w * h)];
      for (let i = 0, j = 0; i < w * h; i++, j += 4) {
        chans[0][i] = p[j]; chans[1][i] = p[j + 1]; chans[2][i] = p[j + 2];
      }
      const rad = Math.max(10, Math.round(Math.min(w, h) / 14));
      const flat = chans.map(c => flatten(c, w, h, rad));
      for (let i = 0, j = 0; i < w * h; i++, j += 4) {
        let r = flat[0][i], g2 = flat[1][i], b = flat[2][i];
        const lum = 0.299 * r + 0.587 * g2 + 0.114 * b;
        if (id === 'glossy' && lum > 232) { r *= 0.93; g2 *= 0.93; b *= 0.93; }
        const sat = 1.15;
        r = lum + (r - lum) * sat; g2 = lum + (g2 - lum) * sat; b = lum + (b - lum) * sat;
        op[j] = r; op[j + 1] = g2; op[j + 2] = b; op[j + 3] = 255;
      }
    } else {
      const g = grayFromImageData(sd);
      let res;
      if (id === 'gray') { res = g; stretch(res); }
      else if (id === 'shadow') { res = flatten(g, w, h, Math.min(w, h) / 12); stretch(res); }
      else if (id === 'text') {
        res = unsharp(flatten(g, w, h, Math.min(w, h) / 12), w, h, 0.8);
        stretch(res);
        for (let i = 0; i < res.length; i++) {
          let v = 255 * Math.pow(Math.max(0, res[i]) / 255, 0.88);
          if (v > 232) v = 255;
          if (v < 26) v = 0;
          res[i] = v;
        }
      }
      else if (id === 'bw' || id === 'thermal') {
        const base = flatten(g, w, h, Math.min(w, h) / 12);
        const win = Math.max(9, Math.round((id === 'thermal' ? Math.min(w, h) / 34 : Math.min(w, h) / 22)));
        res = sauvola(base, w, h, win, id === 'thermal' ? 0.14 : 0.22);
      } else res = g;
      for (let i = 0, j = 0; i < w * h; i++, j += 4) {
        const v = res[i] < 0 ? 0 : res[i] > 255 ? 255 : res[i];
        op[j] = op[j + 1] = op[j + 2] = v; op[j + 3] = 255;
      }
    }
    octx.putImageData(od, 0, 0);
    return out;
  }

  function rotate(canvas, deg) {
    const rad = deg * Math.PI / 180;
    const w = canvas.width, h = canvas.height;
    const nw = Math.abs(Math.cos(rad)) * w + Math.abs(Math.sin(rad)) * h;
    const nh = Math.abs(Math.sin(rad)) * w + Math.abs(Math.cos(rad)) * h;
    const o = document.createElement('canvas');
    o.width = Math.round(nw); o.height = Math.round(nh);
    const ctx = o.getContext('2d');
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, o.width, o.height);
    ctx.translate(o.width / 2, o.height / 2);
    ctx.rotate(rad);
    ctx.drawImage(canvas, -w / 2, -h / 2);
    return o;
  }

  function splitHalves(canvas) {
    const mid = Math.round(canvas.width / 2);
    const mk = (sx, sw) => {
      const o = document.createElement('canvas');
      o.width = sw; o.height = canvas.height;
      o.getContext('2d').drawImage(canvas, sx, 0, sw, canvas.height, 0, 0, sw, canvas.height);
      return o;
    };
    return [mk(0, mid), mk(mid, canvas.width - mid)];
  }

  function toBlob(canvas, quality, maxSide) {
    let c = canvas;
    if (maxSide && Math.max(c.width, c.height) > maxSide) {
      const k = maxSide / Math.max(c.width, c.height);
      const o = document.createElement('canvas');
      o.width = Math.round(c.width * k); o.height = Math.round(c.height * k);
      o.getContext('2d').drawImage(c, 0, 0, o.width, o.height);
      c = o;
    }
    return new Promise(res => c.toBlob(b => res(b), 'image/jpeg', quality || 0.82));
  }

  function canvasFromBlob(blob) {
    return new Promise((res, rej) => {
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = function () {
        const c = document.createElement('canvas');
        c.width = img.naturalWidth; c.height = img.naturalHeight;
        c.getContext('2d').drawImage(img, 0, 0);
        URL.revokeObjectURL(url);
        res(c);
      };
      img.onerror = function (e) { URL.revokeObjectURL(url); rej(e); };
      img.src = url;
    });
  }

  return { ocrCanvas: ocrCanvas, expandQuad: expandQuad, detectQuad: detectQuad, refineQuad: refineQuad, USE_REFINE: USE_REFINE, warp: warp, applyFilter: applyFilter, autoProcess: autoProcess, analyze: analyze, pickFilter: pickFilter, insetQuad: insetQuad, rotate: rotate, splitHalves: splitHalves, toBlob: toBlob, clone: clone, canvasFromBlob: canvasFromBlob, FILTERS: FILTERS, boxBlur: boxBlur };
})();
