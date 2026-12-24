/* شفاء — محرك بحث الإسعافات: بيفهم العامية المصرية مش بيطابق كلمة بس. */
(function(){
var FA=window.SHAFA_FA||{cases:[],cats:{}}, CASES=FA.cases;

/* ---------- تطبيع النص ---------- */
var AR='٠١٢٣٤٥٦٧٨٩';
function norm(s){
  s=String(s||'').toLowerCase();
  s=s.replace(/[\u0660-\u0669]/g,function(d){return String(AR.indexOf(d))});
  s=s.replace(/[\u064B-\u0652\u0670\u0640]/g,'');
  s=s.replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ئ/g,'ي').replace(/ؤ/g,'و').replace(/ة/g,'ه');
  s=s.replace(/[^\u0621-\u064Aa-z0-9\s]/g,' ');
  return s.replace(/\s+/g,' ').trim();
}
var STOP={};
('انا وانا انا حاسس حسيت حاسه حاسسا بقى بقالي بقاله من امبارح امبارح النهارده دلوقتي جامد قوي فجاه فجاه مره مرة كان كانت كان فيه عندي عندي عندها عنده عندو لي ليه و او يا ده دي هو هي مش مفيش ايه ازاي اوي جدا شويه حبه برضه كمان تاني وانا في علي على عن مع الي اللي ان انا كنت وانا و واحد حاجه حاجة حصل حصلت بيا بيه بيحصل مش عارف اعمل ايه اعملها كده زي كدا بتاع بتاعت').split(' ').forEach(function(w){if(w)STOP[w]=1});

/* ---------- كلمات → مفاهيم ---------- */
var TERMS={
 swell:'ورم تورم اتور اتورم تورمه منتفخ انتفخ متورم منفوخ ورمه عجينه متعوجه',
 wound:'جرح اتعور اتجرح عور عورت خدش خدوش قطع اتقطع سحجه سحجة كدمه كدمة جرحه',
 burn:'حرق حرقان حروق سلق اتلسع لسع لسعه لسعة سخن سخنه سخنة نار بخار زيت مغلي مغليه شوي مشوي مشويه حله بوتجاز',
 chem:'كيماوي كيماويه كيمياوي حمض قلوي كلور صودا بوتاس تنر منظف منظفات ميه نار بنزين جاز مواد',
 testis:'خصيه خصيتي خصيتين بضاني البض بيضه البيضه خصاويه',
 scrotum:'صفن الصفن',
 epidid:'بربخ البربخ بربخي',
 urine:'بول تبول بولي بوله',
 stone:'حصوه حصاوي رمل',
 anus:'شرج شرجي الطيز طيز',
 piles:'بواسير',
 fissure:'شرخ شرخي',
 stool:'تبرز براز تخريجه',
 meds:'دوا حبوب حبايه حبايتين حبه حبات اقراص قرص كبسول شراب حقن امبول لبوس نقطه شرب',
 more:'زياده اكتر مكرر غلط بالغلط كتير',
 swallow:'بلع بلعت بلعه ابتلع شرب شربت شراب جرع',
 choke:'شرق شرقه شرقة مخنوق اتخنق مختنق زور زوره',
 breath:'نفس تنفس اتنفس بيتنفس ضيق صفير صفره ربو بخاخ كتمه كتمان نهجان',
 dizzy:'دوخه دوخة دايخ دوار لفه لفاني دايره',
 vision:'شايف شوف شايفه حاجات نظري زغلله زغللة شوشره عينيا',
 vomit:'ترجيع قيء قي ترجيع بيترجع استفرغ رجعت رجع استفراغ',
 stomach:'مغص بطن بطني كرش وجع بطن معدتي معده',
 head:'صداع راس راسي دماغ دماغي',
 fever:'حراره حرارة سخونيه سخونية حمي',
 hot:'سخن سخنه سخنة سخنين',
 shiver:'رعشه رعشة رجفه رجفة برد ساقعه ساقعة بردان',
 faint:'اغماء اغماء مغمي غشي غشيه وقع مغمي',
 seizure:'تشنج تشنجات صرع نوبه نوبة بيتخبط تخبط',
 pain:'وجع وجعني بيوجعني الم ألم بتوجعني توجع',
 fall:'وقع وقعت طاح طاحت اتزحلق زحلقت نزل سلم سلمه سقف درج',
 bleed:'نزيف دم بينزف نازف بينزل دم',
 heart:'قلب قلبي صدر صدري ضربات بيدق نبض',
 sugar:'سكر سكري سكرى',
 allergy:'حساسيه حساسية طفح هرش هرشه',
 bite:'لسعه لسعة قرصه قرصة عضه عضة لدغه لدغة عقرب ثعبان حيه كلب قطه فار قراد قراده قنديل نحله دبور نمش بق',
 eye:'عين عيني عينه عينو',
 ear:'ودن ودني ودنو اذن',
 tooth:'سن سنان سناني ضرس ضروسي',
 finger:'صباع صوابع صبع اصبع',
 hand:'ايد ايدي ايده كف كفي رسغ معصم',
 leg:'رجل رجلي رجله ساق سمانه سمانة كعب كعبي',
 knee:'ركبه ركبة ركبتي ركبتو',
 back:'ضهر ضهري ظهر ظهري',
 neck:'رقبه رقبة رقبتي',
 shoulder:'كتف كتفي',
 child:'طفل طفلتي ابني بنتي بيبي رضيع مولود عيل ولد صغير صغيره بنت',
 heat:'شمس شمسيه حر شوب حراره الجو',
 cold:'برد سقعه صقعه تلج',
 electric:'كهربا كهرباء صعقه صعقة تيار سلك',
 gas:'غاز سخان مدفاه مدفأة كانون اكسيد',
 drown:'غرق غرقان غرقنا بحيره حمام سباحه بحر ترعه',
 smoke:'دخان حريقه حريقة حريق بيحترق',
 road:'حادثه حادثة حادث عربيه عربية موتوسيكل تصادم خبطته عربيه',
 sharp:'زجاج شظيه شظية مسمار سكينه سكينة سكينه مطواه حديده',
 amput:'بتر اتقطع صوابعه اتقطعت'
};
var LABEL={swell:'ورم',wound:'جرح',burn:'حرق أو سلق',chem:'مادة كاوية',swallow:'بلع',meds:'دوا',more:'زيادة',testis:'الخصية',scrotum:'كيس الصفن',epidid:'البربخ',urine:'البول',stone:'حصوة',anus:'الشرج',piles:'بواسير',fissure:'شرخ',stool:'التبرز',choke:'شرقة',
 breath:'ضيق نفس',dizzy:'دوخة',vision:'النظر',vomit:'ترجيع',stomach:'وجع بطن',head:'صداع',fever:'حرارة',hot:'سخن',
 shiver:'رعشة أو برد',faint:'إغماء',seizure:'تشنج',pain:'وجع',fall:'وقعة',bleed:'نزيف',heart:'قلب أو صدر',
 sugar:'سكر',allergy:'حساسية',bite:'لسعة أو عضة',eye:'عين',ear:'ودن',tooth:'سنان',finger:'صباع',hand:'إيد',
 leg:'رجل',knee:'ركبة',back:'ضهر',neck:'رقبة',shoulder:'كتف',child:'طفل',heat:'شمس أو حر',cold:'برد',
 electric:'كهربا',gas:'غاز',drown:'غرق',smoke:'دخان',road:'حادثة',sharp:'حاجة حادة',amput:'بتر'};
var PHR=[['بواسير',{hemorrhoids:16}],['دم مع التبرز',{hemorrhoids:12,fissure:8,'anal-bleed':2}],['دم في البراز',{hemorrhoids:10,fissure:7,'anal-bleed':2}],['نزيف غزير',{'anal-bleed':14,bleeding:6}],['الخصيه بتوجعني',{torsion:12,epididymitis:5}],['بضاني بتوجعني',{torsion:12,epididymitis:4}],['مش قادر ابول',{retention:16}],['حاجه طالعه من الشرج',{prolapse:14}],['كيس الصفن متورم',{epididymitis:8,'testis-injury':6}],['مش قادر احرك',{fracture:16,dislocate:6}],['مش قادر تحرك',{fracture:16,dislocate:6}],['قادر احرك',{sprain:9}],['قادر تحرك',{sprain:9}],['ورم كبير',{fracture:10}],['تورم كبير',{fracture:10}],['عضم باين',{fracture:20}],['صوت طقطقه',{fracture:12}],['ميه نار',{caustic:14,poisoning:5,chemburn:4}],['ميه ملكي',{caustic:14,poisoning:5}],['ميه بطاريه',{caustic:10,poisoning:8}],['ميه جافيل',{caustic:12,poisoning:6}],['مش قادر يتنفس',{asthma:8,choke:6}],['مش قادر اتنفس',{asthma:8,panic:6}],['وقع على راسه',{head:10}],['فقد الوعي',{fainting:8,cpr:6,seizure:5}]];
var TOK2CON={};
Object.keys(TERMS).forEach(function(c){TERMS[c].split(' ').forEach(function(t){if(!t)return;(TOK2CON[t]=TOK2CON[t]||[]).push(c)})});

/* ---------- كل مفهوم بيرجّح لحالات معينة ---------- */
var W={
 swell:{sprain:7,fracture:6,cut:3,bee:2,anaphylaxis:2,dislocate:3},
 wound:{cut:9,bleeding:5,stab:3,humanbite:2,amputation:2},
 burn:{burn:10,sunburn:4,chemburn:3},
 chem:{chemburn:9,caustic:7,eye:4,poisoning:4,burn:2},
 swallow:{caustic:7,poisoning:7,overdose:4,choke:5,'choke-baby':4},
 choke:{choke:10,'choke-baby':7,cpr:3},
 breath:{asthma:9,choke:5,anaphylaxis:5,panic:5,cpr:4,smoke:3,'cpr-child':3},
 dizzy:{fainting:8,'sugar-low':5,heatexh:5,stroke:4,heatstroke:3},
 vision:{stroke:7,eye:4,fainting:3,'sugar-low':4},
 vomit:{foodpoison:7,'internal-bleed':5,poisoning:4,childdehydration:4},
 stomach:{foodpoison:7,poisoning:4,'internal-bleed':4,cramp:4,caustic:3},
 head:{head:8,stroke:5,seizure:3,childfever:2},
 fever:{childfever:9,newbornfever:7,febrile:7,heatstroke:1,heatexh:2},
 shiver:{hypothermia:9,seizure:3},
 faint:{fainting:9,cpr:7,'sugar-low':6,heatstroke:4,stroke:4},
 seizure:{seizure:10,febrile:7},
 pain:{},
 fall:{spine:4,fracture:6,head:5,sprain:4,road:3,dislocate:3},
 bleed:{bleeding:9,nosebleed:7,'internal-bleed':5,cut:4},
 heart:{heartattack:9,panic:5,'sugar-low':3},
 sugar:{'sugar-low':8,'sugar-high':8},
 allergy:{anaphylaxis:9,bee:4},
 bite:{bee:8,scorpion:7,snake:7,dogbite:7,humanbite:6,tick:6,jellyfish:5},
 eye:{eye:9},
 ear:{earinjury:9,'noseear-object':5},
 tooth:{tooth:9},
 finger:{sprain:6,fracture:5,cut:4,amputation:3},
 hand:{sprain:6,fracture:5,cut:4,electric:3},
 leg:{sprain:6,fracture:5,cramp:4,cut:3},
 knee:{sprain:7,fracture:5,cut:3},
 back:{spine:7,cramp:5,sprain:3},
 neck:{spine:7,choke:2},
 shoulder:{dislocate:7,sprain:5,fracture:3},
 child:{childfever:4,febrile:4,childdehydration:4,newbornfever:4,'choke-baby':4,'cpr-child':4,'cpr-baby':4,'noseear-object':3},
 heat:{heatstroke:7,heatexh:6,sunburn:6},
 cold:{hypothermia:7},
 hot:{burn:4,sunburn:2,heatstroke:3,heatexh:2},
 meds:{overdose:9,poisoning:5,caustic:2,allergy:2},
 more:{overdose:9},
 electric:{electric:10},
 gas:{gasleak:10},
 drown:{drowning:10},
 smoke:{smoke:10},
 road:{road:9,fracture:3,head:3},
 sharp:{stab:7,cut:4},
 amput:{amputation:10,bleeding:4},
 testis:{torsion:10,'testis-injury':8,epididymitis:7,hernia:4},
 scrotum:{epididymitis:6,'testis-injury':6,torsion:5,hernia:4},
 epidid:{epididymitis:12},
 stone:{retention:4},
 anus:{hemorrhoids:8,fissure:8,'anal-bleed':6,'anal-abscess':6,prolapse:5,'rectal-foreign':4},
 piles:{hemorrhoids:14},
 fissure:{fissure:13},
 stool:{hemorrhoids:5,fissure:5,'anal-bleed':5,prolapse:4}
};
var REL={eye:['chemburn','head'],tooth:['cut','head'],electric:['burn','cpr'],ear:['head','bleeding'],
 bee:['anaphylaxis'],tick:['bee'],jellyfish:['bee'],scorpion:['snake','bee'],snake:['scorpion'],cramp:['sprain'],
 fainting:['sugar-low','heatstroke'],panic:['asthma'],gasleak:['smoke'],smoke:['gasleak'],drowning:['cpr'],
 hypothermia:['fainting'],sunburn:['burn'],foodpoison:['childdehydration'],overdose:['poisoning'],
 caustic:['poisoning'],newbornfever:['childfever'],febrile:['childfever'],childdehydration:['foodpoison'],
 'noseear-object':['earinjury'],amputation:['bleeding'],stab:['bleeding'],road:['fracture','head'],
 dislocate:['fracture'],nosebleed:['bleeding'],'internal-bleed':['bleeding'],humanbite:['dogbite'],
 dogbite:['humanbite'],chemburn:['burn'],heatstroke:['heatexh'],heatexh:['heatstroke'],asthma:['panic'],
 'sugar-low':['fainting'],torsion:['testis-injury','epididymitis'],hemorrhoids:['fissure','anal-bleed'],'anal-bleed':['hemorrhoids','fissure'],epididymitis:['torsion'],stroke:['head'],heartattack:['panic'],anaphylaxis:['bee']};
function byId(id){for(var i=0;i<CASES.length;i++)if(CASES[i].id===id)return CASES[i];return null;}
var DANGERPH=['نزيف شديد','بينزف كتير','دم كتير','بلع ميه نار','بلع مادة كاويه','شرب كلور','شرب منظف','شرب بنزين',
 'مش قادر يتنفس','مش قادر اتنفس','مش بيتنفس','ضيق نفس شديد','فقد الوعي','فقدان وعي','مغمي','مش بيرد','تشنج','بيتشنج',
 'حرق كبير','حرق جامد','حريق','نزيف غزير','دم غزير','خبطه في الراس','وقع على راسه','غرق','صعقه','كهربا','تسمم','جرعه زياده'];
var DANGERCON={seizure:1,faint:1,drown:1,smoke:1,gas:1,electric:1,chem:1,amput:1,road:1,choke:1};
var SOFT=['حرقان في البول','حرقان البول','دم في البول','البول فيه دم','كثرة التبول','كثره التبول','الم اسفل البطن','ألم أسفل البطن','حكة الشرج','حكه في الشرج','سلس البول'];
var DEFAULT=['bleeding','burn','fracture'];

/* ---------- كلمات الحالة ---------- */
CASES.forEach(function(c){
  var toks={};
  var GEN={'بتوجعني':1,'وجعني':1,'بيوجعني':1,'وجع':1,'الم':1,'توجعني':1,'دم':1,'نزيف':1,'حاجه':1,'حاجة':1};
  (norm(c.n)+' '+(c.kw||[]).map(norm).join(' ')).split(' ').forEach(function(t){if(!t||GEN[t])return;toks[t]=1;if(/^و./.test(t)&&t.length>3)toks[t.slice(1)]=1;});
  c._tok=toks;
  c._ph=(c.kw||[]).map(norm).filter(function(k){return k.indexOf(' ')>-1});
});
var N=CASES.length, DF={}, IW={};
CASES.forEach(function(c){ for(var t in c._tok){ DF[t]=(DF[t]||0)+1; } });
Object.keys(DF).forEach(function(t){ IW[t]=Math.log(1+N/Math.max(1,DF[t])); });
function tw(t){ return IW[t]||0.2; }
function lookup(t){
  var hit=TOK2CON[t];
  if(hit)return hit;
  var v=t.replace(/^ال/,'');
  hit=TOK2CON[v]; if(hit)return hit;
  var pre=['بي','بت','يت','ات','است','م','ب','ت','ن','ي','ه','و','ف','ل'];
  for(var i=0;i<pre.length;i++){
    if(v.indexOf(pre[i])===0&&v.length-pre[i].length>=3){var x=v.slice(pre[i].length);if(TOK2CON[x])return TOK2CON[x];}
  }
  if(/[هي]$/.test(v)&&TOK2CON[v.slice(0,-1)])return TOK2CON[v.slice(0,-1)];
  return null;
}
function search(raw){
  var q=norm(raw);
  if(!q)return {empty:true,list:[]};
  var toks=[];
  q.split(' ').forEach(function(t){ if(!t||STOP[t])return; toks.push(t); if(/^و./.test(t)&&t.length>3&&!STOP[t.slice(1)])toks.push(t.slice(1)); });
  var con={}, labels=[];
  toks.forEach(function(t){
    if(/^[0-9]+$/.test(t)){var n=+t; if(n>=38&&n<=42){con.fever=(con.fever||0)+2;labels.push('حرارة '+t);} return;}
    var cs=lookup(t);
    if(cs)cs.forEach(function(c){con[c]=(con[c]||0)+1;if(labels.indexOf(LABEL[c])<0)labels.push(LABEL[c]);});
  });
  var bonus={};
  function combo(a,b,id,w){ if(con[a]&&con[b]) bonus[id]=(bonus[id]||0)+w; }
  combo('ear','bleed','earinjury',12); combo('eye','chem','eye',8); combo('head','fall','head',6);
  combo('child','seizure','febrile',8); combo('child','breath','cpr-child',6); combo('child','choke','choke-baby',8);
  PHR.forEach(function(pr){if(q.indexOf(pr[0])>-1){for(var k in pr[1])bonus[k]=(bonus[k]||0)+pr[1][k];}});
  var danger=DANGERPH.some(function(p){return q.indexOf(p)>-1})||Object.keys(con).some(function(c){return DANGERCON[c]});
  var scored=[];
  CASES.forEach(function(c){
    var s=0,why=[];
    toks.forEach(function(t){
      if(c._tok[t]){s+=1.5*tw(t);if(why.length<2&&LABEL[t]!=='undefined')why.push(t);}
      else if(t.length>=4){
        for(var k in c._tok){if(k.length>=4&&(k.indexOf(t)===0||t.indexOf(k)===0)){s+=0.9*tw(k);break;}}
      }
    });
    for(var cc in con){ if(W[cc]&&W[cc][c.id]) s+=W[cc][c.id]; }
    if(bonus[c.id]) s+=bonus[c.id];
    c._ph.forEach(function(p){ if(q.indexOf(p)>-1){ var ws=p.split(' ').reduce(function(a,t){return a+tw(t)},0); s+=1.4*Math.max(2,ws); } });
    if(s>0)scored.push({c:c,s:s,danger:!!c.danger,why:why});
  });
  scored.sort(function(a,b){ if(danger&&b.danger!==a.danger)return b.danger-a.danger; return b.s-a.s; });
  window.__faDebug=scored.slice(0,6).map(function(x){return x.c.id+':'+x.s});
  var list=scored.slice(0,3);
  if(!list.length){
    list=DEFAULT.map(function(id){for(var i=0;i<CASES.length;i++)if(CASES[i].id===id)return {c:CASES[i],s:0,danger:!!CASES[i].danger,why:[]};}).filter(Boolean);
  }
  if(list.length<3){
    var have={}; list.forEach(function(r){have[r.c.id]=1});
    function add(id){
      if(list.length>=3||have[id])return;
      var c=byId(id); if(!c)return;
      if(/^cpr/.test(id)&&!(con.breath||con.faint||con.choke))return;
      have[id]=1; list.push({c:c,s:0,danger:!!c.danger,why:[],pad:true});
    }
    list.slice().forEach(function(r){ (REL[r.c.id]||[]).forEach(add); });
    if(list.length<3){
      var topCat=list[0]?list[0].c.cat:'inj';
      CASES.forEach(function(c){ if(c.cat===topCat&&!c.danger)add(c.id); });
    }
  }
  var conLabels=Object.keys(con).map(function(c){return LABEL[c]}).filter(Boolean).slice(0,2);
  list.forEach(function(r){
    var w=r.why.filter(function(x){return LABEL[x]});
    var parts=w.length?w:[];
    conLabels.forEach(function(l){if(parts.indexOf(l)<0)parts.push(l)});
    r.reason = r.pad ? 'كمان ممكن تكون قريبة — شوف الأعراض'
             : parts.length ? 'أقرب حاجة لأنك قلت: '+parts.slice(0,3).join(' · ')
                            : 'مفيش كلمة مطابقة، دي أكتر حاجة قريبة من حالتك';
  });
  var amb=false, ask=null;
  if(scored.length>1 && !danger){
    var s1=scored[0].s, s2=scored[1].s;
    if(s1>0 && (s1-s2) < Math.max(1.2, 0.12*s1)){ amb=true; ask={a:{id:scored[0].c.id,name:scored[0].c.n},b:{id:scored[1].c.id,name:scored[1].c.n}}; }
  }
  var soft=SOFT.some(function(p){return q.indexOf(norm(p))>-1})&&!/نزيف غزير|دم غزير/.test(q);
  return {empty:false,list:list,danger:danger,soft:soft,ambiguous:amb,ask:ask};
}
window.__faSearch=search;

/* ---------- الرد الحي: الاسم فوق، الأسئلة، وبعدها اللي يعمله، والأمراض آخر حاجة ---------- */
var CALL123={'rectal-foreign':1,bleeding:1,cpr:1,'cpr-child':1,'cpr-baby':1,choke:1,'choke-baby':1,drowning:1,smoke:1,poisoning:1,overdose:1,caustic:1,gasleak:1,electric:1,heartattack:1,stroke:1,anaphylaxis:1,seizure:1,febrile:1,'sugar-low':1,head:1,spine:1,road:1,'internal-bleed':1,stab:1,amputation:1,burn:1,chemburn:1,heatstroke:1,hypothermia:1,childdehydration:1,newbornfever:1,childfever:1,torsion:1,'anal-bleed':1,prolapse:1,retention:1,'anal-abscess':1,fracture:1,dislocate:1,asthma:1,eye:1,snake:1,scorpion:1};
function esc(s){return String(s==null?'':s).replace(/[&<>"]/g,function(c){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]})}
function li(a){return (a||[]).map(function(x){return '<li>'+esc(x)+'</li>'}).join('')}
var FAQ={
 heartattack:{q:'مع الوجع ده، عندك ضيق نفس أو عرق بارد أو غثيان؟',y:'',n:''},
 sprain:{q:'مش قادر تحرك المكان خالص؟',y:'مش قادر احرك',n:'قادر احرك'},
 fracture:{q:'مش قادر تحرك المكان خالص؟',y:'مش قادر احرك',n:'قادر احرك'},
 dislocate:{q:'مش قادر تحرك المكان خالص؟',y:'مش قادر احرك',n:'قادر احرك'},
 hemorrhoids:{q:'الدم غزير أو حسيت بدوخة أو عرق بارد؟',y:'نزيف غزير دم كتير دوخة عرق بارد',n:'دم نقط بسيطة'},
 fissure:{q:'الدم غزير أو حسيت بدوخة أو عرق بارد؟',y:'نزيف غزير دم كتير دوخة عرق بارد',n:'دم نقط بسيطة'},
 cut:{q:'النزيف لسه شغال ومش بيقف بالضغط؟',y:'نزيف شديد بينزف',n:''},
 bleeding:{q:'الدم وقف بالضغط؟',y:'',n:'جرح بسيط'},
 burn:{q:'إيه اللي حصل؟ مية مغلية أو زيت سخن؟',y:'مية مغلية زيت سخن',n:''},
 chemburn:{q:'المادة كيماوية (كلور، منظف، حمض)؟',y:'كيماوي',n:''},
 choke:{q:'حاجة دخلت في زوره أو شرق على أكل؟',y:'بلع حاجة في زوره',n:''},
 asthma:{q:'بيصفّر في صدرك أو عندك ربو؟',y:'صفير ربو',n:''},
 fainting:{q:'فقد الوعي خالص ولا لسه حاسس بدوخة؟',y:'فقد الوعي',n:'دوخة'},
 'sugar-low':{q:'عنده سكر أو أخد دوا سكر؟',y:'سكر',n:''},
 overdose:{q:'أخد حبوب زيادة عن الجرعة؟',y:'جرعة زيادة حبوب',n:''},
 tooth:{q:'السن اتخلع ولا لسه في مكانه؟',y:'سن اتخلع',n:''}
};
(function(){
  var EMPTYDIS={'breastfeeding':1,'teething':1,'vitddef':1,'stress':1,'g6pd':1,'bfproblems':1,'formulafeed':1,'lowbirthweight':1,'newbornscreen':1,'babystool':1,'milia':1,'firstdays':1,'safesleep':1,'babyweight':1};
  var answers=[], faAns=null, forced=null;
  function param(){try{return new URLSearchParams(location.search).get('q')||''}catch(e){return ''}}
  function composed(){
    var inp=document.getElementById('q');
    var base=(inp&&inp.value)||param();
    return (base+' '+(faAns?faAns.text:'')+' '+answers.join(' ')).replace(/\s+/g,' ').trim();
  }
  var hideDis=false;
  function moveResults(){
    var stage=document.getElementById('stage'), dis=document.getElementById('disout');
    if(!stage||!dis)return;
    var res=stage.querySelectorAll('.res');
    if(hideDis&&res.length){ stage.innerHTML=''; dis.innerHTML=''; return; }
    if(!res.length)return;
    var note=stage.querySelector('.note');
    dis.innerHTML='';
    if(note)dis.appendChild(note);
    [].forEach.call(res,function(r){
      var a=r.querySelector('a[href^="dis-"]')||r.querySelector('a');
      var href=a?a.getAttribute('href')||'':'';
      var id=href.replace(/^dis-/,'').replace(/\.html.*$/,'');
      if(EMPTYDIS[id]) return;
      var sd=null; try{ sd=(window.SHAFA_DIS||[]).filter(function(x){return x.id===id})[0]; }catch(e){}
      if(sd&&sd.src&&!r.querySelector('.src-note')){
        var p2=document.createElement('div'); p2.className='src-note';
        p2.style.cssText='font-family:var(--ff);font-size:0.6875rem;color:var(--muted);margin-top:4px';
        p2.textContent='المصدر: '+sd.src; r.appendChild(p2);
      }          /* مرض بلا محتوى مينفعش يطلع نتيجة */
      dis.appendChild(r);
    });
    stage.innerHTML='';
  }
  function render(){
    var name=document.getElementById('faname'), el=document.getElementById('faout');
    if(!name||!el)return;
    var raw=composed(), nq=norm(raw);
    if(!nq){name.innerHTML='';el.innerHTML='';return;}
    var r=search(raw);
    if(forced){
      var idx=-1; for(var i=0;i<r.list.length;i++) if(r.list[i].c.id===forced) idx=i;
      if(idx>0){ var t=r.list[0]; r.list[0]=r.list[idx]; r.list[idx]=t; }
      r.ambiguous=false;
    }
    var top=r.list[0];
    if(!top){name.innerHTML='';el.innerHTML='';return;}
    var c=top.c;
    if(window.SHAFA_HOLD){name.innerHTML='';el.innerHTML='';var fb=document.getElementById('fabox');if(fb)fb.innerHTML='';return;}
    // كام كلمة من كلمات الحالة موجودة حرفيًا في كلامه؟ (السؤال بيتوقف عليها)
    var exactMatch=0, nq2=norm(raw);
    (c.kw||[]).forEach(function(k){var nk=norm(k);if(nk&&(' '+nq2+' ').indexOf(' '+nk+' ')>-1)exactMatch++;});
    name.innerHTML='<div class="slabel" style="margin-top:10px"><h2>'+esc(c.n)+'</h2></div>'+
      '<p style="font-family:var(--ff);font-size:0.75rem;color:var(--muted);margin:2px 0 8px">'+esc(top.reason)+'</p>';
    if(c.src) name.innerHTML+='<p style="font-family:var(--ff);font-size:0.6875rem;color:var(--muted);margin:0 0 8px">المصدر: '+esc(c.src)+'</p>';
    var askHtml='';
    if(!window.SHAFA_NOQ){
      var q=FAQ[c.id];
      if(q&&!faAns&&!forced&&exactMatch>0){
        askHtml='<div class="q"><span class="qn">سؤال واحد يوضّح</span><div class="qt">'+esc(q.q)+'</div>'+
          '<button class="opt faq-opt" data-y="1">أيوه</button><button class="opt faq-opt" data-y="0">لأ</button></div>';
      }
    }
    if(askHtml){
      // وقت السؤال: السؤال بس، مفيش اسم حالة ولا خطوات ولا محتوى تحته
      name.innerHTML=askHtml;
      el.innerHTML='';
      var fb0=document.getElementById('fabox'); if(fb0)fb0.innerHTML='';
      /* بنخفي نتايج الأمراض بس لما الإسعاف يبقى مطابق بكلمة المستخدم نفسها،
         مش لما يكون «أقرب حاجة» — عشان تخمين غلط مياكلش نتيجة الاستشارة */
      hideDis=!!(CALL123[c.id]&&!r.soft&&exactMatch>0);
      moveResults();
      return;
    }
    var h='';
    if(r.soft){ h+='<div class="note" style="margin-top:0"><p><b>مفيش إسعاف أولي مطلوب للحالة دي</b> — دي أعراض محتاجة دكتور، وشوف الأمراض المحتملة تحت.</p></div>'; }
    else if(c.steps&&c.steps.length) h+='<div class="block blk-take" style="margin-top:10px"><h5>اعمل إيه دلوقتي — بالترتيب</h5><ol>'+li(c.steps)+'</ol></div>';
    if(!r.soft&&c.dont&&c.dont.length) h+='<div class="note" style="margin-top:10px;border:1px dashed var(--red);background:var(--redsoft)"><p><b>متعملش كده:</b></p><ul>'+li(c.dont)+'</ul></div>';
    if(!r.soft&&c.after) h+='<div class="block" style="margin-top:10px"><h5>بعد كده</h5><p>'+esc(c.after)+'</p></div>';
    if(!r.soft&&c.call&&c.call.length){
      h+= CALL123[c.id]
        ? '<div class="note red" style="margin-top:10px"><p><b>اتصل بـ١٢٣ فورًا لو حصل أي حاجة من دي:</b></p><ul>'+li(c.call)+'</ul></div>'
        : '<div class="note" style="margin-top:10px"><p><b>روح لدكتور أو طوارئ لو حصل أي حاجة من دي:</b></p><ul>'+li(c.call)+'</ul></div>';
    }
    if(r.list.length>1){
      h+='<div class="slabel" style="margin-top:14px"><h2>حالات تانية ممكن تكون قريبة</h2></div>';
      r.list.slice(1).forEach(function(x){
        h+='<a class="row" href="fa-'+x.c.id+'.html"><div class="tx"><h4>'+esc(x.c.n)+(x.c.danger?' <i class="rx">خطر</i>':'')+'</h4></div><div class="chev"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M15 6l-6 6 6 6"/></svg></div></a>';
      });
    }
    el.innerHTML=h;
    hideDis=!!(CALL123[c.id]&&!r.soft&&exactMatch>0);
    moveResults();
  }
  document.addEventListener('click',function(e){
    var pk=e.target&&e.target.closest?e.target.closest('.faq-pick'):null;
    if(pk){ forced=pk.getAttribute('data-pick'); render(); return; }
    var f=e.target&&e.target.closest?e.target.closest('.faq-opt'):null;
    if(f){
      var yes0=f.getAttribute('data-y')==='1';
      var nm=document.getElementById('faname');
      var r0=search(composed());
      var cid=r0.list[0]?r0.list[0].c.id:'';
      var qq=FAQ[cid];
      if(qq){ faAns={text: yes0?qq.y:qq.n, yes:yes0}; }
      render(); return;
    }
    var b=e.target&&e.target.closest?e.target.closest('.opt'):null;
    if(!b)return;
    var box=b.closest('.q'), qt=box?box.querySelector('.qt'):null;
    var tag=(qt?qt.textContent:'').replace(/^\s*عندك\s*/,'').replace(/[؟?]\s*$/,'').trim();
    var yes=b.getAttribute('data-a')==='1';
    if(tag){
      if(yes) answers.push(tag);
      else if(/^مش/.test(tag)) answers.push(tag.replace(/^مش\s*/,''));
    }
    setTimeout(render,20); setTimeout(render,200);
  },true);
  function ready(){
    var inp=document.getElementById('q');
    if(inp){
      inp.addEventListener('input',function(){answers=[];faAns=null;forced=null;render();});
      inp.addEventListener('change',render);
    }
    var go=document.getElementById('go'); if(go)go.addEventListener('click',function(){answers=[];faAns=null;forced=null;setTimeout(render,60)});
    var stage=document.getElementById('stage');
    if(stage&&window.MutationObserver)new MutationObserver(function(){moveResults();}).observe(stage,{childList:true});
    render(); setTimeout(render,120);
  }
  window.SHAFA_FA_RENDER=render;
  window.SHAFA_SEARCH=search;
  if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',ready);else ready();
})();
})();
