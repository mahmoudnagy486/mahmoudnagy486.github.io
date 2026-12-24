(function(){
"use strict";
var D = {}; // loaded full records
var loading = {};
window.D = D;

/* ---------- helpers ---------- */
function $(s){ return document.querySelector(s); }
function esc(s){ return String(s==null?"":s).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;"); }
var AR = ["٠","١","٢","٣","٤","٥","٦","٧","٨","٩"];
function num(n){ return String(n).replace(/[0-9]/g, function(d){ return AR[+d]; }); }
function plur(n, one, two, few, many){
 if(n===1) return one;
 if(n===2) return two;
 if(n>=3 && n<=10) return num(n)+" "+few;
 return num(n)+" "+many;
}
function ls(k, v){
 try{
 if(v===undefined){ var s=localStorage.getItem(k); return s?JSON.parse(s):null; }
 localStorage.setItem(k, JSON.stringify(v)); return v;
 }catch(e){ return null; }
}
function loadScript(src, cb){
 if(loading[src]){ loading[src].push(cb); return; }
 loading[src]=[cb];
 var s=document.createElement("script");
 s.src=src;
 s.onload=function(){ var q=loading[src]; loading[src]=null; for(var i=0;i<q.length;i++) q[i](); };
 s.onerror=function(){ var q=loading[src]; loading[src]=null; for(var i=0;i<q.length;i++) q[i](true); };
 document.head.appendChild(s);
}
var _subOf=null, _nameOf=null;
function subOfImg(name){
 if(!_subOf){
 _subOf={}; _nameOf={};
 var ds=(window.INDEX&&window.INDEX.dishes)||[];
 for(var i=0;i<ds.length;i++){ if(ds[i].img){ _subOf[ds[i].img]=ds[i].sub; _nameOf[ds[i].img]=ds[i].n; } }
 }
 return _subOf[name]||"";
}
function artByName(name){
 var n=(_nameOf&&_nameOf[name])||"";
 if(/كيك|بسكويت|كوكيز|براوني|تارت|مهلبية|موس/.test(n)) return "gharbi";
 if(/عصير|شيك|سموذي|كوكتيل|قمر الدين|خشاف|سوبيا/.test(n)) return "cold";
 if(/شوربة/.test(n)) return "soup";
 if(/سمك|جمبري|بوري|سردين|تونة|كابوريا/.test(n)) return "fish";
 if(/سلطة/.test(n)) return "salad";
 if(/ساندوتش|سندوتش|توست/.test(n)) return "sand";
 if(/رز |محشي|ورق عنب/.test(n)) return "rice";
 if(/مكرونة|بشاميل/.test(n)) return "oven";
 if(/فطير|فطائر|معجن|سمبوسة|رقاق|عيش/.test(n)) return "pastry";
 if(/بطاطس/.test(n)) return "veg";
 if(/بيض|أومليت|عجة/.test(n)) return "breakfast";
 if(/شاي|قهوة|سحلب|ينسون|كركديه|بابونج|زنجبيل|حلبة|مرمية|شمر/.test(n)) return "hot";
 if(/مخلل|طرشي/.test(n)) return "pickle";
 if(/مشوي|كباب|كفتة|شيش|ريش/.test(n)) return "meat";
 return "";
}
function subLabel(id){
 var C=(window.INDEX&&window.INDEX.cats)||[], G=(window.INDEX&&window.INDEX.groups)||[], i, j;
 for(i=0;i<C.length;i++) for(j=0;j<C[i].subs.length;j++) if(C[i].subs[j].id===id) return C[i].subs[j].n;
 for(i=0;i<G.length;i++) for(j=0;j<G[i].subs.length;j++) if(G[i].subs[j].id===id) return G[i].subs[j].n;
 return "";
}
function imgSrc(name){
 var ok=false, l=(window.INDEX&&window.INDEX.imgs)||[];
 for(var i=0;i<l.length;i++){ if(l[i]===name){ ok=true; break; } }
 if(ok) return "img/"+name+".webp";
 var D=window.DISHART||{};
 var art=D[artByName(name)]||D[subOfImg(name)];
 if(art) return art;
 return "img/_none.webp";
}
function fmtTime(m){
 if(m<60) return num(m)+" دقيقة";
 var h=Math.floor(m/60), r=m%60;
 return num(h)+" ساعة"+(r?(" و"+num(r)+" د"):"");
}

/* ---------- icons ---------- */
var IC = {
 home:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20a1 1 0 0 1-1 1h-4v-6H9v6H5a1 1 0 0 1-1-1z"/></svg>',
 pot:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h16v6a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4z"/><path d="M2 11h2M20 11h2M8 6c0-1 1-1.5 1-2.5M12 6c0-1 1-1.5 1-2.5M16 6c0-1 1-1.5 1-2.5"/></svg>',
 wrench:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M20.5 4.5a5 5 0 0 1-6.6 6.6l-7.4 7.4a2 2 0 0 1-2.8-2.8l7.4-7.4a5 5 0 0 1 6.6-6.6l-2.6 2.6 1.4 1.4z"/></svg>',
 basket:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9h16l-1.6 9a2 2 0 0 1-2 1.6H7.6a2 2 0 0 1-2-1.6z"/><path d="M8 9 11 3M16 9 13 3"/></svg>',
 gear:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M3 7h9M17 7h4M3 17h4M12 17h9"/><circle cx="14.5" cy="7" r="2.6"/><circle cx="8.5" cy="17" r="2.6"/></svg>',
 search:'<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m16.5 16.5 4 4"/></svg>',
 back:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
 backk:'<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
 house:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 10.5 12 4l8 6.5V20H4z"/><path d="M10 20v-5h4v5"/></svg>',
 bolt:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M13 2 4.5 13.5H11l-1 8.5 8.5-11.5H12z"/></svg>',
 drop:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s6 6.6 6 10.4A6 6 0 0 1 6 13.4C6 9.6 12 3 12 3z"/></svg>',
 tools:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14.5 3.5 20 9l-2 2-5.5-5.5z"/><path d="M13 8 4 17v3h3l9-9"/></svg>',
 shield:'<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3l7 2.5v5.5c0 4.6-3 8-7 10-4-2-7-5.4-7-10V5.5z"/><path d="m8.5 12 2.5 2.5 4.5-4.5"/></svg>'
};

/* ---------- nav ---------- */
function nav(active){
 var items=[["home","home","الرئيسية"],["cook","pot","المطبخ"],["maint","wrench","الصيانة"],["ing","basket","الموجود"],["buy","basket","شراء"]];
 var h='<div class="nav">';
 for(var i=0;i<items.length;i++){
 var k=items[i][0], ic=items[i][1];
 h+='<div class="'+(k===active?"on":"")+'" onclick="location.hash=\'#/'+k+'\'">'+IC[ic]+'<span>'+items[i][2]+'</span></div>';
 }
 return h+'</div>';
}
function topbar(sub){
 return '<div class="top"><div class="logo">'+IC.house+'</div><div><div class="brandname">خدمات المنزل</div><div class="brandsub">'+(sub||"البيت كله في إيدك")+'</div></div><div class="spacer"></div><div class="iconbtn" onclick="location.hash=\'#/set\'">'+IC.gear+'</div></div>';
}
function pageTop(title, sub, backHash){
 var b = backHash ? '<div class="iconbtn" style="margin-right:0;margin-left:6px" onclick="location.hash=\''+backHash+'\'">'+IC.backk+'</div>' : '';
 return '<div class="top">'+b+'<div><div class="brandname">'+esc(title)+'</div><div class="brandsub">'+esc(sub||"")+'</div></div><div class="spacer"></div><div class="iconbtn" onclick="location.hash=\'#/s\'">'+IC.search+'</div></div>';
}

/* ---------- data access ---------- */
function idx(){ return window.INDEX || {dishes:[],cats:[],groups:[],faults:[]}; }
function needIndex(cb){ if(window.INDEX) return cb(); loadScript("data/index.js", cb); }

function dishById(id){
 var a=idx().dishes;
 for(var i=0;i<a.length;i++) if(a[i].id===id) return a[i];
 return null;
}
function faultById(id){
 var a=idx().faults;
 for(var i=0;i<a.length;i++) if(a[i].id===id) return a[i];
 return null;
}
function withDish(id, cb){
 if(D[id]) return cb(D[id]);
 var d=dishById(id);
 if(!d) return cb(null);
 loadScript("data/d/"+d.cat+".js", function(){
 if(D[id]) return cb(D[id]);
 cb(null);
 });
}
function withFault(id, cb){
 if(D[id]) return cb(D[id]);
 var f=faultById(id);
 if(!f) return cb(null);
 loadScript("data/m/"+f.g+".js", function(){
 if(D[id]) return cb(D[id]);
 cb(null);
 });
}

/* ---------- today ---------- */
function todayKey(){ var d=new Date(); return d.getFullYear()+"-"+(d.getMonth()+1)+"-"+d.getDate(); }
function seedFor(str){ var s=0; for(var i=0;i<str.length;i++) s=(s*31+str.charCodeAt(i))%100000; return s; }
function todayPicks(){
 var list=idx().dishes.filter(function(d){ return d.cat==="daily"; });
 if(!list.length) list=idx().dishes;
 var seed=seedFor(todayKey());
 var picks=[], used={};
 for(var k=0;k<3 && picks.length<3;k++){
 var i=(seed+k*37+k*k*11)%list.length;
 var guard=0;
 while(used[list[i].id] && guard<list.length){ i=(i+1)%list.length; guard++; }
 used[list[i].id]=1; picks.push(list[i]);
 }
 return picks;
}

/* ---------- views ---------- */
function vHome(){
 needIndex(function(){
 var picks=todayPicks();
 var myIng=stockKeys();
 var last=ls("last")||[];
 var h=topbar();
 h+='<div class="hello"><h1>البيت محتاج إيه النهاردة؟</h1><p>اطبخ حاجة، أو صلّح حاجة بإيدك — كل حاجة شغالة من غير نت.</p></div>';
 h+='<div class="search"><span style="color:var(--muted)">'+IC.search+'</span><input id="q" placeholder="اكتب اسم أكلة أو عطل… (كشري، الحوض بيرشح)" onkeydown="if(event.key===\'Enter\'){location.hash=\'#/s/\'+encodeURIComponent(this.value)}"></div>';

 h+='<div class="sec"><div class="sech"><h2>اطبخ إيه النهاردة؟</h2><em>اقتراح النهاردة</em></div><div class="today">';
 h+='<h3>٣ حاجات تنفع النهاردة</h3><p>بتتغير كل يوم — مش نفس الحاجات كل مرة.</p>';
 for(var i=0;i<picks.length;i++){
 var p=picks[i];
 h+='<div class="trow" onclick="location.hash=\'#/d/'+p.id+'\'"><div class="tthumb" style="background-image:url(\''+imgSrc(p.img)+'\')"></div>'
 +'<div class="tt"><h4>'+esc(p.n)+'</h4><span>'+fmtTime(p.prep+p.cook)+' · لأفراد بيتك ('+num(hh())+')'+'</span></div><div class="go">‹</div></div>';
 }
 if(myIng.length){
 var can=canCook(myIng).slice(0,1);
 if(can.length){
 h+='<div class="hr"></div><h3 style="font-size:13.5px">وعلى اللي عندك في البيت</h3>'
 +'<p>عندك '+esc(myIng.slice(0,4).join("، "))+' — تقدر تعمل '+esc(can[0].d.n)+'.</p>'
 +'<button class="btn" onclick="location.hash=\'#/ing\'">شوف كل اللي تعمله</button>';
 }
 } else {
 h+='<div class="hr"></div><p>سجّل اللي عندك في البيت وأقولك تطبخ إيه.</p>'
 +'<button class="btn ghost" onclick="location.hash=\'#/ing\'">عندك إيه في البيت؟</button>';
 }
 h+='</div></div>';

 h+='<div class="sec"><div class="sech"><h2>الموجود بالمنزل</h2><em>'+(myIng.length? num(myIng.length)+' حاجة عندك':'سجّل اللي عندك')+'</em></div>';
 h+='<div class="acc" onclick="location.hash=\'#/ing\'" style="margin-bottom:0"><div class="h"><div class="ic" style="background:var(--olivesoft);color:var(--olive)">'+IC.basket+'</div><h3>الموجود بالمنزل</h3><div class="n">'+(myIng.length? num(myIng.length):'ابدأ')+'</div></div><div class="chips"><span class="chip">لحوم وفراخ</span><span class="chip">مجمدات</span><span class="chip">خضار</span><span class="chip">فاكهة</span><span class="chip">ألبان وأجبان</span><span class="chip">بقوليات وحبوب</span><span class="chip">توابل وبهارات</span><span class="chip">زيوت وصلصات</span><span class="chip">معلبات ومخللات</span><span class="chip">مكسرات</span><span class="chip">مخبوزات وحلويات</span><span class="chip">مشروبات وأعشاب</span><span class="chip">أساسيات</span></div></div></div>';

 h+='<div class="sec"><div class="sech"><h2>المطبخ</h2><em>'+num(idx().dishes.length)+' وصفة</em></div>';
 h+='<div class="acc" onclick="location.hash=\'#/cook\'"><div class="h"><div class="ic" style="background:var(--brandsoft);color:var(--brand)">'+IC.pot+'</div><h3>طبخ وحلويات</h3><div class="n">'+num(idx().dishes.length)+'</div></div><div class="chips">';
 var cats=idx().cats;
 for(var c=0;c<cats.length;c++){ h+='<span class="chip">'+esc(cats[c].n)+' <b>'+num(cats[c].c)+'</b></span>'; }
 h+='</div></div></div>';

 h+='<div class="sec"><div class="sech"><h2>الصيانة والتصليح</h2><em>'+num(idx().faults.length)+' عطل</em></div>';
 h+='<div class="acc" onclick="location.hash=\'#/fix\'" style="margin-bottom:10px"><div class="h"><div class="ic" style="background:var(--brandsoft);color:var(--brand)">'+IC.search+'</div><h3>دوّر على عطل جهازك</h3><div class="n">الجهاز + العطل</div></div><div class="chips"><span class="chip">غسالة · مش بتعصر</span><span class="chip">بوتاجاز · مش بيولع</span><span class="chip">تلاجة · مش بتبرد</span><span class="chip">حوض · بيرشح</span></div></div>';
 h+='<div class="acc" onclick="location.hash=\'#/online\'" style="margin-bottom:10px"><div class="h"><div class="ic" style="background:var(--olivesoft);color:var(--olive)">'+IC.pot+'</div><h3>أونلاين — ابعت صورة</h3><div class="n">اختياري</div></div><div class="chips"><span class="chip">محتاج نت</span><span class="chip">صوّر العطل</span><span class="chip">ترتيب الخطوات</span><span class="chip">القطعة والمقاس</span><span class="chip">الصور مش بتتحفظ في التطبيق</span></div></div>';
 h+='<div class="acc" onclick="location.hash=\'#/maint\'"><div class="h"><div class="ic" style="background:var(--olivesoft);color:var(--olive)">'+IC.wrench+'</div><h3>صلّح بإيدك</h3><div class="n">'+num(idx().faults.length)+'</div></div><div class="chips">';
 var gs=idx().groups;
 for(var g=0;g<gs.length;g++){ h+='<span class="chip">'+esc(gs[g].n)+' <b>'+num(gs[g].c)+'</b></span>'; }
 h+='</div></div></div>';

 if(last.length){
 h+='<div class="sec"><div class="sech"><h2>آخر اللي فتحته</h2><em>محفوظ</em></div>';
 for(var L=0;L<last.length && L<3;L++){
 var it=last[L];
 if(it.t==="d"){ h+='<div class="row" onclick="location.hash=\'#/d/'+it.id+'\'"><div class="thumb" style="background-image:url(\''+imgSrc(it.img)+'\')"></div><div class="txt"><h3>'+esc(it.n)+'</h3><div class="meta">'+esc(it.s||"")+'</div></div></div>'; }
 else { h+='<div class="row" onclick="location.hash=\'#/f/'+it.id+'\'"><div class="thumb" style="background:var(--olivesoft)"></div><div class="txt"><h3>'+esc(it.n)+'</h3><div class="meta">'+esc(it.s||"")+'</div></div></div>'; }
 }
 h+='</div>';
 }
 h+='<div style="padding:14px 15px 0 15px;font-size:11px;color:var(--muted);text-align:center">كل حاجة جوه التطبيق — مفيش نت ولا تنزيل.</div>';
 paint(h,"home");
 });
}

function canCook(ing){
 var out=[], list=idx().dishes, sets=[], i, j, t, m;
 if(!ing) ing=stockKeys();
 for(m=0;m<ing.length;m++){
 var v=String(ing[m]||"").trim();
 if(v) sets.push(ingVars(v));
 }
 for(i=0;i<list.length;i++){
 var d=list[i], have=0, miss=[], kk=d.keys||[];
 for(j=0;j<kk.length;j++){
 var k=nm(kk[j]), found=false;
 for(m=0;m<sets.length && !found;m++){
 var set=sets[m];
 for(t=0;t<set.length;t++){
 var a=set[t];
 if(!a || a.length<3) continue;
 if(k.indexOf(a)>=0){ found=true; break; }
 }
 }
 if(found) have++; else miss.push(kk[j]);
 }
 if(have>0) out.push({d:d, have:have, miss:miss, score:have*10-miss.length});
 }
 out.sort(function(a,b){ return b.score-a.score; });
 return out;
}

function vCook(){
 needIndex(function(){
 var h=pageTop("المطبخ","أكل البيت بالمقادير والخطوات","#/home");
 var cats=idx().cats;
 for(var c=0;c<cats.length;c++){
 var cat=cats[c];
 h+='<div class="sec"><div class="acc"><div class="h"><div class="ic" style="background:var(--brandsoft);color:var(--brand)">'+IC.pot+'</div><h3>'+esc(cat.n)+'</h3><div class="n">'+num(cat.c)+'</div></div><div class="chips">';
 for(var s=0;s<cat.subs.length;s++){
 var sub=cat.subs[s];
 h+='<span class="chip" onclick="location.hash=\'#/c/'+cat.id+'/'+sub.id+'\'">'+esc(sub.n)+' <b>'+num(sub.c)+'</b></span>';
 }
 h+='</div></div></div>';
 }
 paint(h,"cook");
 });
}

function vCat(catId, subId){
 needIndex(function(){
 var cat=null, i;
 for(i=0;i<idx().cats.length;i++) if(idx().cats[i].id===catId) cat=idx().cats[i];
 if(!cat) return location.hash="#/cook";
 var subName="كل الأكل";
 for(i=0;i<cat.subs.length;i++) if(cat.subs[i].id===subId) subName=cat.subs[i].n;
 var list=idx().dishes.filter(function(d){ return d.cat===catId && (!subId || subId==="all" || d.sub===subId); });
 var h=pageTop(subName, num(list.length)+" أكلة · بالعامية وبالمقادير","#/cook");
 h+='<div class="sec">';
 if(!list.length) h+='<div class="empty">مفيش حاجة هنا لسه — بس فيه أكل تاني كتير في المطبخ.</div>';
 for(i=0;i<list.length;i++){
 var d=list[i];
 h+='<div class="row" onclick="location.hash=\'#/d/'+d.id+'\'"><div class="thumb" style="background-image:url(\''+imgSrc(d.img)+'\')"></div>'
 +'<div class="txt"><h3>'+esc(d.n)+'</h3><div class="meta">'+(d.guide?esc(subLabel(d.sub)):('تحضير '+fmtTime(d.prep)+(d.cook?' · طهي '+fmtTime(d.cook):' · من غير طهي')+' · على عدد أفراد بيتك ('+num(hh())+')'))+'</div>' 
 +(d.level?('<span class="tag'+(d.level==="سهلة"?"":" g")+'">'+esc(d.level)+'</span>'):"")+'</div></div>';
 }
 h+='</div>';
 paint(h,"cook");
 });
}

function vDish(id){
 needIndex(function(){
 withDish(id, function(d){
 if(!d) return location.hash="#/cook";
 var h='<div class="hero"'+(d.guide?' style="background:#4a3226;height:112px"':'')+'>'+(d.guide?'':'<img src="'+imgSrc(d.img)+'" alt="">')+'<div class="back" onclick="history.back()">'+IC.back+'</div>'
 +'<div class="ov"><h1>'+esc(d.n)+'</h1><p>'+esc(subLabel(d.sub))+'</p></div></div>';
 if(!d.guide){
 h+='<div class="stat"><div><b>'+fmtTime(d.prep)+'</b><i>تحضير</i></div><div><b>'+(d.cook?fmtTime(d.cook):'من غير طهي')+'</b><i>طهي</i></div>'
 +'<div><b>'+num(hh())+'</b><i>أفراد بيتك</i></div><div><b>'+esc(d.level||"سهلة")+'</b><i>الصعوبة</i></div></div>';
 }
 h+='<div class="body">';
 if(d.ings&&d.ings.length){
 h+='<h4 class="blk"><span class="dot"></span>المقادير</h4><div style="font-size:11px;color:var(--muted);margin:-2px 0 6px">زي ما الوصفة كتباها — تحت بتظبط الكمية على أفراد بيتك.</div><div class="ing">';
 for(var i=0;i<d.ings.length;i++) h+='<div><span>'+esc(d.ings[i][0])+'</span><span>'+esc(d.ings[i][1])+'</span></div>';
 h+='</div>';
 }
 h+='<h4 class="blk"><span class="dot"></span>'+(d.guide?"النقط":"الخطوات")+'</h4><div class="steps">';
 for(var s=0;s<d.steps.length;s++) h+='<div class="step"><div class="n">'+num(s+1)+'</div><p>'+esc(d.steps[s])+'</p></div>';
 h+='</div>';
 if(d.tip) h+='<h4 class="blk"><span class="dot"></span>نصيحة من المطبخ</h4><div class="tip">'+esc(d.tip)+'</div>';
 if(d.swap) h+='<h4 class="blk"><span class="dot"></span>ناقصك حاجة من دي؟</h4><div class="warn">'+esc(d.swap)+'</div>';
 if(!d.guide){ h+='<h4 class="blk"><span class="dot"></span>الطبخ والهيستوري</h4>'+cookBox(d); }
 h+='<div class="src">المصدر: '+esc(d.src||"وصفات البيت المصرية")+(d.guide?"":" — الأوقات تقريبية حسب نارك وفرنك.")+'</div>';
 h+='<div style="height:16px"></div></div>';
 paint(h,"cook");
 remember({t:"d", id:d.id, n:d.n, s:fmtTime(d.prep+d.cook)+" · على عدد أفراد بيتك "+num(hh()), img:d.img});
 });
 });
}

var QUICK=["بيض","طماطم","بصل","بطاطس","رز","مكرونة","دقيق","لبن","جبنة","فراخ","لحمة مفرومة","تونة","فول","عدس","خضار","بتنجان","كوسة","فلفل","ثوم","سكر"];
var INGACT=-1, INGL=[], INGMAP=null, CATOPEN=0;

function ingMap(){
 if(INGMAP) return INGMAP;
 INGMAP={};
 var L=window.INGR||[];
 for(var i=0;i<L.length;i++){
 var e=L[i], all=[e.n].concat(e.a||[]);
 for(var j=0;j<all.length;j++){ INGMAP[nm(all[j])]=all; }
 }
 return INGMAP;
}
function ingVars(v){
 var m=ingMap(), g=m[nm(String(v).trim())];
 if(!g) return [nm(String(v).trim())];
 var out=[];
 for(var i=0;i<g.length;i++) out.push(nm(g[i]));
 if(out.indexOf(nm(String(v).trim()))<0) out.push(nm(String(v).trim()));
 return out;
}
var INGPOP={"فراخ":1,"فاصوليا":2,"فلفل":3,"فول":4,"بيض":5,"طماطم":6,"بصل":7,"بطاطس":8,"لبن":9,"جبنة":10,"رز":11,"مكرونة":12,"لحمة":13,"لحمة مفرومة":14,"دقيق":15,"سكر":16,"زيت":17,"ثوم":18,"كوسة":19,"بتنجان":20,"بامية":21,"ملوخية":22,"عدس":23,"حمص":24,"تونة":25,"سردين":26,"جمبري":27,"سبانخ":28,"كرنب":29,"جزر":30,"خيار":31,"ليمون":32,"زبادي":33,"زبدة":34,"سمنة":35,"عسل":36,"شاي":37,"قهوة":38,"موز":39,"تفاح":40,"برتقال":41,"مشروم":42,"ذرة":43,"بسلة":44,"شوفان":45,"خميرة":46,"كمون":47,"قرفة":48,"ملح":49,"خل":50,"طحينة":51,"صلصة":52,"عيش":53,"مكسرات":54,"لوز":55,"سمسم":56,"شوكولاتة":57,"بقدونس":58,"كزبرة":59,"نعناع":60,"شبت":61,"قرنبيط":62,"بنجر":63,"قرع":64,"أفوكادو":65,"مانجو":66,"فراولة":67,"عنب":68,"رمان":69,"تمر":70,"قشطة":71,"كريمة":72,"حلوم":73,"موتزاريلا":74,"رومي":75};
function ingPop(n){ var r=INGPOP[n]; return r? (320-r*3) : 0; }
function ingSearch(q){
 q=nm(q).replace(/\s+/g," ").trim();
 if(!q) return [];
 var L=window.INGR||[], out=[];
 for(var i=0;i<L.length;i++){
 var e=L[i], n=nm(e.n), sc=0, via="";
 if(n.indexOf(q)===0) sc=1000-n.length;
 else if(n.indexOf(q)>0) sc=600-n.length;
 else if(q.length>=2) {
 var A=e.a||[];
 for(var j=0;j<A.length;j++){
 var p=nm(A[j]);
 if(p.indexOf(q)===0){ sc=900-p.length; via=A[j]; break; }
 if(p.indexOf(q)>0){ sc=500-p.length; via=A[j]; break; }
 }
 }
 if(sc>0){ sc+=ingPop(e.n); out.push({e:e,sc:sc,via:via}); }
 }
 out.sort(function(a,b){ return b.sc-a.sc; });
 var res=[];
 for(var k=0;k<out.length && k<10;k++) res.push({e:out[k].e, via:out[k].via});
 return res;
}
var CATOPEN={"خضار":1,"لحوم وفراخ":1};
var RESQ="";
function ingSelHTML(){
 var saved=stockKeys();
 var h='<div class="sech" style="margin-top:12px"><h2>الموجود عندك</h2><em>'+(saved.length? num(saved.length)+' '+arPl(saved.length,'مكوّن','مكوّنين','مكوّنات','مكوّن'):'لسه فاضي')+'</em></div>';
 if(!saved.length) return h+'<div style="font-size:12.5px;color:var(--muted);margin-bottom:6px">علّم على اللي عندك من الأقسام تحت، أو اكتب اسمه فوق.</div>';
 h+='<div class="chips">';
 var st=stockAll();
 for(var i=0;i<saved.length;i++){
  var qq=st[saved[i]]? arNum(st[saved[i]][0])+" "+esc(st[saved[i]][1]) : "";
  h+='<span class="chip on" onclick="APP.delIng('+i+')">'+ingImg(saved[i])+esc(saved[i])+(qq? ' <b style="font-weight:700">'+qq+'</b>':'')+' ✕</span>';
 }
 h+='</div><div style="display:flex;justify-content:space-between;align-items:center;margin:6px 0 2px"><span style="font-size:12px;color:var(--brand);cursor:pointer" onclick="APP.clearIng()">امسح الاختيار</span><span style="font-size:12px;color:var(--brand);cursor:pointer" onclick="location.hash=\'#/buy\'">اشتريت حاجة؟ ضيفها ←</span></div>';
 return h;
}
function ingSuggest(){
 var saved=stockKeys();
 if(!saved.length) return [];
 var all=canCook(saved), out=[];
 for(var i=0;i<all.length;i++){ if(all[i].miss.length<=1) out.push(all[i]); }
 out.sort(function(a,b){
 if(a.miss.length!==b.miss.length) return a.miss.length-b.miss.length;
 return b.have-a.have;
 });
 return out;
}
var MONTHS=["يناير","فبراير","مارس","أبريل","مايو","يونيو","يوليو","أغسطس","سبتمبر","أكتوبر","نوفمبر","ديسمبر"];
function arNum(x){
 var n=Math.round((x||0)*100)/100;
 var t=String(n);
 if(t.indexOf(".")>=0){ t=t.replace(/0+$/,"").replace(/\.$/,""); }
 return num(t);
}
function todayAr(){
 var d=new Date();
 return num(d.getDate())+" "+MONTHS[d.getMonth()];
}
function hh(){ var v=ls("hh"); v=parseInt(v,10); return (v>=1&&v<=20)? v : 4; }
function stockAll(){
 var s=ls("stock");
 if(!s){
  var old=ls("ing")||[], o={};
  for(var i=0;i<old.length;i++){
   var e=ingByName(old[i]);
   o[old[i]]=[e?(e.p||1):1, e?e.u:"عدد"];
  }
  s=o; ls("stock",s);
 }
 return s||{};
}
function stockKeys(){ var s=stockAll(), k=[]; for(var n in s) if(s[n] && s[n][0]>0) k.push(n); return k; }
function stockSet(n,q,u){
 var s=stockAll();
 if(!q || q<=0){ delete s[n]; }
 else { s[n]=[Math.round(q*100)/100, u||(s[n]?s[n][1]:"عدد")]; }
 ls("stock",s);
}
function stockAdd(n,q,u){
 var s=stockAll(), cur=s[n]?s[n][0]:0;
 var uu=u||(s[n]?s[n][1]:((ingByName(n)||{}).u||"عدد"));
 s[n]=[Math.round((cur+q)*100)/100, uu];
 ls("stock",s);
}
function stockQty(n){ var s=stockAll(); return s[n]? s[n][0] : 0; }
function stockUnit(n){ var s=stockAll(); return s[n]? s[n][1] : ((ingByName(n)||{}).u||"عدد"); }
function dishNeed(d, servings){
 var keys=d.keys||[], out=[], k;
 for(k=0;k<keys.length;k++){
  var key=keys[k], e=ingByName(key);
  var base=e? (e.q||0.08) : 0.1, u=e? e.u : "كيلو";
  var amt=Math.round(base*servings*100)/100;
  if(amt<=0) amt=0.01;
  out.push({n:key, q:amt, u:u});
 }
 return out;
}
function cookDish(id, servings, amts){
 withDish(id, function(d){
  if(!d) return;
  var need=amts||dishNeed(d, servings), s=stockAll(), took=[], short=[], less=[], i;
  for(i=0;i<need.length;i++){
   var it=need[i];
   if(!it || !(it.q>0)) continue;
   var have=s[it.n]?s[it.n][0]:0;
   if(have<=0){ short.push(it.n); continue; }
   var use=Math.min(have, it.q);
   if(it.q>have) less.push([it.n, have, it.u]);
   s[it.n]=[Math.round((have-use)*100)/100, s[it.n][1]];
   if(s[it.n][0]<=0) delete s[it.n];
   took.push([it.n, use, it.u]);
  }
  ls("stock", s);
  var h=ls("hist")||[];
  h.unshift({t:Date.now(), n:d.n, id:d.id, s:servings, x:took, sh:short, l:less, day:todayAr()});
  ls("hist", h.slice(0,100));
  var box=document.getElementById("cookbox");
  if(box) box.innerHTML=cookBoxResult(d, servings, took, short, less);
  a11y(box);
 });
}
function cookBoxResult(d, servings, took, short, less){
 var h='<div style="background:#fff;border:1px solid #eee7dd;border-radius:14px;padding:12px">';
 h+='<div style="font-weight:800;font-size:14.5px;margin-bottom:6px">اتسجلت: '+esc(d.n)+' — '+num(servings)+' أفراد</div>';
 if(took && took.length){
  h+='<div style="font-size:12.5px;color:var(--muted);margin-bottom:4px">اتشال من الموجود:</div><div class="chips">';
  for(var i=0;i<took.length;i++) h+='<span class="chip">'+esc(took[i][0])+' −'+arNum(took[i][1])+' '+esc(took[i][2])+'</span>';
  h+='</div>';
 } else {
  h+='<div style="font-size:12.5px;color:var(--muted)">مفيش حاجة اتشالت من الموجود.</div>';
 }
 if(less && less.length){
  h+='<div style="font-size:12px;color:var(--brand);margin:8px 0 4px">الكمية اللي كتبتها أكتر من اللي عندك — شلت المتاح بس:</div><div class="chips">';
  for(var l=0;l<less.length;l++) h+='<span class="chip" style="border-style:dashed">'+esc(less[l][0])+' عندك '+arNum(less[l][1])+' '+esc(less[l][2])+'</span>';
  h+='</div>';
 }
 if(short && short.length){
  h+='<div style="font-size:12.5px;color:var(--brand);margin:8px 0 4px">مش عندك، محتاج تشتريه:</div><div class="chips">';
  for(var j=0;j<short.length;j++) h+='<span class="chip" style="border-style:dashed">'+esc(short[j])+'</span>';
  h+='</div>';
 }
 h+='<div style="display:flex;gap:8px;margin-top:10px">'
  +'<button class="btn ghost" style="flex:1;padding:9px 0;font-size:13px" onclick="location.hash=\'#/hist\'">شوف الهيستوري</button>'
  +'<button class="btn ghost" style="flex:1;padding:9px 0;font-size:13px" onclick="location.hash=\'#/ing\'">الموجود بالمنزل</button>'
  +'</div></div>';
 return h;
}
function cookBox(d){
 var n=hh(), need=dishNeed(d,n), h='', i;
 h+='<div id="cookbox" style="margin-top:14px"><div style="background:#fff;border:1px solid #eee7dd;border-radius:14px;padding:13px">'
  +'<div style="font-weight:800;font-size:15px;margin-bottom:3px">هتطبخ دي؟</div>'
  +'<div style="font-size:12px;color:var(--muted);line-height:1.8;margin-bottom:8px">عدّل الكمية جنب كل مكوّن على اللي هتستخدمه فعلًا — اللي تكتبه هو اللي هيتشال من الموجود.</div>';
 if(!need.length){
  h+='<div style="font-size:12.5px;color:var(--brand);line-height:1.8">الوصفة دي ملهاش مقادير متسجلة في المخزون — هتتسجل في الهيستوري من غير خصم.</div>';
 } else {
  for(i=0;i<need.length;i++){
   var it=need[i], have=stockQty(it.n);
   h+='<div style="display:flex;align-items:center;gap:7px;padding:8px 0;border-top:1px solid var(--line)">'
    +'<span style="flex:0 0 24px">'+ingImg(it.n)+'</span>'
    +'<b style="flex:1;min-width:0;font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(it.n)+'</b>'
    +'<input id="ck_'+i+'" type="text" inputmode="decimal" value="'+arNum(it.q)+'" aria-label="كمية '+esc(it.n)+'" style="width:56px;flex:0 0 56px;padding:6px;border:1px solid #e3d9cb;border-radius:9px;text-align:center;font-size:13px;font-family:inherit;background:#fff">'
    +'<span style="font-size:11px;color:var(--muted);flex:0 0 auto;min-width:32px">'+esc(it.u)+'</span>'
    +'<span style="font-size:10.5px;flex:0 0 auto;font-weight:700;white-space:nowrap;color:'+(have>0?'var(--olive)':'var(--brand)')+'">'+(have>0?('عندك '+arNum(have)):'ناقص')+'</span>'
    +'</div>';
  }
  h+='<div style="font-size:12px;color:var(--muted);margin-top:9px">المقادير محسوبة على <b id="servn" style="color:var(--brand)">'+num(n)+'</b> أفراد — عدد أفراد بيتك من الإعدادات · <span style="color:var(--brand);cursor:pointer" onclick="location.hash=\'#/set\'">تغيير</span><br><span style="color:var(--brand);cursor:pointer" onclick="APP.servReset(\''+d.id+'\')">رجّع مقادير الوصفة</span></div>';
 }
 h+='<button class="btn" style="width:100%;padding:13px 0;margin-top:11px;font-size:15px" onclick="APP.cook(\''+d.id+'\')">هتطبخ دي</button>';
 h+='</div></div>';
 return h;
}
var INGMAPN=null;
function ingByName(n){
 if(!INGMAPN){ INGMAPN={}; var L=window.INGR||[]; for(var i=0;i<L.length;i++) INGMAPN[L[i].n]=L[i]; }
 return INGMAPN[n]||null;
}
function ingImg(n, icon, big){
 var p=(window.INGPIC&&INGPIC[n])||"";
 var sz=big? 40:22;
 if(p) return '<img class="ii" src="img/p/'+p+'" alt="" width="'+sz+'" height="'+sz+'" loading="lazy" style="border-radius:'+(big?9:5)+'px;object-fit:cover">';
 var e=ingByName(n), ic=icon||(e?e.i:"");
 if(ic) return '<img class="ii" src="img/i/'+ic+'.svg" alt="" width="'+sz+'" height="'+sz+'">';
 var ch=String(n||"").replace(/[^\u0621-\u064A]/g,"").charAt(0)||"؟";
 return '<span class="ingl">'+esc(ch)+'</span>';
}
function ingRows(res){
 var h='';
 if(!res.length) return h;
 for(var r=0;r<res.length && r<15;r++){
 var x=res[r], d=x.d;
 var tagTxt = x.miss.length? ("ناقصك: "+x.miss.join("، ")) : "عندك كل حاجة";
 var missHtml = x.miss.length? ("ناقصك: "+x.miss.map(function(mn){ return ingImg(mn)+esc(mn); }).join("، ")) : "عندك كل حاجة";
 h+='<div class="row" onclick="location.hash=\'#/d/'+d.id+'\'"><div class="thumb" style="background-image:url(\''+imgSrc(d.img)+'\')"></div>'
 +'<div class="txt"><h3>'+esc(d.n)+'</h3><div class="meta">'+fmtTime(d.prep+d.cook)+' · لأفراد بيتك ('+num(hh())+')</div>'
 +'<span class="tag'+(x.miss.length?" g":"")+'">'+missHtml+'</span></div></div>';
 }
 return h;
}
function ingResHTML(){
 var saved=stockKeys();
 if(!saved.length) return '<div class="tip" style="margin-top:10px">سجّل اللي عندك من الأقسام تحت، وأنا أقولك تعمل إيه — مش هقولك «مش لاقي».</div>';
 var res=ingSuggest();
 var shown=res;
 if(RESQ){ shown=res.filter(function(x){ return (x.d.n||"").indexOf(RESQ)>=0 || (x.miss.join(" ")).indexOf(RESQ)>=0; }); }
 var h='<div class="sech" style="margin-top:14px"><h2>أكلات تعملها باللي عندك</h2><em>'+num(res.length)+' '+arPl(res.length,'أكلة','أكلتين','أكلات','أكلة')+'</em></div>';
 h+='<div class="search" style="margin:0 0 9px 0"><span style="color:var(--muted)">'+IC.search+'</span><input id="qres" value="'+esc(RESQ)+'" placeholder="دوّر في الاقتراحات… (مكرونة · فراخ)" oninput="APP.resQ(this.value)"></div>';
 h+='<div id="rlist">';
 if(!res.length){
 var near=canCook(saved).slice(0,2);
 h+='<div class="warn">مفيش وصفة جاهزة بالحاجات دي. أقرب حاجة: '+(near.length?esc(near[0].d.n):"—")+(near[1]?(' · '+esc(near[1].d.n)):'')+'</div>';
 h+=ingRows(near);
 } else if(!shown.length){
 h+='<div class="warn">مفيش اقتراح بالاسم ده. أقرب حاجة: '+esc(res[0].d.n)+'</div>'+ingRows(res.slice(0,2));
 } else {
 h+=ingRows(shown);
 }
 h+='</div>';
 return h;
}
function ingCatHTML(){
 var L=window.INGR||[], cats=window.INGCATS||[], saved=stockKeys(), h='';
 for(var c=0;c<cats.length;c++){
 var items=[], on=0, k;
 for(k=0;k<L.length;k++){ if(L[k].c!==cats[c]) continue; items.push(L[k]); if(saved.indexOf(L[k].n)>=0) on++; }
 if(!items.length) continue;
 var open=!!CATOPEN[cats[c]];
 h+='<div class="acc" style="margin-bottom:8px"><div class="h" onclick="APP.catToggle(\''+esc(cats[c])+'\')"><div class="ic" style="background:var(--brandsoft);color:var(--brand)">'+IC.basket+'</div><h3>'+esc(cats[c])+'</h3><div class="n">'+(on? num(on)+' مختار' : num(items.length))+'</div></div>';
 if(open){
 h+='<div class="chips">';
 for(k=0;k<items.length;k++){
 var sel=saved.indexOf(items[k].n)>=0;
 h+='<span class="chip'+(sel?" on":"")+'" onclick="APP.pickName(\''+items[k].n+'\')">'+ingImg(items[k].n, items[k].i)+esc(items[k].n)+(sel?" ✓":"")+'</span>';
 }
 h+='</div>';
 }
 h+='</div>';
 }
 return h;
}
function ingSug(q){
 var box=document.getElementById("sg"); if(!box) return;
 INGACT=-1;
 if(!nm(q||"").trim()){ INGL=[]; box.innerHTML=''; return; }
 INGL=ingSearch(q);
 var saved=stockKeys(), h='';
 for(var i=0;i<INGL.length;i++){
 var it=INGL[i], nmn=it.e.n, on=saved.indexOf(nmn)>=0;
 h+='<span class="chip'+(on?" on":"")+'" data-i="'+i+'" onclick="APP.pick('+i+')">'+ingImg(nmn, it.e.i)+esc(nmn)+(it.via? ' <span style="opacity:.55;font-size:11px">('+esc(it.via)+')</span>':'')+'</span>';
 }
 if(!INGL.length) h='<span style="font-size:12px;color:var(--muted)">مفيش مكوّن بالاسم ده — دوس Enter وأنا هضيفه زي ما كتبته.</span> ';
 h+='<span class="chip" style="border-style:dashed" onclick="APP.pickFree()">+ '+esc(q)+'</span>';
 box.innerHTML=h;
 a11y(box);
}
function ingKey(e){
 var k=e.key;
 if(k==="ArrowDown"||k==="ArrowUp"){
 if(!INGL.length) return true;
 if(k==="ArrowDown") INGACT=(INGACT+1)%INGL.length;
 else INGACT=(INGACT<=0? INGL.length-1 : INGACT-1);
 var box=document.getElementById("sg");
 if(box){
 var cs=box.querySelectorAll("[data-i]");
 for(var i=0;i<cs.length;i++){
 cs[i].className = ((+cs[i].getAttribute("data-i"))===INGACT)? "chip on":"chip";
 }
 }
 return false;
 }
 if(k==="Enter"||k==="Tab"){
 if(INGACT>=0 && INGL[INGACT] && INGL[INGACT].e){ addIng(INGL[INGACT].e.n); return false; }
 if(k==="Enter"){
 var el=document.getElementById("qi");
 if(el && el.value && el.value.trim()){ addIng(el.value); return false; }
 }
 return true;
 }
 if(k==="Escape"){
 var b=document.getElementById("sg"); if(b) b.innerHTML='';
 INGL=[]; INGACT=-1; return false;
 }
 return true;
}
function ingRefresh(){
 var c=document.getElementById("cat");
 if(c){ c.innerHTML=ingCatStockHTML(); a11y(c); }
 var sg=document.getElementById("sg"); if(sg) sg.innerHTML='';
 INGL=[]; INGACT=-1;
 var el=document.getElementById("qi");
 if(el){ el.value=''; el.focus(); }
}
function addIng(v){
 v=String(v||"").trim(); if(!v) return;
 if(stockQty(v)>0){ ingRefresh(); return; }
 var e=ingByName(v);
 stockAdd(v, e? (e.p||1) : 1, e? e.u : "عدد");
 ingRefresh();
}
function vIng(q0){
 needIndex(function(){
 INGOPEN={};
 var saved=stockKeys();
 var h=pageTop("الموجود بالمنزل","سجّل اللي عندك وأقولك تطبخ إيه","#/home");
 h+='<div class="sec">';
 h+='<div class="search" style="margin:0 0 10px 0"><span style="color:var(--muted)">'+IC.search+'</span><input id="qi" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="ضيف صنف… (ف) ← فراخ · فاصوليا · فلفل" value="'+esc(q0||"")+'" oninput="APP.sug(this.value)" onkeydown="return APP.ikey(event)"></div>';
 h+='<div class="chips" id="sg" style="margin:0 0 4px 0"></div>';
 h+='<div role="button" tabindex="0" onclick="location.hash=\'#/meals\'" style="display:flex;align-items:center;gap:10px;padding:14px;background:var(--brand);color:#fff;border-radius:16px;margin:6px 0 14px 0;cursor:pointer">'
  +'<span style="flex:0 0 34px;height:34px;border-radius:10px;background:rgba(255,255,255,.2);display:flex;align-items:center;justify-content:center">'+IC.pot+'</span>'
  +'<div style="flex:1"><div style="font-weight:800;font-size:15px">قايمة الأكلات المتاحة</div>'
  +'<div style="font-size:11.5px;opacity:.9;margin-top:2px">أكل وحلويات تعملها باللي عندك</div></div>'
  +'<span style="font-size:18px;opacity:.85">‹</span></div>';
 h+='<div class="sech" style="margin-top:4px"><h2>أقسام الموجود</h2><em>'+(saved.length? num(saved.length)+' '+arPl(saved.length,'حاجة','حاجتين','حاجات','حاجة'):'لسه فاضي')+'</em></div>';
 h+='<div id="cat">'+ingCatStockHTML()+'</div>';
 h+='</div>';
 paint(h,"ing");
 var _c=document.getElementById("cat");
 if(_c) a11y(_c);
 if(q0) ingSug(q0);
 });
}

var INGOPEN={};
function ingCatStockHTML(){
 var cats=window.INGCATS||[], L=window.INGR||[], s=stockAll(), h='', seen={}, c, i, it;
 for(c=0;c<cats.length;c++){
  var cn=cats[c], items=[], have=0;
  for(i=0;i<L.length;i++){
   it=L[i];
   if(it.c!==cn && !(it.c2 && it.c2.indexOf(cn)>=0)) continue;
   items.push(it);
   if(s[it.n] && s[it.n][0]>0){ have++; seen[it.n]=1; }
  }
  if(!items.length) continue;
  var open=!!INGOPEN[cn];
  h+='<div role="button" tabindex="0" onclick="APP.ingCat(\''+esc(cn)+'\')" style="display:flex;align-items:center;gap:8px;padding:13px;background:var(--card);border:1px solid var(--line);border-radius:15px;margin-bottom:9px;cursor:pointer">'
   +'<b style="flex:1;font-size:14px">'+esc(cn)+'</b>'
   +'<span style="font-size:11.5px;color:var(--muted)">'+num(items.length)+' صنف'+(have?(' · عندك '+num(have)):'')+'</span>'
   +'<span style="color:var(--brand);font-size:13px">'+(open?'▲':'▼')+'</span></div>';
  if(open){
   h+='<div style="margin:0 2px 14px 2px">';
   for(i=0;i<items.length;i++){
    it=items[i];
    var st=s[it.n], has=(st && st[0]>0);
    h+='<div style="display:flex;align-items:center;gap:8px;padding:9px 11px;background:var(--card);border:1px solid var(--line);border-radius:12px;margin-bottom:6px">'
     +'<span style="flex:0 0 24px">'+ingImg(it.n, it.i)+'</span>'
     +'<b style="flex:1;min-width:0;font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(it.n)+'</b>';
    if(has){
     h+='<span style="font-size:12px;color:var(--brand);font-weight:700;flex:0 0 auto;white-space:nowrap">'+arNum(st[0])+' '+esc(st[1])+'</span>'
      +'<span role="button" tabindex="0" aria-label="شيل '+esc(it.n)+'" onclick="APP.delStock(\''+esc(it.n)+'\')" style="flex:0 0 auto;width:26px;height:26px;border-radius:9px;background:var(--brandsoft);color:var(--brand);display:flex;align-items:center;justify-content:center;font-size:13px;cursor:pointer">✕</span>';
    } else {
     h+='<span role="button" tabindex="0" onclick="APP.pickName(\''+esc(it.n)+'\')" style="flex:0 0 auto;background:var(--brand);color:#fff;border-radius:10px;padding:6px 11px;font-size:12px;font-weight:700;cursor:pointer">ضيف</span>';
    }
    h+='</div>';
   }
   h+='</div>';
  }
 }
 var extra=[], k;
 for(k in s){ if(!s[k] || s[k][0]<=0 || seen[k]) continue; extra.push(k); }
 if(extra.length){
  var eopen=!!INGOPEN["__x"];
  h+='<div role="button" tabindex="0" onclick="APP.ingCat(\'__x\')" style="display:flex;align-items:center;gap:8px;padding:13px;background:var(--card);border:1px solid var(--line);border-radius:15px;margin-bottom:9px;cursor:pointer">'
   +'<b style="flex:1;font-size:14px">حاجات كتبتها بنفسك</b>'
   +'<span style="font-size:11.5px;color:var(--muted)">'+num(extra.length)+' صنف</span>'
   +'<span style="color:var(--brand);font-size:13px">'+(eopen?'▲':'▼')+'</span></div>';
  if(eopen){
   h+='<div style="margin:0 2px 14px 2px">';
   for(i=0;i<extra.length;i++){
    var nn=extra[i], ss=s[nn];
    h+='<div style="display:flex;align-items:center;gap:8px;padding:9px 11px;background:var(--card);border:1px solid var(--line);border-radius:12px;margin-bottom:6px">'
     +'<span style="flex:0 0 24px">'+ingImg(nn)+'</span>'
     +'<b style="flex:1;min-width:0;font-size:13px;font-weight:700;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">'+esc(nn)+'</b>'
     +'<span style="font-size:12px;color:var(--brand);font-weight:700;flex:0 0 auto;white-space:nowrap">'+arNum(ss[0])+' '+esc(ss[1])+'</span>'
     +'<span role="button" tabindex="0" aria-label="شيل '+esc(nn)+'" onclick="APP.delStock(\''+esc(nn)+'\')" style="flex:0 0 auto;width:26px;height:26px;border-radius:9px;background:var(--brandsoft);color:var(--brand);display:flex;align-items:center;justify-content:center;font-size:13px;cursor:pointer">✕</span>'
     +'</div>';
   }
   h+='</div>';
  }
 }
 return h;
}

var MEALS={open:"", more:0};
function mealGroup(d){ return d.cat==="sweets" ? "الحلويات" : "الأكل"; }
function mealsList(cn){
 var all=canCook(stockKeys()), out=[], i;
 for(i=0;i<all.length;i++){
  var d=all[i].d;
  if(!d || d.guide) continue;
  if(mealGroup(d)!==cn) continue;
  if(all[i].miss.length>1) continue;
  out.push(all[i]);
 }
 out.sort(function(a,b){
  if(a.miss.length!==b.miss.length) return a.miss.length-b.miss.length;
  return b.have-a.have;
 });
 return out;
}
function mealRows(cn){
 var list=mealsList(cn), shown=[], i, h='';
 for(i=0;i<list.length;i++){ if(!list[i].miss.length || MEALS.more) shown.push(list[i]); }
 if(!shown.length){
  h+='<div class="warn">مفيش '+(cn==="الحلويات"?'حلويات':'أكل')+' جاهز باللي عندك دلوقتي. سجّل مكونات أكتر من «ضيف حاجة تانية» تحت، أو بصّ في المطبخ كله.</div>';
 } else {
  for(i=0;i<shown.length;i++){
   var x=shown[i], d=x.d;
   h+='<div class="row" onclick="location.hash=\'#/d/'+d.id+'\'"><div class="thumb" style="background-image:url(\''+imgSrc(d.img)+'\')"></div>'
    +'<div class="txt"><h3>'+esc(d.n)+'</h3><div class="meta"'+(x.miss.length?'':' style="color:var(--olive)"')+'>'
    +(x.miss.length? ('ناقصك '+num(x.miss.length)+': '+x.miss.slice(0,3).map(esc).join('، ')) : 'عندك كل حاجة')
    +'</div></div></div>';
  }
 }
 h+='<div style="display:flex;gap:8px;margin-top:8px">'
  +'<span role="button" tabindex="0" class="btn ghost" style="flex:1;text-align:center;padding:9px 0;font-size:12.5px;cursor:pointer" onclick="APP.mealMore()">'+(MEALS.more?'شيل اللي ناقصه حاجة':'وريني كمان اللي ناقصه حاجة')+'</span>'
  +'<span role="button" tabindex="0" class="btn ghost" style="flex:1;text-align:center;padding:9px 0;font-size:12.5px;cursor:pointer" onclick="location.hash=\'#/cook\'">المطبخ كله</span>'
  +'</div>';
 return h;
}
function mealsBody(){
 var cats=["الأكل","الحلويات"], h='', c, i;
 for(c=0;c<cats.length;c++){
  var cn=cats[c], list=mealsList(cn), av=0, near=0;
  for(i=0;i<list.length;i++){ if(!list[i].miss.length) av++; else near++; }
  var open=(MEALS.open===cn);
  h+='<div role="button" tabindex="0" onclick="APP.mealCat(\''+cn+'\')" style="display:flex;align-items:center;gap:8px;padding:14px;background:var(--card);border:1px solid var(--line);border-radius:15px;margin-bottom:9px;cursor:pointer">'
   +'<b style="flex:1;font-size:14.5px">'+cn+'</b>'
   +'<span style="font-size:11.5px;color:var(--muted)">'+num(av)+' جاهزة'+(near?(' · '+num(near)+' ناقصها حاجة'):'')+'</span>'
   +'<span style="color:var(--brand);font-size:13px">'+(open?'▲':'▼')+'</span></div>';
  if(open) h+='<div style="margin:0 2px 14px 2px">'+mealRows(cn)+'</div>';
 }
 return h;
}
function vMeals(open){
 needIndex(function(){
  if(open==="الأكل"||open==="الحلويات") MEALS.open=open;
  var h=pageTop("قايمة الأكلات المتاحة","اللي تعمله باللي عندك — أكل أو حلويات","#/ing");
  h+='<div class="sec"><div id="mlist">'+mealsBody()+'</div>'
   +'<div style="font-size:11.5px;color:var(--muted);line-height:1.8;margin-top:12px">القايمة بتتغير لوحدها على حسب اللي مسجّل في «الموجود بالمنزل». جوه أي أكلة هتلاقي خانة كمية جنب كل مكوّن.</div></div>';
  paint(h,"ing");
  var m=document.getElementById("mlist"); if(m) a11y(m);
 });
}

var BUYQ="";
function arPl(n,one,two,few,many){
 if(n===1) return one; if(n===2) return two; if(n>=3&&n<=10) return few; return many;
}
function parseQty(t){
 var m={"\u0660":0,"\u0661":1,"\u0662":2,"\u0663":3,"\u0664":4,"\u0665":5,"\u0666":6,"\u0667":7,"\u0668":8,"\u0669":9,"\u06f0":0,"\u06f1":1,"\u06f2":2,"\u06f3":3,"\u06f4":4,"\u06f5":5,"\u06f6":6,"\u06f7":7,"\u06f8":8,"\u06f9":9,"\u066b":"."};
 var out=""; t=String(t||"");
 for(var i=0;i<t.length;i++){ var ch=t.charAt(i); out+= (m[ch]!==undefined? m[ch] : ch); }
 return parseFloat(out)||0;
}
var BUYOPEN={};
function buyItem(it, idx){
 var have=stockQty(it.n);
 return '<div class="listlink" style="display:flex;align-items:center;gap:8px;padding:10px 11px">'
  +'<span style="flex:0 0 22px">'+ingImg(it.n, it.i)+'</span>'
  +'<div style="flex:1;min-width:0;overflow:hidden"><div style="font-weight:700;font-size:13.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+esc(it.n)+'</div>'
  +'<div style="font-size:11px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">'+(have>0? ('عندك '+arNum(have)+' '+esc(stockUnit(it.n))) : 'مش عندك')+'</div></div>'
  +'<input id="bq_'+idx+'" type="text" inputmode="decimal" value="'+num(it.p)+'" aria-label="الكمية" style="width:56px;flex:0 0 56px;padding:6px;border:1px solid #e3d9cb;border-radius:9px;text-align:center;font-size:13px;font-family:inherit">'
  +'<span style="font-size:11px;color:var(--muted);flex:0 0 auto">'+esc(it.u)+'</span>'
  +'<span role="button" tabindex="0" style="flex:0 0 auto;background:var(--brand);color:#fff;border-radius:10px;padding:7px 11px;font-size:12.5px;font-weight:700;cursor:pointer" onclick="APP.buyAdd(\''+it.n+'\','+idx+')">ضيف</span>'
  +'</div>';
}
function buyRows(q){
 var L=window.INGR||[], i, h='';
 q=nm(q||"").trim();
 if(q){
  var hits=[];
  for(i=0;i<L.length;i++){ if(nm(L[i].n).indexOf(q)>=0) hits.push(i); if(hits.length>=80) break; }
  if(!hits.length) return '<div class="warn">مفيش صنف بالاسم ده. جرّب كلمة تانية — أو دوّر في «الموجود بالمنزل».</div>';
  for(i=0;i<hits.length;i++) h+=buyItem(L[hits[i]], hits[i]);
  return h;
 }
 var cats=window.INGCATS||[];
 for(var c=0;c<cats.length;c++){
  var cn=cats[c], items=[], have=0;
  for(i=0;i<L.length;i++) if(L[i].c===cn || (L[i].c2 && L[i].c2.indexOf(cn)>=0)) items.push(i);
  if(!items.length) continue;
  for(i=0;i<items.length;i++) if(stockQty(L[items[i]].n)>0) have++;
  var open=!!BUYOPEN[cn];
  h+='<div role="button" tabindex="0" onclick="APP.buyCat(\''+cn+'\')" style="display:flex;align-items:center;gap:8px;padding:13px;background:var(--card);border:1px solid var(--line);border-radius:15px;margin-bottom:9px;cursor:pointer">'
   +'<b style="flex:1;font-size:14px">'+esc(cn)+'</b>'
   +'<span style="font-size:11.5px;color:var(--muted)">'+num(items.length)+' صنف'+(have?(' · عندك '+num(have)):'')+'</span>'
   +'<span style="color:var(--brand);font-size:13px">'+(open?'▲':'▼')+'</span></div>';
  if(open){
   h+='<div style="margin:0 2px 14px 2px">';
   for(i=0;i<items.length;i++) h+=buyItem(L[items[i]], items[i]);
   h+='</div>';
  }
 }
 return h;
}
function vBuy(q0){
 needIndex(function(){
 BUYOPEN={};
  var h=pageTop("شراء","اللي بتشتريه بيتضاف للمخزون على طول","#/home");
  h+='<div class="sec">';
  h+='<div class="search" style="margin:0 0 9px 0"><span style="color:var(--muted)">'+IC.search+'</span><input id="bq" autocomplete="off" placeholder="دوّر على صنف… (طماطم · رز · لبن)" value="'+esc(q0||"")+'" oninput="APP.buyQ(this.value)"></div>';
  h+='<div id="bmsg" style="font-size:12.5px;color:var(--brand);margin:0 0 6px 0"></div>';
  h+='<div id="blist">'+buyRows(q0||"")+'</div>';
  h+='</div>';
  paint(h,"buy");
  var b=document.getElementById("blist"); if(b) a11y(b);
 });
}
var HISTQ="";
function histTime(t){
 var d=new Date(t||Date.now()), hh2=d.getHours(), mm=d.getMinutes();
 return num(hh2)+":"+num(("0"+mm).slice(-2));
}
function histDayCount(list, day){
 var c=0;
 for(var i=0;i<list.length;i++) if((list[i].day||"")===(day||"")) c++;
 return c;
}
function histBody(q){
 var all=ls("hist")||[], list=[], i, e;
 q=nm(q||"").trim();
 for(i=0;i<all.length;i++){
  e=all[i];
  if(q){
   var hay=nm(e.n||"");
   var xx=e.x||[];
   for(var j=0;j<xx.length;j++) hay+=" "+nm(xx[j][0]);
   if(hay.indexOf(q)<0) continue;
  }
  list.push(e);
 }
 if(!list.length){
  if(q) return '<div class="warn">مفيش حاجة بالاسم ده في الهيستوري. جرّب اسم أكلة أو مكوّن تاني.</div>';
  return '<div class="tip">لسه مفيش حاجة متسجلة. افتح أي أكلة من «قايمة الأكلات المتاحة» واكتب الكميات اللي استخدمتها ودوس «هتطبخ دي» — وهتلاقيها هنا.</div>';
 }
 var h='', last=null;
 for(i=0;i<list.length;i++){
  e=list[i];
  var day=e.day||"";
  if(day!==last){
   h+='<div class="sech" style="margin-top:'+(i?14:2)+'px"><h2>'+esc(day||"من غير تاريخ")+'</h2><em>'+num(histDayCount(list,day))+' '+(histDayCount(list,day)===1?'أكلة':'أكلات')+'</em></div>';
   last=day;
  }
  h+='<div style="background:var(--card);border:1px solid var(--line);border-radius:14px;padding:11px;margin-bottom:9px">';
  h+='<div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px"><b style="font-size:13.5px">'+esc(e.n||"")+'</b><span style="font-size:11px;color:var(--muted);flex:0 0 auto">'+histTime(e.t)+'</span></div>';
  h+='<div style="font-size:11.5px;color:var(--muted);margin:3px 0 6px">'+num(e.s||1)+' أفراد · '+(e.x&&e.x.length? num(e.x.length)+' مكوّن':'من غير خصم من المخزون')+'</div>';
  if(e.x && e.x.length){
   h+='<div class="chips">';
   for(var k=0;k<e.x.length;k++) h+='<span class="chip">'+esc(e.x[k][0])+' <b style="font-weight:700">'+arNum(e.x[k][1])+' '+esc(e.x[k][2])+'</b></span>';
   h+='</div>';
  }
  if(e.l && e.l.length){
   h+='<div style="font-size:11px;color:var(--muted);margin-top:6px">كتبت أكتر من المتاح في: '+e.l.map(function(z){ return esc(z[0]); }).join('، ')+'</div>';
  }
  if(e.sh && e.sh.length){
   h+='<div style="font-size:11.5px;color:var(--brand);margin-top:6px">كان ناقص: '+esc(e.sh.join("، "))+'</div>';
  }
  h+='<div style="margin-top:7px"><span role="button" tabindex="0" style="font-size:11.5px;color:var(--brand);cursor:pointer" onclick="location.hash=\'#/d/'+esc(e.id||"")+'\'">افتح الأكلة تاني ←</span></div>';
  h+='</div>';
 }
 return h;
}
function vHist(q0){
 var h=ls("hist")||[];
 var out=pageTop("هيستوري الطبخ","كل أكلة عملتها بالمقادير اللي استخدمتها فعلًا","#/ing");
 out+='<div class="sec">';
 out+='<div class="search" style="margin:0 0 10px 0"><span style="color:var(--muted)">'+IC.search+'</span><input id="hq" autocomplete="off" placeholder="دوّر باسم أكلة أو مكوّن… (شكشوكة · بيض)" value="'+esc(q0||HISTQ||"")+'" oninput="APP.histQ(this.value)"></div>';
 out+='<div style="font-size:11.5px;color:var(--muted);margin:0 2px 10px 2px">'+(h.length? (num(h.length)+' '+(h.length===1?'أكلة':(h.length===2?'أكلتين':(h.length<=10?'أكلات':'أكلة')))+' متسجلة — الأحدث الأول') : '')+'</div>';
 out+='<div id="hlist">'+histBody(HISTQ)+'</div>';
 if(h.length) out+='<button class="btn ghost" style="width:100%;margin-top:6px" onclick="APP.histClear()">امسح الهيستوري</button>';
 out+='</div>';
 paint(out,"ing");
 var l=document.getElementById("hlist"); if(l) a11y(l);
}
function vMaint(){
 needIndex(function(){
 var h=pageTop("الصيانة والتصليح","رسومات وخطوات — بإيدك من غير فني","#/home");
 h+='<div class="sec"><div class="danger" style="margin-bottom:10px"><b>قبل أي حاجة كهربا:</b> افصل القاطع من اللوحة، وبعدها اتأكد إن مفيش كهربا.</div>';
 var gs=idx().groups;
 for(var g=0;g<gs.length;g++){
 var gr=gs[g];
 h+='<div class="acc"><div class="h"><div class="ic" style="background:var(--brandsoft);color:var(--brand)">'+(IC[gr.icon]||IC.tools)+'</div><h3>'+esc(gr.n)+'</h3><div class="n">'+num(gr.c)+'</div></div><div class="chips">';
 for(var s=0;s<gr.subs.length;s++){
 h+='<span class="chip" onclick="location.hash=\'#/g/'+gr.id+'/'+gr.subs[s].id+'\'">'+esc(gr.subs[s].n)+' <b>'+num(gr.subs[s].c)+'</b></span>';
 }
 h+='</div></div>';
 }
 h+='</div>';
 paint(h,"maint");
 });
}

function vGroup(gid, sid){
 needIndex(function(){
 var gr=null,i;
 for(i=0;i<idx().groups.length;i++) if(idx().groups[i].id===gid) gr=idx().groups[i];
 if(!gr) return location.hash="#/maint";
 var subName=gr.n;
 for(i=0;i<gr.subs.length;i++) if(gr.subs[i].id===sid) subName=gr.subs[i].n;
 var list=idx().faults.filter(function(f){ return f.g===gid && (!sid||sid==="all"||f.sub===sid); });
 var h=pageTop(subName, num(list.length)+" عطل · خطوات وصور","#/maint");
 h+='<div class="sec">';
 for(i=0;i<list.length;i++){
 var f=list[i];
 h+='<div class="listlink" onclick="location.hash=\'#/f/'+f.id+'\'"><div class="sp">'+esc(f.n)+'</div><div style="color:var(--brand);font-size:17px">‹</div></div>';
 }
 h+='</div>';
 paint(h,"maint");
 });
}

function vFault(id){
 needIndex(function(){
 withFault(id, function(f){
 if(!f) return location.hash="#/maint";
 var h='<div class="top"><div class="iconbtn" style="margin-right:0;margin-left:6px" onclick="history.back()">'+IC.backk+'</div><div><div class="brandname">'+esc(f.n)+'</div><div class="brandsub">'+esc(f.groupName||"")+'</div></div></div>';
 h+='<div class="body">';
 if(f.safety) h+='<div class="danger" style="margin-bottom:2px">'+f.safety+'</div>';
 var FL=(window.INDEX&&window.INDEX.fimgs)||[];
 if(f.photo && FL.indexOf(f.photo)>=0){
 h+='<div class="fphoto" style="background-image:url(\'img/f/'+f.photo+'.webp\')"></div>';
 }
 /* الصيانة بصور حقيقية بس — مفيش رسومات */
 if(!f.photo || FL.indexOf(f.photo)<0){
 h+='<div class="nophoto">مفيش صورة حقيقية للعطل ده لسه — الخطوات تحت مكتوبة بالتفصيل.</div>';
 }
 if(f.part) h+='<div class="partbox"><b>القطعة اللي بتتغير</b><span>'+esc(f.part)+'</span></div>';
 h+='<h4 class="blk"><span class="dot"></span>اعمل إيه — خطوة خطوة</h4><div class="steps">';
 for(var s2=0;s2<f.steps.length;s2++){
 var st2=f.steps[s2];
 var g2 = window.GLYPH && window.GLYPH[st2[0]] ? window.GLYPH[st2[0]] : "";
 h+='<div class="step"><div class="n">'+num(s2+1)+'</div><p>'+esc(st2[1])+'</p>'+(g2?('<div class="sthumb">'+g2+'</div>'):"")+'</div>';
 }
 h+='</div>';
 if(f.pro) h+='<div class="warn" style="margin-top:10px"><b>إمتى تنده فني:</b> '+esc(f.pro)+'</div>';
 var det='';
 if(f.symptoms && f.symptoms.length) det+='<h4 class="blk"><span class="dot"></span>لو ده اللي بيحصل</h4><div class="tip">'+f.symptoms.join("<br>")+'</div>';
 if(f.causes && f.causes.length){
 det+='<h4 class="blk"><span class="dot"></span>أغلب الأسباب — من الأكثر للأقل</h4>';
 for(var c2=0;c2<f.causes.length;c2++){
 det+='<div class="cause"><div class="r">'+num(c2+1)+'</div><p>'+esc(f.causes[c2][0])+(f.causes[c2][1]?('<i>'+esc(f.causes[c2][1])+'</i>'):"")+'</p></div>';
 }
 }
 if(f.tools && f.tools.length) det+='<div class="tip" style="margin-top:9px"><b>اللي هتحتاجه:</b> '+esc(f.tools.join(" · "))+'</div>';
 det+='<div class="src">المصدر: '+esc(f.src||"دعم المصنّعين ودليل الصيانة المنزلية")+'</div>';
 h+='<div id="fdmore" style="display:none">'+det+'</div>';
 h+='<button class="btn ghost" style="width:100%;margin-top:12px" onclick="var e=document.getElementById(\'fdmore\');var o=e.style.display===\'none\';e.style.display=o?\'block\':\'none\';this.innerHTML=o?\'أقل ▲\':\'تفاصيل أكتر — الأسباب والأدوات ▼\'">تفاصيل أكتر — الأسباب والأدوات ▼</button>';
 h+='<div style="height:16px"></div></div>';
 paint(h,"maint");
 remember({t:"f", id:f.id, n:f.n, s:f.groupName||""});
 });
 });
}


var DEVS=[["washer","غسالة","غسالات","غساله"],["fridge","تلاجة","ثلاجة","ثلاجه","فريجيدير"],
["stove","بوتاجاز","بوتجاز","فرن","بوتاجازات"],["micro","ميكروويف","ميكرويف","ميكرو"],
["ac","تكييف","مكيف","تكييفات"],["heater","سخان","سخانات","سخان غاز","سخان كهربا"],
["kettle","كاتيل","كاتل","غلاية"],["iron","مكواة","مكوه","مكواة بخار"],["blender","خلاط","خلاط كهربا"],
["toaster","توستر","محمصة"],["fan","مروحة","مراوح"],["vacuum","مكنسة","مكنسه","مكنسة كهربا"],
["freezer","ديب فريزر","فريزر","ديب فريزر"],["hood","شفاط","شفاط مطبخ"],["sink","حوض","حوض المطبخ"],
["siphon","سيفون","تواليت","تواليت الحمام"],["tap","خلاط مياه","حنفية","دش","شاور","خلاط"],
["leak","تسريب","رشح","ترشيح"],["pipe","مواسير","ماسورة","بالوعة","صرف"],["door","باب","أبواب"],
["window","شباك","نافذة"],["furniture","دولاب","درج","دواليب"],["tile","بلاط","سيراميك"],
["paint","دهان","رطوبة","بويه"],["gas","غاز","أسطوانة","انبوبة"],["fire","حريق","طفاية","ماس كهربا"],
["socket","فيشة","بريزة","مخرج"],["switch","مفتاح","مفاتيح"],["wire","سلك","أسلاك","تأريض"],
["panel","قاطع","لوحة","عداد"],["light","لمبة","إنارة","نور"],["water","مية وكهربا"],["pc","كمبيوتر","لابتوب","لاب توب","لاب","كمبيوتر شخصي","ويندوز","windows","ديسك توب","كمبيوتر مكتبي","بي سي"]];

function fixDevs(t){
 t=(t||"").trim(); if(!t) return null;
 var out=[];
 for(var i=0;i<DEVS.length;i++){
 for(var k=1;k<DEVS[i].length;k++){
 var a=DEVS[i][k];
 if(t.indexOf(a)>=0 || a.indexOf(t)>=0){ out.push(DEVS[i][0]); break; }
 }
 }
 return out.length?out:null;
}
var STOP=["مش","ما","في","على","من","عن","او","أو","بس","هو","هي","بي","عندى","عندي","ال","و","يا","بقى","خالص","شوية","كمان","عامل","عاملة","دلوقتي","حاجة","حاجات","كل","لسه","برضه"];
var SYN=[
["بتعصر","تعصر","عصر","بتعصرش","عصرها"],
["بتلف","تلف","لف","بيلف","بتدور","دوران","بتلفش"],
["بتصرف","تصرف","صرف","بتنزل","التصريف","بتصرفش","مصرف"],
["بتسرب","تسرب","بترشح","ترشح","رشح","بيرشح","ترشيح","تنقط","بتنقط","بتسربش","رشحة"],
["بتسخن","تسخن","سخن","سخونة","بيسخن","بتسخنش","بيسخنش"],
["صوت","أصوات","ضوضاء","ونة","ونّة","طنين","طقطعة","بتعمل","بصوت"],
["بتولع","تولع","ولع","شعلة","بيولع","شرارة","بتولعش","بيولعش"],
["بتبرد","تبرد","تبريد","برد","بتبردش","بيسقع"],
["شياط","بيحرق","حرق","حرقان"],
["بتنور","تنور","نور","لمبة","لمبه","إنارة","انارة","بتنورش"],
["بيسحب","سحب","شفط","ضعيف","ضعيفة","بيسحبش"],
["بيقفل","قفل","بيفتح","فتح","بيعلق","علق","بيعلقش","بيقفلش"],
["مسدود","انسداد","سد","واقفة","واقف","مسدودة","بينزلش"],
["بيزنق","زنق","بيزنقش","بيحتك","بيصفر","صفر"],
["مكسور","كسر","اتكسر","مشقوق","شقق","مخلوع","خالع"],
["بارد","باردة","ساقع","ساقعة","مثلج"],
["ويفي","واي فاي","واى فاى","wifi","شبكة","راوتر","انترنت","إنترنت"],
["بطيء","بطيئة","بطئ","بطء","تقطيع","بيهنج","بيعلق"],
["فورمات","تثبيت","فرمتة","تسطيب","install"],
["باسورد","باسوورد","password","كلمة السر"],
["إكسيل","اكسل","excel","شيت","جدول بيانات"],
["وورد","word","مستند"],
["بوربوينت","بوربوينت","powerpoint","عرض","برزنتيشن"],
["أوت لوك","اوت لوك","outlook","إيميل","ايميل","بريد"],
["طابعة","طباعة","برنتر","printer"],
["اسكانر","سكانر","ماسح","scan","scanner"],
["فلاشة","فلاش","usb","ميموري","هارد","هارديسك","hdd","ssd"],
["شبكة","واي فاي","راوتر","wifi","اتصال","نت"],
["برنامج","تطبيق","ابليكيشن","app"],
["تحديث","تحديثات","update","updates"],
["كيبورد","لوحة مفاتيح","ماوس","keyboard","mouse"],
["شاشة","display","مونيتور","monitor"]
];
function cut(t,n){ t=t||""; return t.length>n? t.slice(0,n-1)+"…" : t; }
function nm(t){
 t=t||"";
 t=t.replace(/[\u064B-\u0652\u0640\u0670]/g,"");
 t=t.replace(/[\u0623\u0625\u0622]/g,"\u0627").replace(/\u0649/g,"\u064A").replace(/\u0629/g,"\u0647");
 t=t.toLowerCase();
 return t;
}
function synSet(t){
 for(var i=0;i<SYN.length;i++){ if(SYN[i].indexOf(t)>=0) return SYN[i]; }
 return [t];
}
function ftext(f){
 return nm((f.n||"")+" "+(f.kw||"")+" "+(f.part||"")+" "+((f.symptoms||[]).join(" "))+" "+((f.causes||[]).map(function(c){return c[0];}).join(" ")));
}
function tokMatch(tok, text){
 tok=nm(tok);
 if(tok.length<3) return false;
 var forms=[tok];
 if(tok.indexOf("ال")===0 && tok.length>4) forms.push(tok.slice(2));
 if(tok.indexOf("وب")===0 && tok.length>4) forms.push(tok.slice(2));
 for(var f=0;f<forms.length;f++){
 var set=synSet(forms[f]);
 for(var i=0;i<set.length;i++){ var a=nm(set[i]); if(a.length>=3 && text.indexOf(a)>=0) return true; }
 }
 return false;
}
function devSubs(devT){
 var d=fixDevs(devT);
 if(!d) return null;
 var subs={}, names={};
 for(var i=0;i<DEVS.length;i++){
 if(d.indexOf(DEVS[i][0])>=0){ subs[DEVS[i][0]]=1; for(var k=1;k<DEVS[i].length;k++) names[DEVS[i][k]]=1; }
 }
 return {subs:subs, names:names};
}
var FIXC=[], FIXQ=0, FIXASK=[], FIXBACK=[];
function fixHasSym(f,sym){ return ((f.sym||f.symptoms||[]).join(" ")||"").indexOf(sym)>=0 || nm(f.n||"").indexOf(nm(sym))>=0; }
function fixPickQ(list){
 var map={}, i, j, sym;
 for(i=0;i<list.length;i++){
 var sy=list[i].sym||list[i].symptoms||[];
 for(j=0;j<sy.length;j++){
 sym=sy[j];
 if(FIXASK.indexOf(sym)>=0 || sym.length<8) continue;
 map[sym]=(map[sym]||0)+1;
 }
 }
 var best=null, bestScore=1e9, n=list.length;
 for(var k in map){
 var c=map[k];
 if(c===0||c===n) continue;
 var sc=Math.abs(n-c*2);
 if(sc<bestScore){ bestScore=sc; best=k; }
 }
 return best;
}
function fixCard(f2){
 var FL=(window.INDEX&&window.INDEX.fimgs)||[];
 var hasP=f2.photo && FL.indexOf(f2.photo)>=0;
 var h='<div style="background:#fff;border:1px solid #eee7dd;border-radius:14px;padding:10px;margin-bottom:10px">';
 if(hasP) h+='<div class="fphoto" style="background-image:url(\'img/f/'+f2.photo+'.webp\');margin-bottom:8px"></div>';
 h+='<div style="font-weight:800;font-size:15px;line-height:1.5">'+esc(f2.n)+'</div>';
 if(f2.part) h+='<div class="partbox" style="margin:8px 0 0"><b>القطعة اللي بتتغير</b><span>'+esc(f2.part)+'</span></div>';
 var st=(f2.st&&f2.st.length)?f2.st:((f2.steps||[]).map(function(x){return x[1];}));
 h+='<div class="steps" style="margin-top:8px">';
 for(var s2=0;s2<st.length && s2<4;s2++) h+='<div class="step"><div class="n">'+num(s2+1)+'</div><p>'+esc(st[s2])+'</p></div>';
 h+='</div>';
 if(f2.pro) h+='<div class="warn" style="margin-top:8px"><b>إمتى تنده فني:</b> '+esc(cut(f2.pro,120))+'</div>';
 h+='<a href="#/f/'+f2.id+'" class="btn" style="display:block;text-align:center;text-decoration:none;padding:9px 0;font-size:13px;margin-top:9px">افتح العطل كامل</a>';
 return h+'</div>';
}
function fixCards(){
 var h='<div style="font-size:12px;color:var(--muted);margin:2px 0 8px">'+(FIXC.length===1?'العطل ده بالظبط':(FIXC.length===2?'أقرب عطلين':'أقرب '+plur(FIXC.length,'نتيجة','نتيجتين','نتايج','نتيجة')))+'</div>';
 for(var i=0;i<FIXC.length && i<2;i++) h+=fixCard(FIXC[i]);
 return h;
}
function fixView(){
 if(!FIXC.length) return '<div class="warn"><b>مفيش عطل مطابق.</b> ارجع وغيّر كلمة العطل.</div>';
 if(FIXC.length<=2 || FIXQ>=3) return fixCards();
 var q=fixPickQ(FIXC);
 if(!q) return fixCards();
 FIXASK.push(q);
 return '<div style="background:#fff;border:1px solid #eee7dd;border-radius:14px;padding:12px;margin-bottom:10px">'
 +'<div style="font-size:12px;color:var(--muted);margin-bottom:6px">سؤال '+num(FIXQ+1)+' من ٣ — فيه '+plur(FIXC.length,'احتمال واحد','احتمالين','احتمالات','احتمال')+'</div>'
 +'<div style="font-weight:800;font-size:15px;line-height:1.6">'+esc(q)+'؟</div>'
 +'<div style="display:flex;gap:8px;margin-top:11px">'
 +'<button class="btn" style="flex:1;padding:10px 0" onclick="fixAnswer(1)">أيوه</button>'
 +'<button class="btn ghost" style="flex:1;padding:10px 0" onclick="fixAnswer(0)">لأ</button>'
 +'<button class="btn ghost" style="flex:1;padding:10px 0" onclick="fixAnswer(-1)">مش عارف</button>'
 +'</div></div>';
}
function fixAnswer(a){
 var q=FIXASK[FIXASK.length-1];
 var prev=FIXC.slice();
 if(a===1) FIXC=FIXC.filter(function(f){ return fixHasSym(f,q); });
 else if(a===0) FIXC=FIXC.filter(function(f){ return !fixHasSym(f,q); });
 FIXQ++;
 if(!FIXC.length){ FIXASK.pop(); FIXQ--; FIXC=prev; }
 var box=document.getElementById("fres");
 if(box) box.innerHTML=fixView();
}
var SUBHINT=[
 [["إكسيل","اكسل","excel","شيت","معادلة","معادلات","vlookup","جدول بيانات"],["excel"]],
 [["وورد","word","مستند"],["word"]],
 [["بوربوينت","باوربوينت","powerpoint","برزنتيشن","عرض تقديمي"],["ppt"]],
 [["أوت لوك","اوت لوك","outlook","إيميل","ايميل","بريد"],["outlook","mail"]],
 [["سطح المكتب","ديسكتوب","أيقونات","ايقونات","خلفية"],["desktop"]],
 [["شريط المهام","taskbar","قائمة ابدأ","ستارت"],["desktop"]],
 [["طابعة","طباعة","برنتر","printer"],["printer"]],
 [["اسكانر","سكانر","scanner"],["scan"]],
 [["فلاشة","فلاش","ميموري"],["flash","usb"]],
 [["هارد","هارديسك","ssd","hdd"],["disk","flash"]],
 [["متصفح","كروم","فايرفوكس","إيدج","براوزر","browser"],["browser"]],
 [["فيديو","مشغل","vlc","أغاني","صوت"],["media"]],
 [["شبكة","راوتر","wifi","واي فاي"],["net","internet"]],
 [["ويندوز","تحديث","تحديثات","windows"],["win","updates","panel","accounts"]],
 [["ضغط","مضغوط","rar","zip","7zip","أرشيف"],["compress"]],
 [["برنامج","تطبيق","تثبيت"],["progs"]],
 [["كيبورد","ماوس","باسورد","كلمة السر","حساب","حسابات","مستخدم","بروفايل","pin","بصمة"],["input","accounts","security"]],
 [["فيروس","حماية","antivirus"],["security"]],
 [["نسخة احتياطية","باك اب","backup"],["backup"]],
 [["صيغة","pdf","تحويل"],["files","convert"]]
];
function subHint(t){
 t=nm(t||""); if(!t) return null;
 var out=[];
 for(var i=0;i<SUBHINT.length;i++){
 var keys=SUBHINT[i][0];
 for(var k=0;k<keys.length;k++){
 if(t.indexOf(nm(keys[k]))>=0){ out=out.concat(SUBHINT[i][1]); break; }
 }
 }
 return out.length?out:null;
}
function fixRun(){
 var d=document.getElementById("fd"), q=document.getElementById("fq"), box=document.getElementById("fres");
 if(!box) return;
 try{ box.innerHTML=fixResults(d?d.value:"", q?q.value:""); }
 catch(e){ box.innerHTML='<div class="warn">خطأ: '+esc(e.message)+'</div>'; }
}
function fixResults(devT,qT){
 var list=idx().faults||[];
 var dev=devSubs(devT);
 var hint=dev?null:subHint(devT);
 function toks(x){ return (x||"").trim().split(/[\s،,\.]+/).filter(function(w){ return w.length>1 && STOP.indexOf(w)<0; }); }
 var raw=toks(qT);
 var soft=(dev||!devT)?[]:toks(devT);
 if(!raw.length && soft.length){ raw=soft; soft=[]; }
 FIXQ=0; FIXASK=[]; FIXBACK=[];
 if(!dev && !raw.length){
 FIXC=[];
 return '<div class="tip">اكتب اسم الجهاز في الخانة الأولى، والعطل في التانية — أو واحدة بس. زي: «غسالة» + «مش بتعصر».</div>';
 }
 var pool=[], i, f;
 for(i=0;i<list.length;i++){
 f=list[i];
 if(hint){ if(f.g!=="pc" || hint.indexOf(f.sub)<0) continue; }
 if(dev){
 var inSub=!!dev.subs[f.sub] || (dev.subs["pc"] && f.g==="pc");
 if(!inSub){
 var ft=nm(f.n||""), hit=[];
 for(var q2=0;q2<DEVS.length;q2++){
 for(var k2=1;k2<DEVS[q2].length;k2++){
 if(ft.indexOf(nm(DEVS[q2][k2]))>=0){ hit.push(DEVS[q2][0]); break; }
 }
 }
 if(hit.length!==1 || !dev.subs[hit[0]]) continue;
 }
 }
 pool.push(f);
 }
 var scored=[], j;
 for(i=0;i<pool.length;i++){
 f=pool[i];
 var text=ftext(f), sc=0, all=true, nt=nm(f.n||"");
 for(j=0;j<raw.length;j++){
 if(!tokMatch(raw[j], text)){ all=false; break; }
 sc += (nt.indexOf(nm(raw[j]))>=0)?12:6;
 }
 if(raw.length && !all) continue;
 if(hint && hint.indexOf(f.sub)>=0) sc+=6;
 if(soft.length){
 for(j=0;j<soft.length;j++){ if(tokMatch(soft[j], text)) sc+=4; }
 }
 if(dev){
 for(var dn in dev.names){
 var di=nt.indexOf(nm(dn));
 if(di>=0){ sc+=8; if(di===0) sc+=6; else if(di<9) sc+=3; break; }
 }
 }
 scored.push([sc,f]);
 }
 if(!scored.length){
 var near=[];
 for(i=0;i<pool.length;i++){
 var s3=0, t3=pool[i].n||"";
 for(j=0;j<raw.length;j++){ for(var c=0;c<raw[j].length;c++){ if(t3.indexOf(raw[j].charAt(c))>=0) s3++; } }
 near.push([s3,pool[i]]);
 }
 near.sort(function(a,b){ return b[0]-a[0]; });
 FIXC=near.slice(0,2).map(function(x){return x[1];});
 var h2='<div class="warn"><b>مفيش عطل مطابق للوصف ده.</b> دي أقرب حاجتين عندنا:</div>';
 for(i=0;i<FIXC.length;i++) h2+=fixCard(FIXC[i]);
 return h2;
 }
 scored.sort(function(a,b){ return b[0]-a[0]; });
 var best=scored[0][0];
 var out=raw.length ? scored.filter(function(x){ return best>=12 ? x[0]>=best : x[0]>=best-4; }) : scored.slice(0,4);
 if(out.length>1 && out[0][0]-out[1][0]>=4) out=[out[0]];
 if(out.length>6) out=out.slice(0,6);
 FIXC=out.map(function(x){return x[1];});
 return fixView();
}

function vOnline(){
 var h=pageTop("أونلاين — ابعت صورة","مش لازم توصف بكلام — صوّر وابعت","#/home");
 h+='<div class="sec">';
 h+='<div style="background:#fff;border:1px solid #eee7dd;border-radius:16px;padding:14px">'
 +'<div style="font-weight:800;font-size:16px;line-height:1.6;margin-bottom:6px">صوّر الحاجة اللي بتصلّحها أو بتركّبها</div>'
 +'<div style="font-size:13px;color:#6b6257;line-height:1.8">صوّر العطل أو القطعة أو المكان، وابعت الصورة — هيرجعلك ترتيب الخطوات، والقطعة والمقاس، والعدة اللي هتحتاجها، وأي خرطوم أو فيشة أو وصلة ناقصة. بيشتغل مع أي حاجة في البيت: سباكة، كهربا، نجارة، أجهزة، بلاط، دهان، تركيب أثاث.</div>'
 +'<a href="https://t.me/instinct_telegram_bot" target="_blank" rel="noopener" class="btn" style="display:block;text-align:center;text-decoration:none;padding:13px 0;font-size:15px;margin-top:12px">ابعت صورة العطل / التركيب</a>'
 +'<div style="font-size:12px;color:#6b6257;text-align:center;margin-top:9px">الصور مش بتتحفظ في التطبيق</div>'
 +'</div>';
 h+='<div class="tip" style="margin-top:12px"><b>القسم ده اختياري:</b> بيشتغل بس لو فيه نت. باقي التطبيق كله — الوصفات والصيانة والبحث بالأسئلة والمكونات — شغال من غير نت خالص، ومش محتاج تفتح القسم ده أبدًا.</div>';
 h+='<div class="warn" style="margin-top:10px"><b>قبل أي حاجة كهربا أو غاز:</b> افصل القاطع أو اقفل الغاز الأول.</div>';
 h+='</div>';
 paint(h,"maint");
}

function vFix(d0,q0){
 needIndex(function(){
 d0=d0||""; q0=q0||"";
 var h=pageTop("دوّر على العطل","اكتب الجهاز والعطل — النتيجة على طول","#/home");
 h+='<div class="sec" style="padding-bottom:4px">'
 +'<div style="display:flex;gap:8px">'
 +'<div class="search" style="margin:0;flex:1"><span style="color:var(--muted)">'+IC.wrench+'</span><input id="fd" value="'+esc(d0)+'" placeholder="الجهاز: غسالة" oninput="fixRun()" autocomplete="off"></div>'
 +'<div class="search" style="margin:0;flex:1"><span style="color:var(--muted)">'+IC.search+'</span><input id="fq" value="'+esc(q0)+'" placeholder="العطل: مش بتعصر" oninput="fixRun()" autocomplete="off"></div>'
 +'</div>'
 +'<div class="chips" style="margin-top:9px">';
 var pop=[["غسالة","مش بتعصر"],["بوتاجاز","مش بيولع"],["تلاجة","مش بتبرد"],["تكييف","مش بيبرد"],["سخان","مش بيسخن"],["حوض","بيرشح"],["سيفون","بيسحب ضعيف"],["مروحة","صوت"]];
 for(var i=0;i<pop.length;i++){ h+='<span class="chip" onclick="document.getElementById(\'fd\').value=\''+pop[i][0]+'\';document.getElementById(\'fq\').value=\''+pop[i][1]+'\';fixRun()">'+pop[i][0]+' · '+pop[i][1]+'</span>'; }
 h+='</div></div>';
 var _fr=''; try{ _fr=fixResults(d0,q0); }catch(_e){ _fr='<div class="warn">خطأ: '+esc(_e.message)+'</div>'; }
 h+='<div class="sec" id="fres">'+_fr+'</div>';
 paint(h,"maint");
 });
}

function vSearch(q){
 needIndex(function(){
 q=(q||"").trim();
 var h=pageTop("بحث","اكتب اسم أكلة أو عطل","#/home");
 h+='<div class="sec"><div class="search" style="margin:0"><span style="color:var(--muted)">'+IC.search+'</span><input id="q2" value="'+esc(q)+'" placeholder="كشري، الحوض بيرشح، غسالة…" onkeydown="if(event.key===\'Enter\'){location.hash=\'#/s/\'+encodeURIComponent(this.value)}"></div></div>';
 if(q){
 var nq=nm(q);
 var dres=idx().dishes.filter(function(d){ return nm(d.n).indexOf(nq)>=0 || nm(d.kw||"").indexOf(nq)>=0; });
 var fres=idx().faults.filter(function(f){ return nm(f.n).indexOf(nq)>=0 || nm(f.kw||"").indexOf(nq)>=0; });
 h+='<div class="sec"><div class="sech"><h2>في المطبخ</h2><em>'+num(dres.length)+'</em></div>';
 if(!dres.length) h+='<div class="warn">مفيش أكلة بالاسم ده — بس جرب: '+esc(nearest(idx().dishes,q).n)+'</div>';
 for(var i=0;i<dres.length && i<12;i++){ var d=dres[i];
 h+='<div class="row" onclick="location.hash=\'#/d/'+d.id+'\'"><div class="thumb" style="background-image:url(\''+imgSrc(d.img)+'\')"></div><div class="txt"><h3>'+esc(d.n)+'</h3><div class="meta">'+fmtTime(d.prep+d.cook)+'</div></div></div>';
 }
 h+='</div><div class="sec"><div class="sech"><h2>في الصيانة</h2><em>'+num(fres.length)+'</em></div>';
 if(!fres.length) h+='<div class="warn">مفيش عطل بالاسم ده — أقرب حاجة: '+esc(nearest(idx().faults,q).n)+'</div>';
 for(var j=0;j<fres.length && j<12;j++){
 h+='<div class="listlink" onclick="location.hash=\'#/f/'+fres[j].id+'\'"><div class="sp">'+esc(fres[j].n)+'</div><div style="color:var(--brand);font-size:17px">‹</div></div>';
 }
 h+='</div>';
 }
 paint(h,"home");
 });
}
function nearest(list,q){
 var best=list[0], bs=-1;
 for(var i=0;i<list.length;i++){
 var s=0, n=list[i].n;
 for(var c=0;c<q.length;c++){ if(n.indexOf(q.charAt(c))>=0) s++; }
 if(s>bs){ bs=s; best=list[i]; }
 }
 return best;
}

function vSet(){ needIndex(vSetBody); }
function vSetBody(){
 var night = ls("night")?1:0, th=ls("th")||1, fs=ls("fs")||2;
 var h=pageTop("الإعدادات","الوضع والخطوط والتحديث","#/home");
 h+='<div class="sec">';
 h+='<div class="set"><div class="sp"><b>الوضع الليلي</b><small>مريح للعين بالليل</small></div><div class="seg"><button class="'+(night?"":"on")+'" onclick="APP.setNight(0)">نهار</button><button class="'+(night?"on":"")+'" onclick="APP.setNight(1)">ليل</button></div></div>';
 h+='<div class="set"><div class="sp"><b>الثيم</b><small>بيغيّر شكل التطبيق كله</small></div></div>';
 h+='<div class="chips" style="margin:-4px 0 10px 0">';
 var names=["طيني","أخضر","أزرق","نبيتي"];
 for(var i=1;i<=4;i++) h+='<span class="chip'+(th===i?" on":"")+'" onclick="APP.setTheme('+i+')">'+names[i-1]+'</span>';
 h+='</div>';
 h+='<div class="set"><div class="sp"><b>حجم الخط</b><small>كبّر الكلام لو صغير لازم</small></div><div class="seg"><button class="'+(fs===1?"on":"")+'" onclick="APP.setFont(1)">صغير</button><button class="'+(fs===2?"on":"")+'" onclick="APP.setFont(2)">وسط</button><button class="'+(fs===3?"on":"")+'" onclick="APP.setFont(3)">كبير</button></div></div>';
 h+='<div class="set"><div class="sp"><b>عدد أفراد البيت</b><small>الكمية في الأكل بتتحسب عليه</small></div><div class="seg"><button class="" onclick="APP.setHH(-1)">−</button><button class="on" style="min-width:38px">'+num(hh())+'</button><button onclick="APP.setHH(1)">+</button></div></div>';
 h+='<div class="set" onclick="location.hash=\'#/hist\'"><div class="sp"><b>هيستوري الطبخ</b><small>كل أكلة عملتها واستهلكت إيه</small></div><div style="color:var(--muted)">‹</div></div>';
 h+='<div class="set" onclick="location.hash=\'#/upd\'"><div class="sp"><b>التحديث</b><small>تحديثات المحتوى والتحديث الكامل</small></div><div style="color:var(--muted)">‹</div></div>';
 h+='<div class="set" onclick="location.hash=\'#/src\'"><div class="sp"><b>المصادر</b><small>من فين المعلومات دي</small></div><div style="color:var(--muted)">‹</div></div>';
 h+='<div class="set"><div class="sp"><b>النسخة</b><small>'+esc(window.APPVER||"١.٠.٠")+'</small></div></div>';
 h+='</div>';
 h+='<div style="padding:12px 15px;font-size:11px;color:var(--muted);text-align:center">التطبيق شغال أوفلاين بالكامل — المحتوى كله جوه الموبايل.</div>';
 paint(h,"home");
}

function vUpd(){ needIndex(vUpdBody); }
function vUpdBody(){
 var h=pageTop("التحديثات","المحتوى والتطبيق — بالحجم وكل جديد","#/set");
 h+='<div class="sec"><div id="updyn"><div class="updbox"><p class="updnote">بيدوّر على التحديثات…</p></div></div></div>';
 h+='<div style="padding:14px 18px 26px 18px;font-size:11px;color:var(--muted);line-height:1.7;text-align:center">'
 +'أي تحديث جاي هيظهر هنا بحجمه واللي هيتغير فيه قبل ما تنزّل أي حاجة.<br>المحتوى والأعطال شغالين أوفلاين — النت بيتستخدم في التحديث بس.</div>';
 paint(h,"upd");
 try{ if(window.UPD){ UPD.paint(); UPD.fetchMan(function(){ UPD.paint(); }); } }catch(e){}
}

function vSrc(){ needIndex(vSrcBody); }
function vSrcBody(){
 var S=window.SOURCES||[];
 var h=pageTop("المصادر","من فين المعلومات اللي في التطبيق","#/set");
 h+='<div class="sec">';
 for(var i=0;i<S.length;i++){
 h+='<div class="acc"><h3 style="margin:0 0 3px 0">'+esc(S[i][0])+'</h3><div style="font-size:11.5px;color:var(--muted);line-height:1.6">'+esc(S[i][1])+'</div></div>';
 }
 h+='</div>';
 paint(h,"home");
}

/* ---------- shell ---------- */
function paint(html, active){
 $("#app").innerHTML=html;
 $("#nav").innerHTML=nav(active);
 a11y(document.getElementById("app"));
 a11y(document.getElementById("nav"));
 window.scrollTo(0,0);
}
function a11yLabel(el){
  var oc=(el.getAttribute("onclick")||"");
  if(oc.indexOf("#/set")>=0) return "الإعدادات";
  if(oc.indexOf("#/s")>=0) return "بحث";
  if(oc.indexOf("history.back")>=0) return "رجوع";
  if(oc.indexOf("#/home")>=0) return "الرئيسية";
  if(oc.indexOf("#/cook")>=0) return "المطبخ";
  if(oc.indexOf("#/maint")>=0) return "الصيانة";
  if(oc.indexOf("#/ing")>=0) return "عندك إيه";
  if(oc.indexOf("#/online")>=0) return "أونلاين";
  return "زر";
}
function a11y(root){
  if(!root) return;
  var els=root.querySelectorAll("[onclick]"), i;
  for(i=0;i<els.length;i++){
    var e=els[i];
    if(!e.getAttribute("tabindex")) e.setAttribute("tabindex","0");
    if(!e.getAttribute("role")) e.setAttribute("role","button");
    if(!e.getAttribute("aria-label") && !(e.textContent||"").trim()) e.setAttribute("aria-label", a11yLabel(e));
    if(!e.__kb){
      e.__kb=1;
      e.addEventListener("keydown", function(ev){
        if(ev.key==="Enter" || ev.key===" " || ev.key==="Spacebar"){ ev.preventDefault(); this.click(); }
      });
    }
  }
  var ins=root.querySelectorAll("input");
  for(i=0;i<ins.length;i++){
    var n=ins[i];
    if(!n.getAttribute("aria-label") && n.getAttribute("placeholder")) n.setAttribute("aria-label", n.getAttribute("placeholder"));
  }
}
function remember(item){
 var last=ls("last")||[];
 var out=[item];
 for(var i=0;i<last.length;i++){ if(last[i].id!==item.id) out.push(last[i]); }
 ls("last", out.slice(0,6));
}

function route(){
 var hsh=location.hash.replace(/^#\/?/,"");
 var p=hsh.split("/");
 if(p[0]===""||p[0]==="home") return vHome();
 if(p[0]==="cook") return vCook();
 if(p[0]==="c") return vCat(p[1],p[2]);
 if(p[0]==="d") return vDish(p[1]);
 if(p[0]==="ing") return vIng(decodeURIComponent(p[1]||""));
 if(p[0]==="meals") return vMeals(decodeURIComponent(p[1]||""));
 if(p[0]==="buy") return vBuy(decodeURIComponent(p[1]||""));
 if(p[0]==="hist") return vHist();
 if(p[0]==="maint") return vMaint();
 if(p[0]==="online") return vOnline();
 if(p[0]==="fix") return vFix(decodeURIComponent(p[1]||""), decodeURIComponent(p[2]||""));
 if(p[0]==="g") return vGroup(p[1],p[2]);
 if(p[0]==="f") return vFault(p[1]);
 if(p[0]==="s") return vSearch(decodeURIComponent(p.slice(1).join("/")||""));
 if(p[0]==="set") return vSet();
 if(p[0]==="upd") return vUpd();
 if(p[0]==="src") return vSrc();
 return vHome();
}

window.fixRun=fixRun;
window.fixAnswer=fixAnswer;
window.APP={
 buyCat:function(k){ BUYOPEN[k]=!BUYOPEN[k]; var el=document.getElementById("blist"); if(el){ el.innerHTML=buyRows(""); a11y(el); } },
 buyQ:function(v){ BUYQ=v||""; var el=document.getElementById("blist"); if(el){ el.innerHTML=buyRows(BUYQ); a11y(el); } },
 buyAdd:function(n,i){
  var inp=document.getElementById("bq_"+i), v=inp? parseQty(inp.value) : 0;
  var m=document.getElementById("bmsg");
  if(!v || v<=0){ if(m) m.textContent="اكتب كمية أكبر من صفر."; return; }
  stockAdd(n, v);
  if(m) m.textContent="اتضاف: "+n+" "+arNum(v)+" "+stockUnit(n)+" — بقى عندك "+arNum(stockQty(n))+" "+stockUnit(n);
  var el=document.getElementById("blist"); if(el){ el.innerHTML=buyRows(BUYQ); a11y(el); }
 },
 serv:function(d){
  var el=document.getElementById("servn"); if(!el) return;
  var cur=parseInt(String(el.textContent).replace(/[٠-٩]/g,function(c){ return "٠١٢٣٤٥٦٧٨٩".indexOf(c); }),10)||hh();
  var v=cur+d; if(v<1) v=1; if(v>20) v=20;
  el.textContent=num(v);
 },
 cook:function(id){
  var el=document.getElementById("servn"), cur=hh();
  if(el) cur=parseInt(String(el.textContent).replace(/[٠-٩]/g,function(c){ return "٠١٢٣٤٥٦٧٨٩".indexOf(c); }),10)||hh();
  withDish(id, function(d){
   if(!d) return;
   var need=dishNeed(d, cur), amts=[], i;
   for(i=0;i<need.length;i++){
    var inp=document.getElementById("ck_"+i);
    var q=inp? parseQty(inp.value) : need[i].q;
    amts.push({n:need[i].n, q:(q>0? q : 0), u:need[i].u});
   }
   cookDish(id, cur, amts);
  });
 },
 servReset:function(id){
  var el=document.getElementById("servn"), cur=hh();
  if(el) cur=parseInt(String(el.textContent).replace(/[٠-٩]/g,function(c){ return "٠١٢٣٤٥٦٧٨٩".indexOf(c); }),10)||hh();
  withDish(id, function(d){
   if(!d) return;
   var need=dishNeed(d, cur), i;
   for(i=0;i<need.length;i++){ var inp=document.getElementById("ck_"+i); if(inp) inp.value=arNum(need[i].q); }
  });
 },
 ingCat:function(k){ INGOPEN[k]=INGOPEN[k]?0:1; var c=document.getElementById("cat"); if(c){ c.innerHTML=ingCatStockHTML(); a11y(c); } },
 delStock:function(n){ stockSet(n,0); ingRefresh(); },
 mealCat:function(k){ MEALS.open=(MEALS.open===k? "":k); var el=document.getElementById("mlist"); if(el){ el.innerHTML=mealsBody(); a11y(el); } },
 mealMore:function(){ MEALS.more=MEALS.more?0:1; var el=document.getElementById("mlist"); if(el){ el.innerHTML=mealsBody(); a11y(el); } },
 histQ:function(v){ HISTQ=v||""; var el=document.getElementById("hlist"); if(el){ el.innerHTML=histBody(HISTQ); a11y(el); } },
 histClear:function(){ ls("hist",[]); HISTQ=""; vHist(); },
 setHH:function(d){ var v=hh()+d; if(v<1) v=1; if(v>20) v=20; ls("hh",v); vSet(); },
 addIng:function(v){ addIng(v); },
 pickName:function(n){ addIng(n); },
 pick:function(i){ if(INGL[i] && INGL[i].e) addIng(INGL[i].e.n); },
 pickFree:function(){ var el=document.getElementById("qi"); if(el) addIng(el.value); },
 delIng:function(i){ var a=stockKeys(); if(a[i]) stockSet(a[i],0); ingRefresh(); },
 toggleIng:function(v){ if(stockQty(v)>0) stockSet(v,0); else addIng(v); ingRefresh(); },
 clearIng:function(){ ls("stock",{}); ingRefresh(); },
 sug:function(q){ ingSug(q); },
 ikey:function(e){ return ingKey(e); },
 catToggle:function(k){ CATOPEN[k]=CATOPEN[k]?0:1; var c=document.getElementById("cat"); if(c){ c.innerHTML=ingCatHTML(); a11y(c); } },
 resQ:function(v){ RESQ=(v||"").trim(); var el=document.getElementById("rlist"); if(!el) return; var res=ingSuggest(); var shown=RESQ?res.filter(function(x){ return (x.d.n||"").indexOf(RESQ)>=0 || (x.miss.join(" ")).indexOf(RESQ)>=0; }):res; el.innerHTML=(res.length? (shown.length? ingRows(shown) : '<div class="warn">مفيش اقتراح بالاسم ده. أقرب حاجة: '+esc(res[0].d.n)+'</div>'+ingRows(res.slice(0,2))) : ''); a11y(el); },
 setNight:function(v){ ls("night",v); apply(); route(); },
 setTheme:function(v){ ls("th",v); apply(); route(); },
 setFont:function(v){ ls("fs",v); apply(); route(); },
 checkUpdate:function(){
 var el=document.getElementById("upd");
 if(el) el.innerHTML="بيدوّر…";
 var done=function(txt){ if(el) el.innerHTML=txt; };
 try{
 var x=new XMLHttpRequest();
 x.open("GET","https://mahmoudnagy486.github.io/homecare/version.json?t="+Date.now(),true);
 x.timeout=6000;
 x.onload=function(){
 try{
 var j=JSON.parse(x.responseText);
 if(j.version && j.version!==window.APPVER) done("فيه نسخة أحدث: "+j.version);
 else done("انت على آخر نسخة");
 }catch(e){ done("مش عارف أتأكد دلوقتي"); }
 };
 x.onerror=function(){ done("مفيش نت — انت على النسخة "+window.APPVER); };
 x.ontimeout=function(){ done("مفيش نت — انت على النسخة "+window.APPVER); };
 x.send();
 }catch(e){ done("مفيش نت — انت على النسخة "+window.APPVER); }
 }
};

function apply(){
 var b=document.body;
 var night=ls("night")?1:0, th=ls("th")||1, fs=ls("fs")||2;
 b.className=(night?"night ":"")+(th>1?("th"+th+" "):"")+("f"+fs);
}
window.addEventListener("hashchange", route);
apply();
try{ if(window.UPD) UPD.boot(function(){ route(); }); }catch(e){}
route();
})();
