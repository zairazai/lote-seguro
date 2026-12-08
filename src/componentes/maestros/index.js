/**
 * Componente MAESTROS: materiales, proveedores y clientes.
 * registrarMaterial PRE: régimen válido ∧ tempMin ≤ tempMax ∧ (REFRIGERADO ⇒ tempMax ≤ 7) ∧ costo > 0 ∧ margenDias ≥ 0
 * registrarCliente / registrarProveedor PRE: RFC con formato válido y no repetido
 */
import { REGIMEN } from '../../dominio/tipos.js';
import { exigir } from '../../dominio/errores.js';

const RE_RFC = /^[A-ZÑ&]{3,4}\d{6}[A-Z0-9]{3}$/;
export const enmascararRfc = (r) => `${r.slice(0, 3)}******${r.slice(-3)}`;

export function crearMaestros({ repo, auditoria }) {
  const texto = (v, campo) => {
    const t = String(v ?? '').trim();
    exigir(t.length >= 3, `${campo} es obligatorio (mínimo 3 caracteres)`);
    return t;
  };

  function registrarMaterial(d, actor) {
    const descripcion = texto(d.descripcion, 'La descripción');
    const n = (k) => (d[k] === '' || d[k] == null ? NaN : Number(d[k]));
    exigir(REGIMEN.includes(d.regimen), 'Régimen de conservación inválido');
    exigir(['tempMin', 'tempMax', 'costo', 'margenDias', 'stockMinimo'].every((k) => Number.isFinite(n(k))), 'Temperaturas, costo, margen y stock mínimo son obligatorios');
    exigir(n('tempMin') <= n('tempMax'), 'La temperatura mínima no puede superar a la máxima');
    exigir(d.regimen !== 'REFRIGERADO' || n('tempMax') <= 7, 'Un material refrigerado no puede superar 7 °C (NOM-251-SSA1-2009, 5.5.2)');
    exigir(n('costo') > 0, 'El costo debe ser mayor que cero');
    exigir(Number.isInteger(n('margenDias')) && n('margenDias') >= 0, 'El margen de vida útil debe ser un entero no negativo');
    exigir(Number.isInteger(n('stockMinimo')) && n('stockMinimo') >= 0, 'El stock mínimo debe ser un entero no negativo');
    return repo.transaccion(() => {
      const m = repo.guardar('materiales', {
        id: repo.siguienteId('materiales', 'MAT'), descripcion, regimen: d.regimen, tempMin: n('tempMin'), tempMax: n('tempMax'),
        costo: n('costo'), margenDias: n('margenDias'), stockMinimo: n('stockMinimo'),
      });
      auditoria.registrar(actor, 'MATERIAL_CREADO', { materialId: m.id });
      return m;
    });
  }

  function registrarSocio(coleccion, prefijo, accion, d, actor) {
    const nombre = texto(d.nombre, 'El nombre');
    const rfc = String(d.rfc ?? '').trim().toUpperCase();
    exigir(RE_RFC.test(rfc), 'RFC con formato inválido');
    exigir(!repo.consultar(coleccion, (x) => x.rfc === rfc).length, 'Ya existe un registro con ese RFC');
    return repo.transaccion(() => {
      const s = repo.guardar(coleccion, { id: repo.siguienteId(coleccion, prefijo), nombre, rfc, telefono: String(d.telefono ?? '').trim(), activo: d.activo !== false });
      auditoria.registrar(actor, accion, { id: s.id });
      return s;
    });
  }
  const registrarCliente = (d, a) => registrarSocio('clientes', 'C', 'CLIENTE_CREADO', d, a);
  const registrarProveedor = (d, a) => registrarSocio('proveedores', 'P', 'PROVEEDOR_CREADO', d, a);

  function cambiarCliente(id, activo, actor) {
    const c = repo.obtener('clientes', id);
    exigir(c, `Cliente no encontrado: ${id}`, { estadoHttp: 404 });
    return repo.transaccion(() => {
      const r = repo.guardar('clientes', { ...c, activo: Boolean(activo) });
      auditoria.registrar(actor, r.activo ? 'CLIENTE_ACTIVADO' : 'CLIENTE_BLOQUEADO', { id });
      return r;
    });
  }

  const listar = (coleccion) => repo.listar(coleccion).sort((a, b) => a.id.localeCompare(b.id));
  /** Minimización de datos: sin teléfono y con el RFC enmascarado. */
  const proteger = (lista) => lista.map(({ telefono, ...x }) => ({ ...x, rfc: enmascararRfc(x.rfc) }));

  return { registrarMaterial, registrarCliente, registrarProveedor, cambiarCliente, listar, proteger };
}

export const ficha = Object.freeze({
  nombre: 'MAESTROS', categoria: 'Inventario › Datos maestros',
  facetas: { funcionalidad: 'materiales, proveedores y clientes', origen: 'propio', interfaz: 'registrarMaterial(), registrarCliente()' },
  dependencias: ['PERSISTENCIA', 'AUDITORIA'],
});
