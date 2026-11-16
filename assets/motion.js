/* Đèn Trôi web — motion. Everything here is decoration: the page reads fine without it, and with
   prefers-reduced-motion the lantern is shown lit and still, with no loop running.
   Hero: the canvas river painting (390 × 844 units, seen from y 120), the player lantern at the waterline
   (195, 604) drawn ×1.2675 (game ×1.3 on a 400 panel, ×390/400). Numbers follow the prototype where it has
   them (drawLantern glow and water glow, candle flame, swarm of Night Fire, ripples). */
(function () {
  'use strict';
  var REDUCED = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var TAU = Math.PI * 2;

  /* ---------- scroll reveals ---------- */
  var groups = ['.section .eyebrow', '.section h2', '.section .lead', '.feat', '.shots figure', '.river', '.market figure', '.promise li', '.care'];
  var items = [];
  groups.forEach(function (sel) {
    var parents = new Map();
    document.querySelectorAll(sel).forEach(function (el) {
      var p = el.parentElement, i = parents.get(p) || 0;
      parents.set(p, i + 1);
      el.classList.add('reveal');
      el.style.setProperty('--d', Math.min(i, 7) * 0.08 + 's');
      items.push(el);
    });
  });
  if (REDUCED || !('IntersectionObserver' in window)) {
    items.forEach(function (el) { el.classList.add('in'); });
  } else {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.12 });
    items.forEach(function (el) { io.observe(el); });
  }

  /* ---------- screenshots drift slowly until someone touches them ---------- */
  var strip = document.querySelector('.shots');
  if (strip && !REDUCED) {
    var dir = 1, stopped = false, seen = false, last = 0;
    ['pointerdown', 'wheel', 'touchstart', 'keydown', 'focusin'].forEach(function (ev) {
      strip.addEventListener(ev, function () { stopped = true; }, { passive: true });
    });
    if ('IntersectionObserver' in window) new IntersectionObserver(function (es) { seen = es[0].isIntersecting; }).observe(strip);
    (function drift(t) {
      if (stopped) return;
      var dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t;
      if (seen && !document.hidden) {
        var max = strip.scrollWidth - strip.clientWidth;
        if (max > 4) {
          strip.scrollLeft += dir * 22 * dt;
          if (strip.scrollLeft >= max - 1) dir = -1; else if (strip.scrollLeft <= 0) dir = 1;
        }
      }
      requestAnimationFrame(drift);
    })(0);
  }

  /* ---------- hero ---------- */
  var stage = document.getElementById('stage');
  if (!stage) return;
  var back = stage.querySelector('.fx-back'), front = stage.querySelector('.fx-front');
  var bx = back.getContext('2d'), fx = front.getContext('2d');
  var wick = stage.querySelector('.wick'), litImg = stage.querySelector('.lamp.lit'), unImg = stage.querySelector('.lamp.unlit');
  var S = 1.2675, OY = 120, W = 390, H = 724;          // lantern scale, painting crop, stage in units
  var BASE = { x: 195, y: 604 - OY };
  // anchor offsets and sizes of the two lantern images in units (art/source/manifest.json × S)
  var LIT = { ax: 45 * S, ay: 70 * S, w: 90 * S, h: 91 * S }, UN = { ax: 33 * S, ay: 26 * S, w: 66 * S, h: 47 * S };
  var k = 1, dpr = 1;
  var L = { x: BASE.x, vx: 0, tx: BASE.x, f: 0, lit: false, litT: 0 };
  var T = 0, ripT = 0, swarm = [], parts = [], flakes = [], streaks = [], trail = [];
  var running = false, visible = true, last = 0;

  function size() {
    k = stage.clientWidth / W; dpr = Math.min(2, window.devicePixelRatio || 1);
    stage.style.setProperty('--k', k);
    [back, front].forEach(function (c) { c.width = Math.round(W * k * dpr); c.height = Math.round(H * k * dpr); });
    [[litImg, LIT], [unImg, UN]].forEach(function (p) { p[0].style.width = p[1].w * k + 'px'; p[0].style.height = p[1].h * k + 'px'; });
    place(0);
    if (!running) frame(0);
  }
  function place(bob) {
    var y = BASE.y + bob;
    litImg.style.transform = 'translate(' + (L.x - LIT.ax) * k + 'px,' + (y - LIT.ay) * k + 'px)';
    unImg.style.transform = 'translate(' + (L.x - UN.ax) * k + 'px,' + (y - UN.ay) * k + 'px)';
  }

  // the river band (x of its banks at a given y, units), from river.svg's path, roughly
  function bank(y) { var t = (y + OY) / 844; return { l: 118 + 22 * Math.sin(t * 5.2 + 0.4), r: 278 - 20 * Math.sin(t * 4.6 + 1.2) }; }

  function seed() {
    for (var i = 0; i < 14; i++) flakes.push({ x: Math.random() * W, y: Math.random() * H, s: 1.2 + Math.random() * 2.2, v: 6 + Math.random() * 10, a: Math.random() * TAU, w: 0.6 + Math.random() * 1.4 });
    for (var j = 0; j < 22; j++) streaks.push(newStreak(Math.random() * H));
  }
  function newStreak(y) { var b = bank(y); return { x: b.l + 14 + Math.random() * (b.r - b.l - 28), y: y, len: 6 + Math.random() * 10, a: 0.12 + Math.random() * 0.2 }; }

  function light(auto) {
    if (L.lit) { burst(14, 70); return; }
    L.lit = true; L.litT = 0;
    stage.classList.add('on');
    wick.setAttribute('aria-pressed', 'true');
    burst(auto ? 26 : 40, 110);
    for (var i = 0; i < 9; i++) swarm.push({ a: Math.random() * TAU, r: 34 + Math.random() * 40, w: (0.35 + Math.random() * 0.5) * (Math.random() < 0.5 ? -1 : 1), ph: Math.random() * TAU, born: 0.25 + i * 0.22 });
  }
  function burst(n, sp) {
    for (var i = 0; i < n; i++) {
      var a = Math.random() * TAU, v = sp * (0.3 + Math.random() * 0.8);
      parts.push({ x: L.x, y: BASE.y - 22 * S, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 20, life: 1 + Math.random() * 0.8, max: 1.8, r: 1.2 + Math.random() * 1.6 });
    }
  }

  function glowDot(c, x, y, r, a, col) {
    var g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(' + col + ',' + a + ')'); g.addColorStop(1, 'rgba(' + col + ',0)');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
  }
  function nightFire(c, x, y, s, ph, a) {           // a small Night Fire: glow, flame, white core
    var fl = 0.85 + 0.15 * Math.sin(T * 9 + ph);
    glowDot(c, x, y, 11 * s, 0.32 * a * fl, '255,170,80');
    c.fillStyle = 'rgba(255,160,70,' + 0.9 * a + ')';
    c.beginPath(); c.moveTo(x, y - 6 * s * fl); c.quadraticCurveTo(x + 3.2 * s, y - 0.5 * s, x, y + 2.6 * s); c.quadraticCurveTo(x - 3.2 * s, y - 0.5 * s, x, y - 6 * s * fl); c.fill();
    c.fillStyle = 'rgba(255,240,200,' + a + ')'; c.beginPath(); c.arc(x, y + 0.6 * s, 1.3 * s, 0, TAU); c.fill();
  }

  function frame(t) {
    var dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t; T += dt;
    if (L.lit) { L.litT += dt; L.f = Math.min(1, L.f + dt * 1.1); }
    // wind: the lantern eases toward the finger, like swiping in the game
    L.vx += ((L.tx - L.x) * 3.2 - L.vx * 2.6) * dt; L.x += L.vx * dt;
    var bob = REDUCED ? 0 : Math.sin(T * 1.6) * 2, ly = BASE.y + bob;
    place(bob);

    var dw = W * k * dpr, dh = H * k * dpr;
    bx.setTransform(1, 0, 0, 1, 0, 0); bx.clearRect(0, 0, dw, dh); bx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
    fx.setTransform(1, 0, 0, 1, 0, 0); fx.clearRect(0, 0, dw, dh); fx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
    bx.globalCompositeOperation = fx.globalCompositeOperation = 'lighter';

    // the river flows: faint gold strokes drifting down past the lantern (the road ahead is the top half)
    for (var i = 0; i < streaks.length; i++) {
      var s = streaks[i]; s.y += 26 * dt;
      if (s.y > H + 10) streaks[i] = s = newStreak(-10);
      bx.strokeStyle = 'rgba(243,212,138,' + s.a + ')'; bx.lineWidth = 1; bx.lineCap = 'round';
      bx.beginPath(); bx.moveTo(s.x - s.len / 2, s.y); bx.quadraticCurveTo(s.x, s.y - 2, s.x + s.len / 2, s.y); bx.stroke();
    }
    // big glow and the water glow under the lantern (prototype drawLantern, bigGlow ≈ 120 on the river)
    if (L.f > 0) {
      var bg = 120 * (0.9 + 0.1 * Math.sin(T * 2.1));
      glowDot(bx, L.x, ly - 10 * S, bg, 0.26 * L.f, '255,170,80');
      var rg = bx.createLinearGradient(0, ly, 0, ly + 70 * S);
      rg.addColorStop(0, 'rgba(255,190,100,' + 0.35 * L.f + ')'); rg.addColorStop(1, 'rgba(255,190,100,0)');
      bx.fillStyle = rg; bx.beginPath(); bx.ellipse(L.x + Math.sin(T * 1.3) * 1.5, ly + 32 * S, 9 * S, 38 * S, 0, 0, TAU); bx.fill();
    }
    // ripples from the lantern
    ripT -= dt;
    if (ripT <= 0) { ripT = L.lit ? 1.3 : 2.2; parts.push({ ring: true, x: L.x, y: ly + 5 * S, life: 2.6, max: 2.6 }); }

    // particles: ripples on the back, sparks on the front
    for (var j = parts.length - 1; j >= 0; j--) {
      var p = parts[j]; p.life -= dt;
      if (p.life <= 0) { parts.splice(j, 1); continue; }
      var u = 1 - p.life / p.max;
      if (p.ring) {
        bx.strokeStyle = 'rgba(243,212,138,' + 0.35 * (1 - u) * (L.lit ? 1 : 0.6) + ')'; bx.lineWidth = 1.2;
        bx.beginPath(); bx.ellipse(p.x, p.y, 20 + 70 * u, (20 + 70 * u) * 0.28, 0, 0, TAU); bx.stroke();
      } else {
        p.vy += 30 * dt; p.vx *= 1 - 1.4 * dt; p.vy *= 1 - 1.4 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
        glowDot(fx, p.x, p.y, p.r * 4, 0.5 * (p.life / p.max), '255,200,120');
        fx.fillStyle = 'rgba(255,236,190,' + 0.9 * (p.life / p.max) + ')'; fx.beginPath(); fx.arc(p.x, p.y, p.r * 0.6, 0, TAU); fx.fill();
      }
    }
    // Night Fire swarm round the lit lantern (prototype: ly − 14 + sin(a)·r·0.6)
    for (var m = 0; m < swarm.length; m++) {
      var w = swarm[m]; if (L.litT < w.born) continue;
      var in1 = Math.min(1, (L.litT - w.born) / 0.8);
      w.a += w.w * dt;
      nightFire(fx, L.x + Math.cos(w.a) * w.r, ly - 14 * S - 10 + Math.sin(w.a) * w.r * 0.6 + Math.sin(T * 3 + w.ph) * 3, 1, w.ph, 0.85 * in1);
    }
    // gold leaf flakes catching the light
    for (var n = 0; n < flakes.length; n++) {
      var q = flakes[n]; q.y += q.v * dt; q.x += Math.sin(T * q.w + q.a) * 6 * dt; q.a += q.w * dt;
      if (q.y > H + 6) { q.y = -6; q.x = Math.random() * W; }
      var tw = 0.25 + 0.35 * Math.max(0, Math.sin(T * 2.4 + q.a * 3));
      fx.save(); fx.translate(q.x, q.y); fx.rotate(q.a); fx.fillStyle = 'rgba(232,189,98,' + tw + ')'; fx.fillRect(-q.s / 2, -q.s / 2, q.s, q.s * 0.7); fx.restore();
    }
    // the finger's brush trail
    for (var r = trail.length - 1; r >= 0; r--) {
      var e = trail[r]; e.life -= dt; if (e.life <= 0) { trail.splice(r, 1); continue; }
      glowDot(fx, e.x, e.y, 7, 0.28 * e.life, '243,212,138');
    }

    if (running) requestAnimationFrame(frame);
  }

  function start() { if (running || REDUCED || !visible || document.hidden) return; running = true; last = 0; requestAnimationFrame(frame); }
  function stop() { running = false; }

  function toUnits(ev) { var b = stage.getBoundingClientRect(); return { x: (ev.clientX - b.left) / k, y: (ev.clientY - b.top) / k }; }
  stage.addEventListener('pointermove', function (ev) {
    var p = toUnits(ev), b = bank(p.y);
    L.tx = Math.max(b.l + 40, Math.min(b.r - 40, p.x));
    if (!REDUCED && (ev.pointerType !== 'touch' || ev.buttons)) trail.push({ x: p.x, y: p.y, life: 0.9 });
    if (trail.length > 60) trail.shift();
  });
  stage.addEventListener('pointerleave', function () { L.tx = BASE.x; });
  stage.addEventListener('click', function (ev) {
    var p = toUnits(ev);
    if (Math.hypot(p.x - L.x, p.y - (BASE.y - 20)) < 90 || ev.target.closest('.wick')) light(false);
  });

  seed();
  window.addEventListener('resize', size);
  if (REDUCED) { L.lit = true; L.f = 1; L.litT = 9; stage.classList.add('on'); }
  size();
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) start(); else stop(); }).observe(stage);
  }
  document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
  start();
  // someone just looking: light the wick for them after a moment
  setTimeout(function () { if (!L.lit) light(true); }, 3600);
})();
