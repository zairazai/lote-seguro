// Vida de un lote: entra a calidad (101), se libera (321) o se bloquea (350),
// sale al cliente (601) y lo bloqueado se puede desechar (555).
import { CALIDAD, POLITICA, STOCK } from '../../dominio/tipos.js';
import { exigir } from '../../dominio/errores.js';
import { esFechaValida, sumarDias } from '../../dominio/fechas.js';
import { nombreActor } from '../auditoria/index.js';

// Un lote sirve si calidad lo aprobó, no está retirado y le queda la vida útil mínima
export function esApto(lote, material, hoy) {
  return lote.estadoCalidad === CALIDAD.APROBADO && !lote.retirado && lote.caducidad >= sumarDias(hoy, material.margenDias);
}

export function crearInventario({ repo, reloj, auditoria, kardex }) {
  function obtenerLote(id) {
    const l = repo.obtener('lotes', id);
    exigir(l, `Lote no encontrado: ${id}`, { estadoHttp: 404 });
    return l;
  }

  // Entrada de mercancía (101). Se rechaza si llega caducada o fuera de temperatura;
  // si pasa, todo el lote queda en inspección.
  function registrarEntrada(d, actor) {
    const hoy = reloj.hoy();
    const material = repo.obtener('materiales', d.materialId);
    const proveedor = repo.obtener('proveedores', d.proveedorId);
    const cantidad = Number(d.cantidad);
    const loteProveedor = String(d.loteProveedor ?? '').trim().toUpperCase();
    const temp = d.temperatura === '' || d.temperatura == null ? NaN : Number(d.temperatura);
    exigir(material, 'Material no registrado');
    exigir(proveedor, 'Proveedor no registrado');
    exigir(proveedor.activo, 'El proveedor está bloqueado');
    exigir(Number.isInteger(cantidad) && cantidad > 0, 'La cantidad debe ser un entero positivo');
    exigir(loteProveedor, 'La clave de lote del proveedor es obligatoria');
    exigir(!repo.consultar('lotes', (l) => l.proveedorId === d.proveedorId && l.materialId === d.materialId && l.loteProveedor === loteProveedor).length, 'Ese lote del proveedor ya fue recibido');
    exigir(esFechaValida(d.fechaProduccion) && d.fechaProduccion <= hoy, 'Fecha de producción inválida o futura');
    exigir(esFechaValida(d.caducidad) && d.caducidad > hoy, 'La mercancía está caducada o la fecha es inválida');
    exigir(Number.isFinite(temp) && temp >= material.tempMin && temp <= material.tempMax, `Entrada rechazada: la temperatura debe estar entre ${material.tempMin} y ${material.tempMax} °C`);
    return repo.transaccion(() => {
      const lote = repo.guardar('lotes', {
        id: repo.siguienteId('lotes', 'L'), materialId: material.id, proveedorId: proveedor.id, loteProveedor, recibida: cantidad,
        fechaProduccion: d.fechaProduccion, caducidad: d.caducidad, temperaturaEntrada: temp, recibidoEl: hoy, recibidoPor: nombreActor(actor),
        estadoCalidad: CALIDAD.EN_INSPECCION, inspeccionadoPor: null, retirado: false, motivoBloqueo: null,
        stock: Object.fromEntries(STOCK.map((k) => [k, 0])),
      });
      kardex.mover(lote.id, 101, cantidad, actor, loteProveedor);
      auditoria.registrar(actor, 'ENTRADA_REGISTRADA', { loteId: lote.id, materialId: material.id, cantidad });
      return obtenerLote(lote.id);
    });
  }

  // Calidad aprueba (321) o rechaza (350). Quien recibió el lote no puede inspeccionarlo.
  function decidirCalidad(loteId, { aprobado, motivo }, actor) {
    const l = obtenerLote(loteId);
    exigir(l.estadoCalidad === CALIDAD.EN_INSPECCION, `El lote ${loteId} no está en inspección`);
    exigir(typeof aprobado === 'boolean', 'Indique si el lote se aprueba o se rechaza');
    exigir(nombreActor(actor) !== l.recibidoPor, 'Segregación de funciones: quien recibe el lote no puede inspeccionarlo', { estadoHttp: 403 });
    exigir(!aprobado || l.caducidad >= reloj.hoy(), 'No se puede aprobar un lote caducado');
    const m = String(motivo ?? '').trim();
    exigir(aprobado || m.length >= 3, 'Indique la causa del rechazo');
    return repo.transaccion(() => {
      repo.guardar('lotes', { ...l, estadoCalidad: aprobado ? CALIDAD.APROBADO : CALIDAD.RECHAZADO, inspeccionadoPor: nombreActor(actor), motivoBloqueo: aprobado ? null : m });
      kardex.mover(loteId, aprobado ? 321 : 350, l.stock.calidad, actor, aprobado ? 'Inspección aprobada' : m);
      auditoria.registrar(actor, aprobado ? 'LOTE_APROBADO' : 'LOTE_RECHAZADO', { loteId, motivo: m });
      return obtenerLote(loteId);
    });
  }

  // Cierre del día: lo que ya caducó y seguía disponible pasa a bloqueado
  function cierreDiario(actor) {
    const hoy = reloj.hoy();
    const vencidos = repo.listar('lotes', (l) => l.caducidad < hoy && l.stock.libre + l.stock.calidad > 0);
    return repo.transaccion(() => {
      for (const l of vencidos) {
        repo.guardar('lotes', { ...l, motivoBloqueo: 'CADUCADO', estadoCalidad: l.estadoCalidad === CALIDAD.EN_INSPECCION ? CALIDAD.RECHAZADO : l.estadoCalidad });
        if (l.stock.libre) kardex.mover(l.id, 344, l.stock.libre, actor, 'CADUCADO');
        if (l.stock.calidad) kardex.mover(l.id, 350, l.stock.calidad, actor, 'CADUCADO');
      }
      auditoria.registrar(actor, 'CIERRE_DIARIO', { bloqueados: vencidos.map((l) => l.id) });
      return vencidos.map((l) => l.id);
    });
  }

  // Solo se desecha lo bloqueado, y hay que anotar a dónde va
  function desechar(loteId, destino, actor) {
    const l = obtenerLote(loteId);
    const d = String(destino ?? '').trim();
    exigir(l.stock.bloqueada > 0, 'Sólo se desecha stock bloqueado');
    exigir(d.length >= 3, 'Indique el destino o método de destrucción');
    return repo.transaccion(() => {
      kardex.mover(loteId, 555, l.stock.bloqueada, actor, d);
      auditoria.registrar(actor, 'LOTE_DESECHADO', { loteId, cantidad: l.stock.bloqueada, destino: d });
      return obtenerLote(loteId);
    });
  }

  // Lotes que sí se pueden entregar, del que caduca primero al último
  function lotesAptos(material, hoy = reloj.hoy()) {
    return repo.consultar('lotes', (l) => l.materialId === material.id && l.stock.libre > 0 && esApto(l, material, hoy))
      .sort((a, b) => a.caducidad.localeCompare(b.caducidad) || a.id.localeCompare(b.id));
  }

  const listarLotes = () => repo.listar('lotes').sort((a, b) => a.caducidad.localeCompare(b.caducidad) || a.id.localeCompare(b.id));

  function tablero() {
    const hoy = reloj.hoy();
    const lotes = repo.consultar('lotes');
    const materiales = repo.consultar('materiales').map((m) => {
      const propios = lotes.filter((l) => l.materialId === m.id);
      const s = Object.fromEntries(STOCK.map((k) => [k, propios.reduce((a, l) => a + l.stock[k], 0)]));
      const apto = lotesAptos(m, hoy).reduce((a, l) => a + l.stock.libre, 0);
      return { ...m, stock: s, apto, valor: (s.calidad + s.libre + s.reservada + s.bloqueada) * m.costo, bajoMinimo: apto < m.stockMinimo };
    });
    const vivos = lotes.filter((l) => l.stock.libre + l.stock.calidad > 0);
    return {
      hoy,
      materiales,
      valorTotal: materiales.reduce((a, m) => a + m.valor, 0),
      porCaducar: vivos.filter((l) => l.caducidad >= hoy && l.caducidad <= sumarDias(hoy, POLITICA.DIAS_ALERTA)),
      vencidos: vivos.filter((l) => l.caducidad < hoy),
      enInspeccion: lotes.filter((l) => l.stock.calidad > 0).length,
      enEspera: repo.consultar('salidas', (s) => s.estado === 'EN_ESPERA').length,
    };
  }

  return { registrarEntrada, decidirCalidad, cierreDiario, desechar, lotesAptos, obtenerLote, listarLotes, tablero };
}

export const ficha = Object.freeze({
  nombre: 'INVENTARIO', categoria: 'Inventario › Gestión de lotes',
  facetas: { funcionalidad: 'entrada, calidad, caducidad y FEFO', origen: 'propio', interfaz: 'registrarEntrada(), decidirCalidad(), lotesAptos()' },
  dependencias: ['KARDEX', 'AUDITORIA', 'PERSISTENCIA'],
});
