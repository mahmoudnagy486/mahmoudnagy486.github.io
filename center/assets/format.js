/* مُنسّق واحد للحجم والتاريخ والأرقام — للمركز (الكارت) وللصفحة العامة مع بعض.
   نفس الملف بيتقرأ من المتصفح (window.AppCenterFormat) ومن سكربت البناء (Node)،
   عشان الكارت والصفحة ما يقدروش يختلفوا في رقم أو صيغة. */

(function (root, factory) {
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  else root.AppCenterFormat = api;
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  var DIGITS = "٠١٢٣٤٥٦٧٨٩";
  var MB = 1048576;
  var MONTHS = ["يناير", "فبراير", "مارس", "أبريل", "مايو", "يونيو", "يوليو", "أغسطس", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"];

  function arabicDigits(value) {
    return String(value).replace(/[0-9]/g, function (d) { return DIGITS.charAt(Number(d)); });
  }

  /* كارت واحد بس (راوتر البيت) بيستعمل أرقام لاتينية، لأن كل أرقام التطبيق نفسه
     لاتينية. باقي الكروت بتفضل عربية زي القاعدة. */
  function num(value, latin) {
    return latin ? String(value) : arabicDigits(value);
  }

  /* أرقام عربية بفاصل الآلاف «٬» والعشرية «٫» */
  function decimal(value) {
    return arabicDigits(value).replace(/,/g, "٬").replace(/\./g, "٫");
  }

  /* الميجابايت برقم عشري واحد، ومن غير «٫٠» في الآخر */
  function sizeMB(bytes) {
    var s = (Number(bytes) / MB).toFixed(1);
    return s.slice(-2) === ".0" ? s.slice(0, -2) : s;
  }

  /* «≈ ٢٠٫٥ ميجا» — نفس النص بالحرف على الكارت وفي الصفحة.
     تحت الميجا بنستعمل الكيلو: «≈ ٨٠٫٦ كيلو» أوضح من «≈ ٠٫١ ميجا» اللي بتتقري كأنها غلطة تقريب. */
  function formatSize(bytes, latin) {
    if (!bytes) return "";
    if (Number(bytes) < MB) return "≈ " + formatFileSize(bytes, latin);
    return "≈ " + (latin ? sizeMB(bytes) : decimal(sizeMB(bytes))) + " ميجا";
  }

  /* حجم أي ملف: بايت للصغير جدًا، كيلو للمتوسط، ميجا للكبير — أرقام عربية برضه */
  function formatFileSize(bytes, latin) {
    if (!bytes) return "";
    var b = Number(bytes);
    var fixed = function (v) { return latin ? String(v) : decimal(v); };
    if (b < 1024) return fixed(b) + " بايت";
    if (b < MB) {
      var kb = (b / 1024).toFixed(1);
      if (kb.slice(-2) === ".0") kb = kb.slice(0, -2);
      return fixed(kb) + " كيلو";
    }
    return fixed(sizeMB(b)) + " ميجا";
  }

  /* «١٦ ديسمبر ٢٠٢٦» من 2026-12-16 */
  function formatDate(iso, latin) {
    if (!iso) return "";
    var p = String(iso).split("-");
    if (p.length === 3) {
      var y = Number(p[0]), m = Number(p[1]), d = Number(p[2]);
      if (y && m >= 1 && m <= 12 && d) {
        return num(d, latin) + " " + MONTHS[m - 1] + " " + num(y, latin);
      }
    }
    return String(iso);
  }

  return {
    arabicDigits: arabicDigits,
    num: num,
    decimal: decimal,
    sizeMB: sizeMB,
    formatSize: formatSize,
    formatFileSize: formatFileSize,
    formatDate: formatDate
  };
});
