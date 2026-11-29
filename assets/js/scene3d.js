/**
 * scene3d.js — Montvel Constructora v6
 * Scroll-driven: plano de edificio, muros, 6 servicios, racks
 * Brand #FFD00B · Three.js r128 · canvas#bg3d
 */
(function () {
  'use strict';

  var YELLOW = 0xFFD00B;
  var YELLOW_DK = 0xC9A009;
  var INTRO_MS = 1800;
  var INTRO_TRACE = 0.08;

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
    { canvas: canvas, antialias: false, alpha: true }
  ];
  for (var ci = 0; ci < configs.length; ci++) {
    try {
      var r = new THREE.WebGLRenderer(configs[ci]);
      if (r && r.getContext()) { renderer = r; break; }
    } catch (e) {}
  }
  if (!renderer) {
    document.body.classList.add('no3d');
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.25 : 2));
  renderer.setClearColor(0x000000, 0);

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(36, 1, 0.1, 250);

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }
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

  var planMesh = makeLines(planVerts, 0.9, YELLOW);
  scene.add(planMesh);
  var totalPlan = planVerts.length / 3;

  var gridVerts = [], gs = 1.0;
  for (var gx = -12; gx <= 12; gx += gs) gridVerts.push(gx, 0, -8, gx, 0, 6);
  for (var gz = -8; gz <= 6; gz += gs) gridVerts.push(-12, 0, gz, 12, 0, gz);
  var gridMesh = makeLines(gridVerts, 0.1, YELLOW_DK);
  scene.add(gridMesh);
  var totalGrid = gridVerts.length / 3;

  var buildGroup = new THREE.Group();
  scene.add(buildGroup);
  var risePieces = [];

  var wallH = 3.2, wallT = 0.1;
  edgeBox(14.2, wallH, wallT, 0, wallH / 2, -4, 0.05, 0.75, buildGroup, risePieces);
  edgeBox(14.2, wallH, wallT, 0, wallH / 2, 4, 0.08, 0.75, buildGroup, risePieces);
  edgeBox(wallT, wallH, 8.2, -7, wallH / 2, 0, 0.1, 0.75, buildGroup, risePieces);
  edgeBox(wallT, wallH, 8.2, 7, wallH / 2, 0, 0.12, 0.7, buildGroup, risePieces);
  edgeBox(4.2, wallH * 0.85, wallT, 9, wallH * 0.42, -4, 0.15, 0.65, buildGroup, risePieces);
  edgeBox(wallT, wallH * 0.85, 5.2, 11, wallH * 0.42, -1.5, 0.18, 0.65, buildGroup, risePieces);
  edgeBox(4.2, wallH * 0.85, wallT, 9, wallH * 0.42, 1, 0.2, 0.65, buildGroup, risePieces);

  for (var cx = -5; cx <= 5; cx += 2.5) {
    for (var cz = -2; cz <= 2; cz += 4) {
      edgeBox(0.18, wallH, 0.18, cx, wallH / 2, cz, 0.22 + Math.abs(cx) * 0.02, 0.85, buildGroup, risePieces);
    }
  }
  for (var bx = -5; bx <= 5; bx += 2.5) {
    edgeBox(0.12, 0.12, 8.0, bx, wallH + 0.05, 0, 0.4 + Math.abs(bx) * 0.02, 0.7, buildGroup, risePieces);
  }
  for (var bz = -3; bz <= 3; bz += 2) {
    edgeBox(14.0, 0.1, 0.1, 0, wallH + 0.12, bz, 0.5, 0.6, buildGroup, risePieces);
  }

  var serviceGroup = new THREE.Group();
  scene.add(serviceGroup);
  var servicePieces = [];

  function serviceNode(order) {
    var g = new THREE.Group();
    g.userData = { order: order, pieces: [] };
    serviceGroup.add(g);
    servicePieces.push(g);
    return g;
  }
  function addSvcBox(parent, w, h, d, x, y, z, op) {
    var geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(w, h, d));
    var mat = lineMat(0, YELLOW);
    var mesh = new THREE.LineSegments(geo, mat);
    mesh.position.set(x, y, z);
    mesh.userData = { mat: mat, baseOp: op || 0.85, baseY: y };
    mesh.scale.y = 0.001;
    mesh.visible = false;
    parent.add(mesh);
    parent.userData.pieces.push(mesh);
  }

  var nMetal = serviceNode(0.1);
  nMetal.position.set(-9.5, 0, 2);
  addSvcBox(nMetal, 0.15, 2.4, 0.15, -0.8, 1.2, -0.6, 0.9);
  addSvcBox(nMetal, 0.15, 2.4, 0.15, 0.8, 1.2, -0.6, 0.9);
  addSvcBox(nMetal, 0.15, 2.4, 0.15, -0.8, 1.2, 0.6, 0.9);
  addSvcBox(nMetal, 0.15, 2.4, 0.15, 0.8, 1.2, 0.6, 0.9);
  addSvcBox(nMetal, 1.7, 0.1, 0.1, 0, 2.4, -0.6, 0.75);
  addSvcBox(nMetal, 1.7, 0.1, 0.1, 0, 2.4, 0.6, 0.75);
  addSvcBox(nMetal, 0.1, 0.1, 1.3, -0.8, 2.4, 0, 0.7);
  addSvcBox(nMetal, 0.1, 0.1, 1.3, 0.8, 2.4, 0, 0.7);

  var nDock = serviceNode(0.25);
  nDock.position.set(-3.5, 0, -5.5);
  addSvcBox(nDock, 3.2, 0.15, 1.6, 0, 0.15, 0, 0.8);
  addSvcBox(nDock, 0.12, 2.0, 0.12, -1.4, 1.0, -0.6, 0.85);
  addSvcBox(nDock, 0.12, 2.0, 0.12, 1.4, 1.0, -0.6, 0.85);
  addSvcBox(nDock, 3.0, 0.1, 0.1, 0, 2.0, -0.6, 0.7);
  addSvcBox(nDock, 3.0, 0.08, 1.4, 0, 2.05, 0, 0.55);

  var nElec = serviceNode(0.4);
  nElec.position.set(9, 0, 3.2);
  addSvcBox(nElec, 1.2, 1.8, 0.35, 0, 0.95, 0, 0.9);
  addSvcBox(nElec, 0.9, 0.15, 0.08, 0, 1.5, 0.2, 0.7);
  addSvcBox(nElec, 0.9, 0.15, 0.08, 0, 1.1, 0.2, 0.7);
  addSvcBox(nElec, 0.9, 0.15, 0.08, 0, 0.7, 0.2, 0.7);

  var nTel = serviceNode(0.55);
  nTel.position.set(9.5, 0, -5.5);
  addSvcBox(nTel, 0.2, 3.6, 0.2, 0, 1.8, 0, 0.9);
  addSvcBox(nTel, 1.1, 0.08, 1.1, 0, 3.5, 0, 0.75);
  addSvcBox(nTel, 0.6, 0.08, 0.6, 0, 3.0, 0, 0.65);
  addSvcBox(nTel, 0.08, 0.08, 1.4, 0.5, 2.4, 0.3, 0.6);

  var nCivil = serviceNode(0.7);
  nCivil.position.set(3, 0, 0);
  addSvcBox(nCivil, 2.4, 1.6, 2.0, 0, 0.85, 0, 0.55);
  addSvcBox(nCivil, 2.0, 0.8, 1.6, 0, 2.0, 0, 0.5);

  var nArch = serviceNode(0.85);
  nArch.position.set(12.5, 0, -1.5);
  addSvcBox(nArch, 0.06, 2.8, 0.06, -0.6, 1.4, -0.5, 0.7);
  addSvcBox(nArch, 0.06, 2.8, 0.06, 0.6, 1.4, -0.5, 0.7);
  addSvcBox(nArch, 0.06, 2.8, 0.06, -0.6, 1.4, 0.5, 0.7);
  addSvcBox(nArch, 0.06, 2.8, 0.06, 0.6, 1.4, 0.5, 0.7);
  addSvcBox(nArch, 1.3, 0.05, 0.05, 0, 2.8, -0.5, 0.6);
  addSvcBox(nArch, 1.3, 0.05, 0.05, 0, 2.8, 0.5, 0.6);
  addSvcBox(nArch, 1.3, 0.05, 1.1, 0, 1.4, 0, 0.45);

  var rackGroup = new THREE.Group();
  rackGroup.position.set(22, 0, 0);
  scene.add(rackGroup);
  var rackPieces = [];

  function rackPiece(w, h, d, x, y, z, op, order) {
    edgeBox(w, h, d, x, y, z, order, op, rackGroup, rackPieces);
  }

  var RW = 2.6, RD = 1.1, RH = 4.2, AISLE = 3.2, LEVELS = 5;
  function buildRackRow(zBase) {
    for (var bay = 0; bay < 4; bay++) {
      var bx = -4.5 + bay * (RW + 0.15);
      var o = bay * 0.08;
      rackPiece(0.08, RH, 0.08, bx - RW / 2, RH / 2, zBase - RD / 2, 0.9, 0.05 + o);
      rackPiece(0.08, RH, 0.08, bx + RW / 2, RH / 2, zBase - RD / 2, 0.9, 0.05 + o);
      rackPiece(0.08, RH, 0.08, bx - RW / 2, RH / 2, zBase + RD / 2, 0.9, 0.06 + o);
      rackPiece(0.08, RH, 0.08, bx + RW / 2, RH / 2, zBase + RD / 2, 0.9, 0.06 + o);
      for (var lv = 0; lv < LEVELS; lv++) {
        var ly = 0.35 + lv * (RH / LEVELS);
        var lo = 0.15 + o + lv * 0.04;
        rackPiece(RW, 0.06, 0.06, bx, ly, zBase - RD / 2, 0.75, lo);
        rackPiece(RW, 0.06, 0.06, bx, ly, zBase + RD / 2, 0.75, lo);
        rackPiece(0.05, 0.05, RD, bx - RW / 2, ly, zBase, 0.55, lo + 0.02);
        rackPiece(0.05, 0.05, RD, bx + RW / 2, ly, zBase, 0.55, lo + 0.02);
      }
    }
  }
  buildRackRow(-(AISLE / 2 + RD / 2));
  buildRackRow( (AISLE / 2 + RD / 2));

  risePieces.sort(function (a, b) { return a.userData.order - b.userData.order; });
  rackPieces.sort(function (a, b) { return a.userData.order - b.userData.order; });
  servicePieces.sort(function (a, b) { return a.userData.order - b.userData.order; });

  var t0 = performance.now();
  var cur = {
    plan: 0, grid: 0, rise: 0, services: 0,
    hero: 0, rack: 0, rackFocus: 0, scroll: 0, mx: 0, my: 0
  };
  var tgt = {
    plan: 0, grid: 0, rise: 0, services: 0,
    hero: 0, rack: 0, rackFocus: 0, scroll: 0, mx: 0, my: 0
  };

  var lookPlan = new THREE.Vector3(1, 1.2, -0.5);
  var lookRack = new THREE.Vector3(22, 2.0, 0);
  var heroEl = document.getElementById('inicio');
  var racksEl = document.getElementById('racks');

  function readScroll() {
    var scrollY = window.pageYOffset || document.documentElement.scrollTop;
    var docH = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    tgt.scroll = clamp(scrollY / docH, 0, 1);

    if (heroEl) {
      var hr = heroEl.getBoundingClientRect();
      var span = hr.height - window.innerHeight;
      tgt.hero = span > 8 ? clamp(-hr.top / span, 0, 1) : (hr.bottom < 0 ? 1 : 0);
    } else {
      tgt.hero = clamp(scrollY / Math.max(1, window.innerHeight * 2.5), 0, 1);
    }

    if (racksEl) {
      var rect = racksEl.getBoundingClientRect();
      var vh = window.innerHeight;
      var progress = clamp(1 - (rect.top - vh * 0.08) / (vh * 0.55), 0, 1);
      tgt.rack = progress;
      tgt.rackFocus = smooth(clamp((progress - 0.08) / 0.4, 0, 1));
    } else {
      tgt.rack = 0;
      tgt.rackFocus = 0;
    }
  }

  function computeTargets() {
    if (reduceMotion) {
      tgt.plan = 1; tgt.grid = 1; tgt.rise = 1; tgt.services = 1; tgt.hero = 1;
      return;
    }
    var intro = clamp((performance.now() - t0) / INTRO_MS, 0, 1);
    var h = tgt.hero;
    tgt.plan = Math.max(INTRO_TRACE * smooth(intro), clamp(h / 0.32, 0, 1));
    tgt.grid = Math.max(INTRO_TRACE * 0.5 * smooth(intro), clamp(h / 0.28, 0, 1));
    tgt.rise = clamp((h - 0.18) / 0.54, 0, 1);
    tgt.services = clamp((h - 0.42) / 0.53, 0, 1);
  }

  function updateRiseList(list, progress, stagger, duration) {
    var n = list.length;
    for (var i = 0; i < n; i++) {
      var p = list[i];
      var start = (i / Math.max(1, n)) * stagger;
      var t = smooth(clamp((progress - start) / duration, 0, 1));
      p.visible = t > 0.012;
      p.scale.y = Math.max(t, 0.001);
      p.position.y = lerp(-0.35, p.userData.targetY, t);
      p.userData.mat.opacity = p.userData.baseOp * t;
    }
  }

  function updateServices(progress) {
    var n = servicePieces.length;
    for (var i = 0; i < n; i++) {
      var node = servicePieces[i];
      var start = node.userData.order * 0.55;
      var t = smooth(clamp((progress - start) / 0.35, 0, 1));
      var pieces = node.userData.pieces;
      for (var j = 0; j < pieces.length; j++) {
        var m = pieces[j];
        var jt = smooth(clamp(t * 1.2 - j * 0.08, 0, 1));
        m.visible = jt > 0.012;
        m.scale.y = Math.max(jt, 0.001);
        m.position.y = lerp(-0.2, m.userData.baseY, jt);
        m.userData.mat.opacity = m.userData.baseOp * jt;
      }
    }
  }

  function update(lf) {
    computeTargets();
    for (var k in cur) {
      var d = tgt[k] - cur[k];
      cur[k] += Math.abs(d) < 0.0004 ? d : d * lf;
    }

    var pn = Math.floor(cur.plan * totalPlan);
    if (pn % 2 === 1) pn -= 1;
    planMesh.geometry.setDrawRange(0, Math.max(0, pn));
    planMesh.material.opacity = 0.35 + 0.55 * cur.plan;

    var gn = Math.floor(cur.grid * totalGrid);
    if (gn % 2 === 1) gn -= 1;
    gridMesh.geometry.setDrawRange(0, Math.max(0, gn));

    updateRiseList(risePieces, cur.rise, 0.5, 0.38);
    updateServices(cur.services);
    updateRiseList(rackPieces, cur.rack, 0.55, 0.32);

    var angle1 = -0.55 + cur.hero * 0.85 + cur.scroll * 0.25 + cur.mx * 0.1;
    var height1 = 7.2 - cur.hero * 1.4 + cur.my * 0.35;
    var dist1 = 16 - cur.hero * 2.5;
    var camPos1 = new THREE.Vector3(
      Math.sin(angle1) * dist1,
      height1,
      Math.cos(angle1) * dist1
    );

    var angle2 = 0.25 + cur.mx * 0.08;
    var camPos2 = new THREE.Vector3(
      22 + Math.sin(angle2) * 11,
      5.0 + cur.my * 0.25,
      Math.cos(angle2) * 11
    );

    camera.position.lerpVectors(camPos1, camPos2, cur.rackFocus);
    var look = new THREE.Vector3().lerpVectors(lookPlan, lookRack, cur.rackFocus);
    look.y += cur.services * 0.3;
    camera.lookAt(look);

    renderer.render(scene, camera);
  }

  function onResize() {
    var w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (w >= 960) camera.setViewOffset(w, h, -w * 0.1, 0, w, h);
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
  if (reduceMotion) {
    update(1);
    return;
  }

  (function loop() {
    update(0.09);
    requestAnimationFrame(loop);
  })();
})();
