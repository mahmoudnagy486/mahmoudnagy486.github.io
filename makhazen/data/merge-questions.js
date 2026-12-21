/* دمج بنك الأسئلة المرفق (questions.json) جوه بنوك التطبيق — أوفلاين، مفيش نت */
(function () {
  function merge() {
    if (!window.QBANK) return;
    fetch('data/questions.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var added = 0, skipped = 0;
        (j.banks || []).forEach(function (b) {
          var key = b.id;
          if (!key) return;
          if (!window.QBANK[key]) window.QBANK[key] = [];
          var arr = window.QBANK[key];
          var seen = {};
          arr.forEach(function (q) { seen[String(q.q || '').trim()] = 1; });
          (b.questions || []).forEach(function (q) {
            var text = String(q.q || '').trim();
            if (!text || seen[text]) { skipped++; return; }
            var correct = String(q.correct || q.answer || '').trim();
            var opts = (q.options || []).map(function (o) {
              return { x: String(o), ok: String(o).trim() === correct, why: '' };
            });
            if (!opts.length) { skipped++; return; }
            if (!opts.some(function (o) { return o.ok; })) opts[0].ok = true;
            arr.push({ type: 'mcq', diff: 'easy', topic: key, link: '', q: text, why: String(q.why || ''), opts: opts });
            seen[text] = 1;
            added++;
          });
        });
        window.__QADDED = added;
        window.__QSKIPPED = skipped;
        document.dispatchEvent(new CustomEvent('qbank-merged', { detail: { added: added, skipped: skipped } }));
      })
      .catch(function () { window.__QADDED = 0; });
  }
  if (document.readyState === 'complete') merge();
  else window.addEventListener('load', merge);
})();
