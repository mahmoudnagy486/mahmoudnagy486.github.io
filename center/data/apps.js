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
    description: "٤٤١ قارئًا · استماع وتحميل لكل سورة، مصحف كامل ١١٤ سورة لكل قارئ، وزر تحميل ZIP لكل مقرىء وقسم.",
    version: "1.1.27",
    updated: "2026-12-21",
    sizeBytes: 1321689,
    downloadUrl: "https://mahmoudnagy486.github.io/quraa/quraa-latest.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/quraa/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "المكتبة الشاملة",
    kind: "دين",
    icon: "assets/sidna-icon-192.png",
    description: "٤٩٬٥٥٢ حديث من ١٥ كتابًا، وقاموس غريب الحديث، وشبهات العقيدة، وأذكار وتفسير وفقه وسيرة.",
    version: "14.184",
    updated: "2026-12-19",
    sizeBytes: 33686697,
    downloadUrl: "https://sirat-packs.surge.sh/hadith/al-maktaba-14.184.apk",
    downloadLabel: "تحميل",
    webUrl: "https://sirat-packs.surge.sh/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "خدمات المنزل",
    kind: "صيانة",
    icon: "assets/homecare-icon-192.png",
    description: "٦٤٥ موضوع صيانة وإصلاح للبيت والأجهزة (٣٤٥ كمبيوتر) + «عندك إيه في البيت» و٦٤٠ وصفة.",
    version: "1.9.3",
    updated: "2026-12-19",
    sizeBytes: 5737820,
    downloadUrl: "https://mahmoudnagy486.github.io/homecare/homecare-1.9.3.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/homecare/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "شغلى",
    kind: "وظايف",
    icon: "assets/shaghly-icon-192.png",
    description: "وظايف المخازن والمشتريات في الخليج ومصر، عربية بالكامل، ومن تقديمك بيتسجل.",
    version: "1.4.18",
    updated: "2026-12-19",
    sizeBytes: 1686143,
    downloadUrl: "https://shaghly-data2.surge.sh/app/shaghly.apk",
    downloadLabel: "تحميل",
    webUrl: "https://shaghly-data2.surge.sh/app/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "شفاء",
    kind: "صحة",
    icon: "assets/shafa-icon-192.png",
    description: "٢٩٤ مرضًا و١٦٥ دواءً و٣٢ عشبة، استشارة تفاعلية، وفاحص تداخلات — يشتغل أوفلاين.",
    version: "0.4.71",
    updated: "2026-12-19",
    sizeBytes: 5114205,
    downloadUrl: "https://mahmoudnagy486.github.io/apps/shafa/shafa-0.4.71.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/apps/shafa/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "راوتر البيت",
    kind: "شبكة",
    icon: "assets/routermate-icon-192.png",
    description: "للتحكم في شبكة البيت وإعدادات الراوتر من الموبايل.",
    version: "1.8.0",
    updated: "2026-12-19",
    sizeBytes: 944972,
    downloadUrl: "https://mahmoudnagy486.github.io/apps/routermate/RouterMate-1.8.0.apk",
    downloadLabel: "تحميل"
  },
  {
    name: "مخازن",
    kind: "مرجع المخازن والمقابلات",
    icon: "assets/makhazen-icon-192.png",
    description: "١١ قسم و٢٧٣ درسًا: الأساسيات والدورة المستندية، ١٨ نوع مخزن (منها الزجاج والألومنيوم والأدوية والأغذية والكيماويات والتجارة الإلكترونية)، الحسابات والمؤشرات، الجرد، الأنظمة، السلامة، المصطلحات، وقسمين منفصلين لأمين المخزن ومراقب المخزون. في كل نوع مخزن: شغل الدورين منفصلين. وفي آخر كل فصل اختبار يشرح الغلط ويرجعك للجزء اللي فيه الإجابة.",
    version: "5.25",
    updated: "2026-12-21",
    sizeBytes: 7368705,
    downloadUrl: "https://mahmoudnagy486.github.io/makhazen/makhazen.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/makhazen/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "ريموت",
    kind: "أدوات",
    icon: "assets/remote-icon-192.png",
    description: "٥٥٢ ريموت لشاشات وتكييفات (١٤٧ ماركة) ورسيفرات، بحث في الماركات وأجهزتى — يشتغل أوفلاين.",
    version: "1.1",
    updated: "2026-12-21",
    sizeBytes: 1922842,
    downloadUrl: "https://mahmoudnagy486.github.io/remote/remote-1.1.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/remote/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "مايكروسوفت",
    kind: "تعليم",
    icon: "assets/microsoft-icon-192.png",
    description: "إكسيل ووورد وباور بوينت والمخازن — ٢١٣ درس بتصميم جديد: خريطة مراحل ومستويات واختبارات وشارات.",
    version: "2.2",
    updated: "2026-12-21",
    sizeBytes: 2685926,
    downloadUrl: "https://mahmoudnagy486.github.io/microsoft/microsoft.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/microsoft/",
    webLabel: "فتح التطبيق"
  },
  {
    name: "كابتن",
    kind: "رياضة",
    icon: "assets/captain-icon-192.png",
    description: "٧٢ تمرين للبيت والجيم بخطة ومستويات، مع مجسّم ثلاثي الأبعاد للحركة وشرح لكل تمرين.",
    version: "1.0.0",
    updated: "2026-12-21",
    sizeBytes: 1964556,
    downloadUrl: "https://mahmoudnagy486.github.io/captain/captain-1.0.apk",
    downloadLabel: "تحميل",
    webUrl: "https://mahmoudnagy486.github.io/captain/",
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
