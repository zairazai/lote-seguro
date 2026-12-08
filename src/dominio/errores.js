/** Error de dominio: una precondición del contrato no se cumplió. */
export class ErrorDominio extends Error {
  constructor(mensaje, { codigo = 'PRECONDICION', estadoHttp = 400 } = {}) {
    super(mensaje);
    this.name = 'ErrorDominio';
    this.codigo = codigo;
    this.estadoHttp = estadoHttp;
  }
}

/** Violación de invariante o postcondición: defecto del software, nunca debe ocurrir. */
export class ViolacionContrato extends Error {
  constructor(mensaje) {
    super(`Violación de contrato: ${mensaje}`);
    this.name = 'ViolacionContrato';
  }
}

export function exigir(condicion, mensaje, opciones) {
  if (!condicion) throw new ErrorDominio(mensaje, opciones);
}
