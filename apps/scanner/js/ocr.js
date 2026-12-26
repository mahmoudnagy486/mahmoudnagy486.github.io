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

  async function recognize(canvas, langs, onProgress, psm) {
    const w = await getWorker(langs || 'ara+eng', onProgress);
    if (psm) { try { await w.setParameters({ tessedit_pageseg_mode: String(psm) }); } catch (e) {} }
    const res = await w.recognize(canvas);
    return (res.data && res.data.text) ? res.data.text : '';
  }

  /* كلمات مع مواقعها — للجداول */
  async function recognizeWords(canvas, langs, psm, onProgress) {
    const w = await getWorker(langs || 'ara+eng', onProgress);
    if (psm) { try { await w.setParameters({ tessedit_pageseg_mode: String(psm) }); } catch (e) {} }
    const res = await w.recognize(canvas, {}, { text: true, blocks: true });
    const words = [];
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

  async function terminate() {
    if (worker) { try { await worker.terminate(); } catch (e) {} worker = null; curLang = null; }
  }

  return { recognize: recognize, recognizeWords: recognizeWords, terminate: terminate };
})();
