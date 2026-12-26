# مسارات التطبيقات — كل تطبيق قايم بنفسه

قاعدتين:
1. **كل تطبيق ليه مجلد واحد**، ومحدش ينشر ملفات تطبيق جوه مجلد تطبيق تاني.
2. **ممنوع نغيّر مسار ملف تثبيت (APK) أو ملف نسخة (`version.json`) بيقراه تطبيق متسطّب.** لو المسار لازم يتغيّر، بنسيب القديم شغال ونضيف الجديد جنبه.

## الخريطة

| التطبيق | المجلد | ملف التثبيت (الثابت) | ملف النسخة اللي التطبيق بيقراه | واجهة الويب |
|---|---|---|---|---|
| قراء مصر | `quraa/` | `quraa/quraa-latest.apk` | `quraa/version.json` | `quraa/` |
| الجامع | `apps/jamea/` | `apps/jamea/jamea-latest.apk` | `apps/jamea/version.json` | `apps/jamea/` |
| المكتبة الشاملة | `apps/sidna/` | `apps/sidna/sidna-al-nabi.apk` | `apps/sidna/versions.json` | `apps/sidna/web/` |
| خدمات المنزل | `homecare/` | `homecare/homecare-latest.apk` | `homecare/version.json` (+`versions.json`, `update.json`) | `homecare/` |
| شغلى | `shaghly/` | `shaghly/app/shaghly.apk` | `shaghly/app/version.json` | `shaghly/` |
| شفاء | `apps/shafa/` | `apps/shafa/shafa-latest.apk` | `apps/shafa/version.json` (+`versions.json`) | `apps/shafa/` |
| راوتر البيت | `apps/routermate/` | `apps/routermate/routermate-latest.apk` | `apps/routermate/version.json` (+`update.json`, `versions.json`) | `apps/routermate/` |
| مخازن | `makhazen/` | `makhazen/makhazen.apk` | `makhazen/version.json` | `makhazen/` |
| مايكروسوفت | `apps/microsoft/` | `apps/microsoft/microsoft.apk` | `apps/microsoft/version.json` | `/microsoft/` (استثناء — تحت) |
| DM | `dm/` | `dm/dm-latest.apk` | `dm/version.json` (+`web.json`) | `dm/app/` |
| كيجل | `apps/kegel/` | `apps/kegel/kegel-latest.apk` | `apps/kegel/version.json` | `apps/kegel/` |
| ملخصاتي | `apps/molakhasaty/` | `apps/molakhasaty/molakhasaty-latest.apk` | `apps/molakhasaty/version.json` | `apps/molakhasaty/` |

المركز (`center/`) بيقرا `center/data/apps.js` بس — ده المصدر الوحيد لبيانات الكروت. `center/data/apps.json` نسخة متزامنة معاه.

## استثناء: مايكروسوفت
واجهة مايكروسوفت مش في الريبو ده — هي في ريبو تاني (`mahmoudnagy486/microsoft`) وبتتخدم على `/microsoft/`، والـAPK وملف النسخة في `apps/microsoft/` هنا. القرار إنها تفضل كده: المسار شغال ومحمود بيفتحها من الكارت. لو اتنقلت يوم من الأيام، لازم تحويل (redirect) من `/microsoft/` على المكان الجديد.

## مكتبة الميديا المشتركة
`quraa/data/` (٤٨٠ ميجا: حفلات وتسجيلات وبصمات + فتاوى ومصحف وراديو وأدعية وابتهالات) مكتبة **قراءة فقط** بيستخدمها:
- قراء مصر (`quraa/`)
- الجامع (`apps/jamea/`)

التطبيقات المتسطّبة بتقرا منها بعناوين مطلقة، فمينفعش تنقل أو تتكرر. أي تطبيق بياخد ملفاته الخاصة في مجلده، وبيقرا الميديا من هنا بس. محدش يكتب فيها غير الـagent المسؤول عن محتوى قراء/الجامع، ولازم يعرف إن الاتنين بيقروا منها.

## مسارات قديمة لسه شغالة (متلمسهاش)

- `quraa/jamea-latest.apk` — مسار تحميل الجامع القديم (نفس البايتات).
- `quraa/data/jamea/version.json` — ملف نسخة الجامع القديم.
- `quraa/version.json` و`quraa/version.js` — تطبيق قراء المتسطّب بيقراهم.
- `homecare/homecare-1.9.5.apk`، `apps/shafa/shafa-0.4.72.apk`، `apps/routermate/RouterMate-1.8.1.apk` — الأسماء القديمة اللي بإصدار، لسه شغالة زي ما هي. الجديد بقى `*-latest.apk` في نفس المجلد.
- `v/version.json` — نسخة قديمة من ملف نسخة شغلى في مكان غريب؛ متزامن مع `shaghly/app/version.json`.
- `hadith/` — كان نشر قديم لواجهة المكتبة الشاملة؛ بقى تحويل على `apps/sidna/web/`.

## تحذير تنسيقي
في أكتر من agent بينشر على الريبو ده. أي agent بيبني كوميت من index قديم بيمسح شغل غيره. لازم `git fetch` و`read-tree origin/main` قبل أي بناء كوميت، وبعد البناء يتأكد إن الملفات اللي مش من شغله لسه زي ما هي.
