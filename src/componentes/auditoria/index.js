// Bitácora de todo lo que pasa en el sistema.
// Cada registro guarda el hash del anterior, así que si alguien edita o borra
// uno, la cadena ya no cuadra y verificarCadena() lo detecta.
import crypto from 'node:crypto';

const GENESIS = '0'.repeat(64);

// Acepta el objeto de sesión o solo el nombre de usuario
export function nombreActor(actor) {
  if (actor && typeof actor === 'object') return actor.usuario ?? 'sistema';
  return actor ?? 'sistema';
}

function calcularHash(r) {
  const contenido = JSON.stringify([r.seq, r.fecha, r.usuario, r.accion, r.detalle, r.hashPrevio]);
  return crypto.createHash('sha256').update(contenido).digest('hex');
}

export function crearAuditoria({ repo, reloj }) {
  function ordenados() {
    return [...repo.consultar('auditoria')].sort((a, b) => a.seq - b.seq);
  }

  function registrar(usuario, accion, detalle = {}) {
    // El número sale del contador del repositorio; si la transacción falla, también regresa
    const id = repo.siguienteId('auditoria', 'A');
    const seq = Number(id.slice(2));
    const ultimo = seq > 1 ? repo.obtener('auditoria', `A-${String(seq - 1).padStart(6, '0')}`) : null;
    const registro = {
      id,
      seq,
      fecha: reloj.ahora(),
      usuario: nombreActor(usuario),
      accion,
      detalle,
      hashPrevio: ultimo?.hash ?? GENESIS,
    };
    registro.hash = calcularHash(registro);
    repo.guardar('auditoria', registro);
    return registro;
  }

  function verificarCadena() {
    const regs = ordenados();
    let previo = GENESIS;
    for (const r of regs) {
      if (r.hashPrevio !== previo || calcularHash(r) !== r.hash) {
        return { integra: false, registros: regs.length, rotoEn: r.seq };
      }
      previo = r.hash;
    }
    return { integra: true, registros: regs.length };
  }

  function listar({ limite = 200 } = {}) {
    return ordenados().reverse().slice(0, limite);
  }

  return { registrar, verificarCadena, listar };
}

export const ficha = Object.freeze({
  nombre: 'AUDITORIA',
  categoria: 'Transversal › Seguridad › Trazabilidad',
  facetas: { funcionalidad: 'bitácora encadenada SHA-256', tecnologia: 'node:crypto', origen: 'propio + biblioteca estándar', interfaz: 'registrar(), verificarCadena()' },
  dependencias: ['PERSISTENCIA'],
});
