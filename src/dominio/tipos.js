/**
 * Tipos del dominio (conjuntos de la especificación Z, docs/01-especificacion-Z.md).
 * Los códigos de movimiento siguen la numeración usual de SAP MM.
 */
export const REGIMEN = Object.freeze(['AMBIENTE', 'REFRIGERADO', 'CONGELADO']);

export const CALIDAD = Object.freeze({ EN_INSPECCION: 'EN_INSPECCION', APROBADO: 'APROBADO', RECHAZADO: 'RECHAZADO' });

/** Tipos de stock en los que se reparte la cantidad recibida de un lote. */
export const STOCK = Object.freeze(['calidad', 'libre', 'reservada', 'bloqueada', 'entregada', 'desechada']);

/** Única tabla de transiciones permitidas: ningún otro código mueve cantidades. */
export const MOVIMIENTOS = Object.freeze({
  101: { de: null, a: 'calidad', texto: 'Entrada de mercancía a inspección' },
  321: { de: 'calidad', a: 'libre', texto: 'Calidad a libre utilización' },
  350: { de: 'calidad', a: 'bloqueada', texto: 'Calidad a bloqueado' },
  344: { de: 'libre', a: 'bloqueada', texto: 'Libre utilización a bloqueado' },
  555: { de: 'bloqueada', a: 'desechada', texto: 'Desecho desde bloqueado' },
  601: { de: 'libre', a: 'entregada', texto: 'Salida de mercancía por entrega' },
  DEV: { de: 'entregada', a: 'bloqueada', texto: 'Recuperación por retiro de lote (código propio)' },
  RSV: { de: 'libre', a: 'reservada', texto: 'Reserva en espera de autorización (código propio)' },
  LIB: { de: 'reservada', a: 'libre', texto: 'Liberación de reserva (código propio)' },
});

export const RESPUESTA = Object.freeze({ OK: 'OK_CONTABILIZADA', DENEGADO: 'DENEGADO', ERROR: 'ERROR', EN_ESPERA: 'EN_ESPERA' });

export const ESTADO_SALIDA = Object.freeze({ EN_ESPERA: 'EN_ESPERA', CONTABILIZADA: 'CONTABILIZADA', DENEGADA: 'DENEGADA', CANCELADA: 'CANCELADA' });

/** Valores de política de la empresa (configurables). */
export const POLITICA = Object.freeze({
  MAX_POR_SALIDA: 1000,
  IMPORTE_AUTORIZACION: 50000, // pesos: por encima se requiere un supervisor
  DIAS_ALERTA: 7,
});
