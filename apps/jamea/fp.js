/* Audio fingerprint core — same algorithm as the Python prototype.
   STFT(1024, hop 256, 8kHz) -> log magnitude -> 2D local-max peaks -> peak pairs -> 24-bit hashes */
(function (root) {
  var SR = 8000, NFFT = 1024, HOP = 256;
  var FMIN = 10, FMAX = 250, NB_F = 10, NB_T = 10;
  var DT_MAX = 63;

  // precomputed hann + twiddles
  var HANN = new Float32Array(NFFT);
  for (var i = 0; i < NFFT; i++) HANN[i] = 0.5 - 0.5 * Math.cos(2 * Math.PI * i / NFFT);
  var COS = new Float32Array(NFFT / 2), SIN = new Float32Array(NFFT / 2);
  for (var k = 0; k < NFFT / 2; k++) { COS[k] = Math.cos(-2 * Math.PI * k / NFFT); SIN[k] = Math.sin(-2 * Math.PI * k / NFFT); }

  function fft(re, im) {
    var n = re.length, i, j, k, m, half, t, ur, ui, vr, vi, wr, wi, ang;
    for (i = 1, j = 0; i < n; i++) {
      var bit = n >> 1;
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
          var nur = ur * wr - ui * wi; ui = ur * wi + ui * wr; ur = nur;
        }
      }
    }
  }

  function stft(x) {
    var n = 1 + Math.max(0, Math.floor((x.length - NFFT) / HOP));
    if (x.length < NFFT) { var y = new Float32Array(NFFT); y.set(x); x = y; n = 1; }
    var frames = n, bins = NFFT / 2 + 1;
    var S = new Float32Array(frames * bins);
    var re = new Float32Array(NFFT), im = new Float32Array(NFFT);
    for (var f = 0; f < frames; f++) {
      var off = f * HOP;
      for (var i = 0; i < NFFT; i++) { re[i] = x[off + i] * HANN[i]; im[i] = 0; }
      fft(re, im);
      var base = f * bins;
      for (var b = 0; b < bins; b++) {
        var mag = Math.sqrt(re[b] * re[b] + im[b] * im[b]);
        S[base + b] = Math.log1p(mag * 100);
      }
    }
    return { S: S, frames: frames, bins: bins };
  }

  function percentile(S, frames, bins, pct) {
    var step = Math.max(1, Math.floor((frames * (FMAX - FMIN)) / 40000));
    var vals = [];
    for (var f = 0; f < frames; f += step) {
      var base = f * bins;
      for (var b = FMIN; b < FMAX; b += 2) vals.push(S[base + b]);
    }
    vals.sort(function (a, b) { return a - b; });
    return vals[Math.min(vals.length - 1, Math.floor(vals.length * pct / 100))] || 0;
  }

  function peaks(S, frames, bins, dens, maxp) {
    var thr = percentile(S, frames, bins, dens);
    var out = [];
    for (var f = 0; f < frames; f++) {
      var base = f * bins;
      var cand = [];
      for (var b = FMIN + 1; b < FMAX - 1; b++) {
        var v = S[base + b];
        if (v <= thr) continue;
        var isMax = true;
        for (var dt = -NB_T; dt <= NB_T && isMax; dt++) {
          var ff = f + dt;
          if (ff < 0 || ff >= frames) continue;
          var bb2 = ff * bins;
          var lo = Math.max(FMIN, b - NB_F), hi = Math.min(FMAX - 1, b + NB_F);
          for (var b2 = lo; b2 <= hi; b2++) {
            var w = S[bb2 + b2];
            if (w > v || (w === v && (dt < 0 || (dt === 0 && b2 < b)))) { isMax = false; break; }
          }
        }
        if (isMax) cand.push([b, v]);
      }
      if (cand.length > maxp) { cand.sort(function (a, b) { return b[1] - a[1]; }); cand = cand.slice(0, maxp); }
      for (var c = 0; c < cand.length; c++) out.push([f, cand[c][0]]);
    }
    return out;
  }

  function hashes(pk, fanout) {
    var h = [], n = pk.length;
    for (var i = 0; i < n; i++) {
      var t1 = pk[i][0], f1 = pk[i][1], c = 0;
      for (var j = i + 1; j < n; j++) {
        var dt = pk[j][0] - t1;
        if (dt < 1) continue;
        if (dt > DT_MAX) break;
        h.push(((f1 << 15) | (pk[j][1] << 6) | dt) >>> 0, t1);
        if (++c >= fanout) break;
      }
    }
    return h;
  }

  function fingerprint(pcm, opt) {
    opt = opt || {};
    var dens = opt.dens || 99, maxp = opt.maxp || 1, fan = opt.fanout || 1;
    var g = stft(pcm);
    var pk = peaks(g.S, g.frames, g.bins, dens, maxp);
    var h = hashes(pk, fan);
    return { hashes: h, peaks: pk.length, frames: g.frames };
  }

  root.FP = { SR: SR, HOP: HOP, NFFT: NFFT, fingerprint: fingerprint, stft: stft, peaks: peaks, hashes: hashes };
})(typeof module !== 'undefined' && module.exports ? module.exports : (typeof window !== 'undefined' ? window : this));
