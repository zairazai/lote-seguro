/** U4 · Antes y después: npm run legacy:comparar */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compararLegacyVsModerno } from '../src/verificacion/casosCajaNegra.js';

const { filas, resumen: r } = compararLegacyVsModerno();
const m = (x) => (x ? '✔' : '✘');
const texto = [
  '# Antes y después', '', 'El módulo legacy es un ejemplo simulado para este proyecto.', '',
  '| Caso | Situación | Regla | Esperado | Inventario 1.0 | LoteSeguro 2.0 |', '|---|---|---|---|---|---|',
  ...filas.map((f) => `| ${f.id} | ${f.titulo} | ${f.regla} | ${f.esperado} | ${f.legacy} ${m(f.legacyPasa)} | ${f.moderno} ${m(f.modernoPasa)} |`), '',
  `**Inventario 1.0: ${r.legacyPasan} de ${r.casos}. LoteSeguro 2.0: ${r.modernoPasan} de ${r.casos}.**`,
].join('\n');
console.log(texto);
fs.writeFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'docs', 'evidencias', 'antes-despues.md'), `${texto}\n`);
