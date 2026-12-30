"use strict";
/* Piezas en 3D con el scroll. El bloque queda fijo mientras se mueven y al final cada una cae en su lugar real.
   - data-path="rulo": entran girando desde la esquina superior izquierda, forman una espiral y caen en la grilla.
   - data-path="banda": una banda curva cruza la pantalla de izquierda a derecha y queda como tira que se mueve a mano.
   Idea de "Cinematic 3D Scroll Experiences" (Joseph Santamaría para Codrops, licencia MIT):
   https://github.com/JosephASG/codrops-cinematic-scroll-animations
   Uso: <div class="rulo" data-path="rulo"><div class="rulo__pin">título, texto y <ul>piezas</ul></div></div>
   Sin JavaScript, sin WebGL o con movimiento reducido quedan la grilla y la tira solas. */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window) || !window.WebGL2RenderingContext) return;

  /* unidades en píxeles: el plano z = 0 coincide con la página, por eso el aterrizaje es exacto.
     m es el desenfoque de movimiento, en fracciones de la pieza: el plano se agranda para que la estela entre */
  var VS = "precision highp float;attribute vec2 p;uniform vec3 c,r;uniform vec2 s,v,m;uniform float b,d;varying vec2 t;" +
    "void main(){t=p*(1.+m);float x=t.x*s.x,a=x*b;vec3 q=b<1e-6?vec3(x,t.y*s.y,0.):vec3(sin(a)/b,t.y*s.y,(cos(a)-1.)/b);" +
    "vec3 C=cos(r),S=sin(r);q=vec3(q.x*C.x+q.z*S.x,q.y,q.z*C.x-q.x*S.x);q=vec3(q.x,q.y*C.y-q.z*S.y,q.y*S.y+q.z*C.y);" +
    "q=vec3(q.x*C.z-q.y*S.z,q.x*S.z+q.y*C.z,q.z)+c;gl_Position=vec4(q.x*2.*d/v.x,-q.y*2.*d/v.y,0.,d-q.z);}";
  // de atrás la imagen se vería espejada: se da vuelta según la cara
  var FS = "precision highp float;uniform sampler2D i;uniform vec2 o,m;uniform float l;varying vec2 t;const int N=14;" +
    "vec4 at(vec2 u){vec2 k=step(abs(u),vec2(.5));u*=o;return vec4(texture2D(i,vec2(gl_FrontFacing?u.x:-u.x,u.y)+.5).rgb*l,1.)*k.x*k.y;}" +
    "void main(){if(m.x+m.y<.004){gl_FragColor=vec4(texture2D(i,vec2(gl_FrontFacing?t.x:-t.x,t.y)*o+.5).rgb*l,1.);return;}" +
    "vec4 a=vec4(0.);for(int j=0;j<N;j++)a+=at(t+(float(j)/float(N-1)-.5)*m);gl_FragColor=a/float(N);}";
  var SEG = 24, TAU = 2 * Math.PI;

  function mix(a, b, k) { return a + (b - a) * k; }
  function clamp(x) { return Math.min(1, Math.max(0, x)); }
  function ease(k) { return k * k * (3 - 2 * k); }

  function build(box) {
    var pin = box.querySelector(".rulo__pin"), list = pin.querySelector("ul"), band = box.getAttribute("data-path") === "banda";
    var canvas = document.createElement("canvas"), gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
    function stop() { box.classList.remove("is-on"); canvas.remove(); }
    if (!gl) { stop(); return; }
    canvas.className = "rulo__canvas"; canvas.setAttribute("aria-hidden", "true"); pin.append(canvas);

    function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); gl.attachShader(prog, s); }
    var prog = gl.createProgram(), U = {};
    shader(gl.VERTEX_SHADER, VS); shader(gl.FRAGMENT_SHADER, FS);
    gl.bindAttribLocation(prog, 0, "p"); gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) { stop(); return; }
    gl.useProgram(prog);
    ["c", "r", "s", "v", "o", "m", "b", "d", "l"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });
    var data = [];
    for (var i = 0; i <= SEG; i++) data.push(i / SEG - 0.5, -0.5, i / SEG - 0.5, 0.5);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    var items = Array.prototype.map.call(list.children, function (li) {
      var el = li.querySelector("img,video"), it = { li: li, el: el, box: el.parentNode, base: 0, time: -1, mx: 0, my: 0 }, im = new Image();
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

    var n = items.length, near = false, raf = 0, last = 0, dirty = true, pos = null, vel = 0, flying = false, tick = 0, bow = 0;

    function fly(on) {
      if (on === flying) return;
      flying = on; canvas.classList.toggle("is-live", on);
      list.dispatchEvent(new CustomEvent("rulo", { detail: on }));
    }

    /* lugar real de cada pieza, sin las transformaciones de adorno */
    function place(it) {
      if (!it.video) return it.el.getBoundingClientRect();
      var r = it.li.getBoundingClientRect(), h = it.box.offsetHeight;
      return { left: r.left, top: r.top, width: r.width, height: h };
    }

    /* espiral: q es cuánto entró la pieza */
    function curl(g, it, i, r, s) {
      var small = g.W < 700, turns = small ? 1.75 : 1.3, R = g.W * (small ? 0.4 : 0.3), avg = 0.78;
      var h = (TAU * R * turns / n - 14) / avg, fit = Math.min(1, g.H * (small ? 0.62 : 0.88) / (h * (1 + 1.06 * turns * (n - 1) / n)));
      R *= fit; h *= fit;
      var p = clamp((s + 0.6) / 1.4), q = clamp(p * (1 + 0.07 * (n - 1)) - 0.07 * i), e = ease(q);
      /* las que quedan bajo el borde de la pantalla terminan de caer cuando el bloque se suelta */
      var under = Math.max(0, (r.top - g.top + g.stick + 0.5 * r.height) / g.H - 1);
      var end = g.pin + under - (under ? 0 : (1 - clamp(r.left / g.W)) * 0.12), k = ease(clamp((s - end + 0.7) / 0.7));
      var a = i / n * turns * TAU + (s + 0.6) * 0.6 * TAU, tx = mix(0.75, 0.16, e), tz = mix(-0.95, -0.14, e);
      if (k === 0) it.base = Math.ceil(a / TAU) * TAU; // completa la vuelta que venía haciendo
      var x = Math.sin(a) * R, y = (i - (n - 1) / 2) * 1.06 * h * turns / n, z = Math.cos(a) * R;
      var y2 = y * Math.cos(tx) - z * Math.sin(tx), z2 = y * Math.sin(tx) + z * Math.cos(tx);
      var cx = mix(-R - g.W * 0.5, g.W > 900 ? g.W * 0.2 : 0, Math.pow(e, 1.25)), cy = mix(-g.H * 0.5 - h * 0.6, g.H * (g.W > 900 ? 0.06 : 0.2), Math.pow(e, 0.8));
      return { k: k, on: q > 0, x: x * Math.cos(tz) - y2 * Math.sin(tz) + cx, y: x * Math.sin(tz) + y2 * Math.cos(tz) + cy,
        z: z2 + mix(g.D * 0.14, -R, e), a: a, tx: tx, tz: tz, h: h, w: h * r.width / r.height, R: R, l: 0.3 + 0.7 * (Math.cos(a) * 0.5 + 0.5) };
    }

    /* banda: la misma tira, curvada como un cilindro y corrida hacia la izquierda, que avanza hasta su lugar */
    function sweep(g, it, i, r, s) {
      var p = clamp((s + 0.45) / (g.pin + 0.45 - 0.35)), k = ease(clamp((s - g.pin + 0.6) / 0.6));
      var big = 1.22, step = g.span * big, slide = Math.pow(1 - p, 1.35);
      var flat = r.left + r.width / 2 - g.W / 2, first = g.first + g.width / 2 - g.W / 2;
      var d = first + i * step + (flat - first - i * g.span) - slide * (step * n + g.W * 0.35 + first + g.W / 2);
      var R = g.W * 0.72, a = d / R, tz = -0.07;
      return { k: k, on: Math.abs(a) < 1.5, x: Math.sin(a) * R, y: r.top + r.height * 0.56 - g.H / 2 + Math.sin(a) * R * tz, z: (Math.cos(a) - 1) * R + g.D * 0.05,
        a: a, tx: 0.04, tz: tz, h: r.height * big, w: r.width * big, R: R, l: 0.25 + 0.75 * Math.pow(Math.max(0, Math.cos(a)), 1.2) };
    }

    /* ruleta: ya acomodada, la tira se curva hacia los bordes mientras se la mueve */
    function wheel(g, rects) {
      items.forEach(function (it, i) {
        var a = Math.max(-1, Math.min(1, (rects[i].left + rects[i].width / 2 - g.W / 2) / (g.W * 0.72)));
        var t = bow < 0.002 || it.box.classList.contains("is-on") ? "" :
          "perspective(1400px) translateZ(" + ((Math.cos(a) - 1) * 260 * bow).toFixed(1) + "px) rotateY(" + (a * 34 * bow).toFixed(2) + "deg)";
        if (t !== it.t) { it.t = t; it.box.style.transform = t; }
      });
    }

    function frame(now) {
      raf = 0;
      if (!near) return;
      raf = requestAnimationFrame(frame);
      var dt = Math.min(50, Math.max(1, now - last)); last = now; tick++;
      var W = canvas.clientWidth, H = canvas.clientHeight, dpr = Math.min(2, window.devicePixelRatio || 1);
      var b = box.getBoundingClientRect(), t = pin.getBoundingClientRect(), stick = parseFloat(getComputedStyle(pin).top) || 0;
      var goal = (stick - b.top) / H, jump = pos === null, before = pos;
      /* el scroll llega con inercia: un resorte sin rebote suaviza cada paso de la rueda */
      if (jump) { pos = goal; vel = 0; } else {
        for (var c = 0, h = dt / 4000; c < 4; c++) { vel += ((goal - pos) * 170 - vel * 26) * h; pos += vel * h; }
        if (Math.abs(goal - pos) < 2e-5 && Math.abs(vel) < 1e-4) { pos = goal; vel = 0; }
      }
      var moving = jump || pos !== before, rects = items.map(place);
      var g = { W: W, H: H, D: 1.5 * Math.max(H, W * 0.6), top: t.top, stick: stick, pin: (b.height - t.height - parseFloat(getComputedStyle(box).paddingBottom)) / H,
        first: rects[0].left, width: rects[0].width, span: rects[0].width + 14 };

      var poses = items.map(function (it, i) {
        var r = rects[i], o = (band ? sweep : curl)(g, it, i, r, pos), k = o.k, arc = band ? 0 : Math.sin(k * Math.PI);
        it.li.classList.toggle("is-set", k === 1);
        o.it = it; o.show = o.on && k < 1 && !!it.tex; o.ratio = r.width / r.height;
        o.x = mix(o.x, r.left + r.width / 2 - W / 2, k); o.y = mix(o.y, r.top + r.height / 2 - H / 2, k); o.z = mix(o.z, 0, k) + arc * g.D * 0.1;
        o.a = mix(o.a, band ? 0 : it.base, k); o.w = mix(o.w, r.width, k); o.h = mix(o.h, r.height, k); o.l = mix(o.l, 1, k);
        /* desenfoque: cuánto avanzó la pieza sobre su propio plano desde el cuadro anterior */
        var mx = 0, my = 0;
        if (it.old && !jump) {
          var f = 1.5 * 16.7 / dt * (1 - k * k * k);
          mx = Math.abs((o.x - it.old.x) * Math.cos(o.a) - (o.z - it.old.z) * Math.sin(o.a)) / o.w * f;
          my = Math.abs(o.y - it.old.y) / o.h * f;
        }
        it.mx = mix(it.mx, Math.min(0.4, mx), 0.5); it.my = mix(it.my, Math.min(0.25, my), 0.5);
        it.old = { x: o.x, y: o.y, z: o.z };
        return o;
      });
      var any = poses.some(function (o) { return o.show; });
      fly(any);
      if (band) {
        var want = poses.every(function (o) { return o.k === 1; }) ? 1 : 0;
        bow = want ? Math.min(1, bow + dt / 700) : 0;
        wheel(g, rects);
      }
      if (!any && !dirty && !moving) return;

      var live = false;
      items.forEach(function (it, i) { // video en marcha: la mitad en cada cuadro
        if (!it.video || !poses[i].show || it.el.readyState < 2 || it.el.paused) return;
        live = true;
        if (i % 2 === tick % 2 && it.el.currentTime !== it.time) {
          it.time = it.el.currentTime; upload(it, it.el, it.el.videoWidth / it.el.videoHeight);
        }
      });
      var trail = items.some(function (it) { return it.mx + it.my > 0.002; });
      if (!dirty && !moving && !live && !trail) return; // quieto: no gasta batería
      dirty = false;

      var w = Math.round(W * dpr), hh = Math.round(H * dpr);
      if (canvas.width !== w || canvas.height !== hh) { canvas.width = w; canvas.height = hh; gl.viewport(0, 0, w, hh); }
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform2f(U.v, W, H); gl.uniform1f(U.d, g.D);
      poses.filter(function (o) { return o.show; }).sort(function (p, q) { return p.z - q.z; }).forEach(function (o) { // de atrás hacia adelante
        var f = o.ratio / o.it.ratio, k = 1 - o.k; // mismo recorte que object-fit: cover
        gl.uniform3f(U.c, o.x, o.y, o.z); gl.uniform3f(U.r, o.a, o.tx * k, o.tz * k); gl.uniform2f(U.s, o.w, o.h);
        gl.uniform2f(U.o, Math.min(1, f), Math.min(1, 1 / f)); gl.uniform2f(U.m, o.it.mx, o.it.my);
        gl.uniform1f(U.b, k / o.R); gl.uniform1f(U.l, o.l);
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
  var start = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { start.unobserve(e.target); build(e.target); } });
  }, { rootMargin: "80% 0px" });
  Array.prototype.forEach.call(document.querySelectorAll(".rulo"), function (box) { box.classList.add("is-on"); start.observe(box); });
})();
