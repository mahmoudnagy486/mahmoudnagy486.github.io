/* قراء مصر — بصمة صوت القارئ (speaker identification)
 * وحدات مستقلة. لا تعتمد على app.js ولا تعدّله.
 *
 * الفكرة: موديل استخراج بصمة صوت (speaker embedding) بيشتغل في المتصفح بـ onnxruntime-web (wasm)،
 * وبصمات الـ97 قارئ محسوبة مسبقًا ومخزّنة في spk-embeddings.json.
 * المقطع اللي يرفعه المستخدم بيتحوّل لبصمة، وبنقارنها ببصمات القراء بالـcosine،
 * وبعدين بنطبّع الدرجات (S-norm) عشان نعرف نقول "مش متأكد" لما القارئ مش موجود.
 *
 * الاستخدام:
 *   await SPK.init();
 *   const r = await SPK.identifyFile(file);   // File من <input type=file>
 *   // r = {ok, name, confidence, score, top3:[{name,score}], reason}
 */
(function (root) {
  'use strict';

  var SR = 16000, NFFT = 512, WIN = 400, HOP = 160, NBINS = 80, MEL_LOW = 20, MEL_HIGH = 8000;
  // عتبات القرار — مضبوطة على 97 قارئ (شوف README للتفاصيل)
  var Z_ACCEPT = 0.36;   // أقل z مقبول لاعتبار القارئ معروف
  var Z_TOP3   = 0.20;   // أقل z لعرض اقتراحات بديلة
  var SECS = 10;         // طول المقطع المستخدم في التحليل

  var CFG = {
    modelUrl: 'campplus.onnx',
    embUrl: 'spk-embeddings.json',
    /* onnxruntime جوه التطبيق؛ ولو مش موجود (النسخة الويب) بنرجع للـCDN */
    ortUrl: 'ort.min.js',
    ortAltUrl: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.19.2/dist/ort.min.js',
    ortWasmPath: '',
    ortAltWasmPath: 'https://cdn.jsdelivr.net/npm/onnxruntime-web@1.19.2/dist/'
  };

  // ---------- FFT ----------
  function fftMag2(re, im) {
    var n = re.length, i, j, k, m, half, t, ur, ui, vr, vi, wr, wi, ang, bit;
    for (i = 1, j = 0; i < n; i++) {
      bit = n >> 1;
      for (; j & bit; bit >>= 1) j ^= bit;
      j ^= bit;
      if (i < j) { t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    for (m = 2; m <= n; m <<= 1) {
      half = m >> 1; ang = -2 * Math.PI / m;
      wr = Math.cos(ang); wi = Math.sin(ang);
      for (k = 0; k < n; k += m) {
        ur = 1; ui = 0;
        for (i = 0; i < half; i++) {
          var a = k + i, b = a + half;
          vr = re[b] * ur - im[b] * ui; vi = re[b] * ui + im[b] * ur;
          re[b] = re[a] - vr; im[b] = im[a] - vi;
          re[a] += vr; im[a] += vi;
          var nr = ur * wr - ui * wi; ui = ur * wi + ui * wr; ur = nr;
        }
      }
    }
  }

  // ---------- Mel filterbank (kaldi-style, 80 bins) ----------
  var MEL = null, HANN = null;
  function melScale(f) { return 1127.0 * Math.log(1.0 + f / 700.0); }
  function invMel(m) { return 700.0 * (Math.exp(m / 1127.0) - 1.0); }
  function buildMel() {
    if (MEL) return;
    var nBins = NFFT / 2, fftBinHz = SR / NFFT;
    var lowMel = melScale(MEL_LOW), highMel = melScale(MEL_HIGH);
    var centers = [], i, j;
    for (i = 0; i < NBINS + 2; i++) centers.push(lowMel + (highMel - lowMel) * i / (NBINS + 1));
    MEL = [];
    for (i = 0; i < NBINS; i++) {
      var lo = centers[i], ce = centers[i + 1], hi = centers[i + 2], w = new Float32Array(nBins);
      for (j = 0; j < nBins; j++) {
        var m = melScale(j * fftBinHz), v = 0;
        if (m > lo && m < hi) v = (m <= ce) ? (m - lo) / (ce - lo) : (hi - m) / (hi - ce);
        w[j] = v;
      }
      MEL.push(w);
    }
    HANN = new Float32Array(WIN);
    for (i = 0; i < WIN; i++) HANN[i] = Math.pow(0.5 - 0.5 * Math.cos(2 * Math.PI * i / (WIN - 1)), 0.85); // povey
  }

  // ---------- fbank 80 (kaldi-compatible: preemph, dc-removal, povey, log) ----------
  function fbank(pcm) {
    buildMel();
    var n = pcm.length;
    var x = new Float32Array(n);
    x[0] = pcm[0] * (1 - 0.97);
    for (var i = 1; i < n; i++) x[i] = pcm[i] - 0.97 * pcm[i - 1];
    // snip_edges = false
    var nFrames = Math.floor((n + (HOP >> 1)) / HOP);
    var re = new Float32Array(NFFT), im = new Float32Array(NFFT);
    var out = new Float32Array(nFrames * NBINS), j;
    for (var f = 0; f < nFrames; f++) {
      var start = f * HOP - (WIN >> 1);
      var mean = 0, c = 0, s;
      var buf = new Float32Array(WIN);
      for (i = 0; i < WIN; i++) {
        var idx = start + i;
        if (idx < 0) idx = -idx - 1;
        else if (idx >= n) idx = 2 * n - 1 - idx;
        if (idx < 0) idx = 0; if (idx >= n) idx = n - 1;
        s = x[idx]; buf[i] = s; mean += s; c++;
      }
      mean /= c;
      for (i = 0; i < WIN; i++) buf[i] = (buf[i] - mean) * HANN[i];
      for (i = 0; i < NFFT; i++) { re[i] = i < WIN ? buf[i] : 0; im[i] = 0; }
      fftMag2(re, im);
      for (var b = 0; b < NBINS; b++) {
        var w = MEL[b], acc = 0;
        for (j = 0; j < NFFT / 2; j++) { var p = re[j] * re[j] + im[j] * im[j]; if (w[j]) acc += w[j] * p; }
        out[f * NBINS + b] = Math.log(Math.max(acc, 1e-10));
      }
    }
    return { feat: out, frames: nFrames };
  }

  // ---------- resample + mono ----------
  function toMono16k(buf, sr) {
    // buf: Float32Array | Float32Array[] ; sr: source rate
    var mono;
    if (Array.isArray(buf) || buf.length && typeof buf[0] !== 'number') {
      var ch = buf.length, len = buf[0].length; mono = new Float32Array(len);
      for (var i = 0; i < len; i++) { var s = 0; for (var c = 0; c < ch; c++) s += buf[c][i]; mono[i] = s / ch; }
    } else mono = buf;
    if (sr === SR) return mono;
    var ratio = SR / sr, n = Math.floor(mono.length * ratio), out = new Float32Array(n);
    for (var k = 0; k < n; k++) {
      var t = k / ratio, i0 = Math.floor(t), frac = t - i0;
      var a = mono[Math.min(i0, mono.length - 1)], b = mono[Math.min(i0 + 1, mono.length - 1)];
      out[k] = a + (b - a) * frac;
    }
    return out;
  }

  // ---------- decode any audio file to 16k mono ----------
  function decodeToMono16k(arrayBuffer) {
    var AC = root.AudioContext || root.webkitAudioContext;
    if (!AC) return Promise.reject(new Error('no-webaudio'));
    var ctx = new AC();
    return new Promise(function (res, rej) {
      ctx.decodeAudioData(arrayBuffer.slice(0), function (ab) {
        var chs = []; for (var c = 0; c < ab.numberOfChannels; c++) chs.push(ab.getChannelData(c));
        var mono = toMono16k(chs, ab.sampleRate);
        try { ctx.close(); } catch (e) {}
        res(mono);
      }, function (e) { try { ctx.close(); } catch (x) {} rej(e || new Error('decode-failed')); });
    });
  }

  // ---------- runtime ----------
  var state = { ready: false, session: null, refs: null, names: null, mu: null, sd: null };

  function loadScript(src) {
    return new Promise(function (res, rej) {
      if (root.ort) return res();
      var s = document.createElement('script');
      s.src = src; s.onload = res; s.onerror = function () { rej(new Error('ort-load')); };
      document.head.appendChild(s);
    });
  }

  function b64ToF32(b64) {
    var bin = atob(b64), n = bin.length, u8 = new Uint8Array(n);
    for (var i = 0; i < n; i++) u8[i] = bin.charCodeAt(i);
    return new Float32Array(u8.buffer);
  }

  /* على الموقع fetch عادى؛ وجوه التطبيق (file://) الـfetch ممنوع على ملفات
     الـassets، فبنرجع لـXHR — WebView مسموح له يقرا ملفات الـasset. */
  function fetchBuf(url) {
    return fetch(url).then(function (r) { return r.arrayBuffer(); }).catch(function () {
      return new Promise(function (res, rej) {
        try {
          var x = new XMLHttpRequest();
          x.open('GET', url, true);
          x.responseType = 'arraybuffer';
          x.onload = function () {
            if (x.status === 200 || x.status === 0) res(x.response); else rej(new Error('xhr ' + x.status));
          };
          x.onerror = function () { rej(new Error('xhr fail')); };
          x.send();
        } catch (e) { rej(e); }
      });
    });
  }
  function fetchJson(url) {
    return fetch(url).then(function (r) { return r.json(); }).catch(function () {
      return new Promise(function (res, rej) {
        try {
          var x = new XMLHttpRequest();
          x.open('GET', url, true);
          x.onload = function () {
            try {
              if (x.status === 200 || x.status === 0) res(JSON.parse(x.responseText));
              else rej(new Error('xhr ' + x.status));
            } catch (e) { rej(e); }
          };
          x.onerror = function () { rej(new Error('xhr fail')); };
          x.send();
        } catch (e) { rej(e); }
      });
    });
  }

  function init(opts) {
    if (opts) for (var k in opts) CFG[k] = opts[k];
    return loadScript(CFG.ortUrl).catch(function () {
      /* النسخة الويب: الملف المحلى مش موجود، نجرّب الـCDN */
      CFG.ortWasmPath = CFG.ortAltWasmPath;
      return loadScript(CFG.ortAltUrl);
    }).then(function () {
      root.ort.env.wasm.wasmPaths = CFG.ortWasmPath;
      root.ort.env.wasm.numThreads = 1;   // أضمن على موبايلات قديمة بدون cross-origin isolation
      return Promise.all([
        fetchBuf(CFG.modelUrl),
        fetchJson(CFG.embUrl)
      ]);
    }).then(function (res) {
      var emb = res[1];
      var flat = b64ToF32(emb.emb);
      var n = emb.reciters.length, d = emb.dim, refs = new Float32Array(n * d);
      for (var i = 0; i < n; i++) {
        var norm = 0;
        for (var j = 0; j < d; j++) { var v = flat[i * d + j]; refs[i * d + j] = v; norm += v * v; }
        norm = Math.sqrt(norm) || 1;
        for (j = 0; j < d; j++) refs[i * d + j] /= norm;
      }
      state.refs = { data: refs, n: n, d: d };
      state.names = emb.reciters.map(function (r) { return r.name; });
      state.mu = emb.cohort_mu; state.sd = emb.cohort_sd;
      return root.ort.InferenceSession.create(res[0], { executionProviders: ['wasm'], graphOptimizationLevel: 'all' });
    }).then(function (sess) {
      state.session = sess; state.ready = true; return true;
    });
  }

  // ---------- embed ----------
  function embed(pcm) {
    var maxLen = SECS * SR;
    var x = pcm.length > maxLen ? pcm.slice(0, maxLen) : pcm;
    if (x.length < SR * 2) throw new Error('too-short');
    var F = fbank(x), T = F.frames;
    // CMN
    var feat = F.feat, mean = new Float32Array(NBINS);
    for (var t = 0; t < T; t++) for (var b = 0; b < NBINS; b++) mean[b] += feat[t * NBINS + b];
    for (b = 0; b < NBINS; b++) mean[b] /= T;
    for (t = 0; t < T; t++) for (b = 0; b < NBINS; b++) feat[t * NBINS + b] -= mean[b];
    var input = new root.ort.Tensor('float32', feat, [1, T, NBINS]);
    var feeds = {}; feeds[state.session.inputNames[0]] = input;
    return state.session.run(feeds).then(function (o) {
      var e = o[state.session.outputNames[0]].data;
      var norm = 0; for (var i = 0; i < e.length; i++) norm += e[i] * e[i];
      norm = Math.sqrt(norm) || 1;
      var v = new Float32Array(e.length); for (i = 0; i < e.length; i++) v[i] = e[i] / norm;
      return v;
    });
  }

  // ---------- score ----------
  function score(emb) {
    var R = state.refs, n = R.n, d = R.d, rows = [];
    for (var i = 0; i < n; i++) {
      var s = 0, off = i * d;
      for (var j = 0; j < d; j++) s += R.data[off + j] * emb[j];
      rows.push({ i: i, raw: s, z: (s - state.mu[i]) / (state.sd[i] || 1) });
    }
    rows.sort(function (a, b) { return b.z - a.z; });
    return rows;
  }

  function confidence(z) {
    // تحويل z لهسبة مئوية مفهومة للمستخدم (تقريبية، مش احتمال حقيقي)
    var p = 1 / (1 + Math.exp(-(z - Z_ACCEPT) * 6));
    return Math.round(Math.max(0.02, Math.min(0.97, p)) * 100);
  }

  function identifyFromPcm(pcm) {
    if (!state.ready) return Promise.reject(new Error('not-ready'));
    return embed(pcm).then(function (e) {
      var rows = score(e);
      var best = rows[0], second = rows[1];
      var top3 = rows.slice(0, 3).map(function (r) { return { name: state.names[r.i], z: +r.z.toFixed(3), score: +r.raw.toFixed(3) }; });
      if (best.z < Z_ACCEPT) {
        return { ok: true, known: false, name: null, confidence: 0, score: +best.raw.toFixed(3), z: +best.z.toFixed(3),
                 top3: top3, reason: 'unknown' };
      }
      return { ok: true, known: true, name: state.names[best.i], confidence: confidence(best.z),
               score: +best.raw.toFixed(3), z: +best.z.toFixed(3), top3: top3,
               close: (best.z - second.z) < 0.10 ? state.names[second.i] : null, reason: 'match' };
    });
  }

  function identifyFile(file) {
    return file.arrayBuffer().then(decodeToMono16k).then(identifyFromPcm);
  }

  root.SPK = { init: init, identifyFile: identifyFile, identifyFromPcm: identifyFromPcm, embed: embed,
               decodeToMono16k: decodeToMono16k, fbank: fbank, toMono16k: toMono16k,
               get ready() { return state.ready; }, Z_ACCEPT: Z_ACCEPT };
})(typeof module !== 'undefined' && module.exports ? module.exports : window);
