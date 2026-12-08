import fs from 'node:fs';
import path from 'node:path';
import { RepositorioMemoria } from './repositorioMemoria.js';

/**
 * Componente PERSISTENCIA — implementación en archivo JSON.
 * Misma interfaz IRepositorio que RepositorioMemoria; escribe de forma
 * atómica (archivo temporal + rename) para no corromper el inventario
 * si el proceso se interrumpe a mitad de una escritura.
 */
export class RepositorioJson extends RepositorioMemoria {
  constructor(rutaArchivo) {
    super();
    this.ruta = rutaArchivo;
    if (fs.existsSync(rutaArchivo)) {
      this.restaurar(JSON.parse(fs.readFileSync(rutaArchivo, 'utf8')));
    }
  }

  existeArchivo() {
    return fs.existsSync(this.ruta);
  }

  alCambiar() {
    if (this.enTransaccion) return; // se persiste una sola vez al confirmar
    fs.mkdirSync(path.dirname(this.ruta), { recursive: true });
    const tmp = `${this.ruta}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.datos, null, 2), 'utf8');
    fs.renameSync(tmp, this.ruta);
  }
}
