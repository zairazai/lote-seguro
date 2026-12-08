# Guía para el video y la defensa

## La idea en 30 segundos

LoteSeguro controla un almacén de alimentos por lotes, como lo haría SAP. Su parte crítica es la salida de mercancía: antes de entregar revisa ocho reglas y solo toma lotes aprobados, vigentes y en el orden en que caducan. Además, comprueba con sus propios datos ocho controles, la mayoría tomados de la NOM-251 y la LISR.

## Si conoces SAP

| En SAP | En LoteSeguro |
|---|---|
| Maestro de materiales | Pantalla *Maestros* |
| 101, entrada de mercancía | *Entrada*: todo llega a inspección |
| 321, calidad a libre utilización | *Lotes*, botón Aprobar |
| 601, salida por entrega | *Salida de mercancía* |
| 344, 350 y 555 | Bloquear, rechazar y desechar |
| Documento de material | *Kardex* |
| Determinación de lotes | Reparto FEFO automático |

RSV, LIB y DEV son códigos propios del proyecto; no los presentes como movimientos de SAP.

## Antes de grabar

1. Cierra la aplicación.
2. Reinicia los datos: `npm.cmd --prefix "$HOME\Desktop\Proyectos\lote-seguro" run semilla`
3. Haz doble clic en `iniciar.bat`.

## Demostración

Todos los usuarios usan la contraseña `Demo#2026`.

**Como `ana.almacen`, en Salida de mercancía**

| Paso | Captura | Resultado |
|---|---|---|
| 1 | C-000001, Leche, 200, 4 °C | OK, R7: 150 de L-000008 y 50 de L-000010 |
| 2 | C-000001, Leche, 10, 12 °C | DENEGADO, R4: cadena de frío |
| 3 | C-000001, Queso, 500, 3 °C | DENEGADO, R5: hay 230 aptas |
| 4 | C-000004, Leche, 10, 4 °C | DENEGADO, R3: cliente bloqueado |
| 5 | Folio PED-1001, C-000001, Leche, 10, 4 °C | ERROR, R0: folio ya procesado |
| 6 | C-000002, Camarón, 210, −20 °C | EN_ESPERA, R6: $50 400 |

En el paso 1 hay otro lote de leche, L-000007, que caduca antes. No se usa porque le quedan 3 días y el margen es de 5.

**Como `sam.supervisor`, en Pedidos**

7. Intenta autorizar PED-1002: no se puede, porque Sam lo solicitó.
8. Autoriza el pedido de camarón del paso 6: se contabiliza.

**Como `caro.calidad`**

9. En *Cumplimiento*, C3 dice REVISAR: hay un yogurt caducado sin bloquear.
10. En *Existencias*, ejecuta el cierre diario. C3 cambia a CUMPLE.
11. En *Lotes*, retira L-000008. El sistema muestra a qué cliente se entregó.
12. En *Antes y después*: 3 de 18 contra 18 de 18.

## Reparto de los 10 minutos

| Minuto | Tema | Qué mostrar |
|---|---|---|
| 0 a 1 | Presentación | Equipo, problema y repositorio |
| 1 a 3 | U1 y U2 | Esquema Z, `contrato.js`, caja negra y casos |
| 3 a 5 | U3 | Mapa de componentes y `src/componentes` |
| 5 a 7 | U4 | Legacy, pantalla *Antes y después* y costos |
| 7 a 9 | Demostración | Pasos 1, 2, 6, 7 y 8, y `npm test` |
| 9 a 10 | U5 | Pasos 9 y 10, roadmap y conclusiones |

## Preguntas probables

**¿Qué es un invariante?** Algo que siempre debe ser verdad. Ejemplo: lo recibido de un lote es igual a la suma de todos sus tipos de stock.

**¿Dónde está la especificación Z en el código?** En `contrato.js`: reglas, cuatro postcondiciones y seis invariantes.

**¿Por qué FEFO, si la norma habla de PEPS?** El numeral 3.46 define PEPS como rotar según la fecha de recepción, la vida útil o la vida de anaquel. FEFO usa la vida útil.

**¿Con esto la empresa ya cumple la norma?** No. El sistema ayuda con algunos requisitos, pero no mide temperaturas ni revisa la higiene.

**¿Para qué el oráculo?** Es un segundo programa que calcula la respuesta correcta. Si ambos difieren, hay un fallo.

**¿Cero fallos es fiabilidad perfecta?** No. Con 95 % de confianza se afirma R ≥ 0.9994 y MTBF ≥ 83 h.

**¿Por qué no comprar SAP?** Para este alcance costaría más, según nuestros supuestos. Si se necesitaran finanzas, compras y nómina, habría que evaluarlo de nuevo.

**¿Qué pasa si alguien edita el archivo de datos?** Si cambia una cantidad, deja de cuadrar con el kardex (C6). Si cambia la bitácora, se rompe la cadena (C8).

## Di con cuidado

- El legacy es **simulado**; no lo usó una empresa.
- Los costos, las horas y el perfil de uso son **supuestos**.
- Las 250 horas son **simuladas**.
- Completa los campos en amarillo del Word con lo que de verdad hizo tu equipo.
