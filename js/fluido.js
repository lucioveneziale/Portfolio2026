"use strict";
/* Scroll fluido y desenfoque leve de movimiento en toda la página.
   - La rueda del mouse avanza con inercia corta. Teclado, táctil, panel táctil y barra siguen siendo los del navegador.
   - Una sola capa (.estela) desenfoca en vertical según la velocidad: quieto o despacio, todo se lee nítido.
   - Mientras Afiches o Motion están fijos no actúa: esas piezas ya tienen su propio desenfoque.
   Solo con mouse; con movimiento reducido no se carga nada. */
(function () {
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches || !window.matchMedia("(hover: hover) and (pointer: fine)").matches) return;

  var root = document.documentElement, pos = 0, goal = 0, gliding = false, last = 0;

  /* ---------- rueda ---------- */
  function max() { return root.scrollHeight - window.innerHeight; }
  /* ¿hay algo adentro que se desplace por su cuenta en vertical? */
  function inner(el, dy) {
    for (; el && el !== document.body && el !== root; el = el.parentElement) {
      if (el.scrollHeight > el.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(el).overflowY) &&
        (dy < 0 ? el.scrollTop > 0 : el.scrollTop + el.clientHeight < el.scrollHeight - 1)) return true;
    }
    return false;
  }
  function glide(now) {
    if (!gliding) return;
    var dt = Math.min(50, now - last); last = now;
    pos += (goal - pos) * (1 - Math.exp(-dt / 105));
    if (Math.abs(goal - pos) < 0.5) { pos = goal; gliding = false; }
    window.scrollTo({ top: pos, behavior: "instant" });
    if (gliding) requestAnimationFrame(glide);
  }
  window.addEventListener("wheel", function (e) {
    if (e.defaultPrevented || e.ctrlKey || e.shiftKey || Math.abs(e.deltaX) > Math.abs(e.deltaY) || !e.deltaY) return;
    var dy = e.deltaMode === 1 ? e.deltaY * 36 : e.deltaMode === 2 ? e.deltaY * window.innerHeight * 0.9 : e.deltaY;
    if (!gliding && e.deltaMode === 0 && Math.abs(dy) < 50) return; // panel táctil: ya trae su inercia
    if (document.querySelector("dialog[open]") || inner(e.target, dy)) return;
    e.preventDefault();
    if (!gliding) { pos = goal = window.scrollY; last = performance.now(); gliding = true; requestAnimationFrame(glide); }
    goal = Math.max(0, Math.min(max(), goal + dy));
  }, { passive: false });
  /* cualquier otra forma de moverse manda */
  ["keydown", "pointerdown", "touchstart"].forEach(function (t) {
    window.addEventListener(t, function () { gliding = false; }, { passive: true, capture: true });
  });

  /* ---------- desenfoque ---------- */
  var NS = "http://www.w3.org/2000/svg", LEVELS = [0.8, 1.5, 2.2, 3, 3.8]; // px de desvío, solo en vertical
  var svg = document.createElementNS(NS, "svg");
  svg.setAttribute("class", "estela__svg"); svg.setAttribute("aria-hidden", "true");
  LEVELS.forEach(function (d, i) {
    var f = document.createElementNS(NS, "filter"), g = document.createElementNS(NS, "feGaussianBlur");
    f.setAttribute("id", "estela-" + (i + 1)); f.setAttribute("color-interpolation-filters", "sRGB"); // sin esto los grises viran al violeta
    g.setAttribute("stdDeviation", "0 " + d);
    f.append(g); svg.append(f);
  });
  var veil = document.createElement("div");
  veil.className = "estela"; veil.setAttribute("aria-hidden", "true");
  document.body.append(svg, veil);

  var pins = Array.prototype.slice.call(document.querySelectorAll(".rulo"));
  var y = window.scrollY, t = 0, speed = 0, level = 0, on = false;
  function pinned() {
    return pins.some(function (b) {
      if (!b.classList.contains("is-on")) return false;
      var r = b.getBoundingClientRect();
      return r.top < 74 && r.bottom - b.firstElementChild.offsetHeight > 70;
    });
  }
  function watch(now) {
    var dt = Math.max(8, now - t), v = Math.abs(window.scrollY - y) / dt * 16.7; // px por cuadro
    y = window.scrollY; t = now;
    speed += ((pinned() ? 0 : v) - speed) * 0.3;
    var next = speed < 7 ? 0 : Math.min(LEVELS.length, 1 + Math.floor((speed - 7) / 8));
    if (next !== level) { level = next; veil.setAttribute("data-n", level); }
    if (speed > 0.3) requestAnimationFrame(watch); else { on = false; speed = 0; if (level) { level = 0; veil.setAttribute("data-n", 0); } }
  }
  window.addEventListener("scroll", function () {
    if (on) return;
    on = true; t = performance.now(); requestAnimationFrame(watch);
  }, { passive: true });
})();
