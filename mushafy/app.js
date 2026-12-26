const RAW = 'https://raw.githubusercontent.com/MohamadHajjRabee/quran-qcf4/main/';
const CDN = 'https://cdn.jsdelivr.net/gh/MohamadHajjRabee/quran-qcf4@main/fonts-woff2/';
const ARD = '٠١٢٣٤٥٦٧٨٩';
const ar = n => String(n).replace(/[0-9]/g, d => ARD[+d]);
const JUZW = ['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون','الحادي والعشرون','الثاني والعشرون','الثالث والعشرون','الرابع والعشرون','الخامس والعشرون','السادس والعشرون','السابع والعشرون','الثامن والعشرون','التاسع والعشرون','الثلاثون'];
const TASH = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const bare = s => String(s || '').replace(TASH, '').replace(/^سورة\s+/, '').replace(/\s+/g, ' ').trim();
const GOLD = '#c8a03c', GREEN = '#14532d';

const pageEl = document.getElementById('page');
const pgEl = document.getElementById('pg');
const txEl = document.getElementById('tx');
const statusEl = document.getElementById('status');
const lblEl = document.getElementById('lbl');

let cur = Number(localStorage.getItem('mp.page') || 1);
let busy = false;
let fontMap = null;
let index = null;
const fontReady = {};   // num -> bool
const pageCache = {};

function setStatus(msg, isErr) {
  if (!msg) { statusEl.classList.remove('on', 'err'); statusEl.textContent = ''; return; }
  statusEl.textContent = msg;
  statusEl.classList.add('on');
  statusEl.classList.toggle('err', !!isErr);
}

async function fetchJSON(url, ms) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms || 20000);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: 'force-cache' });
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return await r.json();
  } finally { clearTimeout(t); }
}

async function getFontMap() {
  if (fontMap) return fontMap;
  const cached = localStorage.getItem('mp.fmap');
  if (cached) { try { fontMap = JSON.parse(cached); return fontMap; } catch (e) {} }
  fontMap = await fetchJSON(RAW + 'font-map.json', 20000);
  try { localStorage.setItem('mp.fmap', JSON.stringify(fontMap)); } catch (e) {}
  return fontMap;
}

async function getIndex() {
  if (index) return index;
  index = await fetchJSON('index-data.json', 15000);
  return index;
}

async function getPage(n) {
  if (pageCache[n]) return pageCache[n];
  const key = 'mp.p' + n;
  const c = localStorage.getItem(key);
  if (c) { try { const d = JSON.parse(c); pageCache[n] = d; return d; } catch (e) {} }
  const nn = String(n).padStart(3, '0');
  const d = await fetchJSON(RAW + 'pages/' + nn + '.json', 25000);
  pageCache[n] = d;
  try { localStorage.setItem(key, JSON.stringify(d)); } catch (e) { /* المخزن مليان — مش مشكلة */ }
  return d;
}

const fontPromise = {};
function ensureFont(fam) {
  if (fontPromise[fam]) return fontPromise[fam];
  fontPromise[fam] = (async () => {
    const already = [...document.fonts].some(f => f.family.replace(/["']/g, '') === fam && f.status === 'loaded');
    if (already) return true;
    const url = CDN + (fam === 'QCF4_QBSML' ? fam + '.woff2' : fam + '_W.woff2');
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), 30000);
    let buf;
    try {
      const r = await fetch(url, { signal: ctl.signal });
      if (!r.ok) throw new Error('HTTP ' + r.status + ' ' + url);
      buf = await r.arrayBuffer();
    } finally { clearTimeout(t); }
    const face = new FontFace(fam, buf, { display: 'block' });
    await face.load();
    document.fonts.add(face);
    return true;
  })().catch(err => { delete fontPromise[fam]; throw err; });
  return fontPromise[fam];
}

function drawFrame(W, H) {
  const M = 6, G1 = 1, BW = 11, TOPH = 28, BOTH = 28, INSET = 7;
  const FB = M + G1 + BW + 1 + INSET;
  const x0 = M + G1, y0 = M + G1, w0 = W - 2 * (M + G1), h0 = H - 2 * (M + G1);
  const ELLW = 132, CAPW = 132, GAP = 20, CH = 20, ryE = 10;
  const gL = (w0 - (ELLW + CAPW + GAP)) / 2;
  const cxE = x0 + gL + ELLW / 2, capRight = x0 + w0 - gL, cyE = y0 + TOPH / 2;
  const pcy = H - (M + G1 + (BOTH - 20) / 2) - 10;
  const defs = '<pattern id="pt" width="12" height="12" patternUnits="userSpaceOnUse">' +
    '<rect width="12" height="12" fill="' + GREEN + '"/>' +
    '<path d="M6 1.6 L10.4 6 L6 10.4 L1.6 6 Z" fill="none" stroke="' + GOLD + '" stroke-width=".55" opacity=".85"/>' +
    '<circle cx="6" cy="6" r=".9" fill="' + GOLD + '" opacity=".9"/></pattern>';
  let geo = '';
  geo += '<rect x="' + M + '" y="' + M + '" width="' + (W - 2 * M) + '" height="' + (H - 2 * M) + '" fill="none" stroke="' + GOLD + '" stroke-width="' + G1 + '"/>';
  geo += '<rect x="' + x0 + '" y="' + y0 + '" width="' + w0 + '" height="' + TOPH + '" fill="url(#pt)"/>';
  geo += '<rect x="' + x0 + '" y="' + (y0 + h0 - BOTH) + '" width="' + w0 + '" height="' + BOTH + '" fill="url(#pt)"/>';
  geo += '<rect x="' + x0 + '" y="' + (y0 + TOPH) + '" width="' + BW + '" height="' + (h0 - TOPH - BOTH) + '" fill="url(#pt)"/>';
  geo += '<rect x="' + (x0 + w0 - BW) + '" y="' + (y0 + TOPH) + '" width="' + BW + '" height="' + (h0 - TOPH - BOTH) + '" fill="url(#pt)"/>';
  geo += '<rect x="' + (x0 + BW) + '" y="' + (y0 + TOPH) + '" width="' + (w0 - 2 * BW) + '" height="' + (h0 - TOPH - BOTH) + '" fill="none" stroke="' + GOLD + '" stroke-width=".9"/>';
  geo += '<ellipse cx="' + cxE + '" cy="' + cyE + '" rx="' + (ELLW / 2) + '" ry="' + ryE + '" fill="' + GREEN + '" stroke="' + GOLD + '" stroke-width="1.3"/>';
  geo += '<ellipse cx="' + cxE + '" cy="' + cyE + '" rx="' + (ELLW / 2 - 6) + '" ry="' + (ryE - 3) + '" fill="none" stroke="' + GOLD + '" stroke-width=".5" opacity=".75"/>';
  geo += '<ellipse cx="' + (capRight - CAPW / 2) + '" cy="' + cyE + '" rx="' + (CAPW / 2) + '" ry="' + ryE + '" fill="' + GREEN + '" stroke="' + GOLD + '" stroke-width="1.3"/>';
  geo += '<ellipse cx="' + (capRight - CAPW / 2) + '" cy="' + cyE + '" rx="' + (CAPW / 2 - 6) + '" ry="' + (ryE - 3) + '" fill="none" stroke="' + GOLD + '" stroke-width=".5" opacity=".75"/>';
  geo += '<ellipse cx="' + (W / 2) + '" cy="' + pcy + '" rx="24" ry="10" fill="' + GREEN + '" stroke="' + GOLD + '" stroke-width="1.1"/>';
  document.getElementById('defs').innerHTML = defs;
  document.getElementById('geo').innerHTML = geo;
  document.querySelector('svg.frame').setAttribute('viewBox', '0 0 ' + W + ' ' + H);

  const cs = document.getElementById('cs'), cj = document.getElementById('cj'), pn = document.getElementById('pn');
  cs.style.top = cj.style.top = (y0 + (TOPH - CH) / 2) + 'px';
  cs.style.height = cj.style.height = CH + 'px';
  cs.style.lineHeight = cj.style.lineHeight = CH + 'px';
    cs.style.transform = cj.style.transform = 'translateX(-50%) translateY(2px)';
  cs.style.left = cxE + 'px'; cs.style.width = ELLW + 'px';
  cj.style.right = (W - capRight) + 'px'; cj.style.width = CAPW + 'px';
  pn.style.left = (W / 2) + 'px';
  pn.style.bottom = (M + G1 + (BOTH - 20) / 2) + 'px';
  pn.style.height = '20px'; pn.style.lineHeight = '20px';
  return { FB, TOPH, BOTH };
}

async function drawHeader(sura, juz, page) {
  const cs = document.getElementById('cs'), cj = document.getElementById('cj'), pn = document.getElementById('pn');
  const ELLW = 132, CAPW = 132, CH = 20;
  let okGlyph = true;
  try { await ensureFont('QCF4_QBSML'); } catch (e) { okGlyph = false; }
  const fitGlyph = (txt, boxW, boxH) => {
    const cv = document.createElement('canvas');
    cv.width = 1400; cv.height = 500;
    const c = cv.getContext('2d', { willReadFrequently: true });
    c.fillStyle = '#000';
    c.font = '100px "QCF4_QBSML"';
    c.fillText(txt, 700, 380);
    const d = c.getImageData(0, 0, 1400, 500).data;
    let mnx = 1e9, mxx = -1, mny = 1e9, mxy = -1;
    for (let y = 0; y < 500; y++) for (let x = 0; x < 1400; x++) {
      if (d[(y * 1400 + x) * 4 + 3] > 40) {
        if (x < mnx) mnx = x; if (x > mxx) mxx = x;
        if (y < mny) mny = y; if (y > mxy) mxy = y;
      }
    }
    if (mxx < 0) return { w: 0, h: 0 };
    return { w: mxx - mnx, h: mxy - mny };
  };
  if (okGlyph) {
    const sg = String.fromCodePoint(0xF100 + (sura - 1));
    const jg = String.fromCodePoint(0xF1D8 + (juz - 1));
    cs.textContent = sg; cj.textContent = jg;
    cs.style.fontFamily = cj.style.fontFamily = "'QCF4_QBSML', serif";
    const targetH = CH - 7;
    const ms = fitGlyph(sg), mj = fitGlyph(jg);
    if (!ms.h || !mj.h) okGlyph = false;
    if (okGlyph) {
      const sS = Math.min(targetH * 100 / ms.h, (ELLW - 26) * 100 / ms.w, 14);
      const sJ = Math.min(targetH * 100 / mj.h, (CAPW - 26) * 100 / mj.w, 14);
      cs.style.fontSize = sS.toFixed(2) + 'px';
      cj.style.fontSize = sJ.toFixed(2) + 'px';
      console.log('INK', Math.round(ms.h * sS / 100), Math.round(mj.h * sJ / 100), sS.toFixed(1), sJ.toFixed(1));
    }
    cs.style.letterSpacing = cj.style.letterSpacing = '0';
    cs.style.lineHeight = cj.style.lineHeight = CH + 'px';
  }
  if (!okGlyph) {
    const suraName = (index && index.surahs && index.surahs[sura - 1]) ? index.surahs[sura - 1][0] : '';
    cs.textContent = 'سورة ' + bare(suraName);
    cj.textContent = 'الجزء ' + (JUZW[juz - 1] || ar(juz));
    cs.style.fontFamily = cj.style.fontFamily = "'Amiri', serif";
    cs.style.fontSize = '14px'; cj.style.fontSize = '11px';
  }
  pn.textContent = ar(page);
}

async function render(n, data) {
  const fam = data.font;
  let lines = data.lines;
  if (n === 1) {
    lines = lines.filter(l => {
      const ws = l.words || [];
      if (ws.some(w => w.type === 'surah_header')) return false;
      const t = ws.map(w => w.char || '').join('').replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\s]/g, '');
      return !/^سورة/.test(t);
    });
  }
  if (!lines.length) throw new Error('الصفحة فاضية');
  pgEl.innerHTML = lines.map(l => '<div class="lnwrap"><span class="ln">' +
    l.words.map(w => '<span class="w" style="font-family:\'' + w.font + '\'">' + (w.char || '') + '</span>').join('') +
    '</span></div>').join('');
  const lns = [...pgEl.querySelectorAll('.ln')];
  const PW = pageEl.clientWidth;
  const g = drawFrame(PW, 600); // مبدئي لضبط الأبعاد
  const innerL = g.FB, innerR = PW - g.FB, base = innerR - innerL;

  pgEl.style.fontSize = '100px';
  lns.forEach(e => { e.style.lineHeight = '100px'; e.style.width = ''; });
  await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));

  const CV = 2000, cv = document.createElement('canvas');
  cv.width = CV; cv.height = 320;
  const cx = cv.getContext('2d', { willReadFrequently: true });
  cx.direction = 'rtl'; cx.textAlign = 'right'; cx.textBaseline = 'alphabetic'; cx.fillStyle = '#000';
  cx.font = '100px "' + fam + '"';
  const inks = lns.map(el => {
    cx.clearRect(0, 0, CV, 320);
    cx.fillText(el.textContent, 1900, 230);
    const d = cx.getImageData(0, 0, CV, 320).data;
    let mn = 1e9, mx = -1;
    for (let y = 0; y < 320; y++) for (let x = 0; x < CV; x++) {
      if (d[(y * CV + x) * 4 + 3] > 40) { if (x < mn) mn = x; if (x > mx) mx = x; }
    }
    if (mx < 0) return { l: 0, r: 1900, w: 1 };
    return { l: mn, r: mx, w: mx - mn };
  });
  const widest = inks.reduce((a, b) => b.w > a.w ? b : a);
  if (!widest || widest.w < 10) throw new Error('قياس الحبر فشل');
  const advs = lns.map(e => e.offsetWidth);
  const fs0 = base * 100 / widest.w;
  const rOver = inks.map(k => 1900 - k.r);
  const lOver = inks.map((k, i) => (1900 - advs[i]) - k.l);
  const minR = Math.min(...rOver) * fs0 / 100, minL = Math.min(...lOver) * fs0 / 100;
  const TWp = base + minR + minL;
  const fs = TWp * 100 / widest.w;
  const Xr = innerR + minR;
  const lh = 1.75 * fs, textH = lh * lns.length;
  const Mt = g.FB + g.TOPH + 1 + 9, Mb = g.FB + g.BOTH + 1 + 10;
  const H = Math.round(textH + Mt + Mb);

  drawFrame(PW, H);
  pageEl.style.height = H + 'px';
  txEl.style.top = Mt + 'px';
  txEl.style.right = (PW - Xr) + 'px';
  txEl.style.width = TWp + 'px';
  txEl.style.height = textH + 'px';
  pgEl.style.fontSize = fs + 'px';
  lns.forEach(e => { e.style.height = lh + 'px'; e.style.lineHeight = lh + 'px'; e.style.width = TWp + 'px'; });

  // الهيدر
  const s = (data.surahs && data.surahs[0]) || {};
  let jz = 1;
  try {
    const ix = await getIndex();
    for (let i = 0; i < ix.juzPages.length; i++) if (ix.juzPages[i] <= n) jz = i + 1;
  } catch (e) { jz = 1; }
  await drawHeader(s.id || 1, jz, n);
  lblEl.textContent = (s.name_arabic ? bare(s.name_arabic) + ' · ' : '') + 'صفحة ' + ar(n);
  return H;
}

async function show(n) {
  n = Math.max(1, Math.min(604, n));
  if (busy) return;
  busy = true;
  setStatus('بيتم تحميل الصفحة…');
  try {
    const data = await getPage(n);
    await ensureFont(data.font);
    await document.fonts.load('100px "' + data.font + '"');
    await render(n, data);
    cur = n;
    try { localStorage.setItem('mp.page', String(n)); } catch (e) {}
    history.replaceState(null, '', '?p=' + n);
    setStatus('');
    // تحميل مسبق للصفحة اللي بعدها والتي قبلها
    preload(n + 1); preload(n - 1);
  } catch (err) {
    setStatus('تعذّر تحميل الصفحة ' + ar(n) + ' — تأكد من الاتصال وحاول تاني.', true);
    console.error(err);
  } finally { busy = false; }
}

function preload(n) {
  if (n < 1 || n > 604) return;
  getPage(n).then(d => ensureFont(d.font)).catch(() => {});
}

document.getElementById('next').onclick = () => show(cur + 1);
document.getElementById('prev').onclick = () => show(cur - 1);
document.getElementById('retry').onclick = () => { setStatus(''); show(cur); };

document.getElementById('idx').onclick = async () => {
  try {
    const ix = await getIndex();
    document.getElementById('list').innerHTML = ix.surahs.map((s, i) =>
      '<a href="#" data-p="' + s[1] + '">' + s[0] + '<span>ص ' + ar(s[1]) + '</span></a>').join('');
    document.getElementById('dr').classList.add('on');
  } catch (e) { setStatus('تعذّر تحميل الفهرس — حاول تاني.', true); }
};
document.getElementById('cl').onclick = () => document.getElementById('dr').classList.remove('on');
document.getElementById('list').addEventListener('click', e => {
  const a = e.target.closest('a');
  if (!a) return;
  e.preventDefault();
  document.getElementById('dr').classList.remove('on');
  show(+a.dataset.p);
});

let sx = 0;
document.getElementById('screen').addEventListener('touchstart', e => sx = e.touches[0].clientX, { passive: true });
document.getElementById('screen').addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - sx;
  if (Math.abs(dx) > 55) show(cur + (dx > 0 ? -1 : 1));
}, { passive: true });
window.addEventListener('keydown', e => {
  if (e.key === 'ArrowLeft') show(cur + 1);
  if (e.key === 'ArrowRight') show(cur - 1);
});
let rz = null;
window.addEventListener('resize', () => {
  clearTimeout(rz);
  rz = setTimeout(() => { const d = pageCache[cur]; if (d) render(cur, d).catch(() => {}); }, 200);
});

const q = new URLSearchParams(location.search);
const start = Number(q.get('p') || cur) || 1;
show(start);
