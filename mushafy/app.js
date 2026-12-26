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
  const RR=1.6,RW=2.2,GAP=0.8,HB=28,MX=13,PB=18;
  const SX=RR+RW/2+GAP, outer=RR+RW/2+MX;
  const innerL=outer, innerR=PW-outer, base=innerR-innerL;
  pg.style.fontSize='100px';
  lns.forEach(e=>{e.style.lineHeight='100px'; e.style.wordSpacing='0px'});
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
  const Mt=SX+HB+0.8+10, Mb=PB+16, H=Math.round(textH+Mt+Mb);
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
  // الهيدر
  const cs=document.getElementById('cs'), cj=document.getElementById('cj'), pn=document.getElementById('pn');
  cs.style.top=SX+'px'; cs.style.height=HB+'px'; cs.style.lineHeight=HB+'px';
  cj.style.top=SX+'px'; cj.style.height=HB+'px'; cj.style.lineHeight=HB+'px';
  cs.textContent='سُورَةُ '+(SU[data.sura]||'');
  cj.textContent='الْجُزْءُ '+ar(data.juz);
  pn.style.bottom='8px'; pn.style.height=PB+'px'; pn.style.lineHeight=PB+'px';
  pn.textContent=ar(pageNo);
  // الإطار: خط أحمر واحد + شريط أخضر فوق + خط ذهبي تحته
  const W=PW, iw=W-2*SX;
  document.getElementById('geo').innerHTML=
    '<rect x="'+RR+'" y="'+RR+'" width="'+(W-2*RR)+'" height="'+(H-2*RR)+'" fill="none" stroke="#a8231f" stroke-width="'+RW+'"/>'+
    '<rect x="'+SX+'" y="'+SX+'" width="'+iw+'" height="'+HB+'" fill="#14532d"/>'+
    '<rect x="'+SX+'" y="'+(SX+HB)+'" width="'+iw+'" height="0.8" fill="#c8a03c"/>';
  document.querySelector('svg.frame').setAttribute('viewBox','0 0 '+W+' '+H);
  document.getElementById('lbl').textContent=ar(pageNo);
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
