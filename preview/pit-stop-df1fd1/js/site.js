/* Pit Stop Automotive, private preview by Matt Solutions (v8). Vanilla JS, no dependencies. */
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
  if (root.getAttribute('data-lang') === 'pt') applyLang('pt', false); else root.classList.remove('i18n-wait');
  document.querySelectorAll('[data-set-lang]').forEach(function (b) {
    b.addEventListener('click', function () {
      var next = b.getAttribute('data-set-lang');
      if (next !== lang) applyLang(next, true);
    });
  });

  /* ---------- Header state ---------- */
  var head = document.querySelector('[data-head]');
  var onHeadScroll = function () { if (head) head.classList.toggle('is-scrolled', window.scrollY > 24); };
  window.addEventListener('scroll', onHeadScroll, { passive: true });
  onHeadScroll();

  /* ---------- Hero: lights on, once ----------
     The photo sits under two black layers (.hero-dark). With 3D, js/hero3d.js reports how many
     tubes are lit and the layers follow it frame by frame. Without 3D (phones, no WebGL, 3D too slow)
     a CSS version runs instead. Tap, scroll, wheel or a key skips to the lit studio. */
  var hero = document.querySelector('[data-hero]');
  var hdA = document.querySelector('[data-hd="a"]');
  var hdB = document.querySelector('[data-hd="b"]');
  var glHost = document.querySelector('[data-hero-gl]');
  var ctl = null, failed = false, introDone = false;
  var SKIP_EVENTS = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

  var endIntro = function () {
    if (introDone) return;
    introDone = true;
    root.classList.remove('intro');
    SKIP_EVENTS.forEach(function (t) { window.removeEventListener(t, skip, true); });
    window.removeEventListener('scroll', skipOnScroll);
  };
  var skip = function () {
    if (introDone) return;
    if (ctl && ctl.skip) ctl.skip();
    root.classList.add('lit-skip');
    endIntro();
  };
  var skipOnScroll = function () { if (window.scrollY > 8) skip(); };
  var setLit = function (a, b) {
    if (hdA) hdA.style.opacity = (1 - a).toFixed(3);
    if (hdB) hdB.style.opacity = (1 - b).toFixed(3);
  };

  if (root.classList.contains('motion') && hero) {
    root.classList.add('intro');
    SKIP_EVENTS.forEach(function (t) { window.addEventListener(t, skip, { capture: true, passive: true }); });
    window.addEventListener('scroll', skipOnScroll, { passive: true });
    /* CSS path: let the keyframes run, then end */
    if (!root.classList.contains('cine-hero')) setTimeout(endIntro, 2700);
  }

  /* 3D: tablets and desktop, motion allowed, WebGL present (decided in <head>). */
  var heroState = { e: 0 };
  var fail = function () {
    if (failed) return;
    failed = true;
    clearTimeout(readyTimer);
    if (ctl) { try { ctl.destroy(); } catch (e) {} ctl = null; }
    root.classList.remove('cine-hero', 'cine-ready', 'lit-wait');
    if (hdA) hdA.style.removeProperty('opacity');
    if (hdB) hdB.style.removeProperty('opacity');
    if (glHost) glHost.textContent = '';
    /* the CSS lights-on takes over; same layout, so nothing jumps */
    if (!introDone) setTimeout(endIntro, 2700);
  };
  var readyTimer = 0;
  if (root.classList.contains('cine-hero') && glHost && hero) {
    var mqW = window.matchMedia('(min-width: 768px)');
    var mqR = window.matchMedia('(prefers-reduced-motion: reduce)');
    var measureHero = function () {
      var r = hero.getBoundingClientRect();
      var h = r.height || 1;
      heroState.e = Math.max(0, Math.min(1, -r.top / h));
    };
    var ticking = false;
    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(function () { ticking = false; measureHero(); });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    measureHero();

    var start3D = function (skipIntro) {
      if (ctl || failed || !window.PitStopHero3D) return;
      try {
        ctl = window.PitStopHero3D.start({
          container: glHost,
          progress: function () { return heroState; },
          maxDpr: 1.5,
          skipIntro: !!skipIntro || introDone,
          onLit: function (a, b) { setLit(a, b); },
          onIntroEnd: function () { setLit(1, 1); endIntro(); },
          onReady: function () { clearTimeout(readyTimer); root.classList.add('cine-ready'); },
          onFail: function () { ctl = null; fail(); }
        });
      } catch (e) { fail(); }
    };
    var load3D = function () {
      if (window.PitStopHero3D) { start3D(); return; }
      var sc = document.createElement('script');
      sc.src = 'js/hero3d.js?v=8';
      sc.async = true;
      sc.onload = function () { start3D(); };
      sc.onerror = fail;
      document.head.appendChild(sc);
    };
    /* 3 s to show the first frame, or the CSS version runs instead */
    var check = function () {
      if (document.hidden) { readyTimer = setTimeout(check, 1000); return; }
      if (!root.classList.contains('cine-ready')) fail();
    };
    readyTimer = setTimeout(check, 3000);
    requestAnimationFrame(function () { setTimeout(load3D, 30); });
    window.addEventListener('pagehide', function () {
      if (ctl) { ctl.destroy(); ctl = null; }
      root.classList.remove('cine-ready');
    });
    window.addEventListener('pageshow', function (e) { if (e.persisted && !failed) start3D(true); });
    /* rotating past 768 px or turning on reduced motion drops the 3D */
    var drop = function () { if (!mqW.matches || mqR.matches) fail(); };
    if (mqW.addEventListener) { mqW.addEventListener('change', drop); mqR.addEventListener('change', drop); }
  }

  /* ---------- Before / after slider ----------
     Mouse: press anywhere to jump, drag to move. Touch: only a sideways drag moves the bar,
     so a vertical scroll that starts on the photo just scrolls the page. A clean tap jumps. */
  var frame = document.querySelector('[data-ba-frame]');
  var range = document.querySelector('[data-ba-range]');
  if (frame && range) {
    var set = function (v) {
      v = Math.max(0, Math.min(100, v));
      frame.style.setProperty('--pos', v + '%');
      range.value = Math.round(v);
    };
    var fromX = function (x) { var r = frame.getBoundingClientRect(); set(((x - r.left) / r.width) * 100); };
    var g = null; /* gesture: { id, x, y, mode: 'pending' | 'drag' | 'scroll', touch } */
    var userMoved = false;
    frame.addEventListener('pointerdown', function (e) {
      if (e.button > 0) return;
      userMoved = true;
      var touch = e.pointerType !== 'mouse';
      g = { id: e.pointerId, x: e.clientX, y: e.clientY, mode: touch ? 'pending' : 'drag', touch: touch };
      if (!touch) {
        fromX(e.clientX);
        if (frame.setPointerCapture) frame.setPointerCapture(e.pointerId);
      }
    });
    frame.addEventListener('pointermove', function (e) {
      if (!g || e.pointerId !== g.id) return;
      if (g.mode === 'pending') {
        var dx = Math.abs(e.clientX - g.x), dy = Math.abs(e.clientY - g.y);
        if (dx < 8 && dy < 8) return;
        if (dx > dy) {
          g.mode = 'drag';
          if (frame.setPointerCapture) try { frame.setPointerCapture(e.pointerId); } catch (err) {}
        } else { g.mode = 'scroll'; return; }
      }
      if (g.mode === 'drag') fromX(e.clientX);
    });
    frame.addEventListener('pointerup', function (e) {
      if (g && g.touch && g.mode === 'pending') fromX(e.clientX); /* a tap */
      g = null;
    });
    frame.addEventListener('pointercancel', function () { g = null; }); /* the browser took it as a scroll */
    range.addEventListener('input', function () { userMoved = true; set(+range.value); });
    frame.addEventListener('click', function () { range.focus({ preventScroll: true }); });

    /* One-time hint: the bar eases across once when the slider first shows (1.4 s) */
    if (hasIO && !reduce) {
      var hio = new IntersectionObserver(function (entries) {
        if (!entries[0].isIntersecting) return;
        hio.disconnect();
        setTimeout(function () {
          var t0 = null, dur = 1400;
          var step = function (t) {
            if (userMoved) return;
            if (t0 === null) t0 = t;
            var p = Math.min(1, (t - t0) / dur);
            set(50 + Math.sin(p * Math.PI * 2) * 16 * (1 - p * p));
            if (p < 1) requestAnimationFrame(step); else set(50);
          };
          requestAnimationFrame(step);
        }, 500);
      }, { threshold: 0.6 });
      hio.observe(frame);
    }
  }

  /* ---------- Cinematic breaks: settle once when they scroll in ---------- */
  if (hasIO && !reduce) {
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        e.target.classList.add('is-in');
        cio.unobserve(e.target);
      });
    }, { threshold: 0.18 });
    document.querySelectorAll('[data-cine]').forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) return; /* already on screen: no hide-then-show */
      el.classList.add('is-armed');
      cio.observe(el);
    });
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

  /* ---------- Phone DM bar: hidden while another DM button, the form or the footer is on screen ---------- */
  var dock = document.querySelector('[data-dock]');
  if (dock && hasIO) {
    var visible = new Set();
    var dio = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) { if (e.isIntersecting) visible.add(e.target); else visible.delete(e.target); });
      dock.classList.toggle('is-hidden', visible.size > 0);
    });
    ['[data-hero-ctas]', '[data-closer-cta]', '[data-qform]', '[data-foot]'].forEach(function (s) {
      var el = document.querySelector(s);
      if (el) dio.observe(el);
    });
  }
})();
