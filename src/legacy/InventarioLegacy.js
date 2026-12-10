// "Inventario 1.0": sistema viejo de EJEMPLO, hecho solo para la reingeniería (U4).
// No es de una empresa real. Imita los macros de Excel que se usan antes de un ERP.
// Se deja así a propósito, con sus fallas: no ve caducidad, calidad, retiros ni temperatura,
// vende en orden de captura, deja negativos y no pide autorización (D1 a D7).
export function InventarioLegacy(guardarArchivo) {
  this.renglones = [];
  this.ventas = [];
  this.guardarArchivo = guardarArchivo || function () {};
}

InventarioLegacy.prototype.alta = function (clave, producto, cant, cad, provNombre, provTel) {
  this.renglones.push({ clave: clave, producto: producto, cant: cant, cad: cad, provNombre: provNombre, provTel: provTel });
  this.guardarArchivo(JSON.stringify(this)); // reescribe todo el archivo en cada alta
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
  if (falta > 0) { // lo que falta se le resta al último renglón y queda negativo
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
