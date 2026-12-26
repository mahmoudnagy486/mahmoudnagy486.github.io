/* export.js — تصدير PDF و Excel من الصفر: مفيش أي مكتبة خارجية. */
const Export = (function () {
  const enc = new TextEncoder();

  /* ============ ZIP (بدون ضغط) لملفات xlsx ============ */
  let CRC_TABLE = null;
  function crcTable() {
    if (CRC_TABLE) return CRC_TABLE;
    CRC_TABLE = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      CRC_TABLE[n] = c >>> 0;
    }
    return CRC_TABLE;
  }
  function crc32(data) {
    const t = crcTable();
    let c = 0xFFFFFFFF;
    for (let i = 0; i < data.length; i++) c = t[(c ^ data[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  function zip(files) {
    const chunks = [], central = [];
    let offset = 0;
    files.forEach(function (f) {
      const name = enc.encode(f.name);
      const data = f.data;
      const crc = crc32(data);
      const lh = new Uint8Array(30 + name.length);
      const dv = new DataView(lh.buffer);
      dv.setUint32(0, 0x04034b50, true); dv.setUint16(4, 20, true); dv.setUint16(6, 0x0800, true);
      dv.setUint16(8, 0, true); dv.setUint16(10, 0, true); dv.setUint16(12, 0, true);
      dv.setUint32(14, crc, true); dv.setUint32(18, data.length, true); dv.setUint32(22, data.length, true);
      dv.setUint16(26, name.length, true); dv.setUint16(28, 0, true);
      lh.set(name, 30);
      chunks.push(lh, data);
      const ch = new Uint8Array(46 + name.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true); cv.setUint16(10, 0, true);
      cv.setUint32(16, crc, true); cv.setUint32(20, data.length, true); cv.setUint32(24, data.length, true);
      cv.setUint16(28, name.length, true); cv.setUint32(42, offset, true);
      ch.set(name, 46);
      central.push(ch);
      offset += lh.length + data.length;
    });
    let cdSize = 0;
    central.forEach(function (c) { cdSize += c.length; });
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
    ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
    const all = chunks.concat(central, [eocd]);
    let total = 0;
    all.forEach(function (c) { total += c.length; });
    const out = new Uint8Array(total);
    let p = 0;
    all.forEach(function (c) { out.set(c, p); p += c.length; });
    return out;
  }

  /* ============ PDF ============ */
  function b64ToBytes(b64) {
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  function ascii(s) {
    const a = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i) & 0xff;
    return a;
  }
  function pdfFromJpegs(pages) {
    const A4W = 595.28, A4H = 841.89;
    const parts = []; let len = 0;
    function put(s) { const b = ascii(s); parts.push(b); len += b.length; }
    function putBytes(b) { parts.push(b); len += b.length; }
    const offsets = [];
    put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
    function obj(n, body) { offsets[n] = len; put(n + ' 0 obj\n' + body); }
    obj(1, '<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');
    const kids = [];
    for (let i = 0; i < pages.length; i++) kids.push((3 + i * 3) + ' 0 R');
    obj(2, '<< /Type /Pages /Count ' + pages.length + ' /Kids [' + kids.join(' ') + '] >>\nendobj\n');
    pages.forEach(function (pg, i) {
      const pageNum = 3 + i * 3, contNum = pageNum + 1, imgNum = pageNum + 2;
      const k = Math.min(A4W / pg.w, A4H / pg.h);
      const dw = pg.w * k, dh = pg.h * k;
      const dx = (A4W - dw) / 2, dy = (A4H - dh) / 2;
      obj(pageNum, '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' + A4W.toFixed(2) + ' ' + A4H.toFixed(2) +
        '] /Resources << /XObject << /Im0 ' + imgNum + ' 0 R >> >> /Contents ' + contNum + ' 0 R >>\nendobj\n');
      const content = 'q\n' + dw.toFixed(2) + ' 0 0 ' + dh.toFixed(2) + ' ' + dx.toFixed(2) + ' ' + dy.toFixed(2) + ' cm\n/Im0 Do\nQ\n';
      obj(contNum, '<< /Length ' + content.length + ' >>\nstream\n' + content + 'endstream\nendobj\n');
      offsets[imgNum] = len;
      put(imgNum + ' 0 obj\n<< /Type /XObject /Subtype /Image /Width ' + pg.w + ' /Height ' + pg.h +
        ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' + pg.bytes.length + ' >>\nstream\n');
      putBytes(pg.bytes);
      put('\nendstream\nendobj\n');
    });
    const objCount = 3 + pages.length * 3;
    const xrefPos = len;
    let xref = 'xref\n0 ' + objCount + '\n0000000000 65535 f \n';
    for (let i = 1; i < objCount; i++) {
      xref += String(offsets[i] || 0).padStart(10, '0') + ' 00000 n \n';
    }
    put(xref);
    put('trailer\n<< /Size ' + objCount + ' /Root 1 0 R >>\nstartxref\n' + xrefPos + '\n%%EOF\n');
    let total = 0;
    parts.forEach(function (p) { total += p.length; });
    const out = new Uint8Array(total);
    let o = 0;
    parts.forEach(function (p) { out.set(p, o); o += p.length; });
    return out;
  }

  /* ============ محرّك رسم التقارير على كانفس (عربي سليم ١٠٠٪) ============ */
  const PW = 1240, PH = 1754, MG = 64;
  function canvasCtx(c) { const x = c.getContext('2d'); x.direction = 'rtl'; x.textBaseline = 'alphabetic'; return x; }
  function font(weight, size) { return weight + ' ' + size + 'px "Segoe UI", "Noto Naskh Arabic", "Noto Kufi Arabic", Tahoma, sans-serif'; }
  function rrect(c, x, y, w, h, r) {
    c.beginPath();
    c.moveTo(x + r, y); c.lineTo(x + w - r, y); c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r); c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h); c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r); c.quadraticCurveTo(x, y, x + r, y); c.closePath();
  }
  function fitText(ctx, str, maxW) {
    if (ctx.measureText(str).width <= maxW) return str;
    let s = str;
    while (s.length > 1 && ctx.measureText(s + '…').width > maxW) s = s.slice(0, -1);
    return s + '…';
  }

  function Report(cfg) {
    const pages = [];
    let ctx = null, y = 0, pageNo = 0;
    const api = {};
    const ink = '#12202b', muted = '#5b7284', line = '#dfe6ec';
    function start() {
      const c = document.createElement('canvas');
      c.width = PW; c.height = PH;
      ctx = canvasCtx(c);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, PW, PH);
      pages.push(c);
      pageNo++;
      y = MG;
      header();
    }
    function header() {
      ctx.save();
      ctx.fillStyle = '#0e7c66';
      ctx.fillRect(PW - MG - 8, MG - 6, 8, 46);
      ctx.textAlign = 'right';
      ctx.fillStyle = ink; ctx.font = font('700', 34);
      ctx.fillText('مصروفاتى', PW - MG - 22, MG + 30);
      ctx.font = font('400', 20); ctx.fillStyle = muted;
      ctx.fillText(cfg.subtitle || 'إدارة الحسابات والمصروفات', PW - MG - 22, MG + 62);
      ctx.textAlign = 'left';
      ctx.font = font('700', 26); ctx.fillStyle = ink;
      ctx.fillText(cfg.title || 'تقرير', MG, MG + 30);
      ctx.font = font('400', 18); ctx.fillStyle = muted;
      ctx.fillText(cfg.period || '', MG, MG + 60);
      ctx.strokeStyle = line; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(MG, MG + 82); ctx.lineTo(PW - MG, MG + 82); ctx.stroke();
      ctx.restore();
      y = MG + 112;
    }
    function footer() {
      ctx.save();
      ctx.textAlign = 'center'; ctx.font = font('400', 15); ctx.fillStyle = muted;
      ctx.fillText('مصروفاتى — صفحة ' + pageNo, PW / 2, PH - 40);
      ctx.restore();
    }
    function need(h) {
      if (y + h > PH - MG - 40) { footer(); start(); }
    }
    api.title = function (t) {
      y += 24;
      need(56);
      ctx.textAlign = 'right'; ctx.fillStyle = ink; ctx.font = font('700', 22);
      ctx.fillText(t, PW - MG, y);
      y += 22;
    };
    api.summary = function (items) {
      const n = items.length, gap = 14;
      const w = (PW - MG * 2 - gap * (n - 1)) / n, h = 86;
      need(h + 20);
      items.forEach(function (it, i) {
        const x = PW - MG - w - i * (w + gap);
        ctx.fillStyle = '#f1f5f6'; rrect(ctx, x, y, w, h, 14); ctx.fill();
        ctx.fillStyle = it.color || ink;
        ctx.textAlign = 'right'; ctx.font = font('600', 16);
        ctx.fillText(it.label, x + w - 16, y + 28);
        ctx.font = font('700', 26); ctx.fillStyle = ink;
        ctx.direction = 'ltr'; ctx.textAlign = 'right';
        ctx.fillText(it.value, x + w - 16, y + 64);
        ctx.direction = 'rtl';
      });
      y += h + 22;
    };
    api.table = function (cols, rows, opts) {
      opts = opts || {};
      const totalW = PW - MG * 2;
      const widths = cols.map(function (c) { return totalW * c.w; });
      function drawHead() {
        need(44);
        ctx.fillStyle = '#e9eff1'; rrect(ctx, MG, y, totalW, 34, 8); ctx.fill();
        let x = PW - MG;
        ctx.font = font('700', 15.5); ctx.fillStyle = '#3f5768';
        cols.forEach(function (c, i) {
          x -= widths[i];
          ctx.textAlign = 'right';
          ctx.fillText(c.t, x + widths[i] - 10, y + 22);
        });
        y += 34;
      }
      drawHead();
      rows.forEach(function (r, ri) {
        if (y + 30 > PH - MG - 50) { footer(); start(); drawHead(); }
        let x = PW - MG;
        ctx.font = font('400', 15.5); ctx.fillStyle = ink;
        if (ri % 2 === 1) { ctx.fillStyle = '#fafbfc'; ctx.fillRect(MG, y, totalW, 28); ctx.fillStyle = ink; }
        cols.forEach(function (c, i) {
          x -= widths[i];
          ctx.textAlign = 'right';
          const v = r[i] == null ? '' : String(r[i]);
          ctx.fillStyle = (c.muted ? muted : ink);
          const numeric = /^\s*[-+−]?[\d,.]+\s*$/.test(v);
          if (numeric) { ctx.direction = 'ltr'; ctx.textAlign = 'right'; }
          ctx.fillText(fitText(ctx, v, widths[i] - 18), x + widths[i] - 10, y + 20);
          if (numeric) { ctx.direction = 'rtl'; }
        });
        y += 28;
        ctx.strokeStyle = '#eef2f4'; ctx.beginPath(); ctx.moveTo(MG, y - 5); ctx.lineTo(PW - MG, y - 5); ctx.stroke();
      });
      y += 10;
    };
    api.note = function (t) {
      need(40);
      ctx.textAlign = 'right'; ctx.font = font('400', 15); ctx.fillStyle = muted;
      const words = String(t).split(' ');
      let line = '';
      words.forEach(function (w) {
        if ((line + ' ' + w).length > 90) { ctx.fillText(line, PW - MG, y); y += 24; line = w; }
        else line = line ? line + ' ' + w : w;
      });
      if (line) { ctx.fillText(line, PW - MG, y); y += 24; }
      y += 8;
    };
    api.space = function (h) { y += h || 10; };
    api.finish = function () { footer(); return pages; };
    start();
    return api;
  }

  function pagesToPdf(pages) {
    const jpgs = pages.map(function (c) {
      const dataUrl = c.toDataURL('image/jpeg', 0.88);
      return { bytes: b64ToBytes(dataUrl.split(',')[1]), w: c.width, h: c.height };
    });
    return pdfFromJpegs(jpgs);
  }

  /* ============ xlsx ============ */
  function xesc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[c];
    });
  }
  function colName(i) {
    let s = '';
    i = i + 1;
    while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
    return s;
  }
  function sheetXml(sheet) {
    const cols = sheet.cols || [];
    let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
      '<sheetViews><sheetView rightToLeft="1" workbookViewId="0"/></sheetViews>';
    if (cols.length) {
      x += '<cols>';
      cols.forEach(function (w, i) { x += '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + w + '" customWidth="1"/>'; });
      x += '</cols>';
    }
    x += '<sheetData>';
    sheet.rows.forEach(function (row, ri) {
      x += '<row r="' + (ri + 1) + '">';
      row.forEach(function (v, ci) {
        const ref = colName(ci) + (ri + 1);
        if (v === null || v === undefined || v === '') { x += '<c r="' + ref + '"/>'; return; }
        if (typeof v === 'number' && isFinite(v)) {
          x += '<c r="' + ref + '"><v>' + v + '</v></c>';
        } else {
          x += '<c r="' + ref + '" t="inlineStr"><is><t xml:space="preserve">' + xesc(v) + '</t></is></c>';
        }
      });
      x += '</row>';
    });
    x += '</sheetData></worksheet>';
    return x;
  }
  function buildXlsx(sheets) {
    const files = [];
    const ct = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
      '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
      '<Default Extension="xml" ContentType="application/xml"/>' +
      '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
      sheets.map(function (s, i) {
        return '<Override PartName="/xl/worksheets/sheet' + (i + 1) + '.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>';
      }).join('') + '</Types>';
    files.push({ name: '[Content_Types].xml', data: enc.encode(ct) });
    files.push({
      name: '_rels/.rels', data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
        '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
        '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
        '</Relationships>')
    });
    const wb = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
      '<sheets>' + sheets.map(function (s, i) {
        return '<sheet name="' + xesc(s.name.slice(0, 31)) + '" sheetId="' + (i + 1) + '" r:id="rId' + (i + 1) + '"/>';
      }).join('') + '</sheets></workbook>';
    files.push({ name: 'xl/workbook.xml', data: enc.encode(wb) });
    const rels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' +
      '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
      sheets.map(function (s, i) {
        return '<Relationship Id="rId' + (i + 1) + '" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet' + (i + 1) + '.xml"/>';
      }).join('') + '</Relationships>';
    files.push({ name: 'xl/_rels/workbook.xml.rels', data: enc.encode(rels) });
    sheets.forEach(function (s, i) {
      files.push({ name: 'xl/worksheets/sheet' + (i + 1) + '.xml', data: enc.encode(sheetXml(s)) });
    });
    return zip(files);
  }

  /* ============ التسليم: مشاركة أو تحميل ============ */
  function toBase64(bytes) {
    let s = '';
    const CH = 0x8000;
    for (let i = 0; i < bytes.length; i += CH) {
      s += String.fromCharCode.apply(null, bytes.subarray(i, i + CH));
    }
    return btoa(s);
  }
  async function deliver(bytes, name, mime) {
    const native = window.AndroidMasrofaty;
    if (native && native.share) {
      try { native.share(toBase64(bytes), name, mime); return 'share'; } catch (e) { }
    }
    const blob = new Blob([bytes], { type: mime });
    const file = new File([blob], name, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: name }); return 'share'; } catch (e) { if (e && e.name === 'AbortError') return 'abort'; }
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = name; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 8000);
    return 'download';
  }

  return {
    zip: zip, crc32: crc32, pdfFromJpegs: pdfFromJpegs, pagesToPdf: pagesToPdf, Report: Report,
    buildXlsx: buildXlsx, deliver: deliver, toBase64: toBase64, b64ToBytes: b64ToBytes
  };
})();
