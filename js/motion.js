"use strict";
/* Animaciones de texto y de scroll.
   - Títulos: se escriben letra por letra la primera vez que entran en pantalla.
   - Piezas: aparecen de a una, escalonadas, al hacer scroll.
   Cada elemento se anima una sola vez y después queda como estaba en el HTML.
   Los movimientos atados al scroll están en css/styles.css. Con movimiento reducido no se anima nada. */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !("IntersectionObserver" in window)) return;

  function all(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  /* ---------- escritura ---------- */
  /* separa el texto en letras sin tocar las etiquetas internas; el lugar ya queda reservado, así nada se corre */
  function prepare(el) {
    var walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [], n;
    while ((n = walker.nextNode())) if (n.data.trim()) nodes.push(n);
    var job = { el: el, chars: [], parts: [], heading: /^H\d$/.test(el.tagName) };
    if (job.heading) el.setAttribute("aria-label", el.textContent.trim());
    nodes.forEach(function (node) {
      var box = document.createDocumentFragment(), made = [];
      Array.from(node.data).forEach(function (ch) {
        var s = document.createElement("span");
        s.className = "ch"; s.textContent = ch;
        box.appendChild(s); made.push(s); job.chars.push(s);
      });
      job.parts.push({ text: node, spans: made });
      node.parentNode.replaceChild(box, node);
    });
    return job;
  }
  /* devuelve los textos originales */
  function restore(job) {
    job.parts.forEach(function (p) {
      p.spans[0].parentNode.insertBefore(p.text, p.spans[0]);
      p.spans.forEach(function (s) { s.parentNode.removeChild(s); });
    });
    if (job.heading) job.el.removeAttribute("aria-label");
  }
  function type(job, done) {
    var n = job.chars.length, total = Math.min(1500, Math.max(420, n * 42)), shown = 0, t0 = 0, caret = null;
    requestAnimationFrame(function tick(now) {
      if (!t0) t0 = now;
      var goal = Math.min(n, Math.ceil((now - t0) / total * n));
      while (shown < goal) job.chars[shown++].classList.add("is-on");
      var last = job.chars[Math.max(0, shown - 1)];
      if (last !== caret) {
        if (caret) caret.classList.remove("is-caret");
        last.classList.add("is-caret"); caret = last;
      }
      if (shown < n) { requestAnimationFrame(tick); return; }
      if (done) done();
      setTimeout(function () { restore(job); }, 700); // el cursor se queda un momento al final
    });
  }

  /* portada: primero el título, después la bajada */
  var title = document.querySelector(".hero__title"), tag = document.querySelector(".hero__tag");
  if (title && tag) {
    var a = prepare(title), b = prepare(tag);
    setTimeout(function () { type(a, function () { type(b); }); }, 250);
  }

  var jobs = new Map();
  var ioType = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      ioType.unobserve(e.target);
      type(jobs.get(e.target)); jobs.delete(e.target);
    });
  }, { rootMargin: "0px 0px -8% 0px", threshold: 0.3 });
  all(".band__title, .work__title, .sub, .sec-head h2, .about__lead, .skills__h, .si-h, .contact__big").forEach(function (el) {
    jobs.set(el, prepare(el)); ioType.observe(el);
  });

  /* ---------- entradas al hacer scroll ---------- */
  var RISE = ".hero__foot > *, .work-index li, .work__body > *, .live, .clips__bar, .clip, .meta > div, .piece__txt > p:not(.mono), " +
    ".about__txt > :not(.about__lead):not(.tags), .tags li, .apps li, .si-lead, .si-hint, .plan, .practical > div, " +
    ".contact__lead, .contact__actions, .info__row";
  var WIPE = ".posters li, .piece__img, .folleto li, .renders li, .about__photo"; // imágenes: se descubren de abajo hacia arriba

  var ioIn = new IntersectionObserver(function (es) {
    var i = 0;
    es.forEach(function (e) {
      if (!e.isIntersecting) return;
      ioIn.unobserve(e.target);
      e.target.style.animationDelay = Math.min(i++, 7) * 70 + "ms"; // las que entran juntas salen escalonadas
      e.target.classList.add("is-in");
    });
  }, { rootMargin: "0px 0px -7% 0px" });

  function clean(e) {
    var el = e.target;
    if (e.animationName !== "rise" && e.animationName !== "wipe") return;
    el.classList.remove("rv", "rv--wipe", "is-in"); el.style.animationDelay = "";
  }
  function reveal(sel, wipe) {
    all(sel).forEach(function (el) {
      el.classList.add("rv"); if (wipe) el.classList.add("rv--wipe");
      ioIn.observe(el);
    });
  }
  document.addEventListener("animationend", clean);
  reveal(RISE, false); reveal(WIPE, true);
})();
