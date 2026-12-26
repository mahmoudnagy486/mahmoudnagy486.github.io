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

  async function terminate() {
    if (worker) { try { await worker.terminate(); } catch (e) {} worker = null; curLang = null; }
  }

  return { recognize: recognize, terminate: terminate };
})();
