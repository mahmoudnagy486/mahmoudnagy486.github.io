مصحفى — نسخة الويب (static site)
=================================

المحتوى:
  index.html   الصفحة
  style.css    التنسيق + البرواز
  app.js       منطق القارئ (QCF4: يجيب pages/NNN.json + خط الصفحة وقت التشغيل)
  index-data.json  فهرس ١١٤ سورة + بدايات الأجزاء
  fonts/       ٧ خطوط woff2 (كلها SIL OFL — مسموح توزيعها)
  robots.txt   يمنع فهرسة /fonts/
  manifest.webmanifest  بيانات التطبيق (اسم/أيقونات/لون)
  icons/       أيقونات الويب (favicon, apple-touch, 192/512/1024, maskable)
  هذا الملف

طريقة الرفع:
  انسخ المجلد زي ما هو في أي مسار، مثلاً /mushafy/ — كل المسارات نسبية،
  مفيش base path مطلوب ومفيش أي خطوة build أو ملفات تتولّد على السيرفر.
  موقع ساكن عادي (GitHub Pages / Netlify / أي هوست).

الخطوط:
  خطوط الواجهة والمصحف (Amiri, Amiri Quran, Scheherazade New, Reem Kufi,
  Lateef, Noto Naskh Arabic) محلية في fonts/ — مفيش أي طلب لخطوط خارجية.
  خطوط QCF لكل صفحة مش موجودة في النسخة دي (ترخيصها مش بيسمح بالتوزيع
  المفتوح). القارئ بيحاول يجيب fonts/qcf/p<رقم>.woff2 ولو مش موجود
  بيرجع لخط Amiri Quran المحلي — نفس التخطيط ونفس عدد السطور.

الشبكة:
  النص بييجي وقت التشغيل من https://api.quran.com/api/v4 (بيحتاج إنترنت،
  ومحتاج السيرفر يسمح بطلبات CORS — api.quran.com بيسمح).
  بعد أول تحميل للصفحة بتتخزن في localStorage فبتفتح أوفلاين.

زر الأندرويد:
  اللينك بيشاور على mushafy.apk جنب index.html. لو الـAPK مش مرفوع،
  يا إما ترفعه بالاسم ده، يا إما نشيل الزرار (قولي وأنا أشيله).

Credit ظاهر في فوتر كل صفحة:
  King Fahd Glorious Quran Printing Complex — عبر Quran Foundation
  Quran fonts provided by Quran Foundation

---
آخر حالة (٢٦ ديسمبر):
- البرواز BF-1 داخل الويب بالكامل (app.js: render()).
- الهيدر بدون تشكيل + «الجزء السادس عشر» بالحروف (JUZW).
- مدالية رقم الصفحة متوسّطة على cxE = W/2-22 (نفس مركز البيضاوي).
- أيقونات + manifest + robots.
- لسه: قسم الخطوط في تطبيق الأندرويد (٤ خطوط + خط عناوين)، ونقل برواز BF-1 لصفحة المصحف في الأبلكيشن.
