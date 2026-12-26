/* ملخصاتي — تقطيع النص: فصول، فقرات، جُمل، مع رقم الصفحة. حتمي بالكامل. */
var M = (typeof globalThis.M !== 'undefined') ? globalThis.M : (globalThis.M = {});

(function () {
  'use strict';

  var HEAD_WORDS = /^(ال)?(فصل|باب|مبحث|مقدمة|تمهيد|خاتمة|ملحق|القسم|الجزء|الكتاب|المقالة|الحديث|البند|الفرع)\b/;
  var SENT_END = /[.!?؟\u061F\u06D4\u2026\u061B;\u060C,]/;

  function cleanLine(s) {
    return String(s).replace(/\s+/g, ' ').replace(/^#{1,6}\s*/, '').trim();
  }

  function looksHeading(line, prevBlank, nextBlank) {
    if (/^#{1,6}\s*\S/.test(String(line).trim())) return true;
    var t = cleanLine(line);
    if (!t || t.length > 70) return false;
    var bare = M.ar.normalize(t);
    if (HEAD_WORDS.test(bare)) return true;
    if (/^[0-9]{1,3}[\s.\-\u2013]/.test(t) && t.length < 60) return false;
    if (t.length < 45 && !/[.؟!]$/.test(t) && !/[،,؛:]$/.test(t) && t.split(' ').length <= 6) {
      return prevBlank || nextBlank;
    }
    return false;
  }

  function splitSentences(par) {
    var out = [], buf = '', i, ch;
    for (i = 0; i < par.length; i++) {
      ch = par.charAt(i);
      buf += ch;
      if ('.!?؟\u061F\u06D4'.indexOf(ch) !== -1) {
        // نقطة وسط أرقام أو اختصارات لاتينية متسلسلة؟ نتجاهل
        var nx = par.charAt(i + 1);
        if (ch === '.' && /[0-9]/.test(par.charAt(i - 1) || '') && /[0-9]/.test(nx || '')) continue;
        out.push(buf.trim());
        buf = '';
      }
    }
    if (buf.trim()) out.push(buf.trim());
    // جمل طويلة جدًا: نقسمها على الفواصل
    var res = [];
    for (i = 0; i < out.length; i++) {
      var s = out[i];
      if (s.length <= 900) { res.push(s); continue; }
      var parts = s.split(/[؛;،]/), cur = '';
      for (var j = 0; j < parts.length; j++) {
        if ((cur + parts[j]).length > 700 && cur) { res.push(cur.trim()); cur = ''; }
        cur += parts[j] + (j < parts.length - 1 ? '، ' : '');
      }
      if (cur.trim()) res.push(cur.trim());
    }
    return res;
  }

  function isUsable(s) {
    var letters = (s.match(/[\u0621-\u064A]/g) || []).length;
    if (letters < 12) return false;
    var words = s.split(/\s+/).length;
    if (words < 4) return false;
    var digits = (s.match(/[0-9]/g) || []).length;
    if (digits > letters) return false;              // جداول أرقام
    return true;
  }

  /**
   * blocks: [{page:Number, text:String}]
   * returns {sentences:[{i,text,page,chapter,chIndex,pos,parStart}], chapters:[{title,page,start,end}]}
   */
  function build(blocks, opts) {
    opts = opts || {};
    var sentences = [], chapters = [];
    var curTitle = opts.defaultChapterTitle || 'البداية';
    var curPage = 0, curStart = 0, chIndex = 0;
    var lastParWasHeading = false;

    function openChapter(title, page) {
      if (sentences.length > curStart) {
        chapters.push({ title: curTitle, page: curPage, start: curStart, end: sentences.length });
      }
      curTitle = title || ('فصل ' + (chIndex + 1));
      curPage = page || curPage;
      curStart = sentences.length;
      chIndex++;
    }

    for (var b = 0; b < blocks.length; b++) {
      var block = blocks[b];
      var page = block.page || 0;
      var lines = String(block.text || '').split(/\n/);
      var par = [];
      var blankRun = 0;

      function flushPar(isParStart) {
        if (!par.length) return;
        var text = cleanLine(par.join(' '));
        par = [];
        if (!text) return;
        var sents = splitSentences(text);
        for (var k = 0; k < sents.length; k++) {
          var s = sents[k];
          if (!isUsable(s)) continue;
          sentences.push({
            i: sentences.length,
            text: s,
            page: page,
            chapter: curTitle,
            chIndex: chIndex,
            pos: sentences.length - curStart,
            parStart: k === 0 && isParStart ? 1 : 0
          });
        }
      }

      for (var l = 0; l < lines.length; l++) {
        var raw = lines[l];
        var line = cleanLine(raw);
        if (!line) { blankRun++; if (blankRun >= 1) flushPar(true); continue; }
        var nextLine = l + 1 < lines.length ? cleanLine(lines[l + 1]) : '';
        if (looksHeading(line, blankRun > 0, !nextLine)) {
          flushPar(true);
          openChapter(line.replace(/[:：]\s*$/, ''), page);
          blankRun = 0;
          continue;
        }
        blankRun = 0;
        par.push(line);
        if (line.length > 400) flushPar(true);
      }
      flushPar(true);
    }

    if (sentences.length > curStart) {
      chapters.push({ title: curTitle, page: curPage, start: curStart, end: sentences.length });
    }
    // فصول صغيرة جدًا (أقل من 3 جمل) تندمج مع اللي بعدها
    var merged = [];
    for (var c = 0; c < chapters.length; c++) {
      var ch = chapters[c];
      if (merged.length && (ch.end - ch.start) < 3) {
        var prev = merged[merged.length - 1];
        prev.end = ch.end;
        continue;
      }
      merged.push({ title: ch.title, page: ch.page, start: ch.start, end: ch.end });
    }
    // إعادة ترقيم الفصول في الجمل
    for (var m = 0; m < merged.length; m++) {
      for (var si = merged[m].start; si < merged[m].end; si++) {
        if (sentences[si]) { sentences[si].chIndex = m; sentences[si].chapter = merged[m].title; sentences[si].pos = si - merged[m].start; }
      }
    }
    return { sentences: sentences, chapters: merged };
  }

  M.text = { build: build, splitSentences: splitSentences, cleanLine: cleanLine, looksHeading: looksHeading };
})();
