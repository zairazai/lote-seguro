# 1. Introducción y problemática

## 1.1 Contexto

Una empresa que envasa y distribuye alimentos trabaja con lotes: cada uno tiene proveedor, fecha de caducidad, condiciones de conservación y un resultado de calidad. Sistemas como SAP manejan ese ciclo con clases de movimiento: la mercancía entra a inspección (101), calidad la libera (321) y sale hacia el cliente (601). Muchas empresas pequeñas lo llevan en hojas de cálculo que solo restan cantidades.

**LoteSeguro** es un control de inventario por lotes que toma esa lógica de ERP y le agrega reglas verificables. No es un producto de SAP ni usa su software: adopta la numeración usual de sus movimientos porque es un vocabulario conocido en el dominio.

## 1.2 Por qué es un sistema crítico

El punto más delicado es la **salida de mercancía**, porque después de ella el producto ya está en manos del consumidor. Un error puede afectar:

- **La salud.** Entregar un lote caducado, rechazado, sujeto a retiro o transportado sin frío puede causar una enfermedad.
- **El patrimonio.** Un stock negativo, un pedido duplicado o una salida de importe alto sin control son pérdidas directas.
- **El cumplimiento.** Sin rastreo por lote no es posible retirar un producto peligroso ni demostrar el control de inventarios.

## 1.3 Alcance y restricciones

El sistema cubre datos maestros, entrada, inspección de calidad, salida, autorización, kardex, caducidades, rastreo, retiro de lotes y un tablero de cumplimiento. El **módulo crítico** es `SolicitarSalida`. Quedan fuera las compras, la facturación, la contabilidad y la ubicación física en almacén.

- La empresa, los clientes, los precios y los RFC de la demostración son ficticios.
- Los controles apoyan el cumplimiento, pero no certifican a una empresa ni sustituyen una verificación.
- Se ejecuta en una computadora con Node.js, sin base de datos externa, para que se instale sin pasos adicionales.

# 2. Objetivos

**Objetivo general.** Desarrollar un sistema funcional de inventario por lotes cuya salida de mercancía esté especificada formalmente, verificada, construida con componentes y alineada con la normativa aplicable.

<!-- w: 20,50,30 -->
| Unidad | Objetivo específico | Evidencia |
|---|---|---|
| U1 Métodos formales | Especificar en Z el almacén y la salida, y llevar sus condiciones al código | Capítulo 4, `contrato.js` |
| U2 Sala limpia | Definir la caja negra, refinarla a caja clara y certificar su fiabilidad | Capítulo 5, 18 casos y 5 000 simulados |
| U3 Componentes | Modelar el dominio y ensamblar componentes con contrato | Capítulo 6, `src/componentes` |
| U4 Reingeniería | Recuperar, reestructurar y modernizar un módulo legacy | Capítulo 7, pantalla *Antes y después* |
| U5 Camino por recorrer | Definir el roadmap y las medidas de responsabilidad profesional | Capítulo 8, pantalla *Cumplimiento* |

# 3. Requisitos del sistema

## 3.1 Requisitos funcionales

<!-- w: 10,90 -->
| Id | El sistema debe… |
|---|---|
| RF-01 | Registrar materiales con temperatura, costo, vida útil mínima al entregar y stock mínimo, además de clientes y proveedores |
| RF-02 | Registrar entradas por lote y rechazar las caducadas o fuera de temperatura |
| RF-03 | Retener todo lote en inspección hasta que Calidad lo apruebe o lo rechace |
| RF-04 | **Contabilizar salidas** solo con lotes aptos, repartiendo la cantidad por caducidad (FEFO) |
| RF-05 | Dejar en espera las salidas mayores de $50 000 hasta que las autorice otra persona |
| RF-06 | Registrar cada cambio de cantidad en un kardex por lote |
| RF-07 | Bloquear lo caducado, rechazado o retirado, y desecharlo con destino documentado |
| RF-08 | Rastrear un lote de proveedor a cliente y documentar su retiro |
| RF-09 | Evaluar los controles de cumplimiento con los datos vigentes |
| RF-10 | Restringir las funciones por rol y registrar las operaciones en una bitácora |

## 3.2 Requisitos no funcionales

<!-- w: 11,19,70 -->
| Id | Atributo | Criterio medible |
|---|---|---|
| RNF-01 | Fiabilidad | MTBF de al menos 24 h, con 95 % de confianza, en la certificación estadística |
| RNF-02 | Integridad | Ninguna operación deja el almacén en un estado que viole los invariantes I1 a I6 |
| RNF-03 | Seguridad | Contraseñas con *hash*, bloqueo tras cinco intentos y permisos mínimos por rol |
| RNF-04 | Privacidad | El RFC se enmascara y el teléfono se omite para quien no los necesita |
| RNF-05 | Trazabilidad | Toda alteración de un registro de la bitácora debe detectarse |
| RNF-06 | Portabilidad | Arranque con Node.js 18 o posterior, sin instalar dependencias |

## 3.3 Casos de uso

![Figura 1. Diagrama de casos de uso.](img/casos-uso.png)

<!-- w: 20,80 -->
| CU-04 | Solicitar salida de mercancía |
|---|---|
| Actores | Almacén o Supervisión |
| Precondición | Sesión iniciada con permiso para solicitar salidas |
| Flujo principal | 1. Captura folio, cliente, material, cantidad y temperatura del vehículo. 2. El sistema valida los datos (R0 a R2). 3. Comprueba cliente y cadena de frío (R3 y R4). 4. Calcula el stock apto (R5). 5. Reparte la cantidad por caducidad, contabiliza el movimiento 601 y muestra los lotes (R7) |
| Flujos alternos | Datos inválidos: ERROR. Salida insegura o imposible: DENEGADO. Importe mayor de $50 000: se reserva y queda EN_ESPERA (R6) |
| Postcondición | Se cumplen POST-1 a POST-4 y los invariantes I1 a I6 |

## 3.4 Diagrama de clases

![Figura 2. Clases del dominio.](img/clases.png)

## 3.5 Diagrama de secuencia

![Figura 3. Secuencia de una salida de mercancía.](img/secuencia.png)
