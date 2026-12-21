/* يحمّل حزمة المحتوى المحدّثة لو موجودة */
(function(){
  var raw=null;
  try{ raw=localStorage.getItem('mk_bundle'); }catch(e){ raw=null; }
  if(!raw) return;
  try{
    (0,eval)(raw);
    if(window.__MK_APPLY){
      var arr=window.__MK_APPLY();
      if(arr&&arr.length){ window.__MK_BUNDLE_ON=1; }
    }
  }catch(e){ }
})();
