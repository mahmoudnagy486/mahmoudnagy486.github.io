# نشر سكانر — مسار مستقل

المجلد كله يتحط زي ما هو على الريبو في: `apps/scanner/` (فرع main، ريبو mahmoudnagy486.github.io).
مفيش أي ملف بره المجلد ده، ومفيش أي تطبيق تاني بيتلمس.

## الملفات
- `index.html`, `style.css`, `js/`, `vendor/`, `manifest.webmanifest`, `sw.js` — واجهة الويب (PWA، شغالة أوفلاين)
- `icon-192.png`, `icon-512.png`, `icon.svg` — الأيقونة
- `scanner-latest.apk` + `scanner-1.1.0.apk` — نفس الملف (المسار الثابت + نسخة بالإصدار)
- `version.json` — اللي التطبيق المثسّب بيقراه للتحديث
- `versions.json` — أرشيف النسخ
- `card.json` — بيانات كارت المركز

## البصمة
sha256: (شوف version.json) — نفس الملف في المسارين.

## كارت المركز (apps.js / apps.json)
أضف الكارت بالبيانات اللي في card.json — الاسم «سكانر»، الوصف القصير، الأيقونة، الإصدار 1.1.0، البصمة.

## ملاحظة
زر «فتح الويب» جوه الـAPK بيفتح `https://mahmoudnagy486.github.io/apps/scanner/` — فلو المسار النهائي مختلف، غيّره في `js/ui.js` (المتغير WEB_URL) وابني نسخة جديدة.
