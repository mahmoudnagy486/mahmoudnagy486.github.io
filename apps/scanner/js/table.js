/* table.js — كشف جدول من صورة وتحويله لصفوف وأعمدة حقيقية. */
const Table = (function () {

  /* شيل الخطوط الطويلة قبل الـOCR — الخطوط بتخلي المحرك يرجّع صفر كلمات */
  function stripLongLines(canvas) {
    const W = canvas.width, H = canvas.height;
    const src = canvas.getContext('2d', { willReadFrequently: true });
    const img = src.getImageData(0, 0, W, H);
    const p = img.data;
    const dark = new Uint8Array(W * H);
    for (let i = 0, j = 0; i < W * H; i++, j += 4) {
      dark[i] = (0.299 * p[j] + 0.587 * p[j + 1] + 0.114 * p[j + 2]) < 150 ? 1 : 0;
    }
    const kill = new Uint8Array(W * H);
    const hMin = Math.max(40, W * 0.18), vMin = Math.max(40, H * 0.18);
    for (let y = 0; y < H; y++) {
      let run = 0;
      for (let x = 0; x <= W; x++) {
        if (x < W && dark[y * W + x]) { run++; continue; }
        if (run >= hMin) {
          for (let k = x - run; k < x; k++) {
            for (let dy = -1; dy <= 1; dy++) {
              const yy = y + dy;
              if (yy >= 0 && yy < H) kill[yy * W + k] = 1;
            }
          }
        }
        run = 0;
      }
    }
    for (let x = 0; x < W; x++) {
      let run = 0;
      for (let y = 0; y <= H; y++) {
        if (y < H && dark[y * W + x]) { run++; continue; }
        if (run >= vMin) {
          for (let k = y - run; k < y; k++) {
            for (let dx = -1; dx <= 1; dx++) {
              const xx = x + dx;
              if (xx >= 0 && xx < W) kill[k * W + xx] = 1;
            }
          }
        }
        run = 0;
      }
    }
    for (let i = 0, j = 0; i < W * H; i++, j += 4) {
      if (kill[i]) { p[j] = 255; p[j + 1] = 255; p[j + 2] = 255; }
    }
    const out = document.createElement('canvas');
    out.width = W; out.height = H;
    out.getContext('2d').putImageData(img, 0, 0);
    return out;
  }

  /* كشف شبكة الجدول من رسم تقاطعات الخطوط الطويلة */
  function detectGrid(canvas) {
    const W = canvas.width, H = canvas.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const d = ctx.getImageData(0, 0, W, H).data;
    let sum = 0;
    for (let i = 0, j = 0; i < W * H; i++, j += 4) {
      sum += 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
    }
    const mean = sum / (W * H);
    const thr = Math.min(150, mean * 0.78);
    const dark = new Uint8Array(W * H);
    for (let i = 0, j = 0; i < W * H; i++, j += 4) {
      const v = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
      dark[i] = v < thr ? 1 : 0;
    }

    const hCand = [];
    for (let y = 0; y < H; y++) {
      let run = 0, best = 0;
      for (let x = 0; x < W; x++) {
        if (dark[y * W + x]) { run++; if (run > best) best = run; } else run = 0;
      }
      if (best > W * 0.22) hCand.push({ y: y });
    }
    const vCand = [];
    for (let x = 0; x < W; x++) {
      let run = 0, best = 0;
      for (let y = 0; y < H; y++) {
        if (dark[y * W + x]) { run++; if (run > best) best = run; } else run = 0;
      }
      if (best > H * 0.15) vCand.push({ x: x });
    }
    function group(list, key, gap) {
      const out = [];
      let cur = null;
      for (const it of list) {
        if (cur === null || it[key] - cur.last > gap) { cur = { last: it[key], items: [it] }; out.push(cur); }
        else { cur.last = it[key]; cur.items.push(it); }
      }
      return out.map(function (g) {
        let s = 0; for (const it of g.items) s += it[key];
        return Math.round(s / g.items.length);
      });
    }
    const hLines = group(hCand, 'y', 4);
    const vLines = group(vCand, 'x', 4);
    if (hLines.length < 3 || vLines.length < 3) return { h: [], v: [], band: null };

    function intersects(x, y) {
      for (let dy = -3; dy <= 3; dy++) {
        for (let dx = -3; dx <= 3; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= W || yy >= H) continue;
          if (dark[yy * W + xx]) return true;
        }
      }
      return false;
    }
    const link = [];
    for (let vi = 0; vi < vLines.length; vi++) {
      link[vi] = [];
      for (let hi = 0; hi < hLines.length; hi++) if (intersects(vLines[vi], hLines[hi])) link[vi].push(hi);
    }

    let bestGrid = null, bestScore = 0;
    for (let seed = 0; seed < vLines.length; seed++) {
      let hs = link[seed].slice();
      if (hs.length < 3) continue;
      let vs = [seed];
      let changed = true, guard = 0;
      while (changed && guard++ < 20) {
        changed = false;
        for (let vi = 0; vi < vLines.length; vi++) {
          if (vs.indexOf(vi) >= 0) continue;
          let all = true;
          for (const h of hs) if (link[vi].indexOf(h) < 0) { all = false; break; }
          if (all) { vs.push(vi); changed = true; }
        }
        const keep = hs.filter(function (h) {
          for (const vi of vs) if (link[vi].indexOf(h) < 0) return false;
          return true;
        });
        if (keep.length !== hs.length) { hs = keep; changed = true; }
        if (hs.length < 3) break;
      }
      if (hs.length < 3 || vs.length < 3) continue;
      const score = (hs.length - 1) * (vs.length - 1);
      if (score > bestScore) {
        bestScore = score;
        bestGrid = {
          h: hs.map(function (i) { return hLines[i]; }).sort(function (a, b) { return a - b; }),
          v: vs.map(function (i) { return vLines[i]; }).sort(function (a, b) { return a - b; })
        };
      }
    }
    if (!bestGrid) return { h: [], v: [], band: null, hT: [], vT: [] };
    function med(a) { a = a.filter(function (v) { return v > 0; }).sort(function (x, y) { return x - y; }); return a.length ? a[Math.floor(a.length / 2)] : 2; }
    function thickH(y0) {
      const c = [];
      for (let k = 1; k <= 9; k++) {
        const x = Math.round(W * k / 10);
        let t = 0;
        for (let dy = -6; dy <= 6; dy++) { const yy = y0 + dy; if (yy >= 0 && yy < H && dark[yy * W + x]) t++; }
        c.push(t);
      }
      return Math.max(1, med(c));
    }
    function thickV(x0) {
      const c = [];
      for (let k = 1; k <= 9; k++) {
        const y = Math.round(H * k / 10);
        let t = 0;
        for (let dx = -6; dx <= 6; dx++) { const xx = x0 + dx; if (xx >= 0 && xx < W && dark[y * W + xx]) t++; }
        c.push(t);
      }
      return Math.max(1, med(c));
    }
    // (١) الطريقة القديمة: كتلة خطوط متقاربة (≤ 6% من ارتفاع الصورة)
    const runs = [];
    let curRun = [bestGrid.h[0]];
    for (let i = 1; i < bestGrid.h.length; i++) {
      if (bestGrid.h[i] - bestGrid.h[i - 1] <= H * 0.06) curRun.push(bestGrid.h[i]);
      else { runs.push(curRun); curRun = [bestGrid.h[i]]; }
    }
    runs.push(curRun);
    let main = runs[0];
    for (const r of runs) if (r.length > main.length) main = r;

    // (٢) لو ماوصلتش ٣ خطوط: كتلة بالوسيط (لجداول متباعدة الصفوف)
    if (main.length < 3) {
      const hs = bestGrid.h.slice().sort(function (a, b) { return a - b; });
      const gaps = [];
      for (let i = 1; i < hs.length; i++) gaps.push(hs[i] - hs[i - 1]);
      const sg = gaps.slice().sort(function (a, b) { return a - b; });
      const medGap = sg.length ? sg[Math.floor(sg.length / 2)] : 0;
      const limit = Math.max(8, medGap * 1.8);
      let best = [], cur = [hs[0]];
      for (let i = 1; i < hs.length; i++) {
        if (hs[i] - hs[i - 1] <= limit) cur.push(hs[i]);
        else { if (cur.length > best.length) best = cur; cur = [hs[i]]; }
      }
      if (cur.length > best.length) best = cur;
      main = best;
    }
    if (main.length < 3) return { h: [], v: [], band: null, hT: [], vT: [] };
    return {
      h: main, v: bestGrid.v, band: [main[0], main[main.length - 1]],
      hT: main.map(thickH), vT: bestGrid.v.map(thickV)
    };
  }

  function cellOf(x, y, grid) {
    let r = -1, c = -1;
    for (let i = 0; i < grid.h.length - 1; i++) if (y >= grid.h[i] && y < grid.h[i + 1]) { r = i; break; }
    for (let j = 0; j < grid.v.length - 1; j++) if (x >= grid.v[j] && x < grid.v[j + 1]) { c = j; break; }
    return { r: r, c: c };
  }

  function emptyGrid(nr, nc) {
    const out = [];
    for (let i = 0; i < nr; i++) { const row = []; for (let j = 0; j < nc; j++) row.push(''); out.push(row); }
    return out;
  }

  /* استخراج الجدول من إحداثيات الكلمات: أعمدة من الفراغات، صفوف من السطور، وتحقق قبل الإخراج */
  async function extract(canvas, onProgress) {
    const W0 = canvas.width, H0 = canvas.height;
    let k = 1;
    const minSide = 1600;
    let gEarly = null;
    try { gEarly = detectGrid(canvas); } catch (e) {}
    const hasGridEarly = !!(gEarly && gEarly.h && gEarly.h.length >= 3 && gEarly.v && gEarly.v.length >= 2);
    if (hasGridEarly && Math.min(W0, H0) < minSide) k = Math.min(4, minSide / Math.min(W0, H0));
    let ocrSrc = canvas;
    if (k > 1.02) {
      ocrSrc = document.createElement('canvas');
      ocrSrc.width = Math.round(W0 * k);
      ocrSrc.height = Math.round(H0 * k);
      const ox = ocrSrc.getContext('2d');
      ox.imageSmoothingQuality = 'high';
      ox.drawImage(canvas, 0, 0, ocrSrc.width, ocrSrc.height);
    }
    if (hasGridEarly) { try { ocrSrc = stripLongLines(ocrSrc); } catch (e) {} }
    let allWords = await OCR.recognizeWords(ocrSrc, 'ara+eng', 3, onProgress);
    if (k > 1.02) allWords = allWords.map(function (w) {
      return { text: w.text, x0: w.x0 / k, y0: w.y0 / k, x1: w.x1 / k, y1: w.y1 / k };
    });
    if (allWords.length < 6) return { ok: false, reason: 'مفيش كلام كفاية في الصورة', rows: [] };

    const W = canvas.width, H = canvas.height;
    const grid = detectGrid(canvas);
    let words = allWords, cols = [], tableTop = 0, tableBottom = H;
    let rowT = [], colT = [];

    if (grid.v.length >= 2) {
      // جدول بخطوط: نطاقه من الخطوط نفسها
      const x0 = grid.v[0], x1 = grid.v[grid.v.length - 1];
      cols = grid.v.slice();
      colT = (grid.vT || []).slice();
      // هامش بس لو فيه كلام فعلاً بره آخر خط (وإلا يبقى عمود وهمي)
      const lastX = cols[cols.length - 1];
      const hasRight = allWords.some(function (w) { return (w.x0 + w.x1) / 2 > lastX + 6; });
      if (hasRight) { cols.push(W); colT.push(0); }
      if (grid.band) { tableTop = grid.band[0]; tableBottom = grid.band[1]; }
      words = allWords.filter(function (w) {
        const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
        return cx >= x0 - W * 0.01 && cx <= x1 + W * 0.01 && cy >= tableTop - 6 && cy <= tableBottom + 6;
      });
    } else {
      // مفيش خطوط: أعمدة من الفجوات الرأسية على مستوى الصفحة
      const spans = allWords.map(function (w) { return [w.x0, w.x1]; }).sort(function (a, b) { return a[0] - b[0]; });
      const gaps = [];
      let reach = spans[0][1];
      for (let i = 1; i < spans.length; i++) {
        if (spans[i][0] - reach > Math.max(16, W * 0.02)) gaps.push([reach, spans[i][0]]);
        if (spans[i][1] > reach) reach = spans[i][1];
      }
      const minColW = Math.max(60, W * 0.07);
      const bounds = [0];
      for (const g of gaps) {
        if (g[0] - bounds[bounds.length - 1] > minColW) bounds.push(Math.round((g[0] + g[1]) / 2));
      }
      bounds.push(W);
      cols = bounds;
    }
    if (words.length < 6) return { ok: false, reason: 'مفيش كلام جوه الجدول', rows: [] };

    const heights = words.map(function (w) { return Math.max(8, w.y1 - w.y0); }).sort(function (a, b) { return a - b; });
    const medH = heights[Math.floor(heights.length / 2)] || 24;

    const sorted = words.slice().sort(function (a, b) { return (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2; });
    const rowsY = [];
    let cur = null;
    for (const w of sorted) {
      const cy = (w.y0 + w.y1) / 2;
      if (cur === null || cy - cur > medH * 0.7) { cur = cy; rowsY.push(cy); }
    }
    let rows;
    if (grid.h && grid.h.length >= 3) {
      rows = grid.h.slice();               // حدود الخلية = تقاطعات الخطوط
      rowT = (grid.hT || []).slice();
    } else {
      rows = [Math.max(0, rowsY[0] - medH * 0.6)];
      for (let i = 0; i < rowsY.length; i++) {
        rows.push(rowsY[i] + (i === rowsY.length - 1 ? medH * 0.6 : (rowsY[i + 1] - rowsY[i]) / 2));
      }
      rowT = rows.map(function () { return 0; });
    }

    // --- توزيع الكلمات على الخلايا ---
    const cellWords = [];
    for (let r = 0; r < rows.length - 1; r++) {
      const row = [];
      for (let c = 0; c < cols.length - 1; c++) row.push([]);
      cellWords.push(row);
    }
    for (const w of words) {
      const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
      let ci = -1, ri = -1;
      for (let c = 0; c < cols.length - 1; c++) if (cx >= cols[c] && cx < cols[c + 1]) { ci = c; break; }
      for (let r = 0; r < rows.length - 1; r++) if (cy >= rows[r] && cy < rows[r + 1]) { ri = r; break; }
      if (ci < 0 || ri < 0) continue;
      cellWords[ri][ci].push(w);
    }
    const cells = cellWords.map(function (row) {
      return row.map(function (list) {
        return list.sort(function (a, b) { return a.x0 - b.x0; }).map(function (w) { return w.text; }).join(' ').trim();
      });
    });

    // --- إصلاح الأرقام: إعادة قراءة الخلايا الرقمية بدقة أعلى ---
    const LOOK = { 'O': '0', 'o': '0', 'D': '0', 'l': '1', 'I': '1', '|': '1', 'i': '1', 'Z': '2', 'z': '2', 'E': '3', 'A': '4', 'S': '5', 's': '5', 'G': '6', 'b': '6', 'T': '7', 'B': '8', 'g': '9', 'q': '9' };
    const numLike = /^[\s0-9٠-٩.,%\-OolIZEASGbTq|\/]+$/;
    function toDigits(t) {
      let out = '';
      for (const ch of t) out += (LOOK[ch] !== undefined ? LOOK[ch] : ch);
      return out.replace(/[^0-9٠-٩.,%\-]/g, '');
    }
    /* ---- الخلايا الرقمية: مطابقة قوالب مرسومة بالكانفس (بدون ملفات) ---- */
    let numTotal = 0, numOk = 0;
    const AR = /[\u0621-\u064A]/;
    const inset = function (i, T) { return Math.round(((T && T[i]) || 2) / 2) + 4; };
    try {
      if (typeof Digits !== 'undefined') {
        const hasGrid = !!(grid && grid.h && grid.h.length >= 3 && grid.v && grid.v.length >= 2);
        const jobs = [];
        const colNumeric = [];
        for (let c = 0; c < (cells[0] || []).length; c++) {
          let withDigit = 0, filled = 0;
          for (let r = 0; r < cells.length; r++) {
            const v = cells[r][c];
            if (!v) continue;
            filled++;
            if (/[0-9\u0660-\u0669]/.test(v)) withDigit++;
          }
          colNumeric[c] = filled > 0 && withDigit >= 1 && withDigit / filled >= 0.2;
        }
        for (let r = 0; r < cells.length; r++) {
          for (let c = 0; c < cells[r].length; c++) {
            const val = cells[r][c];
            if (!val) {
              if (hasGrid && r > 0) { numTotal++; jobs.push({ r: r, c: c, keep: false, empty: true }); }
              continue;
            }
            if (val.length > 5) continue;
            const shortAr = AR.test(val) && val.length <= 2;
            if (AR.test(val) && !shortAr) continue;
            const hasDigit = /[0-9\u0660-\u0669]/.test(val);
            const lookalike = val.length <= 3 && /^[0-9\u0660-\u0669.,%\-OolIZEASGbTq|\/]+$/.test(val);
            if (!hasDigit && !lookalike && !(colNumeric[c] && r > 0 && val.length <= 5 && !/[A-Za-z]{3,}/.test(val))) continue;
            numTotal++;
            jobs.push({ r: r, c: c, keep: AR.test(val) });
          }
        }
        function cropAt(r, c, delta) {
          const x0 = Math.max(0, Math.round(cols[c]) + Math.max(0, inset(c, colT) - delta));
          const x1 = Math.min(W, Math.round(cols[c + 1]) - Math.max(0, inset(c + 1, colT) - delta));
          const y0 = Math.max(0, Math.round(rows[r]) + Math.max(0, inset(r, rowT) - delta));
          const y1 = Math.min(H, Math.round(rows[r + 1]) - Math.max(0, inset(r + 1, rowT) - delta));
          if (x1 - x0 < 10 || y1 - y0 < 10) return null;
          const cv = document.createElement('canvas');
          const minSide = 44;
          const K = Math.max(3, Math.ceil(minSide / Math.max(1, Math.min(x1 - x0, y1 - y0))));
          cv.width = (x1 - x0) * K; cv.height = (y1 - y0) * K;
          const cx = cv.getContext('2d', { willReadFrequently: true });
          cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height);
          cx.imageSmoothingEnabled = true; cx.imageSmoothingQuality = 'high';
          cx.drawImage(canvas, x0, y0, x1 - x0, y1 - y0, 0, 0, cv.width, cv.height);
          return cv;
        }
        for (const j of jobs) {
          let res = null, cv = cropAt(j.r, j.c, 0);
          if (cv) { try { res = Digits.read(cv); } catch (e) { res = null; } }
          // خطة ب: psm 10 (حرف/رقم واحد) لو مطابقة القوالب فشلت
          if ((!res || !res.ok) && cv && !window.__noPsm10 && typeof OCR !== 'undefined' && OCR.readCell) {
            try {
              const t10 = await OCR.readCell(cv, '0123456789٠١٢٣٤٥٦٧٨٩', '10');
              const d10 = (t10 || '').replace(/[^0-9٠-٩]/g, '');
              if (d10.length >= 1 && d10.length <= 2) res = { ok: true, text: d10, touched: false };
            } catch (e) {}
          }
          if (!res || !res.ok || res.touched) {
            const cv2 = cropAt(j.r, j.c, 2);
            if (cv2) {
              let r2 = null;
              try { r2 = Digits.read(cv2); } catch (e) { r2 = null; }
              if (r2 && r2.ok && !r2.touched) res = r2;
              else if (r2 && r2.ok && (!res || !res.ok)) res = r2;
            }
          }
          const origDigits = String(cells[j.r][j.c] || '').replace(/[^0-9\u0660-\u0669]/g, '');
          const readDigits = (res && res.ok) ? res.text.replace(/[^0-9\u0660-\u0669]/g, '') : '';
          const clearlyShort = origDigits.length === 0 || (origDigits.length === 1 && readDigits.length >= 2);
          if (res && res.ok && !res.touched && res.text.length >= 1 && res.text.length <= 5 && clearlyShort) {
            cells[j.r][j.c] = res.text;
            numOk++;
          } else if (origDigits.length >= 1) {
            numOk++;
          } else if (!j.keep) {
            cells[j.r][j.c] = '؟';
          }
        }
      }
    } catch (e) {}

    function colEmpty(c) {
      for (let r = 0; r < cells.length; r++) if (cells[r][c]) return false;
      return true;
    }
    while (cells.length && cells[0].length > 1 && colEmpty(0)) { cells.forEach(function (r) { r.shift(); }); }
    while (cells.length && cells[0].length > 1 && colEmpty(cells[0].length - 1)) { cells.forEach(function (r) { r.pop(); }); }

    // --- التحقق: متطلعش جدول غلط ---
    const nCols = cells.length ? cells[0].length : 0;
    const emptyCols = [];
    for (let c = 0; c < nCols; c++) {
      let filled = 0;
      for (let r = 0; r < cells.length; r++) if (cells[r][c]) filled++;
      if (!filled) emptyCols.push(c);
    }
    const maxWords = Math.max.apply(null, cellWords.map(function (row) {
      return Math.max.apply(null, row.map(function (l) { return l.length; }));
    }));
    const filledCells = cells.reduce(function (a, row) { return a + row.filter(Boolean).length; }, 0);
    const density = filledCells / Math.max(1, cells.length * nCols);
    const problems = [];
    if (nCols < 2) problems.push('عمود واحد بس');
    if (emptyCols.length) problems.push('عمود فاضي');
    if (maxWords > 14) problems.push('خلية فيها كلام كتير');
    if (density < 0.35) problems.push('الخلايا أغلبها فاضي');
    if (rows.length - 1 > 60) problems.push('صفوف كتير جدًا');

    const arabic = (cells.join(' ').match(/[\u0621-\u064A]/g) || []).length;
    const out = arabic > 20 ? cells.map(function (r) { return r.slice().reverse(); }) : cells;
    return {
      ok: problems.length === 0,
      reason: problems.join(' · '),
      rows: out,
      cols: Math.max(1, nCols),
      words: words.length,
      density: +density.toFixed(2),
      numericTotal: numTotal, numericOk: numOk, numericUnread: numTotal > 0,
      mode: 'words'
    };
  }

  function cluster(vals, gap) {
    const out = [];
    let acc = 0, n = 0, last = null;
    for (const v of vals) {
      if (last === null || v - last <= gap) { acc += v; n++; }
      else { out.push(acc / n); acc = v; n = 1; }
      last = v;
    }
    if (n) out.push(acc / n);
    return out;
  }

  return { detectGrid: detectGrid, extract: extract, stripLongLines: stripLongLines };
})();
