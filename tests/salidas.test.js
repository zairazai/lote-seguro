// Casos de caja negra y pruebas del contrato de la salida de mercancía
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CASOS, HOY, ejecutarModerno, prepararEscenario } from '../src/verificacion/casosCajaNegra.js';
import { evaluarSalida, verificarPostcondiciones } from '../src/componentes/salidas/contrato.js';
import { sumarDias } from '../src/dominio/fechas.js';

for (const c of CASOS) {
  test(`${c.id} [${c.regla}] ${c.titulo}`, () => {
    const r = ejecutarModerno(c);
    assert.equal(r.respuesta, c.esperado, r.motivo);
    assert.equal(r.regla, c.regla);
    assert.ok(r.paso, `asignación incorrecta: ${JSON.stringify(r.asignacion)}`);
    assert.deepEqual(r.sistema.salidas.verificarInvariantes(), []);
  });
}

const SUP = { usuario: 'supervisor', rol: 'SUPERVISOR' };
function enEspera(actor) {
  const x = prepararEscenario(CASOS.find((c) => c.id === 'CN-17'));
  const r = x.sistema.salidas.solicitarSalida(x.entrada, actor ?? x.actor);
  return { ...x, s: x.sistema, id: r.salidaId, lote: () => x.sistema.inventario.obtenerLote(x.loteIds[0]) };
}

test('CT-01 La salida en espera reserva y el supervisor la contabiliza', () => {
  const { s, id, lote } = enEspera();
  assert.equal(lote().stock.reservada, 209);
  s.salidas.autorizarSalida(id, SUP);
  assert.deepEqual([lote().stock.reservada, lote().stock.entregada], [0, 209]);
  assert.deepEqual(s.salidas.verificarInvariantes(), []);
  assert.throws(() => s.salidas.autorizarSalida(id, SUP), /no está en espera/);
});

test('CT-02 Segregación: nadie autoriza su propia solicitud ni sin ser supervisor', () => {
  const { s, id, lote } = enEspera(SUP);
  assert.throws(() => s.salidas.autorizarSalida(id, SUP), /Segregación/);
  assert.throws(() => s.salidas.autorizarSalida(id, { usuario: 'otro', rol: 'ALMACEN' }), /supervisor/);
  assert.equal(lote().stock.reservada, 209);
});

test('CT-03 Cancelar devuelve lo reservado a libre', () => {
  const { s, id, lote } = enEspera();
  s.salidas.cancelarSalida(id, 'Pedido anulado', SUP);
  assert.deepEqual([lote().stock.reservada, lote().stock.libre], [0, 400]);
});

test('CT-04 No se autoriza si el lote perdió vida útil o el cliente fue bloqueado', () => {
  const a = enEspera();
  a.s.reloj.fijar(sumarDias(HOY, 150));
  assert.throws(() => a.s.salidas.autorizarSalida(a.id, SUP), /ya no es apto/);
  const b = enEspera();
  b.s.maestros.cambiarCliente(b.clientes.activo, false, 'admin');
  assert.throws(() => b.s.salidas.autorizarSalida(b.id, SUP), /bloqueado/);
});

test('CT-05 Las postcondiciones detectan asignaciones incorrectas', () => {
  const { sistema, material, loteIds, clientes } = prepararEscenario(CASOS.find((c) => c.id === 'CN-02'));
  const ctx = { folioDuplicado: false, cliente: sistema.repo.obtener('clientes', clientes.activo), material, cantidad: 10, temperatura: 4, aptos: sistema.inventario.lotesAptos(material) };
  const r = evaluarSalida(ctx);
  assert.ok(verificarPostcondiciones(ctx, r, HOY));
  const con = (asignacion) => () => verificarPostcondiciones(ctx, { ...r, asignacion }, HOY);
  assert.throws(con([{ loteId: loteIds[0], cantidad: 10 }]), /POST-4/);
  assert.throws(con([{ loteId: loteIds[1], cantidad: 9 }]), /POST-2/);
  assert.throws(con([{ loteId: 'L-999999', cantidad: 10 }]), /POST-3/);
  assert.throws(() => verificarPostcondiciones(ctx, { ...r, respuesta: 'DENEGADO' }, HOY), /POST-1/);
});

test('CT-06 Si se viola un invariante, la operación completa se revierte', () => {
  const { sistema: s, entrada, loteIds } = prepararEscenario(CASOS[0]);
  const l = s.inventario.obtenerLote(loteIds[0]);
  s.repo.guardar('lotes', { ...l, stock: { ...l.stock, libre: 101 } }); // se altera sin pasar por el kardex
  const antes = JSON.stringify(s.repo.instantanea());
  assert.throws(() => s.salidas.solicitarSalida(entrada, 'x'), /Violación de contrato.*I2.*I5/);
  assert.equal(JSON.stringify(s.repo.instantanea()), antes);
});
