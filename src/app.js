/**
 * Raíz de composición: ensambla los componentes mediante sus interfaces.
 * Ningún componente crea a otro, así que cualquiera puede reemplazarse.
 */
import { crearReloj } from './dominio/fechas.js';
import { RepositorioMemoria } from './persistencia/repositorioMemoria.js';
import { crearAuditoria, ficha as fAud } from './componentes/auditoria/index.js';
import { crearSeguridad, ficha as fSeg } from './componentes/seguridad/index.js';
import { crearMaestros, ficha as fMae } from './componentes/maestros/index.js';
import { crearKardex, ficha as fKar } from './componentes/kardex/index.js';
import { crearInventario, ficha as fInv } from './componentes/inventario/index.js';
import { crearSalidas, ficha as fSal } from './componentes/salidas/index.js';
import { crearTrazabilidad, ficha as fTra } from './componentes/trazabilidad/index.js';
import { crearCumplimiento, ficha as fCum } from './componentes/cumplimiento/index.js';

const fPer = {
  nombre: 'PERSISTENCIA', categoria: 'Transversal › Datos',
  facetas: { funcionalidad: 'almacenamiento con transacciones', origen: 'propio, reemplazable', interfaz: 'obtener(), listar(), guardar(), transaccion()' },
  dependencias: [],
};
export const CATALOGO_COMPONENTES = [fSal, fInv, fKar, fMae, fTra, fCum, fAud, fSeg, fPer];

export function crearSistema({ repo = new RepositorioMemoria(), reloj = crearReloj(), ahoraMs } = {}) {
  const auditoria = crearAuditoria({ repo, reloj });
  const seguridad = crearSeguridad({ repo, auditoria, ahoraMs });
  const maestros = crearMaestros({ repo, auditoria });
  const kardex = crearKardex({ repo, reloj });
  const inventario = crearInventario({ repo, reloj, auditoria, kardex });
  const salidas = crearSalidas({ repo, reloj, auditoria, inventario, kardex });
  const trazabilidad = crearTrazabilidad({ repo, reloj, auditoria, inventario, kardex, salidas });
  const cumplimiento = crearCumplimiento({ repo, reloj, auditoria, kardex });
  return { repo, reloj, auditoria, seguridad, maestros, kardex, inventario, salidas, trazabilidad, cumplimiento };
}
