/**
 * scene3d.js — Montvel Constructora v5
 * Animación scroll: estructuras industriales (racks, pórticos, nodos)
 * que se levantan en el hero; foco a detalle de rack en #racks.
 * Colores de marca: amarillo #FFD00B sobre carbón.
 * Three.js r128 · canvas#bg3d · #inicio · #racks
 */
(function () {
  var YELLOW = 0xFFD00B;
  var YELLOW_DK = 0xC9A009;
  var INTRO_MS = 2200;
  var INTRO_TRACE = 0.1;
  var PLAN_END = 0.38;
  var RISE_START = 0.18;
  var RISE_END = 0.88;

  var canvas = document.getElementById('bg3d');
  if (!canvas) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobile = window.matchMedia('(max-width: 767px)').matches;

  if (typeof window.THREE === 'undefined') {
    document.body.classList.add('no3d');
    return;
  }

  var renderer = null;
  var configs = [
    { canvas: canvas, antialias: !isMobile, alpha: true, powerPreference: 'default' },
    { canvas: canvas, antialias: false, alpha: true, precision: 'mediump' },
    { canvas: canvas, antialias: false, alpha: true, failIfMajorPerformanceCaveat: false }
  ];
  for (var i = 0; i < configs.length; i++) {
    try {
      var r = new THREE.WebGLRenderer(configs[i]);
      if (r && r.getContext()) { renderer = r; break; }
    } catch (e) {}
  }
  if (!renderer) {
    document.body.classList.add('no3d');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(38, 1, 0.1, 200);

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(t) { return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function lineMat(op, col) {
    return new THREE.LineBasicMaterial({ color: col !== undefined ? col : YELLOW, transparent: true, opacity: op });
  }

  var gridVerts = [], gs = 1.4;
  for (var gx = -14; gx <= 14; gx += gs) gridVerts.push(gx, 0, -10, gx, 0, 10);
  for (var gz = -10; gz <= 10; gz += gs) gridVerts.push(-14, 0, gz, 14, 0, gz);
  var gridGeo = new THREE.BufferGeometry();
  gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridVerts, 3));
  var gridMesh = new THREE.LineSegments(gridGeo, lineMat(0.12, YELLOW_DK));
  scene.add(gridMesh);
  var totalGrid = gridVerts.length / 3;

  var structGroup = new THREE.Group();
  scene.add(structGroup);
  var risePieces = [];

  function edgeBox(w, h, d, x, y, z, order, op) {
    var geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
    var mat = lineMat(0, YELLOW);
    var mesh = new THREE.LineSegments(geo, mat);
    var g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(mesh);
    g.userData = { targetY: y, mat: mat, baseOp: op || 0.75, order: order || 0 };
    g.position.y = -0.3;
    g.scale.y = 0.001;
    g.visible = false;
    structGroup.add(g);
    risePieces.push(g);
  }

  var bayW = 4.2, frameH = 3.6, frameD = 0.12;
  for (var b = 0; b < 3; b++) {
    var bx = -4.2 + b * bayW;
    var ord = b * 0.12;
    edgeBox(frameD, frameH, frameD, bx, frameH / 2, -2.2, 0.05 + ord, 0.85);
    edgeBox(frameD, frameH, frameD, bx, frameH / 2, 2.2, 0.05 + ord, 0.85);
    edgeBox(frameD, frameH, frameD, bx + bayW - 0.2, frameH / 2, -2.2, 0.08 + ord, 0.85);
    edgeBox(frameD, frameH, frameD, bx + bayW - 0.2, frameH / 2, 2.2, 0.08 + ord, 0.85);
    edgeBox(bayW - 0.1, frameD, frameD, bx + bayW / 2 - 0.1, frameH, -2.2, 0.2 + ord, 0.7);
    edgeBox(bayW - 0.1, frameD, frameD, bx + bayW / 2 - 0.1, frameH, 2.2, 0.2 + ord, 0.7);
    edgeBox(frameD, frameD, 4.4, bx, frameH, 0, 0.25 + ord, 0.65);
    edgeBox(frameD, frameD, 4.4, bx + bayW - 0.2, frameH, 0, 0.25 + ord, 0.65);
  }
  edgeBox(12.5, 0.08, 5.2, 0, 0.04, 0, 0.0, 0.4);

  var rackGroup = new THREE.Group();
  rackGroup.position.set(18, 0, 0);
  scene.add(rackGroup);
  var rackPieces = [];

  function rackPiece(w, h, d, x, y, z, op, order) {
    var mat = lineMat(op, YELLOW);
    var geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
    var seg = new THREE.LineSegments(geo, mat);
    var g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(seg);
    g.userData = { targetY: y, mat: mat, baseOp: op, order: order };
    g.position.y = -0.4;
    g.scale.y = 0.001;
    rackGroup.add(g);
    rackPieces.push(g);
  }

  var RW = 2.2, RD = 1.0, RH = 4.2, BAYS = 3, LEVELS = 5, AISLE = 2.8;
  function buildRow(zBase) {
    var totalW = BAYS * RW;
    var startX = -totalW / 2 + RW / 2;
    for (var b = 0; b < BAYS; b++) {
      var bx = startX + b * RW;
      var bo = b * 0.07;
      var cols = [
        [bx - RW / 2 + 0.05, zBase - RD / 2 + 0.05],
        [bx + RW / 2 - 0.05, zBase - RD / 2 + 0.05],
        [bx - RW / 2 + 0.05, zBase + RD / 2 - 0.05],
        [bx + RW / 2 - 0.05, zBase + RD / 2 - 0.05]
      ];
      for (var c = 0; c < 4; c++) {
        rackPiece(0.07, RH, 0.07, cols[c][0], RH / 2, cols[c][1], 0.85, 0.04 + bo);
      }
      for (var lv = 0; lv < LEVELS; lv++) {
        var ly = 0.3 + lv * ((RH - 0.4) / (LEVELS - 1));
        var lo = 0.12 + (lv / LEVELS) * 0.7 + bo;
        rackPiece(RW - 0.1, 0.05, 0.04, bx, ly, zBase - RD / 2 + 0.03, 0.7, lo);
        rackPiece(RW - 0.1, 0.05, 0.04, bx, ly, zBase + RD / 2 - 0.03, 0.7, lo);
      }
    }
  }
  buildRow(-(AISLE / 2 + RD / 2));
  buildRow( (AISLE / 2 + RD / 2));
  rackPieces.sort(function (a, b) { return a.userData.order - b.userData.order; });
  risePieces.sort(function (a, b) { return a.userData.order - b.userData.order; });

  var t0 = performance.now();
  var cur = { plan: 0, rise: 0, hero: 0, rack: 0, rackFocus: 0, scroll: 0, mx: 0, my: 0 };
  var tgt = { plan: 0, rise: 0, hero: 0, rack: 0, rackFocus: 0, scroll: 0, mx: 0, my: 0 };
  var lookPlan = new THREE.Vector3(0, 1.5, 0);
  var lookRack = new THREE.Vector3(18, 2.0, 0);
  var heroEl = document.getElementById('inicio');
  var racksEl = document.getElementById('racks');

  function readScroll() {
    var scrollY = window.pageYOffset || document.documentElement.scrollTop;
    var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    tgt.scroll = clamp(scrollY / docH, 0, 1);
    if (heroEl) {
      var hr = heroEl.getBoundingClientRect();
      var span = hr.height - window.innerHeight;
      tgt.hero = span > 8 ? clamp(-hr.top / span, 0, 1) : 1;
    } else {
      tgt.hero = clamp(scrollY / Math.max(1, window.innerHeight * 2), 0, 1);
    }
    if (racksEl) {
      var rect = racksEl.getBoundingClientRect();
      var vh = window.innerHeight;
      var progress = clamp(1 - (rect.top - vh * 0.05) / (vh * 0.45), 0, 1);
      tgt.rack = progress;
      tgt.rackFocus = smooth(clamp((progress - 0.05) / 0.35, 0, 1));
    } else {
      tgt.rack = 0;
      tgt.rackFocus = 0;
    }
  }

  function computeTargets() {
    if (reduceMotion) {
      tgt.plan = 1; tgt.rise = 1; tgt.hero = 1;
      return;
    }
    var intro = clamp((performance.now() - t0) / INTRO_MS, 0, 1);
    tgt.plan = Math.max(INTRO_TRACE * smooth(intro), clamp(tgt.hero / PLAN_END, 0, 1));
    tgt.rise = clamp((tgt.hero - RISE_START) / (RISE_END - RISE_START), 0, 1);
  }

  function update(lf) {
    computeTargets();
    for (var k in cur) {
      var d = tgt[k] - cur[k];
      cur[k] += Math.abs(d) < 0.0005 ? d : d * lf;
    }
    var gn = Math.floor(cur.plan * totalGrid);
    if (gn % 2 === 1) gn -= 1;
    gridMesh.geometry.setDrawRange(0, Math.max(0, gn));

    risePieces.forEach(function (p, idx) {
      var start = (idx / Math.max(1, risePieces.length)) * 0.55;
      var t = smooth(clamp((cur.rise - start) / 0.4, 0, 1));
      p.visible = t > 0.01;
      p.scale.y = Math.max(t, 0.001);
      p.position.y = lerp(-0.4, p.userData.targetY, t);
      p.userData.mat.opacity = p.userData.baseOp * t;
    });

    rackPieces.forEach(function (p, idx) {
      var rt = clamp(cur.rack * (rackPieces.length * 0.3) - idx * 0.3, 0, 1);
      rt = smooth(rt);
      p.visible = rt > 0.01;
      p.scale.y = Math.max(rt, 0.001);
      p.position.y = lerp(-0.5, p.userData.targetY, rt);
      p.userData.mat.opacity = p.userData.baseOp * rt;
    });

    var angle1 = -0.45 + cur.hero * 0.9 + cur.scroll * 0.4 + cur.mx * 0.12;
    var height1 = 6.8 - cur.hero * 1.0 + cur.my * 0.4;
    var camPos1 = new THREE.Vector3(Math.sin(angle1) * 14, height1, Math.cos(angle1) * 14);
    var angle2 = 0.3 + cur.mx * 0.1;
    var height2 = 5.2 + cur.my * 0.3;
    var camPos2 = new THREE.Vector3(18 + Math.sin(angle2) * 10, height2, Math.cos(angle2) * 10);
    camera.position.lerpVectors(camPos1, camPos2, cur.rackFocus);
    var look = new THREE.Vector3().lerpVectors(lookPlan, lookRack, cur.rackFocus);
    camera.lookAt(look);
    renderer.render(scene, camera);
  }

  function onResize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (w >= 900) camera.setViewOffset(w, h, -w * 0.08, 0, w, h);
    else camera.clearViewOffset();
    camera.updateProjectionMatrix();
    readScroll();
    if (reduceMotion) update(1);
  }

  window.addEventListener('resize', onResize);
  window.addEventListener('scroll', function () {
    readScroll();
    if (reduceMotion) update(1);
  }, { passive: true });

  if (!reduceMotion && !isMobile && window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener('mousemove', function (e) {
      tgt.mx = (e.clientX / window.innerWidth - 0.5) * 2;
      tgt.my = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  onResize();
  if (reduceMotion) { update(1); return; }
  (function loop() {
    update(0.08);
    requestAnimationFrame(loop);
  })();
})();
