# نشر سكانر — مسار مستقل

المجلد كله يتحط زي ما هو على الريبو في: `apps/scanner/` (فرع main، ريبو mahmoudnagy486.github.io).
مفيش أي ملف بره المجلد ده، ومفيش أي تطبيق تاني بيتلمس.

## الملفات
- `index.html`, `style.css`, `js/` (store, scan, detect, prep, pdf, ocr, ui), `vendor/`, `manifest.webmanifest`, `sw.js` — واجهة الويب (PWA، أوفلاين)
- `icon-192.png`, `icon-512.png`, `icon.svg`
- `scanner-latest.apk` + `scanner-1.2.0.apk` (نفس الملف)
- `version.json` (الإصدار 1.2.0، code 3) و`versions.json` و`card.json`

## كارت المركز
البيانات جاهزة في `card.json`: الاسم «سكانر»، الوصف، الأيقونة، الإصدار 1.2.0، البصمة.

## ملاحظة
زر «فتح الويب» جوه الـAPK بيفتح `https://mahmoudnagy486.github.io/apps/scanner/`. لو المسار النهائي مختلف، غيّره في `js/ui.js` (المتغير WEB_URL) وابني نسخة جديدة.
