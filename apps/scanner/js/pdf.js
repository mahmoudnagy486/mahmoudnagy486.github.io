/* pdf.js — مولّد PDF صغير من غير مكتبات: كل صفحة JPEG داخل PDF.
   بيطلّع ملف صغير ونصه واضح، وبيشتغل أوفلاين بالكامل. */
const PDF = (function () {

  function enc(str) {
    const a = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) a[i] = str.charCodeAt(i) & 0xff;
    return a;
  }

  /* pages: [{ bytes: Uint8Array (JPEG), w, h }] */
  function build(pages, opts) {
    opts = opts || {};
    const A4W = 595.28, A4H = 841.89, M = opts.margin === undefined ? 0 : opts.margin;
    const parts = [];
    let len = 0;
    function push(u8) { parts.push(u8); len += u8.length; }
    function put(s) { push(enc(s)); }

    const offsets = [0];
    const objCount = 2 + pages.length * 3;
    // رأس الملف
    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

    function beginObj(n) { offsets[n] = len; put(n + ' 0 obj\n'); }
    function endObj() { put('endobj\n'); }

    // 1: Catalog
    beginObj(1); put('<< /Type /Catalog /Pages 2 0 R >>\n'); endObj();
    // 2: Pages
    const kids = [];
    for (let i = 0; i < pages.length; i++) kids.push((3 + i * 3) + ' 0 R');
    beginObj(2);
    put('<< /Type /Pages /Count ' + pages.length + ' /Kids [' + kids.join(' ') + '] >>\n');
    endObj();

    for (let i = 0; i < pages.length; i++) {
      const p = pages[i];
      const pageNum = 3 + i * 3, contNum = pageNum + 1, imgNum = pageNum + 2;
      const availW = A4W - M * 2, availH = A4H - M * 2;
      const k = Math.min(availW / p.w, availH / p.h);
      const dw = p.w * k, dh = p.h * k;
      const dx = (A4W - dw) / 2, dy = (A4H - dh) / 2;

      beginObj(pageNum);
      put('<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + A4W.toFixed(2) + ' ' + A4H.toFixed(2) +
        '] /Resources << /XObject << /Im0 ' + imgNum + ' 0 R >> >> /Contents ' + contNum + ' 0 R >>\n');
      endObj();

      const content = 'q\n' + dw.toFixed(2) + ' 0 0 ' + dh.toFixed(2) + ' ' + dx.toFixed(2) + ' ' + dy.toFixed(2) + ' cm\n/Im0 Do\nQ\n';
      beginObj(contNum);
      put('<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream\n');
      endObj();

      beginObj(imgNum);
      put('<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + p.bytes.length + ' >>\nstream\n');
      push(p.bytes);
      put('\nendstream\n');
      endObj();
    }

    // جدول الإسناد
    const xrefStart = len;
    let xref = 'xref\n0 ' + (objCount + 1) + '\n0000000000 65535 f \n';
    for (let n = 1; n <= objCount; n++) {
      xref += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
    }
    put(xref);
    put('trailer\n<< /Size ' + (objCount + 1) + ' /Root 1 0 R >>\nstartxref\n' + xrefStart + '\n%%EOF\n');

    const out = new Uint8Array(len);
    let off = 0;
    for (let i = 0; i < parts.length; i++) { out.set(parts[i], off); off += parts[i].length; }
    return new Blob([out], { type: 'application/pdf' });
  }

  async function pageFromBlob(blob) {
    const c = await Scan.canvasFromBlob(blob);
    const q = 0.86;
    const jpeg = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    const bytes = new Uint8Array(await jpeg.arrayBuffer());
    return { bytes: bytes, w: c.width, h: c.height };
  }

  async function buildFromPageBlobs(blobs, opts) {
    const pages = [];
    for (let i = 0; i < blobs.length; i++) pages.push(await pageFromBlob(blobs[i]));
    return build(pages, opts);
  }

  return { build: build, buildFromPageBlobs: buildFromPageBlobs, pageFromBlob: pageFromBlob };
})();
