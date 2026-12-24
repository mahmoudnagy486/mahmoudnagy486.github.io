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
    description: "٤٤١ قارئًا · استماع وتحميل لكل سورة، إشعار تشغيل مزخرف وأيقونة جديدة. الجديد: أيقونة شريط حالة أحادية اللون، صفحة ساعة الأرشيف شغالة، أسماء القراء متصححة، وتسجيلات المصحف الكامل اتشالت من الراديو.",
    version: "1.1.101",
    versionCode: 116,
    updated: "2026-12-24",
    sizeBytes: 2296291,
    sha256: "6c73aeaf2b57bb0784a144bd7ec9ea8d9de48d1343b09e8a93ae1e8090e61fb6",
    downloadUrl: "https://mahmoudnagy486.github.io/quraa/quraa-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/quraa/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "المكتبة الشاملة",
    kind: "دين",
    icon: "assets/sidna-icon-192.png",
    description: "٤٩٬٥٥٢ حديث من ١٥ كتابًا، وقاموس غريب الحديث، وشبهات العقيدة، وأذكار وتفسير وفقه وسيرة. الجديد: المعنى العام بقى في تسع كتب كاملة — البخاري، مسلم، أبو داود، الترمذي، النسائي، الموطأ، الشمائل، الدارمي، ابن ماجه — وكمان السند بيظهر ويختفي بالضغط، والإشعارات على الفقه والتفسير والحديث والعقيدة.",
    version: "14.194",
    versionCode: 325,
    updated: "2026-12-24",
    sizeBytes: 40130401,
    sha256: "1c816c1b50941c239d311c2f29c00115b4de58c230fb01fa96f13e25d658ee2b",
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
    downloadUrl: "https://mahmoudnagy486.github.io/homecare/homecare-1.9.5.apk",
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
    downloadUrl: "https://mahmoudnagy486.github.io/apps/shafa/shafa-0.4.72.apk",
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
    downloadUrl: "https://mahmoudnagy486.github.io/apps/routermate/RouterMate-1.8.1.apk",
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
    downloadUrl: "https://mahmoudnagy486.github.io/apps/microsoft/microsoft.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/microsoft/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "DM",
    kind: "أدوات",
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
    downloadUrl: "https://mahmoudnagy486.github.io/apps/kegel/kegel-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/apps/kegel/",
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
