/* التلاوات: تحميل أوّلي ثم تشغيل من التخزين المحلي بلا إنترنت */
'use strict';
const AU = {
  reciters: [
    { id:'yasser', name:'ياسر الدوسري', mode:'ayah', base:'https://everyayah.com/data/Yasser_Ad-Dussary_128kbps/' },
    { id:'idris',  name:'إدريس أبكر',  mode:'surah', base:'https://cdn.mp3quran.net/audio/idrees-abkar/r1/' },
    { id:'zamil',  name:'ماجد الزامل', mode:'surah', base:'https://cdn.mp3quran.net/audio/majed-zamil/r1/' },
    { id:'alafasy', name:'مشاري العفاسي', mode:'ayah', base:'https://everyayah.com/data/Alafasy_128kbps/' },
    { id:'basit', name:'عبد الباسط عبد الصمد', mode:'ayah', base:'https://everyayah.com/data/Abdul_Basit_Murattal_192kbps/' },
    { id:'sudais', name:'عبد الرحمن السديس', mode:'ayah', base:'https://everyayah.com/data/Abdurrahmaan_As-Sudais_192kbps/' },
    { id:'shuraim', name:'سعود الشريم', mode:'ayah', base:'https://everyayah.com/data/Saood_ash-Shuraym_128kbps/' },
    { id:'maher', name:'ماهر المعيقلي', mode:'ayah', base:'https://everyayah.com/data/MaherAlMuaiqly128kbps/' },
    { id:'husary', name:'محمود خليل الحصري', mode:'ayah', base:'https://everyayah.com/data/Husary_128kbps/' },
    { id:'minshawi', name:'محمد صديق المنشاوي', mode:'ayah', base:'https://everyayah.com/data/Minshawy_Murattal_128kbps/' },
    { id:'shaatree', name:'أبو بكر الشاطري', mode:'ayah', base:'https://everyayah.com/data/Abu_Bakr_Ash-Shaatree_128kbps/' },
    { id:'hudhaify', name:'علي الحذيفي', mode:'ayah', base:'https://everyayah.com/data/Hudhaify_128kbps/' },
    { id:'ajamy', name:'أحمد بن علي العجمي', mode:'ayah', base:'https://everyayah.com/data/ahmed_ibn_ali_al_ajamy_128kbps/' },
    { id:'qahtani', name:'خالد القحطاني', mode:'ayah', base:'https://everyayah.com/data/Khaalid_Abdullaah_al-Qahtaanee_192kbps/' },
    { id:'ayyoub', name:'محمد أيوب', mode:'ayah', base:'https://everyayah.com/data/Muhammad_Ayyoub_128kbps/' },
    { id:'jibreel', name:'محمد جبريل', mode:'ayah', base:'https://everyayah.com/data/Muhammad_Jibreel_128kbps/' },
    { id:'juhani', name:'عبد الله الجهني', mode:'ayah', base:'https://everyayah.com/data/Abdullaah_3awwaad_Al-Juhaynee_128kbps/' },
    { id:'qatami', name:'ناصر القطامي', mode:'ayah', base:'https://everyayah.com/data/Nasser_Alqatami_128kbps/' },
    { id:'tablawi', name:'محمد الطبلاوي', mode:'ayah', base:'https://everyayah.com/data/Mohammad_al_Tablaway_128kbps/' },
    { id:'bukhatir', name:'صلاح بوخاطر', mode:'ayah', base:'https://everyayah.com/data/Salaah_AbdulRahman_Bukhatir_128kbps/' },
    { id:'salamah', name:'ياسر سلامة', mode:'ayah', base:'https://everyayah.com/data/Yaser_Salamah_128kbps/' }
  ],
  reciter: localStorage.getItem('hifzy.reciter') || 'yasser',
  player: null, list: [], idx: 0, repeat: 'off', rate: 1,
  perAyah: 1, loops: 1, gap: 600, _played: 0, _loops: 0, onTrack: null,
  busy: null, db: null
};
const pad3 = n => String(n).padStart(3,'0');
function auReciter(id){ return AU.reciters.find(r=>r.id===(id||AU.reciter)) || AU.reciters[0]; }
function auUrl(reciterId, surah, ayah){
  const r = auReciter(reciterId);
  return r.mode==='ayah' ? r.base+pad3(surah)+pad3(ayah)+'.mp3' : r.base+pad3(surah)+'.mp3';
}
function auKey(reciterId, surah, ayah){ return auReciter(reciterId).mode==='ayah' ? reciterId+':'+surah+':'+ayah : reciterId+':'+surah; }

/* ---------- IndexedDB ---------- */
function auDB(){
  if(AU.db) return Promise.resolve(AU.db);
  return new Promise((res,rej)=>{
    const rq = indexedDB.open('hifzy-audio', 1);
    rq.onupgradeneeded = () => {
      const db = rq.result;
      if(!db.objectStoreNames.contains('files')) db.createObjectStore('files');
    };
    rq.onsuccess = () => { AU.db = rq.result; res(AU.db); };
    rq.onerror = () => rej(rq.error);
  });
}
async function auPut(key, blob, meta){
  const db = await auDB();
  return new Promise((res,rej)=>{
    const tx = db.transaction('files','readwrite');
    tx.objectStore('files').put({blob, size: blob.size, meta: meta||null, at: Date.now()}, key);
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
async function auGet(key){
  const db = await auDB();
  return new Promise((res,rej)=>{
    const tx = db.transaction('files','readonly');
    const rq = tx.objectStore('files').get(key);
    rq.onsuccess = () => res(rq.result||null);
    rq.onerror = () => rej(rq.error);
  });
}
async function auDel(prefix){
  const db = await auDB();
  return new Promise((res,rej)=>{
    const tx = db.transaction('files','readwrite');
    const st = tx.objectStore('files');
    const rq = st.openCursor();
    rq.onsuccess = () => {
      const c = rq.result;
      if(!c) return;
      if(c.key.indexOf(prefix)===0) c.delete();
      c.continue();
    };
    tx.oncomplete = res; tx.onerror = () => rej(tx.error);
  });
}
async function auList(){
  const db = await auDB();
  return new Promise((res,rej)=>{
    const out = [];
    const tx = db.transaction('files','readonly');
    const rq = tx.objectStore('files').openCursor();
    rq.onsuccess = () => {
      const c = rq.result;
      if(!c){ res(out); return; }
      out.push({key: c.key, size: (c.value&&c.value.size)||0, meta:(c.value&&c.value.meta)||null});
      c.continue();
    };
    rq.onerror = () => rej(rq.error);
  });
}
async function auTotal(){ const l = await auList(); return l.reduce((a,x)=>a+x.size,0); }
async function auHas(key){ return !!(await auGet(key)); }

/* ---------- طابور التحميل ---------- */
async function auDownload(items, onProgress){
  const state = {done:0, total:items.length, bytes:0, cancelled:false, errors:0};
  const queue = items.slice();
  const worker = async () => {
    while(queue.length && !state.cancelled){
      const it = queue.shift();
      try{
        if(await auHas(it.key)){ state.done++; state.bytes += (await auGet(it.key)).size; onProgress && onProgress(state); continue; }
        const res = await fetch(it.url, {cache:'no-store'});
        if(!res.ok) throw new Error('HTTP '+res.status);
        const blob = await res.blob();
        await auPut(it.key, blob, it.meta);
        state.bytes += blob.size;
      }catch(e){ state.errors++; }
      state.done++;
      onProgress && onProgress(state);
    }
  };
  await Promise.all([worker(),worker(),worker()]);
  return state;
}
async function auSizeOf(items){
  let bytes = 0, unknown = 0;
  const chunk = 6;
  for(let i=0;i<items.length;i+=chunk){
    const part = items.slice(i,i+chunk);
    await Promise.all(part.map(async it=>{
      try{
        const r = await fetch(it.url, {method:'HEAD'});
        const n = +(r.headers.get('content-length')||0);
        if(n) bytes += n; else unknown++;
      }catch(e){ unknown++; }
    }));
  }
  return {bytes, unknown};
}

/* ---------- المشغّل ---------- */
function auAudio(){
  if(!AU.player){
    AU.player = new Audio();
    AU.player.preload = 'auto';
    AU.player.addEventListener('ended', auEnded);
    AU.player.addEventListener('timeupdate', ()=>{ if(AU.onTime) AU.onTime(AU.player); });
  }
  return AU.player;
}
async function auPlayList(list, startIdx){
  AU.list = list.slice();
  AU.idx = startIdx||0;
  AU._played = 0; AU._loops = 0;
  await auPlayIdx(AU.idx);
}
/* تشغيل متواصل: تكرار الآية n مرة، ثم اللي بعدها، ولما المقطع يخلص يتكرر كله loops مرة */
function auEnded(){
  const it = AU.list[AU.idx];
  if(!it){ auStop(); return; }
  AU._played++;
  const per = Math.max(1, AU.perAyah||1), loops = Math.max(1, AU.loops||1);
  const gap = Math.max(0, (AU.gap||0))*1000;
  if(per > 1 && AU._played < per){
    setTimeout(()=>{ const a=auAudio(); if(!a.src) return; a.currentTime=0; a.play().catch(()=>{}); }, gap);
    return;
  }
  AU._played = 0;
  if(AU.idx + 1 < AU.list.length){
    setTimeout(()=>auPlayIdx(AU.idx+1), gap);
    return;
  }
  AU._loops++;
  if(loops > 1 && AU._loops < loops){
    setTimeout(()=>auPlayIdx(0), gap);
    return;
  }
  if(AU.repeat === 'all'){ auPlayIdx(0); return; }
  auStop();
}
async function auPlayIdx(i){
  if(i<0 || i>=AU.list.length){ auStop(); return; }
  if(AU._played && i!==AU.idx) AU._played=0;
  AU.idx = i;
  const it = AU.list[i];
  const rec = await auGet(it.key);
  const a = auAudio();
  a.src = rec ? URL.createObjectURL(rec.blob) : it.url;
  a.playbackRate = AU.rate;
  try{ await a.play(); auNative('start', it); }catch(e){ if(AU.onError) AU.onError('تعذّر التشغيل'); }
  if(AU.onTrack) AU.onTrack(it, i, AU.list.length);
  if(window.savePos && it && it.surah && it.ayah) savePos(it.surah, it.ayah);
}
function auToggle(){
  const a = auAudio();
  if(!a.src) return false;
  if(a.paused){ a.play(); auNative('start', AU.list[AU.idx]); } else { a.pause(); auNative('pause'); }
  return !a.paused;
}
function auResume(){ const a=auAudio(); if(a.src){ a.play(); auNative('start', AU.list[AU.idx]); } }
function auPause(){ const a=auAudio(); if(a.src){ a.pause(); auNative('pause'); } }
function auNext(){ if(AU.idx+1 < AU.list.length) auPlayIdx(AU.idx+1); else { if(AU.repeat==='all') auPlayIdx(0); else auStop(); } }
function auPrev(){ if(AU.idx>0) auPlayIdx(AU.idx-1); }
function auStop(){ const a = auAudio(); a.pause(); a.removeAttribute('src'); AU.list=[]; AU.idx=0; auNative('stop'); if(AU.onTrack) AU.onTrack(null); }
function auSeek(sec){ const a=auAudio(); try{ a.currentTime=sec; }catch(e){} }
function auRate(r){ AU.rate=r; auAudio().playbackRate=r; }
function auIsPlaying(){ return AU.player && !AU.player.paused; }
/* تشغيل في الخلفية: نخبّر الغلاف الأندرويدي عشان يشغّل خدمة وإشعار تحكم */
function auNative(kind, it){
  if(!window.HifzyNative) return;
  try{
    if(kind==='start'&&window.HifzyNative.audioStarted){
      const nm=(typeof surahName==='function'&&it)?surahName(it.surah):'';
      window.HifzyNative.audioStarted(nm?('سورة '+nm+' · آية '+it.ayah):'حفظي', 'حفظي — تلاوة');
    } else if(kind==='pause'&&window.HifzyNative.audioPaused) window.HifzyNative.audioPaused();
    else if(kind==='stop'&&window.HifzyNative.audioStopped) window.HifzyNative.audioStopped();
  }catch(e){}
}

/* قائمة الآيات لنطاق: سورة/من/إلى، بالمشغّل الحالي */
function auItemsFor(reciterId, surah, from, to){
  const r = auReciter(reciterId);
  const out = [];
  if(r.mode==='surah'){
    out.push({key: auKey(reciterId,surah,1), url: auUrl(reciterId,surah,1), surah, ayah:from, to, meta:{surah, from, to, whole:true}});
    return out;
  }
  for(let a=from;a<=to;a++) out.push({key: auKey(reciterId,surah,a), url: auUrl(reciterId,surah,a), surah, ayah:a, meta:{surah, ayah:a}});
  return out;
}
