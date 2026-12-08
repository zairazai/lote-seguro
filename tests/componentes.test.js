/** U3 y U5: inventario, kardex, trazabilidad, cumplimiento, seguridad y reingeniería. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { crearSistema } from '../src/app.js';
import { crearReloj, sumarDias } from '../src/dominio/fechas.js';
import { sembrar, PASSWORD_DEMO } from '../src/datos/semilla.js';
import { CASOS, HOY, compararLegacyVsModerno, ejecutarLegacy } from '../src/verificacion/casosCajaNegra.js';

const ALM = { usuario: 'ana.almacen', rol: 'ALMACEN' };
const CAL = { usuario: 'caro.calidad', rol: 'CALIDAD' };
function demo() {
  let ms = 1e6;
  const s = crearSistema({ reloj: crearReloj(HOY), ahoraMs: () => ms });
  sembrar(s);
  return { s, avanzar: (x) => { ms += x; } };
}
const entrada = { materialId: 'MAT-000001', proveedorId: 'P-000001', cantidad: 40, loteProveedor: 'nuevo', fechaProduccion: HOY, caducidad: sumarDias(HOY, 20), temperatura: 4 };
const control = (s, id) => s.cumplimiento.evaluar().find((c) => c.id === id);

test('IN-01 La entrada va completa a inspección y no es apta', () => {
  const { s } = demo();
  const l = s.inventario.registrarEntrada(entrada, ALM);
  assert.deepEqual([l.estadoCalidad, l.stock.calidad, l.stock.libre], ['EN_INSPECCION', 40, 0]);
  assert.throws(() => s.inventario.registrarEntrada(entrada, ALM), /ya fue recibido/);
});

test('IN-02 Se rechaza la entrada fuera de temperatura o caducada', () => {
  const { s } = demo();
  assert.throws(() => s.inventario.registrarEntrada({ ...entrada, temperatura: 9 }, ALM), /temperatura/);
  assert.throws(() => s.inventario.registrarEntrada({ ...entrada, temperatura: '' }, ALM), /temperatura/);
  assert.throws(() => s.inventario.registrarEntrada({ ...entrada, caducidad: HOY }, ALM), /caducada/);
});

test('IN-03 Quien recibe el lote no puede inspeccionarlo', () => {
  const { s } = demo();
  const { id } = s.inventario.registrarEntrada(entrada, ALM);
  assert.throws(() => s.inventario.decidirCalidad(id, { aprobado: true }, ALM), /Segregación/);
  assert.equal(s.inventario.decidirCalidad(id, { aprobado: true }, CAL).stock.libre, 40);
});

test('IN-04 Lo rechazado se bloquea y sólo desde ahí se desecha', () => {
  const { s } = demo();
  const { id } = s.inventario.registrarEntrada(entrada, ALM);
  assert.throws(() => s.inventario.desechar(id, 'Relleno', CAL), /bloqueado/);
  s.inventario.decidirCalidad(id, { aprobado: false, motivo: 'Envase roto' }, CAL);
  assert.equal(s.inventario.desechar(id, 'Destrucción', CAL).stock.desechada, 40);
});

test('IN-05 Un material refrigerado no admite más de 7 °C', () => {
  const { s } = demo();
  const m = { descripcion: 'Crema', regimen: 'REFRIGERADO', tempMin: 0, tempMax: 8, costo: 10, margenDias: 3, stockMinimo: 0 };
  assert.throws(() => s.maestros.registrarMaterial(m, 'admin'), /7 °C/);
});

test('KX-01 El kardex impide stock negativo y movimientos desconocidos', () => {
  const { s } = demo();
  assert.throws(() => s.kardex.mover('L-000008', 601, 10000, ALM), /insuficiente/);
  assert.throws(() => s.kardex.mover('L-000008', 999, 1, ALM), /inválida/);
  assert.throws(() => s.kardex.mover('L-000008', 601, 1.5, ALM), /entero/);
});

test('KX-02 El stock de la demostración se reconstruye sólo con los documentos', () => {
  const { s } = demo();
  const saldos = s.kardex.saldos();
  for (const l of s.inventario.listarLotes()) assert.deepEqual(saldos[l.id], l.stock);
});

test('TR-01 El retiro bloquea el lote, cancela reservas y localiza a los clientes', () => {
  const { s } = demo();
  const r = s.trazabilidad.retirarLote('L-000008', { causa: 'Alerta', medidas: 'Avisar' }, CAL);
  assert.deepEqual(r.primerNivel.map((x) => [x.clienteId, x.cantidad]), [['C-000001', 50]]);
  assert.equal(s.inventario.obtenerLote('L-000008').stock.libre, 0);
  const c = s.trazabilidad.retirarLote('L-000001', { causa: 'Alerta', medidas: 'Avisar' }, CAL);
  assert.deepEqual(c.salidasCanceladas, ['S-000002']);
  assert.deepEqual(s.salidas.verificarInvariantes(), []);
});

test('CU-01 C3 detecta lo caducado sin bloquear y el cierre diario lo corrige', () => {
  const { s } = demo();
  assert.equal(control(s, 'C3').cumple, false);
  assert.deepEqual(s.inventario.cierreDiario(CAL), ['L-000005']);
  assert.equal(control(s, 'C3').cumple, true);
});

test('CU-02 C5 exige completar el registro del retiro', () => {
  const { s } = demo();
  const r = s.trazabilidad.retirarLote('L-000008', { causa: 'Alerta', medidas: 'Avisar' }, CAL);
  assert.equal(control(s, 'C5').cumple, false);
  assert.throws(() => s.trazabilidad.registrarRecuperacion(r.id, { cantidad: 51, destinoFinal: 'Destrucción' }, CAL), /entre 0 y 50/);
  s.trazabilidad.registrarRecuperacion(r.id, { cantidad: 30, destinoFinal: 'Destrucción' }, CAL);
  assert.equal(control(s, 'C5').cumple, true);
  assert.equal(s.inventario.obtenerLote('L-000008').stock.bloqueada, 180);
});

test('CU-03 C6 y C8 detectan datos alterados por fuera del sistema', () => {
  const { s } = demo();
  const l = s.inventario.obtenerLote('L-000003');
  s.repo.guardar('lotes', { ...l, stock: { ...l.stock, libre: 1 } });
  const [a] = s.repo.listar('auditoria');
  s.repo.guardar('auditoria', { ...a, usuario: 'otro' });
  assert.equal(control(s, 'C6').cumple, false);
  assert.equal(control(s, 'C8').cumple, false);
});

test('SE-01 Contraseñas con hash y bloqueo tras cinco intentos', () => {
  const { s, avanzar } = demo();
  assert.ok(!JSON.stringify(s.repo.listar('usuarios')).includes(PASSWORD_DEMO));
  for (let i = 0; i < 5; i++) assert.throws(() => s.seguridad.iniciarSesion('admin', 'mala'), /incorrectos/);
  assert.throws(() => s.seguridad.iniciarSesion('admin', PASSWORD_DEMO), /bloqueada/);
  avanzar(5 * 60_000 + 1);
  assert.ok(s.seguridad.iniciarSesion('admin', PASSWORD_DEMO).token);
});

test('SE-02 Mínimo privilegio por función', () => {
  const { s } = demo();
  const niega = (rol, p) => assert.throws(() => s.seguridad.exigirPermiso({ usuario: 'x', rol }, p), /permiso/);
  niega('ADMIN', 'salidas.solicitar');
  niega('ALMACEN', 'calidad.decidir');
  niega('CALIDAD', 'salidas.autorizar');
  niega('AUDITOR', 'entradas.registrar');
});

test('RE-01 LoteSeguro pasa todos los casos; el legacy de ejemplo, no', () => {
  const { resumen } = compararLegacyVsModerno();
  assert.deepEqual(resumen, { casos: 18, legacyPasan: 3, modernoPasan: 18 });
});

test('RE-02 El legacy entrega producto caducado y deja existencias negativas', () => {
  assert.equal(ejecutarLegacy(CASOS.find((c) => c.id === 'CN-11')).respuesta, 'OK_CONTABILIZADA');
  assert.equal(ejecutarLegacy(CASOS.find((c) => c.id === 'CN-16')).inventario.renglones[0].cant, -1);
});
