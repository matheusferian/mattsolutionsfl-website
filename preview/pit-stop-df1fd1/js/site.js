/* Pit Stop Automotive — private preview by Matt Solutions. Vanilla JS, no dependencies. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;

  /* Header border on scroll */
  var head = document.querySelector('[data-head]');
  function onScroll() { if (head) head.classList.toggle('is-scrolled', window.scrollY > 40); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* Scroll reveals */
  var revealEls = document.querySelectorAll('[data-reveal]');
  if (hasIO && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* Services: highlight row + swap the sticky photo (desktop) */
  var rows = document.querySelectorAll('[data-svc] .svc');
  var pics = document.querySelectorAll('[data-pic]');
  function activate(row) {
    rows.forEach(function (r) { r.classList.toggle('is-on', r === row); });
    var key = row.getAttribute('data-img');
    pics.forEach(function (p) { p.classList.toggle('is-active', p.getAttribute('data-pic') === key); });
  }
  rows.forEach(function (row) {
    row.addEventListener('mouseenter', function () { activate(row); });
    row.addEventListener('focusin', function () { activate(row); });
  });
  if (hasIO && rows.length) {
    var mid = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) activate(e.target); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    rows.forEach(function (r) { mid.observe(r); });
  }

  /* Before / after slider */
  var frame = document.querySelector('[data-ba-frame]');
  var range = document.querySelector('[data-ba-range]');
  if (frame && range) {
    var set = function (v) {
      v = Math.max(0, Math.min(100, v));
      frame.style.setProperty('--pos', v + '%');
      range.value = Math.round(v);
    };
    var fromPointer = function (x) {
      var r = frame.getBoundingClientRect();
      set(((x - r.left) / r.width) * 100);
    };
    var dragging = false;
    frame.addEventListener('pointerdown', function (e) {
      dragging = true; frame.classList.add('is-dragging');
      fromPointer(e.clientX);
      if (frame.setPointerCapture) frame.setPointerCapture(e.pointerId);
    });
    frame.addEventListener('pointermove', function (e) { if (dragging) fromPointer(e.clientX); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (t) {
      frame.addEventListener(t, function () { dragging = false; frame.classList.remove('is-dragging'); });
    });
    range.addEventListener('input', function () { set(+range.value); });
    frame.addEventListener('click', function () { range.focus({ preventScroll: true }); });

    /* One-time hint: the handle sweeps once when the slider first appears (about 1.4 s) */
    if (hasIO && !reduce) {
      var hinted = false;
      var hio = new IntersectionObserver(function (entries) {
        if (hinted || !entries[0].isIntersecting) return;
        hinted = true; hio.disconnect();
        var t0 = null, dur = 1400;
        var step = function (t) {
          if (dragging) return;
          if (t0 === null) t0 = t;
          var p = Math.min(1, (t - t0) / dur);
          set(50 + Math.sin(p * Math.PI * 2) * 16 * (1 - p));
          if (p < 1) requestAnimationFrame(step); else set(50);
        };
        setTimeout(function () { requestAnimationFrame(step); }, 500);
      }, { threshold: 0.6 });
      hio.observe(frame);
    }
  }

  /* Quote form: preview only, nothing is sent */
  var btn = document.querySelector('[data-qsubmit]');
  var status = document.querySelector('[data-qstatus]');
  var form = document.querySelector('[data-qform]');
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); });
  if (btn && status) {
    btn.addEventListener('click', function () {
      status.textContent = '';
      setTimeout(function () { status.textContent = "Demo only. This form doesn't send anything yet."; }, 30);
    });
  }

  /* Mobile dock: hide while the hero buttons or the form are on screen */
  var dock = document.querySelector('[data-dock]');
  var heroCtas = document.querySelector('[data-hero-ctas]');
  if (dock && hasIO) {
    var visible = new Set();
    var dio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target);
      });
      dock.classList.toggle('is-hidden', visible.size > 0);
    });
    if (heroCtas) dio.observe(heroCtas);
    if (form) dio.observe(form);
  }
})();
