"use strict";
/* Rulo de piezas: entran girando desde la esquina superior izquierda, forman una espiral en 3D y,
   al seguir bajando, cada una sigue su giro hasta caer en su lugar de la grilla.
   Idea de "Cinematic 3D Scroll Experiences" (Joseph Santamaría para Codrops, licencia MIT):
   https://github.com/JosephASG/codrops-cinematic-scroll-animations
   Uso: <div class="rulo" data-turns="1.3">…<ul>piezas</ul></div>
   Sin JavaScript, sin WebGL o con movimiento reducido queda la grilla sola. */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window) || !window.WebGL2RenderingContext) return;

  /* unidades en píxeles: el plano z = 0 coincide con la página, por eso el aterrizaje es exacto */
  var VS = "attribute vec2 p;uniform vec3 c,r;uniform vec2 s,v,o;uniform float b,d;varying vec2 t;" +
    "void main(){t=p*o+.5;float a=p.x*s.x*b;vec3 q=b*s.x<.001?vec3(p.x*s.x,p.y*s.y,0.):vec3(sin(a)/b,p.y*s.y,(cos(a)-1.)/b);" +
    "vec3 C=cos(r),S=sin(r);q=vec3(q.x*C.x+q.z*S.x,q.y,q.z*C.x-q.x*S.x);q=vec3(q.x,q.y*C.y-q.z*S.y,q.y*S.y+q.z*C.y);" +
    "q=vec3(q.x*C.z-q.y*S.z,q.x*S.z+q.y*C.z,q.z)+c;float w=d-q.z;" +
    "gl_Position=vec4(q.x*2.*d/v.x,-q.y*2.*d/v.y,(4.1*d*w-.8*d*d)/(3.9*d),w);}";
  // de atrás la imagen se vería espejada: se da vuelta según la cara
  var FS = "precision mediump float;uniform sampler2D i;uniform float l;varying vec2 t;" +
    "void main(){gl_FragColor=vec4(texture2D(i,vec2(gl_FrontFacing?t.x:1.-t.x,t.y)).rgb*l,1.);}";
  var SEG = 16, TAU = 2 * Math.PI;

  function mix(a, b, k) { return a + (b - a) * k; }
  function clamp(x) { return Math.min(1, Math.max(0, x)); }
  function ease(k) { return k * k * (3 - 2 * k); }

  function build(box) {
    var list = box.querySelector("ul"), turns0 = +box.getAttribute("data-turns");
    var canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
    if (!gl) { stop(); return; }
    canvas.className = "rulo__canvas"; canvas.setAttribute("aria-hidden", "true"); box.append(canvas);
    function stop() { box.classList.remove("is-on"); space.get(box).remove(); canvas.remove(); }

    function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
    var prog = gl.createProgram(), U = {};
    shader(gl.VERTEX_SHADER, VS); shader(gl.FRAGMENT_SHADER, FS);
    gl.bindAttribLocation(prog, 0, "p"); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { stop(); return; }
    gl.useProgram(prog);
    ["c", "r", "s", "v", "o", "b", "d", "l"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    var data = [];
    for (var i = 0; i <= SEG; i++) data.push(i / SEG - 0.5, -0.5, i / SEG - 0.5, 0.5);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.DEPTH_TEST);

    var items = Array.prototype.map.call(list.children, function (li) {
      var el = li.querySelector("img,video"), it = { li: li, el: el, k: 0, base: 0, time: -1 }, im = new Image();
      el.loading = "eager"; // que ya esté lista cuando aterrice
      it.video = el.tagName === "VIDEO";
      im.onload = function () { upload(it, im, im.naturalWidth / im.naturalHeight); dirty = true; };
      im.src = el.getAttribute("poster") || el.getAttribute("src");
      return it;
    });
    function upload(it, src, ratio) {
      if (it.video && src !== it.el && it.time >= 0) return; // el póster llegó después que el video
      var isNew = !it.tex;
      if (isNew) it.tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, it.tex);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
      it.ratio = ratio;
      if (!it.video) gl.generateMipmap(gl.TEXTURE_2D);
      if (!isNew) return;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, it.video ? gl.LINEAR : gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    var n = items.length, near = false, raf = 0, last = 0, dirty = true, pos = null, flying = false, tick = 0;

    function fly(on) {
      if (on === flying) return;
      flying = on; canvas.classList.toggle("is-live", on);
      list.dispatchEvent(new CustomEvent("rulo", { detail: on }));
    }

    function frame(now) {
      raf = 0;
      if (!near) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(50, now - last); last = now; tick++;
      var W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      var top = box.getBoundingClientRect().top / H, lift = 1 - Math.exp(-dt / 110); // el scroll llega con inercia
      var before = pos; pos = pos === null ? top : mix(pos, top, lift);
      var p = clamp((0.85 - pos) / 1.5), moving = before === null || Math.abs(pos - before) > 1e-5;

      /* medidas de la espiral */
      var small = W < 700, turns = turns0 * (small ? 1.35 : 1), R = W * (small ? 0.4 : 0.29);
      var rects = items.map(function (it) { return it.el.getBoundingClientRect(); });
      var avg = rects.reduce(function (s, r) { return s + r.width / r.height; }, 0) / n;
      var h = (TAU * R * turns / n - 14) / avg, tall = h * (1 + 1.06 * turns * (n - 1) / n), fit = Math.min(1, H * 0.92 / tall);
      R *= fit; h *= fit;
      var pitch = 1.06 * h * turns / n, D = 1.5 * Math.max(H, W * 0.6), spin = (0.5 - pos) * 0.62 * TAU;
      var listTop = rects[0].top, deep = rects[n - 1].top - listTop, soft = 1 - Math.min(0.45, 0.25 * H / Math.max(1, deep));

      var busy = false, poses = items.map(function (it, i) {
        var r = rects[i];
        /* cuánto le falta para aterrizar, según por dónde va su lugar en la pantalla */
        var goal = p < 0.05 ? 0 : clamp((1.02 - (listTop + (r.top - listTop) * soft) / H - r.left / W * 0.06) / 0.6);
        it.k = before === null ? goal : mix(it.k, goal, lift);
        if (Math.abs(it.k - goal) < 0.002) it.k = goal; else busy = true;
        var k = ease(it.k);
        it.li.classList.toggle("is-set", it.k === 1);

        var q = clamp(p * (1 + 0.07 * (n - 1)) - 0.07 * i), e = ease(q), a = i / n * turns * TAU + spin;
        var tx = mix(0.7, 0.16, e), tz = mix(-0.95, -0.14, e);
        if (it.k === 0) it.base = Math.ceil(a / TAU) * TAU; // completa la vuelta que venía haciendo
        /* centro de la pieza en la espiral */
        var x = Math.sin(a) * R, y = (i - (n - 1) / 2) * pitch, z = Math.cos(a) * R, y2 = y * Math.cos(tx) - z * Math.sin(tx);
        var z2 = y * Math.sin(tx) + z * Math.cos(tx), fall = clamp((1.02 - listTop / H) / 0.6);
        var cx = mix(-R - W * 0.5, 0, Math.pow(e, 1.25));
        var cy = mix(-H * 0.5 - h * 0.6, 0, Math.pow(e, 0.8)) + ease(fall) * H * 0.2, arc = Math.sin(k * Math.PI);
        return {
          it: it, k: k, on: q > 0 && it.k < 1 && it.tex,
          c: [mix(x * Math.cos(tz) - y2 * Math.sin(tz) + cx, r.left + r.width / 2 - W / 2, k),
            mix(x * Math.sin(tz) + y2 * Math.cos(tz) + cy, r.top + r.height / 2 - H / 2, k),
            mix(z2 + mix(D * 0.12, -R, e), 0, k) + arc * D * 0.1],
          r: [mix(a, it.base, k), tx * (1 - k), tz * (1 - k)],
          s: [mix(h * r.width / r.height, r.width, k), mix(h, r.height, k)],
          b: (1 - k) / R, l: mix(0.4 + 0.6 * (Math.cos(a) * 0.5 + 0.5), 1, k), ratio: r.width / r.height
        };
      });
      var any = poses.some(function (o) { return o.on; });
      fly(any);
      if (!any && !dirty && !moving && !busy) return;

      var live = false;
      items.forEach(function (it, i) { // video en marcha: la mitad en cada cuadro
        if (!it.video || !poses[i].on || it.el.readyState < 2 || it.el.paused) return;
        live = true;
        if (i % 2 === tick % 2 && it.el.currentTime !== it.time) {
          it.time = it.el.currentTime; upload(it, it.el, it.el.videoWidth / it.el.videoHeight);
        }
      });
      if (!dirty && !moving && !busy && !live) return; // quieto: no gasta batería
      dirty = false;

      var w = Math.round(W * dpr), hh = Math.round(H * dpr);
      if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; gl.viewport(0, 0, w, hh); }
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniform2f(U.v, W, H); gl.uniform1f(U.d, D);
      poses.forEach(function (o) {
        if (!o.on) return;
        var f = o.ratio / o.it.ratio; // mismo recorte que object-fit: cover
        gl.uniform3fv(U.c, o.c); gl.uniform3fv(U.r, o.r); gl.uniform2fv(U.s, o.s);
        gl.uniform2f(U.o, Math.min(1, f), Math.min(1, 1 / f)); gl.uniform1f(U.b, o.b); gl.uniform1f(U.l, o.l);
        gl.bindTexture(gl.TEXTURE_2D, o.it.tex); gl.drawArrays(gl.TRIANGLE_STRIP, 0, (SEG + 1) * 2);
      });
    }

    canvas.addEventListener("webglcontextlost", function () { near = false; fly(false); io.disconnect(); stop(); });
    window.addEventListener("resize", function () { dirty = true; });
    var io = new IntersectionObserver(function (es) {
      near = es[es.length - 1].isIntersecting;
      if (near && !raf) { dirty = true; pos = null; last = performance.now(); raf = requestAnimationFrame(frame); }
      if (!near) fly(false);
    }, { rootMargin: "20% 0px" });
    io.observe(box);
  }

  /* el espacio se reserva al cargar, así nada se corre; lo pesado se arma al acercarse */
  var space = new Map();
  var start = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { start.unobserve(e.target); build(e.target); } });
  }, { rootMargin: "80% 0px" });
  Array.prototype.forEach.call(document.querySelectorAll(".rulo"), function (box) {
    var s = document.createElement("div");
    s.className = "rulo__space"; box.prepend(s); space.set(box, s); box.classList.add("is-on"); start.observe(box);
  });
})();
