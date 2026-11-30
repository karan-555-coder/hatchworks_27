/*
 * "Kinetic" motion layer (GSAP + ScrollTrigger + Lenis). Loaded just before scripts/aurora.js.
 *
 * Presentation only: it never adds, removes or reorders content.
 *   - loader on the first page of a session, curtain transition between pages
 *   - smooth scrolling on desktop (Lenis), synced with ScrollTrigger
 *   - entrances for the blocks aurora.js tags: masked word-by-word headings,
 *     clip-path image reveals, 3D card rises (window.__hwMotion.reveal)
 *   - full-width bands "dock" into place as they scroll in (window.__hwMotion.band)
 *   - image parallax, count-up figures, marquees that lean with scroll speed
 *   - magnetic buttons, 3D card tilt and a cursor follower (fine pointers only)
 * If GSAP is missing or the visitor prefers reduced motion, it does nothing and
 * aurora.js falls back to its own CSS entrances.
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, body = doc.body;
  var gsap = window.gsap, ST = window.ScrollTrigger;
  var loader = doc.querySelector('.hwm-loader');
  var reduce = document.documentElement.getAttribute('data-motion') === 'force' ? false : window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!gsap || !body || reduce || !('IntersectionObserver' in window)) {
    root.classList.remove('hwm-loading', 'hwm-first');
    return;
  }
  if (ST) gsap.registerPlugin(ST);
  gsap.config({ nullTargetWarn: false });

  var fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
  var desktop = fine && window.innerWidth >= 1024;

  // Some pages scroll inside <body> instead of the window: scroll-linked effects stay off there.
  var innerScroller = (function () {
    var ho = getComputedStyle(root).overflowY, bo = getComputedStyle(body).overflowY;
    return (ho === 'hidden' || ho === 'clip') && (bo === 'auto' || bo === 'scroll');
  })();
  var scrollFx = !!ST && !innerScroller;

  // ---- smooth scroll ------------------------------------------------------------
  var lenis = null;
  if (desktop && scrollFx && window.Lenis) {
    try {
      lenis = new window.Lenis({ lerp: 0.11, anchors: true, allowNestedScroll: true, autoToggle: true, stopInertiaOnNavigate: true });
      lenis.on('scroll', ST.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
    } catch (e) { lenis = null; }
  }

  // ---- loader / page-transition curtain --------------------------------------------
  var panels = loader ? loader.querySelectorAll('.hwm-panels i') : [];
  var leaving = false;

  function introHero() {
    var h1 = doc.querySelector('h1');
    if (!h1 || h1.closest('#hwh') || h1.querySelector('[style*="animation"]')) return;
    var r = h1.getBoundingClientRect();
    if (r.height < 10 || r.top > window.innerHeight * 0.9 || r.bottom < 0) return;
    var set = [h1], sib = h1.nextElementSibling;
    while (sib && set.length < 4) { set.push(sib); sib = sib.nextElementSibling; }
    set = set.filter(function (el) {
      var cs = getComputedStyle(el);
      return cs.animationName === 'none' && cs.display !== 'none' && parseFloat(cs.opacity) > 0.98;
    });
    gsap.from(set, { y: 46, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.09, delay: 0.3, clearProps: 'transform,opacity' });
  }

  function liftCurtain() {
    root.classList.remove('hwm-loading');           // page animations start now
    introHero();
    if (!loader) return;
    gsap.to(panels, {
      scaleY: 0, transformOrigin: '50% 0%', duration: 0.85, ease: 'expo.inOut', stagger: 0.06,
      onComplete: function () { loader.classList.remove('hwm-active'); root.classList.remove('hwm-first'); },
    });
  }

  function startLoader() {
    try { sessionStorage.setItem('hwm-seen', '1'); } catch (e) {}
    if (!loader || !root.classList.contains('hwm-loading')) { liftCurtain(); return; }
    loader.classList.add('hwm-active');
    gsap.set(panels, { scaleY: 1 });
    if (!root.classList.contains('hwm-first')) { liftCurtain(); return; }

    var count = loader.querySelector('.hwm-count'), bar = loader.querySelector('.hwm-bar i'), core = loader.querySelector('.hwm-core');
    var state = { v: 0 };
    gsap.timeline({ onComplete: liftCurtain })
      .from(core, { y: 24, opacity: 0, duration: 0.5, ease: 'expo.out' })
      .to(state, {
        v: 100, duration: 1.25, ease: 'power2.inOut',
        onUpdate: function () {
          if (count) count.textContent = Math.round(state.v);
          if (bar) bar.style.transform = 'scaleX(' + (state.v / 100).toFixed(3) + ')';
        },
      }, 0.1)
      .to(core, { y: -30, opacity: 0, duration: 0.4, ease: 'power3.in' });
  }

  function leave(href) {
    if (leaving) return;
    leaving = true;
    var go = function () { window.location.href = href; };
    if (!loader) { go(); return; }
    loader.classList.add('hwm-active');
    gsap.fromTo(panels, { scaleY: 0, transformOrigin: '50% 100%' },
      { scaleY: 1, duration: 0.5, ease: 'expo.inOut', stagger: 0.04, onComplete: go });
    setTimeout(go, 1100);
  }

  doc.addEventListener('click', function (ev) {
    if (ev.defaultPrevented || ev.button || ev.metaKey || ev.ctrlKey || ev.shiftKey || ev.altKey) return;
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a || (a.target && a.target !== '_self') || a.hasAttribute('download')) return;
    var url;
    try { url = new URL(a.getAttribute('href'), window.location.href); } catch (e) { return; }
    if (url.origin !== window.location.origin || !/^https?:$/.test(url.protocol)) return;
    if (url.pathname === window.location.pathname && url.search === window.location.search) return;   // in-page anchor
    if (/\.(pdf|zip|png|jpe?g|gif|webp|svg|mp4|webm|docx?|xlsx?|pptx?|csv)$/i.test(url.pathname)) return;
    ev.preventDefault();
    leave(url.href);
  });
  // back/forward cache: never come back to a closed curtain
  window.addEventListener('pageshow', function (ev) {
    if (!ev.persisted) return;
    leaving = false;
    gsap.set(panels, { scaleY: 0 });
    if (loader) loader.classList.remove('hwm-active');
    root.classList.remove('hwm-loading', 'hwm-first');
  });

  // ---- entrances ---------------------------------------------------------------------
  var INLINE_OK = { SPAN: 1, EM: 1, STRONG: 1, B: 1, I: 1, A: 1, BR: 1, MARK: 1, U: 1, SUP: 1, SUB: 1 };

  // Wrap each word in a mask so it can rise into place. Only for plain headings:
  // gradient-clipped or structurally unusual headings are animated as one block.
  function splitWords(el) {
    var cs = getComputedStyle(el);
    if (cs.backgroundImage !== 'none' || /rgba?\(0, 0, 0, 0\)|transparent/.test(cs.webkitTextFillColor || '')) return null;
    if ((el.textContent || '').length > 220) return null;
    var kids = el.querySelectorAll('*');
    for (var i = 0; i < kids.length; i++) {
      if (!INLINE_OK[kids[i].tagName]) return null;
      var kc = getComputedStyle(kids[i]);
      if (kids[i].tagName !== 'BR' && (kc.display !== 'inline' || kc.backgroundImage !== 'none')) return null;
    }
    var walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodes = [], n;
    while ((n = walker.nextNode())) nodes.push(n);
    var inners = [];
    nodes.forEach(function (node) {
      var parts = node.nodeValue.split(/([ \t\r\n]+)/);
      if (parts.length === 1 && !parts[0].trim()) return;
      var frag = doc.createDocumentFragment();
      parts.forEach(function (part) {
        if (!part) return;
        if (/^[ \t\r\n]+$/.test(part)) { frag.appendChild(doc.createTextNode(' ')); return; }
        var w = doc.createElement('span'), wi = doc.createElement('span');
        w.className = 'hwm-w'; wi.className = 'hwm-wi';
        wi.textContent = part;
        w.appendChild(wi); frag.appendChild(w);
        inners.push(wi);
      });
      node.parentNode.replaceChild(frag, node);
    });
    return inners.length ? inners : null;
  }

  var plays = new WeakMap();      // element -> function(delay) that plays its entrance
  var queue = [], flushing = false;

  function flush() {
    flushing = false;
    var items = queue.map(function (el) { return { el: el, r: el.getBoundingClientRect() }; });
    queue = [];
    items.sort(function (a, b) { return (a.r.top - b.r.top) || (a.r.left - b.r.left); });
    items.forEach(function (it, i) {
      var play = plays.get(it.el);
      if (play) { plays.delete(it.el); play(Math.min(i, 7) * 0.08); }
    });
  }
  var io = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      io.unobserve(en.target);
      queue.push(en.target);
    });
    if (queue.length && !flushing) { flushing = true; requestAnimationFrame(flush); }
  }, { threshold: 0, rootMargin: '0px 0px -7% 0px' });

  // Called by aurora.js for each block that is still below the fold. Returns true when handled.
  function reveal(el, fx) {
    if (plays.has(el)) return true;
    if (fx === 'nb-fx-slide') {
      var words = splitWords(el);
      if (words) {
        gsap.set(words, { yPercent: 118, rotate: 4 });
        plays.set(el, function (d) {
          gsap.to(words, {
            yPercent: 0, rotate: 0, duration: 1, ease: 'expo.out', stagger: 0.04, delay: d,
            onComplete: function () { el.classList.add('hwm-split-done'); gsap.set(words, { clearProps: 'transform' }); },
          });
        });
      } else {
        gsap.set(el, { opacity: 0, y: 34 });
        plays.set(el, function (d) {
          gsap.to(el, { opacity: 1, y: 0, duration: 1, ease: 'expo.out', delay: d, clearProps: 'transform,opacity' });
        });
      }
    } else if (fx === 'nb-fx-stamp') {
      gsap.set(el, { clipPath: 'inset(0% 0% 100% 0%)', scale: 1.1 });
      plays.set(el, function (d) {
        gsap.to(el, { clipPath: 'inset(0% 0% 0% 0%)', scale: 1, duration: 1.3, ease: 'expo.out', delay: d, clearProps: 'clipPath,scale' });
      });
      if (desktop && scrollFx) {
        gsap.fromTo(el, { y: 24 }, { y: -24, ease: 'none', scrollTrigger: { trigger: el, start: 'top bottom', end: 'bottom top', scrub: 0.6 } });
      }
    } else {
      gsap.set(el, { opacity: 0, y: 64, rotationX: -12, scale: 0.96, transformPerspective: 1000, transformOrigin: '50% 100%' });
      plays.set(el, function (d) {
        gsap.to(el, { opacity: 1, y: 0, rotationX: 0, scale: 1, duration: 1.05, ease: 'expo.out', delay: d, clearProps: 'transform,transformOrigin,opacity' });
      });
    }
    io.observe(el);
    return true;
  }

  // ---- bands dock into place ------------------------------------------------------------
  var bandQueue = [], bandTimer = 0;
  function band(el) {
    if (!scrollFx) return;
    bandQueue.push(el);
    clearTimeout(bandTimer);
    bandTimer = setTimeout(function () {
      var list = bandQueue; bandQueue = [];
      var vh = window.innerHeight, sy = window.scrollY;
      list.forEach(function (b) {
        if (!b.isConnected || b.__hwmBand) return;
        if (b.tagName === 'FOOTER' || b.tagName === 'MAIN' || b.tagName === 'HEADER') return;
        if (b.closest('footer,[class*="hwf-"]') || b.querySelector('.nb-band')) return;
        // nested inside another band: skip, unless that band is just a page-wide wrapper
        var outer = b.parentElement && b.parentElement.closest('.nb-band');
        if (outer && outer.getBoundingClientRect().height < vh * 3) return;
        var r = b.getBoundingClientRect();
        if (r.top + sy < vh * 1.05 || r.top < vh || r.height < 260) return;       // hero / already on screen
        if (getComputedStyle(b).clipPath !== 'none') return;
        b.__hwmBand = true;
        gsap.fromTo(b, { clipPath: 'inset(0% 5% 0% 5% round 44px)' }, {
          clipPath: 'inset(0% 0% 0% 0% round 0px)', ease: 'none',
          scrollTrigger: { trigger: b, start: 'top bottom', end: 'top 42%', scrub: true },
          onUpdate: function () { if (this.progress() >= 1) b.style.clipPath = ''; },
        });
      });
    }, 120);
  }

  window.__hwMotion = { reveal: reveal, band: band };

  // ---- count-up figures ------------------------------------------------------------------
  var NUM = /^([^\d\s]{0,2})(\d[\d,]*(?:\.\d+)?)([a-zA-Z%+×]{0,3}\+?)$/;
  function setupCounters() {
    var els = doc.querySelectorAll('[class*="stat"],[class*="num"],[class*="count"],[class*="metric"],[class*="figure"]');
    var vh = window.innerHeight;
    var cio = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        cio.unobserve(en.target);
        var el = en.target, c = el.__hwmCount, s = { v: 0 };
        gsap.to(s, {
          v: c.value, duration: 1.7, ease: 'power3.out',
          onUpdate: function () {
            var t = s.v.toFixed(c.dec);
            if (c.commas) t = t.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
            el.textContent = c.pre + t + c.post;
          },
          onComplete: function () { el.textContent = c.text; },
        });
      });
    }, { threshold: 0.4 });
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (el.children.length || el.__hwmCount || el.closest('.hwm-loader,.elementor-counter,#hwnav,[class*="swiper"],[class*="slick"]')) continue;
      var text = (el.textContent || '').trim(), m = NUM.exec(text);
      if (!m || text !== el.textContent) continue;
      var value = parseFloat(m[2].replace(/,/g, ''));
      if (!(value > 1) || /^0\d/.test(m[2]) || /^(19|20)\d\d$/.test(m[2])) continue;   // leave step numbers and years alone
      if (!m[1] && !m[3] && value < 100) continue;                                   // bare small numbers are usually step labels
      var r = el.getBoundingClientRect();
      if (r.height < 22 || r.top < vh) continue;
      el.__hwmCount = { text: text, value: value, pre: m[1], post: m[3], dec: (m[2].split('.')[1] || '').length, commas: m[2].indexOf(',') > -1 };
      cio.observe(el);
    }
  }

  // ---- marquees lean with scroll speed ---------------------------------------------------
  function setupSkew() {
    if (!lenis) return;
    var targets = [];
    doc.querySelectorAll('[class*="marquee"]').forEach(function (el) {
      if (el.parentElement.closest('[class*="marquee"]')) return;
      var cs = getComputedStyle(el);
      if (cs.animationName !== 'none' || cs.transform !== 'none') return;
      el.classList.add('hwm-skew');
      targets.push(el);
    });
    if (!targets.length) return;
    var last = 0;
    lenis.on('scroll', function (e) {
      var v = Math.max(-7, Math.min(7, (e.velocity || 0) * 0.16));
      v = Math.round(v * 10) / 10;
      if (v === last) return;
      last = v;
      for (var i = 0; i < targets.length; i++) targets[i].style.setProperty('--hwm-v', v);
    });
  }

  // ---- pointer: magnetic buttons, card tilt, cursor follower ------------------------------
  if (fine) {
    var BTN = '.nb-btn, .elementor-button, #hwnav .hw-btn, .hs-button';
    var bound = new WeakSet();

    var bindMagnet = function (el) {
      var xTo, yTo;
      var enter = function () {
        xTo = gsap.quickTo(el, 'x', { duration: 0.45, ease: 'power3.out' });
        yTo = gsap.quickTo(el, 'y', { duration: 0.45, ease: 'power3.out' });
      };
      el.addEventListener('pointerenter', enter);
      el.addEventListener('pointermove', function (ev) {
        if (!xTo) return;
        var r = el.getBoundingClientRect();
        xTo((ev.clientX - (r.left + r.width / 2)) * 0.3);
        yTo((ev.clientY - (r.top + r.height / 2)) * 0.4);
      });
      el.addEventListener('pointerleave', function () {
        xTo = yTo = null;
        gsap.to(el, { x: 0, y: 0, duration: 0.9, ease: 'elastic.out(1, 0.4)', overwrite: true, clearProps: 'transform' });
      });
      enter();
    };

    var bindTilt = function (el) {
      var rx, ry;
      var enter = function () {
        if (gsap.isTweening(el)) return;                       // still playing its entrance
        gsap.set(el, { transformPerspective: 900 });
        rx = gsap.quickTo(el, 'rotationX', { duration: 0.5, ease: 'power3.out' });
        ry = gsap.quickTo(el, 'rotationY', { duration: 0.5, ease: 'power3.out' });
      };
      el.addEventListener('pointerenter', enter);
      el.addEventListener('pointermove', function (ev) {
        if (!rx) return;
        var r = el.getBoundingClientRect();
        ry(((ev.clientX - r.left) / r.width - 0.5) * 8);
        rx(-((ev.clientY - r.top) / r.height - 0.5) * 8);
      });
      el.addEventListener('pointerleave', function () {
        if (!rx) return;
        rx = ry = null;
        gsap.to(el, { rotationX: 0, rotationY: 0, duration: 0.8, ease: 'power3.out', overwrite: true, clearProps: 'transform' });
      });
      enter();
    };

    var ring = doc.createElement('div'), dot = doc.createElement('div');
    ring.className = 'hwm-cursor'; dot.className = 'hwm-dot';
    ring.setAttribute('aria-hidden', 'true'); dot.setAttribute('aria-hidden', 'true');
    ring.innerHTML = '<span>Open</span>';
    body.appendChild(ring); body.appendChild(dot);
    var rxTo = gsap.quickTo(ring, 'x', { duration: 0.4, ease: 'power3.out' }), ryTo = gsap.quickTo(ring, 'y', { duration: 0.4, ease: 'power3.out' });
    var dxTo = gsap.quickTo(dot, 'x', { duration: 0.08 }), dyTo = gsap.quickTo(dot, 'y', { duration: 0.08 });
    var shown = false;

    doc.addEventListener('pointermove', function (ev) {
      if (ev.pointerType && ev.pointerType !== 'mouse') return;
      if (!shown) { shown = true; gsap.set([ring, dot], { x: ev.clientX, y: ev.clientY }); ring.classList.add('hwm-on'); dot.classList.add('hwm-on'); }
      rxTo(ev.clientX); ryTo(ev.clientY); dxTo(ev.clientX); dyTo(ev.clientY);
    }, { passive: true });
    root.addEventListener('pointerleave', function () { shown = false; ring.classList.remove('hwm-on'); dot.classList.remove('hwm-on'); });
    doc.addEventListener('pointerdown', function () { ring.classList.add('hwm-down'); }, { passive: true });
    doc.addEventListener('pointerup', function () { ring.classList.remove('hwm-down'); }, { passive: true });

    doc.addEventListener('pointerover', function (ev) {
      var t = ev.target;
      if (!t || !t.closest) return;

      var btn = t.closest(BTN);
      if (btn && !bound.has(btn) && !btn.classList.contains('hwh-magnet')) { bound.add(btn); bindMagnet(btn); }
      var card = t.closest('.nb-card.nb-hot');
      if (card && !bound.has(card)) {
        bound.add(card);
        var cr = card.getBoundingClientRect();
        if (cr.width <= 760 && cr.height <= 640 && !card.querySelector('.nb-card.nb-hot')) bindTilt(card);
      }

      var view = !btn && (t.closest('a.nb-card, a .nb-img') || (card && card.closest('a[href]')));
      var link = !view && t.closest('a[href], button, [role="button"], input[type="submit"], summary, label[for]');
      ring.classList.toggle('hwm-view', !!view);
      ring.classList.toggle('hwm-link', !!link);
      dot.classList.toggle('hwm-hide', !!view);
    }, { passive: true });
  }

  // ---- lifecycle --------------------------------------------------------------------------
  startLoader();

  function settle() {
    setupCounters();
    setupSkew();
    if (ST) ST.refresh();
  }
  if (doc.readyState === 'complete') setTimeout(settle, 0);
  else window.addEventListener('load', settle);

  if (ST && 'ResizeObserver' in window) {
    var lastH = root.scrollHeight, rt = 0;
    new ResizeObserver(function () {
      var h = root.scrollHeight;
      if (Math.abs(h - lastH) < 40) return;
      lastH = h;
      clearTimeout(rt);
      rt = setTimeout(function () { ST.refresh(); }, 300);
    }).observe(body);
  }
})();
