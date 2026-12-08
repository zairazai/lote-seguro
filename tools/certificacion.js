/**
 * U2.4 · Certificación estadística por perfil de uso.
 *   npm run certificar              5 000 casos, semilla 2026
 *   npm run certificar -- 2000 7    2 000 casos, semilla 7
 * El perfil y el tiempo por operación son supuestos del proyecto, no mediciones de una empresa.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearSistema } from '../src/app.js';
import { crearReloj, sumarDias } from '../src/dominio/fechas.js';
import { sembrar } from '../src/datos/semilla.js';
import { InventarioLegacy } from '../src/legacy/InventarioLegacy.js';
import { esperadoSalida } from './oraculo.js';

const N = Number(process.argv[2] ?? 5000);
const SEMILLA = Number(process.argv[3] ?? 2026);
const MINUTOS = 3;
const PERFIL = [['SolicitarSalida', 0.45], ['ConsultarExistencias', 0.2], ['RegistrarEntrada', 0.14], ['DecidirCalidad', 0.12], ['ResolverEspera', 0.05], ['CierreDiario', 0.03], ['RetirarLote', 0.01]];

let a = SEMILLA >>> 0;
const rnd = () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), a | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32; };
const elegir = (l) => l[Math.floor(rnd() * l.length)];
const entero = (min, max) => min + Math.floor(rnd() * (max - min + 1));
const ponderar = (p) => { let x = rnd(); for (const [v, q] of p) if ((x -= q) < 0) return v; return p.at(-1)[0]; };

const reloj = crearReloj('2026-12-01');
const s = crearSistema({ reloj });
sembrar(s);
const ALM = { usuario: 'c.almacen', rol: 'ALMACEN' }, CAL = { usuario: 'c.calidad', rol: 'CALIDAD' }, SUP = { usuario: 'c.supervisor', rol: 'SUPERVISOR' };
const todos = (c) => s.repo.consultar(c);
const VIDA = { 'MAT-000001': 21, 'MAT-000002': 45, 'MAT-000003': 365, 'MAT-000004': 540, 'MAT-000005': 1000, 'MAT-000006': 30 };
const legacy = { casos: 0, fallos: 0 };
let folio = 0, lp = 0;

/** Cada operación devuelve null si fue correcta o la descripción del fallo. */
const OPS = {
  SolicitarSalida() {
    const m = elegir(todos('materiales'));
    const e = {
      folio: rnd() < 0.03 ? elegir(todos('salidas')).folio : `F-${++folio}`,
      clienteId: rnd() < 0.03 ? 'C-999999' : elegir(todos('clientes')).id,
      materialId: rnd() < 0.02 ? 'MAT-999999' : m.id,
      cantidad: rnd() < 0.04 ? elegir([0, -5, 1001, 2.5]) : rnd() < 0.12 ? entero(150, 400) : entero(1, 60),
      temperatura: rnd() < 0.02 ? '' : rnd() < 0.08 ? m.tempMax + entero(1, 10) : entero(m.tempMin, m.tempMax),
    };
    const estado = { lotes: todos('lotes'), salidas: todos('salidas'), clientes: todos('clientes'), materiales: todos('materiales') };
    const esp = esperadoSalida(estado, e, reloj.hoy());
    const inv = new InventarioLegacy();
    inv.renglones = estado.lotes.map((l) => ({ clave: l.id, producto: l.materialId, cant: l.stock.calidad + l.stock.libre + l.stock.reservada + l.stock.bloqueada }));
    const r = s.salidas.solicitarSalida(e, ALM);
    const v = inv.vender(e.folio, e.clienteId, e.materialId, e.cantidad, e.temperatura);
    legacy.casos += 1;
    if ((v.r === 'OK' ? 'OK_CONTABILIZADA' : 'DENEGADO') !== esp.respuesta || v.lotes.map((x) => `${x.clave}:${x.cant}`).join() !== esp.asignacion.join()) legacy.fallos += 1;
    const obt = r.asignacion.map((x) => `${x.loteId}:${x.cantidad}`).join();
    return r.respuesta === esp.respuesta && obt === esp.asignacion.join() ? null : `${JSON.stringify(e)} → ${r.respuesta} ${obt}; se esperaba ${esp.respuesta} ${esp.asignacion.join()}`;
  },
  ConsultarExistencias() {
    for (const m of s.inventario.tablero().materiales) {
      let libre = 0;
      for (const l of todos('lotes')) if (l.materialId === m.id) libre += l.stock.libre;
      if (libre !== m.stock.libre) return `${m.id}: ${m.stock.libre} ≠ ${libre}`;
    }
    return null;
  },
  RegistrarEntrada() {
    const m = elegir(todos('materiales'));
    const mala = rnd() < 0.08;
    const antes = todos('lotes').length;
    try {
      const l = s.inventario.registrarEntrada({ materialId: m.id, proveedorId: 'P-000001', cantidad: entero(80, 500), loteProveedor: `C${++lp}`, fechaProduccion: reloj.hoy(), caducidad: sumarDias(reloj.hoy(), VIDA[m.id]), temperatura: mala ? m.tempMax + 3 : m.tempMax }, ALM);
      return mala || l.stock.calidad !== l.recibida ? 'aceptó una entrada fuera de temperatura o sin inspección' : null;
    } catch (x) { return mala && todos('lotes').length === antes ? null : x.message; }
  },
  DecidirCalidad() {
    const l = todos('lotes').find((x) => x.estadoCalidad === 'EN_INSPECCION');
    if (!l) return null;
    const aprobado = rnd() > 0.05 && l.caducidad >= reloj.hoy();
    const r = s.inventario.decidirCalidad(l.id, { aprobado, motivo: 'Muestra no conforme' }, CAL);
    return (aprobado ? r.stock.libre : r.stock.bloqueada) === l.recibida ? null : `${l.id} mal liberado`;
  },
  ResolverEspera() {
    const x = todos('salidas').find((y) => y.estado === 'EN_ESPERA');
    if (!x) return null;
    const m = s.repo.obtener('materiales', x.materialId);
    const debe = x.asignacion.every((q) => { const l = s.repo.obtener('lotes', q.loteId); return !l.retirado && l.caducidad >= sumarDias(reloj.hoy(), m.margenDias); });
    let pudo = true;
    try { s.salidas.autorizarSalida(x.id, SUP); } catch { pudo = false; s.salidas.cancelarSalida(x.id, 'Lote no apto', SUP); }
    return pudo === debe ? null : `${x.id}: autorizada=${pudo}, debía=${debe}`;
  },
  CierreDiario() {
    reloj.fijar(sumarDias(reloj.hoy(), 1));
    s.inventario.cierreDiario(CAL);
    return todos('lotes').some((l) => l.caducidad < reloj.hoy() && l.stock.libre + l.stock.calidad > 0) ? 'quedó un lote caducado sin bloquear' : null;
  },
  RetirarLote() {
    const l = elegir(todos('lotes').filter((x) => !x.retirado));
    s.trazabilidad.retirarLote(l.id, { causa: 'Simulación', medidas: 'Simulación' }, CAL);
    const d = s.repo.obtener('lotes', l.id).stock;
    return d.libre + d.reservada + d.calidad === 0 ? null : `${l.id} retirado con stock utilizable`;
  },
};

const stats = Object.fromEntries(PERFIL.map(([op]) => [op, { casos: 0, fallos: 0 }]));
const detalle = [];
const inicio = Date.now();
for (let i = 1; i <= N; i++) {
  const op = ponderar(PERFIL);
  let f;
  try { f = OPS[op](); } catch (x) { f = `excepción: ${x.message}`; }
  if (!f) { const v = s.salidas.verificarInvariantes(); if (v.length) f = v[0]; }
  stats[op].casos += 1;
  if (f) { stats[op].fallos += 1; if (detalle.length < 10) detalle.push(`${op}: ${f}`); }
}

const fallos = Object.values(stats).reduce((x, y) => x + y.fallos, 0);
const horas = (N * MINUTOS) / 60;
const R = 1 - fallos / N;
const mtbf = fallos ? horas / fallos : horas / 3; // sin fallos: límite inferior al 95 % (regla del tres)
const certificado = mtbf >= 24;
const d = stats.SolicitarSalida;
const texto = [
  '# Certificación estadística de LoteSeguro 2.0', '',
  `Semilla ${SEMILLA}. ${N} casos de ${MINUTOS} minutos simulados: ${horas} h. El perfil de uso es un supuesto del proyecto.`, '',
  '| Operación | Probabilidad | Casos | Fallos |', '|---|---:|---:|---:|',
  ...PERFIL.map(([op, p]) => `| ${op} | ${p.toFixed(2)} | ${stats[op].casos} | ${stats[op].fallos} |`), `| **Total** | 1.00 | **${N}** | **${fallos}** |`, '',
  `- Fiabilidad observada: R = 1 − ${fallos}/${N} = ${R.toFixed(4)}${fallos ? '' : `. Con 95 % de confianza, R ≥ ${(1 - 3 / N).toFixed(4)} (regla del tres).`}`,
  fallos ? `- MTBF = ${horas}/${fallos} = ${mtbf.toFixed(1)} h (requisito: 24 h).` : `- Sin fallos en ${horas} h simuladas. Con 95 % de confianza, MTBF ≥ ${mtbf.toFixed(1)} h (requisito: 24 h).`,
  '- Los seis invariantes se verificaron después de cada caso.', '',
  '| Sistema | Salidas solicitadas | Fallos | R |', '|---|---:|---:|---:|',
  `| Inventario 1.0 (legacy de ejemplo) | ${legacy.casos} | ${legacy.fallos} | ${(1 - legacy.fallos / legacy.casos).toFixed(2)} |`, `| LoteSeguro 2.0 | ${d.casos} | ${d.fallos} | ${(1 - d.fallos / d.casos).toFixed(2)} |`, '',
  `**Dictamen: ${certificado ? 'CERTIFICADO' : 'NO CERTIFICADO'}.**`, ...detalle.map((x) => `- ${x}`),
].join('\n');
console.log(`${texto}\n\n(${((Date.now() - inicio) / 1000).toFixed(1)} s)`);
if (!process.env.SIN_REPORTE) fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'evidencias', 'certificacion.md'), `${texto}\n`);
process.exitCode = certificado ? 0 : 1;
