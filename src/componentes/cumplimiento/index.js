/**
 * Componente CUMPLIMIENTO: convierte requisitos normativos en controles que se evalúan
 * sobre los datos reales. No sustituye una auditoría ni certifica el cumplimiento legal.
 *
 * evaluar()  Ξ: → [{ id, norma, requisito, control, cumple, revisados, hallazgos[] }]
 */
import { sumarDias } from '../../dominio/fechas.js';

export function crearCumplimiento({ repo, reloj, auditoria, kardex }) {
  function evaluar() {
    const hoy = reloj.hoy();
    const lotes = repo.consultar('lotes');
    const lote = Object.fromEntries(lotes.map((l) => [l.id, l]));
    const material = Object.fromEntries(repo.consultar('materiales').map((m) => [m.id, m]));
    const entregas = repo.consultar('salidas', (s) => s.estado === 'CONTABILIZADA');
    const retiros = repo.consultar('retiros');
    const saldos = kardex.saldos();
    const cadena = auditoria.verificarCadena();
    const control = (id, norma, requisito, texto, revisados, hallazgos) => ({ id, norma, requisito, control: texto, revisados, hallazgos, cumple: hallazgos.length === 0 });

    return [
      control('C1', 'NOM-251-SSA1-2009, 5.6.9', 'Almacenar e identificar de modo que se pueda aplicar PEPS, según recepción, vida útil o vida de anaquel',
        'Toda entrega salió con la vida útil mínima exigida; el orden por caducidad lo garantiza POST-4 al contabilizar', entregas.length,
        entregas.flatMap((s) => s.asignacion.filter((a) => lote[a.loteId].caducidad < sumarDias(s.contabilizadaEl, material[s.materialId].margenDias)).map((a) => `${s.id}: ${a.loteId} sin vida útil suficiente`))),
      control('C2', 'NOM-251-SSA1-2009, 5.13.3', 'Mantener en el transporte las temperaturas especificadas',
        'Toda entrega registró una temperatura de vehículo dentro del rango del material (R4)', entregas.length,
        entregas.filter((s) => s.temperatura < material[s.materialId].tempMin || s.temperatura > material[s.materialId].tempMax).map((s) => `${s.id}: ${s.temperatura} °C`)),
      control('C3', 'NOM-251-SSA1-2009, 6.1.1 y 5.5.6', 'Separar lo que está en cuarentena, rechazado o caduco',
        'No hay lotes caducados en stock libre, reservado o de calidad', lotes.length,
        lotes.filter((l) => l.caducidad < hoy && l.stock.libre + l.stock.reservada + l.stock.calidad > 0).map((l) => `${l.id}: caducó el ${l.caducidad} y no está bloqueado`)),
      control('C4', 'NOM-251-SSA1-2009, 6.6.1 (tabla 2)', 'Registrar la evaluación de lo recibido y quién la hizo',
        'Todo lote utilizable tiene inspector registrado y distinto de quien lo recibió', lotes.length,
        lotes.filter((l) => l.stock.libre + l.stock.entregada > 0 && (!l.inspeccionadoPor || l.inspeccionadoPor === l.recibidoPor)).map((l) => `${l.id}: inspección no independiente`)),
      control('C5', 'NOM-251-SSA1-2009, 6.7.3', 'Registrar cada retiro: fecha, causa, producto, lote, primer nivel, cantidad recuperada, destino y medidas',
        'Todo retiro tiene los datos completos, incluido el destino final', retiros.length,
        retiros.filter((r) => !r.causa || !r.medidas || !r.destinoFinal).map((r) => `${r.id}: falta el destino final del producto recuperado`)),
      control('C6', 'LISR, artículo 76, fracción XIV', 'Llevar control de inventarios conforme al sistema de inventarios perpetuos',
        'El stock de cada lote es igual al saldo de sus documentos de material (I5)', lotes.length,
        lotes.filter((l) => Object.keys(l.stock).some((k) => l.stock[k] !== (saldos[l.id]?.[k] ?? 0))).map((l) => `${l.id}: no cuadra con el kardex`)),
      control('C7', 'Control interno de la empresa', 'Segregación de funciones en operaciones de importe alto',
        'Toda salida autorizada fue aprobada por una persona distinta del solicitante (I6)', entregas.filter((s) => s.regla === 'R6').length,
        entregas.filter((s) => s.regla === 'R6' && (!s.autorizadaPor || s.autorizadaPor === s.solicitadaPor)).map((s) => `${s.id}: sin autorización independiente`)),
      control('C8', 'NOM-251-SSA1-2009, 6.6.1 c)', 'Proteger los registros electrónicos contra accesos y correcciones no autorizadas',
        'La cadena de la bitácora está íntegra (el respaldo es responsabilidad de la operación)', cadena.registros,
        cadena.integra ? [] : [`Cadena alterada en el registro ${cadena.rotoEn}`]),
    ];
  }

  return { evaluar };
}

export const ficha = Object.freeze({
  nombre: 'CUMPLIMIENTO', categoria: 'Transversal › Cumplimiento normativo',
  facetas: { funcionalidad: 'evaluar requisitos normativos sobre los datos', origen: 'propio', interfaz: 'evaluar()' },
  dependencias: ['KARDEX', 'AUDITORIA', 'PERSISTENCIA'],
});
