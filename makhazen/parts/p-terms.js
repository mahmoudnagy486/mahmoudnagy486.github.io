window.COURSE_PARTS = window.COURSE_PARTS || [];
window.COURSE_PARTS.push({
units: { terms: [
  { t: null, sub: 'عربي · إنجليزي · الاختصار', icon: 'book', level: 'أساسي', minutes: 30,
    outcome: 'بعد الوحدة تكون عارف المصطلح بالعربي والإنجليزي والاختصار، وجاهز تستخدمه في شغل أو مقابلة.',
    objectives: [
      'تسمّي مستندات الدورة بالعربي والإنجليزي والاختصار.',
      'تفرّق بين طرق التخزين والتقييم بالاختصار.',
      'تستخدم مصطلحات الحسابات والمؤشرات صح.',
      'تعرف مصطلحات الجودة والسلامة والأنظمة.' ] },
]},
lessons: {
 'm-docs': { icon:'doc', minutes:5, keys:['PR طلب شراء، PO أمر شراء، GRN إذن استلام.','SIV إذن صرف، STN تحويل، RTV مرتجع للمورد.','المطابقة الثلاثية = PO + GRN + فاتورة.'] },
 'm-storage': { icon:'layers', minutes:5, keys:['FIFO الأقدم دخولاً، FEFO الأقرب انتهاءً.','SKU وحدة حفظ المخزون، UoM وحدة القياس.','LOT تشغيلة، SN سيريال، EXP صلاحية.'] },
 'm-calc': { icon:'calc', minutes:5, keys:['ROP حد الطلب، SS مخزون الأمان، EOQ الكمية الاقتصادية.','ITR معدل الدوران، DIO أيام التغطية.','OTIF التسليم في الوقت وبالكامل.'] },
 'm-quality': { icon:'shield', minutes:5, keys:['HACCP تحليل مخاطر، CCP نقطة تحكم حرجة، CL الحد الحرج.','GMP تصنيع جيد، GDP توزيع جيد، SDS صحيفة سلامة.','PPE معدات حماية، Recall سحب من السوق.'] },
 'm-systems': { icon:'chart', minutes:5, keys:['ERP المؤسسة، WMS المخزن، TMS النقل.','MRP تخطيط احتياجات، BOM قائمة مكونات، MD بيانات أساسية.','KPI مؤشر أداء، RFID تحديد بالترددات.'] },
 'm-warehouses': { icon:'box', minutes:5, keys:['DC مركز توزيع، FG مخزن بضائع تامة، RS مخزن مرتجعات.','SK أمين مخزن، IC مراقب مخزون، WM مدير مخازن.','Cycle Count جرد دوري، Blind Count جرد أعمى.'] }
}});
