/* IR protocol encoders -> {freq, pattern[]} (µs). Supports the protocols used by the library. */
(function(){
function bytes(h){
  if(!h) return [0,0,0,0];
  const parts=String(h).trim().split(/[\s,]+/).filter(x=>x!=='');
  const out=[];
  for(const p of parts){
    let v = p.indexOf('0x')===0 ? parseInt(p,16) : (/^[0-9]+$/.test(p) && p.length<=2 && parts.length>1 ? parseInt(p,16) : parseInt(p,16));
    if(isNaN(v)) v=0;
    out.push(v&0xFF);
  }
  while(out.length<4) out.push(0);
  return out;
}
const LSB=(v,n)=>{const a=[];for(let i=0;i<n;i++)a.push((v>>i)&1);return a;};
const MSB=(v,n)=>{const a=[];for(let i=n-1;i>=0;i--)a.push((v>>i)&1);return a;};

function necFrame(bits, leadOn, leadOff, unit, oneOff, stop){
  const p=[leadOn,leadOff];
  for(const b of bits){ p.push(unit, b? oneOff : unit); }
  p.push(unit);
  return p;
}
function necLike(addr, cmd, opts){
  const o=Object.assign({freq:38000,leadOn:9000,leadOff:4500,unit:560,oneOff:1690,addrBits:8,cmdBits:8,invert:true},opts||{});
  let bits=[];
  if(o.addrBits===16){
    // NECext: 16-bit address sent as low byte then high byte (no inversion), then cmd + ~cmd = 32 bits
    bits=bits.concat(LSB(addr&0xFF,8), LSB((addr>>8)&0xFF,8));
  } else {
    bits=bits.concat(LSB(addr&0xFF,8), LSB((~addr)&0xFF,8));
  }
  bits=bits.concat(LSB(cmd&0xFF,8), LSB((~cmd)&0xFF,8));
  return {freq:o.freq, pattern:necFrame(bits,o.leadOn,o.leadOff,o.unit,o.oneOff)};
}
function samsung(addr,cmd){
  const bits=LSB(addr&0xFF,8).concat(LSB(addr&0xFF,8), LSB(cmd&0xFF,8), LSB((~cmd)&0xFF,8));
  return {freq:38000, pattern:necFrame(bits,4500,4500,560,1690)};
}
function sony(bitsCount, addr, cmd){
  let bits;
  if(bitsCount===12) bits=LSB(cmd&0x7F,7).concat(LSB(addr&0x1F,5));
  else if(bitsCount===15) bits=LSB(cmd&0x7F,7).concat(LSB(addr&0xFF,8));
  else bits=LSB(cmd&0x7F,7).concat(LSB(addr&0x1FFF,13));
  const p=[2400,600];
  for(const b of bits) p.push(600, b?1200:600);
  return {freq:40000, pattern:p};
}
function rle(levels, unit){
  if(levels.length && levels[0]===0) levels=levels.slice(1);
  const p=[]; let i=0;
  while(i<levels.length){
    const v=levels[i]; let n=1;
    while(i+n<levels.length && levels[i+n]===v) n++;
    p.push(n*unit); i+=n;
  }
  return p;
}
function rc5(addr,cmd,ext){
  const bits=[1, (ext?1:0), 0].concat(MSB(cmd&0x3F,6), MSB(addr&0x1F,5));
  let levels=[];
  for(const b of bits) levels = levels.concat(b? [0,1] : [1,0]);
  return {freq:36000, pattern: rle(levels, 889)};
}
function rc6(addr,cmd){
  // RC6 mode 0: 1 start bit(1), 1 field(0), 1 toggle, 8 addr, 8 cmd  = 20 bits
  const bits=[1,0,0].concat(LSB(addr&0xFF,8), LSB(cmd&0xFF,8));
  const p=[2666,889];
  for(const b of bits){ p.push(444, b?888:444); }
  p.push(444);
  return {freq:36000, pattern:p};
}
function jvc(addr,cmd){
  const bits=LSB(addr&0xFF,8).concat(LSB(cmd&0xFF,8));
  const p=[8400,4200];
  for(const b of bits) p.push(526, b?1574:526);
  p.push(526);
  return {freq:38000, pattern:p};
}
function panasonic(addr,cmd){
  // Kaseikyo: 48 bits, LSB-first per byte
  const oem=0x2002;
  const bits=LSB(oem&0xFFFF,16).concat(LSB(addr&0xFF,8), LSB((addr>>8)&0xFF,8), LSB(cmd&0xFF,8), LSB((~cmd)&0xFF,8));
  const p=[3456,1728];
  for(const b of bits) p.push(432, b?1296:432);
  p.push(432);
  return {freq:37000, pattern:p};
}
function pioneer(addr,cmd){
  const bits=LSB(addr&0xFF,8).concat(LSB((~addr)&0xFF,8), LSB(cmd&0xFF,8), LSB((~cmd)&0xFF,8));
  const p=[8500,4224];
  for(const b of bits) p.push(528, b?1584:528);
  p.push(528);
  return {freq:40000, pattern:p};
}
function rca(addr,cmd){
  const bits=LSB(addr&0xFFF,12).concat(LSB(cmd&0xFF,8));
  const p=[4000,4000];
  for(const b of bits) p.push(500, b?1000:500);
  p.push(500);
  return {freq:56000, pattern:p};
}
function encode(proto, addrHex, cmdHex, subHex){
  const a=bytes(addrHex), c=bytes(cmdHex), sb=bytes(subHex);
  let P=String(proto||'').trim();
  const PU=P.toUpperCase();
  if(PU==='NEC1'||PU==='NEC2'||/^NEC1-/.test(PU)||/^NEC2-/.test(PU)||PU==='NEC1-F16') P='NEC';
  if(PU==='JVC{2}'||PU==='JVC-48') P='JVC';
  if(PU==='RC5-7F') P='RC5';
  if(PU==='RC6-6-20') P='RC6';
  if(PU==='RCA-38') P='RCA';
  if(PU==='PANASONIC_OLD') P='Panasonic';
  const addr=a[0], cmd=c[0];
  switch(P){
    case 'NEC': case 'NEC1': case 'NEC2': case 'Aiwa': case 'Mitsubishi': case 'DirecTV':
      return necLike(addr,cmd);
    case 'NECext':
      return necLike(addr | (a[1]<<8), cmd, {addrBits:16});
    case 'NECx1': case 'NECx2': {
      // 16-bit device: low byte from device column, high byte from subdevice column
      const dev16 = (addr & 0xFF) | ((sb[0] & 0xFF) << 8);
      return necLike(dev16, cmd, {addrBits:16});
    }
    case 'NEC42': {
      const bits=LSB(addr,8).concat(LSB((~addr)&0xFF,8), LSB(cmd&0x3FFF,14), LSB((~(cmd&0x3FFF))&0x3FFF,14));
      return {freq:38000, pattern:necFrame(bits,9000,4500,560,1690)};
    }
    case 'Samsung32': return samsung(addr,cmd);
    case 'SIRC': case 'Sony12': return sony(12,addr,cmd);
    case 'SIRC15': case 'Sony15': return sony(15,addr,cmd);
    case 'SIRC20': case 'Sony20': return sony(20,addr,cmd);
    case 'RC5': return rc5(addr,cmd,false);
    case 'RC5X': return rc5(addr,cmd,true);
    case 'RC6': case 'MCE': return rc6(addr,cmd);
    case 'JVC': return jvc(addr,cmd);
    case 'Kaseikyo': case 'Panasonic': return panasonic(addr,cmd);
    case 'Pioneer': return pioneer(addr,cmd);
    case 'RCA': return rca(addr,cmd);
    default: return null;
  }
}
function supported(proto){ return !!encode(proto,'00 00 00 00','00 00 00 00'); }
window.IRCODE={encode, supported};
})();
