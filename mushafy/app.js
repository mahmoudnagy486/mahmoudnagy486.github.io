const API='https://api.quran.com/api/v4';
const AR='٠١٢٣٤٥٦٧٨٩';
const ar=n=>String(n).replace(/[0-9]/g,d=>AR[+d]);
const esc=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));

let SU={};           // id -> name_arabic
let cur=Number(localStorage.getItem('mp.page')||308);
let busy=false;

async function chapters(){
  if(Object.keys(SU).length) return;
  const r=await fetch(API+'/chapters?language=ar'); const j=await r.json();
  j.chapters.forEach(c=>SU[c.id]=c.name_arabic);
}

async function qcfFamily(n){
  const fam='QCF'+n;
  if(document.getElementById('f'+n)) return document.fonts.check('100px '+fam,'ب')?fam:null;
  const st=document.createElement('style'); st.id='f'+n;
  st.textContent="@font-face{font-family:'"+fam+"';src:url('fonts/qcf/p"+n+".woff2') format('woff2');font-display:block}";
  document.head.appendChild(st);
  const r=await document.fonts.load('100px '+fam,'ب').catch(()=>[]);
  return r.length?fam:null;
}

async function pageLines(n){
  const key='mp.p'+n;
  const c=localStorage.getItem(key);
  if(c){ try{ return JSON.parse(c); }catch(e){} }
  const u=API+'/verses/by_page/'+n+'?words=true&per_page=60&word_fields=text_uthmani,code_v2,line_number&fields=juz_number&mushaf=1';
  const r=await fetch(u); const j=await r.json();
  const lines={}, qcf={}, order=[];
  let sura=0, juz=1;
  j.verses.forEach(v=>{
    const s=+v.verse_key.split(':')[0];
    if(!sura) sura=s;
    if(v.juz_number) juz=v.juz_number;
    v.words.forEach(w=>{
      const ln=w.line_number||1;
      if(!lines[ln]){ lines[ln]=[]; qcf[ln]=[]; order.push(ln); }
      lines[ln].push(w.text_uthmani||w.text);
      qcf[ln].push(w.code_v2||'');
    });
  });
  order.sort((a,b)=>a-b);
  const out={lines:order.map(k=>lines[k].join(' ')), gl:order.map(k=>qcf[k].join('')), sura, juz};
  try{ localStorage.setItem(key, JSON.stringify(out)); }catch(e){}
  return out;
}

const JUZW=['الأول','الثاني','الثالث','الرابع','الخامس','السادس','السابع','الثامن','التاسع','العاشر','الحادي عشر','الثاني عشر','الثالث عشر','الرابع عشر','الخامس عشر','السادس عشر','السابع عشر','الثامن عشر','التاسع عشر','العشرون','الحادي والعشرون','الثاني والعشرون','الثالث والعشرون','الرابع والعشرون','الخامس والعشرون','السادس والعشرون','السابع والعشرون','الثامن والعشرون','التاسع والعشرون','الثلاثون'];
const TASH=/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
const bare=s=>String(s||'').replace(TASH,'').replace(/^سورة\s+/,'').replace(/\s+/g,' ').trim();
const GOLD='#c8a03c', GREEN='#14532d';

function render(data, pageNo, fam){
  const pageEl=document.getElementById('page'), pg=document.getElementById('pg'), tx=document.getElementById('tx');
  const src = fam ? data.gl : data.lines;
  pg.classList.toggle('qcf', !!fam);
  if(fam){
    pg.innerHTML=src.map(l=>'<div class="lnwrap"><span class="ln">'+[...l].map(c=>'<span class="g">'+esc(c)+'</span>').join('')+'</span></div>').join('');
  } else {
    pg.innerHTML=src.map(l=>'<div class="lnwrap"><span class="ln">'+esc(l)+'</span></div>').join('');
  }
  pg.style.fontFamily = fam ? ("'"+fam+"',serif") : "'AmiriQuran',serif";
  const lns=[...pg.querySelectorAll('.ln')];
  const PW=pageEl.clientWidth;

  // هندسة البرواز المعتمد BF-1
  const M=6, G1=1, BW=11, TOPH=28, BOTH=28, INSET=7;
  const FB=M+G1+BW+1+INSET;
  const innerL=FB, innerR=PW-FB, base=innerR-innerL;

  pg.style.fontSize='100px';
  lns.forEach(e=>{e.style.lineHeight='100px'; e.style.wordSpacing='0px'; e.style.width='';});
  const CV=2000, cv=document.createElement('canvas'); cv.width=CV; cv.height=320;
  const cx=cv.getContext('2d'); cx.direction='rtl'; cx.textAlign='right'; cx.textBaseline='alphabetic';
  cx.font='100px '+(fam||'AmiriQuran'); cx.fillStyle='#000';
  const inks=lns.map(el=>{
    cx.clearRect(0,0,CV,320); cx.fillText(el.textContent,1900,230);
    const d=cx.getImageData(0,0,CV,320).data; let mn=1e9,mx=-1;
    for(let y=0;y<320;y++)for(let x=0;x<CV;x++){ if(d[(y*CV+x)*4+3]>40){ if(x<mn)mn=x; if(x>mx)mx=x; } }
    return {l:mn,r:mx,w:mx-mn};
  });
  const widest=inks.reduce((a,b)=>b.w>a.w?b:a);
  const advs=lns.map(e=>e.offsetWidth);
  const fs0=base*100/widest.w;
  const rOver=inks.map(k=>1900-k.r), lOver=inks.map((k,i)=>(1900-advs[i])-k.l);
  const minR=Math.min(...rOver)*fs0/100, minL=Math.min(...lOver)*fs0/100;
  const TWp=base+minR+minL;
  const fs=TWp*100/widest.w;
  const Xr=innerR+minR;
  const lh=1.75*fs, textH=lh*lns.length;

  const Mt=FB+TOPH+1+9, Mb=FB+BOTH+1+10;
  const H=Math.round(textH+Mt+Mb);
  pageEl.style.height=H+'px';
  tx.style.top=Mt+'px'; tx.style.right=(PW-Xr)+'px'; tx.style.width=TWp+'px'; tx.style.height=textH+'px';
  pg.style.fontSize=fs+'px';
  lns.forEach((el,i)=>{
    el.style.height=lh+'px'; el.style.lineHeight=lh+'px';
    if(fam){ el.style.width=TWp+'px'; return; }
    const w=inks[i].w*fs/100;
    const sp=[...el.textContent].filter(c=>c===' ').length;
    if(sp>0 && w<TWp-0.5){ el.style.wordSpacing=((TWp-w)/sp).toFixed(2)+'px'; }
  });

  // الهيدر: كارتوشان داخل الشريط، الخطوط الذهبية مستمرة
  const W=PW, topY=M+G1;
  const x0=M+G1, y0=M+G1, w0=W-2*(M+G1), h0=H-2*(M+G1);
  const ELLW=132, CAPW=96, GAP=20, CH=20, ryE=10;
  const gL=(w0-(ELLW+CAPW+GAP))/2;
  const cxE=x0+gL+ELLW/2, capRight=x0+w0-gL, cyE=topY+TOPH/2;
  const pcy=H-(M+G1+(BOTH-20)/2)-10;
  const cs=document.getElementById('cs'), cj=document.getElementById('cj'), pn=document.getElementById('pn');
  cs.style.top=cj.style.top=(y0+(TOPH-CH)/2)+'px';
  cs.style.height=cj.style.height=CH+'px'; cs.style.lineHeight=cj.style.lineHeight=CH+'px';
  cs.style.left=cxE+'px'; cs.style.width=ELLW+'px';
  cj.style.right=(W-capRight)+'px'; cj.style.width=CAPW+'px';
  cs.textContent='سورة '+bare(SU[data.sura]);
  cj.textContent='الجزء '+(JUZW[data.juz-1]||ar(data.juz));
  pn.style.left=(W/2)+'px'; pn.style.bottom=(M+G1+(BOTH-20)/2)+'px';
  pn.style.height='20px'; pn.style.lineHeight='20px'; pn.style.padding='0 2px';
  pn.textContent=ar(pageNo);

  // الإطار: نفس الـtile على العلوي والسفلي والجوانب
  const jw=CAPW, jh=CH, jx=capRight-CAPW, jy=cyE-jh/2;
  const defs='<pattern id="pt" width="12" height="12" patternUnits="userSpaceOnUse" y="0">'
    +'<rect width="12" height="12" fill="'+GREEN+'"/>'
    +'<path d="M6 1.6 L10.4 6 L6 10.4 L1.6 6 Z" fill="none" stroke="'+GOLD+'" stroke-width=".55" opacity=".85"/>'
    +'<circle cx="6" cy="6" r=".9" fill="'+GOLD+'" opacity=".9"/></pattern>';
  let geo='';
  geo+='<rect x="'+M+'" y="'+M+'" width="'+(W-2*M)+'" height="'+(H-2*M)+'" fill="none" stroke="'+GOLD+'" stroke-width="'+G1+'"/>';
  geo+='<rect x="'+x0+'" y="'+y0+'" width="'+w0+'" height="'+TOPH+'" fill="url(#pt)"/>';
  geo+='<rect x="'+x0+'" y="'+(y0+h0-BOTH)+'" width="'+w0+'" height="'+BOTH+'" fill="url(#pt)"/>';
  geo+='<rect x="'+x0+'" y="'+(y0+TOPH)+'" width="'+BW+'" height="'+(h0-TOPH-BOTH)+'" fill="url(#pt)"/>';
  geo+='<rect x="'+(x0+w0-BW)+'" y="'+(y0+TOPH)+'" width="'+BW+'" height="'+(h0-TOPH-BOTH)+'" fill="url(#pt)"/>';
  geo+='<rect x="'+(x0+BW)+'" y="'+(y0+TOPH)+'" width="'+(w0-2*BW)+'" height="'+(h0-TOPH-BOTH)+'" fill="none" stroke="'+GOLD+'" stroke-width=".9"/>';
  geo+='<ellipse cx="'+cxE+'" cy="'+cyE+'" rx="'+(ELLW/2)+'" ry="'+ryE+'" fill="'+GREEN+'" stroke="'+GOLD+'" stroke-width="1.3"/>';
  geo+='<ellipse cx="'+cxE+'" cy="'+cyE+'" rx="'+(ELLW/2-6)+'" ry="'+(ryE-3)+'" fill="none" stroke="'+GOLD+'" stroke-width=".5" opacity=".75"/>';
  geo+='<rect x="'+jx+'" y="'+jy+'" width="'+jw+'" height="'+jh+'" rx="'+(jh/2)+'" fill="'+GREEN+'" stroke="'+GOLD+'" stroke-width="1.1"/>';
  geo+='<ellipse cx="'+(W/2)+'" cy="'+pcy+'" rx="24" ry="10" fill="'+GREEN+'" stroke="'+GOLD+'" stroke-width="1.1"/>';
  const svg=document.querySelector('svg.frame');
  let d=svg.querySelector('defs'); if(!d){ d=document.createElementNS('http://www.w3.org/2000/svg','defs'); svg.appendChild(d); }
  d.innerHTML=defs;
  document.getElementById('geo').innerHTML=geo;
  svg.setAttribute('viewBox','0 0 '+W+' '+H);
  document.getElementById('lbl').textContent=ar(pageNo);
  window.__geo={cxE,capRight,gL,W,H,topY};
}

async function show(n){
  n=Math.max(1,Math.min(604,n));
  if(busy) return; busy=true;
  try{
    await chapters();
    const d=await pageLines(n);
    const fam=await qcfFamily(n);
    cur=n; localStorage.setItem('mp.page',n);
    render(d,n,fam);
    history.replaceState(null,'','?p='+n);
    pageLines(n+1).catch(()=>{});            // تحميل مسبق للصفحة اللي بعدها
  }catch(e){ console.error(e); }
  busy=false;
}

document.getElementById('next').onclick=()=>show(cur+1);
document.getElementById('prev').onclick=()=>show(cur-1);
document.getElementById('idx').onclick=async()=>{
  await chapters();
  const r=await fetch(API+'/chapters?language=ar'); const j=await r.json();
  document.getElementById('list').innerHTML=j.chapters.map(c=>
    '<a href="#" data-p="'+c.pages[0]+'">'+c.name_arabic+'<span>ص '+ar(c.pages[0])+'</span></a>').join('');
  document.getElementById('dr').classList.add('on');
};
document.getElementById('cl').onclick=()=>document.getElementById('dr').classList.remove('on');
document.getElementById('list').addEventListener('click',e=>{
  const a=e.target.closest('a'); if(!a) return; e.preventDefault();
  document.getElementById('dr').classList.remove('on'); show(+a.dataset.p);
});
let sx=0;
document.getElementById('screen').addEventListener('touchstart',e=>sx=e.touches[0].clientX,{passive:true});
document.getElementById('screen').addEventListener('touchend',e=>{
  const dx=e.changedTouches[0].clientX-sx;
  if(Math.abs(dx)>55) show(cur+(dx>0?-1:1));   // RTL: سحب لليمين = الصفحة اللي بعدها
},{passive:true});
window.addEventListener('resize',()=>{ const n=cur; Promise.all([pageLines(n),qcfFamily(n)]).then(([d,f])=>render(d,n,f)); });
const q=new URLSearchParams(location.search);
document.fonts.load('100px AmiriQuran').then(()=>document.fonts.load('700 16px Amiri')).then(()=>show(Number(q.get('p')||cur)));
