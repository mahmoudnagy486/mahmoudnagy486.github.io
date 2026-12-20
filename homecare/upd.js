/* تحديثات: محتوى + APK + إيقاف/استكمال + رجوع */
window.UPD=(function(){
 var BASE="https://mahmoudnagy486.github.io/homecare/";
 var MAN=BASE+"update.json";
 var ST={man:null,busy:false,msg:"",got:0,total:0,phase:"",err:""};
 function ls(k,d){ try{ var v=localStorage.getItem(k); return v?JSON.parse(v):d; }catch(e){ return d; } }
 function ss(k,v){ try{ localStorage.setItem(k,JSON.stringify(v)); }catch(e){} }
 function num(n){ var d="٠١٢٣٤٥٦٧٨٩"; n=String(n); var o=""; for(var i=0;i<n.length;i++){ var c=n.charAt(i); var k="0123456789".indexOf(c); o+=(k>=0?d.charAt(k):c); } return o; }
 function kb(b){ if(!b) return ""; return num(Math.round(b/1024))+" كيلو"; }
 function el(id){ return document.getElementById(id); }

 /* ---------- sha256 ---------- */
 function sha256(str){
  function rr(n,x){ return (n>>>x)|(n<<(32-x)); }
  var K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
  var H=[0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
  var bytes=[]; for(var i=0;i<str.length;i++){ var c=str.charCodeAt(i); if(c<128) bytes.push(c); else if(c<2048){ bytes.push(192|(c>>6),128|(c&63)); } else { bytes.push(224|(c>>12),128|((c>>6)&63),128|(c&63)); } }
  var l=bytes.length*8; bytes.push(0x80);
  while(bytes.length%64!==56) bytes.push(0);
  for(var i=7;i>=0;i--) bytes.push((l/Math.pow(2,i*8))&255);
  var w=new Array(64);
  for(var off=0;off<bytes.length;off+=64){
   for(var i=0;i<16;i++) w[i]=(bytes[off+i*4]<<24)|(bytes[off+i*4+1]<<16)|(bytes[off+i*4+2]<<8)|bytes[off+i*4+3];
   for(var i=16;i<64;i++){ var s0=rr(w[i-15],7)^rr(w[i-15],18)^(w[i-15]>>>3); var s1=rr(w[i-2],17)^rr(w[i-2],19)^(w[i-2]>>>10); w[i]=(w[i-16]+s0+w[i-7]+s1)|0; }
   var a=H[0],b=H[1],c=H[2],d=H[3],e=H[4],f=H[5],g=H[6],h=H[7];
   for(var i=0;i<64;i++){
    var S1=rr(e,6)^rr(e,11)^rr(e,25); var ch=(e&f)^((~e)&g); var t1=(h+S1+ch+K[i]+w[i])|0;
    var S0=rr(a,2)^rr(a,13)^rr(a,22); var mj=(a&b)^(a&c)^(b&c); var t2=(S0+mj)|0;
    h=g; g=f; f=e; e=(d+t1)|0; d=c; c=b; b=a; a=(t1+t2)|0;
   }
   H[0]=(H[0]+a)|0; H[1]=(H[1]+b)|0; H[2]=(H[2]+c)|0; H[3]=(H[3]+d)|0; H[4]=(H[4]+e)|0; H[5]=(H[5]+f)|0; H[6]=(H[6]+g)|0; H[7]=(H[7]+h)|0;
  }
  var out=""; for(var i=0;i<8;i++){ var x=(H[i]>>>0).toString(16); while(x.length<8) x="0"+x; out+=x; }
  return out;
 }
 /* ---------- تخزين الباكيدجات ---------- */
 function idb(cb){
  try{
   var r=window.indexedDB.open("homecare",1);
   r.onupgradeneeded=function(e){ var db=e.target.result; if(!db.objectStoreNames.contains("packs")) db.createObjectStore("packs"); };
   r.onsuccess=function(e){ cb(e.target.result); };
   r.onerror=function(){ cb(null); };
  }catch(e){ cb(null); }
 }
 function packGet(key,cb){ idb(function(db){ if(!db) return cb(null); try{ var t=db.transaction("packs","readonly").objectStore("packs").get(key); t.onsuccess=function(){ cb(t.result||null); }; t.onerror=function(){ cb(null); }; }catch(e){ cb(null); } }); }
 function packPut(key,val,cb){ idb(function(db){ if(!db) return cb&&cb(false); try{ var tx=db.transaction("packs","readwrite"); tx.objectStore("packs").put(val,key); tx.oncomplete=function(){ cb&&cb(true); }; tx.onerror=function(){ cb&&cb(false); }; }catch(e){ cb&&cb(false); } }); }

 /* ---------- تحميل المحتوى المخزّن ودمجه ---------- */
 function mergeInto(pack){
  try{
   if(!pack) return 0;
   var n=0;
   if(pack.rec && window.RECIPES){ for(var i=0;i<pack.rec.length;i++){ var r=pack.rec[i]; var f=-1; for(var j=0;j<RECIPES.length;j++){ if(RECIPES[j].id===r.id){ f=j; break; } } if(f>=0) RECIPES[f]=r; else RECIPES.push(r); n++; } }
   if(pack.faults && window.FAULTS){ for(var i=0;i<pack.faults.length;i++){ var r=pack.faults[i]; var f=-1; for(var j=0;j<FAULTS.length;j++){ if(FAULTS[j].id===r.id){ f=j; break; } } if(f>=0) FAULTS[f]=r; else FAULTS.push(r); n++; } }
   return n;
  }catch(e){ return 0; }
 }
 function boot(cb){
  packGet("cur",function(p){
   var n=mergeInto(p);
   ST.applied=n;
   packGet("prev",function(q){ ST.hasPrevPack=!!q; if(cb) cb(); });
  });
 }


 /* ---------- HTTP (نيتف لو موجود، وإلا XHR) ---------- */
 var HTTP={}, hid=1;
 function get(url,cb){
  if(window.ANDROID && ANDROID.httpGet){
   var id=hid++; HTTP[id]=cb;
   try{ ANDROID.httpGet(url,id); }catch(e){ cb("net",""); }
   return;
  }
  var x=new XMLHttpRequest();
  x.open("GET",url+"?t="+Date.now(),true); x.timeout=15000;
  x.onload=function(){ if(x.status===200) cb("",x.responseText); else cb("HTTP "+x.status,""); };
  x.onerror=x.ontimeout=function(){ cb("net",""); };
  try{ x.send(); }catch(e){ cb("net",""); }
 }
 function onHttp(id,body,err){ var f=HTTP[id]; if(f){ delete HTTP[id]; f(err||"",body||""); } }

 /* ---------- الشبكة ---------- */
 function fetchMan(cb){
  get(MAN,function(err,txt){
   if(err){ ST.err="مفيش نت"; cb(null); return; }
   try{ ST.man=JSON.parse(txt); ST.err=""; }catch(e){ ST.err="ملف التحديث بايظ"; }
   cb(ST.man);
  });
 }
 function dlPack(url,size,cb){
  ST.phase="content"; ST.got=0; ST.total=size||0; paint();
  get(url,function(err,txt){
   if(err){ cb("فشل التنزيل",null); return; }
   ST.got=(txt?txt.length:0); ST.total=ST.total||ST.got; cb(null,txt);
  });
 }
 /* ---------- عمليات ---------- */
 function updContent(){
  if(ST.busy) return; ST.busy=true; ST.msg="بيدوّر على تحديث المحتوى…"; paint();
  fetchMan(function(man){
   if(!man || !man.cver){ ST.busy=false; ST.msg=ST.err||"مفيش تحديث"; paint(); return; }
   var cur=ls("cver","0");
   if(man.cver===cur){ ST.busy=false; ST.msg="المحتوى محدّث بالفعل"; paint(); return; }
   var p=(man.packs&&man.packs[0])||null;
   if(!p){ ST.busy=false; ST.msg="مفيش باكيدج في الملف"; paint(); return; }
   ST.msg="بنزّل المحتوى ("+kb(p.size)+")…"; paint();
   dlPack(p.url,p.size,function(err,txt){
    if(err){ ST.busy=false; ST.msg=err; paint(); return; }
    var h="";
    try{ h=sha256(txt); }catch(e){ h=""; }
    if(p.sha256 && h && h.toLowerCase()!==String(p.sha256).toLowerCase()){ ST.busy=false; ST.msg="الملف مش سليم (التحقق فشل)"; paint(); return; }
    var obj=null;
    try{ obj=JSON.parse(txt); }catch(e){ ST.busy=false; ST.msg="المحتوى بايظ"; paint(); return; }
    packGet("cur",function(old){
     if(old) packPut("prev",old,function(){});
     packPut("cur",obj,function(ok){
      if(!ok){ ST.busy=false; ST.msg="مش قادر أحفظ المحتوى"; paint(); return; }
      ss("cver",man.cver);
      var n=mergeInto(obj);
      ST.busy=false; ST.msg="اتحدّث المحتوى ("+num(n)+" حاجة) — اقفل التطبيق وافتحه تاني";
      paint();
     });
    });
   });
  });
 }
 function rollbackContent(){
  packGet("prev",function(q){
   if(!q){ ST.msg="مفيش نسخة محتوى قديمة"; paint(); return; }
   packGet("cur",function(cur){ if(cur) packPut("prev",cur,function(){}); packPut("cur",q,function(){ ST.msg="رجعت لنسخة المحتوى القديمة — اقفل وافتح"; paint(); }); });
  });
 }

 /* ---------- APK ---------- */
 function hasNative(){ return !!(window.ANDROID && window.ANDROID.start); }
 function updApk(){
  var man=ST.man, a=man&&man.app;
  if(!a||!a.url){ ST.msg="مفيش رابط نسخة"; paint(); return; }
  if(!hasNative()){ ST.msg="التنزيل شغال في تطبيق الأندرويد بس"; paint(); return; }
  try{ ANDROID.saveCurrent(); }catch(e){}
  ST.msg="بنزّل النسخة ("+kb(a.size)+")…"; ST.phase="apk"; paint();
  try{ ANDROID.start(a.url); }catch(e){ ST.msg="مش قادر أبدأ التنزيل"; paint(); }
 }
 function onProg(got,total,state){
  ST.got=got; ST.total=total; ST.phase="apk"; ST.pstate=state;
  if(state==="done"){ ST.msg="التنزيل خلص — دوس ركّب"; }
  else if(state==="pause"){ ST.msg="متوقف مؤقتاً"; }
  else if(state==="cancel"){ ST.msg="اتلغى"; }
  else if(state==="error"){ ST.msg="التنزيل وقف — جرّب تاني"; }
  paint();
 }

 /* ---------- واجهة ---------- */
 function pct(){ if(!ST.total) return 0; return Math.min(100,Math.round(ST.got*100/ST.total)); }
 function paint(){
  var box=el("updyn"); if(!box) return;
  var man=ST.man, h="";
  var cver=ls("cver",window.APPVER||"—");
  h+='<div class="updbox"><div class="updhead"><b>تحديثات المحتوى</b><span class="tag">نسخة المحتوى: '+num(cver)+'</span></div>';
  h+='<p class="updnote">الوصفات والأعطال والصور — من غير ما تنزّل التطبيق تاني. أي باكيدج بيتحقق منه قبل ما يتركب.</p>';
  if(man && man.packs && man.packs.length){
   for(var i=0;i<man.packs.length;i++){ var p=man.packs[i];
    h+='<div class="updrow"><div class="t"><b>'+esc(p.n||"محتوى")+'</b><small>'+esc(p.d||"")+'</small></div><div class="s"><span class="sz">'+kb(p.size)+'</span></div></div>';
   }
  }
  h+='<div style="display:flex;gap:8px;margin-top:10px">'+pill("حدّث المحتوى","UPD.updContent()",1)+pill("رجوع","UPD.rollbackContent()",0)+'</div>';
  if(ST.msg) h+='<p class="updnote" style="margin-top:8px">'+esc(ST.msg)+'</p>';
  if(ST.busy && ST.total){ h+=bar(); }
  h+='</div>';

  var a=man&&man.app;
  h+='<div class="updbox"><div class="updhead"><b>تحديث كامل</b></div>';
  h+='<p class="updnote">التطبيق نفسه — بينزّل وتركّبه فوق القديم، وشغلك (المخزون والهيستوري) بيفضل زي ما هو.</p>';
  if(a){ h+='<div class="updrow"><div class="t"><b>خدمات المنزل '+esc(a.ver||"")+'</b><small>'+esc(a.size?kb(a.size):"")+'</small></div><div class="s"><span class="sz">'+esc(a.ver||"")+'</span></div></div>'; }
  if(ST.phase==="apk" && (ST.pstate==="run"||ST.pstate==="pause"||ST.got)){ h+=bar(); }
  h+='<div style="display:flex;margin-top:10px">'+pill((ST.pstate==="pause"?"كمّل التنزيل":"نزّل النسخة"),"UPD.updApk()",1)+'</div>';
  h+='<div style="display:flex;gap:8px;margin-top:8px">'+pill("وقّف","UPD.pauseApk()",0)+pill("إلغاء","UPD.cancelApk()",0)+'</div>';
  h+='<div style="display:flex;gap:8px;margin-top:8px">'+pill("ركّب النسخة","UPD.installApk()",0)+pill("رجوع للسابقة","UPD.installPrev()",0)+'</div>';
  h+='</div>';
  box.innerHTML=h;
 }
 function pill(t,fn,primary){
  return '<span role="button" tabindex="0" onclick="'+fn+'" style="flex:1;text-align:center;box-sizing:border-box;border-radius:12px;padding:11px 6px;font-size:13px;font-weight:700;cursor:pointer;'+(primary?'background:var(--brand);color:#fff':'background:var(--card);color:var(--ink);border:1px solid var(--line)')+'">'+t+'</span>';
 }
 function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;"); }
 function bar(){ var p=pct(); return '<div style="margin-top:8px"><div style="height:8px;background:#efe7db;border-radius:6px;overflow:hidden"><div style="height:8px;width:'+p+'%;background:var(--brand)"></div></div><div class="updnote" style="margin-top:4px">'+num(p)+'٪ — '+kb(ST.got)+(ST.total?(" من "+kb(ST.total)):"")+'</div></div>'; }

 return {
  boot:boot, paint:paint, fetchMan:fetchMan,
  updContent:updContent, rollbackContent:rollbackContent, updApk:updApk,
  onProg:onProg, onHttp:onHttp,
  pauseApk:function(){ try{ if(ST.pstate==="pause") ANDROID.resume(); else ANDROID.pause(); }catch(e){} },
  cancelApk:function(){ try{ ANDROID.cancel(); }catch(e){} },
  installApk:function(){ try{ ANDROID.installUpdate(); }catch(e){ ST.msg="مش قادر أفتح المثبّت"; paint(); } },
  installPrev:function(){ try{ if(!ANDROID.hasPrev()){ ST.msg="مفيش نسخة سابقة محفوظة"; paint(); return; } ANDROID.installPrev(); }catch(e){} },
  info:function(){ try{ return ANDROID.appInfo(); }catch(e){ return "{}"; } }
 };
})();
