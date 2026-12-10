// Repositorio en memoria (es el que usan las pruebas).
// La versión en archivo tiene los mismos métodos, por eso los componentes no saben
// dónde se guardan los datos y se puede cambiar por una base de datos más adelante.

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

// Se congela lo guardado para que nadie lo modifique sin pasar por guardar()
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

  // Como listar(), pero sin copiar. Es más rápido y solo sirve para leer
  consultar(coleccion, filtro = null) {
    const todos = Object.values(this.#coleccion(coleccion));
    return filtro ? todos.filter(filtro) : todos;
  }

  guardar(coleccion, objeto) {
    if (!objeto || !objeto.id) throw new Error('El objeto a guardar requiere id');
    const col = this.#coleccion(coleccion);
    if (this.diario) {
      // Se guarda cómo estaba antes, por si hay que deshacer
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

  // Todo o nada: si algo falla dentro de fn, se regresa cada objeto a como estaba.
  // Solo se respalda lo que se modifica, no toda la base.
  transaccion(fn) {
    if (this.diario) return fn(); // ya hay una transacción abierta, se usa esa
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

  // En memoria no hay nada que guardar; la versión de archivo lo sobrescribe
  alCambiar() {}
}
