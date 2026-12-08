/** Reinicia los datos de demostración: npm run semilla (con la aplicación cerrada). */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { crearSistema } from '../src/app.js';
import { RepositorioJson } from '../src/persistencia/repositorioJson.js';
import { sembrar } from '../src/datos/semilla.js';

const ruta = process.env.LOTE_DATOS ?? path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data', 'almacen.json');
fs.rmSync(ruta, { force: true });
const s = crearSistema({ repo: new RepositorioJson(ruta) });
sembrar(s);
console.log(`Datos de demostración listos: ${s.repo.consultar('lotes').length} lotes y ${s.repo.consultar('movimientos').length} movimientos.`);
