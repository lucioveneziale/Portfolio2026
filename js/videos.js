"use strict";
/* Videos: sin JavaScript quedan los controles nativos del navegador.
   Con JavaScript, al llegar a la sección se mueve una vista previa muda y liviana (prev-*.webm),
   solo la de los videos que están en pantalla. El video completo, con sonido, se carga al hacer clic. */
(function () {
  var list = document.querySelector(".clips");
  if (!list) return;
  var clips = Array.prototype.slice.call(list.querySelectorAll("video"));
  var SOUND = "M2 6h3l4-3.5v11L5 10H2zM11 5.2a4 4 0 0 1 0 5.6M12.8 3a7 7 0 0 1 0 10", PLAY = "M4 2.5v11l9-5.5z";
  // con movimiento reducido o ahorro de datos, las vistas previas arrancan en pausa
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var paused = calm ||
    !!(navigator.connection && navigator.connection.saveData);
  var active = null, flying = false; // flying: los videos giran en el rulo de js/cine.js

  function play(v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }

  function preview(c) {
    if (paused || !(c.visible || flying) || c === active) return;
    if (!c.loaded) {
      c.loaded = true; c.v.src = c.v.getAttribute("data-preview");
      // cada uno arranca en un segundo al azar
      c.v.addEventListener("loadedmetadata", function () {
        if (c !== active && isFinite(c.v.duration)) c.v.currentTime = Math.random() * c.v.duration * 0.9;
      }, { once: true });
    }
    play(c.v);
  }
  /* vuelve de video completo a vista previa */
  function release(c) {
    if (active === c) active = null;
    c.v.pause(); c.v.controls = false; c.v.muted = true; c.v.loop = true; c.loaded = false;
    c.v.removeAttribute("src"); c.v.load();
    c.box.classList.remove("is-on"); c.btn.hidden = false;
    preview(c);
  }
  function open(c) {
    if (active) release(active);
    active = c;
    c.v.pause(); c.v.src = c.full; c.v.loop = false; c.v.muted = false; c.v.controls = true;
    c.box.classList.add("is-on"); c.btn.hidden = true;
    play(c.v); c.v.focus({ preventScroll: true });
    c.box.style.transform = "";
    // al reproducirse crece: se centra cuando terminó
    setTimeout(function () { if (active === c) c.box.scrollIntoView({ block: "center", inline: "center" }); }, 420);
  }

  var items = clips.map(function (v) {
    var silent = v.hasAttribute("data-silent"), btn = document.createElement("button");
    var c = { v: v, box: v.parentNode, btn: btn, full: v.getAttribute("src"), visible: false, loaded: false };
    btn.type = "button"; btn.className = "clip__btn";
    btn.setAttribute("aria-label", (silent ? "Ver completo: " : "Ver completo con sonido: ") + v.getAttribute("aria-label"));
    var NS = "http://www.w3.org/2000/svg", svg = document.createElementNS(NS, "svg"), path = document.createElementNS(NS, "path");
    svg.setAttribute("viewBox", "0 0 16 16"); svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", silent ? PLAY : SOUND); svg.appendChild(path); btn.appendChild(svg);
    v.controls = false; v.muted = true; v.loop = true; v.removeAttribute("src"); v.load();
    c.box.appendChild(btn);
    btn.addEventListener("click", function () { open(c); });
    v.addEventListener("ended", function () { if (active === c) release(c); });
    return c;
  });

  /* pausa general de las vistas previas */
  var bar = document.createElement("div"), toggle = document.createElement("button"), note = document.createElement("p");
  bar.className = "clips__bar"; toggle.type = "button"; toggle.className = "copy";
  note.textContent = "Tocá un video para verlo completo con sonido.";
  function label() { toggle.textContent = paused ? "Mover las vistas previas" : "Pausar las vistas previas"; }
  toggle.addEventListener("click", function () {
    paused = !paused; label();
    items.forEach(function (c) { if (c === active) return; if (paused) c.v.pause(); else preview(c); });
  });
  label();

  /* la tira se mueve con botones y arrastrando con el mouse; con el dedo o el teclado ya lo hace el navegador */
  var tools = document.createElement("div"); tools.className = "clips__tools";
  [["←", "Videos anteriores", -1], ["→", "Videos siguientes", 1]].forEach(function (d) {
    var b = document.createElement("button");
    b.type = "button"; b.className = "copy"; b.textContent = d[0]; b.setAttribute("aria-label", d[1]);
    b.addEventListener("click", function () { list.scrollBy({ left: d[2] * (list.children[0].offsetWidth + 14), behavior: calm ? "auto" : "smooth" }); });
    tools.appendChild(b);
  });
  tools.appendChild(toggle);
  var from = null, moved = false;
  list.addEventListener("pointerdown", function (e) {
    moved = false;
    if (e.pointerType === "mouse" && e.button === 0 && !e.target.closest(".clip__box.is-on, summary")) from = { x: e.clientX, left: list.scrollLeft };
  });
  window.addEventListener("pointermove", function (e) {
    if (!from) return;
    if (!moved && Math.abs(e.clientX - from.x) > 6) { moved = true; list.classList.add("is-drag"); }
    if (moved) list.scrollLeft = from.left - (e.clientX - from.x);
  });
  function drop() { from = null; list.classList.remove("is-drag"); }
  window.addEventListener("pointerup", drop); window.addEventListener("pointercancel", drop);
  list.addEventListener("click", function (e) { if (moved) { e.preventDefault(); e.stopPropagation(); moved = false; } }, true); // arrastrar no abre el video

  bar.appendChild(note); bar.appendChild(tools); list.parentNode.insertBefore(bar, list);

  list.addEventListener("rulo", function (e) {
    flying = e.detail;
    items.forEach(function (c) { if (c === active) return; if (flying || c.visible) preview(c); else c.v.pause(); });
  });

  if (!("IntersectionObserver" in window)) return;
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      var c = items[clips.indexOf(e.target)];
      c.visible = e.isIntersecting;
      if (c.visible) preview(c); else if (!flying) c.v.pause();
    });
  }, { threshold: 0.25 });
  clips.forEach(function (v) { io.observe(v); });
})();
