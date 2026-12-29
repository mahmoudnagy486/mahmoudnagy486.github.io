/* خطة الحفظ — تطبيق ثابت بلا بناء */
'use strict';

// Western digits everywhere in the interface: Arabic-Indic ٥ reads as a dot at small sizes
const ar=n=>String(n);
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
    progress:{}, history:[], customTitles:{}};
}
function loadState(){
  try{const raw=localStorage.getItem(KEY); if(!raw) return freshState();
    const s=JSON.parse(raw); if(!s||!s.settings) return freshState();
    s.progress=s.progress||{}; s.history=s.history||[]; s.customTitles=s.customTitles||{};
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
   body:'وقت آخر آيتين من البقرة — آمَنَ الرَّسُولُ…'}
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
function planSegments(){
  const mode=khatmaMode();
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
  try{ const r=await fetch('data/layout/'+String(page).padStart(3,'0')+'.json');
    ST.lay[page]=r.ok?await r.json():null; }catch(e){ ST.lay[page]=null; }
  return ST.lay[page];
}
const AR_DIGITS={'٠':'0','١':'1','٢':'2','٣':'3','٤':'4','٥':'5','٦':'6','٧':'7','٨':'8','٩':'9'};
function westNum(t){ return String(t).replace(/[٠-٩]/g,d=>AR_DIGITS[d]||d); }
function fitPage(){
  const box=document.getElementById('mpage'); if(!box) return;
  /* الصفحة تاخد كل المساحة الفاضية تحت الهيدر وفوق شريط التنقل */
  const top=box.getBoundingClientRect().top+window.scrollY;
  const h=Math.max(360, window.innerHeight - top - 78);
  box.style.height=h+'px';
  const lines=[...box.querySelectorAll('.mline')];
  if(!lines.length) return;
  const inner=box.clientHeight-24; /* هامش داخلي */
  let fs=Math.max(13,Math.min(40, inner/lines.length/1.95));
  box.style.setProperty('--fs', fs.toFixed(1)+'px');
  for(let i=0;i<26;i++){
    const bad=lines.some(l=>l.scrollHeight>l.clientHeight+1) || box.scrollWidth>box.clientWidth+2;
    if(!bad) break;
    fs-=0.8;
    if(fs<10) break;
    box.style.setProperty('--fs', fs.toFixed(1)+'px');
  }
}
const TOPIC_COLORS=['#0E4A35','#A2472C','#3B5BA5','#7A3E8F','#8A6B1F','#1F6F6B','#8A5A00','#4A6B2A'];
function hexA(hex,a){
  const h=hex.replace('#','');
  const r=parseInt(h.slice(0,2),16), g=parseInt(h.slice(2,4),16), b=parseInt(h.slice(4,6),16);
  return 'rgba('+r+','+g+','+b+','+a+')';
}
function colorsOn(){ return !!state.settings.colors; }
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
      if(!lay){
        loadLayout(page).then(()=>{ if(ST.route==='read'&&ST.read&&ST.read.page===page) render(); }).catch(()=>{});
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
        const lineHtml=(line)=>{
          const out=[]; let run=null, runCol=null;
          const flush=()=>{ if(run){ out.push(`<span class="hl"${runCol?` style="background:${hexA(runCol,0.17)}"`:''}>${run}</span>`); run=null; runCol=null; } };
          line.forEach(([kind,text,su,ay])=>{
            if(kind==='e'){ flush(); out.push(`<span class="med" data-act="ayah-menu" data-s="${su}" data-a="${ay}">${westNum(text)}</span>`); return; }
            const col=colorFor(su,ay);
            const lb=labelAt(su,ay);
            if(lb){ flush(); out.push(lb); }
            if(run!==null && col!==runCol) flush();
            const w=`<span class="w" data-act="ayah-menu" data-s="${su}" data-a="${ay}">${esc(text)}</span>`;
            run=(run===null)?w:(run+' '+w); runCol=col;
          });
          flush();
          return `<div class="mline"><span class="ltext">${out.join(' ')}</span></div>`;
        };
        body=`<div class="rowbtns" style="display:flex;gap:8px;justify-content:flex-end;margin:2px 0 8px">
            <button class="chip ${useColors?'on':''}" data-act="toggle-colors">${useColors?'المواضيع ملوّنة':'ألوان المواضيع'}</button>
          </div>
          <div class="mpage" id="mpage">
            ${lay.filter(l=>l&&l.length).map(l=>lineHtml(l)).join('')}
            <div class="mpage-n">${westNum(String(page))}</div>
          </div>
          <div class="grid3" style="margin-top:8px">
            <button class="btn ghost sm" data-act="page-prev" ${page<=1?'disabled':''}>السابق</button>
            <button class="btn lite sm" data-act="go" data-to="#/index">الفهرس</button>
            <button class="btn ghost sm" data-act="page-next" ${page>=604?'disabled':''}>التالي</button>
          </div>`;
      }
      /* صفحة القراءة: قرآن فقط. المتشابهات والمعاني والتقييم بتظهر لما تدوس على الآية */
    }
  }else{
    Promise.all([loadText(s),loadPages()]).then(()=>{ if(ST.route==='read'&&(!ST.read||ST.read.surah===s)) render(); }).catch(()=>toast('تعذّر تحميل النص'));
  }
  const pageNo=(ST.read&&ST.read.page)||1;
  const back=ward?'<button class="iconbtn" data-act="go" data-to="#/today" aria-label="رجوع"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M9 6l6 6-6 6"/></svg></button>':gear();
  return statusBar()+`<div class="appbar"><div><div class="ttl">${esc(surahName(s))}</div>
    <div class="sub">${sub}</div></div>${back}</div>
    <div class="content"><select data-act="read-surah">${opts}</select>
    ${audioPanel(s)}
    ${body}${playerBar()}</div>`+nav('read');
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
        <button class="btn" style="margin-top:10px" data-act="topics-open" ${topics.length?'':'disabled'}>اقرأ المواضيع المختارة متواصلة</button>
      </div>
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
    case 'progress': html=viewProgress(); break;
    case 'test': html=viewTest(); break;
    default: html=viewToday();
  }
  app.innerHTML=html;
  if(ST.route==='audio'||ST.route==='read') audioTotals();
  if(ST.route==='read'&&ST.read&&ST.read.from){const t=document.getElementById('rd-active'); if(t){t.scrollIntoView({block:'start'}); return;} }
  window.scrollTo(0,0);
}
function route(){
  const h=(location.hash||'#/today').replace(/^#\/?/,'');
  ST.route=(h.split('/')[0]||'today');
  if(ST.route!=='map') ST.openSeg=null;
  render();
}

/* ---------- actions ---------- */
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
  if(act==='page-prev'||act==='page-next'){
    const s0=ST.read.surah, pg=ST.pages[String(s0)];
    const cur=ST.read.page||pg[0];
    const i=pg.indexOf(cur)+(act==='page-next'?1:-1);
    if(i>=0 && i<pg.length){ ST.read.page=pg[i]; render(); return; }
    // عبر السور: ننتقل لأول/آخر صفحة في السورة اللي بعدها
    const nextS=act==='page-next'?s0+1:s0-1;
    if(nextS<1||nextS>114) return;
    const np=ST.pages[String(nextS)];
    ST.read={surah:nextS,page:act==='page-next'?np[0]:np[np.length-1],topics:[]};
    loadText(nextS).then(()=>render()).catch(()=>toast('تعذّر تحميل النص'));
    return;
  }
  if(act==='topics-open'){
    const s=(ST.read&&ST.read.surah)||state.settings.startSurah;
    const t=((ST.read&&ST.read.topics)||[]).slice().sort((a,b)=>a-b);
    if(!t.length){ toast('اختار موضوع الأول'); return; }
    const segs=unitsForSurah(s); const last=segs.find(x=>x.from===t[t.length-1]);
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
  if(act==='topic-clear'){ if(ST.read) ST.read.topics=[]; render(); return; }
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
  let el=document.getElementById('sheet');
  if(!el){ el=document.createElement('div'); el.id='sheet'; document.body.appendChild(el); }
  el.innerHTML='<div class="sheet-bg" data-act="sheet-close"></div><div class="sheet-card">'+html+'</div>';
  el.hidden=false;
}
function closeSheet(){ const el=document.getElementById('sheet'); if(el){ el.hidden=true; el.innerHTML=''; } }
async function openAyahMenu(s,a){
  await loadText(s);
  const text=((ST.text&&ST.text[s])||[])[a-1]||'';
  const rec=ayRec(s,a);
  const g=await gharibFor(s,a);
  const mut=await mutPairs(s,a);
  sheet(`<div class="sheet-h"><b>${esc(surahName(s))} · آية ${ar(a)}</b>
      <button class="iconbtn" data-act="sheet-close" aria-label="قفل">✕</button></div>
    <div style="font-family:var(--quran);font-size:19px;line-height:2.1;margin:6px 0 12px">${esc(text)}</div>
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

/* ---------- معالجات الأحداث ---------- */
document.addEventListener('click',async (e)=>{
  const el=e.target.closest('[data-act]'); if(!el) return;
  const act=el.dataset.act;
  if(act==='sheet-close'){ closeSheet(); return; }
  if(act==='ayah-menu'){ const a=+el.dataset.a; openAyahMenu((ST.read&&ST.read.surah)||1,a); return; }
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
  if(ST.route==='read') setTimeout(fitPage,30);
  if(ST.route==='curtain'&&ST.cu&&!ST.text) loadText(ST.cu.surah).then(render).catch(()=>{});
  if(ST.route==='mutashabih'&&!ST.mutBox) setTimeout(()=>fillMutashabih(ST.mutSurah||(ST.read&&ST.read.surah)||state.settings.startSurah),40);
};

