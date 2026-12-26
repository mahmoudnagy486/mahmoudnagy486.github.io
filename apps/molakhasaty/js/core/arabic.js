/* ملخصاتي — أدوات اللغة العربية: تطبيع، تقطيع، إيقاف، تجذيع خفيف. كل الدوال حتمية. */
var M = (typeof globalThis.M !== 'undefined') ? globalThis.M : (globalThis.M = {});

(function () {
  'use strict';

  var DIACRITICS = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08E1\u08E3-\u08FF]/g;
  var TATWEEL = /\u0640/g;
  var AR_LETTER = /[\u0621-\u064A\u066E-\u06D3\u06FA-\u06FF]/;

  // تطبيع للمقارنة فقط — النص المعروض يفضل زي ما هو
  function normalize(s) {
    if (!s) return '';
    return String(s)
      .replace(DIACRITICS, '')
      .replace(TATWEEL, '')
      .replace(/[\u0623\u0625\u0622\u0671]/g, '\u0627') // أ إ آ ٱ → ا
      .replace(/\u0649/g, '\u064A')                     // ى → ي
      .replace(/\u0629/g, '\u0647')                     // ة → ه
      .replace(/[\u0624]/g, '\u0648')                   // ؤ → و
      .replace(/[\u0626]/g, '\u064A')                   // ئ → ي
      .replace(/[\u200C-\u200F\u202A-\u202E\uFEFF]/g, '')
      .replace(/[\u0660-\u0669]/g, function (d) { return String(d.charCodeAt(0) - 0x0660); }) // أرقام عربية → لاتينية
      .replace(/[\u06F0-\u06F9]/g, function (d) { return String(d.charCodeAt(0) - 0x06F0); });
  }

  var STOP = ('من في على الى إلى عن مع هذا هذه ذلك تلك التي الذي الذين اللاتي اللذان اللتان هو هي هم هن انا أنا انت أنت انتم أنت م انتي انتِ نحن كان كانت كانوا يكون تكون يكن لم لن لا ما ماذا كيف متى اين أين هل ثم قد لقد كل بعض غير بين عند عندما حيث هناك هنا ايضا أيضا كذلك لكن لكنه لكنها بل او أو و ف ب ل ك يا ايها أيها وقد وكان وقال وقالت قوله قال قالت يقول تقول ذكر ذكرت فيه فيها منه منها عليه عليها اليه إليه اليها إليها به بها له لها بهذا بهذه وذلك وهذا وهذه ومن وفي وعلى وعن والى وإلى فهو وهي وكانت ويمكن يمكن ولا وما وان وأن وإن اذا إذا اذ إذ أي اي أيها كلما حين بينما اما أما إما الا إلا سوى نحو خلال ضمن دون بدون عبر ضد مثل شبه بعد قبل فوق تحت امام أمام خلف وراء حول طول عرض نحو كذلك جدا فقط ايضا هكذا كذلك كان هنالك').split(/\s+/);

  var STOP_SET = {};
  for (var i = 0; i < STOP.length; i++) STOP_SET[normalize(STOP[i])] = 1;

  var PREFIXES = ['وال', 'بال', 'كال', 'فال', 'لل', 'ال', 'و', 'ف', 'ب', 'ك', 'ل', 'س'];
  var SUFFIXES = ['هما', 'هم', 'هن', 'كما', 'كم', 'كن', 'نا', 'ها', 'ات', 'ون', 'ين', 'ان', 'يه', 'ية', 'ي', 'ه', 'ك', 'ة', 'ت'];

  function stripAffixes(w) {
    var out = w;
    var changed = true;
    while (changed) {
      changed = false;
      for (var p = 0; p < PREFIXES.length; p++) {
        var pre = PREFIXES[p];
        if (out.length > pre.length + 2 && out.indexOf(pre) === 0) { out = out.slice(pre.length); changed = true; break; }
      }
    }
    for (var s = 0; s < SUFFIXES.length; s++) {
      var suf = SUFFIXES[s];
      if (out.length > suf.length + 2 && out.slice(-suf.length) === suf) { out = out.slice(0, -suf.length); break; }
    }
    return out;
  }

  function isStop(w) { return STOP_SET[w] === 1; }

  function tokens(text) {
    var n = normalize(text).replace(/[^\u0621-\u064A0-9a-zA-Z ]+/g, ' ');
    var parts = n.split(/\s+/);
    var out = [];
    for (var i = 0; i < parts.length; i++) {
      var w = parts[i];
      if (!w || w.length < 2) continue;
      if (/^[0-9]+$/.test(w)) { out.push(w); continue; }
      if (isStop(w)) continue;
      out.push(stripAffixes(w));
    }
    return out;
  }

  // كلمات مفتاحية: بدون تجذيع، بترتيب التكرار
  function words(text) {
    var n = normalize(text).replace(/[^\u0621-\u064A0-9a-zA-Z ]+/g, ' ');
    var parts = n.split(/\s+/), out = [];
    for (var i = 0; i < parts.length; i++) {
      var w = parts[i];
      if (!w || w.length < 3 || /^[0-9]+$/.test(w)) continue;
      if (isStop(w)) continue;
      out.push(w);
    }
    return out;
  }

  function isArabicLetter(ch) { return AR_LETTER.test(ch); }

  function stripDiacritics(s) { return String(s || '').replace(DIACRITICS, '').replace(TATWEEL, ''); }

  M.ar = {
    normalize: normalize,
    stripDiacritics: stripDiacritics,
    tokens: tokens,
    words: words,
    isStop: isStop,
    isArabicLetter: isArabicLetter
  };
})();
