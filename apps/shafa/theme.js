(function(){
 var D=document.documentElement;
 var KEY='shafa_theme', MKEY='shafa_mode';
 var THEMES={green:'أخضر هادي',sea:'أزرق بحري',violet:'بنفسجي هادي'};
 function mode(){try{return localStorage.getItem(MKEY)||'auto'}catch(e){return 'auto'}}
 function theme(){try{return localStorage.getItem(KEY)||'green'}catch(e){return 'green'}}
 function tone(){var m=mode(); if(m==='auto'){return (window.matchMedia&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'} return m}
 function fontName(){try{return localStorage.getItem('shafa_font')||'amiri'}catch(e){return 'amiri'}}
 function applyFont(){
  var f=fontName();
  if(f&&f!=='amiri'){
   document.documentElement.dataset.font=f;
   if(!document.getElementById('fontcss')){
    var l=document.createElement('link');l.id='fontcss';l.rel='stylesheet';l.href='font-'+f+'.css';document.head.appendChild(l);
   }
  } else {document.documentElement.removeAttribute('data-font')}
 }
 function apply(){D.dataset.theme=theme(); D.dataset.tone=tone(); applyFont(); var tc=document.querySelector('meta[name="theme-color"]'); if(tc){var cs=getComputedStyle(document.documentElement);tc.setAttribute('content',(cs.getPropertyValue('--bg')||'').trim())}}
 try{var qp=new URLSearchParams(location.search);
  if(qp.get('theme')){localStorage.setItem(KEY,qp.get('theme'))}
  if(qp.get('mode')){localStorage.setItem(MKEY,qp.get('mode'))}
  if(qp.get('font')){localStorage.setItem('shafa_font',qp.get('font'))}}catch(e){}
 applyFont();
 apply();
 if(window.matchMedia){try{matchMedia('(prefers-color-scheme: dark)').addEventListener('change',function(){if(mode()==='auto')apply()})}catch(e){}}
 window.SHAFA_FONT={get:fontName,set:function(f){try{localStorage.setItem('shafa_font',f)}catch(e){}applyFont()}};
 window.SHAFA_THEME={get:theme,getMode:mode,tone:tone,set:function(t){try{localStorage.setItem(KEY,t)}catch(e){}apply()},
  setMode:function(m){try{localStorage.setItem(MKEY,m)}catch(e){}apply()},themes:THEMES};
})();
