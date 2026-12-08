/** Datos de demostración. Empresas, personas, RFC y precios son ficticios; las fechas son relativas a hoy. */
import { sumarDias } from '../dominio/fechas.js';

export const PASSWORD_DEMO = 'Demo#2026';
const USUARIOS = [
  ['ana.almacen', 'Ana · Almacén', 'ALMACEN'],
  ['caro.calidad', 'Caro · Calidad', 'CALIDAD'],
  ['sam.supervisor', 'Sam · Supervisión', 'SUPERVISOR'],
  ['sofi.supervisor', 'Sofi · Supervisión', 'SUPERVISOR'],
  ['admin', 'Administración', 'ADMIN'],
  ['alex.auditor', 'Alex · Auditoría', 'AUDITOR'],
];
// descripción, régimen, tempMin, tempMax, costo, margen de vida útil, stock mínimo
const MATERIALES = [
  ['Leche entera 1 L', 'REFRIGERADO', 0, 7, 22, 5, 200],
  ['Queso fresco 400 g', 'REFRIGERADO', 0, 4, 68, 10, 100],
  ['Camarón congelado 1 kg', 'CONGELADO', -30, -18, 240, 60, 150],
  ['Frijol pinto 1 kg', 'AMBIENTE', 5, 35, 32, 60, 300],
  ['Atún en lata 140 g', 'AMBIENTE', 5, 35, 18, 90, 500],
  ['Yogurt natural 1 kg', 'REFRIGERADO', 0, 7, 34, 7, 150],
];
const PROVEEDORES = [['Lácteos del Fuerte (ficticio)', 'LFU100101AA1'], ['Mariscos del Pacífico (ficticio)', 'MPA110202BB2'], ['Granos de Sinaloa (ficticio)', 'GSI120303CC3']];
const CLIENTES = [['Abarrotes La Esquina (ficticio)', 'AES130404DD4'], ['Súper Mochis Centro (ficticio)', 'SMC140505EE5'], ['Comedor Escolar Norte (ficticio)', 'CEN150606FF6'], ['Distribuidora Morosa (ficticio)', 'DMO160707GG7']];
// material, proveedor, cantidad, días desde la entrada, días para caducar, decisión de calidad
const LOTES = [
  [1, 1, 300, 6, 12, 'A'], [1, 1, 200, 10, 8, 'A'], [1, 1, 120, 14, 3, 'A'],
  [2, 1, 150, 8, 30, 'A'], [2, 1, 80, 20, 15, 'A'],
  [3, 2, 400, 30, 200, 'A'], [3, 2, 250, 90, 120, 'A'],
  [4, 3, 900, 40, 300, 'A'], [5, 3, 1500, 60, 700, 'A'],
  [6, 1, 180, 25, -1, 'A'], [6, 1, 240, 5, 20, 'A'],
  [6, 1, 100, 1, 25, null], [2, 1, 60, 3, 28, 'R'],
];

export function sembrar({ seguridad, maestros, inventario, salidas, reloj }) {
  const previa = reloj.fechaFijada();
  const hoy = reloj.hoy();
  const [almacen, calidad, sam] = USUARIOS.map(([usuario, , rol]) => ({ usuario, rol }));
  for (const [usuario, nombre, rol] of USUARIOS) seguridad.crearUsuario({ usuario, nombre, rol, password: PASSWORD_DEMO }, 'semilla');
  const mat = MATERIALES.map(([descripcion, regimen, tempMin, tempMax, costo, margenDias, stockMinimo]) => maestros.registrarMaterial({ descripcion, regimen, tempMin, tempMax, costo, margenDias, stockMinimo }, 'semilla'));
  const pro = PROVEEDORES.map(([nombre, rfc]) => maestros.registrarProveedor({ nombre, rfc, telefono: '668-000-0000' }, 'semilla'));
  const cli = CLIENTES.map(([nombre, rfc]) => maestros.registrarCliente({ nombre, rfc, telefono: '668-000-0000' }, 'semilla'));
  maestros.cambiarCliente(cli[3].id, false, 'semilla');

  // Las entradas se registran en orden cronológico
  const orden = LOTES.map((l, i) => ({ l, i })).sort((a, b) => b.l[3] - a.l[3]);
  for (const { l: [m, p, cantidad, hace, caduca, decision], i } of orden) {
    reloj.fijar(sumarDias(hoy, -hace));
    const material = mat[m - 1];
    const lote = inventario.registrarEntrada({
      materialId: material.id, proveedorId: pro[p - 1].id, cantidad, loteProveedor: `LP-${String(i + 1).padStart(3, '0')}`,
      fechaProduccion: sumarDias(hoy, -hace - 1), caducidad: sumarDias(hoy, caduca), temperatura: material.regimen === 'AMBIENTE' ? 24 : material.tempMax - 1,
    }, almacen);
    if (decision) inventario.decidirCalidad(lote.id, { aprobado: decision === 'A', motivo: decision === 'A' ? '' : 'Envase dañado' }, calidad);
  }
  reloj.fijar(previa);
  salidas.solicitarSalida({ folio: 'PED-1001', clienteId: cli[0].id, materialId: mat[0].id, cantidad: 50, temperatura: 4 }, almacen);
  salidas.solicitarSalida({ folio: 'PED-1002', clienteId: cli[1].id, materialId: mat[2].id, cantidad: 230, temperatura: -20 }, sam);
}
