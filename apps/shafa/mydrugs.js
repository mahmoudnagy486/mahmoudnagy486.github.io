(function(){
 var DR=window.SHAFA_DRUGS||[], DD=window.SHAFA_DD||{}, EX=window.SHAFA_EX||{};
 var CAT=[]; [window.SHAFA_CAT1,window.SHAFA_CAT2,window.SHAFA_CAT3].forEach(function(a){if(a)CAT=CAT.concat(a)});
 var META=window.SHAFA_CAT_META||{total:CAT.length};
 var byId={}; DR.forEach(function(x){byId[x.id]=x});
 var DDID={}; Object.keys(DD).forEach(function(k){k.split('|').forEach(function(z){DDID[z]=1})});
 function norm(s){return String(s||'').toLowerCase().replace(/[\u064B-\u0652\u0670\u0640]/g,'').replace(/[أإآ]/g,'ا').replace(/ى/g,'ي').replace(/ة/g,'ه').replace(/[^\u0621-\u064Aa-z0-9\s]/g,' ').replace(/\s+/g,' ').trim()}
 function loose(s){return s.replace(/[اويى]/g,'').replace(/\s+/g,' ').trim()}
 function esc(s){return String(s==null?'':s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')}
 function short(s){return String(s||'').replace(/\s*\([^)]*\)/g,'').trim()}
 // one unified source: the 174 curated drugs first (they carry dose + interactions), then the catalogue
 var SRC=[], curNames={};
 function bareName(x){return norm(String(x||'').replace(/\d+/g,' ').replace(/\s+/g,' '));}
 DR.forEach(function(x){ curNames[bareName(x.n)]=x.id;
   SRC.push({key:'d:'+x.id, n:x.n, ing:x.ing, form:'', pack:'', cls:x.cls, id:x.id, cat:false, dose:x.dose||'', rxnote:x.rxnote||'', ageLine:x.ageLine||'', rx:x.rx});
 });
 CAT.forEach(function(r){ var bn=bareName(r[0]); if(curNames[bn])return;
   SRC.push({key:'c:'+norm(r[0])+'|'+r[1], n:r[0], ing:r[2], form:r[3], pack:r[8], cls:r[5], id:r[7]||'', cat:true, dose:'', rxnote:'', ageLine:'', rx:false});
 });
 // substance -> curated id (only when exactly one curated drug has that substance set)
 var subMap={};
 DR.forEach(function(x){var k=norm(x.ing); if(!k)return; if(subMap[k]===undefined)subMap[k]=x.id; else if(subMap[k]!==null&&subMap[k]!==x.id)subMap[k]=null;});
 var IDX=[],LIDX=[];
 for(var i=0;i<SRC.length;i++){var t=norm(SRC[i].n+' '+SRC[i].ing+' '+(SRC[i].cls||''));IDX[i]=t;LIDX[i]=loose(t)}
 var q=document.getElementById('q'), sug=document.getElementById('sug'), chips=document.getElementById('chips'),
     out=document.getElementById('out'), foot=document.getElementById('foot');
 var KEY='shafa_my_drugs', sel=[], mem=[];
 var byKey={}; SRC.forEach(function(s){byKey[s.key]=s});
 function load(){try{var v=JSON.parse(localStorage.getItem(KEY)||'[]');return v.filter(function(k){return byKey[k]})}catch(e){return mem.slice()}}
 function save(){try{localStorage.setItem(KEY,JSON.stringify(sel))}catch(e){mem=sel.slice()}}
 sel=load();
 var LV={Major:'ممنوع/خطر',Moderate:'تحذير',Minor:'تفاعل بسيط',Unknown:'التصنيف مش معروف'};
 var WARNICON='<svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" style="vertical-align:-1px;margin-inline-end:3px"><path d="M12 4l9 16H3L12 4Z"/><path d="M12 10v3.5"/><path d="M12 17h.01"/></svg>';
 var LVC={Major:'var(--red)',Moderate:'var(--amber)',Minor:'var(--muted)',Unknown:'var(--muted)'};
 var LVB={Major:'var(--redsoft)',Moderate:'var(--ambersoft)',Minor:'var(--neutsoft)',Unknown:'var(--neutsoft)'};
 function ddKey(a,b){return [a,b].sort().join('|')}
 function ixId(s){ if(!s)return ''; if(s.id)return s.id; var k=norm(s.ing); var v=subMap[k]; return (typeof v==='string')?v:''; }
 function add(key){ if(!byKey[key]||sel.indexOf(key)>-1)return; sel.push(key); save(); q.value=''; sug.innerHTML=''; render(); }
 function remove(key){sel=sel.filter(function(x){return x!==key}); save(); render()}
 function sugRow(s){
   var badge=s.cat?'':'<i class="rx" style="background:var(--soft);color:var(--green)">بيانات كاملة</i>';
   var meta=[s.form,s.pack].filter(Boolean).join(' · ');
   return '<div class="row" data-add="'+esc(s.key)+'"><div class="pi"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><rect x="3" y="9" width="18" height="6" rx="3"/><path d="M12 9v6"/></svg></div><div class="tx"><h4>'+esc(s.n)+' '+badge+'</h4><div class="ing">'+esc(s.ing||'غير متاح')+(meta?' · '+esc(meta):'')+'</div></div></div>';
 }
 function grams(s){var g={},t=' '+s+' ';for(var i=0;i<t.length-1;i++){g[t.substr(i,2)]=1}return g}
 function closest(v,n){
   var qg=grams(n), out=[];
   for(var i=0;i<SRC.length;i++){var nm2=norm(SRC[i].n);if(!nm2)continue;
     if(nm2.indexOf(n)>-1||n.indexOf(nm2)>-1){out.push({s:SRC[i],sc:1});continue}
     var g=grams(nm2),hit=0,tot=0,k;for(k in qg){tot++;if(g[k])hit++}
     var sc=tot?hit/tot:0; if(sc>=0.5)out.push({s:SRC[i],sc:sc});
     if(out.length>400)break;
   }
   out.sort(function(a,b){return b.sc-a.sc});
   return out.slice(0,6).map(function(x){return x.s});
 }
 function search(v){
   var n=norm(v);
   if(n.length<2){sug.innerHTML='';return}
   var ln=loose(n), hits=[];
   for(var i=0;i<SRC.length;i++){ if(IDX[i].indexOf(n)>-1 || (ln.length>2 && LIDX[i].indexOf(ln)>-1)){ hits.push(SRC[i]); if(hits.length>=8)break; } }
   hits.sort(function(a,b){return (a.cat?1:0)-(b.cat?1:0)});
   if(hits.length){
    var exact=hits.some(function(x){var nm3=norm(x.n);return nm3===n||nm3.indexOf(n)===0});
    var total0=(META.total||CAT.length).toLocaleString('ar-EG');
    sug.innerHTML=(exact?'':'<div class="footnote" style="margin:2px 0 6px">مفيش اسم مطابق بالظبط لـ«'+esc(v)+'» — دي أقرب نتايج في '+total0+' دوا:</div>')+hits.map(sugRow).join('');
    return;
   }
   var near=closest(v,n);
   var total=(META.total||CAT.length).toLocaleString('ar-EG');
   var h='<div class="note" style="margin:6px 0 0"><p><b>«'+esc(v)+'» مش موجود بالاسم ده.</b> دوّرنا في '+total+' دوا.</p>';
   if(near.length){ h+='<p style="margin-top:6px">يمكن تقصد واحد من دول:</p><div style="margin-top:4px">'+near.map(sugRow).join('')+'</div>'; }
   h+='<p class="adv" style="margin-top:6px">جرّب اسم المادة الفعالة، أو اكتب أول حرفين من الاسم.</p></div>';
   sug.innerHTML=h;
 }
 function obj(key){ return byKey[key]; }
 function pairBlock(A,B){
  var ai=ixId(A), bi=ixId(B);
  var dk=(ai&&bi)?ddKey(ai,bi):'', dl=dk?DD[dk]:undefined, ex=dk?EX[dk]:undefined;
  var an=short(A.n), bn=short(B.n);
  function leaflet(s){ var t=s.dose||''; var mm=t.match(/أقصى[^0-9]{0,12}([0-9]+)\s*(جم|مجم|ملجم)/); var max=mm?(mm[1]+' '+mm[2]):''; return {max:max,food:/بعد الأكل/.test(t),has:!!(max||/بعد الأكل/.test(t))}; }
  if(!dl){
   var ka=!!(ai&&DDID[ai]), kb=!!(bi&&DDID[bi]);
   if(ka&&kb){
    return {lvl:3,cls:'none',html:'<div class="block" style="border-color:var(--line)"><h5>'+esc(an)+' + '+esc(bn)+'<span class="pill" style="margin-inline-start:auto">مفيش تعارض مسجّل</span></h5><p>مفيش تعارض مسجّل بينهم في المرجع.</p><p class="adv">ده معناه إن المرجع مالوش تعارض مسجّل بين الدواين، مش ضمان إن مفيش تعارض.</p></div>'};
   }
   var missing=!ka&&!kb?(an+' و'+bn):(!ka?an:bn), wblock='';
   [A,B].forEach(function(s){ if(s.rxnote){ wblock+='<div class="note" style="margin-top:8px;border:1px dashed var(--amber);background:var(--ambersoft)"><p><b>تحذير مكتوب على صفحة '+esc(short(s.n))+' نفسها:</b> '+esc(s.rxnote)+'</p></div>'; } });
   return {lvl:3,cls:'missing',html:'<div class="block" style="border-color:var(--line)"><h5>'+esc(an)+' + '+esc(bn)+'<span class="pill" style="margin-inline-start:auto">مش موجود في المرجع</span></h5>'+wblock+'<p style="margin-top:8px"><b>'+esc(missing)+'</b> مش موجود في مرجع التعارضات اللي بنستخدمه، فمفيش حكم نقدر نقوله على الزوج ده.</p><p class="adv">كون الدوا مش في المرجع مش معناه إنه آمن. اسأل الدكتور أو الصيدلي.</p></div>'};
  }
  var body=ex?esc(ex.t):(dl==='Unknown'?'المرجع فيه الزوج ده، بس مصنّفش درجة خطورته. يعني إحنا مش عارفين، مش إن مفيش مشكلة.':'الشرح التفصيلي في نشرة الدوا.');
  var L=leaflet(A).has?leaflet(A):leaflet(B), act;
  if(dl==='Major'){ act='متاخدهمش مع بعض. خد واحد بس.';
    var pick=leaflet(A).has?A:B, pn=short(pick.n), extra=[];
    if(leaflet(pick).food) extra.push('خد '+pn+' بعد الأكل');
    if(leaflet(pick).max) extra.push('وأقصى حاجة '+leaflet(pick).max+' في اليوم');
    if(extra.length) act+=' لو محتاج مسكن، '+extra.join('، ')+'.';
  } else if(dl==='Moderate'){ act='كمّل الدوا اللي الدكتور كاتبه زي ما هو، ومتغيّرش جرعته. التاني خده بأقل جرعة وأقصر مدة، ولو حسّيت بأي حاجة غريبة كلّم دكتورك.'; }
  else if(dl==='Unknown'){ act='المرجع مش مصنّف التعارض بينهم، فخدهم بكلام الدكتور أو الصيدلي بالظبط.'; }
  else { act='التزم بالجرعة اللي في النشرة.'; }
  var lvl=dl==='Major'?0:(dl==='Moderate'?1:2);
  return {lvl:lvl,cls:dl,html:'<div class="block" style="border-color:'+LVC[dl]+'"><h5 style="color:'+LVC[dl]+'">'+esc(an)+' + '+esc(bn)+(dl==='Major'?' — متاخدهمش مع بعض':'')+'<span class="pill" style="white-space:nowrap;margin-inline-start:auto;background:'+LVB[dl]+';color:'+LVC[dl]+'">'+(dl==='Moderate'?WARNICON:'')+esc(LV[dl]||dl)+'</span></h5><p>'+body+'</p><p class="adv">'+act+'</p></div>'};
 }
 function render(){
  chips.innerHTML=sel.map(function(k){var s=obj(k);return '<span class="chip on" data-rm="'+esc(k)+'">'+esc(short(s.n))+' ×</span>'}).join('');
  if(!sel.length){
   out.innerHTML='<div class="note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg><p>لسه مضفتش حاجة. اكتب اسم الدوا فوق واضغط «ضيف» — هيفضل محفوظ على جهازك.</p></div>';
   return;
  }
  var items=sel.map(obj), pairs=[],i,j;
  for(i=0;i<items.length;i++)for(j=i+1;j<items.length;j++)pairs.push(pairBlock(items[i],items[j]));
  pairs.sort(function(a,b){return a.lvl-b.lvl});
  var majors=pairs.filter(function(p){return p.lvl===0}).length, s='';
  if(pairs.length){
   var pn2=pairs.length, ptxt=pn2===1?'زوج واحد':(pn2===2?'زوجين':(pn2<=10?pn2+' أزواج':pn2+' زوج'));
   s+='<div class="slabel"><h2>التعارضات</h2><span>'+ptxt+'</span></div>';
   var cnt={Major:0,Moderate:0,Minor:0,Unknown:0,none:0,missing:0};
   pairs.forEach(function(p){cnt[p.cls]=(cnt[p.cls]||0)+1});
   var judged=cnt.Major+cnt.Moderate+cnt.Minor+cnt.none, parts=[];
   if(cnt.Moderate) parts.push(cnt.Moderate+' متوسط');
   if(cnt.Minor) parts.push(cnt.Minor+' بسيط');
   if(cnt.Unknown) parts.push(cnt.Unknown+' المرجع مش مصنّفه');
   if(cnt.none) parts.push(cnt.none+' زوج مفيش تعارض مسجّل');
   if(cnt.missing) parts.push(cnt.missing+' زوج فيه دوا مش في المرجع');
   var mtxt=majors===1?'تعارض خطر واحد':(majors===2?'تعارضين خطر':(majors<=10?majors+' تعارضات خطرة':majors+' تعارض خطر'));
   if(majors) s+='<div class="note red"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><path d="M12 4l9 16H3L12 4Z"/><path d="M12 10v4"/><path d="M12 17h.01"/></svg><p><b>فيه '+mtxt+' في أدويتك.</b> متاخدهمش مع بعض. خد واحد بس.</p></div>';
   else if(!judged) s+='<div class="note"><p><b>مفيش زوج واحد نقدر نحكم عليه في الأدوية دي.</b>'+(parts.length?' ('+parts.join(' و')+')':'')+' — ده مش معناه إنهم آمنين مع بعض.</p></div>';
   else s+='<div class="note"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5"/><path d="M12 8h.01"/></svg><p>مفيش تعارض خطر بين الأدوية دي'+(parts.length?'، وفي '+parts.join(' و')+' تحت':'')+'.</p></div>';
   s+=pairs.map(function(p){return p.html}).join('');
  } else {
   s+='<div class="note"><p>دوا واحد بس — مفيش تعارضات تتحسب. ضيف التاني.</p></div>';
  }
  s+='<div class="slabel" style="margin-top:14px"><h2>الجرعة المعتادة</h2><span>من النشرة</span></div>';
  items.forEach(function(x){
   var dose=x.dose?esc(x.dose):(x.cat?'<b>الجرعة مش متاحة للدوا ده</b> — المصدر مش بيحملها. شوف النشرة أو اسأل الصيدلي.':'<b>الجرعة مش متسجلة على صفحة الدوا</b> — شوف النشرة.');
   s+='<div class="block"><h5>'+esc(short(x.n))+(x.rx?' <i class="rx">بالروشتة</i>':'')+'</h5><p style="color:var(--muted);font-size:0.9rem">'+esc(x.ing||'غير متاح')+'</p><div class="dose2">'+dose+'</div>'+(x.ageLine?'<p class="adv" style="margin-top:6px">'+esc(x.ageLine)+'</p>':'')+(x.rxnote?'<p class="adv" style="margin-top:6px"><b>خد بالك:</b> '+esc(x.rxnote)+'</p>':'')+(x.id?'<a class="btn mt8" href="drug-'+esc(x.id)+'.html">افتح صفحة الدوا</a>':'')+'</div>';
  });
  out.innerHTML=s;
  foot.textContent='الجرعات منشورة من النشرة، راجع دكتورك لو عندك مرض مزمن أو بتاخد دوا تاني.';
 }
 // catalogue rows that link to a full page inherit that page's dose and warning
 SRC.forEach(function(s){ if(s.cat&&s.id&&byId[s.id]){ var d=byId[s.id]; s.dose=d.dose||''; s.rxnote=d.rxnote||''; s.ageLine=d.ageLine||''; s.rx=!!d.rx; } });
 q.addEventListener('input',function(){search(q.value)});
 q.addEventListener('keydown',function(e){if(e.key==='Enter'){var f=document.querySelector('#sug [data-add]');if(f)add(f.getAttribute('data-add'))}});
 document.getElementById('go').onclick=function(){var f=document.querySelector('#sug [data-add]');if(f)add(f.getAttribute('data-add'))};
 sug.addEventListener('click',function(e){var r=e.target.closest('[data-add]');if(r)add(r.getAttribute('data-add'))});
 chips.addEventListener('click',function(e){var r=e.target.closest('[data-rm]');if(r)remove(r.getAttribute('data-rm'))});
 render();
})();
