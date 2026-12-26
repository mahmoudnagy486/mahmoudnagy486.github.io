/* ui.js — واجهة التطبيق. كل التخزين محلي، ومفيش أي رفع لأي سيرفر. */
(function () {
  'use strict';

  var WEB_URL = 'https://mahmoudnagy486.github.io/apps/scanner/';
  var Bridge = (typeof window !== 'undefined' && window.AndroidScanner) ? window.AndroidScanner : null;

  var S = {
    docs: [],
    folders: [],
    folderId: null,
    doc: null,
    shots: [],
    edit: null,
    stream: null,
    detectTimer: null,
    urls: []
  };

  try { window.__scannerDebug = { doc: function () { return S.doc; } }; } catch (e) {}

  function el(id) { return document.getElementById(id); }
  function q(sel) { return document.querySelector(sel); }

  var toastTimer = null;
  function toast(msg) {
    var t = el('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { t.hidden = true; }, 2600);
  }
  function busy(on, text) {
    var b = el('busy');
    el('busyText').textContent = text || 'شغال…';
    b.hidden = !on;
  }
  function urlOf(blob) {
    var u = URL.createObjectURL(blob);
    S.urls.push(u);
    return u;
  }
  function releaseUrls() {
    S.urls.forEach(function (u) { try { URL.revokeObjectURL(u); } catch (e) {} });
    S.urls = [];
  }

  function show(view) {
    ['home', 'camera', 'edit', 'doc', 'text', 'search', 'excel'].forEach(function (v) {
      el('view-' + v).classList.toggle('active', v === view);
    });
    el('fab').hidden = (view !== 'home');
    el('btnBack').hidden = (view === 'home');
    el('btnSearch').hidden = (view !== 'home');
    if (view !== 'camera') stopCamera();
  }

  function fmtDate(ts) {
    var d = new Date(ts || Date.now());
    return d.toLocaleDateString('ar-EG', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  /* ================= الرئيسية ================= */
  async function renderHome() {
    releaseUrls();
    S.docs = await Store.allDocs();
    S.folders = await Store.allFolders();

    var inFolder = S.docs.filter(function (d) {
      if ((d.folderId || null) !== S.folderId) return false;
      if (S.favOnly && !d.fav) return false;
      return true;
    });
    if (el('btnFav')) {
      el('btnFav').textContent = S.favOnly ? '★' : '☆';
      el('btnFav').classList.toggle('on', !!S.favOnly);
    }
    var fw = el('foldersWrap');
    var fdiv = el('folders');
    fdiv.innerHTML = '';
    if (S.folderId === null && S.folders.length) {
      fw.hidden = false;
      S.folders.forEach(function (f) {
        var n = S.docs.filter(function (d) { return d.folderId === f.id; }).length;
        var c = document.createElement('div');
        c.className = 'card folder';
        c.innerHTML = '<div class="thumb">📁</div><div class="meta"><b></b><span></span></div>';
        c.querySelector('b').textContent = f.name;
        c.querySelector('span').textContent = n + ' مستند';
        c.onclick = function () { S.folderId = f.id; renderHome(); };
        c.oncontextmenu = async function (e) {
          e.preventDefault();
          if (confirm('حذف المجلد «' + f.name + '»؟ المستندات مش هتتحذف.')) {
            await Store.delFolder(f.id);
            renderHome();
          }
        };
        fdiv.appendChild(c);
      });
    } else {
      fw.hidden = true;
    }

    el('crumb').hidden = (S.folderId === null);
    if (S.folderId !== null) {
      var f = S.folders.filter(function (x) { return x.id === S.folderId; })[0];
      el('crumb').textContent = 'المجلد: ' + (f ? f.name : '') + '  (اضغط رجوع للكل)';
    }

    var ddiv = el('docs');
    ddiv.innerHTML = '';
    el('empty').hidden = inFolder.length > 0;
    inFolder.forEach(function (d) {
      var c = document.createElement('div');
      c.className = 'card';
      var thumb = d.pages && d.pages[0] && d.pages[0].blob ? urlOf(d.pages[0].blob) : null;
      c.innerHTML = '<div class="thumb">' + (thumb ? '<img alt="">' : '🔒') + '</div><div class="meta"><b></b><span></span></div>';
      if (thumb) c.querySelector('img').src = thumb;
      var star = document.createElement('button');
      star.className = 'fav-star' + (d.fav ? ' on' : '');
      star.textContent = d.fav ? '★' : '☆';
      star.title = 'مفضلة';
      star.onclick = async function (ev) {
        ev.stopPropagation();
        d.fav = !d.fav;
        d.updatedAt = d.updatedAt || Date.now();
        await Store.putDoc(d);
        renderHome();
      };
      c.appendChild(star);
      c.querySelector('b').textContent = d.name || 'مستند';
      var n = (d.pages || []).length;
      c.querySelector('span').textContent = n + ' صفحة · ' + fmtDate(d.updatedAt);
      c.onclick = function () { openDoc(d.id); };
      ddiv.appendChild(c);
    });
  }

  /* ================= الكاميرا ================= */
  async function startCamera() {
    show('camera');
    el('shotCount').textContent = S.shots.length;
    el('camFallback').hidden = true;
    try {
      var st = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' }, width: { ideal: 1920 }, height: { ideal: 1440 } },
        audio: false
      });
      S.stream = st;
      var v = el('video');
      v.srcObject = st;
      await v.play();
      liveDetect();
    } catch (e) {
      el('camFallback').hidden = false;
      el('camHint').hidden = true;
    }
  }
  function stopCamera() {
    if (S.detectTimer) { clearInterval(S.detectTimer); S.detectTimer = null; }
    if (S.stream) {
      S.stream.getTracks().forEach(function (t) { t.stop(); });
      S.stream = null;
    }
  }
  function liveDetect() {
    var v = el('video'), ov = el('overlay');
    if (S.detectTimer) clearInterval(S.detectTimer);
    S.detectTimer = setInterval(function () {
      if (!S.stream || !v.videoWidth) return;
      var c = document.createElement('canvas');
      c.width = v.videoWidth; c.height = v.videoHeight;
      c.getContext('2d').drawImage(v, 0, 0);
      var quad = null;
      try { quad = Scan.detectQuad(c); } catch (e) {}
      var ctx = ov.getContext('2d');
      ov.width = v.clientWidth || 360; ov.height = v.clientHeight || 480;
      ctx.clearRect(0, 0, ov.width, ov.height);
      if (quad) {
        var kx = ov.width / v.videoWidth, ky = ov.height / v.videoHeight;
        ctx.beginPath();
        quad.forEach(function (p, i) {
          var x = p.x * kx, y = p.y * ky;
          if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
        });
        ctx.closePath();
        ctx.strokeStyle = '#c9a227'; ctx.lineWidth = 3; ctx.stroke();
        ctx.fillStyle = 'rgba(201,162,39,.12)'; ctx.fill();
      }
    }, 450);
  }

  async function capture() {
    var v = el('video');
    if (!v.videoWidth) { toast('الكاميرا مش جاهزة'); return; }
    var c = document.createElement('canvas');
    c.width = v.videoWidth; c.height = v.videoHeight;
    c.getContext('2d').drawImage(v, 0, 0);
    if (navigator.vibrate) navigator.vibrate(25);
    var res = Scan.autoProcess(c);
    await addPage(res.canvas, res.filter, null);
    el('shotCount').textContent = S.doc ? S.doc.pages.length : 0;
    var strip = el('shotStrip');
    var img = document.createElement('img');
    img.src = res.canvas.toDataURL('image/jpeg', 0.35);
    strip.appendChild(img);
    strip.scrollLeft = strip.scrollWidth;
    toast(res.note ? res.note : ('صفحة ' + S.doc.pages.length + ' اتقصت وتنضفت — فلتر: ' + filterLabel(res.filter)));
  }

  function filterLabel(id) {
    for (var i = 0; i < Scan.FILTERS.length; i++) if (Scan.FILTERS[i].id === id) return Scan.FILTERS[i].label;
    return id;
  }

  async function addPage(canvas, filter, replaceIndex) {
    var blob = await Scan.toBlob(canvas, 0.84, 1800);
    var doc = S.doc;
    if (!doc) {
      doc = { id: Store.uid(), name: 'مستند ' + fmtDate(Date.now()), folderId: S.folderId, pages: [], text: '', createdAt: Date.now() };
    }
    if (replaceIndex != null && doc.pages[replaceIndex]) {
      doc.pages[replaceIndex].blob = blob;
      if (filter) doc.pages[replaceIndex].filter = filter;
    } else {
      doc.pages.push({ id: Store.uid(), blob: blob, rot: 0, filter: filter || 'text' });
    }
    await Store.putDoc(doc);
    S.doc = doc;
    return doc;
  }

  /* ================= المعالجة والتحرير ================= */
  function autoCrop(canvas) {
    var quad = null;
    try { quad = Scan.detectQuad(canvas); } catch (e) {}
    if (quad) {
      var w = Scan.warp(canvas, quad, 1800);
      if (w) return w;
    }
    // احتياطي: إطار الصورة مع هامش بسيط
    var inset = 0.02;
    var q2 = [
      { x: canvas.width * inset, y: canvas.height * inset },
      { x: canvas.width * (1 - inset), y: canvas.height * inset },
      { x: canvas.width * (1 - inset), y: canvas.height * (1 - inset) },
      { x: canvas.width * inset, y: canvas.height * (1 - inset) }
    ];
    return Scan.warp(canvas, q2, 1800) || canvas;
  }

  function openEdit(baseCanvas, opts) {
    opts = opts || {};
    S.edit = { base: baseCanvas, filter: opts.filter || 'text', rot: 0, replaceIndex: opts.replaceIndex };
    show('edit');
    renderFilterBar();
    renderEdit();
  }

  function renderFilterBar() {
    var bar = el('filterBar');
    bar.innerHTML = '';
    Scan.FILTERS.forEach(function (f) {
      var b = document.createElement('button');
      b.className = 'chip' + (S.edit.filter === f.id ? ' on' : '');
      b.textContent = f.label;
      b.onclick = function () { S.edit.filter = f.id; renderFilterBar(); renderEdit(); };
      bar.appendChild(b);
    });
  }

  var renderToken = 0;
  function renderEdit() {
    var token = ++renderToken;
    var src = S.edit.rot ? Scan.rotate(S.edit.base, S.edit.rot) : S.edit.base;
    var out = Scan.applyFilter(src, S.edit.filter);
    if (token !== renderToken) return;
    var ec = el('editCanvas');
    var maxW = 1400;
    var k = Math.min(1, maxW / Math.max(out.width, out.height));
    ec.width = Math.round(out.width * k);
    ec.height = Math.round(out.height * k);
    ec.getContext('2d').drawImage(out, 0, 0, ec.width, ec.height);
    ec.dataset.fullW = out.width;
    ec.dataset.fullH = out.height;
    S.edit.rendered = out;
  }

  async function savePage() {
    var out = S.edit.rendered || S.edit.base;
    if (S.edit && S.edit.replaceIndex != null) {
      await addPage(out, S.edit.filter, S.edit.replaceIndex);
      S.edit = null;
      openDoc(S.doc.id);
      toast('الصفحة اتعدّلت');
      return;
    }
    var blob = await Scan.toBlob(out, 0.84, 1800);
    var doc = S.doc;
    if (!doc) {
      doc = { id: Store.uid(), name: 'مستند ' + fmtDate(Date.now()), folderId: S.folderId, pages: [], text: '', createdAt: Date.now() };
    }
    doc.pages.push({ id: Store.uid(), blob: blob, rot: 0 });
    await Store.putDoc(doc);
    S.doc = doc;
    S.shots.shift();
    if (S.shots.length) {
      var next = autoCrop(S.shots[0]);
      openEdit(next);
      toast('الصفحة اتحفظت — باقي ' + S.shots.length);
    } else {
      el('shotStrip').innerHTML = '';
      el('shotCount').textContent = '0';
      openDoc(doc.id);
    }
  }

  /* ================= المستند ================= */
  async function openDoc(id) {
    var d = await Store.getDoc(id);
    if (!d) { toast('المستند مش موجود'); return; }
    if (d.locked) {
      var pass = prompt('المستند مقفول. اكتب كلمة السر:');
      if (!pass) return;
      try { d = await Crypto.unlockDoc(d, pass); }
      catch (e) { toast('كلمة السر غلط'); return; }
    }
    S.doc = d;
    show('doc');
    renderDoc();
  }

  function renderDoc() {
    var d = S.doc;
    el('docName').textContent = d.name || 'مستند';
    var n = (d.pages || []).length;
    var txt = (d.text || '').trim();
    el('docMeta').textContent = n + ' صفحة · ' + fmtDate(d.updatedAt) +
      (txt ? ' · فيه نص مستخرج (' + txt.split(/\s+/).filter(Boolean).length + ' كلمة)' : ' · لسه مفيش نص');
    el('btnLock').textContent = d.locked ? 'فك القفل' : 'قفل بكلمة سر';

    var wrap = el('pages');
    wrap.innerHTML = '';
    (d.pages || []).forEach(function (p, i) {
      var div = document.createElement('div');
      div.className = 'page';
      div.dataset.idx = i;
      div.innerHTML = '<img alt=""><span class="pnum">' + (i + 1) + '</span>' +
        '<div class="pacts"><button data-a="left" title="قدّم">◀</button>' +
        '<button data-a="rot" title="تدوير">↻</button>' +
        '<button data-a="right" title="أخّر">▶</button>' +
        '<button data-a="del" title="حذف">✕</button></div>';
      div.querySelector('img').src = urlOf(p.blob);
      div.querySelector('img').onclick = (function (idx) {
        return async function () {
          var cc = await Scan.canvasFromBlob(S.doc.pages[idx].blob);
          openEdit(cc, { filter: 'original', replaceIndex: idx });
          toast('عدّل الصفحة وبعدين اضغط حفظ');
        };
      })(i);
      div.querySelectorAll('button').forEach(function (b) {
        b.onclick = function (ev) {
          ev.stopPropagation();
          var a = b.dataset.a;
          if (a === 'del') { S.doc.pages.splice(i, 1); saveAndRender(); }
          else if (a === 'rot') { rotatePage(i); }
          else if (a === 'left' && i > 0) { var t = S.doc.pages[i - 1]; S.doc.pages[i - 1] = S.doc.pages[i]; S.doc.pages[i] = t; saveAndRender(); }
          else if (a === 'right' && i < S.doc.pages.length - 1) { var t2 = S.doc.pages[i + 1]; S.doc.pages[i + 1] = S.doc.pages[i]; S.doc.pages[i] = t2; saveAndRender(); }
        };
      });
      wrap.appendChild(div);
      makeDraggable(div, i);
    });
  }

  /* سحب الصفحات لإعادة الترتيب (ضغطة مطوّلة شوية عشان ما يتعارضش مع التمرير) */
  function makeDraggable(div, index) {
    var pressTimer = null, dragging = false, startY = 0, moved = false;
    function onDown(ev) {
      if (ev.target.closest('button')) return;
      startY = ev.clientY; moved = false;
      pressTimer = setTimeout(function () {
        dragging = true;
        div.classList.add('dragging');
        try { div.setPointerCapture(ev.pointerId); } catch (e) {}
        if (navigator.vibrate) navigator.vibrate(15);
      }, 220);
    }
    function onMove(ev) {
      if (!dragging) {
        if (Math.abs(ev.clientY - startY) > 10) { clearTimeout(pressTimer); }
        return;
      }
      moved = true;
      ev.preventDefault();
      var wrap = el('pages');
      var kids = Array.prototype.slice.call(wrap.children).filter(function (k) { return k !== div; });
      var target = null;
      for (var i = 0; i < kids.length; i++) {
        var r = kids[i].getBoundingClientRect();
        if (ev.clientY < r.top + r.height / 2) { target = kids[i]; break; }
      }
      if (target) wrap.insertBefore(div, target);
      else wrap.appendChild(div);
    }
    function onUp() {
      clearTimeout(pressTimer);
      if (!dragging) return;
      dragging = false;
      div.classList.remove('dragging');
      if (!moved) return;
      var order = Array.prototype.slice.call(el('pages').children).map(function (k) { return +k.dataset.idx; });
      var pages = order.map(function (i) { return S.doc.pages[i]; }).filter(Boolean);
      if (pages.length === S.doc.pages.length) {
        S.doc.pages = pages;
        toast('اتغيّر ترتيب الصفحات');
        saveAndRender();
      }
    }
    div.addEventListener('pointerdown', onDown);
    div.addEventListener('pointermove', onMove);
    div.addEventListener('pointerup', onUp);
    div.addEventListener('pointercancel', onUp);
    div.addEventListener('contextmenu', function (e) { if (dragging) e.preventDefault(); });
  }

  async function rotatePage(i) {
    var p = S.doc.pages[i];
    var c = await Scan.canvasFromBlob(p.blob);
    var r = Scan.rotate(c, 90);
    p.blob = await Scan.toBlob(r, 0.84, 1800);
    await saveAndRender();
  }

  async function saveAndRender() {
    await Store.putDoc(S.doc);
    releaseUrls();
    renderDoc();
  }

  /* ================= OCR ================= */
  async function runOCR() {
    var d = S.doc;
    if (!d || !d.pages || !d.pages.length) { toast('مفيش صفحات'); return; }
    busy(true, 'بستخرج النص… (أول مرة بيحمّل المحرّك)');
    try {
      var parts = [];
      for (var i = 0; i < d.pages.length; i++) {
        var c = await Scan.canvasFromBlob(d.pages[i].blob);
        var oc = c;
        try { if (Scan.ocrCanvas) oc = Scan.ocrCanvas(c); } catch (e) { oc = c; }
        var txt = await OCR.recognize(oc, 'ara', function (m) {
          if (m && m.status) {
            var pct = Math.round((m.progress || 0) * 100);
            busy(true, 'استخراج النص — صفحة ' + (i + 1) + ' من ' + d.pages.length + ' · ' + pct + '%');
          }
        });
        parts.push(txt.trim());
      }
      d.text = parts.join('\n\n— — —\n\n');
      d.ocrLang = 'ara';
      d.ocrAt = Date.now();
      await Store.putDoc(d);
      renderDoc();
      showText();
      toast('تم استخراج النص');
    } catch (e) {
      toast('فشل استخراج النص: ' + (e && e.message ? e.message : e));
    } finally {
      busy(false);
    }
  }

  function showText() {
    el('ocrText').value = S.doc.text || '';
    el('ocrLangLabel').textContent = S.doc.ocrLang ? ('اللغة: ' + (S.doc.ocrLang === 'ara+eng' ? 'عربي + إنجليزي' : S.doc.ocrLang)) : '';
    show('text');
  }

  /* ================= التصدير والمشاركة ================= */
  async function buildPDFBlob(opts) {
    var blobs = S.doc.pages.map(function (p) { return p.blob; });
    return PDF.buildFromPageBlobs(blobs, opts || {});
  }

  function safeName(s) { return (s || 'مستند').replace(/[\\/:*?"<>|]+/g, '_').slice(0, 60); }

  const PDF_PRESETS = {
    '1': { label: 'حجم صغير', quality: 0.6, maxSide: 1400 },
    '2': { label: 'متوازن', quality: 0.78, maxSide: 1800 },
    '3': { label: 'جودة عالية', quality: 0.92, maxSide: 2400 }
  };
  function askPdfQuality() {
    var ans = prompt('جودة الـPDF:\n1 = حجم صغير\n2 = متوازن (الافتراضي)\n3 = جودة عالية', '2');
    if (ans === null) return null;
    var k = String(ans).trim() || '2';
    return PDF_PRESETS[k] || PDF_PRESETS['2'];
  }

  async function exportPDF(withPw) {
    var pw = null;
    if (withPw) {
      var ans = prompt('كلمة سر الـPDF (٤ حروف على الأقل). سيبها فاضية لو مش عايز قفل:');
      if (ans === null) return;
      pw = String(ans).trim();
      if (pw && pw.length < 4) { toast('كلمة السر قصيرة — ٤ حروف على الأقل'); return; }
      if (!pw) pw = null;
    }
    var preset = askPdfQuality();
    if (preset === null) return;
    var opts = { quality: preset.quality, maxSide: preset.maxSide };
    if (pw) opts.password = pw;
    busy(true, (pw ? 'بجهّز PDF مقفول…' : 'بجهّز الـPDF…') + ' (' + preset.label + ')');
    try {
      var blob = await buildPDFBlob(opts);
      await deliver(blob, safeName(S.doc.name) + (pw ? '-مقفول' : '') + '.pdf', 'application/pdf',
        (pw ? 'PDF مقفول بكلمة سر — جاهز' : 'PDF جاهز') + ' · ' + preset.label + ' · ' + Math.round(blob.size / 1024) + ' ك.ب');
    } catch (e) { toast('فشل: ' + e.message); }
    finally { busy(false); }
  }

  function b64FromBlob(blob) {
    return new Promise(function (res, rej) {
      var r = new FileReader();
      r.onload = function () { res(String(r.result).split(',')[1] || ''); };
      r.onerror = rej;
      r.readAsDataURL(blob);
    });
  }

  async function deliver(blob, name, mime, okMsg) {
    if (Bridge && Bridge.share) {
      var b64 = await b64FromBlob(blob);
      Bridge.share(b64, name, mime);
      toast(okMsg + ' — اختار واتساب أو إيميل أو درايف');
      return;
    }
    var file = null;
    try { file = new File([blob], name, { type: mime }); } catch (e) {}
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: name });
        toast(okMsg);
        return;
      } catch (e) {}
    }
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 4000);
    toast(okMsg + ' — اتحفظ في التنزيلات');
  }

  async function shareDoc() {
    busy(true, 'بجهّز الملف…');
    try {
      var blob = await buildPDFBlob();
      await deliver(blob, safeName(S.doc.name) + '.pdf', 'application/pdf', 'PDF جاهز للمشاركة');
    } catch (e) { toast('فشل: ' + e.message); }
    finally { busy(false); }
  }

  /* ================= القفل بكلمة سر ================= */
  const Crypto = {
    enc: new TextEncoder(),
    async keyFrom(pass, salt) {
      var base = await crypto.subtle.importKey('raw', this.enc.encode(pass), 'PBKDF2', false, ['deriveKey']);
      return crypto.subtle.deriveKey(
        { name: 'PBKDF2', salt: salt, iterations: 150000, hash: 'SHA-256' },
        base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    },
    async encryptBlob(blob, key) {
      var iv = crypto.getRandomValues(new Uint8Array(12));
      var ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, await blob.arrayBuffer());
      return { iv: iv, ct: ct };
    },
    async decryptBlob(rec, key) {
      var buf = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: rec.iv }, key, rec.ct);
      return new Blob([buf], { type: 'image/jpeg' });
    },
    async lockDoc(doc, pass) {
      var salt = crypto.getRandomValues(new Uint8Array(16));
      var key = await this.keyFrom(pass, salt);
      var encPages = [];
      for (var i = 0; i < doc.pages.length; i++) {
        encPages.push(await this.encryptBlob(doc.pages[i].blob, key));
      }
      var out = {
        id: doc.id, name: doc.name, folderId: doc.folderId, createdAt: doc.createdAt,
        updatedAt: doc.updatedAt, ocrLang: doc.ocrLang, locked: true,
        salt: salt, encPages: encPages, encText: null
      };
      if (doc.text) out.encText = await this.encryptBlob(new Blob([doc.text]), key);
      return out;
    },
    async unlockDoc(doc, pass) {
      var key = await this.keyFrom(pass, doc.salt);
      var pages = [];
      for (var i = 0; i < doc.encPages.length; i++) {
        var blob = await this.decryptBlob(doc.encPages[i], key);
        pages.push({ id: 'p' + i, blob: blob, rot: 0 });
      }
      var text = '';
      if (doc.encText) text = await (await this.decryptBlob(doc.encText, key)).text();
      return { id: doc.id, name: doc.name, folderId: doc.folderId, createdAt: doc.createdAt, pages: pages, text: text, ocrLang: doc.ocrLang };
    }
  };

  async function toggleLock() {
    var d = S.doc;
    if (d.locked) {
      toast('المستند ده مقفول — افتحه بكلمة السر الأول');
      return;
    }
    var pass = prompt('كلمة سر المستند (٦ حروف على الأقل):');
    if (!pass) return;
    if (pass.length < 6) { toast('كلمة السر قصيرة'); return; }
    busy(true, 'بقفل المستند…');
    try {
      var locked = await Crypto.lockDoc(d, pass);
      await Store.putDoc(locked);
      S.doc = null;
      toast('اتقفل — مش هيتفتح غير بكلمة السر');
      show('home');
      renderHome();
    } catch (e) { toast('فشل: ' + e.message); }
    finally { busy(false); }
  }

  /* ================= البحث ================= */
  async function doSearch(qtext) {
    var term = (qtext || '').trim();
    var res = el('searchResults');
    res.innerHTML = '';
    if (term.length < 2) return;
    var docs = await Store.allDocs();
    var hits = docs.filter(function (d) { return !d.locked && (d.text || '').indexOf(term) !== -1; });
    if (!hits.length) {
      res.innerHTML = '<p class="muted">مفيش نتايج. (البحث بيدوّر في النص المستخرج بالـOCR)</p>';
      return;
    }
    hits.forEach(function (d) {
      var div = document.createElement('div');
      div.className = 'hit';
      var t = d.text || '';
      var i = t.indexOf(term);
      var snip = t.slice(Math.max(0, i - 60), i + 120).replace(/\n+/g, ' ');
      div.innerHTML = '<b></b><p></p>';
      div.querySelector('b').textContent = d.name + ' · ' + (d.pages || []).length + ' صفحة';
      div.querySelector('p').textContent = '…' + snip + '…';
      div.onclick = function () { openDoc(d.id); };
      res.appendChild(div);
    });
  }


  /* ================= تحويل جدول لإكسيل ================= */
  function openExcel() {
    show('excel');
    if (!S.excel) S.excel = { rows: [], canvas: null };
    renderExcelGrid();
  }

  async function loadExcelFile(file) {
    if (!file) return;
    busy(true, 'بقرا الصورة…');
    try {
      var c = await Scan.canvasFromBlob(file);
      var res = Scan.autoProcess(c);
      // لو الكشف مش واثق، نستخدم الصورة كاملة (أضمن للجداول)
      var pageCanvas = (res.confidence >= 0.45 && !res.note) ? res.canvas : Scan.applyFilter(c, 'text');
      S.excel = { rows: [], canvas: pageCanvas };
      var prev = el('excelPreview');
      prev.innerHTML = '';
      var small = document.createElement('canvas');
      var k = Math.min(1, 900 / Math.max(pageCanvas.width, pageCanvas.height));
      small.width = Math.round(pageCanvas.width * k);
      small.height = Math.round(pageCanvas.height * k);
      small.getContext('2d').drawImage(pageCanvas, 0, 0, small.width, small.height);
      prev.appendChild(small);
      await extractTable();
    } catch (e) {
      busy(false);
      toast('فشل: ' + e.message);
    }
  }

  async function extractTable() {
    if (!S.excel || !S.excel.canvas) { toast('اختار صورة الأول'); return; }
    busy(true, 'بستخرج الجدول… (OCR)');
    try {
      var out = await Table.extract(S.excel.canvas, function (m) {
        if (m && m.status) busy(true, 'استخراج الجدول… ' + Math.round((m.progress || 0) * 100) + '%');
      });
      busy(false);
      if (!out.rows || !out.rows.length) {
        S.excel.rows = [['', '', ''], ['', '', ''], ['', '', '']];
        renderExcelGrid();
        toast('مش لاقي جدول واضح — كتبتلك شبكة فاضية تعدّلها بنفسك');
        return;
      }
      S.excel.rows = out.rows;
      renderExcelGrid();
      if (!out.ok) toast('الجدول مش مضمون (' + out.reason + ') — راجعه وعدّل');
      else toast('الجدول: ' + out.rows.length + ' صف × ' + out.cols + ' عمود');
    } catch (e) {
      busy(false);
      toast('فشل: ' + e.message);
    }
  }

  function renderExcelGrid() {
    var wrap = el('excelGrid');
    wrap.innerHTML = '';
    var rows = (S.excel && S.excel.rows) || [];
    if (!rows.length) { wrap.innerHTML = '<p class="muted" style="padding:12px">لسه مفيش جدول مستخرج.</p>'; return; }
    var table = document.createElement('table');
    rows.forEach(function (row, ri) {
      var tr = document.createElement('tr');
      row.forEach(function (cell, ci) {
        var td = document.createElement('td');
        var inp = document.createElement('input');
        inp.value = cell || '';
        inp.oninput = function () { S.excel.rows[ri][ci] = inp.value; };
        td.appendChild(inp);
        tr.appendChild(td);
      });
      table.appendChild(tr);
    });
    wrap.appendChild(table);
  }

  function flipExcelColumns() {
    if (!S.excel || !S.excel.rows.length) return;
    S.excel.rows = S.excel.rows.map(function (r) { return r.slice().reverse(); });
    renderExcelGrid();
    toast('الأعمدة اتقلبت');
  }

  function excelName(ext) {
    return 'جدول-' + new Date().toISOString().slice(0, 10) + '.' + ext;
  }

  async function exportExcel(kind) {
    if (!S.excel || !S.excel.rows.length) { toast('مفيش جدول'); return; }
    busy(true, 'بجهّز الملف…');
    try {
      var blob = kind === 'csv' ? XLSX.csv(S.excel.rows) : XLSX.build(S.excel.rows, 'الجدول');
      await deliver(blob, excelName(kind === 'csv' ? 'csv' : 'xlsx'),
        kind === 'csv' ? 'text/csv' : 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        kind === 'csv' ? 'CSV جاهز' : 'ملف Excel جاهز');
    } catch (e) { toast('فشل: ' + e.message); }
    finally { busy(false); }
  }

  /* ================= ربط الأزرار ================= */
  function bind() {
    el('fab').onclick = function () { S.doc = null; S.shots = []; el('shotStrip').innerHTML = ''; startCamera(); };
    el('btnShutter').onclick = capture;
    el('btnCamDone').onclick = function () {
      stopCamera();
      if (S.doc) { openDoc(S.doc.id); }
      else { show('home'); renderHome(); }
    };
    el('btnPickFile').onclick = function () { el('fileInput').click(); };
    el('btnImport').onclick = function () { el('galleryInput').click(); };
    el('fileInput').onchange = function (e) { handleFiles(e.target.files); e.target.value = ''; };
    el('galleryInput').onchange = function (e) { handleFiles(e.target.files); e.target.value = ''; };

    el('btnBack').onclick = function () {
      if (el('view-edit').classList.contains('active')) {
        if (confirm('تخرج من غير ما تحفظ الصفحة؟')) { S.shots = []; show('home'); renderHome(); }
      } else if (el('view-text').classList.contains('active')) {
        show('doc'); renderDoc();
      } else if (el('view-excel').classList.contains('active')) {
        show('home'); renderHome();
      } else if (el('view-search').classList.contains('active')) {
        show('home'); renderHome();
      } else {
        show('home'); renderHome();
      }
    };

    el('btnEditSave').onclick = savePage;
    el('btnRotatePage').onclick = function () { S.edit.rot = (S.edit.rot + 90) % 360; renderEdit(); };
    el('btnRecrop').onclick = function () {
      var quad = null;
      try { quad = Scan.detectQuad(S.edit.base); } catch (e) {}
      if (quad) {
        var w = Scan.warp(S.edit.base, quad, 1800);
        if (w) { S.edit.base = w; renderEdit(); toast('اتقص أوتوماتيك'); return; }
      }
      toast('مش لاقي حواف واضحة — الصورة زي ما هي');
    };
    el('btnSplitBook').onclick = async function () {
      var halves = Scan.splitHalves(S.edit.rendered || S.edit.base);
      // احفظ النص الأول كصفحة، وبعدها افتح النص التاني
      var out = Scan.applyFilter(halves[0], S.edit.filter);
      var blob = await Scan.toBlob(out, 0.84, 1800);
      var doc = S.doc;
      if (!doc) { doc = { id: Store.uid(), name: 'مستند ' + fmtDate(Date.now()), folderId: S.folderId, pages: [], text: '', createdAt: Date.now() }; }
      doc.pages.push({ id: Store.uid(), blob: blob, rot: 0 });
      await Store.putDoc(doc);
      S.doc = doc;
      S.edit.base = halves[1];
      renderEdit();
      toast('الصفحة اليمين اتضافت — دي الصفحة التانية');
    };
    el('btnSign').onclick = openSignPad;

    el('btnAddPage').onclick = function () { S.shots = []; startCamera(); };
    el('btnOCR').onclick = runOCR;
    el('btnText').onclick = showText;
    el('btnPDF').onclick = function () { exportPDF(false); };
    if (el('btnPDFLock')) el('btnPDFLock').onclick = function () { exportPDF(true); };
    el('btnShare').onclick = shareDoc;
    el('btnLock').onclick = toggleLock;
    el('btnDelDoc').onclick = async function () {
      if (!confirm('تحذف المستند ده نهائي؟')) return;
      await Store.delDoc(S.doc.id);
      S.doc = null;
      show('home'); renderHome();
    };

    el('docName').onblur = async function () {
      S.doc.name = el('docName').textContent.trim() || 'مستند';
      await Store.putDoc(S.doc);
    };

    el('btnCopyText').onclick = async function () {
      try { await navigator.clipboard.writeText(el('ocrText').value); toast('اتنسخ'); }
      catch (e) { el('ocrText').select(); document.execCommand('copy'); toast('اتنسخ'); }
    };
    el('btnSaveText').onclick = function () {
      var blob = new Blob([el('ocrText').value], { type: 'text/plain;charset=utf-8' });
      deliver(blob, safeName(S.doc.name) + '.txt', 'text/plain', 'النص اتحفظ');
    };

    if (el('btnFav')) el('btnFav').onclick = function () {
      S.favOnly = !S.favOnly;
      renderHome();
      toast(S.favOnly ? 'بس المفضلة' : 'كل المستندات');
    };
    el('btnSearch').onclick = function () { show('search'); el('searchInput').focus(); };
    var si = el('searchInput');
    var sTimer = null;
    si.oninput = function () { clearTimeout(sTimer); sTimer = setTimeout(function () { doSearch(si.value); }, 220); };

    el('btnExcel').onclick = openExcel;
    el('btnExcelPick').onclick = function () { el('excelInput').click(); };
    el('excelInput').onchange = function (e) {
      var f = e.target.files && e.target.files[0];
      e.target.value = '';
      loadExcelFile(f);
    };
    el('btnExcelAgain').onclick = extractTable;
    el('btnExcelFlip').onclick = flipExcelColumns;
    el('btnRowAdd').onclick = function () {
      if (!S.excel || !S.excel.rows.length) return;
      var n = S.excel.rows[0].length;
      var row = []; for (var i = 0; i < n; i++) row.push('');
      S.excel.rows.push(row); renderExcelGrid();
    };
    el('btnRowDel').onclick = function () {
      if (!S.excel || S.excel.rows.length < 2) return;
      S.excel.rows.pop(); renderExcelGrid();
    };
    el('btnColAdd').onclick = function () {
      if (!S.excel || !S.excel.rows.length) return;
      S.excel.rows.forEach(function (r) { r.push(''); }); renderExcelGrid();
    };
    el('btnColDel').onclick = function () {
      if (!S.excel || !S.excel.rows.length || S.excel.rows[0].length < 2) return;
      S.excel.rows.forEach(function (r) { r.pop(); }); renderExcelGrid();
    };
    el('btnExcelCsv').onclick = function () { exportExcel('csv'); };
    el('btnExcelXlsx').onclick = function () { exportExcel('xlsx'); };

    el('btnNewFolder').onclick = async function () {
      var name = prompt('اسم المجلد:');
      if (!name) return;
      await Store.putFolder({ id: Store.uid(), name: name, createdAt: Date.now() });
      renderHome();
    };

    el('btnWeb').hidden = !Bridge;
    el('btnWeb').onclick = function () { if (Bridge && Bridge.openWeb) Bridge.openWeb(WEB_URL); };
    if (!Bridge) el('btnWeb').hidden = true;
  }

  async function handleFiles(files) {
    if (!files || !files.length) return;
    var arr = Array.prototype.slice.call(files);
    busy(true, 'بقص وأنضّف…');
    try {
      for (var i = 0; i < arr.length; i++) {
        var c = await Scan.canvasFromBlob(arr[i]);
        var res = Scan.autoProcess(c);
        await addPage(res.canvas, res.filter, null);
      }
      busy(false);
      openDoc(S.doc.id);
      toast('خلص — ' + arr.length + ' صفحة اتقصّت وتنضفت أوتوماتيك');
    } catch (e) { busy(false); toast('فشل: ' + e.message); }
  }

  /* ================= لوحة الإمضاء ================= */
  function openSignPad() {
    var pad = document.getElementById('signPad');
    if (!pad) {
      pad = document.createElement('div');
      pad.id = 'signPad';
      pad.innerHTML = '<div class="sign-actions"><button class="tile" id="signCancel">إلغاء</button>' +
        '<button class="tile" id="signClear">مسح</button>' +
        '<button class="primary" id="signDone">حط الإمضاء</button></div>' +
        '<canvas id="signCanvas"></canvas>';
      document.body.appendChild(pad);
      var cv = pad.querySelector('#signCanvas');
      var ctx = cv.getContext('2d');
      var drawing = false, last = null;
      function pos(e) {
        var r = cv.getBoundingClientRect();
        var t = e.touches ? e.touches[0] : e;
        return { x: (t.clientX - r.left) * cv.width / r.width, y: (t.clientY - r.top) * cv.height / r.height };
      }
      function start(e) { drawing = true; last = pos(e); e.preventDefault(); }
      function move(e) {
        if (!drawing) return;
        var p = pos(e);
        ctx.strokeStyle = '#111'; ctx.lineWidth = 4; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(last.x, last.y); ctx.lineTo(p.x, p.y); ctx.stroke();
        last = p; e.preventDefault();
      }
      function end() { drawing = false; }
      cv.addEventListener('mousedown', start); cv.addEventListener('mousemove', move);
      window.addEventListener('mouseup', end);
      cv.addEventListener('touchstart', start); cv.addEventListener('touchmove', move);
      cv.addEventListener('touchend', end);
      pad.querySelector('#signCancel').onclick = function () { pad.classList.remove('on'); };
      pad.querySelector('#signClear').onclick = function () { ctx.clearRect(0, 0, cv.width, cv.height); };
      pad.querySelector('#signDone').onclick = function () {
        var out = S.edit.rendered || S.edit.base;
        var c2 = document.createElement('canvas');
        c2.width = out.width; c2.height = out.height;
        var cx = c2.getContext('2d');
        cx.drawImage(out, 0, 0);
        var w = Math.round(c2.width * 0.34);
        var h = Math.round(w * cv.height / cv.width);
        cx.drawImage(cv, Math.round((c2.width - w) / 2), Math.round(c2.height - h - c2.height * 0.08), w, h);
        S.edit.base = c2; S.edit.rot = 0;
        pad.classList.remove('on');
        renderEdit();
        toast('الإمضاء اتحط');
      };
    }
    var cv2 = pad.querySelector('#signCanvas');
    var r = cv2.getBoundingClientRect();
    cv2.width = Math.max(300, Math.round(r.width || window.innerWidth - 32));
    cv2.height = Math.max(200, Math.round((r.height || 380)));
    cv2.getContext('2d').clearRect(0, 0, cv2.width, cv2.height);
    pad.classList.add('on');
  }

  /* ================= بدء التشغيل ================= */
  function init() {
    bind();
    renderHome();
    if (location.protocol === 'http:' || location.protocol === 'https:') {
      if ('serviceWorker' in navigator && !Bridge) {
        navigator.serviceWorker.register('sw.js').catch(function () {});
      }
    }
  }

  document.addEventListener('DOMContentLoaded', init);
  window.__scanner = { S: S, openDoc: openDoc, autoCrop: autoCrop, openEdit: openEdit, runOCR: runOCR };
})();
