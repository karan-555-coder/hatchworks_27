/*
 * "Pulse" effects (no dependencies). Loaded after scripts/aurora.js.
 * Presentation only: drifting ambient light, a particle trail behind the pointer and a
 * ripple ring on click, all drawn on injected aria-hidden layers that ignore the pointer.
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, body = doc.body;
  if (!body) return;
  var reduce = root.getAttribute('data-motion') === 'force' ? false : window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;

  var amb = doc.createElement('div');
  amb.className = 'pl-ambient'; amb.setAttribute('aria-hidden', 'true');
  amb.innerHTML = '<i></i><i></i><i></i>';
  body.appendChild(amb);

  if (!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches)) return;
  var cv = doc.createElement('canvas');
  cv.className = 'pl-trail'; cv.setAttribute('aria-hidden', 'true');
  var ctx = cv.getContext && cv.getContext('2d');
  if (!ctx) return;
  body.appendChild(cv);

  var COLORS = ['47,107,255', '34,211,238', '182,242,74', '143,211,255'];
  var dpr = Math.min(window.devicePixelRatio || 1, 2), W = 0, H = 0;
  function size() {
    W = window.innerWidth; H = window.innerHeight;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  window.addEventListener('resize', size);

  var parts = [], rings = [], running = false, lx = -1, ly = -1, n = 0;

  function frame() {
    ctx.clearRect(0, 0, W, H);
    var i, p;
    for (i = parts.length - 1; i >= 0; i--) {
      p = parts[i];
      p.life -= p.decay;
      if (p.life <= 0) { parts.splice(i, 1); continue; }
      p.x += p.vx; p.y += p.vy; p.vy += 0.03; p.vx *= 0.97; p.vy *= 0.97;
      ctx.beginPath();
      ctx.fillStyle = 'rgba(' + p.c + ',' + (p.life * 0.85).toFixed(3) + ')';
      ctx.arc(p.x, p.y, p.r * p.life, 0, 6.2832);
      ctx.fill();
    }
    for (i = rings.length - 1; i >= 0; i--) {
      p = rings[i];
      p.life -= 0.028;
      if (p.life <= 0) { rings.splice(i, 1); continue; }
      ctx.beginPath();
      ctx.lineWidth = 2.5 * p.life;
      ctx.strokeStyle = 'rgba(' + p.c + ',' + p.life.toFixed(3) + ')';
      ctx.arc(p.x, p.y, (1 - p.life) * p.max + 6, 0, 6.2832);
      ctx.stroke();
    }
    if (parts.length || rings.length) requestAnimationFrame(frame);
    else { running = false; ctx.clearRect(0, 0, W, H); }
  }
  function kick() { if (!running) { running = true; requestAnimationFrame(frame); } }

  doc.addEventListener('pointermove', function (ev) {
    if (ev.pointerType && ev.pointerType !== 'mouse') return;
    var x = ev.clientX, y = ev.clientY;
    if (lx < 0) { lx = x; ly = y; return; }
    var dx = x - lx, dy = y - ly, d = Math.sqrt(dx * dx + dy * dy);
    if (d < 6) return;
    var count = Math.min(4, 1 + Math.floor(d / 28));
    for (var i = 0; i < count && parts.length < 160; i++) {
      var t = i / count;
      parts.push({
        x: lx + dx * t + (Math.random() - 0.5) * 8, y: ly + dy * t + (Math.random() - 0.5) * 8,
        vx: (Math.random() - 0.5) * 0.9 - dx * 0.012, vy: (Math.random() - 0.5) * 0.9 - dy * 0.012,
        r: 1.6 + Math.random() * 3.2, life: 1, decay: 0.018 + Math.random() * 0.022, c: COLORS[n++ % COLORS.length],
      });
    }
    lx = x; ly = y;
    kick();
  }, { passive: true });

  doc.addEventListener('pointerdown', function (ev) {
    if (ev.pointerType && ev.pointerType !== 'mouse') return;
    rings.push({ x: ev.clientX, y: ev.clientY, life: 1, max: 70, c: COLORS[1] });
    rings.push({ x: ev.clientX, y: ev.clientY, life: 0.8, max: 120, c: COLORS[2] });
    kick();
  }, { passive: true });
})();

/*
 * Effects modelled on the SVGator animation catalogue: self-drawing line icons (on scroll and
 * again on hover), floating background particles, scroll-linked colour and skeleton shimmer.
 * Nothing here adds, removes or rewrites page content.
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement, body = doc.body;
  if (!body || !('IntersectionObserver' in window)) return;
  var reduce = root.getAttribute('data-motion') === 'force' ? false : window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  var SKIP = '.hwm-loader, .nb-deco-layer, .nb-shape, .hwm-cursor, .pl-ambient, #hwnav .hw-theme, [class*="swiper"], [class*="slick"]';

  // ---- self-drawing strokes ------------------------------------------------------------
  function strokes(svg) {
    if (svg.__plS) return svg.__plS;
    var out = [], els = svg.querySelectorAll('path,line,polyline,polygon,circle,rect,ellipse');
    svg.__plS = out;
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
    if (!list.length || svg.__plBusy) return;
    svg.__plBusy = true;
    list.forEach(function (it) {
      var s = it[0].style;
      s.transition = 'none'; s.strokeDasharray = it[1]; s.strokeDashoffset = it[1];
    });
    svg.getBoundingClientRect();                    // commit the hidden state before animating
    list.forEach(function (it, i) {
      var s = it[0].style;
      s.transition = 'stroke-dashoffset 1.1s cubic-bezier(.65,0,.35,1) ' + Math.min(i, 8) * 70 + 'ms';
      s.strokeDashoffset = '0';
    });
    setTimeout(function () {
      list.forEach(function (it) { var s = it[0].style; s.transition = ''; s.strokeDasharray = ''; s.strokeDashoffset = ''; });
      svg.__plBusy = false;
    }, 1900);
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
      if (svg.__plSeen || svg.closest(SKIP)) continue;
      svg.__plSeen = true;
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

  // ---- skeleton shimmer on images that are still loading --------------------------------
  function skeletons() {
    var imgs = doc.querySelectorAll('img');
    for (var i = 0; i < imgs.length; i++) {
      var img = imgs[i];
      if (img.__plSk || img.complete || img.closest(SKIP)) continue;
      img.__plSk = true;
      img.classList.add('pl-skel');
      var done = function () { this.classList.remove('pl-skel'); };
      img.addEventListener('load', done); img.addEventListener('error', done);
    }
  }

  // ---- floating particles + scroll-linked colour on the ambient layer ----------------------
  var amb = doc.querySelector('.pl-ambient');
  if (amb) {
    var cv = doc.createElement('canvas');
    cv.className = 'pl-dust';
    var ctx = cv.getContext && cv.getContext('2d');
    if (ctx) {
      amb.appendChild(cv);
      var W = 0, H = 0, dots = [], COL = ['143,211,255', '34,211,238', '182,242,74'];
      var resize = function () { W = cv.width = window.innerWidth; H = cv.height = window.innerHeight; };
      resize();
      window.addEventListener('resize', resize);
      var count = window.innerWidth < 768 ? 16 : 38;
      for (var i = 0; i < count; i++) {
        dots.push({ x: Math.random(), y: Math.random(), r: 0.8 + Math.random() * 2.2, v: 0.00025 + Math.random() * 0.0007,
          w: Math.random() * 6.28, c: COL[i % COL.length] });
      }
      var tick = function (t) {
        if (!doc.hidden) {
          ctx.clearRect(0, 0, W, H);
          for (var k = 0; k < dots.length; k++) {
            var d = dots[k];
            d.y -= d.v; if (d.y < -0.03) { d.y = 1.03; d.x = Math.random(); }
            var x = (d.x + Math.sin(t * 0.0004 + d.w) * 0.012) * W, a = 0.25 + 0.3 * Math.sin(t * 0.0015 + d.w);
            ctx.beginPath();
            ctx.fillStyle = 'rgba(' + d.c + ',' + Math.max(0.05, a).toFixed(3) + ')';
            ctx.arc(x, d.y * H, d.r, 0, 6.2832);
            ctx.fill();
          }
        }
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    }
    var queued = false;
    var onScroll = function () {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () {
        queued = false;
        var max = root.scrollHeight - window.innerHeight;
        amb.style.setProperty('--pl-s', max > 0 ? (window.scrollY / max).toFixed(3) : 0);
      });
    };
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  skeletons();
  var start = function () { scan(); skeletons(); };
  if (doc.readyState === 'complete') setTimeout(start, 600);
  else window.addEventListener('load', function () { setTimeout(start, 600); });
})();

/*
 * Hero wave field: a glowing liquid outline, a dotted wave surface, flowing ribbons and soft
 * bokeh, drawn on one aria-hidden canvas placed inside the hero's own background layer.
 * It only runs while the hero is on screen and never touches the hero's content.
 */
(function () {
  'use strict';
  var doc = document, root = doc.documentElement;
  var host = doc.querySelector('.hwh-hero-mesh') || doc.querySelector('.hwh-hero');
  if (!host || !('IntersectionObserver' in window)) return;
  var reduce = root.getAttribute('data-motion') === 'force' ? false : window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce) return;
  var cv = doc.createElement('canvas');
  cv.className = 'pl-wave'; cv.setAttribute('aria-hidden', 'true');
  var ctx = cv.getContext && cv.getContext('2d');
  if (!ctx) return;
  host.appendChild(cv);

  var W = 0, H = 0, dpr = Math.min(window.devicePixelRatio || 1, 1.5), small = false;
  function size() {
    var r = host.getBoundingClientRect();
    W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    small = W < 768;
    cv.width = W * dpr; cv.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  size();
  window.addEventListener('resize', size);

  var px = 0, py = 0, tx = 0, ty = 0;                 // pointer offset, eased
  doc.addEventListener('pointermove', function (ev) {
    tx = ev.clientX / window.innerWidth - 0.5; ty = ev.clientY / window.innerHeight - 0.5;
  }, { passive: true });

  var bokeh = [];
  for (var b = 0; b < 26; b++) bokeh.push({ x: Math.random(), y: Math.random(), r: 1 + Math.random() * 3.5, s: 0.2 + Math.random() * 0.8, w: Math.random() * 6.28 });

  function blob(t, cx, cy, rx, ry, phase, color, width, glow) {
    ctx.beginPath();
    for (var i = 0; i <= 90; i++) {
      var a = (i / 90) * 6.2832;
      var k = 1 + 0.13 * Math.sin(3 * a + t * 0.9 + phase) + 0.09 * Math.sin(5 * a - t * 1.2 + phase * 2) + 0.06 * Math.sin(2 * a + t * 0.6);
      var x = cx + Math.cos(a) * rx * k, y = cy + Math.sin(a) * ry * k;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    }
    ctx.closePath();
    if (glow) {
      var g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry) * 1.15);
      g.addColorStop(0, 'rgba(47,107,255,0.02)'); g.addColorStop(0.75, 'rgba(47,107,255,0.13)'); g.addColorStop(1, 'rgba(34,211,238,0.02)');
      ctx.fillStyle = g; ctx.fill();
    }
    ctx.shadowColor = color; ctx.shadowBlur = glow ? 34 : 12;
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke();
    ctx.shadowBlur = 0;
  }

  function frame(ms) {
    if (!visible) { running = false; return; }
    var t = ms * 0.001;
    px += (tx - px) * 0.04; py += (ty - py) * 0.04;
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'lighter';

    // dotted wave surface
    var CX = small ? 34 : 74, CZ = small ? 14 : 24, i, j;
    for (j = 0; j < CZ; j++) {
      var z = j / (CZ - 1), sc = 1 / (0.5 + z * 1.25);
      for (i = 0; i < CX; i++) {
        var x = (i / (CX - 1) - 0.5) * 2.6;
        var y = Math.sin(x * 2.4 + t * 0.9 + z * 3) * 0.2 + Math.cos(z * 5.5 - t * 0.7 + x * 1.6) * 0.15;
        var sx = W * 0.5 + (x * W * 0.5 + px * 60) * sc;
        var sy = H * 0.68 + (y * H * 0.32 - z * H * 0.46 + py * 30) * sc;
        if (sx < -4 || sx > W + 4 || sy < -4 || sy > H + 4) continue;
        var edge = 1 - Math.abs(x) / 1.3, al = (0.3 + 0.85 * (y + 0.35)) * (0.35 + 0.65 * (1 - z)) * Math.max(0, edge) ;
        if (al <= 0.02) continue;
        var s = (small ? 1.5 : 2.1) * sc;
        ctx.fillStyle = y > 0.12 ? 'rgba(34,211,238,' + al.toFixed(3) + ')' : 'rgba(86,140,255,' + al.toFixed(3) + ')';
        ctx.fillRect(sx, sy, s, s);
      }
    }

    // flowing ribbons
    for (var rb = 0; rb < 3; rb++) {
      ctx.beginPath();
      for (i = 0; i <= 60; i++) {
        var u = i / 60, rx2 = u * W;
        var ry2 = H * (0.3 + rb * 0.17) + Math.sin(u * 5 + t * (0.5 + rb * 0.15) + rb * 2) * H * 0.11 + Math.sin(u * 11 - t * 0.8 + rb) * H * 0.03 + py * 24;
        if (i) ctx.lineTo(rx2, ry2); else ctx.moveTo(rx2, ry2);
      }
      ctx.strokeStyle = rb === 1 ? 'rgba(34,211,238,0.22)' : 'rgba(86,140,255,0.26)';
      ctx.lineWidth = rb === 1 ? 1.2 : 2;
      ctx.shadowColor = 'rgba(47,107,255,0.9)'; ctx.shadowBlur = 16;
      ctx.stroke();
    }
    ctx.shadowBlur = 0;

    // liquid outline behind the headline
    var cx = W * 0.5 + px * 70, cy = H * 0.44 + py * 40, breathe = 1 + Math.sin(t * 0.5) * 0.05;
    blob(t, cx, cy, W * (small ? 0.44 : 0.31) * breathe, H * 0.36 * breathe, 0, 'rgba(70,130,255,0.75)', 2.4, true);
    blob(t * 1.15, cx, cy, W * (small ? 0.4 : 0.285) * breathe, H * 0.33 * breathe, 1.7, 'rgba(34,211,238,0.35)', 1, false);

    // bokeh
    for (i = 0; i < bokeh.length; i++) {
      var p = bokeh[i];
      var bx = ((p.x + t * 0.008 * p.s) % 1) * W + px * 40 * p.s, by = ((p.y + 1 - (t * 0.012 * p.s) % 1) % 1) * H;
      var ba = 0.18 + 0.3 * (0.5 + 0.5 * Math.sin(t * 1.4 + p.w));
      ctx.beginPath();
      ctx.fillStyle = 'rgba(143,211,255,' + ba.toFixed(3) + ')';
      ctx.shadowColor = 'rgba(34,211,238,0.9)'; ctx.shadowBlur = 10;
      ctx.arc(bx, by, p.r, 0, 6.2832);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
    ctx.globalCompositeOperation = 'source-over';
    requestAnimationFrame(frame);
  }

  var visible = false, running = false;
  new IntersectionObserver(function (entries) {
    visible = entries[0].isIntersecting && !doc.hidden;
    if (visible && !running) { running = true; size(); requestAnimationFrame(frame); cv.classList.add('pl-on'); }
  }, { threshold: 0 }).observe(host);
  doc.addEventListener('visibilitychange', function () {
    if (doc.hidden) visible = false;
    else { var r = host.getBoundingClientRect(); visible = r.bottom > 0 && r.top < window.innerHeight; if (visible && !running) { running = true; requestAnimationFrame(frame); } }
  });
})();
