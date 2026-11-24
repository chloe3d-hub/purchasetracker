/* Listas, chips y selects */
function pintarChips(contId, nombre, items, otroId, conOtro) {
  var cont = $('#' + contId);
  var previo = cont.querySelector('input:checked'); previo = previo ? previo.value : '';
  var todos = items.map(function (v) { return [v, v]; });
  if (conOtro) todos.push([OTRO, 'Otro']);
  cont.innerHTML = todos.map(function (p) {
    return '<label class="chip"><input type="radio" name="' + nombre + '" value="' + esc(p[0]) + '"><span>' + esc(p[1]) + '</span></label>';
  }).join('');
  if (previo) $$('input', cont).forEach(function (i) { if (i.value === previo) i.checked = true; });
  cont.onchange = function () {
    var sel = cont.querySelector('input:checked');
    if (otroId) $('#' + otroId).hidden = !(sel && sel.value === OTRO);
    if (otroId && sel && sel.value === OTRO) $('#' + otroId).focus();
  };
}
function pintarSelect(selId, items, placeholder) {
  var sel = $('#' + selId), previo = sel.value;
  sel.innerHTML = '<option value="">' + esc(placeholder) + '</option>' +
    items.map(function (v) { return '<option value="' + esc(v) + '">' + esc(v) + '</option>'; }).join('') +
    '<option value="' + OTRO + '">Otro…</option>';
  if (previo && (previo === OTRO || items.indexOf(previo) >= 0)) sel.value = previo;
  sel.onchange = function () {
    var o = $('#' + selId + '-otro');
    o.hidden = sel.value !== OTRO;
    if (!o.hidden) o.focus();
  };
}
function valorChips(nombre, otroId) {
  var s = document.querySelector('input[name="' + nombre + '"]:checked');
  if (!s) return '';
  return s.value === OTRO ? $('#' + otroId).value.trim() : s.value;
}
function valorSelect(selId) {
  var sel = $('#' + selId);
  return sel.value === OTRO ? $('#' + selId + '-otro').value.trim() : sel.value;
}
function pintarListas() {
  repoblarItems();
  pintarChips('chips-canal', 'canal', S.listas.canales, 'canal-otro', true);
  pintarChips('chips-metodo', 'metodo', S.listas.metodos, 'metodo-otro', true);
  pintarSelect('transportadora', S.listas.transportadoras, 'Elige una opción');
  pintarChips('chips-pago-metodo', 'pagoMetodo', S.listas.metodos, 'pago-metodo-otro', true);
  var estadoPrevio = $('#estado').value;
  $('#estado').innerHTML = ESTADOS.map(function (e) { return '<option>' + esc(e) + '</option>'; }).join('');
  if (estadoPrevio) $('#estado').value = estadoPrevio;
  $('#dl-canales').innerHTML = S.listas.canales.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('');
  $('#dl-transportadoras').innerHTML = S.listas.transportadoras.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('');
  $('#dl-metodos').innerHTML = S.listas.metodos.map(function (v) { return '<option value="' + esc(v) + '">'; }).join('');
  pintarDatalistFichas();
}

/* Campos de dinero con puntos de miles mientras se escribe */
function ligarDinero(inp, alCambiar) {
  inp.addEventListener('input', function () {
    var pos = inp.selectionStart;
    var antes = inp.value.slice(0, pos == null ? inp.value.length : pos).replace(/\D/g, '').length;
    var d = inp.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '');
    inp.value = d ? miles(parseInt(d, 10)) : '';
    var n = 0, i = 0;
    while (i < inp.value.length && n < antes) { if (/\d/.test(inp.value[i])) n++; i++; }
    try { inp.setSelectionRange(i, i); } catch (e) {}
    if (alCambiar) alCambiar();
  });
}
function ponerDinero(inp, n) { inp.value = n > 0 ? miles(n) : ''; }

/* Formulario: productos del pedido: ver 32-lineas.js */
function textoProducto(p) {
  var t = String(p.producto || '');
  return t.indexOf(' + ') >= 0 ? t : t + (p.cantidad > 1 ? ' × ' + p.cantidad : '');
}
/* Formulario: saldo */
function actualizarSaldo() {
  var total = soloNumero($('#total').value), pago = soloNumero($('#pago').value);
  var box = $('#saldo'), t = $('#saldo-t'), v = $('#saldo-v');
  if (!total) { box.setAttribute('data-estado', 'vacio'); t.textContent = 'Saldo pendiente'; v.textContent = '—'; return; }
  if (pago > total) { box.setAttribute('data-estado', 'exceso'); t.textContent = 'Revisa los valores'; v.textContent = 'Lo pagado supera el total'; return; }
  if (pago === total) { box.setAttribute('data-estado', 'pagado'); t.textContent = 'Estado del pago'; v.textContent = 'Pagado completo'; return; }
  box.setAttribute('data-estado', 'debe'); t.textContent = pago > 0 ? 'Todavía debe' : 'Debe todo'; v.textContent = dinero(total - pago);
}

/* Formulario: entrega */
function actualizarEntrega() {
  var r = document.querySelector('input[name="entregaTipo"]:checked');
  var tipo = r ? r.value : '';
  $('#bloque-envio').hidden = tipo !== 'Envío';
  $('#bloque-recogida').hidden = tipo !== 'Recogida';
}

/* Formulario: leer y validar */
function leerFormulario(items) {
  var f = $('#form');
  var comp = componerProductos(items);
  var v = function (n) { return (f.elements[n] ? f.elements[n].value : '').trim(); };
  var tipo = (document.querySelector('input[name="entregaTipo"]:checked') || {}).value || '';
  return {
    cliente: v('cliente'), contacto: v('contacto'),
    canal: valorChips('canal', 'canal-otro'),
    producto: comp.producto, cantidad: comp.cantidad, detalles: comp.detalles,
    total: soloNumero($('#total').value), pago: soloNumero($('#pago').value),
    metodoPago: valorChips('metodo', 'metodo-otro'),
    entregaFecha: isoDeTexto(v('entregaFecha')) || '', entregaTipo: tipo,
    entregaVia: tipo === 'Envío' ? valorSelect('transportadora') : (tipo === 'Recogida' ? v('puntoRecogida') : ''),
    direccion: tipo === 'Envío' ? v('direccion') : '',
    fecha: isoDeTexto(v('fecha')) || hoyISO(), estado: v('estado') || 'Recibido', notas: v('notas')
  };
}
function leerFormularioCompleto(items) {
  var d = leerFormulario(items);
  if (esV3()) {
    var c = costosDePedido('c-', items);
    Object.keys(c).forEach(function (k) { if (c[k] !== '') d[k] = c[k]; });
  }
  return d;
}
function validar(d, items) {
  var e = [];
  if (!d.cliente) e.push({ campo: 'cliente', msg: 'Escribe el nombre del cliente.' });
  if (!d.canal) e.push({ campo: 'canal', msg: 'Elige por dónde nos contactó.' });
  validarLineas(items).forEach(function (x) { e.push(x); });
  if (d.producto.length > (esV6() ? 300 : 160) || d.detalles.length > 600) e.push({ campo: 'items', msg: 'Son demasiados productos o detalles para un solo pedido. Divídelo en dos.' });
  if (!d.total) e.push({ campo: 'total', msg: 'Escribe el valor total.' });
  if (d.pago > d.total && d.total) e.push({ campo: 'pago', msg: 'Lo pagado no puede ser más que el total.' });
  var ftxt = $('#fecha').value.trim(), etxt = $('#entregaFecha').value.trim();
  var msgFecha = 'Escribe la fecha como día/mes/año, por ejemplo 21/10/2026.';
  if (ftxt && !isoDeTexto(ftxt)) e.push({ campo: 'fecha', msg: msgFecha });
  if (!etxt) e.push({ campo: 'entregaFecha', msg: 'Elige la fecha de entrega.' });
  else if (!isoDeTexto(etxt)) e.push({ campo: 'entregaFecha', msg: msgFecha });
  if (!d.entregaTipo) e.push({ campo: 'entregaTipo', msg: 'Elige si es envío o recogida.' });
  if (d.entregaTipo === 'Envío' && !d.entregaVia) e.push({ campo: 'transportadora', msg: 'Elige por dónde se envía.' });
  return e;
}
function mostrarErrores(errs) {
  $$('.err[data-for], .it-err, .it-cost-err').forEach(function (p) { p.textContent = ''; });
  $$('[aria-invalid]').forEach(function (el) { el.removeAttribute('aria-invalid'); });
  errs.forEach(function (x) {
    if (x.itemEl) {
      $(x.campo === 'costo' ? '.it-cost-err' : '.it-err', x.itemEl).textContent = x.msg;
      var campoEl = $(SEL_ERR[x.donde] || '.it-producto', x.itemEl); if (campoEl) campoEl.setAttribute('aria-invalid', 'true');
      return;
    }
    var p = $('.err[data-for="' + x.campo + '"]'); if (p) p.textContent = x.msg;
    var el = $('#' + x.campo); if (el && el.matches('input,select,textarea')) el.setAttribute('aria-invalid', 'true');
  });
  if (errs.length) {
    var x0 = errs[0], primero;
    if (x0.itemEl) primero = $(SEL_ERR[x0.donde] || '.it-producto', x0.itemEl);
    else primero = $('#' + x0.campo) || $('.err[data-for="' + x0.campo + '"]');
    var det = primero && primero.closest ? primero.closest('details') : null; if (det) det.open = true;
    if (primero) { primero.scrollIntoView({ block: 'center', behavior: 'smooth' }); if (primero.focus) primero.focus({ preventScroll: true }); }
  }
}
function limpiarFormulario() {
  $('#form').reset();
  ['canal-otro', 'metodo-otro', 'transportadora-otro'].forEach(function (id) { $('#' + id).hidden = true; });
  delete $('#total').dataset.tocado;
  ponerLineas('c-', null);
  ponerFecha('fecha', hoyISO());
  limpiarCostos('c-'); prellenarEmpaque();
  actualizarOrden('c-'); actualizarSaldo(); actualizarEntrega(); mostrarErrores([]);
}

/* Costos del pedido. El mismo bloque sirve en "Nuevo pedido" y en "Editar".
   La impresión (horas, gramos, componentes) se anota en cada producto. Aquí va lo que es de todo el pedido. */
function htmlCostos(p) {
  var dinero_ = function (id, etiqueta) {
    return '<div class="field"><label for="' + p + id + '">' + etiqueta + '</label><div class="money"><input id="' + p + id + '" type="text" inputmode="numeric" autocomplete="off"></div></div>';
  };
  return '<div class="stack">' +
    '<p class="hint">Las horas, los gramos y los componentes se anotan en cada producto, arriba. Aquí va lo que es de todo el pedido.</p>' +
    '<div class="grid2">' + dinero_('empaque', 'Empaque') + dinero_('envio', 'Envío que pagó el negocio') + '</div>' +
    dinero_('otros', 'Otros costos') +
    '<div class="saldo" id="' + p + 'resumen" data-estado="vacio" aria-live="polite"><span class="t">Costo y ganancia</span><span class="v">&mdash;</span></div>' +
    '<p class="hint" id="' + p + 'aviso"></p>' +
    '</div>';
}
function ligarCostos(p) {
  var refrescar = function () { pintarResumenCostos(p, soloNumero($(CTX[p].total).value)); };
  ['empaque', 'envio', 'otros'].forEach(function (k) { ligarDinero($('#' + p + k), refrescar); });
  $('#' + p + 'empaque').addEventListener('input', function () { this.dataset.tocado = '1'; });
}
function pintarImpresoras(p, actual) {
  var sel = $('#' + p + 'impresora'); if (!sel) return;
  pintarImpresorasSel(sel, actual);
}
function leerCostos(p) {
  var m = function (id) { var d = $('#' + p + id).value.replace(/\D/g, ''); return d ? parseInt(d, 10) : ''; };
  return { empaque: m('empaque'), envioNegocio: m('envio'), otros: m('otros') };
}
function ponerCostos(p, o) {
  o = o || {};
  ponerDinero($('#' + p + 'empaque'), Number(o.empaque) || 0);
  ponerDinero($('#' + p + 'envio'), Number(o.envioNegocio) || 0);
  ponerDinero($('#' + p + 'otros'), Number(o.otros) || 0);
}
function limpiarCostos(p) { ponerCostos(p, {}); $('#' + p + 'empaque').dataset.tocado = ''; pintarResumenCostos(p, soloNumero($('#total').value)); }
/* El empaque de Ajustes es POR UNIDAD: en un pedido nuevo se escribe solo, multiplicado por las unidades, hasta que Lorena lo cambie a mano */
function prellenarEmpaque() {
  var inp = $('#c-empaque'); if (!inp || !esV3() || inp.dataset.tocado) return;
  var unidades = unidadesDeLineas(leerLineas('c-')) || 1;
  var nuevo = Math.round((Number(S.config.empaque) || 0) * unidades);
  if ((nuevo > 0 ? miles(nuevo) : '') === inp.value) return;
  ponerDinero(inp, nuevo); pintarResumenCostos('c-', soloNumero($('#total').value));
}
/* Cuánto cuesta el pedido: lo de cada producto más empaque, envío y otros. Es la misma cuenta que hace el script al guardar. */
function calcularCostoLocal(p) {
  var c = leerCostos(p), ls = leerLineas(p), n = function (v) { return isFinite(Number(v)) ? Number(v) : 0; };
  var conImpresion = ls.some(function (l) { return n(l.horas) > 0 || n(l.gramos) > 0 || n(l.comps) > 0; });
  if (!(conImpresion || n(c.empaque) > 0 || n(c.envioNegocio) > 0 || n(c.otros) > 0)) return null;
  var suma = 0; ls.forEach(function (l) { suma += costoDeLineaLocal(l); });
  return Math.round(suma + n(c.empaque) + n(c.envioNegocio) + n(c.otros));
}
function pintarResumenCostos(p, total) {
  var box = $('#' + p + 'resumen'), av = $('#' + p + 'aviso');
  if (!box) return;
  var v = $('.v', box), costo = calcularCostoLocal(p);
  var faltan = [], vistos = {};
  leerLineas(p).forEach(function (l) { avisosLinea(l).forEach(function (a) { if (!vistos[a]) { vistos[a] = 1; faltan.push(a); } }); });
  av.textContent = faltan.length ? 'Para que el costo sea real ' + faltan.join(' y ') + '.' :
    'Todo esto es opcional. Lo puedes llenar después, cuando tengas las horas y los gramos reales.';
  if (costo === null) { box.setAttribute('data-estado', 'vacio'); v.textContent = '—'; return; }
  if (!total) { box.setAttribute('data-estado', 'debe'); v.textContent = 'Costo ' + dinero(costo); return; }
  var g = total - costo;
  box.setAttribute('data-estado', g >= 0 ? 'pagado' : 'exceso');
  v.textContent = (g >= 0 ? 'Ganancia ' : 'Pérdida ') + dinero(Math.abs(g)) + (g >= 0 ? ' · ' + Math.round(g * 100 / total) + '%' : '') + '  (costo ' + dinero(costo) + ')';
}
