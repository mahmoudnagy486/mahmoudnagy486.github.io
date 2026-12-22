// Offline prayer times. No network, no dependency.
// Egyptian General Authority of Survey: fajr 19.5, isha 17.5, asr factor 1 (Shafi'i).
var METHODS = {
  egypt:  { name: 'الهيئة المصرية العامة للمساحة', fajr: 19.5, isha: 17.5, asr: 1 },
  umm:    { name: 'أم القرى (٩٠ دقيقة بعد المغرب)', fajr: 18.5, isha: 90, asr: 1, ishaMinutes: 90 },
  mwl:    { name: 'رابطة العالم الإسلامي', fajr: 18, isha: 17, asr: 1 },
  karachi:{ name: 'كراتشي', fajr: 18, isha: 18, asr: 1 },
  dubai:  { name: 'دبي', fajr: 18.2, isha: 18.2, asr: 1 },
  turkey: { name: 'تركيا', fajr: 18, isha: 17, asr: 1 }
};
function dsin(d){ return Math.sin(d*Math.PI/180); }
function dcos(d){ return Math.cos(d*Math.PI/180); }
function dtan(d){ return Math.tan(d*Math.PI/180); }
function darcsin(x){ return Math.asin(x)*180/Math.PI; }
function darccos(x){ return Math.acos(x)*180/Math.PI; }
function darctan2(y,x){ var r=Math.atan2(y,x)*180/Math.PI; return r; }
function fixAngle(a){ a=a-360*Math.floor(a/360); return a<0?a+360:a; }
function fixHour(a){ a=a-24*Math.floor(a/24); return a<0?a+24:a; }

// Julian day for a UTC date
function julian(y,m,d){
  if (m<=2){ y-=1; m+=12; }
  var A=Math.floor(y/100), B=2-A+Math.floor(A/4);
  return Math.floor(365.25*(y+4716))+Math.floor(30.6001*(m+1))+d+B-1524.5;
}
// sun position (declination, equation of time) for a given julian day + fraction
function sunPosition(jd){
  var D = jd - 2451545.0;
  var g = fixAngle(357.529 + 0.98560028*D);
  var q = fixAngle(280.459 + 0.98564736*D);
  var L = fixAngle(q + 1.915*dsin(g) + 0.020*dsin(2*g));
  var e = 23.439 - 0.00000036*D;
  var RA = fixHour(darctan2(dcos(e)*dsin(L), dcos(L))/15);
  var eqt = q/15 - RA;                      // equation of time in hours
  if (eqt > 12) eqt -= 24; if (eqt < -12) eqt += 24;
  var decl = darcsin(dsin(e)*dsin(L));
  return { decl: decl, eqt: eqt };
}
// hour angle (hours) at which the sun reaches altitude `alt` (degrees)
function hourAngle(alt, lat, decl){
  var c = (dsin(alt) - dsin(lat)*dsin(decl)) / (dcos(lat)*dcos(decl));
  if (c > 1 || c < -1) return null;         // never reaches that altitude
  return darccos(c)/15;
}
function asrAngle(factor, lat, decl){
  // arccot(factor + tan|lat-decl|): the sun's altitude at العصر
  return darctan2(1, factor + dtan(Math.abs(lat-decl)));
}
/* timesFor(dateObj, lat, lng, tzOffsetHours, methodKey) -> {fajr,sunrise,dhuhr,asr,maghrib,isha} in decimal hours (local) */
function timesFor(y, mo, dy, lat, lng, tz, methodKey){
  var M = METHODS[methodKey] || METHODS.egypt;
  var jd = julian(y, mo, dy) - lng/(15*24);
  var sp = sunPosition(jd);
  var noon = 12 + tz - lng/15 - sp.eqt;
  var out = { method: M.name };
  var ha = hourAngle(-0.833, lat, sp.decl);
  out.sunrise = ha === null ? null : noon - ha;
  out.maghrib = ha === null ? null : noon + ha;
  out.dhuhr   = noon;                        // solar noon, no offset
  var af = asrAngle(M.asr, lat, sp.decl);
  var haA = hourAngle(af, lat, sp.decl);
  out.asr = haA === null ? null : noon + haA;
  var haF = hourAngle(-M.fajr, lat, sp.decl);
  out.fajr = haF === null ? null : noon - haF;
  if (M.ishaMinutes) out.isha = out.maghrib === null ? null : out.maghrib + M.ishaMinutes/60;
  else { var haI = hourAngle(-M.isha, lat, sp.decl); out.isha = haI === null ? null : noon + haI; }
  return out;
}
function hm(h){ if (h===null||h===undefined) return '—'; h=fixHour(h); var m=Math.round(h*60); var hh=Math.floor(m/60), mm=m%60; if(mm===60){hh++;mm=0;} return (hh<10?'0':'')+hh+':'+(mm<10?'0':'')+mm; }
window.PRAY={timesFor:timesFor, hm:hm, METHODS:METHODS};
