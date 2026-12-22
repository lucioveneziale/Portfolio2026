"use strict";
/* Servicios: tarjetas de planes con animación ASCII (adaptado del sistema informativo de Kosei).
   Escritorio: pasar el cursor abre, clic fija. Táctil: un toque abre y otro cierra. Escape cierra. */
(function () {
  var root = document.getElementById("servicios");
  if (!root) return;
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var hoverMQ = window.matchMedia("(hover: hover) and (pointer: fine)");
  var RAMP = " .·:-=+*%#@";
  var css = getComputedStyle(document.documentElement);
  var INK = css.getPropertyValue("--text").trim() || "#ecebe8";
  var RED = css.getPropertyValue("--red").trim() || "#c8334a";
  var CW = 7, CH = 11;

  function hash(i, j) { var v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); }

  var api = Array.prototype.map.call(root.querySelectorAll(".plan"), function (plan) {
    var btn = plan.querySelector(".plan__btn");
    var cv = plan.querySelector(".plan__ascii");
    var dens = parseFloat(plan.getAttribute("data-density")) || 0.5;
    var st = { open: false, pinned: false, visible: false, shown: 0, raf: 0, last: 0, cols: 0, rows: 0, dpr: 1, field: null };

    function setup() {
      var r = cv.getBoundingClientRect();
      if (!r.width) return false;
      st.dpr = Math.min(window.devicePixelRatio || 1, 2);
      cv.width = Math.round(r.width * st.dpr);
      cv.height = Math.round(r.height * st.dpr);
      st.cols = Math.floor(r.width / CW);
      st.rows = Math.floor(r.height / CH);
      st.field = new Float32Array(st.cols * st.rows);
      var asp = st.cols * CW / (st.rows * CH);
      for (var y = 0; y < st.rows; y++) {
        for (var x = 0; x < st.cols; x++) {
          var u = (x + 0.5) / st.cols, v = (y + 0.5) / st.rows;
          var dx = Math.abs(u - 0.8) * asp, dy = Math.abs(v - 0.5);
          var star = Math.max(0, 1 - (Math.sqrt(dx) + Math.sqrt(dy)) * 1.25); // destello
          st.field[y * st.cols + x] = Math.min(1, u * 0.72 + star * 1.1);       // degradado de trama
        }
      }
      return true;
    }

    function draw() {
      if (!st.field) return;
      var k = cv.getContext("2d"), p = st.shown;
      k.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
      k.clearRect(0, 0, cv.width, cv.height);
      k.font = '500 10px "Space Mono", monospace';
      k.textBaseline = "top";
      for (var y = 0; y < st.rows; y++) {
        for (var x = 0; x < st.cols; x++) {
          var h = hash(x, y), f = st.field[y * st.cols + x];
          var ch = "", a = 1, isRed = false;
          if (h < p) {
            var ci = Math.min(RAMP.length - 1, Math.floor(Math.min(1, f * dens) * RAMP.length));
            ch = RAMP.charAt(ci); isRed = f * dens > 0.92; a = 0.85;
          } else if (h < p + 0.12 && p > 0 && p < 1) {
            ch = RAMP.charAt(1 + Math.floor(hash(y + 7, x + 3 + p * 9) * (RAMP.length - 1))); a = 0.55;
          } else if (f > 0.6 && h > 0.62) {
            ch = "·"; a = 0.28;
          }
          if (!ch || ch === " ") continue;
          k.globalAlpha = a;
          k.fillStyle = isRed ? RED : INK;
          k.fillText(ch, x * CW, y * CH);
        }
      }
      k.globalAlpha = 1;
    }

    function tick(now) {
      var target = st.open ? 1 : 0;
      var dt = Math.min(64, now - (st.last || now));
      st.last = now;
      st.shown += Math.sign(target - st.shown) * dt / 650;
      if ((target - st.shown) * (target ? 1 : -1) <= 0) st.shown = target;
      draw();
      st.raf = st.shown !== target && st.visible ? requestAnimationFrame(tick) : 0;
      if (!st.raf) st.last = 0;
    }
    function animate() {
      cancelAnimationFrame(st.raf); st.raf = 0; st.last = 0;
      if (reduce || !st.visible) { st.shown = st.open ? 1 : 0; draw(); return; }
      st.raf = requestAnimationFrame(tick);
    }
    function set(open) {
      if (st.open === open) return;
      st.open = open;
      btn.setAttribute("aria-expanded", String(open));
      plan.classList.toggle("is-open", open);
      animate();
    }
    function pin(p) { st.pinned = p; plan.classList.toggle("is-pinned", p); }

    btn.addEventListener("click", function () {
      if (hoverMQ.matches) { pin(!st.pinned); set(st.pinned); }
      else { set(!st.open); pin(st.open); }
    });
    plan.addEventListener("mouseenter", function () { if (hoverMQ.matches) set(true); });
    plan.addEventListener("mouseleave", function () { if (hoverMQ.matches && !st.pinned) set(false); });

    return { plan: plan, st: st, setup: setup, draw: draw, animate: animate, close: function () { pin(false); set(false); } };
  });

  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") api.forEach(function (a) { if (a.st.open) a.close(); });
  });

  if ("IntersectionObserver" in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var a = api.filter(function (x) { return x.plan === e.target; })[0];
        a.st.visible = e.isIntersecting;
        if (e.isIntersecting) { if (!a.st.field) a.setup(); a.animate(); }
      });
    }, { rootMargin: "60px" });
    api.forEach(function (a) { io.observe(a.plan); });
  }

  var rt = 0;
  window.addEventListener("resize", function () {
    clearTimeout(rt);
    rt = setTimeout(function () { api.forEach(function (a) { if (a.setup()) a.draw(); }); }, 150);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { api.forEach(function (a) { if (a.st.field) a.draw(); }); });
})();
