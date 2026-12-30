/* Buscador de precios. Las listas se guardan en este navegador (IndexedDB). */
(function () {
  'use strict';

  var AUMENTO = 90;      // porcentaje que se suma al precio de lista
  var POR_PAGINA = 40;   // resultados que se dibujan por vez

  var $ = function (id) { return document.getElementById(id); };
  var listas = [], encontrados = [], mostrados = 0, db = null, cargando = false, reemplazar = null, espera;

  /* ---------- Guardado ---------- */
  function abrirBase() {
    return new Promise(function (ok, mal) {
      var p = indexedDB.open('ferreteria-el-triangulo', 1);
      p.onupgradeneeded = function () { p.result.createObjectStore('listas', { keyPath: 'id' }); };
      p.onsuccess = function () { ok(p.result); };
      p.onerror = function () { mal(p.error); };
    });
  }
  function operar(modo, accion) {
    return new Promise(function (ok, mal) {
      if (!db) return mal(new Error('sin base'));
      var t = db.transaction('listas', modo), pedido = accion(t.objectStore('listas'));
      t.oncomplete = function () { ok(pedido.result); };
      t.onerror = t.onabort = function () { mal(t.error); };
    });
  }
  function guardar(l) {
    return operar('readwrite', function (s) { return s.put(l); }).catch(function () {
      aviso('No se pudo guardar «' + l.nombre + '» en este equipo. Vas a poder usarla ahora, pero no va a quedar al cerrar la página.', 'error');
    });
  }

  /* ---------- Utilidades ---------- */
  function nodo(tag, clase, texto) {
    var n = document.createElement(tag);
    if (clase) n.className = clase;
    if (texto != null) n.textContent = texto;
    return n;
  }
  function boton(texto, clase, alTocar) {
    var b = nodo('button', 'boton ' + clase, texto);
    b.type = 'button'; b.onclick = alTocar;
    return b;
  }
  var formato = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  function plata(n, dolar) { return (dolar ? 'US$ ' : '$ ') + formato.format(n); }
  function miles(n) { return n.toLocaleString('es-AR'); }
  function conAumento(p) { return Math.round(p * (100 + AUMENTO)) / 100; }
  function aviso(texto, clase) {
    var n = nodo('div', 'aviso ' + (clase || ''), texto);
    $('avisos').appendChild(n);
    return n;
  }

  /* ---------- Búsqueda ---------- */
  var VACIAS = /^(de|del|la|el|los|las|para|con|por|un|una|y)$/;

  function palabras(q) {
    var todas = [];
    normalizar(q).split(' ').forEach(function (t) {
      var m = /^(\d[\d.\/]*)([a-z]+)$/.exec(t);       // "20mm" encuentra también "20 mm"
      if (m) todas.push(m[1], m[2]); else if (t) todas.push(t);
    });
    var utiles = todas.filter(function (t) { return !VACIAS.test(t); });
    return (utiles.length ? utiles : todas).map(function (t) {   // plurales
      return /^[a-z]{5,}$/.test(t) ? t.replace(/e?s$/, '') : t;
    });
  }
  function esDigito(c) { return c >= '0' && c <= '9'; }

  // Las medidas se comparan enteras: "20" no trae "200" y "1/2" no trae "11/2"
  function tieneMedida(n, t) {
    var i = -1;
    while ((i = n.indexOf(t, i + 1)) >= 0) {
      var a = n.charAt(i - 1), f = i + t.length, d = n.charAt(f);
      if (esDigito(a) || ((a === '/' || a === '.') && esDigito(n.charAt(i - 2)))) continue;
      if (esDigito(t.charAt(t.length - 1)) && (esDigito(d) || ((d === '/' || d === '.') && esDigito(n.charAt(f + 1))))) continue;
      return true;
    }
    return false;
  }

  function filtrar(ps, exacto) {
    var r = [];
    listas.forEach(function (l) {
      for (var i = 0; i < l.items.length; i++) {
        var it = l.items[i], ok = true;
        for (var k = 0; k < ps.length && ok; k++)
          ok = exacto && esDigito(ps[k].charAt(0)) ? tieneMedida(it.n, ps[k]) : it.n.indexOf(ps[k]) >= 0;
        if (!ok) continue;
        var sel = l.grupos[it.g].sel;
        r.push({ it: it, l: l, precio: it.p[sel], dolar: !!(it.u & (1 << sel)) });
      }
    });
    return r;
  }

  function buscar() {
    var q = $('q').value, ps = palabras(q);
    $('limpiar').hidden = !q;
    $('resultados').textContent = '';
    $('mas').hidden = true;
    encontrados = []; mostrados = 0;
    if (!ps.length) {
      var total = listas.reduce(function (s, l) { return s + l.items.length; }, 0);
      $('resumen').textContent = 'Tenés ' + miles(total) + ' productos cargados. Escribí arriba para buscar.';
      return;
    }
    encontrados = filtrar(ps, true);
    if (!encontrados.length) encontrados = filtrar(ps, false);
    // Más barato primero; los precios en dólares y los que no tienen precio, al final
    function orden(x) { return x.precio == null ? 2 : x.dolar ? 1 : 0; }
    encontrados.sort(function (a, b) { return orden(a) - orden(b) || a.precio - b.precio; });
    var n = encontrados.length;
    $('resumen').textContent = n
      ? miles(n) + (n === 1 ? ' resultado.' : ' resultados, del más barato al más caro.')
      : 'No encontré «' + q.trim() + '». Probá con menos palabras o revisá cómo está escrito.';
    mostrar();
  }

  function parte(titulo, valor, clase) {
    var d = nodo('div', clase);
    d.appendChild(nodo('small', '', titulo));
    d.appendChild(document.createTextNode(valor));
    return d;
  }

  function mostrar() {
    var caja = document.createDocumentFragment();
    encontrados.slice(mostrados, mostrados + POR_PAGINA).forEach(function (x) {
      var li = nodo('li'), info = nodo('div', 'info'), origen = nodo('div', 'origen');
      info.appendChild(nodo('div', 'producto', x.it.d));
      origen.appendChild(nodo('b', '', '(Lista: ' + x.l.nombre + ')'));
      var detalle = [];
      if (x.it.c && x.it.c !== x.it.d) detalle.push('Cód. ' + x.it.c);
      if (x.it.s) detalle.push(x.it.s);
      if (detalle.length) origen.appendChild(document.createTextNode(' ' + detalle.join(' · ')));
      info.appendChild(origen);
      li.appendChild(info);

      var c = nodo('div', 'cuenta');
      if (x.precio == null) c.textContent = 'Sin precio en la lista';
      else {
        c.appendChild(parte('Precio de lista', plata(x.precio, x.dolar)));
        c.appendChild(nodo('span', 'signo', '+ ' + AUMENTO + '% ='));
        c.appendChild(parte('Precio final', plata(conAumento(x.precio), x.dolar), 'final'));
      }
      li.appendChild(c);
      caja.appendChild(li);
    });
    $('resultados').appendChild(caja);
    mostrados = Math.min(mostrados + POR_PAGINA, encontrados.length);
    $('mas').hidden = mostrados >= encontrados.length;
  }

  /* ---------- Carga de Excel ---------- */
  function leer(archivo) {
    return new Promise(function (ok) {
      var fr = new FileReader();
      fr.onerror = function () { ok({ error: 'no se pudo abrir. Si está abierto en Excel, cerralo y probá de nuevo.' }); };
      fr.onload = function () {
        var w = new Worker('lector.js?v=1');
        w.onmessage = function (e) { w.terminate(); ok(e.data); };
        w.onerror = function () { w.terminate(); ok({ error: 'no se pudo leer. Revisá la conexión a internet y probá de nuevo.' }); };
        w.postMessage({ buffer: fr.result, nombre: archivo.name }, [fr.result]);
      };
      fr.readAsArrayBuffer(archivo);
    });
  }

  function cargar(archivos, destino) {
    archivos = Array.prototype.slice.call(archivos).filter(function (a) { return a.name.indexOf('~$') !== 0; });
    if (!archivos.length || cargando) return Promise.resolve();
    cargando = true;
    ver('listas');
    $('avisos').textContent = '';
    window.scrollTo(0, 0);
    var progreso = aviso(''), bien = 0, revisar = 0;

    return archivos.reduce(function (antes, a, i) {
      return antes.then(function () {
        progreso.textContent = 'Leyendo ' + (i + 1) + ' de ' + archivos.length + ': ' + a.name + '…';
        if (!/\.(xlsx|xls|xlsm|xlsb|csv|ods)$/i.test(a.name)) {
          aviso('«' + a.name + '» no es un Excel, así que no se cargó.', 'error');
          return;
        }
        return leer(a).then(function (r) {
          if (r.error) { aviso('«' + a.name + '» ' + r.error, 'error'); return; }
          var vieja = destino || listas.filter(function (l) { return l.archivo.toLowerCase() === a.name.toLowerCase(); })[0];
          var l = {
            id: vieja ? vieja.id : Date.now() + '-' + i + '-' + Math.random().toString(36).slice(2, 8),
            nombre: vieja ? vieja.nombre : a.name.replace(/\.[^.]+$/, '').replace(/_/g, ' '),
            archivo: a.name, fecha: Date.now(), grupos: r.grupos, items: r.items
          };
          if (vieja) {   // respeta la columna de precio que ya se había elegido
            var elegidas = vieja.grupos.map(function (g) { return g.cols[g.sel]; });
            l.grupos.forEach(function (g) {
              g.cols.forEach(function (c, k) { if (g.cuenta[k] && elegidas.indexOf(c) >= 0) g.sel = k; });
            });
            listas[listas.indexOf(vieja)] = l;
          } else listas.push(l);
          bien++;
          if (l.grupos.some(function (g) { return opciones(g).length > 1; })) revisar++;
          return guardar(l);
        });
      });
    }, Promise.resolve()).then(function () {
      progreso.parentNode.removeChild(progreso);
      if (bien) {
        var n = aviso((bien === 1 ? 'Listo, se cargó 1 lista.' : 'Listo, se cargaron ' + bien + ' listas.') +
          (revisar ? ' Algunas tienen más de un precio: fijate abajo que esté elegido el correcto.' : ''), 'bien');
        n.appendChild(boton('Ir a buscar', '', function () { ver('buscar'); }));
        if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
      }
      cargando = false;
      dibujarListas();
    });
  }

  /* ---------- Mis listas ---------- */
  function opciones(g) {
    return g.cols.map(function (c, k) { return k; }).filter(function (k) { return g.cuenta[k] > 0; });
  }
  function ejemplo(l, gi) {
    var sel = l.grupos[gi].sel;
    for (var i = 0; i < l.items.length; i++) {
      var it = l.items[i];
      if (it.g === gi && it.p[sel] != null) return 'Ejemplo: ' + it.d + ' → ' + plata(it.p[sel], it.u & (1 << sel));
    }
    return '';
  }

  function dibujarListas() {
    $('cant-listas').textContent = listas.length ? '(' + listas.length + ')' : '';
    var caja = $('listas');
    caja.textContent = '';
    listas.forEach(function (l) {
      var li = nodo('li');
      li.appendChild(nodo('div', 'lista-nombre', l.nombre));
      li.appendChild(nodo('div', 'origen', miles(l.items.length) + (l.items.length === 1 ? ' producto' : ' productos') + ' · Cargada el ' + new Date(l.fecha).toLocaleDateString('es-AR')));

      l.grupos.forEach(function (g, gi) {
        var ops = opciones(g);
        if (!ops.length) return;
        var d = nodo('div', 'columna'), ej = nodo('div', 'origen', ejemplo(l, gi));
        if (ops.length > 1) {
          var et = nodo('label', '', '¿Qué precio usamos?'), s = nodo('select');
          s.id = 'col-' + l.id + '-' + gi; et.htmlFor = s.id;
          ops.forEach(function (k) {
            var o = nodo('option', '', g.cols[k].toUpperCase());
            o.value = k; o.selected = k === g.sel;
            s.appendChild(o);
          });
          s.onchange = function () { g.sel = Number(s.value); ej.textContent = ejemplo(l, gi); guardar(l); };
          d.appendChild(et); d.appendChild(s);
        } else d.appendChild(nodo('div', '', 'Precio tomado de: ' + g.cols[g.sel].toUpperCase()));
        d.appendChild(ej);
        li.appendChild(d);
      });

      var ac = nodo('div', 'acciones');
      ac.appendChild(boton('Actualizar precios', 'claro', function () {
        if (cargando) return;
        reemplazar = l; $('archivos').multiple = false; $('archivos').click();
      }));
      ac.appendChild(boton('Cambiar nombre', 'claro', function () {
        var n = prompt('Nombre de la lista:', l.nombre);
        if (n && n.trim()) { l.nombre = n.trim(); guardar(l); dibujarListas(); }
      }));
      ac.appendChild(boton('Borrar', 'claro borrar', function () {
        if (cargando || !confirm('¿Borrar la lista «' + l.nombre + '»? Tu archivo de Excel no se toca.')) return;
        operar('readwrite', function (s) { return s.delete(l.id); }).catch(function () {});
        listas.splice(listas.indexOf(l), 1);
        $('avisos').textContent = '';
        dibujarListas();
      }));
      li.appendChild(ac);
      caja.appendChild(li);
    });
  }

  /* ---------- Navegación y eventos ---------- */
  function ver(cual) {
    if (cual === 'buscar' && !listas.length) {
      cual = 'listas';
      $('avisos').textContent = '';
      aviso('Primero cargá tus listas de precios. Después vas a poder buscar.');
    }
    ['buscar', 'listas'].forEach(function (v) {
      $('vista-' + v).hidden = v !== cual;
      if (v === cual) $('ir-' + v).setAttribute('aria-current', 'page');
      else $('ir-' + v).removeAttribute('aria-current');
    });
    if (cual === 'buscar') { buscar(); $('q').focus(); }
    else dibujarListas();
  }

  $('ir-buscar').onclick = function () { ver('buscar'); };
  $('ir-listas').onclick = function () { ver('listas'); };
  $('mas').onclick = mostrar;
  $('limpiar').onclick = function () { $('q').value = ''; buscar(); $('q').focus(); };
  $('q').oninput = function () { clearTimeout(espera); espera = setTimeout(buscar, 180); };
  $('q').onkeydown = function (e) {
    if (e.key === 'Enter') { clearTimeout(espera); buscar(); }
    if (e.key === 'Escape') $('limpiar').onclick();
  };
  $('elegir').onclick = function () { reemplazar = null; $('archivos').multiple = true; $('archivos').click(); };
  $('archivos').onchange = function () {
    var copia = Array.prototype.slice.call(this.files), destino = reemplazar;
    this.value = ''; reemplazar = null;
    cargar(copia, destino);
  };

  // Se puede soltar en cualquier parte de la página
  function traeArchivos(e) { return e.dataTransfer && Array.prototype.indexOf.call(e.dataTransfer.types, 'Files') >= 0; }
  document.addEventListener('dragover', function (e) { if (traeArchivos(e)) { e.preventDefault(); $('soltar').hidden = false; } });
  document.addEventListener('dragleave', function (e) { if (!e.relatedTarget) $('soltar').hidden = true; });
  document.addEventListener('drop', function (e) {
    if (!traeArchivos(e)) return;
    e.preventDefault(); $('soltar').hidden = true;
    cargar(e.dataTransfer.files);
  });

  abrirBase().then(function (b) {
    db = b;
    return operar('readonly', function (s) { return s.getAll(); });
  }).then(function (r) { listas = r.sort(function (a, b) { return a.nombre.localeCompare(b.nombre); }); })
    .catch(function () { aviso('Este navegador no deja guardar datos (¿ventana de incógnito?). Las listas se van a perder al cerrar.', 'error'); })
    .then(function () { dibujarListas(); ver(listas.length ? 'buscar' : 'listas'); });
})();
