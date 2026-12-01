/*
 * "Poster" effects (no dependencies). Loaded after scripts/aurora.js.
 * Presentation only, on injected aria-hidden layers that ignore the pointer:
 *   - a faint 12-column grid over the page and a square ping where you click
 *   - line icons that draw themselves on scroll and again on hover
 *   - a shimmer on images that are still loading
 *   - contour lines in the hero that drift like terrain and rise under the pointer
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

  // ---- column grid + click ping -----------------------------------------------------------
  var cols = doc.createElement('div');
  cols.className = 'po-cols'; cols.setAttribute('aria-hidden', 'true');
  body.appendChild(cols);

  if (fine) {
    doc.addEventListener('pointerdown', function (ev) {
      if (ev.pointerType && ev.pointerType !== 'mouse') return;
      var ping = doc.createElement('div');
      ping.className = 'po-ping'; ping.setAttribute('aria-hidden', 'true');
      ping.style.left = ev.clientX + 'px'; ping.style.top = ev.clientY + 'px';
      body.appendChild(ping);
      setTimeout(function () { if (ping.parentNode) ping.parentNode.removeChild(ping); }, 600);
    }, { passive: true });
  }

  // ---- self-drawing strokes ----------------------------------------------------------------
  function strokes(svg) {
    if (svg.__poS) return svg.__poS;
    var out = [], els = svg.querySelectorAll('path,line,polyline,polygon,circle,rect,ellipse');
    svg.__poS = out;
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
    if (!list.length || svg.__poBusy) return;
    svg.__poBusy = true;
    list.forEach(function (it) {
      var s = it[0].style;
      s.transition = 'none'; s.strokeDasharray = it[1]; s.strokeDashoffset = it[1];
    });
    svg.getBoundingClientRect();                    // commit the hidden state before animating
    list.forEach(function (it, i) {
      var s = it[0].style;
      s.transition = 'stroke-dashoffset .9s cubic-bezier(.16,1,.3,1) ' + Math.min(i, 8) * 70 + 'ms';
      s.strokeDashoffset = '0';
    });
    setTimeout(function () {
      list.forEach(function (it) { var s = it[0].style; s.transition = ''; s.strokeDasharray = ''; s.strokeDashoffset = ''; });
      svg.__poBusy = false;
    }, 1700);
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
      if (svg.__poSeen || svg.closest(SKIP)) continue;
      svg.__poSeen = true;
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
      if (img.__poSk || img.complete || img.closest(SKIP)) continue;
      img.__poSk = true;
      img.classList.add('po-skel');
      var done = function () { this.classList.remove('po-skel'); };
      img.addEventListener('load', done); img.addEventListener('error', done);
    }
  }

  skeletons();
  var start = function () { scan(); skeletons(); };
  if (doc.readyState === 'complete') setTimeout(start, 600);
  else window.addEventListener('load', function () { setTimeout(start, 600); });

  // ---- hero contour lines ----------------------------------------------------------------------
  var host = doc.querySelector('.hwh-hero-mesh') || doc.querySelector('.hwh-hero');
  if (!host) return;
  var cv = doc.createElement('canvas');
  cv.className = 'po-topo'; cv.setAttribute('aria-hidden', 'true');
  var ctx = cv.getContext && cv.getContext('2d');
  if (!ctx) return;
  host.appendChild(cv);

  var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 2), LINES = 26;
  function size() {
    var r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    LINES = W < 768 ? 15 : 26;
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

  // A field of short needles: they sway in a slow current, and swing round to point at the
  // pointer when it comes near, like filings around a magnet.
  var visible = false, running = false, REACH = 430;
  function frame(ms) {
    if (!visible) { running = false; return; }
    var t = ms * 0.001, has = mx > -9000;
    if (ex < -9000) { ex = mx; ey = my; } else { ex += (mx - ex) * 0.1; ey += (my - ey) * 0.1; }
    ctx.clearRect(0, 0, W, H);
    ctx.lineCap = 'round';
    var GAP = W < 768 ? 34 : 46, ox = (W % GAP) / 2, oy = (H % GAP) / 2, hot = [];
    ctx.beginPath();
    for (var y = oy; y < H; y += GAP) {
      for (var x = ox; x < W; x += GAP) {
        var idle = Math.sin(x * 0.0042 + t * 0.45) * 1.25 + Math.cos(y * 0.0065 - t * 0.33) * 1.25;
        var vx = Math.cos(idle), vy = Math.sin(idle), w = 0;
        if (has) {
          var dx = ex - x, dy = ey - y, d = Math.sqrt(dx * dx + dy * dy);
          if (d < REACH && d > 0.5) {
            w = 1 - d / REACH; w = w * Math.sqrt(w);
            vx = vx * (1 - w) + (dx / d) * w; vy = vy * (1 - w) + (dy / d) * w;
            var n = Math.sqrt(vx * vx + vy * vy) || 1; vx /= n; vy /= n;
          }
        }
        var len = 8 + w * 13;
        if (w > 0.22) { hot.push(x, y, vx, vy, len, w); continue; }
        ctx.moveTo(x - vx * len, y - vy * len);
        ctx.lineTo(x + vx * len, y + vy * len);
      }
    }
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = 'rgba(242,239,228,0.2)';
    ctx.stroke();
    for (var i = 0; i < hot.length; i += 6) {
      var hx = hot[i], hy = hot[i + 1], ux = hot[i + 2], uy = hot[i + 3], hl = hot[i + 4], hw = hot[i + 5];
      ctx.beginPath();
      ctx.moveTo(hx - ux * hl, hy - uy * hl);
      ctx.lineTo(hx + ux * hl, hy + uy * hl);
      ctx.lineWidth = 1.5 + hw * 2;
      ctx.strokeStyle = 'rgba(245,213,71,' + Math.min(1, 0.3 + hw * 0.9).toFixed(3) + ')';
      ctx.stroke();
      if (hw > 0.55) {                                // a tomato head on the needles closest in
        ctx.beginPath();
        ctx.fillStyle = 'rgba(255,106,61,' + hw.toFixed(3) + ')';
        ctx.arc(hx + ux * hl, hy + uy * hl, 2 + hw * 2, 0, 6.2832);
        ctx.fill();
      }
    }
    requestAnimationFrame(frame);
  }
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting && !doc.hidden;
    if (visible && !running) { running = true; size(); requestAnimationFrame(frame); cv.classList.add('po-on'); }
  }, { threshold: 0 }).observe(host);
  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden) { visible = false; return; }
    var r = host.getBoundingClientRect();
    visible = r.bottom > 0 && r.top < window.innerHeight;
    if (visible && !running) { running = true; requestAnimationFrame(frame); }
  });
})();
