/*
 * "Studio" effects (no dependencies). Loaded after scripts/aurora.js.
 * Presentation only, on injected aria-hidden layers that ignore the pointer:
 *   - a film-grain overlay and a thin ring where you click
 *   - line icons that draw themselves on scroll and again on hover
 *   - a shimmer on images that are still loading
 *   - a dot grid in the hero that ripples and reacts to the pointer
 * Nothing here adds, removes or rewrites page content.
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, body = doc.body;
  if (!body || !('IntersectionObserver' in window)) return;
  var reduce = root.getAttribute('data-motion') === 'force' ? false : window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  var fine = window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches;
  var SKIP = '.hwm-loader, .nb-deco-layer, .nb-shape, .hwm-cursor, #hwnav .hw-theme, [class*="swiper"], [class*="slick"]';

  // ---- grain + click ring ---------------------------------------------------------------
  var grain = doc.createElement('div');
  grain.className = 'st-grain'; grain.setAttribute('aria-hidden', 'true');
  body.appendChild(grain);

  if (fine) {
    doc.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType && ev.pointerType !== 'mouse') return;
      var ring = doc.createElement('div');
      ring.className = 'st-ring'; ring.setAttribute('aria-hidden', 'true');
      ring.style.left = ev.clientX + 'px'; ring.style.top = ev.clientY + 'px';
      body.appendChild(ring);
      setTimeout(function () { if (ring.parentNode) ring.parentNode.removeChild(ring); }, 650);
    }, { passive: true });
  }

  // ---- self-drawing strokes ----------------------------------------------------------------
  function strokes(svg) {
    if (svg.__stS) return svg.__stS;
    var out = [], els = svg.querySelectorAll('path,line,polyline,polygon,circle,rect,ellipse');
    svg.__stS = out;
    if (!els.length || els.length > 40 || svg.querySelector('animate,animateTransform,animateMotion')) return out;
    for (var i = 0; i < els.length; i++) {
      var el = els[i];
      if (!el.getTotalLength) continue;
      var cs = getComputedStyle(el);
      if (cs.stroke === 'none' || !(parseFloat(cs.strokeWidth) > 0) || cs.strokeDasharray !== 'none' || cs.animationName !== 'none') continue;
      var len = 0;
      try { len = el.getTotalLength(); } catch (e) { continue; }
      if (len > 4 && len < 6000) out.push([el, Math.ceil(len) + 1]);
    }
    return out;
  }
  function draw(svg) {
    var list = strokes(svg);
    if (!list.length || svg.__stBusy) return;
    svg.__stBusy = true;
    list.forEach(function (it) {
      var s = it[0].style;
      s.transition = 'none'; s.strokeDasharray = it[1]; s.strokeDashoffset = it[1];
    });
    svg.getBoundingClientRect();                    // commit the hidden state before animating
    list.forEach(function (it, i) {
      var s = it[0].style;
      s.transition = 'stroke-dashoffset 1s cubic-bezier(.7,0,.2,1) ' + Math.min(i, 8) * 70 + 'ms';
      s.strokeDashoffset = '0';
    });
    setTimeout(function () {
      list.forEach(function (it) { var s = it[0].style; s.transition = ''; s.strokeDasharray = ''; s.strokeDashoffset = ''; });
      svg.__stBusy = false;
    }, 1800);
  }
  var sio = new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      sio.unobserve(en.target);
      draw(en.target);
    });
  }, { threshold: 0.35 });
  function scan() {
    var svgs = doc.querySelectorAll('svg');
    for (var i = 0; i < svgs.length; i++) {
      var svg = svgs[i];
      if (svg.__stSeen || svg.closest(SKIP)) continue;
      svg.__stSeen = true;
      var r = svg.getBoundingClientRect();
      if (r.width < 14 || r.width > 420 || r.height > 420) continue;
      sio.observe(svg);
    }
  }
  var lastHot = null;
  doc.addEventListener('pointerover', function (ev) {
    var t = ev.target && ev.target.closest ? ev.target.closest('.nb-card, a, button') : null;
    if (t === lastHot) return;
    lastHot = t;
    if (!t) return;
    var svgs = t.querySelectorAll('svg');
    for (var i = 0; i < svgs.length && i < 3; i++) if (!svgs[i].closest(SKIP)) draw(svgs[i]);
  }, { passive: true });

  // ---- shimmer on images that are still loading ----------------------------------------------
  function skeletons() {
    var imgs = doc.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      if (img.__stSk || img.complete || img.closest(SKIP)) continue;
      img.__stSk = true;
      img.classList.add('st-skel');
      var done = function () { this.classList.remove('st-skel'); };
      img.addEventListener('load', done); img.addEventListener('error', done);
    }
  }

  skeletons();
  var start = function () { scan(); skeletons(); };
  if (doc.readyState === 'complete') setTimeout(start, 600);
  else window.addEventListener('load', function () { setTimeout(start, 600); });

  // ---- hero dot grid --------------------------------------------------------------------------
  var host = doc.querySelector('.hwh-hero-mesh') || doc.querySelector('.hwh-hero');
  if (!host) return;
  var cv = doc.createElement('canvas');
  cv.className = 'st-dots'; cv.setAttribute('aria-hidden', 'true');
  var ctx = cv.getContext && cv.getContext('2d');
  if (!ctx) return;
  host.appendChild(cv);

  var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), GAP = 30;
  function size() {
    var r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    GAP = W < 768 ? 24 : 30;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  window.addEventListener('resize', size);

  var mx = -9999, my = -9999, ex = -9999, ey = -9999;
  doc.addEventListener('pointermove', function (ev) {
    var r = cv.getBoundingClientRect();
    mx = ev.clientX - r.left; my = ev.clientY - r.top;
  }, { passive: true });

  var visible = false, running = false, REACH = 170;
  function frame(ms) {
    if (!visible) { running = false; return; }
    var t = ms * 0.001;
    if (ex < -9000) { ex = mx; ey = my; } else { ex += (mx - ex) * 0.12; ey += (my - ey) * 0.12; }
    ctx.clearRect(0, 0, W, H);
    var ox = (W % GAP) / 2, oy = (H % GAP) / 2;
    for (var y = oy; y < H; y += GAP) {
      for (var x = ox; x < W; x += GAP) {
        // a slow diagonal swell, plus one ring that travels out from the centre
        var swell = Math.sin(x * 0.011 + y * 0.016 - t * 0.9) * 0.5 + 0.5;
        var dc = Math.sqrt((x - W / 2) * (x - W / 2) + (y - H / 2) * (y - H / 2));
        var ring = Math.max(0, 1 - Math.abs(dc - ((t * 120) % (W * 0.9))) / 70);
        var r = 0.9 + swell * 0.7 + ring * 1.3, a = 0.1 + swell * 0.1 + ring * 0.22;
        var dx = x - ex, dy = y - ey, d = Math.sqrt(dx * dx + dy * dy), px = x, py = y, hot = 0;
        if (d < REACH) {
          hot = 1 - d / REACH; hot = hot * hot;
          r += hot * 3.4;
          if (d > 0.01) { px += (dx / d) * hot * 9; py += (dy / d) * hot * 9; }
        }
        ctx.beginPath();
        ctx.fillStyle = hot > 0.04 ? 'rgba(228,87,46,' + Math.min(1, a + hot).toFixed(3) + ')' : 'rgba(244,238,227,' + a.toFixed(3) + ')';
        ctx.arc(px, py, r, 0, 6.2832);
        ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  }
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting && !doc.hidden;
    if (visible && !running) { running = true; size(); requestAnimationFrame(frame); cv.classList.add('st-on'); }
  }, { threshold: 0 }).observe(host);
  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden) { visible = false; return; }
    var r = host.getBoundingClientRect();
    visible = r.bottom > 0 && r.top < window.innerHeight;
    if (visible && !running) { running = true; requestAnimationFrame(frame); }
  });
})();
