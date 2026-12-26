/* ملخصاتي — استخراج النص من PDF وEPUB وTXT. كله محلي، مفيش أي رفع لأي سيرفر. */
var M = (typeof globalThis.M !== 'undefined') ? globalThis.M : (globalThis.M = {});

(function () {
  'use strict';

  function readArrayBuffer(file, onProgress) {
    return new Promise(function (resolve, reject) {
      var r = new FileReader();
      r.onprogress = function (e) { if (onProgress && e.lengthComputable) onProgress(e.loaded / e.total * 0.2); };
      r.onload = function () { resolve(r.result); };
      r.onerror = function () { reject(new Error('read_failed')); };
      r.readAsArrayBuffer(file);
    });
  }

  function decodeText(buf) {
    var bytes = new Uint8Array(buf);
    // BOM
    if (bytes[0] === 0xEF && bytes[1] === 0xBB && bytes[2] === 0xBF) return new TextDecoder('utf-8').decode(bytes.subarray(3));
    if (bytes[0] === 0xFF && bytes[1] === 0xFE) return new TextDecoder('utf-16le').decode(bytes.subarray(2));
    if (bytes[0] === 0xFE && bytes[1] === 0xFF) return new TextDecoder('utf-16be').decode(bytes.subarray(2));
    var utf8 = new TextDecoder('utf-8', { fatal: false }).decode(bytes);
    var bad = (utf8.match(/\uFFFD/g) || []).length;
    if (bad > Math.max(3, utf8.length * 0.002)) {
      try { return new TextDecoder('windows-1256').decode(bytes); } catch (e) { /* ignore */ }
    }
    return utf8;
  }

  function arabicRatio(s) {
    var ar = (s.match(/[\u0621-\u064A]/g) || []).length;
    var letters = (s.match(/[A-Za-z\u0621-\u064A]/g) || []).length;
    return letters ? ar / letters : 0;
  }

  // أشكال العرض العربية (ﺍﻟﻔﺼﻞ) → حروف أصلية، وتوحيد اللام-ألف
  function normalizeForms(s) {
    var t = String(s);
    try { t = t.normalize('NFKC'); } catch (e) { /* ignore */ }
    return t.replace(/\u0640/g, '').replace(/[\uFE70-\uFEFF]/g, '');
  }

  function fixLineDirection(line) {
    var t = line.trim();
    if (!t) return t;
    if (arabicRatio(t) > 0.5 && /^[.،؛؟!]/.test(t)) {
      t = t.slice(1).trim() + t.charAt(0);
    }
    return t;
  }

  /* ---------- PDF ---------- */
  function extractPdf(buf, onProgress) {
    var pdfjs = globalThis.pdfjsLib;
    if (!pdfjs) return Promise.reject(new Error('pdfjs_missing'));
    if (pdfjs.GlobalWorkerOptions && !pdfjs.GlobalWorkerOptions.workerSrc) {
      pdfjs.GlobalWorkerOptions.workerSrc = (globalThis.M_BASE || '') + 'vendor/pdf.worker.min.js';
    }
    var task = pdfjs.getDocument({ data: buf, isEvalSupported: false, useSystemFonts: true, disableFontFace: true });
    return task.promise.then(function (pdf) {
      var blocks = [], pageCount = pdf.numPages;
      var meta = null;
      var p = pdf.getMetadata().then(function (m) { meta = (m && m.info) || {}; }).catch(function () {});
      function nextPage(n) {
        if (n > pageCount) return Promise.resolve();
        return pdf.getPage(n).then(function (page) {
          return page.getTextContent().then(function (tc) {
            var lines = {}, order = [];
            for (var i = 0; i < tc.items.length; i++) {
              var it = tc.items[i];
              if (!it.str) continue;
              var y = Math.round(it.transform[5] / 3);
              var key = String(y);
              if (!lines[key]) { lines[key] = []; order.push(key); }
              lines[key].push({ x: it.transform[4], w: it.width || 0, s: it.str });
            }
            var out = [];
            for (var k = 0; k < order.length; k++) {
              var row = lines[order[k]];
              var sample = row.map(function (r) { return r.s; }).join('');
              var rtl = arabicRatio(sample) > 0.4;
              row.sort(function (a, b) { return rtl ? (b.x - a.x) : (a.x - b.x); });
              var text = '', prev = null;
              for (var j = 0; j < row.length; j++) {
                var it2 = row[j];
                var piece = it2.s;
                if (!piece) continue;
                if (prev) {
                  // مسافة حقيقية بس لو فيه فراغ فعلي بين الحرفين (مش كل حرف في item لوحده)
                  var gap = rtl ? (prev.x - (it2.x + (it2.w || 0))) : (it2.x - (prev.x + (prev.w || 0)));
                  if (gap > 0.9 && !/\s$/.test(text) && !/^\s/.test(piece)) text += ' ';
                }
                text += piece;
                prev = it2;
              }
              text = fixLineDirection(normalizeForms(text).replace(/\s+/g, ' '));
              if (text) out.push(text);
            }
            blocks.push({ page: n, text: out.join('\n') });
            if (onProgress) onProgress(0.2 + 0.75 * (n / pageCount));
            return nextPage(n + 1);
          });
        });
      }
      return p.then(function () { return nextPage(1); }).then(function () {
        var title = (meta && (meta.Title || meta.title)) || '';
        var author = (meta && (meta.Author || meta.author)) || '';
        return { kind: 'pdf', title: String(title || '').trim(), author: String(author || '').trim(), blocks: blocks, pages: pageCount };
      });
    });
  }

  /* ---------- EPUB ---------- */
  function decodeEnt(s) {
    return String(s).replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&apos;/g, "'")
      .replace(/&#x([0-9a-fA-F]+);/g, function (m, h) { return String.fromCodePoint(parseInt(h, 16)); })
      .replace(/&#([0-9]+);/g, function (m, d) { return String.fromCodePoint(parseInt(d, 10)); });
  }

  function htmlToText(html) {
    var body = String(html);
    var m = body.match(/<body[^>]*>([\s\S]*)<\/body>/i);
    if (m) body = m[1];
    body = body.replace(/<(script|style|head)[\s\S]*?<\/\1>/gi, ' ');
    body = body.replace(/<br\s*\/?>/gi, '\n');
    body = body.replace(/<\/(p|div|h1|h2|h3|h4|h5|h6|li|tr|blockquote|section|article)>/gi, '\n\n');
    body = body.replace(/<(h1|h2|h3|h4|h5|h6)[^>]*>/gi, '\n\n');
    body = body.replace(/<[^>]+>/g, '');
    body = decodeEnt(body);
    return body.replace(/[ \t\u00A0]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();
  }

  function extractEpub(buf, onProgress) {
    var fflate = globalThis.fflate;
    if (!fflate) return Promise.reject(new Error('fflate_missing'));
    var files = fflate.unzipSync(new Uint8Array(buf));
    function text(name) {
      var f = files[name];
      return f ? new TextDecoder('utf-8').decode(f) : '';
    }
    var container = text('META-INF/container.xml');
    var opfPath = '';
    var cm = container.match(/full-path="([^"]+)"/);
    if (cm) opfPath = cm[1];
    if (!opfPath) {
      for (var k in files) if (/\.opf$/i.test(k)) { opfPath = k; break; }
    }
    if (!opfPath) return Promise.reject(new Error('epub_opf_missing'));
    var baseDir = opfPath.indexOf('/') >= 0 ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
    var opf = text(opfPath);
    var titleM = opf.match(/<dc:title[^>]*>([\s\S]*?)<\/dc:title>/i);
    var authorM = opf.match(/<dc:creator[^>]*>([\s\S]*?)<\/dc:creator>/i);
    var manifest = {}, mm;
    var manRe = /<item\b[^>]*>/gi;
    while ((mm = manRe.exec(opf))) {
      var tag = mm[0];
      var id = (tag.match(/\bid="([^"]+)"/) || [])[1];
      var href = (tag.match(/\bhref="([^"]+)"/) || [])[1];
      if (id && href) manifest[id] = href;
    }
    var spine = [], sm;
    var spineRe = /<itemref\b[^>]*>/gi;
    while ((sm = spineRe.exec(opf))) {
      var idref = (sm[0].match(/\bidref="([^"]+)"/) || [])[1];
      if (idref && manifest[idref]) spine.push(manifest[idref]);
    }
    if (!spine.length) {
      for (var kk in files) if (/\.(x?html?)$/i.test(kk) && kk.indexOf('META-INF') !== 0) spine.push(kk.replace(baseDir, ''));
    }
    var blocks = [], seen = {};
    for (var i = 0; i < spine.length; i++) {
      var rel = spine[i].split('#')[0];
      var name = baseDir + rel;
      name = name.replace(/\.\//g, '');
      if (seen[name]) continue;
      seen[name] = 1;
      var html = files[name] ? new TextDecoder('utf-8').decode(files[name]) : '';
      if (!html) {
        // جرّب مسار نسبي مباشر
        var alt = rel.replace(/^\.\//, '');
        html = files[alt] ? new TextDecoder('utf-8').decode(files[alt]) : '';
      }
      if (!html) continue;
      var t = htmlToText(html);
      if (t) blocks.push({ page: i + 1, text: t });
      if (onProgress) onProgress(0.2 + 0.7 * ((i + 1) / spine.length));
    }
    return Promise.resolve({
      kind: 'epub',
      title: titleM ? decodeEnt(titleM[1]).replace(/<[^>]+>/g, '').trim() : '',
      author: authorM ? decodeEnt(authorM[1]).replace(/<[^>]+>/g, '').trim() : '',
      blocks: blocks,
      pages: blocks.length
    });
  }

  /* ---------- TXT ---------- */
  function extractTxt(buf, onProgress, name) {
    var s = decodeText(buf);
    if (onProgress) onProgress(0.9);
    var paras = s.split(/\r?\n/);
    var blocks = [], bufLines = [], page = 1, count = 0;
    for (var i = 0; i < paras.length; i++) {
      bufLines.push(paras[i]);
      count += paras[i].length;
      if (count > 2200) { blocks.push({ page: page++, text: bufLines.join('\n') }); bufLines = []; count = 0; }
    }
    if (bufLines.length) blocks.push({ page: page, text: bufLines.join('\n') });
    var title = (name || '').replace(/\.[a-z0-9]+$/i, '').replace(/[_-]+/g, ' ').trim();
    return Promise.resolve({ kind: 'txt', title: title, author: '', blocks: blocks, pages: blocks.length });
  }

  function fromFile(file, onProgress) {
    var name = (file && file.name) || '';
    var ext = (name.split('.').pop() || '').toLowerCase();
    return readArrayBuffer(file, onProgress).then(function (buf) {
      if (ext === 'pdf' || (file.type || '').indexOf('pdf') >= 0) return extractPdf(buf, onProgress);
      if (ext === 'epub' || (file.type || '').indexOf('epub') >= 0) return extractEpub(buf, onProgress);
      return extractTxt(buf, onProgress, name);
    }).then(function (res) {
      var letters = 0;
      for (var i = 0; i < res.blocks.length; i++) letters += (res.blocks[i].text.match(/[\u0621-\u064A]/g) || []).length;
      res.letters = letters;
      if (!res.blocks.length || letters < 40) {
        var err = new Error('no_text');
        err.code = 'no_text';
        throw err;
      }
      return res;
    });
  }

  M.extract = { fromFile: fromFile, htmlToText: htmlToText, decodeText: decodeText, normalizeForms: normalizeForms };
})();
