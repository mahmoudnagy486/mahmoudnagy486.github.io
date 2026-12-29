/* خطة الحفظ — تطبيق ثابت بلا بناء */
'use strict';

// Western digits everywhere in the interface: Arabic-Indic ٥ reads as a dot at small sizes
const AR_IND='٠١٢٣٤٥٦٧٨٩';
const ar=n=>String(n).replace(/[0-9]/g,d=>AR_IND[+d]);
// ranges must stay left-to-right inside RTL text, or "1–12" flips to "12–1"
const rng=(a,b)=>'<span dir="ltr">'+a+'–'+b+'</span>';
const $=s=>document.querySelector(s);
const esc=s=>String(s).replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));

function iso(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');}
function today(){return iso(new Date());}
function addDays(s,n){const [y,m,d]=s.split('-').map(Number);const x=new Date(y,m-1,d);x.setDate(x.getDate()+n);return iso(x);}
const WD=['الأحد','الاثنين','الثلاثاء','الأربعاء','الخميس','الجمعة','السبت'];
const MO=['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
function fmtDate(s){const [y,m,d]=s.split('-').map(Number);const x=new Date(y,m-1,d);return WD[x.getDay()]+' '+ar(d)+' '+MO[m-1];}
function daysBetween(a,b){const p=s=>{const [y,m,d]=s.split('-').map(Number);return Date.UTC(y,m-1,d)};return Math.round((p(b)-p(a))/864e5);}

const KEY='quranPlan.v1';
const ST={meta:null,text:null,route:'today',openSeg:null,mapSurah:null,test:null,read:null};

function freshState(){
  const t=today();
  return {v:1,
    settings:{startSurah:2,startAyah:1,endSurah:2,endAyah:286,dailyCount:1,startDate:t},
    day:{date:t,count:null},
    notifs:{ward:{on:false,time:'07:00'},mulk:{on:false,time:'21:00'},
            kahf:{on:false,time:'08:00'},baqarah:{on:false,time:'21:30'}},
    ayahs:{}, play:{from:null,to:null,perAyah:3,loops:1,gap:600}, lastPos:null,
    progress:{}, history:[], customTitles:{}, marks:{}};
}
function loadState(){
  try{const raw=localStorage.getItem(KEY); if(!raw) return freshState();
    const s=JSON.parse(raw); if(!s||!s.settings) return freshState();
    s.progress=s.progress||{}; s.history=s.history||[]; s.customTitles=s.customTitles||{}; s.marks=s.marks||{};
    s.day=s.day||{date:today(),count:null};
    s.notifs=notifDefaults(s.notifs, s.reminder);
    delete s.reminder;
    s.ayahs=s.ayahs||{};
    s.play=Object.assign({from:null,to:null,perAyah:3,loops:1,gap:600}, s.play||{});
    return s;
  }catch(e){return freshState();}
}
const NOTIFS=[
  {key:'ward',name:'ورد اليوم',desc:'تذكير يومي بورد الحفظ',def:'07:00',dow:-1,
   body:'وقت الورد اليومي — افتح حفظي واحفظ صفحتك.'},
  {key:'mulk',name:'سورة الملك',desc:'كل يوم',def:'21:00',dow:-1,
   body:'وقت سورة الملك — اقرأها الليلة.'},
  {key:'kahf',name:'سورة الكهف',desc:'كل جمعة',def:'08:00',dow:5,
   body:'جمعة مباركة — وقت سورة الكهف.'},
  {key:'baqarah',name:'آخر آيتين من البقرة',desc:'كل يوم',def:'21:30',dow:-1,
   body:'وقت آخر آيتين من البقرة — آمَنَ الرَّسُولُ…'},
  {key:'morning',name:'أذكار الصباح',desc:'كل يوم',def:'06:00',dow:-1,
   body:'وقت أذكار الصباح — افتح حفظي وابدأ الأذكار.'},
  {key:'evening',name:'أذكار المساء',desc:'كل يوم',def:'18:00',dow:-1,
   body:'وقت أذكار المساء — افتح حفظي وابدأ الأذكار.'}
];
function notifDefaults(cur,legacy){
  const out={};
  for(const n of NOTIFS){
    const c=(cur&&cur[n.key])||{};
    out[n.key]={on:!!c.on, time:/^\d{2}:\d{2}$/.test(c.time||'')?c.time:n.def};
  }
  if(legacy&&typeof legacy==='object'&&legacy.on!==undefined){
    out.ward.on=!!legacy.on;
    if(/^\d{2}:\d{2}$/.test(legacy.time||'')) out.ward.time=legacy.time;
  }
  return out;
}
let state=loadState();
function save(){try{localStorage.setItem(KEY,JSON.stringify(state));}catch(e){toast('تعذّر الحفظ في المتصفح');}}

function toast(msg){const t=$('#toast');t.textContent=msg;t.hidden=false;clearTimeout(t._t);t._t=setTimeout(()=>t.hidden=true,2200);}

/* ---------- data ---------- */
async function loadMeta(){ if(ST.meta) return ST.meta;
  const r=await fetch('data/meta.json'); ST.meta=await r.json(); return ST.meta; }
async function loadText(s){ ST.text=ST.text||{};
  if(ST.text[s]) return ST.text[s];
  const r=await fetch('data/text/'+String(s).padStart(3,'0')+'.json');
  if(!r.ok) throw new Error('text '+s);
  const j=await r.json(); ST.text[s]=j; return j; }

function surahName(n){return ST.meta.surahs[n-1].name;}
function surahAyat(n){return ST.meta.surahs[n-1].ayat;}

function segmentsOf(s){
  const m=ST.meta;
  const starts=[...new Set([...(m.rukus[s]||[]),...((m.cuts&&m.cuts[s])||[])])].sort((a,b)=>a-b);
  const ayat=surahAyat(s), out=[];
  for(let i=0;i<starts.length;i++){
    const from=starts[i], to=i+1<starts.length?starts[i+1]-1:ayat;
    const key=s+':'+from;
    const curated=(m.titles[s]||{})[String(from)];
    out.push({surah:s,from,to,key,title:state.customTitles[key]||curated||null,curated:!!curated});
  }
  return out;
}

const KHATMA={topics:{label:'الموضوعات'},juz:{label:'الأجزاء',unit:'الجزء'},hizb:{label:'الأحزاب',unit:'الحزب'},rub:{label:'الأرباع',unit:'الربع'}};
function khatmaMode(){ return (state.settings&&state.settings.mode)||'topics'; }
function khatmaUnits(mode){
  const units=[]; let cur=null;
  for(let s=1;s<=114;s++){
    const runs=(ST.juz&&ST.juz[String(s)])||[];
    for(const run of runs){
      const k=mode==='juz'?('j'+run[2]):(mode==='hizb'?('h'+run[3]):('q'+run[4]));
      if(!cur||cur.key!==k){
        cur={key:k,mode:mode,unit:(mode==='juz'?run[2]:(mode==='hizb'?run[3]:run[4])),parts:[]};
        units.push(cur);
      }
      const last=cur.parts[cur.parts.length-1];
      if(last&&last.surah===s&&last.to===run[0]-1) last.to=run[1];
      else cur.parts.push({surah:s,from:run[0],to:run[1],key:k});
    }
  }
  units.forEach(u=>{
    const p=u.parts[0];
    u.surah=p.surah; u.from=p.from; u.to=p.to;
    u.ayat=u.parts.reduce((a,x)=>a+(x.to-x.from+1),0);
    u.title=(KHATMA[u.mode].unit||'')+' '+ar(u.unit);
  });
  return units;
}
/* المواضيع المختارة بتتجمّع كوحدة واحدة: ختمة واحدة، مش مقطع لكل موضوع */
function topicWard(){ const a=(state.settings&&state.settings.topicWard)||[]; return a.slice().sort((x,y)=>x-y); }
function topicWardUnit(){
  const s=(state.settings&&state.settings.topicWardSurah)||state.settings.startSurah;
  const tw=topicWard();
  const parts=unitsForSurah(s).filter(g=>tw.indexOf(g.from)>=0).map(g=>({surah:s,from:g.from,to:g.to,key:s+':'+g.from}));
  if(!parts.length) return null;
  const first=parts[0], last=parts[parts.length-1];
  const ayat=parts.reduce((a,p)=>a+(p.to-p.from+1),0);
  return {key:'tw'+s+':'+first.from+'-'+last.to, mode:'topics', surah:s, from:first.from, to:last.to,
          parts:parts, ayat:ayat, title:'مواضيع مختارة ('+ar(parts.length)+')'};
}
function planSegments(){
  const mode=khatmaMode();
  if(mode==='topics'){ const u=topicWardUnit(); if(u) return [u]; }
  if(mode!=='topics'){ if(!ST.juz) return []; return khatmaUnits(mode); }
  const st=state.settings, out=[];
  for(let s=st.startSurah;s<=st.endSurah;s++){
    for(const seg of segmentsOf(s)){
      let from=seg.from, to=seg.to;
      if(s===st.startSurah) from=Math.max(from,st.startAyah);
      if(s===st.endSurah) to=Math.min(to,st.endAyah);
      if(to>=from) out.push(Object.assign({},seg,{from,to,parts:[{surah:s,from:from,to:to,key:seg.key}]}));
    }
  }
  return out;
}
/* أي وحدة ختمة بتتفرّد لأجزاء (سورة/من/إلى) عشان الاختبار والقراءة */
function flatSegs(segs){
  const out=[];
  (segs||[]).forEach(u=>{
    const parts=(u.parts&&u.parts.length)?u.parts:[{surah:u.surah,from:u.from,to:u.to}];
    parts.forEach(p=>out.push({surah:p.surah,from:p.from,to:p.to,key:u.key,title:u.title||null,unit:u.unit||null,mode:u.mode||null}));
  });
  return out;
}
function planLabel(){
  const mode=khatmaMode();
  if(mode!=='topics'){
    const n=(planSegments()||[]).length;
    return 'ختمة '+KHATMA[mode].label+' · '+ar(n)+' '+(KHATMA[mode].unit||'');
  }
  const st=state.settings;
  if(st.startSurah===st.endSurah) return 'سورة '+surahName(st.startSurah);
  return 'من '+surahName(st.startSurah)+' إلى '+surahName(st.endSurah);
}
function dayCount(){
  if(state.day && state.day.date===today() && state.day.count) return state.day.count;
  return state.settings.dailyCount||1;
}
function setDayCount(n){
  state.day={date:today(),count:Math.max(1,Math.min(6,n))}; save(); render();
}
function todayPortion(){
  const plan=planSegments();
  const fresh=plan.filter(s=>{const p=state.progress[s.key]; return !p || !p.stage;});
  const n=dayCount();
  return {list:fresh.slice(0,n), n, freshCount:fresh.length, planCount:plan.length};
}
function dueReviews(){
  const t=today();
  const byKey={};
  planSegments().forEach(u=>{ byKey[u.key]=u; });
  return Object.keys(state.progress).map(k=>state.progress[k])
    .filter(p=>p.stage>0 && p.due && p.due<=t)
    .sort((a,b)=>a.due<b.due?-1:1)
    .map(p=>{
      let u=byKey[p.key];
      if(!u){ const segs=segmentsOf(p.surah); const seg=segs.find(x=>x.from===p.from);
        u={surah:p.surah,from:p.from,to:p.to,key:p.key||(p.surah+':'+p.from),title:p.title||null,
           parts:[{surah:p.surah,from:p.from,to:p.to,key:p.key||(p.surah+':'+p.from)}]}; }
      return Object.assign({},u,{p:p});
    });
}
function statusOf(key){
  const p=state.progress[key];
  if(!p||!p.stage) return {cls:'',label:'لم يبدأ'};
  if(p.stage>=4 && p.strength>=70) return {cls:'g',label:'متين'};
  if(p.strength<50) return {cls:'r',label:'ضعيف'};
  return {cls:'y',label:'قيد التثبيت'};
}
function grade(segs, score){
  const pass=score>=0.8, t=today();
  segs.forEach(seg=>{
    let p=state.progress[seg.key];
    if(!p) p=state.progress[seg.key]={key:seg.key,surah:seg.surah,from:seg.from,to:seg.to,stage:0,due:null,strength:0,tests:0,correct:0,last:null};
    p.tests++; if(pass) p.correct++;
    p.last=t;
    if(pass){ p.stage=Math.min(p.stage+1,7); const iv=[0,1,2,4,8,16,32,60][p.stage]; p.due=addDays(t,iv); p.strength=Math.min(100,Math.max(40,p.strength)+15); }
    else { p.stage=Math.max(1,p.stage); p.due=addDays(t,1); p.strength=Math.max(5,p.strength-15); }
  });
  state.history.push({date:t,segments:segs.map(s=>s.key),score:Math.round(score*100)});
  if(state.history.length>400) state.history=state.history.slice(-400);
  save();
}

/* ---------- views ---------- */
function nav(active){
  const tabs=[['today','اليوم'],['index','المصحف'],['map','الخريطة'],['progress','التقدّم']];
  return '<nav class="nav">'+tabs.map(([r,l])=>
    `<a href="#/${r}" class="${active===r?'on':''}"><span class="d"></span>${l}</a>`).join('')+'</nav>';
}
function statusBar(){
  return `<div class="status"><span>${ar(new Date().getHours()%12||12)}:${ar(String(new Date().getMinutes()).padStart(2,'0'))}</span><span>خطة الحفظ</span></div>`;
}
function gear(){return `<button class="iconbtn" data-act="go" data-to="#/plan" aria-label="الإعدادات">
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-2.9 1.2V21a2 2 0 1 1-4 0v-.1A1.7 1.7 0 0 0 7 19.4a1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.7 1.7 0 0 0 3 14a1.7 1.7 0 0 0-1.6-1H1a2 2 0 1 1 0-4h.1A1.7 1.7 0 0 0 3 7a1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.7 1.7 0 0 0 7 3h.1A1.7 1.7 0 0 0 8 1.4V1a2 2 0 1 1 4 0v.1A1.7 1.7 0 0 0 14 3h.1a1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1A1.7 1.7 0 0 0 21 7v.1a1.7 1.7 0 0 0 1.6 1H23a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg></button>`;}

function segRow(seg,{idx,status,action,extra}={}){
  const st=status||statusOf(seg.key);
  const title=seg.title||('المقطع '+ar(idx||0));
  return `<div class="seg ${st.cls==='g'?'done':''}" ${action?`data-act="${action}" data-key="${seg.key}"`:''}>
    <div class="n">${ar(idx||'')}</div>
    <div class="body"><div class="t">${esc(title)}</div>
      <div class="r">${seg.mode?(esc(surahName(seg.surah))+' '+rng(ar(seg.from),ar(seg.to))+' · '+ayahCount(seg.ayat||(seg.to-seg.from+1))):('الآيات '+rng(ar(seg.from),ar(seg.to))+' · '+ayahCount(seg.to-seg.from+1))}</div></div>
    <span class="chip ${st.cls}">${st.label}</span>${extra||''}</div>`;
}

function viewToday(){
  const {list,n,freshCount,planCount}=todayPortion();
  const due=dueReviews();
  const totalAyat=planSegments().reduce((a,s)=>a+(s.to-s.from+1),0);
  if(!planCount) return statusBar()+`<div class="appbar"><div><div class="ttl">خطة اليوم</div><div class="sub">${fmtDate(today())}</div></div>${gear()}</div>
    <div class="content"><div class="empty">لم تُضبط الخطة بعد.<br>اختر بداية ونهاية ما تريد حفظه.</div>
    <button class="btn" data-act="go" data-to="#/plan">اضبط الخطة</button></div>`+nav('today');

  const segHtml=list.length?list.map((s,i)=>{
    const p=state.progress[s.key];
    return segRow(s,{idx:i+1,status:{cls:'',label:p?'قيد التثبيت':'جديد'}});
  }).join(''):'<div class="empty">أتممت مقاطع هذه الخطة.<br>راجع ما حفظته اليوم.</div>';

  const dueHtml=due.length?due.slice(0,5).map((s,i)=>{
    const late=daysBetween(s.p.due,today());
    return `<div class="seg"><div class="n">${ar(i+1)}</div><div class="body">
      <div class="t">${esc(s.title||('المقطع '+ar(i+1)))}</div>
      <div class="r">الآيات ${rng(ar(s.from),ar(s.to))} · ${late>0?'متأخرة '+ar(late)+' يوم':'مستحقة اليوم'}</div></div>
      <span class="chip ${late>0?'r':'y'}">${late>0?'متأخرة':'اليوم'}</span></div>`;
  }).join(''):'<div class="empty">لا مراجعة مستحقة اليوم.</div>';

  return statusBar()+`
  <div class="appbar"><div><div class="ttl">خطة اليوم</div><div class="sub">${fmtDate(today())} · ${esc(planLabel())}</div></div>${gear()}</div>
  <div class="content">
    <div class="card hero">
      <div class="spread"><span class="chip" style="background:rgba(255,255,255,.16);color:#F4F0E0">ورد الحفظ</span>
        <span class="muted">${ar(totalAyat)} آية في الخطة</span></div>
      <div class="hr" style="background:rgba(255,255,255,.14)"></div>
      <div class="spread" style="margin-bottom:8px">
        <div><div style="font-family:var(--display);font-size:18px;line-height:1.5">${segCount(n)} اليوم</div>
        <div class="muted" style="font-size:10.5px">المتبقي في الخطة: ${segCount(freshCount)}</div></div>
        <div class="stepper"><button data-act="count" data-d="-1">−</button><span>${ar(n)}</span><button data-act="count" data-d="1">+</button></div>
      </div>
      ${segHtml}
      <button class="btn" style="background:#F4E7C2;color:#0E4A35;margin-top:10px" data-act="read-first" ${list.length?'':'disabled'}>اقرأ ورد اليوم واحفظه</button>
      <button class="btn ghost" style="margin-top:8px" data-act="start-new" ${list.length?'':'disabled'}>ابدأ الاختبار مباشرة</button>
      <button class="btn ghost" style="margin-top:8px" data-act="go" data-to="#/topics">اختر مواضيع الورد</button>
    </div>
    <div class="card" style="padding:12px">
      <div class="spread"><div><b style="font-size:15px">سلسلة الأيام: ${ar(streakInfo().cur)} يوم ورا بعض</b>
        <div class="muted">أطول سلسلة: ${ar(streakInfo().best)} يوم · ${streakInfo().todayDone?'حفظت النهارده':'لسه ماتحفظتش النهارده'}</div></div>
        <button class="btn lite sm" style="width:auto;min-width:96px;margin:0" data-act="resume">كمّل من حيث وقفت</button></div>
      ${khatmaInfo().jh?`<div class="hr"></div><div class="spread"><span class="muted">الختمة: الجزء ${ar(khatmaInfo().jh.juz)} · الحزب ${ar(khatmaInfo().jh.hizb)}</span>
        <span class="muted">${ar(khatmaInfo().pct)}%</span></div>
        <div class="progress" style="margin-top:6px"><i style="width:${khatmaInfo().pct}%"></i></div>`:''}
    </div>
    <div class="grid3" style="margin-top:10px">
      <button class="btn ghost sm" data-act="go" data-to="#/search">بحث</button>
      <button class="btn ghost sm" data-act="cu-start" data-s="${(list[0]||{}).surah||state.settings.startSurah}" data-from="${(list[0]||{}).from||state.settings.startAyah}" data-to="${(list[0]||{}).to||state.settings.startAyah}">الستار</button>
      <button class="btn ghost sm" data-act="mut-for" data-s="${(list[0]||{}).surah||state.settings.startSurah}" data-a="${(list[0]||{}).from||state.settings.startAyah}">المتشابهات</button>
    </div>
    <div class="sec"><span>مراجعة مستحقة</span><span class="chip ${due.length?'y':''}">${ar(due.length)}</span></div>
    <div class="card">${dueHtml}
      ${due.length?`<button class="btn ghost" style="margin-top:10px" data-act="start-review">ابدأ المراجعة</button>`:''}
      <button class="btn ghost" style="margin-top:8px" data-act="start-review-all">اختبار مراجعة شامل — يركز على الأخطاء</button></div>
    <div class="grid3" style="margin-top:2px">
      <div class="stat"><b>${ar(planCount-freshCount)}</b><span>محفوظ</span></div>
      <div class="stat"><b>${ar(due.length)}</b><span>مستحق اليوم</span></div>
      <div class="stat"><b>${ar(freshCount)}</b><span>متبقٍ في الخطة</span></div>
    </div>
  </div>`+nav('today');
}

async function loadPages(){ if(ST.pages) return ST.pages;
  const r=await fetch('data/pages.json'); if(!r.ok) throw new Error('pages'); ST.pages=await r.json(); return ST.pages; }
function segAt(s,ayah){ return segmentsOf(s).find(x=>ayah>=x.from&&ayah<=x.to)||null; }
async function loadLayout(page){
  ST.lay=ST.lay||{};
  if(ST.lay[page]) return ST.lay[page];
  try{ const r=await fetch('data/qpc/'+String(page).padStart(3,'0')+'.json');
    ST.lay[page]=r.ok?await r.json():null; }catch(e){ ST.lay[page]=null; }
  return ST.lay[page];
}
async function loadSurahInfo(){ if(ST.sinfo) return ST.sinfo;
  try{ const r=await fetch('data/surahinfo.json'); ST.sinfo=r.ok?await r.json():[]; }catch(e){ ST.sinfo=[]; }
  return ST.sinfo; }
function si(n){ const a=ST.sinfo&&ST.sinfo[n-1];
  const m=ST.meta&&ST.meta.surahs&&ST.meta.surahs[n-1];
  return a||{n:n,name:surahName(n),ayat:surahAyat(n),place:(m&&m.place)||null,bismillah:(n!==1&&n!==9)}; }
function qfName(page){ return 'QCF'+page; }
function loadQFont(page){
  const nm=qfName(page);
  ST.qfonts=ST.qfonts||{};
  if(ST.qfonts[nm]) return ST.qfonts[nm];
  ST.qfonts[nm]=new Promise((res,rej)=>{
    try{
      const ff=new FontFace(nm,'url(fonts/qcf/p'+String(page).padStart(3,'0')+'.woff2)');
      ff.load().then(f=>{ document.fonts.add(f); res(nm); }).catch(rej);
    }catch(e){ rej(e); }
  });
  return ST.qfonts[nm];
}
const BASM='\u0628\u0650\u0633\u0645\u0650 \u0671\u0644\u0644\u064e\u0651\u0647\u0650 \u0671\u0644\u0631\u064e\u0651\u062d\u0645\u064e\u0670\u0646\u0650 \u0671\u0644\u0631\u064e\u0651\u062d\u0650\u064a\u0645\u0650';
/* البسملة بنفس خط الصفحة: بناخد سطر البسملة من صفحة ١ (آية ١) ونستخدمه في كل السور */
async function loadBasm(){
  if(ST.basm!==undefined) return ST.basm;
  try{
    const r=await fetch('data/qpc/001.json'); const d=r.ok?await r.json():null;
    const line=d&&d.find(ln=>(ln||[]).some(x=>x[0]==='w'&&x[2]===1&&x[3]===1));
    ST.basm=line?line.filter(x=>x[0]==='w').map(x=>x[1]).join(' '):null;
  }catch(e){ ST.basm=null; }
  return ST.basm;
}
function bandHtml(su){
  const i=si(su);
  /* زي المطبوع: شريط ذهبي مزخرف على الجنبين، واسم السورة في كارتوش في النص */
  return `<div class="sband" data-su="${su}"><span class="sb-orn"></span><span class="sb-cart"><span class="sb-name">\u0633\u0648\u0631\u0629 ${esc(i.name)}</span></span><span class="sb-orn"></span></div>`;
}
function basmHtml(){
  const codes=ST.basm;
  if(codes) return `<div class="mbasm" style="--bfont:'QCF1'"><span class="bline"></span><span class="btxt">${esc(codes)}</span><span class="bline"></span></div>`;
  return `<div class="mbasm"><span class="bline"></span><span class="btxt">${BASM}</span><span class="bline"></span></div>`;
}
const AR_DIGITS={'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9'};
function westNum(t){ return String(t).replace(/[٠-٩]/g,d=>AR_DIGITS[d]||d); }
/* العرض الحقيقي المرسوم لمحتوى سطر (مش عرض الصندوق) */
function contentW(el){
  const rg=document.createRange(); rg.selectNodeContents(el);
  const r=rg.getBoundingClientRect();
  return Math.max(1, r.width);
}
/* ---------- تدفّق صفحة المصحف: كلمات الصفحة، تقسيم سطور بحسابنا ---------- */
function flowItemsFor(page){
  const lay=ST.lay&&ST.lay[page]; if(!lay) return null;
  const items=[]; let prevS=null;
  lay.forEach(ln=>{
    const ws=(ln||[]).filter(x=>x[0]==='w'||x[0]==='e');
    if(!ws.length) return;
    const su0=ws[0][2], ay0=ws[0][3];
    if(ay0===1&&su0!==prevS){
      items.push({k:'band',su:su0});
      if(si(su0).bismillah) items.push({k:'basm',su:su0});
    }
    ws.forEach(([kind,text,su,ay])=>{
      items.push({k:(kind==='e'?'e':'w'),su:su,ay:ay,text:text});
    });
    prevS=ws[ws.length-1][2];
  });
  return items;
}
function flowItemHtml(it,readS){
  if(it.k==='band') return bandHtml(it.su);
  if(it.k==='basm') return basmHtml();
  if(it.k==='e') return `<span class="med2" data-s="${it.su}" data-a="${it.ay}" data-lp="1">${esc(it.text)}</span>`;
  let st='';
  if(colorsOn()){
    const segs=segmentsOf(readS); let idx=-1;
    if(it.su===readS){ segs.forEach((g,i)=>{ if(it.ay>=g.from&&it.ay<=g.to) idx=i; }); }
    if(idx>=0) st=` style="background:${hexA(TOPIC_COLORS[idx%TOPIC_COLORS.length],0.17)};border-radius:3px"`;
  }
  return `<span class="w"${st} data-s="${it.su}" data-a="${it.ay}" data-lp="1">${esc(it.text)}</span>`;
}
/* قياس عرض كل كلمة مرة واحدة عند ١٠٠px، وبعدها كل الحساب ضرب وقسمة */
function measureFlow(page,items,fam){
  ST._meas=ST._meas||{};
  const key='p'+page;
  const firstFam=(fam||'').split(',')[0].trim();
  const loaded=document.fonts?document.fonts.check('100px '+firstFam):true;
  let m=document.getElementById('mmeas');
  if(!m){ m=document.createElement('div'); m.id='mmeas'; document.body.appendChild(m); }
  m.style.cssText='position:absolute;left:-99999px;top:0;white-space:nowrap;direction:rtl;visibility:hidden;font-size:100px;font-family:'+fam;
  const wOf=it=>{ const sp=document.createElement('span'); sp.innerHTML=flowItemHtml(it,window.__flowSurah||1); m.appendChild(sp); const r=sp.getBoundingClientRect().width; m.removeChild(sp); return r; };
  const w=items.map(wOf);
  /* مسافة حقيقية: كلمتين متلاصقتين مقابل نفس الكلمتين بينهم مسافة */
  const ws=items.filter(it=>it.k==='w');
  let sp=0;
  if(ws.length>=2){
    m.innerHTML=`<span>${esc(ws[0].text)} ${esc(ws[1].text)}</span>`;
    const two=m.firstElementChild.getBoundingClientRect().width;
    m.innerHTML=`<span>${esc(ws[0].text)}${esc(ws[1].text)}</span>`;
    const one=m.firstElementChild.getBoundingClientRect().width;
    sp=Math.max(0,two-one);
  }
  m.innerHTML='';
  const res={w:w,sp:sp,font:firstFam,loaded:loaded};
  ST._meas[key]=res;
  return res;
}
/* تقسيم الكلمات على سطور بعرض الصفحة */
function packFlow(items,meas,g,W){
  const out=[]; let cur=[], curW=0;
  const flush=()=>{ if(cur.length){ out.push({k:'line',items:cur,natural:curW}); cur=[]; curW=0; } };
  items.forEach((it,i)=>{
    if(it.k!=='w'&&it.k!=='e'){ flush(); out.push({k:it.k,su:it.su}); return; }
    const w=meas.w[i]*g/100, sp=meas.sp*g/100;
    const add=cur.length? w+sp : w;
    if(cur.length && curW+add>W+0.05){ flush(); cur=[i]; curW=w; }
    else { cur.push(i); curW+=add; }
  });
  flush();
  return out;
}
function lineNatural(idx,meas,g){
  let n=idx.length; let sum=0;
  idx.forEach(i=>sum+=meas.w[i]*g/100);
  return sum+Math.max(0,n-1)*meas.sp*g/100;
}
/* آخر سطور البلوك: توزيع متساوي على نفس عدد السطور، مفيش سطر قصير في آخر سورة */
function repackRun(run,k,meas,g,W){
  const pool=[]; for(let i=run.length-k;i<run.length;i++) pool.push(...run[i].items);
  const total=lineNatural(pool,meas,g);
  if(total>k*W*0.99) return false;
  const target=total/k;
  for(const f of [1.06,1.03,1.0,0.97,0.94,0.90]){
    const out=[]; let cur=[], curN=0;
    pool.forEach(idx=>{
      const wd=meas.w[idx]*g/100, sp=meas.sp*g/100;
      const add=cur.length?wd+sp:wd;
      if(cur.length && (curN+add>W+0.5 || (curN+add>target*f && out.length<k-1))){ out.push(cur); cur=[idx]; curN=wd; }
      else { cur.push(idx); curN+=add; }
    });
    if(cur.length) out.push(cur);
    if(out.length===k){
      run.slice(run.length-k).forEach((L,i)=>{ L.items=out[i]; L.natural=lineNatural(L.items,meas,g); });
      return true;
    }
  }
  return false;
}
function balanceFlow(lines,meas,g,W){
  let moved=0, bad=[];
  let start=0;
  for(let i=0;i<=lines.length;i++){
    if(i===lines.length||lines[i].k!=='line'){
      const run=lines.slice(start,i).filter(x=>x.k==='line');
      if(run.length>=2){
        const last=run[run.length-1];
        let guard=0;
        while(last.natural<0.60*W && run[run.length-2].items.length>2 && guard++<60){
          const prev=run[run.length-2];
          const idx=prev.items.pop();
          prev.natural=lineNatural(prev.items,meas,g);
          last.items.unshift(idx);
          last.natural=lineNatural(last.items,meas,g);
          moved++;
          if(prev.natural<0.45*W) break;
        }
        for(let k=2;k<=Math.min(4,run.length);k++){
          if(last.natural>=0.60*W) break;
          if(repackRun(run,k,meas,g,W)) moved++;
        }
        /* بعد التوزيع: لو آخر سطر لسه قصير، ننقل من اللي قبله */
        guard=0;
        while(last.natural<0.60*W && run[run.length-2] && run[run.length-2].items.length>2 && guard++<60){
          const prev=run[run.length-2];
          const idx=prev.items.pop();
          prev.natural=lineNatural(prev.items,meas,g);
          last.items.unshift(idx);
          last.natural=lineNatural(last.items,meas,g);
          moved++;
        }
        /* وممنوع نسيب السطر اللي قبله قصير بسبب النقل: نوزّع آخر ٣ سطور بالتساوي */
        for(let k=3;k<=4&&run.length>=k;k++){
          const prev=run[run.length-2];
          if(prev.natural>=0.60*W) break;
          if(repackRun(run,k,meas,g,W)) moved++;
        }
        guard=0;
        while(last.natural<0.60*W && run[run.length-2] && run[run.length-2].items.length>2 && guard++<40){
          const prev=run[run.length-2];
          const idx=prev.items.pop();
          prev.natural=lineNatural(prev.items,meas,g);
          last.items.unshift(idx);
          last.natural=lineNatural(last.items,meas,g);
          moved++;
        }
        if(last.natural<0.60*W) bad.push({k:'short',fill:+(last.natural/W).toFixed(3),left:last.items.length});
      }
      start=i+1;
    }
  }
  return {moved:moved,bad:bad};
}
function blockEndFills(lines,W){
  const out=[]; let last=null;
  lines.forEach(L=>{ if(L.k==='line') last=L; else { if(last) out.push(last.natural/W); last=null; } });
  if(last) out.push(last.natural/W);
  return out;
}
/* توسيط اسم السورة عمودياً على مركز الباند بالحبر مش بصندوق السطر */
function centreBandNames(flow){
  const cv=centreBandNames._c||(centreBandNames._c=document.createElement('canvas').getContext('2d'));
  flow.querySelectorAll('.sband').forEach(band=>{
    const name=band.querySelector('.sb-name'); if(!name) return;
    name.style.transform='';
    const br=band.getBoundingClientRect(), nr=name.getBoundingClientRect();
    const cs=getComputedStyle(name);
    cv.font=cs.fontStyle+' '+cs.fontWeight+' '+cs.fontSize+' '+cs.fontFamily;
    const m=cv.measureText(name.textContent.trim());
    const A=m.fontBoundingBoxAscent||m.actualBoundingBoxAscent||0;
    const D=m.fontBoundingBoxDescent||m.actualBoundingBoxDescent||0;
    const ai=m.actualBoundingBoxAscent||A, di=m.actualBoundingBoxDescent||D;
    const L=nr.height||parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.2;
    const baseline=(L-(A+D))/2+A;            /* من أعلى صندوق السطر */
    const inkCentre=baseline-(ai-di)/2;      /* مركز الحبر */
    const inkAbs=nr.top+inkCentre;
    const dy=(br.top+br.height/2)-inkAbs;
    if(Math.abs(dy)>0.2) name.style.transform='translateY('+dy.toFixed(2)+'px)';
    band.dataset.inkDy=dy.toFixed(2);
  });
}
/* تظبيط التمدد على المقاس بالظبط: نقيس السطر المرسوم ونكمّل الفرق */
function justifyExact(flow,W){
  flow.querySelectorAll('.fline').forEach(l=>{
    const sp=l.children; if(!sp.length) return;
    const gaps=sp.length-1; if(gaps<=0) return;
    const a=sp[0].getBoundingClientRect(), z=sp[sp.length-1].getBoundingClientRect();
    const content=a.right-z.left;
    const d=(W-content)/gaps;
    if(Math.abs(d)>0.15){
      const cur=parseFloat(l.style.wordSpacing)||0;
      l.style.wordSpacing=(cur+d).toFixed(2)+'px';
    }
  });
}
function renderFlow(flow,lines,items,meas,g,W,readS){
  const cap=0.35*g;
  let html='', textLines=0, lastFills=[];
  lines.forEach(L=>{
    if(L.k==='band'){ html+=`<div class="fband">${bandHtml(L.su)}</div>`; return; }
    if(L.k==='basm'){ html+=`<div class="fbasm">${basmHtml()}</div>`; return; }
    textLines++;
    const gaps=L.items.length-1;
    let ws=0;
    if(gaps>0){ ws=Math.max(0,(W-L.natural)/gaps); }
    if(gaps>=0) lastFills.push(+(L.natural/W).toFixed(3));
    html+=`<div class="fline" style="word-spacing:${ws.toFixed(2)}px">${L.items.map(i=>flowItemHtml(items[i],readS)).join(' ')}</div>`;
  });
  flow.innerHTML=html;
  return {textLines:textLines,lastFills:lastFills};
}
function fitPage(){
  const box=document.getElementById('mpage'); if(!box) return;
  /* الصفحة ورقة بمقاس ثابت ٤١٢×٩١٥ بتتحجّم كوحدة واحدة عشان تدخل في أي شاشة من غير أي قص:
     fit = min(العرض/٤١٢، الارتفاع/٩١٥)، وتتوسّط أفقي ورأسي، والكريمي بيماك الحواف.
     على الموبايل ٤١٢×٩١٥ المقاس بيطلع ١:١ فبتملأ الشاشة زي ما هي معتمدة. */
  const cs=getComputedStyle(document.documentElement);
  const pxv=v=>{ const n=parseFloat(v); return isFinite(n)?n:0; };
  const sat=pxv(cs.getPropertyValue('--sat')), sab=pxv(cs.getPropertyValue('--sab'));
  const sal=pxv(cs.getPropertyValue('--sal')), sar=pxv(cs.getPropertyValue('--sar'));
  /* المقاس من الـviewport الحقيقي: في الويب فيو visualViewport بيدي المقاس الفعلي
     بعد أي شرائح نظام، وأي تغيير في حجم النافذة بيتعاد الحساب عليه. */
  const vv=window.visualViewport||null;
  const vw=Math.max(1,Math.round((vv&&vv.width)||window.innerWidth));
  const vh=Math.max(1,Math.round((vv&&vv.height)||window.innerHeight));
  const availW=Math.max(200,vw-sal-sar);
  const availH=Math.max(240,vh-sat-sab);
  const PW=412, PH=915;
  const s=Math.min(availW/PW, availH/PH);
  const w=Math.max(160,Math.floor(PW*s)), h=Math.max(240,Math.floor(PH*s));
  box.style.left=Math.round(sal+(availW-w)/2)+'px';
  box.style.top=Math.round(sat+(availH-h)/2)+'px';
  box.style.width=w+'px';
  box.style.height=h+'px';
  box.style.margin='0';
  window.__hifzyBox={w:w,h:h,s:+s.toFixed(4),marginX:Math.round((availW-w)/2),marginY:Math.round((availH-h)/2)};
  const flow=document.getElementById('mflow');
  if(flow) fitFlow(box,flow);
  placeZoomPill(availW,availH,w,h,sat,sab,sal,sar);
}
/* زرار التقريب: في هامش الكريمي لو فيه هامش حوالين الورقة، وإلا جوّه الورقة في الشريط الكريمي
   اللي تحت النص جنب الميدالية — مش فوق أي كلمة */
function placeZoomPill(availW,availH,w,h,sat,sab,sal,sar){
  const pill=document.querySelector('.zoompill'); if(!pill) return;
  const pw=pill.offsetWidth||52, ph=pill.offsetHeight||26;
  const mR=(availW-w)/2, mB=(availH-h)/2;
  pill.style.left='auto';
  if(mR>=pw+18){
    pill.style.right=Math.round(sar+(mR-pw)/2)+'px';
    pill.style.bottom=Math.round(sat+(availH-ph)/2)+'px';
    return;
  }
  if(mB>=ph+18){
    pill.style.right=Math.round(sar+(availW-pw)/2)+'px';
    pill.style.bottom=Math.round(sab+(mB-ph)/2)+'px';
    return;
  }
  /* مفيش هامش: نجيب آخر سطر نص ونحط الزرار في الفراغ الكريمي تحته */
  const box=document.getElementById('mpage'), flow=document.getElementById('mflow');
  if(!box||!flow) return;
  const br=box.getBoundingClientRect(), fr=flow.getBoundingClientRect();
  const stripTop=fr.bottom, stripH=Math.max(0,br.bottom-stripTop);
  const top=stripTop+Math.max(2,(stripH-ph)/2);
  pill.style.right=Math.round(window.innerWidth-br.right+10)+'px';
  pill.style.bottom=Math.round(window.innerHeight-(top+ph))+'px';
}
/* اختيار أكبر مقاس خط بيملأ ارتفاع الصفحة، وبعدها تمديد المسافة بين السطور تكمّل الباقي */
function flowHeight(flow){
  /* ارتفاع المحتوى الحقيقي — scrollHeight بيتقصّ على ارتفاع الصندوق */
  const rg=document.createRange(); rg.selectNodeContents(flow);
  const r=rg.getBoundingClientRect(); if(r.height>0) return r.height;
  return flow.scrollHeight;
}
function chooseFit(items,meas,W,H){
  /* حدود المقاس بتتحجّم مع عرض الصفحة: الورقة لما تتصغّر عشان تدخل الشاشة، الخط بيصغّر معاها بنفس النسبة */
  const k=W/400, MIN=21*k, MAX=27.5*k, RMIN=1.58, TARGET=0.10*W;
  const nMarks=items.filter(it=>it.k!=='w'&&it.k!=='e').length;
  const evalG=g=>{
    const lines=packFlow(items,meas,g,W);
    const bal=balanceFlow(lines,meas,g,W);
    const textLines=lines.filter(l=>l.k==='line').length;
    const pitch=(H-nMarks*1.75*g)/Math.max(1,textLines);
    return {g:g,lines:lines,bal:bal,textLines:textLines,pitch:pitch,r:pitch/g};
  };
  let lo=MIN, hi=MAX, top=null;
  for(let i=0;i<7;i++){
    const mid=(lo+hi)/2, c=evalG(mid);
    if(c.r>=RMIN){ top=c; lo=mid; } else hi=mid;
  }
  let best=top;
  for(let k=1;k<=3&&top;k++){
    const c=evalG(Math.max(MIN,top.g-0.25*k));
    if(c.r<RMIN) continue;
    const sc=x=>Math.abs(x.pitch-TARGET)+Math.abs(x.r-1.8)*1.5;
    if(sc(c)<sc(best)) best=c;
  }
  if(!best) best=evalG(MIN);
  /* تظبيط دقيق: مقاس جوّه ±١.٥٪ يخلي آخر سطر في كل بلوك ٨٥٪ أو أكتر، من غير تمدد */
  let fine=best, fineMin=Math.min.apply(null,blockEndFills(best.lines,W));
  for(let d=-1.5; d<=1.5001; d+=0.1){
    const g=+(best.g*(1+d/100)).toFixed(2);
    if(g<MIN||g>MAX) continue;
    const c=evalG(g);
    if(c.r<RMIN) continue;
    const mn=Math.min.apply(null,blockEndFills(c.lines,W));
    if(mn>fineMin+1e-6 || (Math.abs(mn-fineMin)<1e-6 && Math.abs(c.pitch-TARGET)<Math.abs(fine.pitch-TARGET))){
      fine=c; fineMin=mn;
    }
  }
  fine.minEnd=fineMin;
  return fine;
}
function fitFlow(box,flow){
  const page=window.__flowPage, readS=window.__flowSurah||1;
  const items=flowItemsFor(page);
  if(!items||!items.length){ flow.innerHTML=''; return; }
  const bcs=getComputedStyle(box);
  const padT=parseFloat(bcs.paddingTop)||0, padB=parseFloat(bcs.paddingBottom)||0;
  const med=box.querySelector('.mpage-n');
  let medH=0;
  if(med){ const mcs=getComputedStyle(med); medH=med.getBoundingClientRect().height+(parseFloat(mcs.marginTop)||0); }
  const H=Math.max(140, box.clientHeight-padT-padB-medH);
  const W=Math.max(160, box.clientWidth-12);
  const fam=getComputedStyle(flow).fontFamily;
  const meas=measureFlow(page,items,fam);
  const best=chooseFit(items,meas,W,H);
  const out=renderFlow(flow,best.lines,items,meas,best.g,W,readS);
  justifyExact(flow,W);
  centreBandNames(flow);
  const marks=[...flow.querySelectorAll('.fband,.fbasm')].reduce((a,e)=>a+e.getBoundingClientRect().height,0);
  let pitch=(H-marks)/Math.max(1,out.textLines);
  /* سقف المسافة بين السطور = مسافة صفحة مليانة على نفس العرض (٠٫١٠ من عرض الورقة).
     الصفحة القصيرة ممدّدش سطورها عشان تملأ الطول: بتاخد نفس المسافة، والفراغ بيبقى كريمي
     فوق وتحت بلوك النص بالتساوي، والشريط الذهبي فوق والميدالية تحت زي الصفحة المليانة. */
  const PITCH_MAX=0.10*W;
  if(pitch>PITCH_MAX) pitch=PITCH_MAX;
  flow.style.fontSize=best.g.toFixed(2)+'px';
  flow.style.lineHeight=(pitch/best.g).toFixed(3);
  /* ما فيش سطر يتقصّ من تحت: لو المحتوى طلع أطول من الصندوق ولو بكام بكسل، نضغط المسافة بين السطور شويّة */
  for(let k2=0;k2<10;k2++){
    const over=flowHeight(flow)-H;
    if(over<=0.4) break;
    pitch-=Math.max(0.15, over/Math.max(1,out.textLines));
    flow.style.lineHeight=(pitch/best.g).toFixed(3);
  }
  /* مفيش توسيط: الشريط فوق، البسملة تحته بمسافتها العادية، والسطور بالمسافة المحددة،
     والفراغ كله تحت فوق الميدالية — زي الصفحة المطبوعة. */
  const fLines=[...flow.querySelectorAll('.fline')];
  if(fLines.length){ fLines[0].style.marginTop=''; fLines[fLines.length-1].style.marginBottom=''; }
  const free=H-marks-out.textLines*pitch;
  for(let k3=0;k3<14;k3++){
    const over=flowHeight(flow)-H;
    if(over<=0.5) break;
    pitch-=Math.max(0.1, over/Math.max(1,out.textLines));
    flow.style.lineHeight=(pitch/best.g).toFixed(3);
  }
  window.__hifzyPage={free:Math.round(H-marks-out.textLines*pitch),marks:Math.round(marks)};
  box.style.setProperty('--fs', best.g.toFixed(2)+'px');
  window.__hifzyFit={g:+best.g.toFixed(2),pitch:+pitch.toFixed(2),r:+(pitch/best.g).toFixed(3),
    lines:out.textLines,width:W,height:box.clientHeight,pitchOverWidth:+(pitch/W).toFixed(3),
    overflow:Math.round(flow.scrollWidth-W),rebalanced:best.bal.moved,shortBlocks:best.bal.bad,
    minEndFill:+best.minEnd.toFixed(3),lastFills:out.lastFills.slice(-4)};
}
/* قياس الصفحة تاني بعد ما خطوط الصفحة تخلص تحميل (المقاسات بتتغير) */
function refitPage(){
  if(!document.getElementById('mpage')) return;
  fitPage();
  if(document.fonts&&document.fonts.ready) document.fonts.ready.then(()=>{ if(document.getElementById('mpage')) fitPage(); }).catch(()=>{});
  setTimeout(()=>{ if(document.getElementById('mpage')) fitPage(); }, 260);
}
/* زي المطبوع: كل سطر يملأ العرض بالظبط، والفرق يتوزّع على المسافات بين الكلمات */
function justifyLines(box){
  const lines=[...box.querySelectorAll('.ltext')];
  lines.forEach(el=>{
    el.style.wordSpacing='0px'; el.style.textAlign='right'; el.style.textAlignLast='right';
    const avail=(el.clientWidth||1)-2;
    const nat=contentW(el);
    if(nat>=avail) return;
    const gaps=Math.max(0,(el.textContent.trim().split(/\s+/).length)-1);
    if(!gaps){ el.style.textAlign='center'; el.style.textAlignLast='center'; return; }
    const extra=(avail-nat)/gaps;
    const fs=parseFloat(getComputedStyle(el).fontSize)||16;
    if(extra>fs*1.5){ el.style.textAlign='center'; el.style.textAlignLast='center'; return; }
    el.style.wordSpacing=extra.toFixed(2)+'px';
  });
}
const TOPIC_COLORS=['#0E4A35','#A2472C','#3B5BA5','#7A3E8F','#8A6B1F','#1F6F6B','#8A5A00','#4A6B2A'];
function hexA(hex,a){
  const h=hex.replace('#','');
  const r=parseInt(h.slice(0,2),16), g=parseInt(h.slice(2,4),16), b=parseInt(h.slice(4,6),16);
  return 'rgba('+r+','+g+','+b+','+a+')';
}
function colorsOn(){ return !!state.settings.colors; }
function isMarked(s,a){ return !!(state.marks&&state.marks[s+':'+a]); }
function markKey(s,a){ return s+':'+a; }
function toggleMark(s,a){ state.marks=state.marks||{}; const k=markKey(s,a);
  if(state.marks[k]) delete state.marks[k]; else state.marks[k]=Date.now(); save(); }
function markList(){ return Object.keys(state.marks||{}).map(k=>{ const [s,a]=k.split(':').map(Number); return {s:s,a:a,t:state.marks[k]}; })
  .sort((x,y)=>x.s-y.s||x.a-y.a); }
function ayShade(su,ay){ if(isMarked(su,ay)) return 'mk';
  const r=ayRec(su,ay); if(r&&r.st==='m') return 'pg'; if(r&&r.st==='r') return 'rv'; return ''; }

function viewRead(){
  const s=(ST.read&&ST.read.surah)||state.settings.startSurah||1;
  const segs=segmentsOf(s);
  const txt=ST.text&&ST.text[s], pg=ST.pages&&ST.pages[String(s)];
  const opts=ST.meta.surahs.map(x=>`<option value="${x.n}" ${x.n===s?'selected':''}>${esc(x.name)} · ${ar(x.n)}</option>`).join('');
  const ward=!!(ST.read&&ST.read.src==='ward');
  let body='<div class="card"><div class="empty">جارٍ تحميل السورة…</div></div>', sub='';
  if(txt&&pg){
    const nAy=pg.length;
    ST.read=ST.read||{}; ST.read.surah=s;
    if(ward&&(ST.read.from||ST.read.to)){
      /* مسار الختمة: نطاق الورد (أو المواضيع المختارة) متواصل */
      const topics=(ST.read.topics||[]).slice().sort((a,b)=>a-b);
      let from=ST.read.from, to=ST.read.to;
      if(topics.length){
        const units=unitsForSurah(s);
        from=topics[0];
        const lastSeg=units.find(x=>x.from===topics[topics.length-1]);
        to=lastSeg?lastSeg.to:to;
      }
      from=Math.max(1,Math.min(from||1,nAy)); to=Math.max(from,Math.min(to||from,nAy));
      const ayahs=[]; for(let a=from;a<=to;a++) ayahs.push(a);
      sub='ورد · '+ayahCount(to-from+1)+' · الآيات '+rng(ar(from),ar(to));
      body=`<div class="card" style="padding:12px">
          <div class="muted" style="margin-bottom:8px">${topics.length?('مواضيع مختارة: '+ar(topics.length)):'نطاق الورد'}</div>
          <button class="btn" data-act="read-done" data-from="${from}" data-to="${to}">تم الحفظ — اختبرني</button>
        </div>
        <div class="page">
          <div class="page-h"><span>${esc(surahName(s))}</span><span class="page-j">الآيات ${rng(ar(from),ar(to))}</span></div>
          <div class="mush page-b">${ayahs.map(a=>'<span class="ay" id="ay-'+a+'" data-act="ayah-menu" data-a="'+a+'">'+esc(txt[a-1])+'<span class="num" data-act="play-ayah" data-a="'+a+'">'+ar(a)+'</span></span>').join(' ')}</div>
          <div class="page-f">${ar(from)}–${ar(to)}</div>
        </div>`;
      body+='<div id="gx"></div>';
      body+=playCard(s);
    }else{
      /* المصحف: تخطيط صفحة المصحف الحقيقي — 15 سطر بالظبط */
      const page=(ST.read&&ST.read.page)||pg[0];
      ST.read.page=page;
      const ayahs=[]; for(let a=1;a<=nAy;a++) if(pg[a-1]===page) ayahs.push(a);
      const jh=ST.juz?juzOf(s,ayahs[0]||1):null;
      sub='صفحة '+ar(page)+' من '+ar(604)+(jh?(' · الجزء '+ar(jh.juz)+' · الحزب '+ar(jh.hizb)):'');
      const lay=ST.lay&&ST.lay[page];
      const fontOk=!!(ST.qfonts&&ST.qfonts[qfName(page)]);
      const needsBasm=!!(lay&&lay.some(ln=>(ln||[]).some(x=>x[0]==='w'&&x[3]===1&&x[2]!==1&&x[2]!==9)));
      const basmOk=!needsBasm || (!!ST.basm && !!(ST.qfonts&&ST.qfonts[qfName(1)]));
      if(!lay||!ST.sinfo||!fontOk||!basmOk){
        if(!ST.sinfo) loadSurahInfo().then(()=>{ if(ST.route==='read') render(); }).catch(()=>{});
        if(!lay) loadLayout(page).then(()=>{ if(ST.route==='read'&&ST.read&&ST.read.page===page) render(); }).catch(()=>{});
        if(!fontOk) loadQFont(page).then(()=>{ if(ST.route==='read'&&ST.read&&ST.read.page===page) render(); }).catch(()=>{});
        if(!basmOk){ Promise.all([loadBasm(),loadQFont(1)]).then(()=>{ if(ST.route==='read'&&ST.read&&ST.read.page===page) render(); }).catch(()=>{}); }
        body='<div class="card"><div class="empty">جارٍ تحميل الصفحة…</div></div>';
      }else{
        const useColors=colorsOn();
        const segOfAyah={};
        if(useColors){
          let si=0;
          const all=[]; for(let su=1;su<=114;su++){ if(su===s){ segmentsOf(s).forEach((g,i)=>{ for(let a=g.from;a<=g.to;a++) segOfAyah[s+':'+a]=i; }); } }
        }
        const segsS=useColors?segmentsOf(s):[];
        const colorFor=(su,ay)=> (su===s&&segOfAyah[su+':'+ay]!==undefined)?TOPIC_COLORS[segOfAyah[su+':'+ay]%TOPIC_COLORS.length]:null;
        /* صفحة المصحف: قرآن بس — مفيش أسماء مواضيع، بس تظليل */
        const labelAt=()=>'';
        /* كل سطر: كلمات متصلة، والتظليل بيتجمّع في سبان واحد لكل موضوع */
        const lineHtml=(line,sadaq)=>{
          const out=[]; let run=null, runKey=null;
          const flush=()=>{ if(run){ const p=runKey.split('|'); const col=p[0], cls=p[1];
              out.push(`<span class="hl ${cls}"${col?` style="background:${hexA(col,0.17)}"`:''}>${run}</span>`); run=null; runKey=null; } };
          line.forEach(([kind,text,su,ay])=>{
            if(kind==='e'){ flush(); out.push(`<span class="med2" data-s="${su}" data-a="${ay}" data-lp="1">${esc(text)}</span>`); return; }
            const col=colorFor(su,ay);
            const lb=labelAt(su,ay);
            if(lb){ flush(); out.push(lb); }
            const key=col+'|'+ayShade(su,ay);
            if(run!==null && key!==runKey) flush();
            const w=`<span class="w" data-s="${su}" data-a="${ay}" data-lp="1">${esc(text)}</span>`;
            run=(run===null)?w:(run+' '+w); runKey=key;
          });
          flush();
          return `<div class="mline${sadaq?' has-sadaq':''}"><span class="ltext">${out.join(' ')}</span>`+(sadaq?'<span class="sadaq">\u0635\u062f\u0642 \u0627\u0644\u0644\u0647 \u0627\u0644\u0639\u0638\u064a\u0645</span>':'')+`</div>`;
        };
        /* الصفحة بتتدفق: كلمات الصفحة نفسها ورقمها، والسطور بتتوزّع على ارتفاع الشاشة */
        body=`<div class="mpage" id="mpage" style="--qfont:'${qfName(page)}'">
            <div class="mflow" id="mflow"></div>
            <div class="mpage-n">${ar(page)}</div>
          </div>
          `;
        window.__flowPage=page; window.__flowSurah=s;
      }
      /* صفحة القراءة: قرآن فقط. المتشابهات والمعاني والتقييم بتظهر لما تدوس على الآية */
    }
  }else{
    Promise.all([loadText(s),loadPages()]).then(()=>{ if(ST.route==='read'&&(!ST.read||ST.read.surah===s)) render(); }).catch(()=>toast('تعذّر تحميل النص'));
  }
  const pageNo=(ST.read&&ST.read.page)||1;
  const back=ward?'<button class="iconbtn" data-act="go" data-to="#/today" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 6l6 6-6 6"/></svg></button>':'';
  const panelOpen=!!ST.panel;
  const fab=`<button class="fab" data-act="open-menu" aria-label="القائمة">☰</button>`;
  const panel=panelOpen?`<div class="ctrl-panel">
      <select data-act="read-surah" aria-label="السورة">${opts}</select>
      <div class="grid3" style="margin-top:8px">
        <button class="btn lite sm" data-act="audio-play-range">▶ تشغيل</button>
        <button class="btn ghost sm" data-act="audio-more">⤓ تحميل</button>
        <button class="btn ${colorsOn()?'':'ghost'} sm" data-act="toggle-colors">▨ تظليل</button>
      </div>
      <div class="grid3" style="margin-top:8px">
        <button class="btn ghost sm" data-act="page-prev">السابق</button>
        <button class="btn ghost sm" data-act="go" data-to="#/index">الفهرس</button>
        <button class="btn ghost sm" data-act="page-next">التالي</button>
      </div>
    </div>`:'';
  /* شريط علوي زي المرجع: اسم السورة على الطرف، الجزء والحزب في النص، وأيقونات على الجنب */
  let jhNow=null;
  if(!ward&&ST.read&&ST.read.page&&pg&&ST.juz){
    for(let a=1;a<=pg.length;a++){ if(pg[a-1]===ST.read.page){ jhNow=juzOf(s,a); break; } }
  }
  const topMid=jhNow?('الجزء '+ar(jhNow.juz)+' · الحزب '+ar(jhNow.hizb)):(sub||('صفحة '+ar((ST.read&&ST.read.page)||1)));
  const ticon=(act,label,svg)=>`<button class="ticon" data-act="${act}" aria-label="${label}">${svg}</button>`;
  const ic={
    full:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 9V4h5M20 15v5h-5M20 9V4h-5M4 15v5h5"/></svg>',
    audio:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 14v-2a8 8 0 0116 0v2"/><rect x="2" y="14" width="4" height="6" rx="1.2"/><rect x="18" y="14" width="4" height="6" rx="1.2"/></svg>',
    search:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="11" cy="11" r="6.5"/><path d="M16 16l4 4"/></svg>',
    mark:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M6 3h12v18l-6-4-6 4z"/></svg>',
    gear:'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1"/></svg>'
  };
  const topbar=`<div class="appbar topbar">
    <button class="tb-l" data-act="open-menu" aria-label="قائمة السورة">${esc(surahName(s))}</button>
    <div class="tb-c">${topMid}</div>
    <div class="tb-r">
      ${ticon('toggle-full','ملء الشاشة',ic.full)}
      ${ticon('open-audio','الصوت',ic.audio)}
      <button class="ticon" data-act="go" data-to="#/search" aria-label="بحث">${ic.search}</button>
      ${ticon('open-marks','العلامات',ic.mark)}
      <button class="ticon" data-act="go" data-to="#/plan" aria-label="الإعدادات">${ic.gear}</button>
    </div></div>`;
  return statusBar()+topbar+`
    <div class="content">${ward?('<select data-act="read-surah">'+opts+'</select>'+audioPanel(s)):''}
    <div class="zoompill"><button data-act="zoom-out" aria-label="تصغير">−</button><span class="zv" id="zv" dir="ltr">١٠٠٪</span><button data-act="zoom-in" aria-label="تكبير">+</button></div>
    ${body}${playerBar()}</div>${fab}${panel}`+nav('read');
}

function unitsForSurah(s){
  const mode=khatmaMode();
  if(mode==='topics') return segmentsOf(s).map((g,i)=>({key:g.key,from:g.from,to:g.to,title:g.title||('المقطع '+ar(i+1))}));
  const out=[];
  khatmaUnits(mode).forEach(u=>{
    const part=u.parts.find(p=>p.surah===s);
    if(part) out.push({key:u.key,from:part.from,to:part.to,title:u.title});
  });
  return out;
}
function viewTopics(){
  const s=(ST.read&&ST.read.surah)||state.settings.startSurah||2;
  const segs=unitsForSurah(s);
  const topics=((ST.read&&ST.read.topics)||[]).slice().sort((a,b)=>a-b);
  const opts=ST.meta.surahs.map(x=>`<option value="${x.n}" ${x.n===s?'selected':''}>${esc(x.name)} · ${ar(x.n)}</option>`).join('');
  let from=null,to=null;
  if(topics.length){
    from=topics[0];
    const last=segs.find(x=>x.from===topics[topics.length-1]);
    to=last?last.to:from;
  }
  return statusBar()+`<div class="appbar"><div><div class="ttl">مواضيع الورد</div>
    <div class="sub">${topics.length?('مختار '+ar(topics.length)+' · الآيات '+rng(ar(from),ar(to))):'اختَر موضوع أو أكتر، أو حدد نطاق بالآيات'}</div></div>
    <button class="iconbtn" data-act="go" data-to="#/today" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 6l6 6-6 6"/></svg></button></div>
    <div class="content">
      <select data-act="topics-surah">${opts}</select>
      <div class="card" style="padding:12px;margin-top:10px">
        <div class="muted" style="margin-bottom:8px">${khatmaMode()==='topics'?'مواضيع':(KHATMA[khatmaMode()].unit||'تقسيم')} ${esc(surahName(s))} — ختمة ${KHATMA[khatmaMode()].label}</div>
        <div class="topics">${segs.map((g,i)=>`<button class="chip ${topics.indexOf(g.from)>=0?'on':''}" data-act="topic" data-from="${g.from}">${ar(i+1)}. ${esc(g.title||('المقطع '+ar(i+1)))}</button>`).join('')}</div>
        ${topics.length?`<button class="btn ghost sm" style="margin-top:8px" data-act="topic-clear">إلغاء الاختيار</button>`:''}
        <div class="hr"></div>
        <div class="muted" style="margin-bottom:6px">أو نطاق بالآيات</div>
        <div class="grid2">
          <div><label>من آية</label><input type="number" id="rd-from" min="1" max="${surahAyat(s)}" value="1"></div>
          <div><label>إلى آية</label><input type="number" id="rd-to" min="1" max="${surahAyat(s)}" value="${Math.min(surahAyat(s),7)}"></div>
        </div>
        <button class="btn lite sm" style="margin-top:8px" data-act="topics-range">اعرض النطاق</button>
        ${topics.length>1?`<div class="muted" style="margin-top:8px">المواضيع المختارة بتتجمّع في ختمة واحدة: ${ar(topics.length)} مواضيع · الآيات ${rng(ar(from),ar(to))}</div>`:''}
        <button class="btn" style="margin-top:10px" data-act="topics-open" ${topics.length?'':'disabled'}>اقرأ المواضيع المختارة كختمة واحدة</button>
      </div>
    </div>`+nav('');
}
/* ---------- أذكار الصباح والمساء (حصن المسلم) ---------- */
function todayKey(){ const d=new Date(); return d.getFullYear()+'-'+(d.getMonth()+1)+'-'+d.getDate(); }
async function loadAdhkar(){ if(ST.adhkar) return ST.adhkar;
  try{ const r=await fetch('data/adhkar.json'); ST.adhkar=r.ok?await r.json():null; }catch(e){ ST.adhkar=null; }
  return ST.adhkar; }
function adhkarPart(){ return ST.rsub==='evening'?'evening':'morning'; }
function adhkarProg(){
  if(!state.adhkar||state.adhkar.day!==todayKey()) state.adhkar={day:todayKey(),morning:{},evening:{}};
  const p=adhkarPart(); state.adhkar[p]=state.adhkar[p]||{};
  return state.adhkar[p];
}
function viewAdhkar(){
  const part=adhkarPart();
  const title=part==='evening'?'أذكار المساء':'أذكار الصباح';
  if(!ST.adhkar){ loadAdhkar().then(()=>{ if(ST.route==='adhkar') render(); }).catch(()=>{}); }
  const list=(ST.adhkar&&ST.adhkar[part])||[];
  const prog=adhkarProg();
  const left=list.filter((d,i)=>(prog[i]||0)<d.c);
  const doneCount=list.length-left.length;
  const rows=left.map(d=>{
    const i=list.indexOf(d), got=prog[i]||0, rem=d.c-got;
    return `<div class="card adh" data-act="adhkar-tap" data-i="${i}">
      <div class="adh-t">${esc(d.t)}</div>
      ${d.f?`<div class="adh-f">${esc(d.f)}</div>`:''}
      <div class="adh-foot">
        <span class="adh-c${d.c>1?'':' one'}">${ar(rem)}${d.c>1?' / '+ar(d.c):''}</span>
        ${d.s?`<span class="adh-s">${esc(d.s.length>110?d.s.slice(0,110)+'…':d.s)}</span>`:''}
      </div>
    </div>`;
  }).join('');
  const empty=left.length?'':`<div class="card"><div class="empty">تمّت أذكار ${part==='evening'?'المساء':'الصباح'} ✓<br><span class="muted" style="font-size:11.5px">هترجع تاني بعد نص الليل</span></div></div>`;
  return statusBar()+`<div class="appbar"><div><div class="ttl">${title}</div>
    <div class="sub">${list.length?('خلصت '+ar(doneCount)+' من '+ar(list.length)):'جارٍ التحميل…'}</div></div>
    <button class="iconbtn" data-act="go" data-to="#/today" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 6l6 6-6 6"/></svg></button></div>
    <div class="content">
      ${list.length?`<div class="progress" style="margin-bottom:10px"><i style="width:${list.length?Math.round(doneCount*100/list.length):0}%"></i></div>`:''}
      ${rows}${empty}
      <div class="adh-src">المصدر: ${esc((ST.adhkar&&ST.adhkar.src)||'حصن المسلم — سعيد بن علي بن وهف القحطاني')}</div>
    </div>`+nav('');
}
function viewIndex(){
  /* صفحة كل سورة بتيجي من data/pages.json — لازم تكون محمّلة قبل ما نرسم الفهرس */
  if(!ST.pages){ loadPages().then(()=>{ if(ST.route==='index') render(); }).catch(()=>{}); }
  const rows=ST.meta.surahs.map((x,i)=>{
    const s=x.n;
    const first=(ST.pages&&ST.pages[String(s)])?ST.pages[String(s)][0]:null;
    return `<div class="seg" data-act="open-page" data-s="${s}" data-p="${first||1}">
      <div class="n">${ar(s)}</div>
      <div class="body"><div class="t">${esc(x.name)}</div>
      <div class="r">${ayahCount(x.ayat)}${first?' · صفحة '+ar(first):''}</div></div>
      <span class="chip">${first?'ص '+ar(first):'…'}</span></div>`;
  }).join('');
  return statusBar()+`<div class="appbar"><div><div class="ttl">فهرس السور</div>
    <div class="sub">${ar(114)} سورة · ${ar(604)} صفحة</div></div>${gear()}</div>
    <div class="content">${rows||'<div class="card"><div class="empty">جارٍ التحميل…</div></div>'}</div>`+nav('index');
}
function notifRow(n){
  const st=(state.notifs&&state.notifs[n.key])||{on:false,time:n.def};
  return `<div class="card" style="padding:12px;margin-bottom:10px">
    <div style="display:flex;align-items:center;gap:10px">
      <div style="flex:1"><div style="font-weight:700;font-size:13px">${esc(n.name)}</div>
      <div class="muted">${esc(n.desc)}</div></div>
      <button class="btn ${st.on?'':'lite'} sm" style="width:auto;min-width:84px;margin:0"
        data-act="notif-toggle" data-key="${n.key}">${st.on?'شغال':'مقفول'}</button>
    </div>
    <div style="display:flex;align-items:center;gap:10px;margin-top:10px">
      <div class="muted" style="flex:1">الوقت</div>
      <input type="time" style="width:130px;min-height:40px;padding:8px 10px;font-size:14px"
        data-act="notif-time" data-key="${n.key}" value="${st.time||n.def}">
    </div>
  </div>`;
}
function viewNotifs(){
  const on=NOTIFS.filter(n=>state.notifs[n.key]&&state.notifs[n.key].on).length;
  return statusBar()+`<div class="appbar"><div><div class="ttl">الإشعارات</div>
    <div class="sub">${on?ar(on)+' إشعار شغال':'كل الإشعارات مقفولة'}</div></div>
    <button class="iconbtn" data-act="go" data-to="#/plan" aria-label="رجوع">
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 6l6 6-6 6"/></svg></button></div>
    <div class="content">
      ${NOTIFS.map(notifRow).join('')}
      <button class="btn ghost" data-act="notif-test">جرّب الإشعار</button>
      <div class="muted" style="margin-top:10px;line-height:1.9">كل التذكيرات محلية على الجهاز — مفيش سيرفر ومفيش إنترنت. التوقيت مقترح ويمكنك تغييره، والتفعيل مفتاح لكل تذكير لوحده.${window.HifzyNative?'':'<br>الإشعار بيوصل في نسخة الأندرويد. في المتصفح الزر بيعرض إشعار تجريبي والتذكيرات المجدولة مش بتوصل والتطبيق مقفول.'}</div>
    </div>`+nav('');
}
function syncNotif(key){
  const n=NOTIFS.find(x=>x.key===key); if(!n) return 'ERR unknown';
  const st=(state.notifs&&state.notifs[key])||{on:false,time:n.def};
  if(!window.HifzyNative) return 'WEB';
  const [h,m]=(st.time||n.def).split(':').map(Number);
  try{
    if(st.on && window.HifzyNative.setReminder)
      return String(window.HifzyNative.setReminder(key, n.name, n.body, h, m, n.dow>=0?n.dow+1:-1));
    if(!st.on && window.HifzyNative.cancelReminder)
      return String(window.HifzyNative.cancelReminder(key));
  }catch(e){ return 'ERR '+e.message; }
  return 'WEB';
}
function syncAllNotifs(){ NOTIFS.forEach(n=>syncNotif(n.key)); }

function openRead(surah,from,to){
  ST.read={surah:surah,from:from||null,to:to||null,page:null,topics:[],src:'ward'};
  if(ST.route!=='read'){ location.hash='#/read'; return; }
  render();
}

function audioPanel(s){
  const r=auReciter();
  const opts=AU.reciters.map(x=>`<option value="${x.id}" ${x.id===r.id?'selected':''}>${esc(x.name)}${x.mode==='surah'?' — سورة كاملة':''}</option>`).join('');
  return `<div class="card" style="padding:10px;margin-top:8px">
    <div style="display:flex;gap:8px;align-items:center">
      <select data-act="reciter" style="flex:1;margin:0">${opts}</select>
      <button class="btn lite sm" style="width:auto;min-width:92px;margin:0" data-act="audio-play-range">▶ تشغيل</button>
      <button class="btn ghost sm" style="width:auto;min-width:52px;margin:0" data-act="audio-more">⤓</button>
    </div>
    <div id="dlbar" hidden style="margin-top:10px">
      <div class="muted" id="dltext" style="font-size:11.5px"></div>
      <div class="progress" style="margin:6px 0"><i id="dlprog" style="width:0%"></i></div>
      <button class="btn ghost sm" data-act="audio-cancel">إلغاء</button>
    </div>
    <div class="muted" style="margin-top:6px;font-size:11px">على الجهاز: <span id="audtotal">…</span> · <a href="#/audio" style="color:var(--green);font-weight:700">الصوتيات</a></div>
  </div>`;
}
function playerBar(){
  if(!AU.list.length) return '';
  const it=AU.list[AU.idx]||{};
  return `<div class="player" id="player">
    <button class="iconbtn" data-act="player-prev">‹</button>
    <button class="iconbtn" data-act="player-toggle">${auIsPlaying()?'⏸':'▶'}</button>
    <button class="iconbtn" data-act="player-next">›</button>
    <div class="pl-info"><b>${esc(surahName(it.surah||1))}</b> · آية ${ar(it.ayah||1)}</div>
    <button class="chip" data-act="player-repeat">${AU.repeat==='one'?'تكرار آية':(AU.repeat==='all'?'تكرار الكل':'بلا تكرار')}</button>
    <button class="chip" data-act="player-rate">${AU.rate}x</button>
  </div>`;
}
function refreshPlayer(){
  const html=playerBar();
  const el=document.getElementById('player');
  if(!html){ if(el) el.remove(); return; }
  const wrap=document.createElement('div'); wrap.innerHTML=html;
  const fresh=wrap.firstElementChild;
  if(el) el.replaceWith(fresh);
  else { const host=document.querySelector('.content')||document.body; host.appendChild(fresh); }
}
function viewAudio(){
  const total=ST.audioTotal||0;
  return statusBar()+`<div class="appbar"><div><div class="ttl">الصوتيات</div>
    <div class="sub">التلاوات المحمّلة على الجهاز · ${fmtBytes(total)}</div></div>${gear()}</div>
    <div class="content"><div id="audlist"><div class="card"><div class="empty">جارٍ الحساب…</div></div></div>
    <button class="btn ghost" style="margin-top:12px" data-act="audio-delete-all">امسح كل الصوتيات</button>
    </div>`+nav('read');
}
function fmtBytes(n){ if(!n) return '0 ميجا'; return (n/1048576).toFixed(n>10485760?0:1)+' ميجا'; }

function viewMap(){
  const s=ST.mapSurah||state.settings.startSurah;
  const segs=segmentsOf(s);
  const done=segs.filter(x=>state.progress[x.key]&&state.progress[x.key].stage).length;
  const opts=ST.meta.surahs.map(x=>`<option value="${x.n}" ${x.n===s?'selected':''}>${esc(x.name)} · ${ar(x.n)}</option>`).join('');
  const rows=segs.map((seg,i)=>{
    const st=statusOf(seg.key);
    const open=ST.openSeg===seg.key;
    return `<div class="seg ${st.cls==='g'?'done':''}" data-act="seg-open" data-key="${seg.key}">
      <div class="n">${ar(i+1)}</div>
      <div class="body"><div class="t">${esc(seg.title||('المقطع '+ar(i+1)))}</div>
      <div class="r">الآيات ${rng(ar(seg.from),ar(seg.to))} · ${ar(seg.to-seg.from+1)} آيات</div></div>
      <span class="chip ${st.cls}">${st.label}</span></div>
      ${open?`<div class="card" style="margin-top:-2px">
        <label>عنوان المقطع (يمكن تعديله)</label>
        <input type="text" id="rename" value="${esc(seg.title||'')}" placeholder="المقطع ${ar(i+1)}">
        <div class="grid2" style="margin-top:10px">
          <button class="btn lite sm" data-act="rename-save" data-key="${seg.key}">حفظ العنوان</button>
          <button class="btn sm" data-act="read-seg" data-key="${seg.key}">اقرأ المقطع</button>
        </div>
        <div class="grid2" style="margin-top:8px">
          <button class="btn ghost sm" data-act="test-seg" data-key="${seg.key}">اختبر المقطع</button>
        </div>
      </div>`:''}`;
  }).join('');
  return statusBar()+`<div class="appbar"><div><div class="ttl">خريطة السورة</div>
    <div class="sub">${segCount(segs.length)} · ${ayahCount(surahAyat(s))} · ${ar(done)} محفوظ</div></div>${gear()}</div>
    <div class="content">
      <select data-act="map-surah">${opts}</select>
      <div class="sec"><span>المقاطع</span><span class="muted">اضغط مقطعًا لعنوانه أو اختباره</span></div>
      ${rows}
    </div>`+nav('map');
}

function viewPlan(){
  const st=state.settings;
  const sOpts=(sel)=>ST.meta.surahs.map(x=>`<option value="${x.n}" ${x.n===sel?'selected':''}>${esc(x.name)} · ${ar(x.n)}</option>`).join('');
  const plan=planSegments();
  const ayat=plan.reduce((a,s)=>a+(s.ayat||(s.to-s.from+1)),0);
  return statusBar()+`<div class="appbar"><div><div class="ttl">إعداد الخطة</div><div class="sub">اختر بداية ونهاية ما تريد حفظه</div></div>${gear()}</div>
  <div class="content">
    <div class="card">
      <label>نوع الختمة</label>
      <select id="pmode" data-act="plan-mode">${Object.keys(KHATMA).map(k=>`<option value="${k}" ${khatmaMode()===k?'selected':''}>${KHATMA[k].label}</option>`).join('')}</select>
      ${khatmaMode()!=='topics'?`<div class="muted" style="margin-top:8px">ختمة ${KHATMA[khatmaMode()].label}: ${ar((planSegments()||[]).length)} ${KHATMA[khatmaMode()].unit} · الورد والاختبار بيمشوا على التقسيم ده.</div>`:''}
      <div class="hr"></div>
      <label>من سورة</label><select id="ss">${sOpts(st.startSurah)}</select>
      <label>من الآية</label><input type="number" id="sa" min="1" value="${st.startAyah}">
      <label>إلى سورة</label><select id="es">${sOpts(st.endSurah)}</select>
      <label>إلى الآية</label><input type="number" id="ea" min="1" value="${st.endAyah}">
      <label>عدد المقاطع في ورد اليوم افتراضيًا</label>
      <select id="dc">${[1,2,3,4,5,6].map(n=>`<option value="${n}" ${n===st.dailyCount?'selected':''}>${ar(n)}</option>`).join('')}</select>
      <div class="hr"></div>
      <div class="grid3">
        <div class="stat"><b>${ar(plan.length)}</b><span>مقطعًا</span></div>
        <div class="stat"><b>${ar(ayat)}</b><span>آية</span></div>
        <div class="stat"><b>${ar(plan.length?Math.ceil(plan.length/st.dailyCount):0)}</b><span>يومًا</span></div>
      </div>
      <button class="btn" style="margin-top:12px" data-act="save-plan">حفظ الخطة</button>
      <div class="card" style="margin-top:12px;padding:12px">
        <div style="display:flex;align-items:center;gap:10px">
          <div style="flex:1"><div style="font-weight:700;font-size:13px">الإشعارات</div>
          <div class="muted">${NOTIFS.filter(n=>state.notifs[n.key]&&state.notifs[n.key].on).length} شغال من ${ar(NOTIFS.length)}</div></div>
          <button class="btn lite sm" style="width:auto;min-width:78px;margin:0" data-act="go" data-to="#/notifs">فتح</button>
        </div>
      </div>
      <div class="muted" style="margin-top:8px;line-height:1.8">التقسيم على ركوعات السورة. عناوين البقرة جاهزة، وبقية السور تُعرض بأرقامها ويمكنك تسميتها من الخريطة.</div>
    </div>
    <div class="sec"><span>البيانات</span></div>
    <div class="card">
      <div class="grid2">
        <button class="btn lite sm" data-act="export">تصدير التقدّم</button>
        <button class="btn lite sm" data-act="import-btn">استيراد</button>
      </div>
      <input type="file" id="importfile" accept="application/json,.json" hidden>
      <div class="muted" style="margin-top:10px">يُحفظ تقدّمك في هذا المتصفح فقط. صدّر نسخة لتحتفظ بها أو تنقلها لجهاز آخر.</div>
    </div>
  </div>`+nav('');
}

/* ---------- progress ---------- */
function viewProgress(){
  const plan=planSegments();
  const done=plan.filter(s=>{const p=state.progress[s.key];return p&&p.stage;});
  const strong=plan.filter(s=>{const p=state.progress[s.key];return p&&p.stage>=4&&p.strength>=70;});
  const weak=plan.filter(s=>{const p=state.progress[s.key];return p&&p.stage&&p.strength<50;});
  const pct=plan.length?Math.round(done.length/plan.length*100):0;
  const due=dueReviews();
  const cells=plan.map((s,i)=>{
    const p=state.progress[s.key];
    const c=!p||!p.stage?'n':(p.stage>=4&&p.strength>=70?'g':(p.strength<50?'r':'y'));
    return `<div class="cell ${c}">${ar(i+1)}</div>`;
  }).join('');
  const weakList=weak.slice(0,4).map((s,i)=>{
    const p=state.progress[s.key];
    return `<div class="seg"><div class="n">${ar(plan.indexOf(s)+1)}</div><div class="body">
      <div class="t">${esc(s.title||('المقطع '+ar(plan.indexOf(s)+1)))}</div>
      <div class="r">الآيات ${rng(ar(s.from),ar(s.to))} · قوة ${ar(p.strength)}٪</div></div>
      <span class="chip r">راجع</span></div>`;
  }).join('');
  return statusBar()+`<div class="appbar"><div><div class="ttl">تقدّمك</div>
    <div class="sub">${esc(planLabel())} · ${segCount(plan.length)}</div></div>${gear()}</div>
  <div class="content">
    <div class="card"><div class="row">
      <div class="donut" style="background:conic-gradient(var(--green) 0 ${pct}%,#E9DFC7 ${pct}% 100%)">
        <div class="hole"><div class="pct">${ar(pct)}٪</div><div class="muted" style="font-size:9px">محفوظ</div></div></div>
      <div class="legend">
        <div><i class="k" style="background:var(--green)"></i>متين <b>${ar(strong.length)}</b></div>
        <div><i class="k" style="background:var(--gold)"></i>قيد التثبيت <b>${ar(done.length-strong.length-weak.length)}</b></div>
        <div><i class="k" style="background:#B4553C"></i>ضعيف <b>${ar(weak.length)}</b></div>
        <div><i class="k" style="background:#E9DFC7"></i>لم يبدأ <b>${ar(plan.length-done.length)}</b></div>
      </div></div></div>
    <div class="sec"><span>خريطة المقاطع</span><span class="muted">${ar(done.length)} / ${ar(plan.length)}</span></div>
    <div class="grid7">${cells}</div>
    <div class="grid3" style="margin-top:12px">
      <div class="stat"><b>${ar(due.length)}</b><span>مستحق اليوم</span></div>
      <div class="stat"><b>${ar(state.history.length)}</b><span>جلسة اختبار</span></div>
      <div class="stat"><b>${ar(plan.reduce((a,s)=>a+(s.to-s.from+1),0))}</b><span>آية في الخطة</span></div>
    </div>
    <div class="sec"><span>يحتاج مراجعة</span></div>
    ${weakList||'<div class="empty">لا شيء ضعيف الآن.</div>'}
  </div>`+nav('progress');
}

/* ---------- test engine ---------- */
const shuffle=a=>{for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]];}return a;};
const wordsOf=t=>t.split(/\s+/).filter(Boolean);
function segCount(n){return n===1?'مقطع واحد':n===2?'مقطعان':(n>=3&&n<=10?ar(n)+' مقاطع':ar(n)+' مقطعًا');}
function ayahCount(n){return n===1?'آية واحدة':n===2?'آيتان':(n>=3&&n<=10?ar(n)+' آيات':ar(n)+' آية');}

function segmentByKey(key){
  const [s,f]=key.split(':').map(Number);
  return segmentsOf(s).find(x=>x.from===f)||{surah:s,from:f,to:f,key,title:null};
}
async function startTestSegs(segsIn){
  let segs=flatSegs(segsIn);
  if(!segs||!segs.length){toast('لا يوجد ما يُختبر الآن');return;}
  $('#app').innerHTML=statusBar()+'<div class="empty">جارٍ تحضير الأسئلة…</div>';
  try{ for(const s of [...new Set(segs.map(x=>x.surah))]) await loadText(s); }
  catch(e){ toast('تعذّر تحميل النص'); return; }
  const qs=buildQuestions(segs);
  if(!qs.length){toast('لا توجد آيات كافية في هذا النطاق');return;}
  ST.test={segs,questions:qs,idx:0,correct:0,answered:0,mode:'seg',pick:null,done:false,result:null};
  location.hash='#/test';
  if(ST.route==='test') render(); else ST.route='test';
}
async function startTest(kind,key){
  let segs=[];
  if(kind==='new') segs=todayPortion().list;
  else if(kind==='review') segs=dueReviews();
  else if(kind==='seg') segs=[segmentByKey(key)];
  else if(kind==='review-all') segs=reviewSample(20);
  if(!segs.length){toast('لا يوجد ما يُختبر الآن');return;}
  segs=flatSegs(segs);
  $('#app').innerHTML=statusBar()+'<div class="empty">جارٍ تحضير الأسئلة…</div>';
  try{
    for(const s of [...new Set(segs.map(x=>x.surah))]) await loadText(s);
  }catch(e){ toast('تعذّر تحميل النص'); return; }
  const qs=buildQuestions(segs);
  if(!qs.length){toast('لا توجد آيات كافية في هذا المقطع');return;}
  ST.test={segs,questions:qs,idx:0,correct:0,answered:0,mode:kind,pick:null,done:false,result:null};
  location.hash='#/test';
  if(ST.route==='test') render(); else ST.route='test';
}
function buildQuestions(segs){
  const pool=[];
  segs.forEach(s=>{const t=ST.text[s.surah];for(let a=s.from;a<=s.to;a++) pool.push({surah:s.surah,no:a,text:t[a-1],key:s.key});});
  const qs=[];
  const usable=pool.filter(a=>wordsOf(a.text).length>=3);
  const pick=shuffle(pool.slice());
  const used=new Set();
  const otherChunks=(k,exclude)=>{
    const out=[];const src=shuffle(pool.slice());
    for(const a of src){ if(a.text===exclude) continue; const w=wordsOf(a.text);
      if(w.length<k+1) continue;
      const c=w.slice(w.length-k).join(' ');
      if(c!==exclude && !out.includes(c)) out.push(c);
      if(out.length>=3) break; }
    return out;
  };
  // 1) complete the ayah x2
  for(const a of pick){ if(qs.filter(q=>q.type==='complete').length>=2) break;
    if(used.has(a.no)||wordsOf(a.text).length<4) continue;
    const w=wordsOf(a.text); const k=Math.min(Math.max(1,Math.round(w.length*0.35)),4);
    const tail=w.slice(w.length-k).join(' '), head=w.slice(0,w.length-k).join(' ');
    const ds=otherChunks(k,tail); if(ds.length<3) continue;
    used.add(a.no);
    const opts=shuffle([tail,...ds]);
    qs.push({type:'complete',ayah:a,head,k,answer:opts.indexOf(tail),options:opts});
  }
  // 2) masked word x2
  for(const a of pick){ if(qs.filter(q=>q.type==='word').length>=2) break;
    if(used.has(a.no)) continue;
    const w=wordsOf(a.text); if(w.length<3) continue;
    const idx=1+Math.floor(Math.random()*(w.length-1));
    const correct=w[idx];
    const ds=[]; const src=shuffle(pool.slice());
    for(const b of src){ if(b.text===a.text) continue;
      for(const x of wordsOf(b.text)){ if(x!==correct&&!ds.includes(x)&&x.length>1){ds.push(x);} if(ds.length>=3)break; }
      if(ds.length>=3)break; }
    if(ds.length<3) continue;
    used.add(a.no);
    const opts=shuffle([correct,...ds.slice(0,3)]);
    qs.push({type:'word',ayah:a,idx,answer:opts.indexOf(correct),options:opts});
  }
  // 3) verse ordering
  const segWith3=segs.find(s=>s.to-s.from>=2);
  if(segWith3){
    const t=ST.text[segWith3.surah];
    const start=segWith3.from+Math.floor(Math.random()*Math.max(1,(segWith3.to-segWith3.from-1)));
    const ayat=[0,1,2].map(i=>({no:start+i,text:t[start+i-1]})).filter(x=>x.text);
    if(ayat.length===3){
      const order=shuffle(ayat.map((x,i)=>i));
      qs.push({type:'order',ayat:ayat.map((x,i)=>({...x,i})),shuffled:order,answer:[0,1,2]});
    }
  }
  return shuffle(qs).slice(0,6);
}

function viewTest(){
  const T=ST.test;
  if(!T) return statusBar()+'<div class="empty">لا اختبار جارٍ.</div>'+nav('today');
  if(T.result!==null){
    const pct=Math.round(T.result*100);
    const ok=pct>=80;
    return statusBar()+`<div class="appbar"><div><div class="ttl">نتيجة الاختبار</div>
      <div class="sub">${T.mode==='review'?'مراجعة':'تسميع'} · ${segCount(T.segs.length)}</div></div></div>
      <div class="content"><div class="card" style="text-align:center;padding:26px 16px">
        <div class="big" style="font-size:44px;color:${ok?'var(--green)':'var(--red)'}">${ar(pct)}٪</div>
        <div style="margin-top:6px;font-size:13px">${ok?'أتممت الورد — أُجّل إلى المراجعة القادمة':'لم تصل إلى ٨٠٪ — سيعود غدًا'}</div>
        <div class="muted" style="margin-top:10px">${ar(T.correct)} إجابة صحيحة من ${ar(T.answered)}</div>
        <button class="btn" style="margin-top:18px" data-act="test-finish">تم</button>
        <button class="btn ghost" style="margin-top:8px" data-act="test-retry">أعد الاختبار</button>
      </div></div>`+nav('today');
  }
  const q=T.questions[T.idx];
  const head=`<div class="appbar"><div><div class="ttl">${T.mode==='review'?'مراجعة':'اختبار'}</div>
    <div class="sub">سؤال ${ar(T.idx+1)} من ${ar(T.questions.length)}</div></div>
    <span class="chip g">${ar(T.correct)} صحيحة</span></div>`;
  const bar=`<div class="progress" style="margin:0 18px 10px"><i style="width:${Math.round(T.idx/T.questions.length*100)}%"></i></div>`;
  let body='';
  if(q.type==='complete'){
    body=`<div class="ayah"><div class="txt">${q.head} <span class="blank"></span></div></div>
      <div class="muted" style="text-align:center;margin-bottom:8px">أكمل الآية (${ar(q.ayah.no)})</div>
      <div class="opts">${q.options.map((o,i)=>{
        let c=''; if(T.done) c=i===q.answer?'correct':(i===T.pick?'wrong':'dim');
        return `<button class="opt ${c}" data-act="answer" data-i="${i}">${o}</button>`;}).join('')}</div>`;
  } else if(q.type==='word'){
    const w=wordsOf(q.ayah.text).map((x,i)=>i===q.idx?'<span class="mask"></span>':x).join(' ');
    body=`<div class="ayah"><div class="txt">${w}</div></div>
      <div class="muted" style="text-align:center;margin-bottom:8px">ما الكلمة المخفيّة؟ (${ar(q.ayah.no)})</div>
      <div class="opts">${q.options.map((o,i)=>{
        let c=''; if(T.done) c=i===q.answer?'correct':(i===T.pick?'wrong':'dim');
        return `<button class="opt ${c}" data-act="answer" data-i="${i}">${o}</button>`;}).join('')}</div>`;
  } else {
    const items=q.shuffled.map((oi,pos)=>{
      const pick=T.pick&&T.pick.indexOf(oi);
      const cls=pick!==false&&pick!==undefined&&pick>-1?'picked':'';
      const badge=(pick!==false&&pick!==undefined&&pick>-1)?`<span class="badge">${ar(pick+1)}</span>`:'';
      let mark='';
      if(T.done){ const correctPos=q.answer.indexOf(oi); mark=(T.pick&&T.pick[pos]===correctPos)?'correct':'wrong'; }
      return `<div class="ord ${cls} ${T.done?mark:''}" data-act="order" data-i="${pos}">${badge}${q.ayat[oi].text}</div>`;
    }).join('');
    body=`<div class="muted" style="text-align:center;margin-bottom:8px">رتّب الآيات كما في المصحف</div>
      <div class="order-list">${items}</div>
      ${(!T.done&&T.pick&&T.pick.length===3)?'<button class="btn" style="margin-top:12px" data-act="order-check">تحقّق</button>':''}`;
  }
  const nextBtn=T.done?`<button class="btn" style="margin-top:12px" data-act="next-q">${T.idx+1<T.questions.length?'السؤال التالي':'عرض النتيجة'}</button>`:'';
  return statusBar()+head+bar+`<div class="content">${body}${nextBtn}</div>`+nav('today');
}

function answer(i){
  const T=ST.test,q=T.questions[T.idx];
  if(T.done) return;
  T.pick=i; T.done=true; T.answered++;
  if(i===q.answer) T.correct++;
  render();
}
function orderPick(pos){
  const T=ST.test,q=T.questions[T.idx];
  if(T.done) return;
  T.pick=T.pick||[];
  const oi=q.shuffled[pos];
  const at=T.pick.indexOf(oi);
  if(at>-1) T.pick.splice(at,1); else if(T.pick.length<3) T.pick.push(oi);
  render();
}
function orderCheck(){
  const T=ST.test,q=T.questions[T.idx];
  if(T.done||!T.pick||T.pick.length<3) return;
  T.done=true; T.answered++;
  const ok=T.pick.every((oi,i)=>oi===q.answer[i]);
  if(ok) T.correct++;
  render();
}
function nextQ(){
  const T=ST.test;
  if(T.idx+1<T.questions.length){ T.idx++; T.pick=null; T.done=false; render(); }
  else {
    T.result=T.answered?T.correct/T.answered:0;
    grade(T.segs,T.result);
    render();
  }
}
function testFinish(){ ST.test=null; location.hash='#/today'; }

/* ---------- router ---------- */
/* ---------- قياسات: أول صفحة + زمن تقليب الصفحة (بتتسجل في الكونسول و window.__hifzyStats) ---------- */
const T_START=(window.performance&&performance.now)?performance.now():0;
window.__hifzyStats=window.__hifzyStats||{firstPageMs:null,turnMs:[],renders:0};
function markFirstPage(){
  const st=window.__hifzyStats;
  if(st.firstPageMs!=null) return;
  const el=document.getElementById('mpage');
  if(!el||!el.querySelector('.w')) return;
  st.firstPageMs=Math.round((performance.now()-T_START));
  try{ console.log('[hifzy] first page rendered in '+st.firstPageMs+' ms'); }catch(e){}
}
function render(){
  const app=$('#app');
  if(!ST.meta){ app.innerHTML='<div class="boot">جارٍ التحميل…</div>'; return; }
  let html='';
  switch(ST.route){
    case 'read': html=viewRead(); break;
    case 'audio': html=viewAudio(); break;
    case 'index': html=viewIndex(); break;
    case 'notifs': html=viewNotifs(); break;
    case 'search': html=viewSearch(); break;
    case 'curtain': html=viewCurtain(); break;
    case 'mutashabih': html=viewMutashabih(); break;
    case 'map': html=viewMap(); break;
    case 'plan': html=viewPlan(); break;
    case 'topics': html=viewTopics(); break;
    case 'adhkar': html=viewAdhkar(); break;
    case 'progress': html=viewProgress(); break;
    case 'test': html=viewTest(); break;
    default: html=viewToday();
  }
  app.innerHTML=html;
  const fullBleed=(ST.route==='read' && !(ST.read&&ST.read.src==='ward') && !ST.chrome);
  document.body.classList.toggle('nochrome', !!fullBleed);
  document.body.classList.toggle('readfull', ST.route==='read' && !(ST.read&&ST.read.src==='ward'));
  document.documentElement.classList.toggle('readfull', ST.route==='read' && !(ST.read&&ST.read.src==='ward'));
  if(ST.route==='audio'||ST.route==='read') audioTotals();
  if(ST.route==='read'&&ST.read&&ST.read.from){const t=document.getElementById('rd-active'); if(t){t.scrollIntoView({block:'start'}); return;} }
  window.scrollTo(0,0);
  requestAnimationFrame(()=>{ markFirstPage(); });
}
function route(){
  const h=(location.hash||'#/today').replace(/^#\/?/,'');
  ST.route=(h.split('/')[0]||'today');
  ST.rsub=(h.split('/')[1]||'');
  if(ST.route!=='map') ST.openSeg=null;
  render();
}

/* ---------- actions ---------- */
document.addEventListener('input',e=>{ if(e.target&&(e.target.id==='ar-from'||e.target.id==='ar-to')) rangeHint(); });
document.addEventListener('click',e=>{
  const el=e.target.closest('[data-act]'); if(!el) return;
  const act=el.dataset.act;
  if(act==='go'){ location.hash=el.dataset.to; return; }
  if(act==='count'){ setDayCount(dayCount()+Number(el.dataset.d)); return; }
  if(act==='start-new'){ startTest('new'); return; }
  if(act==='start-review'){ startTest('review'); return; }
  if(act==='start-review-all'){ startTest('review-all'); return; }
  if(act==='seg-open'){ ST.openSeg=ST.openSeg===el.dataset.key?null:el.dataset.key; render(); return; }
  if(act==='rename-save'){
    const v=($('#rename')||{}).value||'';
    const k=el.dataset.key;
    if(v.trim()) state.customTitles[k]=v.trim(); else delete state.customTitles[k];
    save(); ST.openSeg=null; render(); toast('حُفظ العنوان'); return;
  }
  if(act==='test-seg'){ startTest('seg',el.dataset.key); return; }
  if(act==='read-seg'){ const g=segmentByKey(el.dataset.key); openRead(g.surah,g.from); return; }
  if(act==='read-done'){
    const r=ST.read; if(!r){return;}
    const from=el.dataset.from?+el.dataset.from:(r.from||1);
    const to=el.dataset.to?+el.dataset.to:(r.to||from);
    startTestSegs([{surah:r.surah,from:from,to:to,key:r.surah+':'+from,title:null}]); return;
  }
  if(act==='page-prev'||act==='page-next'){ ST.panel=false;
    closeSheet();
    turnPage(act==='page-next'?1:-1);
    return;
  }
  if(act==='topics-open'){
    const s=(ST.read&&ST.read.surah)||state.settings.startSurah;
    const t=((ST.read&&ST.read.topics)||[]).slice().sort((a,b)=>a-b);
    if(!t.length){ toast('اختار موضوع الأول'); return; }
    const segs=unitsForSurah(s); const last=segs.find(x=>x.from===t[t.length-1]);
    state.settings.topicWard=t.slice(); state.settings.topicWardSurah=s; save();
    ST.read={surah:s,from:t[0],to:last?last.to:t[0],page:null,topics:t,src:'ward'};
    location.hash='#/read'; render(); return;
  }
  if(act==='topics-range'){
    const s=(ST.read&&ST.read.surah)||state.settings.startSurah;
    const f=+($('#rd-from')||{}).value||1, t=+($('#rd-to')||{}).value||f;
    if(t<f){ toast('النهاية قبل البداية'); return; }
    ST.read={surah:s,from:f,to:t,page:null,topics:[],src:'ward'};
    location.hash='#/read'; render(); return;
  }
  if(act==='topic'){ const f=+el.dataset.from; ST.read=ST.read||{surah:state.settings.startSurah}; const t=(ST.read.topics||[]); const i=t.indexOf(f); if(i>=0) t.splice(i,1); else t.push(f); ST.read.topics=t; render(); return; }
  if(act==='topic-clear'){ if(ST.read) ST.read.topics=[];
    if(state.settings){ state.settings.topicWard=[]; save(); } render(); return; }
  if(act==='open-page'){ ST.read={surah:+el.dataset.s,page:+el.dataset.p,topics:[],src:'mushaf'}; location.hash='#/read'; render(); return; }
  if(act==='play-ayah'){ const a=+el.dataset.a; const r=ST.read; const items=auItemsFor(AU.reciter,r.surah,a,Math.max(a,r.to)); auPlayList(items,0); setTimeout(refreshPlayer,60); return; }
  if(act==='audio-play-range'){
    const base=audioRange();
    const items=auItemsFor(AU.reciter,base.surah,base.from,base.to);
    if(!items.length){ toast('مفيش آيات للتشغيل'); return; }
    auPlayList(items,0); setTimeout(refreshPlayer,60); return;
  }
  if(act==='audio-dl-range'){ audioDownload('range'); return; }
  if(act==='audio-dl-page'){ audioDownload('page'); return; }
  if(act==='audio-dl-surah'){ audioDownload('surah'); return; }
  if(act==='panel-toggle'){ ST.panel=!ST.panel; render(); return; }
  if(act==='toggle-colors'){
    state.settings.colors=!state.settings.colors; save(); render();
    toast(state.settings.colors?'ألوان المواضيع شغالة':'الألوان مقفولة');
    return;
  }
  if(act==='audio-more'){
    sheet(`<div class="sheet-h"><b>تحميل التلاوة</b><button class="iconbtn" data-act="sheet-close" aria-label="قفل">✕</button></div>
      <div class="muted" style="margin:6px 0 12px">اختار إيه اللي تحمّله للاستماع بلا إنترنت.</div>
      <div class="grid2">
        <button class="btn lite sm" data-act="audio-dl-page">تحميل الصفحة</button>
        <button class="btn lite sm" data-act="audio-dl-range">تحميل النطاق</button>
      </div>
      <button class="btn ghost sm" style="margin-top:8px" data-act="audio-dl-surah">تحميل السورة كاملة</button>`);
    return;
  }
  if(act==='audio-cancel'){ if(AU.busy){ AU.busy.cancelled=true; toast('اتلغى التحميل'); } return; }
  if(act==='player-toggle'){ auToggle(); setTimeout(refreshPlayer,60); return; }
  if(act==='player-next'){ auNext(); setTimeout(refreshPlayer,80); return; }
  if(act==='player-prev'){ auPrev(); setTimeout(refreshPlayer,80); return; }
  if(act==='player-repeat'){ AU.repeat=AU.repeat==='off'?'one':(AU.repeat==='one'?'all':'off'); setTimeout(refreshPlayer,10); return; }
  if(act==='player-rate'){ AU.rate=AU.rate===1?1.25:(AU.rate===1.25?1.5:(AU.rate===1.5?0.75:1)); auRate(AU.rate); setTimeout(refreshPlayer,10); return; }
  if(act==='audio-delete-all'){ auDel('').then(()=>{ audioTotals(); toast('اتمسح كله'); }); return; }
  if(act==='audio-delete'){ auDel(el.dataset.key).then(()=>{ audioTotals(); toast('اتمسح'); }); return; }
  if(act==='notif-toggle'){
    const k=el.dataset.key, n=NOTIFS.find(x=>x.key===k); if(!n) return;
    const cur=state.notifs[k]||{on:false,time:n.def};
    state.notifs[k]={on:!cur.on,time:cur.time||n.def};
    const r=syncNotif(k);
    if(r.indexOf('ERR')===0){ state.notifs[k].on=cur.on; save(); render(); toast('تعذّر ضبط الإشعار'); return; }
    save(); render();
    toast(state.notifs[k].on?('اتظبط: '+n.name):'اتقفل');
    return;
  }
  if(act==='notif-test'){
    const msg='إشعار تجريبي من حفظي — لو وصلك يبقى الإشعارات شغالة.';
    if(window.HifzyNative&&window.HifzyNative.testNotification){
      let r='';
      try{ r=String(window.HifzyNative.testNotification('حفظي',msg)); }catch(e){ r='ERR '+e.message; }
      if(r.indexOf('PERM')===0){ toast('اسمح بالإشعارات من إعدادات التطبيق'); return; }
      if(r.indexOf('ERR')===0){ toast('تعذّر إرسال الإشعار'); return; }
      toast('اترسل إشعار تجريبي'); return;
    }
    if(window.Notification&&Notification.permission==='granted'){
      try{ new Notification('حفظي',{body:msg}); toast('اترسل إشعار تجريبي'); return; }catch(e){}
    }
    if(window.Notification&&Notification.permission!=='denied'){
      Notification.requestPermission().then(p=>{
        if(p==='granted'){ try{ new Notification('حفظي',{body:msg}); toast('اترسل إشعار تجريبي'); }catch(e){ toast('المتصفح مش سامح بالإشعارات'); } }
        else toast('المتصفح مش سامح بالإشعارات');
      }).catch(()=>toast('الإشعار التجريبي بيوصل في نسخة الأندرويد'));
      return;
    }
    toast('الإشعار التجريبي بيوصل في نسخة الأندرويد');
    return;
  }
  if(act==='range-set'){
    const f=+($('#rd-from')||{}).value||1, t=+($('#rd-to')||{}).value||f;
    if(t<f){ toast('النهاية قبل البداية'); return; }
    ST.read={surah:ST.read.surah,from:f,to:t,page:null,topics:[]};
    render(); window.scrollTo(0,0); return;
  }
  if(act==='read-first'){ const l=todayPortion().list; if(!l.length){toast('لا يوجد ورد اليوم');return;} openRead(l[0].surah,l[0].from,l[0].to); return; }
  if(act==='save-plan'){
    const ss=+$('#ss').value, sa=Math.max(1,+$('#sa').value||1), es=+$('#es').value, ea=Math.max(1,+$('#ea').value||1), dc=+$('#dc').value;
    const sa2=Math.min(sa,surahAyat(ss)), ea2=Math.min(ea,surahAyat(es));
    if(es<ss||(es===ss&&ea2<sa2)){ toast('النهاية قبل البداية'); return; }
    state.settings={startSurah:ss,startAyah:sa2,endSurah:es,endAyah:ea2,dailyCount:dc,startDate:state.settings.startDate};
    state.day={date:today(),count:null}; save(); render(); toast('حُفظت الخطة'); return;
  }
  if(act==='export'){
    const json=JSON.stringify(state,null,1);
    if(window.HifzyNative&&window.HifzyNative.saveFile){
      try{
        const path=window.HifzyNative.saveFile('hifzy-'+today()+'.json', btoa(unescape(encodeURIComponent(json))));
        toast(path&&path.indexOf('ERR')===0?('تعذّر التصدير: '+path):'صُدّر إلى التنزيلات');
        return;
      }catch(e){}
    }
    const blob=new Blob([json],{type:'application/json'});
    const a=document.createElement('a'); a.href=URL.createObjectURL(blob);
    a.download='quran-plan-'+today()+'.json'; document.body.appendChild(a); a.click();
    setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove();},500); toast('صُدّر الملف'); return;
  }
  if(act==='import-btn'){ $('#importfile').click(); return; }
  if(act==='answer'){ answer(+el.dataset.i); return; }
  if(act==='order'){ orderPick(+el.dataset.i); return; }
  if(act==='order-check'){ orderCheck(); return; }
  if(act==='next-q'){ nextQ(); return; }
  if(act==='test-finish'){ testFinish(); return; }
  if(act==='test-retry'){ const m=ST.test?ST.test.mode:'new'; ST.test=null; startTest(m); return; }
});
document.addEventListener('change',e=>{
  const el=e.target;
  if(el.dataset.act==='plan-mode'){
    state.settings.mode=el.value; state.day={date:today(),count:null}; save(); render();
    toast('الختمة بقت: '+KHATMA[el.value].label); return;
  }
  if(el.dataset.act==='map-surah'){ ST.mapSurah=+el.value; render(); return; }
  if(el.dataset.act==='read-surah'){ ST.read={surah:+el.value,page:null,topics:[],src:'mushaf'}; render(); return; }
  if(el.dataset.act==='topics-surah'){ ST.read={surah:+el.value,page:null,topics:[],src:'ward'}; render(); return; }
  if(el.dataset.act==='notif-time'){
    const k=el.dataset.key, n=NOTIFS.find(x=>x.key===k); if(!n) return;
    const v=/^\d{2}:\d{2}$/.test(el.value||'')?el.value:n.def;
    const cur=state.notifs[k]||{on:false,time:n.def};
    state.notifs[k]={on:cur.on,time:v}; save();
    if(cur.on){ const r=syncNotif(k); if(r.indexOf('ERR')===0){ toast('تعذّر ضبط الوقت'); return; } toast('الوقت اتظبط على '+v); }
    return;
  }
  if(el.dataset.act==='reciter'){ AU.reciter=el.value; localStorage.setItem('hifzy.reciter',el.value); render(); return; }
  if(el.id==='importfile'){
    const f=el.files&&el.files[0]; if(!f) return;
    const r=new FileReader();
    r.onload=()=>{
      try{
        const s=JSON.parse(r.result);
        if(!s||!s.settings||!s.settings.startSurah) throw new Error('bad');
        state=s; state.progress=state.progress||{}; state.history=state.history||[]; state.customTitles=state.customTitles||{};
        state.day=state.day||{date:today(),count:null};
        state.notifs=notifDefaults(state.notifs, state.reminder); delete state.reminder;
        save(); syncAllNotifs(); render(); toast('استُورد التقدّم');
      }catch(err){ toast('ملف غير صالح'); }
    };
    r.readAsText(f);
  }
});

/* ---------- boot ---------- */
(async function(){
  try{ await loadMeta(); }catch(e){ $('#app').innerHTML='<div class="boot">تعذّر تحميل البيانات</div>'; return; }
  try{ await loadJuz(); }catch(e){ ST.juz={}; }
  if(state.day.date!==today()){ state.day={date:today(),count:null}; save(); }
  route();
  try{ syncAllNotifs(); }catch(e){}
})();
window.addEventListener('hashchange',route);


/* ---------- تحميل الصوت ---------- */
async function audioTotals(){
  const list=await auList();
  ST.audioTotal=list.reduce((a,x)=>a+x.size,0);
  const t=document.getElementById('audtotal'); if(t) t.textContent=fmtBytes(ST.audioTotal);
  const box=document.getElementById('audlist');
  if(box){
    if(!list.length){ box.innerHTML='<div class="card"><div class="empty">مفيش صوتيات محمّلة.<br>افتح المصحف واختار قارئ وحمّل مقطع أو صفحة أو سورة.</div></div>'; }
    else{
      const groups={};
      list.forEach(x=>{ const k=(x.meta&&x.meta.surah)||0; groups[k]=groups[k]||{n:0,bytes:0,reciter:null}; groups[k].n++; groups[k].bytes+=x.size; groups[k].reciter=(x.key.split(':')[0]); });
      box.innerHTML=Object.keys(groups).sort((a,b)=>a-b).map(k=>{
        const g=groups[k]; const rec=auReciter(g.reciter);
        return `<div class="seg"><div class="n">${ar(k)}</div><div class="body">
          <div class="t">${esc(surahName(+k||1))}</div>
          <div class="r">${esc(rec.name)} · ${ar(g.n)} ملف · ${fmtBytes(g.bytes)}</div></div>
          <button class="chip r" data-act="audio-delete" data-key="${g.reciter}:${k}">امسح</button></div>`;
      }).join('');
    }
  }
}
/* النطاق الصوتي: نطاق الورد لو موجود، وإلا آيات الصفحة اللي هو واقف عليها */
function audioRange(){
  const r=ST.read||{};
  const s=r.surah||state.settings.startSurah||1;
  if(r.from&&r.to) return {surah:s,from:r.from,to:r.to};
  const pg=(ST.pages&&ST.pages[String(s)])||null;
  if(pg){
    const page=r.page||pg[0];
    let from=null,to=null;
    for(let a=1;a<=pg.length;a++) if(pg[a-1]===page){ if(from===null) from=a; to=a; }
    if(from) return {surah:s,from:from,to:to};
  }
  return {surah:s,from:1,to:surahAyat(s)};
}
async function audioDownload(scope){
  const r=ST.read||{};
  const base=audioRange();
  let from=base.from, to=base.to;
  r.from=r.from||base.from; r.to=r.to||base.to;
  if(scope==='surah'){ from=1; to=surahAyat(r.surah); }
  if(scope==='page'){
    const pg=ST.pages[String(r.surah)];
    const page=pg[r.from-1];
    from=r.from; to=r.from;
    for(let a=r.from;a<=surahAyat(r.surah);a++){ if(pg[a-1]!==page) break; to=a; }
    for(let a=r.from-1;a>=1;a--){ if(pg[a-1]!==page) break; from=a; }
  }
  const items=auItemsFor(AU.reciter,r.surah,from,to);
  const bar=document.getElementById('dlbar'), txt=document.getElementById('dltext'), prog=document.getElementById('dlprog');
  if(!items.length){ toast('مفيش آيات محددة للتحميل'); return; }
  if(!bar){ toast('افتح شاشة المصحف الأول'); return; }
  bar.hidden=false; txt.textContent='بحسب الحجم…'; prog.style.width='0%';
  const sz=await auSizeOf(items);
  txt.textContent=`${auReciter().name} · ${ar(items.length)} ملف · حوالي ${fmtBytes(sz.bytes)}${sz.unknown?' (بعض الملفات مش معروف حجمها)':''}`;
  AU.busy={cancelled:false};
  const st=await auDownload(items, s=>{
    prog.style.width=Math.round(s.done/s.total*100)+'%';
    txt.textContent=`بيحمّل ${ar(s.done)} من ${ar(s.total)} · ${fmtBytes(s.bytes)}`;
  });
  AU.busy=null;
  bar.hidden=true;
  if(!st.cancelled && !st.bytes) toast('التحميل فشل — اتأكد من الاتصال');
  else toast(st.cancelled?'اتلغى التحميل':(st.errors?('خلص مع '+ar(st.errors)+' ملف فشل'):'خلص التحميل — يشتغل بلا نت'));
  audioTotals();
}

/* ============================================================
   إضافات: تقييم الآية، المتشابهات، الستار، البحث، التشغيل المتواصل، الختمة
   ============================================================ */

/* ---------- تقييم الآية وسجل التسميع ---------- */
function ayKey(s,a){return s+':'+a;}
function ayRec(s,a){return (state.ayahs||{})[ayKey(s,a)]||null;}
function ayLabel(s,a){const r=ayRec(s,a); if(!r||!r.st) return {cls:'',label:'جديدة'};
  return r.st==='m'?{cls:'g',label:'متقنة'}:{cls:'r',label:'مراجعة'};}
function aySet(s,a,st){const k=ayKey(s,a);const r=state.ayahs[k]||{st:'',t:0,ok:0,last:'',lastOk:null};
  r.st=st; state.ayahs[k]=r; save();}
function ayLogTest(s,a,ok){const k=ayKey(s,a);const r=state.ayahs[k]||{st:'',t:0,ok:0,last:'',lastOk:null};
  r.t++; if(ok) r.ok++; r.last=today(); r.lastOk=!!ok; state.ayahs[k]=r; save();}
function ayRangeCounts(s,from,to){let m=0,r=0;for(let a=from;a<=to;a++){const x=ayRec(s,a);if(x&&x.st==='m')m++;else if(x&&x.st==='r')r++;}return {m,r,n:(to-from+1)-m-r};}
/* الآيات المعلَّمة «محتاجة مراجعة» ومضى عليها يوم على الأقل */
function dueAyahReviews(){
  const out=[]; const t=today();
  for(const k in (state.ayahs||{})){
    const r=state.ayahs[k]; if(!r||r.st!=='r') continue;
    const [s,a]=k.split(':').map(Number);
    const due=r.last?addDays(r.last,1):t;
    if(daysBetween(due,t)>=0) out.push({surah:s,ayah:a,last:r.last||null,tests:r.t||0});
  }
  out.sort((x,y)=>String(x.last||'').localeCompare(String(y.last||'')));
  return out;
}

/* ---------- سلسلة الأيام ---------- */
function streakInfo(){
  const days=new Set((state.history||[]).map(h=>h.date));
  const todayDone=days.has(today());
  let d=todayDone?today():addDays(today(),-1), cur=0;
  while(days.has(d)&&cur<4000){cur++; d=addDays(d,-1);}
  let best=0,run=0,prev=null;
  [...days].sort().forEach(x=>{ run=(prev&&daysBetween(prev,x)===1)?run+1:1; if(run>best)best=run; prev=x; });
  return {cur:cur,best:best,todayDone:todayDone};
}

/* ---------- الجزء والحزب ---------- */
async function loadJuz(){ if(ST.juz) return ST.juz;
  const r=await fetch('data/juz.json'); if(!r.ok) throw new Error('juz'); ST.juz=await r.json(); return ST.juz; }
function juzOf(s,a){ const runs=ST.juz&&ST.juz[String(s)]; if(!runs) return null;
  for(const run of runs){ if(a>=run[0]&&a<=run[1]) return {juz:run[2],hizb:run[3]}; } return null; }
function khatmaInfo(){
  const plan=planSegments();
  const total=plan.reduce((x,g)=>x+(g.to-g.from+1),0);
  let doneAyat=0, pos=null;
  plan.forEach(g=>{ const p=state.progress[g.key];
    if(p&&p.stage) doneAyat+=g.to-g.from+1; else if(!pos) pos=g; });
  const jh=pos?juzOf(pos.surah,pos.from):(plan.length?juzOf(plan[plan.length-1].surah,plan[plan.length-1].to):null);
  return {total:total,doneAyat:doneAyat,pct:total?Math.round(doneAyat/total*100):0,jh:jh,pos:pos};
}

/* ---------- معاني الكلمات الصعبة ---------- */
async function loadGharib(s){
  ST.gh=ST.gh||{};
  if(ST.gh[s]!==undefined) return ST.gh[s];
  try{ const r=await fetch('data/gharib/'+String(s).padStart(3,'0')+'.json');
    ST.gh[s]=r.ok?await r.json():{}; }catch(e){ ST.gh[s]={}; }
  return ST.gh[s];
}
async function gharibFor(s,a){ const g=await loadGharib(s); return (g&&g[String(a)])||null; }

/* ---------- المتشابهات ---------- */
async function loadMut(){ if(ST.mut) return ST.mut;
  try{ const r=await fetch('data/mutashabih.json'); ST.mut=r.ok?await r.json():{}; }catch(e){ ST.mut={}; }
  return ST.mut; }
function lcsMark(A,B){
  const n=A.length,m=B.length,dp=[];
  for(let i=0;i<=n;i++) dp.push(new Array(m+1).fill(0));
  for(let i=n-1;i>=0;i--) for(let j=m-1;j>=0;j--)
    dp[i][j]=(A[i]===B[j])?dp[i+1][j+1]+1:Math.max(dp[i+1][j],dp[i][j+1]);
  const ma=new Array(n).fill(false), mb=new Array(m).fill(false);
  let i=0,j=0;
  while(i<n&&j<m){ if(A[i]===B[j]){ma[i]=mb[j]=true;i++;j++;} else if(dp[i+1][j]>=dp[i][j+1]) i++; else j++; }
  return [ma,mb];
}
function ayWords(t){ return String(t||'').split(/\s+/).filter(Boolean); }
function markWords(words,marks,side){
  return words.map((w,k)=>marks[k]?esc(w):`<b class="dif">${esc(w)}</b>`).join(' ');
}
async function mutPairs(s,a){
  const mut=await loadMut(); const list=(mut&&mut[s+':'+a])||[];
  return list.slice(0,4);
}

/* ---------- التشغيل المتواصل ---------- */
function playCfg(){ state.play=Object.assign({from:null,to:null,perAyah:3,loops:1,gap:600},state.play||{}); return state.play; }
function playCard(s){
  const p=playCfg(); const seg=segAt(s,(ST.read&&ST.read.from)||1)||null;
  const from=(ST.read&&ST.read.from)||(seg?seg.from:1);
  const to=(ST.read&&ST.read.to)||(seg?seg.to:Math.min(surahAyat(s),from+4));
  const nums=(a)=>a.map(n=>`<option value="${n}" ${n===p.perAyah?'selected':''}>${ar(n)}</option>`).join('');
  return `<div class="card" style="padding:12px;margin-top:10px">
    <div style="font-weight:700;font-size:13px;margin-bottom:8px">تشغيل متواصل للحفظ</div>
    <div class="grid2">
      <div><label>من آية</label><input type="number" id="cp-from" min="1" max="${surahAyat(s)}" value="${from}"></div>
      <div><label>إلى آية</label><input type="number" id="cp-to" min="1" max="${surahAyat(s)}" value="${to}"></div>
    </div>
    <div class="grid2" style="margin-top:8px">
      <div><label>تكرار الآية</label><select id="cp-per">${nums([1,2,3,5,7,10])}</select></div>
      <div><label>تكرار المقطع</label><select id="cp-loops">${nums([1,2,3,5])}</select></div>
    </div>
    <button class="btn" style="margin-top:10px" data-act="cp-start" data-s="${s}">▶ تشغيل متواصل</button>
    <div class="muted" style="margin-top:8px">بيشتغل لوحده بالترتيب، ويظلّل الآية اللي شغالة، ويفضل شغال في الخلفية طالما التطبيق مفتوح.</div>
  </div>`;
}
async function startContinuous(s,from,to,per,loops){
  const rec=auReciter(AU.reciter);
  if(rec.mode==='surah'){ toast('القارئ ده سورة كاملة — اختار قارئ بالآية للتشغيل المتواصل'); return; }
  const items=auItemsFor(AU.reciter,s,from,to);
  AU.perAyah=Math.max(1,per||1); AU.loops=Math.max(1,loops||1); AU.gap=playCfg().gap||600;
  AU.onTrack=(it)=>{ if(it) highlightAyah(it.surah,it.ayah); };
  await auPlayList(items,0);
  setTimeout(refreshPlayer,80);
  toast('تشغيل متواصل: '+ar(from)+'–'+ar(to)+' · '+ar(AU.perAyah)+'× للآية · '+ar(AU.loops)+'× للمقطع');
}
function highlightAyah(s,a){
  if(!s||!a) return;
  document.querySelectorAll('.mush .ay.on').forEach(e=>e.classList.remove('on'));
  const el=document.getElementById('ay-'+a);
  if(el){ el.classList.add('on'); try{ el.scrollIntoView({block:'center',behavior:'smooth'}); }catch(e){} }
  state.lastPos={surah:s,ayah:a,at:Date.now()}; save();
}
function savePos(s,a){ state.lastPos={surah:s,ayah:a,at:Date.now()}; save(); }

/* ---------- البحث ---------- */
const NORM_RE=/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
function normAr(t){ return String(t||'').replace(NORM_RE,'')
  .replace(/[أإآٱ]/g,'ا').replace(/ى/g,'ي').replace(/ؤ/g,'و').replace(/ئ/g,'ي').replace(/ة/g,'ه')
  .replace(/[^\u0621-\u064A ]/g,' ').replace(/\s+/g,' ').trim(); }
async function loadAllText(prog){
  if(ST.allText) return ST.allText;
  const out={};
  for(let base=1;base<=114;base+=12){
    const part=[];
    for(let s=base;s<Math.min(base+12,115);s++) part.push(s);
    await Promise.all(part.map(async s=>{
      try{ const r=await fetch('data/text/'+String(s).padStart(3,'0')+'.json'); out[s]=await r.json(); }
      catch(e){ out[s]=[]; }
    }));
    if(prog) prog(Math.min(base+11,114));
  }
  ST.allText=out; return out;
}
/* الرسم العثماني بيحذف حروف المد (الصابرين → الصبرين)، فبنطابق مرة بالكلمة ومرة بهيكل الحروف */
function skel(t){ return normAr(t).replace(/[اويا]/g,''); }
function searchHits(text,q){
  const ws=ayWords(text), nw=ws.map(normAr), sw=ws.map(skel);
  const nq=normAr(q), sq=skel(q);
  if(!nq) return null;
  const parts=nq.split(' ').filter(Boolean), partsS=sq.split(' ').filter(Boolean);
  const marks=new Array(ws.length).fill(false);
  const seq=(arr,p)=>{ for(let i=0;i+p.length<=arr.length;i++){ let ok=true;
      for(let k=0;k<p.length;k++){ if((arr[i+k]||'').indexOf(p[k])<0){ ok=false; break; } }
      if(ok) return i; } return -1; };
  let at=seq(nw,parts); if(at<0&&sq) at=seq(sw,partsS);
  let hit=false;
  if(at>=0){ for(let k=0;k<parts.length;k++) marks[at+k]=true; hit=true; }
  else { for(let k=0;k<nw.length;k++){ if(nw[k].indexOf(nq)>=0||(sq&&sw[k].indexOf(sq)>=0)){ marks[k]=true; hit=true; } } }
  return hit?{words:ws,marks:marks}:null;
}
async function runSearch(q){
  const out=[]; const all=await loadAllText();
  for(let s=1;s<=114;s++){
    const arr=all[s]||[];
    for(let i=0;i<arr.length;i++){
      const h=searchHits(arr[i],q);
      if(h) out.push({s:s,a:i+1,h:h});
      if(out.length>=200) return out;
    }
  }
  return out;
}

/* ---------- اختبار المراجعة الشامل: أولوية للأخطاء وغير المتقن ---------- */
function reviewSample(n){
  const pool=[];
  planSegments().forEach(u=>{
    const p=state.progress[u.key]; if(!p||!p.stage) return;
    (u.parts||[{surah:u.surah,from:u.from,to:u.to}]).forEach(pt=>{
      for(let a=pt.from;a<=pt.to;a++){
        const r=ayRec(pt.surah,a);
        let w=1.5;
        if(r&&r.st==='r') w=6; else if(r&&r.lastOk===false) w=4.5; else if(r&&r.st==='m') w=0.4;
        pool.push({surah:pt.surah,from:a,to:a,key:u.key,w:w,title:u.title||null});
      }
    });
  });
  if(!pool.length) return [];
  const out=[], bag=pool.slice();
  while(out.length<n && bag.length){
    const total=bag.reduce((x,y)=>x+y.w,0);
    let r=Math.random()*total, i=0;
    while(i<bag.length-1 && r>bag[i].w){ r-=bag[i].w; i++; }
    out.push(bag.splice(i,1)[0]);
  }
  return out;
}

/* ---------- الشاشات ---------- */
function viewSearch(){
  const q=ST.query||''; const res=ST.results||null;
  const rows=res?res.map(x=>`<div class="seg" data-act="open-ayah" data-s="${x.s}" data-a="${x.a}">
      <div class="n">${ar(x.a)}</div>
      <div class="body"><div class="t">${esc(surahName(x.s))} · آية ${ar(x.a)}</div>
      <div class="r" style="font-family:var(--quran);font-size:17px;line-height:1.9">${markWords(x.h.words,x.h.marks)}</div></div></div>`).join(''):'';
  return statusBar()+`<div class="appbar"><div><div class="ttl">بحث في المصحف</div>
    <div class="sub">${res?(res.length?ar(res.length)+' نتيجة':(ST.searched?'مفيش نتائج':'…')):'اكتب كلمة أو جزء آية'}</div></div>${gear()}</div>
    <div class="content">
      <div class="card" style="padding:12px">
        <input id="qbox" type="search" placeholder="مثال: الصابرين" value="${esc(q)}" style="font-size:16px">
        <button class="btn" style="margin-top:10px" data-act="search-go">ابحث</button>
        <div class="muted" style="margin-top:8px">${ST.searching?'بيدوّر في 114 سورة…':'البحث بيهمل التشكيل والهمزات'}</div>
      </div>
      ${res&&res.length?rows:''}
      ${res&&!res.length&&ST.searched?'<div class="card"><div class="empty">مفيش آية فيها الكلمة دي.<br>جرّب كلمة أقصر أو جزء منها.</div></div>':''}
    </div>`+nav('');
}
function viewMutashabih(){
  const s=ST.mutSurah||(ST.read&&ST.read.surah)||2;
  const box=ST.mutBox||'<div class="card"><div class="empty">جارٍ التحميل…</div></div>';
  return statusBar()+`<div class="appbar"><div><div class="ttl">المتشابهات</div>
    <div class="sub">${esc(surahName(s))} · الآيات المتشابهة والفرق بينها</div></div>${gear()}</div>
    <div class="content">${box}</div>`+nav('');
}
async function fillMutashabih(s){
  await loadText(s); await loadMut();
  const mut=ST.mut||{};
  const segs=segmentsOf(s);
  const items=[];
  for(const seg of segs){
    for(let a=seg.from;a<=seg.to;a++){
      const list=mut[s+':'+a];
      if(list&&list.length) items.push({seg:seg,ayah:a,list:list});
    }
  }
  if(!items.length){
    ST.mutBox='<div class="card"><div class="empty">مفيش آيات متشابهة معروفة في السورة دي.</div></div>';
    if(ST.route==='mutashabih') render(); return;
  }
  const html=[];
  for(const it of items.slice(0,40)){
    const A=ayWords(ST.text[s][it.ayah-1]);
    const parts=[`<div class="card" style="padding:12px">
      <div class="spread"><b style="font-size:12.5px">${esc(surahName(s))} · آية ${ar(it.ayah)}</b>
        <span class="chip">${ar(it.list.length)} متشابهة</span></div>
      <div style="font-family:var(--quran);font-size:19px;line-height:2;margin-top:6px">${esc(ST.text[s][it.ayah-1])}</div>`];
    for(const pair of it.list.slice(0,2)){
      const [k,sc]=pair; const [ps,pa]=String(k).split(':').map(Number);
      parts.push(`<div class="mut-pair" data-await="${k}"><div class="muted">↔ ${esc(surahName(ps))} · آية ${ar(pa)}</div>
        <div class="mut-text" style="font-family:var(--quran);font-size:18px;line-height:2">…</div></div>`);
    }
    parts.push('</div>');
    html.push(parts.join(''));
  }
  ST.mutBox=html.join('');
  if(ST.route==='mutashabih') render();
  // املأ النصوص وحدة واحدة (تمييز الفرق)
  for(const it of items.slice(0,40)){
    for(const pair of it.list.slice(0,2)){
      const [k]=pair; const [ps,pa]=String(k).split(':').map(Number);
      await loadText(ps);
      const A=ayWords(ST.text[s][it.ayah-1]), B=ayWords(ST.text[ps][pa-1]);
      const [ma,mb]=lcsMark(A.map(normAr),B.map(normAr));
      const node=document.querySelector('[data-await="'+k+'"] .mut-text');
      if(node) node.innerHTML=markWords(B,mb);
      const first=document.querySelector('.mut-pair[data-await="'+k+'"]');
      if(first) first.dataset.act='open-ayah', first.dataset.s=ps, first.dataset.a=pa;
    }
  }
}
function viewCurtain(){
  const c=ST.cu;
  if(!c||!c.surah) return statusBar()+`<div class="appbar"><div><div class="ttl">الستار</div>
    <div class="sub">تسميع مع إخفاء الكلمات</div></div>${gear()}</div>
    <div class="content"><div class="card"><div class="empty">اختار نطاق من شاشة القراءة أو من ورد اليوم، وبعدين اضغط «الستار».</div>
    <button class="btn" data-act="go" data-to="#/read">افتح المصحف</button></div></div>`+nav('');
  const txt=(ST.text&&ST.text[c.surah])||[];
  const ayah=c.ayah;
  const words=ayWords(txt[ayah-1]);
  const cells=words.map((w,k)=>k<c.idx?`<span class="cw ${c.bad[k]?'bad':'ok'}">${esc(w)}</span>`:`<span class="cw hid" data-act="cu-tap" data-k="${k}">•••</span>`).join(' ');
  const done=c.doneAyat, total=c.to-c.from+1;
  return statusBar()+`<div class="appbar"><div><div class="ttl">الستار</div>
    <div class="sub">${esc(surahName(c.surah))} · آية ${ar(ayah)} · ${ar(done)} / ${ar(total)}</div></div>${gear()}</div>
    <div class="content">
      <div class="page" style="margin-top:8px;min-height:0;height:auto;padding-bottom:14px"><div class="mush page-b" style="line-height:2.4">${cells}<span class="num">${ar(ayah)}</span></div></div>
      <div class="grid2" style="margin-top:10px">
        <button class="btn lite sm" data-act="cu-help">مش فاكر — ورّيني</button>
        <button class="btn ghost sm" data-act="cu-next">الآية اللي بعدها ›</button>
      </div>
      <div class="muted" style="margin-top:10px">اضغط على أي كلمة مستخبية لو عايز تشوفها. «مش فاكر» بتكشف اللي بعدها وتتحسب غلطة.</div>
      ${c.finished?'<div class="card" style="margin-top:12px"><b>خلصت النطاق</b><div class="muted">'+esc(c.summary||'')+'</div></div>':''}
    </div>`+nav('');
}

/* ---------- الستار: المنطق ---------- */
function cuStart(s,from,to){
  ST.cu={surah:s,from:from,to:to,ayah:from,idx:0,bad:{},doneAyat:0,finished:false,helps:0,words:0,summary:''};
  loadText(s).then(()=>{ location.hash='#/curtain'; if(ST.route==='curtain') render(); })
    .catch(()=>toast('تعذّر تحميل النص'));
}
function cuFinishAyah(){
  const c=ST.cu; if(!c) return;
  const words=ayWords((ST.text[c.surah]||[])[c.ayah-1]);
  if(c.idx<words.length) return;
  const helps=Object.keys(c.bad).length;
  ayLogTest(c.surah,c.ayah,helps===0);
  if(helps===0) aySet(c.surah,c.ayah,'m');
  else if(helps>0 && !ayRec(c.surah,c.ayah)) aySet(c.surah,c.ayah,'r');
  c.doneAyat++; c.helps+=helps; c.words+=words.length;
}
function cuNext(){
  const c=ST.cu; if(!c) return;
  const words=ayWords((ST.text[c.surah]||[])[c.ayah-1]);
  if(c.idx<words.length){ // ماكملش الآية: نسجّل وننتقل
    const helps=Object.keys(c.bad).length;
    ayLogTest(c.surah,c.ayah,false); if(helps>0) aySet(c.surah,c.ayah,'r');
    c.doneAyat++;
  }
  if(c.ayah<c.to){ c.ayah++; c.idx=0; c.bad={}; }
  else { c.finished=true;
    c.summary='خلّصت '+ar(c.doneAyat)+' آية · '+ar(c.helps)+' كلمة احتجت مساعدة فيها.'; }
  render();
}

/* ---------- شيت أدوات الآية ---------- */
function sheet(html){
  /* الشيت بيتفتح على مقاس ١٠٠٪ دايماً: التكبير بيكسر مكان الشيت */
  if(ST.zoom&&ST.zoom>1){ ST.zoom=1; ST.pan={x:0,y:0};
    const bx=document.getElementById('mpage'); if(bx){ bx.style.transform=''; }
    const zv=document.getElementById('zv'); if(zv) zv.textContent='١٠٠٪';
    document.body.classList.remove('zoomed');
  }
  let el=document.getElementById('sheet');
  if(!el){ el=document.createElement('div'); el.id='sheet'; document.body.appendChild(el); }
  el.innerHTML='<div class="sheet-bg" data-act="sheet-close"></div><div class="sheet-card">'+html+'</div>';
  el.hidden=false;
}
function closeSheet(){ const el=document.getElementById('sheet'); if(el){ el.hidden=true; el.innerHTML=''; } }

function ico(n){
  const P={
    audio:'<path d="M4 14v-2a8 8 0 0116 0v2"/><rect x="2" y="14" width="4" height="6" rx="1.2"/><rect x="18" y="14" width="4" height="6" rx="1.2"/>',
    mark:'<path d="M6 3h12v18l-6-4-6 4z" fill="currentColor" stroke="currentColor"/>',
    color:'<rect x="3" y="3" width="7" height="7" rx="1.2"/><rect x="14" y="14" width="7" height="7" rx="1.2"/><rect x="14" y="3" width="7" height="7" rx="1.2" opacity=".45"/>',
    list:'<path d="M4 6h16M4 12h16M4 18h16"/>',
    gear:'<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.2 5.2l2.1 2.1M16.7 16.7l2.1 2.1M18.8 5.2l-2.1 2.1M7.3 16.7l-2.1 2.1"/>',
    check:'<path d="M5 13l4 4L19 7"/>'
  };
  return `<svg class="mi" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round">${P[n]||''}</svg>`;
}
/* ---------- القائمة الرئيسية ---------- */
function openMainMenu(){
  const s=(ST.read&&ST.read.surah)||1;
  const opts=(ST.meta?ST.meta.surahs:[]).map(x=>`<option value="${x.n}" ${x.n===s?'selected':''}>${esc(x.name)} · ${ar(x.n)}</option>`).join('');
  sheet(`<div class="sheet-h"><b>القائمة</b><button class="iconbtn" data-act="sheet-close" aria-label="قفل">✕</button></div>
    <div class="menu-row"><span>السورة</span><select data-act="read-surah">${opts}</select></div>
    <button class="menu-item" data-act="go" data-to="#/topics"><span>${ico('list')} مواضيع الورد</span><span class="muted">اختيار موضوع أو أكتر</span></button>
    <button class="menu-item" data-act="open-audio"><span>${ico('audio')} الصوت</span><span class="muted">القرّاء والتحميل</span></button>
    <button class="menu-item" data-act="toggle-colors"><span>${ico('color')} تظليل المواضيع</span><span class="muted">${colorsOn()?'مفتوح':'مقفول'}</span></button>
    <button class="menu-item" data-act="open-marks"><span>${ico('mark')} العلامات</span><span class="muted">${markList().length?ar(markList().length):'مفيش'}</span></button>
    <button class="menu-item" data-act="go" data-to="#/adhkar/morning"><span>☀ أذكار الصباح</span><span class="muted">ذكر اليوم</span></button>
    <button class="menu-item" data-act="go" data-to="#/adhkar/evening"><span>☾ أذكار المساء</span><span class="muted">ذكر الليل</span></button>
    <button class="menu-item" data-act="go" data-to="#/index"><span>${ico('list')} فهرس السور</span></button>
    <button class="menu-item" data-act="go" data-to="#/plan"><span>${ico('gear')} الخطة والإعدادات</span></button>
    <div class="grid2" style="margin-top:8px">
      <button class="btn ghost sm" data-act="page-prev">الصفحة السابقة</button>
      <button class="btn ghost sm" data-act="page-next">الصفحة التالية</button>
    </div>`);
}

/* ---------- الصوت: القرّاء ثم السور ---------- */
function openReciters(){
  const cur=(AU&&AU.reciter)||'';
  const rows=AU.reciters.map(r=>`<button class="menu-item" data-act="pick-reciter" data-id="${r.id}">
      <span>${esc(r.name)}${r.id===cur?' ✓':''}</span><span class="muted">${r.mode==='surah'?'سورة كاملة':'آية آية'}</span></button>`).join('');
  sheet(`<div class="sheet-h"><b>القرّاء</b><button class="iconbtn" data-act="sheet-close" aria-label="قفل">✕</button></div>
    <div class="rec-list">${rows}</div>`);
}
async function auSurahDoneSet(recId){
  const rec=auReciter(recId); const set=new Set(); const cnt={};
  try{
    const list=await auList();
    list.forEach(x=>{ const k=String(x.key).split(':'); if(k[0]!==rec.id) return; const n=+k[1]; if(n) cnt[n]=(cnt[n]||0)+1; });
  }catch(e){}
  Object.keys(cnt).forEach(k=>{ const n=+k; const need=rec.mode==='ayah'?surahAyat(n):1; if(cnt[n]>=need) set.add(n); });
  return set;
}
async function openSurahList(recId){
  AU.reciter=recId; try{ localStorage.setItem('hifzy.reciter',recId); }catch(e){}
  const rec=auReciter(recId);
  await loadMeta().catch(()=>{});
  const done=await auSurahDoneSet(recId);
  const rows=[];
  for(let s=1;s<=114;s++){
    const dn=done.has(s);
    rows.push(`<div class="srow2">
      <button class="sname" data-act="play-surah" data-s="${s}">${esc(surahName(s))}<span class="muted"> · ${ar(s)}</span></button>
      ${dn?'<span class="ok-dl">✓ محمّلة</span>':`<button class="dlbtn" data-act="dl-surah" data-s="${s}" aria-label="تحميل">⤓</button>`}
    </div>`);
  }
  sheet(`<div class="sheet-h"><b>${esc(rec.name)}</b><button class="iconbtn" data-act="sheet-close" aria-label="قفل">✕</button></div>
    <div class="muted" style="font-size:11.5px;margin:-2px 0 8px">دوس على اسم السورة تسمعها، و⤓ تحمّلها للاستماع بدون نت.</div>
    <div class="surah-list">${rows.join('')}</div>`);
}
/* ---------- نطاق الاستماع: سور / صفحات / آيات / أرباع / أجزاء ---------- */
const SCOPES=[['s','سور','١١٤ سورة'],['p','صفحات','٦٠٤ صفحة'],['a','آيات','من آية لآية'],['q','أرباع','٢٤٠ ربع'],['j','أجزاء','٣٠ جزء']];
function openScope(recId){
  AU.reciter=recId; try{ localStorage.setItem('hifzy.reciter',recId); }catch(e){}
  const rec=auReciter(recId);
  const rows=SCOPES.map(([k,t,sub])=>`<button class="menu-item" data-act="pick-scope" data-sc="${k}">
      <span>${t}</span><span class="muted">${sub}</span></button>`).join('');
  sheet(`<div class="sheet-h"><b>${esc(rec.name)}</b><button class="iconbtn" data-act="sheet-close" aria-label="قفل">✕</button></div>
    <div class="muted" style="font-size:11.5px;margin:-2px 0 8px">تسمع إزاي؟ اختار النطاق.</div>
    <div class="rec-list">${rows}</div>`);
}
function totalAyat(){ let t=0; for(let s=1;s<=114;s++) t+=surahAyat(s); return t; }
function sa2g(s,a){ let t=0; for(let i=1;i<s;i++) t+=surahAyat(i); return t+a; }
function g2sa(g){ let t=0; for(let s=1;s<=114;s++){ const n=surahAyat(s); if(g<=t+n) return {s:s,a:g-t}; t+=n; } return {s:114,a:surahAyat(114)}; }
function unitAyahs(kind,id){
  const out=[];
  if(kind==='s'){ const n=surahAyat(id); for(let a=1;a<=n;a++) out.push([id,a]); return out; }
  if(kind==='p'){ for(let s=1;s<=114;s++){ const arr=ST.pages&&ST.pages[String(s)]; if(!arr) continue;
      for(let a=1;a<=arr.length;a++) if(arr[a-1]===id) out.push([s,a]); } return out; }
  const f=(kind==='j')?2:4;
  if(!ST.juz) return out;
  Object.keys(ST.juz).forEach(s=>{ (ST.juz[s]||[]).forEach(run=>{ if(run[f]===id){ for(let a=run[0];a<=run[1];a++) out.push([+s,a]); } }); });
  out.sort((x,y)=>x[0]-y[0]||x[1]-y[1]);
  return out;
}
async function auDoneKeys(recId){
  const set=new Set();
  try{ const list=await auList(); list.forEach(x=>{ const k=String(x.key).split(':'); if(k[0]===recId&&k[1]&&k[2]) set.add(k[1]+':'+k[2]); }); }catch(e){}
  return set;
}
function unitDone(set,ays){ return ays.length>0 && ays.every(([s,a])=>set.has(s+':'+a)); }
function itemsForAyahs(recId,ays){
  const byS={}; ays.forEach(([s,a])=>{ (byS[s]=byS[s]||[]).push(a); });
  let items=[];
  Object.keys(byS).forEach(s=>{ const arr=byS[s].sort((x,y)=>x-y); items=items.concat(auItemsFor(recId,+s,arr[0],arr[arr.length-1])); });
  return items;
}
function unitLabel(kind,id,ays){
  if(kind==='s') return esc(surahName(id));
  if(kind==='p'){ const f=ays[0], l=ays[ays.length-1]; return 'صفحة '+ar(id)+(f?' <span class="muted">· '+esc(surahName(f[0]))+' '+ar(f[1])+'–'+ar(l[1])+'</span>':''); }
  if(kind==='q') return 'الربع '+ar(id);
  return 'الجزء '+ar(id);
}
async function openUnitList(recId,kind){
  AU.reciter=recId;
  const rec=auReciter(recId);
  await Promise.all([loadMeta().catch(()=>{}),loadPages().catch(()=>{}),loadJuz().catch(()=>{})]);
  const done=await auDoneKeys(recId);
  const ids=kind==='s'?Array.from({length:114},(_,i)=>i+1):(kind==='p'?Array.from({length:604},(_,i)=>i+1):(kind==='q'?Array.from({length:240},(_,i)=>i+1):Array.from({length:30},(_,i)=>i+1)));
  const rows=ids.map(id=>{
    const ays=unitAyahs(kind,id);
    const dn=unitDone(done,ays);
    return `<div class="srow2">
      <button class="sname" data-act="play-unit" data-sc="${kind}" data-u="${id}">${unitLabel(kind,id,ays)}</button>
      ${dn?'<span class="ok-dl">✓ محمّلة</span>':`<button class="dlbtn" data-act="dl-unit" data-sc="${kind}" data-u="${id}" aria-label="تحميل">⤓</button>`}
    </div>`;
  }).join('');
  const titles={s:'السور',p:'الصفحات',q:'الأرباع',j:'الأجزاء'};
  sheet(`<div class="sheet-h"><b>${esc(rec.name)} · ${titles[kind]||''}</b><button class="iconbtn" data-act="sheet-close" aria-label="قفل">✕</button></div>
    <div class="muted" style="font-size:11.5px;margin:-2px 0 8px">دوس على الاسم تسمعه، و⤓ تحمّله للاستماع بدون نت.</div>
    <div class="surah-list">${rows}</div>`);
}
function rangeVals(){
  const tot=totalAyat();
  const f=document.getElementById('ar-from'), t=document.getElementById('ar-to');
  let a=Math.max(1,Math.min(tot,parseInt((f&&f.value)||'1',10)||1));
  let b=Math.max(1,Math.min(tot,parseInt((t&&t.value)||'1',10)||1));
  if(a>b){ const x=a; a=b; b=x; }
  return {from:a,to:b,tot:tot};
}
function rangeHint(){
  const h=document.getElementById('ar-hint'); if(!h) return;
  const v=rangeVals(), A=g2sa(v.from), B=g2sa(v.to);
  h.textContent='من '+surahName(A.s)+' '+ar(A.a)+' إلى '+surahName(B.s)+' '+ar(B.a)+' · '+ar(v.to-v.from+1)+' آية · ترقيم المصحف '+ar(v.from)+'–'+ar(v.to);
}
function openAyahRange(recId){
  const rec=auReciter(recId);
  const tot=totalAyat();
  const cur=(ST.read&&ST.read.surah)||1;
  const curA=(state.settings&&state.settings.startAyah)||1;
  const g0=sa2g(cur,curA);
  sheet(`<div class="sheet-h"><b>${esc(rec.name)} · آيات</b><button class="iconbtn" data-act="sheet-close" aria-label="قفل">✕</button></div>
    <div class="muted" style="font-size:11.5px;margin:-2px 0 8px">من آية رقم كام لآية رقم كام (ترقيم المصحف من ١ لـ ${ar(tot)}).</div>
    <div class="grid2">
      <label class="fld"><span>من آية</span><input id="ar-from" type="number" min="1" max="${tot}" value="${g0}"></label>
      <label class="fld"><span>لآية</span><input id="ar-to" type="number" min="1" max="${tot}" value="${Math.min(tot,g0+9)}"></label>
    </div>
    <div class="muted" id="ar-hint" style="font-size:11.5px;margin:6px 0 10px"></div>
    <div class="grid2">
      <button class="btn lite sm" data-act="range-play">▶ تشغيل</button>
      <button class="btn sm" data-act="range-dl">⤓ تحميل</button>
    </div>`);
  setTimeout(rangeHint,20);
}
async function dlUnit(recId,kind,id){
  const ays=unitAyahs(kind,id);
  if(!ays.length){ toast('مفيش آيات'); return; }
  const items=itemsForAyahs(recId,ays);
  toast('جاري تحميل '+ar(items.length)+' ملف…');
  const st=await auDownload(items,(p)=>{ toast('تحميل '+ar(p.done)+' / '+ar(p.total)); });
  toast(st.errors?('خلص مع '+ar(st.errors)+' خطأ'):'خلص التحميل ✓');
  openUnitList(recId,kind);
}
async function dlRange(recId,from,to){
  const a=Math.min(from,to), b=Math.max(from,to);
  const ays=[]; for(let g=a;g<=b;g++){ const x=g2sa(g); ays.push([x.s,x.a]); }
  const items=itemsForAyahs(recId,ays);
  toast('جاري تحميل '+ar(items.length)+' ملف…');
  const st=await auDownload(items,(p)=>{ toast('تحميل '+ar(p.done)+' / '+ar(p.total)); });
  toast(st.errors?('خلص مع '+ar(st.errors)+' خطأ'):'خلص التحميل ✓');
}

async function dlSurah(recId,s){
  const rec=auReciter(recId);
  const items=auItemsFor(recId,s,1,surahAyat(s));
  toast('جاري تحميل '+surahName(s)+'…');
  const st=await auDownload(items,(p)=>{ const el=document.getElementById('dltext'); if(el) el.textContent=ar(p.done)+' / '+ar(p.total); });
  toast(st.errors?('خلص مع '+ar(st.errors)+' خطأ'):'خلص التحميل ✓');
  openSurahList(recId);
}

/* ---------- العلامات ---------- */
function openMarks(){
  const l=markList();
  const rows=l.length?l.map(x=>`<button class="menu-item" data-act="open-ayah" data-s="${x.s}" data-a="${x.a}">
      <span>${esc(surahName(x.s))} · آية ${ar(x.a)}</span><span class="muted">${esc((ST.pages&&ST.pages[String(x.s)]&&('صفحة '+ar(ST.pages[String(x.s)][x.a-1]))))||''}</span></button>`).join('')
    :'<div class="muted" style="padding:14px 4px;text-align:center">مفيش علامات لسه. اضغط مطوّل على أي آية وعلّمها.</div>';
  sheet(`<div class="sheet-h"><b>العلامات</b><button class="iconbtn" data-act="sheet-close" aria-label="قفل">✕</button></div>
    <div class="rec-list">${rows}</div>`);
}

async function openAyahMenu(s,a){
  await loadText(s); await loadPages(); await loadJuz().catch(()=>{});
  const text=((ST.text&&ST.text[s])||[])[a-1]||'';
  const rec=ayRec(s,a);
  const mk=isMarked(s,a);
  const page=(ST.pages&&ST.pages[String(s)])?ST.pages[String(s)][a-1]:null;
  const jh=juzOf(s,a);
  const nw=String(text||'').trim().split(/\s+/).filter(Boolean).length;
  const seg=segAt(s,a);
  const g=await gharibFor(s,a);
  const mut=await mutPairs(s,a);
  sheet(`<div class="sheet-h"><b>${esc(surahName(s))} · آية ${ar(a)}</b>
      <button class="iconbtn" data-act="sheet-close" aria-label="قفل">✕</button></div>
    <div class="ay-info">
      <span>${page?('صفحة '+ar(page)):''}</span>
      <span>${jh?('الجزء '+ar(jh.juz)):''}</span>
      <span>${jh?('الحزب '+ar(jh.hizb)):''}</span>
      <span>${ar(nw)} كلمة</span>
      ${seg?('<span>'+esc(seg.title||('مقطع '+ar(segmentsOf(s).indexOf(seg)+1)))+'</span>'):''}
    </div>
    <div style="font-family:'AmiriQ','Amiri',serif;font-size:19px;line-height:2.1;margin:6px 0 12px">${esc(text)}</div>
    <button class="btn ${mk?'':'lite'} sm" data-act="ay-mark" data-s="${s}" data-a="${a}">${mk?ico('mark')+' إزالة العلامة':ico('mark')+' علّم الآية'}</button>
    <div class="grid2">
      <button class="btn lite sm" data-act="play-ayah" data-a="${a}">▶ تشغيل</button>
      <button class="btn ghost sm" data-act="cu-start" data-s="${s}" data-from="${a}" data-to="${a}">الستار</button>
    </div>
    <div class="sec"><span>تقييم الآية</span><span class="muted">${rec?('تسميعات '+ar(rec.t)+' · صح '+ar(rec.ok)):'لسه مااتسمّعتش'}</span></div>
    <div class="grid2">
      <button class="btn ${rec&&rec.st==='m'?'':'lite'} sm" data-act="ay-status" data-s="${s}" data-a="${a}" data-st="m">متقنة</button>
      <button class="btn ${rec&&rec.st==='r'?'':'lite'} sm" data-act="ay-status" data-s="${s}" data-a="${a}" data-st="r">محتاجة مراجعة</button>
    </div>
    ${g&&g.length?'<div class="sec"><span>معاني الكلمات الصعبة</span></div>'+g.map(p=>`<div class="gh"><b>${esc(p[0]||'')}</b><span>${esc(p[1])}</span></div>`).join(''):''}
    ${mut.length?'<div class="sec"><span>متشابهة مع</span></div>'+mut.map(p=>`<div class="gh"><a href="#/read" data-act="open-ayah" data-s="${String(p[0]).split(':')[0]}" data-a="${String(p[0]).split(':')[1]}">${esc(surahName(+String(p[0]).split(':')[0]))} · آية ${ar(String(p[0]).split(':')[1])}</a><span class="muted">تشابه ${ar(Math.round(p[1]*100))}%</span></div>`).join(''):''}
  `);
}

/* ---------- فتح آية من أي مكان ---------- */
async function openAyah(s,a){
  closeSheet();
  await Promise.all([loadText(s),loadPages()]);
  const pg=(ST.pages&&ST.pages[String(s)])||null;
  ST.read={surah:s,page:pg?pg[a-1]:null,topics:[],from:null,to:null,src:'mushaf'};
  if(ST.route!=='read'){ location.hash='#/read'; }
  render();
  setTimeout(()=>highlightAyah(s,a),120);
}

/* ---------- إضافات شاشة القراءة ---------- */
async function fillReadExtras(){
  const box=document.getElementById('gx'); if(!box) return;
  const s=(ST.read&&ST.read.surah)||1;
  const pg=(ST.pages&&ST.pages[String(s)])||null;
  if(!pg) return;
  const page=(ST.read&&ST.read.page)||pg[0];
  let ayat=[]; for(let a=1;a<=pg.length;a++) if(pg[a-1]===page) ayat.push(a);
  if(ST.read&&ST.read.src==='ward'&&ST.read.from){ ayat=[]; for(let a=ST.read.from;a<=(ST.read.to||ST.read.from);a++) ayat.push(a); }
  const from=ayat[0]||1, to=ayat[ayat.length-1]||from;
  await loadJuz(); await loadGharib(s); await loadMut();
  const g=ST.gh&&ST.gh[s]||{};
  const mut=ST.mut||{};
  const ghRows=[]; const mutRows=[];
  for(const a of ayat){
    const list=g[String(a)];
    if(list&&list.length) ghRows.push(`<div class="gh-ay"><span class="chip">آية ${ar(a)}</span>${list.map(p=>`<div class="gh"><b>${esc(p[0]||'')}</b><span>${esc(p[1])}</span></div>`).join('')}</div>`);
    const mm=mut[s+':'+a];
    if(mm&&mm.length) mutRows.push(`<div class="gh"><a href="#" data-act="mut-for" data-s="${s}" data-a="${a}">${esc(surahName(s))} · آية ${ar(a)}</a><span class="muted">${ar(mm.length)} متشابهة</span></div>`);
  }
  const jh=juzOf(s,from);
  box.innerHTML=`
    <div class="grid3" style="margin-top:10px">
      <div class="stat"><b>${jh?ar(jh.juz):'—'}</b><span>الجزء</span></div>
      <div class="stat"><b>${jh?ar(jh.hizb):'—'}</b><span>الحزب</span></div>
      <div class="stat"><b>${ar(page)}</b><span>الصفحة</span></div>
    </div>
    <div class="grid2" style="margin-top:10px">
      <button class="btn lite sm" data-act="cu-start" data-s="${s}" data-from="${from}" data-to="${to}">الستار</button>
      <button class="btn ghost sm" data-act="mut-for" data-s="${s}" data-a="${from}">المتشابهات</button>
    </div>
    ${ghRows.length?'<div class="sec"><span>معاني الكلمات الصعبة</span><span class="muted">الميسر في غريب القرآن</span></div><div class="card">'+ghRows.join('')+'</div>':''}
    ${mutRows.length?'<div class="sec"><span>آيات في الصفحة ليها متشابهات</span></div><div class="card">'+mutRows.join('')+'</div>':''}`;
}

/* ---------- تقليب الصفحة: بالسحب الأفقي ---------- */
/* اتجاه المصحف: السحب لليسار = الصفحة اللي بعدها، والسحب لليمين = اللي قبلها. */
/* صفحات السورة بالترتيب من غير تكرار: data/pages.json فيه صفحة كل آية، مش قايمة صفحات */
function surahPages(s){
  const arr=(ST.pages&&ST.pages[String(s)])||[]; const out=[];
  for(let i=0;i<arr.length;i++){ if(out[out.length-1]!==arr[i]) out.push(arr[i]); }
  return out;
}
function turnPage(dir){
  if(!(ST.read&&ST.pages)) return;
  const _t0=(window.performance&&performance.now)?performance.now():0;
  const s0=ST.read.surah, pages=surahPages(s0);
  if(!pages.length) return;
  const cur=ST.read.page||pages[0];
  const i=Math.max(0,pages.indexOf(cur));
  const j=i+dir;
  const _mark=()=>{ requestAnimationFrame(()=>{ const ms=Math.round(performance.now()-_t0);
      const st=window.__hifzyStats; st.turnMs.push(ms); if(st.turnMs.length>20) st.turnMs.shift();
      try{ console.log('[hifzy] page turn '+ms+' ms'); }catch(e){} }); };
  if(j>=0 && j<pages.length){ ST.read.page=pages[j]; render(); _mark(); return; }
  // آخر/أول صفحة في السورة: نعدّي للسورة اللي بعدها أو اللي قبلها
  const nextS=s0+dir;
  if(nextS<1||nextS>114) return;
  const np=surahPages(nextS);
  if(!np.length) return;
  ST.read={surah:nextS,page:dir>0?np[0]:np[np.length-1],topics:[],src:'mushaf'};
  loadText(nextS).then(()=>render()).catch(()=>{ render(); });
}
let SW=null;
const SW_MIN=54;              // عتبة التقليب بالبكسل
const SW_FAST=30;             // سحبة قصيرة سريعة
function swTarget(){ return document.getElementById('mpage'); }
function swReset(el){
  if(!el) return;
  el.style.transition='transform .2s ease, opacity .2s ease';
  el.style.transform='translateX(0)';
  el.style.opacity='1';
  setTimeout(()=>{ if(el&&el.style){ el.style.transition=''; el.style.transform=''; el.style.opacity=''; } },230);
}
document.addEventListener('pointerdown',e=>{
  if(ST.route!=='read') return;
  if(!(ST.read&&ST.read.src&&ST.read.src!=='ward')) return;
  if(e.pointerType==='mouse'&&e.buttons!==1) return;
  const sh=document.getElementById('sheet'); if(sh&&!sh.hidden) return;
  const tg=e.target&&e.target.closest?e.target.closest('.fab,.ctrl-panel,.sheet-card,.tabbar,.appbar,.statusbar,.player,.nav'):null;
  if(tg) return;
  SW={x:e.clientX,y:e.clientY,t:Date.now(),axis:null,dx:0,id:e.pointerId};
  /* نمسك المؤشر على الورقة: من غير كده المتصفح بيلغي الإشارة (pointercancel)
     أول ما الحركة تعدّي حد السحب، فالسحبة بتضيع قبل عتبة التقليب. */
  const elCap=swTarget();
  if(elCap&&elCap.setPointerCapture&&e.pointerId!==undefined){ try{ elCap.setPointerCapture(e.pointerId); }catch(_){} }
},true);
document.addEventListener('pointermove',e=>{
  if(!SW||e.pointerId!==SW.id) return;
  const dx=e.clientX-SW.x, dy=e.clientY-SW.y;
  if(!SW.axis){
    if(ST.zoom>1){ if(Math.abs(dx)>6||Math.abs(dy)>6) SW.axis='pan'; }
    else if(Math.abs(dx)>12&&Math.abs(dx)>Math.abs(dy)*1.4) SW.axis='x';
    else if(Math.abs(dy)>12&&Math.abs(dy)>Math.abs(dx)*1.15) SW.axis='y';
  }
  if(SW.axis==='pan'){
    SW.dx=dx; SW.dy=dy;
    const elp=swTarget(); const p=ST.pan||{x:0,y:0};
    if(elp){ elp.style.transition='none'; elp.style.transform='translate('+(p.x+dx)+'px,'+(p.y+dy)+'px) scale('+ST.zoom+')'; }
    if(e.cancelable) e.preventDefault();
    return;
  }
  SW.dx=dx; SW.dy=dy;
  const el=swTarget();
  if(SW.axis!=='x') return;
  if(el){ el.style.transition='none'; el.style.transform='translateX('+dx+'px)'; el.style.opacity=String(Math.max(.5,1-Math.abs(dx)/1100)); }
  if(e.cancelable) e.preventDefault();
},{capture:true,passive:false});
function swEnd(e){
  if(!SW||(e&&e.pointerId!==undefined&&e.pointerId!==SW.id)) return;
  const s=SW; SW=null;
  const el0=swTarget();
  if(s.axis==='pan' && el0){
    const p=ST.pan||{x:0,y:0};
    ST.pan={x:p.x+(s.dx||0), y:p.y+(s.dy||0)};
    el0.style.transition='';
    el0.style.transform='translate('+ST.pan.x+'px,'+ST.pan.y+'px) scale('+ST.zoom+')';
    return;
  }
  if(s.axis!=='x') return;
  const el=swTarget();
  const quick=(Date.now()-s.t)<260;
  /* العتبة نسبة من عرض الشاشة (١١٪ بين ٣٤ و٧٠ بكسل) مش رقم ثابت */
  const SWMIN=Math.max(34,Math.min(70,innerWidth*0.11));
  const SWFAST=Math.max(24,SWMIN*0.6);
  const far=Math.abs(s.dx)>=SWMIN || (quick&&Math.abs(s.dx)>=SWFAST);
  const dir=s.dx<0?1:-1;        // لليسار = التالي
  if(far){
    if(el){
      el.style.transition='transform .17s ease, opacity .17s ease';
      el.style.transform='translateX('+(dir>0?-1:1)*Math.min(innerWidth*0.85,420)+'px)';
      el.style.opacity='0';
    }
    setTimeout(()=>{ turnPage(dir); },110);
  } else swReset(el);
}
document.addEventListener('pointerup',swEnd,true);
document.addEventListener('pointercancel',swEnd,true);

/* ---------- شيت المشغّل: زي المرجع ---------- */
function psRange(){
  if(!AU.psRange){
    const it=AU.list[AU.idx]||{};
    const s0=it.surah||(ST.read&&ST.read.surah)||1;
    AU.psRange={s0:s0,a0:it.ayah||1,s1:s0,a1:it.ayah||surahAyat(s0)};
  }
  return AU.psRange;
}
function fmtTime(t){ if(!t||!isFinite(t)) return '٠٠:٠٠';
  const m=Math.floor(t/60), s=Math.floor(t%60);
  return ar(String(m).padStart(2,'0'))+':'+ar(String(s).padStart(2,'0')); }
function psSurahOpts(sel){
  return ST.meta.surahs.map(x=>`<option value="${x.n}" ${x.n===sel?'selected':''}>${esc(x.name)}</option>`).join('');
}
function psTime(v){ return ar(String(v).padStart(2,'0')); }
function openPlayerSheet(){
  const rec=auReciter(); const r=psRange();
  const it=AU.list[AU.idx]||{};
  if(AU.gap>10) AU.gap=Math.round(AU.gap/1000);
  const rate=AU.rate||1, per=AU.perAyah||1, loops=AU.loops||1, gap=AU.gap||0;
  const head=it.surah?('سورة '+surahName(it.surah)+' آية '+ar(it.ayah||1)):('سورة '+surahName(r.s0)+' آية '+ar(r.a0));
  sheet(`<div class="ps-head"><button class="ps-share" data-act="ps-share" aria-label="مشاركة">⤴</button><span class="ps-eq">▮▮▮</span><b>${head}</b></div>
  <div class="ps-rec"><span class="ps-ic">🎙</span><select data-act="ps-reciter">${AU.reciters.map(x=>`<option value="${x.id}" ${x.id===rec.id?'selected':''}>${esc(x.name)}</option>`).join('')}</select></div>
  <div class="ps-lab">المقطع</div>
  <div class="ps-row"><span>من:</span><select data-act="ps-fs">${psSurahOpts(r.s0)}</select><select data-act="ps-fa">${Array.from({length:surahAyat(r.s0)},(_,i)=>`<option value="${i+1}" ${i+1===r.a0?'selected':''}>${ar(i+1)}</option>`).join('')}</select></div>
  <div class="ps-row"><span>إلى:</span><select data-act="ps-ts">${psSurahOpts(r.s1)}</select><select data-act="ps-ta">${Array.from({length:surahAyat(r.s1)},(_,i)=>`<option value="${i+1}" ${i+1===r.a1?'selected':''}>${ar(i+1)}</option>`).join('')}</select></div>
  <div class="ps-lab">التكرار والسرعة</div>
  <div class="ps-grid4">
    <button class="ps-cell" data-act="ps-per"><span class="ps-v">${ar(per)}</span><span class="ps-k">تكرار الآية</span></button>
    <button class="ps-cell" data-act="ps-loops"><span class="ps-v">${ar(loops)}</span><span class="ps-k">تكرار المقطع</span></button>
    <button class="ps-cell" data-act="ps-gap"><span class="ps-v">${gap?ar(gap)+'ث':'بدون'}</span><span class="ps-k">فاصل المقطع</span></button>
    <button class="ps-cell" data-act="ps-rate"><span class="ps-v">${ar(String(rate).replace('.','٫'))}</span><span class="ps-k">السرعة</span></button>
  </div>
  <div class="ps-prog"><span id="ps-cur">٠٠:٠٠</span><input type="range" id="ps-seek" min="0" max="1000" value="0" data-act="ps-seek"><span id="ps-dur">٠٠:٠٠</span></div>
  <div class="ps-transport">
    <button class="ps-t" data-act="ps-stop" aria-label="إيقاف">■</button>
    <button class="ps-t" data-act="ps-prev" aria-label="السابق">⏮</button>
    <button class="ps-play" data-act="ps-toggle" aria-label="تشغيل">${auIsPlaying()?'❚❚':'▶'}</button>
    <button class="ps-t" data-act="ps-next" aria-label="التالي">⏭</button>
  </div>`);
  AU.onTime=psTimeTick;
  psTimeTick(auAudio());
}
function psTimeTick(a){
  const cur=document.getElementById('ps-cur'), dur=document.getElementById('ps-dur'), sk=document.getElementById('ps-seek');
  if(!cur||!a) return;
  cur.textContent=fmtTime(a.currentTime||0);
  dur.textContent=fmtTime(a.duration||0);
  if(sk && a.duration && document.activeElement!==sk){ sk.value=String(Math.round((a.currentTime/a.duration)*1000)); }
}
function psApplyRange(){
  const r=psRange();
  const rec=auReciter();
  const items=auItemsFor(rec.id, r.s0, r.a0, r.a1);
  AU.list=items; AU.idx=0; AU._played=0; AU._loops=0;
  if(items.length) auPlayIdx(0);
}

/* ---------- الضغط المطوّل على الآية ---------- */
let LPT=null, LPFired=false, LPStart=null;
document.addEventListener('pointerdown',e=>{
  const el=(e.target&&e.target.closest)?e.target.closest('.w,.med2,.med,.ay,[data-lp]'):null; if(!el) return;
  const s=+(el.dataset.s|| (ST.read&&ST.read.surah)||1), a=+(el.dataset.a||0);
  if(!a) return;
  LPFired=false; LPStart={x:e.clientX,y:e.clientY};
  clearTimeout(LPT);
  LPT=setTimeout(()=>{ LPFired=true; try{ if(navigator.vibrate) navigator.vibrate(18); }catch(_){}
    openAyahMenu(s,a); },480);
},true);
document.addEventListener('pointermove',e=>{
  if(!LPStart) return;
  if(Math.abs(e.clientX-LPStart.x)>10||Math.abs(e.clientY-LPStart.y)>10){ clearTimeout(LPT); LPStart=null; }
},true);
/* دوسة واحدة على الصفحة: تظهر/تختفي الأدوات — والقرآن بس هو اللي على الشاشة */
let TAPStart=null;
document.addEventListener('pointerdown',e=>{ TAPStart={x:e.clientX,y:e.clientY,t:Date.now()}; },true);
['pointerup','pointercancel'].forEach(ev=>document.addEventListener(ev,(e)=>{
  clearTimeout(LPT); LPStart=null;
  if(!TAPStart) return;
  const moved=Math.abs(e.clientX-TAPStart.x)>10||Math.abs(e.clientY-TAPStart.y)>10;
  const quick=(Date.now()-TAPStart.t)<420;
  TAPStart=null;
  if(LPFired){ LPFired=false; return; }
  if(moved||!quick) return;
  if(ST.route!=='read') return;
  if(ST.read&&ST.read.src==='ward') return;
  const sh=document.getElementById('sheet'); if(sh&&!sh.hidden) return;
  /* أي دوسة على عنصر تفاعلي متتحولش لتبديل كريمي: التبديل بيعيد رسم الشاشة،
     فالـclick اللي بعدها بيروح على عنصر اتشال من الصفحة والزرار يبقى ميّت. */
  const tg2=e.target&&e.target.closest?e.target.closest('[data-act],button,a,select,input,label,.fab,.ctrl-panel,.sheet-card,.tabbar,.appbar,.statusbar,.zoompill,.player-bar,.pnav'):null;
  if(tg2) return;
  ST.chrome=!ST.chrome;
  document.body.classList.toggle('nochrome', !ST.chrome);
  render();
},true));

/* ---------- معالجات الأحداث ---------- */
document.addEventListener('click',async (e)=>{
  const el=e.target.closest('[data-act]'); if(!el) return;
  const act=el.dataset.act;
  if(act==='sheet-close'){ closeSheet(); return; }
  if(act==='ayah-menu'){ const a=+el.dataset.a; openAyahMenu(+(el.dataset.s||(ST.read&&ST.read.surah)||1),a); return; }
  if(act==='open-player'){ openPlayerSheet(); return; }
  if(act==='ps-share'){
    const r=psRange(); const it2=AU.list[AU.idx]||{};
    const txt='سورة '+surahName(it2.surah||r.s0)+' — من '+surahName(r.s0)+' '+ar(r.a0)+' إلى '+surahName(r.s1)+' '+ar(r.a1)+' · حفظي';
    try{
      if(navigator.share) navigator.share({text:txt});
      else if(navigator.clipboard) navigator.clipboard.writeText(txt).then(()=>toast('اتنسخ النطاق'));
      else toast('المشاركة مش متاحة هنا');
    }catch(e){ toast('المشاركة مش متاحة هنا'); }
    return;
  }
  if(act==='ps-toggle'){ auToggle(); setTimeout(()=>{ const b=document.querySelector('[data-act="ps-toggle"]'); if(b) b.textContent=auIsPlaying()?'❚❚':'▶'; },80); return; }
  if(act==='ps-next'){ auNext(); return; }
  if(act==='ps-prev'){ auPrev(); return; }
  if(act==='ps-stop'){ auStop(); closeSheet(); return; }
  if(act==='ps-per'){ AU.perAyah=((AU.perAyah||1)%5)+1; openPlayerSheet(); return; }
  if(act==='ps-loops'){ AU.loops=((AU.loops||1)%5)+1; openPlayerSheet(); return; }
  if(act==='ps-gap'){ const g=[0,1,2,3,5]; const i=g.indexOf(AU.gap||0); AU.gap=g[(i+1)%g.length]; openPlayerSheet(); return; }
  if(act==='ps-rate'){ const rs=[1,1.25,1.5,0.75,2]; const i=rs.indexOf(AU.rate||1); AU.rate=rs[(i+1)%rs.length]; auRate(AU.rate); openPlayerSheet(); return; }
  if(act==='ps-reciter'){ AU.reciter=el.value; try{ localStorage.setItem('hifzy.reciter',el.value); }catch(e){} openPlayerSheet(); return; }
  if(act==='ps-fs'){ const r=psRange(); r.s0=+el.value; r.a0=1; if(r.s1<r.s0){ r.s1=r.s0; r.a1=surahAyat(r.s0); } openPlayerSheet(); return; }
  if(act==='ps-fa'){ psRange().a0=+el.value; openPlayerSheet(); return; }
  if(act==='ps-ts'){ const r=psRange(); r.s1=+el.value; r.a1=surahAyat(r.s1); openPlayerSheet(); return; }
  if(act==='ps-ta'){ psRange().a1=+el.value; openPlayerSheet(); return; }
  if(act==='zoom-in'||act==='zoom-out'){
    const step=0.25;
    ST.zoom=Math.max(1, Math.min(2.5, (ST.zoom||1)+(act==='zoom-in'?step:-step)));
    const box=document.getElementById('mpage');
    if(box){
      if(ST.zoom<=1){ ST.pan={x:0,y:0}; box.style.transform=''; }
      else { const p=ST.pan||{x:0,y:0}; box.style.transform='translate('+p.x+'px,'+p.y+'px) scale('+ST.zoom+')'; }
      box.style.transformOrigin='50% 50%'; box.style.cursor=ST.zoom>1?'grab':'auto';
    }
    const z=document.getElementById('zv'); if(z) z.textContent=ar(Math.round(ST.zoom*100))+'٪';
    document.body.classList.toggle('zoomed', ST.zoom>1);
    return;
  }
  if(act==='toggle-full'){
    try{
      if(document.fullscreenElement) document.exitFullscreen();
      else if(document.documentElement.requestFullscreen) document.documentElement.requestFullscreen();
    }catch(e){}
    return;
  }
  if(act==='open-menu'){ openMainMenu(); return; }
  if(act==='open-audio'){ openReciters(); return; }
  if(act==='pick-reciter'){ openScope(el.dataset.id); return; }
  if(act==='pick-scope'){ const sc=el.dataset.sc; if(sc==='a') openAyahRange(AU.reciter); else openUnitList(AU.reciter,sc); return; }
  if(act==='dl-unit'){ dlUnit(AU.reciter, el.dataset.sc, +el.dataset.u); return; }
  if(act==='play-unit'){ const sc=el.dataset.sc, u=+el.dataset.u;
    const items=itemsForAyahs(AU.reciter,unitAyahs(sc,u)); closeSheet(); auPlayList(items,0); setTimeout(refreshPlayer,80); return; }
  if(act==='range-play'){ const v=rangeVals(); const ays=[]; for(let g=v.from;g<=v.to;g++){ const x=g2sa(g); ays.push([x.s,x.a]); }
    closeSheet(); auPlayList(itemsForAyahs(AU.reciter,ays),0); setTimeout(refreshPlayer,80); return; }
  if(act==='range-dl'){ const v=rangeVals(); dlRange(AU.reciter,v.from,v.to); return; }
  if(act==='dl-surah'){ dlSurah(AU.reciter, +el.dataset.s); return; }
  if(act==='play-surah'){ const s0=+el.dataset.s; const items=auItemsFor(AU.reciter,s0,1,surahAyat(s0)); closeSheet(); auPlayList(items,0); setTimeout(refreshPlayer,80); return; }
  if(act==='open-marks'){ openMarks(); return; }
  if(act==='adhkar-tap'){
    const i=+el.dataset.i, part=(ST.rsub==='evening'?'evening':'morning');
    const list=(ST.adhkar&&ST.adhkar[part])||[]; const d=list[i]; if(!d) return;
    const p=adhkarProg(); p[i]=(p[i]||0)+1;
    const done=p[i]>=d.c;
    save(); render();
    if(done) toast('تم ✓');
    return;
  }
  if(act==='ay-mark'){ const s0=+el.dataset.s, a0=+el.dataset.a; toggleMark(s0,a0); render();
    toast(isMarked(s0,a0)?'اتعلّمت الآية 🔖':'اتشالت العلامة'); openAyahMenu(s0,a0); return; }
  if(act==='ay-status'){
    const s=+el.dataset.s, a=+el.dataset.a, st=el.dataset.st;
    const cur=ayRec(s,a);
    aySet(s,a, cur&&cur.st===st?'':st);
    toast(cur&&cur.st===st?'اتشالت الحالة':'اتحفظت: '+(st==='m'?'متقنة':'محتاجة مراجعة'));
    openAyahMenu(s,a); return;
  }
  if(act==='open-ayah'){ e.preventDefault(); await openAyah(+el.dataset.s,+el.dataset.a); return; }
  if(act==='cu-start'){ cuStart(+el.dataset.s, +el.dataset.from, +el.dataset.to); return; }
  if(act==='cu-tap'){
    const c=ST.cu; if(!c) return;
    const k=+el.dataset.k;
    while(c.idx<=k){ if(c.idx<k) c.bad[c.idx]=true; c.idx++; }
    if(c.idx>=ayWords((ST.text[c.surah]||[])[c.ayah-1]).length) cuFinishAyah();
    render(); return;
  }
  if(act==='cu-help'){
    const c=ST.cu; if(!c) return;
    c.bad[c.idx]=true; c.idx++;
    if(c.idx>=ayWords((ST.text[c.surah]||[])[c.ayah-1]).length) cuFinishAyah();
    render(); return;
  }
  if(act==='cu-next'){ cuNext(); return; }
  if(act==='cp-start'){
    const s=+el.dataset.s;
    const f=Math.max(1,+($('#cp-from')||{}).value||1);
    const t=Math.min(surahAyat(s),+($('#cp-to')||{}).value||f);
    const per=+($('#cp-per')||{}).value||3, loops=+($('#cp-loops')||{}).value||1;
    if(t<f){ toast('النهاية قبل البداية'); return; }
    state.play=Object.assign(playCfg(),{from:f,to:t,perAyah:per,loops:loops}); save();
    startContinuous(s,f,t,per,loops); return;
  }
  if(act==='search-go'){
    const q=($('#qbox')||{}).value||''; ST.query=q; ST.searching=true; ST.results=null; ST.searched=false; render();
    const res=await runSearch(q);
    ST.searching=false; ST.searched=true; ST.results=res; render(); return;
  }
  if(act==='resume'){
    const p=state.lastPos;
    if(!p){ toast('لسه مابدأتش'); return; }
    await openAyah(p.surah,p.ayah); return;
  }
  if(act==='mut-for'){
    const s=+el.dataset.s; ST.mutSurah=s; ST.mutBox=null;
    if(location.hash!=='#/mutashabih') location.hash='#/mutashabih'; else render();
    setTimeout(()=>fillMutashabih(s),30); return;
  }
});

/* ---------- بعد كل رسم ---------- */
const _renderBase=render;
render=function(){
  _renderBase();
  if(ST.route==='read') setTimeout(fillReadExtras,40);
  if(ST.route==='read'){
    setTimeout(fitPage,30);
    refitPage();
  }
  if(ST.route==='curtain'&&ST.cu&&!ST.text) loadText(ST.cu.surah).then(render).catch(()=>{});
  if(ST.route==='mutashabih'&&!ST.mutBox) setTimeout(()=>fillMutashabih(ST.mutSurah||(ST.read&&ST.read.surah)||state.settings.startSurah),40);
};

