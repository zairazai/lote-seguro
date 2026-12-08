/** Integración: HTTP → seguridad → componentes → bitácora, con persistencia en archivo. */
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { crearSistema } from '../src/app.js';
import { crearServidor } from '../src/server.js';
import { crearReloj } from '../src/dominio/fechas.js';
import { RepositorioJson } from '../src/persistencia/repositorioJson.js';
import { sembrar, PASSWORD_DEMO } from '../src/datos/semilla.js';

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'lote-'));
const archivo = path.join(dir, 'almacen.json');
let servidor, base;

before(async () => {
  const s = crearSistema({ repo: new RepositorioJson(archivo), reloj: crearReloj('2026-12-01') });
  sembrar(s);
  servidor = crearServidor(s);
  await new Promise((ok) => servidor.listen(0, '127.0.0.1', ok));
  base = `http://127.0.0.1:${servidor.address().port}/api`;
});
after(() => { servidor.close(); fs.rmSync(dir, { recursive: true }); });

async function llamar(ruta, { cuerpo, cookie = '', cabecera = true } = {}) {
  const r = await fetch(base + ruta, cuerpo ? { method: 'POST', body: JSON.stringify(cuerpo), headers: { Cookie: cookie, ...(cabecera && { 'X-LoteSeguro': '1' }) } } : { headers: { Cookie: cookie } });
  return { estado: r.status, datos: await r.json(), cookie: r.headers.get('set-cookie')?.split(';')[0] };
}
const login = async (usuario) => (await llamar('/login', { cuerpo: { usuario, password: PASSWORD_DEMO } })).cookie;
const salida = { clienteId: 'C-000001', materialId: 'MAT-000001', cantidad: 10, temperatura: 4 };

test('AP-01 Sin sesión responde 401', async () => assert.equal((await llamar('/tablero')).estado, 401));

test('AP-02 Salida completa: se contabiliza, queda en la bitácora y en el archivo', async () => {
  const r = await llamar('/salidas', { cuerpo: salida, cookie: await login('ana.almacen') });
  assert.equal(r.datos.respuesta, 'OK_CONTABILIZADA');
  const b = await llamar('/auditoria', { cookie: await login('alex.auditor') });
  assert.ok(b.datos.cadena.integra && b.datos.registros.some((x) => x.detalle.salidaId === r.datos.salidaId));
  assert.equal(new RepositorioJson(archivo).obtener('salidas', r.datos.salidaId).estado, 'CONTABILIZADA');
});

test('AP-03 Un rol sin permiso recibe 403', async () => {
  assert.equal((await llamar('/salidas', { cuerpo: salida, cookie: await login('admin') })).estado, 403);
});

test('AP-04 Se rechazan escrituras sin la cabecera de la aplicación (CSRF)', async () => {
  assert.equal((await llamar('/salidas', { cuerpo: salida, cookie: await login('ana.almacen'), cabecera: false })).estado, 403);
});

test('AP-05 Almacén ve el RFC enmascarado y sin teléfono', async () => {
  const { datos } = await llamar('/clientes', { cookie: await login('ana.almacen') });
  assert.ok(datos.every((c) => c.rfc.includes('******') && c.telefono === undefined));
});
