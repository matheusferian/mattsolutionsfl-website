/* Pit Stop Automotive — private preview by Matt Solutions. Vanilla JS, no dependencies. */
(function () {
  'use strict';
  var root = document.documentElement;
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var hasIO = 'IntersectionObserver' in window;
  var KEY = 'pitstop-lang';

  /* ---------- EN | PT ----------
     English lives in the HTML. Portuguese lives next to it in data-pt (text/HTML)
     and data-pt-alt / data-pt-aria-label / data-pt-placeholder (attributes). */
  var ATTRS = ['alt', 'aria-label', 'placeholder'];
  var textEls = document.querySelectorAll('[data-pt]');
  var attrEls = document.querySelectorAll('[data-pt-alt],[data-pt-aria-label],[data-pt-placeholder]');
  var lang = 'en';

  function applyLang(next, persist) {
    lang = next === 'pt' ? 'pt' : 'en';
    var pt = lang === 'pt';
    textEls.forEach(function (el) {
      if (el.__en === undefined) el.__en = el.innerHTML;
      el.innerHTML = pt ? el.getAttribute('data-pt') : el.__en;
    });
    attrEls.forEach(function (el) {
      ATTRS.forEach(function (a) {
        var v = el.getAttribute('data-pt-' + a);
        if (v === null) return;
        var k = '__en_' + a;
        if (el[k] === undefined) el[k] = el.getAttribute(a);
        el.setAttribute(a, pt ? v : el[k]);
      });
    });
    root.lang = pt ? 'pt-BR' : 'en';
    root.setAttribute('data-lang', lang);
    document.querySelectorAll('[data-set-lang]').forEach(function (b) {
      b.setAttribute('aria-pressed', String(b.getAttribute('data-set-lang') === lang));
    });
    var st = document.querySelector('[data-qstatus]');
    if (st && st.textContent) st.textContent = st.getAttribute('data-msg-' + lang);
    if (persist) {
      try { localStorage.setItem(KEY, lang); } catch (e) {}
      try {
        var u = new URL(location.href);
        if (pt) u.searchParams.set('lang', 'pt'); else u.searchParams.delete('lang');
        history.replaceState(null, '', u.toString());
      } catch (e) {}
    }
    root.classList.remove('i18n-wait');
  }
  var start = root.getAttribute('data-lang') === 'pt' ? 'pt' : 'en';
  if (start === 'pt') applyLang('pt', false); else root.classList.remove('i18n-wait');
  document.querySelectorAll('[data-set-lang]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = b.getAttribute('data-set-lang');
      if (next !== lang) applyLang(next, true);
    });
  });

  /* ---------- Header state ---------- */
  var head = document.querySelector('[data-head]');
  function onScroll() { if (head) head.classList.toggle('is-scrolled', window.scrollY > 24); }
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  /* ---------- Scroll reveals ---------- */
  var revealEls = document.querySelectorAll('[data-reveal]');
  if (hasIO && !reduce) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add('is-in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -6% 0px', threshold: 0.06 });
    revealEls.forEach(function (el) { io.observe(el); });
  } else {
    revealEls.forEach(function (el) { el.classList.add('is-in'); });
  }

  /* ---------- Before / after slider ---------- */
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

    /* One-time hint: the handle eases across once when the slider first shows (about 1.6 s) */
    if (hasIO && !reduce) {
      var hinted = false;
      var hio = new IntersectionObserver(function (entries) {
        if (hinted || !entries[0].isIntersecting) return;
        hinted = true; hio.disconnect();
        var t0 = null, dur = 1600;
        var step = function (t) {
          if (dragging) return;
          if (t0 === null) t0 = t;
          var p = Math.min(1, (t - t0) / dur);
          set(50 + Math.sin(p * Math.PI * 2) * 18 * (1 - p * p));
          if (p < 1) requestAnimationFrame(step); else set(50);
        };
        setTimeout(function () { requestAnimationFrame(step); }, 700);
      }, { threshold: 0.6 });
      hio.observe(frame);
    }
  }

  /* ---------- Quote form: preview only, nothing is sent ---------- */
  var btn = document.querySelector('[data-qsubmit]');
  var status = document.querySelector('[data-qstatus]');
  var form = document.querySelector('[data-qform]');
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); });
  if (btn && status) {
    btn.addEventListener('click', function () {
      status.textContent = '';
      setTimeout(function () { status.textContent = status.getAttribute('data-msg-' + lang); }, 30);
    });
  }

  /* ---------- Mobile dock: hidden while the hero buttons or the form are on screen ---------- */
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
