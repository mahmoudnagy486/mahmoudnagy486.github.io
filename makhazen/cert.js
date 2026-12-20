/* شهادة إتمام الاختبار — المعاينة على الشاشة + استدعاء توليد الـ PDF جوه التطبيق */
(function () {
  var LW = 842, LH = 595;                 /* A4 أفقي */
  var GREEN = '#0E7A4F', GOLD = '#B8933F', INK = '#24312B', SOFT = '#5E6B64';

  /* بارامترات بتتحدد من بره — مفيش أي ذكر للتطبيق ولا للتاريخ على الشهادة */
  var ISSUER = 'الأكاديمية المهنية للتدريب والتنمية';   /* اسم الجهة المصدرة */
  var SIGNER = '';                                        /* اسم الموقّع (فاضي = مفيش سطر اسم) */
  var SIGNER_TITLE = 'المدير التنفيذي';                   /* المسمى الوظيفي */
  var STYLE = 'd4';         /* d1 | d2 | d3 = الشكل الجديد بخطوط مختلفة · a | b | c بدائل قديمة */

  /* صورة التوقيع (PNG) — بتتحمل مرة واحدة، وبتترسم مكان المسار اليدوي */
  var SIG_SRC = 'img/sig.png';
  var SIG_IMG = null, SIG_OK = false;
  (function loadSig() {
    try {
      var im = new Image();
      im.onload = function () {
        SIG_IMG = im; SIG_OK = true;
        try { if (window.__certRepaint) window.__certRepaint(); } catch (e) { }
      };
      im.onerror = function () { SIG_OK = false; };
      im.src = SIG_SRC;
    } catch (e) { }
  })();

  function ar(s) {
    return String(s == null ? '' : s).replace(/[0-9]/g, function (d) {
      return String.fromCharCode(0x0660 + (+d));
    });
  }

  function newRef() {
    var n = '';
    for (var i = 0; i < 8; i++) n += Math.floor(Math.random() * 10);
    return 'CERT-' + n;
  }

  function fit(ctx, text, max, size, weight, family) {
    var s = size;
    while (s > 6) {
      ctx.font = weight + ' ' + s + 'px ' + family;
      if (ctx.measureText(text).width <= max) break;
      s -= 0.8;
    }
    return s;
  }

  function diamond(ctx, cx, cy, r) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy);
    ctx.lineTo(cx, cy + r);
    ctx.lineTo(cx - r, cy);
    ctx.closePath();
    ctx.fill();
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + w - r, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + r);
    ctx.lineTo(x + w, y + h - r);
    ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    ctx.lineTo(x + r, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - r);
    ctx.lineTo(x, y + r);
    ctx.quadraticCurveTo(x, y, x + r, y);
    ctx.closePath();
  }

  function ref(d) { return (d && d.ref) ? d.ref : newRef(); }
  function issuerOf(d) { return (d && d.issuer) || ISSUER || 'اسم الجهة المصدرة'; }
  function signerOf(d) { return (d && d.signer) || SIGNER || ''; }
  function signerTitleOf(d) { return (d && d.signerTitle) || SIGNER_TITLE || 'المسمى الوظيفي'; }

  function twoLines(ctx, text, cx, y, max, lh, font) {
    ctx.font = font;
    var words = String(text).split(' '), line = '', lines = [];
    for (var i = 0; i < words.length; i++) {
      var t = line ? line + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width > max && line) { lines.push(line); line = words[i]; } else line = t;
    }
    if (line) lines.push(line);
    for (var j = 0; j < lines.length; j++) ctx.fillText(lines[j], cx, y + j * lh);
    return lines.length;
  }

  function seal(ctx, cx, cy, r, fam, color, d) {
    ctx.save();
    ctx.strokeStyle = color; ctx.lineWidth = 1.8;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.arc(cx, cy, r - 6, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = color; ctx.textAlign = 'center';
    fit(ctx, issuerOf(d), r * 1.5, Math.round(r * 0.30), '700', fam);
    ctx.fillText(issuerOf(d), cx, cy - 1);
    ctx.fillStyle = SOFT; ctx.font = '400 ' + Math.round(r * 0.21) + 'px ' + fam;
    ctx.fillText('شهادة معتمدة', cx, cy + r * 0.42);
    ctx.restore();
  }

  /* أ) أبيض نضيف — تنظيم هادئ بمساحة بيضا كتير */
  function drawA(ctx, W, H, d) {
    var F = 'Cairo';
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#8A8A8A'; ctx.font = '400 10px ' + F;
    ctx.fillText('شهادة إتمام دورة', W / 2, 96);
    ctx.fillStyle = '#2B2B2B';
    var nm = (d.name || '—').trim();
    fit(ctx, nm, W - 260, 46, '700', F);
    ctx.fillText(nm, W / 2, 176);
    ctx.fillStyle = '#8A8A8A'; ctx.font = '400 11px ' + F;
    ctx.fillText('تم إتمام الدورة بنجاح', W / 2, 210);
    ctx.fillStyle = '#2B2B2B'; ctx.font = '700 19px ' + F;
    fit(ctx, d.courseAr || '', W - 300, 19, '700', F);
    ctx.fillText(d.courseAr || '', W / 2, 258);
    ctx.save(); ctx.direction = 'ltr'; ctx.fillStyle = '#6B6B6B'; ctx.font = '400 12px ' + F;
    ctx.fillText(d.courseEn || '', W / 2, 280); ctx.restore();
    if (d.lessonsText) { ctx.fillStyle = '#6B6B6B'; ctx.font = '400 10.5px ' + F; ctx.fillText(d.lessonsText, W / 2, 300); }
    ctx.fillStyle = '#7A7A7A'; ctx.font = '400 11px ' + F;
    twoLines(ctx, 'أتم المتدرب بنجاح متطلبات هذه الدورة، وأظهر فهماً كاملاً للمفاهيم والمستندات والإجراءات المشمولة فيها.', W / 2, 318, W - 300, 18, '400 11px ' + F);
    twoLines(ctx, 'وقد اجتاز اختبارها الشامل بنتيجة إتمام معتمدة.', W / 2, 356, W - 300, 18, '400 11px ' + F);
    ctx.strokeStyle = '#DDD'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(80, 470); ctx.lineTo(300, 470); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W - 300, 470); ctx.lineTo(W - 80, 470); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = '#8A8A8A'; ctx.font = '400 9.5px ' + F;
    ctx.fillText(signerOf(d), 190, 488);
    ctx.fillText('رقم المرجع: ' + ref(d), W - 190, 488);
    ctx.fillText(signerTitleOf(d), 190, 504);
    ctx.strokeStyle = '#2B2B2B'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(W / 2, 486, 34, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = '#2B2B2B';
    fit(ctx, issuerOf(d), 62, 10, '700', F);
    ctx.fillText(issuerOf(d), W / 2, 482);
    ctx.fillStyle = '#8A8A8A'; ctx.font = '400 7px ' + F; ctx.fillText('ختم معتمد', W / 2, 498);
  }

  /* ب) شريط ألوان علوي + رقم الشهادة في بوكس */
  function drawB(ctx, W, H, d) {
    var F = 'Cairo';
    ctx.fillStyle = '#FFFFFF'; ctx.fillRect(0, 0, W, H);
    var cols = ['#0E7A4F', '#1F9D6B', '#B8933F', '#D9B65C', '#0E7A4F'];
    for (var i = 0; i < cols.length; i++) {
      ctx.fillStyle = cols[i];
      ctx.fillRect(i * (W / cols.length), 0, W / cols.length + 1, 14);
    }
    ctx.fillStyle = '#F3F7F4'; ctx.fillRect(0, 14, W, 3);
    ctx.textAlign = 'center';
    ctx.fillStyle = GREEN; ctx.font = '700 26px ' + F;
    ctx.fillText('شهادة إتمام', W / 2, 84);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(W / 2 - 60, 96); ctx.lineTo(W / 2 + 60, 96); ctx.stroke();
    ctx.fillStyle = '#F4F8F5';
    roundRect(ctx, W / 2 - 250, 116, 500, 74, 10); ctx.fill();
    ctx.fillStyle = INK; ctx.font = '700 19px ' + F;
    fit(ctx, d.courseAr || '', 460, 19, '700', F);
    ctx.fillText(d.courseAr || '', W / 2, 148);
    ctx.save(); ctx.direction = 'ltr'; ctx.fillStyle = SOFT; ctx.font = '400 12px ' + F;
    ctx.fillText(d.courseEn || '', W / 2, 172); ctx.restore();
    ctx.fillStyle = SOFT; ctx.font = '400 12px ' + F; ctx.fillText('تشهد ' + issuerOf(d) + ' بأن', W / 2, 226);
    var nm = (d.name || '—').trim();
    ctx.fillStyle = GREEN; fit(ctx, nm, W - 280, 40, '700', F); ctx.fillText(nm, W / 2, 284);
    ctx.fillStyle = SOFT; ctx.font = '400 11px ' + F;
    twoLines(ctx, 'أتم المتدرب بنجاح متطلبات هذه الدورة، وأظهر فهماً كاملاً للمفاهيم والمستندات والإجراءات المشمولة فيها، واجتاز اختبارها الشامل بنتيجة إتمام معتمدة.', W / 2, 322, W - 300, 18, '400 11px ' + F);
    ctx.strokeStyle = GREEN; ctx.lineWidth = 1.2;
    roundRect(ctx, 70, 420, 230, 54, 8); ctx.stroke();
    ctx.textAlign = 'center'; ctx.fillStyle = SOFT; ctx.font = '400 9px ' + F;
    ctx.fillText('رقم الشهادة', 185, 440);
    ctx.fillStyle = GREEN; ctx.font = '700 12px ' + F;
    ctx.save(); ctx.direction = 'ltr'; ctx.fillText(ref(d), 185, 462); ctx.restore();
    seal(ctx, W / 2, 452, 42, F, GREEN, d);
    ctx.textAlign = 'center'; ctx.strokeStyle = SOFT; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(W / 2 - 90, 528); ctx.lineTo(W / 2 + 90, 528); ctx.stroke();
    ctx.fillStyle = SOFT; ctx.font = '700 9.5px ' + F; ctx.fillText(signerOf(d), W / 2, 544);
    ctx.fillStyle = '#9A9A9A'; ctx.font = '400 8.5px ' + F; ctx.fillText(signerTitleOf(d), W / 2, 558);
  }

  /* ج) دافئ بزخرفة عربية خفيفة */
  function drawC(ctx, W, H, d) {
    var F = 'Amiri';
    ctx.fillStyle = '#FDF7EC'; ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = '#B5643C'; ctx.lineWidth = 2.2; roundRect(ctx, 24, 24, W - 48, H - 48, 6); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 0.9; roundRect(ctx, 34, 34, W - 68, H - 68, 4); ctx.stroke();
    ctx.strokeStyle = '#B5643C'; ctx.lineWidth = 1;
    [[46, 46, 1, 1], [W - 46, 46, -1, 1], [46, H - 46, 1, -1], [W - 46, H - 46, -1, -1]].forEach(function (c) {
      ctx.beginPath();
      ctx.moveTo(c[0], c[1] + 18 * c[3]);
      ctx.quadraticCurveTo(c[0], c[1], c[0] + 18 * c[2], c[1]);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c[0] + 8 * c[2], c[1] + 8 * c[3], 3, 0, Math.PI * 2);
      ctx.stroke();
    });
    ctx.textAlign = 'center';
    ctx.fillStyle = '#B5643C'; ctx.font = '700 18px ' + F;
    fit(ctx, issuerOf(d), W - 300, 18, '700', F);
    ctx.fillText(issuerOf(d), W / 2, 84);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(W / 2 - 110, 114); ctx.lineTo(W / 2 + 110, 114); ctx.stroke();
    ctx.fillStyle = GOLD; diamond(ctx, W / 2, 114, 4);
    ctx.fillStyle = '#3E2E22'; ctx.font = '700 34px ' + F;
    fit(ctx, 'شهادة إتمام دورة', W - 240, 34, '700', F);
    ctx.fillText('شهادة إتمام دورة', W / 2, 176);
    ctx.fillStyle = '#8A6A4F'; ctx.font = '400 12px ' + F; ctx.fillText('تشهد ' + issuerOf(d) + ' بأن', W / 2, 204);
    var nm = (d.name || '—').trim();
    ctx.fillStyle = '#B5643C'; fit(ctx, nm, W - 300, 40, '700', F); ctx.fillText(nm, W / 2, 262);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1;
    var hw = Math.min(240, ctx.measureText(nm).width / 2 + 20);
    ctx.beginPath(); ctx.moveTo(W / 2 - hw, 274); ctx.lineTo(W / 2 + hw, 274); ctx.stroke();
    ctx.fillStyle = '#3E2E22'; ctx.font = '700 17px ' + F;
    fit(ctx, 'قد أتم بنجاح دورة «' + (d.courseAr || '') + '»', W - 260, 17, '700', F);
    ctx.fillText('قد أتم بنجاح دورة «' + (d.courseAr || '') + '»', W / 2, 306);
    ctx.save(); ctx.direction = 'ltr'; ctx.fillStyle = '#8A6A4F'; ctx.font = '400 11.5px ' + F;
    ctx.fillText(d.courseEn || '', W / 2, 326); ctx.restore();
    if (d.lessonsText) { ctx.fillStyle = '#7A5B45'; ctx.font = '400 10.5px ' + F; ctx.fillText(d.lessonsText, W / 2, 344); }
    ctx.fillStyle = '#7A5B45'; ctx.font = '400 11px ' + F;
    twoLines(ctx, 'أتم المتدرب بنجاح متطلبات هذه الدورة، وأظهر فهماً كاملاً للمفاهيم والمستندات والإجراءات المشمولة فيها.', W / 2, 358, W - 300, 18, '400 11px ' + F);
    twoLines(ctx, 'وقد اجتاز اختبارها الشامل بنتيجة إتمام معتمدة.', W / 2, 396, W - 300, 18, '400 11px ' + F);
    ctx.save(); ctx.translate(W / 2, 462); ctx.strokeStyle = '#B5643C'; ctx.lineWidth = 1.8;
    ctx.beginPath();
    for (var i2 = 0; i2 < 8; i2++) { var a = Math.PI / 8 + i2 * Math.PI / 4, r = 40; var px = Math.cos(a) * r, py = Math.sin(a) * r; i2 ? ctx.lineTo(px, py) : ctx.moveTo(px, py); }
    ctx.closePath(); ctx.stroke();
    ctx.fillStyle = '#B5643C'; ctx.font = '700 9px ' + F; ctx.textAlign = 'center';
    fit(ctx, issuerOf(d), 56, 9, '700', F);
    ctx.fillText(issuerOf(d), 0, 3);
    ctx.fillStyle = '#8A6A4F'; ctx.font = '400 7px ' + F; ctx.fillText('ختم معتمد', 0, 17);
    ctx.restore();
    ctx.textAlign = 'left';
    ctx.save(); ctx.direction = 'ltr'; ctx.fillStyle = '#8A6A4F'; ctx.font = '400 10.5px ' + F;
    ctx.fillText('REF ' + ref(d), 90, 452); ctx.restore();
    ctx.strokeStyle = '#B5643C'; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(90, 492); ctx.lineTo(240, 492); ctx.stroke();
    ctx.fillStyle = '#8A6A4F'; ctx.font = '700 10px ' + F; ctx.textAlign = 'left';
    ctx.fillText(signerOf(d), 90, 512);
    ctx.fillStyle = '#8A6A4F'; ctx.font = '400 9px ' + F; ctx.textAlign = 'left';
    ctx.fillText(signerTitleOf(d), 90, 530);
  }


  /* د) كلاسيكي — إطار أخضر مزدوج بخط ذهبي وزخارف أركان، الاسم بخط أميري كبير، الختم الدائري في الوسط */
  var DK1 = '#24312B', DK2 = '#33403A';   /* نصوص غامقة واضحة بدل الرمادي الفاتح */
  function drawD(ctx, W, H, d) {
    var st = d.style || 'd1';
    var FT = 'ArefRuqaa', FN = 'ArefRuqaa', FB = 'NotoNaskh';
    if (st === 'd2') { FT = 'ReemKufi2'; FN = 'ArefRuqaa'; FB = 'Amiri'; }
    else if (st === 'd3') { FT = 'ArefRuqaa'; FN = 'Scheherazade'; FB = 'Lateef'; }
    else if (st === 'd4') { FT = 'Amiri'; FN = 'Amiri'; FB = 'Amiri'; }
    else if (st === 'd5') { FT = 'Amiri'; FN = 'AmiriQuran'; FB = 'Amiri'; }
    ctx.fillStyle = '#FDFBF4'; ctx.fillRect(0, 0, W, H);
    /* إطار مزدوج */
    ctx.strokeStyle = GREEN; ctx.lineWidth = 2.4; roundRect(ctx, 24, 24, W - 48, H - 48, 10); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 0.9; roundRect(ctx, 34, 34, W - 68, H - 68, 8); ctx.stroke();
    ctx.fillStyle = GOLD;
    [[52, 52], [W - 52, 52], [52, H - 52], [W - 52, H - 52]].forEach(function (c) { diamond(ctx, c[0], c[1], 5); });
    ctx.textAlign = 'center';
    /* خط فوق العنوان */
    ctx.strokeStyle = GOLD; ctx.lineWidth = 0.8;
    ctx.beginPath(); ctx.moveTo(W / 2 - 150, 66); ctx.lineTo(W / 2 + 150, 66); ctx.stroke();
    ctx.fillStyle = GOLD; diamond(ctx, W / 2, 66, 3);
    /* العنوان بخط كالى */
    ctx.fillStyle = INK; ctx.font = '700 30px ' + FT;
    fit(ctx, 'شهادة إتمام دورة', W - 220, 30, '700', FT);
    ctx.fillText('شهادة إتمام دورة', W / 2, 104);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 0.9;
    ctx.beginPath(); ctx.moveTo(W / 2 - 150, 124); ctx.lineTo(W / 2 + 150, 124); ctx.stroke();
    ctx.fillStyle = GOLD; diamond(ctx, W / 2, 124, 4);
    /* تشهد ... بأن */
    ctx.fillStyle = DK1; ctx.font = '400 13.5px ' + FB;
    ctx.fillText('تشهد ' + issuerOf(d) + ' بأن', W / 2, 163);
    /* الاسم بخط كالى سميك */
    var nm = (d.name || '—').trim();
    ctx.fillStyle = GREEN; ctx.font = '700 36px ' + FN;
    fit(ctx, nm, W - 280, 36, '700', FN);
    ctx.fillText(nm, W / 2, 218);
    ctx.strokeStyle = GOLD; ctx.lineWidth = 1.1;
    var hw = Math.min(280, ctx.measureText(nm).width / 2 + 26);
    ctx.beginPath(); ctx.moveTo(W / 2 - hw, 234); ctx.lineTo(W / 2 + hw, 234); ctx.stroke();
    /* الدورة */
    ctx.fillStyle = INK; ctx.font = '700 16.5px ' + FB;
    fit(ctx, 'قد أتم بنجاح دورة «' + (d.courseAr || '') + '»', W - 240, 16.5, '700', FB);
    ctx.fillText('قد أتم بنجاح دورة «' + (d.courseAr || '') + '»', W / 2, 276);
    ctx.save(); ctx.direction = 'ltr'; ctx.fillStyle = DK2; ctx.font = '400 12px ' + FB;
    ctx.fillText(d.courseEn || '', W / 2, 298); ctx.restore();
    /* الجملتين */
    ctx.fillStyle = DK2; ctx.font = '400 12.5px ' + FB;
    twoLines(ctx, 'أتم المتدرب بنجاح متطلبات هذه الدورة، وأظهر فهماً كاملاً للمفاهيم والمستندات والإجراءات المشمولة فيها.', W / 2, 338, W - 300, 19, '400 12.5px ' + FB);
    twoLines(ctx, 'وقد اجتاز اختبارها الشامل بنتيجة إتمام معتمدة.', W / 2, 376, W - 300, 19, '400 12.5px ' + FB);
    /* الختم الدائري في الوسط */
    ctx.strokeStyle = GREEN; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(W / 2, 462, 42, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = GOLD; ctx.lineWidth = 0.9; ctx.beginPath(); ctx.arc(W / 2, 462, 35, 0, Math.PI * 2); ctx.stroke();
    ctx.fillStyle = GREEN;
    var il = String(issuerOf(d)).split(' ');
    var l1 = '', l2 = '';
    for (var q = 0; q < il.length; q++) {
      var tst = l1 ? l1 + ' ' + il[q] : il[q];
      ctx.font = '700 10.5px ' + FB;
      if (ctx.measureText(tst).width > 56 && l1) { l2 = l2 ? l2 + ' ' + il[q] : il[q]; } else l1 = tst;
    }
    if (l2) {
      ctx.font = '700 10px ' + FB; ctx.fillText(l1, W / 2, 452);
      fit(ctx, l2, 56, 10, '700', FB); ctx.fillText(l2, W / 2, 465);
    } else {
      fit(ctx, l1, 58, 11, '700', FB); ctx.fillText(l1, W / 2, 458);
    }
    ctx.fillStyle = DK1; ctx.font = '400 8.5px ' + FB; ctx.fillText('شهادة معتمدة', W / 2, 483);
    /* شمال: الخط، والكلمة تحته، والتوقيع فوق الخط */
    var sg = signerOf(d);
    if (sg) {
      ctx.fillStyle = DK1; ctx.font = '700 11px ' + FB; ctx.fillText(sg, 190, 458);
      ctx.fillStyle = DK2; ctx.font = '400 10px ' + FB; ctx.fillText(signerTitleOf(d), 190, 484);
    } else {
      ctx.fillStyle = DK1; ctx.font = '700 11px ' + FB; ctx.fillText(signerTitleOf(d), 190, 484);
    }
    if (SIG_OK && SIG_IMG) {
      try {
        var sw = SIG_IMG.naturalWidth || SIG_IMG.width, sh = SIG_IMG.naturalHeight || SIG_IMG.height;
        var bw = 190, bh = 52, kk = Math.min(bw / sw, bh / sh);
        var dw = sw * kk, dh = sh * kk;
        ctx.drawImage(SIG_IMG, 190 - dw / 2, 498, dw, dh);
      } catch (e) { }
    } else {
      ctx.save();
      ctx.strokeStyle = '#1B2E5A'; ctx.lineWidth = 2.2; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(110, 520); ctx.bezierCurveTo(130, 496, 150, 522, 168, 508);
      ctx.bezierCurveTo(186, 494, 206, 518, 232, 504);
      ctx.stroke(); ctx.restore();
    }
    /* رقم المرجع يمين */
    ctx.fillStyle = DK2; ctx.font = '400 10px ' + FB; ctx.fillText('رقم المرجع', W - 185, 460);
    ctx.save(); ctx.direction = 'ltr'; ctx.fillStyle = DK1; ctx.font = '700 12px ' + FB;
    ctx.fillText(ref(d), W - 185, 482); ctx.restore();
  }

  var STYLES = { a: drawA, b: drawB, c: drawC, d: drawD, d1: drawD, d2: drawD, d3: drawD, d4: drawD, d5: drawD };

  function draw(ctx, w, h, d) {
    var key = (d && d.style) || STYLE || 'a';
    var fn = STYLES[key] || drawA;
    ctx.save();
    var k = Math.min(w / LW, h / LH);
    ctx.scale(k, k);
    ctx.textBaseline = 'alphabetic';
    ctx.direction = 'rtl';
    fn(ctx, LW, LH, d || {});
    ctx.restore();
  }

  function paint(cv, d, style) {
    if (!cv) return;
    if (style) d = Object.assign({}, d, { style: style });
    var dpr = Math.min(3, window.devicePixelRatio || 2);
    cv.width = Math.round(LW * dpr);
    cv.height = Math.round(LH * dpr);
    var ctx = cv.getContext('2d');
    draw(ctx, LW * dpr, LH * dpr, d);
  }

  function make(d) {
    try {
      if (!window.Native || !window.Native.makeCert) return '';
      return window.Native.makeCert(JSON.stringify(d));
    } catch (e) { return ''; }
  }

  function setMeta(o) {
    o = o || {};
    if (o.issuer != null) ISSUER = o.issuer;
    if (o.signer != null) SIGNER = o.signer;
    if (o.signerTitle != null) SIGNER_TITLE = o.signerTitle;
    if (o.style) STYLE = o.style;
  }

  window.CERT = {
    paint: paint, draw: draw, make: make, ar: ar,
    newRef: newRef, setMeta: setMeta,
    issuerOf: issuerOf, signerOf: signerOf, signerTitleOf: signerTitleOf,
    get style() { return STYLE; }
  };
})();
