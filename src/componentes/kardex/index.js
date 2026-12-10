// Kardex: el único lugar donde cambian las cantidades.
// Cada movimiento pasa stock de un tipo a otro y deja su documento, así el
// inventario es perpetuo (LISR art. 76, fr. XIV). No se permite dejar negativos.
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

  // Recalcula el stock de cada lote sumando solo los movimientos (para el invariante I5)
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
