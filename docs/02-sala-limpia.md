# 5. Especificación funcional de sala limpia (Unidad 2)

La sala limpia busca que los defectos no entren al código: primero se define el comportamiento, después se refina y se demuestra, y al final se mide la fiabilidad con pruebas estadísticas.

## 5.1 Incrementos

1. KARDEX y datos maestros.
2. INVENTARIO: entrada, inspección y lotes aptos.
3. SALIDAS: rechazos R0 a R5.
4. SALIDAS: reparto FEFO, reserva y autorización (R6 y R7).
5. Trazabilidad, cumplimiento y certificación del conjunto.

## 5.2 Caja negra

El comportamiento es una función **F: (estado, estímulo) → (respuesta, estado')**.

- **Estado:** folios usados, clientes, materiales, lotes con su stock y fecha de hoy.
- **Estímulo:** `solicitar(folio, cliente, material, cantidad, temperatura)`.
- **Respuestas:** OK_CONTABILIZADA, DENEGADO, ERROR o EN_ESPERA.

<!-- w: 8,48,20,24 -->
| Regla | Condición (tomada del esquema Z) | Respuesta | Estado siguiente |
|---|---|---|---|
| R0 | f? ∈ folios | ERROR | Sin cambio |
| R1 | c? ∉ clientes | ERROR | Sin cambio |
| R2 | m? ∉ materiales ∨ n? ∉ 1..MAX ∨ t? ausente | ERROR | Sin cambio |
| R3 | c? ∉ activos | DENEGADO | Solicitud denegada |
| R4 | t? < tmin(m?) ∨ t? > tmax(m?) | DENEGADO | Solicitud denegada |
| R5 | disponible(m?) < n? | DENEGADO | Solicitud denegada |
| R6 | n? × costo(m?) > LIMITE | EN_ESPERA | Cantidad reservada |
| R7 | En otro caso | OK_CONTABILIZADA | Cantidad entregada |

ERROR significa que la petición está mal formada. DENEGADO, que está bien formada pero no es seguro o posible cumplirla. "Sin cambio" se refiere al inventario: todo intento queda en la bitácora.

## 5.3 Caja de estado y caja clara

Para responder hacen falta los folios, el cliente, el material y los lotes aptos. La caja clara los usa así (función `evaluarSalida`):

```
1. SI folio usado                          → ERROR (R0)
2. SI cliente no registrado                → ERROR (R1)
3. SI material, cantidad o temp. inválidos → ERROR (R2)
4. SI cliente bloqueado                    → DENEGADO (R3)
5. SI temperatura fuera de rango           → DENEGADO (R4)
6. aptos ← lotes aptos ordenados por caducidad
   SI suma(aptos) < cantidad               → DENEGADO (R5)
7. asignación ← tomar de cada lote hasta completar la cantidad
   SI cantidad × costo > límite            → RESERVAR; EN_ESPERA (R6)
8. CONTABILIZAR 601                        → OK_CONTABILIZADA (R7)
```

## 5.4 Verificación del refinamiento

<!-- w: 27,73 -->
| Condición | Comprobación |
|---|---|
| T1 Conservación | Cada paso produce la respuesta de su regla. Lo confirman los 18 casos y el oráculo independiente |
| T2 Condiciones definidas | Cada condición tiene casos en que es verdadera y casos en que es falsa; por ejemplo, $50 160 (CN-17) y $49 920 (CN-18) para R6 |
| T3 Completitud | La cadena termina en "en otro caso"; ninguna combinación queda sin respuesta |
| T4 Terminación | El único ciclo recorre una lista finita de lotes |

**El orden importa.** Si el importe se evaluara antes que las existencias, una salida quedaría en espera reservando producto que no existe. Ese defecto se descarta en la revisión, antes de ejecutar.

## 5.5 Casos de prueba

Datos comunes: leche de 0 a 7 °C, $22 y margen de 5 días; camarón de −30 a −18 °C, $240 y margen de 60 días.

<!-- w: 11,9,52,28 -->
| Caso | Regla | Situación | Resultado esperado |
|---|---|---|---|
| CN-01 | R7 | Un solo lote con stock suficiente | OK, 10 de ese lote |
| CN-02 | R7 | Dos lotes; el segundo caduca antes | OK, 10 del segundo |
| CN-03 | R7 | El lote que caduca antes solo tiene 6 | OK, 6 de ese y 4 del otro |
| CN-04 | R0 | Folio ya procesado | ERROR |
| CN-05 | R1 | Cliente no registrado | ERROR |
| CN-06 | R2 | Cantidad 0 | ERROR |
| CN-07 | R2 | Cantidad 1001 | ERROR |
| CN-08 | R2 | Sin temperatura del vehículo | ERROR |
| CN-09 | R3 | Cliente bloqueado | DENEGADO |
| CN-10 | R4 | Leche en un vehículo a 12 °C | DENEGADO |
| CN-11 | R5 | Único lote caducado ayer | DENEGADO |
| CN-12 | R5 | Faltan 4 días y el margen es de 5 | DENEGADO |
| CN-13 | R7 | Faltan exactamente 5 días | OK |
| CN-14 | R5 | Único lote en inspección | DENEGADO |
| CN-15 | R5 | Único lote retirado | DENEGADO |
| CN-16 | R5 | Pide 10 y hay 9 | DENEGADO |
| CN-17 | R6 | Importe de $50 160 | EN_ESPERA, 209 reservadas |
| CN-18 | R7 | Importe de $49 920 | OK, 208 entregadas |

Los 18 casos pasan con `npm test`.

## 5.6 Certificación estadística

El perfil de uso asigna una probabilidad a cada operación. Es un supuesto del proyecto, no una medición en una empresa.

<!-- w: 40,20,20,20 -->
| Operación | Probabilidad | Casos | Fallos |
|---|---:|---:|---:|
| Solicitar salida | 0.45 | 2 250 | 0 |
| Consultar existencias | 0.20 | 973 | 0 |
| Registrar entrada | 0.14 | 709 | 0 |
| Decidir calidad | 0.12 | 607 | 0 |
| Autorizar o cancelar | 0.05 | 260 | 0 |
| Cierre diario | 0.03 | 154 | 0 |
| Retirar lote | 0.01 | 47 | 0 |
| **Total** | **1.00** | **5 000** | **0** |

Cada salida se compara con un **oráculo**: un segundo programa escrito desde la tabla de reglas, sin usar el código del sistema. Los invariantes se revisan después de cada caso.

- **Fiabilidad observada:** R = 1 − 0/5000 = 1. Cero fallos no demuestra la perfección: con 95 % de confianza se afirma R ≥ 0.9994 (regla del tres, 1 − 3/N).
- **MTBF:** no hubo fallos en 250 horas simuladas (5 000 casos de 3 minutos). Con 95 % de confianza, MTBF ≥ 83 h (250/3), por encima de las 24 h requeridas.

**¿La prueba detecta errores?** Se inyectaron dos defectos y se corrieron 3 000 casos con cada uno. Cambiar ≥ por > en el margen de caducidad produjo 71 fallos; duplicar el límite de autorización, 8. Ambos se detectaron y después se restauró el código.
