/* رسومات الأكل — SVG بسيطة بدل الصور الناقصة (مش صور، رسومات) */
(function(){
  function W(inner,bg){ return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 280" width="420" height="280"><rect width="420" height="280" fill="'+(bg||'#F8F2E9')+'"/>'+inner+'</svg>'; }
  var SH='<ellipse cx="210" cy="214" rx="120" ry="20" fill="#E9DECC" opacity=".7"/>';
  function bowl(fill,top){
    return SH
    +'<ellipse cx="210" cy="150" rx="104" ry="34" fill="'+(top||'#FFFDF8')+'" stroke="#E3D6C3" stroke-width="3"/>'
    +'<path d="M106 150 q0 66 104 66 q104 0 104 -66 z" fill="#FFFDF8" stroke="#E3D6C3" stroke-width="3"/>'
    +'<ellipse cx="210" cy="148" rx="86" ry="25" fill="'+fill+'"/>';
  }
  function plate(){
    return SH
    +'<ellipse cx="210" cy="176" rx="128" ry="40" fill="#FFFDF8" stroke="#E3D6C3" stroke-width="3"/>'
    +'<ellipse cx="210" cy="174" rx="96" ry="28" fill="#FCF8F1" stroke="#EDE3D3" stroke-width="2"/>';
  }
  function steam(x,y,c){
    var s='';
    for(var i=0;i<3;i++){
      s+='<path d="M'+(x+i*26)+' '+y+' q10 -16 0 -30 q-10 -14 0 -28" fill="none" stroke="'+(c||'#D8C9B4')+'" stroke-width="4" stroke-linecap="round" opacity=".8"/>';
    }
    return s;
  }
  var A={};
  A.rice = W(plate()
    +'<path d="M130 172 q30 -58 80 -58 q50 0 80 58 z" fill="#F3E1B6" stroke="#E2CB97" stroke-width="2"/>'
    +'<circle cx="170" cy="150" r="3" fill="#FFF8E7"/><circle cx="205" cy="136" r="3" fill="#FFF8E7"/>'
    +'<circle cx="238" cy="152" r="3" fill="#FFF8E7"/><circle cx="188" cy="164" r="3" fill="#FFF8E7"/>'
    +'<circle cx="222" cy="166" r="3" fill="#FFF8E7"/><circle cx="252" cy="160" r="3" fill="#FFF8E7"/>'
    +'<path d="M150 130 q22 -16 44 -10" fill="none" stroke="#C9A25A" stroke-width="3" stroke-linecap="round"/>');
  A.veg = W(bowl('#E7D7B8')
    +'<ellipse cx="176" cy="140" rx="26" ry="14" fill="#6E8F4B"/><ellipse cx="214" cy="134" rx="30" ry="15" fill="#7FA257"/>'
    +'<ellipse cx="248" cy="142" rx="24" ry="13" fill="#5F8040"/><circle cx="196" cy="150" r="10" fill="#D9772E"/>'
    +'<circle cx="232" cy="152" r="9" fill="#D9772E"/><circle cx="164" cy="152" r="8" fill="#C8483A"/>'
    +steam(160,116,'#E0D2BC'));
  A.meat = W(plate()
    +'<path d="M120 176 L300 168" stroke="#B99B74" stroke-width="5" stroke-linecap="round"/>'
    +'<rect x="146" y="150" width="40" height="30" rx="9" fill="#9B5B33"/><rect x="196" y="146" width="40" height="32" rx="9" fill="#A96539"/>'
    +'<rect x="246" y="150" width="38" height="28" rx="9" fill="#92522E"/>'
    +'<rect x="186" y="156" width="12" height="12" rx="4" fill="#6E8F4B"/><rect x="236" y="158" width="12" height="12" rx="4" fill="#C8483A"/>'
    +'<circle cx="128" cy="176" r="7" fill="#8A5A2B"/><circle cx="292" cy="170" r="7" fill="#8A5A2B"/>');
  A.fish = W(plate()
    +'<path d="M132 172 q40 -44 96 -44 q54 0 74 44 q-20 44 -74 44 q-56 0 -96 -44z" fill="#C7D6D9" stroke="#9FB3B8" stroke-width="3"/>'
    +'<path d="M302 172 l34 -26 v52 z" fill="#B7C8CC" stroke="#9FB3B8" stroke-width="3"/>'
    +'<circle cx="168" cy="162" r="5" fill="#3C4A4E"/>'
    +'<path d="M196 152 q34 -12 66 6" fill="none" stroke="#9FB3B8" stroke-width="3"/>'
    +'<path d="M204 176 q30 10 58 -2" fill="none" stroke="#9FB3B8" stroke-width="3"/>'
    +'<circle cx="300" cy="196" r="16" fill="#F2D96B" stroke="#DCC24F" stroke-width="2"/><path d="M300 182 v28" stroke="#DCC24F" stroke-width="2"/>');
  A.soup = W(bowl('#E8B96B')
    +'<ellipse cx="182" cy="146" rx="16" ry="8" fill="#F1CE8F"/><ellipse cx="226" cy="142" rx="14" ry="7" fill="#F1CE8F"/>'
    +'<circle cx="206" cy="152" r="4" fill="#8A5A2B"/><circle cx="240" cy="154" r="3" fill="#6E8F4B"/>'
    +steam(158,112,'#E0D2BC'));
  A.oven = W('<rect x="106" y="132" width="208" height="82" rx="14" fill="#DCE6E9" stroke="#A7B8BC" stroke-width="3"/>'
    +'<rect x="96" y="120" width="228" height="20" rx="10" fill="#C9D6DA" stroke="#A7B8BC" stroke-width="3"/>'
    +'<rect x="186" y="104" width="48" height="14" rx="7" fill="#9FB3B8"/>'
    +'<circle cx="140" cy="176" r="10" fill="#E8B96B"/><circle cx="196" cy="172" r="12" fill="#C8483A" opacity=".55"/>'
    +'<circle cx="252" cy="178" r="9" fill="#6E8F4B" opacity=".6"/>'
    +steam(150,96,'#DCCFBB'));
  A.saidi = W('<path d="M138 156 h144 q-6 66 -72 66 q-66 0 -72 -66z" fill="#B9744B" stroke="#96593A" stroke-width="3"/>'
    +'<ellipse cx="210" cy="156" rx="72" ry="22" fill="#8A5A2B"/>'
    +'<ellipse cx="210" cy="154" rx="56" ry="16" fill="#E8B96B"/>'
    +'<path d="M150 222 q14 -20 28 0 q14 -20 28 0 q14 -20 28 0 q14 -20 28 0" fill="none" stroke="#C8483A" stroke-width="6" stroke-linecap="round" opacity=".8"/>'
    +steam(166,124,'#E0D2BC'));
  A.bahari = W(plate()
    +'<path d="M136 168 q36 -38 86 -38 q48 0 66 38 q-18 38 -66 38 q-50 0 -86 -38z" fill="#BFD2D6" stroke="#9FB3B8" stroke-width="3"/>'
    +'<path d="M288 168 l30 -22 v44 z" fill="#B0C4C8" stroke="#9FB3B8" stroke-width="3"/>'
    +'<circle cx="170" cy="160" r="4.5" fill="#3C4A4E"/>'
    +'<circle cx="272" cy="196" r="14" fill="#F2D96B" stroke="#DCC24F" stroke-width="2"/>'
    +'<ellipse cx="150" cy="196" rx="18" ry="9" fill="#6E8F4B"/>');
  A.rif = W('<path d="M124 150 q0 -26 86 -26 q86 0 86 26 v54 q0 26 -86 26 q-86 0 -86 -26z" fill="#B9744B" stroke="#8F5535" stroke-width="3"/>'
    +'<ellipse cx="210" cy="150" rx="86" ry="26" fill="#C9855A" stroke="#8F5535" stroke-width="3"/>'
    +'<path d="M176 124 q34 -18 68 0" fill="none" stroke="#8F5535" stroke-width="6" stroke-linecap="round"/>'
    +'<path d="M150 186 h120" stroke="#A56442" stroke-width="3"/>'
    +steam(158,104,'#E0D2BC'));
  A.pastry = W(SH
    +'<path d="M132 190 L210 96 L288 190 z" fill="#EBC77A" stroke="#CFA453" stroke-width="3"/>'
    +'<path d="M150 174 L210 100" stroke="#CFA453" stroke-width="2.5"/>'
    +'<path d="M168 190 L210 138" stroke="#CFA453" stroke-width="2.5"/>'
    +'<path d="M252 174 L210 100" stroke="#CFA453" stroke-width="2.5"/>'
    +'<path d="M234 190 L210 160" stroke="#CFA453" stroke-width="2.5"/>'
    +'<circle cx="210" cy="106" r="7" fill="#FFF6E0"/>');
  A.breakfast = W(SH
    +'<ellipse cx="206" cy="172" rx="104" ry="46" fill="#8C9BA0"/>'
    +'<ellipse cx="206" cy="168" rx="90" ry="38" fill="#E7EDEE" stroke="#9FB3B8" stroke-width="3"/>'
    +'<ellipse cx="196" cy="164" rx="34" ry="24" fill="#FFFDF8"/>'
    +'<circle cx="196" cy="162" r="13" fill="#F0B429"/>'
    +'<path d="M296 168 h56" stroke="#8C9BA0" stroke-width="10" stroke-linecap="round"/>'
    +'<ellipse cx="228" cy="150" rx="16" ry="9" fill="#C8483A" opacity=".6"/>');
  A.sand = W(SH
    +'<path d="M132 200 L210 96 L288 200 z" fill="#E9CFA1" stroke="#C9A96E" stroke-width="3"/>'
    +'<path d="M150 186 q60 -26 120 0" fill="none" stroke="#C8483A" stroke-width="7"/>'
    +'<path d="M162 168 q48 -22 96 0" fill="none" stroke="#6E8F4B" stroke-width="7"/>'
    +'<path d="M176 148 q34 -16 68 0" fill="none" stroke="#E0B457" stroke-width="7"/>'
    +'<path d="M120 206 h180" stroke="#D9C9B2" stroke-width="4" stroke-linecap="round"/>');
  A.salad = W(bowl('#E7EFD9')
    +'<ellipse cx="172" cy="140" rx="28" ry="15" fill="#5F8040"/><ellipse cx="212" cy="134" rx="30" ry="16" fill="#79A24F"/>'
    +'<ellipse cx="250" cy="142" rx="24" ry="13" fill="#4E6E36"/>'
    +'<circle cx="190" cy="152" r="11" fill="#C8483A"/><circle cx="232" cy="152" r="9" fill="#C8483A"/>'
    +'<circle cx="160" cy="152" r="7" fill="#F0B429"/><circle cx="262" cy="150" r="7" fill="#F0B429"/>');
  A.appetizer = W(SH
    +'<ellipse cx="210" cy="182" rx="130" ry="42" fill="#FFFDF8" stroke="#E3D6C3" stroke-width="3"/>'
    +'<ellipse cx="160" cy="168" rx="34" ry="18" fill="#E8B96B"/><ellipse cx="210" cy="176" rx="32" ry="17" fill="#D9C27E"/>'
    +'<ellipse cx="262" cy="168" rx="32" ry="17" fill="#C4D9A8"/>'
    +'<circle cx="150" cy="160" r="5" fill="#6E8F4B"/><circle cx="220" cy="168" r="5" fill="#C8483A"/>'
    +'<circle cx="270" cy="160" r="5" fill="#6E8F4B"/>');
  A.pickle = W('<rect x="150" y="118" width="120" height="104" rx="14" fill="#E7F0EE" stroke="#A7B8BC" stroke-width="3"/>'
    +'<rect x="142" y="100" width="136" height="24" rx="10" fill="#9FB3B8"/>'
    +'<circle cx="184" cy="176" r="16" fill="#D9772E"/><circle cx="226" cy="192" r="14" fill="#6E8F4B"/>'
    +'<circle cx="222" cy="152" r="13" fill="#C8483A"/><circle cx="182" cy="208" r="11" fill="#C9C24E"/>'
    +'<path d="M150 132 h120" stroke="#C3D3D1" stroke-width="3"/>');
  A.shar2i = W(SH
    +'<rect x="120" y="132" width="180" height="66" rx="10" fill="#D9A64E" stroke="#B9853A" stroke-width="3"/>'
    +'<path d="M120 148 h180 M120 164 h180 M120 180 h180" stroke="#C08F41" stroke-width="2.5"/>'
    +'<path d="M144 132 v66 M180 132 v66 M216 132 v66 M252 132 v66" stroke="#C08F41" stroke-width="2.5"/>'
    +'<circle cx="200" cy="146" r="7" fill="#8A5A2B"/><circle cx="248" cy="178" r="6" fill="#8A5A2B"/>'
    +'<path d="M300 138 q10 12 0 24 q-10 12 0 24" fill="none" stroke="#E8B96B" stroke-width="5"/>');
  A.gharbi = W(SH
    +'<path d="M140 196 L210 104 L280 196 z" fill="#F3DFC0" stroke="#D3B98F" stroke-width="3"/>'
    +'<path d="M158 176 q52 -30 104 0" fill="none" stroke="#8A5A2B" stroke-width="8"/>'
    +'<path d="M172 156 q38 -22 76 0" fill="none" stroke="#F7EFE2" stroke-width="8"/>'
    +'<path d="M186 136 q24 -14 48 0" fill="none" stroke="#C8483A" stroke-width="7"/>'
    +'<circle cx="210" cy="112" r="7" fill="#C8483A"/>');
  A.nooven = W('<path d="M168 108 h84 l-10 108 h-64z" fill="#F1E7D8" stroke="#C9BBA6" stroke-width="3"/>'
    +'<path d="M172 140 h76 l-4 34 h-68z" fill="#8A5A2B"/>'
    +'<path d="M170 178 h72 l-3 30 h-66z" fill="#F7EFE2"/>'
    +'<path d="M174 124 h72" stroke="#E0B457" stroke-width="10"/>'
    +'<circle cx="210" cy="112" r="6" fill="#C8483A"/>');
  A.quick = W(bowl('#F3E3C6')
    +'<ellipse cx="210" cy="146" rx="72" ry="21" fill="#F7EFE2"/>'
    +'<circle cx="186" cy="142" r="5" fill="#6E8F4B"/><circle cx="212" cy="138" r="5" fill="#6E8F4B"/>'
    +'<circle cx="236" cy="144" r="5" fill="#C8483A"/>'
    +'<path d="M196 154 q14 6 28 0" fill="none" stroke="#E0B457" stroke-width="4"/>');
  A.base = W(bowl('#EFE6D5')
    +'<ellipse cx="210" cy="144" rx="70" ry="20" fill="#F7EFE2" stroke="#E3D6C3" stroke-width="2"/>'
    +'<path d="M262 118 q26 20 0 44" fill="none" stroke="#B99B74" stroke-width="6" stroke-linecap="round"/>'
    +'<path d="M250 106 v70" stroke="#B99B74" stroke-width="6" stroke-linecap="round"/>'
    +'<path d="M236 128 q14 -10 28 0" fill="none" stroke="#B99B74" stroke-width="5"/>');
  A.spice = W('<rect x="176" y="122" width="68" height="86" rx="10" fill="#E9D3A6" stroke="#C9A96E" stroke-width="3"/>'
    +'<rect x="170" y="104" width="80" height="22" rx="8" fill="#B99B74"/>'
    +'<circle cx="196" cy="112" r="3" fill="#F8F2E9"/><circle cx="210" cy="112" r="3" fill="#F8F2E9"/><circle cx="224" cy="112" r="3" fill="#F8F2E9"/>'
    +'<path d="M196 208 q-30 22 -46 6 q22 -26 46 -6z" fill="#C88A3C"/>'
    +'<circle cx="246" cy="200" r="6" fill="#B06A2C"/><circle cx="262" cy="212" r="4" fill="#C88A3C"/>');
  A.hot = W(SH
    +'<ellipse cx="200" cy="206" rx="80" ry="18" fill="#FFFDF8" stroke="#E3D6C3" stroke-width="3"/>'
    +'<path d="M150 132 h100 v52 q0 22 -50 22 q-50 0 -50 -22z" fill="#FFFDF8" stroke="#E3D6C3" stroke-width="3"/>'
    +'<ellipse cx="200" cy="132" rx="50" ry="14" fill="#8A5A2B"/>'
    +'<path d="M250 146 q28 4 28 20 q0 16 -28 18" fill="none" stroke="#E3D6C3" stroke-width="6"/>'
    +steam(176,112,'#DCCFBB'));
  A.cold = W(SH
    +'<path d="M166 110 h88 l-10 100 h-68z" fill="#E7F0EE" stroke="#A7B8BC" stroke-width="3"/>'
    +'<path d="M172 150 h76 l-6 54 h-64z" fill="#E0A64A" opacity=".85"/>'
    +'<rect x="196" y="86" width="8" height="46" rx="4" fill="#C8483A" transform="rotate(12 200 109)"/>'
    +'<rect x="186" y="146" width="18" height="18" rx="4" fill="#FFFDF8" opacity=".8" transform="rotate(-10 195 155)"/>'
    +'<rect x="216" y="166" width="16" height="16" rx="4" fill="#FFFDF8" opacity=".7" transform="rotate(14 224 174)"/>');
  function uri(s){ return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s); }
  var D={};
  for(var k in A){ if(A.hasOwnProperty(k)) D[k]=uri(A[k]); }
  /* أقسام جديدة بتاخد رسمة قريبة منها */
  var ALIAS={gov:'saidi',street:'sand',party:'oven',grill:'meat',big:'rice',
             diet:'salad',light:'veg',kids:'breakfast',juice:'cold',ramadan:'cold',herbs:'hot'};
  for(var a in ALIAS){ if(ALIAS.hasOwnProperty(a) && D[ALIAS[a]]) D[a]=D[ALIAS[a]]; }
  window.DISHART=D;
})();
