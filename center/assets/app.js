/* مركز التطبيقات — الباسورد + بناء البطاقات */

(function () {
  "use strict";

  var cfg = window.SITE_CONFIG || {};
  var apps = Array.isArray(window.APPS) ? window.APPS : [];
  var other = Array.isArray(window.OTHER_WORK) ? window.OTHER_WORK : [];

  /* نفس الملف اللي الصفحة العامة بتستخدمه — مصدر واحد للحجم والتاريخ */
  var FMT = window.AppCenterFormat;
  if (!FMT || !FMT.formatSize || !FMT.formatDate) {
    throw new Error("assets/format.js لازم يتحمّل قبل assets/app.js");
  }

  var UNLOCK_KEY = "appcenter.unlocked";

  /* التخزين ممكن يكون مبلوك في المتصفح — بنتعامل معاه بحذر ومفيش حاجة بتعتمد عليه */
  var memStore = {};
  function storeGet(key) {
    try { return window.sessionStorage.getItem(key); } catch (e) { return memStore[key] || null; }
  }
  function storeSet(key, value) {
    try { window.sessionStorage.setItem(key, value); } catch (e) { memStore[key] = value; }
  }

  /* ---------- SHA-256 بالجافاسكريبت (يشتغل من غير أي مكتبة) ---------- */

  var K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function rotr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function sha256(bytes) {
    var l = bytes.length;
    var total = Math.ceil((l + 9) / 64) * 64;
    var buf = new Uint8Array(total);
    buf.set(bytes);
    buf[l] = 0x80;
    var dv = new DataView(buf.buffer);
    dv.setUint32(total - 8, Math.floor(l / 0x20000000));
    dv.setUint32(total - 4, (l << 3) >>> 0);

    var H = new Uint32Array([
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a, 0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ]);
    var w = new Uint32Array(64);

    for (var off = 0; off < total; off += 64) {
      var i;
      for (i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4);
      for (i = 16; i < 64; i++) {
        var s0 = rotr(w[i - 15], 7) ^ rotr(w[i - 15], 18) ^ (w[i - 15] >>> 3);
        var s1 = rotr(w[i - 2], 17) ^ rotr(w[i - 2], 19) ^ (w[i - 2] >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) >>> 0;
      }
      var a = H[0], b = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (i = 0; i < 64; i++) {
        var S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[i] + w[i]) >>> 0;
        var S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
        var maj = (a & b) ^ (a & c) ^ (b & c);
        var t2 = (S0 + maj) >>> 0;
        h = g; g = f; f = e; e = (d + t1) >>> 0;
        d = c; c = b; b = a; a = (t1 + t2) >>> 0;
      }
      H[0] = (H[0] + a) >>> 0; H[1] = (H[1] + b) >>> 0;
      H[2] = (H[2] + c) >>> 0; H[3] = (H[3] + d) >>> 0;
      H[4] = (H[4] + e) >>> 0; H[5] = (H[5] + f) >>> 0;
      H[6] = (H[6] + g) >>> 0; H[7] = (H[7] + h) >>> 0;
    }

    var out = new Uint8Array(32);
    var odv = new DataView(out.buffer);
    for (var j = 0; j < 8; j++) odv.setUint32(j * 4, H[j]);
    return out;
  }

  function utf8(str) {
    if (typeof TextEncoder !== "undefined") return new TextEncoder().encode(str);
    var esc = unescape(encodeURIComponent(str));
    var arr = new Uint8Array(esc.length);
    for (var i = 0; i < esc.length; i++) arr[i] = esc.charCodeAt(i);
    return arr;
  }

  function hex(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += ("0" + bytes[i].toString(16)).slice(-2);
    return s;
  }

  function concat(a, b) {
    var out = new Uint8Array(a.length + b.length);
    out.set(a, 0);
    out.set(b, a.length);
    return out;
  }

  /* نفس الخوارزمية اللي في tools/set-password.mjs */
  function derive(password, saltHex, iterations) {
    var salt = new Uint8Array(saltHex.match(/.{2}/g).map(function (h) { return parseInt(h, 16); }));
    var h = sha256(concat(utf8(password), salt));
    for (var i = 1; i < iterations; i++) h = sha256(concat(h, salt));
    return hex(h);
  }

  /* ---------- الباسورد ---------- */

  var gate = document.getElementById("gate");
  var site = document.getElementById("site");
  var form = document.getElementById("gate-form");
  var input = document.getElementById("gate-password");
  var submit = document.getElementById("gate-submit");
  var errorEl = document.getElementById("gate-error");
  var pw = cfg.password || {};
  var iterations = pw.iterations || 120000;
  var configured = !!(pw.salt && pw.hash);

  function showLoadError(msg) {
    var box = document.getElementById("load-error");
    if (!box) return;
    box.hidden = false;
    box.textContent = "";
    box.appendChild(document.createTextNode(msg + " "));
    var b = document.createElement("button");
    b.type = "button";
    b.className = "btn btn-ghost";
    b.textContent = "جرّب تحديث الصفحة";
    b.addEventListener("click", function () { location.reload(); });
    box.appendChild(b);
  }

  function openSite() {
    gate.hidden = true;
    gate.style.display = "none";
    site.hidden = false;
    document.body.classList.add("is-unlocked");
    try {
      render();
    } catch (err) {
      showLoadError("حصلت مشكلة وإحنا بنعرض التطبيقات.");
      return;
    }
    if (!apps.length) {
      var missing = (window.__fail || []).join(" ");
      showLoadError(missing.indexOf("apps") >= 0
        ? "بيانات التطبيقات مبيتحمّلش."
        : "مفيش تطبيقات بتظهر على النسخة دي.");
    }
    /* أدوات الإدارة بتتبني بعد ما الصفحة تفتح بالباسورد — من غير توكن */
    try { bootAdmin(); } catch (errAdmin) { /* الصفحة ما تتأثرش لو حصلت أي مشكلة هنا */ }
  }

  function alreadyUnlocked() {
    return storeGet(UNLOCK_KEY) === "1";
  }

  /* إظهار/إخفاء الباسورد — عشان يتأكد من اللي كتبه */
  var reveal = document.getElementById("gate-reveal");
  if (reveal) {
    reveal.addEventListener("click", function () {
      var showing = input.type === "text";
      input.type = showing ? "password" : "text";
      reveal.textContent = showing ? "إظهار" : "إخفاء";
      reveal.setAttribute("aria-label", showing ? "إظهار الباسورد" : "إخفاء الباسورد");
      reveal.setAttribute("aria-pressed", showing ? "false" : "true");
      try { input.focus({ preventScroll: true }); } catch (err) { input.focus(); }
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!configured) return;
    var value = input.value.replace(/^\s+|\s+$/g, "");
    if (!value) { input.focus(); return; }
    errorEl.textContent = "";
    submit.disabled = true;
    submit.textContent = "بيفتح…";
    setTimeout(function () {
      var ok = false;
      try {
        ok = derive(value, pw.salt, iterations) === pw.hash;
      } catch (err) {
        ok = false;
      }
      submit.disabled = false;
      submit.textContent = "دخول";
      if (ok) {
        storeSet(UNLOCK_KEY, "1");
        input.value = "";
        openSite();
      } else {
        errorEl.textContent = "الباسورد غلط.";
        input.value = "";
        input.focus();
      }
    }, 30);
  });

  /* ---------- البناء ---------- */

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined && text !== null) node.textContent = text;
    return node;
  }


  /* أرقام عربية: 14.184 -> ١٤٫١٨٤ (الفاصلة العشرية العربية ٫) */
  function arabicNum(v) {
    var s = String(v == null ? "" : v);
    var map = { "0": "٠", "1": "١", "2": "٢", "3": "٣", "4": "٤", "5": "٥", "6": "٦", "7": "٧", "8": "٨", "9": "٩" };
    var out = "";
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch === "." || ch === ",") out += "٫";
      else out += (map[ch] || ch);
    }
    return out;
  }

  /* «٧ ميجا» أو «٦٩٧٫٧ كيلو» — من المنسّق المشترك عشان الرقم ما يختلفش بين الكارت والصفحة */
  function sizeLabel(bytes) {
    var f = window.AppCenterFormat;
    if (!bytes || !f) return "";
    var txt = f.formatFileSize(bytes);
    return txt ? "الحجم " + txt : "";
  }

  function iconDownload() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    var p1 = document.createElementNS(ns, "path");
    p1.setAttribute("d", "M12 3.5v11");
    var p2 = document.createElementNS(ns, "path");
    p2.setAttribute("d", "M7.5 10.5 12 15l4.5-4.5");
    var p3 = document.createElementNS(ns, "path");
    p3.setAttribute("d", "M4.5 18.5h15");
    svg.appendChild(p1); svg.appendChild(p2); svg.appendChild(p3);
    return svg;
  }

  function iconExternal() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    var p1 = document.createElementNS(ns, "path");
    p1.setAttribute("d", "M13.5 5.5h5v5");
    var p2 = document.createElementNS(ns, "path");
    p2.setAttribute("d", "M18.5 5.5 11 13");
    var p3 = document.createElementNS(ns, "path");
    p3.setAttribute("d", "M18.5 14.5v4a1 1 0 0 1-1 1h-12a1 1 0 0 1-1-1v-12a1 1 0 0 1 1-1h4");
    svg.appendChild(p1); svg.appendChild(p2); svg.appendChild(p3);
    return svg;
  }

  /* ---------- التطبيقات المخفية: محلي على المتصفح بس، مفيش أي حذف من السيرفر ---------- */
  var HIDDEN_KEY = "sirat-hidden-apps";

  function hiddenIds() {
    try {
      var v = JSON.parse(localStorage.getItem(HIDDEN_KEY) || "[]");
      return Array.isArray(v) ? v : [];
    } catch (e) { return []; }
  }

  function setHiddenIds(list) {
    try { localStorage.setItem(HIDDEN_KEY, JSON.stringify(list)); } catch (e) {}
  }

  /* مفتاح التطبيق: مجلد ملفاته لو موجود، وإلا اسمه — ثابت مهما اتغير رقم الإصدار */
  function appKey(item) { return item.filesDir || item.name || ""; }

  function closeAllMenus() {
    var open = document.querySelectorAll(".card-menu:not([hidden])");
    for (var i = 0; i < open.length; i++) open[i].hidden = true;
    var btns = document.querySelectorAll('.card-menu-btn[aria-expanded="true"]');
    for (var j = 0; j < btns.length; j++) btns[j].setAttribute("aria-expanded", "false");
  }
  document.addEventListener("click", closeAllMenus);

  /* الكارت البسيط (طلب محمود 20 ديسمبر): أيقونة + اسم التطبيق + زرارين بس —
     فتح في الويب وتحميل. مفيش وصف ولا شرائح إصدار ولا أزرار زيادة. */
  function buildCard(item, opts) {
    var hero = !!(opts && opts.hero);
    var card = el("article", "card card-simple");

    var top = el("div", "card-top");
    var mark = el("div", "card-mark");
    if (item.icon) {
      mark.classList.add("has-icon");
      var markImg = document.createElement("img");
      markImg.src = item.icon;
      markImg.alt = "";
      markImg.width = 46;
      markImg.height = 46;
      markImg.loading = "lazy";
      markImg.decoding = "async";
      mark.appendChild(markImg);
    } else {
      mark.textContent = (item.mark || item.name || "?").trim().charAt(0);
    }
    var heading = el("div", "card-heading");
    heading.appendChild(el("h3", "card-name", item.name || ""));
    if (item.version) {
      var verEl = el("p", "card-version", arabicNum(item.version));
      verEl.setAttribute("aria-label", "الإصدار " + item.version);
      heading.appendChild(verEl);
    }
    /* كود البناء (طلب محمود ٢٢ ديسمبر): بيظهر على أي تطبيق في بياناته versionCode */
    if (item.versionCode) {
      var codeEl = el("p", "card-meta", "كود " + arabicNum(item.versionCode));
      codeEl.setAttribute("aria-label", "كود " + item.versionCode);
      heading.appendChild(codeEl);
    }
    /* تاريخ آخر تحديث: على الكارت الكبير بس (أول تطبيق)، من item.updated */
    if (hero && item.updated) {
      var updText = FMT.formatDate(item.updated);
      if (updText) {
        var updEl = el("p", "card-meta", "تحديث " + updText);
        updEl.setAttribute("aria-label", "تحديث " + item.updated);
        heading.appendChild(updEl);
      }
    }
    /* الحجم ظاهر على كل كارت (طلب محمود ٢١ ديسمبر) */
    var sizeText = sizeLabel(item.sizeBytes);
    if (sizeText) {
      var sizeEl = el("p", "card-size", sizeText);
      sizeEl.setAttribute("aria-label", "الحجم " + item.sizeBytes + " بايت");
      heading.appendChild(sizeEl);
    }
    top.appendChild(mark);
    top.appendChild(heading);
    card.appendChild(top);

    var actions = el("div", "card-actions");
    var webTarget = item.openWebUrl || item.webUrl || "";
    if (/\.apk(\?|$)/i.test(webTarget)) webTarget = "";
    var openHref = webTarget || item.openUrl || "";
    /* تحميل للموبايل (APK) */
    if (item.downloadUrl) {
      var dl = el("a", "btn btn-primary");
      dl.href = item.downloadUrl;
      dl.setAttribute("rel", "noopener");
      dl.appendChild(iconDownload());
      dl.appendChild(document.createTextNode("تحميل للموبايل"));
      actions.appendChild(dl);
    } else if (item.soon) {
      /* تطبيق لسه مفيش له APK: زرار «قريباً» معطّل بدل رابط مكسور (طلب محمود ٢٨ ديسمبر) */
      var soon = el("span", "btn btn-primary is-soon");
      soon.setAttribute("aria-disabled", "true");
      soon.appendChild(iconDownload());
      soon.appendChild(document.createTextNode("قريباً"));
      actions.appendChild(soon);
    }
    /* ويب */
    if (openHref) {
      var op = el("a", "btn btn-ghost");
      op.href = openHref;
      op.target = "_blank";
      op.setAttribute("rel", "noopener");
      op.appendChild(iconExternal());
      op.appendChild(document.createTextNode("ويب"));
      actions.appendChild(op);
    }
    card.appendChild(actions);
    if (admin.on) adminDecorateCard(card, item);

    return card;
  }

  /* كارت «ملفات التطبيقات» — نفس شكل كارت التطبيق: أيقونة + اسم + زرار واحد */
  function buildFilesCard(entry) {
    var card = el("article", "card card-simple card-files");
    var top = el("div", "card-top");
    var mark = el("div", "card-mark");
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("width", "24");
    svg.setAttribute("height", "24");
    svg.setAttribute("fill", "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.8");
    svg.setAttribute("stroke-linecap", "round");
    svg.setAttribute("stroke-linejoin", "round");
    svg.setAttribute("aria-hidden", "true");
    var p1 = document.createElementNS(ns, "path");
    p1.setAttribute("d", "M3.5 7.5a2 2 0 0 1 2-2h3.4l2 2.4h7.6a2 2 0 0 1 2 2v7.6a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2Z");
    svg.appendChild(p1);
    mark.appendChild(svg);
    var heading = el("div", "card-heading");
    heading.appendChild(el("h3", "card-name", entry.name || "ملفات التطبيقات"));
    top.appendChild(mark);
    top.appendChild(heading);
    card.appendChild(top);

    var actions = el("div", "card-actions");
    var go = el("a", "btn btn-primary");
    go.href = entry.href || "../files/";
    go.id = "files-link";
    go.appendChild(iconExternal());
    go.appendChild(document.createTextNode("تحميل"));
    actions.appendChild(go);
    card.appendChild(actions);
    return card;
  }

  function fillHiddenList(listEl) {
    listEl.innerHTML = "";
    var hidden = hiddenIds();
    var found = apps.filter(function (a) { return hidden.indexOf(appKey(a)) >= 0; });
    if (!found.length) { listEl.hidden = true; return; }
    found.forEach(function (a) {
      var li = el("li", "hidden-item");
      li.appendChild(el("span", "hidden-name", a.name || appKey(a)));
      var back = el("button", "btn btn-ghost hidden-back", "رجّع");
      back.type = "button";
      back.addEventListener("click", function () {
        var list = hiddenIds();
        var i = list.indexOf(appKey(a));
        if (i >= 0) list.splice(i, 1);
        setHiddenIds(list);
        renderGrids();
      });
      li.appendChild(back);
      listEl.appendChild(li);
    });
  }

  function ensureHiddenBar() {
    var bar = document.getElementById("hidden-bar");
    if (bar) return bar;
    var grid = document.getElementById("apps-grid");
    bar = el("div", "hidden-bar");
    bar.id = "hidden-bar";
    bar.hidden = true;
    var btn = el("button", "btn btn-ghost hidden-btn", "المخفي");
    btn.type = "button";
    btn.id = "hidden-toggle";
    btn.setAttribute("aria-expanded", "false");
    var list = el("ul", "hidden-list");
    list.id = "hidden-list";
    list.hidden = true;
    bar.appendChild(btn);
    bar.appendChild(list);
    grid.parentNode.insertBefore(bar, grid.nextSibling);
    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var open = list.hidden;
      list.hidden = !open;
      btn.setAttribute("aria-expanded", open ? "true" : "false");
      if (open) fillHiddenList(list);
    });
    return bar;
  }

  function renderHiddenBar() {
    var bar = ensureHiddenBar();
    var hidden = hiddenIds();
    var list = document.getElementById("hidden-list");
    bar.hidden = hidden.length === 0;
    if (bar.hidden) {
      list.hidden = true;
      document.getElementById("hidden-toggle").setAttribute("aria-expanded", "false");
    } else if (!list.hidden) {
      fillHiddenList(list);
    }
  }

  /* تطبيق مخفي من المركز لكل الزوار (hidden في data/apps.js)،
     أو مخفي على المتصفح ده بس (القايمة المحلية القديمة) */
  function isVisible(item) {
    if (item && item.hidden) return false;
    return hiddenIds().indexOf(appKey(item)) < 0;
  }

  function renderGrids() {
    var grid = document.getElementById("apps-grid");
    grid.innerHTML = "";
    var shown = 0;
    if (admin.on) {
      /* في وضع الإدارة بنعرض كل حاجة، حتى المخفي، عشان تقدر ترجّعه من نفس الكارت */
      var heroUsed = false;
      admin.list.forEach(function (item) {
        var hero = !heroUsed && !item.hidden;
        if (hero) heroUsed = true;
        grid.appendChild(buildCard(item, { hero: hero }));
        if (!item.hidden) shown++;
      });
    } else {
      apps.forEach(function (item) {
        if (!isVisible(item)) return;
        grid.appendChild(buildCard(item, { hero: shown === 0 }));
        shown++;
      });
    }
    var otherGrid = document.getElementById("other-grid");
    otherGrid.innerHTML = "";
    other.forEach(function (item) {
      if (!isVisible(item)) return;
      otherGrid.appendChild(buildCard(item));
    });
    updateAppsCount(shown);
  }

  /* العدّاد بيعدّ الظاهر بس: لو فيه تطبيق ممسوح بيقل واحد */
  function arabicNumber(n) {
    var s = String(n);
    if (FMT.arabicDigits) return FMT.arabicDigits(s);
    return s.replace(/\d/g, function (d) { return "٠١٢٣٤٥٦٧٨٩".charAt(+d); });
  }

  function updateAppsCount(shown) {
    var node = document.getElementById("apps-count");
    if (!node) return;
    if (shown <= 0) { node.textContent = ""; return; }
    var word;
    if (shown === 1) word = "تطبيق واحد";
    else if (shown === 2) word = "تطبيقان";
    else if (shown <= 10) word = arabicNumber(shown) + " تطبيقات";
    else word = arabicNumber(shown) + " تطبيقًا";
    node.textContent = word;
  }

  var rendered = false;

  function render() {
    if (rendered) return;
    rendered = true;

    document.getElementById("site-eyebrow").textContent = cfg.eyebrow || "";
    document.getElementById("site-title").textContent = cfg.title || "مركز التطبيقات";
    document.getElementById("site-sub").textContent = cfg.subtitle || "";
    document.getElementById("footer-note").textContent = cfg.footer || "";
    document.title = cfg.title || "مركز التطبيقات";

    renderGrids();

    var filesEntry = window.FILES_ENTRY || null;
    if (filesEntry) {
      document.getElementById("files-grid").appendChild(buildFilesCard(filesEntry));
      document.getElementById("files-count").textContent = arabicNumber(apps.filter(isVisible).length) + " تطبيق";
    } else {
      document.getElementById("files-section").hidden = true;
    }

    document.getElementById("other-count").textContent = other.length ? other.length + " عنصر" : "";
    if (!other.length) document.getElementById("other-empty").hidden = false;
  }

  /* زرار «فتح»: لو التطبيق مش متسطّب، الـ intent مش بيفتح حاجة.
     بعد ١٫٨ ثانية لو الصفحة لسه ظاهرة (يعني التطبيق ما فتحش) بنروح لتحميل نفس التطبيق،
     فالزرار ما بيفشلش في صمت ومش بيودّيهم لصفحة ميتة. */
  var openFallbackTimer = null;
  function clearOpenTimer() {
    if (openFallbackTimer) { clearTimeout(openFallbackTimer); openFallbackTimer = null; }
  }
  document.addEventListener("click", function (e) {
    var node = e.target;
    while (node && node !== document && !(node.getAttribute && node.getAttribute("data-fallback"))) node = node.parentNode;
    if (!node || node === document || !node.getAttribute || !node.getAttribute("data-fallback")) return;
    var fallback = node.getAttribute("data-fallback");
    clearOpenTimer();
    openFallbackTimer = setTimeout(function () {
      openFallbackTimer = null;
      if (document.visibilityState === "visible") window.location.href = fallback;
    }, 1800);
  }, true);
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState !== "visible") clearOpenTimer();
  });
  window.addEventListener("pagehide", clearOpenTimer);

  /* ==================== وضع الإدارة ====================
     أدوات الإدارة على الكارت نفسه: سويتش إخفاء/إظهار، وقايمة خيارات فيها حذف.
     بتظهر على طول بعد ما الصفحة تتفتح بالباسورد — من غير توكن ومن غير زرار قفل.
     التوكن مطلوب وقت الحفظ بس: أول ضغطة على «حفظ على المركز» بتطلبه، وبيتخزن
     في المتصفح ده (localStorage) عشان ما يتطلبش تاني. */

  var ADMIN_REPO = {
    owner: "mahmoudnagy486",
    repo: "mahmoudnagy486.github.io",
    path: "center/data/apps.js",
    branch: "main"
  };
  /* نفس المفتاح اللي center/admin.html بيستخدمه، فالتوكن الواحد بيشتغل في المكانين */
  var ADMIN_TOKEN_KEY = "center-admin-token";
  var ADMIN_API = "https://api.github.com";

  var admin = {
    on: false,
    token: "",
    sha: "",
    list: [],
    archive: [],
    /* نسخة وقت آخر قراءة أو حفظ — بنقارن بيها عشان نعرف إيه اللي اتغير في المتصفح */
    base: [],
    baseArchive: [],
    dirty: false,
    busy: false,
    ui: false
  };

  function cloneList(list) {
    return JSON.parse(JSON.stringify(Array.isArray(list) ? list : []));
  }

  function indexByKey(list) {
    var map = {};
    for (var i = 0; i < list.length; i++) map[appKey(list[i])] = list[i];
    return map;
  }

  /* ملخّص اللي اتغير في المتصفح — بيتحط في رسالة الكوميت */
  function adminChangeSummary(base, cur) {
    var baseMap = indexByKey(base);
    var curMap = indexByKey(cur);
    var out = [];
    cur.forEach(function (item) {
      var key = appKey(item);
      var before = baseMap[key];
      if (!before) { out.push("استرجاع «" + (item.name || key) + "»"); return; }
      if (!!before.hidden !== !!item.hidden) {
        out.push((item.hidden ? "إخفاء " : "إظهار ") + "«" + (item.name || key) + "»");
      }
    });
    base.forEach(function (item) {
      var key = appKey(item);
      if (!curMap[key]) out.push("حذف «" + (item.name || key) + "» من العرض");
    });
    return out;
  }

  function tokenGet() { try { return localStorage.getItem(ADMIN_TOKEN_KEY) || ""; } catch (e) { return ""; } }
  function tokenSet(v) { try { localStorage.setItem(ADMIN_TOKEN_KEY, v); } catch (e) {} }
  function tokenDrop() { try { localStorage.removeItem(ADMIN_TOKEN_KEY); } catch (e) {} }

  function adminApi(path, opts) {
    opts = opts || {};
    var headers = {
      "Accept": "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28"
    };
    /* القراءة بتحصل من غير توكن لو مفيش توكن محفوظ — الملف عام أصلاً */
    if (admin.token) headers["Authorization"] = "Bearer " + admin.token;
    if (opts.body) headers["Content-Type"] = "application/json";
    return fetch(ADMIN_API + path, {
      method: opts.method || "GET",
      headers: headers,
      body: opts.body || undefined,
      cache: "no-store",
      credentials: "omit"
    }).then(function (res) {
      return res.text().then(function (txt) {
        var data = {};
        try { data = txt ? JSON.parse(txt) : {}; } catch (e) { data = {}; }
        if (!res.ok) {
          var err = new Error((data && data.message) || ("HTTP " + res.status));
          err.status = res.status;
          throw err;
        }
        return data;
      });
    });
  }

  function b64encode(str) {
    var bytes = new TextEncoder().encode(str);
    var bin = "";
    for (var i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
  }

  function b64decode(b64) {
    var bin = atob(String(b64).replace(/\s/g, ""));
    var bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder("utf-8").decode(bytes);
  }

  /* ---------- قراءة ملف البيانات وكتابته ----------
     قارئ صغير لمصفوفة JavaScript مكتوبة بإيد (مفاتيح من غير علامات تنصيص،
     تعليقات، فواصل زيادة) من غير eval، عشان يشتغل تحت أي Content-Security-Policy
     وما يعتمدش على تحويل نصي ممكن ياكل حقل. لو الملف فيه حاجة مش مفهومة بيرمي
     خطأ واضح بدل ما يحفظ نسخة ناقصة. */

  function parseLiteralAt(src, start) {
    var i = start;
    var n = src.length;

    function fail(msg) {
      var line = src.slice(0, i).split("\n").length;
      throw new Error(msg + " (سطر " + line + ")");
    }
    function skip() {
      for (;;) {
        while (i < n && /\s/.test(src.charAt(i))) i++;
        if (src.charAt(i) === "/" && src.charAt(i + 1) === "/") {
          while (i < n && src.charAt(i) !== "\n") i++;
          continue;
        }
        if (src.charAt(i) === "/" && src.charAt(i + 1) === "*") {
          var end = src.indexOf("*/", i + 2);
          if (end < 0) fail("تعليق مش مقفول");
          i = end + 2;
          continue;
        }
        break;
      }
    }
    function str() {
      var q = src.charAt(i);
      i++;
      var out = "";
      while (i < n) {
        var c = src.charAt(i);
        if (c === q) { i++; return out; }
        if (c === "\\") {
          var nx = src.charAt(i + 1);
          i += 2;
          if (nx === "n") out += "\n";
          else if (nx === "t") out += "\t";
          else if (nx === "r") out += "\r";
          else if (nx === "b") out += "\b";
          else if (nx === "f") out += "\f";
          else if (nx === "u") { out += String.fromCharCode(parseInt(src.substr(i, 4), 16)); i += 4; }
          else if (nx === "x") { out += String.fromCharCode(parseInt(src.substr(i, 2), 16)); i += 2; }
          else out += nx;
          continue;
        }
        out += c;
        i++;
      }
      fail("نص مش مقفول");
    }
    function key() {
      skip();
      var c = src.charAt(i);
      if (c === '"' || c === "'") return str();
      var m = /^[A-Za-z_$][A-Za-z0-9_$]*/.exec(src.slice(i));
      if (!m) fail("اسم حقل مش مفهوم");
      i += m[0].length;
      return m[0];
    }
    function value() {
      skip();
      var c = src.charAt(i);
      if (c === "{") return object();
      if (c === "[") return array();
      if (c === '"' || c === "'") return str();
      var m = /^-?\d+(\.\d+)?([eE][+-]?\d+)?/.exec(src.slice(i));
      if (m) { i += m[0].length; return Number(m[0]); }
      if (src.substr(i, 4) === "true") { i += 4; return true; }
      if (src.substr(i, 5) === "false") { i += 5; return false; }
      if (src.substr(i, 4) === "null") { i += 4; return null; }
      fail("حاجة مش مفهومة في الملف");
    }
    function object() {
      var obj = {};
      i++;
      for (;;) {
        skip();
        if (src.charAt(i) === "}") { i++; return obj; }
        if (i >= n) fail("قوس مش مقفول");
        var k = key();
        skip();
        if (src.charAt(i) !== ":") fail("ناقص نقطتين بعد " + k);
        i++;
        obj[k] = value();
        skip();
        if (src.charAt(i) === ",") { i++; continue; }
        if (src.charAt(i) === "}") { i++; return obj; }
        fail("ناقص فاصلة");
      }
    }
    function array() {
      var arr = [];
      i++;
      for (;;) {
        skip();
        if (src.charAt(i) === "]") { i++; return arr; }
        if (i >= n) fail("قوس مش مقفول");
        arr.push(value());
        skip();
        if (src.charAt(i) === ",") { i++; continue; }
        if (src.charAt(i) === "]") { i++; return arr; }
        fail("ناقص فاصلة");
      }
    }

    var val = value();
    return { value: val, end: i };
  }

  var APPS_HEAD_RE = /window\.APPS\s*=\s*/;
  var ARCHIVE_HEAD_RE = /window\.APPS_ARCHIVE\s*=\s*/;

  function skipToSemicolon(text, at) {
    var k = at;
    while (k < text.length && /\s/.test(text.charAt(k))) k++;
    if (text.charAt(k) === ";") k++;
    return k;
  }

  function parseAppsFile(text) {
    var m = APPS_HEAD_RE.exec(text);
    if (!m) throw new Error("مش لاقي window.APPS في الملف");
    var parsed = parseLiteralAt(text, m.index + m[0].length);
    var appsEnd = skipToSemicolon(text, parsed.end);

    var rest = text.slice(appsEnd);
    var archive = [];
    var am = ARCHIVE_HEAD_RE.exec(rest);
    if (am) {
      var ap = parseLiteralAt(rest, am.index + am[0].length);
      archive = ap.value;
      var aEnd = skipToSemicolon(rest, ap.end);
      /* بنشيل بلوك الأرشيف ومعاه التعليق اللي فوقه، عشان ما يتكررش عند الحفظ */
      var cut = am.index;
      var before = rest.slice(0, am.index);
      var from = am.index;
      for (;;) {
        var idx = before.lastIndexOf("/*", from - 1);
        if (idx < 0) break;
        var close = before.indexOf("*/", idx);
        if (close > idx && /^\s*$/.test(before.slice(close + 2))) { cut = idx; break; }
        from = idx;
      }
      rest = rest.slice(0, cut).replace(/\s+$/, "\n\n") + rest.slice(aEnd).replace(/^\s*/, "");
    }

    return {
      prefix: text.slice(0, m.index) + "window.APPS = ",
      suffix: rest,
      apps: parsed.value,
      archive: archive
    };
  }

  function buildAppsFile(state) {
    var out = state.prefix + JSON.stringify(state.list, null, 2) + ";\n";
    if (state.archive.length) {
      out += "\n/* تطبيقات محذوفة من العرض: بترجع من صفحة الإدارة، وملفاتها باقية زي ما هي */\n" +
        "window.APPS_ARCHIVE = " + JSON.stringify(state.archive, null, 2) + ";\n";
    }
    return out + state.suffix;
  }

  function adminFileUrl() {
    return "/repos/" + ADMIN_REPO.owner + "/" + ADMIN_REPO.repo + "/contents/" + ADMIN_REPO.path +
      "?ref=" + encodeURIComponent(ADMIN_REPO.branch);
  }

  /* ---------- قراءة ملف المركز من جيت هوب ---------- */

  function adminFetchFile() {
    return adminApi(adminFileUrl()).then(function (data) {
      var parsed = parseAppsFile(b64decode(data.content));
      return {
        sha: data.sha,
        prefix: parsed.prefix,
        suffix: parsed.suffix,
        list: parsed.apps,
        archive: parsed.archive
      };
    });
  }

  /* قراءة الملف: بالتوكن لو موجود، ولو التوكن مرفوض بنقرا من غير توكن */
  function adminReadFile() {
    return adminFetchFile().catch(function (err) {
      var st = err && err.status;
      if ((st === 401 || st === 403) && admin.token) {
        tokenDrop();
        admin.token = "";
        return adminFetchFile();
      }
      throw err;
    });
  }

  /* بنطبّق اللي اتعمل في المتصفح على أحدث نسخة من الملف على جيت هوب،
     عشان أي حد تاني بيشتغل على نفس الملف ما يتلغي شغله. */
  function adminApplyLocal(fresh, freshArchive, base, cur, curArchive) {
    var baseMap = indexByKey(base);
    var curMap = indexByKey(cur);
    var list = [];
    var archive = [];
    var removed = [];
    var restored = [];
    var i, j, k;

    /* 1. اللي اتحذف في المتصفح بيتشال من القايمة ويروح الأرشيف */
    for (i = 0; i < fresh.length; i++) {
      k = appKey(fresh[i]);
      if (baseMap[k] && !curMap[k]) {
        var gone = cloneList([fresh[i]])[0];
        delete gone.hidden;
        gone.archivedAt = new Date().toISOString().slice(0, 10);
        gone.archivedIndex = i;
        removed.push(gone);
      } else {
        list.push(fresh[i]);
      }
    }

    /* 2. سويتش الإخفاء/الإظهار */
    for (i = 0; i < list.length; i++) {
      var now = curMap[appKey(list[i])];
      if (!now) continue;
      if (now.hidden) list[i].hidden = true;
      else delete list[i].hidden;
    }

    /* 3. اللي كان في «محذوف من العرض» ورجع */
    var listKeys = indexByKey(list);
    for (i = 0; i < cur.length; i++) {
      k = appKey(cur[i]);
      if (listKeys[k]) continue;
      var back = cloneList([cur[i]])[0];
      delete back.archivedAt;
      delete back.archivedIndex;
      /* مكانه: بعد أقرب عنصر قبله في ترتيب المتصفح */
      var at = 0;
      for (j = i - 1; j >= 0; j--) {
        var prevKey = appKey(cur[j]);
        var found = -1;
        for (var q = 0; q < list.length; q++) {
          if (appKey(list[q]) === prevKey) { found = q; break; }
        }
        if (found >= 0) { at = found + 1; break; }
      }
      list.splice(at, 0, back);
      listKeys[k] = back;
      restored.push(k);
    }

    /* 4. الأرشيف: نسخة جيت هوب من غير اللي رجع، وفوقها اللي اتحذف دلوقتي */
    for (i = 0; i < freshArchive.length; i++) {
      k = appKey(freshArchive[i]);
      if (restored.indexOf(k) >= 0) continue;
      archive.push(freshArchive[i]);
    }
    for (i = removed.length - 1; i >= 0; i--) archive.unshift(removed[i]);

    return { list: list, archive: archive };
  }

  /* ---------- واجهة الإدارة (بتتبني مرة واحدة) ---------- */

  function iconDots() {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", "currentColor");
    svg.setAttribute("aria-hidden", "true");
    var ys = [6, 12, 18];
    for (var i = 0; i < ys.length; i++) {
      var c = document.createElementNS(ns, "circle");
      c.setAttribute("cx", "12");
      c.setAttribute("cy", String(ys[i]));
      c.setAttribute("r", "1.7");
      svg.appendChild(c);
    }
    return svg;
  }

  function adminBuildDialog() {
    var dlg = el("div", "admin-dialog");
    dlg.id = "admin-dialog";
    dlg.hidden = true;

    var card = el("div", "admin-dialog-card");
    card.setAttribute("role", "dialog");
    card.setAttribute("aria-modal", "true");
    card.setAttribute("aria-labelledby", "admin-dialog-title");

    var title = el("h2", "admin-dialog-title", "توكن الحفظ");
    title.id = "admin-dialog-title";
    card.appendChild(title);
    card.appendChild(el("p", "admin-dialog-note",
      "عشان تحفظ على المركز محتاج توكن جيت هوب (صلاحية Contents قراءة وكتابة). بيتخزن في المتصفح ده لوحده، ومش بيتبعت لأي مكان غير api.github.com — وبيتطلب تاني بس لو مسحته."));

    var input = document.createElement("input");
    input.className = "admin-dialog-input";
    input.id = "admin-token-input";
    input.type = "password";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.dir = "ltr";
    input.placeholder = "github_pat_...";
    input.setAttribute("aria-label", "توكن جيت هوب");
    card.appendChild(input);

    var err = el("p", "admin-dialog-error", "");
    err.id = "admin-dialog-error";
    card.appendChild(err);

    var row = el("div", "admin-dialog-row");
    var go = el("button", "btn btn-primary", "حفظ");
    go.type = "button";
    go.id = "admin-token-go";
    var cancel = el("button", "btn btn-ghost", "إلغاء");
    cancel.type = "button";
    row.appendChild(go);
    row.appendChild(cancel);
    card.appendChild(row);

    dlg.appendChild(card);
    document.body.appendChild(dlg);

    function close() { dlg.hidden = true; }
    cancel.addEventListener("click", close);
    dlg.addEventListener("click", function (e) { if (e.target === dlg) close(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && !dlg.hidden) close();
    });
    go.addEventListener("click", function () { adminConnect(input.value.replace(/^\s+|\s+$/g, "")); });
    input.addEventListener("keydown", function (e) {
      if (e.key === "Enter") { e.preventDefault(); go.click(); }
    });
  }

  function adminBuildUI() {
    if (admin.ui) return;
    admin.ui = true;

    var header = document.querySelector(".site-header");

    /* شريط حالة الإدارة، تحت الهيدر */
    var strip = el("div", "admin-strip");
    strip.id = "admin-strip";
    strip.hidden = true;
    var inner = el("div", "wrap admin-strip-inner");
    inner.appendChild(el("span", "admin-strip-tag", "وضع الإدارة"));
    var note = el("span", "admin-strip-note", "");
    note.id = "admin-strip-note";
    inner.appendChild(note);
    var reload = el("button", "btn btn-ghost", "تحديث من جيت هوب");
    reload.type = "button";
    reload.id = "admin-reload";
    reload.addEventListener("click", function () { adminReload(); });
    inner.appendChild(reload);
    var signout = el("button", "btn btn-ghost", "خروج");
    signout.type = "button";
    signout.title = "بيمسح التوكن المحفوظ من المتصفح";
    signout.addEventListener("click", function () { adminSignOut(); });
    inner.appendChild(signout);
    strip.appendChild(inner);
    if (header && header.parentNode) header.parentNode.insertBefore(strip, header.nextSibling);

    /* بلوك «محذوف من العرض» تحت التطبيقات */
    var arch = el("section", "admin-archive");
    arch.id = "admin-archive";
    arch.hidden = true;
    var anchor = document.getElementById("hidden-bar") || document.getElementById("apps-grid");
    if (anchor && anchor.parentNode) anchor.parentNode.insertBefore(arch, anchor.nextSibling);

    /* شريط الحفظ تحت */
    var bar = el("div", "admin-savebar");
    bar.id = "admin-savebar";
    bar.hidden = true;
    var barNote = el("span", "admin-savebar-note", "");
    barNote.id = "admin-savebar-note";
    bar.appendChild(barNote);
    var revert = el("button", "btn btn-ghost", "تراجع");
    revert.type = "button";
    revert.addEventListener("click", function () { adminRevert(); });
    bar.appendChild(revert);
    var save = el("button", "btn btn-primary", "حفظ على المركز");
    save.type = "button";
    save.id = "admin-save";
    save.addEventListener("click", function () { adminSave(); });
    bar.appendChild(save);
    document.body.appendChild(bar);

    adminBuildDialog();
  }

  function adminSetStatus(msg) {
    var note = document.getElementById("admin-strip-note");
    if (note) note.textContent = msg || "";
  }

  function adminRenderBar() {
    var bar = document.getElementById("admin-savebar");
    if (!bar) return;
    var show = admin.on && admin.dirty;
    bar.hidden = !show;
    document.body.classList.toggle("has-admin-bar", !!show);
    var note = document.getElementById("admin-savebar-note");
    if (note) note.textContent = admin.busy ? "بيحفظ…" : "فيه تغييرات لسه متحفظتش";
    var save = document.getElementById("admin-save");
    if (save) save.disabled = !!admin.busy;
  }

  function adminRenderArchive() {
    var box = document.getElementById("admin-archive");
    if (!box) return;
    box.innerHTML = "";
    if (!admin.archive.length) { box.hidden = true; return; }
    box.hidden = false;
    box.appendChild(el("h3", "admin-archive-title", "محذوف من العرض (" + arabicNum(admin.archive.length) + ")"));
    var list = el("ul", "hidden-list admin-archive-list");
    admin.archive.forEach(function (item) {
      var li = el("li", "hidden-item");
      li.appendChild(el("span", "hidden-name", item.name || "(بلا اسم)"));
      var back = el("button", "btn btn-ghost hidden-back", "استرجاع");
      back.type = "button";
      back.addEventListener("click", function () { adminRestore(item); });
      li.appendChild(back);
      list.appendChild(li);
    });
    box.appendChild(list);
  }

  /* ---------- أدوات على الكارت نفسه ---------- */

  function adminDecorateCard(card, item) {
    if (item.hidden) card.classList.add("card-admin-off");

    var row = el("div", "card-admin");

    var wrap = el("label", "card-admin-switch");
    var input = document.createElement("input");
    input.type = "checkbox";
    input.checked = !item.hidden;
    input.setAttribute("role", "switch");
    input.setAttribute("aria-label", (item.hidden ? "إظهار " : "إخفاء ") + (item.name || ""));
    var track = el("span", "card-admin-track");
    var label = el("span", "card-admin-switch-label", item.hidden ? "مخفي" : "ظاهر");
    wrap.appendChild(input);
    wrap.appendChild(track);
    wrap.appendChild(label);
    input.addEventListener("change", function () { adminToggleHidden(item, !input.checked); });
    row.appendChild(wrap);

    var tools = el("div", "card-admin-tools");
    var btn = el("button", "card-menu-btn");
    btn.type = "button";
    btn.setAttribute("aria-haspopup", "true");
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", "خيارات " + (item.name || ""));
    btn.appendChild(iconDots());

    var menu = el("div", "card-menu");
    menu.hidden = true;

    var toggle = el("button", "card-menu-item", item.hidden ? "إظهار في المركز" : "إخفاء من المركز");
    toggle.type = "button";
    toggle.addEventListener("click", function () {
      closeAllMenus();
      adminToggleHidden(item, !item.hidden);
    });
    menu.appendChild(toggle);

    var del = el("button", "card-menu-item danger", "حذف من المركز");
    del.type = "button";
    del.addEventListener("click", function () {
      closeAllMenus();
      adminRemove(item);
    });
    menu.appendChild(del);

    if (item.downloadUrl || item.webUrl) menu.appendChild(document.createElement("hr"));

    if (item.downloadUrl) {
      var copy = el("button", "card-menu-item", "نسخ رابط التحميل");
      copy.type = "button";
      copy.addEventListener("click", function () { adminCopyLink(item, copy); });
      menu.appendChild(copy);
    }
    if (item.webUrl) {
      var open = el("button", "card-menu-item", "فتح نسخة الويب");
      open.type = "button";
      open.addEventListener("click", function () {
        closeAllMenus();
        window.open(item.webUrl, "_blank", "noopener");
      });
      menu.appendChild(open);
    }

    btn.addEventListener("click", function (e) {
      e.stopPropagation();
      var opening = menu.hidden;
      closeAllMenus();
      if (opening) {
        menu.hidden = false;
        btn.setAttribute("aria-expanded", "true");
      }
    });

    tools.appendChild(btn);
    tools.appendChild(menu);
    row.appendChild(tools);
    card.appendChild(row);
  }

  function adminMarkDirty() {
    admin.dirty = true;
    renderGrids();
    adminRenderArchive();
    adminRenderBar();
  }

  function adminToggleHidden(item, hidden) {
    if (hidden) item.hidden = true; else delete item.hidden;
    adminMarkDirty();
  }

  function adminRemove(item) {
    var ok = window.confirm("تحذف «" + (item.name || "") + "» من عرض المركز؟\nملفات الـ APK ونسخة الويب مش هتتمسح، وتقدر ترجّعه من «محذوف من العرض» تحت.");
    if (!ok) return;
    var i = admin.list.indexOf(item);
    if (i < 0) return;
    admin.list.splice(i, 1);
    var copy = {};
    for (var k in item) if (Object.prototype.hasOwnProperty.call(item, k)) copy[k] = item[k];
    delete copy.hidden;
    copy.archivedAt = new Date().toISOString().slice(0, 10);
    /* بنسجّل مكانه الأصلي عشان لما يترجع يرجع في نفس الترتيب */
    copy.archivedIndex = i;
    admin.archive.unshift(copy);
    adminMarkDirty();
  }

  function adminRestore(item) {
    var i = admin.archive.indexOf(item);
    if (i < 0) return;
    admin.archive.splice(i, 1);
    var copy = {};
    for (var k in item) if (Object.prototype.hasOwnProperty.call(item, k)) copy[k] = item[k];
    var at = typeof item.archivedIndex === "number" ? item.archivedIndex : admin.list.length;
    if (!(at >= 0)) at = admin.list.length;
    if (at > admin.list.length) at = admin.list.length;
    delete copy.archivedAt;
    delete copy.archivedIndex;
    admin.list.splice(at, 0, copy);
    adminMarkDirty();
  }

  function adminCopyLink(item, btn) {
    var url = item.downloadUrl || "";
    if (!url) { btn.textContent = "مفيش رابط تحميل"; return; }
    function done() {
      btn.textContent = "اتنسخ";
      setTimeout(function () { btn.textContent = "نسخ رابط التحميل"; }, 1200);
    }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(done, function () { window.prompt("انسخ الرابط:", url); });
    } else {
      window.prompt("انسخ الرابط:", url);
    }
  }

  /* ---------- الحفظ ---------- */

  function adminCommitMessage(summary) {
    var acts = (summary || []).slice(0, 5).join("، ");
    return "إدارة المركز: " + (acts || "تحديث ظهور التطبيقات");
  }

  function adminSave() {
    if (admin.busy || !admin.dirty) return;
    /* التوكن بيتطلب أول مرة بس — بعد كده محفوظ في المتصفح ده */
    if (!admin.token) { adminAskToken(); return; }
    adminDoSave();
  }

  function adminDoSave() {
    if (admin.busy || !admin.dirty) return;
    admin.busy = true;
    adminRenderBar();
    adminSetStatus("بيحفظ على المركز…");
    var message = adminCommitMessage(adminChangeSummary(admin.base, admin.list));
    var next = null;
    adminReadFile()
      .then(function (fresh) {
        next = adminApplyLocal(fresh.list, fresh.archive, admin.base, admin.list, admin.archive);
        var text = buildAppsFile({
          prefix: fresh.prefix,
          suffix: fresh.suffix,
          list: next.list,
          archive: next.archive
        });
        return adminApi("/repos/" + ADMIN_REPO.owner + "/" + ADMIN_REPO.repo + "/contents/" + ADMIN_REPO.path, {
          method: "PUT",
          body: JSON.stringify({
            message: message,
            content: b64encode(text),
            sha: fresh.sha,
            branch: ADMIN_REPO.branch
          })
        });
      })
      .then(function (data) {
        if (data && data.content && data.content.sha) admin.sha = data.content.sha;
        admin.list = next.list;
        admin.archive = next.archive;
        admin.base = cloneList(next.list);
        admin.baseArchive = cloneList(next.archive);
        admin.dirty = false;
        admin.busy = false;
        adminSetStatus("اتحفظ على المركز. التغيير بيظهر على الموقع بعد دقيقة تقريبًا.");
        renderGrids();
        adminRenderArchive();
        adminRenderBar();
      })
      .catch(function (err) {
        admin.busy = false;
        var st = err && err.status;
        if (st === 401 || st === 403) {
          tokenDrop();
          admin.token = "";
          adminSetStatus("التوكن مرفوض أو مش عنده صلاحية الكتابة. اضغط «حفظ على المركز» تاني وهنطلب توكن جديد.");
        } else {
          adminSetStatus("الحفظ فشل: " + (err && err.message ? err.message : "خطأ غير معروف"));
        }
        adminRenderBar();
      });
  }

  function adminReload() {
    if (admin.dirty && !window.confirm("فيه تغييرات لسه متحفظتش. تحمّل النسخة اللي على جيت هوب وتضيّعها؟")) return;
    admin.busy = true;
    adminSetStatus("بيقرأ من جيت هوب…");
    adminReadFile()
      .then(function (fresh) {
        admin.sha = fresh.sha;
        admin.list = fresh.list;
        admin.archive = fresh.archive;
        admin.base = cloneList(fresh.list);
        admin.baseArchive = cloneList(fresh.archive);
        admin.dirty = false;
        admin.busy = false;
        adminSetStatus("اتقرأ من جيت هوب. عدد التطبيقات في الملف: " + arabicNum(admin.list.length));
        renderGrids();
        adminRenderArchive();
        adminRenderBar();
      })
      .catch(function (err) {
        admin.busy = false;
        var st = err && err.status;
        if (st === 401 || st === 403 || st === 404) {
          tokenDrop();
          admin.token = "";
        }
        adminSetStatus("مش قادر أقرا الملف: " + (err && err.message ? err.message : "خطأ غير معروف"));
        adminRenderBar();
      });
  }

  /* تراجع: بيرجّع آخر نسخة كانت في المتصفح قبل التعديل — من غير أي توكن */
  function adminRevert() {
    if (admin.dirty && !window.confirm("فيه تغييرات لسه متحفظتش. ترجّعها وتضيّعها؟")) return;
    admin.list = cloneList(admin.base);
    admin.archive = cloneList(admin.baseArchive);
    admin.dirty = false;
    adminSetStatus("رجعت لآخر نسخة قبل التعديل. مفيش تغييرات متحفظتش.");
    renderGrids();
    adminRenderArchive();
    adminRenderBar();
  }

  /* ---------- الدخول والخروج ---------- */

  /* بيفتح دايلوج التوكن — بيتنادى وقت الحفظ بس */
  function adminAskToken() {
    adminBuildUI();
    var dlg = document.getElementById("admin-dialog");
    var input = document.getElementById("admin-token-input");
    var go = document.getElementById("admin-token-go");
    document.getElementById("admin-dialog-error").textContent = "";
    go.disabled = false;
    go.textContent = "حفظ";
    input.value = "";
    dlg.hidden = false;
    setTimeout(function () {
      try { input.focus({ preventScroll: true }); } catch (e) { input.focus(); }
    }, 30);
  }

  function adminConnect(token) {
    var errEl = document.getElementById("admin-dialog-error");
    var go = document.getElementById("admin-token-go");
    if (!token) { errEl.textContent = "الصق التوكن الأول."; return; }
    errEl.textContent = "";
    go.disabled = true;
    go.textContent = "بيتحقق…";
    admin.token = token;
    var want = (ADMIN_REPO.owner + "/" + ADMIN_REPO.repo).toLowerCase();
    adminApi("/repos/" + ADMIN_REPO.owner + "/" + ADMIN_REPO.repo)
      .then(function (repo) {
        var full = String((repo && repo.full_name) || "").toLowerCase();
        var canWrite = !!(repo && repo.permissions && repo.permissions.push);
        if (full !== want || !canWrite) throw new Error("التوكن مش مقبول على المستودع ده.");
        tokenSet(token);
        document.getElementById("admin-dialog").hidden = true;
        adminDoSave();
      })
      .catch(function (err) {
        admin.token = "";
        errEl.textContent = "مش قادر أحفظ بالتوكن ده: " + (err && err.message ? err.message : "خطأ غير معروف");
        go.disabled = false;
        go.textContent = "حفظ";
      });
  }

  /* الخروج بيمسح التوكن بس — أدوات الإدارة بتفضل ظاهرة */
  function adminSignOut() {
    tokenDrop();
    admin.token = "";
    adminSetStatus("التوكن اتشال من المتصفح. التعديل لسه شغال، وأول حفظ هيطلب توكن تاني.");
  }

  function bootAdmin() {
    adminBuildUI();
    admin.on = true;
    admin.token = tokenGet();
    admin.sha = "";
    admin.list = cloneList(apps);
    admin.archive = cloneList(window.APPS_ARCHIVE);
    admin.base = cloneList(admin.list);
    admin.baseArchive = cloneList(admin.archive);
    admin.dirty = false;
    admin.busy = false;
    document.body.classList.add("is-admin");
    var strip = document.getElementById("admin-strip");
    if (strip) strip.hidden = false;
    adminSetStatus(admin.token
      ? "التعديل شغال. أي تغيير بيتحفظ لما تضغط «حفظ على المركز»."
      : "التعديل شغال. أول مرة تحفظ هيطلب توكن جيت هوب، وبعد كده بيتخزن في المتصفح ده.");
    renderGrids();
    adminRenderArchive();
    adminRenderBar();
  }

  if (alreadyUnlocked()) {
    openSite();
  } else {
    gate.hidden = false;
    site.hidden = true;
    if (configured) {
      input.focus();
    } else {
      /* مفيش باسورد متسجل على النسخة دي — الباب مقفول ومحدش يدخل */
      input.disabled = true;
      submit.disabled = true;
      document.getElementById("gate-note").textContent = "الموقع لسه ما اتظبطش: مفيش باسورد متسجل على النسخة دي.";
    }
  }
})();

