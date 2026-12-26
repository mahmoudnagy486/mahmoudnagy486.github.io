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
    const mag = new Float32Array(n);
    let mx = 1;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx = (gray[i - w + 1] + 2 * gray[i + 1] + gray[i + w + 1]) - (gray[i - w - 1] + 2 * gray[i - 1] + gray[i + w - 1]);
        const gy = (gray[i + w - 1] + 2 * gray[i + w] + gray[i + w + 1]) - (gray[i - w - 1] + 2 * gray[i - w] + gray[i - w + 1]);
        const m = Math.abs(gx) + Math.abs(gy);
        mag[i] = m; if (m > mx) mx = m;
      }
    }
    const soft = Scan.boxBlur(gray, w, h, Math.max(6, Math.round(w * 0.025)));
    const magB = new Float32Array(n);
    let mxB = 1;
    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const i = y * w + x;
        const gx = (soft[i - w + 1] + 2 * soft[i + 1] + soft[i + w + 1]) - (soft[i - w - 1] + 2 * soft[i - 1] + soft[i + w - 1]);
        const gy = (soft[i + w - 1] + 2 * soft[i + w] + soft[i + w + 1]) - (soft[i - w - 1] + 2 * soft[i - w] + soft[i - w + 1]);
        const m = Math.abs(gx) + Math.abs(gy);
        magB[i] = m; if (m > mxB) mxB = m;
      }
    }
    return { w: w, h: h, gray: gray, mask: mask, scale: k, mag: mag, mxEdge: mx, magB: magB, mxB: mxB, soft: soft };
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
    const mag = B.magB, mx = B.mxB;
    const thr = mx * (thrFrac || 0.18);
    const edgeThr = mx * 0.16;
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
    const minVotes = Math.max(22, peak * 0.26);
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


  /* تعبئة الخلفية من حدود الصورة (مقارنة محلية) — للورق الأبيض على خلفية فاتحة */
  function borderQuad(B, tol) {
    const w = B.w, h = B.h, n = w * h;
    const d = B.gray;
    const seen = new Uint8Array(n);
    const stack = new Int32Array(n);
    let sp = 0;
    function seed(i) { if (!seen[i]) { seen[i] = 1; stack[sp++] = i; } }
    for (let x = 0; x < w; x++) { seed(x); seed((h - 1) * w + x); }
    for (let y = 0; y < h; y++) { seed(y * w); seed(y * w + w - 1); }
    const barrier = new Uint8Array(n);
    for (let i = 0; i < n; i++) barrier[i] = B.magB[i] > B.mxB * 0.12 ? 1 : 0;
    while (sp > 0) {
      const i = stack[--sp];
      const x = i % w, y = (i - x) / w;
      const v = d[i];
      if (x > 0 && !seen[i - 1] && !barrier[i - 1] && Math.abs(d[i - 1] - v) < tol) { seen[i - 1] = 1; stack[sp++] = i - 1; }
      if (x < w - 1 && !seen[i + 1] && !barrier[i + 1] && Math.abs(d[i + 1] - v) < tol) { seen[i + 1] = 1; stack[sp++] = i + 1; }
      if (y > 0 && !seen[i - w] && !barrier[i - w] && Math.abs(d[i - w] - v) < tol) { seen[i - w] = 1; stack[sp++] = i - w; }
      if (y < h - 1 && !seen[i + w] && !barrier[i + w] && Math.abs(d[i + w] - v) < tol) { seen[i + w] = 1; stack[sp++] = i + w; }
    }
    const mask = new Uint8Array(n);
    let fg = 0;
    for (let i = 0; i < n; i++) if (!seen[i]) { mask[i] = 1; fg++; }
    if (fg < n * 0.04 || fg > n * 0.97) return null;
    const vis = new Uint8Array(n);
    let best = null, bestA = 0, bestMask = null;
    const q = new Int32Array(n);
    for (let st = 0; st < n; st++) {
      if (!mask[st] || vis[st]) continue;
      let head = 0, tail = 0, areaN = 0;
      q[tail++] = st; vis[st] = 1;
      let minS = 1e9, maxS = -1e9, minD = 1e9, maxD = -1e9;
      let tl = null, tr = null, br = null, bl = null;
      while (head < tail) {
        const p2 = q[head++], x = p2 % w, y = (p2 - x) / w;
        areaN++;
        const s2 = x + y, df = x - y;
        if (s2 < minS) { minS = s2; tl = [x, y]; }
        if (s2 > maxS) { maxS = s2; br = [x, y]; }
        if (df > maxD) { maxD = df; tr = [x, y]; }
        if (df < minD) { minD = df; bl = [x, y]; }
        if (x > 0 && mask[p2 - 1] && !vis[p2 - 1]) { vis[p2 - 1] = 1; q[tail++] = p2 - 1; }
        if (x < w - 1 && mask[p2 + 1] && !vis[p2 + 1]) { vis[p2 + 1] = 1; q[tail++] = p2 + 1; }
        if (y > 0 && mask[p2 - w] && !vis[p2 - w]) { vis[p2 - w] = 1; q[tail++] = p2 - w; }
        if (y < h - 1 && mask[p2 + w] && !vis[p2 + w]) { vis[p2 + w] = 1; q[tail++] = p2 + w; }
      }
      if (areaN > bestA && tl && tr && br && bl) { bestA = areaN; best = [tl, tr, br, bl]; bestMask = mask; }
    }
    if (best) best.mask = bestMask;
    return best;
  }


  /* رباعي بمحور رئيسي (PCA) — بيمسك المستندات الرفيعة اللي طريقة الأطراف بتفشل فيها */
  function pcaQuad(mask, w, h) {
    const n = w * h;
    const vis = new Uint8Array(n);
    const q = new Int32Array(n);
    let bestPts = null, bestA = 0;
    for (let st = 0; st < n; st++) {
      if (!mask[st] || vis[st]) continue;
      let head = 0, tail = 0;
      q[tail++] = st; vis[st] = 1;
      const pts = [];
      while (head < tail) {
        const p2 = q[head++], x = p2 % w, y = (p2 - x) / w;
        if (pts.length < 4000) pts.push(x, y);
        if (x > 0 && mask[p2 - 1] && !vis[p2 - 1]) { vis[p2 - 1] = 1; q[tail++] = p2 - 1; }
        if (x < w - 1 && mask[p2 + 1] && !vis[p2 + 1]) { vis[p2 + 1] = 1; q[tail++] = p2 + 1; }
        if (y > 0 && mask[p2 - w] && !vis[p2 - w]) { vis[p2 - w] = 1; q[tail++] = p2 - w; }
        if (y < h - 1 && mask[p2 + w] && !vis[p2 + w]) { vis[p2 + w] = 1; q[tail++] = p2 + w; }
      }
      const cnt = tail;
      if (cnt > bestA && pts.length >= 40) { bestA = cnt; bestPts = pts; }
    }
    if (!bestPts) return null;
    const m = bestPts.length / 2;
    let mx = 0, my = 0;
    for (let i = 0; i < bestPts.length; i += 2) { mx += bestPts[i]; my += bestPts[i + 1]; }
    mx /= m; my /= m;
    let sxx = 0, syy = 0, sxy = 0;
    for (let i = 0; i < bestPts.length; i += 2) {
      const ux = bestPts[i] - mx, uy = bestPts[i + 1] - my;
      sxx += ux * ux; syy += uy * uy; sxy += ux * uy;
    }
    sxx /= m; syy /= m; sxy /= m;
    const th = 0.5 * Math.atan2(2 * sxy, sxx - syy);
    const c = Math.cos(th), s2 = Math.sin(th);
    let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
    for (let i = 0; i < bestPts.length; i += 2) {
      const ux = bestPts[i] - mx, uy = bestPts[i + 1] - my;
      const u = ux * c + uy * s2, v = -ux * s2 + uy * c;
      if (u < minU) minU = u; if (u > maxU) maxU = u;
      if (v < minV) minV = v; if (v > maxV) maxV = v;
    }
    function pt(u, v) { return [mx + u * c - v * s2, my + u * s2 + v * c]; }
    return [pt(minU, minV), pt(maxU, minV), pt(maxU, maxV), pt(minU, maxV)];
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

  function edgeAgree(q, B) {
    const w = B.w, h = B.h, thr = B.mxB * 0.12;
    let hit = 0, tot = 0;
    for (let e = 0; e < 4; e++) {
      const a = q[e], b = q[(e + 1) % 4];
      const steps = 48;
      for (let i = 0; i <= steps; i++) {
        const x = Math.round(a[0] + (b[0] - a[0]) * i / steps);
        const y = Math.round(a[1] + (b[1] - a[1]) * i / steps);
        let found = 0;
        for (let dy = -2; dy <= 2 && !found; dy++) {
          for (let dx = -2; dx <= 2; dx++) {
            const xx = x + dx, yy = y + dy;
            if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
            if (B.magB[yy * w + xx] > thr) { found = 1; break; }
          }
        }
        hit += found; tot++;
      }
    }
    return tot ? hit / tot : 0;
  }

  /* تعديل بسيط للزوايا (±٦ بكسل) على خريطة الحواف الكبيرة */
  function nudge(quad, B) {
    const w = B.w, h = B.h, R = 6, thr = B.mxB * 0.10;
    return quad.map(function (p) {
      let sx = 0, sy = 0, sw = 0;
      const cx = Math.round(p[0]), cy = Math.round(p[1]);
      for (let dy = -R; dy <= R; dy++) {
        for (let dx = -R; dx <= R; dx++) {
          const x = cx + dx, y = cy + dy;
          if (x < 0 || y < 0 || x >= w || y >= h) continue;
          const m = B.magB[y * w + x];
          if (m < thr) continue;
          const wgt = m / (1 + Math.abs(dx) + Math.abs(dy));
          sx += x * wgt; sy += y * wgt; sw += wgt;
        }
      }
      if (!sw) return p;
      return [sx / sw, sy / sw];
    });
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
    const p0 = pcaQuad(B.mask, w, h);
    if (p0) cands.push({ name: 'maskP', q: p0 });
    const tols = [7, 12, 22];
    for (let i = 0; i < tols.length; i++) {
      const q = borderQuad(B, tols[i]);
      if (q) {
        cands.push({ name: 'border' + i, q: q });
        if (q.mask) {
          const pq = pcaQuad(q.mask, w, h);
          if (pq) cands.push({ name: 'borderP' + i, q: pq });
        }
      }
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
      const rej = [];
      if (ar < 0.05 || ar > 0.985) rej.push('area');
      const sides = [];
      for (let i = 0; i < 4; i++) sides.push(Math.hypot(q[(i + 1) % 4][0] - q[i][0], q[(i + 1) % 4][1] - q[i][1]));
      const ratio = Math.max.apply(null, sides) / (Math.min.apply(null, sides) || 1);
      if (ratio > 5.5) rej.push('ratio');
      const agree = maskAgree(q, B.mask, w, h);
      if (agree < 0.62) rej.push('agree');
      const edgeA = edgeAgree(q, B);
      if (edgeA < 0.30) rej.push('edge');
      if (rej.length) { dbg.push({ name: cd.name, ar: +ar.toFixed(3), agree: +agree.toFixed(3), edge: +edgeA.toFixed(3), rej: rej.join(',') }); continue; }
      const score = ar * agree * (0.4 + 0.6 * edgeA);
      dbg.push({ name: cd.name, ar: +ar.toFixed(3), agree: +agree.toFixed(3), edge: +edgeA.toFixed(3), score: +score.toFixed(3) });
      if (score > bestScore) { bestScore = score; best = q; }
    }
    Detect._dbg = dbg;
    if (!best) { Scan._lastBest = null; return null; }
    const kk = 1 / B.scale;
    const moved = nudge(best, B);
    const a1 = area(best), a2 = area(moved);
    const out = (a2 > a1 * 0.75 && a2 < a1 * 1.35) ? moved : best;
    Scan._lastBest = { score: bestScore };
    return out.map(p => ({ x: p[0] * kk, y: p[1] * kk }));
  }

  return { find: find };
})();
