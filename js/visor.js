"use strict";
/* Visor: amplía afiches, folletos y renders sin salir de la página.
   Cada imagen ya es un enlace a su versión grande: sin JavaScript se abre igual.
   Flechas del teclado o deslizar para pasar de pieza; Escape o clic afuera para cerrar. */
(function () {
  var links = Array.prototype.slice.call(document.querySelectorAll("a.zoom"));
  if (!links.length || typeof HTMLDialogElement !== "function") return;

  var box = document.createElement("dialog");
  box.className = "visor";
  box.setAttribute("aria-label", "Pieza ampliada");
  function make(tag, cls, text, act) {
    var el = document.createElement(tag);
    el.className = cls;
    if (text) el.textContent = text;
    if (act) { el.type = "button"; el.setAttribute("data-do", act); }
    return el;
  }
  var top = make("div", "visor__bar"), bottom = make("div", "visor__bar");
  var img = make("img", "visor__img"), count = make("p", "visor__n mono");
  count.setAttribute("aria-live", "polite"); img.alt = "";
  top.append(count, make("button", "copy", "Cerrar", "close"));
  bottom.append(make("button", "copy", "Anterior", "prev"), make("button", "copy", "Siguiente", "next"));
  box.append(top, img, bottom);
  document.body.appendChild(box);

  var set = [], at = 0, startX = null;

  function show(i) {
    at = (i + set.length) % set.length;
    img.removeAttribute("src"); // evita ver la pieza anterior mientras carga la nueva
    img.alt = set[at].querySelector("img").alt;
    img.src = set[at].href;
    count.textContent = (at + 1) + " de " + set.length;
  }

  links.forEach(function (a) {
    a.addEventListener("click", function (e) {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return; // abrir en otra pestaña sigue funcionando
      e.preventDefault();
      var work = a.closest(".work");
      set = links.filter(function (l) { return l.closest(".work") === work; });
      show(set.indexOf(a));
      box.showModal();
    });
  });

  box.addEventListener("click", function (e) {
    var act = e.target.getAttribute("data-do");
    if (act === "prev") show(at - 1);
    else if (act === "next") show(at + 1);
    else if (act === "close" || e.target === box) box.close();
  });
  box.addEventListener("keydown", function (e) {
    if (e.key === "ArrowLeft") show(at - 1);
    if (e.key === "ArrowRight") show(at + 1);
  });
  img.addEventListener("touchstart", function (e) { startX = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
  img.addEventListener("touchend", function (e) {
    if (startX === null) return;
    var d = e.changedTouches[0].clientX - startX;
    startX = null;
    if (Math.abs(d) > 50) show(at + (d < 0 ? 1 : -1));
  });
  // al cerrar, el foco vuelve a la última pieza vista
  box.addEventListener("close", function () { set[at].focus(); });
})();
