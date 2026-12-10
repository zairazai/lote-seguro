import fs from 'node:fs';
import path from 'node:path';
import { RepositorioMemoria } from './repositorioMemoria.js';

// Guarda todo en un archivo JSON. Primero escribe un temporal y luego lo renombra,
// para no dejar el archivo a medias si el programa se cierra de golpe.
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
    if (this.enTransaccion) return; // se guarda una sola vez, al terminar la transacción
    fs.mkdirSync(path.dirname(this.ruta), { recursive: true });
    const tmp = `${this.ruta}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.datos, null, 2), 'utf8');
    fs.renameSync(tmp, this.ruta);
  }
}
