/* توسيع البنوك: الأنظمة · السلامة · المقابلات · المصطلحات */
window.QBANK = window.QBANK || {};
(function(){
var add = function(k, arr){ window.QBANK[k] = (window.QBANK[k] || []).concat(arr); };

add('systems', [
 { type:'mcq', q:'في SAP، حركة 261 بتستخدم في إيه؟', link:'sap-issue', opts:[
   {x:'صرف لأمر إنتاج', ok:true, why:'201 صرف لمركز تكلفة.'},
   {x:'استلام بضاعة', ok:false, why:'دي 101.'},
   {x:'تحويل بين مصانع', ok:false, why:'دي 301.'}]},
 { type:'mcq', q:'شاشة MIGO بتعمل إيه؟', link:'y-sap', opts:[
   {x:'تنفيذ حركات الاستلام والصرف والتحويل', ok:true, why:'بأنواع الحركة.'},
   {x:'تقرير الأرصدة', ok:false, why:'دي MB52.'},
   {x:'الجرد', ok:false, why:'دي MI01.'}]},
 { type:'mcq', q:'في SAP، فرق الجرد زيادة وعجز أكوادهم إيه؟', link:'sap-count', opts:[
   {x:'701 زيادة و702 عجز', ok:true, why:'بيتعملوا بعد MI01.'},
   {x:'101 و102', ok:false, why:'دول استلام وعكسه.'},
   {x:'201 و261', ok:false, why:'دول صرف.'}]},
 { type:'mcq', q:'تقرير MB51 بيعرض إيه؟', link:'sap-reports', opts:[
   {x:'حركات المواد بالتاريخ والمستخدم', ok:true, why:'وMB52 للأرصدة.'},
   {x:'الأرصدة', ok:false, why:'دي MB52.'},
   {x:'أوامر الشراء', ok:false, why:'دي ME2M.'}]},
 { type:'mcq', q:'في Odoo، التحويل الداخلي بيعمل إيه للرصيد الكلي؟', link:'odoo-transfer', opts:[
   {x:'مبيغيّرهوش، بيغيّر المكان بس', ok:true, why:'التحويل مش صرف.'},
   {x:'بيقلله', ok:false, why:'العكس.'},
   {x:'بيضاعفه', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'في Odoo، إمتى بتدوس Validate في الاستلام؟', link:'odoo-recv', opts:[
   {x:'بعد ما تتأكد من الكمية والتشغيلة والصلاحية', ok:true, why:'بعدها الحركة بتثبت.'},
   {x:'قبل العد', ok:false, why:'غلط.'},
   {x:'مش لازم', ok:false, why:'لازم.'}]},
 { type:'mcq', q:'تقرير المتوقع (Forecasted) في Odoo = إيه؟', link:'y-odoo-eg', opts:[
   {x:'المتاح + الجاي − المحجوز', ok:true, why:'بيدي صورة المستقبل القريب.'},
   {x:'المتاح بس', ok:false, why:'ناقص.'},
   {x:'الدفتري', ok:false, why:'مش ده.'}]},
 { type:'mcq', q:'في Zoho، إزاي بيتسجل الصرف؟', link:'zoho-issue', opts:[
   {x:'بشحنة (Package / Shipment)', ok:true, why:'والتقرير بيتأثر بعد التأكيد.'},
   {x:'بتسوية', ok:false, why:'دي للفرق.'},
   {x:'بأمر شراء', ok:false, why:'ده للشراء.'}]},
 { type:'mcq', q:'في Business Central، إيه اللي بيثبت الحركة؟', link:'dyn-recv', opts:[
   {x:'الترحيل (Posting)', ok:true, why:'قبل الترحيل الحركة مش مؤثرة.'},
   {x:'الحفظ', ok:false, why:'مش كفاية.'},
   {x:'الطباعة', ok:false, why:'مالهاش علاقة.'}]},
 { type:'mcq', q:'في Dynamics، دفتر الجرد الفعلي اسمه إيه؟', link:'dyn-count', opts:[
   {x:'Phys. Inventory Journal', ok:true, why:'وسياسات العد بتحدد التكرار.'},
   {x:'Item Journal', ok:false, why:'ده للصرف والتحويل.'},
   {x:'Move Order', ok:false, why:'ده في Oracle.'}]},
 { type:'mcq', q:'في Oracle، الرصيد اللي بيبني عليه الصرف إيه؟', link:'y-oracle', opts:[
   {x:'الرصيد المتاح (On-hand)', ok:true, why:'مش الدفتري كله.'},
   {x:'المحجوز', ok:false, why:'مش متاح.'},
   {x:'في الطريق', ok:false, why:'لسه ما وصلش.'}]},
 { type:'mcq', q:'أمر النقل (Move Order) في Oracle بيتعمل فين؟', link:'ora-transfer', opts:[
   {x:'داخل نفس المخزن بين المواقع', ok:true, why:'والتحويل بين المخازن الفرعية حاجة تانية.'},
   {x:'بين شركتين', ok:false, why:'مش ده.'},
   {x:'للمورد', ok:false, why:'مش ده.'}]},
 { type:'mcq', q:'إيه أول تقريرين تتعلمهم في أي نظام جديد؟', link:'y-tips', opts:[
   {x:'رصيد صنف وحركة صنف', ok:true, why:'الباقي بيتبني عليهم.'},
   {x:'تقرير المبيعات', ok:false, why:'مش مخزون.'},
   {x:'تقرير الضرائب', ok:false, why:'مش مخزون.'}]},
 { type:'mcq', q:'أغلب أخطاء الأرصدة في الأنظمة سببها إيه؟', link:'y-tips', opts:[
   {x:'اختيار المخزن أو الموقع الغلط قبل الكمية', ok:true, why:'المكان قبل الكمية.'},
   {x:'سرعة النت', ok:false, why:'مش السبب.'},
   {x:'عدد المستخدمين', ok:false, why:'مش السبب.'}]},
 { type:'mcq', q:'في SAP، الوحدة اللي بتخص المواد اسمها إيه؟', link:'y-sap', opts:[
   {x:'Materials Management (MM)', ok:true, why:'وWM للمخزن وEWM للأكبر.'},
   {x:'Financial Accounting', ok:false, why:'دي حسابات.'},
   {x:'Sales and Distribution', ok:false, why:'دي مبيعات.'}]},
 { type:'mcq', q:'أنواع الحركة في SAP بتحكم إيه؟', link:'y-sap', opts:[
   {x:'تأثير الحركة المحاسبي', ok:true, why:'كل نوع له أثر مختلف.'},
   {x:'شكل الشاشة', ok:false, why:'مش ده.'},
   {x:'سرعة النظام', ok:false, why:'مالهاش علاقة.'}]},
 { type:'mcq', q:'في الأنظمة المحلية المصرية، الحركة بتبدأ من إيه؟', link:'y-local-eg', opts:[
   {x:'من فواتير البيع والشراء وأذون الاستلام والصرف', ok:true, why:'ده اللي بيميزها.'},
   {x:'من أوامر الإنتاج', ok:false, why:'مش الأساس.'},
   {x:'من الجرد', ok:false, why:'مش البداية.'}]},
 { type:'mcq', q:'لو الشركة على نظام مش عارفه، أنفع رد إيه؟', link:'y-sys-qa', opts:[
   {x:'أعرف المنطق وأتعلم الشاشات بسرعة، ودي دورة الحركة', ok:true, why:'بيبان إنك محترف.'},
   {x:'أعرف كل الأنظمة', ok:false, why:'مش مصدق.'},
   {x:'مش مهم', ok:false, why:'رد ضعيف.'}]}
]);

add('safety', [
 { type:'mcq', q:'ISO 9001 بتخص إيه؟', link:'s-iso', opts:[
   {x:'إدارة الجودة', ok:true, why:'إجراءات موثقة ومؤشرات وتحسين مستمر.'},
   {x:'سلامة الغذاء', ok:false, why:'دي 22000.'},
   {x:'البيئة', ok:false, why:'دي 14001.'}]},
 { type:'mcq', q:'ISO 45001 بتخص إيه؟', link:'s-iso', opts:[
   {x:'الصحة والسلامة المهنية', ok:true, why:'مخاطر العمل والحوادث.'},
   {x:'الأجهزة الطبية', ok:false, why:'دي 13485.'},
   {x:'الجودة', ok:false, why:'دي 9001.'}]},
 { type:'mcq', q:'نقطة التحكم الحرجة (CCP) إيه؟', link:'s-haccp', opts:[
   {x:'خطوة لو غلطت فيها يبقى الخطر حقيقي', ok:true, why:'زي حرارة التبريد.'},
   {x:'أي خطوة في العملية', ok:false, why:'مش كل الخطوات حرجة.'},
   {x:'آخر خطوة', ok:false, why:'مش شرط.'}]},
 { type:'mcq', q:'GDP بتطلب إيه في النقل؟', link:'s-gdp', opts:[
   {x:'عربات مؤهلة ومسجل حرارة', ok:true, why:'والتتبع من التشغيلة للوجهة.'},
   {x:'أي عربية', ok:false, why:'غلط.'},
   {x:'مفيش متطلبات', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'GMP بتطلب فصل إيه؟', link:'s-gmp', opts:[
   {x:'المواد الخام عن المنتج النهائي عن المرفوض', ok:true, why:'منع التلوث المتقاطع.'},
   {x:'الأصناف الغالية عن الرخيصة', ok:false, why:'مش ده.'},
   {x:'الورديات', ok:false, why:'مش ده.'}]},
 { type:'mcq', q:'الخطوة الخامسة في 5S إيه؟', link:'s-5s', opts:[
   {x:'الانضباط (Shitsuke)', ok:true, why:'من غيرها الأربعة بتنهار.'},
   {x:'التنظيف', ok:false, why:'دي التالتة.'},
   {x:'الفرز', ok:false, why:'دي الأولى.'}]},
 { type:'mcq', q:'قفاز القماش ينفع للكيماويات والكهرباء؟', link:'s-ppe', opts:[
   {x:'لا، كل خطر ليه قفاز مناسب ليه', ok:true, why:'الكيماويات عايزة قفاز كيميائي، والكهرباء عايزة قفاز عازل.'},
   {x:'أيوه، أي قفاز بيحمي من أي حاجة', ok:false, why:'ده اللي بيسبب الحوادث.'},
   {x:'أيوه للكهرباء بس', ok:false, why:'القماش مش عازل.'},
   {x:'لا، مفيش قفاز بيحمي', ok:false, why:'فيه قفاز مخصص لكل خطر.'}]},
 { type:'mcq', q:'طفاية الرغوة بتستخدم في إيه؟', link:'s-fire', opts:[
   {x:'السوائل القابلة للاشتعال', ok:true, why:'والكهرباء بثاني أكسيد الكربون.'},
   {x:'الكهرباء', ok:false, why:'خطر صعق.'},
   {x:'المعادن', ok:false, why:'مش الهدف.'}]},
 { type:'mcq', q:'ممنوع التخزين قدام إيه؟', link:'s-fire', opts:[
   {x:'الطفايات ولوحات الكهرباء وأبواب الطوارئ', ok:true, why:'عشان تبقى متاحة وقت الحاجة.'},
   {x:'المدير', ok:false, why:'مش ده.'},
   {x:'الكاميرات', ok:false, why:'مش الأساس.'}]},
 { type:'mcq', q:'إصابة الرفع بتظهر إمتى؟', link:'s-handling', opts:[
   {x:'بعد سنين، عشان كده لازم تتجنب من الأول', ok:true, why:'الظهر مش بيقول لا في اللحظة.'},
   {x:'في نفس اللحظة دايماً', ok:false, why:'مش دايماً.'},
   {x:'مش بتظهر', ok:false, why:'بتظهر.'}]},
 { type:'mcq', q:'أشهر سبب إصابة في المخزن؟', link:'s-handling', opts:[
   {x:'التزحلق والتعثر', ok:true, why:'كابل أو مية أو كرتونة في الممر.'},
   {x:'الحريق', ok:false, why:'نادر.'},
   {x:'الكهرباء', ok:false, why:'مش الأشهر.'}]},
 { type:'mcq', q:'الضوء المباشر بيأثر على إيه؟', link:'s-env', opts:[
   {x:'الأدوية والأغذية والدهانات', ok:true, why:'بيغير خصائص المنتج.'},
   {x:'الحديد', ok:false, why:'الحديد رطوبة.'},
   {x:'مفيش تأثير', ok:false, why:'فيه تأثير.'}]},
 { type:'mcq', q:'الرطوبة العالية بتعمل إيه؟', link:'s-env', opts:[
   {x:'صدأ للمعادن وتكتل للمساحيق', ok:true, why:'والعفن في الأغذية.'},
   {x:'تحسن الجودة', ok:false, why:'العكس.'},
   {x:'مفيش تأثير', ok:false, why:'فيه تأثير.'}]},
 { type:'mcq', q:'ممنوع خلط النفايات الخطرة بـ؟', link:'s-waste', opts:[
   {x:'النفايات العادية', ok:true, why:'مسار منفصل وجهة معتمدة.'},
   {x:'الماء', ok:false, why:'مش ده.'},
   {x:'الكراتين', ok:false, why:'جزء من العادي.'}]},
 { type:'mcq', q:'ملاحظة المراجعة الحرجة معناها إيه؟', link:'s-audit', opts:[
   {x:'خطر حقيقي على المنتج أو السلامة', ok:true, why:'وبتاخد إجراء فوري.'},
   {x:'شكلية', ok:false, why:'مش شكلية.'},
   {x:'رأي شخصي', ok:false, why:'مش رأي.'}]},
 { type:'mcq', q:'أول حاجة تتظبط قبل التفتيش؟', link:'s-audit', opts:[
   {x:'المستندات والسجلات محدثة ومرتبة', ok:true, why:'المراجع بيدور على دليل.'},
   {x:'شكل الرفوف', ok:false, why:'مهم بس مش الأول.'},
   {x:'عدد العمال', ok:false, why:'مش ده.'}]},
 { type:'mcq', q:'مراجعة من جهة معتمدة أو عميل اسمها إيه؟', link:'s-audit', opts:[
   {x:'مراجعة خارجية (External)', ok:true, why:'والداخلية من فريق الشركة.'},
   {x:'مراجعة داخلية', ok:false, why:'دي من الفريق.'},
   {x:'جرد', ok:false, why:'ده حاجة تانية.'}]},
 { type:'mcq', q:'سجل درجات الحرارة بيفيد في إيه؟', link:'s-gdp', opts:[
   {x:'إثبات إن المنتج اتخزن في ظروفه', ok:true, why:'وده اللي بيحميك في التفتيش.'},
   {x:'الشكل', ok:false, why:'مش شكلي.'},
   {x:'حساب التكلفة', ok:false, why:'مش ده.'}]}
]);

add('interview', [
 { type:'mcq', q:'إزاي تجاوب «ليه بتقدم للوظيفة دي»؟', link:'i-about', opts:[
   {x:'اربط خبرتك باحتياج الشركة وأرقامك', ok:true, why:'مثال ونتيجة.'},
   {x:'عايز فلوس', ok:false, why:'مش أول إجابة.'},
   {x:'مش عارف', ok:false, why:'ضعيف.'}]},
 { type:'mcq', q:'سؤال «إيه مخزون الأمان» تجاوبه إزاي؟', link:'i-basics', opts:[
   {x:'تعريف + مثال بأرقام من شغلك', ok:true, why:'التعريف لوحده ضعيف.'},
   {x:'تعريف بس', ok:false, why:'ناقص.'},
   {x:'«مش فاكر»', ok:false, why:'ضعيف.'}]},
 { type:'mcq', q:'سؤال «إيه الفرق بين FIFO وFEFO»؟', link:'i-basics', opts:[
   {x:'FIFO بتاريخ الدخول وFEFO بتاريخ الانتهاء', ok:true, why:'وفي الأدوية FEFO.'},
   {x:'الاتنين نفس الحاجة', ok:false, why:'غلط.'},
   {x:'FEFO للأغذية بس', ok:false, why:'ناقص.'}]},
 { type:'mcq', q:'سيناريو «المدير طلب تصرف من غير ورقة»؟', link:'i-scenarios', opts:[
   {x:'أصرف بمستند مؤقت بتوقيعه وأسجله في نفس اليوم', ok:true, why:'بتحمي نفسك وبتنفذ.'},
   {x:'أصرف من غير ورق', ok:false, why:'خطر عليك.'},
   {x:'أرفض وأمشي', ok:false, why:'مش مهني.'}]},
 { type:'mcq', q:'سيناريو «لقيت عجز في الجرد»؟', link:'i-scenarios', opts:[
   {x:'أراجع الحركات والمستندات، أحدد السبب، وأسوّي بموافقة', ok:true, why:'مش تسوية على طول.'},
   {x:'أعمل تسوية', ok:false, why:'بيخفي السبب.'},
   {x:'أسكت', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'سؤال «إزاي بتتعامل مع ضغط الشغل»؟', link:'i-behavior', opts:[
   {x:'بمثال: رتبت الأولويات ووزعت الشغل والنتيجة كانت كذا', ok:true, why:'السلوك بمثال.'},
   {x:'بشتغل زيادة', ok:false, why:'مش إجابة.'},
   {x:'بعصّب', ok:false, why:'سيئة.'}]},
 { type:'mcq', q:'سؤال عن نظام استخدمته، أقوى إجابة إيه؟', link:'i-sys', opts:[
   {x:'اسم النظام + الحركة اللي عملتها فيه + تقرير بتستخدمه', ok:true, why:'التفصيل هو اللي بيفرق.'},
   {x:'«أعرف النظام»', ok:false, why:'مبهم.'},
   {x:'«أي نظام»', ok:false, why:'غير مصدق.'}]},
 { type:'mcq', q:'سؤال سلامة، إزاي تربطه بالمخزن؟', link:'i-safety', opts:[
   {x:'بخطر موجود في نفس المخزن (زجاج، كيماويات)', ok:true, why:'بيبان إنك فهمت بيئتهم.'},
   {x:'بتعريف عام', ok:false, why:'ضعيف.'},
   {x:'بقانون العمل', ok:false, why:'مش ده.'}]},
 { type:'mcq', q:'سؤال «إيه أكبر تحدي واجهته»؟', link:'i-behavior', opts:[
   {x:'موقف حقيقي + خطواتك + النتيجة', ok:true, why:'والدرس اللي اتعلمته.'},
   {x:'«مفيش تحديات»', ok:false, why:'غير مصدق.'},
   {x:'شكوى من مدير قديم', ok:false, why:'سيئة.'}]},
 { type:'mcq', q:'إزاي تتعامل مع سؤال مش عارف إجابته؟', link:'i-intro', opts:[
   {x:'أقول مش متأكد وأشرح اللي أعرفه', ok:true, why:'الصدق أقوى من التخمين.'},
   {x:'أخمن', ok:false, why:'بيبان.'},
   {x:'أسكت', ok:false, why:'سيء.'}]},
 { type:'mcq', q:'إيه اللي يخلي إجابة «إزاي تضمن دقة المخزون» قوية؟', link:'i-docs', opts:[
   {x:'مستند لكل حركة + جرد دوري + تحليل فروقات', ok:true, why:'نظام مش مجهود.'},
   {x:'«بشتغل بضمير»', ok:false, why:'مش كفاية.'},
   {x:'«بعدّ كويس»', ok:false, why:'ناقص.'}]},
 { type:'mcq', q:'سؤال «إيه الفرق بين أمين المخزن ومراقب المخزون»؟', link:'sk-diff', opts:[
   {x:'الأول بيحمي البضاعة والتاني بيحمي الرقم', ok:true, why:'والمستندات والتحليل.'},
   {x:'مفيش فرق', ok:false, why:'في فرق.'},
   {x:'التاني بيستلم بضاعة', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'سؤال عن KPI المخزون، تجاوب بإيه؟', link:'ic-kpi', opts:[
   {x:'دقة الرصيد، الدوران، النفاد، الفاقد', ok:true, why:'أربعة أرقام.'},
   {x:'عدد الحركات', ok:false, why:'مش مقياس كفاءة.'},
   {x:'عدد الموظفين', ok:false, why:'مالوش علاقة.'}]},
 { type:'mcq', q:'سؤال «تعرف تتعامل مع Excel»؟', link:'y-excel', opts:[
   {x:'اذكر دوال استخدمتها فعلاً: SUMIFS وVLOOKUP وPivot', ok:true, why:'بأمثلة.'},
   {x:'«أيوه»', ok:false, why:'مبهم.'},
   {x:'«لأ خالص»', ok:false, why:'ضعيف.'}]},
 { type:'mcq', q:'إزاي تجاوب سؤال عن الجرد؟', link:'i-basics', opts:[
   {x:'أنواعه + تحضيره + معالجة الفروقات', ok:true, why:'ثلاث طبقات.'},
   {x:'«بعدّ الأصناف»', ok:false, why:'سطحي.'},
   {x:'«مرة في السنة»', ok:false, why:'ناقص.'}]},
 { type:'mcq', q:'سؤال «إزاي تتعامل مع مورد بيأخر»؟', link:'i-scenarios', opts:[
   {x:'أتابع بمواعيد مكتوبة وأبلغ المشتريات وأقيّم بالأرقام', ok:true, why:'إجراء مش شكوى.'},
   {x:'أتشاجر معاه', ok:false, why:'غير مهني.'},
   {x:'أسكت', ok:false, why:'مش حل.'}]},
 { type:'mcq', q:'سؤال «إيه خبرتك في السلامة»؟', link:'i-safety', opts:[
   {x:'اذكر PPE المناسب لخطر عندهم + تدريب + حوادث صفر', ok:true, why:'مرتبط بالواقع.'},
   {x:'«بعرف أطفي حريق»', ok:false, why:'ناقص.'},
   {x:'«مفيش خبرة»', ok:false, why:'ضعيف.'}]},
 { type:'mcq', q:'سؤال «إزاي تحسن مخزن متأخر»؟', link:'ic-analysis', opts:[
   {x:'ابدأ بالجرد والتكويد والمواقع ثم ABC ثم حدود الطلب', ok:true, why:'ترتيب منطقي.'},
   {x:'اغيّر النظام', ok:false, why:'مش أول خطوة.'},
   {x:'اغيّر الناس', ok:false, why:'مش حل.'}]},
 { type:'mcq', q:'سؤال «إزاي تضمن إن الشحنة وصلت كاملة»؟', link:'i-docs', opts:[
   {x:'مطابقة أمر الشراء مع العد الفعلي وGRN قبل التوقيع', ok:true, why:'والمطابقة الثلاثية.'},
   {x:'بثقة المورد', ok:false, why:'مش مستند.'},
   {x:'بتوقيع المندوب', ok:false, why:'مش إثبات.'}]},
 { type:'mcq', q:'إزاي تجاوب عن خبرتك في الأنظمة لو الشركة على نظام مختلف؟', link:'y-sys-qa', opts:[
   {x:'أشرح نفس دورة الحركة وأقول إني بتعلم الشاشات بسرعة', ok:true, why:'المنطق بينتقل.'},
   {x:'أقول معرفش النظام', ok:false, why:'إجابة ضعيفة.'},
   {x:'أقول كل الأنظمة زي بعض', ok:false, why:'مش دقيق.'}]},
 { type:'mcq', q:'سؤال «كام صنف تقدر تديره»؟', link:'i-about', opts:[
   {x:'اربطها بتجربة حقيقية: عدد أصناف ومواقع ونظام', ok:true, why:'رقم من خبرة.'},
   {x:'رقم كبير من غير دليل', ok:false, why:'غير مصدق.'},
   {x:'«أي عدد»', ok:false, why:'غير مصدق.'}]},
 { type:'mcq', q:'إيه اللي متعملهوش في المقابلة؟', link:'i-tips', opts:[
   {x:'تتكلم عن مديرك القديم بشكل سلبي', ok:true, why:'بيضرّك.'},
   {x:'تاخد ملاحظات', ok:false, why:'ده مطلوب.'},
   {x:'تسأل عن الشغل', ok:false, why:'ده مطلوب.'}]}
]);

add('terms', [
 { type:'mcq', q:'PR اختصار إيه؟', link:'m-docs', opts:[
   {x:'Purchase Requisition', ok:true, why:'طلب شراء داخلي.'},
   {x:'Purchase Receipt', ok:false, why:'الاستلام GRN.'},
   {x:'Product Return', ok:false, why:'المرتجع RTV.'}]},
 { type:'mcq', q:'DN في سياق الاستلام معناها إيه؟', link:'m-docs', opts:[
   {x:'Delivery Note بوليصة تسليم', ok:true, why:'ورقة المورد.'},
   {x:'Debit Note', ok:false, why:'دي إشعار مدين، سياق مختلف.'},
   {x:'Damage Note', ok:false, why:'مش مصطلح.'}]},
 { type:'mcq', q:'RTV اختصار إيه؟', link:'m-docs', opts:[
   {x:'Return to Vendor', ok:true, why:'مرتجع للمورد.'},
   {x:'Return to Value', ok:false, why:'غلط.'},
   {x:'Receipt to Vendor', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'3WM معناها إيه؟', link:'m-docs', opts:[
   {x:'Three-way Match', ok:true, why:'PO + GRN + فاتورة.'},
   {x:'Three Warehouse Model', ok:false, why:'غلط.'},
   {x:'Warehouse Movement', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'COA في مخزن الأدوية إيه؟', link:'m-quality', opts:[
   {x:'Certificate of Analysis', ok:true, why:'شهادة تحليل الشحنة.'},
   {x:'Cost of Acquisition', ok:false, why:'غلط.'},
   {x:'Control of Assets', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'SKU اختصار إيه؟', link:'m-storage', opts:[
   {x:'Stock Keeping Unit', ok:true, why:'أصغر وحدة برصيد مستقل.'},
   {x:'Store Key Unit', ok:false, why:'غلط.'},
   {x:'Stock Keeper Unit', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'UoM اختصار إيه؟', link:'m-storage', opts:[
   {x:'Unit of Measure', ok:true, why:'وحدة القياس.'},
   {x:'Unit of Material', ok:false, why:'غلط.'},
   {x:'Use of Material', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'HIFO معناه إيه؟', link:'m-storage', opts:[
   {x:'الأغلى سعراً يطلع الأول', ok:true, why:'Highest In First Out.'},
   {x:'الأقدم دخولاً', ok:false, why:'FIFO.'},
   {x:'الأقرب انتهاءً', ok:false, why:'FEFO.'}]},
 { type:'mcq', q:'WAC اختصار إيه؟', link:'m-storage', opts:[
   {x:'Weighted Average Cost', ok:true, why:'متوسط التكلفة المرجح.'},
   {x:'Warehouse Actual Cost', ok:false, why:'غلط.'},
   {x:'Weekly Average Count', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'ITR اختصار إيه؟', link:'m-calc', opts:[
   {x:'Inventory Turnover Ratio', ok:true, why:'معدل الدوران.'},
   {x:'Internal Transfer Record', ok:false, why:'غلط.'},
   {x:'Item Trace Record', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'DIO اختصار إيه؟', link:'m-calc', opts:[
   {x:'Days Inventory Outstanding', ok:true, why:'أيام تغطية المخزون.'},
   {x:'Direct Inventory Order', ok:false, why:'غلط.'},
   {x:'Daily Input Output', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'EOQ اختصار إيه؟', link:'m-calc', opts:[
   {x:'Economic Order Quantity', ok:true, why:'الكمية الاقتصادية للطلب.'},
   {x:'Estimated Order Quality', ok:false, why:'غلط.'},
   {x:'Equal Order Quantity', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'SS في المخزون معناها إيه؟', link:'m-calc', opts:[
   {x:'Safety Stock', ok:true, why:'مخزون الأمان.'},
   {x:'Stock Status', ok:false, why:'غلط.'},
   {x:'Storage Space', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'OTIF اختصار إيه؟', link:'m-calc', opts:[
   {x:'On Time In Full', ok:true, why:'تسليم في الوقت وبالكامل.'},
   {x:'Order Time In Full', ok:false, why:'غلط.'},
   {x:'Outbound Transfer In Full', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'SDS اختصار إيه؟', link:'m-quality', opts:[
   {x:'Safety Data Sheet', ok:true, why:'صحيفة بيانات السلامة.'},
   {x:'Stock Data System', ok:false, why:'غلط.'},
   {x:'Storage Data Sheet', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'PPE اختصار إيه؟', link:'m-quality', opts:[
   {x:'Personal Protective Equipment', ok:true, why:'معدات الحماية الشخصية.'},
   {x:'Product Packaging Element', ok:false, why:'غلط.'},
   {x:'Pre Production Entry', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'CCP اختصار إيه؟', link:'m-quality', opts:[
   {x:'Critical Control Point', ok:true, why:'نقطة تحكم حرجة.'},
   {x:'Cold Chain Point', ok:false, why:'غلط.'},
   {x:'Cross Contamination Point', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'GMP اختصار إيه؟', link:'m-quality', opts:[
   {x:'Good Manufacturing Practice', ok:true, why:'ممارسات التصنيع الجيد.'},
   {x:'General Material Procedure', ok:false, why:'غلط.'},
   {x:'Good Management Plan', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'ERP اختصار إيه؟', link:'m-systems', opts:[
   {x:'Enterprise Resource Planning', ok:true, why:'تخطيط موارد المؤسسة.'},
   {x:'External Receipt Process', ok:false, why:'غلط.'},
   {x:'Estimated Reorder Point', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'MRP اختصار إيه؟', link:'m-systems', opts:[
   {x:'Material Requirements Planning', ok:true, why:'تخطيط الاحتياجات من المواد.'},
   {x:'Monthly Reorder Plan', ok:false, why:'غلط.'},
   {x:'Material Receipt Process', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'BOM اختصار إيه؟', link:'m-systems', opts:[
   {x:'Bill of Materials', ok:true, why:'قائمة المكونات.'},
   {x:'Balance of Materials', ok:false, why:'غلط.'},
   {x:'Batch Order Management', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'GTIN اختصار إيه؟', link:'m-warehouses', opts:[
   {x:'Global Trade Item Number', ok:true, why:'رقم الصنف العالمي.'},
   {x:'General Tracking Item Name', ok:false, why:'غلط.'},
   {x:'Global Transfer Item Number', ok:false, why:'غلط.'}]},
 { type:'mcq', q:'GLN معناه إيه؟', link:'m-warehouses', opts:[
   {x:'رقم موقع العمل (شركة أو فرع أو مخزن)', ok:true, why:'Global Location Number.'},
   {x:'رقم الصنف', ok:false, why:'ده GTIN.'},
   {x:'رقم الوحدة اللوجستية', ok:false, why:'ده SSCC.'}]},
 { type:'mcq', q:'APC اختصار إيه؟', link:'m-warehouses', opts:[
   {x:'Annual Physical Count', ok:true, why:'الجرد السنوي.'},
   {x:'Automatic Purchase Cycle', ok:false, why:'غلط.'},
   {x:'Approved Product Code', ok:false, why:'غلط.'}]}
]);
})();
