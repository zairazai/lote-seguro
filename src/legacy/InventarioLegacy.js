/**
 * Módulo LEGACY DE EJEMPLO "Inventario 1.0".
 *
 * Es simulado: se escribió para este proyecto, imitando los macros de hoja de cálculo
 * que suelen usarse antes de un ERP. No proviene de una empresa real ni se usa en LoteSeguro.
 *
 * Olores: clase Dios, datos duplicados, acoplamiento a la persistencia y números mágicos.
 * Defectos:
 *   D1 ignora la caducidad            D2 no distingue calidad ni retiros (todo es "existencia")
 *   D3 ignora la temperatura          D4 toma el primer renglón, no el que caduca antes
 *   D5 permite existencias negativas  D6 no revisa folio, cliente ni cantidad
 *   D7 no pide autorización por importe
 */
export function InventarioLegacy(guardarArchivo) {
  this.renglones = []; // { clave, producto, cant, cad, provNombre, provTel }
  this.ventas = [];
  this.guardarArchivo = guardarArchivo || function () {};
}

InventarioLegacy.prototype.alta = function (clave, producto, cant, cad, provNombre, provTel) {
  this.renglones.push({ clave: clave, producto: producto, cant: cant, cad: cad, provNombre: provNombre, provTel: provTel });
  this.guardarArchivo(JSON.stringify(this)); // reescribe todo en cada alta
};

InventarioLegacy.prototype.vender = function (folio, cliente, producto, cant, temp) {
  var total = 0, i, r;
  for (i = 0; i < this.renglones.length; i++) if (this.renglones[i].producto == producto) total += this.renglones[i].cant;
  if (total <= 0) return { r: 'NO HAY', lotes: [] };
  var lotes = [], falta = cant;
  for (i = 0; i < this.renglones.length && falta > 0; i++) {
    r = this.renglones[i];
    if (r.producto == producto && r.cant > 0) {
      var q = r.cant < falta ? r.cant : falta;
      r.cant -= q;
      falta -= q;
      lotes.push({ clave: r.clave, cant: q });
    }
  }
  if (falta > 0) { // lo que falte se carga al último renglón y queda en negativo
    lotes[lotes.length - 1].cant += falta;
    for (i = 0; i < this.renglones.length; i++) if (this.renglones[i].clave == lotes[lotes.length - 1].clave) this.renglones[i].cant -= falta;
  }
  this.ventas.push({ folio: folio, cliente: cliente, producto: producto, cant: cant });
  this.guardarArchivo(JSON.stringify(this));
  return { r: 'OK', lotes: lotes };
};

InventarioLegacy.prototype.reporte = function () {
  var t = 'EXISTENCIAS\n';
  for (var i = 0; i < this.renglones.length; i++) t += this.renglones[i].clave + ' ' + this.renglones[i].producto + ' ' + this.renglones[i].cant + '\n';
  return t;
};
