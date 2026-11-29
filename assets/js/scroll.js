/**
 * scroll.js — Montvel Constructora
 * GPU scroll-progress bar + active nav tracking + section reveals
 * No dependencies · ES5-compat · passive listeners
 */
(function () {
  'use strict';

  /* ── Scroll-progress bar ──────────────────────────────────────────── */
  var bar = document.createElement('div');
  bar.setAttribute('role', 'progressbar');
  bar.setAttribute('aria-label', 'Progreso de lectura');
  bar.setAttribute('aria-valuemin', '0');
  bar.setAttribute('aria-valuemax', '100');
  bar.setAttribute('aria-valuenow', '0');
  bar.style.cssText = [
    'position:fixed',
    'top:0',
    'left:0',
    'right:0',
    'height:2px',
    'background:var(--mv-yellow,#FFD00B)',
    'transform-origin:left center',
    'transform:scaleX(0)',
    'will-change:transform',
    'z-index:200',
    'pointer-events:none'
  ].join(';');
  document.documentElement.appendChild(bar);

  /* ── Nav links for active tracking ───────────────────────────────── */
  var navLinks = Array.prototype.slice.call(
    document.querySelectorAll('.menu a.link[href^="#"]')
  );

  /* ── Sections mapped from nav hrefs ──────────────────────────────── */
  var sections = navLinks.map(function (a) {
    var id  = a.getAttribute('href').slice(1);
    var el  = document.getElementById(id);
    return { link: a, el: el, id: id };
  }).filter(function (s) { return s.el !== null; });

  /* ── Reveal elements ──────────────────────────────────────────────── */
  var reveals = Array.prototype.slice.call(
    document.querySelectorAll('[data-reveal]')
  );

  /* ── Utility ──────────────────────────────────────────────────────── */
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ── RAF-based scroll handler ─────────────────────────────────────── */
  var ticking = false;

  function onFrame() {
    var scrollY = window.pageYOffset || document.documentElement.scrollTop;
    var docH    = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    var pct     = clamp(scrollY / docH, 0, 1);

    /* Progress bar */
    bar.style.transform = 'scaleX(' + pct + ')';
    bar.setAttribute('aria-valuenow', Math.round(pct * 100));

    /* Active nav link */
    var active = null;
    var vh     = window.innerHeight;
    for (var i = sections.length - 1; i >= 0; i--) {
      var rect = sections[i].el.getBoundingClientRect();
      if (rect.top <= vh * 0.4) { active = sections[i]; break; }
    }
    navLinks.forEach(function (a) { a.classList.remove('active'); });
    if (active) active.link.classList.add('active');

    /* Reveals */
    reveals.forEach(function (el) {
      if (el.classList.contains('revealed')) return;
      var r = el.getBoundingClientRect();
      if (r.top < vh * 0.88) el.classList.add('revealed');
    });

    ticking = false;
  }

  window.addEventListener('scroll', function () {
    if (!ticking) {
      requestAnimationFrame(onFrame);
      ticking = true;
    }
  }, { passive: true });

  /* ── Run once on load ─────────────────────────────────────────────── */
  onFrame();
})();
