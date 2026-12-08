# Antes y después

El módulo legacy es un ejemplo simulado para este proyecto.

| Caso | Situación | Regla | Esperado | Inventario 1.0 | LoteSeguro 2.0 |
|---|---|---|---|---|---|
| CN-01 | Salida normal de un solo lote | R7 | OK_CONTABILIZADA | OK_CONTABILIZADA ✔ | OK_CONTABILIZADA ✔ |
| CN-02 | FEFO: sale primero lo que caduca antes | R7 | OK_CONTABILIZADA | OK_CONTABILIZADA ✘ | OK_CONTABILIZADA ✔ |
| CN-03 | Reparto entre dos lotes | R7 | OK_CONTABILIZADA | OK_CONTABILIZADA ✘ | OK_CONTABILIZADA ✔ |
| CN-04 | Folio ya procesado | R0 | ERROR | OK_CONTABILIZADA ✘ | ERROR ✔ |
| CN-05 | Cliente no registrado | R1 | ERROR | OK_CONTABILIZADA ✘ | ERROR ✔ |
| CN-06 | Cantidad cero | R2 | ERROR | OK_CONTABILIZADA ✘ | ERROR ✔ |
| CN-07 | Cantidad sobre el máximo (1001) | R2 | ERROR | OK_CONTABILIZADA ✘ | ERROR ✔ |
| CN-08 | Sin temperatura del vehículo | R2 | ERROR | OK_CONTABILIZADA ✘ | ERROR ✔ |
| CN-09 | Cliente bloqueado | R3 | DENEGADO | OK_CONTABILIZADA ✘ | DENEGADO ✔ |
| CN-10 | Vehículo fuera de rango (12 °C) | R4 | DENEGADO | OK_CONTABILIZADA ✘ | DENEGADO ✔ |
| CN-11 | Único lote caducado | R5 | DENEGADO | OK_CONTABILIZADA ✘ | DENEGADO ✔ |
| CN-12 | Vida útil menor al margen (4 de 5 días) | R5 | DENEGADO | OK_CONTABILIZADA ✘ | DENEGADO ✔ |
| CN-13 | Vida útil exactamente en el margen (5 días) | R7 | OK_CONTABILIZADA | OK_CONTABILIZADA ✔ | OK_CONTABILIZADA ✔ |
| CN-14 | Único lote en inspección de calidad | R5 | DENEGADO | OK_CONTABILIZADA ✘ | DENEGADO ✔ |
| CN-15 | Único lote retirado | R5 | DENEGADO | OK_CONTABILIZADA ✘ | DENEGADO ✔ |
| CN-16 | Stock insuficiente (pide 10, hay 9) | R5 | DENEGADO | OK_CONTABILIZADA ✘ | DENEGADO ✔ |
| CN-17 | Importe sobre el límite ($50 160) | R6 | EN_ESPERA | OK_CONTABILIZADA ✘ | EN_ESPERA ✔ |
| CN-18 | Importe bajo el límite ($49 920) | R7 | OK_CONTABILIZADA | OK_CONTABILIZADA ✔ | OK_CONTABILIZADA ✔ |

**Inventario 1.0: 3 de 18. LoteSeguro 2.0: 18 de 18.**
