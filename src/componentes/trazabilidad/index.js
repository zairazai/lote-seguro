/**
 * Componente TRAZABILIDAD: rastreo y retiro de lotes (NOM-251-SSA1-2009, 6.7).
 * rastrear(loteId)  Ξ: origen, movimientos y clientes que recibieron el lote
 * retirarLote(loteId, { causa, medidas }, actor)
 *   PRE : lote no retirado ∧ causa y medidas documentadas
 *   POST (numeral 6.7.3: fecha, causa, producto, lote, primer nivel, cantidad recuperada, destino y medidas):
 *         retirado ∧ libre = calidad = reservada = 0 ∧ salidas en espera que lo usaban CANCELADAS ∧ registro de retiro
 */
import { CALIDAD } from '../../dominio/tipos.js';
import { exigir } from '../../dominio/errores.js';
import { nombreActor } from '../auditoria/index.js';

export function crearTrazabilidad({ repo, reloj, auditoria, inventario, kardex, salidas }) {
  function rastrear(loteId) {
    const lote = inventario.obtenerLote(loteId);
    const entregas = repo.consultar('salidas', (s) => s.estado === 'CONTABILIZADA' && s.asignacion.some((a) => a.loteId === loteId)).map((s) => ({
      salidaId: s.id, folio: s.folio, dia: s.contabilizadaEl, clienteId: s.clienteId, cliente: repo.obtener('clientes', s.clienteId).nombre,
      cantidad: s.asignacion.find((a) => a.loteId === loteId).cantidad,
    }));
    const { id, nombre } = repo.obtener('proveedores', lote.proveedorId);
    return { lote, material: repo.obtener('materiales', lote.materialId), proveedor: { id, nombre }, entregas, movimientos: kardex.listar({ loteId }).reverse() };
  }

  function retirarLote(loteId, d, actor) {
    const causa = String(d.causa ?? '').trim();
    const medidas = String(d.medidas ?? '').trim();
    exigir(!inventario.obtenerLote(loteId).retirado, 'El lote ya fue retirado');
    exigir(causa.length >= 3 && medidas.length >= 3, 'La causa y las medidas del retiro son obligatorias');
    return repo.transaccion(() => {
      const canceladas = repo.consultar('salidas', (s) => s.estado === 'EN_ESPERA' && s.asignacion.some((a) => a.loteId === loteId)).map((s) => s.id);
      for (const id of canceladas) salidas.cancelarSalida(id, `Retiro del lote ${loteId}`, actor);
      const l = inventario.obtenerLote(loteId);
      repo.guardar('lotes', { ...l, retirado: true, motivoBloqueo: `RETIRO: ${causa}`, estadoCalidad: l.estadoCalidad === CALIDAD.EN_INSPECCION ? CALIDAD.RECHAZADO : l.estadoCalidad });
      if (l.stock.libre) kardex.mover(loteId, 344, l.stock.libre, actor, `RETIRO: ${causa}`);
      if (l.stock.calidad) kardex.mover(loteId, 350, l.stock.calidad, actor, `RETIRO: ${causa}`);
      const t = rastrear(loteId);
      const r = repo.guardar('retiros', {
        id: repo.siguienteId('retiros', 'RET'), fechaDeteccion: reloj.hoy(), causa, producto: t.material.descripcion, loteId, loteProveedor: l.loteProveedor,
        cantidadEntregada: t.lote.stock.entregada, cantidadBloqueada: t.lote.stock.bloqueada, recuperada: 0, destinoTemporal: 'Área de bloqueados', destinoFinal: null, primerNivel: t.entregas, medidas,
        responsable: nombreActor(actor), salidasCanceladas: canceladas,
      });
      auditoria.registrar(actor, 'LOTE_RETIRADO', { loteId, retiroId: r.id, clientes: t.entregas.map((x) => x.clienteId) });
      salidas.asegurarInvariantes();
      return r;
    });
  }

  /** RegistrarRecuperacion PRE: 0 ≤ cantidad ≤ entregada(lote) ∧ destino final. POST: entregada → bloqueada. */
  function registrarRecuperacion(retiroId, d, actor) {
    const r = repo.obtener('retiros', retiroId);
    exigir(r, `Retiro no encontrado: ${retiroId}`, { estadoHttp: 404 });
    const cantidad = d.cantidad === '' || d.cantidad == null ? NaN : Number(d.cantidad);
    const destino = String(d.destinoFinal ?? '').trim();
    const entregada = inventario.obtenerLote(r.loteId).stock.entregada;
    exigir(Number.isInteger(cantidad) && cantidad >= 0 && cantidad <= entregada, `La cantidad recuperada debe estar entre 0 y ${entregada}`);
    exigir(destino.length >= 3, 'Indique el destino final del producto recuperado');
    return repo.transaccion(() => {
      if (cantidad) kardex.mover(r.loteId, 'DEV', cantidad, actor, retiroId);
      const n = repo.guardar('retiros', { ...r, recuperada: r.recuperada + cantidad, destinoFinal: destino });
      auditoria.registrar(actor, 'RETIRO_RECUPERACION', { retiroId, cantidad, destino });
      salidas.asegurarInvariantes();
      return n;
    });
  }

  const listarRetiros = () => repo.listar('retiros').sort((a, b) => b.id.localeCompare(a.id));
  return { rastrear, retirarLote, registrarRecuperacion, listarRetiros };
}

export const ficha = Object.freeze({
  nombre: 'TRAZABILIDAD', categoria: 'Inventario › Rastreo y retiro',
  facetas: { funcionalidad: 'rastreo de proveedor a cliente y retiro de lotes', origen: 'propio', interfaz: 'rastrear(), retirarLote()' },
  dependencias: ['SALIDAS', 'INVENTARIO', 'KARDEX', 'AUDITORIA', 'PERSISTENCIA'],
});
