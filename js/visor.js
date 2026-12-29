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
  box.innerHTML =
    '<div class="visor__bar"><p class="visor__n mono" aria-live="polite"></p><button class="copy" type="button" data-do="close">Cerrar</button></div>' +
    '<img class="visor__img" alt="">' +
    '<div class="visor__bar"><button class="copy" type="button" data-do="prev">Anterior</button><button class="copy" type="button" data-do="next">Siguiente</button></div>';
  document.body.appendChild(box);

  var img = box.querySelector("img"), count = box.querySelector(".visor__n");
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
