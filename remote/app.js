const IDX = window.IRIDX || {b:[],s:[],k:[]};
const CATS=['tv','stb','ac'];
const D = {sets:[], acs:[]};
IDX.s.forEach(x=>D.sets.push({c:CATS[x[0]], b:IDX.b[x[1]], m:x[2], n:x[3], src:x[4], chi:x[5], pos:x[6], bt:[]}));
const CH_SETS={};
D.sets.forEach((s,i)=>{ (CH_SETS[s.chi]=CH_SETS[s.chi]||[]).push(i); });
const CH_LOAD={};
window.IRCH=function(chi,payload){
  const P=payload.p, N=payload.n;
  payload.s.forEach((st,pos)=>{
    const si=(CH_SETS[chi]||[])[pos]; if(si===undefined) return;
    const set=D.sets[si]; const bt=[];
    st[2].forEach(g=>{
      const kind=g[0], proto=P[g[1]], a=g[2], b=g[3];
      g[4].forEach(x=>{ const nm=N[x[0]]; if(kind==='p') bt.push([nm,'p',proto,a,b,x[1]]); else bt.push([nm,'q',proto,a,b,x[1]]); });
    });
    set.bt=bt;
  });
};
function loadChunk(chi,cb){
  if(CH_LOAD[chi]==='ok'){ if(cb) cb(); return; }
  if(CH_LOAD[chi] && CH_LOAD[chi]!=='err'){ if(cb) CH_LOAD[chi].push(cb); return; }
  if(CH_LOAD[chi]==='err'){ if(cb) cb(); return; }
  CH_LOAD[chi]=cb?[cb]:[];
  const list=CH_LOAD[chi];
  const sc=document.createElement('script');
  sc.src=IDX.k[chi];
  sc.onload=()=>{ CH_LOAD[chi]='ok'; list.forEach(f=>{try{f()}catch(e){}}); if(!window.IRPRE) setTimeout(()=>loadPre(()=>{}), 1500); };
  sc.onerror=()=>{ CH_LOAD[chi]='err'; list.forEach(f=>{try{f()}catch(e){}}); };
  document.head.appendChild(sc);
}
if(window.ACMETA){
  D.acs = window.ACMETA.map(a=>{
    const o={b:a.b,m:(a.m&&a.m.length)?a.m.slice():['موديل بدون اسم'],min:a.min,max:a.max,fan:a.fan,op:a.op,cmd:a.cmd};
    if(o.max>45){ o.min=Math.round((o.min-32)*5/9); o.max=Math.round((o.max-32)*5/9); }
    if(String(o.m[0]).toLowerCase()==='unknown') o.m[0]='موديل بدون اسم';
    return o;
  });
}
const CATNAME = {tv:'شاشات', ac:'تكييفات', stb:'رسيفرات'};
let CURMAP=null, CURAC=null;
const FONTS=[['Amiri','أميرى'],['KufiB','كوفى عريض'],['NaskhB','نسخ عريض'],['SansB','سانس عريض']];
let FONT='Amiri';
try{ const f=localStorage.getItem('rmt_font'); if(f) FONT=f; }catch(e){}
function applyFont(){ document.documentElement.style.setProperty('--font', "'"+FONT+"'"); }
const state = {screen:'home', c:null, b:null, idx:null, ac:null, profile:null, theme:'dark', q:'', sq:'', adding:false};

let SAVED=[];
let SCAN={cat:null, idx:0, timer:null, on:false, name:'', mode:'pwr', brand:'', gap:2600};
const SCANKEY='rmt_scan';
function saveScanPos(){ try{ localStorage.setItem(SCANKEY, JSON.stringify({cat:SCAN.cat,brand:SCAN.brand,mode:SCAN.mode,idx:SCAN.idx,name:SCAN.name,ts:Date.now()})); }catch(e){} }
function loadScanPos(cat,brand){ try{ const o=JSON.parse(localStorage.getItem(SCANKEY)||'null'); if(!o||o.cat!==cat) return null; if(brand!==undefined && brand!==null && o.brand!==brand) return null; return o; }catch(e){ return null; } }
function clearScanPos(){ try{ localStorage.removeItem(SCANKEY); }catch(e){} }
try{ SAVED=JSON.parse(localStorage.getItem('rmt_saved')||'[]'); }catch(e){ SAVED=[]; }
(function(){
  const sam=D.sets.findIndex(x=>x.c==='tv' && /samsung/i.test(x.b));
  const DEF=[
    {k:'scan',r:'tv',n:'فريش',s:'شاشة · مسح تلقائى'},
    {k:'profile',r:'skyline',n:'سكاى لاين',s:'شاشة · شاسيه صينى'},
    {k:'set',r:(sam<0?0:sam),n:'سامسونج',s:'شاشة · سامسونج'},
    {k:'profile',r:'daky',n:'صن بلص داكى',s:'رسيفر · Sunplus 1506'}
  ];
  if(!SAVED.length) SAVED=DEF;
  else {
    // always make sure the four ready devices are there
    DEF.forEach(d=>{ if(!SAVED.some(x=>x.n===d.n && x.k===d.k)) SAVED.push(d); });
  }
})();
function saveSaved(){ try{ localStorage.setItem('rmt_saved', JSON.stringify(SAVED)); }catch(e){} }
function loadAC(cb){
  if(window.IRAC){ cb(); return; }
  const sc=document.createElement('script');
  sc.src='acdata.js';
  sc.onload=()=>cb(); sc.onerror=()=>cb();
  document.head.appendChild(sc);
}
function acCode(i){
  let s=null;
  if(typeof i==='string') s=i;
  else if(window.IRAC && typeof window.IRAC[i]==='string') s=window.IRAC[i];
  if(!s) return null;
  try{ const bin=atob(s); const n=bin.length>>1; const out=new Array(n);
    for(let k=0;k<n;k++) out[k]=(bin.charCodeAt(2*k)<<8)|bin.charCodeAt(2*k+1);
    return out; }catch(e){ return null; }
}

/* ---------- indexes ---------- */
const byCat = {tv:new Map(), stb:new Map(), ac:new Map()};
D.sets.forEach((s,i)=>{ if(!byCat[s.c]) return; const m=byCat[s.c]; if(!m.has(s.b)) m.set(s.b,[]); m.get(s.b).push(i); });
const acBrands = new Map();
D.acs.forEach((a,i)=>{ if(!acBrands.has(a.b)) acBrands.set(a.b,[]); acBrands.get(a.b).push(i); });
const brandCount = c => c==='ac' ? new Set([...acBrands.keys(), ...byCat.ac.keys()]).size : (byCat[c]?byCat[c].size:0);
const totalSets = c => c==='ac' ? (D.acs.length + [...byCat.ac.values()].reduce((n,a)=>n+a.length,0)) : [...byCat[c].values()].reduce((n,a)=>n+a.length,0);

/* ---------- ready profiles ---------- */
const DAKY = {addr:'FF 00', proto:'NECext', map:{
 'POWER':'2F','MUTE':'8D','ZOOM':'27','SUB':'95','TIMESHIFT':'AD','GAME':'FD',
 'TV/RADIO':'67','TTX/CC':'D7','FILELIST':'3D','TIMER':'F5','MENU':'F7','EXIT':'7D','OK':'87',
 'EPG':'37','INFO':'17','AUDIO':'97','SAT':'A7','FAV':'A5','RECALL':'B5',
 'UP':'57','DOWN':'1D','LEFT':'85','RIGHT':'B7',
 'VOL+':'0F','VOL-':'07','CH+':'CF','CH-':'77',
 '1':'7F','2':'BF','3':'3F','4':'DF','5':'5F','6':'9F','7':'1F','8':'EF','9':'6F','0':'FF',
 'PLAY':'3D','PAUSE':'AD','PREV':'47','NEXT':'DD','RED':'57','GREEN':'85','YELLOW':'B7','BLUE':'65'}};

const PROFILES = {
  daky:{name:'صن بلص داكى', sub:'رسيفر · Sunplus 1506', kind:'stb', base:DAKY},
  skyline:{name:'سكاى لاين', sub:'شاشة · شاسيه صينى', kind:'tv', base:null}
};
/* skyline base: pick a full TV set from the library */
(function(){
  const sky=window.IRSKY;
  if(!sky){ PROFILES.skyline.base={set:{b:'—',m:'—',bt:[]},merged:new Map()}; return; }
  const merged=new Map();
  sky.bt.forEach(b=>{ const k=b[0].toUpperCase(); if(!merged.has(k)) merged.set(k,b); });
  PROFILES.skyline.base={set:{b:sky.b,m:sky.m,bt:sky.bt}, merged:merged, family:sky.family};
})();

/* ---------- search ---------- */
const TYPENM={tv:'شاشة',stb:'رسيفر',ac:'تكييف'};
function badge(c){ return `<span class="badge ${c}">${TYPENM[c]||''}</span>`; }

const AR2EN={'سامسونج':'samsung','سامسونغ':'samsung','ال جى':'lg','إل جي':'lg','سونى':'sony','سوني':'sony','توشيبا':'toshiba','شارب':'sharp','باناسونيك':'panasonic','هايسنس':'hisense','تلى':'tcl','تي سي ال':'tcl','ميديا':'midea','كاريير':'carrier','فريش':'fresh','سكاى لاين':'skyline','سكاي لاين':'skyline','داكى':'daky','داكي':'daky','صن بلص':'sunplus','شاشة':'tv','تكييف':'ac','رسيفر':'stb','ستار سات':'starsat','ستارس':'starsat','ستارسات':'starsat','ستار كوم':'starcom','ستار فيو':'starview','ستارتريك':'startrack','جولد ستار':'goldstar','ايكو ستار':'echostar','إيكو ستار':'echostar','تكنوترند':'technotrend','تكنو ترند':'technotrend','رواد ستار':'roadstar','روود ستار':'roadstar'}
const ARD='٠١٢٣٤٥٦٧٨٩';
const arD=s=>String(s).replace(/[0-9]/g,d=>ARD[+d]);
function arabize(root){
  if(!root) return;
  const w=document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null);
  const ns=[]; let n;
  while((n=w.nextNode())){
    if(/[0-9]/.test(n.nodeValue)){
      const pe=n.parentElement;
      if(pe && pe.closest && pe.closest('input,textarea,script,style,option,[data-lat]')) continue;
      ns.push(n);
    }
  }
  for(const t of ns) t.nodeValue=arD(t.nodeValue);
}
const L=x=>'<span data-lat dir="auto" style="unicode-bidi:isolate">'+x+'</span>';
function normQ(q){ q=String(q||'').replace(/[٠-٩]/g,d=>String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/[۰-۹]/g,d=>String('۰۱۲۳۴۵۶۷۸۹'.indexOf(d))).trim().toLowerCase(); for(const k in AR2EN){ if(q.includes(k)) q=q.split(k).join(AR2EN[k]); } return q; }
function searchAll(q){
  const nq=normQ(q); if(!nq) return {sets:[],acs:[]};
  const res=[];
  D.sets.forEach((s,i)=>{ const hay=(s.b+' '+s.m+' '+CATNAME[s.c]+' '+s.c).toLowerCase(); if(hay.includes(nq)) res.push({k:'set',i:i,s:s}); });
  const acs=[];
  D.acs.forEach((a,i)=>{ const hay=(a.b+' '+(a.m||[]).join(' ')+' تكييف ac').toLowerCase(); if(hay.includes(nq)) acs.push({k:'ac',i:i,a:a}); });
  return {sets:res.slice(0,300), acs:acs.slice(0,150)};
}

/* ---------- helpers ---------- */
function supRatio(bt){
  if(!bt||!bt.length) return 0;
  let ok=0; for(const b of bt){ if(b[1]==='q' || b[1]!=='p' || (window.IRCODE && window.IRCODE.supported(b[2]))) ok++; }
  return ok/bt.length;
}
const el = (h)=>{const d=document.createElement('div');d.innerHTML=h.trim();return d.firstElementChild;};
const app = document.getElementById('app');
function go(screen, patch={}){ if(screen!=='scan' && SCAN.on && screen!=='scanname') stopScan(); if(!('adding' in patch) && screen!=='cat' && screen!=='brand') patch.adding=false; Object.assign(state, patch, {screen}); render(); window.scrollTo(0,0); }
function setNames(idx){ return new Set(D.sets[idx].bt.map(b=>b[0].toUpperCase())); }

function addType(){
  const scan=state.scanPick;
  return `
  <div class="back" data-go="home">‹ الرئيسية</div>
  ${topbar(scan?'مسح تلقائى':'إضافة جهاز', scan?'اختار النوع الأول':'اختار النوع')}
  <div class="cats" style="grid-template-columns:1fr;gap:12px">
    ${['tv','ac','stb'].map(c=>`<div class="cat" data-addtype="${c}" style="display:flex;align-items:center;gap:14px;text-align:right;padding:18px">
      <div class="ic" style="margin:0;color:var(--acc);font-size:18px;font-weight:700">${c==='tv'?'TV':c==='ac'?'AC':'STB'}</div>
      <div><div class="nm" style="font-size:15px">${CATNAME[c]}</div><div class="ct">${brandCount(c)} ماركة · ${totalSets(c)} ريموت</div></div></div>`).join('')}
  </div>`;
}

/* ---------- screens ---------- */
function topbar(title, sub){
  return `<div class="topbar">
    <div class="brand"><div class="logo">R</div><div><h1>${title}</h1><small>${sub}</small></div></div>
    <div class="iconbtn" data-go="settings">⚙</div>
    <div class="iconbtn" data-theme="1">${state.theme==='dark'?'☀':'☾'}</div>
  </div>`;
}

function home(){
  const saved = SAVED;
  return `
  ${topbar('ريموت','كل الأجهزة · من غير نت')}
  <div class="search"><span style="color:var(--dim)">⌕</span><input id="q" placeholder="ابحث: ماركة أو موديل" value="${state.q}"></div>
  ${state.q.trim()? searchResults() : `
  <div class="cats">
    ${['tv','ac','stb'].map(c=>`<div class="cat" data-cat="${c}">
      <div class="ic">${c==='tv'?`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2.5" y="5" width="19" height="12.5" rx="2.5"/><path d="M8 21h8"/><path d="M12 17.5V21"/></svg>`:c==='ac'?`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><path d="M12 2v20M2 12h20M4.9 4.9l14.2 14.2M19.1 4.9L4.9 19.1"/></svg>`:`<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="2.5" y="14" width="19" height="6.5" rx="2"/><path d="M12 14V9"/><circle cx="17.5" cy="17.2" r="1"/><path d="M6.5 8.5a7 7 0 0 1 11 0"/><path d="M8.8 6a11 11 0 0 1 6.4 0"/></svg>`}</div>
      <div class="nm">${CATNAME[c]}</div><div class="ct">${brandCount(c)} ماركة<br>${totalSets(c)} ريموت</div></div>`).join('')}
  </div>
  <div class="sect"><h2>أجهزتى</h2><span>${saved.length} جهاز</span></div>
  <div class="devlist">
    <div class="dev" data-add="1" style="display:grid;place-items:center;min-width:104px;border-style:dashed">
      <div style="font-size:26px;color:var(--acc);line-height:1">+</div>
      <div class="sub" style="margin-top:6px">إضافة جهاز</div>
    </div>
    <div class="dev" data-scanpick="1" style="display:grid;place-items:center;min-width:112px;border-color:rgba(46,230,168,.35)">
      <div style="font-size:22px;color:var(--acc);line-height:1">◎</div>
      <div class="sub" style="margin-top:6px;color:var(--acc)">مسح تلقائى</div>
    </div>
    ${saved.map((p,i)=>`<div class="dev" data-saved="${i}">
      <div class="nm">${badge(p.k==='ac'?'ac':(p.s&&p.s.indexOf('رسيفر')>=0?'stb':(p.s&&p.s.indexOf('تكييف')>=0?'ac':'tv')))}${L(p.n)}</div><div class="sub">${p.s||''}</div>
      <div class="row"><span class="dot"></span><span style="font-size:11.5px;color:var(--dim)">جاهز</span></div></div>`).join('')}
  </div>
  <div class="sect" style="margin-top:16px"><h2>ماركات مشهورة</h2><span>شاشات</span></div>
  <div class="chips">
    <div class="chip" data-fresh="1" style="border-color:rgba(46,230,168,.35);color:var(--acc)">فريش</div>
    ${[...byCat.tv.keys()].filter(b=>/samsung|lg|sony|toshiba|tcl|hisense|sharp|philips|panasonic/i.test(b)).slice(0,8)
      .map(b=>`<div class="chip" data-brand="tv|${b}">${b}</div>`).join('')}
  </div>
  <div class="sect" style="margin-top:16px"><h2>رسيفرات</h2><span>${brandCount('stb')} ماركة</span></div>
  <div class="chips">
    ${[...byCat.stb.keys()].slice(0,6).map(b=>`<div class="chip" data-brand="stb|${b}">${b}</div>`).join('')}
  </div>
  <div style="height:18px"></div>
  <div class="pill">✓ مكتبة ${(D.sets.length+D.acs.length).toLocaleString('ar-EG')} ريموت · تشتغل أوفلاين</div>`}`;
}

function searchResults(){
  const r=searchAll(state.q);
  const rows=[];
  r.sets.forEach(x=>rows.push(`<div class="row-item" data-set="${x.i}"><div class="avatar">${(x.s.b||'?').trim()[0]}</div><div class="nm">${badge(x.s.c)}${x.s.b} ${L(x.s.m)}</div><div class="ct">${x.s.n||x.s.bt.length} زرار</div></div>`));
  r.acs.forEach(x=>rows.push(`<div class="row-item" data-ac="${x.i}"><div class="avatar">${(x.a.b||'?').trim()[0]}</div><div class="nm">${badge('ac')}${L((x.a.m&&x.a.m[0])||'تكييف')} · ${x.a.b}</div><div class="ct">حالة كاملة</div></div>`));
  return `<div class="sect" style="padding-top:14px"><h2>نتايج «${state.q}»</h2><span>${rows.length}</span></div>
  <div class="list">${rows.length?rows.join(''):'<div class="note" style="padding:20px 8px">مفيش نتايج. جرّب اسم تانى أو استخدم «مش لاقى جهازك؟» فى الإعدادات.</div>'}</div>`;
}

function catScreen(c){
  let brands;
  if(c==='ac'){ brands=[...new Set([...acBrands.keys(), ...byCat.ac.keys()])]; }
  else brands=[...byCat[c].keys()];
  brands.sort((a,b)=>a.localeCompare(b,'ar'));
  if(c==='ac'){ const ci=brands.findIndex(b=>/^carrier$/i.test(b)); if(ci>0){ brands.splice(ci,1); brands.unshift('Carrier'); } }
  const counts = b => c==='ac' ? ((acBrands.get(b)||[]).length + (byCat.ac.get(b)||[]).length) : byCat[c].get(b).length;
  return `
  <div class="back" data-go="home">‹ رجوع</div>
  ${topbar(CATNAME[c], `${brands.length} ماركة · ${totalSets(c)} ريموت`)}
  <div class="scanbar" data-scanpick="${c}">
    <div class="sic">◎</div>
    <div class="stx"><div class="st">مش لاقى جهازك؟ امسح</div>
      <div class="ss">مسح تلقائى: بيبعت كود كل ثانية لحد ما ${c==='ac'?'التكييف':'الجهاز'} يستجيب</div></div>
    <div class="sgo">›</div>
  </div>
  <div class="list">
    ${c==='tv'?`<div class="row-item" data-fresh="1">
      <div class="avatar" style="background:rgba(46,230,168,.15);color:var(--acc)">ف</div>
      <div class="nm">فريش</div><div class="ct" style="color:var(--acc)">مسح تلقائى ›</div></div>`:''}
    ${brands.map(b=>`<div class="row-item" data-brand="${c}|${b}">
      <div class="avatar">${b.trim()[0]}</div><div class="nm">${b}</div><div class="ct">${counts(b)}</div></div>`).join('')}
    <div class="row-item" data-scanpick="${c}" style="justify-content:center;color:var(--acc);font-size:13.5px">مش لاقى جهازك؟ امسح تلقائى ›</div>
  </div>`;
}

function brandScreen(c,b){
  let idxs = c==='ac' ? (acBrands.get(b)||[]) : byCat[c].get(b);
  if(c!=='ac') idxs = idxs.slice().sort((x,y)=>supRatio(D.sets[y].bt)-supRatio(D.sets[x].bt));
  const acSets = c==='ac' ? (byCat.ac.get(b)||[]) : [];
  return `
  <div class="back" data-go="cat" data-c="${c}">‹ ${CATNAME[c]}</div>
  ${topbar(b, `${idxs.length} ريموت`)}
  <div class="list">
    ${idxs.map(i=>{
      const s = c==='ac' ? D.acs[i] : D.sets[i];
      const nm = c==='ac' ? (s.m[0]||'تكييف') : s.m;
      const nmH = c==='ac' ? (String(s.m[0]||'').toLowerCase()==='unknown'||!s.m[0] ? 'موديل بدون اسم' : L(s.m[0])) : L(s.m);
      const sub = c==='ac' ? `${s.op?s.op.length:0} أوضاع · من ${s.min} لـ ${s.max}°` : `${s.n||s.bt.length} زرار`;
      return `<div class="row-item" data-${c==='ac'?'ac':'set'}="${i}" data-adding="${state.adding?1:0}">
        <div class="avatar">${c==='ac'?'❄':'⌘'}</div><div class="nm">${nmH}</div><div class="ct">${sub}</div></div>`;
    }).join('')}
    ${acSets.map(i=>{ const st=D.sets[i]; return `<div class="row-item" data-set="${i}" data-adding="${state.adding?1:0}">
      <div class="avatar">⌘</div><div class="nm">${L(st.m)}</div><div class="ct">${st.n||st.bt.length} زرار</div></div>`; }).join('')}
  </div>`;
}

/* ---------- physical remote body ---------- */
function rbody(name, sub, inner){
  return `<div class="rwrap"><div class="rbody"><div class="rnotch"></div><div class="rplate"><div class="d">${name}</div><div class="s">${sub}</div></div>${inner}</div></div>`;
}
function keyUI(has){
  const hasU=n=>has.has(String(n).toUpperCase());
  const ALIAS={
    POWER:['PWR','KEY_POWER'], MUTE:['MUTE'], SOURCE:['SOURCE','INPUT','TV/AV','TV','AV','INPUT_SOURCE'],
    MENU:['MENU'], EXIT:['EXIT','BACK'], RETURN:['RETURN','BACK','EXIT'],
    OK:['OK','OKAY','ENTER','SELECT','CHECK'],
    UP:['UP_ARROW','ARROW_UP','UPARROW'], DOWN:['DOWN_ARROW','ARROW_DOWN','DOWNARROW'],
    LEFT:['LEFT_ARROW','ARROW_LEFT','LEFTARROW'], RIGHT:['RIGHT_ARROW','ARROW_RIGHT','RIGHTARROW'],
    INFO:['INFO','DISPLAY'], EPG:['EPG','GUIDE'], GUIDE:['GUIDE','EPG'],
    TEXT:['TEXT','TTX','TTX/CC','CC'], SUBTITLE:['SUBTITLE','SUB','CC'],
    'VOL+':['VOL_UP','VOLUME+','VOLUME_UP','VOL UP','VOLUP'], 'VOL-':['VOL-','VOL_DN','VOL_DOWN','VOLUME-','VOLUME_DOWN','VOL DOWN','VOLDN','VOLDOWN'],
    'CH+':['CH_NEXT','CH UP','CHUP','PROGRAM+','PRG+','CHANNEL+'], 'CH-':['CH_PREV','CH DOWN','CHDN','PROGRAM-','PRG-','CHANNEL-'],
    LIST:['LIST','CH LIST','CHANNEL LIST'], FAV:['FAV','FAVORITE','FAVORITE LIST'],
    RED:['RED','RED_TRIANGLE'], GREEN:['GREEN','GREEN_SQUARE'], YELLOW:['YELLOW','YELLOW_X'], BLUE:['BLUE','BLUE_CIRCLE'],
    PLAY:['PLAY','PLAY_PAUSE'], PAUSE:['PAUSE'], PREV:['PREV','REWIND','PREVIOUS'], NEXT:['NEXT','FAST_FORWARD','FORWARD'],
    RECALL:['RECALL','LAST','JUMP'], SLEEP:['SLEEP','SLEEP TIMER']
  };
  const resolve=n=>{ const up=String(n).toUpperCase(); if(hasU(up)) return up; for(const a of (ALIAS[up]||[])) if(hasU(a)) return a; return null; };
  const used=new Set();
  const K=(n,cls='',label)=>{ const r=resolve(n); if(!r||used.has(r)) return '<div class="rk ghost"></div>'; used.add(r);
    return `<div class="rk ${cls}" data-send="${r}"><bdi>${label===undefined?n:label}</bdi></div>`; };
  const A=(n,sym)=>{ const r=resolve(n); if(!r) return '<div class="ar"></div>'; return `<div class="ar" data-send="${r}">${sym}</div>`; };
  const row=(names,cls)=>{ const cells=names.map(n=>K(n)).join(''); if(cells.indexOf('data-send')<0) return ''; return `<div class="${cls}">${cells}</div>`; };
  const okKey=()=>{ const r=resolve('OK'); if(!r||used.has(r)) return '<div class="rk ghost"></div>'; used.add(r); return `<div class="rk ok" data-send="${r}">OK</div>`; };
  const hasAny=names=>names.some(n=>resolve(n));
  return {K,A,row,hasU,resolve,okKey,hasAny,used};
}
function tvStbInner(has, opts){
  opts=opts||{};
  const {K,A,row,okKey,hasAny,resolve}=keyUI(has);
  const navOk = ['Up','Down','Left','Right','OK'].some(n=>resolve(n));
  const colored = row(['Red','Green','Yellow','Blue'],'rcolors');
  const extra = `${row(['ZOOM','SUB','TIMESHIFT','GAME'],'rgrid4')}${row(['TV/RADIO','TTX/CC','FILELIST','TIMER'],'rgrid4')}${row(['PREV','PLAY','NEXT'],'rgrid3')}`;
  const vol = hasAny(['Vol+','Vol-']) ? `<div class="rock">${K('Vol+','','VOL +')}${K('Vol-','','VOL −')}</div>` : '';
  const ch = hasAny(['CH+','CH-']) ? `<div class="rock">${K('CH+','','CH +')}${K('CH-','','CH −')}</div>` : '';
  return `
    <div class="rtop">${K('Power','pw','⏻')}</div>
    ${row(['Mute','Source'],'rgrid3')}
    ${opts.stb?extra:''}
    ${navOk?`<div class="rnav">${K('Menu','side')}<div class="disc">${A('','')}${A('Up','▲')}${A('','')}${A('Left','◀')}${okKey()}${A('Right','▶')}${A('','')}${A('Down','▼')}${A('','')}</div>${K('Exit','side')}</div>`:(hasAny(['Menu','Exit'])?`<div class="rgrid3">${K('Menu')}${K('Exit')}</div>`:'')}
    ${row(['Info','Guide','EPG'],'rgrid3')}
    ${row(['Text','Subtitle','Sleep'],'rgrid3')}
    ${(vol||ch)?`<div class="rockers">${vol}${ch}</div>`:''}
    <div class="numpad">${['1','2','3','4','5','6','7','8','9'].map(n=>K(n)).join('')}${K('List')}${K('0')}${K('Return')}</div>
    ${row(['FAV','RECALL','SAT'],'rgrid3')}
    ${colored}
  `;
}

function remoteScreen(i){
  const s = D.sets[i];
  if(!s.bt || !s.bt.length){
    loadChunk(s.chi, ()=>{ if(state.screen==='remote' && state.idx===i) render(); });
    return `<div class="back" data-go="brand" data-c="${s.c}" data-b="${s.b}">‹ ${s.b}</div>
      ${topbar(L(s.m), s.b)}<div class="note" style="text-align:center;padding:28px 16px">بيحمّل أكواد ${s.b}…</div>`;
  }
  const has = setNames(i);
  CURMAP={}; CURAC=null;
  s.bt.forEach(b=>{ const k=b[0].toUpperCase(); if(!CURMAP[k]) CURMAP[k]= b[1]==='p' ? [b[2],b[3],b[4],b[5],'p'] : [b[2],b[3],b[4],b[5],'q']; });
  return `
  <div class="back" data-go="brand" data-c="${s.c}" data-b="${s.b}">‹ ${s.b}</div>
  ${rbody(L(s.m), s.b+' · '+s.bt.length+' زرار', tvStbInner(has,{stb:s.c==='stb'}))}`;
}

/* AC remote */
function acScreen(i){
  const a = D.acs[i]; CURAC=a; CURMAP=null;
  const modes = Object.keys(a.cmd||{});
  const modeName = m => ({off:'إيقاف',cool:'بارد',heat:'حار',dry:'تجفيف',fan_only:'مروحة',auto:'تلقائى',heat_cool:'حار/بارد'}[m]||m);
  const order=['cool','heat','dry','fan_only','auto'].filter(m=>modes.includes(m)).slice(0,4);
  const K=(n,cls='',label)=>`<div class="rk ${cls}" data-send="${n}"><bdi>${label===undefined?n:label}</bdi></div>`;
  return `
  <div class="back" data-go="brand" data-c="ac" data-b="${a.b}">‹ ${a.b}</div>
  ${rbody(L((a.m&&a.m[0]&&a.m[0]!=='Unknown')?a.m[0]:a.b), a.b+' · من '+a.min+' لـ '+a.max+'°', `
    <div class="lcd"><div class="t">24°</div><div class="m">بارد</div><div class="f">مروحة: تلقائى · تحريك: مفتوح</div></div>
    <div class="rtop">${K('power','pw','⏻')}${K('sleep','sm','نوم')}${K('swing','sm','تحريك')}</div>
    <div class="rockers"><div class="rock">${K('temp+','','+')}${K('temp-','','−')}</div><div class="rock">${K('timer+','','مؤقت +')}${K('timer-','','مؤقت −')}</div></div>
    <div class="${order.length<=2?'rgrid3':'rgrid4'}">${order.map(m=>K(m, m==='cool'?'sel':'', modeName(m))).join('')}</div>
    <div class="rgrid3">${K('fan','','مروحة')}${K('mode','','وضع')}${K('off','','إيقاف')}</div>
    <div class="pill" style="margin:14px 0 0;display:flex;justify-content:center">الحالة كاملة بتتبعت مع كل ضغطة</div>`)}`;
}

/* shared STB pad layout (used by the Daky profile and by scanned receivers) */
function stbPad(name, sub, map, proto, addr, note){
  CURMAP={}; CURAC=null;
  Object.keys(map).forEach(k=>{ CURMAP[k.toUpperCase()]=[proto||'NECext', addr||'FF 00', map[k]]; });
  const has=new Set(Object.keys(map));
  return `
  <div class="back" data-go="home">‹ الرئيسية</div>
  ${rbody(name, sub, tvStbInner(has,{stb:true}) + (note?`<div class="note">${note}</div>`:''))}`;
}

/* ready profile remote: Daky receiver layout from the photo */
function profileScreen(id){
  const p = PROFILES[id];
  if(id==='daky'){ return stbPad(p.name, p.sub, p.base.map, p.base.proto, p.base.addr, ''); }
  // skyline: same physical body as the library remotes
  const merged = p.base.merged || new Map();
  CURMAP={}; CURAC=null;
  merged.forEach((x,k)=>{ CURMAP[k]= x[1]==='p' ? [x[2],x[3],x[5],x[4]] : ['RAW',x[2],x[5]]; });
  return `
  <div class="back" data-go="home">‹ الرئيسية</div>
  ${rbody(p.name, p.sub, tvStbInner(new Set([...merged.keys()]),{stb:false}))}`;
}

function settings(){
  return `
  <div class="back" data-go="home">‹ الرئيسية</div>
  ${topbar('الإعدادات','ريموت · نسخة ١٫٢')}
  <div class="settings">
    <div class="set"><div class="l">الثيم</div><div class="swatches">
      <div class="sw on" style="background:#0a1120"></div><div class="sw" style="background:#12251f"></div>
      <div class="sw" style="background:#1b1730"></div><div class="sw" style="background:#f4f7fc"></div></div></div>
    <div class="set"><div class="l">الوضع الليلى</div><div class="v">${state.theme==='dark'?'مفتوح':'مقفول'}</div></div>
    <div class="sect" style="padding:14px 2px 4px"><h2>الخط</h2><span>${FONTS.find(f=>f[0]===FONT)?FONTS.find(f=>f[0]===FONT)[1]:''}</span></div>
    <div class="fgrid">${FONTS.map(f=>`<div class="fopt ${f[0]===FONT?'on':''}" style="font-family:'${f[0]}',sans-serif;font-weight:700" data-font="${f[0]}">${f[1]}</div>`).join('')}</div>
    <div class="set"><div class="l">المصادر</div><div class="v">Flipper-IRDB · irdb · SmartIR</div></div>
    <div class="set"><div class="l">تحديث المكتبة</div><div class="v" style="color:var(--acc)">محدَّث</div></div>
    <div class="set" data-go="diag"><div class="l">تشخيص الإرسال</div><div class="v">اختبار سريع</div></div>
    <div class="set" data-scanpick="1"><div class="l">مش لاقى جهازك؟</div><div class="v">مسح تلقائى</div></div>
    <div class="note">كل الأكواد جوه التطبيق، مفيش نت ولا حساب.<br>
    المكتبة: Flipper-IRDB (<span data-lat>CC0</span>) · irdb (Simon Peter and contributors) · SmartIR (MIT) · أكواد IrpTransmogrifier.<br>
    الأكواد بتتحمّل عند فتح الجهاز، مش كلها فى الذاكرة.<br>
    الإرسال بيحتاج إيميتر IR فى الموبايل.</div>
  </div>`;
}

/* ---------- IR send ---------- */
let LAST=null;
function record(freq, arr, err, res){
  LAST={freq:freq, n:arr?arr.length:0, head:arr?arr.slice(0,10):[], at:new Date().toLocaleTimeString('ar-EG'), err:err||null,
        res: (res===undefined? null : String(res)), bridge: !!(window.IRBridge && window.IRBridge.transmit)};
  const t=document.getElementById('toast');
  if(t){ t.textContent = err ? ('مشكلة: '+err) : arD('اتبعت ✓ '+ (arr?arr.length:0) +' نبضة · '+Math.round((freq||38000)/1000)+' كيلو');
    t.classList.add('on'); clearTimeout(window.__tt); window.__tt=setTimeout(()=>t.classList.remove('on'),1600); }
}
function preKey(proto, D, S, F){ return proto+'|'+D+'|'+S+'|'+F; }
let PRE_LOADING=false;
function loadPre(cb){
  if(window.IRPRE){ cb(); return; }
  if(PRE_LOADING) return;
  PRE_LOADING=true;
  const sc=document.createElement('script'); sc.src='irdata.js';
  sc.onload=()=>{ PRE_LOADING=false; cb(); };
  sc.onerror=()=>{ PRE_LOADING=false; };
  document.head.appendChild(sc);
}
function sendPre(proto,D,S,F){
  const key=preKey(proto,D,S,F);
  const go2=()=>{
    const t=window.IRPRE; const e=t&&t[key];
    if(!e){ record(0,null,'كود مش موجود: '+key); return; }
    try{
      const bin=atob(e.p); const n=bin.length>>1; const out=new Array(n);
      for(let i=0;i<n;i++) out[i]=(bin.charCodeAt(2*i)<<8)|bin.charCodeAt(2*i+1);
      sendRaw(e.f||38000, out);
    }catch(err){ record(0,null,String(err)); }
  };
  if(!window.IRPRE){ loadPre(go2); return true; }
  go2(); return true;
}
function preLookup(proto, addr, cmd, sub){
  const t=window.IRPRE; if(!t) return null;
  const e=t[preKey(proto,addr,cmd,sub)];
  if(!e) return null;
  try{
    const bin=atob(e.p); const n=bin.length>>1; const out=new Array(n);
    for(let i=0;i<n;i++) out[i]=(bin.charCodeAt(2*i)<<8)|bin.charCodeAt(2*i+1);
    return {freq:e.f, pattern:out};
  }catch(err){ return null; }
}
function sendCode(proto, addr, cmd, sub){
  try{
    let r = window.IRCODE.encode(proto, addr, cmd, sub);
    if(!r) r = preLookup(proto, addr, cmd, sub);
    if(!r){ record(0,null,'بروتوكول غير مدعوم: '+proto); return false; }
    if(!(window.IRBridge && window.IRBridge.transmit)){ record(r.freq, r.pattern, 'الجسر غير موجود'); return false; }
    const ret = window.IRBridge.transmit(r.freq, JSON.stringify(r.pattern));
    record(r.freq, r.pattern, null, ret);
    return true;
  }catch(e){ record(0,null,String(e&&e.message||e)); return false; }
}
function sendRaw(freq, arr){
  try{
    if(!(window.IRBridge && window.IRBridge.transmit)){ record(freq||38000, arr, 'الجسر غير موجود'); return false; }
    const ret = window.IRBridge.transmit(freq||38000, JSON.stringify(arr));
    record(freq||38000, arr, null, ret);
    return true;
  }catch(e){ record(freq||38000, arr, String(e&&e.message||e)); return false; }
}
function fire(name){
  if(CURAC){ const a=CURAC; const key=String(name||'').toLowerCase();
    const t = key==='power'||key==='off' ? null : null;
    const arr = acLookup(a, name);
    if(arr) sendRaw(38000, arr);
    return;
  }
  if(!CURMAP) return;
  const e = CURMAP[String(name).toUpperCase()] || CURMAP[name];
  if(!e) return;
  if(e[4]==='q') sendPre(e[0], e[1], e[2], e[3]);
  else sendCode(e[0], e[1], e[3], e[2]);
}
function acLookup(a, name){
  const c=a.cmd||{};
  const pick=(mode,fan,temp)=>{ const m=c[mode]; if(!m) return null; const f=m[fan]||m[Object.keys(m)[0]]; if(!f) return null; const v=f[temp]||f[Object.keys(f)[0]]; return (v===undefined?null:acCode(v)); };
  if(name==='off') return pick('off','','')||pick('off','auto','')||null;
  if(name==='power') return pick('cool','auto','24')||pick('cool',Object.keys(c.cool||{})[0],'24');
  if(name==='temp+'||name==='temp-') return pick('cool','auto','24');
  if(['cool','heat','dry','fan_only','auto'].includes(name)) return pick(name,'auto','24')||pick(name,Object.keys(c[name]||{})[0],'24');
  return pick('cool','auto','24');
}

function diag(){
  const br = !!(window.IRBridge && window.IRBridge.transmit);
  let em='—', mdl='—', cf='—';
  try{ if(window.IRBridge && window.IRBridge.hasEmitter) em = window.IRBridge.hasEmitter() ? 'نعم' : 'لا'; }catch(e){ em='خطأ'; }
  try{ if(window.IRBridge && window.IRBridge.model) mdl = window.IRBridge.model(); }catch(e){}
  try{ if(window.IRBridge && window.IRBridge.getCarrierFrequencies) cf = JSON.stringify(window.IRBridge.getCarrierFrequencies()); }catch(e){}
  const L = LAST;
  return `
  <div class="back" data-go="settings">‹ الإعدادات</div>
  ${topbar('تشخيص الإرسال','اختبار مباشر للجسر')}
  <div class="settings">
    <div class="kv"><span>الجسر (IRBridge)</span><span class="v">${br?'موجود':'مش موجود'}</span></div>
    <div class="kv"><span>hasEmitter</span><span class="v">${em}</span></div>
    <div class="kv"><span>الموديل</span><span class="v">${mdl}</span></div>
    <div class="kv"><span>الترددات</span><span class="v">${cf}</span></div>
    <div class="sect" style="padding:16px 2px 4px"><h2>آخر إرسال</h2><span>${L?L.at:'—'}</span></div>
    ${L?`<div class="kv"><span>التردد</span><span class="v">${L.freq}</span></div>
       <div class="kv"><span>عدد النبضات</span><span class="v">${L.n}</span></div>
       <div style="padding:10px 2px"><div style="font-size:12px;color:var(--dim);margin-bottom:5px">أول ١٠ قيم</div><div class="mono">${L.head.join(', ')}</div></div>
       ${L.err?`<div class="kv"><span>خطأ</span><span class="v" style="color:#ff5d6c">${L.err}</span></div>`:''}
       <div class="kv"><span>نتيجة الجسر</span><span class="v" style="color:${L.err?'#ff5d6c':'var(--acc)'}">${L.err? 'فشل' : (L.res===null? 'مفيش قيمة راجعة (الدالة void)' : L.res)}</span></div>`
      :'<div class="note">لسه مفيش إرسال.</div>'}
    <div class="sect" style="padding:16px 2px 4px"><h2>اختبارات</h2><span>٣ أكواد معروفة</span></div>
    <div class="test" data-t1="1">اختبار ١ · سامسونج (NECx2 07/07/02)</div>
    <div class="test" data-t2="1">اختبار ٢ · NEC 0x04FB/0x08</div>
    <div class="test" data-t3="1">اختبار ٣ · RC5 0x00/0x0C</div>
    <div class="test" data-t4="1">اختبار ٤ · نمط بسيط [9000,4500,560,1690]</div>
    <div class="test" data-t5="1">اختبار ٥ · وميض ٠٫٥ ثانية [500000] — يتشاف بكاميرا موبايل تانى</div>
    <div class="note">اختبار ٥: قرّب فتحة الـIR من كاميرا موبايل تانى (كاميرا أمامية) واضغط — لو الليد بيضى يبقى الإرسال خارج فعلاً والمشكلة فى الكود. لو مش بيضى خالص، المشكلة فى الجسر/النظام.<br><br>لو «آخر إرسال» طلع فيه نبضات والتردد صح، يبقى الجسر شغال والمشكلة فى الجهاز/الكود. لو مفيش، المشكلة فى الـJava.</div>
  </div>`;
}


/* ---------- scan (مش لاقى جهازك؟) ---------- */
function famList(cat, brand){
  if(cat==='ac'){
    const arr=[];
    (D.acs||[]).forEach((x,i)=>{ if(brand && x.b!==brand) return; arr.push({n:((x.m&&x.m[0]&&x.m[0]!=='Unknown')?x.m[0]:x.b)+' · '+x.b, ai:i}); });
    return arr;
  }
  if(!brand) return (window.IRFAM && window.IRFAM[cat]) || [];
  const fam=new Map();
  (D.sets||[]).forEach(st=>{
    if(st.c!==cat || st.b!==brand) return;
    st.bt.forEach(b=>{
      if(b[1]!=='p') return;
      const key=b[2]+'|'+b[3]+'|'+b[4];
      let e=fam.get(key);
      if(!e){ e={n:(st.b+' '+st.m).slice(0,26),pwr:null,vol:null,ch:null}; fam.set(key,e); }
      const nm=String(b[0]).toUpperCase().replace(/[^A-Z0-9+]/g,'');
      if(!e.pwr && ['POWER','PWR','KEYPOWER','ONOFF'].includes(nm)) e.pwr=[b[2],b[3],b[4],b[5]];
      if(!e.vol && ['VOL+','VOLUP','VOLUMEUP','VOLUME+','V+'].includes(nm)) e.vol=[b[2],b[3],b[4],b[5]];
      if(!e.ch && ['CH+','CHNEXT','CHUP','PROGRAM+','PRG+','P+','CHANNEL+'].includes(nm)) e.ch=[b[2],b[3],b[4],b[5]];
    });
  });
  const res=[...fam.values()].filter(e=>e.pwr);
  if(!res.length && window.IRFAM){
    const all=(window.IRFAM[cat]||[]);
    const q=String(brand||'').toLowerCase();
    const f=all.filter(e=>String(e.n||'').toLowerCase().indexOf(q)>=0);
    return f.length?f:all;
  }
  return res;
}
function stopScan(){ if(SCAN.timer){ clearTimeout(SCAN.timer); SCAN.timer=null; } SCAN.on=false; }
function startScan(cat, name, mode, brand, resume){
  stopScan(); SCAN.cat=cat; SCAN.idx=0; SCAN.on=true; SCAN.mode=(mode||SCAN.mode||'pwr'); SCAN.brand=brand||'';
  if(resume){ const o=loadScanPos(cat,brand||''); if(o){ SCAN.idx=o.idx||0; SCAN.mode=o.mode||SCAN.mode; } }
  SCAN.name=(name||(cat==='ac'?'التكييف':(cat==='stb'?'الرسيفر':'الشاشة'))); SCAN.back=(name?'cat':'settings');
  if(cat==='ac' && !window.IRAC){ go('scan'); render(); loadAC(()=>{ if(SCAN.cat==='ac'){ tickScan(); } }); return; }
  go('scan'); tickScan();
}
function famCode(f, mode){
  if(!f) return null;
  const c = (mode&&f[mode]) ? f[mode] : (f.pwr||null);
  return c ? {p:c[0],a:c[1],s:c[2],f:c[3]} : null;
}
function acStateCode(a, mode, temp){
  const c=a.cmd||{}; const m=c[mode]||c[Object.keys(c)[0]]; if(!m) return null;
  const f=m['auto']||m[Object.keys(m)[0]]; if(!f) return null;
  const v=f[String(temp)]||f[Object.keys(f)[0]];
  return (v===undefined||v===null)?null:acCode(v);
}
function scanSendOnce(){
  const list=famList(SCAN.cat, SCAN.brand); const it=list[SCAN.idx];
  if(!it) return;
  if(SCAN.cat==='ac'){
    const a=D.acs[it.ai];
    const arr=acStateCode(a,'cool',25)||acStateCode(a,'cool',24);
    if(arr) sendRaw(38000, arr);
    return;
  }
  const c=famCode(it, SCAN.mode);
  if(c) sendCode(c.p, c.a, c.f, c.s);
}
function tickScan(){
  if(!SCAN.on) return;
  const list=famList(SCAN.cat, SCAN.brand);
  if(SCAN.idx>=list.length){ stopScan(); render(); return; }
  scanSendOnce();
  setTimeout(()=>{ if(SCAN.on) scanSendOnce(); }, 350);
  saveScanPos();
  render();
  SCAN.timer=setTimeout(()=>{ SCAN.idx++; tickScan(); }, SCAN.gap||2600);
}
function scanScreen(){
  const list=famList(SCAN.cat, SCAN.brand); const it=list[SCAN.idx];
  const isAC = SCAN.cat==='ac';
  const Q = isAC ? 'الدرجة اتغيرت؟' : (SCAN.mode==='vol' ? 'الصوت زاد؟' : (SCAN.mode==='ch' ? 'القناة اتقلبت؟' : 'الجهاز قفل؟'));
  const H = isAC ? 'دوس «أيوه» أول ما الدرجة تتغير' : (SCAN.mode==='vol' ? 'دوس «أيوه» أول ما الصوت يزيد' : (SCAN.mode==='ch' ? 'دوس «أيوه» أول ما القناة تتقلب' : 'دوس «أيوه» أول ما تحس بتغيير'));
  const modeChip=(m,lbl)=>`<div class="schip ${SCAN.mode===m?'on':''}" data-scanmode="${m}">${lbl}</div>`;
  return `
  <div class="back" data-scanback="1">‹ رجوع</div>
  ${topbar('مسح تلقائى', isAC?'تكييفات':(SCAN.cat==='stb'?'رسيفرات':'شاشات'))}
  <div class="settings">
    <div class="sprogress">
      <div class="sp-num">بجرّب الكود ${arD(SCAN.idx+1)} من ${arD(list.length)}</div>
      <div class="sp-bar"><i style="width:${list.length?Math.round(100*(SCAN.idx+1)/list.length):0}%"></i></div>
      <div class="sp-code">${it?L(it.n):'—'}</div>
      <div class="sp-hint">كل ${arD(Math.round((SCAN.gap||2600)/1000))} ثانية كود واحد — استنى لما الجهاز يستجيب</div>
    </div>
    ${isAC?'':`<div class="smodes"><span class="slbl">بيبعت:</span>${modeChip('pwr','باور')}${modeChip('vol','صوت')}${modeChip('ch','تقليب')}</div>`}
    <div class="pad" style="margin-top:6px">
      <div style="text-align:center;font-size:15px;margin-bottom:12px">${Q}<div style="font-size:12px;color:var(--dim);margin-top:4px">${H}</div></div>
      <div class="b ok" style="min-height:66px;font-size:18px" data-scanok="1">الجهاز استجاب ✓</div>
      <div class="g3" style="margin-top:10px">
        <div class="b" data-scannext="1">كمّل</div>
        <div class="b" data-scanstop="1">وقف</div>
        <div class="b" data-scanback="1">رجوع</div>
      </div>
    </div>
    <div class="note">${isAC?'بيبعت أمر درجة حرارة (٢٥°) للتكييف كل ٣ ثوانى. أول ما الدرجة تتغير دوس «الجهاز استجاب».':'كود واحد كل ٣ ثوانى، والرقم فوق بيوريك إنت فى أنهى كود. أول ما الجهاز يستجيب دوس «الجهاز استجاب» وهو هيحفظ العيلة كلها. لو قفلت التطبيق ورجعت، هيكمّل من نفس الكود.'}</div>
  </div>`;
}
function scanBrandScreen(){
  const c=state.scanType||'tv';
  const all = c==='ac'
    ? [...new Set((D.acs||[]).map(a=>a.b))]
    : [...new Set((D.sets||[]).filter(s=>s.c===c).map(s=>s.b))];
  all.sort((a,b)=>a.localeCompare(b,'ar'));
  if(c==='ac'){ const ci=all.findIndex(b=>/^carrier$/i.test(b)); if(ci>0){ all.splice(ci,1); all.unshift('Carrier'); } }
  const q=normQ(state.sq);
  const qEn=AR2EN[q]||null;
  const arNamesOf=b=>Object.keys(AR2EN).filter(k=>{ const v=AR2EN[k]; return v && v.length>2 && String(b).toLowerCase().indexOf(v)>=0; });
  const brands = !q ? all : all.filter(b=>{
    const nb=String(b).toLowerCase();
    if(nb.indexOf(q)>=0) return true;
    if(qEn && nb.indexOf(qEn)>=0) return true;
    return arNamesOf(b).some(k=>k.indexOf(q)>=0);
  });
  const SHORTCUTS = c==='ac'
    ? [{l:'ميديا',act:'data-scanshort="midea"'},{l:'كاريير',act:'data-scanshort="carrier"'}]
    : (c==='stb'
      ? [{l:'صن بلص',act:'data-scanshort="sunplus"'},{l:'ستار سات',act:'data-scanshort="starsat"'},{l:'ستار كوم',act:'data-scanshort="starcom"'}]
      : [{l:'فريش',act:'data-scanshort="fresh"'},{l:'سكاى لاين',act:'data-scanshort="sky"'},{l:'سامسونج',act:'data-scanshort="samsung"'}]);
  return `
  <div class="back" data-scanback2="1">‹ رجوع</div>
  ${topbar('مسح تلقائى', 'اختار الماركة · '+CATNAME[c])}
  <div class="search" style="margin:6px 16px 0"><span style="color:var(--dim)">⌕</span><input id="sq" placeholder="اكتب ماركة أو موديل" value="${state.sq||''}"></div>
  <div class="sect" style="padding-top:14px"><h2>ماركاتك</h2><span>ابدأ على طول</span></div>
  <div class="chips">${SHORTCUTS.map(s=>`<div class="chip" ${s.act} style="border-color:rgba(46,230,168,.4);color:var(--acc)">${s.l}</div>`).join('')}</div>
  <div class="list" style="margin-top:12px">
    ${(()=>{ const o=loadScanPos(c); return o?`<div class="row-item" data-scanresume="1" style="justify-content:center;color:var(--warn);font-size:13.5px">كمّل من الكود ${arD(o.idx+1)} (${o.name||''}) ›</div>`:''; })()}
    <div class="row-item" data-scanbrand="*" style="justify-content:center;color:var(--acc);font-size:13.5px">مش لاقى ماركتى › امسح كل الماركات</div>
    ${brands.length?brands.map(b=>`<div class="row-item" data-scanbrand="${b}"><div class="avatar">${b.trim()[0]}</div><div class="nm">${b}</div><div class="ct">›</div></div>`).join('')
      :`<div class="note" style="text-align:center">مفيش ماركة بالاسم ده. جرّب حروف أقل أو «مش لاقى ماركتى».</div>`}
  </div>`;
}
function scanNameScreen(){
  return `
  ${topbar('سمّى الجهاز','العيلة اتحفظت')}
  <div class="settings">
    <div class="note">لقيناها. سمّى الجهاز عشان يبقى فى «أجهزتى».</div>
    <div class="search" style="margin:8px 0 0"><input id="dname" value="${SCAN.name}" placeholder="اسم الجهاز"></div>
    <div class="test" data-scansave="1" style="margin-top:14px">حفظ وإضافة لأجهزتى</div>
    <div class="test" data-scanback="1">إلغاء</div>
  </div>`;
}
function familyRemote(){
  const key=state.fam; if(!key) return '';
  const [cat,p,a,sb]=key.split('|');
  const sets=D.sets.filter(x=>x.c===cat && x.bt.some(b=>b[1]==='p'&&b[2]===p&&b[3]===a&&b[4]===sb));
  const merged=new Map();
  sets.forEach(st=>st.bt.forEach(b=>{ const k=b[0].toUpperCase(); if(!merged.has(k)) merged.set(k,b); }));
  const sv=SAVED.find(x=>x.k==='fam'&&x.r===key);
  const nm=(sv&&sv.n)||'جهاز';
  const put=(mapName,code)=>{ if(code&&code.length===4) CURMAP[mapName]=[code[0],code[1],code[3],code[2]]; };
  if(!merged.size){
    const html=stbPad(nm, p+' · '+(a||'FF')+' · خريطة صن بلص القياسية', DAKY.map, p, (a||'FF')+' '+(sb||'00'),
      'الأكواد اللى المسح لقاها محفوظة (باور · صوت · تقليب). باقى الأزرار بخريطة صن بلص القياسية، ولو زرار مش شغال ارجع للمسح وجرّب عيلة تانية.');
    if(sv&&sv.codes){ put('POWER',sv.codes.pwr); put('VOL+',sv.codes.vol); put('CH+',sv.codes.ch); }
    return html;
  }
  CURMAP={}; CURAC=null;
  merged.forEach((x,k)=>{ CURMAP[k]= x[1]==='p' ? [x[2],x[3],x[5],x[4]] : ['RAW',x[2],x[5]]; });
  if(sv&&sv.codes){ put('POWER',sv.codes.pwr); put('VOL+',sv.codes.vol); put('CH+',sv.codes.ch); }
  return `
  <div class="back" data-go="home">‹ الرئيسية</div>
  ${rbody(L(nm), p+' · '+a+(sb&&sb!=='00'?'/'+sb:'')+' · '+merged.size+' زرار', tvStbInner(new Set([...merged.keys()]),{stb:cat==='stb'}) + `<div class="note">أزرار العيلة اللى المسح لقاها (${merged.size} زرار).</div>`)}`;
}

/* ---------- render ---------- */
function render(){
  applyFont();
  document.body.className = state.theme==='dark' ? '' : 'light';
  let html='';
  switch(state.screen){
    case 'home': html=home(); break;
    case 'cat': html=catScreen(state.c); break;
    case 'brand': html=brandScreen(state.c, state.b); break;
    case 'remote': html=remoteScreen(state.idx); break;
    case 'ac': html=acScreen(state.ac); break;
    case 'profile': html=profileScreen(state.profile); break;
    case 'settings': html=settings(); break;
    case 'diag': html=diag(); break;
    case 'addtype': html=addType(); break;
    case 'scanbrand': html=scanBrandScreen(); break;
    case 'scan': html=scanScreen(); break;
    case 'scanname': html=scanNameScreen(); break;
    case 'fam': html=familyRemote(); break;
  }
  app.innerHTML=html;
  arabize(app);
  const q=document.getElementById('q');
  if(q){
    q.addEventListener('input', e=>{
      state.q=e.target.value;
      render();
      const n=document.getElementById('q');
      if(n){ n.focus(); n.setSelectionRange(n.value.length,n.value.length); }
    });
  }
  const sq=document.getElementById('sq');
  if(sq){
    sq.addEventListener('input', e=>{
      state.sq=e.target.value;
      render();
      const n=document.getElementById('sq');
      if(n){ n.focus(); n.setSelectionRange(n.value.length,n.value.length); }
    });
  }
}

/* ---------- events ---------- */
document.addEventListener('click', e=>{
  const t=e.target.closest('[data-go],[data-cat],[data-brand],[data-set],[data-ac],[data-profile],[data-theme],[data-send],[data-font],[data-t1],[data-t2],[data-t3],[data-t4],[data-t5],[data-add],[data-addtype],[data-saved],[data-fresh],[data-scanpick],[data-scanok],[data-scannext],[data-scanstop],[data-scanback],[data-scansave],[data-scanmode],[data-scanbrand],[data-scanback2],[data-scanshort],[data-scanresume]');
  if(!t) return;
  if(t.dataset.scanpick){
    const v=t.dataset.scanpick;
    if(v==='1'){ go('addtype'); state.scanPick=true; return; }
    state.scanType=v; go('scanbrand'); return;
  }
  if(t.dataset.scanok){ stopScan(); saveScanPos(); go('scanname'); return; }
  if(t.dataset.scannext){ if(SCAN.on){ clearTimeout(SCAN.timer); SCAN.idx++; saveScanPos(); tickScan(); } return; }
  if(t.dataset.scanstop){ stopScan(); saveScanPos(); go('settings'); return; }
  if(t.dataset.scanback){ stopScan(); go(SCAN.back==='cat'?'cat':'settings', {c:'tv'}); return; }
  if(t.dataset.scanback2){ go('addtype'); state.scanPick=true; return; }
  if(t.dataset.scanshort){
    const k=t.dataset.scanshort; state.sq='';
    if(k==='fresh') startScan('tv','فريش');
    else if(k==='sky') startScan('tv','سكاى لاين');
    else if(k==='samsung') startScan('tv','سامسونج','pwr','Samsung');
    else if(k==='sunplus') startScan('stb','صن بلص');
    else if(k==='starsat') startScan('stb','ستار سات','pwr','Starsat');
    else if(k==='starcom') startScan('stb','ستار كوم','pwr','Starcom');
    else if(k==='midea') startScan('ac','ميديا','pwr','Midea');
    else if(k==='carrier') startScan('ac','كاريير','pwr','Carrier');
    return;
  }
  if(t.dataset.scanresume){ const o=loadScanPos(state.scanType||'tv'); if(o) startScan(o.cat,o.name,o.mode,o.brand,true); return; }
  if(t.dataset.scanbrand){ const b=t.dataset.scanbrand; startScan(state.scanType||'tv', '', SCAN.mode, b==='*'?'':b); return; }
  if(t.dataset.scanmode){ SCAN.mode=t.dataset.scanmode; if(SCAN.on){ clearTimeout(SCAN.timer); tickScan(); } else render(); return; }
  if(t.dataset.scansave){
    const el=document.getElementById('dname'); const nm=(el&&el.value.trim())||SCAN.name;
    if(SCAN.cat==='ac'){
      const it=famList(SCAN.cat, SCAN.brand)[SCAN.idx]||{ai:0};
      SAVED.push({k:'ac',r:it.ai,n:nm,s:'تكييف · مسح'});
    } else {
      const f=famList(SCAN.cat, SCAN.brand)[SCAN.idx]||{};
      const p=f.pwr||['','','',''];
      const r=SCAN.cat+'|'+p[0]+'|'+p[1]+'|'+p[2];
      SAVED.push({k:'fam',r:r,n:nm,s:(SCAN.cat==='stb'?'رسيفر':'شاشة')+' · مسح',codes:{pwr:f.pwr||null,vol:f.vol||null,ch:f.ch||null}});
    }
    saveSaved(); stopScan(); clearScanPos(); go('home'); return;
  }
  if(t.dataset.fresh){ startScan('tv','فريش'); return; }
  if(t.dataset.add){ go('addtype'); return; }
  if(t.dataset.addtype){
    if(state.scanPick){ state.scanPick=false; state.scanType=t.dataset.addtype; go('scanbrand'); return; }
    go('cat',{c:t.dataset.addtype, adding:true}); return;
  }
  if(t.dataset.saved!==undefined){
    const p=SAVED[+t.dataset.saved];
    if(!p) return;
    if(p.k==='profile'){ go('profile',{profile:p.r}); }
    else if(p.k==='set'){ go('remote',{idx:p.r}); }
    else if(p.k==='ac'){ loadAC(()=>go('ac',{ac:p.r})); }
    else if(p.k==='fam'){ go('fam',{fam:p.r}); }
    else if(p.k==='scan'){ startScan(p.r, p.n); }
    return;
  }
  if(t.dataset.t1){ sendCode('NECx2','07','02','07'); render(); return; }
  if(t.dataset.t2){ sendCode('NEC','04','08'); render(); return; }
  if(t.dataset.t3){ sendCode('RC5','00','0C'); render(); return; }
  if(t.dataset.t4){ sendRaw(38000,[9000,4500,560,1690]); render(); return; }
  if(t.dataset.t5){ sendRaw(38000,[500000]); render(); return; }
  if(t.dataset.font){ FONT=t.dataset.font; try{localStorage.setItem('rmt_font',FONT)}catch(e){} applyFont(); render(); return; }
  if(t.dataset.theme){ state.theme = state.theme==='dark'?'light':'dark'; render(); return; }
  if(t.dataset.send){ t.style.filter='brightness(1.4)'; setTimeout(()=>t.style.filter='',120); fire(t.dataset.send); return; }
  if(t.dataset.go){ go(t.dataset.go, {c:t.dataset.c||state.c, b:t.dataset.b||state.b}); return; }
  if(t.dataset.cat){ go('cat',{c:t.dataset.cat}); return; }
  if(t.dataset.brand){ const [c,b]=t.dataset.brand.split('|'); go('brand',{c,b}); return; }
  if(t.dataset.set){
    const i=+t.dataset.set;
    if(state.adding){ const st=D.sets[i]; SAVED.push({k:'set',r:i,n:st.b+' '+st.m,s:CATNAME[st.c]}); saveSaved(); go('home',{adding:false}); return; }
    go('remote',{idx:i}); return;
  }
  if(t.dataset.ac){
    const i=+t.dataset.ac;
    if(state.adding){ const a=D.acs[i]; SAVED.push({k:'ac',r:i,n:(a.m&&a.m[0])||a.b,s:'تكييف · '+a.b}); saveSaved(); go('home',{adding:false}); return; }
    loadAC(()=>go('ac',{ac:i})); return;
  }
  if(t.dataset.profile){ go('profile',{profile:t.dataset.profile}); return; }
});

/* deep link for screenshots: ?s=home|cat|brand|remote|ac|profile|settings */
(function(){
  const p=new URLSearchParams(location.search);
  const s=p.get('s');
  if(!s){ render(); return; }
  if(s==='cat') state.c=p.get('c')||'tv';
  if(s==='brand'){ state.c=p.get('c')||'tv'; state.b=p.get('b')||[...byCat[state.c].keys()][0]; }
  if(s==='remote') state.idx=+(p.get('i')||0);
  if(s==='ac') state.ac=+(p.get('i')||0);
  if(s==='profile') state.profile=p.get('id')||'daky';
  if(s==='scan'){ SCAN.cat=p.get('cat')||'tv'; SCAN.brand=p.get('b')||''; SCAN.idx=+(p.get('i')||0); SCAN.mode=p.get('mode')||'pwr'; SCAN.on=false; SCAN.name=p.get('n')||''; }
  if(p.get('theme')==='light') state.theme='light';
  if(p.get('font')) FONT=p.get('font');
  if(p.get('q')) state.q=p.get('q');
  state.screen=s; render();
})();
