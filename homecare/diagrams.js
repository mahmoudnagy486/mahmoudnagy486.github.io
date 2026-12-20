/* خدمات المنزل — مكتبة الرسومات التوضيحية (SVG) */
(function(){
"use strict";
var S = {};
window.SVG = S;
var HL = '<style>.hl *{stroke:#D2452A !important;stroke-width:2.6 !important}.hl{opacity:1}</style>';

function mark(svg, hl){
  if(!hl) return svg;
  var tag = '<g id="p-'+hl+'"';
  if(svg.indexOf(tag)<0) return svg;
  return HL + svg.replace(tag, '<g id="p-'+hl+'" class="hl"');
}
function wrap(inner){ return '<svg viewBox="0 0 320 210" xmlns="http://www.w3.org/2000/svg">'+inner+'</svg>'; }

/* ---------- أجهزة ---------- */
S.washer=function(hl){
  var s='<rect x="70" y="12" width="180" height="186" rx="14" fill="#F3EDE4" stroke="#A7B8BC" stroke-width="2"/>'
  +'<rect x="78" y="20" width="164" height="34" rx="8" fill="#EDE5D8" stroke="#CBBDA9" stroke-width="1.6"/>'
  +'<circle cx="104" cy="37" r="9" fill="#CFDBDE" stroke="#8FA3A8"/>'
  +'<g id="p-drawer"><rect x="130" y="26" width="46" height="22" rx="5" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.6"/></g>'
  +'<circle cx="200" cy="37" r="7" fill="#CFDBDE" stroke="#8FA3A8"/>'
  +'<g id="p-seal"><circle cx="160" cy="112" r="60" fill="none" stroke="#8FA3A8" stroke-width="5"/></g>'
  +'<circle cx="160" cy="112" r="48" fill="#DFE9EC" stroke="#A7B8BC" stroke-width="2"/>'
  +'<path d="M120 112a40 40 0 0 1 80 0" fill="none" stroke="#B9C7CA" stroke-width="3"/>'
  +'<rect x="96" y="182" width="26" height="10" rx="3" fill="#CFDBDE" stroke="#8FA3A8"/>'
  +'<g id="p-pump"><rect x="196" y="176" width="34" height="18" rx="6" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/><circle cx="213" cy="185" r="6" fill="none" stroke="#8FA3A8" stroke-width="1.8"/></g>'
  +'<g id="p-valve"><rect x="150" y="4" width="22" height="12" rx="4" fill="#CFDBDE" stroke="#8FA3A8"/></g>'
  +'<g id="p-hose"><path d="M172 6 h26 q10 0 10 10 v34" fill="none" stroke="#B9C7CA" stroke-width="6" stroke-linecap="round"/></g>'
  +'<g id="p-belt"><path d="M160 160 q-34 0 -34 -30" fill="none" stroke="#B9C7CA" stroke-width="4" stroke-dasharray="5 4"/></g>';
  return wrap(s);
};

S.fridge=function(hl){
  var s='<rect x="96" y="8" width="128" height="194" rx="12" fill="#F3EDE4" stroke="#A7B8BC" stroke-width="2"/>'
  +'<path d="M96 76 H224" stroke="#A7B8BC" stroke-width="2"/>'
  +'<rect x="104" y="16" width="112" height="52" rx="6" fill="#EDE5D8" stroke="#CBBDA9" stroke-width="1.4"/>'
  +'<rect x="104" y="84" width="112" height="110" rx="6" fill="#EDE5D8" stroke="#CBBDA9" stroke-width="1.4"/>'
  +'<g id="p-seal"><path d="M104 84 V194" stroke="#8FA3A8" stroke-width="5"/><path d="M104 16 V68" stroke="#8FA3A8" stroke-width="5"/></g>'
  +'<rect x="206" y="40" width="6" height="18" rx="3" fill="#8FA3A8"/><rect x="206" y="96" width="6" height="26" rx="3" fill="#8FA3A8"/>'
  +'<g id="p-comp"><rect x="232" y="150" width="40" height="34" rx="7" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/><circle cx="252" cy="167" r="9" fill="none" stroke="#8FA3A8" stroke-width="1.6"/></g>'
  +'<g id="p-cond"><path d="M276 150 v-60 h-16 v30" fill="none" stroke="#B9C7CA" stroke-width="4"/></g>'
  +'<g id="p-thermo"><circle cx="160" cy="60" r="9" fill="#CFDBDE" stroke="#8FA3A8" stroke-width="1.6"/><path d="M160 60 v-5" stroke="#8FA3A8" stroke-width="2"/></g>'
  +'<g id="p-defrost"><path d="M120 100 h20 M120 110 h20 M120 120 h20" stroke="#B9C7CA" stroke-width="3" stroke-linecap="round"/></g>';
  return wrap(s);
};

S.stove=function(hl){
  var s='<rect x="46" y="60" width="228" height="140" rx="12" fill="#F3EDE4" stroke="#A7B8BC" stroke-width="2"/>'
  +'<rect x="46" y="60" width="228" height="34" rx="10" fill="#EDE5D8" stroke="#CBBDA9" stroke-width="1.6"/>'
  +'<circle cx="96" cy="77" r="11" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/>'
  +'<circle cx="150" cy="77" r="11" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/>'
  +'<circle cx="204" cy="77" r="11" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/>'
  +'<circle cx="252" cy="77" r="8" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.6"/>'
  +'<g id="p-igniter"><circle cx="150" cy="92" r="4" fill="#C79A3C"/><path d="M150 92 l6 -8" stroke="#C79A3C" stroke-width="2"/></g>'
  +'<g id="p-oven"><rect x="62" y="108" width="196" height="76" rx="8" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/><path d="M62 122 h196" stroke="#B9C7CA" stroke-width="2"/></g>'
  +'<g id="p-gas"><path d="M274 60 v-24 h-30" fill="none" stroke="#8A5A2B" stroke-width="5" stroke-linecap="round"/><rect x="222" y="30" width="22" height="12" rx="4" fill="#E3D2B8" stroke="#8A5A2B" stroke-width="1.6"/></g>'
  +'<g id="p-thermo"><circle cx="248" cy="146" r="10" fill="#CFDBDE" stroke="#8FA3A8" stroke-width="1.6"/></g>';
  return wrap(s);
};

S.micro=function(hl){
  var s='<rect x="40" y="46" width="240" height="120" rx="12" fill="#F3EDE4" stroke="#A7B8BC" stroke-width="2"/>'
  +'<g id="p-door"><rect x="52" y="58" width="150" height="96" rx="8" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/><rect x="64" y="70" width="126" height="72" rx="6" fill="none" stroke="#B9C7CA" stroke-width="1.6" stroke-dasharray="4 4"/></g>'
  +'<rect x="212" y="58" width="56" height="96" rx="8" fill="#EDE5D8" stroke="#CBBDA9" stroke-width="1.4"/>'
  +'<circle cx="240" cy="76" r="8" fill="#CFDBDE" stroke="#8FA3A8"/><circle cx="240" cy="98" r="8" fill="#CFDBDE" stroke="#8FA3A8"/>'
  +'<rect x="226" y="114" width="28" height="26" rx="4" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.4"/>'
  +'<g id="p-magnetron"><rect x="150" y="128" width="40" height="18" rx="5" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/></g>'
  +'<g id="p-fuse"><rect x="60" y="128" width="22" height="10" rx="4" fill="#F0E0C8" stroke="#8FA3A8" stroke-width="1.4"/></g>'
  +'<g id="p-switch"><rect x="196" y="128" width="12" height="16" rx="3" fill="#CFDBDE" stroke="#8FA3A8" stroke-width="1.6"/></g>'
  +'<g id="p-plate"><ellipse cx="127" cy="152" rx="34" ry="6" fill="#E7D9C4" stroke="#CBBDA9"/></g>';
  return wrap(s);
};

S.ac=function(hl){
  var s='<rect x="30" y="30" width="230" height="70" rx="12" fill="#F3EDE4" stroke="#A7B8BC" stroke-width="2"/>'
  +'<path d="M42 86 h206" stroke="#8FA3A8" stroke-width="3"/>'
  +'<g id="p-filter"><path d="M40 44 h60 v44 h-60" fill="none" stroke="#8FA3A8" stroke-width="2" stroke-dasharray="4 3"/></g>'
  +'<g id="p-blower"><circle cx="150" cy="62" r="18" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/><path d="M150 62 l14 -8 M150 62 l-14 -8 M150 62 v16" stroke="#8FA3A8" stroke-width="1.6"/></g>'
  +'<g id="p-drain"><path d="M262 92 v46 q0 10 -12 10 h-40" fill="none" stroke="#4C9BB5" stroke-width="5" stroke-linecap="round"/></g>'
  +'<rect x="236" y="150" width="66" height="46" rx="8" fill="#EDE5D8" stroke="#CBBDA9" stroke-width="1.6"/>'
  +'<g id="p-condenser"><path d="M246 158 v30 M258 158 v30 M270 158 v30 M282 158 v30" stroke="#B9C7CA" stroke-width="2.4"/></g>';
  return wrap(s);
};

S.heater=function(hl){
  var s='<rect x="96" y="14" width="128" height="150" rx="30" fill="#F3EDE4" stroke="#A7B8BC" stroke-width="2"/>'
  +'<path d="M104 70 h112" stroke="#CBBDA9" stroke-width="1.4" stroke-dasharray="4 4"/>'
  +'<g id="p-element"><path d="M124 158 v22 h22 v-22" fill="none" stroke="#8FA3A8" stroke-width="4"/><path d="M136 166 v8" stroke="#C79A3C" stroke-width="4"/></g>'
  +'<g id="p-thermo"><rect x="196" y="120" width="18" height="30" rx="5" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/></g>'
  +'<g id="p-safety"><path d="M224 40 v-16 h-14" fill="none" stroke="#4C9BB5" stroke-width="4"/><circle cx="212" cy="24" r="5" fill="#CFDBDE" stroke="#8FA3A8"/></g>'
  +'<g id="p-in"><path d="M96 40 h-26 v-18" fill="none" stroke="#4C9BB5" stroke-width="4" stroke-linecap="round"/></g>'
  +'<g id="p-out"><path d="M224 96 h26 v40" fill="none" stroke="#B9C7CA" stroke-width="4" stroke-linecap="round"/></g>'
  +'<rect x="140" y="176" width="40" height="10" rx="4" fill="#CFDBDE" stroke="#8FA3A8"/>';
  return wrap(s);
};

/* ---------- كهربا ---------- */
S.socket=function(hl){
  var s='<rect x="52" y="14" width="216" height="150" rx="16" fill="#F6F0E7" stroke="#CBBDA9" stroke-width="2"/>'
  +'<rect x="78" y="38" width="164" height="102" rx="10" fill="#EDE5D8" stroke="#CBBDA9" stroke-width="1.6"/>'
  +'<g id="p-l"><circle cx="120" cy="72" r="11" fill="#9DA9AD"/><line x1="113" y1="72" x2="127" y2="72" stroke="#6E7C80" stroke-width="2.2"/></g>'
  +'<g id="p-n"><circle cx="200" cy="72" r="11" fill="#9DA9AD"/><line x1="193" y1="72" x2="207" y2="72" stroke="#6E7C80" stroke-width="2.2"/></g>'
  +'<g id="p-e"><circle cx="160" cy="114" r="11" fill="#9DA9AD"/><line x1="153" y1="114" x2="167" y2="114" stroke="#6E7C80" stroke-width="2.2"/></g>'
  +'<path d="M120 83 C 112 116, 92 150, 62 174" stroke="#8A5A2B" stroke-width="5" fill="none" stroke-linecap="round"/>'
  +'<path d="M200 83 C 208 116, 228 150, 258 174" stroke="#3F6FA0" stroke-width="5" fill="none" stroke-linecap="round"/>'
  +'<path d="M160 125 C 160 152, 160 168, 160 190" stroke="#6E8F4B" stroke-width="5" fill="none" stroke-linecap="round"/>';
  return wrap(s);
};

S.switch=function(hl){
  var s='<rect x="86" y="18" width="148" height="130" rx="12" fill="#F6F0E7" stroke="#CBBDA9" stroke-width="2"/>'
  +'<g id="p-rocker"><rect x="116" y="42" width="88" height="70" rx="8" fill="#EDE5D8" stroke="#8FA3A8" stroke-width="2"/><path d="M116 77 h88" stroke="#8FA3A8" stroke-width="2"/><circle cx="160" cy="58" r="4" fill="#CFDBDE" stroke="#8FA3A8"/></g>'
  +'<g id="p-ter1"><circle cx="130" cy="132" r="7" fill="#9DA9AD"/></g>'
  +'<g id="p-ter2"><circle cx="190" cy="132" r="7" fill="#9DA9AD"/></g>'
  +'<path d="M130 140 C 118 164, 90 176, 60 182" stroke="#8A5A2B" stroke-width="5" fill="none" stroke-linecap="round"/>'
  +'<path d="M190 140 C 204 164, 234 176, 264 182" stroke="#3F6FA0" stroke-width="5" fill="none" stroke-linecap="round"/>';
  return wrap(s);
};

S.breaker=function(hl){
  var s='<rect x="30" y="24" width="260" height="164" rx="10" fill="#F6F0E7" stroke="#CBBDA9" stroke-width="2"/>'
  +'<g id="p-main"><rect x="46" y="40" width="34" height="62" rx="5" fill="#EDE5D8" stroke="#8FA3A8" stroke-width="1.8"/><rect x="52" y="48" width="22" height="20" rx="3" fill="#DFE9EC" stroke="#8FA3A8"/></g>'
  +'<g id="p-b1"><rect x="90" y="40" width="26" height="62" rx="5" fill="#EDE5D8" stroke="#8FA3A8" stroke-width="1.6"/></g>'
  +'<g id="p-b2"><rect x="124" y="40" width="26" height="62" rx="5" fill="#EDE5D8" stroke="#8FA3A8" stroke-width="1.6"/></g>'
  +'<g id="p-b3"><rect x="158" y="40" width="26" height="62" rx="5" fill="#EDE5D8" stroke="#8FA3A8" stroke-width="1.6"/></g>'
  +'<g id="p-rcd"><rect x="196" y="40" width="52" height="62" rx="5" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/><circle cx="222" cy="58" r="6" fill="#CFDBDE" stroke="#8FA3A8"/></g>'
  +'<g id="p-bus"><path d="M46 120 h228" stroke="#C79A3C" stroke-width="4"/><path d="M46 140 h228" stroke="#3F6FA0" stroke-width="4"/><path d="M46 160 h228" stroke="#6E8F4B" stroke-width="4"/></g>'
  +'<text x="60" y="178" font-family="CairoX" font-size="10" fill="#7C6E62">أرضي</text>';
  return wrap(s);
};

S.wire=function(hl){
  var s='<rect x="26" y="60" width="120" height="90" rx="10" fill="#F3EDE4" stroke="#CBBDA9" stroke-width="2"/>'
  +'<circle cx="66" cy="92" r="12" fill="#8A5A2B"/><circle cx="66" cy="122" r="12" fill="#3F6FA0"/><circle cx="96" cy="107" r="12" fill="#6E8F4B"/>'
  +'<path d="M146 92 h60 v20 h46" fill="none" stroke="#8A5A2B" stroke-width="5"/>'
  +'<path d="M146 122 h60 v-10" fill="none" stroke="#3F6FA0" stroke-width="5"/>'
  +'<g id="p-splice"><rect x="200" y="96" width="40" height="30" rx="6" fill="#EDE5D8" stroke="#8FA3A8" stroke-width="2"/><path d="M206 111 h28" stroke="#C79A3C" stroke-width="3"/></g>'
  +'<g id="p-bare"><path d="M258 100 v22" stroke="#B08A5A" stroke-width="3"/><circle cx="258" cy="111" r="9" fill="none" stroke="#D2452A" stroke-width="1.6" stroke-dasharray="3 3"/></g>';
  return wrap(s);
};

/* ---------- سباكة ---------- */
S.sink=function(hl){
  var s='<rect x="284" y="0" width="24" height="210" fill="#F1E8DB"/>'
  +'<rect x="8" y="46" width="276" height="13" rx="4" fill="#E7D9C4"/>'
  +'<path d="M74 46 V30 q0 -9 9 -9 h18 q9 0 9 9 v7" fill="none" stroke="#93A6AA" stroke-width="5" stroke-linecap="round"/>'
  +'<rect x="66" y="18" width="16" height="7" rx="3" fill="#93A6AA"/>'
  +'<path d="M44 59 H196 V96 a28 28 0 0 1 -28 28 H72 a28 28 0 0 1 -28 -28 Z" fill="#DFE9EC" stroke="#A7B8BC" stroke-width="2"/>'
  +'<g id="p-drain"><ellipse cx="120" cy="122" rx="11" ry="4.5" fill="#7E9296"/></g>'
  +'<line x1="120" y1="124" x2="120" y2="146" stroke="#B4C3C6" stroke-width="8" stroke-linecap="round"/>'
  +'<g id="p-nut"><rect x="107" y="143" width="26" height="12" rx="3" fill="#6E8185"/></g>'
  +'<g id="p-trap"><path d="M120 155 v12 a22 22 0 0 0 44 0 v-12" fill="none" stroke="#B4C3C6" stroke-width="8" stroke-linecap="round"/></g>'
  +'<g id="p-pipe"><path d="M164 155 V132 H284" fill="none" stroke="#B4C3C6" stroke-width="8" stroke-linecap="round"/></g>'
  +'<circle cx="112" cy="184" r="4" fill="#4C9BB5"/><circle cx="122" cy="198" r="3" fill="#4C9BB5"/>';
  return wrap(s);
};

S.tap=function(hl){
  var s='<rect x="30" y="120" width="260" height="18" rx="6" fill="#E7D9C4"/>'
  +'<path d="M96 120 V74 q0 -12 12 -12 h40 q12 0 12 12 v10" fill="none" stroke="#93A6AA" stroke-width="7" stroke-linecap="round"/>'
  +'<g id="p-aerator"><rect x="150" y="84" width="22" height="16" rx="4" fill="#B9C7CA" stroke="#8FA3A8" stroke-width="1.6"/></g>'
  +'<g id="p-cart"><rect x="70" y="52" width="26" height="44" rx="6" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/></g>'
  +'<g id="p-handle"><path d="M60 50 h50" stroke="#8FA3A8" stroke-width="8" stroke-linecap="round"/></g>'
  +'<g id="p-valve"><path d="M96 138 v-18 h-24" fill="none" stroke="#4C9BB5" stroke-width="6" stroke-linecap="round"/><circle cx="72" cy="120" r="9" fill="#CFDBDE" stroke="#8FA3A8" stroke-width="1.6"/></g>'
  +'<g id="p-flex"><path d="M96 138 v22 q0 8 -10 8 H40" fill="none" stroke="#B9C7CA" stroke-width="6"/></g>';
  return wrap(s);
};

S.siphon=function(hl){
  var s='<rect x="60" y="20" width="110" height="80" rx="8" fill="#F3EDE4" stroke="#A7B8BC" stroke-width="2"/>'
  +'<g id="p-float"><circle cx="100" cy="58" r="14" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/><path d="M100 58 v20" stroke="#8FA3A8" stroke-width="2"/></g>'
  +'<g id="p-flush"><rect x="132" y="40" width="22" height="46" rx="6" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/></g>'
  +'<g id="p-in"><path d="M170 34 h26 v-18" fill="none" stroke="#4C9BB5" stroke-width="5" stroke-linecap="round"/></g>'
  +'<path d="M80 100 v34 q0 14 14 14 h30 q14 0 14 -14 v-34" fill="none" stroke="#B4C3C6" stroke-width="6"/>'
  +'<ellipse cx="150" cy="176" rx="52" ry="22" fill="#DFE9EC" stroke="#A7B8BC" stroke-width="2"/>'
  +'<g id="p-seal"><ellipse cx="150" cy="156" rx="16" ry="6" fill="#EDE5D8" stroke="#8FA3A8" stroke-width="2"/></g>';
  return wrap(s);
};

/* ---------- البيت ---------- */
S.door=function(hl){
  var s='<rect x="70" y="14" width="150" height="182" rx="6" fill="#F3EDE4" stroke="#A7B8BC" stroke-width="2"/>'
  +'<rect x="84" y="28" width="122" height="154" rx="4" fill="#EDE5D8" stroke="#CBBDA9" stroke-width="1.4"/>'
  +'<g id="p-hinge"><rect x="66" y="46" width="18" height="12" rx="3" fill="#9DA9AD"/><rect x="66" y="150" width="18" height="12" rx="3" fill="#9DA9AD"/></g>'
  +'<g id="p-lock"><rect x="196" y="96" width="16" height="34" rx="5" fill="#9DA9AD"/><circle cx="204" cy="106" r="4" fill="#EDE5D8"/></g>'
  +'<g id="p-frame"><rect x="52" y="8" width="14" height="194" rx="4" fill="#E7D9C4" stroke="#CBBDA9"/></g>'
  +'<g id="p-strike"><rect x="240" y="100" width="18" height="26" rx="4" fill="#E7D9C4" stroke="#CBBDA9"/></g>';
  return wrap(s);
};

S.window=function(hl){
  var s='<rect x="30" y="26" width="260" height="150" rx="6" fill="#F3EDE4" stroke="#A7B8BC" stroke-width="2"/>'
  +'<rect x="42" y="38" width="118" height="126" rx="4" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/>'
  +'<rect x="166" y="38" width="112" height="126" rx="4" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/>'
  +'<g id="p-rail"><rect x="42" y="152" width="236" height="12" rx="4" fill="#E7D9C4" stroke="#CBBDA9" stroke-width="1.4"/></g>'
  +'<g id="p-roller"><circle cx="110" cy="160" r="7" fill="#9DA9AD"/><circle cx="230" cy="160" r="7" fill="#9DA9AD"/></g>'
  +'<g id="p-seal"><path d="M160 38 v126" stroke="#8FA3A8" stroke-width="5"/></g>'
  +'<g id="p-drain"><circle cx="70" cy="176" r="4" fill="#4C9BB5"/><circle cx="150" cy="182" r="3" fill="#4C9BB5"/></g>';
  return wrap(s);
};

S.paint=function(hl){
  var s='<rect x="20" y="20" width="280" height="170" rx="6" fill="#F6F0E7" stroke="#CBBDA9" stroke-width="2"/>'
  +'<g id="p-wall"><rect x="34" y="34" width="120" height="100" rx="4" fill="#EDE5D8" stroke="#CBBDA9" stroke-width="1.4"/></g>'
  +'<g id="p-crack"><path d="M70 40 l14 26 l-10 18 l16 22" fill="none" stroke="#B08A5A" stroke-width="2.4"/></g>'
  +'<g id="p-peel"><path d="M120 60 q22 10 14 40" fill="none" stroke="#8FA3A8" stroke-width="2" stroke-dasharray="4 3"/></g>'
  +'<g id="p-roller"><rect x="196" y="44" width="56" height="24" rx="8" fill="#DFE9EC" stroke="#8FA3A8" stroke-width="1.8"/><path d="M224 68 v34" stroke="#8FA3A8" stroke-width="6" stroke-linecap="round"/></g>'
  +'<g id="p-tray"><rect x="180" y="150" width="70" height="24" rx="6" fill="#EDE5D8" stroke="#8FA3A8" stroke-width="1.6"/></g>';
  return wrap(s);
};


/* ---------- أجهزة صغيرة ---------- */
S.kettle=function(hl){
  var s='<path d="M150 70 h120 q22 0 22 24 v70 q0 34 -34 34 h-96 q-34 0 -34 -34 v-70 q0 -24 22 -24z" fill="#DCE6E9" stroke="#8FA3A8" stroke-width="3"/>'
  +'<path d="M150 74 q-30 40 0 96" fill="none" stroke="#8FA3A8" stroke-width="7" stroke-linecap="round"/>'
  +'<g id="p-handle"><path d="M292 92 q34 4 34 34 q0 30 -34 34" fill="none" stroke="#9FB3B8" stroke-width="9" stroke-linecap="round"/></g>'
  +'<g id="p-lid"><rect x="168" y="52" width="84" height="20" rx="9" fill="#C9D6DA" stroke="#8FA3A8" stroke-width="2.4"/><circle cx="210" cy="46" r="7" fill="#8FA3A8"/></g>'
  +'<g id="p-switch"><rect x="196" y="196" width="34" height="18" rx="8" fill="#B24A2A"/></g>'
  +'<g id="p-element"><path d="M150 176 q60 22 120 0" fill="none" stroke="#C8483A" stroke-width="6"/></g>'
  +'<g id="p-thermo"><circle cx="250" cy="150" r="12" fill="#E8B96B" stroke="#B9853A" stroke-width="2.4"/></g>'
  +'<g id="p-base"><ellipse cx="210" cy="222" rx="66" ry="12" fill="#C9D6DA" stroke="#8FA3A8" stroke-width="2.4"/></g>';
  return wrap(s);
};
S.iron=function(hl){
  var s='<path d="M120 150 q40 -70 150 -70 h40 q24 0 24 24 v30 q0 30 -40 30 h-150 q-24 0 -24 -14z" fill="#DCE6E9" stroke="#8FA3A8" stroke-width="3"/>'
  +'<g id="p-sole"><path d="M96 164 h250 q0 26 -30 30 h-190 q-30 -4 -30 -30z" fill="#9FB3B8"/></g>'
  +'<g id="p-handle"><path d="M190 80 q60 -26 110 6" fill="none" stroke="#8FA3A8" stroke-width="12" stroke-linecap="round"/></g>'
  +'<g id="p-thermo"><circle cx="300" cy="128" r="13" fill="#E8B96B" stroke="#B9853A" stroke-width="2.4"/></g>'
  +'<g id="p-cord"><path d="M120 150 q-40 10 -46 44" fill="none" stroke="#6E8185" stroke-width="6" stroke-linecap="round"/></g>'
  +'<g id="p-tank"><rect x="150" y="104" width="70" height="26" rx="8" fill="#CFE0E5" stroke="#8FA3A8" stroke-width="2.2"/></g>';
  return wrap(s);
};
S.blender=function(hl){
  var s='<path d="M168 46 h84 l-12 96 h-60z" fill="#E7F0EE" stroke="#8FA3A8" stroke-width="3"/>'
  +'<rect x="150" y="40" width="120" height="16" rx="7" fill="#C9D6DA" stroke="#8FA3A8" stroke-width="2.4"/>'
  +'<g id="p-blade"><path d="M186 142 h48" stroke="#9FB3B8" stroke-width="7" stroke-linecap="round"/><path d="M186 142 l-14 -12 M234 142 l14 -12" stroke="#C8483A" stroke-width="4"/></g>'
  +'<g id="p-motor"><rect x="160" y="156" width="100" height="58" rx="12" fill="#DCE6E9" stroke="#8FA3A8" stroke-width="3"/></g>'
  +'<g id="p-switch"><rect x="176" y="176" width="26" height="18" rx="7" fill="#B24A2A"/><rect x="218" y="176" width="26" height="18" rx="7" fill="#8FA3A8"/></g>'
  +'<g id="p-coupling"><rect x="196" y="136" width="28" height="16" rx="5" fill="#B9853A"/></g>'
  +'<g id="p-jar"><path d="M176 60 h68" stroke="#CFE0E5" stroke-width="5"/></g>';
  return wrap(s);
};
S.fan=function(hl){
  var s='<circle cx="210" cy="132" r="86" fill="#F1F6F7" stroke="#9FB3B8" stroke-width="3"/>'
  +'<g id="p-blade"><path d="M210 132 q-46 -18 -30 -56 q34 6 30 56z" fill="#DCE6E9" stroke="#8FA3A8" stroke-width="2"/>'
  +'<path d="M210 132 q18 46 56 30 q-6 -34 -56 -30z" fill="#DCE6E9" stroke="#8FA3A8" stroke-width="2"/>'
  +'<path d="M210 132 q46 18 30 56 q-34 -6 -30 -56z" fill="#DCE6E9" stroke="#8FA3A8" stroke-width="2"/></g>'
  +'<circle cx="210" cy="132" r="12" fill="#B24A2A"/>'
  +'<g id="p-motor"><rect x="188" y="222" width="44" height="20" rx="8" fill="#C9D6DA" stroke="#8FA3A8" stroke-width="2.4"/></g>'
  +'<g id="p-switch"><rect x="196" y="196" width="12" height="10" rx="4" fill="#8FA3A8"/><rect x="212" y="196" width="12" height="10" rx="4" fill="#8FA3A8"/></g>'
  +'<g id="p-capacitor"><circle cx="146" cy="200" r="12" fill="#E8B96B" stroke="#B9853A" stroke-width="2.4"/></g>'
  +'<path d="M124 132 q0 -86 86 -86 q86 0 86 86" fill="none" stroke="#9FB3B8" stroke-width="4"/>';
  return wrap(s);
};
S.toaster=function(hl){
  var s='<rect x="128" y="112" width="164" height="86" rx="18" fill="#DCE6E9" stroke="#8FA3A8" stroke-width="3"/>'
  +'<g id="p-slot"><rect x="150" y="96" width="52" height="14" rx="7" fill="#B7C8CC"/><rect x="218" y="96" width="52" height="14" rx="7" fill="#B7C8CC"/></g>'
  +'<g id="p-lever"><rect x="296" y="120" width="12" height="40" rx="6" fill="#8FA3A8"/></g>'
  +'<g id="p-element"><path d="M150 170 h120" stroke="#C8483A" stroke-width="5"/></g>'
  +'<g id="p-timer"><circle cx="168" cy="146" r="12" fill="#E8B96B" stroke="#B9853A" stroke-width="2.4"/></g>'
  +'<path d="M150 198 h120" stroke="#9FB3B8" stroke-width="4"/>';
  return wrap(s);
};

/* ---------- رسومات صغيرة للخطوات ---------- */
var G = {};
window.GLYPH = G;
function g(inner){ return '<svg viewBox="0 0 64 48" xmlns="http://www.w3.org/2000/svg">'+inner+'</svg>'; }
G.power=g('<path d="M32 8 v14" stroke="#B24A2A" stroke-width="4" stroke-linecap="round"/><path d="M20 14 a18 18 0 1 0 24 0" fill="none" stroke="#B24A2A" stroke-width="4" stroke-linecap="round"/>');
G.water=g('<path d="M32 6 s14 15 14 24 a14 14 0 0 1 -28 0 c0 -9 14 -24 14 -24z" fill="none" stroke="#3E7F94" stroke-width="3.4"/>');
G.gas=g('<rect x="20" y="12" width="24" height="26" rx="6" fill="none" stroke="#8A5A2B" stroke-width="3"/><path d="M32 4 v8" stroke="#8A5A2B" stroke-width="3" stroke-linecap="round"/>');
G.screw=g('<rect x="8" y="20" width="34" height="8" rx="3" fill="#8C9A9E"/><rect x="40" y="12" width="8" height="24" rx="3" fill="#6E8185"/>');
G.wrench=g('<rect x="6" y="20" width="20" height="7" rx="3" fill="#8C9A9E"/><rect x="24" y="13" width="8" height="6" rx="2" fill="#8C9A9E"/><rect x="24" y="28" width="8" height="6" rx="2" fill="#8C9A9E"/><polygon points="48,12 56,17 56,30 48,35 40,30 40,17" fill="#6E8185"/>');
G.clean=g('<circle cx="30" cy="24" r="12" fill="none" stroke="#41684B" stroke-width="3"/><path d="M44 12 l8 8 M52 12 l-8 8" stroke="#41684B" stroke-width="3" stroke-linecap="round"/>');
G.replace=g('<path d="M14 24 h22" stroke="#B24A2A" stroke-width="3"/><path d="M30 16 l10 8 -10 8" fill="none" stroke="#B24A2A" stroke-width="3" stroke-linecap="round"/><rect x="44" y="14" width="12" height="20" rx="4" fill="none" stroke="#B24A2A" stroke-width="2.6"/>');
G.test=g('<circle cx="26" cy="22" r="12" fill="none" stroke="#3E7F94" stroke-width="3"/><path d="M34 32 l10 10" stroke="#3E7F94" stroke-width="4" stroke-linecap="round"/>');
G.wait=g('<circle cx="32" cy="24" r="14" fill="none" stroke="#8A5A2B" stroke-width="3"/><path d="M32 16 v9 l7 5" fill="none" stroke="#8A5A2B" stroke-width="3" stroke-linecap="round"/>');
G.check=g('<path d="M18 25 l8 8 l20 -20" fill="none" stroke="#41684B" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/>');
G.warn=g('<path d="M32 8 l18 32 h-36z" fill="none" stroke="#C79A3C" stroke-width="3" stroke-linejoin="round"/><path d="M32 20 v9" stroke="#C79A3C" stroke-width="3" stroke-linecap="round"/>');
G.call=g('<path d="M18 12 q-6 0 -4 8 q4 16 18 20 q8 2 8 -4 l0 -6 -8 -4 -4 4 q-6 -3 -8 -8 l4 -4 -4 -6z" fill="none" stroke="#B24A2A" stroke-width="2.8" stroke-linejoin="round"/>');
G.tools=g('<path d="M14 34 l18 -18" stroke="#8C9A9E" stroke-width="4" stroke-linecap="round"/><circle cx="40" cy="14" r="7" fill="none" stroke="#8C9A9E" stroke-width="3"/>');
G.filter=g('<rect x="12" y="12" width="40" height="24" rx="5" fill="none" stroke="#8FA3A8" stroke-width="3"/><path d="M20 18 v12 M28 18 v12 M36 18 v12 M44 18 v12" stroke="#8FA3A8" stroke-width="2"/>');
G.seal=g('<circle cx="32" cy="24" r="13" fill="none" stroke="#6E8185" stroke-width="6"/>');
G.drain=g('<path d="M14 20 h36 v8 h-36z" fill="none" stroke="#3E7F94" stroke-width="3"/><path d="M32 28 v12" stroke="#3E7F94" stroke-width="3"/><circle cx="32" cy="44" r="2.6" fill="#3E7F94"/>');
G.level=g('<rect x="16" y="10" width="32" height="28" rx="6" fill="none" stroke="#41684B" stroke-width="3"/><path d="M22 24 h20" stroke="#41684B" stroke-width="3"/><circle cx="32" cy="24" r="4" fill="#41684B"/>');
G.tape=g('<rect x="28" y="6" width="8" height="36" rx="3" fill="#B4C3C6"/><path d="M22 14 h20 M22 22 h20 M22 30 h20" stroke="#C79A3C" stroke-width="2.6" stroke-linecap="round"/>');
G.reset=g('<path d="M18 24 a14 14 0 1 1 6 12" fill="none" stroke="#3F6FA0" stroke-width="3" stroke-linecap="round"/><path d="M18 16 v10 h10" fill="none" stroke="#3F6FA0" stroke-width="3" stroke-linecap="round"/>');
G.measure=g('<rect x="10" y="18" width="44" height="12" rx="3" fill="none" stroke="#8A5A2B" stroke-width="3"/><path d="M18 18 v6 M26 18 v8 M34 18 v6 M42 18 v8" stroke="#8A5A2B" stroke-width="2"/>');
G.open=g('<path d="M20 34 h26" stroke="#8C9A9E" stroke-width="4" stroke-linecap="round"/><path d="M24 34 a10 10 0 0 1 10 -10 h10" fill="none" stroke="#8C9A9E" stroke-width="3"/>');
G.photo=g('<rect x="14" y="12" width="36" height="26" rx="4" fill="none" stroke="#8FA3A8" stroke-width="3"/><circle cx="32" cy="25" r="6" fill="none" stroke="#8FA3A8" stroke-width="2.4"/>');

S._mark=mark;
})();
