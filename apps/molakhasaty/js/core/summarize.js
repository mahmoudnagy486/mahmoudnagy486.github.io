/* ملخصاتي — محرك التلخيص الاستخلاصي العربي. كل جملة في الملخص مأخوذة حرفيًا من الكتاب. */
var M = (typeof globalThis.M !== 'undefined') ? globalThis.M : (globalThis.M = {});

(function () {
  'use strict';

  var LEVELS = {
    brief:    { ratio: 0.05, min: 6,  max: 28,  label: 'مختصر' },
    medium:   { ratio: 0.10, min: 12, max: 70,  label: 'متوسط' },
    detailed: { ratio: 0.18, min: 20, max: 150, label: 'تفصيلي' }
  };

  var CUE_RECOMMEND = ['يجب', 'ينبغي', 'لابد', 'لا بد', 'من المهم', 'ننصح', 'الافضل', 'الأفضل', 'يحسن', 'الحرص', 'تجنب', 'تجنّب', 'احذر', 'احرص', 'ينصح', 'يستحسن', 'من الضروري', 'لا يجوز', 'يجدر'];
  var CUE_QUOTE = /[«»""\u201C\u201D\u2018\u2019]/;

  function tokenSets(sentences) {
    var tf = [], df = {}, i, j, t, toks;
    for (i = 0; i < sentences.length; i++) {
      toks = M.ar.tokens(sentences[i].text);
      var m = {}, seen = {};
      for (j = 0; j < toks.length; j++) {
        t = toks[j];
        m[t] = (m[t] || 0) + 1;
        if (!seen[t]) { seen[t] = 1; df[t] = (df[t] || 0) + 1; }
      }
      tf.push({ counts: m, len: toks.length, set: seen });
    }
    return { tf: tf, df: df };
  }

  function idfOf(df, n, term) {
    var d = df[term] || 0;
    return Math.log(1 + n / (1 + d));
  }

  function scoreAll(doc, opts) {
    opts = opts || {};
    var sents = doc.sentences, N = sents.length;
    var sets = tokenSets(sents);
    var df = sets.df;
    var chapterHeads = {};
    for (var c = 0; c < doc.chapters.length; c++) {
      chapterHeads[c] = M.ar.tokens(doc.chapters[c].title || '');
    }
    var scores = new Array(N);
    for (var i = 0; i < N; i++) {
      var s = sents[i], rec = sets.tf[i], sum = 0, t;
      for (t in rec.counts) {
        if (!rec.counts.hasOwnProperty(t)) continue;
        sum += (1 + Math.log(rec.counts[t])) * idfOf(df, N, t);
      }
      var len = Math.max(6, rec.len);
      var base = sum / Math.sqrt(len);
      var posBoost = 1;
      if (s.pos === 0) posBoost += 0.18; else if (s.pos === 1) posBoost += 0.09; else if (s.pos === 2) posBoost += 0.04;
      if (s.parStart) posBoost += 0.05;
      var head = chapterHeads[s.chIndex] || [];
      var overlap = 0;
      for (var h = 0; h < head.length; h++) if (rec.set[head[h]]) overlap++;
      if (head.length) posBoost += 0.12 * Math.min(1, overlap / head.length);
      if (len < 8) posBoost *= 0.85;
      if (len > 90) posBoost *= 0.92;
      scores[i] = base * posBoost;
    }
    var max = 0.000001;
    for (var k = 0; k < N; k++) if (scores[k] > max) max = scores[k];
    for (var k2 = 0; k2 < N; k2++) scores[k2] = scores[k2] / max;
    return { scores: scores, tf: sets.tf, df: df, N: N };
  }

  function jaccard(a, b) {
    var inter = 0, uni = 0, k;
    for (k in a) if (a.hasOwnProperty(k)) { uni++; if (b[k]) inter++; }
    for (k in b) if (b.hasOwnProperty(k)) { uni++; }
    return uni ? inter / uni : 0;
  }

  function pick(doc, scored, count, opts) {
    opts = opts || {};
    var thr = opts.redundancy == null ? 0.45 : opts.redundancy;
    var order = [];
    for (var i = 0; i < scored.N; i++) order.push(i);
    order.sort(function (x, y) {
      if (scored.scores[y] !== scored.scores[x]) return scored.scores[y] - scored.scores[x];
      return x - y;
    });
    var chosen = [], chosenSets = [];
    for (var o = 0; o < order.length && chosen.length < count; o++) {
      var idx = order[o];
      if (scored.scores[idx] <= 0) break;
      if (opts.filter && !opts.filter(doc.sentences[idx])) continue;
      var set = scored.tf[idx].set, dup = false;
      for (var c = 0; c < chosenSets.length; c++) {
        if (jaccard(set, chosenSets[c]) > thr) { dup = true; break; }
      }
      if (dup) continue;
      chosen.push(idx);
      chosenSets.push(set);
    }
    return chosen;
  }

  function sortedByPos(arr) { return arr.slice().sort(function (a, b) { return a - b; }); }

  function targetCount(N, level) {
    var cfg = LEVELS[level] || LEVELS.medium;
    var n = Math.round(N * cfg.ratio);
    if (n < cfg.min) n = Math.min(cfg.min, N);
    if (n > cfg.max) n = cfg.max;
    return Math.max(1, Math.min(n, N));
  }

  function makeSentenceRef(doc, idx) {
    var s = doc.sentences[idx];
    return { text: s.text, page: s.page, chapter: s.chapter, index: idx };
  }

  /** ملخص كامل: عنوان كل فصل + جمله المختارة */
  function summarize(doc, level, opts) {
    level = LEVELS[level] ? level : 'medium';
    var scored = scoreAll(doc, opts);
    var count = targetCount(doc.sentences.length, level);
    var chosen = pick(doc, scored, count, opts);
    var byChapter = {};
    for (var i = 0; i < chosen.length; i++) {
      var s = doc.sentences[chosen[i]];
      if (!byChapter[s.chIndex]) byChapter[s.chIndex] = [];
      byChapter[s.chIndex].push(chosen[i]);
    }
    var sections = [];
    for (var c = 0; c < doc.chapters.length; c++) {
      if (!byChapter[c]) continue;
      var idxs = sortedByPos(byChapter[c]);
      sections.push({
        title: doc.chapters[c].title,
        page: doc.chapters[c].page,
        sentences: idxs.map(function (ix) { return makeSentenceRef(doc, ix); })
      });
    }
    var stats = {
      totalSentences: doc.sentences.length,
      chosen: chosen.length,
      chapters: doc.chapters.length,
      ratio: doc.sentences.length ? chosen.length / doc.sentences.length : 0
    };
    return { level: level, levelLabel: LEVELS[level].label, sections: sections, stats: stats, scored: scored };
  }

  function keyIdeas(doc, scored, n) {
    var idxs = pick(doc, scored, n || 10, { redundancy: 0.35 });
    return sortedByPos(idxs).map(function (i) { return makeSentenceRef(doc, i); });
  }

  function quotes(doc, scored, n) {
    var pool = [];
    for (var i = 0; i < doc.sentences.length; i++) {
      var t = doc.sentences[i].text;
      var len = t.length;
      if (len < 40 || len > 320) continue;
      var hasQ = CUE_QUOTE.test(t);
      if (hasQ || /قال|يقول|قالت/.test(t)) pool.push(i);
    }
    if (pool.length < 3) {
      for (var j = 0; j < doc.sentences.length; j++) {
        var tt = doc.sentences[j].text;
        if (tt.length >= 40 && tt.length <= 220) pool.push(j);
      }
    }
    pool.sort(function (a, b) {
      var qa = CUE_QUOTE.test(doc.sentences[a].text) ? 1 : 0;
      var qb = CUE_QUOTE.test(doc.sentences[b].text) ? 1 : 0;
      if (qa !== qb) return qb - qa;
      if (scored.scores[b] !== scored.scores[a]) return scored.scores[b] - scored.scores[a];
      return a - b;
    });
    var out = [], seen = {};
    for (var k = 0; k < pool.length && out.length < (n || 6); k++) {
      if (seen[pool[k]]) continue;
      seen[pool[k]] = 1;
      out.push(makeSentenceRef(doc, pool[k]));
    }
    return out;
  }

  function recommendations(doc, scored, n) {
    var found = [];
    for (var i = 0; i < doc.sentences.length; i++) {
      var t = M.ar.normalize(doc.sentences[i].text);
      for (var c = 0; c < CUE_RECOMMEND.length; c++) {
        if (t.indexOf(M.ar.normalize(CUE_RECOMMEND[c])) !== -1) { found.push(i); break; }
      }
    }
    found.sort(function (a, b) {
      if (scored.scores[b] !== scored.scores[a]) return scored.scores[b] - scored.scores[a];
      return a - b;
    });
    return sortedByPos(found.slice(0, n || 6)).map(function (i) { return makeSentenceRef(doc, i); });
  }

  function facts(doc, scored, n) {
    var found = [];
    for (var i = 0; i < doc.sentences.length; i++) {
      var t = doc.sentences[i].text;
      var digits = (t.match(/[0-9\u0660-\u0669]/g) || []).length;
      var hijri = /هـ|هجرية|ميلادية|سنة|عام/.test(t);
      if (digits >= 2 || hijri) found.push(i);
    }
    found.sort(function (a, b) {
      if (scored.scores[b] !== scored.scores[a]) return scored.scores[b] - scored.scores[a];
      return a - b;
    });
    return sortedByPos(found.slice(0, n || 6)).map(function (i) { return makeSentenceRef(doc, i); });
  }

  function chapterSummaries(doc, level) {
    var out = [];
    for (var c = 0; c < doc.chapters.length; c++) {
      var ch = doc.chapters[c];
      var sub = { sentences: [], chapters: [{ title: ch.title, page: ch.page, start: 0, end: ch.end - ch.start }] };
      for (var i = ch.start; i < ch.end; i++) {
        var s = doc.sentences[i];
        sub.sentences.push({ i: i - ch.start, text: s.text, page: s.page, chapter: ch.title, chIndex: 0, pos: i - ch.start, parStart: s.parStart });
      }
      if (!sub.sentences.length) continue;
      var scored = scoreAll(sub);
      var cnt = Math.max(2, Math.min(6, targetCount(sub.sentences.length, level === 'detailed' ? 'medium' : 'brief')));
      var chosen = sortedByPos(pick(sub, scored, cnt, { redundancy: 0.4 }));
      out.push({
        title: ch.title,
        page: ch.page,
        sentences: chosen.map(function (ix) { return { text: sub.sentences[ix].text, page: sub.sentences[ix].page, chapter: ch.title, index: ch.start + ix }; })
      });
    }
    return out;
  }

  /** سؤال عن الكتاب: بحث لفظي مرجّح بـIDF + قرب الكلمات. الإجابة من النص نفسه فقط. */
  function ask(doc, question, opts) {
    opts = opts || {};
    var q = M.ar.tokens(question || '');
    if (!q.length) return { ok: false, reason: 'empty', passages: [] };
    var sets = tokenSets(doc.sentences);
    var df = sets.df, N = sets.tf.length;
    var qset = {}, i;
    for (i = 0; i < q.length; i++) qset[q[i]] = (qset[q[i]] || 0) + 1;
    var hits = [];
    for (i = 0; i < N; i++) {
      var rec = sets.tf[i], score = 0, matched = 0;
      for (var t in qset) {
        if (!qset.hasOwnProperty(t)) continue;
        if (rec.set[t]) { score += idfOf(df, N, t) * (1 + 0.3 * (rec.counts[t] - 1)); matched++; }
      }
      if (!matched) continue;
      var coverage = matched / q.length;
      score = score * (0.35 + 0.65 * coverage) / Math.sqrt(Math.max(6, rec.len) / 12);
      // مكافأة الجمل القريبة: الجملة اللي بعدها بتدعم اللي قبلها
      hits.push({ i: i, score: score, coverage: coverage });
    }
    hits.sort(function (a, b) {
      if (b.score !== a.score) return b.score - a.score;
      return a.i - b.i;
    });
    var best = hits.slice(0, 8), picked = [], used = {};
    for (var h = 0; h < best.length && picked.length < 3; h++) {
      var idx = best[h].i;
      if (used[idx] || used[idx - 1] || used[idx + 1]) continue;
      used[idx] = 1;
      picked.push(best[h]);
    }
    picked.sort(function (a, b) { return a.i - b.i; });
    var passages = picked.map(function (p) {
      var s = doc.sentences[p.i];
      var context = '';
      if (s.i + 1 < N) context = doc.sentences[s.i + 1].text;
      return { text: s.text, next: context, page: s.page, chapter: s.chapter, index: s.i, score: p.score };
    });
    return { ok: passages.length > 0, passages: passages, question: question };
  }

  function topTerms(doc, n) {
    var counts = {}, i, j, toks;
    for (i = 0; i < doc.sentences.length; i++) {
      toks = M.ar.words(doc.sentences[i].text);
      for (j = 0; j < toks.length; j++) counts[toks[j]] = (counts[toks[j]] || 0) + 1;
    }
    var arr = [];
    for (var k in counts) if (counts.hasOwnProperty(k)) arr.push([k, counts[k]]);
    arr.sort(function (a, b) { if (b[1] !== a[1]) return b[1] - a[1]; return a[0] < b[0] ? -1 : 1; });
    return arr.slice(0, n || 12).map(function (x) { return x[0]; });
  }

  M.summarize = {
    LEVELS: LEVELS,
    scoreAll: scoreAll,
    summarize: summarize,
    keyIdeas: keyIdeas,
    quotes: quotes,
    recommendations: recommendations,
    facts: facts,
    chapterSummaries: chapterSummaries,
    ask: ask,
    topTerms: topTerms
  };
})();
