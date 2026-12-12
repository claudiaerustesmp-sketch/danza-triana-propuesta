// Escuela de Danza Triana · mejoras progresivas.
// La web funciona sin JavaScript; este archivo añade menú, filtros, pestañas del
// horario, pasos y envío del formulario, y medición de eventos (inactiva por defecto).
(function () {
  "use strict";
  var raiz = document.documentElement;

  /* ---------- Medición de eventos ----------
     No envía nada salvo que se instale y autorice una herramienta de analítica
     (por ejemplo Plausible, que expone window.plausible). Nunca incluye datos personales. */
  function medir(nombre, props) {
    try {
      document.dispatchEvent(new CustomEvent("triana:evento", { detail: { nombre: nombre, props: props || {} } }));
      if (typeof window.plausible === "function") window.plausible(nombre, { props: props || {} });
    } catch (e) { /* la medición nunca debe romper la web */ }
  }
  document.addEventListener("click", function (e) {
    var el = e.target.closest("[data-evento]");
    if (el) medir(el.getAttribute("data-evento"), { origen: el.getAttribute("data-origen") || location.pathname });
  });

  /* ---------- Menú ---------- */
  var botonMenu = document.querySelector(".cabecera__menu");
  var menu = document.getElementById("menu");
  if (botonMenu && menu) {
    var abrir = function (si) {
      botonMenu.setAttribute("aria-expanded", String(si));
      menu.classList.toggle("abierto", si);
    };
    botonMenu.addEventListener("click", function () {
      var abierto = botonMenu.getAttribute("aria-expanded") === "true";
      abrir(!abierto);
      if (!abierto) { var primero = menu.querySelector("a"); if (primero) primero.focus(); }
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && menu.classList.contains("abierto")) { abrir(false); botonMenu.focus(); }
    });
    document.addEventListener("click", function (e) {
      if (menu.classList.contains("abierto") && !e.target.closest(".cabecera")) abrir(false);
    });
    document.querySelector(".cabecera").addEventListener("focusout", function (e) {
      if (menu.classList.contains("abierto") && e.relatedTarget && !e.relatedTarget.closest(".cabecera")) abrir(false);
    });
    window.matchMedia("(min-width: 80rem)").addEventListener("change", function (mq) { if (mq.matches) abrir(false); });
  }

  /* ---------- Chips de filtro ---------- */
  function chips(contenedor, alCambiar) {
    var botones = contenedor.querySelectorAll("[data-filtro-publico]");
    botones.forEach(function (b) {
      b.addEventListener("click", function () { marcar(botones, b.getAttribute("data-filtro-publico")); alCambiar(b.getAttribute("data-filtro-publico")); });
    });
    return botones;
  }
  function marcar(botones, valor) { botones.forEach(function (x) { x.setAttribute("aria-pressed", String(x.getAttribute("data-filtro-publico") === valor)); }); }
  function coincide(el, estado) {
    return (estado.publico === "todos" || el.dataset.publico === estado.publico) &&
      (!estado.disciplina || (el.dataset.disciplinas || "").split("|").indexOf(estado.disciplina) > -1) &&
      (!estado.grupo || (el.dataset.grupos || "").split("|").indexOf(estado.grupo) > -1);
  }

  /* ---------- Clases ---------- */
  var filtros = document.querySelector("[data-filtros]");
  if (filtros) {
    filtros.hidden = false;
    var estado = { publico: "todos", disciplina: "" };
    var selector = filtros.querySelector("[data-filtro-disciplina]");
    var recuento = filtros.querySelector("[data-recuento]");
    var vacio = document.querySelector("[data-vacio]");
    var aplicar = function () {
      var total = 0;
      document.querySelectorAll("[data-bloque]").forEach(function (bloque) {
        var visibles = 0;
        bloque.querySelectorAll(".tarjeta").forEach(function (t) { var ok = coincide(t, estado); t.hidden = !ok; if (ok) visibles++; });
        bloque.hidden = visibles === 0;
        total += visibles;
      });
      recuento.textContent = total === 1 ? "1 grupo" : total + " grupos";
      vacio.hidden = total > 0;
    };
    var botonesClases = chips(filtros, function (p) { estado.publico = p; aplicar(); medir("filtro", { tipo: "publico", valor: p, pagina: "clases" }); });
    selector.addEventListener("change", function () { estado.disciplina = selector.value; aplicar(); medir("filtro", { tipo: "estilo", valor: selector.value || "todos", pagina: "clases" }); });
    document.querySelector("[data-limpiar]").addEventListener("click", function () {
      estado = { publico: "todos", disciplina: "" }; selector.value = ""; marcar(botonesClases, "todos"); aplicar();
      var primero = filtros.querySelector("[data-filtro-publico]"); if (primero) primero.focus();
    });
    var hash = location.hash.replace("#", "");
    if (hash === "infantil" || hash === "adultos") { estado.publico = hash; marcar(botonesClases, hash); }
    aplicar();
  }

  /* ---------- Horario: filtros y pestañas de día en móvil ---------- */
  var semana = document.querySelector("[data-semana]");
  if (semana) {
    var fh = document.querySelector("[data-horario-filtros]");
    var pestanas = document.querySelector("[data-dias]");
    var tabs = Array.prototype.slice.call(pestanas.querySelectorAll("[role=tab]"));
    var paneles = Array.prototype.slice.call(semana.querySelectorAll("[data-dia-panel]"));
    var estadoH = { publico: "todos", disciplina: "", grupo: "" };
    var selH = fh.querySelector("[data-filtro-disciplina]");
    var selG = fh.querySelector("[data-filtro-grupo]");
    var agenda = document.querySelector("[data-agenda]");
    var vistas = document.querySelector("[data-vistas]");
    var aviso = document.querySelector("[data-filtro-activo]");
    var escritorio = window.matchMedia("(min-width: 64rem)");
    var vista = "agenda";
    try { vista = localStorage.getItem("triana-vista-horario") || "agenda"; } catch (e) {}
    var grupoInicial = new URLSearchParams(location.search).get("grupo");
    if (grupoInicial && selG.querySelector('option[value="' + grupoInicial + '"]')) { estadoH.grupo = grupoInicial; selG.value = grupoInicial; }
    var movil = window.matchMedia("(max-width: 47.99rem)");
    var activo = null;
    fh.hidden = false;

    var aplicarH = function () {
      paneles.forEach(function (panel) {
        var visibles = 0;
        panel.querySelectorAll(".sesion").forEach(function (s) { var ok = coincide(s, estadoH); s.hidden = !ok; if (ok) visibles++; });
        var dia = panel.getAttribute("data-dia-panel");
        panel.querySelector("[data-total]").textContent = visibles === 1 ? "1 clase" : visibles + " clases";
        panel.querySelector("[data-dia-vacio]").hidden = visibles > 0;
        panel.classList.toggle("dia--sin-clases", visibles === 0);
        var tab = pestanas.querySelector('[data-dia="' + dia + '"]');
        if (tab) { tab.querySelector("[data-num-dia]").textContent = visibles; tab.setAttribute("data-vacio", String(visibles === 0)); }
      });
      // En escritorio, los días sin resultados se ocultan; en móvil se mantiene el día elegido con su estado vacío
      paneles.forEach(function (p) { p.hidden = !movil.matches && p.classList.contains("dia--sin-clases"); });
      if (agenda) agenda.querySelectorAll(".bloque").forEach(function (b) { b.hidden = !coincide(b, estadoH); });
      if (aviso) {
        var op = estadoH.grupo ? selG.options[selG.selectedIndex] : null;
        aviso.textContent = op ? "Mostrando solo el horario de " + op.textContent : "";
      }
    };
    var ponerVista = function () {
      var agendaActiva = escritorio.matches && vista === "agenda";
      if (vistas) {
        vistas.hidden = !escritorio.matches;
        vistas.querySelectorAll("[data-vista]").forEach(function (b) { b.setAttribute("aria-pressed", String(b.getAttribute("data-vista") === vista)); });
      }
      if (agenda) agenda.hidden = !agendaActiva;
      semana.hidden = agendaActiva;
    };
    if (vistas) vistas.querySelectorAll("[data-vista]").forEach(function (b) {
      b.addEventListener("click", function () {
        vista = b.getAttribute("data-vista");
        try { localStorage.setItem("triana-vista-horario", vista); } catch (e) {}
        ponerVista(); medir("horario_vista", { vista: vista });
      });
    });
    escritorio.addEventListener("change", ponerVista);
    // Descarga en PDF: la semana completa o, con un grupo elegido, la hoja de ese grupo
    var pdf = document.querySelector("[data-pdf]");
    var ponerPdf = function () {
      if (!pdf) return;
      var op = selG && selG.value ? selG.selectedOptions[0] : null;
      pdf.href = pdf.getAttribute("data-base") + (op ? "-" + op.value : "") + ".pdf";
      pdf.querySelector("[data-pdf-texto]").textContent = op ? "Descargar en PDF el horario de " + op.textContent.trim() : "Descargar horario en PDF";
    };
    var seleccionar = function (dia, enfocar) {
      activo = dia;
      tabs.forEach(function (t) {
        var si = t.getAttribute("data-dia") === dia;
        t.setAttribute("aria-selected", String(si));
        t.tabIndex = si ? 0 : -1;
        if (si && enfocar) t.focus();
      });
      paneles.forEach(function (p) { p.classList.toggle("dia--activa", p.getAttribute("data-dia-panel") === dia); });
    };
    var modo = function () {
      var m = movil.matches;
      pestanas.hidden = !m;
      semana.classList.toggle("semana--pestanas", m);
      paneles.forEach(function (p) {
        if (m) { p.setAttribute("role", "tabpanel"); p.setAttribute("aria-labelledby", "tab-" + p.getAttribute("data-dia-panel")); p.tabIndex = 0; }
        else { p.removeAttribute("role"); p.setAttribute("aria-labelledby", "dia-" + p.getAttribute("data-dia-panel")); p.removeAttribute("tabindex"); }
      });
      aplicarH();
    };
    // Día inicial: hoy si tiene clases; si no, el siguiente día con clases
    var ORDEN = ["L", "M", "X", "J", "V", "S"];
    var hoy = new Date().getDay(); // 0 domingo
    var idx = hoy === 0 ? 0 : hoy - 1;
    var disponibles = tabs.map(function (t) { return t.getAttribute("data-dia"); });
    var inicial = null;
    for (var i = 0; i < ORDEN.length && !inicial; i++) { var d = ORDEN[(idx + i) % ORDEN.length]; if (disponibles.indexOf(d) > -1) inicial = d; }
    seleccionar(inicial || disponibles[0], false);

    tabs.forEach(function (t, n) {
      t.addEventListener("click", function () { seleccionar(t.getAttribute("data-dia"), false); medir("horario_dia", { dia: t.getAttribute("data-dia") }); });
      t.addEventListener("keydown", function (e) {
        var j = null;
        if (e.key === "ArrowRight") j = (n + 1) % tabs.length;
        if (e.key === "ArrowLeft") j = (n - 1 + tabs.length) % tabs.length;
        if (e.key === "Home") j = 0;
        if (e.key === "End") j = tabs.length - 1;
        if (j !== null) { e.preventDefault(); seleccionar(tabs[j].getAttribute("data-dia"), true); }
      });
    });
    var botonesH = chips(fh, function (p) { estadoH.publico = p; aplicarH(); medir("filtro", { tipo: "publico", valor: p, pagina: "horario" }); });
    selH.addEventListener("change", function () { estadoH.disciplina = selH.value; aplicarH(); medir("filtro", { tipo: "estilo", valor: selH.value || "todos", pagina: "horario" }); });
    var urlGrupo = function () {
      var u = new URL(location.href);
      if (estadoH.grupo) u.searchParams.set("grupo", estadoH.grupo); else u.searchParams.delete("grupo");
      history.replaceState(null, "", u.pathname + u.search + u.hash);
      ponerPdf();
    };
    selG.addEventListener("change", function () { estadoH.grupo = selG.value; urlGrupo(); aplicarH(); medir("filtro", { tipo: "grupo", valor: selG.value || "todos", pagina: "horario" }); });
    semana.querySelectorAll("[data-limpiar]").forEach(function (b) {
      b.addEventListener("click", function () { estadoH = { publico: "todos", disciplina: "", grupo: "" }; selH.value = ""; selG.value = ""; urlGrupo(); marcar(botonesH, "todos"); aplicarH(); });
    });
    movil.addEventListener("change", modo);
    modo();
    ponerVista();
    ponerPdf();
  }

  /* ---------- ¿Qué clase es para mí? ---------- */
  var elige = document.querySelector("[data-elige]");
  if (elige) {
    elige.hidden = false;
    var items = Array.prototype.slice.call(elige.querySelectorAll(".encaja"));
    var recuento = elige.querySelector("[data-elige-recuento]");
    var notaE = elige.querySelector("[data-elige-nota]");
    var valor = function (n) { var r = elige.querySelector('input[name="' + n + '"]:checked'); return r ? r.value : ""; };
    var aplicarE = function () {
      var quien = valor("e-quien"), exp = valor("e-exp"), estilo = elige.querySelector("#e-estilo").value;
      if (!quien || !exp) {
        items.forEach(function (li) { li.hidden = true; });
        recuento.textContent = !quien && !exp ? "Elige quién va a bailar y si ha bailado antes." : (!quien ? "Falta elegir quién va a bailar." : "Falta elegir si ha bailado antes.");
        notaE.hidden = true;
        return;
      }
      var n = 0;
      items.forEach(function (li) {
        var ok = li.dataset.publico === quien && li.dataset.exp.split("|").indexOf(exp) > -1 &&
          (!estilo || li.dataset.disciplinas.split("|").indexOf(estilo) > -1);
        li.hidden = !ok; if (ok) n++;
      });
      recuento.textContent = n === 0 ? "Ningún grupo encaja con esas respuestas. Prueba con otro estilo o llama a la escuela." : (n === 1 ? "Te encaja 1 grupo" : "Te encajan " + n + " grupos");
      notaE.hidden = false;
      medir("elige_resultado", { quien: quien, exp: exp, estilo: estilo || "todos", grupos: n });
    };
    elige.addEventListener("change", aplicarE);
  }

  /* ---------- Clase de prueba ---------- */
  var form = document.querySelector("[data-prueba]");
  if (form) {
    var pasos = Array.prototype.slice.call(form.querySelectorAll("[data-paso]"));
    var progreso = form.querySelector("[data-progreso]");
    var barra = form.querySelector("[data-pasos-barra]");
    var elegido = form.querySelector("[data-elegido]");
    var atras = form.querySelector("[data-atras]");
    var siguiente = form.querySelector("[data-siguiente]");
    var enviar = form.querySelector("[data-enviar]");
    var radiosGrupo = Array.prototype.slice.call(form.querySelectorAll('input[name="grupo"]'));
    var grupoElegido = function () { return form.querySelector('input[name="grupo"]:checked'); };
    var errorEnvio = form.querySelector("[data-estado-envio]");
    var anuncio = form.querySelector("[data-anuncio]");
    var modoForm = form.getAttribute("data-modo");
    var actual = 0, enviando = false, iniciado = false;

    var publicoElegido = function () { var r = form.querySelector('input[name="para"]:checked'); return r ? r.dataset.publico : ""; };
    var filtrarGrupos = function () {
      var p = publicoElegido();
      form.querySelectorAll(".grupos-opcion").forEach(function (b) {
        var ok = !p || b.dataset.publico === p; b.hidden = !ok;
        if (!ok) b.querySelectorAll("input").forEach(function (r) { r.checked = false; });
      });
      form.querySelectorAll("[data-solo]").forEach(function (c) { c.hidden = !!p && c.dataset.solo !== p; });
    };
    // Asocia o retira el error de un campo (o de un grupo de radios, a través de su fieldset)
    var describir = function (el, id, si) {
      var ids = (el.getAttribute("aria-describedby") || "").split(" ").filter(function (x) { return x && x !== id; });
      if (si) ids.push(id);
      if (ids.length) el.setAttribute("aria-describedby", ids.join(" ")); else el.removeAttribute("aria-describedby");
    };
    var marcarError = function (nombre, si) {
      var e = form.querySelector('[data-error="' + nombre + '"]');
      if (e) e.hidden = !si;
      var campos = form.querySelectorAll('[name="' + nombre + '"]');
      campos.forEach(function (c) { if (si) c.setAttribute("aria-invalid", "true"); else c.removeAttribute("aria-invalid"); });
      if (nombre === "para") describir(form.querySelector('[data-paso="1"]'), "error-para", si);
      else if (nombre === "grupo") describir(form.querySelector('[data-paso="2"]'), "error-grupo", si);
      else campos.forEach(function (c) { describir(c, "error-" + nombre, si); });
      return !si;
    };
    var correoValido = function (v) { return !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v); };
    var validar = function (i) {
      var ok = true;
      if (i === 0) ok = marcarError("para", !publicoElegido()) && ok;
      if (i === 1) ok = marcarError("grupo", !grupoElegido()) && ok;
      if (i === 2) {
        ok = marcarError("nombre", !form.elements.nombre.value.trim()) && ok;
        ok = marcarError("telefono", form.elements.telefono.value.replace(/\D/g, "").length < 9) && ok;
        ok = marcarError("correo", !correoValido(form.elements.correo.value.trim())) && ok;
        ok = marcarError("privacidad", !form.elements.privacidad.checked) && ok;
      }
      if (!ok) {
        var primero = Array.prototype.filter.call(pasos[i].querySelectorAll('[aria-invalid="true"]'), function (c) { return c.offsetParent !== null; })[0];
        if (primero) primero.focus();
        medir("formulario_error", { paso: i + 1 });
      }
      return ok;
    };
    var mostrar = function (i, enfocar) {
      actual = i;
      pasos.forEach(function (p, j) { p.hidden = j !== i; });
      progreso.textContent = "Paso " + (i + 1) + " de " + pasos.length;
      barra.hidden = false;
      barra.querySelectorAll("li").forEach(function (li, j) {
        li.classList.toggle("hecho", j < i);
        if (j === i) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
      });
      var g = grupoElegido();
      elegido.hidden = !g;
      if (g) {
        elegido.querySelector("[data-elegido-nombre]").textContent = g.value;
        elegido.querySelector("[data-elegido-horas]").textContent = g.dataset.horas ? "· " + g.dataset.horas : "";
      }
      atras.hidden = i === 0;
      siguiente.hidden = i === pasos.length - 1;
      enviar.hidden = i !== pasos.length - 1;
      if (enfocar) { var l = pasos[i].querySelector("legend"); l.setAttribute("tabindex", "-1"); l.focus(); }
    };
    var empezar = function () { if (!iniciado) { iniciado = true; medir("formulario_inicio", {}); } };

    // Los errores desaparecen en cuanto se corrige el dato
    form.addEventListener("input", function (e) { empezar(); var n = e.target.name; if (n && e.target.getAttribute("aria-invalid") === "true") { if (n === "correo") marcarError(n, !correoValido(e.target.value.trim())); else if (n === "telefono") marcarError(n, e.target.value.replace(/\D/g, "").length < 9); else marcarError(n, !e.target.value.trim()); } });
    form.addEventListener("change", function (e) {
      empezar();
      var n = e.target.name;
      if (n === "para") { filtrarGrupos(); marcarError("para", false); }
      if (n === "grupo" && grupoElegido()) marcarError("grupo", false);
      if (n === "privacidad" && e.target.checked) marcarError("privacidad", false);
    });
    siguiente.addEventListener("click", function () { if (validar(actual)) { mostrar(actual + 1, true); medir("formulario_paso", { paso: actual + 1 }); } });
    atras.addEventListener("click", function () { mostrar(actual - 1, true); });
    form.querySelector("[data-cambiar-grupo]").addEventListener("click", function () { mostrar(1, true); });

    var ponerEnviando = function (si) {
      enviando = si;
      enviar.setAttribute("aria-busy", String(si));
      enviar.disabled = si;
      enviar.textContent = si ? "Enviando…" : "Enviar solicitud";
      anuncio.textContent = si ? "Enviando tu solicitud" : "";
    };
    var terminar = function (e) {
      if (e) e.preventDefault();
      if (enviando) return;
      for (var i = 0; i < pasos.length; i++) { if (!validar(i)) { mostrar(i, false); validar(i); return; } }
      errorEnvio.hidden = true;
      var destino = form.getAttribute("data-gracias");
      if (modoForm !== "real") {
        // Modo demostración: no se envía ningún dato
        medir("formulario_demo", {});
        location.href = destino + "#demo";
        return;
      }
      ponerEnviando(true);
      var datos = new URLSearchParams(new FormData(form)).toString();
      fetch("/", { method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: datos })
        .then(function (r) {
          if (!r.ok) throw new Error("estado " + r.status);
          var ge = grupoElegido();
          medir("formulario_enviado", { grupo: ge && ge.dataset.slug ? ge.dataset.slug : "sin_grupo" });
          location.href = destino;
        })
        .catch(function () {
          ponerEnviando(false);
          errorEnvio.hidden = false;
          enviar.focus();
          medir("formulario_fallo", {});
        });
    };
    form.addEventListener("submit", terminar);
    if (enviar.type === "button") enviar.addEventListener("click", terminar);

    // Precarga desde la ficha: ?grupo=slug (o #g-slug en el prototipo)
    var slug = new URLSearchParams(location.search).get("grupo") || (location.hash.match(/^#g-([a-z0-9-]+)$/) || [])[1];
    var opcion = slug && form.querySelector('input[name="grupo"][data-slug="' + slug.replace(/[^a-z0-9-]/g, "") + '"]');
    if (opcion) {
      var radio = form.querySelector('input[name="para"][data-publico="' + opcion.closest(".grupos-opcion").dataset.publico + '"]');
      if (radio) radio.checked = true;
      filtrarGrupos();
      opcion.checked = true;
      mostrar(2, false);
    } else {
      filtrarGrupos();
      mostrar(0, false);
    }
  }

  /* ---------- Confirmación ---------- */
  var avisoDemo = document.querySelector("[data-aviso-demo]");
  if (avisoDemo && location.hash === "#demo") avisoDemo.hidden = false;
})();

/* Cabecera con sombra al bajar (fuera de la portada, que tiene su propia cabecera) */
(function () {
  var cab = document.querySelector(".cabecera");
  if (!cab || document.body.classList.contains("portada")) return;
  var poner = function () { cab.classList.toggle("cabecera--bajada", window.scrollY > 8); };
  poner(); window.addEventListener("scroll", poner, { passive: true });
})();

/* Portada: escena por capas (paralaje con el puntero y con el scroll) y cabecera transparente */
(function () {
  var escena = document.querySelector("[data-escena]");
  var cab = document.querySelector(".cabecera");
  if (cab && document.body.classList.contains("portada")) {
    var marcar = function () { cab.classList.toggle("cabecera--solida", window.scrollY > (escena ? escena.offsetHeight - 120 : 40)); };
    marcar(); window.addEventListener("scroll", marcar, { passive: true });
  }
  // En la portada, la barra fija no se muestra mientras se ve la escena, que ya tiene su propio botón
  var barraP = document.querySelector(".barra-prueba");
  if (escena && barraP && "IntersectionObserver" in window) {
    new IntersectionObserver(function (es) { barraP.classList.toggle("barra-prueba--oculta", es[0].isIntersecting); }, { rootMargin: "0px 0px -35% 0px" }).observe(escena);
  }
  if (!escena || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  var capas = [].slice.call(escena.querySelectorAll("[data-profundidad]"));
  var px = 0, py = 0, tx = 0, ty = 0, sy = 0, pendiente = false;
  var fino = window.matchMedia("(pointer: fine)").matches;
  function pintar() {
    pendiente = false;
    tx += (px - tx) * 0.08; ty += (py - ty) * 0.08;
    capas.forEach(function (c) {
      var d = parseFloat(c.getAttribute("data-profundidad"));
      var x = tx * 18 * d, y = ty * 12 * d - sy * (0.35 - d * 0.3);
      c.style.transform = "translate3d(" + x.toFixed(2) + "px," + y.toFixed(2) + "px,0)";
    });
    if (Math.abs(px - tx) > 0.001 || Math.abs(py - ty) > 0.001) pedir();
  }
  function pedir() { if (!pendiente) { pendiente = true; requestAnimationFrame(pintar); } }
  if (fino) escena.addEventListener("pointermove", function (e) {
    var r = escena.getBoundingClientRect();
    px = (e.clientX - r.left) / r.width - 0.5; py = (e.clientY - r.top) / r.height - 0.5; pedir();
  });
  escena.addEventListener("pointerleave", function () { px = 0; py = 0; pedir(); });
  window.addEventListener("scroll", function () { sy = Math.min(window.scrollY, escena.offsetHeight); pedir(); }, { passive: true });
})();

/* Por qué Triana: las cifras cuentan hacia arriba al aparecer (el valor final está siempre en el HTML) */
(function () {
  var nums = [].slice.call(document.querySelectorAll("[data-contar]"));
  if (!nums.length || !("IntersectionObserver" in window) || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  nums.forEach(function (el) {
    var fin = parseFloat(String(el.getAttribute("data-contar")).replace(",", "."));
    var desde = parseFloat(el.getAttribute("data-desde") || "0");
    var dec = parseInt(el.getAttribute("data-decimales") || "0", 10);
    var fmt = function (v) { return v.toFixed(dec).replace(".", ","); };
    el.setAttribute("aria-label", fmt(fin));
    var obs = new IntersectionObserver(function (es) {
      if (!es[0].isIntersecting) return; obs.disconnect();
      var t0 = null, dur = 1400;
      function paso(t) {
        if (!t0) t0 = t; var k = Math.min((t - t0) / dur, 1); k = 1 - Math.pow(1 - k, 3);
        el.textContent = fmt(desde + (fin - desde) * k);
        if (k < 1) requestAnimationFrame(paso);
      }
      el.textContent = fmt(desde); requestAnimationFrame(paso);
    }, { threshold: 0.6 });
    obs.observe(el);
  });
})();
