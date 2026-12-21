/* بيانات التمارين والخطط */
window.DATA = (function () {
  var M = FIG.MUS;
  function E(o) {
    o.m = o.m || []; o.s = o.s || []; o.cues = o.cues || []; o.bad = o.bad || [];
    o.sets = o.sets || 3; o.rest = o.rest || 60; o.lvl = o.lvl || 1;
    return o;
  }

  var EX = [
    /* ================= البيت ================= */
    E({ id: 'pushup', n: 'الضغط', sec: 'home', pat: 'pushup', m: ['chest'], s: ['triceps', 'delts', 'abs'], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '10-15', rest: 60,
      cues: ['إيديك أوسع من كتفك بشبر، والصوابع مفرودة', 'جسمك خط مستقيم من الكتف للكعب، ومتكسرش من الوسط', 'انزل لحد ما صدرك يبقى قريب من الأرض', 'اطلع بضغط من صدرك مش من رقبتك'],
      bad: ['رفع المؤخرة لفوق', 'نزول نص حركة'],
      breath: 'اشهق وانت نازل، وازفر وانت طالع', note: 'لو صعب عليك ابدأ بالضغط على الركب أو مائل على كنبة.' }),
    E({ id: 'pushup-incline', n: 'الضغط المائل', sec: 'home', pat: 'pushup', m: ['chest'], s: ['triceps', 'delts'], lvl: 1, eq: 'كرسى', type: 'reps', reps: '12-15',
      cues: ['حط إيديك على كنبة أو كرسى ثابت', 'كل ما الجسم يبقى أعلى التمرين يبقى أسهل', 'نفس قواعد الضغط: جسم مستقيم ومتكسرش'],
      bad: ['الكرسى يتحرك', 'تقريب صدرك من الإيد'],
      breath: 'شهيق نازل، زفير طالع', note: 'أسهل بداية لو لسه مش قادر على الضغط الأرضى.' }),
    E({ id: 'pushup-decline', n: 'الضغط ورجلك مرفوعة', sec: 'home', pat: 'pushup', m: ['chest', 'delts'], s: ['triceps', 'abs'], lvl: 3, eq: 'كرسى', type: 'reps', reps: '8-12',
      cues: ['حط رجليك على كرسى وإيديك على الأرض', 'الجسم خط واحد، متطلعش وسطك', 'انزل ببطء 3 ثوانى'],
      bad: ['نزول سريع', 'ثنى الرجل'],
      breath: 'شهيق نازل، زفير طالع', note: 'بيزود الحمل على أعلى الصدر والكتف.' }),
    E({ id: 'pushup-wide', n: 'الضغط الواسع', sec: 'home', pat: 'pushup', m: ['chest'], s: ['delts'], lvl: 2, eq: 'بدون أدوات', type: 'reps', reps: '10-12',
      cues: ['إيديك أوسع من كتفك بكتير (زاوية ٩٠° من الكوع)', 'متفتحش إيديك أكتر من كده علشان كتفك', 'الصدر هو اللى بينزل'],
      bad: ['فتح الإيد بزيادة', 'الكوع طالع لبره ٩٠°'],
      breath: 'شهيق نازل، زفير طالع', note: '' }),
    E({ id: 'pushup-diamond', n: 'الضغط الماسى', sec: 'home', pat: 'pushup', m: ['triceps', 'chest'], s: ['delts'], lvl: 3, eq: 'بدون أدوات', type: 'reps', reps: '8-12',
      cues: ['قرّب إيديك تحت صدرك والصوابع تلمس بعض (شكل ماسى)', 'الكوع يبقى جنب جسمك', 'انزل لصدرك واطلع'],
      bad: ['فتح الكوع للجنب', 'البطء الزيادة فى النزول'],
      breath: 'شهيق نازل، زفير طالع', note: 'أحسن تمرين ترايسبس من غير أوزان.' }),
    E({ id: 'pushup-knee', n: 'الضغط على الركب', sec: 'home', pat: 'pushup', m: ['chest'], s: ['triceps'], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '12-15',
      cues: ['اتكئ على ركبك وارفع سمانتك لفوق', 'جسمك من الركبة للكتف خط مستقيم', 'انزل بصدرك ناحية الأرض'],
      bad: ['رفع المؤخرة', 'ثنى الوسط'],
      breath: 'شهيق نازل، زفير طالع', note: 'بداية كويسة لو الضغط العادى صعب.' }),
    E({ id: 'squat-bw', n: 'السكوات', sec: 'home', pat: 'squat', m: ['quads', 'glutes'], s: ['hamstrings', 'abs'], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '15-20',
      cues: ['رجليك بعرض كتفك وسنانك لبره شوية', 'انزل كأنك بتقعد على كرسى، والوزن على كعبك', 'ركبتك تمشى فى اتجاه سنانك ومتعديش مشط رجلك', 'انزل لحد ما فخدك يبقى موازى الأرض'],
      bad: ['رفع الكعب', 'الركبة تدخل لجوه', 'تقويس الضهر'],
      breath: 'شهيق نازل، زفير طالع', note: 'أهم تمرين للرجل، وبيشتغل على المؤخرة كمان.' }),
    E({ id: 'squat-bulgarian', n: 'السكوات البلغارى', sec: 'home', pat: 'lunge', m: ['quads', 'glutes'], s: ['hamstrings', 'abs'], lvl: 3, eq: 'كرسى', type: 'reps', reps: '10-12',
      cues: ['حط مشط رجل واحدة على كرسى وراك', 'الرجل اللى قدام هى اللى شايلة، وانزل بيها', 'جسمك ثابت ومتمايلش للجنب'],
      bad: ['الركبة الأمامية بتعدى الصوابع بكتير', 'الكرسى بعيد أو قريب أوى'],
      breath: 'شهيق نازل، زفير طالع', note: 'تمرين قوى جداً للفخذ والمؤخرة برجل واحدة.' }),
    E({ id: 'lunge-bw', n: 'الطعن (لانجز)', sec: 'home', pat: 'lunge', m: ['quads', 'glutes'], s: ['hamstrings'], lvl: 2, eq: 'بدون أدوات', type: 'reps', reps: '10-12 لكل رجل',
      cues: ['خطوة لقدام مسافتها كويسة', 'انزل بالركبة الخلفية لفوق شوية عن الأرض', 'الركبة الأمامية فوق الكعب', 'ارجع لوضعك بالدفع من الرجل الأمامية'],
      bad: ['الركبة الأمامية لقدام بزيادة', 'الميل بالجسم لقدام'],
      breath: 'شهيق نازل، زفير طالع', note: '' }),
    E({ id: 'bridge', n: 'جسر المؤخرة', sec: 'home', pat: 'bridge', m: ['glutes'], s: ['hamstrings', 'lowerback'], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '15-20',
      cues: ['استلقى على ضهرك وركبك مثنية والكعب قريب من مؤخرتك', 'ارفع وسطك واقبض المؤخرة بقوة فوق', 'ثانية واحدة فوق وانزل بالراحة'],
      bad: ['الرفع بالضهر مش بالمؤخرة', 'فتح الركب للجنب'],
      breath: 'ازفر وانت طالع، اشهق وانت نازل', note: 'مفيد جداً لو بتقعد كتير على مكتب.' }),
    E({ id: 'bridge-single', n: 'جسر المؤخرة برجل واحدة', sec: 'home', pat: 'bridge', m: ['glutes'], s: ['hamstrings', 'abs'], lvl: 2, eq: 'بدون أدوات', type: 'reps', reps: '10-12 لكل رجل',
      cues: ['ارفع رجل واحدة لفوق وممدودة', 'اطلع بوسطك بالرجل التانية بس', 'ميلش وسطك ناحية جنب'],
      bad: ['ميل الحوض', 'الرجل المرفوعة تنزل'],
      breath: 'ازفر طالع، اشهق نازل', note: '' }),
    E({ id: 'wall-sit', n: 'القعدة على الحيطة', sec: 'home', pat: 'squat', m: ['quads'], s: ['glutes', 'abs'], lvl: 1, eq: 'بدون أدوات', type: 'time', reps: '30-60 ثانية',
      cues: ['ضهرك ملزوق فى الحيطة بالكامل', 'فخدك موازى الأرض والركبة ٩٠°', 'اقبض بطنك واتنفس عادى'],
      bad: ['الركبة أقل من ٩٠°', 'الضهر بعيد عن الحيطة'],
      breath: 'تنفس عادى ومنتظم', note: 'تمرين ثبات بيحرق فى الفخذ.' }),
    E({ id: 'calf-raise', n: 'رفع السمانة', sec: 'home', pat: 'calf', m: ['calves'], s: [], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '20-25',
      cues: ['قف مستند على حاجة لو محتاج توازن', 'اطلع على مشط رجلك لأعلى نقطة', 'اقف ثانية فوق وانزل ببطء'],
      bad: ['نط من غير تحكم', 'حركة نص حركة'],
      breath: 'ازفر طالع، اشهق نازل', note: 'تقدر تعمله على سلم علشان مدى أكبر.' }),
    E({ id: 'step-up', n: 'الطلوع على كرسى', sec: 'home', pat: 'lunge', m: ['quads', 'glutes'], s: ['calves'], lvl: 2, eq: 'كرسى', type: 'reps', reps: '10-12 لكل رجل',
      cues: ['كرسى ثابت مش عالى أوى (ارتفاع الركبة)', 'اطلع بالرجل اللى فوق من غير ما تدفع باللى تحت', 'انزل ببطء'],
      bad: ['الدفع بالرجل الأرضية', 'الكرسى يتحرك'],
      breath: 'ازفر طالع، اشهق نازل', note: '' }),
    E({ id: 'superman', n: 'سوبرمان', sec: 'home', pat: 'superman', m: ['lowerback'], s: ['glutes', 'hamstrings', 'traps'], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '12-15',
      cues: ['استلقى على بطنك وإيديك ممدودة لقدام', 'ارفع إيديك ورجليك مع بعض عن الأرض', 'اقبض ضهرك وثانية فوق وانزل'],
      bad: ['رفع الرقبة لفوق بزيادة', 'هز الجسم بسرعة'],
      breath: 'ازفر وانت طالع', note: 'مهم جداً لتقوية أسفل الظهر لو بتشتغل واقف.' }),
    E({ id: 'towel-row', n: 'السحب بالمنشفة', sec: 'home', pat: 'row', m: ['lats'], s: ['biceps', 'lowerback'], lvl: 1, eq: 'منشفة', type: 'reps', reps: '12-15',
      cues: ['اربط منشفة فى مقبض باب ثابت', 'اتكئ للخلف شوية وجسمك ممدود', 'اسحب المنشفة ناحية صدرك وضموا كتفك'],
      bad: ['سحب بالإيد لوحدها', 'تقويس الضهر'],
      breath: 'ازفر مسحوب، اشهق ممدود', note: 'بديل كويس جداً للعقلة لو مفيش بار.' }),
    E({ id: 'prone-ytw', n: 'رفرفة الظهر (Y-T-W)', sec: 'home', pat: 'superman', m: ['traps', 'lowerback'], s: ['delts'], lvl: 2, eq: 'بدون أدوات', type: 'reps', reps: '10 لكل وضع',
      cues: ['على بطنك، ارفع إيديك على شكل Y وبعدين T وبعدين W', 'الحركة من الكتف مش من الرقبة', 'ببطء وبتحكم'],
      bad: ['رفع الرقبة', 'سرعة'],
      breath: 'تنفس منتظم', note: 'بيصلح انحناء الكتف اللى بتيجى من الجلوس.' }),
    E({ id: 'pike-pushup', n: 'الضغط البايك', sec: 'home', pat: 'pushup', m: ['delts'], s: ['triceps', 'traps'], lvl: 3, eq: 'بدون أدوات', type: 'reps', reps: '8-12',
      cues: ['اعمل شكل V مقلوب بوسطك لفوق', 'انزل براسك ناحية الأرض بين إيديك', 'ضهرك يبقى مفرود'],
      bad: ['الوسط ينزل', 'الراس تلمس الأرض'],
      breath: 'شهيق نازل، زفير طالع', note: 'أقرب حاجة لضغط الكتف من غير أوزان.' }),
    E({ id: 'lateral-bottle', n: 'رفرفة جانبية بزجاجات', sec: 'home', pat: 'lateral', m: ['delts'], s: ['traps'], lvl: 1, eq: 'زجاجات مياه', type: 'reps', reps: '12-15',
      cues: ['امسك زجاجتين مياه وارفعهم للجنب', 'ارفع لحد مستوى الكتف بالظبط', 'الكوع ميل خفيف ومتفردوش'],
      bad: ['الرفع أعلى من الكتف', 'هز الجسم للرفع'],
      breath: 'ازفر طالع، اشهق نازل', note: 'املا الزجاجات مياه أو رمل حسب مستواك.' }),
    E({ id: 'front-raise-bottle', n: 'رفرفة أمامية', sec: 'home', pat: 'frontraise', m: ['delts'], s: ['chest'], lvl: 1, eq: 'زجاجات مياه', type: 'reps', reps: '12-15',
      cues: ['ارفع إيدك ممدودة لقدام لحد مستوى الكتف', 'متحركش وسطك', 'انزل ببطء'],
      bad: ['تقويس الضهر', 'الرفع بالزخم'],
      breath: 'ازفر طالع', note: '' }),
    E({ id: 'chair-dip', n: 'الترايسبس على كرسى', sec: 'home', pat: 'dip', m: ['triceps'], s: ['chest', 'delts'], lvl: 2, eq: 'كرسى', type: 'reps', reps: '10-15',
      cues: ['حط إيديك على حرف الكرسى وصوابعك لقدام', 'جسمك قريب من الكرسى', 'انزل لحد ما الكوع يبقى ٩٠°'],
      bad: ['الكرسى بعيد عن الجسم', 'نزول عميق أوى يضر الكتف'],
      breath: 'شهيق نازل، زفير طالع', note: 'لو حسيت بوجع فى الكتف وقف وقلل المدى.' }),
    E({ id: 'towel-curl', n: 'البايسبس بالمنشفة', sec: 'home', pat: 'curl', m: ['biceps'], s: ['forearms'], lvl: 1, eq: 'منشفة', type: 'reps', reps: '12-15',
      cues: ['حط رجلك على طرف المنشفة وامسك الطرف التانى', 'اسحب لأعلى مع مقاومة من رجلك', 'الكوع ثابت جنب جسمك'],
      bad: ['تحريك الكوع', 'استخدام الضهر'],
      breath: 'ازفر وانت بتسحب', note: '' }),
    E({ id: 'plank', n: 'بلانك', sec: 'home', pat: 'plank', m: ['abs'], s: ['lowerback', 'delts'], lvl: 1, eq: 'بدون أدوات', type: 'time', reps: '30-60 ثانية',
      cues: ['اتكئ على كوعك ومشط رجلك', 'جسمك خط مستقيم من الراس للكعب', 'اقبض بطنك ومؤخرتك', 'متنزلش وسطك'],
      bad: ['الوسط ينزل', 'رفع المؤخرة لفوق', 'حبس النفس'],
      breath: 'تنفس عادى ومستمر', note: 'لو 30 ثانية صعب ابدأ 15 وزود 5 كل أسبوع.' }),
    E({ id: 'side-plank', n: 'بلانك جانبى', sec: 'home', pat: 'plank', m: ['obliques'], s: ['delts', 'abs'], lvl: 2, eq: 'بدون أدوات', type: 'time', reps: '20-40 ثانية لكل جنب',
      cues: ['اتكئ على كوعك وجنب رجلك', 'ارفع وسطك لفوق وجسمك خط واحد', 'متخليش وسطك ينزل'],
      bad: ['الحوض ينزل', 'ميل الجسم لقدام'],
      breath: 'تنفس عادى', note: 'بيشتغل على الجانبين اللى مابيشتغلوش فى البلانك العادى.' }),
    E({ id: 'crunch', n: 'كرنش', sec: 'home', pat: 'crunch', m: ['abs'], s: ['obliques'], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '15-20',
      cues: ['استلقى وركبك مثنية وإيديك جنب راسك مش وراها', 'اطلع بكتفك عن الأرض بالبطن', 'انزل ببطء من غير ما ترتخى خالص'],
      bad: ['شد الرقبة بالإيد', 'الطلوع كامل بقوة الرجل'],
      breath: 'ازفر وانت طالع', note: 'المدى قصير مش محتاج تطلع لركبتك.' }),
    E({ id: 'reverse-crunch', n: 'كرنش عكسى', sec: 'home', pat: 'legraise', m: ['abs'], s: ['hipflexors'], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '12-15',
      cues: ['استلقى وارفع ركبك لفوق', 'ارفع وسطك عن الأرض ناحية صدرك', 'انزل ببطء'],
      bad: ['الدفع بالإيد', 'الزخم'],
      breath: 'ازفر وانت بتلم', note: 'بيركز على الجزء السفلى من البطن.' }),
    E({ id: 'leg-raise', n: 'رفع الرجل', sec: 'home', pat: 'legraise', m: ['abs', 'hipflexors'], s: ['quads'], lvl: 2, eq: 'بدون أدوات', type: 'reps', reps: '10-15',
      cues: ['استلقى وإيديك جنبك أو تحت وسطك', 'ارفع رجليك ممدودة لحد ٩٠°', 'انزل ببطء ومتلمسش الأرض'],
      bad: ['تقويس أسفل الضهر', 'نزول سريع'],
      breath: 'ازفر طالع، اشهق نازل', note: 'لو أسفل ضهرك بيوجعك اثنى ركبك شوية.' }),
    E({ id: 'bicycle', n: 'الدراجة', sec: 'home', pat: 'twist', m: ['abs', 'obliques'], s: ['hipflexors'], lvl: 2, eq: 'بدون أدوات', type: 'reps', reps: '20 (10 لكل جنب)',
      cues: ['استلقى وارفع كتفك ورجلك', 'قرّب كوعك من الركبة المعاكسة', 'الحركة من الوسط وببطء'],
      bad: ['شد الرقبة', 'سرعة من غير تحكم'],
      breath: 'تنفس منتظم', note: '' }),
    E({ id: 'mountain-climber', n: 'متسلق الجبل', sec: 'home', pat: 'plank', m: ['abs', 'hipflexors'], s: ['delts', 'quads'], lvl: 2, eq: 'بدون أدوات', type: 'time', reps: '30-40 ثانية',
      cues: ['وضع البلانك وإيديك تحت كتفك', 'اسحب ركبتك ناحية صدرك بالتبادل', 'وسطك ثابت ومتنزلش'],
      bad: ['رفع المؤخرة', 'الوسط ينزل'],
      breath: 'تنفس سريع منتظم', note: 'بينفع كارديو وشد بطن فى نفس الوقت.' }),
    E({ id: 'russian-twist', n: 'اللفة الروسية', sec: 'home', pat: 'twist', m: ['obliques', 'abs'], s: ['hipflexors'], lvl: 2, eq: 'بدون أدوات', type: 'reps', reps: '20 (10 لكل جنب)',
      cues: ['اقعد وارفع رجلك شوية واتكئ للخلف', 'لف وسطك يمين وشمال', 'إيديك مع بعض وممكن تمسك زجاجة'],
      bad: ['اللف بالإيد لوحدها', 'تقويس الضهر'],
      breath: 'تنفس منتظم', note: '' }),
    E({ id: 'hollow-hold', n: 'هولو هولد', sec: 'home', pat: 'legraise', m: ['abs'], s: ['hipflexors', 'quads'], lvl: 3, eq: 'بدون أدوات', type: 'time', reps: '20-40 ثانية',
      cues: ['استلقى وارفع كتفك ورجلك عن الأرض', 'أسفل ضهرك ملزوق فى الأرض', 'إيديك ممدودة جنبك'],
      bad: ['أسفل الضهر يطلع عن الأرض', 'حبس النفس'],
      breath: 'تنفس قصير منتظم', note: 'تمرين ثبات قوى للبطن كلها.' }),
    E({ id: 'dead-bug', n: 'ديد باج', sec: 'home', pat: 'legraise', m: ['abs'], s: ['lowerback'], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '10 لكل جنب',
      cues: ['استلقى وارفع إيديك ورجلك لفوق', 'مد إيد واحدة ورجل معاكسة ببطء', 'أسفل ضهرك يفضل ملزوق'],
      bad: ['السرعة', 'خروج أسفل الضهر'],
      breath: 'ازفر وانت بتمد', note: 'أأمن تمرين بطن لو عندك مشكلة فى أسفل الضهر.' }),
    E({ id: 'bird-dog', n: 'بيرد دوج', sec: 'home', pat: 'superman', m: ['lowerback', 'glutes'], s: ['abs'], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '10 لكل جنب',
      cues: ['اتكئ على إيدك وركبك', 'مد إيد ورجل معاكسة وافردهم', 'جسمك يبقى ثابت من غير ميل'],
      bad: ['ميل الحوض', 'رفع الرجل أعلى من الضهر'],
      breath: 'تنفس منتظم', note: 'ممتاز لثبات الوسط وأسفل الضهر.' }),
    E({ id: 'burpee', n: 'بيربى', sec: 'home', pat: 'squat', m: ['quads', 'chest'], s: ['abs', 'delts', 'calves'], lvl: 3, eq: 'بدون أدوات', type: 'reps', reps: '8-12',
      cues: ['انزل بوسطك وحط إيديك على الأرض', 'ارمى رجلك للخلف لوضع البلانك', 'ارجع وقف واطلع بطنش', 'نط فى الآخر لو تقدر'],
      bad: ['الوسط ينزل فى البلانك', 'الهبوط على الركب'],
      breath: 'تنفس منتظم ومتوازى مع الحركة', note: 'تمرين كامل للجسم وحرق عالى، اعمله آخر التمرين.' }),
    E({ id: 'jumping-jack', n: 'نط الحبل الجانبى', sec: 'home', pat: 'lateral', m: ['delts', 'calves'], s: ['quads'], lvl: 1, eq: 'بدون أدوات', type: 'time', reps: '40 ثانية',
      cues: ['نط وافتح رجلك وإيديك للجنب', 'الهبوط على مشط رجلك براحة', 'خلى الركب ميل خفيف'],
      bad: ['الهبوط بقوة على الكعب', 'الركبة مقفولة'],
      breath: 'تنفس منتظم', note: 'تسخين ممتاز قبل أى تمرين.' }),
    E({ id: 'inchworm', n: 'دودة الأرض', sec: 'home', pat: 'pushup', m: ['abs', 'delts'], s: ['hamstrings', 'chest'], lvl: 1, eq: 'بدون أدوات', type: 'reps', reps: '8-10',
      cues: ['انزل من الوقوف وحط إيديك على الأرض', 'امشى بإيديك لحد وضع البلانك', 'ارجع بإيديك واقف تانى'],
      bad: ['ثنى الركبة بزيادة', 'الوسط ينزل'],
      breath: 'تنفس منتظم', note: 'تسخين كويس للجسم كله.' }),

    /* ================= الجيم ================= */
    E({ id: 'bench', n: 'بنش برس مستوى', sec: 'gym', pat: 'pushup', m: ['chest'], s: ['triceps', 'delts'], lvl: 2, eq: 'بار + بنش', type: 'reps', reps: '8-12', rest: 90,
      cues: ['امسك البار أوسع من كتفك شوية، والكوع تحت البار', 'ضم كتفك للخلف ولف بطنك لتحت شوية', 'نزل البار لحد منتصف صدرك بالراحة', 'اطلع بضغط من صدرك مش من كتفك'],
      bad: ['رفع المؤخرة عن البنش', 'فتح الكوع ٩٠° للجنب', 'البار ينزل على رقبتك'],
      breath: 'شهيق نازل، زفير طالع', note: 'استخدم قفشة أمان أو مساعد لو الوزن تقيل.' }),
    E({ id: 'bench-incline', n: 'بنش عالى', sec: 'gym', pat: 'press', m: ['chest', 'delts'], s: ['triceps'], lvl: 2, eq: 'بار + بنش', type: 'reps', reps: '8-12', rest: 90,
      cues: ['ارفع ظهر البنش ٣٠-٤٥°', 'نزل البار لأعلى صدرك', 'متفردش كتفك لفوق'],
      bad: ['زاوية عالية أوى تتحول لضغط كتف', 'نزول على الرقبة'],
      breath: 'شهيق نازل، زفير طالع', note: 'بيركز على أعلى الصدر.' }),
    E({ id: 'db-fly', n: 'فتح دمبل', sec: 'gym', pat: 'fly', m: ['chest'], s: ['delts'], lvl: 2, eq: 'دمبل', type: 'reps', reps: '10-15',
      cues: ['استلقى وامسك دمبل فوق صدرك، الكوع ميل خفيف', 'افتح إيديك للجنب لحد ما تحس بشد فى صدرك', 'ضم ببطء كأنك بتحضن حاجة'],
      bad: ['الكوع مفرود تماماً', 'نزول أكتر من اللازم'],
      breath: 'شهيق فاتح، زفير ضام', note: 'وزن خفيف أحسن، التمرين ده للشعور مش للوزن.' }),
    E({ id: 'cable-crossover', n: 'كروس أوفر', sec: 'gym', pat: 'fly', m: ['chest'], s: ['delts'], lvl: 2, eq: 'كابل', type: 'reps', reps: '12-15',
      cues: ['امسك المقبضين واتقدم خطوة واحدة', 'لفة خفيفة فى الكوع وضم إيديك لبعض', 'اقبض صدرك ثانية فى الآخر'],
      bad: ['ميل الجسم لقدام بزيادة', 'الرجوع السريع'],
      breath: 'زفير ضام', note: '' }),
    E({ id: 'machine-press', n: 'دفع صدر جهاز', sec: 'gym', pat: 'press', m: ['chest'], s: ['triceps', 'delts'], lvl: 1, eq: 'جهاز', type: 'reps', reps: '12-15',
      cues: ['اضبط الكرسى وخلى المقبض فى مستوى صدرك', 'ضم كتفك للخلف وادفع', 'مترجعش الوزن بسرعة'],
      bad: ['الكرسى واطى أو عالى', 'دفع بكتفك لفوق'],
      breath: 'شهيق رجوع، زفير دفع', note: 'أأمن بداية لصدرك فى الجيم.' }),
    E({ id: 'gym-dip', n: 'المتوازى', sec: 'gym', pat: 'dip', m: ['chest', 'triceps'], s: ['delts'], lvl: 3, eq: 'متوازى', type: 'reps', reps: '8-12',
      cues: ['امسك المتوازى وارفع نفسك', 'ميل جسمك لقدام شوية علشان الصدر', 'انزل لحد ما الكوع ٩٠°'],
      bad: ['نزول عميق أوى', 'هز الجسم'],
      breath: 'شهيق نازل، زفير طالع', note: 'لو الكتف بيوجعك خليك على الترايسبس بميل أقل.' }),
    E({ id: 'lat-pulldown', n: 'السحب العلوى', sec: 'gym', pat: 'pulldown', m: ['lats'], s: ['biceps', 'traps'], lvl: 1, eq: 'جهاز كابل', type: 'reps', reps: '10-15',
      cues: ['امسك البار أوسع من كتفك شوية', 'اسحب البار لصدرك وانت شاد ضهرك', 'الكوع ينزل لجنبك، ومتهزش جسمك'],
      bad: ['السحب للخلف ورا الرقبة', 'الاستعانة بثقل الجسم'],
      breath: 'زفير سحب، شهيق رجوع', note: 'أفضل تمرين ظهر للمبتدئ.' }),
    E({ id: 'barbell-row', n: 'سحب بار منحنى', sec: 'gym', pat: 'row', m: ['lats', 'lowerback'], s: ['biceps', 'traps'], lvl: 2, eq: 'بار', type: 'reps', reps: '8-12', rest: 90,
      cues: ['اتنيه من الوسط وضهرك مستقيم', 'اسحب البار لبطنك السفلى', 'اقبض ظهرك فى الآخر وارجع ببطء'],
      bad: ['تقويس الضهر', 'السحب بالزخم'],
      breath: 'زفير سحب', note: 'لو ضهرك بيتعب استخدم جهاز السحب الأرضى.' }),
    E({ id: 'cable-row', n: 'السحب الأرضى', sec: 'gym', pat: 'row', m: ['lats'], s: ['biceps', 'traps'], lvl: 1, eq: 'جهاز كابل', type: 'reps', reps: '12-15',
      cues: ['اقعد وضهرك مستقيم والصدر مفتوح', 'اسحب المقبض لبطنك', 'مترجعش ضهرك لورا مع السحب'],
      bad: ['الميل لورا', 'رفع الكتف'],
      breath: 'زفير سحب', note: '' }),
    E({ id: 'db-row', n: 'سحب دمبل', sec: 'gym', pat: 'row', m: ['lats'], s: ['biceps', 'traps'], lvl: 1, eq: 'دمبل', type: 'reps', reps: '10-12 لكل جنب',
      cues: ['حط إيد ورجل على البنش وضهرك موازى الأرض', 'اسحب الدمبل لجنبك', 'الكوع يمشى جنب جسمك'],
      bad: ['لف الجسم', 'سحب بالكتف'],
      breath: 'زفير سحب', note: '' }),
    E({ id: 'deadlift', n: 'الرفعة الميتة', sec: 'gym', pat: 'hinge', m: ['hamstrings', 'glutes', 'lowerback'], s: ['traps', 'lats', 'quads'], lvl: 3, eq: 'بار', type: 'reps', reps: '5-8', rest: 120,
      cues: ['البار قريب من سمانتك والقدم بعرض الوسط', 'امسك البار وضهرك مستقيم وصدرك مفتوح', 'ادفع الأرض برجلك وارفع بضهرك مرة واحدة', 'البار يمشى قريب من جسمك'],
      bad: ['تقويس الضهر', 'البار بعيد عن الجسم', 'شد بالضهر من غير رجل'],
      breath: 'شهيق قبل الرفع، زفير بعد ما تنزل', note: 'لو مبتدئ اتعلم الحركة بوزن خفيف أو مع مدرب.' }),
    E({ id: 'pullup', n: 'العقلة', sec: 'gym', pat: 'pullup', m: ['lats'], s: ['biceps', 'traps', 'forearms'], lvl: 3, eq: 'بار عقلة', type: 'reps', reps: '5-10', rest: 90,
      cues: ['امسك البار أوسع من كتفك', 'اسحب نفسك لفوق بالمرفق مش بالإيد', 'دقنك تعدى البار شوية وانزل ببطء'],
      bad: ['هز الجسم', 'نزول سريع'],
      breath: 'زفير طالع، شهيق نازل', note: 'لو مش قادر استخدم ساعد أو جهاز مساعد.' }),
    E({ id: 'straight-arm', n: 'السحب بإيد ممدودة', sec: 'gym', pat: 'pulldown', m: ['lats'], s: ['abs'], lvl: 2, eq: 'كابل', type: 'reps', reps: '12-15',
      cues: ['قف بعيد عن الجهاز وإيدك ممدودة', 'اسحب البار لحد فخدك من غير ثنى الكوع', 'اقبض ظهرك'],
      bad: ['ثنى الكوع', 'ميل الجسم'],
      breath: 'زفير سحب', note: 'بيعزل اللاتس لوحده.' }),
    E({ id: 'shoulder-press', n: 'ضغط كتف بالبار', sec: 'gym', pat: 'press', m: ['delts'], s: ['triceps', 'traps'], lvl: 2, eq: 'بار', type: 'reps', reps: '8-12', rest: 90,
      cues: ['قف أو اقعد وضهرك مستقيم', 'البار قدام وشك وانزل لحد دقنك', 'اطلع لفوق من غير ما تلف وسطك'],
      bad: ['تقويس أسفل الضهر', 'البار ينزل ورا الرقبة'],
      breath: 'زفير طالع', note: '' }),
    E({ id: 'db-press', n: 'ضغط كتف دمبل', sec: 'gym', pat: 'press', m: ['delts'], s: ['triceps'], lvl: 1, eq: 'دمبل', type: 'reps', reps: '10-12',
      cues: ['اقعد وضهرك مسنود', 'الدمبل فى مستوى كتفك وادفع لفوق', 'متقربش الدمبل من بعض فوق'],
      bad: ['تقويس الضهر', 'نزول سريع'],
      breath: 'زفير طالع', note: 'أسهل على الكتف من البار.' }),
    E({ id: 'lateral-raise', n: 'رفرفة جانبية', sec: 'gym', pat: 'lateral', m: ['delts'], s: ['traps'], lvl: 1, eq: 'دمبل', type: 'reps', reps: '12-15',
      cues: ['قف ودمبل جنبك، الكوع ميل خفيف', 'ارفع للجنب لحد مستوى الكتف', 'انزل ببطء ومتهزش جسمك'],
      bad: ['الرفع بالزخم', 'رفع أعلى من الكتف', 'رفع الكتف نفسها'],
      breath: 'زفير طالع', note: 'وزن خفيف وحركة نظيفة أحسن بكتير.' }),
    E({ id: 'rear-delt', n: 'رفرفة خلفى', sec: 'gym', pat: 'fly', m: ['delts', 'traps'], s: ['lats'], lvl: 2, eq: 'دمبل', type: 'reps', reps: '12-15',
      cues: ['اتنيه من الوسط وضهرك مستقيم', 'ارفع إيديك للجنب مع فتح الكوع', 'اقبض كتفك الخلفى فى الآخر'],
      bad: ['استخدام الزخم', 'تقويس الضهر'],
      breath: 'زفير طالع', note: 'مهم جداً لشكل الكتف ووضع الجسم.' }),
    E({ id: 'shrug', n: 'الترابيس (شراج)', sec: 'gym', pat: 'shrug', m: ['traps'], s: ['delts', 'forearms'], lvl: 1, eq: 'دمبل', type: 'reps', reps: '12-15',
      cues: ['امسك الدمبل جنبك وإيدك ممدودة', 'اطلع كتفك لفوق ناحية ودنك', 'اقبض ثانية وانزل'],
      bad: ['لف الكتف', 'ثنى الكوع'],
      breath: 'زفير طالع', note: '' }),
    E({ id: 'face-pull', n: 'فيس بول', sec: 'gym', pat: 'facerpull', m: ['traps', 'delts'], s: ['lats'], lvl: 1, eq: 'كابل', type: 'reps', reps: '15-20',
      cues: ['اربط الحبل فى مستوى وشك', 'اسحب ناحية وشك وافتح كوعك للجنب', 'اقبض كتفك الخلفى'],
      bad: ['وزن تقيل', 'شد بالضهر'],
      breath: 'زفير سحب', note: 'أحسن تمرين لصحة الكتف، اعمله آخر تمرين الظهر.' }),
    E({ id: 'barbell-curl', n: 'بايسبس بار', sec: 'gym', pat: 'curl', m: ['biceps'], s: ['forearms'], lvl: 2, eq: 'بار', type: 'reps', reps: '10-12',
      cues: ['قف وضهرك مستقيم والكوع جنب جسمك', 'اسحب البار لفوق من غير ما تلف الكوع', 'انزل ببطء للآخر'],
      bad: ['تحريك الكوع لقدام', 'هز الجسم'],
      breath: 'زفير سحب', note: '' }),
    E({ id: 'hammer-curl', n: 'هامر كيرل', sec: 'gym', pat: 'curl', m: ['biceps', 'forearms'], s: [], lvl: 1, eq: 'دمبل', type: 'reps', reps: '10-12',
      cues: ['امسك الدمبل كأنك شايل شنطة (الإبهام لفوق)', 'اسحب لأعلى والكوع ثابت', 'انزل ببطء'],
      bad: ['لف الرسغ', 'الزخم'],
      breath: 'زفير سحب', note: 'بيبنى عضلة الساعد كمان.' }),
    E({ id: 'preacher', n: 'بايسبس بريتشر', sec: 'gym', pat: 'curl', m: ['biceps'], s: ['forearms'], lvl: 2, eq: 'جهاز', type: 'reps', reps: '10-12',
      cues: ['حط دراعك على الوسادة للآخر', 'اسحب ببطء ومتفردش الكوع بسرعة', 'الحركة كلها من الكوع'],
      bad: ['فرد الكوع بسرعة (خطر)', 'رفع الكتف'],
      breath: 'زفير سحب', note: 'عزل قوى للبايسبس، استخدم وزن متوسط.' }),
    E({ id: 'pushdown', n: 'بوش داون ترايسبس', sec: 'gym', pat: 'tricep', m: ['triceps'], s: ['forearms'], lvl: 1, eq: 'كابل', type: 'reps', reps: '12-15',
      cues: ['قف قريب من الجهاز والكوع جنب جسمك', 'افرد الكوع للآخر لحد ما إيدك تنزل', 'ارجع ببطء من غير ما ترفع الكوع'],
      bad: ['تحريك الكوع', 'الميل على الوزن'],
      breath: 'زفير فرد', note: '' }),
    E({ id: 'skull-crusher', n: 'الفرنساوى', sec: 'gym', pat: 'overext', m: ['triceps'], s: [], lvl: 2, eq: 'بار', type: 'reps', reps: '10-12',
      cues: ['استلقى والبار فوق صدرك', 'اثنى الكوع ونزل البار لحد جبهتك', 'افرد من غير ما تحرك الكوع'],
      bad: ['فتح الكوع للجنب', 'نزول على الوش'],
      breath: 'شهيق نازل، زفير فرد', note: 'وزن خفيف أحسن، الكوع حساس.' }),
    E({ id: 'overhead-ext', n: 'ترايسبس فوق الراس', sec: 'gym', pat: 'overext', m: ['triceps'], s: ['abs'], lvl: 1, eq: 'دمبل', type: 'reps', reps: '12-15',
      cues: ['امسك دمبل بإيديك الاتنين فوق راسك', 'نزل الدمبل ورا راسك بالكوع بس', 'افرد لفوق للآخر'],
      bad: ['فتح الكوع', 'تقويس الضهر'],
      breath: 'شهيق نازل، زفير فرد', note: '' }),
    E({ id: 'close-bench', n: 'بنش ضيق', sec: 'gym', pat: 'pushup', m: ['triceps', 'chest'], s: ['delts'], lvl: 2, eq: 'بار', type: 'reps', reps: '8-10',
      cues: ['امسك البار بعرض كتفك أو أضيق شوية', 'الكوع جنب جسمك وانت نازل', 'ادفع من الترايسبس'],
      bad: ['قبضة ضيقة أوى بتوجع الرسغ', 'فتح الكوع'],
      breath: 'شهيق نازل، زفير طالع', note: '' }),
    E({ id: 'back-squat', n: 'سكوات بالبار', sec: 'gym', pat: 'squat', m: ['quads', 'glutes'], s: ['hamstrings', 'abs', 'lowerback'], lvl: 3, eq: 'بار + قفص', type: 'reps', reps: '6-10', rest: 120,
      cues: ['البار على أعلى ضهرك مش على رقبتك', 'رجلك بعرض كتفك وسنانك لبره', 'انزل لفوق تحت الموازى والوزن على كعبك', 'اطلع بضغط من رجلك واقبض بطنك'],
      bad: ['الركبة تدخل لجوه', 'رفع الكعب', 'تقويس الضهر'],
      breath: 'شهيق قبل النزول، زفير وانت طالع', note: 'استخدم قفص الأمان دايماً.' }),
    E({ id: 'leg-press', n: 'دفع الرجل (ليج برس)', sec: 'gym', pat: 'legext', m: ['quads', 'glutes'], s: ['hamstrings'], lvl: 1, eq: 'جهاز', type: 'reps', reps: '12-15',
      cues: ['حط رجلك بعرض كتفك على المنصة', 'انزل لحد ما الركبة تبقى ٩٠°', 'متفردش الركبة للآخر بقفل'],
      bad: ['قفل الركبة', 'رفع المؤخرة عن الكرسى'],
      breath: 'شهيق نازل، زفير دفع', note: 'بديل آمن للسكوات لو ضهرك بيتعب.' }),
    E({ id: 'leg-ext', n: 'فرد الرجل', sec: 'gym', pat: 'legext', m: ['quads'], s: [], lvl: 1, eq: 'جهاز', type: 'reps', reps: '12-15',
      cues: ['اضبط الكرسى وخلى الركبة فى محور الجهاز', 'افرد الرجل للآخر واقبض', 'انزل ببطء'],
      bad: ['رفع الوسط', 'الدفع بالزخم'],
      breath: 'زفير فرد', note: '' }),
    E({ id: 'leg-curl', n: 'ثنى الرجل', sec: 'gym', pat: 'legcurl', m: ['hamstrings'], s: ['calves'], lvl: 1, eq: 'جهاز', type: 'reps', reps: '12-15',
      cues: ['حط الوسادة فوق كعبك', 'اسحب الكعب ناحية المؤخرة', 'ارجع ببطء من غير ما تفلت الوزن'],
      bad: ['رفع الوسط', 'حركة سريعة'],
      breath: 'زفير سحب', note: 'مهم لتوازن الرجل وحماية الركبة.' }),
    E({ id: 'rdl', n: 'الرفعة الرومانى', sec: 'gym', pat: 'hinge', m: ['hamstrings', 'glutes'], s: ['lowerback'], lvl: 2, eq: 'بار', type: 'reps', reps: '8-12',
      cues: ['قف والبار قدام فخدك', 'ادفع وسطك لورا وانزل بالبار على رجلك', 'ضهرك مستقيم والركبة ميل خفيف', 'اطلع بشد المؤخرة'],
      bad: ['تقويس الضهر', 'النزول بالركبة بدل الوسط'],
      breath: 'شهيق نازل، زفير طالع', note: 'أحسن تمرين للفخذ الخلفى والمؤخرة.' }),
    E({ id: 'hip-thrust', n: 'دفع المؤخرة', sec: 'gym', pat: 'hipthrust', m: ['glutes'], s: ['hamstrings'], lvl: 2, eq: 'بار + بنش', type: 'reps', reps: '10-12',
      cues: ['حط كتفك على البنش والبار على وسطك', 'دقنك فى صدرك وادفع وسطك لفوق', 'اقبض المؤخرة ثانية فوق'],
      bad: ['تقويس أسفل الضهر', 'الدفع بالرجل من غير قبض'],
      breath: 'زفير دفع', note: '' }),
    E({ id: 'gym-lunge', n: 'طعن بالدمبل', sec: 'gym', pat: 'lunge', m: ['quads', 'glutes'], s: ['hamstrings'], lvl: 2, eq: 'دمبل', type: 'reps', reps: '10 لكل رجل',
      cues: ['دمبل فى كل إيد وجسمك مستقيم', 'خطوة لقدام وانزل', 'الركبة الأمامية فوق الكعب'],
      bad: ['ميل الجسم', 'خطوة قصيرة'],
      breath: 'شهيق نازل، زفير طالع', note: '' }),
    E({ id: 'calf-machine', n: 'سمانة جهاز', sec: 'gym', pat: 'calf', m: ['calves'], s: [], lvl: 1, eq: 'جهاز', type: 'reps', reps: '15-20',
      cues: ['حط مشط رجلك على الحرف', 'انزل لكعبك للآخر واطلع على المشط', 'اقبض ثانية فوق'],
      bad: ['حركة قصيرة', 'نط'],
      breath: 'زفير طالع', note: '' }),
    E({ id: 'cable-crunch', n: 'كرنش كابل', sec: 'gym', pat: 'crunch', m: ['abs'], s: ['obliques'], lvl: 1, eq: 'كابل', type: 'reps', reps: '15-20',
      cues: ['اقعد على ركبك وامسك الحبل ورا راسك', 'لم بطنك ونزل بكتفك ناحية ركبك', 'متحركش وسطك'],
      bad: ['السحب بالإيد', 'الحركة من الوسط'],
      breath: 'زفير لم', note: '' }),
    E({ id: 'hanging-leg-raise', n: 'رفع الرجل معلق', sec: 'gym', pat: 'legraise', m: ['abs', 'hipflexors'], s: ['forearms'], lvl: 3, eq: 'بار عقلة', type: 'reps', reps: '8-12',
      cues: ['اتعلق فى البار وارفع رجلك ببطء', 'اقبض بطنك قبل الرفع', 'انزل ببطء من غير تمايل'],
      bad: ['تمايل الجسم', 'استخدام الزخم'],
      breath: 'زفير رفع', note: '' })
  ];

  /* ============ الخطط ============ */
  var GOALS = {
    bulk: { name: 'تضخيم', repA: 8, repB: 12, sets: 4, rest: 90, note: 'التركيز على الوزن والبروتين' },
    cut: { name: 'تنشيف', repA: 12, repB: 15, sets: 3, rest: 45, note: 'راحة أقل وحرق أعلى' },
    strength: { name: 'قوة', repA: 4, repB: 6, sets: 5, rest: 150, note: 'أوزان تقيلة وعدات قليلة' },
    fit: { name: 'لياقة', repA: 10, repB: 15, sets: 3, rest: 60, note: 'توازن بين الشكل واللياقة' }
  };
  var SPLITS = {
    2: [['جسم كامل أ', 'fullA'], ['جسم كامل ب', 'fullB']],
    3: [['صدر + ترايسبس', 'push'], ['ظهر + بايسبس', 'pull'], ['رجل + بطن', 'legs']],
    4: [['صدر + ترايسبس', 'push'], ['ظهر + بايسبس', 'pull'], ['رجل', 'legs'], ['كتف + بطن', 'shoulders']],
    5: [['صدر', 'chest'], ['ظهر', 'back'], ['رجل', 'legs'], ['كتف + بطن', 'shoulders'], ['ذراع + جسم كامل', 'arms']],
    6: [['صدر + ترايسبس', 'push'], ['ظهر + بايسبس', 'pull'], ['رجل', 'legs'], ['كتف', 'shoulders'], ['ذراع', 'arms'], ['بطن + كارديو', 'core']]
  };
  var FOCUS = {
    full: { name: 'جسم كامل', groups: ['chest', 'back', 'legs', 'shoulders', 'arms', 'core'] },
    upper: { name: 'النصف العلوى', groups: ['chest', 'back', 'shoulders', 'arms'] },
    chest: { name: 'الصدر', groups: ['chest', 'arms'] },
    back: { name: 'الظهر', groups: ['back', 'arms'] },
    legs: { name: 'الرجل', groups: ['legs', 'core'] },
    shoulders: { name: 'الكتف', groups: ['shoulders', 'arms'] },
    arms: { name: 'الذراع', groups: ['arms'] },
    core: { name: 'البطن', groups: ['core'] }
  };

  function byGroup(sec, g) {
    var map = {
      chest: ['chest'], back: ['lats', 'lowerback', 'traps'], legs: ['quads', 'glutes', 'hamstrings', 'calves'],
      shoulders: ['delts', 'traps'], arms: ['biceps', 'triceps', 'forearms'], core: ['abs', 'obliques'],
      biceps: ['biceps'], triceps: ['triceps']
    };
    var keys = map[g] || [];
    return EX.filter(function (e) { return e.sec === sec && e.m.some(function (m) { return keys.indexOf(m) >= 0; }); });
  }

  function buildPlan(cfg) {
    var sec = cfg.place === 'home' ? 'home' : 'gym';
    var goal = GOALS[cfg.goal] || GOALS.fit;
    var nd = Math.min(6, Math.max(2, cfg.days || 3));
    var split = SPLITS[nd] || SPLITS[3];
    var weeks = cfg.len === 'month' ? 4 : 1;
    var plan = { cfg: cfg, weeks: [], goal: goal, sec: sec };
    for (var w = 1; w <= weeks; w++) {
      var deload = weeks === 4 && w === 4;
      var pos = {};
      for (var k = 0; k < nd; k++) pos[Math.floor(k * 7 / nd)] = k;
      var slots = [];
      for (var d = 0; d < 7; d++) {
        if (pos[d] !== undefined) {
          var sd = split[pos[d]];
          slots.push({ name: sd[0], tag: sd[1], ex: pick(sec, sd[1], cfg, deload, w, pos[d], goal), rest: false, wk: w });
        } else {
          slots.push({ name: 'راحة واستشفاء', ex: [], rest: true, wk: w });
        }
      }
      plan.weeks.push({ n: w, days: slots, deload: deload });
    }
    return plan;
  }

  /* زيادة تدريجية: الأسبوع الأول أساس، التانى يزود مجموعة على الأساسى،
     التالت يزود عدتين، والرابع تنزيل حمل (deload) */
  function overload(e, w, deload, goal, mainIdx) {
    var o = {};
    for (var k in e) o[k] = e[k];
    var g = goal || GOALS.fit;
    var baseSets = e.sets || g.sets || 3;
    var m = String(e.reps || '').match(/\d+/);
    var baseReps = m ? parseInt(m[0], 10) : (g.repA || 10);
    var sets = baseSets, reps = baseReps;
    if (deload) { sets = Math.max(2, baseSets - 1); reps = Math.max(4, baseReps - 2); }
    else if (w >= 3) { sets = baseSets + (mainIdx === 0 ? 1 : 0); reps = baseReps + 2; }
    else if (w === 2) { sets = baseSets + (mainIdx === 0 ? 1 : 0); }
    o.sets = sets; o.reps = String(reps); o.wk = w; o.deload = !!deload;
    return o;
  }

  function pick(sec, tag, cfg, deload, w, di, goal) {
    var map = {
      fullA: ['chest', 'back', 'legs', 'core'], fullB: ['legs', 'shoulders', 'arms', 'core'],
      push: ['chest', 'triceps'], pull: ['back', 'biceps'], legs: ['legs', 'core'],
      chest: ['chest', 'arms'], back: ['back', 'arms'], shoulders: ['shoulders', 'core'], arms: ['arms'], core: ['core']
    };
    var groups = map[tag] || ['chest', 'back', 'legs'];
    var out = [];
    groups.forEach(function (g, gi) {
      var pool = byGroup(sec, g).filter(function (e) { return e.lvl <= (cfg.lvl || 2) + 1; });
      if (!pool.length) pool = byGroup(sec, g);
      if (!pool.length) return;
      var n = (g === 'arms' && groups.length > 2) ? 1 : 2;
      for (var i = 0; i < n && pool.length; i++) {
        var idx;
        if (i === 0) idx = (gi * 3 + (cfg.seed || 0)) % pool.length;
        else idx = (gi * 3 + (cfg.seed || 0) + (w - 1) * 2 + di) % pool.length;
        var e = pool[idx];
        if (out.some(function (x) { return x.id === e.id; })) e = pool[(idx + 1) % pool.length];
        if (out.some(function (x) { return x.id === e.id; })) continue;
        out.push(overload(e, w || 1, deload, goal, i));
      }
    });
    return out;
  }

  /* ============ كيجل ============ */
  var KEGEL = [
    { n: 'الأسبوع 1-2', hold: 3, rest: 6, reps: 10, sets: 3, quick: 10, note: 'اعرف العضلة الأول: كأنك بتوقف البول فى النص. اقبض 3 ثوانى وارتخى 6.' },
    { n: 'الأسبوع 3-4', hold: 5, rest: 5, reps: 10, sets: 3, quick: 15, note: 'اقبض 5 ثوانى وارتخى 5. خلى التنفس عادى.' },
    { n: 'الأسبوع 5-6', hold: 8, rest: 5, reps: 10, sets: 3, quick: 20, note: '8 ثوانى قبض. ابدأ تحس بالتحكم.' },
    { n: 'الأسبوع 7-8', hold: 10, rest: 5, reps: 12, sets: 3, quick: 25, note: '10 ثوانى كاملة، 3 جلسات فى اليوم.' },
    { n: 'الأسبوع 9-12', hold: 10, rest: 4, reps: 15, sets: 3, quick: 30, note: 'ثبت على 10 ثوانى وزود العدد. كمل للحفاظ على النتيجة.' }
  ];

  return { EX: EX, GOALS: GOALS, FOCUS: FOCUS, SPLITS: SPLITS, buildPlan: buildPlan, KEGEL: KEGEL, M: M };
})();
