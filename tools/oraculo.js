// Oráculo: otra versión de las reglas R0 a R7, escrita aparte y sin usar el código
// del sistema. La certificación compara contra esto para saber si una respuesta es correcta.
const dias = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);

export function esperadoSalida({ lotes, salidas, clientes, materiales }, e, hoy) {
  const r = (respuesta, asignacion = []) => ({ respuesta, asignacion });
  const c = clientes.find((x) => x.id === e.clienteId);
  const m = materiales.find((x) => x.id === e.materialId);
  if (e.folio && salidas.some((s) => s.folio === e.folio)) return r('ERROR');
  if (!c || !m) return r('ERROR');
  if (e.cantidad % 1 !== 0 || e.cantidad <= 0 || e.cantidad > 1000 || e.temperatura === '') return r('ERROR');
  if (!c.activo) return r('DENEGADO');
  if (e.temperatura > m.tempMax || e.temperatura < m.tempMin) return r('DENEGADO');
  const utiles = lotes.filter((l) => l.materialId === m.id && l.stock.libre > 0 && l.estadoCalidad === 'APROBADO' && !l.retirado && dias(hoy, l.caducidad) >= m.margenDias);
  // Busca el que caduca antes una y otra vez, en vez de ordenar como el sistema
  const asignacion = [];
  let falta = e.cantidad;
  while (falta > 0 && utiles.length) {
    let k = 0;
    for (let i = 1; i < utiles.length; i++) {
      const d = dias(utiles[i].caducidad, utiles[k].caducidad);
      if (d > 0 || (d === 0 && utiles[i].id < utiles[k].id)) k = i;
    }
    const [l] = utiles.splice(k, 1);
    const q = l.stock.libre > falta ? falta : l.stock.libre;
    asignacion.push(`${l.id}:${q}`);
    falta -= q;
  }
  if (falta > 0) return r('DENEGADO');
  return r(e.cantidad * m.costo > 50000 ? 'EN_ESPERA' : 'OK_CONTABILIZADA', asignacion);
}
