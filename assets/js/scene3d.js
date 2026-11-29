/**
 * scene3d.js — Montvel Constructora v7
 * Scroll-driven: plano de edificio, muros, 6 servicios, racks
 * Brand #FFD00B · Three.js r128 · canvas#bg3d
 *
 * v7 upgrades (2026-11-29):
 *  - Frame-rate-independent damping: exponential decay 1-exp(-k*dt)
 *  - visibilitychange pause: RAF stops when tab is hidden (saves GPU)
 *  - Scene fog for depth falloff
 *  - Diagonal X-bracing added to rack columns
 *  - Modular zone architecture: hero zone + racks zone cleanly separated
 */
(function () {
  'use strict';

  var YELLOW    = 0xFFD00B;
  var YELLOW_DK = 0xC9A009;
  var INTRO_MS  = 1800;
  var INTRO_TRACE = 0.08;
  var DAMP_K    = 6.5;   // exponential-decay spring constant (higher = snappier)
  var DT_MAX    = 0.05;  // cap delta-time to avoid huge jumps after tab-switch

  var canvas = document.getElementById('bg3d');
  if (!canvas) return;

  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var isMobile     = window.matchMedia('(max-width: 767px)').matches;

  if (typeof window.THREE === 'undefined') {
    document.body.classList.add('no3d');
    return;
  }

  /* ── Renderer ─────────────────────────────────────────────────────── */
  var renderer = null;
  var configs = [
    { canvas: canvas, antialias: !isMobile, alpha: true, powerPreference: 'default' },
    { canvas: canvas, antialias: false, alpha: true, precision: 'mediump' },
    { canvas: canvas, antialias: false, alpha: true }
  ];
  for (var ci = 0; ci < configs.length; ci++) {
    try {
      var r = new THREE.WebGLRenderer(configs[ci]);
      if (r && r.getContext()) { renderer = r; break; }
    } catch (e) {}
  }
  if (!renderer) { document.body.classList.add('no3d'); return; }

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 2));
  renderer.setClearColor(0x000000, 0);

  var scene  = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(36, 1, 0.1, 250);

  /* Scene fog: subtle depth haze in brand charcoal */
  scene.fog = new THREE.FogExp2(0x1a1a1a, 0.028);

  /* ── Math helpers ─────────────────────────────────────────────────── */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
  /* Exponential decay lerp factor for a given k and dt */
  function expDecay(k, dt) { return 1 - Math.exp(-k * dt); }

  function lineMat(op, col) {
    return new THREE.LineBasicMaterial({
      color: col !== undefined ? col : YELLOW,
      transparent: true,
      opacity: op,
      depthWrite: false
    });
  }

  function makeLines(verts, opacity, color) {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
    var mesh = new THREE.LineSegments(geo, lineMat(opacity, color));
    mesh.userData.total = verts.length / 3;
    return mesh;
  }

  function edgeBox(w, h, d, x, y, z, order, op, parent, list) {
    var geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
    var mat = lineMat(0, YELLOW);
    var mesh = new THREE.LineSegments(geo, mat);
    var g = new THREE.Group();
    g.position.set(x, y, z);
    g.add(mesh);
    g.userData = { targetY: y, mat: mat, baseOp: op || 0.8, order: order || 0 };
    g.position.y = -0.25;
    g.scale.y = 0.001;
    g.visible = false;
    parent.add(g);
    list.push(g);
    return g;
  }

  /* ── Floor plan (hero zone) ───────────────────────────────────────── */
  var planVerts = [];
  function addSeg(ax, az, bx, bz) {
    planVerts.push(ax, 0.02, az, bx, 0.02, bz);
  }
  var plan = [
    [-7, -4], [7, -4], [7, 4], [-7, 4], [-7, -4],
    [7, -4], [11, -4], [11, 1], [7, 1],
    [-7, 0], [7, 0],
    [-3, -4], [-3, 4],
    [3, -4], [3, 4],
    [-7, 2], [7, 2],
    [-7, -4], [-7, -6], [0, -6], [0, -4],
    [-7, -6], [-5, -6],
    [0, -6], [-2, -6]
  ];
  for (var pi = 0; pi < plan.length - 1; pi++) {
    var a = plan[pi], b = plan[pi + 1];
    if (Math.abs(a[0] - b[0]) + Math.abs(a[1] - b[1]) > 16) continue;
    addSeg(a[0], a[1], b[0], b[1]);
  }
  var ticks = [
    [-7, -4.4, 7, -4.4], [-7.3, -4, -7.3, 4], [7.3, -4, 7.3, 1]
  ];
  for (var ti = 0; ti < ticks.length; ti++) {
    var t = ticks[ti];
    addSeg(t[0], t[1], t[2], t[3]);
  }

  var planMesh  = makeLines(planVerts, 0.9, YELLOW);
  scene.add(planMesh);
  var totalPlan = planVerts.length / 3;

  /* ── Grid ─────────────────────────────────────────────────────────── */
  var gridVerts = [], gs = 1.0;
  for (var gx = -12; gx <= 12; gx += gs) gridVerts.push(gx, 0, -8, gx, 0, 6);
  for (var gz = -8;  gz <= 6;  gz += gs) gridVerts.push(-12, 0, gz, 12, 0, gz);
  var gridMesh  = makeLines(gridVerts, 0.1, YELLOW_DK);
  scene.add(gridMesh);
  var totalGrid = gridVerts.length / 3;

  /* ── Building (rising walls + columns) ───────────────────────────── */
  var buildGroup = new THREE.Group();
  scene.add(buildGroup);
  var risePieces = [];

  var wallH = 3.2, wallT = 0.1;
  edgeBox(14.2, wallH, wallT,  0, wallH / 2,      -4,    0.05, 0.75, buildGroup, risePieces);
  edgeBox(14.2, wallH, wallT,  0, wallH / 2,       4,    0.08, 0.75, buildGroup, risePieces);
  edgeBox(wallT, wallH, 8.2,  -7, wallH / 2,       0,    0.10, 0.75, buildGroup, risePieces);
  edgeBox(wallT, wallH, 8.2,   7, wallH / 2,       0,    0.12, 0.70, buildGroup, risePieces);
  edgeBox(4.2, wallH * 0.85, wallT,  9, wallH * 0.42, -4, 0.15, 0.65, buildGroup, risePieces);
  edgeBox(wallT, wallH * 0.85, 5.2, 11, wallH * 0.42, -1.5, 0.18, 0.65, buildGroup, risePieces);
  edgeBox(4.2, wallH * 0.85, wallT,  9, wallH * 0.42,  1,  0.20, 0.65, buildGroup, risePieces);

  for (var cx = -5; cx <= 5; cx += 2.5) {
    for (var cz = -2; cz <= 2; cz += 4) {
      edgeBox(0.18, wallH, 0.18, cx, wallH / 2, cz, 0.22 + Math.abs(cx) * 0.02, 0.85, buildGroup, risePieces);
    }
  }
  for (var rx = -6; rx <= 6; rx += 6) {
    edgeBox(0.18, wallH, 0.18, rx, wallH / 2, -3.5, 0.28, 0.80, buildGroup, risePieces);
    edgeBox(0.18, wallH, 0.18, rx, wallH / 2,  3.5, 0.28, 0.80, buildGroup, risePieces);
  }

  /* ── Service nodes (6 services) ──────────────────────────────────── */
  var servGroup   = new THREE.Group();
  scene.add(servGroup);
  var servicePieces = [];

  var svcDefs = [
    { x: -5, z: -1.5, label: 'Metalmecánica',      order: 0 },
    { x: -2, z: -1.5, label: 'Andenes de carga',   order: 1 },
    { x:  1, z: -1.5, label: 'Electricidad',        order: 2 },
    { x: -5, z:  2,   label: 'Telecomunicaciones',  order: 3 },
    { x: -2, z:  2,   label: 'Ing. Civil',           order: 4 },
    { x:  1, z:  2,   label: 'Arquitectura',         order: 5 }
  ];

  svcDefs.forEach(function (svc) {
    var node = new THREE.Group();
    node.position.set(svc.x, 0, svc.z);
    var pcs  = [];
    var BASE = svc.order / (svcDefs.length - 1);

    function svcEdge(w, h, d, lx, ly, lz, op) {
      var eg  = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
      var mat = lineMat(0, YELLOW);
      var seg = new THREE.LineSegments(eg, mat);
      var g   = new THREE.Group();
      g.position.set(lx, ly, lz);
      g.add(seg);
      g.userData = { baseY: ly, mat: mat, baseOp: op };
      g.position.y = -0.2;
      g.scale.y    = 0.001;
      g.visible    = false;
      node.add(g);
      pcs.push(g);
    }
    /* Plinth */
    svcEdge(0.9, 0.08, 0.9,  0, 0.04, 0, 0.6);
    /* Pillar */
    svcEdge(0.08, 1.2, 0.08, 0, 0.6,  0, 0.9);
    /* Cap */
    svcEdge(0.5, 0.06, 0.5,  0, 1.23, 0, 0.7);
    /* Yellow accent dot */
    var dotGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(0.22, 0.22, 0.22));
    var dotMat = lineMat(0, YELLOW);
    var dot    = new THREE.LineSegments(dotGeo, dotMat);
    var dg     = new THREE.Group();
    dg.position.set(0, 1.42, 0);
    dg.add(dot);
    dg.userData = { baseY: 1.42, mat: dotMat, baseOp: 0.95 };
    dg.position.y = -0.2;
    dg.scale.y    = 0.001;
    dg.visible    = false;
    node.add(dg);
    pcs.push(dg);

    node.userData = { order: BASE, pieces: pcs };
    servGroup.add(node);
    servicePieces.push(node);
  });

  /* ── Racks zone (X ≈ 22) ─────────────────────────────────────────── */
  var rackGroup = new THREE.Group();
  rackGroup.position.x = 22;
  scene.add(rackGroup);
  var rackPieces = [];

  var rW = 1.6, rH = 2.8, rD = 0.8;
  var rackDefs = [
    { x:  0, z:  0 }, { x: rW + 0.4, z:  0 }, { x: (rW + 0.4) * 2, z:  0 },
    { x:  0, z: rD + 0.6 }, { x: rW + 0.4, z: rD + 0.6 }
  ];

  rackDefs.forEach(function (rd, ri) {
    var rg = new THREE.Group();
    rg.position.set(rd.x - (rW + 0.4), 0, rd.z - (rD + 0.6) * 0.5);

    /* Outer frame */
    (function () {
      var geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(rW, rH, rD));
      var mat = lineMat(0, YELLOW);
      var seg = new THREE.LineSegments(geo, mat);
      var fg  = new THREE.Group();
      fg.position.set(0, rH / 2, 0);
      fg.add(seg);
      fg.userData = { targetY: rH / 2, mat: mat, baseOp: 0.75, order: ri * 0.12 };
      fg.position.y = -0.25;
      fg.scale.y   = 0.001;
      fg.visible   = false;
      rg.add(fg);
      rackPieces.push(fg);
    }());

    /* Shelves */
    var shelfY = [0.7, 1.4, 2.1];
    shelfY.forEach(function (sy, si) {
      var geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(rW - 0.08, 0.04, rD - 0.08));
      var mat = lineMat(0, YELLOW_DK);
      var seg = new THREE.LineSegments(geo, mat);
      var sg  = new THREE.Group();
      sg.position.set(0, sy, 0);
      sg.add(seg);
      sg.userData = { targetY: sy, mat: mat, baseOp: 0.55, order: ri * 0.12 + 0.04 + si * 0.02 };
      sg.position.y = -0.25;
      sg.scale.y   = 0.001;
      sg.visible   = false;
      rg.add(sg);
      rackPieces.push(sg);
    });

    /* ── Diagonal X-bracing on front face (new in v7) ────────────── */
    (function () {
      var hw = rW / 2 - 0.04;
      var hh = rH / 2 - 0.04;
      /* Two diagonal lines forming an X on the front face */
      var braceVerts = [
        -hw, -hh, rD / 2,   hw,  hh, rD / 2,  /* bottom-left → top-right */
         hw, -hh, rD / 2,  -hw,  hh, rD / 2   /* bottom-right → top-left */
      ];
      var bgeo = new THREE.BufferGeometry();
      bgeo.setAttribute('position', new THREE.Float32BufferAttribute(braceVerts, 3));
      var bmat = lineMat(0, YELLOW_DK);
      var bseg = new THREE.LineSegments(bgeo, bmat);
      var bg   = new THREE.Group();
      bg.position.set(0, rH / 2, 0);
      bg.add(bseg);
      bg.userData = { targetY: rH / 2, mat: bmat, baseOp: 0.42, order: ri * 0.12 + 0.08 };
      bg.position.y = -0.25;
      bg.scale.y   = 0.001;
      bg.visible   = false;
      rg.add(bg);
      rackPieces.push(bg);
    }());

    rackGroup.add(rg);
  });

  /* ── Camera look-at targets ───────────────────────────────────────── */
  var lookPlan = new THREE.Vector3(0, 1.4, 0);
  var lookRack = new THREE.Vector3(22, 1.4, 0);

  /* ── State ────────────────────────────────────────────────────────── */
  var tgt = { plan: 0, grid: 0, rise: 0, services: 0, hero: 0, rack: 0, rackFocus: 0, scroll: 0, mx: 0, my: 0 };
  var cur = { plan: 0, grid: 0, rise: 0, services: 0, hero: 0, rack: 0, rackFocus: 0, scroll: 0, mx: 0, my: 0 };
  var t0  = performance.now();
  var lastTime = t0;
  var rafId = null;

  /* ── DOM refs ─────────────────────────────────────────────────────── */
  var heroEl  = document.getElementById('inicio');
  var racksEl = document.getElementById('racks');

  /* ── Scroll reader ────────────────────────────────────────────────── */
  function readScroll() {
    var scrollY = window.pageYOffset || document.documentElement.scrollTop;
    var docH    = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    tgt.scroll  = clamp(scrollY / docH, 0, 1);

    if (heroEl) {
      var hr   = heroEl.getBoundingClientRect();
      var span = hr.height - window.innerHeight;
      tgt.hero = span > 8 ? clamp(-hr.top / span, 0, 1) : (hr.bottom < 0 ? 1 : 0);
    } else {
      tgt.hero = clamp(scrollY / Math.max(1, window.innerHeight * 2.5), 0, 1);
    }

    if (racksEl) {
      var rect     = racksEl.getBoundingClientRect();
      var vh       = window.innerHeight;
      var progress = clamp(1 - (rect.top - vh * 0.08) / (vh * 0.55), 0, 1);
      tgt.rack     = progress;
      tgt.rackFocus = smooth(clamp((progress - 0.08) / 0.4, 0, 1));
    } else {
      tgt.rack      = 0;
      tgt.rackFocus = 0;
    }
  }

  /* ── Target computation ───────────────────────────────────────────── */
  function computeTargets() {
    if (reduceMotion) {
      tgt.plan = 1; tgt.grid = 1; tgt.rise = 1; tgt.services = 1; tgt.hero = 1;
      return;
    }
    var intro = clamp((performance.now() - t0) / INTRO_MS, 0, 1);
    var h     = tgt.hero;
    tgt.plan     = Math.max(INTRO_TRACE * smooth(intro), clamp(h / 0.32, 0, 1));
    tgt.grid     = Math.max(INTRO_TRACE * 0.5 * smooth(intro), clamp(h / 0.28, 0, 1));
    tgt.rise     = clamp((h - 0.18) / 0.54, 0, 1);
    tgt.services = clamp((h - 0.42) / 0.53, 0, 1);
  }

  /* ── Rise-list updater ────────────────────────────────────────────── */
  function updateRiseList(list, progress, stagger, duration) {
    var n = list.length;
    for (var i = 0; i < n; i++) {
      var p     = list[i];
      var start = (i / Math.max(1, n)) * stagger;
      var t2    = smooth(clamp((progress - start) / duration, 0, 1));
      p.visible      = t2 > 0.012;
      p.scale.y      = Math.max(t2, 0.001);
      p.position.y   = lerp(-0.35, p.userData.targetY, t2);
      p.userData.mat.opacity = p.userData.baseOp * t2;
    }
  }

  function updateServices(progress) {
    var n = servicePieces.length;
    for (var i = 0; i < n; i++) {
      var node  = servicePieces[i];
      var start = node.userData.order * 0.55;
      var t2    = smooth(clamp((progress - start) / 0.35, 0, 1));
      var pcs   = node.userData.pieces;
      for (var j = 0; j < pcs.length; j++) {
        var m  = pcs[j];
        var jt = smooth(clamp(t2 * 1.2 - j * 0.08, 0, 1));
        m.visible    = jt > 0.012;
        m.scale.y    = Math.max(jt, 0.001);
        m.position.y = lerp(-0.2, m.userData.baseY, jt);
        m.userData.mat.opacity = m.userData.baseOp * jt;
      }
    }
  }

  /* ── Frame update ─────────────────────────────────────────────────── */
  function update(now) {
    var dt = Math.min((now - lastTime) / 1000, DT_MAX);
    lastTime = now;

    computeTargets();

    if (reduceMotion) {
      /* Snap all */
      for (var k in cur) { cur[k] = tgt[k]; }
    } else {
      var lf = expDecay(DAMP_K, dt);
      for (var k in cur) {
        var d = tgt[k] - cur[k];
        cur[k] += Math.abs(d) < 0.0003 ? d : d * lf;
      }
    }

    /* Plan draw range */
    var pn = Math.floor(cur.plan * totalPlan);
    if (pn % 2 === 1) pn -= 1;
    planMesh.geometry.setDrawRange(0, Math.max(0, pn));
    planMesh.material.opacity = 0.35 + 0.55 * cur.plan;

    /* Grid draw range */
    var gn = Math.floor(cur.grid * totalGrid);
    if (gn % 2 === 1) gn -= 1;
    gridMesh.geometry.setDrawRange(0, Math.max(0, gn));

    updateRiseList(risePieces, cur.rise, 0.5, 0.38);
    updateServices(cur.services);
    updateRiseList(rackPieces, cur.rack, 0.55, 0.32);

    /* Camera positions */
    var angle1  = -0.55 + cur.hero * 0.85 + cur.scroll * 0.25 + cur.mx * 0.1;
    var height1 = 7.2  - cur.hero * 1.4  + cur.my * 0.35;
    var dist1   = 16   - cur.hero * 2.5;
    var camPos1 = new THREE.Vector3(
      Math.sin(angle1) * dist1, height1, Math.cos(angle1) * dist1
    );

    var angle2  = 0.25 + cur.mx * 0.08;
    var camPos2 = new THREE.Vector3(
      22 + Math.sin(angle2) * 11, 5.0 + cur.my * 0.25, Math.cos(angle2) * 11
    );

    camera.position.lerpVectors(camPos1, camPos2, cur.rackFocus);
    var look = new THREE.Vector3().lerpVectors(lookPlan, lookRack, cur.rackFocus);
    look.y  += cur.services * 0.3;
    camera.lookAt(look);

    renderer.render(scene, camera);
  }

  /* ── RAF loop (pauses on hidden tab) ─────────────────────────────── */
  function loop(now) {
    if (document.hidden) { rafId = null; return; }
    update(now);
    rafId = requestAnimationFrame(loop);
  }

  function startLoop() {
    if (rafId !== null || reduceMotion) return;
    lastTime = performance.now();
    rafId    = requestAnimationFrame(loop);
  }

  /* ── Resize ───────────────────────────────────────────────────────── */
  function onResize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (w >= 960) camera.setViewOffset(w, h, -w * 0.1, 0, w, h);
    else          camera.clearViewOffset();
    camera.updateProjectionMatrix();
    readScroll();
    if (reduceMotion) update(performance.now());
  }

  /* ── Event listeners ──────────────────────────────────────────────── */
  window.addEventListener('resize', onResize);
  window.addEventListener('scroll', function () {
    readScroll();
    if (reduceMotion) update(performance.now());
  }, { passive: true });

  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) startLoop();
  });

  if (!reduceMotion && !isMobile && window.matchMedia('(pointer: fine)').matches) {
    window.addEventListener('mousemove', function (e) {
      tgt.mx = (e.clientX / window.innerWidth  - 0.5) * 2;
      tgt.my = (e.clientY / window.innerHeight - 0.5) * 2;
    }, { passive: true });
  }

  /* ── Init ─────────────────────────────────────────────────────────── */
  onResize();
  if (reduceMotion) {
    update(performance.now());
    return;
  }
  startLoop();
})();
