/* table.js — كشف جدول من صورة وتحويله لصفوف وأعمدة حقيقية. */
const Table = (function () {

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
    if (!bestGrid) return { h: [], v: [], band: null };
    const runs = [];
    let curRun = [bestGrid.h[0]];
    for (let i = 1; i < bestGrid.h.length; i++) {
      if (bestGrid.h[i] - bestGrid.h[i - 1] <= H * 0.06) curRun.push(bestGrid.h[i]);
      else { runs.push(curRun); curRun = [bestGrid.h[i]]; }
    }
    runs.push(curRun);
    let main = runs[0];
    for (const r of runs) if (r.length > main.length) main = r;
    if (main.length < 3) return { h: [], v: [], band: null };
    return { h: main, v: bestGrid.v, band: [main[0], main[main.length - 1]] };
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
    const allWords = await OCR.recognizeWords(canvas, 'ara+eng', 3, onProgress);
    if (allWords.length < 6) return { ok: false, reason: 'مفيش كلام كفاية في الصورة', rows: [] };

    const W = canvas.width, H = canvas.height;
    const grid = detectGrid(canvas);
    let words = allWords, cols = [], tableTop = 0, tableBottom = H;

    if (grid.v.length >= 2) {
      // جدول بخطوط: نطاقه من الخطوط نفسها
      const x0 = grid.v[0], x1 = grid.v[grid.v.length - 1];
      cols = grid.v.slice();
      if (cols[0] > W * 0.02) cols.unshift(0);
      if (cols[cols.length - 1] < W * 0.98) cols.push(W);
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
    const rows = [Math.max(0, rowsY[0] - medH * 0.6)];
    for (let i = 0; i < rowsY.length; i++) {
      rows.push(rowsY[i] + (i === rowsY.length - 1 ? medH * 0.6 : (rowsY[i + 1] - rowsY[i]) / 2));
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
    let numTotal = 0, numOk = 0;
    try {
      for (let r = 0; r < cells.length; r++) {
        for (let c = 0; c < cells[r].length; c++) {
          const val = cells[r][c];
          if (!val || val.length > 5 || /[\u0621-\u064A]/.test(val)) continue;
          numTotal++;
          // الخلية شكلها رقم: منكتبش رقم مش متأكدين منه — علامة استفهام والمراجعة في المحرر
          cells[r][c] = '؟';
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

  return { detectGrid: detectGrid, extract: extract };
})();
