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
    progress:{}, history:[], customTitles:{}};
}
function loadState(){
  try{const raw=localStorage.getItem(KEY); if(!raw) return freshState();
    const s=JSON.parse(raw); if(!s||!s.settings) return freshState();
    s.progress=s.progress||{}; s.history=s.history||[]; s.customTitles=s.customTitles||{};
    s.day=s.day||{date:today(),count:null};
    return s;
  }catch(e){return freshState();}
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

function planSegments(){
  const st=state.settings, out=[];
  for(let s=st.startSurah;s<=st.endSurah;s++){
    for(const seg of segmentsOf(s)){
      let from=seg.from, to=seg.to;
      if(s===st.startSurah) from=Math.max(from,st.startAyah);
      if(s===st.endSurah) to=Math.min(to,st.endAyah);
      if(to>=from) out.push(Object.assign({},seg,{from,to}));
    }
  }
  return out;
}
function planLabel(){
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
  return Object.keys(state.progress).map(k=>state.progress[k])
    .filter(p=>p.stage>0 && p.due && p.due<=t)
    .sort((a,b)=>a.due<b.due?-1:1)
    .map(p=>{
      const segs=segmentsOf(p.surah);
      const seg=segs.find(x=>x.from===p.from)||{surah:p.surah,from:p.from,to:p.to,key:p.surah+':'+p.from,title:p.title||null};
      return Object.assign({},seg,{p});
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
    if(!p) p=state.progress[seg.key]={surah:seg.surah,from:seg.from,to:seg.to,stage:0,due:null,strength:0,tests:0,correct:0,last:null};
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
  const tabs=[['today','اليوم'],['read','المصحف'],['map','الخريطة'],['progress','التقدّم']];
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
      <div class="r">الآيات ${rng(ar(seg.from),ar(seg.to))} · ${ayahCount(seg.to-seg.from+1)}</div></div>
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
    <div class="sec"><span>مراجعة مستحقة</span><span class="chip ${due.length?'y':''}">${ar(due.length)}</span></div>
    <div class="card">${dueHtml}
      ${due.length?`<button class="btn ghost" style="margin-top:10px" data-act="start-review">ابدأ المراجعة</button>`:''}</div>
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
function viewRead(){
  const s=(ST.read&&ST.read.surah)||state.settings.startSurah||1;
  const segs=segmentsOf(s);
  const txt=ST.text&&ST.text[s], pg=ST.pages&&ST.pages[String(s)];
  const opts=ST.meta.surahs.map(x=>`<option value="${x.n}" ${x.n===s?'selected':''}>${esc(x.name)} · ${ar(x.n)}</option>`).join('');
  let body='<div class="card"><div class="empty">جارٍ تحميل السورة…</div></div>', sub=segCount(segs.length);
  if(txt&&pg){
    const nAy=pg.length;
    // النطاق اللي المستخدم اختاره للجلسة دي (من آية إلى آية)
    let from=(ST.read&&ST.read.from)||null, to=(ST.read&&ST.read.to)||null;
    if(!from){
      const fresh=segs.find(x=>!(state.progress[x.key]&&state.progress[x.key].stage));
      from=fresh?fresh.from:1; to=fresh?fresh.to:Math.min(nAy,from+4);
    }
    from=Math.max(1,Math.min(from,nAy)); to=Math.max(from,Math.min(to,nAy));
    ST.read={surah:s,from:from,to:to,page:null};
    const rangeAyahs=[]; for(let a=from;a<=to;a++) rangeAyahs.push(a);
    const pages=[...new Set(rangeAyahs.map(a=>pg[a-1]))];
    const page=(ST.read.page&&pages.indexOf(ST.read.page)>=0)?ST.read.page:pages[0];
    ST.read.page=page;
    const ayahs=rangeAyahs.filter(a=>pg[a-1]===page);
    const seg=segs.find(x=>from>=x.from&&from<=x.to)||null;
    sub=(seg?('المقطع '+ar(segs.indexOf(seg)+1)+' من '+ar(segs.length)+' · '+esc(seg.title||'')):segCount(segs.length));
    const i=pages.indexOf(page);
    body=`<div class="card" style="padding:12px">
        <div class="grid2">
          <div><label>من الآية</label><input type="number" id="rd-from" min="1" max="${nAy}" value="${from}" inputmode="numeric"></div>
          <div><label>إلى الآية</label><input type="number" id="rd-to" min="1" max="${nAy}" value="${to}" inputmode="numeric"></div>
        </div>
        <button class="btn lite sm" style="margin-top:10px" data-act="range-set">اعرض النطاق</button>
      </div>
      <button class="btn" style="margin:10px 0" data-act="read-done">تم الحفظ — اختبرني</button>
      <div class="page">
        <div class="page-h"><span>${esc(surahName(s))}</span><span class="page-j">الآيات ${rng(ar(from),ar(to))}</span></div>
        <div class="mush page-b">${ayahs.map(a=>'<span class="ay">'+esc(txt[a-1])+'<span class="num">'+ar(a)+'</span></span>').join(' ')}</div>
        <div class="page-f">${ar(page)}</div>
      </div>
      <div class="grid2" style="margin-top:8px">
        <button class="btn ghost sm" data-act="page-prev" ${i<=0?'disabled':''}>الصفحة السابقة</button>
        <button class="btn ghost sm" data-act="page-next" ${i>=pages.length-1?'disabled':''}>الصفحة التالية</button>
      </div>`;
  }else{
    Promise.all([loadText(s),loadPages()]).then(()=>{ if(ST.route==='read'&&(!ST.read||ST.read.surah===s)) render(); }).catch(()=>toast('تعذّر تحميل النص'));
  }
  return statusBar()+`<div class="appbar"><div><div class="ttl">${esc(surahName(s))}</div>
    <div class="sub">${sub}</div></div>${gear()}</div>
    <div class="content"><select data-act="read-surah">${opts}</select>
    <div class="sec"><span>اقرأ واحفظ</span><span class="muted">اختَر النطاق ثم «تم الحفظ»</span></div>
    ${body}</div>`+nav('read');
}
function openRead(surah,from,to){
  ST.read={surah:surah,from:from||null,to:to||null,page:null};
  if(ST.route!=='read'){ location.hash='#/read'; return; }
  render();
}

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
  const ayat=plan.reduce((a,s)=>a+(s.to-s.from+1),0);
  return statusBar()+`<div class="appbar"><div><div class="ttl">إعداد الخطة</div><div class="sub">اختر بداية ونهاية ما تريد حفظه</div></div>${gear()}</div>
  <div class="content">
    <div class="card">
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
async function startTestSegs(segs){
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
  if(!segs.length){toast('لا يوجد ما يُختبر الآن');return;}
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
    case 'map': html=viewMap(); break;
    case 'plan': html=viewPlan(); break;
    case 'progress': html=viewProgress(); break;
    case 'test': html=viewTest(); break;
    default: html=viewToday();
  }
  app.innerHTML=html;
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
    const segs=[{surah:r.surah,from:r.from,to:r.to,key:r.surah+':'+r.from,title:null}];
    startTestSegs(segs); return;
  }
  if(act==='page-prev'||act==='page-next'){
    const s0=ST.read.surah, pg=ST.pages[String(s0)];
    const rp=[]; for(let a=ST.read.from;a<=ST.read.to;a++) rp.push(pg[a-1]);
    const pages=[...new Set(rp)];
    const i=pages.indexOf(ST.read.page)+(act==='page-next'?1:-1);
    if(i<0||i>=pages.length) return;
    ST.read.page=pages[i]; render(); return;
  }
  if(act==='range-set'){
    const f=+($('#rd-from')||{}).value||1, t=+($('#rd-to')||{}).value||f;
    if(t<f){ toast('النهاية قبل البداية'); return; }
    ST.read={surah:ST.read.surah,from:f,to:t,page:null}; render(); return;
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
    const blob=new Blob([JSON.stringify(state,null,1)],{type:'application/json'});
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
  if(el.dataset.act==='map-surah'){ ST.mapSurah=+el.value; render(); return; }
  if(el.dataset.act==='read-surah'){ openRead(+el.value,null); return; }
  if(el.id==='importfile'){
    const f=el.files&&el.files[0]; if(!f) return;
    const r=new FileReader();
    r.onload=()=>{
      try{
        const s=JSON.parse(r.result);
        if(!s||!s.settings||!s.settings.startSurah) throw new Error('bad');
        state=s; state.progress=state.progress||{}; state.history=state.history||[]; state.customTitles=state.customTitles||{};
        state.day=state.day||{date:today(),count:null};
        save(); render(); toast('استُورد التقدّم');
      }catch(err){ toast('ملف غير صالح'); }
    };
    r.readAsText(f);
  }
});

/* ---------- boot ---------- */
(async function(){
  try{ await loadMeta(); }catch(e){ $('#app').innerHTML='<div class="boot">تعذّر تحميل البيانات</div>'; return; }
  if(state.day.date!==today()){ state.day={date:today(),count:null}; save(); }
  route();
})();
window.addEventListener('hashchange',route);
