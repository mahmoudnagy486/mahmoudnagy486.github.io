/* table.js — كشف جدول من صورة وتحويله لصفوف وأعمدة حقيقية. */
const Table = (function () {

  function detectGrid(canvas) {
    const W = canvas.width, H = canvas.height;
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    const d = ctx.getImageData(0, 0, W, H).data;
    const gray = new Float32Array(W * H);
    let sum = 0;
    for (let i = 0, j = 0; i < W * H; i++, j += 4) {
      const v = 0.299 * d[j] + 0.587 * d[j + 1] + 0.114 * d[j + 2];
      gray[i] = v; sum += v;
    }
    const mean = sum / (W * H);
    const thr = mean * 0.75;
    const rowRun = new Float32Array(H), colRun = new Float32Array(W);
    for (let y = 0; y < H; y++) {
      let run = 0, best = 0;
      for (let x = 0; x < W; x++) {
        if (gray[y * W + x] < thr) { run++; if (run > best) best = run; }
        else run = 0;
      }
      rowRun[y] = best / W;
    }
    for (let x = 0; x < W; x++) {
      let run = 0, best = 0;
      for (let y = 0; y < H; y++) {
        if (gray[y * W + x] < thr) { run++; if (run > best) best = run; }
        else run = 0;
      }
      colRun[x] = best / H;
    }
    function peaks(arr, minFrac) {
      const out = [];
      let start = -1;
      for (let i = 0; i < arr.length; i++) {
        if (arr[i] > minFrac) { if (start < 0) start = i; }
        else if (start >= 0) { out.push(Math.round((start + i - 1) / 2)); start = -1; }
      }
      if (start >= 0) out.push(Math.round((start + arr.length - 1) / 2));
      return out;
    }
    var v = peaks(colRun, 0.22);
    var h = peaks(rowRun, 0.24);
    if (v.length >= 2) {
      const x0 = Math.max(0, v[0] - 2), x1 = Math.min(W - 1, v[v.length - 1] + 2);
      const band = new Float32Array(H);
      for (let y = 0; y < H; y++) {
        let run = 0, best = 0;
        for (let x = x0; x <= x1; x++) {
          if (gray[y * W + x] < thr) { run++; if (run > best) best = run; }
          else run = 0;
        }
        band[y] = best / Math.max(1, x1 - x0);
      }
      const h2 = peaks(band, 0.55);
      if (h2.length >= 3) h = h2;
    }
    return { h: h, v: v };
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

  async function extract(canvas, onProgress) {
    const grid = detectGrid(canvas);
    const words = await OCR.recognizeWords(canvas, 'ara+eng', 6, onProgress);

    let cols = [];
    if (grid.v.length >= 2) {
      cols = grid.v.slice();
      if (cols[0] > canvas.width * 0.02) cols.unshift(0);
      if (cols[cols.length - 1] < canvas.width * 0.98) cols.push(canvas.width);
    } else {
      const xs = words.map(function (w) { return (w.x0 + w.x1) / 2; }).sort(function (a, b) { return a - b; });
      cols = cluster(xs, Math.max(24, Math.round(canvas.width / 16)));
      if (cols.length < 2) return { rows: [], cols: 0, words: words.length, mode: 'fail' };
      cols = [Math.max(0, cols[0] - 30)].concat(cols).concat([Math.min(canvas.width, cols[cols.length - 1] + 30)]);
    }

    const heights = words.map(function (w) { return Math.max(6, w.y1 - w.y0); }).sort(function (a, b) { return a - b; });
    const medH = heights.length ? heights[Math.floor(heights.length / 2)] : 24;
    const lineCenters = [];
    const sorted = words.slice().sort(function (a, b) { return (a.y0 + a.y1) / 2 - (b.y0 + b.y1) / 2; });
    let cur = null;
    for (const w of sorted) {
      const cy = (w.y0 + w.y1) / 2;
      if (cur === null || cy - cur > medH * 0.75) { cur = cy; lineCenters.push(cy); }
    }
    if (!lineCenters.length) return { rows: [], cols: 0, words: words.length, mode: 'fail' };
    const rows = [lineCenters[0] - medH].concat(lineCenters).concat([lineCenters[lineCenters.length - 1] + medH]);

    const cells = emptyGrid(rows.length - 1, Math.max(1, cols.length - 1));
    const buckets = {};
    for (const w of words) {
      const cx = (w.x0 + w.x1) / 2, cy = (w.y0 + w.y1) / 2;
      const cell = cellOf(cx, cy, { h: rows, v: cols });
      if (cell.r < 0 || cell.c < 0) continue;
      const key = cell.r + ':' + cell.c;
      (buckets[key] = buckets[key] || []).push(w);
    }
    Object.keys(buckets).forEach(function (k) {
      const parts = k.split(':');
      const list = buckets[k].sort(function (a, b) { return a.x0 - b.x0; });
      cells[+parts[0]][+parts[1]] = list.map(function (w) { return w.text; }).join(' ').trim();
    });

    const arabic = (cells.join(' ').match(/[\u0621-\u064A]/g) || []).length;
    const out = arabic > 20 ? cells.map(function (r) { return r.slice().reverse(); }) : cells;
    return { rows: out, cols: Math.max(1, cols.length - 1), words: words.length, mode: grid.v.length >= 2 ? 'grid' : 'text' };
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
