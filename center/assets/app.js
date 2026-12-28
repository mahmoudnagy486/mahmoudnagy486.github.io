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
    apps.forEach(function (item) {
      if (!isVisible(item)) return;
      grid.appendChild(buildCard(item, { hero: shown === 0 }));
      shown++;
    });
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

