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

  var scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0x1a1a1a, 0.015);

  var camera = new THREE.PerspectiveCamera(42, 1, 0.1, 200);

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
  function smooth(t) { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }
  function lerp(a, b, t) { return a + (b - a) * t; }

  // FULL FILE MUST BE RESTORED FROM COMMIT 9298983 - DO NOT USE THIS TRUNCATED VERSION
