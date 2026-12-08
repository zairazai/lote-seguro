# 6. Arquitectura basada en componentes (Unidad 3)

## 6.1 Ingeniería del dominio

Las fuentes fueron la NOM-251-SSA1-2009, la LISR, el vocabulario de movimientos de SAP MM y el módulo legacy de ejemplo. El glosario liga cada término con sus operaciones.

<!-- w: 19,49,32 -->
| Término | Significado | Operaciones |
|---|---|---|
| Material | Producto con régimen de conservación, costo y margen de vida útil | `registrarMaterial` |
| Lote | Cantidad homogénea con un mismo origen y caducidad | `registrarEntrada`, `rastrear` |
| Stock de calidad | Cantidad recibida que nadie ha aprobado aún | `decidirCalidad` |
| Libre utilización | Cantidad aprobada que puede entregarse si el lote es apto | `lotesAptos` |
| Stock bloqueado | Cantidad rechazada, caducada o retirada | `cierreDiario`, `desechar` |
| Documento de material | Registro de un movimiento: clase, lote, cantidad y usuario | `mover` |
| FEFO | Sale primero lo que caduca primero | `asignarFefo` |
| Salida de mercancía | Entrega a un cliente, movimiento 601 | `solicitarSalida` |
| Segregación de funciones | Quien solicita no autoriza; quien recibe no inspecciona | `autorizarSalida` |
| Retiro | Sacar del mercado un lote que representa un peligro | `retirarLote` |

**Conceptos comunes**, reutilizables en otros sistemas: bitácora, seguridad, persistencia y kardex. **Conceptos específicos**, que se desarrollan: reglas de salida, margen por material y controles normativos.

## 6.2 Mapa de componentes

![Figura 4. Mapa de componentes y dependencias.](img/componentes.png)

Las dependencias van en un solo sentido, sin ciclos. `src/app.js` crea los componentes y le entrega a cada uno lo que necesita. La lógica de negocio no conoce HTTP ni archivos.

## 6.3 Interfaces y contratos

<!-- w: 21,36,43 -->
| Componente | Interfaz | Contrato principal |
|---|---|---|
| **SALIDAS** (crítico) | `solicitarSalida`, `autorizarSalida`, `cancelarSalida` | PRE y POST-1 a POST-4 del capítulo 4, e invariantes I1 a I6 |
| INVENTARIO | `registrarEntrada`, `decidirCalidad`, `lotesAptos`, `cierreDiario`, `desechar` | Toda entrada va a *calidad*; `lotesAptos` devuelve aptos(m) por caducidad |
| KARDEX | `mover`, `saldos` | Único que cambia cantidades. PRE: stock de origen suficiente. POST: un documento más |
| MAESTROS | `registrarMaterial`, `registrarCliente`, `registrarProveedor` | RFC válido y único; refrigerados a 7 °C como máximo |
| TRAZABILIDAD | `rastrear`, `retirarLote`, `registrarRecuperacion` | Tras el retiro no queda stock utilizable |
| CUMPLIMIENTO | `evaluar` | Solo consulta: devuelve controles y hallazgos |
| AUDITORÍA | `registrar`, `verificarCadena` | Cada registro guarda el *hash* del anterior |
| SEGURIDAD | `iniciarSesion`, `exigirPermiso` | Sesión válida y rol autorizado |
| PERSISTENCIA | `guardar`, `consultar`, `transaccion` | Si la transacción falla, se revierte |

**Reemplazable en la práctica.** PERSISTENCIA tiene dos versiones con la misma interfaz: memoria, para las pruebas, y archivo JSON, para la aplicación. Se intercambian sin modificar SALIDAS.

## 6.4 Clasificación y recuperación

<!-- w: 22,78 -->
| Ficha | SALIDAS |
|---|---|
| Categoría | Inventario › Salida de mercancía › Núcleo crítico |
| Facetas | Función: validar, asignar por FEFO y contabilizar. Tecnología: JavaScript. Origen: propio |
| Dependencias | INVENTARIO, KARDEX, AUDITORÍA y PERSISTENCIA |
| Calidad | 18 casos de caja negra, 6 pruebas de contrato y certificación de 5 000 casos |

Las nueve fichas están en el código y se consultan en la pantalla *Componentes*.

## 6.5 Economía: reutilizar o desarrollar

Las horas son estimaciones del proyecto. Reutilizar suma buscar, entender, adaptar, integrar y mantener; desarrollar suma análisis, diseño, implementación y pruebas.

<!-- w: 30,17,17,36 -->
| Componente | Reutilizar | Desarrollar | Decisión |
|---|---:|---:|---|
| Bitácora, seguridad y persistencia de un desarrollo propio anterior | 1+3+4+2+4 = 14 h | 6+8+16+10 = 40 h | **Reutilizar**: solo cambian los roles y las colecciones |
| Cifrado y servidor HTTP | 1+2+1+2+1 = 7 h | Más de 80 h | **Reutilizar** la biblioteca estándar de Node.js |
| Kardex | 4+8+14+6+8 = 40 h | 4+5+8+5 = 22 h | **Desarrollar**: es pequeño y debe cumplir I5 |
| Salidas | No hay candidato con estas reglas | 10+10+14+12 = 46 h | **Desarrollar**: es el núcleo crítico |
