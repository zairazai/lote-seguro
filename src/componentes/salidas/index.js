/**
 * Componente SALIDAS (MÓDULO CRÍTICO): salida de mercancía a un cliente.
 *
 * solicitarSalida({ folio?, clienteId, materialId, cantidad, temperatura }, actor)
 *   → { respuesta, regla, motivo, salidaId, importe, asignacion[] }
 *
 * Patrón: leer estado → caja clara pura → postcondiciones → transacción → invariantes.
 */
import { ESTADO_SALIDA, RESPUESTA } from '../../dominio/tipos.js';
import { ViolacionContrato, exigir } from '../../dominio/errores.js';
import { nombreActor } from '../auditoria/index.js';
import { esApto } from '../inventario/index.js';
import { evaluarSalida, verificarInvariantes, verificarPostcondiciones } from './contrato.js';

const ESTADO = {
  [RESPUESTA.OK]: ESTADO_SALIDA.CONTABILIZADA,
  [RESPUESTA.EN_ESPERA]: ESTADO_SALIDA.EN_ESPERA,
  [RESPUESTA.DENEGADO]: ESTADO_SALIDA.DENEGADA,
};
const numero = (v) => (v === '' || v == null ? NaN : Number(v));

export function crearSalidas({ repo, reloj, auditoria, inventario, kardex }) {
  function asegurarInvariantes() {
    const v = verificarInvariantes(repo, kardex);
    if (v.length) throw new ViolacionContrato(v.join(' | '));
  }

  function solicitarSalida(e, actor) {
    const hoy = reloj.hoy();
    const folio = String(e.folio ?? '').trim().toUpperCase() || null;
    const material = repo.obtener('materiales', e.materialId);
    const ctx = {
      folioDuplicado: Boolean(folio && repo.consultar('salidas', (s) => s.folio === folio).length),
      cliente: repo.obtener('clientes', e.clienteId),
      material,
      cantidad: numero(e.cantidad),
      temperatura: numero(e.temperatura),
      aptos: material ? inventario.lotesAptos(material, hoy) : [],
    };
    const r = evaluarSalida(ctx); // caja clara (U2)
    verificarPostcondiciones(ctx, r, hoy); // contrato (U1), antes de tocar el estado

    return repo.transaccion(() => {
      let s = null;
      if (r.respuesta !== RESPUESTA.ERROR) {
        const id = repo.siguienteId('salidas', 'S');
        s = repo.guardar('salidas', {
          id, folio: folio ?? id, fecha: reloj.ahora(), dia: hoy, clienteId: ctx.cliente.id, materialId: material.id,
          cantidad: ctx.cantidad, temperatura: ctx.temperatura, importe: ctx.cantidad * material.costo,
          estado: ESTADO[r.respuesta], regla: r.regla, motivo: r.motivo, asignacion: r.asignacion,
          solicitadaPor: nombreActor(actor), autorizadaPor: null, contabilizadaEl: r.respuesta === RESPUESTA.OK ? hoy : null,
        });
        for (const a of r.asignacion) kardex.mover(a.loteId, r.respuesta === RESPUESTA.OK ? 601 : 'RSV', a.cantidad, actor, s.id);
      }
      auditoria.registrar(actor, 'SALIDA_SOLICITADA', {
        salidaId: s?.id ?? null, folio, materialId: e.materialId ?? null, cantidad: e.cantidad ?? null, respuesta: r.respuesta, regla: r.regla,
      });
      asegurarInvariantes(); // si falla, se revierte todo
      return { ...r, salidaId: s?.id ?? null, importe: s?.importe ?? null };
    });
  }

  function enEspera(id) {
    const s = repo.obtener('salidas', id);
    exigir(s, `Salida no encontrada: ${id}`, { estadoHttp: 404 });
    exigir(s.estado === ESTADO_SALIDA.EN_ESPERA, `La salida ${id} no está en espera (${s.estado})`);
    return s;
  }

  /**
   * AutorizarSalida
   *  PRE : rol(actor) = SUPERVISOR ∧ actor ≠ solicitante ∧ EN_ESPERA ∧ cliente activo ∧ lotes reservados aún aptos
   *  POST: CONTABILIZADA ∧ lo reservado pasa a entregado
   */
  function autorizarSalida(id, actor) {
    exigir(actor?.rol === 'SUPERVISOR', 'Sólo un supervisor puede autorizar la salida', { estadoHttp: 403 });
    const s = enEspera(id);
    exigir(nombreActor(actor) !== s.solicitadaPor, 'Segregación de funciones: quien solicita no puede autorizar', { estadoHttp: 403 });
    const material = repo.obtener('materiales', s.materialId);
    exigir(repo.obtener('clientes', s.clienteId).activo, 'El cliente fue bloqueado; cancele la salida');
    exigir(s.asignacion.every((a) => esApto(inventario.obtenerLote(a.loteId), material, reloj.hoy())), 'Un lote reservado ya no es apto; cancele la salida y solicítela de nuevo');
    return repo.transaccion(() => {
      for (const a of s.asignacion) {
        kardex.mover(a.loteId, 'LIB', a.cantidad, actor, id);
        kardex.mover(a.loteId, 601, a.cantidad, actor, id);
      }
      const r = repo.guardar('salidas', { ...s, estado: ESTADO_SALIDA.CONTABILIZADA, autorizadaPor: nombreActor(actor), contabilizadaEl: reloj.hoy() });
      auditoria.registrar(actor, 'SALIDA_AUTORIZADA', { salidaId: id });
      asegurarInvariantes();
      return r;
    });
  }

  /** CancelarSalida PRE: EN_ESPERA ∧ motivo. POST: CANCELADA ∧ lo reservado vuelve a libre. */
  function cancelarSalida(id, motivo, actor) {
    const s = enEspera(id);
    const m = String(motivo ?? '').trim();
    exigir(m.length >= 3, 'Indique el motivo de la cancelación');
    return repo.transaccion(() => {
      for (const a of s.asignacion) kardex.mover(a.loteId, 'LIB', a.cantidad, actor, id);
      const r = repo.guardar('salidas', { ...s, estado: ESTADO_SALIDA.CANCELADA, motivo: m });
      auditoria.registrar(actor, 'SALIDA_CANCELADA', { salidaId: id, motivo: m });
      asegurarInvariantes();
      return r;
    });
  }

  const listarSalidas = () => repo.listar('salidas').sort((a, b) => b.id.localeCompare(a.id));
  return { solicitarSalida, autorizarSalida, cancelarSalida, listarSalidas, asegurarInvariantes, verificarInvariantes: () => verificarInvariantes(repo, kardex) };
}

export const ficha = Object.freeze({
  nombre: 'SALIDAS', categoria: 'Inventario › Salida de mercancía › Núcleo (crítico)',
  facetas: { funcionalidad: 'validar, asignar por FEFO y contabilizar', origen: 'propio, verificado en U1 y U2', interfaz: 'solicitarSalida(), autorizarSalida(), cancelarSalida()' },
  dependencias: ['INVENTARIO', 'KARDEX', 'AUDITORIA', 'PERSISTENCIA'],
});
