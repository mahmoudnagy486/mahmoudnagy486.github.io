/* بيانات التطبيقات — كل تطبيق عنصر في المصفوفة دي.
   مسار التحميل ثابت لكل تطبيق: نفس الملف بيتبدّل لما تنزل نسخة جديدة، مفيش نسخ قديمة على الموقع.
   الحقول: name, kind (اختياري), description, version, updated (سنة-شهر-يوم),
   downloadUrl (اختياري), downloadLabel (اختياري), webUrl (اختياري), webLabel (اختياري), sizeBytes (اختياري), mark (اختياري),
   moreParagraphs (اختياري: فقرات زيادة تحت الوصف), notesTitle وnotes (اختياري: بلوك تنبيهات صغير جوه البطاقة),
   icon (اختياري: مسار أيقونة مربعة تتحط بدل أول حرف من الاسم) */

window.APPS = [
  {
    name: "قراء مصر",
    kind: "دين",
    icon: "assets/quraa-icon-192.png",
    description: "٤٤١ قارئًا · استماع وتحميل لكل سورة، إشعار تشغيل مزخرف وأيقونة جديدة. الجديد: عدادات الأقسام والقوايم بقت مطابقة للفهرس، وصفحة «مصحف طويل»، ورسالة واضحة للينك القارئ القديم. الجديد: إشعار تشغيل واحد متزامن مع المشغل، والمحرك ما بيعيدش المحاولة للأبد.",
    version: "1.1.108",
    versionCode: 123,
    updated: "2026-12-26",
    sizeBytes: 2312746,
    sha256: "8f1939251fd99284522e8167d1d2d77ffff0e7fd74f3e1336f53496a441133bb",
    downloadUrl: "https://mahmoudnagy486.github.io/quraa/quraa-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/quraa/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "الجامع",
    kind: "دين",
    icon: "assets/jamea-icon-192.png",
    description: "٧٤٬٦٨٠ فتوى صوتية في ١٦ قسمًا — واسم كل مقطع هو السؤال — ومعاها المصحف والراديو والأدعية والابتهالات. الجديد: بحث فوري في كل الفتاوى، والفتاوى بتفتح على طول، والصوت رجع يشتغل.",
    version: "1.3.9",
    versionCode: 24,
    updated: "2026-12-25",
    sizeBytes: 2575777,
    sha256: "9bca220ce8fae5a3a42ca5e89c5d0828ca0c985c476b3cce0bdd929f176ba122",
    downloadUrl: "https://mahmoudnagy486.github.io/apps/jamea/jamea-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/apps/jamea/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "المكتبة الشاملة",
    kind: "دين",
    icon: "assets/sidna-icon-192.png",
    description: "٤٩٬٥٥٢ حديث من ١٥ كتابًا، وقاموس غريب الحديث، وشبهات العقيدة، وأذكار وتفسير وفقه وسيرة. الجديد: فتح أبواب الفقه بقى فوري (قايمة الدروس بتظهر على طول)، وصور الهيئات في دروس «أسرار الصلاة». الجديد: شاشة «تشغيل التنبيهات في الخلفية» بتوريك خطوات موبايلك بالظبط عشان التنبيهات توصل من غير ما تفتح التطبيق.",
    version: "14.203",
    versionCode: 334,
    updated: "2026-12-26",
    sizeBytes: 40344007,
    sha256: "9d71f8ffc3195a62bdc07c9fe1bd0a0338aff80cc5c34fc140b19d0ac4d75d5c",
    downloadUrl: "https://mahmoudnagy486.github.io/apps/sidna/sidna-al-nabi.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/apps/sidna/web/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "خدمات المنزل",
    kind: "صيانة",
    icon: "assets/homecare-icon-192.png",
    description: "٦٤٥ موضوع صيانة وإصلاح للبيت والأجهزة (٣٤٥ كمبيوتر) + «عندك إيه في البيت» و٦٤٠ وصفة.",
    version: "1.9.5",
    versionCode: 28,
    updated: "2026-12-24",
    sizeBytes: 5725546,
    sha256: "729be49ded0b367bf40e3e53849dd6f74e57bd8d0690c9c21b0528b96295f4fd",
    downloadUrl: "https://mahmoudnagy486.github.io/homecare/homecare-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/homecare/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "شغلى",
    kind: "وظايف",
    icon: "assets/shaghly-icon-192.png",
    description: "وظايف المخازن والمشتريات في الخليج ومصر، عربية بالكامل، ومن تقديمك بيتسجل.",
    version: "1.4.21",
    versionCode: 41,
    updated: "2026-12-24",
    sizeBytes: 1739628,
    sha256: "6372083545949a7b1daebd8596a6cb874ad527949d12c2521786a974abe238cf",
    downloadUrl: "https://mahmoudnagy486.github.io/shaghly/app/shaghly.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/shaghly/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "شفاء",
    kind: "صحة",
    icon: "assets/shafa-icon-192.png",
    description: "٢٩٤ مرضًا و١٦٥ دواءً و٣٢ عشبة، استشارة تفاعلية، وفاحص تداخلات — يشتغل أوفلاين.",
    version: "0.4.72",
    versionCode: 47101,
    updated: "2026-12-22",
    sizeBytes: 5101917,
    sha256: "39380f3d5521dd9af363bb25f173a6f118a20e872fd6bc4101b2df86efae1d9e",
    downloadUrl: "https://mahmoudnagy486.github.io/apps/shafa/shafa-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/apps/shafa/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "راوتر البيت",
    kind: "شبكة",
    icon: "assets/routermate-icon-192.png",
    description: "للتحكم في شبكة البيت وإعدادات الراوتر من الموبايل.",
    version: "1.8.1",
    versionCode: 29,
    updated: "2026-12-22",
    sizeBytes: 949044,
    sha256: "f0eec51d1cc1004607da60132b24196259ec3bdd049cf23d76ac159bd6dd8a15",
    downloadUrl: "https://mahmoudnagy486.github.io/apps/routermate/routermate-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/apps/routermate/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "مخازن",
    kind: "مرجع المخازن والمقابلات",
    icon: "assets/makhazen-icon-192.png",
    description: "١١ قسم و٢٧٣ درسًا: الأساسيات والدورة المستندية، ١٨ نوع مخزن (منها الزجاج والألومنيوم والأدوية والأغذية والكيماويات والتجارة الإلكترونية)، الحسابات والمؤشرات، الجرد، الأنظمة، السلامة، المصطلحات، وقسمين منفصلين لأمين المخزن ومراقب المخزون. في كل نوع مخزن: شغل الدورين منفصلين. وفي آخر كل فصل اختبار يشرح الغلط ويرجعك للجزء اللي فيه الإجابة.",
    version: "5.31.6",
    versionCode: 115,
    updated: "2026-12-24",
    sizeBytes: 8145155,
    sha256: "5e76ea186bbae907b347aa85c32955aaab53c0e08b73be691e91b6fa2ae3d35e",
    downloadUrl: "https://mahmoudnagy486.github.io/makhazen/makhazen.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/makhazen/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "مايكروسوفت",
    kind: "تعليم",
    icon: "assets/microsoft-icon-192.png",
    description: "إكسيل ووورد وباور بوينت والمخازن — ٢١٣ درس بتصميم جديد: خريطة مراحل ومستويات واختبارات وشارات.",
    version: "2.4",
    versionCode: 9,
    updated: "2026-12-24",
    sizeBytes: 2681842,
    sha256: "3d56fa6c95d6291bb7e114747aaf95982b09864bb75903a27457451a51bd5dc0",
    downloadUrl: "https://mahmoudnagy486.github.io/apps/microsoft/microsoft.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/microsoft/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "DM",
    kind: "أدوات",
    icon: "assets/dm-icon-192.png",
    description: "متصفح ومُنزّل: مفيش صفحة بتفتح لوحدها، ومفيش إعلان بيتبعت أصلًا، وبيكمّل التحميل بعد القطع.",
    version: "2.0",
    versionCode: 31,
    updated: "2026-12-24",
    sizeBytes: 418624,
    sha256: "ab02f49b9fe5780e6374b6a622cebc3d869c9853629b86269349503e99a9e631",
    downloadUrl: "https://mahmoudnagy486.github.io/dm/dm-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/dm/app/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "كيجل",
    kind: "صحة",
    icon: "assets/shadd-icon-192.png",
    description: "تمارين قاع الحوض بتوقيت مضبوط: ١١ برنامج بوضع نايم وقاعد وواقف، شدّات طويلة وسريعة وسيبان، مدرب جوه التطبيق بيعرض الحركة (شدّ · استنى · سيب) على كل وضع، ومساندة لقاع الحوض.",
    version: "1.2.1",
    versionCode: 4,
    updated: "2026-12-23",
    sizeBytes: 1509947,
    sha256: "9590e99dbf7f3cc896cc4f5e9d5e1567b27558d96582dafd218ec86f08a6990c",
    downloadUrl: "https://mahmoudnagy486.github.io/apps/kegel/kegel-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/apps/kegel/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "سكانر",
    kind: "أدوات",
    icon: "assets/scanner-icon-192.png",
    description: "ماسح مستندات: تصوير وقص أوتوماتيك، PDF، واستخراج نص عربي وإنجليزي أوفلاين — من غير إعلانات ولا علامة مائية. نسخة أولى (تجريبي). لو عندك النسخة القديمة، شيلها وثبّت من جديد مرة واحدة.",
    version: "1.4.12",
    versionCode: 19,
    updated: "2026-12-26",
    sizeBytes: 4357156,
    sha256: "44e657a9539fdcbcc775f19ed3764b14719d94f889f3c6f3d265e0f0edd94a06",
    downloadUrl: "https://mahmoudnagy486.github.io/apps/scanner/scanner-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/apps/scanner/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "مصروفاتى",
    kind: "حسابات",
    icon: "assets/masrofaty-icon-192.png",
    description: "دفتر حسابات إلكتروني: مشترياتك ومدفوعاتك مع كل تاجر، أرصدة بتتحسب لوحدها، كشف حساب لكل تاجر، مرتجعات ومواعيد سداد وتنبيهات، مصروفات ودخل بتصنيفات وميزانية شهرية، تقارير وتصدير PDF وExcel، وقفل برقم سري — كله شغال بدون إنترنت والبيانات على جهازك.",
    version: "1.0.3",
    versionCode: 4,
    updated: "2026-12-26",
    sizeBytes: 166034,
    sha256: "c75bb335e8b29cbfe52e340fe8359c16a1d14f710736536737509219b5a7c98f",
    downloadUrl: "https://mahmoudnagy486.github.io/apps/masrofaty/masrofaty-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/apps/masrofaty/",
    webLabel: "فتح التطبيق"
  }

];

window.KEYS_FILE = {
  file: "apps-keys.7z",
  path: "../apps/keys/apps-keys.7z"
};

/* مدخل «ملفات التطبيقات» في المركز — بطاقة زي بطاقات التطبيقات بالظبط،
   وبتتنفّذ من البيانات عشان تتغير من غير ما نلمس الشكل. */
window.FILES_ENTRY = {
  name: "ملفات التطبيقات",
  kind: "APK · سورس · مفاتيح",
  description: "كل ملفات التطبيقات في مكان واحد: ملف التثبيت، السورس كود، ومفتاح التوقيع — كل تطبيق في بلوك لوحده، ومعه النسخة والتاريخ والحجم.",
  href: "../files/",
  cta: "افتح ملفات التطبيقات"
};
