# تطبيق «ريموت» — حزمة الويب ١٫٢

تطبيق ريموت IR أوفلاين. كل حاجة جوه الحزمة، مفيش نت ولا حساب ولا API.

## نسخة التغليف المطلوبة
- versionName: **1.2**
- versionCode: **3**
- اسم التطبيق: **ريموت**

## الملفات
```
index.html   الشاشة (HTML + CSS)
app.js       منطق التطبيق (أقسام، بحث، أجهزة، ريموت، مسح، إعدادات)
ircode.js    مولّد نبضات احتياطى للبروتوكولات القليلة اللى مش متحسبة مسبقًا
data.js      فهرس المكتبة: ١٣٣٩ ريموت · ٢٧٣ ماركة (شاشات ٨٧٦ · رسيفرات ٤٤٢ · تكييفات ٢١)
d/*.js       ٢٩٣ ملف أكواد — كل ملف لماركة/نوع، بيتحمّل عند الحاجة (مش كله فى الذاكرة)
irdata.js    نبضات محسوبة مسبقًا (٩٤٣٦ كود) — بيتحمّل مرة واحدة عند أول إرسال
acmeta.js    فهرس التكييفات: ٤٢٤ موديل · ١٤٧ ماركة
acdata.js    أكواد التكييفات (١٦٣٩٥ كود) — بيتحمّل عند فتح تكييف
famdata.js   عائلات المسح
skybase.js   ريموت «سكاى لاين» الجاهز
fonts/       Amiri + كوفى/نسخ/سانس عريضة
```

## مطلوب من الغلاف (زى ١٫١ بالحرف)
0. إذن `android.permission.TRANSMIT_IR`.
1. WebView يفتح `file:///android_asset/index.html` مع `javaScriptEnabled` و`domStorageEnabled` و`allowFileAccess` وRTL.
2. جسر `IRBridge` بنفس التوقيعات (`hasEmitter`, `model`, `transmit(int carrierHz, String patternJson)`) و`@JavascriptInterface` على الميثود.
3. **مهم:** كل ملفات `d/` لازم تتحط كـ assets جنب الصفحة بنفس المسار النسبى `d/xxx.js`، وكذلك `irdata.js` و`acdata.js` و`acmeta.js` و`fonts/`.
4. مفيش أذونات تانية. مفيش إنترنت.

## المصادر
- Flipper-IRDB (CC0)
- irdb — Simon Peter and contributors (https://github.com/probonopd/irdb)
- SmartIR (MIT) لأكواد التكييفات
- نبضات محسوبة بـ IrpTransmogrifier من قاعدة IrpProtocols
