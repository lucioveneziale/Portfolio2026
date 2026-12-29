"use strict";
/* Portada: video de fondo atenuado por CSS y píxeles de cristal roto sobre el canvas.
   Los pedazos tienen tamaños distintos y aparecen solos, al azar, por toda la portada:
   cada tanto nace una grieta que avanza a los saltos. El cursor suma pedazos sueltos cerca suyo. */
(function () {
  var hero = document.querySelector(".hero");
  if (!hero) return;
  var canvas = hero.querySelector(".hero__canvas");
  var video = hero.querySelector(".hero__video");
  var ctx = canvas.getContext("2d");
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var RED = getComputedStyle(document.documentElement).getPropertyValue("--red").trim() || "#c8334a";

  var W = 0, H = 0, cell = 22, cols = 0, rows = 0, dpr = 1, bits = [], map = [];
  var mouse = null, visible = true, last = 0, nextCrack = 0;
  var blur = document.createElement("canvas"), bctx = blur.getContext("2d");
  var bevels = {};
  var BLUR = 11; // el video se reduce 11 veces: agrandado queda difuminado, o en píxeles gruesos

  // tamaños posibles de cada pedazo, en celdas; los chicos son los más frecuentes
  var SHAPES = [[1, 1], [1, 1], [1, 1], [1, 1], [2, 2], [2, 2], [2, 1], [1, 2], [3, 1], [1, 3], [3, 2]];

  var poster = new Image();
  poster.src = video.getAttribute("poster");

  function rnd(a, b) { return a + Math.random() * (b - a); }

  /* bisel: reflejo diagonal, canto superior izquierdo con luz y sombra en el opuesto */
  function bevel(w, h) {
    var key = w + "x" + h;
    if (bevels[key]) return bevels[key];
    var c = document.createElement("canvas"), k = c.getContext("2d");
    var sw = c.width = Math.round(w * dpr), sh = c.height = Math.round(h * dpr);
    var g = k.createLinearGradient(0, 0, sw, sh);
    g.addColorStop(0, "rgba(255,255,255,.40)");
    g.addColorStop(0.4, "rgba(255,255,255,.05)");
    g.addColorStop(1, "rgba(0,0,0,.32)");
    k.fillStyle = g; k.fillRect(0, 0, sw, sh);
    var l = Math.max(1, Math.round(dpr));
    k.fillStyle = "rgba(255,255,255,.6)"; k.fillRect(0, 0, sw, l); k.fillRect(0, 0, l, sh);
    k.fillStyle = "rgba(255,255,255,.16)"; k.fillRect(0, sh - l, sw, l); k.fillRect(sw - l, 0, l, sh);
    return (bevels[key] = c);
  }

  function size() {
    var r = hero.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = r.width; H = r.height;
    cell = W < 700 ? 17 : 22;
    cols = Math.ceil(W / cell); rows = Math.ceil(H / cell);
    canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    blur.width = Math.ceil(W / BLUR); blur.height = Math.ceil(H / BLUR);
    bevels = {};
    var zones = Array.prototype.map.call(hero.querySelectorAll("[data-protect]"), function (el) {
      var b = el.getBoundingClientRect();
      return { l: b.left - r.left, t: b.top - r.top, r: b.right - r.left, b: b.bottom - r.top };
    });
    /* rompe la portada en pedazos desparejos que encajan entre sí */
    bits = []; map = new Array(cols * rows);
    for (var j = 0; j < rows; j++) {
      for (var i = 0; i < cols; i++) {
        if (map[j * cols + i]) continue;
        var s = SHAPES[Math.floor(Math.random() * SHAPES.length)], cw = s[0], ch = s[1], a, b;
        for (b = 0; b < ch; b++) for (a = 0; a < cw; a++) {
          if (i + a >= cols || j + b >= rows || map[(j + b) * cols + i + a]) { cw = ch = 1; }
        }
        var x = i * cell, y = j * cell, w = cw * cell, h = ch * cell;
        var bit = {
          x: x, y: y, w: w, h: h, heat: 0, from: 0, until: 0, power: 0, fade: 0.1, dx: 0, dy: 0, sx: 0, sy: 0, hard: false, red: false,
          // detrás del texto el cristal casi no se enciende, para que se lea siempre
          max: zones.some(function (z) { return x + w > z.l && x < z.r && y + h > z.t && y < z.b; }) ? 0.14 : 1
        };
        bits.push(bit);
        for (b = 0; b < ch; b++) for (a = 0; a < cw; a++) map[(j + b) * cols + i + a] = bit;
      }
    }
  }

  /* enciende un pedazo: cada vez sale con otra duración, corrimiento y textura */
  function light(b, now, delay, life) {
    if (!b || b.until > now) return;
    b.from = now + delay; b.until = b.from + life;
    b.power = rnd(0.45, 1); b.fade = rnd(0.05, 0.22);
    var loose = Math.random() < 0.28; // algunos quedan corridos, como astillas
    b.dx = loose ? rnd(-0.5, 0.5) * cell : 0; b.dy = loose ? rnd(-0.5, 0.5) * cell : 0;
    b.sx = rnd(-1.4, 1.4) * cell; b.sy = rnd(-1.4, 1.4) * cell;
    b.hard = Math.random() < 0.6; b.red = Math.random() < 0.035;
  }

  /* grieta: avanza a los saltos en una dirección que se va torciendo */
  function crack(now) {
    var i = rnd(0, cols), j = rnd(0, rows), ang = rnd(0, 6.283), n = Math.round(rnd(5, 24));
    for (var k = 0; k < n; k++) {
      ang += rnd(-0.9, 0.9);
      var step = Math.random() < 0.15 ? 3.5 : 1.3;
      i += Math.cos(ang) * step; j += Math.sin(ang) * step;
      if (i < 0 || j < 0 || i >= cols || j >= rows) break;
      light(map[Math.floor(j) * cols + Math.floor(i)], now, k * 38, rnd(350, 2200));
    }
  }
  /* dibuja el cuadro actual como object-fit: cover, pero en miniatura */
  function updateBlur() {
    var ready = video.readyState >= 2, src = ready ? video : poster;
    var w = ready ? video.videoWidth : poster.naturalWidth, h = ready ? video.videoHeight : poster.naturalHeight;
    if (!w) return false;
    var k = Math.max(blur.width / w, blur.height / h);
    bctx.drawImage(src, (blur.width - w * k) / 2, (blur.height - h * k) / 2, w * k, h * k);
    return true;
  }

  function draw(now) {
    var n, b, small = W < 700;
    if (now > nextCrack) { crack(now); nextCrack = now + rnd(120, small ? 900 : 620); }
    if (Math.random() < 0.35) light(bits[Math.floor(Math.random() * bits.length)], now, 0, rnd(200, 1400));
    if (mouse) {
      // el cursor rompe cerca suyo, pero salteado: más denso en el centro y con astillas lejos
      for (n = 0; n < 7; n++) {
        var a = rnd(0, 6.283), d = Math.pow(Math.random(), 1.5) * cell * 9;
        var i = Math.floor((mouse.x + Math.cos(a) * d) / cell), j = Math.floor((mouse.y + Math.sin(a) * d) / cell);
        if (i >= 0 && j >= 0 && i < cols && j < rows) light(map[j * cols + i], now, rnd(0, 160), rnd(150, 1100));
      }
    }
    var ok = updateBlur();
    ctx.clearRect(0, 0, W, H);
    if (!ok) return;
    for (n = 0; n < bits.length; n++) {
      b = bits[n];
      var goal = now >= b.from && now < b.until ? b.power * b.max : 0;
      if (!goal && b.heat < 0.02) { b.heat = 0; continue; }
      b.heat += (goal - b.heat) * (goal > b.heat ? 0.4 : b.fade);
      // refracción: el pedazo muestra una zona corrida del video
      var sw = b.w * 1.25 / BLUR, sh = b.h * 1.25 / BLUR;
      var sx = Math.max(0, Math.min(blur.width - sw, (b.x + b.sx) / BLUR)), sy = Math.max(0, Math.min(blur.height - sh, (b.y + b.sy) / BLUR));
      var x = b.x + b.dx, y = b.y + b.dy;
      ctx.imageSmoothingEnabled = !b.hard; // unos en píxeles duros, otros difuminados
      ctx.globalAlpha = Math.min(1, b.heat * 1.15);
      ctx.drawImage(blur, sx, sy, sw, sh, x, y, b.w, b.h);
      if (b.red) { ctx.globalAlpha = b.heat * 0.6; ctx.fillStyle = RED; ctx.fillRect(x, y, b.w, b.h); }
      ctx.globalAlpha = b.heat * 0.9;
      ctx.drawImage(bevel(b.w, b.h), x, y, b.w, b.h);
    }
    ctx.globalAlpha = 1;
  }
  function loop(now) {
    // 30 cuadros por segundo alcanzan y cuidan el hilo principal
    if (visible && !document.hidden && now - last > 32) { last = now; draw(now); }
    requestAnimationFrame(loop);
  }

  hero.addEventListener("pointermove", function (e) {
    var r = hero.getBoundingClientRect();
    mouse = { x: e.clientX - r.left, y: e.clientY - r.top };
  });
  hero.addEventListener("pointerleave", function () { mouse = null; });

  function play() { var p = video.play(); if (p && p.catch) p.catch(function () {}); }
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(function (es) {
      visible = es[0].isIntersecting;
      if (!reduce && video.src) { if (visible) play(); else video.pause(); }
    }).observe(hero);
  }

  var timer = 0;
  window.addEventListener("resize", function () { clearTimeout(timer); timer = setTimeout(size, 120); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(size);
  size();

  // con movimiento reducido queda el póster, sin video ni animación
  if (reduce) return;
  requestAnimationFrame(loop);
  if (navigator.connection && navigator.connection.saveData) return; // con ahorro de datos alcanza el póster
  // el video se carga recién después de la página, para que el póster aparezca enseguida
  function start() { video.src = video.getAttribute("data-src"); video.removeAttribute("data-src"); play(); }
  if (document.readyState === "complete") start(); else window.addEventListener("load", start);
})();
