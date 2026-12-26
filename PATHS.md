# مسارات التطبيقات — كل تطبيق قايم بنفسه

قاعدة واحدة: **كل تطبيق ليه مجلد واحد، ومحدش ينشر ملفات تطبيق جوه مجلد تطبيق تاني.**
وممنوع نغيّر مسار ملف تثبيت (APK) أو ملف نسخة (`version.json`) بيقراه تطبيق متسطّب — لو المسار لازم يتغيّر، بنسيب نسخة قديمة شغالة في مكانها.

## الخريطة

| التطبيق | المجلد | ملف التثبيت | ملف النسخة (اللي التطبيق بيقراه) | واجهة الويب |
|---|---|---|---|---|
| قراء مصر | `quraa/` | `quraa/quraa-latest.apk` | `quraa/version.json` | `quraa/` |
| الجامع | `apps/jamea/` | `apps/jamea/jamea-latest.apk` | `apps/jamea/version.json` | `apps/jamea/` |
| المكتبة الشاملة | `apps/sidna/` | `apps/sidna/sidna-al-nabi.apk` | `apps/sidna/versions.json` | `apps/sidna/web/` |
| خدمات المنزل | `homecare/` | `homecare/homecare-1.9.5.apk` | `homecare/version.json` (+`versions.json`, `update.json`) | `homecare/` |
| شغلى | `shaghly/` | `shaghly/app/shaghly.apk` | `shaghly/app/version.json` | `shaghly/` |
| شفاء | `apps/shafa/` | `apps/shafa/shafa-0.4.72.apk` | `apps/shafa/version.json` (+`versions.json`) | `apps/shafa/` |
| راوتر البيت | `apps/routermate/` | `apps/routermate/RouterMate-1.8.1.apk` | `apps/routermate/version.json` (+`update.json`, `versions.json`) | `apps/routermate/` |
| مخازن | `makhazen/` | `makhazen/makhazen.apk` | `makhazen/version.json` | `makhazen/` |
| مايكروسوفت | `apps/microsoft/` | `apps/microsoft/microsoft.apk` | `apps/microsoft/version.json` | `/microsoft/` (ريبو تاني: `mahmoudnagy486/microsoft`) |
| DM | `dm/` | `dm/dm-latest.apk` | `dm/version.json` (+`web.json`) | `dm/app/` |
| كيجل | `apps/kegel/` | `apps/kegel/kegel-latest.apk` | `apps/kegel/version.json` | `apps/kegel/` |

المركز (`center/`) بيقرا `center/data/apps.js` بس — ده المصدر الوحيد لبيانات الكروت.

## مسارات قديمة لسه شغالة (متلمسهاش)

- `quraa/jamea-latest.apk` — مسار تحميل الجامع القديم، لسه بيشتغل وبيبعت نفس الملف بالظبط.
- `quraa/data/jamea/version.json` — ملف نسخة الجامع القديم.
- `quraa/version.json` و`quraa/version.js` — تطبيق قراء المتسطّب بيقراهم.
- `v/version.json` — نسخة قديمة من ملف نسخة شغلى في مكان غريب؛ بقى متزامن مع `shaghly/app/version.json`.
- `hadith/` — كان نشر قديم لواجهة المكتبة الشاملة؛ بقى تحويل (redirect) على `apps/sidna/web/`.

## مكتبة الميديا المشتركة

`quraa/data/` (الحفلات والتسجيلات والبصمات + الفتاوى والمصحف والراديو) مكتبة قراءة فقط بيستخدمها قراء والجامع سوا.
التطبيقات المتسطّبة بتقرا منها بعناوين مطلقة، فمينفعش تنقل. أي تطبيق جديد بياخد ملفاته الخاصة في مجلده، وبيقرا الميديا من هنا.
