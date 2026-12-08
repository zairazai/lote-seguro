/* Interfaz web de LoteSeguro. Sólo presenta datos: las reglas viven en src/componentes. */
const $ = (s, r = document) => r.querySelector(s);
const vista = $('#vista');
let sesion = null;

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const e = (v) => `<span class="e ${esc(v)}">${esc(String(v).replaceAll('_', ' '))}</span>`;
const num = (n) => Number(n).toLocaleString('es-MX');
const pesos = (n) => Number(n).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
const hora = (iso) => new Date(iso).toLocaleString('es-MX', { dateStyle: 'short', timeStyle: 'short' });
const puede = (p) => !p || sesion.permisos.includes(p);
const datos = (f) => Object.fromEntries(new FormData(f));
const opciones = (lista, texto) => lista.map((x) => `<option value="${esc(x.id)}">${esc(texto(x))}</option>`).join('');
const tabla = (cabeceras, filas, vacio = 'Sin registros.') => `<div class="tabla"><table><thead><tr>${cabeceras.map((c) => `<th${c.startsWith('#') ? ' class="n"' : ''}>${esc(c.replace('#', ''))}</th>`).join('')}</tr></thead><tbody>${filas.join('') || `<tr><td colspan="${cabeceras.length}" class="tenue">${vacio}</td></tr>`}</tbody></table></div>`;
const indice = (lista) => Object.fromEntries(lista.map((x) => [x.id, x]));

async function api(ruta, cuerpo) {
  const r = await fetch(`/api${ruta}`, cuerpo === undefined ? {} : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-LoteSeguro': '1' }, body: JSON.stringify(cuerpo) });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && sesion) entrar(null);
  if (!r.ok) throw new Error(d.error ?? `Error ${r.status}`);
  return d;
}

function avisar(texto, error = false) {
  const a = $('#aviso');
  a.textContent = texto;
  a.className = error ? 'error' : '';
  a.hidden = false;
  clearTimeout(avisar.t);
  avisar.t = setTimeout(() => { a.hidden = true; }, 5000);
}

/** Ejecuta una acción, avisa el resultado y refresca la vista. */
async function hacer(accion, exito) {
  try {
    const r = await accion();
    avisar(typeof exito === 'function' ? exito(r) : exito);
    await navegar();
  } catch (x) { avisar(x.message, true); }
}

function preguntar(titulo, texto, campos, boton) {
  const d = $('#dialogo');
  $('#d-titulo').textContent = titulo;
  $('#d-texto').textContent = texto;
  $('#d-ok').textContent = boton;
  $('#d-campos').innerHTML = campos.map(([n, t, tipo = 'text']) => `<label>${esc(t)}<input name="${n}" type="${tipo}" required ${tipo === 'number' ? 'min="0"' : 'minlength="3"'}></label>`).join('');
  d.returnValue = 'no';
  d.showModal();
  return new Promise((ok) => d.addEventListener('close', () => ok(d.returnValue === 'si' ? datos($('form', d)) : null), { once: true }));
}

function entrar(s) {
  sesion = s;
  $('#login').hidden = Boolean(s);
  $('#app').hidden = !s;
  if (!s) return;
  $('#quien').textContent = `${s.nombre} (${s.rol})`;
  for (const a of $('#menu').children) a.hidden = !puede(a.dataset.permiso);
  navegar();
}

$('#form-login').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  $('#login-error').textContent = '';
  try {
    await api('/login', datos(ev.target));
    ev.target.reset();
    entrar(await api('/sesion'));
  } catch (x) { $('#login-error').textContent = x.message; }
});
$('#salir').addEventListener('click', async () => { await api('/logout', {}).catch(() => {}); location.hash = ''; entrar(null); });

const VISTAS = {
  async tablero() {
    const t = await api('/tablero');
    vista.innerHTML = `<h1>Existencias</h1><p class="tenue">Al ${esc(t.hoy)}. «Apto» es lo que sí se puede entregar hoy: aprobado, sin retiro y con vida útil suficiente.</p>
      <div class="cifras"><div><b>${pesos(t.valorTotal)}</b>Valor del inventario</div><div><b>${t.enInspeccion}</b>Lotes en inspección</div><div><b>${t.enEspera}</b>Salidas por autorizar</div><div><b>${t.porCaducar.length}</b>Lotes que caducan en 7 días</div><div><b class="${t.vencidos.length ? 'mal' : ''}">${t.vencidos.length}</b>Caducados sin bloquear</div></div>
      ${t.vencidos.length && puede('cierre.ejecutar') ? '<p><button class="primario" id="cierre">Ejecutar cierre diario</button> Bloquea los lotes caducados.</p>' : ''}
      <div class="tarjeta">${tabla(['Material', 'Régimen', '#Apto', '#Libre', '#Calidad', '#Reservado', '#Bloqueado', '#Mínimo', '#Valor'], t.materiales.map((m) => `<tr><td><code>${m.id}</code> ${esc(m.descripcion)}</td><td>${esc(m.regimen.toLowerCase())}, ${m.tempMin} a ${m.tempMax} °C</td><td class="n ${m.bajoMinimo ? 'mal' : ''}"><b>${num(m.apto)}</b></td><td class="n">${num(m.stock.libre)}</td><td class="n">${num(m.stock.calidad)}</td><td class="n">${num(m.stock.reservada)}</td><td class="n">${num(m.stock.bloqueada)}</td><td class="n">${num(m.stockMinimo)}</td><td class="n">${pesos(m.valor)}</td></tr>`))}</div>`;
    $('#cierre')?.addEventListener('click', () => hacer(() => api('/cierre', {}), (r) => `Cierre diario: ${r.bloqueados.join(', ') || 'nada'} pasó a bloqueado`));
  },

  async salida() {
    const [clientes, materiales, reglas] = await Promise.all([api('/clientes'), api('/materiales'), api('/reglas')]);
    vista.innerHTML = `<h1>Salida de mercancía</h1><p class="tenue">Movimiento 601. Módulo crítico: revisa ocho reglas en orden y aplica la primera que se cumpla.</p>
      <div class="dos"><div><form id="f" class="tarjeta rejilla">
        <label>Folio del pedido (opcional)<input name="folio" placeholder="PED-2001"></label>
        <label>Cliente<select name="clienteId">${opciones(clientes, (c) => `${c.id} · ${c.nombre}${c.activo ? '' : ' [bloqueado]'}`)}<option value="C-999999">C-999999 · no registrado (prueba)</option></select></label>
        <label>Material<select name="materialId">${opciones(materiales, (m) => `${m.descripcion} (${m.tempMin} a ${m.tempMax} °C, ${pesos(m.costo)})`)}</select></label>
        <label>Cantidad<input name="cantidad" type="number" value="10"></label>
        <label>Temperatura del vehículo, °C<input name="temperatura" type="number" step="0.1" value="4"></label>
        <button class="primario">Solicitar salida</button></form><div id="r" aria-live="polite"></div></div>
      <div class="tarjeta"><h2>Reglas</h2><ul class="reglas">${Object.entries(reglas).map(([k, r]) => `<li data-k="${k}"><b>${k}</b> ${esc(r.texto)}</li>`).join('')}</ul></div></div>`;
    $('#f').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      try {
        const r = await api('/salidas', datos(ev.target));
        for (const li of vista.querySelectorAll('.reglas li')) li.classList.toggle('aplicada', li.dataset.k === r.regla);
        $('#r').innerHTML = `<div class="tarjeta resultado ${r.respuesta}"><h2>${esc(r.respuesta.replaceAll('_', ' '))}</h2><p><b>${r.regla}.</b> ${esc(r.motivo)}</p>${r.salidaId ? `<p>Documento <code>${r.salidaId}</code>, importe ${pesos(r.importe)}</p>` : ''}${r.asignacion.length ? tabla(['Lote', '#Cantidad', 'Caduca'], r.asignacion.map((a) => `<tr><td><code>${a.loteId}</code></td><td class="n">${num(a.cantidad)}</td><td>${a.caducidad}</td></tr>`)) : ''}</div>`;
      } catch (x) { avisar(x.message, true); }
    });
  },

  async salidas() {
    const [lista, clientes, materiales] = await Promise.all([api('/salidas'), api('/clientes'), api('/materiales')]);
    const C = indice(clientes), M = indice(materiales);
    vista.innerHTML = `<h1>Pedidos</h1><p class="tenue">Las salidas en espera las autoriza un supervisor distinto de quien las solicitó.</p><div class="tarjeta">${tabla(['Documento', 'Cliente', 'Material', '#Cantidad', '#Importe', 'Estado', 'Lotes', 'Solicitó / autorizó', ''], lista.map((s) => `<tr><td><code>${s.id}</code><br>${esc(s.folio)}</td><td>${esc(C[s.clienteId].nombre)}</td><td>${esc(M[s.materialId].descripcion)}</td><td class="n">${num(s.cantidad)}</td><td class="n">${pesos(s.importe)}</td><td>${e(s.estado)}<br><span class="chico tenue">${s.regla}: ${esc(s.motivo)}</span></td><td>${s.asignacion.map((a) => `<code>${a.loteId}</code> × ${num(a.cantidad)}`).join('<br>')}</td><td>${esc(s.solicitadaPor)}<br>${esc(s.autorizadaPor ?? '')}</td><td>${s.estado === 'EN_ESPERA' ? `${puede('salidas.autorizar') ? `<button class="primario" data-aut="${s.id}">Autorizar</button>` : ''}${puede('salidas.cancelar') ? `<button data-can="${s.id}">Cancelar</button>` : ''}` : ''}</td></tr>`))}</div>`;
    vista.onclick = async ({ target: { dataset: d } }) => {
      if (d.aut && await preguntar('Autorizar salida', `La salida ${d.aut} quedará autorizada a su nombre.`, [], 'Autorizar')) hacer(() => api(`/salidas/${d.aut}/autorizar`, {}), `Salida ${d.aut} contabilizada`);
      if (d.can) {
        const x = await preguntar('Cancelar salida', 'La cantidad reservada volverá a quedar libre.', [['motivo', 'Motivo']], 'Cancelar la salida');
        if (x) hacer(() => api(`/salidas/${d.can}/cancelar`, x), `Salida ${d.can} cancelada`);
      }
    };
  },

  async lotes() {
    const [lotes, materiales, retiros, { hoy }] = await Promise.all([api('/lotes'), api('/materiales'), api('/retiros'), api('/tablero')]);
    const M = indice(materiales);
    vista.innerHTML = `<h1>Lotes</h1><p class="tenue">Ordenados por caducidad. Abra el rastreo para ver de dónde vino un lote y a quién se entregó.</p><div class="tarjeta">${tabla(['Lote', 'Material', 'Caduca', 'Calidad', '#Calidad', '#Libre', '#Reserv.', '#Bloq.', '#Entreg.', ''], lotes.map((l) => `<tr><td><code>${l.id}</code><br><span class="chico tenue">${esc(l.loteProveedor)}</span></td><td>${esc(M[l.materialId].descripcion)}</td><td>${l.caducidad}${l.caducidad < hoy ? `<br>${e('CADUCADO')}` : ''}</td><td>${e(l.estadoCalidad)}${l.retirado ? ` ${e('RETIRADO')}` : ''}${l.motivoBloqueo ? `<br><span class="chico tenue">${esc(l.motivoBloqueo)}</span>` : ''}</td>${['calidad', 'libre', 'reservada', 'bloqueada', 'entregada'].map((k) => `<td class="n">${num(l.stock[k])}</td>`).join('')}<td><button data-ver="${l.id}">Rastreo</button>${l.estadoCalidad === 'EN_INSPECCION' && puede('calidad.decidir') ? `<button class="primario" data-si="${l.id}">Aprobar</button><button data-no="${l.id}">Rechazar</button>` : ''}${!l.retirado && puede('lotes.retirar') ? `<button data-ret="${l.id}">Retirar</button>` : ''}${l.stock.bloqueada && puede('lotes.desechar') ? `<button data-des="${l.id}">Desechar</button>` : ''}</td></tr>`))}</div>
      <div id="rastreo"></div>
      <div class="tarjeta"><h2>Retiros de producto</h2>${tabla(['Retiro', 'Lote y producto', 'Causa y medidas', 'Primer nivel de distribución', '#Recuperado', 'Destino', ''], retiros.map((r) => `<tr><td><code>${r.id}</code><br>${r.fechaDeteccion}</td><td><code>${r.loteId}</code><br>${esc(r.producto)}</td><td>${esc(r.causa)}<br><span class="tenue">${esc(r.medidas)}</span></td><td>${r.primerNivel.map((x) => `${esc(x.cliente)}: ${num(x.cantidad)}`).join('<br>') || 'No se había entregado'}</td><td class="n">${num(r.recuperada)} de ${num(r.cantidadEntregada)}</td><td>${esc(r.destinoFinal ?? `${r.destinoTemporal} (temporal)`)}</td><td>${puede('lotes.retirar') ? `<button data-rec="${r.id}">Registrar recuperación</button>` : ''}</td></tr>`), 'No se ha retirado ningún lote.')}</div>`;
    vista.onclick = async ({ target: { dataset: d } }) => {
      if (d.ver) {
        const t = await api(`/lotes/${d.ver}/rastreo`);
        $('#rastreo').innerHTML = `<div class="tarjeta"><h2>Rastreo de ${t.lote.id}</h2><p>${esc(t.material.descripcion)}, de ${esc(t.proveedor.nombre)} (lote de origen ${esc(t.lote.loteProveedor)}). Lo recibió ${esc(t.lote.recibidoPor)} el ${t.lote.recibidoEl} a ${t.lote.temperaturaEntrada} °C y lo inspeccionó ${esc(t.lote.inspeccionadoPor ?? 'nadie todavía')}.</p><div class="dos"><div><h2>Clientes que lo recibieron</h2>${tabla(['Cliente', 'Pedido', 'Fecha', '#Cantidad'], t.entregas.map((x) => `<tr><td>${esc(x.cliente)}</td><td>${esc(x.folio)}</td><td>${x.dia}</td><td class="n">${num(x.cantidad)}</td></tr>`), 'No se ha entregado.')}</div><div><h2>Movimientos</h2>${tabla(['Fecha', 'Clase', 'Movimiento', '#Cantidad'], t.movimientos.map((m) => `<tr><td>${m.dia}</td><td><b>${m.codigo}</b></td><td>${esc(m.texto)}</td><td class="n">${num(m.cantidad)}</td></tr>`))}</div></div></div>`;
        $('#rastreo').scrollIntoView({ block: 'nearest' });
      }
      if (d.si) hacer(() => api(`/lotes/${d.si}/calidad`, { aprobado: true }), `${d.si} liberado (321)`);
      const pedir = async (id, args, ruta, extra, ok) => { const x = await preguntar(...args); if (x) hacer(() => api(ruta, { ...x, ...extra }), ok); };
      if (d.no) pedir(d.no, ['Rechazar lote', `${d.no} pasará a bloqueado.`, [['motivo', 'Causa del rechazo']], 'Rechazar'], `/lotes/${d.no}/calidad`, { aprobado: false }, `${d.no} bloqueado (350)`);
      if (d.ret) pedir(d.ret, ['Retirar lote', `Se bloqueará ${d.ret}, se cancelarán sus salidas en espera y se listarán los clientes que lo recibieron.`, [['causa', 'Causa del retiro'], ['medidas', 'Medidas preventivas y correctivas']], 'Retirar lote'], `/lotes/${d.ret}/retirar`, {}, `${d.ret} retirado`);
      if (d.des) pedir(d.des, ['Desechar', `Todo lo bloqueado de ${d.des} se dará de baja.`, [['destino', 'Destino o método de destrucción']], 'Desechar'], `/lotes/${d.des}/desechar`, {}, `${d.des} desechado (555)`);
      if (d.rec) pedir(d.rec, ['Registrar recuperación', 'Cantidad devuelta por los clientes y su destino final.', [['cantidad', 'Cantidad recuperada', 'number'], ['destinoFinal', 'Destino final']], 'Registrar'], `/retiros/${d.rec}/recuperacion`, {}, 'Recuperación registrada');
    };
  },

  async entrada() {
    const [materiales, proveedores] = await Promise.all([api('/materiales'), api('/proveedores')]);
    vista.innerHTML = `<h1>Entrada de mercancía</h1><p class="tenue">Movimiento 101. Todo lote entra a inspección; lo libera Calidad, no quien lo recibió.</p><form id="f" class="tarjeta rejilla">
      <label>Material<select name="materialId">${opciones(materiales, (m) => `${m.descripcion} (${m.tempMin} a ${m.tempMax} °C)`)}</select></label>
      <label>Proveedor<select name="proveedorId">${opciones(proveedores, (p) => p.nombre)}</select></label>
      <label>Lote del proveedor<input name="loteProveedor" required></label><label>Cantidad<input name="cantidad" type="number" min="1" required></label>
      <label>Fecha de producción<input name="fechaProduccion" type="date" required></label><label>Caducidad<input name="caducidad" type="date" required></label>
      <label>Temperatura al recibir, °C<input name="temperatura" type="number" step="0.1" required></label><button class="primario">Registrar entrada</button></form>`;
    $('#f').addEventListener('submit', (ev) => { ev.preventDefault(); hacer(() => api('/entradas', datos(ev.target)), (l) => `${l.id} en inspección de calidad`); });
  },

  async kardex() {
    const [movs, materiales] = await Promise.all([api('/kardex'), api('/materiales')]);
    const M = indice(materiales);
    vista.innerHTML = `<h1>Kardex</h1><p class="tenue">Inventario perpetuo: ninguna cantidad cambia sin un documento de material.</p><div class="tarjeta">${tabla(['Documento', 'Fecha', 'Clase', 'Movimiento', 'Material', 'Lote', '#Cantidad', 'Referencia', 'Usuario'], movs.map((m) => `<tr><td><code>${m.id}</code></td><td>${m.dia}</td><td><b>${m.codigo}</b></td><td>${esc(m.texto)}</td><td>${esc(M[m.materialId].descripcion)}</td><td><code>${m.loteId}</code></td><td class="n">${num(m.cantidad)}</td><td>${esc(m.referencia)}</td><td>${esc(m.usuario)}</td></tr>`))}</div>`;
  },

  async cumplimiento() {
    const c = await api('/cumplimiento');
    vista.innerHTML = `<h1>Cumplimiento normativo</h1><p class="tenue">Cada control se calcula ahora mismo con los datos del sistema. Es un apoyo para la empresa; no sustituye una verificación sanitaria o fiscal.</p>
      <div class="cifras"><div><b>${c.filter((x) => x.cumple).length} de ${c.length}</b>Controles sin hallazgos</div></div>
      <div class="tarjeta">${tabla(['Control', 'Requisito', 'Cómo se comprueba', '#Revisados', 'Resultado'], c.map((x) => `<tr><td><b>${x.id}</b></td><td>${esc(x.requisito)}<br><span class="chico tenue">${esc(x.norma)}</span></td><td>${esc(x.control)}</td><td class="n">${num(x.revisados)}</td><td>${e(!x.cumple ? 'REVISAR' : x.revisados ? 'CUMPLE' : 'SIN_CASOS')}${x.hallazgos.map((h) => `<br><span class="chico mal">${esc(h)}</span>`).join('')}</td></tr>`))}</div>`;
  },

  async maestros() {
    const [mat, cli, pro] = await Promise.all([api('/materiales'), api('/clientes'), api('/proveedores')]);
    const g = puede('maestros.gestionar');
    const socio = (x, t) => `<form class="tarjeta rejilla" data-ruta="${x}"><h2>Nuevo ${t}</h2><label>Nombre<input name="nombre" required></label><label>RFC<input name="rfc" required maxlength="13"></label><label>Teléfono<input name="telefono"></label><button class="primario">Guardar</button></form>`;
    const filas = (l, cliente) => l.map((x) => `<tr><td><code>${x.id}</code></td><td>${esc(x.nombre)}</td><td>${esc(x.rfc)}</td><td>${e(x.activo ? 'ACTIVO' : 'BLOQUEADO')}</td><td>${g && cliente ? `<button data-cli="${x.id}" data-a="${x.activo ? '' : 1}">${x.activo ? 'Bloquear' : 'Activar'}</button>` : ''}</td></tr>`);
    vista.innerHTML = `<h1>Datos maestros</h1><p class="tenue">${['ADMIN', 'SUPERVISOR'].includes(sesion.rol) ? 'Vista completa.' : 'El RFC se muestra enmascarado porque su función no lo necesita.'}</p>
      <div class="tarjeta"><h2>Materiales</h2>${tabla(['Clave', 'Descripción', 'Régimen', 'Temperatura', '#Costo', '#Margen, días', '#Mínimo'], mat.map((m) => `<tr><td><code>${m.id}</code></td><td>${esc(m.descripcion)}</td><td>${esc(m.regimen.toLowerCase())}</td><td>${m.tempMin} a ${m.tempMax} °C</td><td class="n">${pesos(m.costo)}</td><td class="n">${m.margenDias}</td><td class="n">${num(m.stockMinimo)}</td></tr>`))}</div>
      <div class="dos"><div class="tarjeta"><h2>Clientes</h2>${tabla(['Clave', 'Nombre', 'RFC', 'Estado', ''], filas(cli, true))}</div><div class="tarjeta"><h2>Proveedores</h2>${tabla(['Clave', 'Nombre', 'RFC', 'Estado', ''], filas(pro))}</div></div>
      ${g ? `<form class="tarjeta rejilla" data-ruta="materiales"><h2>Nuevo material</h2><label>Descripción<input name="descripcion" required></label><label>Régimen<select name="regimen"><option>AMBIENTE</option><option>REFRIGERADO</option><option>CONGELADO</option></select></label>${[['tempMin', 'Temperatura mínima'], ['tempMax', 'Temperatura máxima'], ['costo', 'Costo'], ['margenDias', 'Vida útil mínima al entregar, días'], ['stockMinimo', 'Stock mínimo']].map(([n, t]) => `<label>${t}<input name="${n}" type="number" step="any" required></label>`).join('')}<button class="primario">Guardar</button></form><div class="dos">${socio('clientes', 'cliente')}${socio('proveedores', 'proveedor')}</div>` : ''}`;
    for (const f of vista.querySelectorAll('form')) f.addEventListener('submit', (ev) => { ev.preventDefault(); hacer(() => api(`/${f.dataset.ruta}`, datos(f)), (r) => `${r.id} guardado`); });
    vista.onclick = ({ target: { dataset: d } }) => { if (d.cli) hacer(() => api(`/clientes/${d.cli}/estado`, { activo: Boolean(d.a) }), `${d.cli} actualizado`); };
  },

  async auditoria() {
    const { cadena, registros } = await api('/auditoria');
    vista.innerHTML = `<h1>Bitácora</h1><div class="cifras"><div><b class="${cadena.integra ? 'ok' : 'mal'}">${cadena.integra ? 'Íntegra' : `Alterada en ${cadena.rotoEn}`}</b>Cadena SHA-256, ${num(cadena.registros)} registros</div></div><div class="tarjeta">${tabla(['#N.º', 'Fecha', 'Usuario', 'Acción', 'Detalle', 'Huella'], registros.map((r) => `<tr><td class="n">${r.seq}</td><td>${hora(r.fecha)}</td><td>${esc(r.usuario)}</td><td><b>${esc(r.accion.replaceAll('_', ' '))}</b></td><td class="chico">${esc(Object.entries(r.detalle).map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v ?? '—'}`).join(' · '))}</td><td><code>${r.hash.slice(0, 10)}</code></td></tr>`))}</div>`;
  },

  async reingenieria() {
    const { filas, resumen: r } = await api('/reingenieria');
    const m = (ok) => (ok ? '<b class="ok">✓</b>' : '<b class="mal">✗</b>');
    vista.innerHTML = `<h1>Antes y después</h1><p class="tenue">Los mismos casos de prueba, ejecutados ahora contra el módulo legacy de ejemplo (simulado) y contra LoteSeguro.</p><div class="cifras"><div><b class="mal">${r.legacyPasan} de ${r.casos}</b>Inventario 1.0</div><div><b class="ok">${r.modernoPasan} de ${r.casos}</b>LoteSeguro 2.0</div></div><div class="tarjeta">${tabla(['Caso', 'Situación', 'Regla', 'Esperado', 'Inventario 1.0', 'LoteSeguro 2.0'], filas.map((f) => `<tr><td><code>${f.id}</code></td><td>${esc(f.titulo)}</td><td>${f.regla}</td><td>${e(f.esperado)}</td><td>${e(f.legacy)} ${m(f.legacyPasa)}</td><td>${e(f.moderno)} ${m(f.modernoPasa)}</td></tr>`))}</div><p class="tenue chico">Una respuesta igual puede fallar si entregó el lote equivocado.</p>`;
  },

  async componentes() {
    vista.innerHTML = `<h1>Componentes</h1><p class="tenue">Catálogo por facetas.</p><div class="tarjeta">${tabla(['Componente', 'Categoría', 'Función', 'Interfaz', 'Depende de'], (await api('/componentes')).map((c) => `<tr><td><b>${c.nombre}</b></td><td>${esc(c.categoria)}</td><td>${esc(c.facetas.funcionalidad)}</td><td><span class="chico">${esc(c.facetas.interfaz)}</span></td><td class="chico">${esc(c.dependencias.join(', ') || 'Nada')}</td></tr>`))}</div>`;
  },
};

async function navegar() {
  if (!sesion) return;
  let n = location.hash.slice(1);
  const enlace = n && $(`#menu a[href="#${CSS.escape(n)}"]`);
  if (!enlace || enlace.hidden) n = 'tablero';
  for (const a of $('#menu').children) a.hash === `#${n}` ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  vista.onclick = null;
  try { await VISTAS[n](); } catch (x) { vista.innerHTML = `<p class="mal">${esc(x.message)}</p>`; }
}
window.addEventListener('hashchange', () => { navegar().then(() => vista.focus()); });
api('/sesion').then(entrar, () => entrar(null));
