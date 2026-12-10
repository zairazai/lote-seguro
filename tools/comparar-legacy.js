// Antes y después (U4): los mismos 18 casos contra el sistema viejo y contra LoteSeguro
import { compararLegacyVsModerno } from '../src/verificacion/casosCajaNegra.js';

const { filas, resumen: r } = compararLegacyVsModerno();
const marca = (ok) => (ok ? 'bien' : 'MAL ');
console.log('Caso   Regla  Esperado          Sistema viejo           LoteSeguro');
for (const f of filas) {
  console.log(`${f.id}  ${f.regla}     ${f.esperado.padEnd(16)}  ${marca(f.legacyPasa)} ${f.legacy.padEnd(17)}  ${marca(f.modernoPasa)} ${f.moderno}`);
}
console.log(`\nSistema viejo (simulado): ${r.legacyPasan} de ${r.casos}. LoteSeguro: ${r.modernoPasan} de ${r.casos}.`);
