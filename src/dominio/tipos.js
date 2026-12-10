// Tipos del dominio, los mismos conjuntos de la especificación Z.
// Los movimientos usan la numeración de SAP MM (101, 321, 601...).
export const REGIMEN = Object.freeze(['AMBIENTE', 'REFRIGERADO', 'CONGELADO']);

export const CALIDAD = Object.freeze({ EN_INSPECCION: 'EN_INSPECCION', APROBADO: 'APROBADO', RECHAZADO: 'RECHAZADO' });

// En qué tipos de stock se reparte lo recibido de un lote
export const STOCK = Object.freeze(['calidad', 'libre', 'reservada', 'bloqueada', 'entregada', 'desechada']);

// Movimientos permitidos. RSV, LIB y DEV son propios del proyecto, no de SAP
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

// Límites de la empresa
export const POLITICA = Object.freeze({
  MAX_POR_SALIDA: 1000,
  IMPORTE_AUTORIZACION: 50000, // en pesos
  DIAS_ALERTA: 7,
});
