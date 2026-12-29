"use strict";
/* Recorrido cinematográfico: las piezas forman un cilindro en 3D y el scroll mueve la cámara a su alrededor y adentro.
   Adaptado a WebGL sin dependencias de "Cinematic 3D Scroll Experiences" (Joseph Santamaría para Codrops, licencia MIT):
   https://github.com/JosephASG/codrops-cinematic-scroll-animations
   Uso: <div class="cine" data-from=".posters" data-rings="1"></div>, antes de la grilla de donde salen las piezas.
   Sin JavaScript, sin WebGL o con movimiento reducido no aparece y queda solo la grilla. */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;

  var VS = "attribute vec4 p;uniform mat4 m;uniform float a,y;varying vec2 t;" + // p: ángulo, altura, u, v
    "uniform float r;void main(){t=p.zw;gl_Position=m*vec4(cos(p.x+a)*r,p.y+y,sin(p.x+a)*r,1.);}";
  // por fuera del cilindro la imagen se vería espejada: se da vuelta según la cara
  var FS = "precision mediump float;uniform sampler2D s;uniform vec4 c;varying vec2 t;" +
    "void main(){gl_FragColor=c.a>0.?c:vec4(texture2D(s,vec2(gl_FrontFacing?t.x:1.-t.x,t.y)).rgb,1.);}";
  var R = 2.5, GAP = 0.035, SEG = 12, TURNS = 1.6;
  // recorrido de cámara del original: [duración, x, y, z]
  var PATH = [[0, 0, 0, 8], [1, 0, 5, 5], [1.6, 1.5, 2, 2], [3.5, 0.5, 0, 0.8], [1, -6, -1, 8]];
  var LEN = PATH.reduce(function (s, k) { return s + k[0]; }, 0);

  function cameraAt(p) {
    var t = p * LEN, i = 1;
    while (i < PATH.length - 1 && t > PATH[i][0]) t -= PATH[i++][0];
    var k = Math.min(1, t / PATH[i][0]), a = PATH[i - 1], b = PATH[i];
    k = k * k * (3 - 2 * k);
    return [1, 2, 3].map(function (n) { return a[n] + (b[n] - a[n]) * k; });
  }
  /* perspectiva × cámara mirando al centro */
  function matrix(e, aspect) {
    var f = 1 / Math.max(0.414, 0.315 / aspect), n = 0.1, far = 40; // en pantallas angostas abre el lente
    var d = Math.hypot(e[0], e[1], e[2]), z = [e[0] / d, e[1] / d, e[2] / d];
    var h = Math.hypot(z[0], z[2]), x = [z[2] / h, 0, -z[0] / h];
    var y = [z[1] * x[2], z[2] * x[0] - z[0] * x[2], -z[1] * x[0]];
    var A = (far + n) / (n - far), B = 2 * far * n / (n - far), out = [];
    for (var i = 0; i < 3; i++) out.push(x[i] * f / aspect, y[i] * f, z[i] * A, -z[i]);
    return out.concat([0, 0, -d * A + B, d]);
  }

  function build(track) {
    var list = track.parentNode.querySelector(track.getAttribute("data-from"));
    var rings = +track.getAttribute("data-rings") || 1;
    var stage = document.createElement("div"), canvas = document.createElement("canvas");
    var gl = canvas.getContext("webgl2", { antialias: true, alpha: true });
    if (!gl) return;
    var items = Array.prototype.map.call(list.children, function (li) {
      var media = li.querySelector("img,video");
      return { src: media.getAttribute("poster") || media.getAttribute("src"),
        ratio: media.getAttribute("width") / media.getAttribute("height"),
        name: li.querySelector("figcaption,.clip__t").textContent,
        open: li.querySelector(".zoom,.clip__btn") };
    });

    /* escena: el botón con el nombre abre la pieza que está al frente. Para teclado y lector de pantalla está la grilla */
    var label = document.createElement("button"), skip = document.createElement("button");
    stage.className = "cine__stage";
    label.className = "cine__name"; label.type = "button"; label.tabIndex = -1; label.setAttribute("aria-hidden", "true");
    skip.className = "copy"; skip.type = "button"; skip.textContent = track.getAttribute("data-skip");
    canvas.setAttribute("aria-hidden", "true");
    stage.append(canvas, label, skip); track.append(stage); track.classList.add("is-on");

    function shader(type, src) { var s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); return s; }
    var prog = gl.createProgram(), U = {};
    gl.attachShader(prog, shader(gl.VERTEX_SHADER, VS)); gl.attachShader(prog, shader(gl.FRAGMENT_SHADER, FS));
    gl.bindAttribLocation(prog, 0, "p"); gl.linkProgram(prog); gl.useProgram(prog);
    ["m", "a", "y", "r", "c"].forEach(function (n) { U[n] = gl.getUniformLocation(prog, n); });

    /* cada pieza ocupa el ancho que pide su proporción: no se recorta ninguna */
    var sum = items.reduce(function (s, it) { return s + it.ratio; }, 0);
    var H = (2 * Math.PI - GAP * items.length) * R / sum, data = [], at = 0;
    items.forEach(function (it) {
      var w = it.ratio * H / R;
      it.from = at; it.mid = at + w / 2; it.first = data.length / 4;
      for (var i = 0; i <= SEG; i++) { var k = i / SEG; data.push(at + w * k, H / 2, k, 0, at + w * k, -H / 2, k, 1); }
      at += w + GAP;
    });
    /* estelas: arcos finos que aparecen con la velocidad */
    var arcs = [];
    for (var j = 0; j < 12; j++) {
      arcs.push({ first: data.length / 4, y: (j < 6 ? 1 : -1) * (H * rings / 2 + 0.15 + Math.random() * 0.5), k: 1.2 + Math.random() });
      for (var q = 0; q <= 20; q++) data.push(j / 12 * 2 * Math.PI + 0.3 * q / 20, 0, 0, 0);
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 4, gl.FLOAT, false, 0, 0);
    gl.enable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    var dirty = true;
    items.forEach(function (it) {
      var im = new Image();
      im.onload = function () {
        it.tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, it.tex);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
        dirty = true;
      };
      im.src = it.src;
    });

    function progress() {
      var t = track.getBoundingClientRect(), top = parseFloat(getComputedStyle(stage).top) || 0;
      return Math.min(1, Math.max(0, (top - t.top) / (t.height - stage.offsetHeight)));
    }
    var cur = progress(), last = 0, visible = false, raf = 0, front = null, glow = 0, view = null, angle = 0;

    function frame(now) {
      raf = visible ? requestAnimationFrame(frame) : 0;
      var dt = Math.min(50, now - last), prev = cur; last = now;
      cur += (progress() - cur) * (1 - Math.exp(-dt / 160)); // el scroll llega con inercia
      var speed = Math.abs(cur - prev) / Math.max(1, dt);
      glow += (Math.min(0.9, speed * 4000) - glow) * 0.15;
      var w = Math.round(stage.clientWidth * Math.min(2, window.devicePixelRatio || 1));
      var h = Math.round(stage.clientHeight * Math.min(2, window.devicePixelRatio || 1));
      if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; gl.viewport(0, 0, w, h); dirty = true; }
      if (!dirty && Math.abs(cur - prev) < 1e-6 && glow < 0.005) return; // quieto: no gasta batería
      dirty = false;

      var eye = cameraAt(cur), spin = cur * TURNS * 2 * Math.PI + 0.5;
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
      gl.uniformMatrix4fv(U.m, false, matrix(eye, w / h));
      gl.uniform1f(U.r, R); gl.uniform4f(U.c, 0, 0, 0, 0);
      for (var n = 0; n < rings; n++) {
        gl.uniform1f(U.a, n % 2 ? -spin : spin); // los anillos giran en sentidos opuestos
        gl.uniform1f(U.y, ((rings - 1) / 2 - n) * (H + GAP * R));
        items.forEach(function (it) {
          if (!it.tex) return;
          gl.bindTexture(gl.TEXTURE_2D, it.tex); gl.drawArrays(gl.TRIANGLE_STRIP, it.first, (SEG + 1) * 2);
        });
      }
      gl.uniform1f(U.r, R + 0.8); gl.uniform4f(U.c, 0.93, 0.42, 0.5, Math.max(glow, 0.001));
      arcs.forEach(function (s) {
        gl.uniform1f(U.a, spin * s.k); gl.uniform1f(U.y, s.y); gl.drawArrays(gl.LINE_STRIP, s.first, 21);
      });

      view = matrix(eye, w / h); angle = spin;
      var best = pick(0, 0);
      if (best !== front) { front = best; label.textContent = best.name; }
    }

    /* la pieza que se ve más cerca de un punto de la pantalla (de -1 a 1): las de adelante tienen prioridad */
    function pick(px, py) {
      var best = null, min = 1e9;
      for (var n = 0; n < rings; n++) items.forEach(function (it) {
        var a = it.mid + (n % 2 ? -angle : angle), x = Math.cos(a) * R, z = Math.sin(a) * R;
        var y = ((rings - 1) / 2 - n) * (H + GAP * R);
        function clip(k) { return view[k] * x + view[4 + k] * y + view[8 + k] * z + view[12 + k]; }
        var d = clip(3);
        if (d <= 0) return;
        var s = Math.hypot((clip(0) / d - px) * canvas.width / canvas.height, clip(1) / d - py) + 0.06 * d;
        if (s < min) { min = s; best = it; }
      });
      return best || items[0];
    }

    label.addEventListener("click", function () { front.open.click(); });
    canvas.addEventListener("click", function (e) {
      if (view) pick(e.offsetX / canvas.clientWidth * 2 - 1, 1 - e.offsetY / canvas.clientHeight * 2).open.click();
    });
    skip.addEventListener("click", function () { list.scrollIntoView(); });
    new IntersectionObserver(function (es) {
      visible = es[es.length - 1].isIntersecting;
      if (visible && !raf) { dirty = true; last = performance.now(); raf = requestAnimationFrame(frame); }
    }).observe(stage);
  }

  /* se arma recién cuando se abre la sección y está por entrar en pantalla */
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { io.unobserve(e.target); build(e.target.querySelector(".cine")); } });
  }, { rootMargin: "50% 0px" });
  Array.prototype.forEach.call(document.querySelectorAll(".cine"), function (t) { io.observe(t.parentNode); }); // el recorrido nace oculto: se mira su contenedor
})();
