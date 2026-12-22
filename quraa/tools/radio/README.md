# مكتبة الإذاعة — من أين تأتي البيانات وكيف تكبر

## المصدر

كل داتا الإذاعة في التطبيق مصدرها **إذاعة القرآن الكريم المصرية** (`misrquran.gov.eg`)،
والـAPI الرسمي بتاعها `https://API.misrquran.gov.eg/api`:

| اللي بنجيبه | الـendpoint | الكمية الحالية |
| --- | --- | --- |
| تلاوات الإذاعة | `QuraanRecordings/GetAll` (POST، صفحة ١٠٠) | ٣٧٤٠ تسجيل / ٦٥ قارئ / ١٦٧٣ ساعة |
| البرامج | `Programs/GetAll` | ١٣٦ برنامج |
| حلقات كل برنامج | `Episodes/GetAllEpisodes?firstItemId=<id>` | ١١١١١ حلقة |
| القراء والمبتهلين | `Pioneers/GetAll` | ١٨٧ اسم |
| جدول اليوم | `RadioProgrammeSchedule/GetByDay` | ~١٢٣ فقرة/يوم |
| رابط الصوت | `MediaService/GetVideoHlsUrl?videoRefno=<ref>` | HLS (m3u8) |

كل تسجيل وحلقة جايين باسمهم: اسم القارئ أو الشيخ، والسورة أو موضوع الحلقة، والمدة،
والرواية. مفيش اسم بيتألف من عندنا.

## القاعدة الأساسية

مفيش رابط لمصدر خارجي بيتكتب في داتا التطبيق. كل مقطع لازم يكون **نسخة على حساب
archive.org بتاع التطبيق** (`mahmoudnagy486`)، والتطبيق بيقرا النسخة دي بس. لو المصدر
شال حاجة، حاجتنا بتفضل موجودة.

## المراحل

```bash
python3 quraa/tools/radio/pickup.py fetch   # تنزيل قوايم الـAPI
python3 quraa/tools/radio/pickup.py plan    # الجديد بس، مقارنة بالداتا المنشورة
python3 quraa/tools/radio/pickup.py copy    # تنزيل الصوت + رفعه نسخة على archive.org
python3 quraa/tools/radio/pickup.py build   # كتابة ملفات الداتا من اللي اتنسخ
```

- `plan` بيقارن بـ`ref` (مرجع الصوت في الـAPI) و`id`، فمفيش تكرار حتى لو اشتغلت كذا مرة.
- `copy` بيرفع على archive.org بالـS3 API، ومحتاج `IA_ACCESS_KEY` و`IA_SECRET_KEY`.
  بعد كل رفع بيتأكد إن رابط التحميل ٢٠٠ وصوته حقيقي.
- `build` بيكتب التسجيلات في صفحة القارئ (`data/radio/<slug>/page-1.json`) باسم
  السورة، وبيضيف الحلقات لأقسامها. مابيلمسش أي سجل موجود.

## التشغيل التلقائي

`.github/workflows/quraa-radio.yml` بيشتغل كل ١٠ دقايق: سحب، تخطيط، نسخ عدد صغير،
بناء، ثم commit وpush. من غير مفاتيح archive.org بيكمل لحد التخطيط وبس، وبيقول
في اللوج إن النسخ متوقف.
