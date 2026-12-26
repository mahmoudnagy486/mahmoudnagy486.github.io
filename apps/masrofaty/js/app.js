/* app.js — تشغيل التطبيق: التحميل، القفل، الوضع الليلي، الخدمة الأوفلاين. */
window.APP_VERSION = '1.0.3';
window.WEB_URL = 'https://mahmoudnagy486.github.io/apps/masrofaty/';

(function () {
  let pinBuffer = '';
  let lastHidden = 0;
  let checking = false;

  function drawDots() {
    const d = $('#lockDots');
    if (!d) return;
    d.innerHTML = [0, 1, 2, 3].map(function (i) {
      return '<i class="' + (i < pinBuffer.length ? 'on' : '') + '"></i>';
    }).join('');
  }

  function buildPad() {
    const pad = $('#lockPad');
    if (!pad || pad.dataset.built) return;
    pad.dataset.built = '1';
    let html = '';
    for (let i = 1; i <= 9; i++) html += '<button type="button" data-k="' + i + '">' + i + '</button>';
    html += '<button type="button" class="act" data-k="clear">مسح</button>';
    html += '<button type="button" data-k="0">0</button>';
    html += '<button type="button" class="act" data-k="back">⌫</button>';
    pad.innerHTML = html;
    pad.addEventListener('click', function (e) {
      const b = e.target.closest('button');
      if (!b) return;
      const k = b.getAttribute('data-k');
      if (k === 'clear') { pinBuffer = ''; drawDots(); setErr(''); return; }
      if (k === 'back') { pinBuffer = pinBuffer.slice(0, -1); drawDots(); return; }
      if (pinBuffer.length >= 4) return;
      pinBuffer += k;
      drawDots();
      if (pinBuffer.length === 4) checkPin();
    });
  }

  function setErr(msg) {
    const e = $('#lockHint');
    if (e) e.textContent = msg || 'ادخل الرقم السري';
  }

  async function checkPin() {
    if (checking) return;
    checking = true;
    const h = await hashPin(pinBuffer);
    checking = false;
    if (h === Data.settings.pinHash) {
      pinBuffer = '';
      drawDots();
      hideLock();
    } else {
      setErr('الرقم غلط — جرّب تاني');
      pinBuffer = '';
      drawDots();
      const box = $('.lock-box');
      if (box) { box.style.transform = 'translateX(-6px)'; setTimeout(function () { box.style.transform = ''; }, 160); }
    }
  }

  function showLock() {
    buildPad();
    pinBuffer = '';
    drawDots();
    setErr('');
    $('#lockScreen').classList.remove('hidden');
    const bio = $('#lockBio');
    const native = !!(window.AndroidMasrofaty && window.AndroidMasrofaty.biometric);
    if (bio) bio.classList.toggle('hidden', !(Data.settings.bio && native));
  }
  function hideLock() {
    $('#lockScreen').classList.add('hidden');
  }
  window.lockApp = function () { if (Data.settings.pinHash) showLock(); };

  window.bioOpen = function () {
    const native = window.AndroidMasrofaty;
    if (!native || !native.biometric) { toast('فتح الجهاز مش متاح هنا'); return; }
    window.__bioResult = function (ok, msg) {
      if (ok) { hideLock(); } else if (msg) { toast(msg); }
    };
    try { native.biometric(); } catch (e) { toast('مش متاح'); }
  };

  async function boot() {
    try {
      await Data.load();
    } catch (e) {
      document.body.innerHTML = '<div style="padding:24px;font-family:inherit;text-align:center">مش قادر أفتح التخزين المحلي على الجهاز.</div>';
      return;
    }
    applyTheme(Data.settings.theme || 'auto');
    render();
    if (Data.settings.pinHash) showLock();

    const bio = $('#lockBio');
    if (bio) bio.addEventListener('click', window.bioOpen);

    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { lastHidden = Date.now(); return; }
      if (Data.settings.pinHash && lastHidden && Date.now() - lastHidden > 60000) showLock();
    });

    if (window.matchMedia) {
      try {
        window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
          if ((Data.settings.theme || 'auto') === 'auto') applyTheme('auto');
        });
      } catch (e) { }
    }

    if ('serviceWorker' in navigator && location.protocol === 'https:') {
      navigator.serviceWorker.register('sw.js').catch(function () { });
    }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
