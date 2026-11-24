/* Productos del pedido. Cada producto lleva su cantidad, su precio y su costo de impresión.
   Lo usan "Nuevo pedido" (prefijo 'c-', contenedor #items) y "Editar" (prefijo 'ed-c-', contenedor #ed-items).
   El precio sale del catálogo y el costo de la ficha del producto; los dos se pueden cambiar a mano. */

var CTX = {
  'c-':    { items: '#items',    total: '#total',    hint: '#total-hint',    usar: '#total-usar',    agregar: '#btn-agregar-item' },
  'ed-c-': { items: '#ed-items', total: '#ed-total', hint: '#ed-total-hint', usar: '#ed-total-usar', agregar: '#ed-btn-agregar-item' }
};
var itemSeq = 0;
var SEL_ERR = { cat: '.it-producto', cual: '.it-cual', opcion: '.it-opcion', horas: '.it-horas', gramos: '.it-gramos' };
var TXT_EXTRA = 'Impresión sin separar por producto';

function normTxt(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
function ctxDe(el) { return el.closest('#ed-items') ? 'ed-c-' : 'c-'; }

/* ---------- Catálogo y fichas ---------- */
/* Las categorías de Ajustes y, además, las del catálogo que falten (por ejemplo "Llaveros") */
function categoriasDePedido() {
  var cats = (S.listas.productos || []).slice(), vistas = {};
  cats.forEach(function (c) { vistas[normTxt(c)] = 1; });
  (S.catalogo.productos || []).forEach(function (p) {
    var k = normTxt(p.categoria);
    if (p.categoria && !vistas[k]) { vistas[k] = 1; cats.push(p.categoria); }
  });
  return cats;
}
function catalogoDeCategoria(cat) {
  var k = normTxt(cat);
  if (!k) return [];
  return (S.catalogo.productos || []).filter(function (p) { return normTxt(p.categoria) === k; })
    .sort(function (a, b) { return a.nombre.localeCompare(b.nombre, 'es'); });
}
/* La ficha de un producto: por el número del catálogo y, si no, por el nombre */
function fichaParaProducto(cp, nombre) {
  var f = null;
  if (cp) {
    f = S.fichas.filter(function (x) { return x.catalogoId !== '' && x.catalogoId != null && String(x.catalogoId) === String(cp.id); })[0] || null;
    if (!f) f = S.fichas.filter(function (x) { return normTxt(x.nombre) === normTxt(cp.nombre); })[0] || null;
  }
  if (!f && nombre) f = S.fichas.filter(function (x) { return normTxt(x.nombre) === normTxt(nombre); })[0] || null;
  return f;
}
function opcionesFichas(sel) {
  var previo = sel.value;
  var fs = S.fichas.slice().sort(function (a, b) { return String(a.nombre).localeCompare(String(b.nombre), 'es'); });
  sel.innerHTML = '<option value="">' + (fs.length ? 'Sin ficha: escribo los números' : 'Todavía no hay fichas') + '</option>' +
    fs.map(function (f) { return '<option value="' + esc(f.id) + '">' + esc(f.nombre) + '</option>'; }).join('');
  if (previo && buscarFicha(previo)) sel.value = previo;
}
function pintarImpresorasSel(sel, actual) {
  if (!sel) return;
  var previo = actual !== undefined ? actual : sel.value;
  var nombres = (S.config.impresoras || []).map(function (i) { return i.nombre; });
  if (previo && nombres.indexOf(previo) < 0) nombres.push(previo);
  var html = '<option value="">Sin asignar</option>' + nombres.map(function (n) { return '<option value="' + esc(n) + '">' + esc(n) + '</option>'; }).join('');
  if (sel.innerHTML !== html) sel.innerHTML = html;
  sel.value = previo || '';
}

/* ---------- Dibujar un producto ---------- */
function htmlLinea(k) {
  return '<div class="item-head"><span class="item-titulo">Producto</span><button type="button" class="btn small ghost item-quitar">Quitar</button></div>' +
    '<p class="hint it-extra-nota" hidden>Este pedido se registró antes de separar los costos por producto. Reparte estas horas y estos gramos entre los productos y quita esta línea cuando termines.</p>' +
    '<div class="it-main stack">' +
    '<div class="grid2 collapse">' +
      '<div class="field"><label for="it-prod-' + k + '">Categoría <span class="req">*</span></label>' +
        '<select class="it-producto" id="it-prod-' + k + '"></select></div>' +
      '<div class="field"><span class="lbl" id="it-lbl-' + k + '">Cantidad</span>' +
        '<div class="stepper"><button type="button" class="it-menos" aria-label="Una menos">&minus;</button>' +
        '<input type="number" class="it-cant" min="1" max="999" value="1" inputmode="numeric" aria-labelledby="it-lbl-' + k + '">' +
        '<button type="button" class="it-mas" aria-label="Una más">+</button></div></div>' +
    '</div>' +
    '<div class="field it-cat-box"><label for="it-cat-' + k + '">¿Cuál es? <span class="opc">(del catálogo)</span></label>' +
      '<select class="it-catalogo" id="it-cat-' + k + '"></select></div>' +
    '<div class="field it-cual-box"><label for="it-cual-' + k + '" class="it-cual-lbl">¿Cuál es?</label>' +
      '<input type="text" class="it-cual" id="it-cual-' + k + '" autocomplete="off" maxlength="80"></div>' +
    '<p class="err it-err"></p>' +
    '<div class="field it-opc-box" hidden><label for="it-opc-' + k + '">¿Cuál versión?</label><select class="it-opcion" id="it-opc-' + k + '"></select></div>' +
    '<div class="grid2">' +
      '<div class="field"><label for="it-precio-' + k + '">Precio de cada uno</label>' +
        '<div class="money"><input class="it-precio" id="it-precio-' + k + '" type="text" inputmode="numeric" autocomplete="off"></div>' +
        '<p class="hint it-precio-hint"></p></div>' +
      '<div class="field"><span class="lbl">Subtotal</span><div class="it-subtotal" aria-live="polite">&mdash;</div></div>' +
    '</div>' +
    '<div class="field"><label for="it-det-' + k + '">Detalles (color, tamaño, personalización)</label>' +
      '<textarea class="it-detalles" id="it-det-' + k + '" rows="2" maxlength="300"></textarea></div>' +
    '</div>' +
    '<details class="it-costos"><summary>Costo de impresión <span class="opc it-costo-res">(opcional)</span></summary>' +
      '<div class="stack">' +
        '<div class="field it-ficha-box"><label for="it-ficha-' + k + '">Ficha del producto</label><select class="it-ficha" id="it-ficha-' + k + '"></select></div>' +
        '<div class="field"><label for="it-imp-' + k + '">Impresora</label><select class="it-impresora" id="it-imp-' + k + '"></select></div>' +
        '<div class="grid2">' +
          '<div class="field"><label for="it-horas-' + k + '">Horas de impresión</label><input class="it-horas" id="it-horas-' + k + '" type="text" inputmode="decimal" placeholder="Ej: 3,5" autocomplete="off"></div>' +
          '<div class="field"><label for="it-gramos-' + k + '">Gramos de filamento</label><input class="it-gramos" id="it-gramos-' + k + '" type="text" inputmode="decimal" placeholder="Ej: 120" autocomplete="off"></div>' +
        '</div>' +
        '<div class="field"><label for="it-comps-' + k + '">Componentes (luces, conectores...)</label>' +
          '<div class="money"><input class="it-comps" id="it-comps-' + k + '" type="text" inputmode="numeric" autocomplete="off"></div></div>' +
        '<p class="hint it-costo-hint"></p>' +
        '<p class="err it-cost-err"></p>' +
        '<div class="acciones"><button type="button" class="btn small ghost it-calc">Calcular precio</button>' +
        '<button type="button" class="btn small ghost it-ficha-guardar">Guardar estos números como ficha</button></div>' +
      '</div></details>';
}
function agregarLinea(p, datos) {
  p = p || 'c-';
  var k = ++itemSeq, el = document.createElement('div');
  el.className = 'item'; el.setAttribute('data-item', '');
  el.innerHTML = htmlLinea(k);
  $(CTX[p].items).appendChild(el);
  ligarDinero($('.it-precio', el), function () { $('.it-precio', el).dataset.tocado = '1'; refrescarLinea(el); });
  ligarDinero($('.it-comps', el), function () { refrescarLinea(el); });
  poblarCategoria(el);
  opcionesFichas($('.it-ficha', el));
  pintarImpresorasSel($('.it-impresora', el), '');
  if (datos) ponerLinea(el, datos);
  actualizarItems(p); refrescarLinea(el);
  return el;
}
function agregarItem() { return agregarLinea('c-'); }

function poblarCategoria(el) {
  var sel = $('.it-producto', el), actual = sel.value, cats = categoriasDePedido();
  sel.innerHTML = '<option value="">Elige la categoría</option>' +
    cats.map(function (v) { return '<option value="' + esc(v) + '">' + esc(v) + '</option>'; }).join('') +
    '<option value="' + OTRO + '">Otra…</option>';
  if (actual && (actual === OTRO || cats.indexOf(actual) >= 0)) sel.value = actual;
  poblarCatalogo(el);
}
/* Los productos del catálogo de la categoría elegida (si la categoría no tiene, queda solo el texto libre) */
function poblarCatalogo(el) {
  var cat = $('.it-producto', el).value, sel = $('.it-catalogo', el), previo = sel.value;
  var lista = cat && cat !== OTRO ? catalogoDeCategoria(cat) : [];
  $('.it-cat-box', el).hidden = !lista.length;
  if (lista.length) {
    sel.innerHTML = '<option value="">Elige el producto</option>' +
      lista.map(function (p) { return '<option value="' + esc(p.id) + '">' + esc(p.nombre) + '</option>'; }).join('') +
      '<option value="' + OTRO + '">Otro (no está en el catálogo)</option>';
    if (previo && (previo === OTRO || lista.some(function (p) { return String(p.id) === previo; }))) sel.value = previo;
  } else sel.innerHTML = '';
  mostrarCual(el);
}
function productoElegido(el) {
  var cat = $('.it-producto', el).value, sel = $('.it-catalogo', el);
  if (!cat || cat === OTRO || $('.it-cat-box', el).hidden || !sel.value || sel.value === OTRO) return null;
  return productoCatalogoPorId(sel.value);
}
/* El texto libre aparece cuando no hay producto del catálogo que elegir, o cuando el producto no está en el catálogo */
function mostrarCual(el) {
  var cat = $('.it-producto', el).value, sel = $('.it-catalogo', el), hayLista = !$('.it-cat-box', el).hidden;
  var obligatorio = cat === OTRO || (hayLista && sel.value === OTRO);
  var visible = obligatorio || !hayLista;
  $('.it-cual-box', el).hidden = !visible;
  $('.it-cual-lbl', el).innerHTML = obligatorio ? '¿Qué producto es? <span class="req">*</span>' : '¿Cuál es? <span class="opc">(si quieres anotarlo)</span>';
  $('.it-cual', el).placeholder = obligatorio ? 'Escribe el producto' : 'Ej: oni rojos, Stitch, ola japonesa';
}
/* Si el producto tiene varios precios (con luz / sin luz...), se pide elegir cuál */
function poblarOpciones(el, cp, elegida) {
  var box = $('.it-opc-box', el), sel = $('.it-opcion', el), ops = cp && cp.opciones && cp.opciones.length ? cp.opciones : [];
  box.hidden = !ops.length;
  if (!ops.length) { sel.innerHTML = ''; return; }
  sel.innerHTML = '<option value="">Elige la versión</option>' + ops.map(function (o, i) {
    return '<option value="' + i + '">' + esc(o.label + ' · ' + dinero(o.valor)) + '</option>';
  }).join('');
  var i = -1;
  if (elegida) ops.forEach(function (o, j) { if (normTxt(o.label) === normTxt(elegida)) i = j; });
  sel.value = i >= 0 ? String(i) : '';
}
function opcionElegida(el, cp) {
  if (!cp || !cp.opciones || !cp.opciones.length || $('.it-opc-box', el).hidden) return null;
  var v = $('.it-opcion', el).value;
  return v === '' ? null : (cp.opciones[parseInt(v, 10)] || null);
}
function repoblarItems() {
  Object.keys(CTX).forEach(function (p) {
    $$(CTX[p].items + ' [data-item]').forEach(function (el) {
      poblarCategoria(el);
      pintarImpresorasSel($('.it-impresora', el));
    });
  });
}
function actualizarItems(p) {
  var els = $$(CTX[p].items + ' [data-item]');
  $(CTX[p].items).classList.toggle('multi', els.length > 1 || els.some(function (e) { return e.dataset.extra; }));
  var n = 0;
  els.forEach(function (el) {
    if (!el.dataset.extra) n++;
    $('.item-titulo', el).textContent = el.dataset.extra ? TXT_EXTRA : 'Producto ' + n;
    $('.item-quitar', el).hidden = els.length < 2;
  });
}

/* ---------- Leer un producto ---------- */
function leerLinea(el) {
  var cat = $('.it-producto', el).value, cp = productoElegido(el), cual = $('.it-cual', el).value.trim();
  var fijo = !cp && el.dataset.nombreFijo ? el.dataset : null;      // producto del catálogo que ya no aparece en la lista: se conserva tal cual
  var op = opcionElegida(el, cp), cant = parseInt($('.it-cant', el).value, 10);
  var t = function (cls) { var v = $(cls, el).value.trim(); return v === '' ? '' : (decimalOk(v) ? decimalDe(v) : NaN); };
  var nombre;
  if (el.dataset.extra) nombre = TXT_EXTRA;
  else if (fijo) nombre = fijo.nombreFijo;
  else if (cp) nombre = cp.nombre + (op ? ' (' + op.label.toLowerCase() + ')' : '');
  else if (cat === OTRO) nombre = cual;
  else nombre = cual ? cat + ' (' + cual + ')' : cat;
  var sinCual = !fijo && (cat === OTRO || (!$('.it-cat-box', el).hidden && $('.it-catalogo', el).value === OTRO));
  return {
    el: el, extra: !!el.dataset.extra, cat: cat, cp: cp, cid: cp ? String(cp.id) : (fijo ? fijo.cid || '' : ''), cual: cual, sinCual: sinCual,
    opcion: op ? op.label : (fijo ? fijo.opcion || '' : ''), opcionFalta: !!(cp && cp.opciones && cp.opciones.length && !op),
    nombre: nombre, cantidad: cant > 0 ? cant : 1,
    precio: soloNumero($('.it-precio', el).value), detalles: $('.it-detalles', el).value.trim(),
    fid: $('.it-ficha', el).value, impresora: $('.it-impresora', el).value,
    horas: t('.it-horas'), gramos: t('.it-gramos'), comps: soloNumero($('.it-comps', el).value)
  };
}
function leerLineas(p) { return $$(CTX[p].items + ' [data-item]').map(leerLinea); }
function leerItems() { return leerLineas('c-'); }
function unidadesDeLineas(ls) { return ls.filter(function (l) { return !l.extra; }).reduce(function (s, l) { return s + l.cantidad; }, 0); }

/* Cuánto cuesta imprimir ese producto con los precios de hoy */
function costoDeLineaLocal(l) {
  var n = function (v) { return isFinite(Number(v)) ? Number(v) : 0; };
  return n(l.gramos) * (Number(S.config.costoGramo) || 0) + n(l.horas) * precioHoraDe(l.impresora) + n(l.comps);
}
function avisosLinea(l) {
  var a = [];
  if (l.gramos > 0 && !(Number(S.config.costoGramo) > 0)) a.push('falta el costo por gramo en Ajustes');
  if (l.horas > 0) {
    if (!l.impresora) a.push('falta elegir la impresora');
    else if (!(precioHoraDe(l.impresora) > 0)) a.push('falta el costo por hora de ' + l.impresora + ' en Ajustes');
  }
  return a;
}

/* ---------- Poner datos en un producto (al editar) ---------- */
/* l viene con la forma que guarda la hoja: { n, cat, cid, fid, op, q, pu, det, imp, h, g, c, x } */
function ponerLinea(el, l) {
  var sel = $('.it-producto', el), cats = categoriasDePedido(), cp = l.cid ? productoCatalogoPorId(l.cid) : null;
  if (l.x) el.dataset.extra = '1'; else delete el.dataset.extra;
  var cual = '', cat = l.cat || '';
  if (!l.x) {
    if (cp && categoriaEnLista(cats, cp.categoria)) cat = categoriaEnLista(cats, cp.categoria);
    cat = categoriaEnLista(cats, cat);                       // si la categoría ya no existe en la lista, pasa a "Otra"
    if (!cat) { cat = OTRO; cual = l.n || ''; }
    else if (!cp) {
      var m = new RegExp('^' + cat.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '\\s*\\((.*)\\)$', 'i').exec(l.n || '');
      cual = m ? m[1] : (normTxt(l.n) === normTxt(cat) ? '' : (l.n || ''));
    }
    sel.value = cat;
    poblarCatalogo(el);
    if (cat !== OTRO && !$('.it-cat-box', el).hidden) $('.it-catalogo', el).value = cp ? String(cp.id) : (cual ? OTRO : '');
    mostrarCual(el);
    $('.it-cual', el).value = cual;
    if (l.cid && !cp && l.n) { el.dataset.nombreFijo = l.n; el.dataset.cid = l.cid; el.dataset.opcion = l.op || ''; }
    poblarOpciones(el, cp, l.op || '');
    precioDeCatalogo(el, false, true);
    $('.it-cant', el).value = String(Math.max(1, parseInt(l.q, 10) || 1));
    ponerDinero($('.it-precio', el), Number(l.pu) || 0);
    if (Number(l.pu) > 0) $('.it-precio', el).dataset.tocado = '1';
    $('.it-detalles', el).value = l.det || '';
  } else {
    $('.it-extra-nota', el).hidden = false;
    $$('.it-main', el).forEach(function (m) { m.hidden = true; });
    $('.it-costos', el).open = true; $('.it-calc', el).hidden = true;
  }
  var f = l.fid ? buscarFicha(l.fid) : null;
  opcionesFichas($('.it-ficha', el)); $('.it-ficha', el).value = f ? f.id : '';
  pintarImpresorasSel($('.it-impresora', el), l.imp || '');
  $('.it-horas', el).value = l.h === '' || l.h == null ? '' : numTxt(l.h);
  $('.it-gramos', el).value = l.g === '' || l.g == null ? '' : numTxt(l.g);
  ponerDinero($('.it-comps', el), Number(l.c) || 0);
  ['horas', 'gramos', 'comps', 'impresora'].forEach(function (c) { delete $('.it-' + c, el).dataset.auto; });
  /* Lo guardado se toma como lo que dio la ficha, así al cambiar las unidades solo se mueve lo que la ficha aporta */
  if (f && !l.x) {
    var q = Math.max(1, parseInt(l.q, 10) || 1), cc = costoComponentes(f);
    $('.it-horas', el).dataset.auto = String(redondear((Number(f.horas) || 0) * q, 2));
    $('.it-gramos', el).dataset.auto = String(redondear((Number(f.gramos) || 0) * q, 1));
    $('.it-comps', el).dataset.auto = String(Math.round(cc.total * q));
    if (f.impresora && f.impresora === l.imp) $('.it-impresora', el).dataset.auto = f.impresora;
  }
  if (Number(l.h) > 0 || Number(l.g) > 0 || Number(l.c) > 0) $('.it-costos', el).open = true;
}
function categoriaEnLista(cats, c) {
  for (var i = 0; i < cats.length; i++) if (normTxt(cats[i]) === normTxt(c)) return cats[i];
  return '';
}
function ponerLineas(p, ls) {
  $(CTX[p].items).innerHTML = '';
  (ls && ls.length ? ls : [null]).forEach(function (l) { agregarLinea(p, l || undefined); });
  actualizarItems(p); actualizarOrden(p);
}

/* ---------- Lo que se guarda: un producto en forma de hoja y en forma de resumen del pedido ---------- */
function lineaParaApi(l) {
  var o = { n: l.nombre, q: l.cantidad };
  if (l.cat && l.cat !== OTRO && !l.extra) o.cat = l.cat;
  if (l.cid) o.cid = l.cid;
  if (l.fid) o.fid = l.fid;
  if (l.opcion) o.op = l.opcion;
  if (l.precio > 0) o.pu = l.precio;
  if (l.detalles) o.det = l.detalles;
  if (l.impresora) o.imp = l.impresora;
  if (Number(l.horas) > 0) o.h = Number(l.horas);
  if (Number(l.gramos) > 0) o.g = Number(l.gramos);
  if (l.comps > 0) o.c = l.comps;
  if (l.extra) o.x = 1;
  return o;
}
/* Forma canónica de una línea ya guardada (sin el costo k que agrega la hoja), para saber si cambió algo */
function canonLinea(l) {
  var o = {}, orden = ['n', 'q', 'cat', 'cid', 'fid', 'op', 'pu', 'det', 'imp', 'h', 'g', 'c', 'x'];
  orden.forEach(function (k) { if (l[k] !== undefined && l[k] !== '' && l[k] !== null) o[k] = l[k]; });
  return o;
}
/* Con el script anterior no existe el detalle por producto: todo se resume en las columnas de siempre.
   Si dos productos usan impresoras distintas, el costo de las horas de la segunda se pasa a "otros" para que el costo no se desvíe. */
function resumenImpresionLocal(ls) {
  var horasPor = {}, n = function (v) { return isFinite(Number(v)) ? Number(v) : 0; };
  ls.forEach(function (l) { if (l.impresora) horasPor[l.impresora] = (horasPor[l.impresora] || 0) + n(l.horas) + 0.0001; });
  var nombres = Object.keys(horasPor).sort(function (a, b) { return horasPor[b] - horasPor[a]; }), dom = nombres[0] || '';
  var horas = 0, gramos = 0, comps = 0, otrosExtra = 0;
  ls.forEach(function (l) {
    gramos += n(l.gramos); comps += n(l.comps);
    if (!l.impresora || l.impresora === dom) horas += n(l.horas);
    else otrosExtra += n(l.horas) * precioHoraDe(l.impresora);
  });
  return { impresora: dom, horas: horas > 0 ? redondear(horas, 2) : '', gramos: gramos > 0 ? redondear(gramos, 1) : '', comps: comps, otrosExtra: otrosExtra };
}
function horasGramosTotales(ls) {
  var h = 0, g = 0, n = function (v) { return isFinite(Number(v)) ? Number(v) : 0; };
  ls.forEach(function (l) { h += n(l.horas); g += n(l.gramos); });
  return { horas: h > 0 ? redondear(h, 2) : '', gramos: g > 0 ? redondear(g, 1) : '' };
}
/* Un pedido siempre es una sola fila en la hoja. Con varios productos se unen con " + ". */
function componerProductos(ls) {
  var items = ls.filter(function (l) { return !l.extra; });
  if (items.length === 1) return { producto: items[0].nombre, cantidad: items[0].cantidad, detalles: items[0].detalles };
  return {
    producto: items.map(function (i) { return i.nombre + (i.cantidad > 1 ? ' x' + i.cantidad : ''); }).join(' + '),
    cantidad: items.reduce(function (a, i) { return a + i.cantidad; }, 0),
    detalles: items.filter(function (i) { return i.detalles; }).map(function (i) { return i.nombre + ': ' + i.detalles; }).join(' | ')
  };
}
/* Los campos de impresión y costos del pedido, a partir de los productos y de los costos de todo el pedido */
function costosDePedido(p, ls) {
  var c = leerCostos(p), o = { empaque: c.empaque, envioNegocio: c.envioNegocio, otros: c.otros };
  if (esV6()) {
    var r = horasGramosTotales(ls), res = resumenImpresionLocal(ls);
    o.impresora = res.impresora; o.horas = r.horas; o.gramos = r.gramos;
    o.lineas = ls.map(lineaParaApi);
  } else {
    var s = resumenImpresionLocal(ls);
    o.impresora = s.impresora; o.horas = s.horas; o.gramos = s.gramos;
    var extra = Math.round(s.comps + s.otrosExtra);
    if (extra > 0) o.otros = (Number(c.otros) || 0) + extra;
  }
  return o;
}

/* ---------- Un producto cambió: precio, ficha y costos ---------- */
function precioDeCatalogo(el, reiniciar, soloTexto) {
  var cp = productoElegido(el), inp = $('.it-precio', el), hint = $('.it-precio-hint', el), precio = 0, txt = '';
  if (cp) {
    var op = opcionElegida(el, cp);
    txt = cp.precio ? 'En el catálogo: ' + cp.precio : '';
    if (cp.opciones && cp.opciones.length) { if (op) precio = op.valor; else txt += (txt ? ' · ' : '') + 'elige la versión para poner el precio'; }
    else if (cp.precioNum > 0) precio = cp.precioNum;
    else txt += (txt ? ' · ' : '') + 'este precio varía: escríbelo';
  }
  if (!soloTexto) {
    if (reiniciar) delete inp.dataset.tocado;
    if (!inp.dataset.tocado) ponerDinero(inp, precio);
  }
  hint.textContent = txt;
}
function reiniciarCostosLinea(el) {
  ['horas', 'gramos', 'comps'].forEach(function (c) { var i = $('.it-' + c, el); i.value = ''; delete i.dataset.auto; });
  var imp = $('.it-impresora', el); imp.value = ''; delete imp.dataset.auto;
}
/* Llena horas, gramos, componentes e impresora con lo de la ficha (por las unidades del producto). Los números que escribiste a mano encima se conservan. */
function aplicarFichaLinea(el) {
  var f = buscarFicha($('.it-ficha', el).value), q = Math.max(1, parseInt($('.it-cant', el).value, 10) || 1), cc = f ? costoComponentes(f) : { total: 0, faltan: [] };
  ponerAuto($('.it-horas', el), f ? redondear((Number(f.horas) || 0) * q, 2) : 0, false);
  ponerAuto($('.it-gramos', el), f ? redondear((Number(f.gramos) || 0) * q, 1) : 0, false);
  ponerAuto($('.it-comps', el), Math.round(cc.total * q), true);
  var imp = $('.it-impresora', el), auto = imp.dataset.auto || '';
  if (f && f.impresora) {
    if (imp.value === '' || imp.value === auto) { pintarImpresorasSel(imp, f.impresora); imp.dataset.auto = f.impresora; }
  } else if (auto && imp.value === auto) { imp.value = ''; imp.dataset.auto = ''; }
  var notas = [];
  if (f) {
    if (!(Number(f.horas) > 0) && !(Number(f.gramos) > 0)) notas.push('La ficha "' + f.nombre + '" todavía no tiene horas ni gramos.');
    cc.faltan.forEach(function (n) { notas.push('"' + n + '" ya no está en tu lista de componentes y no se sumó.'); });
  }
  el.dataset.fichaNota = notas.join(' ');
}
function vincularFicha(el) {
  var l = leerLinea(el), f = l.extra ? null : fichaParaProducto(l.cp, l.nombre);
  opcionesFichas($('.it-ficha', el)); $('.it-ficha', el).value = f ? f.id : '';
  reiniciarCostosLinea(el); aplicarFichaLinea(el);
  el.dataset.fichaAuto = f ? '1' : '';
}
function alElegirProducto(el) {
  delete el.dataset.nombreFijo; delete el.dataset.cid; delete el.dataset.opcion;
  var cp = productoElegido(el);
  poblarOpciones(el, cp, '');
  precioDeCatalogo(el, true);
  vincularFicha(el);
  refrescarLinea(el);
}
function textoAyudaLinea(l, el) {
  var ficha = l.fid ? buscarFicha(l.fid) : null, t = [];
  if (ficha) t.push((el.dataset.fichaAuto === '1' ? 'Se llenó con la ficha "' + ficha.nombre + '"' : 'Ficha "' + ficha.nombre + '"') + ' (por ' + plural(l.cantidad, 'unidad', 'unidades') + '). Puedes cambiar los números.');
  else if ((l.cp || l.cual) && esV4()) t.push('Este producto todavía no tiene ficha. Escribe las horas y los gramos y toca "Guardar estos números como ficha": la próxima vez se llenan solos.');
  if (el.dataset.fichaNota) t.push(el.dataset.fichaNota);
  var av = avisosLinea(l); if (av.length) t.push('Para que el costo sea real ' + av.join(' y ') + '.');
  return t.filter(Boolean).join(' ');
}
/* Pone al día lo que se ve de un producto (subtotal, costo y avisos) y luego el total del pedido */
function refrescarLinea(el) {
  var l = leerLinea(el), p = ctxDe(el);
  var sub = l.precio * l.cantidad;
  $('.it-subtotal', el).textContent = sub > 0 ? dinero(sub) + (l.cantidad > 1 ? ' (' + l.cantidad + ' × ' + dinero(l.precio) + ')' : '') : '—';
  var costo = Math.round(costoDeLineaLocal(l)), res = $('.it-costo-res', el);
  res.textContent = costo > 0 ? '· costo ' + dinero(costo) : '(opcional)';
  $('.it-costo-hint', el).textContent = esV4() || S.fichas.length ? textoAyudaLinea(l, el) : '';
  $('.it-ficha-box', el).hidden = !esV4() || !!l.extra;
  $('.it-ficha-guardar', el).hidden = !esV4() || !!l.extra;
  actualizarOrden(p);
}

/* ---------- El total del pedido sigue la suma de los productos hasta que lo escribas a mano ---------- */
function sumaDeLineas(ls) { return ls.filter(function (l) { return !l.extra; }).reduce(function (s, l) { return s + l.precio * l.cantidad; }, 0); }
function actualizarOrden(p) {
  var ls = leerLineas(p), suma = sumaDeLineas(ls), tot = $(CTX[p].total), hint = $(CTX[p].hint), usar = $(CTX[p].usar);
  if (!tot) return;
  if (!tot.dataset.tocado) ponerDinero(tot, suma);
  var difiere = tot.dataset.tocado && suma > 0 && soloNumero(tot.value) !== suma;
  if (hint) hint.textContent = difiere ? 'Los productos suman ' + dinero(suma) + '. El total que escribiste es distinto.' : (suma > 0 && ls.filter(function (l) { return !l.extra; }).length > 1 ? 'Es la suma de los precios de los productos.' : '');
  if (usar) usar.hidden = !difiere;
  if (p === 'c-') { actualizarSaldo(); prellenarEmpaque(); }
  pintarResumenCostos(p, soloNumero(tot.value));
}
function ligarTotal(p) {
  var inp = $(CTX[p].total);
  ligarDinero(inp, function () {
    if (soloNumero(inp.value)) inp.dataset.tocado = '1'; else delete inp.dataset.tocado;
    actualizarOrden(p);
  });
  $(CTX[p].usar).addEventListener('click', function () { delete inp.dataset.tocado; actualizarOrden(p); });
}

/* ---------- Eventos ---------- */
function ligarLineas(p) {
  var cont = $(CTX[p].items);
  cont.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    var el = b.closest('[data-item]'); if (!el) return;
    var cant = $('.it-cant', el);
    if (b.classList.contains('it-menos')) { cant.value = Math.max(1, (parseInt(cant.value, 10) || 1) - 1); alCambiarCantidad(el); }
    else if (b.classList.contains('it-mas')) { cant.value = Math.min(999, (parseInt(cant.value, 10) || 1) + 1); alCambiarCantidad(el); }
    else if (b.classList.contains('item-quitar')) {
      var l = leerLinea(el), todas = leerLineas(p);
      if (todas.length < 2) return;
      if (!l.extra && todas.filter(function (x) { return !x.extra; }).length < 2) { toast('El pedido necesita al menos un producto.', 'error'); return; }
      if ((l.nombre || l.detalles || l.precio || l.horas || l.gramos) && !confirm(l.extra ? '¿Quitar esta línea de impresión sin separar?' : '¿Quitar este producto del pedido?')) return;
      el.remove(); actualizarItems(p); actualizarOrden(p);
    }
    else if (b.classList.contains('it-calc')) abrirPrecioDeLinea(el);
    else if (b.classList.contains('it-ficha-guardar')) guardarLineaComoFicha(el);
  });
  cont.addEventListener('input', function (ev) {
    var el = ev.target.closest('[data-item]'); if (!el) return;
    var t = ev.target;
    if (t.matches('.it-cant')) alCambiarCantidad(el);
    else if (t.matches('.it-cual')) { delete el.dataset.nombreFijo; refrescarLinea(el); }
    else if (t.matches('.it-horas, .it-gramos, .it-detalles')) refrescarLinea(el);
  });
  cont.addEventListener('change', function (ev) {
    var el = ev.target.closest('[data-item]'); if (!el) return;
    var t = ev.target;
    if (t.matches('.it-producto')) { poblarCatalogo(el); alElegirProducto(el); if (t.value === OTRO) $('.it-cual', el).focus(); }
    else if (t.matches('.it-catalogo')) { mostrarCual(el); alElegirProducto(el); if (t.value === OTRO) $('.it-cual', el).focus(); }
    else if (t.matches('.it-opcion')) { precioDeCatalogo(el, true); refrescarLinea(el); }
    else if (t.matches('.it-ficha')) { delete el.dataset.fichaAuto; aplicarFichaLinea(el); refrescarLinea(el); }
    else if (t.matches('.it-impresora')) { refrescarLinea(el); }
    else if (t.matches('.it-cual')) {
      var sinNumeros = !$('.it-horas', el).value && !$('.it-gramos', el).value && !$('.it-comps', el).value;
      if (!$('.it-ficha', el).value && sinNumeros && !el.dataset.extra) vincularFicha(el);
      refrescarLinea(el);
    }
  });
  $(CTX[p].agregar).addEventListener('click', function () {
    var el = agregarLinea(p); $('.it-producto', el).focus();
    if (p === 'c-') prellenarEmpaque();
  });
  ligarTotal(p);
}
function alCambiarCantidad(el) {
  aplicarFichaLinea(el);
  refrescarLinea(el);
}

/* ---------- Revisar los productos antes de guardar ---------- */
function validarLineas(ls) {
  var e = [];
  var reales = ls.filter(function (l) { return !l.extra; });
  if (!reales.length && ls.length) e.push({ campo: 'producto', itemEl: ls[0].el, donde: 'cat', msg: 'Agrega al menos un producto.' });
  var varios = reales.length > 1, n = 0;
  ls.forEach(function (l) {
    if (!l.extra) n++;
    var donde = varios ? ' del producto ' + n : '';
    if (!l.extra) {
      if (!l.cat) e.push({ campo: 'producto', itemEl: l.el, donde: 'cat', msg: 'Elige la categoría' + donde + '.' });
      else if (l.sinCual && !l.cual) e.push({ campo: 'producto', itemEl: l.el, donde: 'cual', msg: 'Escribe qué producto es' + donde + '.' });
      else if (l.opcionFalta) e.push({ campo: 'producto', itemEl: l.el, donde: 'opcion', msg: 'Elige la versión' + donde + ' (con luz, sin luz...).' });
    }
    var h = $('.it-horas', l.el).value, g = $('.it-gramos', l.el).value;
    if (!decimalOk(h)) e.push({ campo: 'costo', itemEl: l.el, donde: 'horas', msg: 'Horas de impresión' + donde + ': escribe solo el número, por ejemplo 3,5.' });
    else if (!decimalOk(g)) e.push({ campo: 'costo', itemEl: l.el, donde: 'gramos', msg: 'Gramos de filamento' + donde + ': escribe solo el número, por ejemplo 120.' });
  });
  return e;
}
/* ---------- Calculadora de precio de un producto ---------- */
function abrirPrecioDeLinea(el) {
  var l = leerLinea(el);
  var minutos = 0, f = buscarFicha(l.fid); if (f) minutos = (Number(f.minutos) || 0) * l.cantidad;
  abrirPrecio({
    cant: l.cantidad, fichaId: l.fid || '',
    datos: { impresora: l.impresora, horas: Number(l.horas) || 0, gramos: Number(l.gramos) || 0, otros: l.comps, minutos: minutos },
    alUsar: function (precio, unidades) {
      var inp = $('.it-precio', el), u = Math.max(1, unidades || l.cantidad), uno = Math.ceil(precio / u);
      ponerDinero(inp, uno); inp.dataset.tocado = '1'; refrescarLinea(el);
      return 'Precio de cada uno: ' + dinero(uno) + (u > 1 ? ' (calculado para ' + u + ' unidades)' : '') + '. Lo puedes cambiar.';
    }
  });
}

/* ---------- Guardar los números de un producto como ficha ---------- */
function guardarLineaComoFicha(el) {
  var l = leerLinea(el);
  if (!(Number(l.horas) > 0) && !(Number(l.gramos) > 0)) { toast('Primero escribe las horas o los gramos de la impresión.', 'error'); return; }
  var base = baseFicha(l.cp ? l.cp.nombre : l.nombre, l.cp ? l.cp.categoria : (l.cat && l.cat !== OTRO ? l.cat : ''), l.impresora, Number(l.horas) || 0, Number(l.gramos) || 0, l.cantidad);
  if (l.cp) base.catalogoId = l.cp.id;
  base.alGuardar = function (f) { $('.it-ficha', el).value = f.id; el.dataset.fichaAuto = ''; refrescarLinea(el); };
  abrirFicha(base);
}
/* Al guardar un pedido: si un producto trae horas o gramos y no tiene ficha, se ofrece guardarla (una sola sugerencia) */
function sugerirFicha(d, ls) {
  if (!esV4()) return null;
  for (var i = 0; i < ls.length; i++) {
    var l = ls[i]; if (l.extra || !l.nombre) continue;
    if (!(Number(l.horas) > 0) && !(Number(l.gramos) > 0)) continue;
    var nombre = l.cp ? l.cp.nombre : l.nombre;
    if (l.fid || fichaParaProducto(l.cp, l.nombre) || fichaPorNombre(nombre)) continue;
    var b = baseFicha(nombre, l.cp ? l.cp.categoria : (l.cat && l.cat !== OTRO ? l.cat : ''), l.impresora, Number(l.horas) || 0, Number(l.gramos) || 0, l.cantidad);
    if (l.cp) b.catalogoId = l.cp.id;
    return b;
  }
  return null;
}
function pintarBloquesFichas() { $$('.it-ficha').forEach(opcionesFichas); $$('[data-item]').forEach(refrescarLinea); }

/* ---------- Pedidos que ya existían: se leen con la forma nueva ---------- */
function categoriaDeTexto(t) {
  var m = /^(.*?)\s*\(/.exec(String(t || '')), cat = (m ? m[1] : String(t || '')).trim();
  return categoriaEnLista(categoriasDePedido(), cat);
}
function lineasDePedido(pd) {
  if (pd.lineas && pd.lineas.length) return pd.lineas.map(canonLinea);
  var prod = String(pd.producto || '').trim(), partes = prod ? prod.split(' + ') : [], res = [];
  var conImpresion = Number(pd.horas) > 0 || Number(pd.gramos) > 0;
  var unir = function (o) {
    var cp = productoCatalogoPorNombre(o.n); if (cp) o.cid = String(cp.id);
    var cat = cp ? cp.categoria : categoriaDeTexto(o.n); if (cat) o.cat = categoriaEnLista(categoriasDePedido(), cat) || cat;
    return o;
  };
  if (partes.length <= 1) {
    var o = unir({ n: prod || 'Producto', q: Math.max(1, Number(pd.cantidad) || 1) });
    if (Number(pd.total) > 0 && pd.total % o.q === 0) o.pu = pd.total / o.q;
    if (pd.detalles) o.det = pd.detalles;
    if (pd.impresora) o.imp = pd.impresora;
    if (Number(pd.horas) > 0) o.h = Number(pd.horas);
    if (Number(pd.gramos) > 0) o.g = Number(pd.gramos);
    return [o];
  }
  var detalles = String(pd.detalles || '').split(' | '), usados = {};
  partes.forEach(function (seg) {
    var m = /^(.*?)(?:\s+x(\d+))?$/.exec(seg.trim());
    res.push(unir({ n: m[1].trim(), q: m[2] ? parseInt(m[2], 10) : 1 }));
  });
  detalles.forEach(function (d, i) {
    var j = d.indexOf(': '), nom = j > 0 ? d.slice(0, j) : '', hallada = null;
    res.forEach(function (o) { if (!hallada && nom && normTxt(o.n) === normTxt(nom)) hallada = o; });
    if (hallada) { hallada.det = (hallada.det ? hallada.det + ' | ' : '') + d.slice(j + 2); usados[i] = 1; }
  });
  var sobran = detalles.filter(function (d, i) { return d && !usados[i]; }).join(' | ');
  if (sobran) res[0].det = (res[0].det ? res[0].det + ' | ' : '') + sobran;
  if (conImpresion) {
    var x = { n: TXT_EXTRA, q: 1, x: 1 };
    if (pd.impresora) x.imp = pd.impresora;
    if (Number(pd.horas) > 0) x.h = Number(pd.horas);
    if (Number(pd.gramos) > 0) x.g = Number(pd.gramos);
    res.push(x);
  }
  return res;
}
