/**
 * Componente KARDEX: inventario perpetuo.
 * Es el ÚNICO que cambia cantidades. Cada cambio deja un documento de material.
 *
 * mover(loteId, codigo, cantidad, actor, referencia)
 *   PRE : codigo ∈ MOVIMIENTO ∧ cantidad ∈ ℕ₁ ∧ stock(lote, de(codigo)) ≥ cantidad
 *   POST: stock'(de) = stock(de) − cantidad ∧ stock'(a) = stock(a) + cantidad ∧ #movimientos' = #movimientos + 1
 */
import { MOVIMIENTOS, STOCK } from '../../dominio/tipos.js';
import { exigir } from '../../dominio/errores.js';
import { nombreActor } from '../auditoria/index.js';

export function crearKardex({ repo, reloj }) {
  function mover(loteId, codigo, cantidad, actor, referencia = null) {
    const m = MOVIMIENTOS[codigo];
    exigir(m, `Clase de movimiento inválida: ${codigo}`);
    exigir(Number.isInteger(cantidad) && cantidad > 0, 'La cantidad del movimiento debe ser un entero positivo');
    const lote = repo.obtener('lotes', loteId);
    exigir(lote, `Lote no encontrado: ${loteId}`, { estadoHttp: 404 });
    if (m.de) {
      exigir(lote.stock[m.de] >= cantidad, `Stock ${m.de} insuficiente en ${loteId}: ${lote.stock[m.de]} de ${cantidad}`);
      lote.stock[m.de] -= cantidad;
    }
    lote.stock[m.a] += cantidad;
    return repo.transaccion(() => {
      repo.guardar('lotes', lote);
      return repo.guardar('movimientos', {
        id: repo.siguienteId('movimientos', 'MD'), codigo: String(codigo), texto: m.texto, loteId, materialId: lote.materialId,
        cantidad, de: m.de, a: m.a, dia: reloj.hoy(), fecha: reloj.ahora(), usuario: nombreActor(actor), referencia,
      });
    });
  }

  /** Reconstruye el stock de cada lote sólo a partir de los documentos. */
  function saldos() {
    const s = {};
    for (const m of repo.consultar('movimientos')) {
      s[m.loteId] ??= Object.fromEntries(STOCK.map((k) => [k, 0]));
      if (m.de) s[m.loteId][m.de] -= m.cantidad;
      s[m.loteId][m.a] += m.cantidad;
    }
    return s;
  }

  function listar({ loteId, materialId, limite = 300 } = {}) {
    return repo.listar('movimientos', (m) => (!loteId || m.loteId === loteId) && (!materialId || m.materialId === materialId))
      .sort((a, b) => b.id.localeCompare(a.id)).slice(0, limite);
  }

  return { mover, saldos, listar };
}

export const ficha = Object.freeze({
  nombre: 'KARDEX', categoria: 'Inventario › Contabilidad de existencias',
  facetas: { funcionalidad: 'inventario perpetuo por documento de material', origen: 'propio', interfaz: 'mover(), saldos()' },
  dependencias: ['PERSISTENCIA'],
});
