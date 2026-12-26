مصحفى — نسخة الويب (موقع ساكن)
================================

المحتوى:
  index.html            الصفحة (بيحمّل app.js وstyle.css بهاش إصدار — حدّثه لو غيّرت الملفات)
  style.css             التنسيق + برواز BF-1
  app.js                منطق القارئ
  index-data.json       فهرس ١١٤ سورة + بدايات الأجزاء
  fonts/                ٧ خطوط واجهة/مصحف (كلها SIL OFL — مسموح توزيعها)
  icons/                أيقونات الويب من صورة المستخدم
  manifest.webmanifest  بيانات التطبيق
  robots.txt            يمنع فهرسة /fonts/
  هذا الملف

الرفع:
  انسخ المجلد زي ما هو (مثلاً في /mushafy/). كل المسارات نسبية، مفيش build.

مهم — الكاش:
  index.html بيطلب style.css?v=<هاش> وapp.js?v=<هاش>. لو غيّرت أي ملف منهم،
  غيّر الهاش في index.html (أو خلّي السيرفر يبعت Cache-Control: no-cache للـhtml).
  من غير كده المتصفح بيعرض نسخة قديمة من الكاش.

النص والخطوط وقت التشغيل:
  - بيانات الصفحة: https://raw.githubusercontent.com/MohamadHajjRabee/quran-qcf4/main/pages/NNN.json
  - خط الصفحة:   https://cdn.jsdelivr.net/gh/MohamadHajjRabee/quran-qcf4@main/fonts-woff2/QCF4_Hafs_NN_W.woff2
  - خط العناوين: QCF4_QBSML.woff2 (اسم السورة 0xF100+sura-1، الجزء 0xF1D8+juz-1)
  - لو أي حاجة منهم فشلت: القارئ بيستخدم Amiri Quran المحلي بدل خط الصفحة،
    واسم السورة/الجزء كنص عادي بدل الجليف. مفيش صفحة بتطلع فاضية.
  - الصفحات بتتخزن في localStorage بعد أول تحميل.

الترخيص:
  خطوط QCF من King Fahd Glorious Quran Printing Complex — عبر Quran Foundation.
  ممنوع بيع الخطوط أو تعديلها. الـcredit ظاهر في فوتر كل صفحة.

زر الأندرويد:
  اللينك بيشاور على mushafy.apk جنب index.html. ارفع الـAPK بالاسم ده أو قولي أشيل الزرار.
