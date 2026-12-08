/** Utilidades de fechas ISO (YYYY-MM-DD) en UTC, sin dependencias. */

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MS_DIA = 86_400_000;

export function esFechaValida(iso) {
  if (typeof iso !== 'string' || !RE_FECHA.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

const cacheSuma = new Map();

/** Suma días a una fecha ISO (memorizada: se usa al verificar invariantes en cada transacción). */
export function sumarDias(iso, dias) {
  const clave = `${iso}|${dias}`;
  let r = cacheSuma.get(clave);
  if (r === undefined) {
    const d = new Date(`${iso}T00:00:00Z`);
    d.setUTCDate(d.getUTCDate() + dias);
    r = d.toISOString().slice(0, 10);
    if (cacheSuma.size > 50_000) cacheSuma.clear();
    cacheSuma.set(clave, r);
  }
  return r;
}

/** Días transcurridos de `desde` a `hasta` (hasta - desde). */
export function diferenciaDias(desde, hasta) {
  return Math.round((Date.parse(`${hasta}T00:00:00Z`) - Date.parse(`${desde}T00:00:00Z`)) / MS_DIA);
}

export function edadEnAnios(fechaNacimiento, hoy) {
  const [an, mn, dn] = fechaNacimiento.split('-').map(Number);
  const [ah, mh, dh] = hoy.split('-').map(Number);
  let edad = ah - an;
  if (mh < mn || (mh === mn && dh < dn)) edad -= 1;
  return edad;
}

/**
 * Reloj inyectable: permite fijar "hoy" en pruebas y en la certificación
 * (la caja negra depende del estado, y la fecha es parte del estado).
 */
/** Fecha de hoy según el reloj LOCAL del servidor (no UTC: en Sinaloa, UTC−7, cambiaría de día a las 17:00). */
export function hoyLocal(d = new Date()) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

export function crearReloj(fechaFija = null) {
  let fija = fechaFija;
  return {
    hoy: () => fija ?? hoyLocal(),
    ahora: () => (fija ? `${fija}T12:00:00.000Z` : new Date().toISOString()),
    fijar: (iso) => {
      fija = iso;
    },
    fechaFijada: () => fija,
  };
}
