/* FIG3D — موديل 3D واقعى بيتحرك من العضم */
window.FIG3D = (function () {
  var loaded = null, loading = null;
  var cache = {};   // pattern -> poses

  function d2r(a) { return a * Math.PI / 180; }

  /* بوز: {bone:[x,y,z]} + hipY */
  function P(o) { var p = { b: {}, hipY: 0 }; for (var k in o) p[k] = o[k]; return p; }

  /* مساعدات: الذراع الشمال واليمين (الراحة = جنب الجسم) */
  function LA(flex, ab) { return [flex || 0, 0, -40 + (ab || 0)]; }
  function RA(flex, ab) { return [flex || 0, 0, 40 - (ab || 0)]; }
  function LE(e) { return [e || 0, 0, 0]; }
  function RE(e) { return [e || 0, 0, 0]; }

  /* ===== تلوين العضلة المستهدفة: هالات مضيئة فوق العضلة ===== */
  var MUSCLE_ZONES = {
    chest:      [{ a: 'Spine01', b: 'Spine', t: 0.5, fwd: 0.05, w: 0.17, h: 0.10 }],
    abs:        [{ a: 'Hips', b: 'Spine01', t: 0.58, fwd: 0.05, w: 0.13, h: 0.15 }],
    obliques:   [{ a: 'Hips', b: 'Spine01', t: 0.55, fwd: 0.02, side: 0.085, w: 0.07, h: 0.13 },
                 { a: 'Hips', b: 'Spine01', t: 0.55, fwd: 0.02, side: -0.085, w: 0.07, h: 0.13 }],
    lats:       [{ a: 'Spine01', b: 'Spine01', t: 0, fwd: -0.02, side: 0.10, w: 0.10, h: 0.15 },
                 { a: 'Spine01', b: 'Spine01', t: 0, fwd: -0.02, side: -0.10, w: 0.10, h: 0.15 }],
    lowerback:  [{ a: 'Hips', b: 'Spine01', t: 0.4, fwd: -0.06, w: 0.16, h: 0.14 }],
    traps:      [{ a: 'Spine', b: 'neck', t: 0.55, fwd: -0.02, w: 0.17, h: 0.08 }],
    delts:      [{ a: 'LeftArm', b: 'LeftArm', t: 0, up: 0.01, w: 0.09, h: 0.09 },
                 { a: 'RightArm', b: 'RightArm', t: 0, up: 0.01, w: 0.09, h: 0.09 }],
    biceps:     [{ a: 'LeftArm', b: 'LeftForeArm', t: 0.5, fwd: 0.015, w: 0.08, h: 0.11 },
                 { a: 'RightArm', b: 'RightForeArm', t: 0.5, fwd: 0.015, w: 0.08, h: 0.11 }],
    triceps:    [{ a: 'LeftArm', b: 'LeftForeArm', t: 0.5, fwd: -0.015, w: 0.08, h: 0.11 },
                 { a: 'RightArm', b: 'RightForeArm', t: 0.5, fwd: -0.015, w: 0.08, h: 0.11 }],
    forearms:   [{ a: 'LeftForeArm', b: 'LeftHand', t: 0.45, w: 0.07, h: 0.11 },
                 { a: 'RightForeArm', b: 'RightHand', t: 0.45, w: 0.07, h: 0.11 }],
    quads:      [{ a: 'LeftUpLeg', b: 'LeftLeg', t: 0.48, fwd: 0.02, w: 0.105, h: 0.19 },
                 { a: 'RightUpLeg', b: 'RightLeg', t: 0.48, fwd: 0.02, w: 0.105, h: 0.19 }],
    hamstrings: [{ a: 'LeftUpLeg', b: 'LeftLeg', t: 0.48, fwd: -0.02, w: 0.095, h: 0.18 },
                 { a: 'RightUpLeg', b: 'RightLeg', t: 0.48, fwd: -0.02, w: 0.095, h: 0.18 }],
    glutes:     [{ a: 'Hips', b: 'Hips', t: 0, fwd: -0.06, side: 0.055, up: -0.05, w: 0.11, h: 0.10 },
                 { a: 'Hips', b: 'Hips', t: 0, fwd: -0.06, side: -0.055, up: -0.05, w: 0.11, h: 0.10 }],
    calves:     [{ a: 'LeftLeg', b: 'LeftFoot', t: 0.5, fwd: -0.015, w: 0.09, h: 0.13 },
                 { a: 'RightLeg', b: 'RightFoot', t: 0.5, fwd: -0.015, w: 0.09, h: 0.13 }]
  };
  var GLOW_TEX = null, GLOW_GEO = null;
  function glowGeo() {
    if (!GLOW_GEO) GLOW_GEO = new THREE.SphereGeometry(1, 16, 12);
    return GLOW_GEO;
  }
  function glowTexture() {
    if (GLOW_TEX) return GLOW_TEX;
    var c = document.createElement('canvas'); c.width = c.height = 128;
    var g = c.getContext('2d');
    var grd = g.createRadialGradient(64, 64, 3, 64, 64, 63);
    grd.addColorStop(0, 'rgba(190,255,60,0.92)');
    grd.addColorStop(0.45, 'rgba(170,240,40,0.62)');
    grd.addColorStop(0.75, 'rgba(198,242,78,0.22)');
    grd.addColorStop(1, 'rgba(198,242,78,0)');
    g.fillStyle = grd; g.beginPath(); g.arc(64, 64, 63, 0, 7); g.fill();
    GLOW_TEX = new THREE.CanvasTexture(c);
    if (THREE.SRGBColorSpace) GLOW_TEX.colorSpace = THREE.SRGBColorSpace;
    return GLOW_TEX;
  }

  var PAT = {
    stand: { dur: 2600, A: P({}), B: P({}) },
    squat: {
      dur: 2600, labelA: 'واقف', labelB: 'تحت',
      A: P({ b: { Hips: [4, 0, 0], Spine: [3, 0, 0], LeftUpLeg: [-6, 0, -2], RightUpLeg: [-6, 0, 2], LeftLeg: [10, 0, 0], RightLeg: [10, 0, 0], LeftArm: LA(6, 0), RightArm: RA(6, 0), LeftForeArm: LE(12), RightForeArm: RE(12) } }),
      B: P({ hipY: -0.60, b: { Hips: [26, 0, 0], Spine: [12, 0, 0], Spine01: [8, 0, 0], LeftUpLeg: [-104, 0, -5], RightUpLeg: [-104, 0, 5], LeftLeg: [118, 0, 0], RightLeg: [118, 0, 0], LeftFoot: [-40, 0, 0], RightFoot: [-40, 0, 0], LeftArm: LA(92, 10), RightArm: RA(92, 10), LeftForeArm: LE(10), RightForeArm: RE(10) } })
    },
    hinge: {
      dur: 2800, labelA: 'واقف', labelB: 'نازل',
      A: P({ b: { Spine: [6, 0, 0], LeftUpLeg: [-6, 0, -2], RightUpLeg: [-6, 0, 2], LeftLeg: [10, 0, 0], RightLeg: [10, 0, 0], LeftArm: LA(4, 0), RightArm: RA(4, 0) } }),
      B: P({ hipY: -0.05, b: { Hips: [26, 0, 0], Spine: [26, 0, 0], Spine01: [14, 0, 0], LeftUpLeg: [-24, 0, -3], RightUpLeg: [-24, 0, 3], LeftLeg: [30, 0, 0], RightLeg: [30, 0, 0], LeftArm: LA(-30, 0), RightArm: RA(-30, 0), LeftForeArm: LE(6), RightForeArm: RE(6) } })
    },
    row: {
      dur: 2400, labelA: 'ممدود', labelB: 'مسحوب',
      A: P({ b: { Hips: [26, 0, 0], Spine: [26, 0, 0], Spine01: [14, 0, 0], LeftUpLeg: [-24, 0, -3], RightUpLeg: [-24, 0, 3], LeftLeg: [30, 0, 0], RightLeg: [30, 0, 0], LeftArm: LA(-30, 0), RightArm: RA(-30, 0) } }),
      B: P({ b: { Hips: [26, 0, 0], Spine: [26, 0, 0], Spine01: [14, 0, 0], LeftUpLeg: [-24, 0, -3], RightUpLeg: [-24, 0, 3], LeftLeg: [30, 0, 0], RightLeg: [30, 0, 0], LeftArm: LA(-16, 4), RightArm: RA(-16, 4), LeftForeArm: LE(96), RightForeArm: RE(96) } })
    },
    curl: {
      dur: 2400, labelA: 'ممدود', labelB: 'مثنى',
      A: P({ b: { LeftArm: LA(-4, 0), RightArm: RA(-4, 0), LeftForeArm: LE(10), RightForeArm: RE(10) } }),
      B: P({ b: { LeftArm: LA(-4, 0), RightArm: RA(-4, 0), LeftForeArm: LE(122), RightForeArm: RE(122) } })
    },
    tricep: {
      dur: 2400, labelA: 'مثنى', labelB: 'ممدود',
      A: P({ b: { LeftArm: LA(-8, 0), RightArm: RA(-8, 0), LeftForeArm: LE(88), RightForeArm: RE(88) } }),
      B: P({ b: { LeftArm: LA(-8, 0), RightArm: RA(-8, 0), LeftForeArm: LE(4), RightForeArm: RE(4) } })
    },
    overext: {
      dur: 2500, labelA: 'مثنى', labelB: 'ممدود',
      A: P({ b: { LeftArm: LA(150, 0), RightArm: RA(150, 0), LeftForeArm: LE(100), RightForeArm: RE(100) } }),
      B: P({ b: { LeftArm: LA(150, 0), RightArm: RA(150, 0), LeftForeArm: LE(4), RightForeArm: RE(4) } })
    },
    lateral: {
      dur: 2400, labelA: 'تحت', labelB: 'فوق',
      A: P({ b: { LeftArm: LA(0, 2), RightArm: RA(0, 2), LeftForeArm: LE(10), RightForeArm: RE(10) } }),
      B: P({ b: { LeftArm: LA(0, 56), RightArm: RA(0, 56), LeftForeArm: LE(10), RightForeArm: RE(10) } })
    },
    frontraise: {
      dur: 2400, labelA: 'تحت', labelB: 'فوق',
      A: P({ b: { LeftArm: LA(2, 0), RightArm: RA(2, 0), LeftForeArm: LE(8), RightForeArm: RE(8) } }),
      B: P({ b: { LeftArm: LA(84, 4), RightArm: RA(84, 4), LeftForeArm: LE(8), RightForeArm: RE(8) } })
    },
    press: {
      dur: 2500, labelA: 'تحت', labelB: 'فوق',
      A: P({ b: { LeftArm: LA(6, 40), RightArm: RA(6, 40), LeftForeArm: LE(84), RightForeArm: RE(84) } }),
      B: P({ b: { LeftArm: LA(158, 6), RightArm: RA(158, 6), LeftForeArm: LE(8), RightForeArm: RE(8) } })
    },
    fly: {
      cam: { p: [3.15, 0.92, 1.35], t: [0, 0.30, 0] }, dur: 2600, labelA: 'مفتوح', labelB: 'مقفول',
      A: P({ hipY: 0, b: { Hips: [-84, 0, 0], LeftUpLeg: [-40, 0, -10], RightUpLeg: [-40, 0, 10], LeftLeg: [60, 0, 0], RightLeg: [60, 0, 0], LeftArm: LA(30, 56), RightArm: RA(30, 56), LeftForeArm: LE(16), RightForeArm: RE(16) } }),
      B: P({ hipY: 0, b: { Hips: [-84, 0, 0], LeftUpLeg: [-40, 0, -10], RightUpLeg: [-40, 0, 10], LeftLeg: [60, 0, 0], RightLeg: [60, 0, 0], LeftArm: LA(62, 22), RightArm: RA(62, 22), LeftForeArm: LE(16), RightForeArm: RE(16) } })
    },
    pushup: {
      cam: { p: [2.9, 0.85, 0.45], t: [0, 0.36, 0] }, dur: 2400, labelA: 'فوق', labelB: 'تحت',
      A: P({ hipY: 0, b: { Hips: [86, 0, 0], LeftUpLeg: [-10, 0, -5], RightUpLeg: [-10, 0, 5], LeftLeg: [4, 0, 0], RightLeg: [4, 0, 0], LeftFoot: [-30, 0, 0], RightFoot: [-30, 0, 0], LeftArm: LA(62, 12), RightArm: RA(62, 12), LeftForeArm: LE(4), RightForeArm: RE(4) } }),
      B: P({ hipY: 0, b: { Hips: [86, 0, 0], LeftUpLeg: [-10, 0, -5], RightUpLeg: [-10, 0, 5], LeftLeg: [4, 0, 0], RightLeg: [4, 0, 0], LeftFoot: [-30, 0, 0], RightFoot: [-30, 0, 0], LeftArm: LA(58, 14), RightArm: RA(58, 14), LeftForeArm: LE(72), RightForeArm: RE(72) } })
    },
    plank: {
      cam: { p: [2.9, 0.85, 0.45], t: [0, 0.34, 0] }, dur: 3000, labelA: 'ثابت', labelB: 'ثابت',
      A: P({ hipY: 0, b: { Hips: [86, 0, 0], LeftUpLeg: [-10, 0, -5], RightUpLeg: [-10, 0, 5], LeftLeg: [4, 0, 0], RightLeg: [4, 0, 0], LeftFoot: [-30, 0, 0], RightFoot: [-30, 0, 0], LeftArm: LA(64, 12), RightArm: RA(64, 12), LeftForeArm: LE(88), RightForeArm: RE(88) } }),
      B: P({ hipY: 0, b: { Hips: [86, 0, 0], LeftUpLeg: [-10, 0, -5], RightUpLeg: [-10, 0, 5], LeftLeg: [4, 0, 0], RightLeg: [4, 0, 0], LeftFoot: [-30, 0, 0], RightFoot: [-30, 0, 0], LeftArm: LA(64, 12), RightArm: RA(64, 12), LeftForeArm: LE(90), RightForeArm: RE(90) } })
    },
    lunge: {
      dur: 2600, labelA: 'واقف', labelB: 'نازل',
      A: P({ b: { Spine: [4, 0, 0], LeftUpLeg: [-6, 0, -2], RightUpLeg: [-6, 0, 2], LeftLeg: [10, 0, 0], RightLeg: [10, 0, 0], LeftArm: LA(4, 0), RightArm: RA(4, 0) } }),
      B: P({ hipY: -0.34, b: { Spine: [8, 0, 0], LeftUpLeg: [-58, 0, -4], RightUpLeg: [16, 0, 4], LeftLeg: [66, 0, 0], RightLeg: [52, 0, 0], LeftFoot: [-14, 0, 0], RightFoot: [-30, 0, 0], LeftArm: LA(10, 0), RightArm: RA(10, 0) } })
    },
    bridge: {
      cam: { p: [3.15, 0.92, 1.35], t: [0, 0.30, 0] }, dur: 2600, labelA: 'تحت', labelB: 'فوق',
      A: P({ hipY: 0, b: { Hips: [-70, 0, 0], LeftUpLeg: [-64, 0, -12], RightUpLeg: [-64, 0, 12], LeftLeg: [92, 0, 0], RightLeg: [92, 0, 0], LeftArm: LA(-6, 8), RightArm: RA(-6, 8) } }),
      B: P({ hipY: 0, b: { Hips: [-70, 0, 0], LeftUpLeg: [-40, 0, -12], RightUpLeg: [-40, 0, 12], LeftLeg: [70, 0, 0], RightLeg: [70, 0, 0], LeftArm: LA(-6, 8), RightArm: RA(-6, 8) } })
    },
    hipthrust: {
      cam: { p: [3.15, 0.92, 1.35], t: [0, 0.30, 0] }, dur: 2600, labelA: 'تحت', labelB: 'فوق',
      A: P({ hipY: 0, b: { Hips: [-64, 0, 0], Spine: [30, 0, 0], LeftUpLeg: [-50, 0, -10], RightUpLeg: [-50, 0, 10], LeftLeg: [86, 0, 0], RightLeg: [86, 0, 0], LeftArm: LA(-10, 6), RightArm: RA(-10, 6) } }),
      B: P({ hipY: 0, b: { Hips: [-40, 0, 0], Spine: [10, 0, 0], LeftUpLeg: [-46, 0, -10], RightUpLeg: [-46, 0, 10], LeftLeg: [86, 0, 0], RightLeg: [86, 0, 0], LeftArm: LA(-10, 6), RightArm: RA(-10, 6) } })
    },
    pullup: {
      dur: 2600, labelA: 'معلق', labelB: 'فوق',
      A: P({ hipY: 0.10, noGround: true, b: { LeftArm: LA(160, 10), RightArm: RA(160, 10), LeftForeArm: LE(8), RightForeArm: RE(8), LeftUpLeg: [-10, 0, -4], RightUpLeg: [-10, 0, 4], LeftLeg: [24, 0, 0], RightLeg: [24, 0, 0] } }),
      B: P({ hipY: 0.10, noGround: true, b: { LeftArm: LA(160, 10), RightArm: RA(160, 10), LeftForeArm: LE(100), RightForeArm: RE(100), LeftUpLeg: [-14, 0, -4], RightUpLeg: [-14, 0, 4], LeftLeg: [30, 0, 0], RightLeg: [30, 0, 0] } })
    },
    pulldown: {
      dur: 2500, labelA: 'فوق', labelB: 'مسحوب',
      A: P({ hipY: 0, b: { Hips: [-88, 0, 0], LeftUpLeg: [-86, 0, -8], RightUpLeg: [-86, 0, 8], LeftLeg: [86, 0, 0], RightLeg: [86, 0, 0], LeftArm: LA(150, 16), RightArm: RA(150, 16), LeftForeArm: LE(8), RightForeArm: RE(8) } }),
      B: P({ hipY: 0, b: { Hips: [-88, 0, 0], LeftUpLeg: [-86, 0, -8], RightUpLeg: [-86, 0, 8], LeftLeg: [86, 0, 0], RightLeg: [86, 0, 0], LeftArm: LA(140, 24), RightArm: RA(140, 24), LeftForeArm: LE(92), RightForeArm: RE(92) } })
    },
    dip: {
      dur: 2400, labelA: 'فوق', labelB: 'تحت',
      A: P({ b: { Spine: [6, 0, 0], LeftArm: LA(-14, 4), RightArm: RA(-14, 4), LeftForeArm: LE(6), RightForeArm: RE(6), LeftUpLeg: [-14, 0, -6], RightUpLeg: [-14, 0, 6], LeftLeg: [26, 0, 0], RightLeg: [26, 0, 0] } }),
      B: P({ hipY: -0.20, b: { Spine: [12, 0, 0], LeftArm: LA(-14, 4), RightArm: RA(-14, 4), LeftForeArm: LE(84), RightForeArm: RE(84), LeftUpLeg: [-24, 0, -6], RightUpLeg: [-24, 0, 6], LeftLeg: [34, 0, 0], RightLeg: [34, 0, 0] } })
    },
    calf: {
      dur: 2000, labelA: 'تحت', labelB: 'فوق',
      A: P({ b: { LeftUpLeg: [-2, 0, -2], RightUpLeg: [-2, 0, 2], LeftLeg: [4, 0, 0], RightLeg: [4, 0, 0], LeftFoot: [12, 0, 0], RightFoot: [12, 0, 0], LeftArm: LA(4, 0), RightArm: RA(4, 0) } }),
      B: P({ hipY: 0.07, b: { LeftUpLeg: [-2, 0, -2], RightUpLeg: [-2, 0, 2], LeftLeg: [4, 0, 0], RightLeg: [4, 0, 0], LeftFoot: [-36, 0, 0], RightFoot: [-36, 0, 0], LeftArm: LA(4, 0), RightArm: RA(4, 0) } })
    },
    legcurl: {
      cam: { p: [3.15, 0.92, 1.35], t: [0, 0.30, 0] }, dur: 2400, labelA: 'مفرود', labelB: 'مسحوب',
      A: P({ hipY: 0, b: { Hips: [-88, 0, 0], LeftUpLeg: [4, 0, -6], RightUpLeg: [4, 0, 6], LeftLeg: [6, 0, 0], RightLeg: [6, 0, 0], LeftArm: LA(-8, 6), RightArm: RA(-8, 6) } }),
      B: P({ hipY: 0, b: { Hips: [-88, 0, 0], LeftUpLeg: [4, 0, -6], RightUpLeg: [4, 0, 6], LeftLeg: [112, 0, 0], RightLeg: [112, 0, 0], LeftArm: LA(-8, 6), RightArm: RA(-8, 6) } })
    },
    legext: {
      cam: { p: [3.15, 0.92, 1.35], t: [0, 0.30, 0] }, dur: 2400, labelA: 'مثنى', labelB: 'مفرود',
      A: P({ hipY: 0, b: { Hips: [-88, 0, 0], LeftUpLeg: [-88, 0, -8], RightUpLeg: [-88, 0, 8], LeftLeg: [92, 0, 0], RightLeg: [92, 0, 0], LeftArm: LA(-6, 6), RightArm: RA(-6, 6) } }),
      B: P({ hipY: 0, b: { Hips: [-88, 0, 0], LeftUpLeg: [-88, 0, -8], RightUpLeg: [-88, 0, 8], LeftLeg: [4, 0, 0], RightLeg: [4, 0, 0], LeftArm: LA(-6, 6), RightArm: RA(-6, 6) } })
    },
    crunch: {
      cam: { p: [3.15, 0.92, 1.35], t: [0, 0.30, 0] }, dur: 2400, labelA: 'تحت', labelB: 'فوق',
      A: P({ hipY: 0, b: { Hips: [-72, 0, 0], Spine: [10, 0, 0], LeftUpLeg: [-56, 0, -8], RightUpLeg: [-56, 0, 8], LeftLeg: [88, 0, 0], RightLeg: [88, 0, 0], LeftArm: LA(40, 16), RightArm: RA(40, 16), LeftForeArm: LE(100), RightForeArm: RE(100) } }),
      B: P({ hipY: 0, b: { Hips: [-72, 0, 0], Spine: [34, 0, 0], Spine01: [16, 0, 0], LeftUpLeg: [-56, 0, -8], RightUpLeg: [-56, 0, 8], LeftLeg: [88, 0, 0], RightLeg: [88, 0, 0], LeftArm: LA(40, 16), RightArm: RA(40, 16), LeftForeArm: LE(100), RightForeArm: RE(100) } })
    },
    situp: {
      cam: { p: [3.15, 0.92, 1.35], t: [0, 0.30, 0] }, dur: 2600, labelA: 'تحت', labelB: 'فوق',
      A: P({ hipY: 0, b: { Hips: [-70, 0, 0], Spine: [6, 0, 0], LeftUpLeg: [-62, 0, -8], RightUpLeg: [-62, 0, 8], LeftLeg: [92, 0, 0], RightLeg: [92, 0, 0], LeftArm: LA(40, 14), RightArm: RA(40, 14), LeftForeArm: LE(92), RightForeArm: RE(92) } }),
      B: P({ hipY: 0, b: { Hips: [-70, 0, 0], Spine: [70, 0, 0], Spine01: [20, 0, 0], LeftUpLeg: [-62, 0, -8], RightUpLeg: [-62, 0, 8], LeftLeg: [92, 0, 0], RightLeg: [92, 0, 0], LeftArm: LA(40, 14), RightArm: RA(40, 14), LeftForeArm: LE(92), RightForeArm: RE(92) } })
    },
    legraise: {
      cam: { p: [3.15, 0.92, 1.35], t: [0, 0.30, 0] }, dur: 2600, labelA: 'تحت', labelB: 'فوق',
      A: P({ hipY: 0, b: { Hips: [-88, 0, 0], LeftUpLeg: [4, 0, -6], RightUpLeg: [4, 0, 6], LeftLeg: [4, 0, 0], RightLeg: [4, 0, 0], LeftArm: LA(-10, 8), RightArm: RA(-10, 8) } }),
      B: P({ hipY: 0, b: { Hips: [-88, 0, 0], LeftUpLeg: [-84, 0, -6], RightUpLeg: [-84, 0, 6], LeftLeg: [10, 0, 0], RightLeg: [10, 0, 0], LeftArm: LA(-10, 8), RightArm: RA(-10, 8) } })
    },
    superman: {
      cam: { p: [3.15, 0.92, 1.35], t: [0, 0.30, 0] }, dur: 2600, labelA: 'تحت', labelB: 'فوق',
      A: P({ hipY: 0, b: { Hips: [-92, 0, 0], LeftUpLeg: [2, 0, -4], RightUpLeg: [2, 0, 4], LeftLeg: [4, 0, 0], RightLeg: [4, 0, 0], LeftArm: LA(56, 20), RightArm: RA(56, 20) } }),
      B: P({ hipY: 0, b: { Hips: [-92, 0, 0], LeftUpLeg: [-16, 0, -4], RightUpLeg: [-16, 0, 4], LeftLeg: [4, 0, 0], RightLeg: [4, 0, 0], LeftArm: LA(146, 20), RightArm: RA(146, 20) } })
    },
    shrug: {
      dur: 2000, labelA: 'تحت', labelB: 'فوق',
      A: P({ b: { LeftShoulder: [0, 0, 0], RightShoulder: [0, 0, 0], LeftArm: LA(4, 0), RightArm: RA(4, 0) } }),
      B: P({ b: { LeftShoulder: [0, 0, -14], RightShoulder: [0, 0, 14], LeftArm: LA(4, 0), RightArm: RA(4, 0) } })
    },
    facerpull: {
      dur: 2500, labelA: 'ممدود', labelB: 'مسحوب',
      A: P({ b: { LeftArm: LA(84, 14), RightArm: RA(84, 14), LeftForeArm: LE(8), RightForeArm: RE(8) } }),
      B: P({ b: { LeftArm: LA(84, 14), RightArm: RA(84, 14), LeftForeArm: LE(108), RightForeArm: RE(108) } })
    },
    twist: {
      cam: { p: [3.15, 0.92, 1.35], t: [0, 0.30, 0] }, dur: 2200, labelA: 'يمين', labelB: 'شمال',
      A: P({ hipY: 0, b: { Hips: [-86, 0, 0], Spine: [20, -22, 0], Spine01: [10, -14, 0], LeftUpLeg: [-58, 0, -10], RightUpLeg: [-58, 0, 10], LeftLeg: [92, 0, 0], RightLeg: [92, 0, 0], LeftArm: LA(56, 12), RightArm: RA(56, 12), LeftForeArm: LE(52), RightForeArm: RE(52) } }),
      B: P({ hipY: 0, b: { Hips: [-86, 0, 0], Spine: [20, 22, 0], Spine01: [10, 14, 0], LeftUpLeg: [-58, 0, -10], RightUpLeg: [-58, 0, 10], LeftLeg: [92, 0, 0], RightLeg: [92, 0, 0], LeftArm: LA(56, 12), RightArm: RA(56, 12), LeftForeArm: LE(52), RightForeArm: RE(52) } })
    }
  };

  function mix(A, B, t) {
    var out = { b: {}, hipY: A.hipY + (B.hipY - A.hipY) * t };
    var keys = {};
    [A.b, B.b].forEach(function (o) { for (var k in o) keys[k] = 1; });
    for (var k in keys) {
      var a = A.b[k] || [0, 0, 0], b = B.b[k] || [0, 0, 0];
      out.b[k] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    return out;
  }

  var BUF = null, BUFQ = [];
  function loadBuf(cb) {
    if (BUF) return cb(BUF);
    BUFQ.push(cb);
    if (BUFQ.length > 1) return;
    var x = new XMLHttpRequest();
    x.open('GET', window.FIG3D_MODEL || 'models/boxer-a.glb', true);
    x.responseType = 'arraybuffer';
    x.onload = function () {
      BUF = x.response;
      var q = BUFQ; BUFQ = [];
      q.forEach(function (f) { try { f(BUF); } catch (e) { } });
    };
    x.onerror = function () {
      var q = BUFQ; BUFQ = [];
      q.forEach(function (f) { try { f(null); } catch (e) { } });
    };
    x.send();
  }

  function setupModel(root) {
    var bones = {}, base = {};
    root.traverse(function (o) {
      if (o.isBone) { bones[o.name] = o; base[o.name] = o.quaternion.clone(); }
      if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; }
    });
    root.updateMatrixWorld(true);
    var box = new THREE.Box3().setFromObject(root);
    var h0 = box.max.y - box.min.y;
    var sc = 1.8 / (h0 || 1.8);
    root.scale.setScalar(sc);
    root.updateMatrixWorld(true);
    box.setFromObject(root);
    root.position.y -= box.min.y;
    root.updateMatrixWorld(true);
    return { root: root, bones: bones, base: base, height: 1.8 };
  }

  /* كل مجسم = نسخة مستقلة تمامًا (parse جديد) عشان العضم يتحرك صح */
  function loadModel(cb) {
    loadBuf(function (b) {
      if (!b) return cb(null);
      var l = new GLTFLoader();
      try { l.setMeshoptDecoder(MeshoptDecoder); } catch (e) { }
      l.parse(b, '', function (g) {
        try { cb(setupModel(g.scene)); } catch (e) { cb(null); }
      }, function () { cb(null); });
    });
  }

  function cloneModel(src) {
    var root = src.root.clone(true);
    var bones = {}, base = {};
    root.traverse(function (o) { if (o.isBone) { bones[o.name] = o; base[o.name] = o.quaternion.clone(); } });
    root.traverse(function (o) {
      if (o.isSkinnedMesh && o.skeleton) {
        var nb = o.skeleton.bones.map(function (b) { return bones[b.name] || b; });
        var sk = new THREE.Skeleton(nb, o.skeleton.boneInverses);
        o.bind(sk, o.bindMatrix);
      }
    });
    return { root: root, bones: bones, base: base, height: src.height };
  }

  function build(host, patName, opts) {
    opts = opts || {};
    var P2 = (window.FIG3D_EXTRA && window.FIG3D_EXTRA[patName]) || PAT[patName] || PAT.stand;
    var MUS = opts.muscles || null;
    host.innerHTML = '';
    var canvas = document.createElement('canvas');
    canvas.style.cssText = 'width:100%;height:100%;display:block';
    host.appendChild(canvas);
    var renderer = new THREE.WebGLRenderer({ canvas: canvas, antialias: true, alpha: true, preserveDrawingBuffer: !!opts.preserve || location.search.indexOf('freeze') >= 0 });
    renderer.setPixelRatio(Math.min(2, window.devicePixelRatio || 1));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.0;
    if (renderer.outputColorSpace) renderer.outputColorSpace = THREE.SRGBColorSpace;

    var scene = new THREE.Scene();
    var cam = new THREE.PerspectiveCamera(32, 1, 0.05, 60);
    var key = new THREE.DirectionalLight(0xfff0dc, 3.2);
    key.position.set(2.2, 3.4, 2.4); key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.camera.left = -1.4; key.shadow.camera.right = 1.4;
    key.shadow.camera.top = 2.4; key.shadow.camera.bottom = -1.2;
    key.shadow.bias = -0.0008;
    scene.add(key);
    var rim = new THREE.DirectionalLight(0x86c0ff, 2.6); rim.position.set(-2.4, 2.2, -2.2); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xa8bdd2, 0x141c24, 0.85));
    var acc = new THREE.PointLight(0xc6f24e, 2.6, 5, 2); acc.position.set(-1.2, 1.2, 1.4); scene.add(acc);
    var ground = new THREE.Mesh(new THREE.CircleGeometry(4, 48), new THREE.MeshStandardMaterial({ color: 0x0d141c, roughness: 0.95 }));
    ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; scene.add(ground);

    var model = null;
    var glowGroup = null, glowItems = [], bodyFwd = null, glowMesh = null;
    function buildGlow(list) {
      try {
        if (glowMesh) { if (glowMesh.parent) glowMesh.parent.remove(glowMesh); glowMesh = null; }
        if (!model || !list || !list.length || !model.root) return;
        var fwd = forwardAxis();
        var right = new THREE.Vector3(0, 1, 0).cross(fwd).normalize().negate();
        var zones = [];
        list.forEach(function (mz) {
          (MUSCLE_ZONES[mz.key] || []).forEach(function (d) {
            var A = model.bones[d.a], B = model.bones[d.b];
            if (!A || !B) return;
            A.getWorldPosition(_gA); B.getWorldPosition(_gB);
            var c = _gA.clone().lerp(_gB, d.t || 0);
            if (d.fwd) c.addScaledVector(fwd, d.fwd);
            if (d.side) c.addScaledVector(right, d.side);
            if (d.up) c.y += d.up;
            zones.push({ c: c, w: (d.w || 0.14) * 1.18, h: (d.h || 0.18) * 1.18, op: mz.op || 0.55 });
          });
        });
        if (!zones.length) return;
        var src = null;
        model.root.traverse(function (o) { if (!src && o.isSkinnedMesh && o.skeleton) src = o; });
        if (!src) return;
        var geo = src.geometry;
        var pos = geo.attributes.position;
        var n = pos.count;
        var wt = new Float32Array(n);
        model.root.updateMatrixWorld(true);
        try { src.skeleton.update(); } catch (e) { }
        var v = new THREE.Vector3();
        for (var i = 0; i < n; i++) {
          v.fromBufferAttribute(pos, i);
          if (src.applyBoneTransform) src.applyBoneTransform(i, v);
          v.applyMatrix4(src.matrixWorld);
          var best = 0;
          for (var z = 0; z < zones.length; z++) {
            var o = zones[z];
            var dx = (v.x - o.c.x), dy = (v.y - o.c.y), dz = (v.z - o.c.z);
            var e = (dx * dx) / (o.w * o.w) + (dy * dy) / (o.h * o.h) + (dz * dz) / (o.w * o.w);
            if (e < 1) { var t2 = 1 - e; var w = t2 * t2 * (3 - 2 * t2) * o.op * 0.72; if (w > best) best = w; }
          }
          wt[i] = best;
        }
        geo.setAttribute('aGlow', new THREE.BufferAttribute(wt, 1));
        var mat = new THREE.MeshBasicMaterial({
          color: 0x9cf23a, transparent: true, opacity: 1, depthWrite: false, depthTest: true,
          blending: THREE.AdditiveBlending, toneMapped: false, polygonOffset: true,
          polygonOffsetFactor: -2, polygonOffsetUnits: -2
        });
        mat.onBeforeCompile = function (sh) {
          sh.vertexShader = 'attribute float aGlow;\nvarying float vGlow;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = aGlow;');
          sh.fragmentShader = 'varying float vGlow;\n' + sh.fragmentShader.replace('#include <dithering_fragment>', 'gl_FragColor.rgb *= vGlow;\n#include <dithering_fragment>');
        };
        var g = new THREE.SkinnedMesh(geo, mat);
        g.bindMode = src.bindMode;
        g.bind(src.skeleton, src.bindMatrix);
        g.frustumCulled = false;
        g.renderOrder = 6;
        src.parent.add(g);
        glowMesh = g;
      } catch (e) { fetch('/diag?gerr=' + encodeURIComponent(String(e))); }
    }
    var _gA = new THREE.Vector3(), _gB = new THREE.Vector3(), _gP = new THREE.Vector3();
    function forwardAxis() {
      if (bodyFwd) return bodyFwd;
      var f = new THREE.Vector3(0, 0, 1);
      try {
        var hd = model.bones['Head'], hf = model.bones['headfront'];
        if (hd && hf) {
          hf.getWorldPosition(_gP);
          hd.getWorldPosition(_gA);
          f.copy(_gP).sub(_gA); f.y = 0;
          if (f.lengthSq() < 1e-6) f.set(0, 0, 1); else f.normalize();
        }
      } catch (e) { }
      bodyFwd = f;
      return f;
    }
    function updateGlow() { }

    var model = null, t = 0, dir = 1, playing = true, speed = 1, raf = 0, last = 0, dead = false;

    var camTarget = new THREE.Vector3(0, 0.95, 0), camDir = new THREE.Vector3(0.55, 0.06, 0.83).normalize();
    function fitCam() {
      var w = host.clientWidth || 320, h = host.clientHeight || 300;
      var asp = Math.max(0.35, w / h);
      var tv = Math.tan(cam.fov * Math.PI / 360);
      var needH = P2.cam ? 1.30 : 2.02;
      var needW = P2.cam ? 2.55 : 1.30;
      var dV = (needH / 2) / tv;
      var dH = (needW / 2) / (tv * asp);
      var dist = Math.max(dV, dH) * 1.06;
      cam.position.copy(camTarget).addScaledVector(camDir, dist);
      cam.lookAt(camTarget);
      cam.aspect = asp; cam.updateProjectionMatrix();
    }
    function resize() {
      var w = host.clientWidth || 320, h = host.clientHeight || 300;
      renderer.setSize(w, h, false);
      fitCam();
    }
    resize();

    function applyPose(pose) {
      if (!model) return;
      var b = model.bones, base = model.base;
      for (var k in b) b[k].quaternion.copy(base[k]);
      for (var n in pose.b) {
        var bone = b[n]; if (!bone) continue;
        var a = pose.b[n];
        var q = new THREE.Quaternion().setFromEuler(new THREE.Euler(d2r(a[0]), d2r(a[1]), d2r(a[2]), 'XYZ'));
        bone.quaternion.copy(base[n]).multiply(q);
      }
      if (window.__diagOnce) { window.__diagOnce=0; fetch('/diag?names='+Object.keys(b).join(",")+'&leg='+JSON.stringify(pose.b.LeftUpLeg||null)); }
      var hips = b['Hips'];
      if (hips) hips.position.y = model.baseHipY + pose.hipY * model.height;
      model.root.updateMatrixWorld(true);
      if (!pose.noGround) {
        var low = 1e9, tmp = new THREE.Vector3();
        ['LeftToeBase', 'RightToeBase', 'LeftFoot', 'RightFoot', 'LeftHand', 'RightHand'].forEach(function (nm) {
          var bn = b[nm]; if (!bn) return;
          bn.getWorldPosition(tmp); if (tmp.y < low) low = tmp.y;
        });
        if (low < 1e8) model.root.position.y += (0.02 - low);
        model.root.updateMatrixWorld(true);
      }
      if (window.__diagPose) {
        var o = {}, t2 = new THREE.Vector3();
        ['Hips','Head','LeftHand','LeftToeBase','LeftFoot','LeftArm','LeftForeArm','LeftUpLeg','LeftLeg'].forEach(function (nm) {
          if (!b[nm]) return; b[nm].getWorldPosition(t2);
          o[nm] = [+t2.x.toFixed(2), +t2.y.toFixed(2), +t2.z.toFixed(2)];
        });
        window.__diagPose(o);
      }
    }

    function frame(ts) {
      if (dead) return;
      if (!last) last = ts;
      var dt = Math.min(60, ts - last); last = ts;
      if (playing) {
        t += (dt / (P2.dur / speed)) * dir;
        if (t >= 1) { t = 1; dir = -1; }
        if (t <= 0) { t = 0; dir = 1; }
      }
      var e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
      applyPose(mix(P2.A, P2.B, e));
      updateGlow();
      renderer.render(scene, cam);
      if (!canvas.dataset.ready) canvas.dataset.ready = '1';
      raf = requestAnimationFrame(frame);
    }

    loadModel(function (m) {
      if (dead) return;
      if (!m) { host.innerHTML = '<div style="display:grid;place-items:center;height:100%;color:#8899aa">الرسمة مش موجودة</div>'; return; }
      model = m;
      model.baseHipY = m.bones['Hips'] ? m.bones['Hips'].position.y : 0;
      scene.add(m.root);
      var H = 1.8, view = opts.view || 'q';
      var c = new THREE.Vector3(0, 0.92, 0);
      if (P2.cam) {
        camTarget.set(P2.cam.t[0], P2.cam.t[1], P2.cam.t[2]);
        camDir.set(P2.cam.p[0] - P2.cam.t[0], P2.cam.p[1] - P2.cam.t[1], P2.cam.p[2] - P2.cam.t[2]).normalize();
      } else {
        camTarget.set(0, (P2.camY || 0.95), 0);
        if (view === 'side') camDir.set(1, 0.08, 0.02).normalize();
        else if (view === 'front') camDir.set(0.02, 0.08, 1).normalize();
        else camDir.set(0.55, 0.06, 0.83).normalize();
      }
      resize();

      key.target.position.copy(c); scene.add(key.target);
      buildGlow(MUS || []);
      applyPose(mix(P2.A, P2.B, 0.35));
      renderer.render(scene, cam);
      try { canvas.dataset.ready = '1'; } catch (e) { }
      try { document.dispatchEvent(new Event('figready')); } catch (e) { }
      raf = requestAnimationFrame(frame);
    });

    return {
      set: function (v, pl) { t = v; if (pl !== undefined) playing = pl; },
      play: function () { playing = true; last = 0; },
      pause: function () { playing = false; },
      toggle: function () { playing = !playing; last = 0; return playing; },
      speed: function (s) { speed = s; },
      annotate: function () { },
      bones: function () { return model && model.bones; },
      render: function () { if (model) { applyPose(mix(P2.A, P2.B, t)); renderer.render(scene, cam); } },
      renderRaw: function () { if (model) renderer.render(scene, cam); },
      renderNow: function (v) { if (v !== undefined) t = v; applyPose(mix(P2.A, P2.B, t)); updateGlow(); renderer.render(scene, cam); },
      setMuscles: function (l) { buildGlow(l || []); },
      resize: resize,
      pattern: P2,
      destroy: function () { dead = true; cancelAnimationFrame(raf); try { scene.remove(model.root); } catch (e) { } try { renderer.dispose(); renderer.forceContextLoss(); } catch (e) { } }
    };
  }

  return { build: build, PAT: PAT };
})();
