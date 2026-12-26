function docGloss(docKey,word){var d=GLOSSDOC[docKey];return d&&d[word]?d[word]:null}

function glossForms(w){var out=[w],seen={};function add(x){x&&x.length>3&&!seen[x]&&(seen[x]=1,out.push(x))}seen[w]=1,add(w.replace(/^ال/,""));var noPre=w.replace(/^[وفبلك]/,"");return add(noPre),add(noPre.replace(/^ال/,"")),out.slice().forEach(function(b){for(var prons=["ها","هم","كم","نا","ه"],i=0;i<prons.length;i++){var pn=prons[i];b.length-pn.length>3&&b.slice(-pn.length)===pn&&(add(b.slice(0,b.length-pn.length)),add(b.slice(0,b.length-pn.length).replace(/^ال/,"")))}}),out}

function glossLookup(docKey,word){var forms=glossForms(word).concat(glossRootForms(word));if(docKey)for(var i=0;i<forms.length;i++){var d=docGloss(docKey,forms[i]);if(d)return d}for(var j=0;j<forms.length;j++)if(GLOSSSUNNA[forms[j]])return[word,GLOSSSUNNA[forms[j]]];for(var k2=0;k2<forms.length;k2++)if(GLOSS[forms[k2]])return GLOSS[forms[k2]];return null}

function nzw(x){return x.replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,"").replace(/[\u0622\u0623\u0625]/g,"ا").replace(/\u0649/g,"ي").replace(/\u0629/g,"ه").replace(/[^\u0621-\u064A]+/g,"")}

function firstSentences(text,n){for(var parts=text.split(/(?<=[\.\u061F\u06D4])\s+/),out="",words=0,i=0;i<parts.length;i++)if(out+=(out?" ":"")+parts[i],(words+=parts[i].split(/\s+/).length)>=n)return{text:out,more:i<parts.length-1};return{text:out,more:!1}}

function nameWords(){if(NAME_WORDS)return NAME_WORDS;NAME_WORDS={};for(var i=0;i<NARRATORS.length;i++)for(var ws=norm(NARRATORS[i]||"").split(" "),j=0;j<ws.length;j++)ws[j].length>2&&(NAME_WORDS[ws[j]]=1);return NAME_WORDS}

function isName(tok){var k=norm(tok);if(!k)return!1;var nw=nameWords();if(nw[k])return!0;for(var parts=k.split(" "),i=0;i<parts.length;i++)if(nw[parts[i]])return!0;return!1}

function chainSeg(seg){var t=String(seg||"").split(/\s+/).map(nzw).filter(Boolean);if(!t.length||t.length>14)return!1;for(var i=0,saw=!1;i<t.length&&CHAIN_FORM.test(t[i]);)i++,saw=!0;if(!saw)return!1;for(var j=i;j<t.length;j++)if(CHAIN_VERB.test(t[j]))return!1;return t.length-i<=8}

function matnCut(txt){var s=String(txt||"");if(!s)return 0;var i,segs=[],start=0;for(i=0;i<s.length;i++)"،"===s.charAt(i)&&(segs.push([start,i]),start=i+1);segs.push([start,s.length]);for(var k=0;k<segs.length;k++){var seg=s.slice(segs[k][0],segs[k][1]);if(!chainSeg(seg)){var off=segs[k][0],m=/^\s*(?:و|ف)?(?:قال|قالت|يقول|فقال|أن|أنه|أنها|عن|سمعت)\s*:?\s*/.exec(seg);return m&&m[0].trim()&&(off=segs[k][0]+m[0].length),off}}return 0}

function glossNameNext(parts,i){for(var j=i+1,seen=0;j<parts.length&&seen<1;)parts[j]&&!/^\s+$/.test(parts[j])?seen++:j++;return j<parts.length&&!!GLOSS_NAME_NEXT[nzw(parts[j])]}

function linkWords(txt,docKey){var parts=txt.split(/(\s+)/),out=[],seen={},pos=0,cut=matnCut(txt);GWCYC=0;for(var i=0;i<parts.length;i++){var tok=parts[i];if(tok&&!/^\s+$/.test(tok)){var core=tok,tail="",tm=/[\u060C\u061B\u061F.,!?:؛]+$/.exec(tok);tm&&(tail=tm[0],core=tok.slice(0,tok.length-tail.length));var k=nzw(core),hit=k?glossLookup(docKey,k):null;hit&&glossNameNext(parts,i)&&(GLOSS_GUARD_SUPPRESSED++,hit=null),hit&&!seen[k]&&pos>=cut?(seen[k]=1,GWORDS.push(k),GWCYC=GWCYC%4+1,out.push('<span class="gw gwc'+GWCYC+'" data-gw="'+k+'" data-doc="'+esc(docKey)+'">'+esc(core)+"</span>"+esc(tail))):out.push(esc(tok)),pos+=tok.length}else out.push(tok),pos+=tok.length}return out.join("")}

function openSheet(key,listMode){var sh=document.getElementById("gsheet");sh||((sh=document.createElement("div")).id="gsheet",sh.className="gsheet",sh.innerHTML='<div class="gshead"><span class="gword"></span><button class="gx" aria-label="إغلاق">×</button></div><div class="gsrc"></div><div class="gmean"></div>',document.body.appendChild(sh),sh.querySelector(".gx").onclick=function(ev){ev.stopPropagation(),closeSheet()},sh.onclick=function(ev){ev.stopPropagation()});var word=sh.querySelector(".gword"),src=sh.querySelector(".gsrc"),mean=sh.querySelector(".gmean");if(listMode){word.textContent="كلمات هذا الحديث",src.textContent=ar(listMode.length)+" كلمة لها معنى";var h='<div class="glist">';listMode.forEach(function(k,n){h+='<button class="gitem" data-gw="'+k+'"><b>'+esc(k)+"</b><span>"+esc(GLOSS[k][0].slice(0,60))+"…</span></button>"}),mean.innerHTML=h+"</div>",mean.querySelectorAll(".gitem").forEach(function(b){b.onclick=function(){openSheet(b.dataset.gw)}})}else{var e=GLOSS[key];if(!e)return;word.textContent=key,src.textContent="",mean.textContent=e[0]}sh.classList.add("on"),document.body.classList.add("sheetopen");var el=document.querySelector('.gw[data-gw="'+key+'"]');el&&!listMode&&el.getBoundingClientRect().bottom>.55*window.innerHeight&&el.scrollIntoView({block:"center",behavior:"smooth"})}

function ensureIndex(){if(VOCAB)return Promise.resolve();if(!IDXP){var one=function(bust){return loadJS("data/index.js"+(bust?"?r="+Date.now():"")).then(function(){var X0=window.IDX;if(!X0||"string"!=typeof X0.v||!X0.o)throw new Error("index-broken");VOCAB=(X=X0).v.split("\n"),OFF=new Uint32Array(b64(X.o).buffer),POST=b64(X.p)})};IDXP=one(0).catch(function(){return one(1)}).catch(function(){throw IDXP=null,new Error("index-broken")})}return IDXP}

function idxHex(ch){return ch.charCodeAt(0).toString(16)}

function idxKeyFor(t){if(!t||!IDXK)return null;if(t.length>=2){var k2=idxHex(t.charAt(0))+"-"+idxHex(t.charAt(1));if(IDXK[k2])return k2}var k1=idxHex(t.charAt(0));if(IDXK[k1])return k1;if(t.length>=2){var k2b=idxHex(t.charAt(0))+"-"+idxHex(t.charAt(1));if(IDXK[k2b])return k2b}return null}

function loadShard(k){if(SHP[k])return SHP[k];var one=function(bust){return loadJS("data/idx/"+k+".js"+(bust?"?r="+Date.now():"")).then(function(){var o=window.IDXSH&&window.IDXSH[k];if(!o||"string"!=typeof o.v||!o.o)throw new Error("shard-broken");return SHV[k]={words:String(o.v).split("\n"),offs:new Uint32Array(b64(o.o).buffer),post:b64(o.p)},SHV[k]})};return SHP[k]=one(0).catch(function(){return one(1)}).catch(function(){return SHP[k]=null,null})}

function buildIndexFromShards(){var keys=Object.keys(SHV);if(keys.length){var i,j,rows=[];for(i=0;i<keys.length;i++){var sh=SHV[keys[i]];for(j=0;j<sh.words.length;j++)rows.push([sh.words[j],sh.post,sh.offs[j],sh.offs[j+1]])}rows.sort(function(a,b){return a[0]<b[0]?-1:a[0]>b[0]?1:0});var total=0;for(i=0;i<rows.length;i++)total+=rows[i][3]-rows[i][2];var post=new Uint8Array(total),offs=new Uint32Array(rows.length+1),p=0;for(VOCAB=[],i=0;i<rows.length;i++)VOCAB.push(rows[i][0]),offs[i]=p,post.set(rows[i][1].subarray(rows[i][2],rows[i][3]),p),p+=rows[i][3]-rows[i][2];offs[rows.length]=p,OFF=offs,POST=post}}

function ensureIndexFor(q){if(VOCAB)return Promise.resolve();if(!IDXKP){var mone=function(bust){return loadJS("data/idx/manifest.js"+(bust?"?r="+Date.now():"")).then(function(){var L=window.IDXKEYS||[];if(!L.length)throw new Error("idx-manifest");IDXK={};for(var i=0;i<L.length;i++)IDXK[L[i]]=1})};IDXKP=mone(0).catch(function(){return mone(1)}).catch(function(){throw IDXK=null,IDXKP=null,new Error("idx-manifest")})}return IDXKP.then(function(){for(var words=String(q||"").trim().split(/\s+/).filter(Boolean),keys={},any=!1,i=0;i<words.length;i++)for(var base=norm(words[i]),forms=[base].concat(variants(base)),j=0;j<forms.length;j++){var k=idxKeyFor(forms[j]);k&&(keys[k]=1,any=!0)}if(!any){var k0=idxKeyFor(norm(words[0]||""));k0&&(keys[k0]=1)}var ks=Object.keys(keys);if(ks.length)return Promise.all(ks.map(loadShard)).then(function(){if(buildIndexFromShards(),!VOCAB)throw new Error("index-broken")})})}

function idxRetryLine(){return'<div class="hint" data-idxretry="1" style="text-decoration:underline;cursor:pointer">تعذّر تحضير الفهرس. اضغط لتحديثه</div>'}

function ensureGlossary(){return GLOSSL=!0,Promise.resolve()}

function fbStatus(d){var M2=window.FBMAP;if(!M2||!M2.st)return null;var c=M2.st.charAt(d);if("0"===c||""===c||"9"===c)return null;var key=["row","no_commentary","pending","unlocated"][+c];return M2.lines&&M2.lines[key]||null}

function ensureSharhFull(){return Promise.resolve()}

function ensureSharh(){return Promise.resolve()}

function nHadith(n){return arCount(n,"حديث","حديثان","أحاديث","حديثًا")}

function nBook(n){return arCount(n,"كتاب","كتابان","كتب","كتابًا")}

function nBab(n){return arCount(n,"باب","بابان","أبواب","بابًا")}

function nTopic(n){return arCount(n,"موضوع","موضوعان","موضوعات","موضوعًا")}

function nMasala(n){return arCount(n,"مسألة","مسألتان","مسائل","مسألة")}

function nAthar(n){return arCount(n,"أثر","أثران","آثار","أثرًا")}

function cite(s){return String(null==s?"":s).replace(/([صج])[\s\u00A0]*([0-9]+)/g,function(m,a,b){return a+" "+b}).replace(/[0-9]/g,function(d){return"٠١٢٣٤٥٦٧٨٩"[+d]})}

function saw(t){return esc(t).replace(/\uFDFA/g,'<span class="saw">ﷺ</span>')}

function xlIds(){return XLIDS||((XLIDS=window.XL||{s:[],gz:[],sr:[]}).s=XLIDS.s||[],XLIDS.gz=XLIDS.gz||[],XLIDS.sr=XLIDS.sr||[],XLIDS._s={},XLIDS._gz={},XLIDS._sr={},XLIDS.s.forEach(function(i){XLIDS._s[i]=1}),XLIDS.gz.forEach(function(i){XLIDS._gz[i]=1}),XLIDS.sr.forEach(function(i){XLIDS._sr[i]=1}),XLIDS)}

function qAutoParts(txt){for(var key=String(txt||"").replace(/\s+/g," ").trim(),A=window.QSPANS_AUTO||[],i=0;i<A.length;i++)if(String(A[i].t).replace(/\s+/g," ").trim()===key)return A[i].p||null;return null}

function qRefLabel(r){var m=/^(\d+):(\d+)(?:-(\d+))?$/.exec(String(r||""));return m?ar(+m[1])+":"+ar(+m[2])+(m[3]?"-"+ar(+m[3]):""):""}

function rqSpanFor(i){for(var A=window.RQSPANS||[],k=0;k<A.length;k++)if(+A[k].i===+i)return A[k];return null}

function rqVerseHTML(sp){if(!sp||!sp.parts||!sp.parts.length)return"";var inner=sp.ref+"|"+sp.parts.map(function(x){return String(x).trim()}).join(" * "),html="";return sp.b&&sp.bm&&(html+='<div class="aybasmala">'+esc(sp.bm)+"</div>"),html+verseLayout("{"+esc(inner)+"}")}

function variants(w){var out=[w],seen={};seen[w]=1;for(var pass=0;pass<2;pass++)for(var i=0;i<out.length;i++)for(var p=0;p<PRE.length;p++){var pre=PRE[p];if(0===out[i].lastIndexOf(pre,0)&&out[i].length-pre.length>=3){var v=out[i].slice(pre.length);seen[v]||(seen[v]=1,out.push(v))}}return out}

function lowerBound(t){for(var lo=0,hi=VOCAB.length;lo<hi;){var m=lo+hi>>1;VOCAB[m]<t?lo=m+1:hi=m}return lo}

function rangeEnd(t,lo){for(var hi=lo;hi<VOCAB.length&&0===VOCAB[hi].lastIndexOf(t,0);)hi++;return hi}

function paint(bm,lo,hi){for(var v=lo;v<hi;v++)for(var p=OFF[v],end=OFF[v+1],n=0;p<end;){var b,shift=0,val=0;do{val|=(127&(b=POST[p++]))<<shift,shift+=7}while(128&b);bm[(n+=val)>>3]|=1<<(7&n)}}

function searchQuery(q){var t0=(window.performance||Date).now(),raw=(q||"").trim();if(!raw)return{hits:null,ms:0,terms:[],phrases:[]};var phrases=[],rest=raw.replace(/"([^"]+)"/g,function(_,p){return phrases.push(norm(p))," "}),terms=norm(rest).split(" ").filter(function(w){return w.length>=2});if(phrases.forEach(function(p){p.split(" ").forEach(function(w){w.length>=2&&terms.indexOf(w)<0&&terms.push(w)})}),phrases=phrases.filter(function(p){return p.indexOf(" ")>0}),!terms.length)return{hits:null,ms:0,terms:[],phrases:[]};COUNTBUF&&COUNTBUF.length===N?COUNTBUF.fill(0):COUNTBUF=new Uint16Array(N);for(var anyTerm=!1,matched=0,i=0;i<terms.length;i++){for(var t=terms[i],vs=variants(t),bm=new Uint8Array(NBYTES),any=!1,j=0;j<vs.length;j++){var lo=lowerBound(vs[j]);if(!(lo>=VOCAB.length||0!==VOCAB[lo].lastIndexOf(vs[j],0))){var hi=rangeEnd(vs[j],lo);VOCAB[lo]===vs[j]&&!0,t.length<3&&(hi=lo+1),hi-lo>60&&(hi=lo+60),paint(bm,lo,hi),any=!0}}if(!any)for(var cont=0,vi=0;vi<VOCAB.length&&cont<2e3;vi++)VOCAB[vi].indexOf(t)>=0&&(paint(bm,vi,vi+1),any=!0,cont++);if(any){anyTerm=!0,matched++;for(var n=0,b=0;b<NBYTES;b++){var byte=bm[b];if(byte)for(var bit=0;bit<8;bit++)byte&1<<bit&&n<N&&COUNTBUF[n]++,n++;else n+=8}}}if(!anyTerm)return{hits:[],ms:(window.performance||Date).now()-t0,terms:terms,phrases:phrases,counts:COUNTBUF};var d,maxC=0;for(d=0;d<N;d++)COUNTBUF[d]>maxC&&(maxC=COUNTBUF[d]);var need=maxC,hits=[];for(d=0;d<N;d++)COUNTBUF[d]>=need&&hits.push(d);return hits.sort(function(a,b){return COUNTBUF[b]-COUNTBUF[a]||a-b}),{hits:hits,counts:COUNTBUF,matched:matched,terms:terms,phrases:phrases,ms:(window.performance||Date).now()-t0}}

function hlRegex(term){if(rxCache[term])return rxCache[term];var chars=term.split("").map(function(c){return"ا"===c?"[اأإآ]":"ي"===c?"[يى]":"ه"===c?"[هة]":"و"===c?"[وؤ]":c.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")}),rx=new RegExp("("+chars.join("[ً-ْٰـ]*")+")","g");return rxCache[term]=rx,rx}

function snippet(text,terms){for(var pos=-1,i=0;i<terms.length&&pos<0;i++)pos=text.search(hlRegex(terms[i]));pos<0&&(pos=0);var start=Math.max(0,pos-50),end=Math.min(text.length,start+150),s=text.slice(start,end);start>0&&(s="…"+s),end<text.length&&(s+="…");for(var j=0;j<terms.length;j++)s=s.replace(hlRegex(terms[j]),"<mark>$1</mark>");return s}

function treeOpenMap(){try{return JSON.parse(localStorage.getItem("treeopen")||"{}")||{}}catch(e){return{}}}

function treeIsOpen(k){return 1===treeOpenMap()[k]}

function treeSetOpen(k,v){var m=treeOpenMap();v?m[k]=1:delete m[k];try{localStorage.setItem("treeopen",JSON.stringify(m))}catch(e){}}

function segCount(b){return Math.max(1,Math.ceil((b&&b.n?b.n:1)/SEGN))}

function loadBookAll(id){var b=bookById(id);if(!b)return Promise.reject(new Error(id));if(TEXT[id]&&TEXT[id].length>=b.n)return Promise.resolve(TEXT[id]);var k=0,n=segCount(b),step=function(){return k>=n?Promise.resolve(TEXT[id]):segLoad(id,k++).then(step)};return step()}

function loadBook(id){return loadBookAll(id)}

function loadBabsFor(id){return BABS[id]?Promise.resolve(!0):(BABP[id]||(BABP[id]=loadJS("data/babs/"+id+".js").then(function(){var raw=window.BABZ;if(window.BABZ=null,"string"!=typeof raw)throw new Error("babs");return gunzipText(b64bytes(raw))}).then(function(txt){var o=JSON.parse(txt);return BABS[id]=o&&o.n||(Array.isArray(o)?o:[]),BABT[id]=o&&o.t||null,BABSX[id]=o&&o.s||null,!0}).then(null,function(){return BABP[id]=null,!1})),BABP[id])}

function loadBabs(id){if(!id){var ids=(window.TREE&&window.TREE.books?window.TREE.books:BOOKS).map(function(b){return b.id});return loadBid().then(function(){return ids.reduce(function(pr,x){return pr.then(function(){return loadBabsFor(x)})},Promise.resolve(!0))}).then(function(){return!!BID})}return loadBid().then(function(){return loadBabsFor(id)}).then(function(){return!!BID})}

function warmBookData(ids){ids&&ids.length&&afterPaint(function(){loadBid().then(function(){ids.slice(0,4).reduce(function(pr,id){return pr.then(function(){return loadBabsFor(id)})},Promise.resolve(!0))}).then(null,function(){})})}

function textOf(doc){var b=BOOKS[bookIndex(doc)],arr=TEXT[b.id];return arr?arr[doc-b.start]:null}

function matnOf(doc){return textOf(doc)}

function narratorOf(doc){var n=NAR[doc];return 65535===n?null:NARRATORS[n]}

function defOpen(k){return"1"===localStorage.getItem("def"+k)}

function showFullText(){return!0}

function tkTitle(sec,rec){return tkRec(sec,rec).title||""}

function tkSiraBranch(br){return tkSiraLabel("br-"+br.id,br.title||"")}

function isDark(){return"night"===currentMode()}

function currentLayout(){return localStorage.getItem("layout")||"normal"}

function applyLayout(){var l=currentLayout();"normal"===l?document.documentElement.removeAttribute("data-layout"):document.documentElement.setAttribute("data-layout",l)}

function layoutChips(cur){var out='<div class="fontchips">';return LAYOUTS.forEach(function(l){out+='<button class="fontchip'+(cur===l[0]?" sel":"")+'" data-layout-pick="'+l[0]+'">'+l[1]+"</button>"}),out+"</div>"}

function modeChips(cur){var out='<div class="fontchips">';return MODES.forEach(function(m){out+='<button class="fontchip'+(cur===m[0]?" sel":"")+'" data-mode-pick="'+m[0]+'">'+m[1]+"</button>"}),out+"</div>"}

function themeChips(cur){var out='<div class="fontchips">';return THEMES.forEach(function(th){out+='<button class="fontchip thchip'+(cur===th[0]?" sel":"")+'" data-theme-pick="'+th[0]+'"><span class="thsw th-'+th[0]+'"><i></i><i></i><i></i></span>'+th[1]+"</button>"}),out+"</div>"}

function shownText(doc){return showFullText()?textOf(doc)||"":matnOf(doc)||""}

function gradeOf(doc){var g=GRD[doc];return 65535===g?null:GRADES[g]}

function shareBarHTML(){return inHisnSection()?"":shareParts()?'<div class="sharebar"><button class="shbtn" data-share="img">مشاركة كصورة</button><button class="shbtn ghost" data-share="copy">نسخ النص</button></div>':""}

function siraHomeFrame(){for(var i=stack.length-1;i>=0;i--)if(stack[i].fn===seerahHome)return i;return null}

function jumpTo(i){for(homeMode(!1);stack.length>i+1;)stack.pop();stack[stack.length-1].fn()}

function crumbBar(){if(stack.length<3)return"";for(var html='<nav class="crumbs"><a class="clink" data-i="0">الرئيسية</a>',i=1;i<stack.length;i++){html+='<span class="csep">‹</span>',html+=i===stack.length-1?'<span class="ccur">'+esc(stack[i].label)+"</span>":'<a class="clink" data-i="'+i+'">'+esc(stack[i].label)+"</a>"}return html+"</nav>"}

function bindCrumbs(){Array.prototype.forEach.call(view.querySelectorAll(".clink"),function(a){a.onclick=function(e){e.stopPropagation(),jumpTo(+a.dataset.i)}})}

function screenHead(title,meta){return'<header class="phead"><h1>'+esc(title)+"</h1>"+(meta?'<div class="pmeta">'+meta+"</div>":"")+"</header>"}

function dateLine(){var g0=new Date,gs0="";try{gs0=g0.toLocaleDateString("ar",{day:"numeric",month:"long",year:"numeric"})}catch(e){gs0=ar(g0.getDate())+" "+ar(g0.getMonth()+1)+" "+ar(g0.getFullYear())}var greg='<span class="dl dg">'+gs0.replace(/[0-9]/g,function(d){return"٠١٢٣٤٥٦٧٨٩"[+d]})+" م</span>",hi=hijriInfo(1),hij="";if(hi&&hi[0]){var m=hi[0][0],d=hi[0][1],y=hi[0][3];hij='<span class="dl dh">'+ar(d)+" "+HIJRI_MONTHS[m-1]+(y?" "+ar(y):"")+" هـ</span>"}return'<span class="dlrow">'+greg+hij+'</span><span class="dls">صلى على سيدنا النبي</span>'}

function dateLineOld(){var out=[],hi=hijriInfo(1);if(hi&&hi[0]){var m=hi[0][0],d=hi[0][1],y=hi[0][3];out.push('<span class="dl">'+ar(d)+" "+HIJRI_MONTHS[m-1]+(y?" "+ar(y):"")+" هـ</span>")}var g=new Date,gs="";try{gs=g.toLocaleDateString("ar",{day:"numeric",month:"long",year:"numeric"})}catch(e){gs=ar(g.getDate())+" "+ar(g.getMonth()+1)+" "+ar(g.getFullYear())}return out.push('<span class="dl">'+gs.replace(/[0-9]/g,function(d){return"٠١٢٣٤٥٦٧٨٩"[+d]})+" م</span>"),out.join("")}

function loadSeerah(){return(window.SEERAHEV?Promise.resolve():loadJS("data/seerah_events.js").catch(function(){return null})).then(function(){return window.SEERAHP?null:loadJS("data/seerah_manifest.js").catch(function(){return null})}).then(function(){return tkLoad("seerah")})}

function siraManPeriod(id){for(var P=siraManifest(),i=0;i<P.length;i++)if(P[i].id===id)return P[i];return null}

function siraNorm(ev){return(ev.sections||[]).forEach(function(s){void 0===s.h&&void 0!==s.heading&&(s.h=s.heading),void 0===s.t&&void 0!==s.text&&(s.t=s.text)}),ev}

function loadSiraBranch(per,br){var key=per.id+"/"+br.id;if(SIRAB[key])return Promise.resolve(SIRAB[key]);var take=function(){var evs=((window.SIRAEVB||{})[br.id]||[]).map(siraNorm);return SIRAB[key]=evs,window.SEERAHEV=(window.SEERAHEV||[]).concat(evs),evs};return window.SIRAEVB&&window.SIRAEVB[br.id]?Promise.resolve(take()):br.file?loadJS(br.file).then(take,function(){return null}):Promise.resolve(take())}

function srchNorm(t){return stripD(String(t||"")).replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه").trim()}

function sq(t){return srchNorm(t).replace(/\s+/g," ").trim()}

function srchHit(hay,qn){if(!qn||!hay)return 0;if(hay===qn)return 3;var at=hay.indexOf(qn);return at<0?0:0===at||" "===hay.charAt(at-1)?2:1}

function srchSort(list){return list.sort(function(a,b){return(b.s||0)-(a.s||0)||(a.o||0)-(b.o||0)}),list}

function srchBind(input,box,run,opts){if(input&&box){opts=opts||{};var timer=null,tok=0,fire=function(){var v=(input.value||"").trim(),my=++tok;if(!v)return box.innerHTML="",void(opts.restore&&opts.restore());opts.hide&&opts.hide(),run(v,srchNorm(v),function(html){my===tok&&(box.innerHTML=html)})};input.addEventListener("input",function(){clearTimeout(timer),timer=setTimeout(fire,200)}),input.addEventListener("keydown",function(e){"Enter"===e.key&&(e.preventDefault(),clearTimeout(timer),fire(),opts.enter&&opts.enter((input.value||"").trim()))})}}

function teaserFromText(t,words){var lim=words||6;if(!t)return"";var i=t.search(/["«“]/);if(i<0)return"";var s=t.slice(i+1),j=s.search(/["»”]/);j>0&&(s=s.slice(0,j));var w=s.replace(/\s+/g," ").trim().split(" ");return w.length<=lim?w.join(" "):w.slice(0,lim).join(" ")+" …"}

function teaserOf(doc,words){var t=matnOf(doc)||textOf(doc)||"",m=t.match(/(?:قال|يقول|قَالَ|يَقُولُ)\s+(?:رسول|رَسُولُ)\s+الله|قال\s+النبي|قَالَ\s+النَّبِيُّ/),lim=words||14,w=(m?t.slice(m.index):t).split(/\s+/);return w.length<=lim?w.join(" "):w.slice(0,lim).join(" ")+" …"}

function sharhUrl(txt){return""}

function sharhLink(txt){return""}

function bindSharhLink(root){root&&root.addEventListener("click",function(e){var b=e.target.closest("[data-sharh]");if(b){var url=b.dataset.sharh;!1!==navigator.onLine?window.Android&&window.Android.openUrl?window.Android.openUrl(url):b.textContent="يفتح في متصفح الهاتف":b.textContent="لا يوجد اتصال بالإنترنت الآن"}})}

function ensureSharhMap(){return window.SHM?Promise.resolve(window.SHM):(SHMP||(SHMP=loadJS("data/sharh_map.js").then(function(){return window.SHM||null},function(){return null})),SHMP)}

function ensureSharhIdx(){return window.SHX?Promise.resolve(window.SHX):(SHXP||(SHXP=loadJS("data/sharh_idx.js").then(function(){return window.SHX||null},function(){return null})),SHXP)}

function sharhHas(d){return!(!window.SHM||!window.SHM.m||void 0===window.SHM.m[d])}

function ensureSharhDup(){return window.SHDUP?Promise.resolve(window.SHDUP):(SHDP||(SHDP=loadJS("data/sharh_dup.js").then(function(){return window.SHDUP||{}},function(){return{}})),SHDP)}

function sharhDupOf(d){return window.SHDUP&&window.SHDUP[d]||0}

function sharhDupLine(d){var f=sharhDupOf(d);return f?'<button class="shardup" data-dup="'+f+'">تم الشرح في حديث رقم <span class="dupnum">'+ar(NUMS[f]||HNO[f]||f)+"</span></button>":""}

function sharhChunkOf(d){var i,f=window.SHX&&window.SHX.first||[];for(i=f.length-1;i>=0;i--)if(f[i]<=d)return i;return 0}

function loadSharhChunk(ci){return SHCH[ci]?Promise.resolve(SHCH[ci]):loadJS("data/sharh/c"+("00"+ci).slice(-3)+".js").then(function(){var s=(window.SH||{})[ci];return s&&(SHCH[ci]=s),s||null},function(){return null})}

function sharhShow(d){setTitle("الشرح"),setBack(!0),view.innerHTML='<div class="loadrow"><span class="spinner"></span><span>جارٍ تحميل الشرح…</span></div>',Promise.all([ensureSharhIdx(),ensureSharhMap()]).then(function(){return loadSharhChunk(sharhChunkOf(d)).then(function(chunk){var rec=chunk&&chunk[d];if(rec)if(sharhDupOf(d)){var f0=sharhDupOf(d);view.innerHTML='<div class="sharhwrap">'+sharhDupLine(d)+"</div>";var lb=view.querySelector("[data-dup]");lb&&(lb.onclick=function(){push(function(){hadithView(+f0)},"حديث")})}else{var html='<div class="sharhwrap">';rec.g&&(html+='<div class="sharhg">'+esc(rec.g)+"</div>"),html+='<div class="sharhe">'+esc(rec.e||"")+"</div>",rec.h&&rec.h.length&&(html+='<div class="fawaid"><button class="fawbtn" id="fawBtn">فوائد الحديث <span class="fawc">('+ar(rec.h.length)+')</span></button><div class="fawbox" id="fawBox" hidden><ul class="sharhlist">',rec.h.forEach(function(x){html+="<li>"+esc(x)+"</li>"}),html+="</ul></div></div>"),html+="</div>",view.innerHTML=html;var fb=document.getElementById("fawBtn");fb&&(fb.onclick=function(){var bx=document.getElementById("fawBox");bx&&(bx.hidden=!bx.hidden,fb.classList.toggle("open",!bx.hidden))})}else view.innerHTML='<div class="emptyline">لا يوجد شرح لهذا الحديث.</div>'})}).catch(function(){view.innerHTML='<div class="emptyline">تعذّر تحميل الشرح.</div>'})}

function sharhAttach(d){Promise.all([ensureSharhMap(),ensureSharhDup()]).then(function(){var box=view.querySelector(".hadith");if(box&&!box.querySelector(".sharhbtn")&&!box.querySelector(".shardup")){if(sharhDupOf(d)){var dl=document.createElement("button");return dl.className="shardup",dl.innerHTML='تم الشرح في حديث رقم <span class="dupnum">'+ar(NUMS[sharhDupOf(d)]||HNO[sharhDupOf(d)]||sharhDupOf(d))+"</span>",dl.onclick=function(ev){ev.stopPropagation(),push(function(){hadithView(+sharhDupOf(d))},"حديث")},void box.appendChild(dl)}var local=sharhHas(d);if(!local)return;var b=document.createElement("button");b.className="sharhbtn",b.innerHTML="الشرح",b.onclick=function(ev){ev.stopPropagation(),push(function(){sharhShow(d)},"الشرح")},box.appendChild(b)}})}

function sharhMatn(t){for(var s0=String(t||"").replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED]/g,"").replace(/\s*:\s*/g,": ").replace(/\s+/g," "),cut=-1,idx=-1;(idx=s0.indexOf("قال:",idx+1))>=0&&!(idx>.7*s0.length);)cut=idx;if(cut>=0)s0=s0.slice(cut+4);else{var k=s0.indexOf("صلى الله عليه وسلم");k>=0&&k<.5*s0.length&&(s0=s0.slice(k+18))}if(s0=s0.replace(/[^\u0621-\u064A\s]/g," ").replace(/\s+/g," ").trim(),/^(حدثنا|أخبرنا|حدثني|أخبرني|عن |مالك|ابن )/.test(s0)){var k2=s0.indexOf("صلى الله عليه وسلم");k2>=0&&(s0=s0.slice(k2+18))}return(s0=s0.replace(/^(قال|قالا|يقول|أن)\s+/,"").replace(/\s+/g," ").trim()).split(" ").filter(Boolean).slice(0,11).join(" ")}

function dorarUrl(t){return""}

function tafsirReady(){return!(!window.TAFSIRIDX||!(window.TAFSIRIDX.surahs||[]).length)}

function tafsirIndex(){return tafsirReady()?Promise.resolve(window.TAFSIRIDX):loadJS("data/tafsir_index.js").then(function(){return window.TAFSIRIDX||null}).catch(function(){return null})}

function tafsirHome(){try{updAutoCheck("tafsir",!0)}catch(e){}setTitle("التفسير"),setBack(!0);var draw=function(){var I=window.TAFSIRIDX||{surahs:[]},html='<div class="search"><input id="tq" type="search" placeholder="ابحث في آيات القرآن…" autocomplete="off"></div><div class="searchrow"><button class="mode" id="tqgo">ابحث</button></div><div id="tqres"></div>'+recentBox("tafsir");html+='<div class="emptyline">نص الآية، ثم التفسير.</div><div class="rows">',(I.surahs||[]).forEach(function(s){var sub=ar(s.treated||0)+" من "+ar(s.ayat||0)+" آية";html+=row('data-sr="'+s.n+'"',esc(s.name),sub,null,"lvbook")}),html+="</div>",view.innerHTML=html;var tq=document.getElementById("tq"),tqres=document.getElementById("tqres"),TQST={hits:[],shown:0},tqRender=function(){if(tqres&&TQST.hits.length){var n,sh,h2=(n=TQST.hits.length,sh=TQST.shown,'<h2 class="sect">'+(n>sh?"أول "+ar(sh)+" من "+nAyah(n):nAyah(n))+'</h2><div class="rows">');TQST.hits.slice(0,TQST.shown).forEach(function(x,i){h2+='<div class="qrow" data-tq="'+i+'"><span class="qnum">'+ar(x.s)+":"+ar(x.a)+'</span><span class="qtxt">'+esc(String(x.t||"").slice(0,120))+'</span><span class="chev">‹</span></div>'}),h2+="</div>";var left=TQST.hits.length-TQST.shown;left>0&&(h2+='<div class="searchrow"><button class="mode" data-more="1">اعرض المزيد · بقي '+nAyah(left)+"</button></div>"),tqres.innerHTML=h2,tqres.__hits=TQST.hits}},runTq=function(){var v=tq.value.trim();if(tqres){if(!v)return TQST={hits:[],shown:0},void(tqres.innerHTML="");if(!window.AYAHS)return tqres.innerHTML='<div class="hint">جارٍ التحضير…</div>',void ayahsLoad().then(runTq);for(var qn=ayahNorm(v).replace(/\s+/g," ").trim(),A=window.AYAHS||[],AN=ayahNormList(),hits=[],i=0;i<A.length;i++){var asc=srchHit(AN[i],qn);asc&&hits.push({s:A[i].s,a:A[i].a,t:A[i].t,sc:asc,oi:i})}if(hits.sort(function(x,y){return y.sc-x.sc||x.oi-y.oi}),!hits.length)return TQST={hits:[],shown:0},void(tqres.innerHTML='<div class="hint">لا آيات بهذه الكلمة.</div>');TQST={hits:hits,shown:Math.min(40,hits.length)},tqRender()}};if(tq){srchBind(tq,document.getElementById("tqres"),function(v,qn,cb){runTq(),cb(document.getElementById("tqres").innerHTML)});var tg=document.getElementById("tqgo");tg&&(tg.onclick=runTq),ayahsLoad()}view.onclick=function(e){if(e.target.closest("[data-more]"))return TQST.shown=Math.min(TQST.shown+40,TQST.hits.length),void tqRender();var hb=e.target.closest("[data-tq]");if(hb){var hit=(tqres.__hits||[])[+hb.dataset.tq];hit&&push(function(){tafsirSurah(hit.s,hit.a)},"التفسير")}else{if(e.target.closest('[data-recent="tafsir"]'))return openRecent("tafsir");var b=e.target.closest("[data-sr]");if(b){var sr=(window.TAFSIRIDX.surahs||[]).filter(function(x){return+x.n===+b.dataset.sr})[0];push(function(){tafsirSurah(+b.dataset.sr)},sr?sr.name:"التفسير")}}}};if(tafsirReady())return draw();view.innerHTML='<div class="rows"><div class="row">…</div></div>',tafsirIndex().then(function(I){I?draw():view.innerHTML='<div class="emptyline">لم يُضَف التفسير بعد.</div>'})}

function ayahsLoad(){return window.AYAHS?Promise.resolve(window.AYAHS):AYAHS_TRIED?Promise.resolve(window.AYAHS||null):(AYAHS_TRIED=!0,loadJS("data/ayah_text.js").then(function(){return window.AYAHS||null}).catch(function(){return null}))}

function ayahNorm(t){return srchNorm(String(t||"").replace(/\u0671/g,"ا"))}

function ayahNormList(){var A=window.AYAHS||[];return AYAHN&&AYAHN.length===A.length?AYAHN:AYAHN=A.map(function(x){return ayahNorm(x.t).replace(/\s+/g," ").trim()})}

function nAyah(n){return arCount(n,"آية","آيتان","آيات","آية")}

function openRecent(sec){var r=recGet().filter(function(x){return x&&(x.sec||"sunna")===sec})[0];if(r){if("h"===r.k)return push(function(){hadithView(+r.d)},"آخر ما قرأت");if("w"===r.k){var goSec=function(){var ev2=siraEventById(r.d);ev2&&(ev2.sections||[])[r.i]?push(function(){seerahSection(ev2,r.i)},ev2.sections[r.i].h||""):ev2&&push(function(){seerahEvent(ev2)},ev2.title||"")};return window.SEERAHEV?goSec():loadSeerah().then(goSec,function(){})}if("v"===r.k||"s"===r.k){var goEv=function(){var ev=siraEventById(r.d);ev&&push(function(){seerahEvent(ev)},ev.title)};return window.SEERAHEV?goEv():loadSeerah().then(goEv,function(){})}return"q"===r.k&&r.o?push(function(){fiqhQ(r.o)},"آخر ما قرأت"):"t"===r.k?push(function(){tafsirSurah(r.s)},"آخر ما قرأت"):void 0}}

function mushafCfg(){try{return JSON.parse(localStorage.getItem("mushafRem")||"null")||{}}catch(e){return{}}}

function mushafRem(id){var c=mushafCfg()[id]||{};return{on:!!c.on,h:void 0===c.h?"kahf"===id?5:21:c.h,m:void 0===c.m?0:c.m}}

function mushafRemSet(id,v){var c=mushafCfg();c[id]=v,localStorage.setItem("mushafRem",JSON.stringify(c))}

function mushafHHMM(v){return(v.h<10?"0"+v.h:v.h)+":"+(v.m<10?"0"+v.m:v.m)}

function arTimeHTML(id,v){var h12=v.h%12;h12||(h12=12);var pm=v.h>=12,out='<span class="tpick">';out+='<select class="tpsel" data-tp-h="'+id+'">';for(var i=1;i<=12;i++)out+='<option value="'+i+'"'+(i===h12?" selected":"")+">"+ar(i)+"</option>";out+="</select>",out+='<select class="tpsel" data-tp-m="'+id+'">';for(var m=0;m<60;m+=5)out+='<option value="'+m+'"'+(m===v.m?" selected":"")+">"+(m<10?"٠"+ar(m):ar(m))+"</option>";return out+="</select>",out+='<button class="fontchip tpp'+(pm?"":" sel")+'" data-tp-ap="'+id+':am">ص</button>',(out+='<button class="fontchip tpp'+(pm?" sel":"")+'" data-tp-ap="'+id+':pm">م</button>')+"</span>"}

function mushafRowText(row,M){var t="";return row.forEach(function(seg){var S=M[seg[0]];if(S){for(var x=null,i=0;i<S.ayat.length;i++)if(S.ayat[i].n===seg[1]){x=S.ayat[i];break}if(x){var tk=x.text.split(" ");t+=esc(tk.slice(seg[2]-1,seg[3]).join(" ")),seg[4]&&(t+=' <span class="mayn">﴿'+ar(seg[1])+"﴾</span>"),t+=" "}}}),t}

function mushafRowHTML(row,M){return row.h?'<div class="mln msu"><span class="mlt">سُورَةُ '+esc(M[row.h]&&M[row.h].name||MUSHAF_SURAHS[row.h]||"")+"</span></div>":row.b?'<div class="mln mb"><span class="mlt">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</span></div>':'<div class="mln"><span class="mlt">'+mushafRowText(row,M)+"</span></div>"}

function surahView(n,pi){setTitle(MUSHAF_SURAHS[n]||"سورة"),setBack(!0);var nav=NAV,draw=function(){if(nav===NAV){var P=(window.MUSHAF_PAGES||{})[n],M=window.TAFSIRQMAP||{};if(!P)return mushafList();pi=Math.max(0,Math.min(P.pages.length-1,pi||0));var rows=P.pages[pi];if(rows&&rows.length){var html='<div class="mpagefull"><div class="mlines">';rows.forEach(function(row){html+=mushafRowHTML(row,M)}),html+="</div></div>",html+='<div class="mnav"><button class="fontchip" data-mpg="'+(pi-1)+'"'+(pi?"":" disabled")+'>‹ السابقة</button><span class="mpgn">صفحة '+ar(pi+1)+" من "+ar(P.pages.length)+'</span><button class="fontchip" data-mpg="'+(pi+1)+'"'+(pi<P.pages.length-1?"":" disabled")+">التالية ›</button></div>",view.innerHTML=html,fitMushaf(view,n,P,M,pi),view.onclick=function(e){var b=e.target.closest("[data-mpg]");b&&!b.disabled&&surahView(n,+b.dataset.mpg)}}else view.innerHTML='<div class="emptyline">تعذّر تحميل الصفحة.</div>'}},need=[];(window.MUSHAF_PAGES||{})[n]||need.push(loadJS("data/mushaf_pages.js"));var startDraw=function(){var su;(window.MUSHAF_PAGES||{})[n]?Promise.all([(su=n,(window.TAFSIRQMAP||{})[su]?Promise.resolve():loadJS("data/tafsir/s"+("00"+su).slice(-3)+".js").then(function(){window.TAFSIRQMAP=window.TAFSIRQMAP||{},window.TAFSIRQ&&+window.TAFSIRQ.surah===+su&&(window.TAFSIRQMAP[su]=window.TAFSIRQ,window.TAFSIRQ=null)}))]).then(draw,draw):draw()};if(!need.length)return startDraw();Promise.all(need).then(startDraw,startDraw)}

function fitMushaf(root,n,P,M,pi){var box=root.querySelector(".mlines");if(box){var W=box.clientWidth;if(W){var fs,cache=window.__MFC=window.__MFC||{},key=n+":"+(pi||0),hit=cache[key];if(hit&&hit.W===W)fs=hit.fs;else{var host=document.createElement("div");host.className="mpagefull",host.style.cssText="position:fixed;left:0;top:0;visibility:hidden;pointer-events:none;z-index:-1";var lines=document.createElement("div");lines.className="mlines",lines.style.fontSize="22px",(P.pages[Math.max(0,Math.min(P.pages.length-1,pi||0))]||[]).forEach(function(row){row.h||row.b||lines.insertAdjacentHTML("beforeend",mushafRowHTML(row,M))}),host.appendChild(lines),document.body.appendChild(host);var W2=lines.clientWidth||W,k=1;[].forEach.call(lines.querySelectorAll(".mlt"),function(el){el.style.whiteSpace="nowrap";var w=el.scrollWidth;el.style.whiteSpace="",w>0&&(k=Math.min(k,W2/w))}),host.parentNode.removeChild(host),fs=Math.max(12,Math.min(26,22*k*.985)),cache[key]={W:W,fs:fs}}box.style.fontSize=fs.toFixed(2)+"px";var H=box.clientHeight||0;H>0&&box.style.setProperty("--mlh",(H/15).toFixed(2)+"px")}}}

function updVer(o){return o&&o.versionName||"?"}

function updRollbackTarget(cb){var info=updInfoRead(),cur=info?String(info.content||""):"",prev=UPD.site&&UPD.site.prev||UPD_PREV;prev&&prev.version&&prev.version!==cur?cb(prev):cb(null)}

function updRollback(){var note=document.getElementById("updNote");window.Android&&window.Android.updateContent?UPD.patch?note&&(note.textContent="فيه تحديث شغّال دلوقتي."):(note&&(note.textContent="بيدوّر على النسخة السابقة…"),updRollbackTarget(function(t){if(t){var spec={version:t.version,files:{}};Object.keys(t.files).forEach(function(k){spec.files[k]={size:t.files[k].size||0,sha256:t.files[k].sha256||""}}),UPD.patch={site:{content:{version:t.version}},version:t.version,code:0,files:spec.files,auto:!1,rollback:!0},updProgHide(),updProgShow();try{window.Android.updateContent(t.base,JSON.stringify(spec))}catch(e){note&&(note.textContent="تعذّر بدء الرجوع.")}}else note&&(note.textContent="مفيش نسخة سابقة محفوظة.")})):note&&(note.textContent="الرجوع يعمل داخل تطبيق أندرويد فقط.")}

function updReloadPage(){window.location.reload()}

function dictSizeMb(){var M=window.DICTMAN;if(!M||!M.files)return"٥٫٢";var n=0;return Object.keys(M.files).forEach(function(k){n+=M.files[k].size||0}),(Math.round(n/104857.6)/10).toFixed(1)}

function dictInstalled(){if(!window.Android)return!0;try{return!(!window.Android.packHas||!window.Android.packHas("packs/dict/fff.json.xz"))}catch(e){return!1}}

function updGroups(site,info){var F=site&&site.content&&site.content.files||{},applied=updKnownContent(info),bundled=UPD.bundled&&UPD.bundled.content&&UPD.bundled.content.files||{};if(!Object.keys(bundled).length&&window.Android&&window.Android.updateBundled)try{var _b=JSON.parse(window.Android.updateBundled());bundled=_b&&_b.content&&_b.content.files||{}}catch(e){}var G=[{id:"dict",name:"المعجم",pre:["packs/dict/"]},{id:"books",name:"الأحاديث",pre:["data/books/","data/babs/","data/bid.js","data/meta.js","data/tree.js"]},{id:"sharh",name:"الشروحات",pre:["data/sharh/"]},{id:"tafsir",name:"التفسير",pre:["packs/tafsir/","data/tafsir","data/ayah_text.js","data/tashkeel-tafsir.js"]},{id:"rest",name:"الواجهة والبيانات",pre:[""],full:!0}],used={};return G.forEach(function(g){g.size=0,g.total=0,g.missing=0,Object.keys(F).forEach(function(k){if(!used[k]&&g.pre.some(function(p2){return""===p2||0===k.indexOf(p2)})){used[k]=1;var sz=F[k].size||0;g.total+=sz,(applied[k]||bundled[k]&&bundled[k].sha256)!==(F[k].sha256||F[k].sha)&&(g.size+=sz,g.missing++)}})}),G}

function updateView(skipCheck){setTitle("تحديث المحتوى"),setBack(!0);var info=updInfoRead(),cur=info?info.versionName:"—",dHas=dictInstalled(),G=updGroups(UPD.site,info),html='<h2 class="sect">تحديثات المحتوى</h2>',anyContent=!1;html+='<div class="rows">',G.forEach(function(g){var label;label="dict"===g.id?dHas?"شغّال من غير نت":mb(dictBytes())+" ميجا · "+ar(66)+" حزمة معجم":g.size?mb(g.size)+" ميجا · "+ar(g.missing)+" ملف جديد":"محدّث",(g.size||"dict"===g.id&&!dHas)&&(anyContent=!0),html+='<div class="row"><span class="lvmain"><span class="lvt">'+esc(g.name)+'</span><span class="lvs">'+esc(label)+"</span></span></div>","dict"===g.id?dHas||(html+='<div class="fontchips" style="margin:-6px 12px 10px"><button class="fontchip" type="button" id="dictGet2">نزّل المعجم</button></div>'):g.size&&(html+='<div class="fontchips" style="margin:-6px 12px 10px"><button class="fontchip updGo" type="button">تحديث</button></div>')}),html+="</div>",anyContent||(html+='<div class="emptyline">كله محدّث.</div>'),html+='<div class="note" id="updNote" role="status">'+(UPD.patch?"تنزيل شغّال دلوقتي.":window.Android?UPD.site?"":"بيفحص التحديث…":"الفحص والتنزيل يعملان داخل تطبيق أندرويد فقط.")+"</div>";var appNew=!!(info&&UPD.site&&+UPD.site.versionCode>+info.versionCode);html+='<h2 class="sect">تحديث كامل</h2><div class="rows">';var appLine=!window.Android?"مش بتتقرأ على الويب · الفحص جوه التطبيق":esc(updVersionLabel(cur))+(appNew?" · فيه نسخة أحدث":" · إنت على آخر إصدار")+(UPD.site&&UPD.site.apk&&+UPD.site.apk.size>0?" · "+mb(+UPD.site.apk.size)+" ميجا":"");if(html+='<div class="row"><span class="lvmain"><span class="lvt">نسخة التطبيق</span><span class="lvs">'+appLine+"</span></span>"+(appNew?'<button class="fontchip" type="button" id="appDl">تحميل</button>':"")+"</div>",appNew){var notes=UPD.site&&UPD.site.notes||[];html+='<div class="row"><span class="lvmain"><span class="lvt">إيه اللي اتغير</span>',notes.length?notes.slice(0,5).forEach(function(n){html+='<span class="lvs">· '+esc(String(n))+"</span>"}):html+='<span class="lvs">نسخة أحدث من التطبيق</span>',html+="</span></div>"}if(html+="</div>",html+='<div class="rows" style="margin-top:14px"><button class="row" type="button" id="updRollback"><span class="lvmain"><span class="lvt">إلغاء آخر تحديث</span><span class="lvs">يرجّع النسخة اللي قبل آخر تحديث — من غير تنزيل كبير</span></span></button></div>',view.innerHTML=html,!window.DICTMAN)try{loadJS("data/dictman.js").then(function(){window.DICTMAN_LOADED=1,updateView(1)})}catch(e){}var g2=document.getElementById("dictGet2");g2&&(g2.onclick=function(){dictDownloadStart()});var ad=document.getElementById("appDl");ad&&(ad.onclick=function(){var u=appApkUrl();if(u)try{window.Android.openUrl(u)}catch(e){}});var rb=document.getElementById("updRollback");rb&&(rb.onclick=function(){updRollback()}),Array.prototype.forEach.call(view.querySelectorAll(".updGo"),function(b){b.onclick=function(){updStartFromScreen()}}),skipCheck||updScreenSync(null)}

function updScreenSync(done){if(window.Android&&window.Android.updateCheck){if(done&&(UPD.syncCb=done),"screen"!==UPD.state){UPD.state="screen";try{window.Android.updateCheck(updContentSite()+"/version.json")}catch(e){UPD.state="idle",UPD.syncCb=null,done&&done()}}}else done&&done()}

function updStartFromScreen(){var note=document.getElementById("updNote");if(UPD.patch)note&&(note.textContent="تنزيل شغّال دلوقتي.");else{if(!UPD.site)return note&&(note.textContent="بيفحص التحديث…"),void updScreenSync(function(){updStartFromScreen()});var go=function(){null===updStart(UPD.site,!1,!1)&&note&&note.isConnected&&(note.textContent="المحتوى عندك مطابق لآخر تحديث على السيرفر.")};UPD.bundled?go():updLoadBundled().then(function(b){UPD.bundled=b||UPD.bundled,go()},go)}}

function updLastAt(){return parseInt(localStorage.getItem("upd_last")||"0",10)||0}

function updPaintBadge(){var v="";try{"content"===localStorage.getItem("upd_kind")&&(v=localStorage.getItem("upd_avail")||"")}catch(e){}var dot=document.getElementById("updDot"),line=document.getElementById("updLine");dot&&(dot.hidden=!v),line&&(line.textContent=v?"فيه تحديث متاح":""),updBar()}

function miniLine(txt,again){return'<div class="rows"><div class="miniline" id="miniLine">'+esc(txt)+"</div></div>"}

function miniShow(txt,again){var host=view.querySelector(".miniline");if(!host){var box=document.createElement("div");box.className="rows",box.innerHTML='<div class="miniline" id="miniLine"></div>',view.appendChild(box),host=view.querySelector(".miniline")}host&&(host.textContent=txt,host.onclick=again||null,host.style.cursor=again?"pointer":"default")}

function miniHide(){var host=view.querySelector(".miniline");host&&host.parentNode&&host.parentNode.parentNode&&host.parentNode.parentNode.removeChild(host.parentNode)}

function updAutoCheck(why,force){if(window.Android&&window.Android.updateCheck&&"manual"!==UPD.state&&!UPD.auto&&!UPD.patch){var now=Date.now();if(force||"open"===why||!(now-updLastAt()<UPD_MIN_GAP)){try{localStorage.setItem("upd_last",String(now))}catch(e){}UPD.auto=!0;try{window.Android.updateCheck(updContentSite()+"/version.json")}catch(e){UPD.auto=!1}}}}

function updSelfNotice(){if(!document.getElementById("updAppliedScreen")){var rec,info=updInfoRead(),cur=info&&String(info.content||"");if(cur){try{if((rec=JSON.parse(localStorage.getItem("upd_pending_screen")||"null"))||localStorage.getItem("upd_pending_auto")!==cur||(rec={version:cur,notes:JSON.parse(localStorage.getItem("upd_pending_notes")||"[]"),bytes:+localStorage.getItem("upd_pending_bytes")||0}),!rec||rec.version!==cur)return;var seenKey="upd_screen_seen:"+cur;if(localStorage.getItem(seenKey)||localStorage.getItem("upd_content_seen")===cur)return;localStorage.setItem(seenKey,"1"),localStorage.removeItem("upd_pending_screen"),localStorage.removeItem("upd_pending_auto"),localStorage.removeItem("upd_pending_notes"),localStorage.removeItem("upd_pending_bytes")}catch(e){return}var notes=Array.isArray(rec.notes)?rec.notes:"string"==typeof rec.notes?rec.notes.split("\n"):[];notes=notes.filter(function(x){return"string"==typeof x&&x.trim()});var before=document.activeElement,box=document.createElement("div");box.className="updovl",box.id="updAppliedScreen",box.dir="rtl",box.innerHTML='<div class="updcard" role="dialog" aria-modal="true" aria-labelledby="updAppliedTitle"><div class="updvt" id="updAppliedTitle">تم التحديث</div>'+(notes.length?'<ul class="updnotes">'+notes.map(function(x){return"<li>"+esc(x)+"</li>"}).join("")+"</ul>":"")+(rec.bytes>0?'<div class="updsize">حجم التحديث '+esc(updBytes(rec.bytes))+"</div>":"")+'<div class="updacts"><button type="button" class="fontchip" id="updAppliedClose">تم</button></div></div>',document.body.appendChild(box);var done=box.querySelector("#updAppliedClose"),close=function(){box.parentNode&&box.parentNode.removeChild(box),before&&before.focus&&before.focus()};done.onclick=close,box.onkeydown=function(e){"Escape"===e.key&&(e.preventDefault(),close()),"Tab"===e.key&&(e.preventDefault(),done.focus())};try{done.focus({preventScroll:!0})}catch(e){done.focus()}}}}

function ptPreview(){try{window.Android&&window.Android.previewReminderTone&&window.Android.previewReminderTone("pre")}catch(e){}}

function ptSay(t){var n=document.getElementById("ptNote");n&&(n.textContent=t)}

function ptSave(d){localStorage.setItem("pt",JSON.stringify(d))}

function arMin(n){return 0===(n=+n||0)?"مع الأذان":1===n?"دقيقة واحدة":2===n?"دقيقتين":n>=3&&n<=10?ar(n)+" دقائق":ar(n)+" دقيقة"}

function ptTzLabel(v){var sign=v<0?"-":"+",a=Math.abs(v),h=Math.floor(a),m=Math.round(60*(a-h));return"GMT"+sign+ar(h)+(m?":"+ar(m<10?"0"+m:m):"")}

function ptTzHtml(v){return'<span dir="ltr">'+ptTzLabel(v)+"</span>"}

function ptStatus(){var out=[];if(!window.Android||!window.Android.prayerState)return out.push(["android","التنبيهات تعمل في تطبيق أندرويد فقط."]),out;var st=String(window.Android.prayerState()||""),m={};return st.split("|").forEach(function(kv){var a=kv.split("=");m[a[0]]=a[1]}),"0"===m.notifications&&out.push(["perm","الإشعارات مغلقة لهذا التطبيق، فلن يصلك تنبيه. افتح الإعدادات وأذن بها."]),"0"===m.exact&&out.push(["exact","التنبيهات غير مضبوطة بدقة، فقد تتأخر بضع دقائق. اضغط لطلب الإذن."]),"0"===m.battery&&out.push(["batt","قد يوقف نظام الهاتف التنبيهات لتوفير الطاقة. اضغط لاستثناء التطبيق."]),out}

function duhaSet(patch){var d=duhaState();return Object.keys(patch).forEach(function(k){d[k]=patch[k]}),localStorage.setItem("duha",JSON.stringify(d)),d}

function duhaWindow(d){var t=ptToday(d||ptState());if(!t||void 0===t.sunrise||void 0===t.dhuhr)return null;var su=ptMinutes(t.sunrise),dh=ptMinutes(t.dhuhr);return null===su||null===dh?null:{from:su+DUHA_LEAD,to:dh-DUHA_TAIL,sunrise:su,dhuhr:dh}}

function duhaHHMM(st){var w=duhaWindow(),mins=(w?w.sunrise:360)+(st.off||0);return mins=Math.max(0,Math.min(1439,Math.round(mins))),("0"+Math.floor(mins/60)).slice(-2)+":"+("0"+mins%60).slice(-2)}

function duhaTimeText(st){var w=duhaWindow();return w?hm12((w.sunrise+(st.off||0))/60)+" · بعد الشروق بـ "+arMin(st.off||0):"بيتحسب مع مواقيت اليوم"}

function duhaNoteText(st){return duhaWindow()?"الوقت بيتحرك مع الشروق كل يوم لوحده.":"مواقيت اليوم مش متاحة دلوقتي — الوقت هيتحسب أول ما تبقى متاحة."}

function duhaWindowText(){var w=duhaWindow();return w?"الضحى النهاردة من "+hm12(w.from/60)+" لـ"+hm12(w.to/60)+" — الشروق "+hm12(w.sunrise/60)+" والظهر "+hm12(w.dhuhr/60)+".":"مواقيت اليوم مش متاحة دلوقتي، فمش هقدر أقولك النافذة."}

function duhaCheck(hhmm){var w=duhaWindow();if(!w)return{ok:!1,msg:"مش لاقي مواقيت اليوم، فمش هينفع أتأكد من الوقت دلوقتي."};var m=/^(\d{1,2}):(\d{2})$/.exec(String(hhmm||""));if(!m)return{ok:!1,msg:"اكتب الوقت الأول."};var mins=60*+m[1]+ +m[2];return mins<w.from?{ok:!1,msg:"مش هينفع: "+hm12(mins/60)+" قبل الضحى. الشمس بتشرق "+hm12(w.sunrise/60)+"، والضحى بيبدأ بعدها بعشرين دقيقة ("+hm12(w.from/60)+")."}:mins>w.to?{ok:!1,msg:"مش هينفع: "+hm12(mins/60)+" بعد الضحى. الظهر بيأذن "+hm12(w.dhuhr/60)+"، والضحى بتخلص قبله بعشر دقايق ("+hm12(w.to/60)+")."}:{ok:!0,msg:"تمام — هنفكّرك كل يوم بعد الشروق بـ"+ar(mins-w.sunrise)+" دقيقة ("+hm12(mins/60)+" النهاردة)، والموعد بيتحرك مع الشروق والظهر كل يوم لوحدُه."}}

function adhRemAll(){try{return JSON.parse(localStorage.getItem(ADH_REM_KEY)||"{}")}catch(e){return{}}}

function adhRemSaveAll(o){localStorage.setItem(ADH_REM_KEY,JSON.stringify(o))}

function adhRemDefaults(id){return"25"===id?{on:!1,slots:PRAYERS.map(function(p){return{k:"afterPrayer",p:p[0],d:20}})}:"27"===id?{on:!1,slots:[{k:"afterPrayer",p:"fajr",d:20,lab:"الصباح"},{k:"afterPrayer",p:"asr",d:20,lab:"المساء"}]}:"27m"===id?{on:!1,slots:[{k:"afterPrayer",p:"fajr",d:20}]}:"27e"===id?{on:!1,slots:[{k:"afterPrayer",p:"asr",d:20}]}:{on:!1,slots:[{k:"clock",h:20,m:0}]}}

function adhRemGet(id){var all=adhRemAll(),d=adhRemDefaults(id),v=all[id];return v?{on:!!v.on,slots:v.slots&&v.slots.length?v.slots:d.slots}:d}

function adhRemSet(id,cfg){var all=adhRemAll();all[id]=cfg,adhRemSaveAll(all)}

function adhPrayerName(k){return(PRAYERS.filter(function(p){return p[0]===k})[0]||["","الصلاة"])[1]}

function adhSlotLabel(s){var pre=s.lab?s.lab+" · ":"";return"clock"===s.k?pre+"الساعة "+hm12(s.h+s.m/60):pre+"بعد "+adhPrayerName(s.p)+(s.d?" بـ"+ar(s.d)+" دقيقة":" فورًا")}

function surahFirstAyah(n){var A=window.AYAHS;if(!A||!A.length)return null;for(var i=0;i<A.length;i++)if(A[i].s===+n)return A[i].t;return null}

function adhFirstText(id,max){var lim="number"==typeof max&&max>40?max:130,items=adhChapterItems(id),t=items.length?String(items[0].it.text||""):"";return(t=(t=t.replace(/\{[^}]*\}/g," ")).replace(/\s+/g," ").trim()).length>lim&&(t=(t=t.slice(0,lim)).slice(0,Math.max(0,t.lastIndexOf(" ")))+"…"),t}

function adhTextAt(id,pos,max){var lim="number"==typeof max&&max>40?max:130,items=adhChapterItems(id);if(!items.length)return"";var x=items[(pos%items.length+items.length)%items.length],t=String(x&&x.it&&x.it.text||"");return(t=t.replace(/\{[^}]*\}/g," ").replace(/\s+/g," ").trim()).length>lim&&(t=(t=t.slice(0,lim)).slice(0,Math.max(0,t.lastIndexOf(" ")))+"…"),t}

function adhEntries(day,t,key,sound){var out=[];adhOrdered().forEach(function(ent){var cfg=adhRemGet(ent.id);if(cfg.on){var ch=adhBaseChapter(ent.id);ch&&cfg.slots.forEach(function(s,si){var at,title=ent.title||ch.title||"";if("clock"===s.k)at=new Date(day.getFullYear(),day.getMonth(),day.getDate(),s.h,s.m,0).getTime();else{var m=ptMinutes(t[s.p]);if(null===m)return;at=new Date(day.getFullYear(),day.getMonth(),day.getDate(),0,m,0).getTime()+6e4*(s.d||0)}if(!(at<=Date.now())){var firstPair=adhChapterItems(ent.id)[0],e={id:"a-"+ent.id+"-"+si+"-"+key,at:at,title:title,body:adhFirstText(ent.id,240),sound:sound,chapter:String(ent.id),item:firstPair?firstPair.oi:null};"afterPrayer"===s.k&&(e.prayer=s.p,e.title=title+" · "+adhPrayerName(s.p)),out.push(e)}})}}),out.sort(function(x,y){return x.at-y.at});for(var prevCh="",prevBody="",used={},cur={},q=0;q<out.length;q++){var e2=out[q],ch=String(e2.chapter),list=adhChapterItems(ch);if(prevCh&&ch===prevCh){var alt=adhAltChapter(prevCh,q+1<out.length?String(out[q+1].chapter):"",e2.at,used,!0);alt&&(adhApplyChapter(e2,alt),list=adhChapterItems(ch=String(e2.chapter)))}var nextCh2=q+1<out.length?String(out[q+1].chapter):"";if(list.length>1){var pos=(cur[ch]||0)%list.length,body=adhTextAt(ch,pos,240);body&&body===prevBody&&(body=adhTextAt(ch,pos=(pos+1)%list.length,240)),cur[ch]=pos+1,e2.item=list[pos].oi,body&&(e2.body=body)}if(prevBody&&String(e2.body||"")===prevBody){for(var L2=adhOrdered(),hit=null,z=0;z<L2.length;z++){var id2=String(L2[z].id);if(id2!==ch&&id2!==nextCh2&&!used[id2]&&adhChapterItems(id2).length){var b3=adhTextAt(id2,0,240);if(b3&&b3!==prevBody){hit=L2[z];break}}}if(hit){adhApplyChapter(e2,hit);var l3=adhChapterItems(ch=String(e2.chapter));l3.length>1&&(e2.item=l3[0].oi);var b4=adhTextAt(ch,0,240);b4&&(e2.body=b4),used[ch]=1}}used[ch]=1,prevCh=ch,prevBody=String(e2.body||"")}return out}

function adhAltChapter(avoid,avoid2,atMs,used,nearOnly){var i,L=adhOrdered(),best=null,bestD=1e9,mins=null;if(atMs){var dt=new Date(atMs);mins=60*dt.getHours()+dt.getMinutes()}function slotMinutes(id){var sl=(adhRemDefaults(id)||{}).slots||[],out=[];return sl.forEach(function(s){"clock"===s.k&&out.push(60*s.h+s.m)}),out}for(i=0;i<L.length;i++){var id=String(L[i].id);if(id!==avoid&&id!==avoid2&&adhChapterItems(id).length){if(null===mins)return L[i];if(!used||!used[id]){var k,sm=slotMinutes(id),d=1e9;for(k=0;k<sm.length;k++){var diff=Math.abs(sm[k]-mins);diff>720&&(diff=1440-diff),diff<d&&(d=diff)}d<bestD&&(bestD=d,best=L[i])}}}if(best&&nearOnly&&bestD>120)return null;if(best)return best;if(nearOnly)return null;for(i=0;i<L.length;i++){var id2=String(L[i].id);if(id2!==avoid&&adhChapterItems(id2).length)return L[i]}return null}

function adhApplyChapter(e,ent){e.chapter=String(ent.id),e.title=ent.title||(adhBaseChapter(ent.id)||{}).title||"",e.body=adhFirstText(ent.id,240);var fp=adhChapterItems(ent.id)[0];e.item=fp?fp.oi:null,delete e.prayer}

function adhOrdered(){var chs=((window.ADHKAR||{}).chapters||[]).slice(),byTitle={};chs.forEach(function(c){byTitle[stripD(c.title||"")]=c});var out=[],used={};return["أذكار الصباح والمساء","أذكار النوم","الذكر عند دخول المنزل","الذكر عند الخروج من المنزل"].forEach(function(t){var c=byTitle[stripD(t)];c&&!used[c.id]&&(used[c.id]=1,ADH_SPLIT&&stripD(c.title)===stripD("أذكار الصباح والمساء")?(out.push({id:"27m",title:ADH_HALVES["27m"].title}),out.push({id:"27e",title:ADH_HALVES["27e"].title})):out.push({id:String(c.id),title:c.title}))}),chs.forEach(function(c){used[c.id]||out.push({id:String(c.id),title:c.title})}),out}

function adhRowsHtml(q){var list=adhOrdered(),qn=srchNorm(q);if(!qn)return list.map(function(en){var n=adhCardCount(en.id);return row('data-adch="'+esc(en.id)+'"',esc(en.title),"",n?ar(n):null,"lvbook")}).join("");var out=[],seen={};return list.forEach(function(en){srchNorm(en.title||"").indexOf(qn)>=0&&!seen["t"+en.id]&&(seen["t"+en.id]=1,out.push(row('data-adch="'+esc(en.id)+'"',esc(en.title),"باب",null,"lvbook"))),adhChapterItems(en.id).forEach(function(pair){var body=String(pair.it.text||"");if(!(srchNorm(body).indexOf(qn)<0)){var k="i"+en.id+":"+pair.oi;seen[k]||(seen[k]=1,out.push(row('data-adch="'+esc(en.id)+'"',esc(en.title),esc(body.slice(0,90)),null,"lvbook")))}})}),out.length?out.join(""):'<div class="emptyline">لا أذكار بهذه الكلمة.</div>'}

function hisnWalk(nodes,fn){(nodes||[]).forEach(function(n){fn(n),n.children&&hisnWalk(n.children,fn)})}

function hisnFind(id){var hit=null;return hisnWalk(HISN_TREE,function(n){n.id===id&&(hit=n)}),hit}

function hisnAllChapterIds(){return(window.ADHKAR&&window.ADHKAR.chapters||[]).map(function(c){return String(c.id)})}

function hisnNamedChapters(){var out=[];return hisnWalk(HISN_TREE,function(n){n.chapters&&"rest"!==n.chapters&&n.chapters.forEach(function(c){var id=String(c);out.push(id),ADH_HALVES[id]&&out.push(ADH_HALVES[id].base)})}),out}

function hisnNodeChapters(n){if(!n)return[];if("rest"===n.chapters){var used=hisnNamedChapters();return hisnAllChapterIds().filter(function(id){return used.indexOf(id)<0&&"ruqya"!==id})}return(n.chapters||[]).map(String)}

function hisnRuqyaItems(key){var ch=(window.ADHKAR&&window.ADHKAR.chapters||[]).filter(function(c){return"ruqya"===String(c.id)})[0],items=ch&&ch.items||[],isQ=function(it){return/^سورة/.test(String(it.ref||"").trim())};return items.map(function(it,i){try{it._i=i}catch(e){}return it}).filter(function(it){return"quran"===key?isQ(it):!isQ(it)})}

function hisnNodeCount(n,seen){return n?(seen=seen||{},"irshad"===n.ruqya?((window.HISNRQ||{}).irshad||[]).length:n.ruqya?hisnRuqyaItems(n.ruqya).length:"sm"===n.id?seen[27]?0:(seen[27]=1,adhCardCount("27")):n.children?n.children.reduce(function(a,c){return a+hisnNodeCount(c,seen)},0):hisnNodeChapters(n).reduce(function(a,id){return seen[id]?a:(seen[id]=1,a+adhCardCount(id))},0)):0}

function hisnCountLabel(n){var k=hisnNodeCount(n);return k?"irshad"===n.ruqya?arCount(k,"نقطة","نقطتان","نقاط","نقطة"):n.ruqya?arCount(k,"نصّ","نصّان","نصوص","نصًّا"):nDhikr(k):"لم يُكتب بعد"}

function hisnRowsHtml(nodes){return(nodes||[]).map(function(n){return'<button class="row homerow siraev" data-hisn="'+esc(n.id)+'"><span class="lvt">'+esc(n.title)+'</span><span class="lvs">'+hisnCountLabel(n)+'</span><span class="chev">‹</span></button>'}).join("")}

function adhChapterRowsHtml(ids){var list=adhOrdered().filter(function(en){return ids.indexOf(String(en.id))>=0});return list.length?list.map(function(en){var n=adhCardCount(en.id);return row('data-adch="'+esc(en.id)+'"',esc(en.title),"",n?ar(n):null,"lvbook")}).join(""):'<div class="emptyline">لا أذكار في هذا الفرع.</div>'}

function openHisnNode(id){var n=hisnFind(id);if(n){if(n.ruqya)return hisnRuqyaView(n);if(n.children){setTitle(n.title),setBack(!0);var resumeShared="sm"===n.id&&adhSharedPrevious();return view.innerHTML='<div class="rows siraevs">'+hisnRowsHtml(n.children)+"</div>"+(resumeShared?'<div class="adhresume"><span>تقدّم محفوظ في باب الصباح والمساء المشترك</span><button class="rbtn" data-adholdshared="1">استكمال الباب السابق</button></div>':""),void(view.onclick=function(e){if(resumeShared&&e.target.closest("[data-adholdshared]"))return push(function(){adhkarChapter("27")},"أذكار الصباح والمساء");var b=e.target.closest("[data-hisn]");if(b){var c=hisnFind(b.dataset.hisn);push(function(){openHisnNode(b.dataset.hisn)},c?c.title:"")}})}var only=hisnNodeChapters(n);if(1===only.length)return adhkarChapter(only[0]);setTitle(n.title),setBack(!0),view.innerHTML=(n.note?'<div class="emptyline">'+esc(n.note)+"</div>":"")+'<div class="rows">'+adhChapterRowsHtml(only)+"</div>",view.onclick=function(e){var ch=e.target.closest("[data-adch]");if(ch)return push(function(){adhkarChapter(ch.dataset.adch)},n.title||"حصن المسلم")}}}

function hisnRqLoad(){return window.HISNRQ?Promise.resolve(window.HISNRQ):HISNRQ_TRIED?Promise.resolve(window.HISNRQ||null):(HISNRQ_TRIED=!0,loadJS("data/ruqya.js").then(function(){return window.HISNRQ||null}).catch(function(){return null}))}

function ruqyaReadingState(kind){try{var o=JSON.parse(localStorage.getItem("ruqya_reads_"+kind)||"null");if(o&&o.counts&&o.done&&"object"==typeof o.counts&&"object"==typeof o.done&&o.d===adhToday())return o}catch(e){}return{counts:{},done:{},last:null,d:adhToday()}}

function ruqyaSaveReading(kind,state){state.d=adhToday(),localStorage.setItem("ruqya_reads_"+kind,JSON.stringify(state))}

function hisnRuqyaView(node){setTitle(node.title),setBack(!0),view.innerHTML='<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>',view.onclick=null;var nav=NAV,kind=node.ruqya,guide="irshad"===kind;(guide?hisnRqLoad():Promise.all([adhkarLoad(),loadJS("data/ruqya_spans.js").catch(function(){return null}),loadJS("data/ayah_text.js").catch(function(){return null}),loadJS("data/surah_names.js").catch(function(){return null})])).then(function(){if(nav===NAV){var state=guide?null:ruqyaReadingState(kind);!function draw(restore){if(nav===NAV){var html=guide?"":'<div class="adhbar rqbar"><span class="rq-count-info">إذا لم يرد عدد، اضغط الدائرة الفارغة عند تمام القراءة.</span><button class="adbbtn" data-rqreset="1"'+(null===state.last?" disabled":"")+">إعادة آخر قراءة</button></div>";if(!guide){var rqItems=hisnRuqyaItems(kind),rqStarted=0;rqItems.forEach(function(it,i){(state.done[i]||(state.counts[i]||0)>0)&&rqStarted++}),rqStarted>0&&rqStarted<rqItems.length&&(html+=adhResumeBar("عندك قراءة من هذا اليوم لم تكملها"))}if(html+='<div class="adhlist">',guide){var list=(window.HISNRQ||{}).irshad||[];if(!list.length)return void(view.innerHTML='<div class="emptyline">لم يُكتب هذا الفرع بعد.</div>');list.forEach(function(it){var isAdab="أدب"===it.mark;html+='<div class="dhk'+(isAdab?" dhkg":"")+'">'+(it.mark?'<div class="dhkmark'+(isAdab?" dhkmarkg":"")+'">'+esc(it.mark)+"</div>":"")+'<div class="dhklab">'+esc(it.title)+"</div>"+(it.evidence?'<div class="dhktxt">'+verseLayout(saw(it.evidence))+"</div>":"")+(it.none?'<div class="dhkref dhk-evidence-note">'+esc(it.none)+"</div>":"")+"</div>"})}else{var items=hisnRuqyaItems(kind);if(!items.length)return void(view.innerHTML='<div class="emptyline">لا نصوص في هذا الفرع.</div>');var shown=0;items.forEach(function(it,i){if(!state.done[i]){shown++;var sp,prescribed=adhCount(it.count),total=adhEff(prescribed&&prescribed.n?prescribed.n:0),remaining=Math.max(0,total-(state.counts[i]||0));html+='<div class="dhk'+("quran"===kind?" qcard":"")+'" data-rqcard="'+i+'">'+(it.count?'<div class="dhkmark">'+esc(String(it.count))+"</div>":"")+'<div class="dhktxt">'+(((sp="quran"===kind&&null!=it._i?rqSpanFor(it._i):null)?rqVerseHTML(sp):basmalaSplit(String(it.text||"")).split(/\n\n/).map(function(x){return verseLayout(esc(x))}).join("<br>"))+'</div><button type="button" class="dhkcnt dot" data-rqcount="')+i+'" data-rqtotal="'+total+'" aria-label="'+(total?"بقي "+ar(remaining)+" من "+ar(total):"تمّت القراءة")+'"><span class="dhkleft">'+ar(remaining)+"</span></button></div>"}}),shown||(html+='<div class="adhfin">خلصت قراءة هذا الباب</div>')}if(html+="</div>",view.innerHTML=html,!guide){if(null!=restore){var card=view.querySelector('[data-rqcard="'+restore+'"]');card&&card.scrollIntoView({block:"nearest"})}var reset=view.querySelector("[data-rqreset]");view.onclick=function(e){if(nav===NAV)if(e.target.closest("[data-adhresume]")){var rbar=view.querySelector(".adhresume");rbar&&rbar.remove()}else{if(e.target.closest("[data-adhrestart]"))return state={counts:{},done:{},last:null,d:adhToday()},ruqyaSaveReading(kind,state),draw();if(e.target.closest("[data-rqreset]")){if(null===state.last)return;var last=state.last;return delete state.counts[last],delete state.done[last],state.last=null,ruqyaSaveReading(kind,state),void draw(last)}var b=e.target.closest("[data-rqcount]");if(!b){var c=e.target.closest("[data-rqcard]");c&&(b=c.querySelector("[data-rqcount]"))}if(b){var k=+b.dataset.rqcount,n=+b.dataset.rqtotal;if(state.last=k,state.counts[k]=(state.counts[k]||0)+1,!n)return ruqyaSaveReading(kind,state),draw(),void setTimeout(function(){NAV===nav&&(state.done[k]=!0,ruqyaSaveReading(kind,state),draw())},700);if(state.counts[k]>=n)return state.done[k]=!0,ruqyaSaveReading(kind,state),void draw();ruqyaSaveReading(kind,state),b.querySelector(".dhkleft").textContent=ar(Math.max(0,n-state.counts[k])),b.setAttribute("aria-label","بقي "+ar(n-state.counts[k])+" من "+ar(n)),reset.disabled=!1}}}}}}()}})}

function adhkarHome(){setTitle("حصن المسلم"),setBack(!0);var A=window.ADHKAR;if(!(A&&A.chapters&&A.chapters.length))return view.innerHTML='<div class="emptyline">…</div>',void adhkarLoad().then(function(){adhkarHome()},function(){adhkarHome()});view.innerHTML='<div class="search"><input id="qa" type="search" placeholder="ابحث في الأذكار…" autocomplete="off"></div><div id="adhres"></div><div class="rows siraevs" id="adhtree">'+hisnRowsHtml(HISN_TREE)+"</div>";var qa=document.getElementById("qa"),box=document.getElementById("adhres"),tr=document.getElementById("adhtree");hisnRqLoad().then(function(){var t=document.getElementById("adhtree");!t||box&&box.innerHTML||(t.innerHTML=hisnRowsHtml(HISN_TREE))}),srchBind(qa,box,function(v,qn,cb){cb(adhRowsHtml(v))},{hide:function(){tr&&(tr.hidden=!0)},restore:function(){tr&&(tr.hidden=!1)}}),view.onclick=function(e){var h=e.target.closest("[data-hisn]");if(h){var c=hisnFind(h.dataset.hisn);return push(function(){openHisnNode(h.dataset.hisn)},c?c.title:"حصن المسلم")}var ch=e.target.closest("[data-adch]");if(ch)return push(function(){adhkarChapter(ch.dataset.adch)},"حصن المسلم")}}

function adhSharedPrevious(){var prev=adhScopedDone("27");return!!prev&&Object.keys(prev).some(function(k){return prev[k]>0})}

function adhNavStep(dir){var list=view.querySelector(".adhlist"),nav=view.querySelector(".adhnavrow");if(list&&nav){var cards=[].slice.call(list.querySelectorAll(".dhk"));if(cards.length){var edge=nav.getBoundingClientRect().bottom+8,scroll=window.scrollY||0,selected=list.querySelector('.dhk[data-sel="1"]'),cur=0;if(selected&&selected!==list.__navSelected)cur=cards.indexOf(selected),list.__navSelected=selected;else if(list.__navCard&&Math.abs(scroll-list.__navScroll)<2&&cards.indexOf(list.__navCard)>=0)cur=cards.indexOf(list.__navCard);else for(var i=0;i<cards.length&&cards[i].getBoundingClientRect().top<=edge+2;i++)cur=i;var next=cards[Math.max(0,Math.min(cards.length-1,cur+dir))],stickyEdge=(document.getElementById("topbar")||{}).offsetHeight+nav.offsetHeight+8;window.scrollBy(0,next.getBoundingClientRect().top-stickyEdge),list.__navCard=next,list.__navScroll=window.scrollY||0;var old=list.querySelector(".dhk.adhflash");old&&old.classList.remove("adhflash"),next.classList.add("adhflash"),clearTimeout(list.__navFlash),list.__navFlash=setTimeout(function(){next.classList.remove("adhflash")},1200)}}}

function adhMoveKey(id,kk,dir,items,keyOf){var keys=adhKeysOf(items,keyOf),i=keys.indexOf(kk);if(!(i<0)){var j=i+dir;if(!(j<0||j>=keys.length)){var t=keys[i];keys[i]=keys[j],keys[j]=t,adhOrderSet(id,keys)}}}

function adhRing(dn,n){if(!n)return"";var p=Math.max(0,Math.min(100,Math.round(100*dn/n)));return p?' style="background:conic-gradient(rgba(14,107,82,.22) '+p+'%, rgba(14,107,82,.03) 0)"':' style="background:transparent"'}

function adhSlotEdit(id,si){var sl=adhRemGet(String(id)).slots[si];if(sl){setTitle("تذكير"),setBack(!0);var html='<div class="hint">'+esc(adhSlotLabel(sl))+"</div>";"clock"===sl.k?html+='<div class="rows"><div class="row lv"><div class="lvmain"><span class="lvt">الوقت</span><input id="adht" type="time" value="'+("0"+sl.h).slice(-2)+":"+("0"+sl.m).slice(-2)+'"></div></div></div><div class="rows"><div class="row lv" data-adhsave="1"><div class="lvmain"><span class="lvt">حفظ</span></div><span class="chev">‹</span></div></div>':(html+='<div class="rows">',ADH_DELAYS.forEach(function(m){html+=row('data-adhdelay="'+m+'"',m?"بعد "+adhPrayerName(sl.p)+" بـ"+ar(m)+" دقيقة":"بعد "+adhPrayerName(sl.p)+" فورًا","",sl.d===m?"✓":null,"lvbook")}),html+="</div>",sl.lab||(html+='<div class="rows"><div class="row lv" data-adhclock="1"><div class="lvmain"><span class="lvt">وقت محدد بدل الصلاة</span><span class="lvs">اختر ساعة ثابتة</span></div><span class="chev">‹</span></div></div>')),view.innerHTML=html,view.onclick=function(e){var d=e.target.closest("[data-adhdelay]");if(d){var c2=adhRemGet(String(id));return c2.slots[si].d=+d.dataset.adhdelay,adhRemSet(String(id),c2),ptPush(),back()}if(e.target.closest("[data-adhclock]")){var c3=adhRemGet(String(id));return c3.slots[si]={k:"clock",h:20,m:0,lab:c3.slots[si].lab||""},adhRemSet(String(id),c3),ptPush(),back()}if(e.target.closest("[data-adhsave]")){var el=document.getElementById("adht"),parts=String(el&&el.value||"20:00").split(":"),c4=adhRemGet(String(id));return c4.slots[si]={k:"clock",h:+parts[0]||0,m:+parts[1]||0,lab:c4.slots[si].lab||""},adhRemSet(String(id),c4),ptPush(),back()}}}}

function ptVolChips(kind,p,cur){var h='<div class="fontchips" style="margin-top:8px">';return[0,20,40,60,80,100].forEach(function(v){h+='<button class="fontchip'+(cur===v?" sel":"")+'" data-ptvol="'+kind+":"+p+":"+v+'">'+(0===v?"صامت":ar(v)+"٪")+"</button>"}),h+"</div>"}

function ptPrayerName(p){return(PRAYERS.filter(function(x){return x[0]===p})[0]||["","الصلاة"])[1]}

function ptPlayChip(kind,p){return"adhan"===kind?"":'<button class="fontchip" data-ptplay="'+kind+":"+(p||"fajr")+'">▶ اسمع</button>'}

function ptOnOffRow(attr,title,sub,on){return'<div class="row lv" '+attr+'><div class="lvmain"><span class="lvt">'+title+'</span><span class="lvs">'+sub+'</span></div><span class="lvcount">'+(on?"مفعّل":"متوقف")+"</span></div>"}

function ptHomePlay(e){var pl=e.target.closest("[data-ptplay]");if(!pl)return!1;var a=pl.dataset.ptplay.split(":");return ptPreview(a[0],a[1]),!0}

function ptSettingsHome(){var d=ptState();setTitle("إعدادات حساب الصلاة"),setBack(!0);var html="",st=ptStatus();st.length&&(html+='<div class="ptwarn">',st.forEach(function(x){html+='<div class="ptwline" data-ptw="'+x[0]+'">'+esc(x[1])+"</div>"}),html+="</div>");var du=duhaState();html+='<div class="row lv" data-ptset="place"><div class="lvmain"><span class="lvt">المكان</span><span class="lvs">'+esc(ptCoords(d).name)+'</span></div><span class="chev">‹</span></div>',html+='<div class="row lv" data-ptset="method"><div class="lvmain"><span class="lvt">طريقة الحساب</span><span class="lvs">'+esc((window.PRAY.METHODS[d.method]||{}).name||"")+'</span></div><span class="chev">‹</span></div>',html+="</div>",html+='<div class="rows" style="margin-top:14px">',html+='<div class="row lv" data-ptset="post"><div class="lvmain"><span class="lvt">أذكار بعد الصلاة</span><span class="lvs">'+(d.post?"مفعّل · بعد "+arMin(ptPostMin(d)):"متوقف")+'</span></div><span class="chev">‹</span></div>',html+='<div class="row lv" data-ptset="duha"><div class="lvmain"><span class="lvt">صلاة الضحى</span><span class="lvs">'+(du.on?"مفعّل · "+duhaTimeText(du):"متوقف")+'</span></div><span class="chev">‹</span></div>',html+="</div>",html+='<div class="rows" style="margin-top:14px">',html+='<div class="row lv" data-ptset="sound"><div class="lvmain"><span class="lvt">الصوت العام</span><span class="lvs">'+(d.sound?"مفعّل":"صامت")+(d.silent?" · يشتغل في الوضع الصامت":"")+'</span></div><span class="chev">‹</span></div>',html+="</div>",html+='<div class="rows" style="margin-top:14px">',html+='<div class="row lv" data-ptguide="1"><div class="lvmain"><span class="lvt">تشغيل التنبيهات في الخلفية</span><span class="lvs">خطوات موبايلك بالظبط عشان التنبيهات ماتتوقفش لوحدها</span></div><span class="chev">‹</span></div>',html+="</div>",view.innerHTML=html,view.onclick=function(e){if(e.stopPropagation(),e.target.closest("[data-ptguide]"))return push(window.battGuideView,"تشغيل التنبيهات في الخلفية");if(!ptHomePlay(e)){var w=e.target.closest("[data-ptw]");if(!w){var b=e.target.closest("[data-ptset]");return b?push(function(){ptSetting(b.dataset.ptset)},"إعدادات حساب الصلاة"):void 0}if(!window.Android)return;"perm"===w.dataset.ptw?window.Android.askNotificationPermission():"exact"===w.dataset.ptw?window.Android.askExactAlarm():"batt"===w.dataset.ptw&&window.Android.askBatteryExemption()}}}

function ptSetting(which,arg){var d=ptState();setTitle("إعدادات حساب الصلاة"),setBack(!0);var html="";"place"===which?(html='<div class="rows">',CITIES.forEach(function(c){html+=row('data-ptcity="'+esc(c[0])+'"',esc(c[0]),"",d.city===c[0]?"✓":null,"lvbook")}),html+="</div>"):"method"===which?(html='<div class="rows">',Object.keys(window.PRAY.METHODS).forEach(function(k){html+=row('data-ptmethod="'+k+'"',esc(window.PRAY.METHODS[k].name),"",d.method===k?"✓":null,"lvbook")}),html+="</div>"):"sound"===which?(html='<div class="rows">',html+=row('data-ptsound="1"',"مفعّل","تنبيه بصوت",d.sound?"✓":null,"lvbook"),html+=row('data-ptsound="0"',"صامت","تنبيه بلا صوت",d.sound?null:"✓","lvbook"),html+="</div>",html+=ptSilentRow(d)):html="post"===which?ptPagePost(d):"duha"===which?ptPageDuha():ptPageSound(d),view.innerHTML=html,ptWire(which,arg)}

function ptSilentRow(d){return'<div class="row lv" data-ptsilent="1" style="margin-top:14px"><div class="lvmain"><span class="lvt">الصوت في الوضع الصامت</span><span class="lvs">'+(d.silent?"يشتغل حتى لو الهاتف صامت":"مقفول: لو الهاتف صامت أو على الاهتزاز مفيش صوت")+'</span></div><span class="lvcount">'+(d.silent?"مفعّل":"مقفول")+"</span></div>"}

function ptPagePost(d){var html='<div class="rows">'+ptOnOffRow('data-ptpost="1"',"أذكار بعد الصلاة","إشعار بعد كل صلاة يفتح أذكارها",!!d.post)+"</div>";return html+='<div class="rows" style="margin-top:14px"><div class="row set"><div><div class="sett">بعد الصلاة بكام</div><div class="setsub">الإشعار بييجي بعد الأذان بالمدة اللي تختارها.</div><div class="fontchips" style="margin-top:8px">',[0,5,10,15,20,30,45,60].forEach(function(m){html+='<button class="fontchip'+(ptPostMin(d)===m?" sel":"")+'" data-ptpostmin="'+m+'">'+arMin(m)+"</button>"}),html+"</div></div></div></div>"}

function ptPageDuha(){var du=duhaState(),html='<div class="rows">'+ptOnOffRow('data-ptduha="1"',"إشعار صلاة الضحى","إشعار واحد كل يوم في الوقت اللي تحدده",!!du.on)+"</div>";return html+='<div class="rows" style="margin-top:14px"><div class="row set"><div><div class="sett">وقت الإشعار</div><div class="setsub">'+duhaWindowText()+'</div><div class="fontchips" style="margin-top:8px"><input class="timeinput" id="duhaTime" type="time" value="'+duhaHHMM(du)+'"></div><div class="note" id="duhaNote">'+duhaNoteText(du)+"</div></div></div></div>"}

function ptPageSound(d){return'<div class="rows">'+row('data-ptsound="1"',"مفعّل","تنبيه بصوت",d.sound?"✓":null,"lvbook")+row('data-ptsound="0"',"صامت","تنبيه بلا صوت",d.sound?null:"✓","lvbook")+"</div>"+ptSilentRow(d)}

function ptWire(which,arg){function save(d){ptSave(d),ptPush(d)}function again(){ptSetting(which,arg)}view.onclick=function(e){if(e.stopPropagation(),!ptHomePlay(e)){var t;if(t=e.target.closest("[data-ptpost]")){var d5=ptState();return d5.post=d5.post?0:1,save(d5),d5.post&&window.Android&&window.Android.askNotificationPermission&&window.Android.askNotificationPermission(),again()}if(t=e.target.closest("[data-ptpostmin]")){var d4=ptState();return d4.postMin=+t.dataset.ptpostmin,save(d4),again()}if(t=e.target.closest("[data-ptduha]")){var du1=duhaState();return duhaSet({on:du1.on?0:1}),!du1.on&&window.Android&&window.Android.askNotificationPermission&&window.Android.askNotificationPermission(),ptPush(ptState()),again()}if(t=e.target.closest("[data-ptsilent]")){var d8=ptState();return d8.silent=d8.silent?0:1,save(d8),again()}if(t=e.target.closest("[data-ptdo],[data-ptcity],[data-ptmethod],[data-ptsound]")){var d9=ptState();if("notify-on"===t.dataset.ptdo)return d9.notify=!d9.notify,ptSave(d9),d9.notify&&window.Android?(window.Android.askNotificationPermission&&window.Android.askNotificationPermission(),window.Android.askExactAlarm&&window.Android.askExactAlarm(),ptPush(d9)):window.Android&&window.Android.cancelPrayerSchedule&&window.Android.cancelPrayerSchedule(),back();t.dataset.ptcity?d9.city=t.dataset.ptcity:t.dataset.ptmethod?d9.method=t.dataset.ptmethod:t.dataset.ptsound&&(d9.sound="1"===t.dataset.ptsound),ptSave(d9),d9.notify&&ptPush(d9),back()}}},view.onchange=function(e){var el=e.target;if(el&&"duhaTime"===el.id){var hhmm=String(el.value||""),chk=duhaCheck(hhmm);if(!chk.ok){var nt=document.getElementById("duhaNote");return nt&&(nt.textContent=chk.msg),void(el.value=duhaHHMM(duhaState()))}var w=duhaWindow(),m=/^(\d{1,2}):(\d{2})$/.exec(hhmm);w&&m&&(duhaSet({off:60*+m[1]+ +m[2]-w.sunrise,on:1}),ptPush(ptState()),ptSetting("duha"))}}}

function tafsirNotYet(){setTitle("التفسير"),setBack(!0),view.innerHTML='<div class="emptyline">نصوص التفسير لم تُضمَّن في هذا البناء بعد.</div>'}

function nasihHome(){setTitle("أحاديث لا تصح"),setBack(!0);var tok=NAV;view.innerHTML='<div class="rows"><div class="row">…</div></div>',nasihLoad().then(function(){if(tok===NAV){var D=window.NASIH;if(D){var html='<div class="emptyline">أقوال تجري على الألسنة على أنها من كلام النبي ﷺ، وحكم أهل العلم عليها بلفظهم، مع موضع النقل من كتبهم.</div><div class="rows">';html+=row('data-nall="1"',"الكل","كل الأقوال في قائمة واحدة",ar(D.rows.length),"lvbook"),(D.topics||[]).forEach(function(t){html+=row('data-nt="'+esc(t.name)+'"',esc(t.name),"",ar(t.n),"lvbook")}),html+="</div>",view.innerHTML=html,view.onclick=function(e){var b=e.target.closest("[data-nt],[data-nall]");if(b)return b.dataset.nall?push(function(){nasihList(null)},"الكل"):void push(function(){nasihList(b.dataset.nt)},b.dataset.nt)}}else view.innerHTML='<div class="emptyline">لم تُضمَّن هذه القائمة في هذا البناء.</div>'}})}

function nasihList(topic){if(setTitle(topic||"كل الأقوال"),setBack(!0),!tkNeed("nasih",function(){nasihList(topic)})){var tok=NAV,draw=function(){if(tok===NAV){var rows=((window.NASIH||{rows:[]}).rows||[]).filter(function(r){return!topic||(r.topics||[]).indexOf(topic)>=0});if(rows.length){var html='<div class="rows">';rows.forEach(function(r){var say=tkField("nasih","qawl-"+r.n,"saying",r.saying),rl=tkField("nasih","qawl-"+r.n,"ruling",r.ruling);html+='<div class="nrow" data-n="'+r.n+'"><span class="nsay">'+saw(say)+'</span><span class="nrule">'+esc(rl)+"</span></div>"}),html+="</div>",view.innerHTML=html,view.onclick=function(e){var b=e.target.closest("[data-n]");if(b){var rec=rows.filter(function(x){return String(x.n)===b.dataset.n})[0];rec&&push(function(){nasihEntry(rec)},rec.saying.slice(0,26))}}}else view.innerHTML='<div class="emptyline">لا أقوال في هذا الموضوع.</div>'}};if(nasihReady())return draw();view.innerHTML='<div class="rows"><div class="row">…</div></div>',nasihLoad().then(draw)}}

function nasihEntry(r){if(setTitle("قول"),setBack(!0),!tkNeed("nasih",function(){nasihEntry(r)})){var id="qawl-"+r.n,say=tkField("nasih",id,"saying",r.saying),rl=tkField("nasih",id,"ruling",r.ruling),qt=tkField("nasih",id,"quote",r.quote),nt=tkField("nasih",id,"note",r.note),html='<div class="qblock"><div class="qhead">القول كما يجري على الألسنة</div><div class="qbody nsaying">'+saw(say)+"</div></div>";html+='<div class="qblock"><div class="qhead">الحكم</div><div class="qbody nrule">'+esc(rl)+"</div>"+(r.ruled_by?'<div class="nsrc">قاله: '+esc(r.ruled_by)+"</div>":"")+"</div>",qt&&(html+='<div class="qblock"><div class="qhead">لفظه</div><div class="qbody nquote">'+saw(qt)+"</div></div>"),nt&&(html+='<div class="qlab">إحالة</div><div class="qtakh">'+saw(nt)+"</div>"),0,(r.topics||[]).length&&(html+='<div class="qlab qlabt">الموضوع</div><div class="tchips">'+r.topics.map(function(t){return'<button class="tchip" data-nt2="'+esc(t)+'">'+esc(t)+"</button>"}).join("")+"</div>"),view.innerHTML=html,view.onclick=function(e){var b=e.target.closest("[data-nt2]");b&&push(function(){nasihList(b.dataset.nt2)},b.dataset.nt2)}}}

function siraNormQ(t){return stripD(String(t||"")).replace(/[أإآ]/g,"ا").replace(/ى/g,"ي").replace(/ة/g,"ه")}

function siraBranchFiles(){var files=[];return siraManifest().forEach(function(p){(p.branches||[]).forEach(function(b){b.file&&files.indexOf(b.file)<0&&files.push(b.file)})}),files}

function siraAllLoad(){return SIRABP||(SIRABP=Promise.all(siraBranchFiles().map(function(f){return loadJS(f).catch(function(){return null})})))}

function siraAllEvents(){if(SIRAALL)return SIRAALL;var out=[];return siraEvents().forEach(function(e){out.push({ev:e,br:""})}),siraManifest().forEach(function(p){(p.branches||[]).forEach(function(b){((window.SIRAEVB||{})[b.id]||[]).forEach(function(e){"function"==typeof siraNorm&&siraNorm(e),out.push({ev:e,br:b.title||""})})})}),SIRAALL=out,out}

function siraHits(v){var qn=sq(v),out=[];return qn?(siraAllEvents().forEach(function(o,i){var e=o.ev,s=3*srchHit(sq(e.title),qn);!s&&o.br&&(s=srchHit(sq(o.br),qn));for(var S=e.sections||[],k=0;k<S.length&&s<6;k++){var hh=2*srchHit(sq(S[k].h||S[k].heading||""),qn);hh>s&&(s=hh)}s&&out.push({ev:e,s:s,o:i})}),srchSort(out),SIRAHITS=out.map(function(x){return x.ev})):(SIRAHITS=[],[])}

function siraPeriods(){var man=siraManifest(),manNames={},out=[],at={};return man.forEach(function(m){manNames[m.name]=1}),siraEvents().forEach(function(ev){var p=ev.period||"غير محدد";manNames[p]||(void 0===at[p]&&(at[p]=out.length,out.push({name:p,events:[]})),out[at[p]].events.push(ev))}),out.forEach(function(o){o.events.forEach(function(e,i){void 0===e.order&&(e.order=i+1)}),o.events.sort(function(a,b){return(a.order||0)-(b.order||0)})}),man.forEach(function(m){var n=0;(m.branches||[]).forEach(function(b){n+=b.count||0}),out.push({name:m.name,events:[],id:m.id,count:n,branches:m.branches||[],pending:!0})}),out}

function treesManifest(){return window.TREES||{}}

function treeDef(sec){return treesManifest()[sec]||null}

function loadTreeBranch(sec,br){var key=sec+"/"+br.id;return TREECACHE[key]?Promise.resolve(TREECACHE[key]):loadJS(br.file).then(function(){var recs=(window.TREEEV||{})[br.id]||[];recs.forEach(function(r){r._sec=sec,siraNorm(r)}),recs.forEach(function(r){Array.isArray(r.sections)&&(r.sections=r.sections.filter(function(s){return String(s&&(s.t||s.text)||"").trim().length>0}))});var kept=recs.filter(function(r){return!(Array.isArray(r.sections)&&0===r.sections.length&&!String(r.body||"").trim())});return kept.length!==recs.length&&(recs=kept),TREECACHE[key]=recs,recs},function(){return null})}

function treeSearchHtml(sec,v,cb){var d=treeDef(sec);if(d){var files=[];(d.branches||[]).forEach(function(b){files.indexOf(b.file)<0&&files.push(b.file)}),Promise.all(files.map(function(f){return loadJS(f).catch(function(){return null})})).then(function(){var qn=sq(v),out=[];if((d.branches||[]).forEach(function(b){((window.TREEEV||{})[b.id]||[]).forEach(function(r){var s;("function"==typeof siraNorm&&siraNorm(r),"qasas"===sec)?s=Math.max(3*srchHit(sq(r.title),qn),srchHit(sq(b.title),qn)):s=srchHit(sq([r.title,r.body,r.question,r.answer].concat((r.sections||[]).map(function(x){return(x.h||x.heading||"")+" "+(x.t||x.text||"")})).join(" ")),qn);s&&out.push({rec:r,branch:b.title,s:s})})}),out.sort(function(a,b){return b.s-a.s}),TREESR=out,out.length){var h='<h2 class="sect">'+(out.length>30?"أول "+ar(30)+" من "+ar(out.length):ar(out.length)+" عنوانًا")+'</h2><div class="rows">';out.slice(0,30).forEach(function(o,i){h+='<button class="row homerow siraev" data-tsr="'+i+'"><span class="lvt">'+esc(o.rec.title||"")+'</span><span class="lvs">'+esc(o.branch)+'</span><span class="chev">‹</span></button>'}),cb(h+"</div>")}else cb('<div class="hint">لا عناوين بهذه الكلمة.</div>')})}else cb("")}

function aqFlat(cb){if(AQLIST)cb(AQLIST);else{var d=treeDef("aqeedah"),B=d&&d.branches||[];Promise.all(B.map(function(b){return loadTreeBranch("aqeedah",b)})).then(function(){var out=[];B.forEach(function(b){((window.TREEEV||{})[b.id]||[]).forEach(function(r0){var r=tkRec("aqeedah",r0),S=r.sections||[];!S.length&&r.question&&r.answer?out.push({rec:r,i:-1,br:b,obj:!0,q:String(r.title||r.question),a:String(r.answer),k:sq(r.title+" "+r.question+" "+r.answer)}):S.forEach(function(s,i){var q=String(s.heading||s.h||"").trim();if(q){var a=String(s.text||s.t||"");out.push({rec:r,i:i,br:b,q:q,a:a,k:sq(q+" "+a+" "+(r.title||""))})}})})}),AQLIST=out,cb(out)},function(){cb(AQLIST=[])})}}

function aqRowsHtml(list){var h="",cur=null,open=!1;return list.forEach(function(it,n){if(it.br.id!==cur){open&&(treeIsOpen("aq:"+cur),h+="</div>",open=!1);for(var on0=treeIsOpen("aq:"+(cur=it.br.id)),total=0,j=n;j<list.length&&list[j].br.id===cur;j++)total++;h+='<div class="rows">'+row('data-aqb="'+esc(cur)+'"',esc(it.br.title),'<span class="lvs">'+ar(total)+" سؤالًا</span>",null,"lvbook")+'</div><div class="rows siraevs" data-aqbox="'+esc(cur)+'"'+(on0?"":" hidden")+">",open=!0}h+='<button class="row homerow siraev" data-aqi="'+n+'"><span class="lvt">'+esc(it.q)+'</span><span class="chev">‹</span></button>'}),open&&(h+="</div>"),h}

function aqHome(){if(setTitle("العقيدة"),setBack(!0),!tkNeed("aqeedah",aqHome)){var nav=NAV;if(window.TREES)return aqHomeDraw(nav);view.innerHTML='<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>',loadTreeManifest().then(function(){return tkLoad("aqeedah")}).then(function(){aqHomeDraw(nav)})}}

function aqHomeDraw(nav){view.innerHTML='<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>',aqFlat(function(all){if(nav===NAV)if(all.length){view.innerHTML='<div class="search"><input id="aqq" type="search" placeholder="ابحث في أسئلة العقيدة…" autocomplete="off"></div><div id="aqlist"></div>';var box=document.getElementById("aqlist"),shown=all,draw=function(){box.innerHTML=shown.length?aqRowsHtml(shown):'<div class="hint">لا أسئلة بهذه الكلمة.</div>'};draw();var inp=document.getElementById("aqq");inp&&inp.addEventListener("input",function(){var q=sq(this.value||"");shown=q?all.filter(function(it){return it.k.indexOf(q)>=0}):all,draw()}),view.onclick=function(e){var br=e.target.closest("[data-aqb]");if(br){var id=br.dataset.aqb,key="aq:"+id,box=view.querySelector('[data-aqbox="'+id+'"]'),now=box?box.hasAttribute("hidden"):!treeIsOpen(key);box&&(now?box.removeAttribute("hidden"):box.setAttribute("hidden",""));var chev=br.querySelector(".chev");return chev&&chev.classList.toggle("up",now),void treeSetOpen(key,now)}var b=e.target.closest("[data-aqi]");if(b){var it=shown[+b.dataset.aqi];it&&(it.obj?push(function(){aqObjectionView(it.rec)},it.q):push(function(){seerahSection(it.rec,it.i)},it.q))}}}else view.innerHTML='<div class="emptyline">لا محتوى بعد.</div>'})}

function treeHome(sec){if("aqeedah"===sec)return aqHome();var draw=function(){var d=treeDef(sec);setTitle(d?d.title:"القسم"),setBack(!0);var B=d&&d.branches||[];if(B.length){var html='<div class="search"><input id="qt" type="search" placeholder="ابحث في '+esc(d?d.title:"القسم")+'…" autocomplete="off"></div><div id="qtres"></div>';html+='<div class="rows siraevs" id="qtree">',B.forEach(function(b){var unit=d&&d.unit,sub=1===b.count&&b.sec?ar(b.sec)+" عنوانًا":b.count?ar(b.count)+" عنوانًا":"لم يُكتب بعد";"athar"===unit&&b.secn&&(sub=nAthar(b.secn)),html+='<button class="row homerow siraev" data-tbr="'+esc(b.id)+'"><span class="lvt">'+esc(b.title)+'</span><span class="lvs">'+sub+'</span><span class="chev">‹</span></button>'}),html+="</div>",view.innerHTML=html,srchBind(document.getElementById("qt"),document.getElementById("qtres"),function(v,qn,cb){treeSearchHtml(sec,v,cb)},{hide:function(){var t=document.getElementById("qtree");t&&(t.hidden=!0)},restore:function(){var t=document.getElementById("qtree");t&&(t.hidden=!1)}}),view.onclick=function(e){var sr=e.target.closest("[data-tsr]");if(sr){var o=TREESR[+sr.dataset.tsr];o&&openTreeRecord(sec,o.rec)}else{var b=e.target.closest("[data-tbr]");if(b){var br1=null;if(B.forEach(function(x){x.id===b.dataset.tbr&&(br1=x)}),br1&&1===br1.count){var nav1=NAV;loadTreeBranch(sec,br1).then(function(recs){nav1===NAV&&(recs&&recs.length?openTreeRecord(sec,recs[0]):view.innerHTML='<div class="emptyline">لم يُكتب هذا الفرع بعد.</div>')})}else push(function(){openTreeBranch(sec,b.dataset.tbr)},(b.querySelector(".lvt")||{}).textContent||"")}}}}else view.innerHTML='<div class="emptyline">لا محتوى بعد.</div>'};if(window.TREES)return draw();view.innerHTML='<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>',loadTreeManifest().then(function(){return tkLoad(sec)}).then(draw)}

function openTreeBranch(sec,id){var d=treeDef(sec),br=null;if((d&&d.branches||[]).forEach(function(x){x.id===id&&(br=x)}),br){setTitle(br.title),setBack(!0),view.innerHTML='<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>';var nav=NAV;loadTreeBranch(sec,br).then(function(recs){nav===NAV&&(recs&&recs.length?treeRecordList(sec,br,recs):view.innerHTML='<div class="emptyline">لم يُكتب هذا الفرع بعد.</div>')})}}

function treeRecordGoes(sec,rec){return"qasas"===sec&&srchNorm(rec&&rec.title)===srchNorm("محمد ﷺ")}

function aqObjectionRecord(sec,rec){return"aqeedah"===sec&&/^aq-objection-[a-z0-9]+(?:-[a-z0-9]+)*$/.test(String(rec&&rec.id||""))}

function aqObjectionView(rec){function block(title,kind,body){return'<div class="qblock aq-objection-'+kind+'"><h2 class="qhead t-h2">'+title+'</h2><div class="qbody t-body">'+String(body||"").split(/\n\s*\n/).map(function(paragraph){return"<p>"+linkify(paragraph)+"</p>"}).join("")+"</div></div>"}setTitle((rec=tkRec("aqeedah",rec)).title),setBack(!0),view.innerHTML='<article class="aq-objection"><div class="t-kicker">'+esc(rec.topic||rec.branch||"شبهة")+'</div><h1 class="t-h1 sevtitle">'+esc(rec.title)+"</h1>"+block("السؤال","question",rec.question)+block("الإجابة","answer",rec.answer)+"</article>",topicBar(null,".aq-objection .qbody"),view.onclick=null}

function openTreeRecord(sec,rec){return treeRecordGoes(sec,rec)?push(seerahHome,"السيرة النبوية"):aqObjectionRecord(sec,rec)?push(function(){aqObjectionView(rec)},rec.title||""):push("aqeedah"===sec?function(){aqArticleQuestions(rec)}:function(){seerahEvent(rec)},rec.title||"")}

function treeRecordList(sec,br,recs){setTitle(br.title),setBack(!0);var html='<div class="rows siraevs">';recs.forEach(function(r){html+='<button class="row homerow siraev" data-trec="'+esc(r.id)+'"><span class="lvt">'+esc(tkTitle(sec,r))+"</span>"+((r.sections||[]).length?'<span class="lvs">'+("athar"===(treeDef(sec)||{}).unit?nAthar(r.sections.length):ar(r.sections.length)+" عنوانًا")+"</span>":"")+'<span class="chev">‹</span></button>'}),html+="</div>",view.innerHTML=html,view.onclick=function(e){var b=e.target.closest("[data-trec]");if(b){var rec=null;recs.forEach(function(x){x.id===b.dataset.trec&&(rec=x)}),rec&&openTreeRecord(sec,rec)}}}

function seerahHome(){setTitle(tkSiraLink("ui-seerah")),setBack(!0);var tok=NAV,draw=function(){if(tok===NAV){var P=siraPeriods(),html='<div class="search"><input id="q2" type="search" placeholder="'+esc(tkSiraLink("ui-search"))+'" autocomplete="off"></div>';html+='<div id="qres"></div>',html+=recentBox("sira"),html+='<div class="rows siraevs" id="qtree">',P.forEach(function(per){var last=per.events[per.events.length-1],sub=per.pending?ar(per.count)+" "+esc(tkSiraLink("ui-count-event")):ar(per.events.length)+" "+esc(tkSiraLink("ui-count-event"))+" · "+esc(tkSiraLink("ui-until"))+" "+esc(last?tkTitle("seerah",last):"");html+='<button class="row homerow siraev" data-per="'+esc(per.name)+'"'+(per.id?' data-perid="'+esc(per.id)+'"':"")+'><span class="lvt">'+esc(tkSiraPeriod(per.name,per.id))+'</span><span class="lvs">'+sub+'</span><span class="chev">‹</span></button>'}),html+="</div>",view.innerHTML=html,srchBind(document.getElementById("q2"),document.getElementById("qres"),function(v,qn,cb){siraAllLoad().then(function(){var hits=siraHits(v);if(hits.length){var h='<h2 class="sect">'+(hits.length>20?"أول "+ar(20)+" من "+ar(hits.length)+" حدثًا":ar(hits.length)+" حدثًا")+'</h2><div class="rows">';hits.slice(0,20).forEach(function(x,i){h+=row('data-svh="'+i+'"',esc(tkTitle("seerah",x)),'<span class="dts">'+esc(siraMeta(x).join(" · "))+"</span>",null,"lvbook")}),cb(h+"</div>")}else cb('<div class="hint">لا أحداث بهذه الكلمة.</div>')})},{hide:function(){var t=document.getElementById("qtree");t&&(t.hidden=!0)},restore:function(){var t=document.getElementById("qtree");t&&(t.hidden=!1)},enter:function(v){v&&push(function(){seerahSearch(v)},"البحث في السيرة")}}),view.onclick=function(e){if(e.target.closest('[data-recent="sira"]'))return openRecent("sira");var e0=e.target.closest("[data-svh],[data-ev]");if(e0){var ev0=void 0!==e0.dataset.svh?SIRAHITS[+e0.dataset.svh]:siraEventById(e0.dataset.ev);ev0&&push(function(){seerahEvent(ev0)},ev0.title,stack.length-1)}else{var b=e.target.closest("[data-per]");if(b){var nm=b.dataset.per,pid=b.dataset.perid||"";if(pid)return push(function(){openSiraPeriod(pid)},nm);push(function(){seerahPeriod(nm)},nm)}}}}};if(window.SEERAHEV&&window.SEERAHP)return showTashkeel()&&!TKMAP.seerah?tkLoad("seerah").then(draw):draw();view.innerHTML='<div class="rows"><div class="row">…</div></div>',loadSeerah().then(draw,function(){view.innerHTML='<div class="emptyline">تعذّر تحميل السيرة.</div>'})}

function openSiraPeriod(pid){var P0=siraManPeriod(pid);if(P0){var BR=P0.branches||[];if(1===BR.length)return setTitle(tkSiraPeriod(P0.name,P0.id)),setBack(!0),view.innerHTML='<div class="loadrow"><span class="spinner"></span><span>جارٍ تحميل العهد…</span></div>',void loadSiraBranch(P0,BR[0]).then(function(evs){evs?seerahBranch(P0,BR[0]):view.innerHTML='<div class="emptyline">تعذّر تحميل هذا العهد.</div>'});seerahCaliphs(pid)}}

function siraNextBranch(P0,br){for(var BR=P0&&P0.branches||[],i=-1,k=0;k<BR.length;k++)if(BR[k].id===br.id){i=k;break}if(i>=0&&i+1<BR.length)return{per:P0,br:BR[i+1]};for(var P=siraManifest(),j=-1,q=0;q<P.length;q++)if(P[q].id===P0.id){j=q;break}for(var n=j+1;n<P.length;n++){var nb=(P[n].branches||[])[0];if(nb)return{per:P[n],br:nb}}return null}

function seerahCaliphs(pid){var P0=siraManPeriod(pid);if(P0){setTitle(tkSiraPeriod(P0.name,P0.id)),setBack(!0);var html='<div class="rows siraevs">';(P0.branches||[]).forEach(function(b){var sub=b.count?ar(b.count)+" "+esc(tkSiraLink("ui-count-event")):esc(tkSiraLink("ui-empty-branch"));html+='<button class="row homerow siraev calrow" data-br="'+esc(b.id)+'"><span class="lvt">'+esc(tkSiraBranch(b))+'</span><span class="lvs">'+sub+'</span><span class="chev">‹</span></button>'}),html+="</div>",view.innerHTML=html,view.onclick=function(e){var b=e.target.closest("[data-br]");b&&openSiraCaliph(P0,b.dataset.br)}}}

function openSiraCaliph(P0,brid){if(P0){var br=(P0.branches||[]).filter(function(x){return x.id===brid})[0];if(br){var go=function(){push(function(){seerahBranch(P0,br)},br.title)};if(SIRAB[P0.id+"/"+br.id])return go();view.innerHTML='<div class="loadrow"><span class="spinner"></span><span>جارٍ تحميل…</span></div>',loadSiraBranch(P0,br).then(function(evs){evs?go():view.innerHTML='<div class="emptyline">تعذّر تحميل هذا العهد.</div>'})}}}

function seerahBranch(P0,br){if(!tkSiraWait(function(){seerahBranch(P0,br)})){setTitle(br.title?tkSiraBranch(br):tkSiraPeriod(P0.name,P0.id)),setBack(!0);var evs=(SIRAB[P0.id+"/"+br.id]||[]).slice().sort(function(a,b){return(a.order||0)-(b.order||0)}),html='<div class="rows siraevs">';evs.forEach(function(ev){var m=[];ev.hijri&&m.push(tkSiraMeta("hijri",ev.hijri)),ev.miladi&&m.push(tkSiraMeta("miladi",ev.miladi)),html+='<button class="row homerow siraev" data-ev="'+esc(ev.id)+'"><span class="lvt">'+esc(tkTitle("seerah",ev))+"</span>"+(m.length?'<span class="lvs dts">'+esc(m.join(" · "))+"</span>":"")+'<span class="chev">‹</span></button>'}),html+="</div>",evs.length||(html='<div class="emptyline">لا أحداث في هذا العهد بعد.</div>');var nx=siraNextBranch(P0,br);nx&&(html+='<div class="siranext"><div class="qlab">'+esc(tkSiraLink("ui-linkheading"))+'</div><div class="rows"><button class="row homerow" data-nextper="'+esc(nx.per.id)+'" data-nextbr="'+esc(nx.br.id)+'"><span class="lvt">'+esc(tkSiraLink("ui-next"))+" "+esc(tkSiraBranch(nx.br))+(nx.per.id!==P0.id?' <span class="nxdyn">· '+esc(tkSiraPeriod(nx.per.name,nx.per.id))+"</span>":"")+'</span><span class="chev">‹</span></button></div></div>'),view.innerHTML=html,view.onclick=function(e){var nb=e.target.closest("[data-nextbr]");if(nb)return openSiraCaliph(siraManPeriod(nb.dataset.nextper),nb.dataset.nextbr);var b=e.target.closest("[data-ev]");if(b){var ev=siraEventById(b.dataset.ev);ev&&push(function(){seerahEvent(ev)},ev.title)}}}}

function seerahPeriod(name){if(!tkSiraWait(function(){seerahPeriod(name)})){var all=siraPeriods(),per=all.filter(function(x){return x.name===name})[0];if(per&&per.pending&&per.id)return openSiraPeriod(per.id);setTitle(name?tkSiraPeriod(name):"السيرة"),setBack(!0);var html='<div class="rows siraevs">';(per?per.events:[]).forEach(function(ev){var m=[];ev.hijri&&m.push(tkSiraMeta("hijri",ev.hijri)),ev.miladi&&m.push(tkSiraMeta("miladi",ev.miladi)),html+='<button class="row homerow siraev" data-ev="'+esc(ev.id)+'"><span class="lvt">'+esc(tkTitle("seerah",ev))+"</span>"+(m.length?'<span class="lvs dts">'+esc(m.join(" · "))+"</span>":"")+'<span class="chev">‹</span></button>'}),html+="</div>";for(var i=-1,q=0;q<all.length;q++)if(all[q].name===name){i=q;break}var nx=i>=0&&i+1<all.length?all[i+1]:null;nx&&(html+='<div class="siranext"><div class="qlab">'+esc(tkSiraLink("ui-linkheading"))+'</div><div class="rows"><button class="row homerow" data-nextpername="'+esc(nx.name)+'"'+(nx.id?' data-nextperid="'+esc(nx.id)+'"':"")+'><span class="lvt">'+esc(tkSiraLink("ui-next"))+" "+esc(tkSiraPeriod(nx.name,nx.id))+'</span><span class="chev">‹</span></button></div></div>'),view.innerHTML=html,view.onclick=function(e){var np=e.target.closest("[data-nextpername]");if(np)return np.dataset.nextperid?push(function(){openSiraPeriod(np.dataset.nextperid)},np.dataset.nextpername):push(function(){seerahPeriod(np.dataset.nextpername)},np.dataset.nextpername);var b=e.target.closest("[data-ev]");if(b){var ev=siraEventById(b.dataset.ev);ev&&push(function(){seerahEvent(ev)},ev.title)}}}}

function seerahSearch(v){setTitle(tkSiraLink("ui-search-title")),setBack(!0);var tok=NAV,go=function(){tok===NAV&&function(){var hits=siraHits(v);if(hits.length){var html='<div class="rows">';hits.forEach(function(x,i){html+=row('data-svh="'+i+'"',esc(tkTitle("seerah",x)),'<span class="dts">'+esc(siraMeta(x).join(" · "))+"</span>",null,"lvbook")}),html+="</div>",view.innerHTML=html,view.onclick=function(e){var b=e.target.closest("[data-svh]");if(b){var ev=SIRAHITS[+b.dataset.svh];ev&&push(function(){seerahEvent(ev)},ev.title)}}}else view.innerHTML='<div class="emptyline">لا حدث بهذه الكلمة.</div>'}()};window.SEERAHEV?tkSiraWait(go)||go():(view.innerHTML='<div class="rows"><div class="row">…</div></div>',loadSeerah().then(function(){return siraAllLoad()}).then(go))}

function adhJoin(x){return Array.isArray(x)?x.join(" "):String(x||"")}

function fiqhSearch(v){setTitle("البحث في الفقه"),setBack(!0);var draw=function(){var html=fiqhHitsHtml(v);view.innerHTML=html||'<div class="emptyline">لا مواضيع بهذه الكلمة.</div>',view.onclick=function(e){var b=e.target.closest("[data-fqs]");if(b){var o=FIQHSR[+b.dataset.fqs];o&&push(function(){fiqhBab(o.b.id,o.b.file)},o.b.title||"باب")}}};window.FIQHIDX&&window.FIQHQMAP?draw():(view.innerHTML='<div class="rows"><div class="row">…</div></div>',fiqhLoadAll().then(function(){draw()},function(){view.innerHTML='<div class="emptyline">تعذّر تحميل المواضيع.</div>'}))}

function fiqhTopicCount(map,topicId){var I=window.FIQHIDX||{babs:[]},n=0;return(I.babs||[]).forEach(function(b){b.topic===topicId&&(n+=fiqhQCount(map,b.id))}),n}

function fiqhTotal(){var I=window.FIQHIDX;if(!I)return 0;if(window.FIQHQMAP){var n=0;return(I.babs||[]).forEach(function(b){n+=fiqhQCount(window.FIQHQMAP,b.id)}),n}return(I.topics||[]).reduce(function(a,t){return a+(+t.q_count||0)},0)}

function fiqhBranchCount(map,brId){var I=window.FIQHIDX||{topics:[],babs:[]},n=0;return(I.topics||[]).forEach(function(t){(t.branch||"")===brId&&(n+=fiqhTopicCount(map,t.id))}),n}

function fiqhHitsHtml(v){var I=window.FIQHIDX||{topics:[],babs:[]},qn=sq(v),out=[],topics={};if(!qn)return FIQHSR=[],"";if((I.topics||[]).forEach(function(t){topics[t.id]=t}),(I.babs||[]).forEach(function(b,i){var tp=topics[b.topic]||{},s=Math.max(3*srchHit(sq(b.title),qn),2*srchHit(sq(tp.title),qn),srchHit(sq(adhJoin(b.tags)),qn),srchHit(sq(b.desc),qn));s&&out.push({b:b,tp:tp,s:s,o:i})}),srchSort(out),FIQHSR=out,!out.length)return'<div class="hint">لا مواضيع بهذه الكلمة.</div>';var M=window.FIQHQMAP||{},h='<h2 class="sect">'+(out.length>40?"أول "+ar(40)+" من "+ar(out.length):ar(out.length)+" موضوعًا")+'</h2><div class="rows">';return out.slice(0,40).forEach(function(o,i){var sub=(o.tp.title?esc(o.tp.title)+" · ":"")+ar(fiqhQCount(M,o.b.id))+" مسألة";h+=row('data-fqs="'+i+'"',esc(o.b.title||""),sub,null,"lvbook")}),h+"</div>"}

function fiqhHome(){try{localStorage.setItem("fiqhused","1")}catch(e){}setTitle("الفقه الشافعى"),setBack(!0);var map,draw=function(map){var I=window.FIQHIDX||{branches:[],topics:[],babs:[]},html='<div class="search"><input id="qf" type="search" placeholder="ابحث في مواضيع الفقه…" autocomplete="off"></div><div id="qfres"></div>';html+=recentBox("fiqh"),html+='<div class="emptyline">مسائل فقهية بدليلها من كتاب المجموع شرح المهذب للنووي، كل مسألة بسؤالها وجوابها ونص دليلها ووجه الاستدلال.</div>';var brs=(I.branches||[]).slice().sort(function(a,b){return(a.order||0)-(b.order||0)});html+='<div class="rows" id="fbrs">',brs.forEach(function(br){var tps=(I.topics||[]).filter(function(t){return(t.branch||"")===br.id}),n=fiqhBranchCount(map,br.id);!n&&window.FIQHQMAP||(html+=row('data-fbr="'+esc(br.id)+'"',esc(br.title),ar(tps.length)+" موضوعًا",ar(n),"lvbook"))}),html+="</div>",view.innerHTML=html,srchBind(document.getElementById("qf"),document.getElementById("qfres"),function(v,qn,cb){cb(fiqhHitsHtml(v))},{hide:function(){var b=document.getElementById("fbrs");b&&(b.hidden=!0)},restore:function(){var b=document.getElementById("fbrs");b&&(b.hidden=!1)}}),view.onclick=function(e){var fs2=e.target.closest("[data-fqs]");if(fs2){var o2=FIQHSR[+fs2.dataset.fqs];o2&&push(function(){fiqhBab(o2.b.id,o2.b.file)},o2.b.title||"باب")}else{if(e.target.closest('[data-recent="fiqh"]'))return openRecent("fiqh");var b=e.target.closest("[data-fbr]");if(b){var br=(window.FIQHIDX.branches||[]).filter(function(x){return x.id===b.dataset.fbr})[0];push(function(){fiqhBranch(b.dataset.fbr)},br?br.title:"الفقه")}}}},tok=NAV;if(window.FIQHQMAP)return map=window.FIQHQMAP,void(tok===NAV&&draw(map||window.FIQHQMAP||{}));var first=function(){tok===NAV&&(draw({}),fiqhLoadAll().then(function(m){tok===NAV&&((window.FIQHIDX||{branches:[]}).branches||[]).forEach(function(br){var el=view.querySelector('[data-fbr="'+br.id+'"] .lvcount');if(el){var n=fiqhBranchCount(m,br.id);el.textContent=n?ar(n):""}})},function(){}))};if(window.FIQHIDX)return first();view.innerHTML='<div class="rows"><div class="row">…</div></div>',loadJS("data/fiqh_index.js").then(first,function(){view.innerHTML='<div class="emptyline">تعذّر تحميل مواضيع الفقه.</div>'})}

function fiqhBranch(id){var I0=window.FIQHIDX||{branches:[],topics:[]};setTitle(((I0.branches||[]).filter(function(x){return x.id===id})[0]||{}).title||"الفقه"),setBack(!0);var tok=NAV,draw=function(map){if(tok===NAV){var I=window.FIQHIDX||I0,html='<div class="rows">';(I.topics||[]).filter(function(t){return(t.branch||"")===id}).sort(function(a,b){return(a.order||0)-(b.order||0)}).forEach(function(t){var n=fiqhTopicCount(map,t.id);!n&&window.FIQHQMAP||(html+=row('data-ft="'+esc(t.id)+'"',esc(t.title),esc(t.desc||""),ar(n),"lvbook"))}),html+="</div>",view.innerHTML=html,view.onclick=function(e){var b=e.target.closest("[data-ft]");if(b){var t=(window.FIQHIDX.topics||[]).filter(function(x){return x.id===b.dataset.ft})[0];push(function(){fiqhTopic(b.dataset.ft)},t?t.title:"الفقه")}}}};draw(window.FIQHQMAP||{}),window.FIQHQMAP||fiqhLoadAll().then(function(){tok===NAV&&draw(window.FIQHQMAP||{})},function(){})}

function fiqhBab(id,file){setTitle(""),setBack(!0);var tok=NAV;window.FIQHQ=null,loadJS("data/fiqh/"+id+".js").then(function(){tok===NAV&&function(){var J=window.FIQHQ||{};if(J.id===id){setTitle(J.title||"");var ent=((window.FIQHIDX||{}).babs||[]).filter(function(x){return x.id===id})[0]||{},html='<div class="fbabdesc">'+esc(J.desc||"")+"</div>"+(ent.coverage?'<div class="fbabcov">'+esc(ent.coverage)+"</div>":"")+'<div class="rows">';(J.questions||[]).forEach(function(q,i){html+='<div class="qrow" data-q="'+esc(q.id)+'"><span class="qnum">'+ar(i+1)+'</span><span class="qtxt">'+esc(q.q)+'</span><span class="chev">‹</span></div>'}),html+="</div>",view.innerHTML=html,view.onclick=function(e){var b=e.target.closest("[data-q]");if(b){var q=(J.questions||[]).filter(function(x){return x.id===b.dataset.q})[0];q&&push(function(){fiqhQ(q,{label:J.title,open:function(){push(function(){fiqhBab(id,file)},J.title)}})},"مسألة")}}}else view.innerHTML='<div class="emptyline">لم يُحمَّل هذا الباب.</div>'}()})}

function ensureQLink(){return window.QLINK?Promise.resolve(window.QLINK):(QLP||(QLP=loadJS("data/quote_links.js").then(function(){return window.QLINK||{}},function(){return{}})),QLP)}

function qlinkKey(t){return String(t||"").replace(/[«»]/g,"").replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,"").replace(/[\u0671\u0622\u0623\u0625]/g,"ا").replace(/\u0649/g,"ي").replace(/\u0629/g,"ه").replace(/[^\u0621-\u064A0-9]+/g," ").replace(/\s+/g," ").trim()}

function qlinkOf(t){var M2=window.QLINK;return M2&&M2[qlinkKey(t)]||0}

function dalilLabel(kind){var k=String(kind||"").replace(/\s+/g," ").trim();return k?"آية"===k?"الدليل من القرآن":"حديث"===k?"الدليل من السنة":"الدليل — "+k:"الدليل"}

function fiqhQ(q,crumb){if(setTitle("مسألة"),setBack(!0),!tkNeed("fiqh",function(){fiqhQ(q,crumb)})){ensureQLink();var s=q.src||{},d=q.dalil||{},fq=tkField("fiqh",q.id,"q",q.q),fa=tkField("fiqh",q.id,"a",q.a),fd=tkField("fiqh",q.id,"dalil",d.text),ft=tkField("fiqh",q.id,"takhrij",d.takhrij),fw=tkField("fiqh",q.id,"wajh",d.wajh),fk=tkField("fiqh",q.id,"khilaf",q.khilaf);recPush({k:"q",sec:"fiqh",d:q.id||fq,t:fq,o:q});var qd,html='<div class="qblock"><div class="qhead">السؤال</div><div class="qbody">'+esc(fq)+"</div></div>";if(html+='<div class="qblock"><div class="qhead">الجواب</div><div class="qbody">'+linkify(fa)+"</div></div>",q.img&&(html+='<div class="qblock qfig"><div class="qhead">الهيئة</div><img class="qimg" src="'+esc(q.img)+'" alt="'+esc(fq)+'" loading="lazy" decoding="async"></div>'),fd&&(html+='<div class="qblock"><div class="qhead">'+esc(dalilLabel(d.kind))+'</div><div class="qbody qdalil">'+esc(fd)+(((qd=qlinkOf(d.text))?' <button class="hl" data-hl="'+qd+'">حديث '+ar(NUMS[qd]||qd)+"</button>":"")+"</div>")+(ft?'<div class="qlab">التخريج</div><div class="qtakh">'+esc(cite(ft))+"</div>":"")+(fw?'<div class="qlab">وجه الاستدلال</div><div class="qwajh">'+linkify(fw)+"</div>":"")+"</div>"),fk&&(html+='<div class="qblock"><div class="qhead">الخلاف</div><div class="qbody">'+esc(fk)+"</div></div>"),q.issuer||q.fatwa_ref||q.agreement){var ag=q.agreement;"string"==typeof ag&&(ag={status:ag}),ag=ag||{},html+='<div class="fatwa"><div class="qlab">الفتوى والجهة</div>'+(q.issuer?'<div class="fw-iss">'+esc(q.issuer)+"</div>":"")+(q.fatwa_ref?'<div class="fw-ref">'+esc(cite(q.fatwa_ref))+"</div>":"")+(ag.status?'<div class="fw-ag '+("مختلف فيه"===ag.status?"ag-kh":"متفق عليه"===ag.status?"ag-ok":"ag-un")+'">'+esc(ag.status)+"</div>":"")+((ag.parties||[]).length?'<ul class="fw-parties">'+ag.parties.map(function(x){return"<li>"+esc(x)+"</li>"}).join("")+"</ul>":"")+(ag.note?'<div class="fw-note">'+esc(ag.note)+"</div>":"")+""+"</div>"}s.page_note&&(html+='<div class="qnote">'+esc(s.page_note)+"</div>"),(q.tags||[]).length&&(html+='<div class="qlab qlabt">الوسوم</div><div class="tchips">'+q.tags.map(function(t){return'<button class="tchip" data-qt="'+esc(t)+'">'+esc(t)+"</button>"}).join("")+"</div>");var thm=(q.themes||[]).filter(function(t){return(q.tags||[]).indexOf(t)<0});thm.length&&(html+='<div class="qlab qlabt">موضوعات مشتركة</div><div class="tchips">'+thm.map(function(t){return'<button class="tchip themechip" data-thm="'+esc(t)+'">'+esc(t)+"</button>"}).join("")+"</div>"),view.innerHTML='<div class="secbody" style="font-size:'+secFs("fiqh")+'em">'+html+"</div>",topicBar(crumb,".qbody,.qwajh,.qtakh"),view.onclick=function(e){var hl=e.target.closest("[data-hl]");if(hl)push(function(){hadithView(+hl.dataset.hl)},"حديث");else{var tg=e.target.closest("[data-qt],[data-thm]");if(tg){var w=tg.dataset.qt||tg.dataset.thm;push(function(){fiqhSearch(w)},w)}}}}}

function tafsirSearchLoad(){return window.TAFSIRS?Promise.resolve(window.TAFSIRS):TAFSIR_TRIED?Promise.resolve(window.TAFSIRS||null):(TAFSIR_TRIED=!0,loadJS("data/tafsir_search.js").then(function(){return window.TAFSIRS||null}).catch(function(){return null}))}

function searchAllView(v){return searchStartView(v)}

function siraEvents(){return window.SEERAHEV||[]}

function siraEventById(id){for(var E=siraEvents(),i=0;i<E.length;i++)if(E[i].id===id)return E[i];return null}

function homeView(){setTitle("السنة النبوية"),setBack(!0),afterPaint(warmIndex),afterPaint(function(){setTimeout(function(){try{loadBid()}catch(e){}},2500),setTimeout(function(){try{loadTreeManifest()}catch(e){}},5e3);var fu=!1;try{fu="1"===localStorage.getItem("fiqhused")}catch(e){}fu&&setTimeout(function(){try{fiqhLoadAll()}catch(e){}},7e3)});var TR=window.TREE||null,TP=TOPICS.length?TOPICS:TR&&TR.topics||[],total=BOOKS.length?BOOKS.reduce(function(a,b){return a+b.n},0):TR&&TR.total||0,day=dailyCard(),html='<div class="search"><input id="q" type="search" placeholder="ابحث في كل الأحاديث…" autocomplete="off"></div><div id="qres"></div>',dates=dateLine();if(day){var t=day.text;if(t.length>150){var cut=t.slice(0,150);t=(cut=cut.slice(0,cut.lastIndexOf(" ")))+"…"}html+='<div class="daycard" data-day="'+day.doc+'"><div class="dayhead"><span class="daylab">حديث اليوم</span></div><div class="daytxt">'+esc(t)+'</div><div class="daygo">اقرأ الحديث ‹</div></div>'}else dates&&(html+='<div class="dateline">'+dates+"</div>");html+=recentBox("sunna"),html+='<div class="rows nlink"><button class="row" data-nasih="1"><span class="nlt">أحاديث لا تصح</span><span class="nls">أقوال تجري على الألسنة على أنها من كلامه ﷺ، وحكم أهل العلم عليها بلفظهم</span><span class="nlx" id="nasihN"></span></button></div>',html+='<div class="countline">'+nHadith(total)+" · "+nTopic(TP.length)+" · بدون إنترنت</div>",html+='<h2 class="sect">الموضوعات</h2><div class="tiles">',TP.forEach(function(tp,i){tp.n&&(html+='<button class="tile" data-topic="'+i+'"><span class="tn">'+esc(tp.name)+'</span><span class="tc">'+ar(tp.n)+"</span></button>")}),html+="</div>",view.innerHTML=html;var q=document.getElementById("q"),QTOK=0,box=document.getElementById("qres"),runQ=function(){var v=q.value.trim();if(box){if(!v)return QTOK++,void(box.innerHTML="");if(!VOCAB)return box.innerHTML='<div class="hint">جارٍ التحضير…</div>',void ensureIndexFor(v).then(runQ,function(){box.innerHTML=idxRetryLine()});var r=searchQuery(v);if(r.hits&&r.hits.length){var tok=++QTOK,top=r.hits.slice(0,20),cnt={},ids=[];top.forEach(function(d){cnt[d]=r.counts?r.counts[d]:1;var bid=BOOKS[bookIndex(d)].id;ids.indexOf(bid)<0&&ids.push(bid)}),Promise.all(ids.map(loadBook)).then(function(){if(tok===QTOK){var ranked=top.map(function(d){for(var nt=norm(textOf(d)||""),ph=0,i=0;i<r.phrases.length;i++)nt.indexOf(r.phrases[i])>=0&&ph++;return{d:d,ph:ph,c:cnt[d]||0,len:nt.length}});ranked.sort(function(a,b){return b.ph-a.ph||b.c-a.c||a.len-b.len||a.d-b.d});var html2='<h2 class="sect">'+(r.hits.length>ranked.length?"أول "+ar(ranked.length)+" من "+nHadith(r.hits.length):nHadith(r.hits.length))+'</h2><div class="rows">';ranked.forEach(function(o){var d=o.d,bk=BOOKS[bookIndex(d)];html2+='<button class="row qhit" data-doc="'+d+'"><span class="snip">'+snippet(shownText(d),r.terms)+'</span><span class="lvs">'+esc(bk.title)+" · "+esc(bk.sections[SEC[d]]||"")+(NUMS[d]?" · حديث "+ar(NUMS[d]):"")+"</span></button>"}),box.innerHTML=html2+"</div>"}},function(){tok===QTOK&&(box.innerHTML='<div class="hint">تعذّر تحميل النصوص.</div>')})}else box.innerHTML='<div class="hint">لا أحاديث بهذه الكلمات.</div>'}};q&&srchBind(q,document.getElementById("qres"),function(v,qn,cb){runQ(),cb(document.getElementById("qres").innerHTML)}),view.onclick=function(e){var dc=e.target.closest("[data-day]");if(dc)return push(function(){hadithView(+dc.dataset.day)},"حديث اليوم");var dd=e.target.closest("[data-doc]");if(dd)return push(function(){hadithView(+dd.dataset.doc)},"حديث");if(e.target.closest("[data-nasih]"))return push(nasihHome,"أحاديث لا تصح");if(e.target.closest('[data-recent="sunna"]'))return openRecent("sunna");var t2=e.target.closest("[data-topic]");return t2?push(function(){topicView(+t2.dataset.topic)},(TP[+t2.dataset.topic]||{}).name||"",null,!0):void 0},nasihLoad().then(function(){var el=document.getElementById("nasihN");el&&window.NASIH&&(el.textContent=ar(window.NASIH.rows.length))})}

function tConcepts(q){for(var ws=norm(q).split(" "),out=[],i=0;i<ws.length;i++){var w=ws[i];if(!(!w||w.length<3||TSTOP[w])){var st=tStem(w);out.push(TSYN[st]?TSYN[st]:[[st]])}}return out}

function buildTopicIdx(){if(TIDX)return TIDX;var d,k,bi,b,si,byBab={},bySec={};for(d=0;d<N;d++)bi=bookIndex(d),BID&&65535!==(b=BID[d])&&(byBab[k=bi+":"+b]||(byBab[k]=[])).push(d),65535!==(si=SEC[d])&&(bySec[k=bi+":"+si]||(bySec[k]=[])).push(d);function mk(map,titleOf,df){var kk,t,ws,st,i,s,arr=[];for(kk in map)if(t=titleOf(kk)){st={},ws=norm(t).split(" ");var seq=[];for(i=0;i<ws.length;i++)if(ws[i].length>1){var sw=tStem(ws[i]);st[sw]=1,seq.push(sw)}for(s in st)df[s]=(df[s]||0)+1;arr.push({k:kk,t:t,st:st,sq:" "+seq.join(" ")+" ",docs:map[kk]})}return arr}var dfb={},dfs={},babs=mk(byBab,function(k){var p=k.split(":"),e=(BABS&&BABS[BOOKS[+p[0]].id]||[])[+p[1]];return e?e[1]:""},dfb),secs=mk(bySec,function(k){var p=k.split(":");return(BOOKS[+p[0]].sections||[])[+p[1]]||""},dfs);return TIDX={babs:babs,secs:secs,dfb:dfb,dfs:dfs,nb:babs.length,ns:secs.length}}

function tIdf(df,n,w){return Math.log(n/(df[w]||1))}

function optScore(opt,it,idf){var i,ws,sc=0;if("string"==typeof opt){if(!it.sq||it.sq.indexOf(" "+opt+" ")<0)return-1;for(ws=opt.split(" "),i=0;i<ws.length;i++)sc+=idf(ws[i]);return sc}for(i=0;i<opt.length;i++){if(!it.st[opt[i]])return-1;sc+=idf(opt[i])}return sc}

function conScore(cp,it,idf){for(var sc,best=-1,i=0;i<cp.length;i++)(sc=optScore(cp[i],it,idf))>best&&(best=sc);return best}

function tRun(cps,arr,df,n){if(!cps.length)return{hits:[],full:0};var i,j,idf=function(w){return tIdf(df,n,w)},cmax=[],gate=0;for(i=0;i<cps.length;i++){var top=0;for(j=0;j<cps[i].length;j++){var z,o=cps[i][j],sc0=0;if("string"==typeof o){var ws2=o.split(" ");for(z=0;z<ws2.length;z++)sc0+=idf(ws2[z])}else for(z=0;z<o.length;z++)sc0+=idf(o[z]);sc0>top&&(top=sc0)}cmax.push(top)}var full=0;for(i=0;i<cps.length;i++)full+=cmax[i];for(i=1;i<cps.length;i++)cmax[i]>cmax[gate]&&(gate=i);var hits=[];for(i=0;i<arr.length;i++){var it=arr[i],sc=0,all=!0;for(j=0;j<cps.length;j++){var s1=conScore(cps[j],it,idf);if(s1<0){if(all=!1,j===gate){sc=-1;break}}else sc+=s1}if(!(sc<0))conScore(cps[gate],it,idf)<0||hits.push({it:it,sc:sc,all:all})}return hits.sort(function(a,b){return b.sc-a.sc||b.it.docs.length-a.it.docs.length}),{hits:hits,full:full}}

function topicSearch(q){var idx=buildTopicIdx(),cps=tConcepts(q),out={chips:[],singles:0,partial:0,wider:[],docs:[],widerDocs:[],nb:0,ns:0};if(!cps.length)return out;var i,j,rb=tRun(cps,idx.babs,idx.dfb,idx.nb),seen={};for(out.nb=rb.hits.length,i=0;i<rb.hits.length;i++){var h=rb.hits[i],n=h.it.docs.length;if(h.all&&n>=2){var own=!0,need={};for(j=0;j<cps.length;j++)if(!h.it.st[cps[j][0][0]]){own=!1;var lit=cps[j][0][0];if(TCONCEPT[lit])for(var conf=TSCONF[lit]||[lit],y3=0;y3<conf.length;y3++)need[conf[y3]]=1}for(out.chips.push({title:h.it.t,book:BOOKS[+h.it.k.split(":")[0]].title,docs:h.it.docs.slice(),own:own,need:need,dropped:0}),j=0;j<n;j++)seen[h.it.docs[j]]=1}else h.all?out.singles++:n>=2&&out.partial++}for(i=0;i<out.chips.length;i++)for(j=0;j<out.chips[i].docs.length;j++)out.docs.push(out.chips[i].docs[j]);var rs=tRun(cps,idx.secs,idx.dfs,idx.ns),wseen={},wdocs=[];for(out.ns=rs.hits.length,i=0;i<rs.hits.length;i++){var sc=rs.hits[i],docs=sc.it.docs;for(out.wider.push({title:sc.it.t,book:BOOKS[+sc.it.k.split(":")[0]].title,count:docs.length}),j=0;j<docs.length;j++)seen[docs[j]]||wseen[docs[j]]||(wseen[docs[j]]=1,wdocs.push(docs[j]))}return wdocs.sort(function(a,b){return a-b}),out.widerDocs=wdocs,out}

function hasNeed(n){for(var k in n)return!0;return!1}

function tStemsOf(d){if(TMEMO[d])return TMEMO[d];for(var ws=norm(matnOf(d)||textOf(d)||"").split(" "),st={},i=0;i<ws.length;i++)ws[i].length>1&&(st[tStem(ws[i])]=1);return TMEMO[d]=st,st}

function gradeOrder(d){var g=gradeOf(d);return g?/صحيح/.test(g[0])?0:/حسن/.test(g[0])?1:/ضعيف/.test(g[0])?2:3:3}

function interleave(docs){for(var out=[],lastBook=-1,run=0,pool=docs.slice();pool.length;){for(var pick=-1,i=0;i<pool.length;i++){if(!(bookIndex(pool[i])===lastBook&&run>=2)){pick=i;break}}pick<0&&(pick=0);var d=pool.splice(pick,1)[0],b2=bookIndex(d);b2===lastBook?run++:(lastBook=b2,run=1),out.push(d)}return out}

function dedupKey(d){var t=matnOf(d);return null==t&&(t=textOf(d)||""),norm(t)}

function gradeRank(d){var g=gradeOf(d);return g?/صحيح/.test(g[0])?0:1:2}

function bookRank(d){var id=BOOKS[bookIndex(d)].id;return"bukhari"===id?0:"muslim"===id?1:2}

function betterDoc(a,b){var ga=gradeRank(a),gb=gradeRank(b);if(ga!==gb)return ga<gb;var ba=bookRank(a),bb=bookRank(b);return ba!==bb?ba<bb:a<b}

function dedupDocs(docs){var i,d,k,at={},reps=[],order=[];for(i=0;i<docs.length;i++)if(k=dedupKey(d=docs[i]))if(void 0===at[k])at[k]=order.length,order.push({key:k,best:d,n:1});else{var slot=order[at[k]];slot.n++,betterDoc(d,slot.best)&&(slot.best=d)}else order.push({single:d});for(i=0;i<order.length;i++)reps.push(void 0!==order[i].single?order[i].single:order[i].best);return reps}

function bal(p){return(p.match(/\x28/g)||[]).length-(p.match(/\x29/g)||[]).length}

function shortSharh(t){var i,parts=t.split(/(?<=[.\u061B\u061F!])\s+/),first=-1,last=-1,gloss=0,n=0;for(i=0;i<parts.length;i++){var p1=parts[i];if(p1){var p2=p1.replace(/^[\s.\u00B7\u061B]+/,"");MEANRE.test(p2)&&(LEXRE.test(p2.slice(0,45))||READRE.test(p2)||(first<0&&(first=i),last=i))}}if(first<0)return"";for(var f0=first,guard=0;first>0&&guard<3;){var f=parts[first].trim();if(!(bal(f)<0||PRONRE.test(f))&&STARTRE.test(f))break;first--,guard++}if(guard>=3){var g2=parts[first].trim();(bal(g2)<0||PRONRE.test(g2)||!STARTRE.test(g2))&&(first=f0)}for(guard=0;last>first+1&&guard++<6;){var l=parts[last];if(!(bal(l)>0||/[:\u060C]\s*$/.test(l)||/(^|\s)(أي|يعني|المراد|ومعنى|معنى)\s*:?\s*$/.test(l)))break;last--}var run=parts.slice(first,last+1);for(i=0;i<run.length;i++)n++,(LEXRE.test(run[i].slice(0,45))||READRE.test(run[i])||GLOSSRE.test(run[i]))&&gloss++;if(n&&gloss/n>=.34)return"";var out=run.join(" ").trim(),w=out.split(" ").length;if(1===run.length){if(w<8)return""}else if(w<12)return"";return w>.85*t.split(" ").length?"":out}

function docRow(d,terms){var bk=BOOKS[bookIndex(d)],g=gradeOf(d);return'<div class="row" data-doc="'+d+'"><div class="ref"><span>'+esc(bk.title)+"</span><span>·</span><span>"+esc(bk.sections[SEC[d]]||"")+"</span>"+(g?'<span class="grade">'+esc(g[0])+"</span>":"")+'</div><div class="snip">'+snippet(shownText(d),terms)+"</div></div>"}

function renderRows(docs,box,terms){if(box&&docs.length){var i,need={},ids=[];for(i=0;i<docs.length;i++){var bid=BOOKS[bookIndex(docs[i])].id;need[bid]||(need[bid]=1,ids.push(bid))}Promise.all(ids.map(loadBook)).then(function(){var html="";for(i=0;i<docs.length;i++)html+=docRow(docs[i],terms||[]);box.innerHTML=html}).catch(function(){box.innerHTML='<div class="hint">تعذّر تحميل البيانات.</div>'})}}

function doTopicSearch(q){var box=document.getElementById("res");box&&loadBabs().then(function(){var i,j,r=topicSearch(q),terms=norm(q).split(" ").filter(function(w){return w.length>2}),need={},ids=[];for(i=0;i<r.chips.length;i++)for(j=0;j<r.chips[i].docs.length;j++){var bid=BOOKS[bookIndex(r.chips[i].docs[j])].id;need[bid]||(need[bid]=1,ids.push(bid))}return Promise.all(ids.map(loadBook)).then(function(){var seen={},docs=[],chips=[],singles=r.singles;for(i=0;i<r.chips.length;i++){var c=r.chips[i],keep=[];if(!c.own&&hasNeed(c.need)){for(j=0;j<c.docs.length;j++){var w,st=tStemsOf(c.docs[j]),ok=!1;for(w in c.need)if(st[w]){ok=!0;break}ok?keep.push(c.docs[j]):c.dropped++}c.docs=keep}for(c.docs.length>=2?chips.push(c):1===c.docs.length&&singles++,j=0;j<c.docs.length;j++)seen[c.docs[j]]||(seen[c.docs[j]]=1,docs.push(c.docs[j]))}for(i=0;i<chips.length;i++)chips[i].docs=dedupDocs(chips[i].docs);if(chips=chips.filter(function(c){return c.docs.length>=2}),docs=dedupDocs(docs),r.chips=chips,r.docs=docs,r.singles=singles,r.docs.length){var base=r.docs.slice();base.sort(function(a,b){return gradeOrder(a)-gradeOrder(b)});var tDocs=interleave(base.length>60?base.slice(0,60):base),html='<div class="hint">'+ar(r.docs.length)+' حديثًا في الموضوع</div><div id="tlist"></div>';r.chips.length&&(html+='<h2 class="sect">ضيّق على باب</h2><div class="tiles">',r.chips.forEach(function(c,i2){html+='<button class="tile" data-chip="'+i2+'"><span class="tn">'+esc(c.title)+'</span><span class="tbook">'+esc(c.book)+'</span><span class="tc">'+ar(c.docs.length)+"</span></button>"}),html+="</div>"),box.innerHTML=html,renderRows(tDocs,document.getElementById("tlist"),terms),box.onclick=function(e){var c2=e.target.closest("[data-chip]");if(c2){var ch=r.chips[+c2.dataset.chip];return box.innerHTML='<div class="hint">'+esc(ch.title)+" · "+esc(ch.book)+" · "+nHadith(ch.docs.length)+'</div><div id="tlist"></div>',void renderRows(ch.docs,document.getElementById("tlist"),terms)}var el=e.target.closest("[data-doc]");el&&push(function(){hadithView(+el.dataset.doc)},"حديث")}}else box.innerHTML='<div class="hint">لا موضوع بهذا الاسم. جرّب بحث الكلمة.</div>'})})}

function searchStartView(q0){setTitle("البحث"),setBack(!0),view.innerHTML='<div class="search"><input id="q" type="search" value="'+esc(q0||"")+'" placeholder="ابحث في كل الأحاديث…" autocomplete="off"></div><div class="searchrow"><button class="mode" id="qgo">ابحث</button></div><div class="hint" id="qhint">'+(VOCAB?"اكتب كلمة ثم اضغط «ابحث».":"جارٍ التحضير… يمكنك أن تكتب الآن.")+"</div>";var input=document.getElementById("q");input.focus();var hint=document.getElementById("qhint"),go=function(){var v=input.value.trim();v?VOCAB?push(function(){resultsView(v)},"البحث"):(hint.textContent="جارٍ التحضير…",ensureIndexFor(v).then(function(){push(function(){resultsView(v)},"البحث")},function(){hint.textContent="تعذّر تحضير فهرس البحث."})):input.focus()};input.onkeydown=function(e){"Enter"===e.key&&(e.preventDefault(),go())};var btn=document.getElementById("qgo");btn&&(btn.onclick=go),VOCAB||ensureIndexFor("").then(function(){hint&&(hint.textContent="اكتب كلمة ثم اضغط «ابحث».")},function(){})}

function resultsView(q){if(setTitle("نتائج البحث"),setBack(!0),!META_APPLIED)return view.innerHTML='<div class="loadrow"><span class="spinner"></span><span>جارٍ التحميل…</span></div>',void ensureMeta().then(function(){resultsView(q)});if(!VOCAB)return view.innerHTML='<div class="hint">…</div>',void ensureIndexFor(q).then(function(){resultsView(q)},function(){view.innerHTML='<div class="emptyline">'+idxRetryLine()+"</div>"});view.innerHTML='<div class="search"><input id="q" type="search" value="'+esc(q)+'" autocomplete="off"></div><div id="res"><div class="hint">…</div></div>';var timer,input=document.getElementById("q");function run(v){"topic"===SEARCHMODE?doTopicSearch(v):doSearch(v)}input.addEventListener("input",function(){clearTimeout(timer),timer=setTimeout(function(){run(input.value)},160)}),run(q),input.focus()}

function doSearch(q){var box=document.getElementById("res");if(box){if(!META_APPLIED)return box.innerHTML='<div class="loadrow"><span class="spinner"></span><span>جارٍ البحث…</span></div>',void ensureMeta().then(function(){doSearch(q)});var r=searchQuery(q);if(null!==r.hits)if(r.hits.length){for(var top=r.hits.length>400?r.hits.slice(0,400):r.hits,cnt={},i=0;i<top.length;i++)cnt[top[i]]=r.counts?r.counts[top[i]]:1;var need={},ids=[];for(i=0;i<top.length;i++){var b=BOOKS[bookIndex(top[i])].id;need[b]||(need[b]=1,ids.push(b))}Promise.all(ids.map(loadBook)).then(function(){var ranked=top.map(function(d){for(var nt=norm(textOf(d)||""),ph=0,i=0;i<r.phrases.length;i++)nt.indexOf(r.phrases[i])>=0&&ph++;return{d:d,ph:ph,c:cnt[d]||0,len:nt.length}});ranked.sort(function(a,b){return b.ph-a.ph||b.c-a.c||a.len-b.len||a.d-b.d});var dd=dedupDocs(ranked.map(function(o){return o.d})),rankOf={};ranked.forEach(function(o,i){rankOf[o.d]=i}),dd.sort(function(a,b){return rankOf[a]-rankOf[b]});var shown=Math.min(dd.length,60),html='<div class="hint">'+(r.hits.length>shown?"أول "+ar(shown)+" من "+nHadith(r.hits.length):nHadith(r.hits.length))+"</div>";dd.slice(0,60).forEach(function(d){var bk=BOOKS[bookIndex(d)],g=gradeOf(d);html+='<div class="row" data-doc="'+d+'"><div class="ref"><span>'+esc(bk.title)+"</span><span>·</span><span>"+esc(bk.sections[SEC[d]]||"")+"</span>"+(NUMS[d]?"<span>·</span><span>حديث "+ar(NUMS[d])+"</span>":"")+(g?'<span class="grade">'+esc(g[0])+"</span>":"")+'</div><div class="snip">'+snippet(shownText(d),r.terms)+"</div></div>"}),box.innerHTML=html,box.onclick=function(e){var el=e.target.closest("[data-doc]");el&&push(function(){hadithView(+el.dataset.doc)},"حديث")}}).catch(function(){box.innerHTML='<div class="hint">تعذّر تحميل البيانات.</div>'})}else box.innerHTML='<div class="hint">لا نتائج.</div>';else box.innerHTML=""}}

function topicView(ti){var TR=window.TREE||null,t=TOPICS[ti]||TR&&TR.topics&&TR.topics[ti]||{name:"",n:0};setTitle(t.name),setBack(!0);var html=crumbBar()+screenHead(t.name,nHadith(t.n)),any=0,rowsSrc=null;TPC&&BOOKS.length?(rowsSrc=[],BOOKS.forEach(function(b){for(var total=0,d=b.start;d<b.start+b.n;d++)TPC[d]===ti&&total++;total&&rowsSrc.push({id:b.id,title:b.title,n:total})})):TR&&TR.topicBooks&&(rowsSrc=TR.topicBooks[ti]||[]),(rowsSrc||[]).forEach(function(b){if(any++,NOBAB[b.id]||BABS[b.id]&&!BABS[b.id].length)html+='<div class="rows">'+row('data-tflat="'+b.id+'" data-ti="'+ti+'"',esc(b.title),"",nHadith(b.n),"lvbook","button")+"</div>";else{var open=treeIsOpen("sunna:"+ti+":"+b.id);html+='<div class="rows">'+row('data-tbook="'+b.id+'"',esc(b.title),"",nHadith(b.n),"lvbook","button")+"</div>",html+='<div class="rows" data-tbox="'+b.id+'"'+(open?"":" hidden")+"></div>"}}),any||(html+='<div class="rows"><div class="hint">لا كتب في هذا الموضوع.</div></div>'),view.innerHTML=html,bindCrumbs(),view.onclick=function(e){var bk=e.target.closest("[data-tbook]");if(bk){var key2="sunna:"+ti+":"+bk.dataset.tbook,box=view.querySelector('[data-tbox="'+bk.dataset.tbook+'"]'),now=box?box.hasAttribute("hidden"):!treeIsOpen(key2);box&&(now?box.removeAttribute("hidden"):box.setAttribute("hidden",""));var chev=bk.querySelector(".chev");return chev&&chev.classList.toggle("up",now),treeSetOpen(key2,now),void(now&&box&&!box.children.length&&fillTopicBook(ti,bk.dataset.tbook,box))}var fl=e.target.closest("[data-tflat]");if(fl){var fb=bookById(fl.dataset.tflat),fti=+fl.dataset.ti,fdocs=[];if(fb)for(var fd=fb.start;fd<fb.start+fb.n;fd++)TPC&&TPC[fd]===fti&&fdocs.push(fd);var fname=TOPICS[fti]&&TOPICS[fti].name||"";return push(function(){renderList(fdocs,ar(fdocs.length)+" حديث",fb,0,fname)},fname.slice(0,28))}var el=e.target.closest("[data-tbab]");if(el){var q=el.dataset.tbab.split("|");push(function(){babView(q[0],+q[2],+q[1])},"باب")}},warmBookData((rowsSrc||[]).map(function(b){return b.id})),fillTopicChapters(ti)}

function topicChapters(ti,bookId){var bb=BABS[bookId];if(!bb)return null;var pre=BABT[bookId]&&BABT[bookId][ti];if(pre){var sx=BABSX[bookId]||{},keys=Object.keys(pre).map(Number).sort(function(a,b){return a-b}),out="";return keys.forEach(function(x){bb[x]&&(out+=row('data-tbab="'+bookId+"|"+x+"|"+(sx[x]||0)+'"',esc(bb[x][1]),"",ar(pre[x]),"lvbab","button"))}),out||null}var b=bookById(bookId);if(!b)return null;for(var per={},order=[],d=b.start;d<b.start+b.n;d++)if(TPC[d]===ti){var x=BID[d];65535!==x&&bb[x]&&(per[x]||(per[x]={n:0,si:SEC[d]},order.push(x)),per[x].n++)}if(!order.length)return null;var html="";return order.forEach(function(x){html+=row('data-tbab="'+bookId+"|"+x+"|"+per[x].si+'"',esc(bb[x][1]),"",ar(per[x].n),"lvbab","button")}),html}

function topicFlatRow(ti,bookId){var b=bookById(bookId);if(!b||!TPC)return null;for(var n=0,d=b.start;d<b.start+b.n;d++)TPC[d]===ti&&n++;return n?row('data-tflat="'+bookId+'" data-ti="'+ti+'"',"أحاديث الموضوع","",nHadith(n),"lvbab"):null}

function fillTopicBook(ti,bookId,box){var html=topicChapters(ti,bookId);html?box.innerHTML=html:(box.innerHTML=miniLine("بيفتح الأبواب…"),loadBabs(bookId).then(function(){var paint=function(){var h2=topicChapters(ti,bookId);if(!h2&&topicFlatRow(ti,bookId)){var host=box.previousElementSibling,rowEl=host&&host.querySelector("[data-tbook]");return rowEl&&(rowEl.dataset.tflat=bookId,rowEl.dataset.ti=ti,delete rowEl.dataset.tbook),void(box.parentNode&&box.parentNode.removeChild(box))}box.innerHTML=h2||miniLine("تعذّر تحميل الأبواب. اضغط هنا وجرّب تاني",function(){fillTopicBook(ti,bookId,box)})};TPC?paint():ensureMeta().then(paint,paint)}))}

function fillTopicChapters(ti){if(view.querySelector("[data-tbox]")){Array.prototype.forEach.call(view.querySelectorAll("[data-tbox]"),function(box){box.children.length||box.hasAttribute("hidden")||fillTopicBook(ti,box.dataset.tbox,box)})}}

function bookView(id){var b=bookOf(id);if(b){setTitle(b.title),setBack(!0);for(var head=crumbBar()+screenHead(b.title,esc(b.author)+" · "+nHadith(b.n)),per={},order=[],d=b.start;d<b.start+b.n;d++){var si0=SEC[d];per[si0]||(per[si0]=0,order.push(si0)),per[si0]++}var html=head;order.forEach(function(si){html+='<h2 class="sect">'+esc(b.sections[si]||b.title)+'</h2><div class="rows">'+row('data-sec="'+si+'"',esc(b.sections[si]||b.title),"",ar(per[si]),"lvchap")+"</div>"}),view.innerHTML=html,bindCrumbs(),view.onclick=function(e){var el=e.target.closest("[data-bab]");if(el){var x=+el.dataset.bab,si2=+el.dataset.si;push(function(){babView(id,si2,x)},"باب")}else{var s2=e.target.closest("[data-sec]");s2&&push(function(){sectionView(id,+s2.dataset.sec)},"باب")}},bookChapters(id)}}

function bookChapters(id){var b=bookOf(id);b&&loadBabs(id).then(function(){if(view&&document.body.contains(view)){var bb=BID?BABS[id]:null;if(bb&&bb.length){for(var per={},order=[],d=b.start;d<b.start+b.n;d++){var x=BID[d];65535!==x&&bb[x]&&(per[x]||(per[x]={n:0,si:SEC[d]},order.push(x)),per[x].n++)}if(order.length){var html=crumbBar()+screenHead(b.title,esc(b.author)+" · "+nHadith(b.n)),cur=null;order.forEach(function(x){var si=per[x].si;si!==cur&&(cur=si,html+='<h2 class="sect">'+esc(b.sections[si]||b.title)+"</h2>"),html+='<div class="rows">'+row('data-bab="'+x+'" data-si="'+si+'"',esc(bb[x][1]),"",ar(per[x].n),"lvbab")+"</div>"}),view.innerHTML=html,bindCrumbs(),view.onclick=function(e){var el=e.target.closest("[data-bab]");if(el){var x=+el.dataset.bab;push(function(){babView(id,+el.dataset.si,x)},bb[x][1])}}}}}})}

function bookOf(id){for(var i=0;i<BOOKS.length;i++)if(BOOKS[i].id===id)return BOOKS[i];return null}

function sectionView(id,si){var b=bookOf(id);setTitle(b.sections[si]||b.title),setBack(!0);for(var docs=[],d=b.start;d<b.start+b.n;d++)SEC[d]===si&&docs.push(d);loadBabs(id).then(function(){var bb=BID?BABS[id]:null;if(bb&&bb.length){var per={},order=[],loose=[];docs.forEach(function(d){var x=BID[d];65535!==x&&bb[x]?(per[x]||(per[x]=0,order.push(x)),per[x]++):loose.push(d)});var html=crumbBar()+screenHead(b.sections[si]||b.title,nHadith(docs.length)+" · "+nBab(order.length))+'<div class="rows">';order.forEach(function(x){html+=row('data-bab="'+x+'"',esc(bb[x][1]),"",ar(per[x]),"lvbab")}),html+="</div>",loose.length&&(html+='<h2 class="sect">أبواب بلا عنوان في المصدر</h2><div class="rows">'+row('data-loose="1"',"أحاديث هذه الأبواب","",ar(loose.length),"lvchap")+"</div>"),view.innerHTML=html,bindCrumbs(),view.onclick=function(e){var el=e.target.closest("[data-bab]");if(el){var x=+el.dataset.bab,lab=bb[x][1];return push(function(){babView(id,si,x)},lab.length>28?lab.slice(0,28)+"…":lab)}if(e.target.closest("[data-loose]"))return push(function(){renderList(loose,ar(loose.length)+" حديث",b,si)},"أبواب بلا عنوان")}}else renderList(docs,nHadith(docs.length),b,si)})}

function babView(id,si,bai){var b=bookOf(id),bb=BID?BABS[id]:null;if(b&&bb&&bb[bai]){var title=bb[bai][1];setTitle(title),setBack(!0);for(var docs=[],d=b.start;d<b.start+b.n;d++)BID[d]===bai&&docs.push(d);renderList(docs,ar(docs.length)+" حديث",b,si,title)}else loadBabs(id).then(function(){BID&&BABS[id]&&BABS[id][bai]&&babView(id,si,bai)})}

function openingOf(text,max){var t=(text||"").replace(/\s+/g," ").trim();if(t.length<=max)return{t:t,cut:!1};var slice=t.slice(0,max),sp=slice.lastIndexOf(" ");return sp>.55*max&&(slice=slice.slice(0,sp)),{t:slice,cut:!0}}

function renderList(docs,label,bk,si,babTitle){var shown=0,first=!0,head="";function add(slice){if(slice.length){var html=function(slice){var html="";return slice.forEach(function(d){var g=gradeOf(d),op=openingOf(shownText(d),110);html+='<button type="button" class="row hrow hrowbtn" data-doc="'+d+'"><div class="href"><span>حديث '+ar(NUMS[d]||HNO[d])+"</span>"+(g?'<span class="grade">'+esc(g[0])+"</span>":"")+'</div><div class="hopen">«'+esc(op.t)+(op.cut?"…":"")+"»</div></button>"}),html}(slice),w=document.getElementById("listWait");w&&w.remove();var old2=document.getElementById("moreBtn");old2&&old2.remove(),first?(view.innerHTML=head+html,bindCrumbs(),first=!1):view.insertAdjacentHTML("beforeend",html),(shown+=slice.length)<docs.length&&(view.insertAdjacentHTML("beforeend",'<button class="more" id="moreBtn">المزيد ('+ar(docs.length-shown)+")</button>"),document.getElementById("moreBtn").onclick=paint)}}function paint(){var slice=docs.slice(shown,shown+20);if(slice.length){var segs={},jobs=[];slice.forEach(function(d){var bb=bookById(BOOKS[bookIndex(d)].id),sg=Math.floor((d-bb.start)/SEGN),k=bb.id+":"+sg;segs[k]||(segs[k]=1,jobs.push(segLoad(bb.id,sg)))}),Promise.all(jobs).then(function(){add(slice)},function(){add(slice)})}}head=crumbBar(),bk?head+=screenHead(babTitle||bk.sections[si]||bk.title,label+" · "+esc(bk.title)+" · يظهر مطلع كل حديث"):head=crumbBar()+screenHead("المحفوظات",label),view.innerHTML=head+'<div class="emptyline" id="listWait">…</div>',bindCrumbs(),paint(),view.onclick=function(e){var el=e.target.closest("[data-doc]");el&&push(function(){hadithView(+el.dataset.doc)},"حديث")}}

var SAVEDINFO={};try{SAVEDINFO=JSON.parse(localStorage.getItem("saved_info")||"{}")||{}}catch(e){SAVEDINFO={}}function savedInfoWrite(){try{localStorage.setItem("saved_info",JSON.stringify(SAVEDINFO))}catch(e){}}function savedHas(d){for(var i=0;i<SAVED.length;i++)if(+SAVED[i]===+d)return!0;return!1}function savedNum(n){return String(n==null?"":n).replace(/a$/,"أ").replace(/b$/,"ب").replace(/c$/,"ج")}function toggleSave(d,info){var k=+d,i;for(i=0;i<SAVED.length;i++){if(+SAVED[i]===k){SAVED.splice(i,1);delete SAVEDINFO[k];delete SAVEDINFO[d];try{localStorage.setItem("saved",JSON.stringify(SAVED))}catch(e){}savedInfoWrite();return!1}}SAVED.push(k);if(info)SAVEDINFO[k]=info;try{localStorage.setItem("saved",JSON.stringify(SAVED))}catch(e){}savedInfoWrite();return!0}

function stripPre(n){for(var pre=["وال","بال","كال","فال","ول","فل","ال","و","ف","ب","ك","ل"],i=0;i<pre.length;i++)if(0===n.lastIndexOf(pre[i],0)&&n.length-pre[i].length>=3)return n.slice(pre[i].length);return n}

function decorateText(txt,words){if(!words||!words.length)return esc(txt);var map={};words.forEach(function(w,i){var k=norm(w[0]);map[k]=i});for(var parts=txt.split(/(\s+)/),out=[],i=0;i<parts.length;i++){var tok=parts[i];if(tok&&!/^\s+$/.test(tok)){var n=norm(tok),hit=map[n];void 0===hit&&(hit=map[stripPre(n)]);var nameNext=glossNameNext(parts,i);if(void 0===hit){var gk=nzw(tok);gk&&GLOSS[gk]&&nameNext?(GLOSS_GUARD_SUPPRESSED++,out.push(esc(tok))):gk&&GLOSS[gk]?(GWORDS.push(gk),out.push('<span class="gw" data-gw="'+gk+'">'+esc(tok)+"</span>")):out.push(esc(tok))}else out.push('<span class="w" data-g="'+hit+'">'+esc(tok)+"</span>")}else out.push(tok)}return out.join("")}

function splitTakhrij(txt){var m=TAKHRE.exec(txt);if(!m)return null;var i=txt.indexOf("}",m.index);if(i<0||i>txt.length-12)return null;var takh=txt.slice(i+1).trim();return(takh=takh.replace(/(^|\s)(\d{1,2}(\s+|\s*-\s*)){0,3}\d{1,2}\s*-\s+/g," ").replace(/\s{2,}/g," ").trim())?{matn:txt.slice(0,i+1).trim(),takh:takh}:null}

function faidaOf(t){var i,ps=t.split(/(?<=[.:\u061B\u061F!])\s+/),out="",n=0;for(i=0;i<ps.length;i++)if(out||FAIDRE.test(ps[i])){var add=(out?" ":"")+ps[i];if(out&&n+add.length>400)break;if(n+=add.length,(out+=add)&&/[.\u061F!]\s*$/.test(out)&&out.length>120)break}return out.trim()}

function truncPassage(t,cap){cap=cap||45;for(var parts=t.split(/(?<=\s)(?=و)/),out="",n=0,i=0;i<parts.length;i++){var w=parts[i].split(/\s+/).length;if(out&&n+w>cap)return{s:out,more:!0};out+=(out?" ":"")+parts[i],n+=w}return{s:out,more:!1}}

function simShard(d){var n=Math.floor(d/SIMCH);return window.SIMS||(window.SIMS={}),window.SIMS[n]?Promise.resolve(window.SIMS[n]):SIMP[n]?SIMP[n]:SIMP[n]=loadJS("data/sim/"+n+".js").then(function(){return window.SIMS[n]||{}}).catch(function(){return SIMP[n]=null,{}})}

function simView(d){setTitle("أحاديث متشابهة"),setBack(!0);view.innerHTML='<div class="rows"><div class="row">…</div></div>';try{localStorage.setItem("simused","1")}catch(e){}simShard(d).then(function(){var S=(window.SIMS&&window.SIMS[Math.floor(d/SIMCH)]||{})[d]||(window.SIM||{})[d]||[];if(S.length){var html='<div class="rows">';S.forEach(function(pr){var id=pr[0],why=pr[1],bk=BOOKS[bookIndex(id)];bk&&(html+=row('data-sim="'+id+'"',esc(bk.title+" · حديث "+ar(NUMS[id]||HNO[id]||id)),"يشترك في: "+esc(why),null,"lvbook"))}),html+="</div>",view.innerHTML=html,view.onclick=function(e){var b=e.target.closest("[data-sim]");if(b){var id=+b.dataset.sim;push(function(){hadithView(id)},"حديث")}}}else view.innerHTML='<div class="emptyline">لا أحاديث مشابهة لهذا الحديث.</div>'})}

function gradeFamily(t){var s=String(t||"");return/موضوع/.test(s)?"mawdu":/لم تتم|لم يدرس|لم يُدرس/.test(s)?"other":/ضعيف|ضعف/.test(s)?"daif":/حسن/.test(s)?"hasan":/صحيح/.test(s)?"sahih":"other"}

function gradeInfo(d){var g=null;try{g=gradeOf(d)}catch(e){g=null}if(!g)return null;var raw=String(g[0]||"").replace(/\s+/g," ").trim();if(!raw)return null;var term=raw,note="",mm=raw.match(/^(.*?)[.،]\s*(رواه\s.+)$/);mm&&(term=mm[1].trim(),note=mm[2].trim());var bare=term.replace(/[\u064B-\u0652\u0670\u0640]/g,"").replace(/\s+/g," ").trim();if(!/^(صحيح|حسن|ضعيف|موضوع|لم تتم|مقطوع|إسناده|اسناده|صحيح لغيره|حسن لغيره)/.test(bare))return null;var fam=gradeFamily(term),def=GRADE_DEFS[term];return def||(def="mawdu"===fam?GRADE_DEFS["موضوع"]:"daif"===fam?GRADE_DEFS["ضعيف"]:"hasan"===fam?GRADE_DEFS["حسن"]:"sahih"===fam?GRADE_DEFS["صحيح"]:"الحكم زي ما هو مذكور في الكتاب: "+term+"."),{term:term,note:note,fam:fam,def:def}}

function gradeLineHTML(d){var gi=gradeInfo(d);return gi?'<div class="gradeline"><button class="gradechip g-'+gi.fam+'" id="gradeChip" type="button" aria-label="معنى الحكم">'+esc(gi.term)+"</button>"+(gi.note?'<span class="gradenote">'+esc(gi.note)+"</span>":"")+"</div>":""}

function openGradeSheet(gi){if(gi){var sh=document.getElementById("gsheet");sh||((sh=document.createElement("div")).id="gsheet",sh.className="gsheet",sh.innerHTML='<div class="gshead"><span class="gword"></span><button class="gx" aria-label="إغلاق">×</button></div><div class="gsrc"></div><div class="gmean"></div>',document.body.appendChild(sh),sh.querySelector(".gx").onclick=function(ev){ev.stopPropagation(),closeSheet()},sh.onclick=function(ev){ev.stopPropagation()}),sh.querySelector(".gword").textContent=gi.term,sh.querySelector(".gsrc").textContent="",sh.querySelector(".gmean").textContent=gi.def,sh.classList.add("on")}}

function hadithView(d){if(!window.FBMAP&&!FBL)return view.innerHTML='<div class="hint">…</div>',void ensureFbMap().then(function(){hadithView(d)});var bk=BOOKS[bookIndex(d)];setTitle(bk.title),setBack(!0),loadBookFor(d).then(function(){return isnLoad()}).then(function(){var g=gradeOf(d),full=textOf(d)||"";narratorOf(d);recPush({k:"h",sec:"sunna",d:d,t:bk.title+" · حديث "+ar(NUMS[d]||HNO[d]||d)});var txt=full;GWORDS=[];var hDocKey=bk.id+":"+String(NUMS[d]||HNO[d]||d),sp0=(bk.title||"").indexOf("بلوغ")>=0?splitTakhrij(txt):null,body=sp0?sp0.matn:txt,isn=isnParts(bk,d,body),html='<div class="hadith"><div class="txt t-quote" id="htxt">'+(isn?isnHTML(isn,d,hDocKey):linkWords(body,hDocKey))+"</div>";html+=gradeLineHTML(d);var acts=[];acts.push('<button id="copyBtn" data-own-copy="1">نسخ</button>','<button id="saveBtn" data-own-save="1"'+(savedHas(d)?' class="onsave"':'')+'>'+(savedHas(d)?'محفوظ ★':'حفظ ★')+'</button>','<button id="simBtn">أحاديث متشابهة</button>','<button id="shareBtn" data-own-share="1">مشاركة كصورة</button>'),html+='<div class="t-actions" style="grid-template-columns:repeat('+(4===acts.length?2:acts.length)+',1fr)">'+acts.join("")+"</div></div>",view.innerHTML=html,isnBind(d),meaningMount(bk,d),topicBar(null,"#htxt"),afterPaint(function(){if(!window.SIM){var used=!1;try{used="1"===localStorage.getItem("simused")}catch(e){}used&&simShard(d).catch(function(){})}});var gChip=document.getElementById("gradeChip");gChip&&(gChip.onclick=function(ev){ev.stopPropagation(),openGradeSheet(gradeInfo(d))}),Array.prototype.forEach.call(view.querySelectorAll(".w"),function(el){el.dataset.doc=d}),Array.prototype.forEach.call(view.querySelectorAll(".gw"),function(el){var tap=function(ev){ev&&ev.stopPropagation();var hit=glossLookup(el.dataset.doc||"",el.dataset.gw);if(hit)return showPop(el,hit[1]);openSheet(el.dataset.gw)},t=null;el.addEventListener("touchstart",function(){t=setTimeout(function(){tap(),t=null},420)},{passive:!0}),el.addEventListener("touchend",function(){t&&(clearTimeout(t),t=null)}),el.addEventListener("touchmove",function(){t&&(clearTimeout(t),t=null)}),el.addEventListener("contextmenu",function(ev){ev.preventDefault(),tap()}),el.onclick=tap});var wb=document.getElementById("wordsBtn");wb&&(wb.onclick=function(ev){ev.stopPropagation();var uniq=GWORDS.filter(function(v,i,a){return a.indexOf(v)===i});uniq.length&&openSheet(null,uniq)}),Array.prototype.forEach.call(view.querySelectorAll(".shFull"),function(b){b.onclick=function(ev){ev.stopPropagation();var i=+this.dataset.i,arr=window.SHARH[d]||[],box=document.getElementById("shtxt"+i);if(box&&arr[i]){var on="1"===this.dataset.full,sc=box.parentNode.querySelector(".shsrc");on?(box.innerHTML=linkify(truncPassage(arr[i].t,45).s),sc&&(sc.textContent=arr[i].c||"")):ensureSharhFull().then(function(){var f=SHARHF&&SHARHF[d]&&SHARHF[d][i]||null;box.innerHTML=linkify(f&&f.t||arr[i].t),sc&&(sc.textContent=f&&f.c||arr[i].c||"")}),this.dataset.full=on?"0":"1",this.textContent=on?"الشرح كامل":"الشرح مختصر"}}});var fb=document.getElementById("fwBtn");fb&&(fb.onclick=function(ev){ev.stopPropagation();var box=document.getElementById("fwBox");box&&(box.hasAttribute("hidden")?box.removeAttribute("hidden"):box.setAttribute("hidden",""))});var so=document.getElementById("shOpen");so&&(so.onclick=function(ev){ev.stopPropagation();var box=document.getElementById("shBox");box&&(box.hasAttribute("hidden")?box.removeAttribute("hidden"):box.setAttribute("hidden",""))});var sb=document.getElementById("shSecBtn");sb&&(sb.onclick=function(ev){ev.stopPropagation();var box=document.getElementById("shSecBox");box&&(box.hasAttribute("hidden")?box.removeAttribute("hidden"):box.setAttribute("hidden",""))});var tb=document.getElementById("takhBtn");tb&&(tb.onclick=function(ev){ev.stopPropagation();var box=document.getElementById("takhBox");box&&(box.hasAttribute("hidden")?box.removeAttribute("hidden"):box.setAttribute("hidden",""))}),document.getElementById("copyBtn").onclick=function(){var t=bk.title+" — حديث "+(NUMS[d]||HNO[d])+"\n"+full+(g?"\nالحكم: "+g[0]+(g[1]?" ("+g[1]+")":""):"");if(navigator.clipboard)navigator.clipboard.writeText(t);else{var ta=document.createElement("textarea");ta.value=t,document.body.appendChild(ta),ta.select(),document.execCommand("copy"),ta.remove()}this.textContent="تم النسخ"};var simb=document.getElementById("simBtn");simb&&(simb.onclick=function(){push(function(){simView(d)},"أحاديث متشابهة")});var shb=document.getElementById("shareBtn");shb&&(shb.onclick=function(){shareImageBtn(shb)});var svb=document.getElementById("saveBtn");svb&&(svb.onclick=function(){var on=toggleSave(d,{t:bk.title,n:NUMS[d]||HNO[d]||d,o:openingOf(isn?isn.rest:full,110).t,g:g?g[0]:"",y:placeY(),p:placePage(bk,d)});this.textContent=on?"محفوظ ★":"حفظ ★",this.className=on?"onsave":""})})}

function savedView(){setTitle("المحفوظات");setBack(!0);var ids=SAVED.slice().reverse();var html=screenHead("المحفوظات",ids.length?ar(ids.length)+(1===ids.length?" مكان محفوظ":" أماكن محفوظة")+" · دوس على النجمة تشيله":"");if(!ids.length){view.innerHTML=html+'<div class="hint">مفيش مكان محفوظ لسه.<br>افتح الحديث اللي انت واقف عنده ودوس «حفظ ★» — بيتحفظ الكتاب ورقم الحديث والصفحة والموضع، وبترجع لنفس المكان من هنا.</div>';return}ids.forEach(function(d){var m=SAVEDINFO[d]||SAVEDINFO[+d]||{};html+='<div class="row hrow savedrow" data-sdoc="'+d+'"><div class="href"><span>'+esc(m.t||"حديث")+" · حديث "+esc(ar(savedNum(m.n||d)))+(m.p?" · صفحة "+esc(ar(m.p)):"")+"</span>"+(m.g?'<span class="grade">'+esc(m.g)+"</span>":"")+"</div>"+(m.o?'<div class="hopen">«'+esc(m.o)+'…»</div>':"")+'<button type="button" class="favdel" data-favdel="'+d+'" aria-label="شيل من المحفوظات">★</button></div>'});view.innerHTML=html;view.onclick=function(e){var del=e.target.closest?e.target.closest("[data-favdel]"):null;if(del){e.preventDefault();e.stopPropagation();toggleSave(+del.getAttribute("data-favdel"));savedView();return}var rw=e.target.closest?e.target.closest("[data-sdoc]"):null;if(rw){var sd=+rw.getAttribute("data-sdoc"),sm=SAVEDINFO[sd]||SAVEDINFO[+sd]||{};push(function(){hadithView(sd);placeRestore(sm.y)},"حديث")}}}

function remPreviewText(){var hij=hijriInfo(1),it=hij?dailyItemSlot(0,hij[0],0):null,n=remSlots().length;return it?(n>1?"أول إشعار النهاردة: ":"النهاردة: ")+"«"+it.label+"» — "+it.text:"سيصلك عنصر واحد كل يوم من التطبيق."}

function remCountStored(){var n=parseInt(localStorage.getItem("remCount")||"0",10);return n>=1?Math.min(REM_MAX,n):0}

function remLegacySlots(){try{var a=JSON.parse(localStorage.getItem("reminderSlots")||"null");return a&&a.length?a:null}catch(e){return null}}

function remCount(){var n=remCountStored();if(n)return n;var a=remLegacySlots();return Math.max(1,Math.min(REM_MAX,a?a.length:1))}

function remGapPref(){var g=parseInt(localStorage.getItem("remGap")||"0",10);return g>0?g:0}

function remSpan(){return REM_WIN_E-REM_PAD-(REM_WIN_S+REM_PAD)}

function remGapEff(){var n=remCount(),span=remSpan();if(n<=1)return 0;var g=remGapPref(),max=span/(n-1);return g>0?Math.min(g,max):span/n}

function remTimes(){var n=remCount();if(n<=1)return[{h:8,m:0}];for(var span=remSpan(),g=remGapEff(),start=REM_WIN_S+REM_PAD+(span-(n-1)*g)/2,out=[],i=0;i<n;i++){var mm=Math.round(start+i*g);out.push({h:Math.floor(mm/60),m:mm%60})}return out}

function remGenTimes(){var a=remTimes();try{localStorage.setItem("reminderSlots",JSON.stringify(a)),localStorage.setItem("remCount",String(remCount())),localStorage.setItem("remGap",String(remGapPref())),a[0]&&(localStorage.setItem("reminderH",a[0].h),localStorage.setItem("reminderM",a[0].m))}catch(e){}return a}

function remSlotRows(){var a=remSlots(),out="",hij=hijriInfo(1);return a.forEach(function(x,i){var it=hij&&hij[0]?dailyItemSlot(0,hij[0],i):null;out+='<div class="sett"'+(i?' style="margin-top:14px"':"")+">إشعار "+ar(i+1)+'</div><div class="setsub">'+(it?esc(it.label):"عنصر من التطبيق")+'</div><div class="fontchips" style="margin-top:8px"><input class="timeinput" type="time" data-slot="'+i+'" value="'+remHHMM(x)+'">'+(a.length>1?'<button class="fontchip" data-slotdel="'+i+'">حذف</button>':"")+"</div>"}),out}

function remHHMM(x){return(x.h<10?"0"+x.h:x.h)+":"+(x.m<10?"0"+x.m:x.m)}

function remTimeText(x){var h=x.h%12;return 0===h&&(h=12),ar(h)+":"+(x.m<10?"٠"+ar(x.m):ar(x.m))+(x.h<12?" ص":" م")}

function remTimesText(){return remTimes().map(remTimeText).join(" · ")}

function remDur(min){var m=Math.round(min);if(m<60)return 1===m?"دقيقة":2===m?"دقيقتين":m<=10?ar(m)+" دقائق":ar(m)+" دقيقة";var h=Math.floor(m/60),r=m%60,hs=1===h?"ساعة":2===h?"ساعتين":h<=10?ar(h)+" ساعات":ar(h)+" ساعة";return r?hs+" و"+(1===r?"دقيقة":2===r?"دقيقتين":r<=10?ar(r)+" دقائق":ar(r)+" دقيقة"):hs}

function remHorizonDays(){return Math.max(30,Math.min(183,Math.floor(420/remCount())))}

function remCountNote(){return"من ١ إلى "+ar(REM_MAX)+" في اليوم — والأقصى "+ar(REM_MAX)+" عشان منبهات اليوم تفضل منفصلة عن منبهات الصلاة. بالعدد ده التسجيل بيمشي "+ar(remHorizonDays())+" يوم قدام ويتجدد لوحده."}

function remGapChips(){var cur=remGapPref(),out='<button class="fontchip'+(0===cur?" sel":"")+'" data-gap="0">تلقائي</button>';return[30,60,90,120,180,240].forEach(function(g){out+='<button class="fontchip'+(cur===g?" sel":"")+'" data-gap="'+g+'">'+ar(g)+" د</button>"}),out}

function remGapNote(){if(remCount()<=1)return"إشعار واحد في اليوم: ٨:٠٠ صباحًا.";var want=remGapPref(),eff=remGapEff();return want>0&&want>eff+.5?"الفاصل اللي اخترته أوسع من النافذة، فاتظبط على "+remDur(eff)+" عشان كل الإشعارات تفضل بين ٦:٠٠ ص و٨:٠٠ م.":"الفاصل الفعلي "+remDur(eff)+"، والتوزيع متساوي جوه النافذة."}

function remTimesNote(){var a=remSlots(),txt=a.map(remTimeText).join(" · "),out=a.filter(function(x){var m=60*x.h+x.m;return m<REM_WIN_S||m>REM_WIN_E}).length;return"المواعيد: "+txt+(out?" — فيه "+ar(out)+" موعد بره نافذة ٦:٠٠ ص — ٨:٠٠ م.":" — كلها بين ٦:٠٠ ص و٨:٠٠ م.")}

function reminderTime(){return remSlots()[0]||{h:8,m:0}}

function fontChips(cur){return'<div class="fontchips" role="group" aria-label="نوع الخط">'+READING_FONTS.map(function(it){var selected=cur===it[0];return'<button class="fontchip '+it[2]+(selected?" sel":"")+'" data-font-pick="'+it[0]+'" aria-pressed="'+selected+'">'+it[1]+"</button>"}).join("")+"</div>"}

function adhRemDelay(){if(null===ADH_DELAY_SEL){var c=adhRemGet("25");ADH_DELAY_SEL=c.slots[0]&&void 0!==c.slots[0].d?c.slots[0].d:20}return ADH_DELAY_SEL}

function adhHalfRow(id,label,prayerKey,defDelay){var id2,on,c=adhRemGet(id),sl=c.slots&&c.slots[0]||{},isClock="clock"===sl.k,base=ptMinutes(ptToday(ptState())[prayerKey]),autoMin=null===base?360:(base+defDelay)%1440,hh=isClock?sl.h:Math.floor(autoMin/60),mm=isClock?sl.m:autoMin%60,pad=function(n){return(n<10?"0":"")+n};return'<div class="row set"><div class="setrow"><div><div class="sett">'+label+'</div><div class="setsub">إشعار يفتح '+label+". "+(isClock?"الوقت اللي حددته.":"الافتراضي بعد "+adhPrayerName(prayerKey)+" بـ"+ar(defDelay)+" دقيقة.")+"</div></div>"+(id2="adh"+id,on=c.on,'<button id="'+id2+'" class="switch'+(on?" on":"")+'" role="switch" aria-checked="'+on+'"><span></span></button></div><div id="adhbox_')+id+'"'+(c.on?"":" hidden")+'><div class="setrow" style="margin-top:12px"><div class="sett">الوقت</div><input id="adht_'+id+'" class="timeinput" type="time" value="'+pad(hh)+":"+pad(mm)+'"></div><div class="fontchips" style="margin-top:8px"><button class="fontchip'+(isClock?"":" sel")+'" data-adhauto="'+id+'">بعد '+adhPrayerName(prayerKey)+" + "+ar(defDelay)+' د</button><button class="fontchip'+(isClock?" sel":"")+'" data-adhclock="'+id+'">وقت أحدده</button></div></div></div>'}

function adhSw(id,on){return'<button id="'+id+'" class="switch'+(on?" on":"")+'" role="switch" aria-checked="'+on+'"><span></span></button>'}

function adhPrayerBlockHTML(){var c25=adhRemGet("25"),onP={},d=adhRemDelay();(c25.slots||[]).forEach(function(sl){sl.p&&(onP[sl.p]=!0)});var h='<div class="row set"><div class="setrow"><div><div class="sett">تنبيه أذكار الصلاة</div><div class="setsub">إشعار بعد الصلاة يفتح أذكارها. اختر الصلوات والوقت.</div></div>'+adhSw("adh25",c25.on)+"</div></div>";return h+='<div id="adh25box"'+(c25.on?"":" hidden")+">",PRAYERS.forEach(function(pr){h+='<div class="row set"><div class="setrow"><div><div class="sett">'+pr[1]+"</div></div>"+adhSw("adhP_"+pr[0],!!onP[pr[0]])+"</div></div>"}),h+='<div class="row set"><div><div class="sett">بعد الصلاة بـ</div><div class="setrow" style="margin-top:8px;gap:8px"><input id="adhDelayNum" class="tzsel" type="number" inputmode="numeric" min="0" max="240" step="1" value="'+d+'" style="width:110px;margin:0;text-align:center"><span class="setsub" style="flex:1">دقيقة — اكتب أي رقم تريده (٠ = فورًا).</span></div><div class="fontchips" style="margin-top:8px">'+ADH_DELAYS.map(function(x){return'<button class="fontchip'+(x===d?" sel":"")+'" data-adhdelay="'+x+'">'+(x?ar(x)+" د":"فورًا")+"</button>"}).join("")+"</div></div></div>",h+="</div>"}

function adhRemSettingsHTML(){var h=adhPrayerBlockHTML();return h+=adhHalfRow("27m","أذكار الصباح","fajr",20),h+=adhHalfRow("27e","أذكار المساء","asr",20),h+='<div class="row set"><div><div class="setsub">مكان الحساب وطريقة الحساب وأذونات الإشعارات في «إعدادات حساب الصلاة» أعلى الواجهة.</div></div></div>'}

function adhRemSettingsWire(){var dnum=document.getElementById("adhDelayNum");if(dnum){var applyNum=function(){var v=parseInt(dnum.value,10);(isNaN(v)||v<0)&&(v=0),v>240&&(v=240),dnum.value=v,ADH_DELAY_SEL=v;var c=adhRemGet("25");(c.slots||[]).forEach(function(sl){"afterPrayer"===sl.k&&(sl.d=v)}),adhRemSet("25",c),ptPush(),Array.prototype.forEach.call(document.querySelectorAll("[data-adhdelay]"),function(b){b.classList.toggle("sel",+b.dataset.adhdelay===v)})};dnum.onchange=applyNum,dnum.onblur=applyNum}var a25=document.getElementById("adh25"),box=document.getElementById("adh25box"),save25=function(){var slots=[];PRAYERS.forEach(function(pr){var el=document.getElementById("adhP_"+pr[0]);el&&el.classList.contains("on")&&slots.push({k:"afterPrayer",p:pr[0],d:adhRemDelay()})}),adhRemSet("25",{on:!(!a25||!a25.classList.contains("on"))&&slots.length>0,slots:slots.length?slots:adhRemDefaults("25").slots}),box&&(box.hidden=!(a25&&a25.classList.contains("on"))),ptPush()};a25&&(a25.onclick=function(){this.classList.toggle("on"),this.setAttribute("aria-checked",String(this.classList.contains("on"))),save25()}),PRAYERS.forEach(function(pr){var el=document.getElementById("adhP_"+pr[0]);el&&(el.onclick=function(){this.classList.toggle("on"),this.setAttribute("aria-checked",String(this.classList.contains("on"))),save25()})}),Array.prototype.forEach.call(document.querySelectorAll("[data-adhdelay]"),function(b){b.onclick=function(){ADH_DELAY_SEL=+b.dataset.adhdelay,Array.prototype.forEach.call(document.querySelectorAll("[data-adhdelay]"),function(x){x.classList.toggle("sel",x===b)}),save25()}}),[["adh27m","27m","fajr"],["adh27e","27e","asr"]].forEach(function(pair){var el=document.getElementById(pair[0]),box=document.getElementById("adhbox_"+pair[1]),inp=document.getElementById("adht_"+pair[1]),paint=function(isClock){Array.prototype.forEach.call(document.querySelectorAll('[data-adhauto="'+pair[1]+'"]'),function(b){b.classList.toggle("sel",!isClock)}),Array.prototype.forEach.call(document.querySelectorAll('[data-adhclock="'+pair[1]+'"]'),function(b){b.classList.toggle("sel",isClock)});var sub=el?el.closest(".row").querySelector(".setsub"):null;sub&&(sub.textContent="إشعار يفتح "+("27m"===pair[1]?"أذكار الصباح":"أذكار المساء")+". "+(isClock?"الوقت اللي حددته.":"الافتراضي بعد "+adhPrayerName(pair[2])+" بـ"+ar(20)+" دقيقة."))},saveClock=function(){var v=String(inp.value||"").split(":"),hh=parseInt(v[0],10),mm=parseInt(v[1],10);if(!isNaN(hh)&&!isNaN(mm)){var cfg=adhRemGet(pair[1]);cfg.slots=[{k:"clock",h:hh,m:mm}],adhRemSet(pair[1],cfg),paint(!0),ptPush()}};el&&(el.onclick=function(){var cfg=adhRemGet(pair[1]);cfg.on=!cfg.on,adhRemSet(pair[1],cfg),this.classList.toggle("on",cfg.on),this.setAttribute("aria-checked",String(cfg.on)),box&&(box.hidden=!cfg.on),ptPush()}),inp&&(inp.onchange=saveClock),Array.prototype.forEach.call(document.querySelectorAll('[data-adhclock="'+pair[1]+'"]'),function(b){b.onclick=saveClock}),Array.prototype.forEach.call(document.querySelectorAll('[data-adhauto="'+pair[1]+'"]'),function(b){b.onclick=function(){var cfg=adhRemGet(pair[1]);cfg.slots=[{k:"afterPrayer",p:pair[2],d:20}],adhRemSet(pair[1],cfg);var base=ptMinutes(ptToday(ptState())[pair[2]]),mins=null===base?360:(base+20)%1440;inp&&(inp.value=(Math.floor(mins/60)<10?"0":"")+Math.floor(mins/60)+":"+(mins%60<10?"0":"")+mins%60),paint(!1),ptPush()}})})}

function secFsRow(id,label,sub){var v=secFs(id);return'<div class="row set"><div class="setrow"><div><div class="sett">'+label+"</div>"+(sub?'<div class="setsub">'+sub+"</div>":"")+'<div class="setsub" id="fsl_'+id+'">'+ar(Math.round(100*v))+'٪ من حجم الخط</div></div><div class="fsctl"><button class="fsbtn" data-secfs="'+id+'" data-d="-1">أ−</button><button class="fsbtn" data-secfs="'+id+'" data-d="1">أ+</button></div></div></div>'}

function srcStored(k){try{return JSON.parse(localStorage.getItem(k)||"[]")}catch(e){return[]}}

function srcAll(){var hid=srcStored("src_hide"),add=srcStored("src_add");return SRC_DEF.filter(function(x){return hid.indexOf(x.id)<0}).concat(add)}

function sourcesView(){setTitle("المصادر"),setBack(!0),function draw(){var list=srcAll(),html='<div class="srcwrap">';list.length||(html+='<div class="emptyline">لا توجد مصادر.</div>'),list.forEach(function(x){html+='<div class="srcrow"><div class="srctop"><div class="srcn">'+esc(x.n)+'</div><button class="srcdel" data-srcdel="'+esc(x.id)+'" aria-label="حذف المصدر">✕</button></div>'+(x.d?'<div class="srcd">'+esc(x.d)+"</div>":"")+(x.p?'<div class="srcp">'+esc(x.p)+"</div>":"")+"</div>"}),html+="</div>",html+='<div class="srccredit">تخطيط صفحات المصحف وفواصل الأسطر من مؤسسة القرآن — quran.com</div>',html+='<div class="srccredit">معاني مختارة ومحرّرة للتطبيق من ويكاموس العربي، CC BY-SA ٤٫٠.</div>',html+='<div class="srccredit">معانٍ كلاسيكية مختارة من islamlab/arabic-lexicons، CC BY-NC-SA ٤٫٠. جرى استخراج تعريفات قصيرة من النصوص.</div>',html+='<div class="srccredit">تعريفات منتقاة من المعاجم العربية القديمة في مجموعة مَعاجِم، CC BY-NC ٤٫٠.</div>',html+='<div class="srccredit">نصوص التفاسير الأربعة من الموسوعة القرآنية؛ ملفات الكتب من إصدار ٢٠٢٦-٠٨-١٠، باقتصار على الصفوف المتحقّق منها.</div>',html+='<div class="srcadd"><div class="srcah">إضافة مصدر</div><input id="srcN" class="srcin" placeholder="اسم المصدر" maxlength="60"><input id="srcP" class="srcin" placeholder="الجهة أو الترخيص (اختياري)" maxlength="120"><button class="fontchip" id="srcAdd">أضف</button><div class="note" id="srcNote">المصادر تُحفظ على الجهاز، وتظهر في كل مرة تفتح المصادر من أي شاشة.</div></div>',view.innerHTML=html;var note=view.querySelector("#srcNote");view.querySelector("#srcAdd").onclick=function(){var nEl=view.querySelector("#srcN"),pEl=view.querySelector("#srcP"),n=(nEl.value||"").trim(),pv=(pEl.value||"").trim();if(n){var add=srcStored("src_add");add.push({id:"u"+Date.now(),n:n,d:"",p:pv}),localStorage.setItem("src_add",JSON.stringify(add)),draw()}else note.textContent="اكتب اسم المصدر أولًا."},[].forEach.call(view.querySelectorAll("[data-srcdel]"),function(b){b.onclick=function(){var id=b.getAttribute("data-srcdel");if("u"===id.charAt(0)){var add=srcStored("src_add").filter(function(x){return x.id!==id});localStorage.setItem("src_add",JSON.stringify(add))}else{var hid=srcStored("src_hide");hid.indexOf(id)<0&&hid.push(id),localStorage.setItem("src_hide",JSON.stringify(hid))}draw()}})}()}

function setGrpMap(){try{return JSON.parse(localStorage.getItem("setOpen")||"{}")}catch(e){return{}}}

function setGrpOpen(k){return 1===setGrpMap()[k]}

function setGrpSet(k,v){var m=setGrpMap();v?m[k]=1:delete m[k],localStorage.setItem("setOpen",JSON.stringify(m))}

function bindSetGroups(){Array.prototype.forEach.call(view.querySelectorAll("[data-setgrp]"),function(b){b.onclick=function(){var k=b.getAttribute("data-setgrp"),open=!setGrpOpen(k);setGrpSet(k,open);var body=b.parentNode.querySelector(".setbody"),chev=b.querySelector(".chev");body&&(body.hidden=!open),chev&&chev.classList.toggle("up",open),b.setAttribute("aria-expanded",open?"true":"false")}})}

function diagRow(){var m=(navigator.userAgent||"").match(/Chrome\/([0-9.]+)/),wv=(m?m[1]:"غير معروف").replace(/[0-9]/g,function(d){return"٠١٢٣٤٥٦٧٨٩".charAt(+d)}),last=window.__lastLoadFail||"لا شيء";return'<div class="row set"><div><div class="sett">تشخيص</div><div class="setsub">محرك العرض: '+esc(wv)+" · آخر ملف فشل: "+esc(last)+"</div></div></div>"}

function settingsView(sec){function $id(id){var el=document.getElementById(id);return el||{textContent:"",innerHTML:"",value:"",hidden:!1,disabled:!1,classList:{add:function(){},remove:function(){},toggle:function(){}},setAttribute:function(){},querySelector:function(){return null},appendChild:function(){},remove:function(){},closest:function(){return null},onclick:null,onchange:null,oninput:null}}setTitle(sec?"إعدادات "+({adhkar:"حصن المسلم",hadith:"الحديث",sira:"السيرة",tafsir:"التفسير",fiqh:"الفقه"}[sec]||""):"الإعدادات"),setBack(!0);var curTheme=currentTheme(),fs=(currentLayout(),parseFloat(localStorage.getItem("fs")||"20")),tk=showTashkeel(),cur=currentFont();reminderTime();function sw(id,on){return'<button id="'+id+'" class="switch'+(on?" on":"")+'" role="switch" aria-checked="'+on+'"><span></span></button>'}function grp(title,inner,key){if(!inner)return"";var k=key||title,open=setGrpOpen(k);return'<div class="setgroup"><button class="sethead" data-setgrp="'+esc(k)+'" aria-expanded="'+(open?"true":"false")+'"><span class="setht">'+title+'</span><span class="chev'+(open?" up":"")+'">‹</span></button><div class="setbody"'+(open?"":" hidden")+">"+inner+"</div></div>"}function swrow(id,label,sub,on){return'<div class="row set"><div class="setrow"><div><div class="sett">'+label+"</div>"+(sub?'<div class="setsub">'+sub+"</div>":"")+"</div>"+sw(id,on)+"</div></div>"}var gSunna=swrow("dSanad","السند مفتوح افتراضيًا","ينطبق على كل حديث فيه سند.",defOpen("Sanad"))+swrow("dTakhrij","التخريج مفتوح افتراضيًا","ينطبق على الأحاديث التي لها تخريج.",defOpen("Takhrij")),gSira=swrow("dDalil","الدليل مفتوح افتراضيًا","ينطبق على كل موقف فيه دليل.",defOpen("Dalil")),gGeneral='<div class="row set"><div><div class="sett">الثيم</div><div class="setsub" id="thDesc">'+esc(THEMENAME[curTheme]||"")+"</div>"+themeChips(curTheme)+'</div></div><div class="row set"><div><div class="sett">نوع الخط</div>'+fontChips(cur)+'</div></div><div class="row set"><div class="setrow"><div><div class="sett">حجم الخط</div><div class="setsub" id="fsLabel">'+ar(fs)+' بكسل</div></div><div class="fsctl"><button id="fMinus" class="fsbtn">أ−</button><button id="fPlus" class="fsbtn">أ+</button></div></div></div><div class="row set"><div><div class="sett">الوضع</div>'+modeChips(modePref())+'</div></div><div class="row set"><div class="setrow"><div><div class="sett">خط عريض</div></div>'+sw("tBold",currentBold())+'</div></div><div class="row set"><div class="setrow"><div><div class="sett">المصادر</div><div class="fontchips" style="margin-top:10px"><button class="fontchip" id="srcOpen">اعرض المصادر</button></div></div></div></div><div class="row set"><div class="setrow"><div><div class="sett">التشكيل</div></div>'+sw("tTashkeel",tk)+"</div></div>",gNotif='<button class="row lv" id="preNotifSettings"><span class="lvmain"><span class="lvt">الإشعارات</span><span class="lvs">الضحى · أذكار بعد الصلاة · الصوت</span></span><span class="chev">‹</span></button><div class="row set"><div class="setrow"><div><div class="sett">إشعار يومي من التطبيق</div></div>'+sw("tRemind",reminderOn())+'</div><div id="remindBox"'+(reminderOn()?"":" hidden")+'><div style="margin-top:12px"><div class="sett">عدد الإشعارات اليومية</div><div class="fontchips" style="margin-top:8px"><button class="fontchip" id="cntMinus" aria-label="أقل">−</button><span class="cntval" id="cntVal">'+ar(remCount())+'</span><button class="fontchip" id="cntPlus" aria-label="أكثر">+</button></div><div class="note" id="cntNote">'+remCountNote()+'</div></div><div style="margin-top:14px"><div class="sett">الفاصل بينهم</div><div class="fontchips" id="gapChips">'+remGapChips()+'</div><div class="note" id="gapNote">'+remGapNote()+'</div></div><div class="note" id="timesNote">'+remTimesNote()+'</div><div style="margin-top:14px"><div class="sett">مواعيد الإشعار</div><div id="slotList">'+remSlotRows()+'</div><div class="fontchips" style="margin-top:8px"><button class="fontchip" id="slotAdd">+ أضف موعدًا</button></div></div><div class="note" id="remPreview">'+remPreviewText()+'</div><div class="fontchips" style="margin-top:10px"><button class="fontchip" id="testRemind">جرّب الإشعار الآن</button></div><div class="note" id="testRemindNote"></div><div class="note" id="alarmState"></div><div class="note" id="hijriNote"></div></div></div>'+toneRowHTML("daily")+toneRowHTML("pre")+soundTuneHTML()+notifDiagHTML(),gTz='<div class="row set"><div><div class="sett">التوقيت المستخدم في مواقيت الصلاة</div><div class="setsub" id="tzSub">'+("number"==typeof ptState().tz?"يدوي: "+ptTzHtml(ptState().tz)+" — لا يعتمد على ساعة الهاتف.":"تلقائي من الموبايل ("+ptTzHtml(ptTz({}))+")")+'</div><select id="tzSel" class="tzsel">'+function(){for(var cur=ptState().tz,out='<option value="auto"'+("number"==typeof cur?"":" selected")+">تلقائي من الموبايل</option>",m=-720;m<=840;m+=30){var v=m/60;out+='<option value="'+v+'"'+("number"==typeof cur&&Math.abs(cur-v)<.001?" selected":"")+">‪"+ptTzLabel(v)+"‬</option>"}return out}()+'</select><div class="note">اختره إذا كانت ساعة الهاتف لا تتحدث تلقائيًا. التغيير يؤثر على المواقيت فقط، والتاريخ يبقى من ساعة الهاتف.</div></div></div>',html="";sec?"adhkar"===sec?html=grp("مواقيت الصلاة",gTz,"gTz"):"hadith"===sec?html=grp("إعدادات الحديث",gSunna,"gSunna"):"sira"===sec?html=grp("إعدادات السيرة",gSira,"gSira"):"tafsir"===sec?html=grp("إعدادات التفسير",secFsRow("tafsir","حجم خط التفسير",""),"gTafsir"):"fiqh"===sec&&(html=grp("إعدادات الفقه",secFsRow("fiqh","حجم خط المسألة",""),"gFiqh")):html=appUpdBar()+'<div class="rows" style="margin-bottom:10px"><button type="button" class="row lv" id="updOpen"><span class="lvmain"><span class="lvt">تحديث المحتوى<span class="upddot" id="updDot" hidden></span></span><span class="lvs">النسخة المثبّتة وآخر تحديث من السيرفر</span><span class="updline" id="updLine"></span></span><span class="chev">‹</span></button></div>'+grp("المظهر",gGeneral,"gGeneral")+grp("الإشعارات",gNotif,"gNotif"),html+=diagRow(),view.innerHTML=html,bindSetGroups(),bindToneRows(),toneRowsRefresh(),bindSoundTune(),notifDiagWire();var preCfg=$id("preNotifSettings");preCfg&&(preCfg.onclick=function(){push(ptSettingsHome,"إعدادات حساب الصلاة")});var tzs=$id("tzSel");function remPaint(){var cv=$id("cntVal");cv&&(cv.textContent=ar(remCount()));var cn=$id("cntNote");cn&&(cn.textContent=remCountNote());var gc=$id("gapChips");gc&&(gc.innerHTML=remGapChips());var gn=$id("gapNote");gn&&(gn.textContent=remGapNote());var tn=$id("timesNote");tn&&(tn.textContent=remTimesNote());var sl=$id("slotList");sl&&(sl.innerHTML=remSlotRows(),bindSlots());var pv=$id("remPreview");pv&&(pv.textContent=remPreviewText()),bindGapChips()}function remApply(){remGenTimes(),remPaint(),setTimeout(function(){try{pushReminderToShell()}catch(e){}},0)}function bindGapChips(){Array.prototype.forEach.call(view.querySelectorAll("[data-gap]"),function(b){b.onclick=function(){localStorage.setItem("remGap",String(+b.dataset.gap||0)),remApply()}})}function bindSlots(){Array.prototype.forEach.call(view.querySelectorAll("[data-slot]"),function(inp){inp.onchange=function(){var parts=(inp.value||"08:00").split(":"),i=+inp.dataset.slot,a=remSlots();a[i]&&(a[i]={h:parseInt(parts[0],10),m:parseInt(parts[1]||"0",10)},localStorage.setItem("reminderSlots",JSON.stringify(a)),localStorage.setItem("reminderH",a[0].h),localStorage.setItem("reminderM",a[0].m),remPaint(),setTimeout(function(){try{pushReminderToShell()}catch(e){}},0))}}),Array.prototype.forEach.call(view.querySelectorAll("[data-slotdel]"),function(b){b.onclick=function(){var i=+b.dataset.slotdel,a=remSlots();a.length<=1||(a.splice(i,1),localStorage.setItem("reminderSlots",JSON.stringify(a)),localStorage.setItem("remCount",String(a.length)),remPaint(),setTimeout(function(){try{pushReminderToShell()}catch(e){}},0))}})}tzs&&(tzs.onchange=function(){var d=ptState();"auto"===tzs.value?delete d.tz:d.tz=parseFloat(tzs.value),ptSave(d);var sub=$id("tzSub");sub&&(sub.innerHTML="number"==typeof d.tz?"يدوي: "+ptTzHtml(d.tz)+" — لا يعتمد على ساعة الهاتف.":"تلقائي من الموبايل ("+ptTzHtml(ptTz({}))+")"),ptPush(d),draw()}),Array.prototype.forEach.call(view.querySelectorAll("[data-font-pick]"),function(b){b.onclick=function(){localStorage.setItem("font",b.dataset.fontPick),applyFont(),Array.prototype.forEach.call(view.querySelectorAll("[data-font-pick]"),function(x){x.classList.toggle("sel",x===b),x.setAttribute("aria-pressed",String(x===b))})}}),sec||(view.onclick=function(e){var b=e.target.closest("[data-secset]");b&&push(function(){settingsView(b.dataset.secset)},b.querySelector(".lvt").textContent)}),Array.prototype.forEach.call(view.querySelectorAll("[data-secfs]"),function(b){b.onclick=function(){var id=b.dataset.secfs,v=secFs(id)+.05*+b.dataset.d;v=Math.max(.85,Math.min(1.5,Math.round(100*v)/100)),localStorage.setItem("fs_"+id,v);var lab=$id("fsl_"+id);lab&&(lab.textContent=ar(Math.round(100*v))+"٪ من حجم الخط"),settingsView(sec)}}),document.getElementById("remPreview")&&!window.DAILYMIX&&loadJS("data/daily_mix.js").then(function(){var n=document.getElementById("remPreview");n&&(n.textContent=remPreviewText())},function(){}),$id("remPreview")&&!window.DAILYMIX&&loadJS("data/daily_mix.js").then(function(){remPaint()},function(){}),bindSlots(),bindGapChips();var cntMinus=$id("cntMinus"),cntPlus=$id("cntPlus");cntMinus&&(cntMinus.onclick=function(){localStorage.setItem("remCount",String(Math.max(1,remCount()-1))),remApply()}),cntPlus&&(cntPlus.onclick=function(){localStorage.setItem("remCount",String(Math.min(REM_MAX,remCount()+1))),remApply()});var slotAdd=$id("slotAdd");slotAdd&&(slotAdd.onclick=function(){var a=remSlots();if(!(a.length>=REM_MAX)){var last=a[a.length-1]||{h:8,m:0},mins=Math.min(REM_WIN_E,60*last.h+last.m+180);a.push({h:Math.floor(mins/60),m:mins%60}),localStorage.setItem("reminderSlots",JSON.stringify(a)),localStorage.setItem("remCount",String(a.length)),remPaint(),setTimeout(function(){try{pushReminderToShell()}catch(e){}},0)}});var st=$id("alarmState");if(st&&window.Android&&window.Android.alarmState){var txt,parts=String(window.Android.alarmState()||"").split("|");if("off"===parts[0])txt="التذكير متوقف.";else if("lost"===parts[0])txt="التذكير مفتوح لكن لا موعد محفوظ في النظام، أعد تشغيل المفتاح.";else{var cnt=parseInt(parts[4]||"1",10);txt="المواعيد محفوظة في النظام: "+ar(cnt)+(1===cnt?" إشعار":" إشعارات")+" في اليوم، أولها "+remTimeText({h:parseInt(parts[1],10)||0,m:parseInt(parts[2],10)||0}),txt+="0"===parts[3]?" (منبّه غير دقيق: الدقة الكاملة غير مسموحة من إعدادات الهاتف).":" (منبّه دقيق)."}st.textContent=txt}var hi=hijriInfo(1);if(hi&&hi[0]){var hn=$id("hijriNote"),cal=window.Android&&window.Android.calendarName?window.Android.calendarName():"تقويم محسوب";hn.textContent="التاريخ الهجري اليوم: "+ar(hi[0][1])+" "+HIJRI_MONTHS[hi[0][0]-1]+" — تقويم "+cal+". وهو تقويم محسوب لا رؤية محلية، فقد يختلف يومًا."}var trm=$id("testRemind");trm&&(trm.onclick=function(){var note=$id("testRemindNote");window.Android&&window.Android.testNotification?(pushReminderToShell(),window.Android.testNotification(),note.textContent="أُرسل إشعار اليوم. اضغط عليه: لازم يفتح العنصر نفسه."):note.textContent="هذا الاختبار يعمل داخل التطبيق فقط."});var appUpdBtn=document.querySelector("#view [data-appupd]");appUpdBtn&&(appUpdBtn.onclick=function(e){e.preventDefault(),appUpdOpen()});var updOpen=$id("updOpen");updOpen&&(updOpen.onclick=function(){push(updateView,"التحديث")}),updPaintBadge(),$id("tRemind").onclick=function(){var now=!reminderOn();localStorage.setItem("reminderOn",now?"1":"0"),this.classList.toggle("on",now),this.setAttribute("aria-checked",String(now)),$id("remindBox").hidden=!now,setTimeout(function(){try{pushReminderToShell()}catch(e){}},0)},Array.prototype.forEach.call(view.querySelectorAll("[data-layout-pick]"),function(b){b.onclick=function(){localStorage.setItem("layout",b.dataset.layoutPick),applyLayout(),Array.prototype.forEach.call(view.querySelectorAll("[data-layout-pick]"),function(x){x.classList.toggle("sel",x===b)})}}),Array.prototype.forEach.call(view.querySelectorAll("[data-mode-pick]"),function(b){b.onclick=function(){localStorage.setItem("mode",b.dataset.modePick),applyMode(),Array.prototype.forEach.call(view.querySelectorAll("[data-mode-pick]"),function(x){x.classList.toggle("sel",x===b)})}}),Array.prototype.forEach.call(view.querySelectorAll("[data-theme-pick]"),function(b){b.onclick=function(){localStorage.setItem("theme",b.dataset.themePick),applyTheme(),Array.prototype.forEach.call(view.querySelectorAll("[data-theme-pick]"),function(x){x.classList.toggle("sel",x===b)});var d=$id("thDesc");d&&(d.textContent=THEMENAME[b.dataset.themePick]||"")}}),[["dSanad","Sanad"],["dSharh","Sharh"],["dTakhrij","Takhrij"],["dDalil","Dalil"]].forEach(function(p){var el=$id(p[0]);el&&(el.onclick=function(){var on="1"===localStorage.getItem("def"+p[1]);localStorage.setItem("def"+p[1],on?"0":"1"),this.classList.toggle("on",!on),this.setAttribute("aria-checked",String(!on))})});var tn=$id("tNight");tn&&(tn.onclick=function(){var night="night"===currentMode();localStorage.setItem("mode",night?"day":"night"),applyMode(),this.classList.toggle("on",!night),this.setAttribute("aria-checked",String(!night))}),function(){function tpApply(id){var hs=document.querySelector('[data-tp-h="'+id+'"]'),ms=document.querySelector('[data-tp-m="'+id+'"]'),am=document.querySelector('[data-tp-ap="'+id+':am"]');if(hs&&ms&&am){var h12=+hs.value,isAm=am.classList.contains("sel"),v=mushafRem(id);v.h=h12%12+(isAm?0:12),v.m=+ms.value,mushafRemSet(id,v);try{ptPush()}catch(e){}}}[["tKahf","kahf"],["tMulk","mulk"]].forEach(function(pr){var el=document.getElementById(pr[0]);el&&(el.onclick=function(){var v=mushafRem(pr[1]);v.on=!v.on,mushafRemSet(pr[1],v),this.classList.toggle("on",v.on),this.setAttribute("aria-checked",String(v.on));try{ptPush()}catch(e){}})}),Array.prototype.forEach.call(view.querySelectorAll("[data-tp-h],[data-tp-m]"),function(sel){sel.onchange=function(){tpApply(sel.dataset.tpH||sel.dataset.tpM)}}),Array.prototype.forEach.call(view.querySelectorAll("[data-tp-ap]"),function(b){b.onclick=function(){var parts=b.dataset.tpAp.split(":"),id=parts[0],am="am"===parts[1],a1=document.querySelector('[data-tp-ap="'+id+':am"]'),p1=document.querySelector('[data-tp-ap="'+id+':pm"]');a1&&a1.classList.toggle("sel",am),p1&&p1.classList.toggle("sel",!am),tpApply(id)}})}();var tb=$id("tBold");function applyFs(v){v=Math.min(32,Math.max(15,v)),document.documentElement.style.setProperty("--fs",v+"px"),localStorage.setItem("fs",v),$id("fsLabel").textContent=ar(v)+" بكسل"}tb&&(tb.onclick=function(){var now=!currentBold();localStorage.setItem("bold",now?"1":"0"),applyBold(),this.classList.toggle("on",now),this.setAttribute("aria-checked",String(now))}),$id("tTashkeel").onclick=function(){!function(btn){var now=!showTashkeel();localStorage.setItem("tashkeel",now?"1":"0"),btn&&(btn.classList.toggle("on",now),btn.setAttribute("aria-checked",String(now)));try{window.ADHKAR&&adhApplyTk()}catch(e){}try{stack.length&&stack[stack.length-1].fn()}catch(e){}}(this)},$id("fPlus").onclick=function(){applyFs(parseFloat(localStorage.getItem("fs")||"20")+1)},$id("fMinus").onclick=function(){applyFs(parseFloat(localStorage.getItem("fs")||"20")-1)}}

function notifDiagHTML(){return'<div class="row set"><div><div class="sett">تشخيص الإشعارات</div><div class="setsub">بيقرا الحالة من الجهاز: مواعيد التنبيه، وآخر مرة تنبيه اشتغل فعلًا.</div><div class="fontchips" style="margin-top:8px"><button class="fontchip" id="ndRefresh">اقرأ الحالة</button><button class="fontchip" id="ndTest">جرّب إشعار بعد دقيقة</button><button class="fontchip" id="ndBatt">خلّي النظام ما يقفلش التنبيهات</button><button class="fontchip" id="ndDnd">خلّي الإشعارات تتخطى الصامت</button></div><div class="note" id="ndNote"></div></div></div>'}

function notifDiagWire(){var b=document.getElementById("ndRefresh");if(b){var t=document.getElementById("ndTest"),n=document.getElementById("ndNote"),hhmm=function(ms){if(!ms)return"—";var d=new Date(ms);return ar(d.getHours())+":"+ar(("0"+d.getMinutes()).slice(-2))},read=function(){var d=null;try{window.Android&&window.Android.notifDiag&&(d=JSON.parse(window.Android.notifDiag()||"{}"))}catch(e){d=null}if(d&&d.sdk){var slots=[];try{slots=JSON.parse(d.slots||"[]")}catch(e){slots=[]}var lines=[];lines.push("التنبيهات: "+(d.enabled?"مفعّلة":"مقفولة")),lines.push("المواعيد: "+(slots.length?slots.map(function(x){return ar(x.h)+":"+ar(("0"+x.m).slice(-2))}).join(" · "):"—")),lines.push("المواعيد المسجلة: "+ar(d.alarms||0)+" منبّه"),lines.push("أقرب موعد: "+hhmm(d.nextAt)),lines.push("آخر موعد اتسجل: "+hhmm(d.at0)),lines.push("آخر تنبيه اشتغل فعلًا: "+(d.lastFire?hhmm(d.lastFire)+" (موعد "+ar(d.lastSlot)+")":"ولا مرة")),lines.push("الإشعارات مسموحة: "+(d.notifOn?"أيوه":"لأ")),lines.push("قناة الإشعار: "+(d.channel?"موجودة":"مش موجودة")+(d.importance>=0?" · أهميتها "+ar(d.importance):"")),lines.push("المنبّه المضبوط: "+(d.exact?"متاح":"مرفوض")),lines.push("نسخة التطبيق: "+ar(appInstalledCode()||0)+" · نسخة السيرفر: "+ar(appSiteCode()||0)+(appNewer()?" — فيه أحدث":" — محدّث")),lines.push("وضع الصوت: "+({0:"صامت",1:"اهتزاز",2:"عادي"}[d.ringer]||"مش معروف")),lines.push("عدم الإزعاج: "+({1:"مقفول",2:"الأولوية فقط",3:"بدون مقاطعة",4:"المنبهات فقط"}[d.dnd]||"مقفول")),lines.push("صلاحية تخطّي الصامت: "+(d.policy?"ممنوحة":"مش ممنوحة")),lines.push("أندرويد: "+ar(d.sdk));var bat=null;try{window.Android&&window.Android.batteryInfo&&(bat=JSON.parse(window.Android.batteryInfo()||"{}"))}catch(e){bat=null}bat&&bat.sdk&&lines.push("مستثنى من توفير البطارية: "+(bat.ignoring?"أيوه":"لأ — ده بيسقّط التنبيهات")),n&&(n.innerHTML=lines.map(esc).join("<br>"))}else n&&(n.textContent="التشخيص ده بيشتغل جوه التطبيق بس.")};b.onclick=read;var dd=document.getElementById("ndDnd");dd&&(dd.onclick=function(){try{window.Android&&window.Android.askDnd&&window.Android.askDnd()}catch(e){}n&&(n.textContent="فعّل «المكتبة الشاملة» في قايمة صلاحية عدم الإزعاج، وبعدها ارجع واقرأ الحالة تاني.")});var bt=document.getElementById("ndBatt");bt&&(bt.onclick=function(){try{window.Android&&window.Android.askBattery&&window.Android.askBattery()}catch(e){}n&&(n.textContent="اختار «سماح» في الشاشة اللي هتفتح، وبعدها ارجع واقرأ الحالة تاني.")}),t&&(t.onclick=function(){try{window.Android&&window.Android.testAlarmIn&&window.Android.testAlarmIn(60)}catch(e){}n&&(n.textContent="اتسجل تنبيه حقيقي بعد دقيقة، بنفس مسار التنبيه اليومي. اقفل الشاشة وسيبه.")}),read()}}

function soundTune(){var st=null;try{window.Android&&window.Android.toneSettings&&(st=JSON.parse(window.Android.toneSettings()||"{}"))}catch(e){st=null}return st&&"number"==typeof st.vol||(st={vol:70,loud:!1,uri:""}),st}

function soundTuneHTML(){var st=soundTune(),app=!(!window.Android||!window.Android.setToneSettings);return'<div class="row set"><div><div class="sett">مستوى صوت الإشعار</div><div class="setsub">اضبط معاينة النغمة هنا. مستوى الإشعار الفعلي من مستوى صوت الهاتف؛ الصفر هنا يكتم التنبيه.</div><div class="volrow"><input id="volRange" class="volrange" type="range" min="0" max="100" step="5" value="'+st.vol+'" aria-label="مستوى صوت الإشعار"><span class="volval" id="volVal">'+ar(st.vol)+'٪</span></div><div class="fontchips" style="margin-top:8px"><button class="fontchip" id="volTry">جرّب الصوت</button></div></div></div><div class="row set"><div class="setrow"><div><div class="sett">الصوت في الوضع الصامت</div><div class="setsub">لو شغّال، التنبيه بيصوّت والموبايل على صامت أو اهتزاز. لو مقفول، بيسكت زي أي إشعار.</div></div><button id="loudSw" class="switch'+(st.loud?" on":"")+'" role="switch" aria-checked="'+(st.loud?"true":"false")+'"><span></span></button></div></div><div class="note" id="soundNote">'+(app?"«جرّب الصوت» لسماع النغمة. في الوضع الصامت القناة تستخدم مسار المنبّه لو مفعّل؛ عدم الإزعاج يفضل خاضع لإعدادات الهاتف.":"مستوى الصوت والوضع الصامت بيشتغلوا جوه التطبيق بس.")+"</div>"}

function bindSoundTune(){var r=document.getElementById("volRange");if(r){var lab=document.getElementById("volVal"),swi=document.getElementById("loudSw"),tryBtn=document.getElementById("volTry");r.oninput=paint,r.onchange=function(){paint(),save()},swi&&(swi.onclick=function(){var on=!swi.classList.contains("on");swi.classList.toggle("on",on),swi.setAttribute("aria-checked",on?"true":"false"),save()}),tryBtn&&(tryBtn.onclick=function(){var st=soundTune();try{window.Android&&window.Android.previewToneVol&&window.Android.previewToneVol(st.uri||"",val(),isLoud())}catch(e){}}),paint()}function val(){var v=parseInt(r.value,10);return isNaN(v)?0:v}function isLoud(){return!(!swi||!swi.classList.contains("on"))}function paint(){lab&&(lab.textContent=ar(val())+"٪")}function save(){try{window.Android&&window.Android.setToneSettings&&window.Android.setToneSettings(val(),isLoud())}catch(e){}}}

function toneName(key){return"pre"===key?"نغمة إشعارات الصلاة":"نغمة التذكير اليومي"}

function toneInfoCached(key){try{return JSON.parse(localStorage.getItem("tone_cache")||"{}")[key]||null}catch(e){return null}}

function toneInfoCacheSet(key,st){try{var c=JSON.parse(localStorage.getItem("tone_cache")||"{}");c[key]=st,localStorage.setItem("tone_cache",JSON.stringify(c))}catch(e){}}

function toneInfo(key){try{if(window.Android&&window.Android.toneInfo)return JSON.parse(window.Android.toneInfo(key)||"{}")}catch(e){}return null}

function toneRowHTML(key){var sub,st=toneInfoCached(key);return sub=window.Android&&window.Android.listTones?st&&st.custom?"نغمة من جهازك: "+(st.title||"بدون اسم"):"نغمة الجهاز الافتراضية":"يشتغل جوه التطبيق بس",'<div class="row lv" data-tonekey="'+key+'"><div class="lvmain"><span class="lvt">'+toneName(key)+'</span><span class="lvs" data-tonesub="'+key+'">'+esc(sub)+'</span></div><span class="chev">‹</span></div>'}

function toneRowsRefresh(){window.Android&&window.Android.toneInfo&&["daily","adhkar"].forEach(function(key){setTimeout(function(){var st=null;try{st=JSON.parse(window.Android.toneInfo(key)||"{}")}catch(e){st=null}if(st){toneInfoCacheSet(key,st);var el=document.querySelector('[data-tonesub="'+key+'"]');if(el){var sub=st.custom?"نغمة من جهازك: "+(st.title||"بدون اسم"):"نغمة الجهاز الافتراضية";el.textContent!==sub&&(el.textContent=sub)}}},0)})}

function bindToneRows(){Array.prototype.forEach.call(view.querySelectorAll("[data-tonekey]"),function(el){el.onclick=function(){push(function(){toneView(el.getAttribute("data-tonekey"))},toneName(el.getAttribute("data-tonekey")))}})}

function toneView(key){if(setTitle(toneName(key)),setBack(!0),window.Android&&window.Android.listTones){var st=toneInfo(key)||{},list=[];try{list=JSON.parse(window.Android.listTones()||"[]")}catch(e){list=[]}var html="";list.length?(html+='<div class="rows">',html+=row('data-toneuri="" data-tonetitle=""',"نغمة الجهاز الافتراضية","بلا اختيار",st.custom?null:"✓","lvbook"),list.forEach(function(o){html+=row('data-toneuri="'+esc(o.u||"")+'" data-tonetitle="'+esc(o.t||"")+'"',esc(o.t||""),"",st.uri&&st.uri===o.u?"✓":null,"lvbook")}),html+="</div>"):html+='<div class="note">جهازك ما رجّعش أي نغمة. تختار من إعدادات النظام.</div>',html+='<div class="rows"><div class="row lv" data-tonesys="1"><div class="lvmain"><span class="lvt">فتح إعدادات النظام</span><span class="lvs">تختار النغمة من قايمة الجهاز نفسها</span></div><span class="chev">‹</span></div></div><div class="note" id="toneNote">دوس على أي نغمة تسمعها وتتختار.</div>',view.innerHTML=html;Array.prototype.forEach.call(view.querySelectorAll("[data-toneuri]"),function(el){el.onclick=function(){var u=el.getAttribute("data-toneuri")||"",t=el.getAttribute("data-tonetitle")||"",res={};try{res=JSON.parse((u?window.Android.setTone(key,u,t):window.Android.clearTone(key))||"{}")}catch(e){res={}}if(u&&window.Android.previewTone)try{window.Android.previewTone(u)}catch(e){}toneView(key);var n=document.getElementById("toneNote");n&&(u?res&&!1===res.ok?n.textContent="الجهاز رفض النغمة دي. اختار نغمة تانية، أو غيّرها من إعدادات النظام من تحت.":n.textContent="اتظبطت: "+t+".":n.textContent="رجعت لنغمة الجهاز الافتراضية.")}}),Array.prototype.forEach.call(view.querySelectorAll("[data-tonesys]"),function(el){el.onclick=function(){window.Android.openChannelSettings&&window.Android.openChannelSettings(key)}})}else view.innerHTML='<div class="rows"><div class="note">تغيير النغمة يشتغل جوه التطبيق بس.</div></div>'}

/* ===== مكان القراءة: الكتاب + الحديث + الصفحة + الموضع =====
   المحفوظ بيتخزن في localStorage زي باقي المحفوظات، فبيفضل بعد قفل التطبيق
   وبعد أي تحديث محتوى (التحديث بيبدّل ملفات الواجهة بس، مش بيانات المتصفح). */
function placeY(){try{return Math.max(0,Math.round(window.scrollY||document.documentElement.scrollTop||(view&&view.scrollTop)||0))}catch(e){return 0}}
function placeSeg(bk,d){try{var st=(bk&&bk.start)||0;return Math.floor((d-st)/SEGN)}catch(e){return 0}}
function placePage(bk,d){return placeSeg(bk,d)+1}
function placeRestore(y){y=+y||0;if(y<40)return;var ms=[80,260,600,1200];for(var i=0;i<ms.length;i++){(function(t){setTimeout(function(){try{var max=(document.documentElement.scrollHeight||0)-(window.innerHeight||0);if(max<=0)return;window.scrollTo(0,Math.min(y,max))}catch(e){}},t)})(ms[i])}}


/* ===== المعنى العام: بيتحمّل عند فتح الحديث بس، وبيتخزن بعد أول مرة =====
   ملفات معنى/<book>.js فيها window.SIDNA_MEANING = {"<book>:<رقم>": "النص"}.
   مفيش أي تحميل وقت فتح التطبيق: أول ما تفتح حديث في كتاب، بيتحمّل ملف الكتاب
   ده مرة واحدة ويتخزن، والزرار بيظهر بس لو فيه نص للحديث ده. */
function meaningKey(bk,d){return bk.id+":"+String(d-(bk.start||0))}
function meaningAltKey(bk,d){return bk.id+":"+String(NUMS[d]||HNO[d]||d)}
function meaningPick(bk,d,entry){if(!entry)return null;var map=entry.m||entry,mode=entry.mode||"n";var k1=meaningKey(bk,d),k2=meaningAltKey(bk,d);if(mode==="d"){return map[k1]||null}return map[k2]||null}
function meanVer(){try{var cv=localStorage.getItem("content_ver");if(cv)return String(cv)}catch(e){}try{var s=JSON.parse(localStorage.getItem("upd_site")||"null");if(s&&s.content&&s.content.version)return String(s.content.version)}catch(e){}try{var r=JSON.parse(localStorage.getItem("upd_applied_hashes")||"null");if(r&&r.content)return String(r.content)}catch(e){}return "?"}
function meanKey(book){return "mean:"+book+":"+meanVer()}
function meanPrune(book,keep){try{var pre="mean:"+book+":";for(var i=localStorage.length-1;i>=0;i--){var k=localStorage.key(i);if(k&&k.indexOf(pre)===0&&k!==keep)localStorage.removeItem(k)}}catch(e){}}
/* ===== كاش المعنى العام: طبقتين =====
   ١) localStorage: آخر الكتب اللي اتقريت بس، بحد أقصى MEAN_BUDGET حرف — القراية منه فورية (sync).
   ٢) CacheStorage: كل الكتب اللي اتقرت قبل كده، من غير سقف ٥ ميجا — القراية منه promise سريع من غير نت.
   ٣) لو الاتنين فاضيين: تحميل الملف من الموقع زي الأول.
   الكتب القديمة اللي متخزنة عند المستخدم بتتنقل لـCacheStorage أول مرة، فمفيش كتاب هيتحمّل تاني. */
var MEAN_BUDGET=2500000;
function meanLru(){try{var a=JSON.parse(localStorage.getItem("mean_lru")||"[]");return Object.prototype.toString.call(a)==="[object Array]"?a:[]}catch(e){return[]}}
function meanLruSave(a){try{localStorage.setItem("mean_lru",JSON.stringify(a.slice(0,40)))}catch(e){}}
function meanTouch(book){try{var a=meanLru().filter(function(x){return x!==book});a.unshift(book);meanLruSave(a)}catch(e){}}
function meanUsage(){var n=0;try{for(var i=0;i<localStorage.length;i++){var k=localStorage.key(i);if(k&&k.indexOf("mean:")===0)n+=k.length+(localStorage.getItem(k)||"").length}}catch(e){}return n}
/* يفضّي أقدم الكتب لحد ما الاستخدام يرجع تحت السقف، وبيشيل أي نسخة قديمة من المحتوى */
function meanEvict(protect){
  try{
    var v=meanVer(),live={};
    var a=meanLru();
    a.forEach(function(b){live["mean:"+b+":"+v]=1});
    for(var i=localStorage.length-1;i>=0;i--){var k=localStorage.key(i);
      if(k&&k.indexOf("mean:")===0&&k!==protect&&(!live[k]||k.slice(-v.length-1)!==":"+v))localStorage.removeItem(k)}
    var order=meanLru().filter(function(b){return "mean:"+b+":"+v!==protect});
    var n=0;
    while(meanUsage()>MEAN_BUDGET&&n<order.length){localStorage.removeItem("mean:"+order[order.length-1-n]+":"+v);n++}
    if(n){meanLruSave(meanLru().slice(0,Math.max(0,meanLru().length-n)))}
  }catch(e){}
}
function meanStore(book,obj){
  var txt=JSON.stringify(obj);
  meanTouch(book);
  try{localStorage.setItem(meanKey(book),txt);meanPrune(book,meanKey(book))}
  catch(e){meanEvict(meanKey(book));try{localStorage.setItem(meanKey(book),txt);meanPrune(book,meanKey(book))}catch(e2){}}
  meanEvict(meanKey(book));
}
function meaningCached(book){try{var r=localStorage.getItem(meanKey(book));if(!r)return null;var o=JSON.parse(r);meanTouch(book);return o}catch(e){return null}}
/* الطبقة التانية: CacheStorage (لو متاح). أي فشل هنا بيرجع null وبنكمل عادي. */
function meanCacheName(){return "sidna-mean-"+meanVer()}
function meanCacheOpen(){
  try{
    if(!window.caches||!caches.open)return Promise.resolve(null);
    var cur=meanCacheName();
    try{caches.keys().then(function(ks){ks.forEach(function(k){if(k.indexOf("sidna-mean-")===0&&k!==cur){try{caches.delete(k)}catch(e){}}})})}catch(e){}
    return caches.open(cur).catch(function(){return null});
  }catch(e){return Promise.resolve(null)}
}
/* لو CacheStorage مش بيرد (زي صفحة file:// في WebView) منستناهوش: بعد MEAN_WAIT مللي ثانية بنكمل بالنت */
function meanWait(p,ms){return Promise.race([p,new Promise(function(res){setTimeout(function(){res(null)},ms)})])}
function meanCacheGet(book){
  var p=meanCacheOpen().then(function(c){
    if(!c)return null;
    return c.match("/mean/"+book).then(function(r){return r?r.json():null}).catch(function(){return null});
  }).catch(function(){return null});
  return meanWait(p,800);
}
function meanCachePut(book,obj){
  try{
    meanCacheOpen().then(function(c){
      if(!c)return null;
      try{return c.put("/mean/"+book,new Response(JSON.stringify(obj),{headers:{"Content-Type":"application/json"}})).catch(function(){})}catch(e){return null}
    }).catch(function(){return null});
  }catch(e){}
}
/* نقل الكتب المتخزنة قبل التحديث لـCacheStorage مرة واحدة */
function meanMigrate(){
  try{
    var v=meanVer();
    if(localStorage.getItem("mean_mig")===v)return;
    localStorage.setItem("mean_mig",v);
    var found=[],i,k;
    for(i=0;i<localStorage.length;i++){k=localStorage.key(i);
      if(k&&k.indexOf("mean:")===0&&k.slice(-v.length-1)===":"+v)found.push([k.slice(5,k.length-v.length-1),k])}
    if(!found.length)return;
    var lru=meanLru();
    found.forEach(function(p){
      try{var o=JSON.parse(localStorage.getItem(p[1])||"null");if(o)meanCachePut(p[0],o)}catch(e){}
      if(lru.indexOf(p[0])<0)lru.push(p[0]);
    });
    meanLruSave(lru);
    meanEvict(null);
  }catch(e){}
}
var CVP=null;
function cvReady(){
  if(CVP) return CVP;
  var stored=null; try{stored=localStorage.getItem("content_ver")}catch(e){}
  var p=fetch("version.json",{cache:"no-cache"}).then(function(r){return r.json()}).then(function(j){
    var cv=j&&j.content&&j.content.version;
    if(cv){ var cvn=String(cv); try{ var oldv=localStorage.getItem("content_ver"); if(oldv&&oldv!==cvn){ for(var i=localStorage.length-1;i>=0;i--){ var kk=localStorage.key(i); if(kk&&kk.indexOf("mean:")===0)localStorage.removeItem(kk); } } localStorage.setItem("content_ver",cvn); }catch(e){} return cvn; }
    return stored;
  }).catch(function(){return stored});
  if(stored){ CVP=Promise.resolve(stored); p.then(function(){},function(){}); return CVP; }
  CVP=Promise.race([p,new Promise(function(res){setTimeout(function(){res(null)},6000)})]);
  return CVP;
}
try{ cvReady(); }catch(e){}
function meaningLoad(book){
  return cvReady().then(function(){
  var c=meaningCached(book); if(c) return c;
  meanMigrate();
  return meanCacheGet(book).then(function(hit){
    if(hit){ meanStore(book,hit); return hit; }
    return loadJS("meaning/"+book+".js").then(function(){
      var m=(window.SIDNA_MEANING||{}); var mode=(window.SIDNA_MEANING_MODE||"n"); var out={},k;
      for(k in m){ if(Object.prototype.hasOwnProperty.call(m,k)&&k.indexOf(book+":")===0) out[k]=m[k]; }
      var obj={mode:mode,m:out};
      meanStore(book,obj); meanCachePut(book,obj);
      try{window.SIDNA_MEANING=null;window.SIDNA_MEANING_MODE=null}catch(e){}
      return obj;
    },function(){return null});
  });
  });
}
function meaningMount(bk,d){
  var host=document.querySelector("#view .hadith"); if(!host) return;
  var key=meaningKey(bk,d);
  /* المفتاح بقى رقم الحديث في الترتيب العام (d) لأنه فريد في كل الكتب.
     والكتب القديمة اللي اتكتبت بأرقام الصفحات (رياض، القدسية، النووية) بتتقري
     بمفتاح تاني كبديل، فمفيش أي كتاب منشور بيتأثر. */
  /* مفيش زرار خالص لو مفيش نص: العنصر بيتعمل أول ما النص يوصل */
  var show=function(txt){
    if(!txt) return;
    var cur=document.getElementById("meanBox");
    if(cur){ cur.parentNode&&cur.parentNode.removeChild(cur); }
    var h=document.querySelector("#view .hadith"); if(!h) return;
    var box=document.createElement("div"); box.className="meanbox"; box.id="meanBox";
    var btn=document.createElement("button"); btn.type="button"; btn.className="meanbtn"; btn.id="meanBtn";
    btn.textContent="المعنى العام"; btn.setAttribute("aria-expanded","false");
    var body=document.createElement("div"); body.className="meantxt"; body.id="meanTxt"; body.hidden=true;
    body.textContent=txt;
    btn.onclick=function(){ body.hidden=!body.hidden; btn.setAttribute("aria-expanded",body.hidden?"false":"true"); };
    box.appendChild(btn); box.appendChild(body);
    var acts=h.querySelector(".t-actions");
    if(acts) h.insertBefore(box,acts); else h.appendChild(box);
  };
  var c=meaningCached(bk.id);
  if(c){ var hit=meaningPick(bk,d,c); if(hit) show(hit); return; }
  meaningLoad(bk.id).then(function(map){ var hit=meaningPick(bk,d,map); if(hit) show(hit); });
}

/* ===== حفظ الموضوعات =====
   زرار «حفظ ★» كان في شاشة الحديث بس. كل صفحة موضوع في المكتبة (تفسير، فقه،
   عقيدة وشبهاتها، قصص الأنبياء، الآثار، السيرة، حصن المسلم) بقى فيها الزرار،
   وبتتحفظ في نفس قائمة المحفوظات بنفس الشكل ونفس السلوك: نجمة بتشيله،
   والضغط على السطر بيفتحه تاني من نفس المكان. */
var SAVEDTOP = [];
try { SAVEDTOP = JSON.parse(localStorage.getItem('saved_topics') || '[]') || []; } catch (e) { SAVEDTOP = []; }
if (!(SAVEDTOP instanceof Array)) SAVEDTOP = [];
function savedTopWrite() { try { localStorage.setItem('saved_topics', JSON.stringify(SAVEDTOP)); } catch (e) { } }
function savedTopKey(o) {
  return String(o.sec || '') + '|' + String(o.k || '') + '|' + String(o.d == null ? '' : o.d) + (o.i == null ? '' : '|' + o.i);
}
function savedTopHas(k) { for (var i = 0; i < SAVEDTOP.length; i++) if (SAVEDTOP[i] && SAVEDTOP[i].key === k) return true; return false; }
function savedTopRemove(k) {
  for (var i = 0; i < SAVEDTOP.length; i++) if (SAVEDTOP[i] && SAVEDTOP[i].key === k) { SAVEDTOP.splice(i, 1); savedTopWrite(); return true; }
  return false;
}
function savedTopToggle(k, o) {
  if (savedTopRemove(k)) return false;
  var e = { key: k, sec: o.sec || '', k: o.k || '', d: o.d, t: o.t || '', s: o.s, a: o.a, i: o.i, br: o.br || '', note: o.note || '', at: Date.now() };
  if (o.o) e.o = o.o;
  SAVEDTOP.push(e);
  if (SAVEDTOP.length > 300) SAVEDTOP = SAVEDTOP.slice(SAVEDTOP.length - 300);
  savedTopWrite(); return true;
}
var SAVED_SEC = { sunna: 'السنة', tafsir: 'التفسير', fiqh: 'الفقه', aqeedah: 'العقيدة', qasas: 'قصص الأنبياء', athar: 'الآثار', sira: 'السيرة', seerah: 'السيرة', adhkar: 'حصن المسلم' };
function savedSecName(s) { return SAVED_SEC[s] || 'المكتبة'; }
/* صفحات العقيدة والقصص والآثار بتبلّغ عن نفسها بـ «سيرة» ساعات، فبنعرف القسم
   من صيغة المعرّف: aq- للعقيدة، qasas- للقصص، athar- للآثار */
function savedSecOf(o) {
  var id = String(o && o.d == null ? '' : o.d);
  if (/^aq-/.test(id)) return 'aqeedah';
  if (/^qasas-/.test(id)) return 'qasas';
  if (/^athar-/.test(id)) return 'athar';
  return (o && o.sec) || 'sira';
}
/* الفرع اللي فيه السجل: بيتحفظ مع الموضوع عشان الرجوع يفتح الفرع الصح */
function savedBranchOf(sec, id) {
  var T = window.TREEEV || {};
  for (var b in T) {
    var recs = T[b] || [];
    for (var i = 0; i < recs.length; i++) if (recs[i] && String(recs[i].id) === String(id)) return b;
  }
  return '';
}
var SAVETOP = null;
function curTitle() { var t = document.getElementById('title'); return t ? (t.textContent || '') : ''; }
function saveTopText() {
  var v = document.getElementById('view'); if (!v) return '';
  var el = v.querySelector('.qayah') || v.querySelector('#htxt') || v.querySelector('.sevbody') || v.querySelector('.inctxt');
  if (!el) { var qb = v.querySelectorAll('.qblock .qbody'); el = qb.length > 1 ? qb[1] : qb[0]; }
  var s = el ? (el.textContent || '') : '';
  s = s.replace(/\s+/g, ' ').trim();
  return s.length > 110 ? s.slice(0, 110) : s;
}
function saveTopNote(o) {
  if (!o || !o.k) return;
  if (o.k === 'h') { SAVETOP = null; saveTopPaint(); return; }   /* الحديث ليه زرّاره في مكانه */
  var sec = savedSecOf(o);
  SAVETOP = {
    sec: sec, k: o.k, d: o.d, t: o.t || '', s: o.s, a: o.a, i: o.i,
    br: (o.k === 'v' || o.k === 'w') ? savedBranchOf(sec, o.d) : '', o: o.o, title: curTitle()
  };
  saveTopPaint();
}
function saveTopPaint() {
  var v = document.getElementById('view'); if (!v) return;
  var old = document.getElementById('saveTopBar');
  var t = SAVETOP;
  if (t && t.title !== undefined && t.title !== curTitle()) t = SAVETOP = null;
  if (!t || v.querySelector('#saveBtn') || v.querySelector('[data-own-save]')) {
    if (old && old.parentNode) old.parentNode.removeChild(old);
    return;
  }
  var key = savedTopKey(t), on = savedTopHas(key), label = on ? 'محفوظ ★' : 'حفظ ★';
  if (!old) {
    old = document.createElement('div');
    old.id = 'saveTopBar';
    old.className = 't-actions topsave';
    old.innerHTML = '<button type="button" id="saveTopicBtn" data-topic-save="1">' + label + '</button>';
    old.querySelector('button').onclick = saveTopClick;
    v.appendChild(old);
  }
  old.setAttribute('data-key', key);
  var b = old.querySelector('button');
  if (b) { b.textContent = label; b.className = on ? 'onsave' : ''; }
}
function saveTopClick(ev) {
  if (ev && ev.stopPropagation) ev.stopPropagation();
  var t = SAVETOP; if (!t) return;
  var on = savedTopToggle(savedTopKey(t), {
    sec: t.sec, k: t.k, d: t.d, t: t.t, s: t.s, a: t.a, i: t.i, br: t.br, o: t.o, note: saveTopText()
  });
  var b = document.getElementById('saveTopicBtn');
  if (b) { b.textContent = on ? 'محفوظ ★' : 'حفظ ★'; b.className = on ? 'onsave' : ''; }
}
/* حصن المسلم مابيبلّغش عن صفحته زي باقي الصفحات، فبنعرف الباب من الشاشة نفسها */
function saveTopSync() {
  var v = document.getElementById('view'); if (!v) return;
  if (!v.querySelector('#saveBtn') && !v.querySelector('[data-own-save]')) {
    var ad = v.querySelector('.adhlist[data-adhchapter]');
    if (ad) {
      var id = ad.getAttribute('data-adhchapter');
      var h1 = v.querySelector('.adhhead .t-h1');
      var tt = h1 ? (h1.textContent || '').trim() : curTitle();
      if (!SAVETOP || SAVETOP.sec !== 'adhkar' || String(SAVETOP.d) !== String(id)) {
        SAVETOP = { sec: 'adhkar', k: 'a', d: id, t: tt || 'أذكار', title: curTitle() };
      }
    }
  }
  saveTopPaint();
}
/* فتح موضوع محفوظ: كل نوع بيرجع لصفحته هو */
function savedOpenAq(e) {
  aqFlat(function (all) {
    var rec = null, obj = false;
    for (var i = 0; i < all.length; i++) {
      if (all[i] && all[i].rec && String(all[i].rec.id) === String(e.d)) { rec = all[i].rec; obj = !!all[i].obj; break; }
    }
    if (!rec) return;
    push(function () { obj ? aqObjectionView(rec) : aqArticleQuestions(rec); }, e.t || '');
  });
}
function savedOpenTree(sec, e) {
  var go = function (ev) {
    if (!ev) return;
    if (e.k === 'w' && (ev.sections || [])[e.i]) return push(function () { seerahSection(ev, e.i); }, e.t || '');
    return push(function () { seerahEvent(ev); }, ev.title || '');
  };
  if (sec === 'sira' || sec === 'seerah') {
    var ev0 = siraEventById(e.d);
    if (ev0) return go(ev0);
    return loadSeerah().then(function () { go(siraEventById(e.d)); }, function () { go(null); });
  }
  loadTreeManifest().then(function () {
    var d = treeDef(sec) || {}, B = d.branches || [], br = null, i;
    for (i = 0; i < B.length; i++) if (String(B[i].id) === String(e.br)) br = B[i];
    var tryLoad = function (b) {
      if (!b) return Promise.resolve(null);
      return loadTreeBranch(sec, b).then(function (recs) {
        var hit = null;
        (recs || []).forEach(function (r) { if (String(r.id) === String(e.d)) hit = r; });
        return hit;
      }, function () { return null; });
    };
    (br ? tryLoad(br) : Promise.resolve(null)).then(function (hit) {
      if (hit) return go(hit);
      var j = 0;
      var next = function () {
        if (j >= B.length) return go(null);
        tryLoad(B[j++]).then(function (r) { if (r) go(r); else next(); });
      };
      next();
    });
  });
}
function openSavedTopic(e) {
  if (!e) return;
  if (e.k === 'a') return push(function () { adhkarChapter(e.d); }, e.t || 'أذكار');
  if (e.k === 'q' && e.o) return push(function () { fiqhQ(e.o); }, 'مسألة');
  if (e.k === 't') return push(function () { tafsirSurah(+e.s, +e.a); }, e.t || 'التفسير');
  if (e.k === 'j') return savedOpenAq(e);
  if (e.k === 'v' || e.k === 'w' || e.k === 's') return savedOpenTree(e.sec || 'sira', e);
}
/* قائمة المحفوظات: الأماكن المحفوظة من الأحاديث + الموضوعات المحفوظة، بقائمة واحدة */
savedView = function () {
  setTitle('المحفوظات'); setBack(true);
  var ids = SAVED.slice().reverse();
  var total = ids.length + SAVEDTOP.length;
  var html = screenHead('المحفوظات', total
    ? ar(total) + (total === 1 ? ' مكان محفوظ' : ' أماكن محفوظة') + ' · دوس على النجمة تشيله'
    : '');
  if (!total) {
    view.innerHTML = html + '<div class="hint">مفيش مكان محفوظ لسه.<br>افتح حديث أو أي موضوع في المكتبة (فقه، تفسير، عقيدة، قصص، آثار، سيرة، أذكار) ودوس «حفظ ★» — وبترجع لنفس المكان من هنا.</div>';
    return;
  }
  var i;
  for (i = SAVEDTOP.length - 1; i >= 0; i--) {
    var e = SAVEDTOP[i]; if (!e) continue;
    html += '<div class="row hrow savedrow" data-topidx="' + i + '">' +
      '<div class="href"><span>' + esc(e.t || 'موضوع') + '</span>' +
      '<span class="grade">' + esc(savedSecName(e.sec)) + '</span></div>' +
      (e.note ? '<div class="hopen">«' + esc(e.note) + '…»</div>' : '') +
      '<button type="button" class="favdel" data-topdel="' + esc(e.key) + '" aria-label="شيل من المحفوظات">★</button>' +
      '</div>';
  }
  ids.forEach(function (d) {
    var m = SAVEDINFO[d] || SAVEDINFO[+d] || {};
    html += '<div class="row hrow savedrow" data-sdoc="' + d + '"><div class="href"><span>' + esc(m.t || 'حديث') + ' · حديث ' + esc(ar(savedNum(m.n || d))) + (m.p ? ' · صفحة ' + esc(ar(m.p)) : '') + '</span>' +
      (m.g ? '<span class="grade">' + esc(m.g) + '</span>' : '') + '</div>' +
      (m.o ? '<div class="hopen">«' + esc(m.o) + '…»</div>' : '') +
      '<button type="button" class="favdel" data-favdel="' + d + '" aria-label="شيل من المحفوظات">★</button></div>';
  });
  view.innerHTML = html;
  view.onclick = function (ev) {
    var del = ev.target.closest ? ev.target.closest('[data-topdel]') : null;
    if (del) { ev.preventDefault(); ev.stopPropagation(); savedTopRemove(del.getAttribute('data-topdel')); savedView(); return; }
    var fd = ev.target.closest ? ev.target.closest('[data-favdel]') : null;
    if (fd) { ev.preventDefault(); ev.stopPropagation(); toggleSave(+fd.getAttribute('data-favdel')); savedView(); return; }
    var tr = ev.target.closest ? ev.target.closest('[data-topidx]') : null;
    if (tr) { var e2 = SAVEDTOP[+tr.getAttribute('data-topidx')]; if (e2) openSavedTopic(e2); return; }
    var rw = ev.target.closest ? ev.target.closest('[data-sdoc]') : null;
    if (rw) {
      var sd = +rw.getAttribute('data-sdoc'), sm = SAVEDINFO[sd] || SAVEDINFO[+sd] || {};
      push(function () { hadithView(sd); placeRestore(sm.y); }, 'حديث');
    }
  };
};
/* الخطّافات: كل صفحة محتوى بتبلّغ عن نفسها بـ recPush، فبنعرف موضوعها من هناك */
var __recPush0 = recPush;
recPush = function (o) { __recPush0(o); try { saveTopNote(o); } catch (e) { } };
/* الشبهات وصفحات مقالات العقيدة مابتنادي recPush، فبناخدها من مكان فتحها */
var __aqObj0 = aqObjectionView;
aqObjectionView = function (rec) {
  var r = __aqObj0(rec);
  try {
    if (rec && rec.id) {
      SAVETOP = { sec: 'aqeedah', k: 'j', d: rec.id, t: rec.title || '', br: '', title: curTitle() };
      saveTopPaint();
    }
  } catch (e) { }
  return r;
};
var __aqArt0 = aqArticleQuestions;
aqArticleQuestions = function (rec) {
  var r = __aqArt0(rec);
  try {
    if (rec && rec.id && !(!(rec.sections || []).length && rec.question && rec.answer)) {
      SAVETOP = { sec: 'aqeedah', k: 'j', d: rec.id, t: rec.title || '', br: '', title: curTitle() };
      saveTopPaint();
    }
  } catch (e) { }
  return r;
};
/* الرجوع والتنقل بيقفلوا الموضوع السابق عشان الزرار مايفضلش على شاشة تانية */
var __push0 = push;
push = function () { SAVETOP = null; saveTopPaint(); return __push0.apply(this, arguments); };
var __back0 = back;
back = function () { SAVETOP = null; saveTopPaint(); return __back0.apply(this, arguments); };
/* الشاشات اللي بترسم بعد التنقل (تحميل ملف، بحث) بتعمل الشريط بعد الرسم */
(function () {
  var v = document.getElementById('view');
  if (!v || typeof MutationObserver === 'undefined') return;
  var tm = null, busy = false;
  var kick = function () {
    if (tm) return;
    tm = setTimeout(function () {
      tm = null;
      if (busy) return;
      busy = true;
      try { saveTopSync(); } catch (e) { }
      busy = false;
    }, 120);
  };
  try {
    new MutationObserver(function (muts) {
      for (var i = 0; i < muts.length; i++) if (muts[i].type === 'childList') return kick();
    }).observe(v, { childList: true, subtree: true });
  } catch (e) { }
})();

/* ===== شاشة «تشغيل التنبيهات في الخلفية» ===== */
function battBrand() {
  var ua = '';
  try { ua = String(navigator.userAgent || ''); } catch (e) { ua = ''; }
  var m = ua.toLowerCase();
  if (/redmi|poco|xiaomi|mi[- ]?[0-9]|m2[0-9]|m3[0-9]/.test(m)) return 'xiaomi';
  if (/sm-|samsung|galaxy/.test(m)) return 'samsung';
  if (/cph[0-9]|oppo|realme|rmx/.test(m)) return 'oppo';
  if (/vivo|iqoo/.test(m)) return 'vivo';
  if (/huawei|honor|lya-|ane-/.test(m)) return 'huawei';
  if (/infinix|tecno|itel/.test(m)) return 'tecno';
  return '';
}
var BATT_GUIDE = {
  xiaomi: ['شاومي / ريدمي (MIUI · HyperOS)',
    'الإعدادات ← التطبيقات ← إدارة التطبيقات ← المكتبة الشاملة ← «التشغيل التلقائي»: شغّله.',
    'في نفس الشاشة: «توفير البطارية» ← «بلا قيود».',
    'الإعدادات ← البطارية ← توفير البطارية ← المكتبة الشاملة ← «بلا قيود».',
    'من قايمة التطبيقات الأخيرة: اسحب كارت المكتبة لتحت واقفل القفل.'],
  samsung: ['سامسونج (One UI)',
    'الإعدادات ← التطبيقات ← المكتبة الشاملة ← البطارية ← «غير مقيد».',
    'الإعدادات ← البطارية ← حدود استخدام الخلفية: شيل المكتبة من «التطبيقات النايمة».',
    'من قايمة التطبيقات الأخيرة: اضغط مطوّل على الكارت واختار «تثبيت». '],
  oppo: ['أوبو / ريلمي (ColorOS)',
    'الإعدادات ← البطارية ← استهلاك الطاقة في الخلفية ← المكتبة الشاملة ← «اسمح بالنشاط في الخلفية».',
    'الإعدادات ← التطبيقات ← إدارة التطبيقات ← المكتبة الشاملة ← «التشغيل التلقائي»: شغّله.',
    'من قايمة التطبيقات الأخيرة: اسحب لتحت على الكارت واقفل القفل.'],
  vivo: ['فيفو (Funtouch · OriginOS)',
    'الإعدادات ← البطارية ← استهلاك الطاقة في الخلفية ← المكتبة الشاملة ← «تشغيل عالي».',
    'الإعدادات ← التطبيقات ← المكتبة الشاملة ← «التشغيل التلقائي» و«التشغيل في الخلفية»: شغّلهم.'],
  huawei: ['هواوي / هونر (EMUI · MagicOS)',
    'الإعدادات ← البطارية ← تشغيل التطبيقات ← المكتبة الشاملة ← «إدارة يدوية»، وشغّل التلات خيارات.',
    'الإعدادات ← التطبيقات ← المكتبة الشاملة ← البطارية ← «تشغيل في الخلفية»: اسمح.'],
  tecno: ['إنفينكس / تكنو / آيتل',
    'الإعدادات ← التطبيقات ← المكتبة الشاملة ← البطارية ← «بدون قيود» أو «اسمح بالنشاط في الخلفية».',
    'من قايمة التطبيقات الأخيرة: اقفل التطبيق بالقفل عشان النظام ما يقفلوش.'],
  '': ['أندرويد',
    'الإعدادات ← التطبيقات ← المكتبة الشاملة ← البطارية ← «غير مقيد».']
};
function battGuideView() {
  setTitle('تشغيل التنبيهات في الخلفية'); setBack(true);
  var g = BATT_GUIDE[battBrand()] || BATT_GUIDE[''];
  var html = '<div class="ptwarn"><div class="ptwline">' +
    'أندرويد بيوقف تنبيهات التطبيقات اللي مش بتتفتح كتير، وبعض الموبايلات بتقفل التطبيق من نفسها. ' +
    'الخطوات اللي تحت بتخلي التنبيهات توصل من غير ما تفتح التطبيق.</div></div>';
  html += '<div class="rows">';
  html += row('data-battdo="exempt"', 'استثناء من توفير البطارية', 'بيفتح شاشة النظام — اختار «السماح»', null, 'lvbook', 'button');
  html += row('data-battdo="notif"', 'إعدادات إشعارات التطبيق', 'للتأكد إن الإشعارات مفعّلة', null, 'lvbook', 'button');
  html += '</div>';
  html += '<div class="sett" style="margin-top:16px">' + esc(g[0]) + '</div>';
  html += '<div class="ptwarn">';
  for (var i = 1; i < g.length; i++) html += '<div class="ptwline">' + ar(i) + '. ' + esc(g[i]) + '</div>';
  html += '</div>';
  view.innerHTML = html;
  view.onclick = function (e) {
    e.stopPropagation();
    var t = e.target.closest('[data-battdo]');
    if (!t || !window.Android) return;
    if (t.dataset.battdo === 'exempt') {
      if (window.Android.askBatteryExemption) window.Android.askBatteryExemption();
    } else if (window.Android.openChannelSettings) {
      window.Android.openChannelSettings('daily');
    } else if (window.Android.askNotificationPermission) {
      window.Android.askNotificationPermission();
    }
  };
}

/* =====================================================================
   نسخة من ptPushNow اللي في app-core.js + hook الجدول السنوي (setPrayerTable).
   السبب: ptPushNow في app.js جوه بلوك فمش بتشتغل، والنسخة الشغالة هي نسخة
   app-core اللي مفيهاش النداء للجدول. app-rest بيتحمّل آخر واحد فتعريفه هنا
   هو اللي بيشتغل. أي تغيير في app-core لازم يتقارن بالنسخة دي.
   ===================================================================== */
var PT_TABLE_DAYS = 365;
var PT_TABLE_REBUILD = 7 * 86400000;
function ptDayKey(dt) {
  var m = dt.getMonth() + 1, d = dt.getDate();
  return dt.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (d < 10 ? '0' + d : d);
}
function ptMinOf(t) {
  if (t === null || t === undefined || !isFinite(t)) return -1;
  return Math.round((((t % 24) + 24) % 24) * 60);
}
function ptTableSig(d) {
  var c = ptCoords(d), postOn = d.post !== 0 && d.post !== false;
  var on = PRAYERS.map(function (pr) { return d.on[pr[0]] ? 1 : 0; }).join('');
  var pre = PRAYERS.map(function (pr) {
    var p = pr[0], pOn = (d.pre && d.pre[p] !== undefined) ? (d.pre[p] ? 1 : 0) : 1;
    var pm = (d.preMin && d.preMin[p] !== undefined) ? d.preMin[p] : (typeof d.remind === 'number' ? d.remind : 15);
    return (d.notify && pOn && pm > 0) ? 1 : 0;
  }).join('');
  var pmins = PRAYERS.map(function (pr) {
    var p = pr[0];
    return (d.preMin && d.preMin[p] !== undefined) ? d.preMin[p] : (typeof d.remind === 'number' ? d.remind : 15);
  }).join(',');
  return [c.lat, c.lng, ptTz(d), d.method, on, pre, pmins, postOn ? 1 : 0, ptPostMin(d),
    d.sound === false ? 0 : 1, d.silent ? 1 : 0].join('|');
}
function ptYearTable(d) {
  var c = ptCoords(d), tz = ptTz(d), now = new Date(), days = [];
  var postOn = d.post !== 0 && d.post !== false;
  var cfg = { on: {}, pre: {}, preMin: {}, post: postOn ? 1 : 0, postMin: ptPostMin(d),
    sound: d.sound === false ? 0 : 1, silent: d.silent ? 1 : 0, chapter: '25' };
  PRAYERS.forEach(function (pr) {
    var p = pr[0];
    var pOn = (d.pre && d.pre[p] !== undefined) ? (d.pre[p] ? 1 : 0) : 1;
    var pm = (d.preMin && d.preMin[p] !== undefined) ? d.preMin[p] : (typeof d.remind === 'number' ? d.remind : 15);
    cfg.on[p] = d.on[p] ? 1 : 0;
    cfg.preMin[p] = pm;
    cfg.pre[p] = (d.notify && pOn && pm > 0) ? 1 : 0;
  });
  for (var k = 0; k < PT_TABLE_DAYS; k++) {
    var day = new Date(now.getFullYear(), now.getMonth(), now.getDate() + k);
    var t = ptTimesFor(day, c, tz, d.method);
    days.push([ptDayKey(day), ptMinOf(t.fajr), ptMinOf(t.sunrise), ptMinOf(t.dhuhr),
      ptMinOf(t.asr), ptMinOf(t.maghrib), ptMinOf(t.isha)]);
  }
  return JSON.stringify({ v: 1, built: ptDayKey(now), tz: tz, cfg: cfg, days: days });
}
function ptPushTable(d) {
  if (!window.Android || !window.Android.setPrayerTable) return false;
  var sig = ptTableSig(d), now = Date.now(), meta = null;
  try { meta = JSON.parse(localStorage.getItem('ptTableMeta') || 'null'); } catch (e) { meta = null; }
  if (meta && meta.sig === sig && (now - (meta.at || 0)) < PT_TABLE_REBUILD) return true;
  var js = '';
  try { js = ptYearTable(d); } catch (e) { return false; }
  if (!js) return false;
  try { localStorage.setItem('ptTableMeta', JSON.stringify({ sig: sig, at: now })); } catch (e) { }
  window.Android.setPrayerTable(js);
  return true;
}
function ptPushNow(d){if(window.Android&&window.Android.setPrayerSchedule){if(window.Android.setPrayerTable){PT_PUSH_LAST="table";try{localStorage.removeItem("schedErr")}catch(e){}ptPushTable(d);return 0}var postOn=0!==d.post&&!1!==d.post,du=duhaState(),duhaOn=!!du.on;if(!postOn&&!duhaOn)return"[]"!==PT_PUSH_LAST&&window.Android.cancelPrayerSchedule&&window.Android.cancelPrayerSchedule(),PT_PUSH_LAST="[]",0;for(var c=ptCoords(d),now=new Date,tz=ptTz(d),out=[],k=0;k<14;k++){var day=new Date(now.getFullYear(),now.getMonth(),now.getDate()+k),t=ptTimesFor(day,c,tz,d.method),key=day.getFullYear()+"-"+("0"+(day.getMonth()+1)).slice(-2)+"-"+("0"+day.getDate()).slice(-2);if(PRAYERS.forEach(function(pr){var p=pr[0];if(0!==d.on[p]&&!1!==d.on[p]){var m=ptMinutes(t[p]);if(null!==m){var at=new Date(day.getFullYear(),day.getMonth(),day.getDate(),0,m,0).getTime();if(!(at<=Date.now())&&postOn){var postAt=at+6e4*ptPostMin(d);postAt>Date.now()&&out.push({id:"p-"+p+"-"+key,at:postAt,prayer_at:0,title:"أذكار بعد الصلاة",body:"حان وقت أذكار ما بعد صلاة "+pr[1],sound:!1!==d.sound,chapter:"25",prayer:p,file:"",vibrate:1,allowSilent:1})}}}}),duhaOn){var su=ptMinutes(t.sunrise),dh=ptMinutes(t.dhuhr);if(null!==su&&null!==dh){var dm=su+(du.off||0);if(dm>=su+DUHA_LEAD&&dm<=dh-DUHA_TAIL){var dat=new Date(day.getFullYear(),day.getMonth(),day.getDate(),0,dm,0).getTime();dat>Date.now()&&out.push({id:"d-duha-"+key,at:dat,prayer_at:0,title:"صلاة الضحى",body:"حان وقت صلاة الضحى",sound:!1!==d.sound,chapter:"",prayer:"duha",file:"",vibrate:1,allowSilent:1,noopen:1})}}}}if(!out.length)return"[]"!==PT_PUSH_LAST&&(PT_PUSH_LAST="[]",window.Android.cancelPrayerSchedule&&window.Android.cancelPrayerSchedule()),0;var ptJs=JSON.stringify(out);return ptJs===PT_PUSH_LAST||(PT_PUSH_LAST=ptJs,window.Android.setPrayerSchedule(ptJs)),out.length}}
