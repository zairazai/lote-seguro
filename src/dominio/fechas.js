// Fechas en formato AAAA-MM-DD

const RE_FECHA = /^\d{4}-\d{2}-\d{2}$/;
const MS_DIA = 86_400_000;

export function esFechaValida(iso) {
  if (typeof iso !== 'string' || !RE_FECHA.test(iso)) return false;
  const d = new Date(`${iso}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === iso;
}

const cacheSuma = new Map();

// Se guarda en caché porque se llama muchas veces al revisar invariantes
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

// Días entre dos fechas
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

// Reloj que se puede fijar en una fecha, para que las pruebas den siempre lo mismo
// Fecha local. Con UTC, en Sinaloa el día cambiaría a las 5 de la tarde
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
