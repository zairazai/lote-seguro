# 7. Reingeniería del módulo legacy (Unidad 4)

**Aclaración.** *Inventario 1.0* es un módulo de ejemplo, simulado para este proyecto. Imita los macros de hoja de cálculo que suelen usarse antes de un ERP y no proviene de una empresa real. Está en `src/legacy/InventarioLegacy.js`.

## 7.1 Ingeniería inversa

Al leer el código se recuperó un solo objeto que guarda renglones, vende, escribe el archivo y arma el reporte. Su operación principal equivale a:

```
vender(producto, n) = si la existencia total es mayor que cero:
    restar n de los renglones en el orden en que se capturaron
    si no alcanza, dejar el último renglón en negativo
    responder "OK"
```

Al compararla con la especificación del capítulo 4 aparecen siete defectos.

<!-- w: 8,52,20,20 -->
| Id | Defecto | Condición violada | Caso |
|---|---|---|---|
| D1 | Ignora la caducidad | POST-3 | CN-11, CN-12 |
| D2 | No distingue inspección ni retiro | I4, POST-3 | CN-14, CN-15 |
| D3 | Ignora la temperatura del vehículo | R2, R4 | CN-08, CN-10 |
| D4 | Entrega por orden de captura | POST-4 | CN-02, CN-03 |
| D5 | Permite existencias negativas | I1, R5 | CN-16 |
| D6 | No revisa folio, cliente ni cantidad | R0 a R3 | CN-04 a CN-07, CN-09 |
| D7 | No pide autorización por importe | R6, I6 | CN-17 |

## 7.2 Reestructuración

**Olores de diseño:** *God Class* (cuatro responsabilidades en un objeto), duplicación (el proveedor se copia en cada renglón) y acoplamiento rígido (cada alta reescribe todo el archivo).

<!-- w: 45,55 -->
| Antes | Después |
|---|---|
| `renglones[]` con los datos del proveedor repetidos | Lotes que apuntan al proveedor en MAESTROS |
| `cant`, un solo número | Seis tipos de stock que siempre suman lo recibido |
| `vender()` decide y modifica a la vez | `evaluarSalida()` decide; KARDEX modifica |
| `guardarArchivo()` dentro de la venta | PERSISTENCIA, con transacciones |
| `reporte()` como texto | Existencias, kardex y cumplimiento |

La separación conserva lo que el legacy sí hacía bien: registrar un pedido y descontarlo. Los casos CN-01, CN-13 y CN-18 dan el mismo resultado antes y después.

## 7.3 Ingeniería directa

Sobre esa estructura se incorporaron las condiciones de U1, la caja clara de U2 y los componentes de U3. Los cambios de comportamiento son intencionales: cada uno corrige un defecto de la tabla.

## 7.4 Resultado verificado

![Figura 5. Comparación ejecutada en vivo por el sistema.](img/reingenieria.png)

<!-- w: 52,24,24 -->
| Medida | Inventario 1.0 | LoteSeguro 2.0 |
|---|---:|---:|
| Casos de caja negra correctos | 3 de 18 | 18 de 18 |
| Fiabilidad en las mismas 2 250 salidas simuladas | 0.02 | 1.00 |
| Postcondiciones e invariantes comprobados al ejecutar | 0 | 10 |

El 0.02 es un criterio estricto: se cuenta como fallo una respuesta equivocada y también entregar un lote que no correspondía.

## 7.5 Economía

Los montos son supuestos del proyecto, en pesos y a cinco años; no son cotizaciones. El mantenimiento del legacy se estima en $90 000 anuales y su merma en $140 000. Con el sistema modernizado bajarían a $50 000 y $40 000.

<!-- w: 25,37,17,21 -->
| Opción | Cálculo | Total | Riesgo |
|---|---|---:|---|
| Dejar como está | 5 × (90 000 + 140 000) | $1 150 000 | Inaceptable: siguen D1 a D7 |
| **Reingenierizar** | 260 000 + 5 × (50 000 + 40 000) | **$710 000** | Bajo: se avanza por módulos |
| Reescribir | 520 000 + 5 × (50 000 + 40 000) | $970 000 | Alto: se pierde conocimiento |
| Comprar un ERP (COTS) | 450 000 + 5 × (120 000 + 40 000) | $1 250 000 | Medio: adaptación y proveedor |

**Decisión: reingenierizar.** Cuesta $440 000 menos que mantener y $260 000 menos que reescribir. La inversión se recupera en unos 1.9 años: 260 000 / (230 000 − 90 000). Si la empresa necesitara también finanzas, compras y nómina, la opción COTS tendría que evaluarse de nuevo.
