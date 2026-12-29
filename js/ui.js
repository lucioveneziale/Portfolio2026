"use strict";
/* Interfaz: cabecera, enlace activo, texto que se codifica y botones de copiar. */
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var nav = document.getElementById("nav");

  /* menú de pantallas chicas: se cierra al elegir una sección */
  var menu = document.getElementById("menu");
  menu.addEventListener("click", function (e) {
    if (e.target.closest("a") && menu.hidePopover && menu.matches(":popover-open")) menu.hidePopover();
  });

  /* secciones desplegables: un enlace a una sección también la abre */
  function openFor(hash) {
    var t = hash.length > 1 && document.getElementById(hash.slice(1));
    if (t && t.matches("details")) t.open = true;
  }
  document.addEventListener("click", function (e) {
    var a = e.target.closest('a[href^="#"]');
    if (a) openFor(a.getAttribute("href"));
  });
  openFor(location.hash);
  /* al abrir, la sección sube a su lugar; al cerrar desde el medio, se vuelve a su portada */
  Array.prototype.forEach.call(document.querySelectorAll(".fold > summary"), function (s) {
    s.addEventListener("click", function () {
      var d = s.parentNode;
      requestAnimationFrame(function () {
        if (d.open || d.getBoundingClientRect().top < 72) d.scrollIntoView({ behavior: d.open ? "auto" : "instant" });
      });
    });
  });

  /* cabecera sólida al bajar + enlace activo (aria-current) */
  var links = Array.prototype.slice.call(document.querySelectorAll(".nav__list a"));
  var secs = links.map(function (a) { return document.getElementById(a.getAttribute("data-sec")); });
  function onScroll() {
    nav.classList.toggle("is-scrolled", window.scrollY > window.innerHeight * 0.5);
    var y = window.innerHeight * 0.35, cur = links[0];
    secs.forEach(function (s, i) { if (s && s.getBoundingClientRect().top <= y) cur = links[i]; });
    links.forEach(function (l) {
      if (l === cur) l.setAttribute("aria-current", "location"); else l.removeAttribute("aria-current");
    });
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* texto que se codifica al entrar en pantalla */
  var GL = "!<>-_\\/[]{}—=+*^?#01";
  function scramble(el) {
    var final = el.getAttribute("data-final") || el.textContent;
    el.setAttribute("data-final", final);
    var f = 0, n = final.length;
    (function tick() {
      f++;
      el.textContent = final.split("").map(function (ch, i) {
        return ch === " " ? " " : (i < f / 1.6 ? ch : GL.charAt(Math.floor(Math.random() * GL.length)));
      }).join("");
      if (f / 1.6 < n) requestAnimationFrame(tick); else el.textContent = final;
    })();
  }

  if (!reduce && "IntersectionObserver" in window) {
    var ioScr = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { scramble(e.target); ioScr.unobserve(e.target); } });
    }, { threshold: 0.6 });
    Array.prototype.forEach.call(document.querySelectorAll("[data-scramble]"), function (el) { ioScr.observe(el); });
  }

  /* copiar datos de contacto */
  Array.prototype.forEach.call(document.querySelectorAll("[data-copy]"), function (b) {
    b.addEventListener("click", function () {
      var v = b.getAttribute("data-copy");
      function done(msg) { b.textContent = msg; setTimeout(function () { b.textContent = "Copiar"; }, 1600); }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(v).then(function () { done("Copiado"); }, function () { fallback(); });
      } else { fallback(); }
      function fallback() {
        var target = b.previousElementSibling, sel = window.getSelection(), rg = document.createRange();
        rg.selectNodeContents(target); sel.removeAllRanges(); sel.addRange(rg); done("Seleccionado");
      }
    });
  });
})();
