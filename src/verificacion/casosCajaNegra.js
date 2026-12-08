/**
 * Casos de CAJA NEGRA de SolicitarSalida (U2): (estado, estímulo) → (respuesta, asignación).
 * Se ejecutan contra LoteSeguro y contra el legacy de ejemplo (U4).
 */
import { crearSistema } from '../app.js';
import { crearReloj, sumarDias } from '../dominio/fechas.js';
import { InventarioLegacy } from '../legacy/InventarioLegacy.js';

export const HOY = '2026-12-01';
const ACTOR = { usuario: 'solicitante', rol: 'ALMACEN' };
// l(cantidad, días para caducar, condición): A aprobado · I en inspección · T retirado
const l = (cantidad, caduca, condicion = 'A') => ({ cantidad, caduca, condicion });
const e = { material: 'leche', cliente: 'activo', cantidad: 10, temperatura: 4 };

// leche: 0 a 7 °C, $22, margen de 5 días · camaron: −30 a −18 °C, $240, margen de 60 días
export const CASOS = [
  { id: 'CN-01', regla: 'R7', titulo: 'Salida normal de un solo lote', lotes: [l(100, 20)], entrada: e, esperado: 'OK_CONTABILIZADA', asignacion: [[0, 10]] },
  { id: 'CN-02', regla: 'R7', titulo: 'FEFO: sale primero lo que caduca antes', lotes: [l(100, 30), l(100, 10)], entrada: e, esperado: 'OK_CONTABILIZADA', asignacion: [[1, 10]] },
  { id: 'CN-03', regla: 'R7', titulo: 'Reparto entre dos lotes', lotes: [l(50, 30), l(6, 10)], entrada: e, esperado: 'OK_CONTABILIZADA', asignacion: [[1, 6], [0, 4]] },
  { id: 'CN-04', regla: 'R0', titulo: 'Folio ya procesado', lotes: [l(100, 20)], previa: true, entrada: { ...e, folio: 'PED-1' }, esperado: 'ERROR' },
  { id: 'CN-05', regla: 'R1', titulo: 'Cliente no registrado', lotes: [l(100, 20)], entrada: { ...e, cliente: 'inexistente' }, esperado: 'ERROR' },
  { id: 'CN-06', regla: 'R2', titulo: 'Cantidad cero', lotes: [l(100, 20)], entrada: { ...e, cantidad: 0 }, esperado: 'ERROR' },
  { id: 'CN-07', regla: 'R2', titulo: 'Cantidad sobre el máximo (1001)', lotes: [l(2000, 20)], entrada: { ...e, cantidad: 1001 }, esperado: 'ERROR' },
  { id: 'CN-08', regla: 'R2', titulo: 'Sin temperatura del vehículo', lotes: [l(100, 20)], entrada: { ...e, temperatura: '' }, esperado: 'ERROR' },
  { id: 'CN-09', regla: 'R3', titulo: 'Cliente bloqueado', lotes: [l(100, 20)], entrada: { ...e, cliente: 'bloqueado' }, esperado: 'DENEGADO' },
  { id: 'CN-10', regla: 'R4', titulo: 'Vehículo fuera de rango (12 °C)', lotes: [l(100, 20)], entrada: { ...e, temperatura: 12 }, esperado: 'DENEGADO' },
  { id: 'CN-11', regla: 'R5', titulo: 'Único lote caducado', lotes: [l(100, -1)], entrada: e, esperado: 'DENEGADO' },
  { id: 'CN-12', regla: 'R5', titulo: 'Vida útil menor al margen (4 de 5 días)', lotes: [l(100, 4)], entrada: e, esperado: 'DENEGADO' },
  { id: 'CN-13', regla: 'R7', titulo: 'Vida útil exactamente en el margen (5 días)', lotes: [l(100, 5)], entrada: e, esperado: 'OK_CONTABILIZADA', asignacion: [[0, 10]] },
  { id: 'CN-14', regla: 'R5', titulo: 'Único lote en inspección de calidad', lotes: [l(100, 20, 'I')], entrada: e, esperado: 'DENEGADO' },
  { id: 'CN-15', regla: 'R5', titulo: 'Único lote retirado', lotes: [l(100, 20, 'T')], entrada: e, esperado: 'DENEGADO' },
  { id: 'CN-16', regla: 'R5', titulo: 'Stock insuficiente (pide 10, hay 9)', lotes: [l(9, 20)], entrada: e, esperado: 'DENEGADO' },
  { id: 'CN-17', regla: 'R6', titulo: 'Importe sobre el límite ($50 160)', lotes: [l(400, 200)], entrada: { material: 'camaron', cliente: 'activo', cantidad: 209, temperatura: -20 }, esperado: 'EN_ESPERA', asignacion: [[0, 209]] },
  { id: 'CN-18', regla: 'R7', titulo: 'Importe bajo el límite ($49 920)', lotes: [l(400, 200)], entrada: { material: 'camaron', cliente: 'activo', cantidad: 208, temperatura: -20 }, esperado: 'OK_CONTABILIZADA', asignacion: [[0, 208]] },
];

export function prepararEscenario(caso) {
  const sistema = crearSistema({ reloj: crearReloj(HOY) });
  const { maestros: m, inventario, trazabilidad, salidas, reloj } = sistema;
  const base = { costo: 22, margenDias: 5, stockMinimo: 0 };
  const materiales = {
    leche: m.registrarMaterial({ ...base, descripcion: 'Leche', regimen: 'REFRIGERADO', tempMin: 0, tempMax: 7 }, 'prueba'),
    camaron: m.registrarMaterial({ ...base, descripcion: 'Camarón', regimen: 'CONGELADO', tempMin: -30, tempMax: -18, costo: 240, margenDias: 60 }, 'prueba'),
  };
  const clientes = {
    activo: m.registrarCliente({ nombre: 'Cliente activo', rfc: 'AAA010101AA1' }, 'prueba').id,
    bloqueado: m.registrarCliente({ nombre: 'Cliente bloqueado', rfc: 'BBB010101BB1', activo: false }, 'prueba').id,
    inexistente: 'C-999999',
  };
  const proveedorId = m.registrarProveedor({ nombre: 'Proveedor', rfc: 'PPP010101PP1' }, 'prueba').id;
  const material = materiales[caso.entrada.material];
  reloj.fijar(sumarDias(HOY, -30));
  const loteIds = caso.lotes.map((x, i) => {
    const { id } = inventario.registrarEntrada({ materialId: material.id, proveedorId, cantidad: x.cantidad, loteProveedor: `P${i}`, fechaProduccion: reloj.hoy(), caducidad: sumarDias(HOY, x.caduca), temperatura: material.tempMax }, 'recibe');
    if (x.condicion !== 'I') inventario.decidirCalidad(id, { aprobado: true }, 'inspecciona');
    if (x.condicion === 'T') trazabilidad.retirarLote(id, { causa: 'Prueba', medidas: 'Prueba' }, 'inspecciona');
    return id;
  });
  reloj.fijar(HOY);
  const entrada = { folio: caso.entrada.folio, clienteId: clientes[caso.entrada.cliente], materialId: material.id, cantidad: caso.entrada.cantidad, temperatura: caso.entrada.temperatura };
  if (caso.previa) salidas.solicitarSalida(entrada, ACTOR);
  return { sistema, entrada, loteIds, material, clientes, actor: ACTOR };
}

const esperada = (caso, ids) => (caso.asignacion ?? []).map(([i, q]) => `${ids[i]}:${q}`).join();

export function ejecutarModerno(caso) {
  const { sistema, entrada, loteIds } = prepararEscenario(caso);
  const r = sistema.salidas.solicitarSalida(entrada, ACTOR);
  const obtenida = r.asignacion.map((a) => `${a.loteId}:${a.cantidad}`).join();
  return { ...r, sistema, paso: r.respuesta === caso.esperado && obtenida === esperada(caso, loteIds) };
}

/** Adaptador: el legacy sólo conoce existencias; un lote retirado o en inspección es un renglón más. */
export function ejecutarLegacy(caso) {
  const inv = new InventarioLegacy();
  const ids = caso.lotes.map((x, i) => { inv.alta(`R${i}`, caso.entrada.material, x.cantidad, sumarDias(HOY, x.caduca), 'Proveedor', ''); return `R${i}`; });
  const x = caso.entrada;
  const vender = () => inv.vender(x.folio, x.cliente, x.material, x.cantidad, x.temperatura);
  if (caso.previa) vender();
  const r = vender();
  const respuesta = r.r === 'OK' ? 'OK_CONTABILIZADA' : 'DENEGADO';
  const obtenida = r.lotes.map((a) => `${a.clave}:${a.cant}`).join();
  return { respuesta, inventario: inv, paso: respuesta === caso.esperado && obtenida === esperada(caso, ids) };
}

export function compararLegacyVsModerno() {
  const filas = CASOS.map((c) => {
    const n = ejecutarModerno(c);
    const v = ejecutarLegacy(c);
    return { id: c.id, titulo: c.titulo, regla: c.regla, esperado: c.esperado, legacy: v.respuesta, legacyPasa: v.paso, moderno: n.respuesta, modernoPasa: n.paso };
  });
  return { filas, resumen: { casos: filas.length, legacyPasan: filas.filter((f) => f.legacyPasa).length, modernoPasan: filas.filter((f) => f.modernoPasa).length } };
}

