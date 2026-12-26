/* ocr.js — استخراج النص (عربي + إنجليزي) أوفلاين بالكامل.
   المحرّك tesseract.js (WASM) وبيتحمّل من ملفات التطبيق نفسه — مفيش أي اتصال بالنت. */
const OCR = (function () {
  let worker = null;
  let curLang = null;

  function vendorPath() {
    const u = new URL('.', location.href);
    return u.href + 'vendor/';
  }

  async function getWorker(langs, onProgress) {
    if (worker && curLang === langs) return worker;
    if (worker) { try { await worker.terminate(); } catch (e) {} worker = null; }
    const base = vendorPath();
    worker = await Tesseract.createWorker(langs, 1, {
      workerPath: base + 'worker.min.js',
      corePath: base + 'core',
      langPath: base + 'lang',
      gzip: false,
      cacheMethod: 'none',
      logger: function (m) { if (onProgress) onProgress(m); }
    }, {
      preserve_interword_spaces: '1',
      tessedit_pageseg_mode: '3'
    });
    curLang = langs;
    return worker;
  }

  /* تنظيف النص: مسافات زيادة، علامات اتجاه مخفية، سطور فاضية */
  function tidy(text) {
    let t = String(text || '');
    t = t.replace(/[\u200e\u200f\u202a-\u202e]/g, '');
    t = t.replace(/\u00a0/g, ' ');
    t = t.split('\n').map(function (ln) {
      ln = ln.replace(/[ \t]{2,}/g, ' ').trim();
      ln = ln.replace(/^[.,;:\-]+\s*/, '');
      return ln;
    }).filter(function (ln) { return ln.length > 0 && !/^[.\-_\s]+$/.test(ln); });
    return t.join('\n');
  }

  async function recognize(canvas, langs, onProgress, psm) {
    const w = await getWorker(langs || 'ara+eng', onProgress);
    if (psm) { try { await w.setParameters({ tessedit_pageseg_mode: String(psm) }); } catch (e) {} }
    const res = await w.recognize(canvas);
    return tidy((res.data && res.data.text) ? res.data.text : '');
  }

  /* كلمات مع مواقعها — للجداول */
  async function recognizeWords(canvas, langs, psm, onProgress) {
    const w = await getWorker(langs || 'ara+eng', onProgress);
    if (psm) { try { await w.setParameters({ tessedit_pageseg_mode: String(psm) }); } catch (e) {} }
    const res = await w.recognize(canvas, {}, { text: true, blocks: true, tsv: true });
    const words = [];
    const tsv = res.data && res.data.tsv;
    if (tsv) {
      const lines = tsv.split('\n');
      for (let i = 1; i < lines.length; i++) {
        const f = lines[i].split('\t');
        if (f.length < 12) continue;
        if (f[0] !== '5') continue;
        const txt = f.slice(11).join(' ').trim();
        if (!txt) continue;
        const left = +f[6], top = +f[7], width = +f[8], height = +f[9];
        words.push({ text: txt, x0: left, y0: top, x1: left + width, y1: top + height });
      }
    }
    if (words.length) return words;
    const blocks = (res.data && res.data.blocks) || [];
    for (const b of blocks) {
      for (const p of (b.paragraphs || [])) {
        for (const l of (p.lines || [])) {
          for (const wd of (l.words || [])) {
            if (!wd.text || !wd.text.trim()) continue;
            const bb = wd.bbox || {};
            words.push({ text: wd.text.trim(), x0: bb.x0 || 0, y0: bb.y0 || 0, x1: bb.x1 || 0, y1: bb.y1 || 0 });
          }
        }
      }
    }
    return words;
  }

  /* قراءة خلية رقمية: psm 7 + whitelist أرقام */
  async function readCell(canvas, whitelist, psm) {
    const w = await getWorker('ara+eng', null);
    try {
      await w.setParameters({
        tessedit_pageseg_mode: String(psm || 7),
        tessedit_char_whitelist: whitelist || '0123456789٠١٢٣٤٥٦٧٨٩.,%-'
      });
      const r = await w.recognize(canvas, {}, { text: true });
      return ((r.data && r.data.text) || '').replace(/\s+/g, ' ').trim();
    } finally {
      try { await w.setParameters({ tessedit_char_whitelist: '', tessedit_pageseg_mode: '3', preserve_interword_spaces: '1' }); } catch (e) {}
    }
  }

  async function terminate() {
    if (worker) { try { await worker.terminate(); } catch (e) {} worker = null; curLang = null; }
  }

  return { tidy: tidy, recognize: recognize, recognizeWords: recognizeWords, readCell: readCell, terminate: terminate };
})();
