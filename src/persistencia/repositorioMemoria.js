/**
 * Componente PERSISTENCIA — implementación en memoria.
 *
 * Interfaz IRepositorio (contrato común a todas las implementaciones):
 *   obtener(coleccion, id)          -> objeto | null
 *   listar(coleccion, filtro?)      -> objeto[]   (copias)
 *   consultar(coleccion, filtro?)   -> objeto[]   (sólo lectura, sin copia)
 *   guardar(coleccion, objeto)      -> objeto   (objeto.id requerido)
 *   siguienteId(coleccion, prefijo) -> string   (p. ej. "L-000012")
 *   transaccion(fn)                 -> resultado de fn; si fn lanza, se revierte
 *   instantanea() / restaurar(datos)
 *
 * Al ser reemplazable (memoria ↔ archivo JSON ↔ futura BD relacional), los
 * componentes de negocio no saben dónde viven los datos (U3: reemplazable).
 */

export const COLECCIONES = Object.freeze([
  'materiales',
  'proveedores',
  'clientes',
  'lotes',
  'movimientos',
  'salidas',
  'retiros',
  'auditoria',
  'usuarios',
]);

const clonar = (x) => structuredClone(x);

/** Congela en profundidad: lo almacenado no puede modificarse "por fuera". */
function congelar(x) {
  if (x && typeof x === 'object' && !Object.isFrozen(x)) {
    for (const v of Object.values(x)) congelar(v);
    Object.freeze(x);
  }
  return x;
}

export class RepositorioMemoria {
  constructor(datosIniciales = null) {
    this.datos = RepositorioMemoria.vacio();
    if (datosIniciales) this.restaurar(datosIniciales);
  }

  static vacio() {
    const d = { contadores: {} };
    for (const c of COLECCIONES) d[c] = {};
    return d;
  }

  #coleccion(nombre) {
    const col = this.datos[nombre];
    if (!col || nombre === 'contadores') throw new Error(`Colección desconocida: ${nombre}`);
    return col;
  }

  obtener(coleccion, id) {
    const obj = this.#coleccion(coleccion)[id];
    return obj ? clonar(obj) : null;
  }

  listar(coleccion, filtro = null) {
    return this.consultar(coleccion, filtro).map(clonar);
  }

  /**
   * Lectura sin copia para consultas de sólo lectura frecuentes (stock,
   * invariantes, selección de lotes). Devuelve objetos congelados.
   */
  consultar(coleccion, filtro = null) {
    const todos = Object.values(this.#coleccion(coleccion));
    return filtro ? todos.filter(filtro) : todos;
  }

  guardar(coleccion, objeto) {
    if (!objeto || !objeto.id) throw new Error('El objeto a guardar requiere id');
    const col = this.#coleccion(coleccion);
    if (this.diario) {
      // Diario de deshacer: se guarda el valor previo sólo la primera vez que se toca.
      const clave = `${coleccion}\u0000${objeto.id}`;
      if (!this.diario.has(clave)) this.diario.set(clave, { coleccion, id: objeto.id, previo: col[objeto.id] });
    }
    col[objeto.id] = congelar(clonar(objeto));
    this.alCambiar();
    return clonar(objeto);
  }

  siguienteId(coleccion, prefijo) {
    const n = (this.datos.contadores[coleccion] ?? 0) + 1;
    this.datos.contadores[coleccion] = n;
    return `${prefijo}-${String(n).padStart(6, '0')}`;
  }

  /**
   * Ejecuta fn de forma atómica: si lanza una excepción el estado se revierte.
   * Usa un diario de deshacer (sólo los objetos modificados), así el costo es
   * proporcional a lo que cambia y no al tamaño de la base. Admite anidamiento.
   */
  transaccion(fn) {
    if (this.diario) return fn(); // transacción anidada: la externa controla el commit
    this.diario = new Map();
    const contadores = { ...this.datos.contadores };
    this.enTransaccion = true;
    try {
      const r = fn();
      this.diario = null;
      this.enTransaccion = false;
      this.alCambiar();
      return r;
    } catch (e) {
      for (const { coleccion, id, previo } of this.diario.values()) {
        if (previo === undefined) delete this.datos[coleccion][id];
        else this.datos[coleccion][id] = previo;
      }
      this.datos.contadores = contadores;
      this.diario = null;
      this.enTransaccion = false;
      throw e;
    }
  }

  instantanea() {
    return clonar(this.datos);
  }

  restaurar(datos) {
    const base = RepositorioMemoria.vacio();
    this.datos = { ...base, ...clonar(datos) };
    for (const c of COLECCIONES) {
      this.datos[c] ??= {};
      for (const obj of Object.values(this.datos[c])) congelar(obj);
    }
    this.datos.contadores ??= {};
  }

  /** Gancho para persistencia: la versión en memoria no hace nada. */
  alCambiar() {}
}
