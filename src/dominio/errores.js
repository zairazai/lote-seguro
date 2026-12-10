// Error normal: el usuario pidió algo que las reglas no permiten
export class ErrorDominio extends Error {
  constructor(mensaje, { codigo = 'PRECONDICION', estadoHttp = 400 } = {}) {
    super(mensaje);
    this.name = 'ErrorDominio';
    this.codigo = codigo;
    this.estadoHttp = estadoHttp;
  }
}

// Error grave: el programa rompió una regla propia. No debería pasar nunca
export class ViolacionContrato extends Error {
  constructor(mensaje) {
    super(`Violación de contrato: ${mensaje}`);
    this.name = 'ViolacionContrato';
  }
}

export function exigir(condicion, mensaje, opciones) {
  if (!condicion) throw new ErrorDominio(mensaje, opciones);
}
