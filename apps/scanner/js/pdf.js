/* pdf.js — مولّد PDF صغير من غير مكتبات: كل صفحة JPEG داخل PDF.
   بيطلّع ملف صغير ونصه واضح، وبيشتغل أوفلاين بالكامل. */
const PDF = (function () {

  function enc(str) {
    const a = new Uint8Array(str.length);
    for (let i = 0; i < str.length; i++) a[i] = str.charCodeAt(i) & 0xff;
    return a;
  }


  /* ---------- تشفير PDF بكلمة سر (RC4 128-bit / R3) ---------- */
  const PAD = [0x28,0xBF,0x4E,0x5E,0x4E,0x75,0x8A,0x41,0x64,0x00,0x4E,0x56,0xFF,0xFA,0x01,0x08,
               0x2E,0x2E,0x00,0xB6,0xD0,0x68,0x3E,0x80,0x2F,0x0C,0xA9,0xFE,0x64,0x53,0x69,0x7A];

  function md5(bytes) {
    function add32(a, b) { return (a + b) & 0xFFFFFFFF; }
    function rol(x, n) { return ((x << n) | (x >>> (32 - n))) >>> 0; }
    const K = new Array(64), S = [7,12,17,22,7,12,17,22,7,12,17,22,7,12,17,22,
      5,9,14,20,5,9,14,20,5,9,14,20,5,9,14,20,
      4,11,16,23,4,11,16,23,4,11,16,23,4,11,16,23,
      6,10,15,21,6,10,15,21,6,10,15,21,6,10,15,21];
    for (let i = 0; i < 64; i++) K[i] = Math.floor(Math.abs(Math.sin(i + 1)) * 4294967296) | 0;
    const msg = Array.from(bytes);
    const bitLen = msg.length * 8;
    msg.push(0x80);
    while (msg.length % 64 !== 56) msg.push(0);
    for (let i = 0; i < 4; i++) msg.push((bitLen >>> (8 * i)) & 0xff);
    msg.push(0, 0, 0, 0);
    let a0 = 0x67452301, b0 = 0xefcdab89, c0 = 0x98badcfe, d0 = 0x10325476;
    for (let off = 0; off < msg.length; off += 64) {
      const M = [];
      for (let i = 0; i < 16; i++) {
        M[i] = msg[off + i * 4] | (msg[off + i * 4 + 1] << 8) | (msg[off + i * 4 + 2] << 16) | (msg[off + i * 4 + 3] << 24);
      }
      let A = a0, B = b0, C = c0, D = d0;
      for (let i = 0; i < 64; i++) {
        let F, g;
        if (i < 16) { F = (B & C) | (~B & D); g = i; }
        else if (i < 32) { F = (D & B) | (~D & C); g = (5 * i + 1) % 16; }
        else if (i < 48) { F = B ^ C ^ D; g = (3 * i + 5) % 16; }
        else { F = C ^ (B | ~D); g = (7 * i) % 16; }
        F = add32(add32(add32(A, F), K[i]), M[g]);
        A = D; D = C; C = B;
        B = add32(B, rol(F, S[i]));
      }
      a0 = add32(a0, A); b0 = add32(b0, B); c0 = add32(c0, C); d0 = add32(d0, D);
    }
    const out = new Uint8Array(16);
    [a0, b0, c0, d0].forEach(function (v, i) {
      out[i * 4] = v & 0xff; out[i * 4 + 1] = (v >>> 8) & 0xff;
      out[i * 4 + 2] = (v >>> 16) & 0xff; out[i * 4 + 3] = (v >>> 24) & 0xff;
    });
    return out;
  }

  function rc4(key, data) {
    const S = new Uint8Array(256);
    for (let i = 0; i < 256; i++) S[i] = i;
    let j = 0;
    for (let i = 0; i < 256; i++) {
      j = (j + S[i] + key[i % key.length]) & 0xff;
      const t = S[i]; S[i] = S[j]; S[j] = t;
    }
    const out = new Uint8Array(data.length);
    let i2 = 0; j = 0;
    for (let k = 0; k < data.length; k++) {
      i2 = (i2 + 1) & 0xff;
      j = (j + S[i2]) & 0xff;
      const t = S[i2]; S[i2] = S[j]; S[j] = t;
      out[k] = data[k] ^ S[(S[i2] + S[j]) & 0xff];
    }
    return out;
  }

  function padPw(pw) {
    const b = enc(String(pw || '').slice(0, 32));
    const out = new Uint8Array(32);
    out.set(b.subarray(0, 32));
    for (let i = b.length; i < 32; i++) out[i] = PAD[i - b.length];
    return out;
  }

  function cat() {
    let n = 0;
    for (let i = 0; i < arguments.length; i++) n += arguments[i].length;
    const out = new Uint8Array(n);
    let o = 0;
    for (let i = 0; i < arguments.length; i++) { out.set(arguments[i], o); o += arguments[i].length; }
    return out;
  }

  function hex(u8) {
    let s = '';
    for (let i = 0; i < u8.length; i++) s += (u8[i] < 16 ? '0' : '') + u8[i].toString(16);
    return s;
  }

  function setupEncrypt(userPw, ownerPw, id0, P) {
    const up = padPw(userPw), op = padPw(ownerPw || userPw);
    let okey = md5(op);
    for (let i = 0; i < 50; i++) okey = md5(okey);
    let O = rc4(okey, up);
    for (let i = 1; i <= 19; i++) {
      const k = new Uint8Array(16);
      for (let j = 0; j < 16; j++) k[j] = okey[j] ^ i;
      O = rc4(k, O);
    }
    const pBytes = new Uint8Array([P & 0xff, (P >>> 8) & 0xff, (P >>> 16) & 0xff, (P >>> 24) & 0xff]);
    let h = md5(cat(up, O, pBytes, id0));
    for (let i = 0; i < 50; i++) h = md5(h.subarray(0, 16));
    const key = h.subarray(0, 16);
    let x = md5(cat(PAD, id0));
    let U = rc4(key, x);
    for (let i = 1; i <= 19; i++) {
      const k = new Uint8Array(16);
      for (let j = 0; j < 16; j++) k[j] = key[j] ^ i;
      U = rc4(k, U);
    }
    const U32 = new Uint8Array(32);
    U32.set(U.subarray(0, 16));
    for (let i = 16; i < 32; i++) U32[i] = PAD[i - 16];
    return { O: O, U: U32, key: key, P: P };
  }

  function objKey(enc0, num, gen) {
    const nb = new Uint8Array([num & 0xff, (num >>> 8) & 0xff, (num >>> 16) & 0xff, gen & 0xff, (gen >>> 8) & 0xff]);
    const h = md5(cat(enc0.key, nb));
    return h.subarray(0, Math.min(enc0.key.length + 5, 16));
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
    const useEnc = !!opts.password;
    const objCount = 2 + pages.length * 3 + (useEnc ? 1 : 0);
    let enc0 = null, id0 = null, encNum = 0;
    if (useEnc) {
      id0 = new Uint8Array(16);
      for (let i = 0; i < 16; i++) id0[i] = (Math.random() * 256) | 0;
      enc0 = setupEncrypt(opts.password, opts.ownerPassword || opts.password, id0, -3904);
      encNum = 2 + pages.length * 3 + 1;
    }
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
      let cBytes = enc(content);
      if (enc0) cBytes = rc4(objKey(enc0, contNum, 0), cBytes);
      beginObj(contNum);
      put('<< /Length ' + cBytes.length + ' >>\nstream\n');
      push(cBytes);
      put('\nendstream\n');
      endObj();

      let imgBytes = p.bytes;
      if (enc0) imgBytes = rc4(objKey(enc0, imgNum, 0), imgBytes);
      beginObj(imgNum);
      put('<< /Type /XObject /Subtype /Image /Width ' + p.w + ' /Height ' + p.h +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + imgBytes.length + ' >>\nstream\n');
      push(imgBytes);
      put('\nendstream\n');
      endObj();
    }

    if (enc0) {
      beginObj(encNum);
      put('<< /Filter /Standard /V 2 /R 3 /Length 128 /P ' + enc0.P +
        ' /O <' + hex(enc0.O) + '> /U <' + hex(enc0.U) + '> >>\n');
      endObj();
    }

    // جدول الإسناد
    const xrefStart = len;
    let xref = 'xref\n0 ' + (objCount + 1) + '\n0000000000 65535 f \n';
    for (let n = 1; n <= objCount; n++) {
      xref += String(offsets[n]).padStart(10, '0') + ' 00000 n \n';
    }
    put(xref);
    const idHex = useEnc ? ' /ID [<' + hex(id0) + '> <' + hex(id0) + '>]' : '';
    const encRef = useEnc ? ' /Encrypt ' + encNum + ' 0 R' : '';
    put('trailer\n<< /Size ' + (objCount + 1) + ' /Root 1 0 R' + encRef + idHex + ' >>\nstartxref\n' + xrefStart + '\n%%EOF\n');

    const out = new Uint8Array(len);
    let off = 0;
    for (let i = 0; i < parts.length; i++) { out.set(parts[i], off); off += parts[i].length; }
    return new Blob([out], { type: 'application/pdf' });
  }

  async function pageFromBlob(blob, quality, maxSide) {
    let c = await Scan.canvasFromBlob(blob);
    const q = quality || 0.86;
    const ms = maxSide || 0;
    if (ms && Math.max(c.width, c.height) > ms) {
      const k = ms / Math.max(c.width, c.height);
      const t = document.createElement('canvas');
      t.width = Math.round(c.width * k); t.height = Math.round(c.height * k);
      const tx = t.getContext('2d'); tx.imageSmoothingQuality = 'high';
      tx.drawImage(c, 0, 0, t.width, t.height);
      c = t;
    }
    const jpeg = await new Promise(r => c.toBlob(r, 'image/jpeg', q));
    const bytes = new Uint8Array(await jpeg.arrayBuffer());
    return { bytes: bytes, w: c.width, h: c.height };
  }

  async function buildFromPageBlobs(blobs, opts) {
    const pages = [];
    for (let i = 0; i < blobs.length; i++) pages.push(await pageFromBlob(blobs[i], opts && opts.quality, opts && opts.maxSide));
    return build(pages, opts);
  }

  return { build: build, buildFromPageBlobs: buildFromPageBlobs, pageFromBlob: pageFromBlob };
})();
