/**
 * Contrato del módulo crítico SALIDAS.
 *   U1: esquema Z SolicitarSalida, postcondiciones e invariantes (docs/01-especificacion-Z.md)
 *   U2: caja negra R0–R7 y caja clara (docs/02-sala-limpia.md)
 *   U3: contrato del componente (docs/03-componentes.md)
 */
import { CALIDAD, ESTADO_SALIDA, POLITICA, RESPUESTA, STOCK } from '../../dominio/tipos.js';
import { ViolacionContrato } from '../../dominio/errores.js';
import { esApto } from '../inventario/index.js';

const { OK, DENEGADO, ERROR, EN_ESPERA } = RESPUESTA;

export const REGLAS = Object.freeze({
  R0: { respuesta: ERROR, texto: 'folio? ∈ folios → ERROR (pedido ya procesado)' },
  R1: { respuesta: ERROR, texto: 'cliente? ∉ clientes → ERROR (cliente no registrado)' },
  R2: { respuesta: ERROR, texto: 'material? ∉ materiales ∨ n? ∉ 1..1000 ∨ temp? ausente → ERROR (entrada inválida)' },
  R3: { respuesta: DENEGADO, texto: 'cliente? ∉ activos → DENEGADO (cliente bloqueado)' },
  R4: { respuesta: DENEGADO, texto: 'temp? ∉ rango(material?) → DENEGADO (cadena de frío)' },
  R5: { respuesta: DENEGADO, texto: 'disponible(material?) < n? → DENEGADO (stock apto insuficiente)' },
  R6: { respuesta: EN_ESPERA, texto: 'n? × costo(material?) > 50 000 → EN_ESPERA (autoriza otro supervisor)' },
  R7: { respuesta: OK, texto: 'en otro caso → OK_CONTABILIZADA (asignación FEFO)' },
});

/** Reparte n entre los lotes aptos, ya ordenados por caducidad. */
export function asignarFefo(aptos, n) {
  const asignacion = [];
  let falta = n;
  for (const l of aptos) {
    if (falta === 0) break;
    const cantidad = Math.min(l.stock.libre, falta);
    asignacion.push({ loteId: l.id, cantidad, caducidad: l.caducidad });
    falta -= cantidad;
  }
  return asignacion;
}

/** CAJA CLARA: función pura. El orden de los pasos forma parte de la especificación. */
export function evaluarSalida(ctx) {
  const { cliente, material, cantidad: n, temperatura: t, aptos } = ctx;
  const salida = (regla, motivo, asignacion = []) => ({ regla, respuesta: REGLAS[regla].respuesta, motivo, asignacion });
  // 1. Estado del folio
  if (ctx.folioDuplicado) return salida('R0', 'El folio del pedido ya fue procesado');
  // 2. Cliente
  if (!cliente) return salida('R1', 'El cliente no está registrado');
  // 3. Validez de la entrada
  if (!material) return salida('R2', 'El material no está registrado');
  if (!Number.isInteger(n) || n < 1 || n > POLITICA.MAX_POR_SALIDA) return salida('R2', `La cantidad debe ser un entero entre 1 y ${POLITICA.MAX_POR_SALIDA}`);
  if (!Number.isFinite(t)) return salida('R2', 'La temperatura del vehículo es obligatoria');
  // 4. Cliente bloqueado
  if (!cliente.activo) return salida('R3', 'El cliente está bloqueado');
  // 5. Cadena de frío
  if (t < material.tempMin || t > material.tempMax) {
    return salida('R4', `Vehículo a ${t} °C: ${material.descripcion} requiere de ${material.tempMin} a ${material.tempMax} °C`);
  }
  // 6. Existencias aptas
  const disponible = aptos.reduce((a, l) => a + l.stock.libre, 0);
  if (disponible < n) return salida('R5', `Stock apto insuficiente: ${disponible} de ${n} solicitadas`);
  const asignacion = asignarFefo(aptos, n);
  // 7. Importe alto: decide una persona distinta
  const importe = n * material.costo;
  if (importe > POLITICA.IMPORTE_AUTORIZACION) return salida('R6', `Importe de $${importe}: requiere autorización de un supervisor`, asignacion);
  // 8. Contabilizar
  return salida('R7', `Salida contabilizada: ${n} unidad(es) de ${material.descripcion}`, asignacion);
}

/**
 * POST-1 respuesta negativa ⇒ asignación vacía
 * POST-2 respuesta positiva ⇒ Σ asignado = n? ∧ ∀ lote · 0 < asignado ≤ libre
 * POST-3 todo lote asignado es apto y del material pedido
 * POST-4 FEFO: si queda saldo en un lote apto, no se asignó ninguno que caduque después
 */
export function verificarPostcondiciones(ctx, r, hoy) {
  const fallo = (m) => { throw new ViolacionContrato(m); };
  if ([ERROR, DENEGADO].includes(r.respuesta)) return r.asignacion.length ? fallo('POST-1: una negativa no entrega mercancía') : true;
  const porLote = new Map(r.asignacion.map((a) => [a.loteId, a.cantidad]));
  const suma = r.asignacion.reduce((a, x) => a + x.cantidad, 0);
  if (porLote.size !== r.asignacion.length || suma !== ctx.cantidad) fallo('POST-2: la suma asignada no es la solicitada');
  const aptos = new Map(ctx.aptos.map((l) => [l.id, l]));
  let ultima = '';
  for (const [id, q] of porLote) {
    const l = aptos.get(id);
    if (!l || l.materialId !== ctx.material.id || !esApto(l, ctx.material, hoy)) fallo(`POST-3: ${id} no es apto`);
    if (!(q > 0 && q <= l.stock.libre)) fallo(`POST-2: cantidad inválida en ${id}`);
    if (l.caducidad > ultima) ultima = l.caducidad;
  }
  for (const l of aptos.values()) {
    if (l.caducidad < ultima && l.stock.libre > (porLote.get(l.id) ?? 0)) fallo(`POST-4: ${l.id} caduca antes y aún tenía saldo`);
  }
  return true;
}

/**
 * Invariantes del esquema ALMACEN. Devuelve la lista de violaciones.
 * I1 ∀ l, k · stock(l, k) ∈ ℕ
 * I2 conservación: recibida(l) = Σ stock(l, k)
 * I3 stock(l, reservada) = Σ asignado a l en salidas EN_ESPERA
 * I4 stock libre, reservado o entregado ⇒ lote APROBADO por calidad
 * I5 stock(l, k) = saldo del kardex (inventario perpetuo)
 * I6 toda salida autorizada tiene autorizador ≠ solicitante
 */
export function verificarInvariantes(repo, kardex) {
  const v = [];
  const saldos = kardex.saldos();
  const reservas = {};
  for (const s of repo.consultar('salidas')) {
    if (s.estado === ESTADO_SALIDA.EN_ESPERA) for (const a of s.asignacion) reservas[a.loteId] = (reservas[a.loteId] ?? 0) + a.cantidad;
    if (s.autorizadaPor && s.autorizadaPor === s.solicitadaPor) v.push(`I6: ${s.id} autorizada por quien la solicitó`);
  }
  for (const l of repo.consultar('lotes')) {
    const q = STOCK.map((k) => l.stock[k]);
    if (!q.every((x) => Number.isInteger(x) && x >= 0)) v.push(`I1: ${l.id} con stock negativo o fraccionario`);
    if (q.reduce((a, b) => a + b, 0) !== l.recibida) v.push(`I2: ${l.id} no conserva la cantidad recibida`);
    if (l.stock.reservada !== (reservas[l.id] ?? 0)) v.push(`I3: ${l.id} con reservas que no corresponden a salidas en espera`);
    if (l.estadoCalidad !== CALIDAD.APROBADO && l.stock.libre + l.stock.reservada + l.stock.entregada > 0) v.push(`I4: ${l.id} utilizable sin aprobación de calidad`);
    if (STOCK.some((k) => l.stock[k] !== (saldos[l.id]?.[k] ?? 0))) v.push(`I5: ${l.id} no cuadra con el kardex`);
  }
  return v;
}
