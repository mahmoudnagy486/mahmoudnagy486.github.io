/* ملخصاتي — الاستماع: TTS أندرويد المدمج جوّه التطبيق، ومحرك المتصفح على الويب. */
var M = (typeof globalThis.M !== 'undefined') ? globalThis.M : (globalThis.M = {});

(function () {
  'use strict';
  var native = globalThis.AndroidTTS || null;
  var speaking = false, queue = [], idx = 0, onEnd = null;

  function nativeAvailable() { return !!(native && native.isAvailable && native.isAvailable()); }

  function speakNative(text, rate, onProgress) {
    stop();
    speaking = true;
    native.speak(text, rate || 1.0);
    return true;
  }

  function webSpeak(text, rate, lang, cb) {
    if (!globalThis.speechSynthesis) return false;
    stop();
    speaking = true;
    var parts = String(text).split(/(?<=[.؟!])\s+/);
    queue = parts; idx = 0;
    function next() {
      if (idx >= queue.length) { speaking = false; if (cb) cb(); return; }
      var u = new SpeechSynthesisUtterance(queue[idx++]);
      u.lang = lang || 'ar-SA';
      u.rate = rate || 1.0;
      u.onend = next;
      u.onerror = next;
      speechSynthesis.speak(u);
    }
    next();
    return true;
  }

  function speak(text, opts) {
    opts = opts || {};
    if (nativeAvailable()) return speakNative(text, opts.rate, opts.onProgress);
    return webSpeak(text, opts.rate, opts.lang, opts.onEnd);
  }

  function stop() {
    speaking = false;
    queue = [];
    if (nativeAvailable() && native.stop) { try { native.stop(); } catch (e) { /* ignore */ } }
    if (globalThis.speechSynthesis) { try { speechSynthesis.cancel(); } catch (e2) { /* ignore */ } }
  }

  function isSpeaking() { return speaking; }

  M.tts = { speak: speak, stop: stop, isSpeaking: isSpeaking, nativeAvailable: nativeAvailable };
})();
