/* detect.js — كشف الورقة: ماسك ورق (سطوع/تشبّع + عتبة محلية) + Hough lines + اختيار أفضل رباعي. */
const Detect = (function () {

  function build(srcCanvas) {
    const MAX = 600;
    const k = Math.min(1, MAX / Math.max(srcCanvas.width, srcCanvas.height));
    const w = Math.max(80, Math.round(srcCanvas.width * k));
    const h = Math.max(80, Math.round(srcCanvas.height * k));
    const c = document.createElement('canvas');
    c.width = w; c.height = h;
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(srcCanvas, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const n = w * h;
    const gray = new Float32Array(n), sat = new Float32Array(n);
    for (let i = 0, j = 0; i < n; i++, j += 4) {
      const r = d[j], g = d[j + 1], b = d[j + 2];
      gray[i] = 0.299 * r + 0.587 * g + 0.114 * b;
      const mx = Math.max(r, g, b), mn = Math.min(r, g, b);
      sat[i] = mx ? (mx - mn) / mx : 0;
    }
    // متوسط محلي (تكامل) للعتبة المحلية
    const I = new Float64Array((w + 1) * (h + 1));
    for (let y = 0; y < h; y++) {
      let s = 0;
      for (let x = 0; x < w; x++) { s += gray[y * w + x]; I[(y + 1) * (w + 1) + x + 1] = I[y * (w + 1) + x + 1] + s; }
    }
    const R = Math.max(6, Math.round(Math.min(w, h) / 16));
    const mask = new Uint8Array(n);
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - R), y1 = Math.min(h - 1, y + R);
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - R), x1 = Math.min(w - 1, x + R);
        const area = (x1 - x0 + 1) * (y1 - y0 + 1);
        const mean = (I[(y1 + 1) * (w + 1) + x1 + 1] - I[y0 * (w + 1) + x1 + 1] - I[(y1 + 1) * (w + 1) + x0] + I[y0 * (w + 1) + x0]) / area;
        const i = y * w + x;
        const bright = gray[i] > 140 && sat[i] < 0.34;
        const local = gray[i] > mean + 6;
        mask[i] = (bright || local) ? 1 : 0;
      }
    }
    return { w: w, h: h, gray: gray, mask: mask, scale: k };
  }

  /* إغلاق تقريبي على شبكة + أكبر مكوّن → رباعي */
  function maskQuad(B, cellFrac) {
    const w = B.w, h = B.h;
    const cell = Math.max(5, Math.round(w * (cellFrac || 0.05)));
    const GW = Math.ceil(w / cell), GH = Math.ceil(h / cell);
    const cov = new Float32Array(GW * GH);
    for (let y = 0; y < h; y++) {
      const gy = Math.min(GH - 1, (y / cell) | 0);
      for (let x = 0; x < w; x++) {
        if (B.mask[y * w + x]) cov[gy * GW + Math.min(GW - 1, (x / cell) | 0)]++;
      }
    }
    for (let i = 0; i < cov.length; i++) cov[i] /= (cell * cell);
    let g = new Uint8Array(GW * GH);
    for (let i = 0; i < cov.length; i++) g[i] = cov[i] > 0.35 ? 1 : 0;
    // dilate ثم erode (إغلاق)
    function morph(src, mode) {
      const out = new Uint8Array(GW * GH);
      for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) {
        let v = mode === 'max' ? 0 : 1;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= GW || yy >= GH) continue;
          const s = src[yy * GW + xx];
          if (mode === 'max') { if (s) v = 1; } else { if (!s) v = 0; }
        }
        out[y * GW + x] = v;
      }
      return out;
    }
    g = morph(morph(g, 'max'), 'min');
    // أكبر مكوّن على الشبكة
    const seen = new Uint8Array(GW * GH);
    let best = null, bestN = 0;
    const q = [];
    for (let s = 0; s < g.length; s++) {
      if (!g[s] || seen[s]) continue;
      let head = 0; q.length = 0; q.push(s); seen[s] = 1;
      const cells = [];
      while (head < q.length) {
        const p = q[head++]; cells.push(p);
        const x = p % GW, y = (p - x) / GW;
        const nb = [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]];
        for (const nb2 of nb) {
          const xx = nb2[0], yy = nb2[1];
          if (xx < 0 || yy < 0 || xx >= GW || yy >= GH) continue;
          const j = yy * GW + xx;
          if (g[j] && !seen[j]) { seen[j] = 1; q.push(j); }
        }
      }
      if (cells.length > bestN) { bestN = cells.length; best = cells; }
    }
    if (!best || bestN < 4) return null;
    let minS = 1e9, maxS = -1e9, minD = 1e9, maxD = -1e9;
    let tl = null, tr = null, br = null, bl = null;
    for (const p of best) {
      const cx = (p % GW), cy = ((p - (p % GW)) / GW);
      for (let yy = cy * cell; yy < Math.min(h, (cy + 1) * cell); yy += 2) {
        for (let xx = cx * cell; xx < Math.min(w, (cx + 1) * cell); xx += 2) {
          if (!B.mask[yy * w + xx]) continue;
          const s = xx + yy, df = xx - yy;
          if (s < minS) { minS = s; tl = [xx, yy]; }
          if (s > maxS) { maxS = s; br = [xx, yy]; }
          if (df > maxD) { maxD = df; tr = [xx, yy]; }
          if (df < minD) { minD = df; bl = [xx, yy]; }
        }
      }
    }
    if (!tl || !tr || !br || !bl) return null;
    return [tl, tr, br, bl];
  }

  function houghQuads(B, thrFrac) {
    const w = B.w, h = B.h;
    const mag = new Float32Array(w * h);
    let mx = 1;
    const g = B.gray;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx = (g[i - w + 1] + 2 * g[i + 1] + g[i + w + 1]) - (g[i - w - 1] + 2 * g[i - 1] + g[i + w - 1]);
        const gy = (g[i + w - 1] + 2 * g[i + w] + g[i + w + 1]) - (g[i - w - 1] + 2 * g[i - w] + g[i - w + 1]);
        const m = Math.abs(gx) + Math.abs(gy);
        mag[i] = m; if (m > mx) mx = m;
      }
    }
    const thr = mx * (thrFrac || 0.22);
    const NT = 90, NR = Math.ceil(Math.hypot(w, h)) + 2;
    const acc = new Int32Array(NT * NR);
    const cosT = new Float32Array(NT), sinT = new Float32Array(NT);
    for (let t = 0; t < NT; t++) { const a = t * Math.PI / NT; cosT[t] = Math.cos(a); sinT[t] = Math.sin(a); }
    const half = NR >> 1;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        if (mag[y * w + x] < thr) continue;
        for (let t = 0; t < NT; t++) {
          const r = (x * cosT[t] + y * sinT[t]) | 0;
          acc[t * NR + r + half]++;
        }
      }
    }
    let peak = 1;
    for (let i = 0; i < acc.length; i++) if (acc[i] > peak) peak = acc[i];
    const minVotes = Math.max(28, peak * 0.30);
    const peaks = [];
    for (let t = 0; t < NT; t++) {
      for (let r = 0; r < NR; r++) {
        const v = acc[t * NR + r];
        if (v < minVotes) continue;
        let isMax = true;
        for (let dt = -1; dt <= 1 && isMax; dt++) {
          for (let dr = -2; dr <= 2; dr++) {
            const tt = (t + dt + NT) % NT, rr = r + dr;
            if (rr < 0 || rr >= NR) continue;
            if (acc[tt * NR + rr] > v) { isMax = false; break; }
          }
        }
        if (isMax) peaks.push({ t: t, r: r, v: v });
      }
    }
    peaks.sort((a, b) => b.v - a.v);
    const top = peaks.slice(0, 26);
    const horiz = [], vert = [];
    for (const p of top) {
      const th = p.t * Math.PI / NT;
      const s = Math.sin(th), co = Math.cos(th);
      const line = { th: th, rho: p.r - half, v: p.v };
      if (Math.abs(s) > 0.55) horiz.push(line);
      if (Math.abs(co) > 0.55) vert.push(line);
    }
    function inter(l1, l2) {
      const det = Math.cos(l1.th) * Math.sin(l2.th) - Math.sin(l1.th) * Math.cos(l2.th);
      if (Math.abs(det) < 1e-6) return null;
      const x = (l1.rho * Math.sin(l2.th) - l2.rho * Math.sin(l1.th)) / det;
      const y = (l2.rho * Math.cos(l1.th) - l1.rho * Math.cos(l2.th)) / det;
      return [x, y];
    }
    const quads = [];
    for (let a = 0; a < horiz.length; a++) for (let b = a + 1; b < horiz.length; b++) {
      if (Math.abs(horiz[a].rho - horiz[b].rho) < h * 0.15) continue;
      for (let c = 0; c < vert.length; c++) for (let d = c + 1; d < vert.length; d++) {
        if (Math.abs(vert[c].rho - vert[d].rho) < w * 0.12) continue;
        const tl = inter(horiz[a], vert[c]), tr = inter(horiz[a], vert[d]);
        const br = inter(horiz[b], vert[d]), bl = inter(horiz[b], vert[c]);
        if (!tl || !tr || !br || !bl) continue;
        const pts = [tl, tr, br, bl];
        let inside = true;
        for (const p of pts) if (p[0] < -w * 0.05 || p[1] < -h * 0.05 || p[0] > w * 1.05 || p[1] > h * 1.05) { inside = false; break; }
        if (!inside) continue;
        quads.push(pts);
      }
    }
    return quads;
  }

  function area(q) {
    let a = 0;
    for (let i = 0; i < q.length; i++) { const p = q[i], n = q[(i + 1) % q.length]; a += p[0] * n[1] - n[0] * p[1]; }
    return Math.abs(a) / 2;
  }

  function maskAgree(q, mask, w, h) {
    let hit = 0, tot = 0;
    for (let i = 0; i <= 10; i++) {
      for (let j = 0; j <= 10; j++) {
        const u = i / 10, v = j / 10;
        const x = (1 - u) * (1 - v) * q[0][0] + u * (1 - v) * q[1][0] + u * v * q[2][0] + (1 - u) * v * q[3][0];
        const y = (1 - u) * (1 - v) * q[0][1] + u * (1 - v) * q[1][1] + u * v * q[2][1] + (1 - u) * v * q[3][1];
        const xi = Math.round(x), yi = Math.round(y);
        if (xi < 0 || yi < 0 || xi >= w || yi >= h) continue;
        tot++; if (mask[yi * w + xi]) hit++;
      }
    }
    return tot ? hit / tot : 0;
  }

  function find(srcCanvas) {
    const B = build(srcCanvas);
    const w = B.w, h = B.h, n = w * h;
    const cands = [];
    const cellFracs = [0.05];
    for (let ci = 0; ci < cellFracs.length; ci++) {
      const mq = maskQuad(B, cellFracs[ci]);
      if (mq) cands.push({ name: 'mask' + ci, q: mq });
    }
    const thrFracs = [0.22];
    for (let ti = 0; ti < thrFracs.length; ti++) {
      const hq = houghQuads(B, thrFracs[ti]);
      for (let i = 0; i < hq.length; i++) cands.push({ name: 'h' + ti, q: hq[i] });
    }

    let best = null, bestScore = 0, dbg = [];
    for (const cd of cands) {
      const q = cd.q;
      const ar = area(q) / n;
      if (ar < 0.05 || ar > 0.985) continue;
      const sides = [];
      for (let i = 0; i < 4; i++) sides.push(Math.hypot(q[(i + 1) % 4][0] - q[i][0], q[(i + 1) % 4][1] - q[i][1]));
      const ratio = Math.max.apply(null, sides) / (Math.min.apply(null, sides) || 1);
      if (ratio > 5.5) continue;
      const agree = maskAgree(q, B.mask, w, h);
      if (agree < 0.62) continue;
      const score = ar * agree;
      dbg.push({ name: cd.name, ar: +ar.toFixed(3), agree: +agree.toFixed(3), score: +score.toFixed(3) });
      if (score > bestScore) { bestScore = score; best = q; }
    }
    Detect._dbg = dbg;
    if (!best) { Scan._lastBest = null; return null; }
    const kk = 1 / B.scale;
    Scan._lastBest = { score: bestScore };
    return best.map(p => ({ x: p[0] * kk, y: p[1] * kk }));
  }

  return { find: find };
})();
