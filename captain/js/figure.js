/* FIG — محرك الرسم المجسم المتحرك */
window.FIG = (function () {
  var NS = 'http://www.w3.org/2000/svg';
  var L = { torso: 127, shY: -119, shX: 42, ua: 72, fa: 64, th: 100, sn: 85, foot: 26, headCY: -152, headR: 25 };
  var GROUND = 424, CX = 160;

  var MUS = {
    chest: 'الصدر', delts: 'الكتف', biceps: 'البايسبس', triceps: 'الترايسبس',
    forearms: 'الساعد', abs: 'البطن', obliques: 'الجانب', traps: 'الترابيس',
    lats: 'الظهر (اللاتس)', lowerback: 'أسفل الظهر', glutes: 'المؤخرة',
    quads: 'الفخذ الأمامى', hamstrings: 'الفخذ الخلفى', calves: 'السمانة',
    hipflexors: 'قابضات الفخذ', pelvic: 'قاع الحوض'
  };

  function rad(a) { return a * Math.PI / 180; }
  function dir(len, a) { var r = rad(a); return { x: -len * Math.sin(r), y: len * Math.cos(r) }; }
  function add(p, len, a) { var d = dir(len, a); return { x: p.x + d.x, y: p.y + d.y }; }
  function rotPt(p, a) { var r = rad(a); return { x: p.x * Math.cos(r) - p.y * Math.sin(r), y: p.x * Math.sin(r) + p.y * Math.cos(r) }; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function ease(t) { return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }

  /* ---------- بوزات ---------- */
  function pose(o) {
    var p = { torso: 0, sh: [0, 0], el: [0, 0], hip: [0, 0], kn: [0, 0], ft: [86, 86], rootRot: 0, rootY: 0, anchor: 'foot' };
    for (var k in o) p[k] = o[k];
    return p;
  }
  function mixPose(A, B, t) {
    var p = {};
    p.torso = lerp(A.torso, B.torso, t);
    p.rootRot = lerp(A.rootRot || 0, B.rootRot || 0, t);
    p.rootY = lerp(A.rootY || 0, B.rootY || 0, t);
    p.anchor = B.anchor || A.anchor;
    p.sh = [lerp(A.sh[0], B.sh[0], t), lerp(A.sh[1], B.sh[1], t)];
    p.el = [lerp(A.el[0], B.el[0], t), lerp(A.el[1], B.el[1], t)];
    p.hip = [lerp(A.hip[0], B.hip[0], t), lerp(A.hip[1], B.hip[1], t)];
    p.kn = [lerp(A.kn[0], B.kn[0], t), lerp(A.kn[1], B.kn[1], t)];
    p.ft = [lerp(A.ft[0], B.ft[0], t), lerp(A.ft[1], B.ft[1], t)];
    return p;
  }

  var PAT = {
    stand: { view: 'side', A: pose({}), B: pose({}), dur: 2400 },
    squat: {
      view: 'side', dur: 2600, labelA: 'واقف', labelB: 'تحت',
      A: pose({ torso: 6, hip: [2, 2], kn: [-2, -2], sh: [-4, -4], ft: [88, 88] }),
      B: pose({ torso: 30, hip: [58, 58], kn: [-64, -64], sh: [84, 84], el: [-16, -16], ft: [88, 88] }),
      note: 'الركبة والكعب فى خط واحد، والصدر مفتوح'
    },
    hinge: {
      view: 'side', dur: 2800, labelA: 'واقف', labelB: 'نازل',
      A: pose({ torso: 8, hip: [4, 4], kn: [-6, -6], sh: [-6, -6], ft: [88, 88] }),
      B: pose({ torso: 74, hip: [8, 8], kn: [-20, -20], sh: [-70, -70], ft: [88, 88] }),
      note: 'الضهر مستقيم والحركة من الورك مش من الضهر'
    },
    row: {
      view: 'side', dur: 2400, labelA: 'ممدود', labelB: 'مسحوب',
      A: pose({ torso: 70, hip: [8, 8], kn: [-18, -18], sh: [-68, -68], el: [0, 0], ft: [88, 88] }),
      B: pose({ torso: 70, hip: [8, 8], kn: [-18, -18], sh: [-68, -68], el: [-105, -105], ft: [88, 88] }),
      note: 'اسحب الكوع لجنبك من غير ما تهز جسمك'
    },
    pushup: {
      view: 'side', dur: 2400, labelA: 'فوق', labelB: 'تحت', anchor: 'hand',
      A: pose({ rootRot: -74, torso: 0, sh: [76, 76], el: [0, 0], hip: [-2, -2], kn: [0, 0], ft: [70, 70], anchor: 'hand', rootY: 6 }),
      B: pose({ rootRot: -74, torso: 0, sh: [48, 48], el: [26, 26], hip: [-2, -2], kn: [0, 0], ft: [70, 70], anchor: 'hand', rootY: 6 }),
      note: 'جسمك خط مستقيم من الكتف للكعب'
    },
    plank: {
      view: 'side', dur: 3000, labelA: 'ثابت', labelB: 'ثابت', anchor: 'hand',
      A: pose({ rootRot: -76, torso: 0, sh: [96, 96], el: [0, 0], hip: [-2, -2], kn: [0, 0], ft: [70, 70], anchor: 'hand', rootY: 4 }),
      B: pose({ rootRot: -77, torso: 0, sh: [94, 94], el: [0, 0], hip: [-2, -2], kn: [0, 0], ft: [70, 70], anchor: 'hand', rootY: 3 }),
      note: 'اقبض بطنك ومتكسرش من الوسط'
    },
    lunge: {
      view: 'side', dur: 2600, labelA: 'واقف', labelB: 'نازل',
      A: pose({ torso: 8, hip: [4, -4], kn: [-4, -4], sh: [-4, -4], ft: [88, 88] }),
      B: pose({ torso: 16, hip: [52, -26], kn: [-56, -8], sh: [-10, -10], ft: [88, 70] }),
      note: 'الركبة الأمامية فوق الكعب، والخلفية نازلة لفوق'
    },
    bridge: {
      view: 'side', dur: 2600, labelA: 'تحت', labelB: 'فوق',
      A: pose({ rootRot: 96, torso: 0, hip: [4, 4], kn: [-84, -84], sh: [-8, -8], ft: [80, 80] }), anchor: 'hip',
      B: pose({ rootRot: 96, torso: 0, hip: [4, 4], kn: [-84, -84], sh: [-8, -8], ft: [80, 80], rootY: -0 }),
      note: 'ارفع الوسط واقبض المؤخرة'
    },
    pullup: {
      view: 'side', dur: 2600, labelA: 'معلق', labelB: 'فوق', anchor: 'hand',
      A: pose({ torso: 2, sh: [168, 168], el: [0, 0], hip: [2, 2], kn: [-4, -4], ft: [80, 80], anchor: 'hand' }), rootY: -150,
      B: pose({ torso: 2, sh: [168, 168], el: [-118, -118], hip: [2, 2], kn: [-4, -4], ft: [80, 80], anchor: 'hand', rootY: -150 }),
      note: 'اسحب بالمرفق مش بالإيد'
    },
    dip: {
      view: 'side', dur: 2400, labelA: 'فوق', labelB: 'تحت', anchor: 'hand',
      A: pose({ torso: 6, sh: [-16, -16], el: [0, 0], hip: [10, 10], kn: [-10, -10], ft: [80, 80], anchor: 'hand' }),
      B: pose({ torso: 14, sh: [-16, -16], el: [-84, -84], hip: [16, 16], kn: [-12, -12], ft: [80, 80], anchor: 'hand' }),
      note: 'انزل لحد ما الكوع يبقى ٩٠°'
    },
    calf: {
      view: 'side', dur: 2000, labelA: 'تحت', labelB: 'فوق',
      A: pose({ torso: 4, hip: [0, 0], kn: [-2, -2], ft: [88, 88] }),
      B: pose({ torso: 4, hip: [0, 0], kn: [-2, -2], ft: [64, 64] }),
      note: 'اطلع على مشط الرجل واقف ثانية'
    },
    legcurl: {
      view: 'side', dur: 2400, labelA: 'مفرود', labelB: 'مسحوب',
      A: pose({ rootRot: -86, torso: 0, hip: [0, 0], kn: [0, 0], sh: [70, 70], el: [-30, -30], ft: [70, 70] }), anchor: 'hip',
      B: pose({ rootRot: -86, torso: 0, hip: [0, 0], kn: [-112, -112], sh: [70, 70], el: [-30, -30], ft: [70, 70] }),
      note: 'لف الكعب لناحية المؤخرة'
    },
    legext: {
      view: 'side', dur: 2400, labelA: 'مثنى', labelB: 'مفرود',
      A: pose({ torso: -6, hip: [92, 92], kn: [-92, -92], sh: [6, 6], el: [-20, -20], ft: [80, 80] }),
      B: pose({ torso: -6, hip: [92, 92], kn: [-4, -4], sh: [6, 6], el: [-20, -20], ft: [80, 80] }),
      note: 'افرد الرجل من غير ما ترفع الوسط'
    },
    pulldown: {
      view: 'side', dur: 2500, labelA: 'فوق', labelB: 'مسحوب',
      A: pose({ torso: -4, sh: [158, 158], el: [0, 0], hip: [92, 92], kn: [-90, -90], ft: [80, 80] }),
      B: pose({ torso: -4, sh: [150, 150], el: [-104, -104], hip: [92, 92], kn: [-90, -90], ft: [80, 80] }),
      note: 'اسحب البار لصدرك وانت شاد ضهرك'
    },
    press: {
      view: 'front', dur: 2500, labelA: 'تحت', labelB: 'فوق',
      A: pose({ torso: 2, sh: [104, 104], el: [96, 96], hip: [1, 1], kn: [-2, -2] }),
      B: pose({ torso: 2, sh: [172, 172], el: [0, 0], hip: [1, 1], kn: [-2, -2] }),
      note: 'متفضلش وسطك، واضغط من الكتف'
    },
    lateral: {
      view: 'front', dur: 2400, labelA: 'تحت', labelB: 'فوق',
      A: pose({ torso: 2, sh: [6, 6], el: [-6, -6], hip: [2, 2], kn: [-2, -2] }),
      B: pose({ torso: 2, sh: [86, 86], el: [-10, -10], hip: [2, 2], kn: [-2, -2] }),
      note: 'ارفع لحد الكتف بالظبط مش أعلى'
    },
    frontraise: {
      view: 'side', dur: 2400, labelA: 'تحت', labelB: 'فوق',
      A: pose({ torso: 2, sh: [4, 4], el: [-4, -4] }),
      B: pose({ torso: 2, sh: [88, 88], el: [-8, -8] }),
      note: 'إيدك ممدودة والحركة من الكتف'
    },
    curl: {
      view: 'side', dur: 2400, labelA: 'ممدود', labelB: 'مثنى',
      A: pose({ torso: 2, sh: [4, 4], el: [0, 0] }),
      B: pose({ torso: 2, sh: [4, 4], el: [128, 128] }),
      note: 'الكوع ثابت جنب جسمك'
    },
    tricep: {
      view: 'side', dur: 2400, labelA: 'مثنى', labelB: 'ممدود',
      A: pose({ torso: 6, sh: [-4, -4], el: [96, 96] }),
      B: pose({ torso: 6, sh: [-4, -4], el: [-4, -4] }),
      note: 'افرد الكوع للآخر من غير حركة بالكتف'
    },
    overext: {
      view: 'side', dur: 2500, labelA: 'مثنى', labelB: 'ممدود',
      A: pose({ torso: 2, sh: [174, 174], el: [-116, -116] }),
      B: pose({ torso: 2, sh: [174, 174], el: [0, 0] }),
      note: 'الكوع لفوق ثابت، الحركة من الساعد'
    },
    fly: {
      view: 'front', dur: 2600, labelA: 'مفتوح', labelB: 'مقفول',
      A: pose({ torso: 2, sh: [74, 74], el: [-16, -16], hip: [2, 2], kn: [-2, -2] }),
      B: pose({ torso: 2, sh: [18, 18], el: [-16, -16], hip: [2, 2], kn: [-2, -2] }),
      note: 'لفة خفيفة فى الكوع وضم من غير ما تقربش'
    },
    crunch: {
      view: 'side', dur: 2400, labelA: 'تحت', labelB: 'فوق',
      A: pose({ torso: 4, hip: [56, 56], kn: [-86, -86], sh: [40, 40], el: [-100, -100], ft: [80, 80] }),
      B: pose({ torso: 34, hip: [56, 56], kn: [-86, -86], sh: [40, 40], el: [-100, -100], ft: [80, 80] }),
      note: 'لم بطنك واطلع بالكتف مش بالرقبة'
    },
    legraise: {
      view: 'side', dur: 2600, labelA: 'تحت', labelB: 'فوق',
      A: pose({ rootRot: -84, torso: 0, hip: [4, 4], kn: [0, 0], sh: [70, 70], el: [-20, -20], ft: [70, 70] }), anchor: 'hip',
      B: pose({ rootRot: -84, torso: 0, hip: [84, 84], kn: [-6, -6], sh: [70, 70], el: [-20, -20], ft: [70, 70] }),
      note: 'الضهر ملزوق فى الأرض، انزل ببطء'
    },
    twist: {
      view: 'front', dur: 2200, labelA: 'يمين', labelB: 'شمال',
      A: pose({ torso: 0, sh: [56, 40], el: [-70, -60], hip: [60, 60], kn: [-60, -60] }),
      B: pose({ torso: 0, sh: [40, 56], el: [-60, -70], hip: [60, 60], kn: [-60, -60] }),
      note: 'الحركة من الوسط، مش من الإيد'
    },
    superman: {
      view: 'side', dur: 2600, labelA: 'تحت', labelB: 'فوق',
      A: pose({ rootRot: -86, torso: 0, hip: [0, 0], kn: [0, 0], sh: [60, 60], el: [-10, -10], ft: [70, 70] }), anchor: 'hip',
      B: pose({ rootRot: -86, torso: -14, hip: [-14, -14], kn: [0, 0], sh: [150, 150], el: [-6, -6], ft: [70, 70] }),
      note: 'ارفع إيدك ورجلك مع بعض واقبض ضهرك'
    },
    shrug: {
      view: 'front', dur: 2000, labelA: 'تحت', labelB: 'فوق',
      A: pose({ torso: 2, sh: [8, 8], el: [-4, -4], hip: [2, 2], kn: [-2, -2] }),
      B: pose({ torso: 2, sh: [8, 8], el: [-4, -4], hip: [2, 2], kn: [-2, -2] }),
      note: 'اطلع كتفك لفوق ناحية ودنك'
    },
    facerpull: {
      view: 'front', dur: 2500, labelA: 'ممدود', labelB: 'مسحوب',
      A: pose({ torso: 2, sh: [92, 92], el: [0, 0] }),
      B: pose({ torso: 2, sh: [92, 92], el: [-112, -112] }),
      note: 'اسحب ناحية وشك وافتح كوعك'
    },
    hipthrust: {
      view: 'side', dur: 2600, labelA: 'تحت', labelB: 'فوق',
      A: pose({ torso: 60, hip: [56, 56], kn: [-92, -92], sh: [10, 10], el: [-10, -10], ft: [80, 80] }),
      B: pose({ torso: 24, hip: [56, 56], kn: [-92, -92], sh: [10, 10], el: [-10, -10], ft: [80, 80] }),
      note: 'دقنك فى صدرك واقبض المؤخرة فوق'
    },
    situp: {
      view: 'side', dur: 2600, labelA: 'تحت', labelB: 'فوق',
      A: pose({ torso: 10, hip: [88, 88], kn: [-90, -90], sh: [30, 30], el: [-90, -90], ft: [80, 80] }),
      B: pose({ torso: 76, hip: [88, 88], kn: [-90, -90], sh: [30, 30], el: [-90, -90], ft: [80, 80] }),
      note: 'اطلع بالضهر كله من غير شد الرقبة'
    },
    sideplank: {
      view: 'front', dur: 3000, labelA: 'ثابت', labelB: 'ثابت', anchor: 'none',
      A: pose({ torso: 0, sh: [40, 40], el: [-40, -40], hip: [6, 6], kn: [-4, -4], rootRot: 0 }),
      B: pose({ torso: 0, sh: [42, 42], el: [-42, -42], hip: [6, 6], kn: [-4, -4] }),
      note: 'جسمك خط واحد على الجنب'
    }
  };

  /* ---------- بناء الهيكل ---------- */
  function el(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    return e;
  }
  function limbPath(w1, w2, len) {
    var d = 'M ' + (-w1) + ' 0 C ' + (-w1 * 1.06) + ' ' + (len * 0.45) + ', ' + (-w2 * 1.04) + ' ' + (len * 0.82) + ', ' + (-w2) + ' ' + len +
      ' Q 0 ' + (len + w2 * 0.75) + ' ' + w2 + ' ' + len +
      ' C ' + (w2 * 1.04) + ' ' + (len * 0.82) + ', ' + (w1 * 1.06) + ' ' + (len * 0.45) + ', ' + w1 + ' 0' +
      ' Q 0 ' + (-w1 * 0.55) + ' ' + (-w1) + ' 0 Z';
    return d;
  }
  function torsoSidePath() {
    return 'M -18 4 C -24 -10, -22 -30, -18 -48 C -26 -62, -30 -84, -26 -104 ' +
      'Q -22 -118, -10 -122 L 8 -122 Q 16 -116, 14 -100 C 10 -80, 12 -60, 16 -40 ' +
      'C 20 -22, 24 -8, 18 4 Q 0 10, -18 4 Z';
  }
  function torsoPath() {
    return 'M -27 2 C -33 -18, -31 -40, -29 -58 C -33 -80, -43 -96, -45 -112 ' +
      'Q -46 -123, -34 -126 L 34 -126 Q 46 -123, 45 -112 ' +
      'C 43 -96, 33 -80, 29 -58 C 31 -40, 33 -18, 27 2 Q 0 12, -27 2 Z';
  }

  function muscle(parent, m, cx, cy, rx, ry, rot) {
    var e = el('ellipse', { cx: cx, cy: cy, rx: rx, ry: ry, 'class': 'mus', 'data-m': m });
    if (rot) e.setAttribute('transform', 'rotate(' + rot + ' ' + cx + ' ' + cy + ')');
    parent.appendChild(e);
    return e;
  }

  function build(host, patternId, opts) {
    opts = opts || {};
    var P = PAT[patternId] || PAT.stand;
    var view = opts.view || P.view || 'side';
    host.innerHTML = '';
    var svg = el('svg', { viewBox: '0 0 320 440', 'class': 'figsvg', preserveAspectRatio: 'xMidYMid meet' });
    var defs = el('defs', {});
    defs.innerHTML =
      '<linearGradient id="gNear" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0" style="stop-color:var(--body-hi)"/><stop offset="0.45" style="stop-color:var(--body-1)"/>' +
      '<stop offset="1" style="stop-color:var(--body-2)"/></linearGradient>' +
      '<linearGradient id="gFar" x1="0" y1="0" x2="1" y2="0">' +
      '<stop offset="0" style="stop-color:var(--body-far1)"/><stop offset="1" style="stop-color:var(--body-far2)"/></linearGradient>' +
      '<radialGradient id="gHead" cx="0.35" cy="0.3" r="0.85">' +
      '<stop offset="0" style="stop-color:var(--body-hi)"/><stop offset="0.6" style="stop-color:var(--body-1)"/>' +
      '<stop offset="1" style="stop-color:var(--body-2)"/></radialGradient>' +
      '<radialGradient id="gShadow"><stop offset="0" style="stop-color:var(--shadow)"/><stop offset="1" stop-color="transparent"/></radialGradient>' +
      '<linearGradient id="gFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" style="stop-color:var(--accent);stop-opacity:0.22"/><stop offset="1" style="stop-color:var(--accent);stop-opacity:0"/></linearGradient>';
    svg.appendChild(defs);

    var shadow = el('ellipse', { cx: CX, cy: GROUND + 8, rx: 108, ry: 16, fill: 'url(#gShadow)' });
    svg.appendChild(shadow);
    var floor = el('rect', { x: 20, y: GROUND - 1, width: 280, height: 26, fill: 'url(#gFloor)' });
    svg.appendChild(floor);

    var stage = el('g', {});
    svg.appendChild(stage);
    var root = el('g', {});
    stage.appendChild(root);

    var refs = { svg: svg, stage: stage, root: root, view: view, limbs: {}, mus: {} };

    function limbGroup(kind, side, parent) {
      var g = el('g', { 'class': 'limb ' + kind + ' s' + side });
      if (view === 'front' && side === 0) g.setAttribute('transform-origin', '0 0');
      parent.appendChild(g);
      return g;
    }

    function segShape(parent, w1, w2, len, far) {
      var p = el('path', { d: limbPath(w1, w2, len), 'class': 'skin', fill: far ? 'url(#gFar)' : 'url(#gNear)', stroke: far ? 'var(--body-far2)' : 'var(--body-2)', 'stroke-width': '1', 'stroke-opacity': '.55' });
      parent.appendChild(p);
      return p;
    }

    function makeArm(side, far) {
      var g = limbGroup('arm', side, root);
      var inner = el('g', {});
      g.appendChild(inner);
      segShape(inner, 14, 10, L.ua, far);
      var delt = muscle(inner, 'delts', 0, 3, 15, 15);
      var bic = muscle(inner, 'biceps', 3, 32, 7, 15);
      var tri = muscle(inner, 'triceps', -5, 36, 6, 16);
      var fore = el('g', {});
      fore.setAttribute('transform', 'translate(0,' + L.ua + ')');
      inner.appendChild(fore);
      segShape(fore, 10.5, 7, L.fa, far);
      var fa = muscle(fore, 'forearms', 0, 26, 6, 16);
      var hand = el('path', { d: 'M -7 ' + (L.fa - 2) + ' q 7 -4 14 0 q 3 12 -2 18 q -5 3 -10 0 q -5 -6 -2 -18 Z', 'class': 'skin', fill: far ? 'url(#gFar)' : 'url(#gNear)' });
      fore.appendChild(hand);
      return { g: g, inner: inner, fore: fore, muscles: [delt, bic, tri, fa] };
    }

    function makeLeg(side, far) {
      var g = limbGroup('leg', side, root);
      var inner = el('g', {});
      g.appendChild(inner);
      segShape(inner, 19, 13, L.th, far);
      var q = muscle(inner, 'quads', 3, 40, 9, 23);
      var h = muscle(inner, 'hamstrings', -8, 44, 7, 21);
      var gl = muscle(inner, 'glutes', -2, 8, 13, 11);
      var shin = el('g', {});
      shin.setAttribute('transform', 'translate(0,' + L.th + ')');
      inner.appendChild(shin);
      segShape(shin, 12.5, 8, L.sn, far);
      var calf = muscle(shin, 'calves', -3, 30, 8, 19);
      var foot = el('g', {});
      foot.setAttribute('transform', 'translate(0,' + L.sn + ')');
      shin.appendChild(foot);
      var fp = el('path', { d: 'M -6 -2 q -2 12 4 14 l ' + (L.foot - 6) + ' 0 q 5 -4 2 -12 q -8 -6 -12 -2 Z', 'class': 'skin', fill: far ? 'url(#gFar)' : 'url(#gNear)' });
      foot.appendChild(fp);
      return { g: g, inner: inner, shin: shin, foot: foot, muscles: [q, h, gl, calf] };
    }

    /* ترتيب الرسم: بعيد → جسم → قريب */
    refs.limbs.armFar = makeArm(0, true);
    refs.limbs.legFar = makeLeg(0, true);

    var torso = el('g', { 'class': 'torso' });
    root.appendChild(torso);
    var tpath = el('path', { d: view === 'side' ? torsoSidePath() : torsoPath(), 'class': 'skin', fill: 'url(#gNear)', stroke: 'var(--body-2)', 'stroke-width': '1', 'stroke-opacity': '.5' });
    torso.appendChild(tpath);
    if (view === 'side') {
      muscle(torso, 'traps', -4, -118, 11, 6);
      muscle(torso, 'chest', -16, -96, 11, 11);
      muscle(torso, 'abs', -9, -74, 6.5, 5.5);
      muscle(torso, 'abs', -9, -60, 6.5, 5.5);
      muscle(torso, 'abs', -9, -46, 6.5, 5.5);
      muscle(torso, 'obliques', -2, -58, 5, 16);
      muscle(torso, 'lats', 6, -84, 5.5, 19);
      muscle(torso, 'lowerback', 11, -32, 6, 12);
    } else {
      muscle(torso, 'traps', -26, -116, 13, 6);
      muscle(torso, 'traps', 26, -116, 13, 6);
      muscle(torso, 'chest', -20, -100, 16, 11);
      muscle(torso, 'chest', 20, -100, 16, 11);
      muscle(torso, 'abs', -9, -76, 8, 6);
      muscle(torso, 'abs', 9, -76, 8, 6);
      muscle(torso, 'abs', -9, -62, 8, 6);
      muscle(torso, 'abs', 9, -62, 8, 6);
      muscle(torso, 'abs', -9, -48, 8, 6);
      muscle(torso, 'abs', 9, -48, 8, 6);
      muscle(torso, 'obliques', -25, -60, 5, 18);
      muscle(torso, 'obliques', 25, -60, 5, 18);
      muscle(torso, 'lats', -30, -88, 6, 22);
      muscle(torso, 'lats', 30, -88, 6, 22);
      muscle(torso, 'lowerback', 0, -26, 13, 9);
    }
    var neck = el('path', { d: 'M -11 -124 q 11 -8 22 0 l 0 -12 q -11 -6 -22 0 Z', 'class': 'skin', fill: 'url(#gNear)' });
    torso.appendChild(neck);
    var head = el('g', {});
    torso.appendChild(head);
    head.appendChild(el('ellipse', { cx: view === 'side' ? -5 : 0, cy: L.headCY, rx: 20, ry: 24, fill: 'url(#gHead)', 'class': 'skin' }));
    if (view === 'side') {
      head.appendChild(el('path', { d: 'M -19 ' + (L.headCY - 4) + ' q -9 7 -6 14 q 2 6 7 6 l 2 -3 q -4 -6 -1 -12 Z', fill: 'url(#gNear)', 'class': 'skin', stroke: 'var(--body-2)', 'stroke-width': '.8', 'stroke-opacity': '.5' }));
    }
    refs.torso = torso; refs.head = head;

    refs.limbs.legNear = makeLeg(1, false);
    refs.limbs.armNear = makeArm(1, false);

    host.appendChild(svg);
    refs.host = host;

    /* حالة */
    var st = { t: (opts.startAt || 0.0), dir: 1, playing: true, speed: 1, dur: P.dur || 2400, last: 0, raf: 0, load: 0 };
    var ann = el('g', { 'class': 'annots' });
    svg.appendChild(ann);
    refs.ann = ann;
    refs.annotated = false;

    function fk(p) {
      var shX = (view === 'front' ? L.shX : 9), hipX = (view === 'front' ? 17 : 4);
      var out = { shoulder: [], elbow: [], wrist: [], hipJ: [], knee: [], ankle: [], toe: [] };
      for (var i = 0; i < 2; i++) {
        var sx = (i === 0 ? -shX : shX), hx = (i === 0 ? -hipX : hipX);
        var tr = rad(p.torso);
        var sh = { x: sx * Math.cos(-tr) - L.shY * Math.sin(-tr), y: sx * Math.sin(-tr) + L.shY * Math.cos(-tr) };
        var elb = add(sh, L.ua, -p.torso + p.sh[i]);
        var wr = add(elb, L.fa, -p.torso + p.sh[i] + p.el[i]);
        var hj = { x: hx, y: 0 };
        var kn = add(hj, L.th, p.hip[i]);
        var an = add(kn, L.sn, p.hip[i] + p.kn[i]);
        var to = add(an, L.foot, p.hip[i] + p.kn[i] + p.ft[i]);
        out.shoulder.push(sh); out.elbow.push(elb); out.wrist.push(wr);
        out.hipJ.push(hj); out.knee.push(kn); out.ankle.push(an); out.toe.push(to);
      }
      out.head = { x: 0, y: L.headCY };
      var rr = rad(p.rootRot || 0);
      function R(pt) { return { x: pt.x * Math.cos(rr) - pt.y * Math.sin(rr), y: pt.x * Math.sin(rr) + pt.y * Math.cos(rr) }; }
      var o2 = { shoulder: [], elbow: [], wrist: [], hipJ: [], knee: [], ankle: [], toe: [] };
      ['shoulder', 'elbow', 'wrist', 'hipJ', 'knee', 'ankle', 'toe'].forEach(function (k) { o2[k] = out[k].map(R); });
      o2.head = R(out.head);
      return o2;
    }

    function apply(p) {
      var W = fk(p);
      var anchor = p.anchor || P.anchor || 'foot';
      var tx = CX, ty = GROUND;
      if (anchor === 'foot') { tx = CX - W.ankle[1].x + 6; ty = GROUND - W.ankle[1].y - 4; }
      else if (anchor === 'hand') { tx = CX - W.wrist[1].x + 26; ty = GROUND - W.wrist[1].y - L.fa * 0.0; }
      else if (anchor === 'hip') { tx = CX; ty = GROUND - 34 + (p.rootY || 0); }
      else { tx = CX; ty = GROUND - 2 + (p.rootY || 0); }
      if (p.rootY) ty += p.rootY;

      stage.setAttribute('transform', 'translate(' + tx.toFixed(1) + ',' + ty.toFixed(1) + ')');
      root.setAttribute('transform', 'rotate(' + (p.rootRot || 0) + ')');
      torso.setAttribute('transform', 'rotate(' + (-p.torso) + ')');
      var shX = (view === 'front' ? L.shX : 9), hipX = (view === 'front' ? 17 : 4);
      function setLimb(obj, side, jx, jy, ang, childAng, isArm) {
        var sx = (side === 0 ? -jx : jx);
        var mirror = (view === 'front' && side === 0) ? ' scale(-1,1)' : '';
        var px = sx, py = jy, rot = ang;
        if (isArm) {
          var tr = -p.torso * Math.PI / 180;
          px = sx * Math.cos(tr) - jy * Math.sin(tr);
          py = sx * Math.sin(tr) + jy * Math.cos(tr);
          rot = -p.torso + ang;
        }
        obj.g.setAttribute('transform', 'translate(' + px.toFixed(1) + ',' + py.toFixed(1) + ') rotate(' + rot.toFixed(1) + ')' + mirror);
        if (obj.fore) obj.fore.setAttribute('transform', 'translate(0,' + L.ua + ') rotate(' + childAng + ')');
        if (obj.shin) obj.shin.setAttribute('transform', 'translate(0,' + L.th + ') rotate(' + childAng + ')');
        if (obj.foot) obj.foot.setAttribute('transform', 'translate(0,' + L.sn + ') rotate(' + p.ft[side] + ')');
      }
      setLimb(refs.limbs.armFar, 0, shX, L.shY, p.sh[0], p.el[0], true);
      setLimb(refs.limbs.armNear, 1, shX, L.shY, p.sh[1], p.el[1], true);
      setLimb(refs.limbs.legFar, 0, hipX, 0, p.hip[0], p.kn[0]);
      setLimb(refs.limbs.legNear, 1, hipX, 0, p.hip[1], p.kn[1]);
      /* الظل */
      var lowest = Math.max(W.ankle[0].y, W.ankle[1].y, W.wrist[0].y, W.wrist[1].y);
      var sc = Math.max(0.45, 1 - (GROUND - (ty + lowest)) / 240);
      shadow.setAttribute('rx', (108 * sc).toFixed(1));
      shadow.setAttribute('ry', (16 * sc).toFixed(1));
      shadow.setAttribute('cx', (tx + 6).toFixed(1));
      shadow.setAttribute('opacity', (0.55 * sc).toFixed(2));
      return W;
    }

    function paintMuscles(p, W) {
      var prim = opts.primary || [], sec = opts.secondary || [];
      var load = st.load;
      for (var m in refs.mus) {
        var arr = refs.mus[m];
        var isP = prim.indexOf(m) >= 0, isS = sec.indexOf(m) >= 0;
        var op = isP ? 0.28 + 0.58 * load : (isS ? 0.14 + 0.30 * load : 0.09);
        for (var i = 0; i < arr.length; i++) {
          arr[i].style.opacity = op.toFixed(2);
          arr[i].style.fill = isP ? 'var(--accent)' : (isS ? 'var(--accent2)' : 'var(--muscle)');
        }
      }
    }
    // جمع كل العضلات
    ['armFar', 'armNear', 'legFar', 'legNear'].forEach(function (k) {
      refs.limbs[k].muscles.forEach(function (m) {
        var id = m.getAttribute('data-m');
        (refs.mus[id] = refs.mus[id] || []).push(m);
      });
    });
    Array.prototype.forEach.call(torso.querySelectorAll('.mus'), function (m) {
      var id = m.getAttribute('data-m');
      (refs.mus[id] = refs.mus[id] || []).push(m);
    });

    function frame(ts) {
      if (!st.last) st.last = ts;
      var dt = Math.min(64, ts - st.last); st.last = ts;
      if (st.playing) {
        st.t += (dt / (st.dur / st.speed)) * st.dir;
        if (st.t >= 1) { st.t = 1; st.dir = -1; }
        if (st.t <= 0) { st.t = 0; st.dir = 1; }
      }
      var t = ease(st.t);
      st.load = t;
      var p = mixPose(P.A, P.B, t);
      var W = apply(p);
      paintMuscles(p, W);
      if (refs.annotated) drawAnnots(P, W);
      st.raf = requestAnimationFrame(frame);
    }

    function drawAnnots(P, W) {
      var B = P.B;
      var kn = Math.abs(B.kn[1]), hipA = Math.abs(B.hip[1]);
      var txt = [];
      if (kn > 20) txt.push({ p: W.knee[1], t: 'الركبة ' + Math.round(kn) + '°', dx: 26, dy: 6 });
      if (hipA > 20) txt.push({ p: W.hipJ[1], t: 'الورك ' + Math.round(hipA) + '°', dx: -30, dy: -14 });
      var html = '';
      txt.forEach(function (a, i) {
        var x = a.p.x + a.dx + 40, y = a.p.y + a.dy + 40;
        html += '<g class="anno"><circle cx="' + (a.p.x + 40) + '" cy="' + (a.p.y + 40) + '" r="3.4"/>' +
          '<line x1="' + (a.p.x + 40) + '" y1="' + (a.p.y + 40) + '" x2="' + x + '" y2="' + y + '"/>' +
          '<text x="' + x + '" y="' + (y + 4) + '">' + a.t + '</text></g>';
      });
      ann.innerHTML = html;
    }

    refs.set = function (t, playing) { st.t = t; if (playing !== undefined) st.playing = playing; };
    refs.play = function () { st.playing = true; st.last = 0; };
    refs.pause = function () { st.playing = false; };
    refs.toggle = function () { st.playing = !st.playing; st.last = 0; return st.playing; };
    refs.speed = function (s) { st.speed = s; };
    refs.annotate = function (on) { refs.annotated = on; if (!on) ann.innerHTML = ''; };
    refs.destroy = function () { cancelAnimationFrame(st.raf); };
    refs.pattern = P;

    try {
      var p0 = mixPose(P.A, P.B, opts.startAt || 0.62); apply(p0);
      var bb = svg.getBBox();
      if (bb.width > 4 && opts.fit !== false) {
        var pad = 18, w = bb.width + pad * 2, h = bb.height + pad * 2;
        svg.setAttribute('viewBox', (bb.x - pad).toFixed(1) + ' ' + (bb.y - pad).toFixed(1) + ' ' + w.toFixed(1) + ' ' + h.toFixed(1));
        svg.setAttribute('preserveAspectRatio', 'xMidYMid meet');
      }
    } catch (e) {}
    st.raf = requestAnimationFrame(frame);
    return refs;
  }

  return { build: build, MUS: MUS, PAT: PAT };
})();
