# 8. Roadmap y responsabilidad profesional (Unidad 5)

## 8.1 Nuevo proceso y nueva forma de representar la información

El proyecto se organiza en incrementos y adelanta la verificación (*shift-left*): las reglas se especifican antes de programarse y las pruebas se repiten con cada cambio. Además, la norma dejó de ser un texto aparte: cada requisito elegido se representa como un **control ejecutable** que consulta los datos y devuelve hallazgos.

## 8.2 Cumplimiento normativo

<!-- w: 8,26,36,30 -->
| Id | Fuente | Qué pide | Cómo lo atiende el sistema |
|---|---|---|---|
| C1 | NOM-251, 5.6.9 | Identificar los productos para aplicar PEPS, según recepción, vida útil o anaquel (3.46) | Lotes identificados, FEFO y margen de vida útil |
| C2 | NOM-251, 5.13.3 | Transportar a las temperaturas especificadas | Regla R4 y temperatura registrada |
| C3 | NOM-251, 6.1.1 y 5.5.6 | Áreas para cuarentena, rechazados y caducos, y darles salida | Stock de calidad y bloqueado, cierre diario y desecho |
| C4 | NOM-251, 6.6.1, tabla 2 | Registrar la evaluación y quién la hizo | Inspector registrado y distinto del receptor |
| C5 | NOM-251, 6.7.3 | Registrar cada retiro con ocho datos | Registro de retiro con primer nivel de distribución |
| C6 | LISR, art. 76, fr. XIV | Control conforme al sistema de inventarios perpetuos | Kardex e invariante I5 |
| C7 | Control interno | Segregar funciones en importes altos | Regla R6 e invariante I6 |
| C8 | NOM-251, 6.6.1 c) | Respaldos y control de accesos y correcciones en registros electrónicos | Roles y bitácora encadenada; el respaldo lo hace la operación |

![Figura 6. Tablero de cumplimiento: C3 encontró un lote caducado sin bloquear.](img/cumplimiento.png)

**Alcance de estos controles.** El capítulo 6 de la NOM-251 se dirige a fábricas; por eso el caso se plantea como una empresa que envasa y distribuye. El sistema no mide temperaturas, no revisa la higiene del personal y no calcula impuestos. La norma también pide conservar los registros al menos una y media veces la vida de anaquel (6.6.1 b); LoteSeguro no los borra, pero la empresa debe respaldarlos.

## 8.3 Rastreo y retiro de un lote

Si un proveedor avisa de un problema, Calidad retira el lote. El sistema lo bloquea, cancela las salidas en espera que lo usaban y lista a los clientes que ya lo recibieron. El control C5 queda en REVISAR hasta que se registra el destino final.

![Figura 7. Rastreo de un lote: proveedor, clientes y movimientos.](img/rastreo.png)

## 8.4 Matriz de responsabilidad

<!-- w: 17,48,35 -->
| Ámbito | Medidas implementadas | Pendiente |
|---|---|---|
| Seguridad | Cinco roles, contraseñas con scrypt, bloqueo tras cinco intentos, cookie HttpOnly, protección CSRF y transacciones | HTTPS, segundo factor y respaldos cifrados |
| Privacidad | RFC enmascarado y teléfono oculto para quien no los necesita; la bitácora usa claves | Cifrado en reposo y aviso de privacidad conforme a la LFPDPPP |
| Cumplimiento | Ocho controles calculados con los datos vigentes | Revisión por un especialista sanitario y uno fiscal |
| Ética | Una salida de importe alto la decide una persona, que queda identificada. Cada respuesta explica la regla aplicada | Revisar sesgos antes de usar modelos predictivos |

## 8.5 Roadmap de tres fases

<!-- w: 23,42,35 -->
| Fase | Tecnología | Resultado esperado |
|---|---|---|
| 1. Consolidación, 0 a 6 meses | Integración continua que ejecute pruebas y certificación, contenedor, HTTPS y respaldos | Piloto en un almacén |
| 2. Integración, 6 a 18 meses | PostgreSQL mediante la misma interfaz, lectura de códigos de barras, sensores de temperatura y API para conectar un ERP | Varios almacenes y menos captura manual |
| 3. Inteligencia, 18 a 36 meses | Predicción de demanda y merma, y comprobación de las reglas con un verificador formal | Compras mejor planeadas y reglas demostradas automáticamente |
