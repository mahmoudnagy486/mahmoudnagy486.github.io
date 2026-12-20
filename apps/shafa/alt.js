/* شفاء — بدايل الدوا: نفس المادة الفعالة بالظبط، من بيانات التطبيق بس.
   طبقتين: (١) أدوية ليها صفحة كاملة في التطبيق. (٢) أسماء من قاعدة البيانات الأوسع (مفيش ليها صفحة).
   لو مفيش حاجة بنفس المادة الفعالة: «لا يوجد بديل» ومش بنقترح أي حاجة تانية. */
(function () {
  var m = (location.pathname.split('/').pop() || '').match(/^drug-(.+)\.html$/);
  if (!m) return;
  var id = m[1];
  var D = window.SHAFA_DRUGS || [];
  if (!D.length) return;
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\u0621-\u064Aa-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function ingKey(s) {
    var parts = String(s || '').split('+'), out = [];
    for (var i = 0; i < parts.length; i++) {
      var t = norm(parts[i]).split(/[0-9\u0660-\u0669]/)[0].replace(/\s+/g, ' ').trim();
      if (t) out.push(t);
    }
    out.sort();
    return out.join('|');
  }
  var me = null;
  for (var i = 0; i < D.length; i++) if (D[i].id === id) { me = D[i]; break; }
  if (!me) return;
  var key = ingKey(me.ing);
  if (!key) return;
  function fam(f) { return (f === 'solid' || f === 'liquid') ? 'oral' : String(f || ''); }
  var alts = D.filter(function (x) {
    return x.id !== id && ingKey(x.ing) === key && fam(x.form) === fam(me.form);
  });
  var wide = (window.SHAFA_ALTS || {})[id] || null;
  var wideNames = wide && wide.names ? wide.names.filter(function (n) {
    return norm(n) !== norm(me.n);
  }) : [];

  var box = document.createElement('div');
  box.className = 'block';
  box.style.marginTop = '10px';
  var h = '<h5>بدايل بنفس المادة الفعالة</h5>';

  if (alts.length) {
    h += '<p class="mut" style="margin:2px 0 6px">دوا تاني في التطبيق بنفس المادة الفعالة (' + me.ing + '):</p>';
    h += alts.slice(0, 4).map(function (x) {
      return '<a class="row" href="drug-' + x.id + '.html"><div class="tx"><h4>' + x.n +
        (x.rx ? ' <i class="rx">بالروشتة</i>' : '') + '</h4><div class="ing">' + x.ing + '</div></div>' +
        '<div class="chev"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></div></a>';
    }).join('');
    if (alts.length > 4) h += '<p class="mut" style="margin:6px 0 0">و' + (alts.length - 4) + ' كمان.</p>';
    h += '<p class="mut" style="margin:6px 0 0">الجرعة ممكن تختلف — اقرا الجرعة على العلبة واسأل الصيدلي.</p>';
  }

  if (wideNames.length) {
    h += '<p class="mut" style="margin:10px 0 4px">أسماء تانية في قاعدة بيانات التطبيق بنفس المادة الفعالة (' +
      (wide.sci || '') + ') — من غير صفحة جوه التطبيق:</p>';
    h += '<p style="margin:0 0 4px;line-height:1.9">' + wideNames.slice(0, 8).map(function (n) {
      return '<span class="chipx" style="display:inline-block;margin:0 0 4px 6px;padding:3px 9px;border-radius:9px;background:var(--soft);font-size:0.8125rem">' + n + '</span>';
    }).join('') + '</p>';
    h += '<p class="mut" style="margin:2px 0 0">دي أسماء من الجدول الكبير مش أدوية كاملة في التطبيق، فمالهاش صفحة تفتحها. اتأكد من الجرعة مع الصيدلي.</p>';
  }

  if (!alts.length && !wideNames.length) {
    h += '<p class="mut" style="margin:2px 0 0"><b>لا يوجد بديل</b> — مفيش دوا تاني في بيانات التطبيق بنفس المادة الفعالة (' + me.ing + '). اسأل الصيدلي.</p>';
  }

  box.innerHTML = h;
  var first = document.querySelector('.scroll .block');
  if (first && first.parentNode) { first.parentNode.insertBefore(box, first.nextSibling); }
  else { (document.querySelector('.scroll') || document.body).appendChild(box); }
})();
