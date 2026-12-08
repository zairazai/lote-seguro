# 4. Especificación formal en Z (Unidad 1)

En lenguaje natural, "entregar producto en buen estado" admite varias lecturas: ¿sirve un lote que caduca mañana?, ¿y uno que calidad aún no revisa? La especificación en Z da un único significado a cada término. Sus condiciones se implementan en `src/componentes/salidas/contrato.js`.

## 4.1 Conjuntos básicos y tipos

```z
[LOTE, MATERIAL, CLIENTE, SALIDA, FOLIO, USUARIO, FECHA]
CALIDAD ::= EN_INSPECCION | APROBADO | RECHAZADO
STOCK ::= calidad | libre | reservada | bloqueada | entregada | desechada
ESTADO ::= EN_ESPERA | CONTABILIZADA | DENEGADA | CANCELADA
RESPUESTA ::= OK_CONTABILIZADA | DENEGADO | ERROR | EN_ESPERA
MAX == 1000        LIMITE == 50 000
```

## 4.2 Esquema de estado

```z
ALMACEN
---
lotes : ℙ LOTE ;  materiales : ℙ MATERIAL ;  folios : ℙ FOLIO
clientes, activos : ℙ CLIENTE ;  salidas : ℙ SALIDA ;  retirados : ℙ LOTE ;  hoy : FECHA
mat : LOTE ⇸ MATERIAL ;  cal : LOTE ⇸ CALIDAD ;  cad : LOTE ⇸ FECHA ;  recibida : LOTE ⇸ ℕ₁
stock : LOTE × STOCK ⇸ ℕ ;  kardex : seq MOVIMIENTO
tmin, tmax : MATERIAL ⇸ ℝ ;  costo : MATERIAL ⇸ ℝ ;  margen : MATERIAL ⇸ ℕ
est : SALIDA ⇸ ESTADO ;  asig : SALIDA ⇸ (LOTE ⇸ ℕ₁) ;  solicita, autoriza : SALIDA ⇸ USUARIO
---
activos ⊆ clientes ∧ retirados ⊆ lotes
I1   ∀ l : lotes ; k : STOCK • stock(l, k) ≥ 0
I2   ∀ l : lotes • recibida(l) = Σ k : STOCK • stock(l, k)
I3   ∀ l : lotes • stock(l, reservada) = Σ s : salidas | est(s) = EN_ESPERA ∧ l ∈ dom asig(s) • asig(s)(l)
I4   ∀ l : lotes • stock(l, libre) + stock(l, reservada) + stock(l, entregada) > 0 ⇒ cal(l) = APROBADO
I5   ∀ l : lotes ; k : STOCK • stock(l, k) = saldo(kardex, l, k)
I6   ∀ s : dom autoriza • autoriza(s) ≠ solicita(s)
```

I2 es una ley de conservación: lo recibido siempre está en algún lugar. I5 expresa el inventario perpetuo: el stock coincide con la suma de sus documentos. I6 es la segregación de funciones. La función *saldo* suma las entradas y resta las salidas de cada tipo de stock en el kardex.

## 4.3 Lotes aptos

```z
apto(l, m) ⇔ mat(l) = m ∧ cal(l) = APROBADO ∧ l ∉ retirados ∧ cad(l) ≥ hoy + margen(m)
aptos(m) == { l : lotes | apto(l, m) ∧ stock(l, libre) > 0 }
disponible(m) == Σ l : aptos(m) • stock(l, libre)
```

El margen exige vida útil al entregar, no solo que el lote siga vigente hoy.

## 4.4 Operación SolicitarSalida

```z
SolicitarSalida
---
Δ ALMACEN
f? : FOLIO ;  c? : CLIENTE ;  m? : MATERIAL ;  n? : ℤ ;  t? : ℝ ;  u? : USUARIO
r! : RESPUESTA ;  a! : LOTE ⇸ ℕ₁
---
R0   f? ∈ folios ⇒ r! = ERROR
R1   c? ∉ clientes ⇒ r! = ERROR
R2   m? ∉ materiales ∨ n? ∉ 1..MAX ∨ t? ausente ⇒ r! = ERROR
R3   c? ∉ activos ⇒ r! = DENEGADO
R4   t? < tmin(m?) ∨ t? > tmax(m?) ⇒ r! = DENEGADO
R5   disponible(m?) < n? ⇒ r! = DENEGADO
R6   n? × costo(m?) > LIMITE ⇒ r! = EN_ESPERA ∧ cada a!(l) pasa de libre a reservada
R7   en otro caso ⇒ r! = OK_CONTABILIZADA ∧ cada a!(l) pasa de libre a entregada
```

Las reglas se leen en orden: cada una supone que no se cumplió ninguna anterior. Cuando el usuario omite el folio, el sistema asigna uno nuevo.

**Precondición del caso exitoso**

```z
f? ∉ folios ∧ c? ∈ activos ∧ m? ∈ materiales ∧ n? ∈ 1..MAX ∧ tmin(m?) ≤ t? ≤ tmax(m?) ∧ disponible(m?) ≥ n? ∧ n? × costo(m?) ≤ LIMITE
```

**Postcondiciones**

```z
POST-1   r! ∈ {ERROR, DENEGADO} ⇒ a! = ∅
POST-2   r! ∈ {OK_CONTABILIZADA, EN_ESPERA} ⇒ (Σ l : dom a! • a!(l)) = n? ∧ ∀ l : dom a! • a!(l) ≤ stock(l, libre)
POST-3   dom a! ⊆ aptos(m?)
POST-4   ∀ l : dom a! ; k : aptos(m?) | cad(k) < cad(l) • a!(k) = stock(k, libre)
```

POST-4 define FEFO sin decir cómo programarlo: no se toca un lote mientras quede saldo en otro que caduca antes.

## 4.5 Otras operaciones

<!-- w: 20,42,38 -->
| Operación | Precondición | Postcondición |
|---|---|---|
| RegistrarEntrada | Proveedor activo, producción ≤ hoy < caducidad, temperatura en rango | Lote EN_INSPECCION, todo en *calidad* (101) |
| DecidirCalidad | Lote EN_INSPECCION e inspector ≠ receptor | *calidad* pasa a *libre* (321) o a *bloqueada* (350) |
| AutorizarSalida | Rol SUPERVISOR, u? ≠ solicita(s?), EN_ESPERA, cliente activo, lotes aún aptos | Lo reservado pasa a *entregada* (601) |
| RetirarLote | Lote no retirado, con causa y medidas | Sin stock utilizable y con sus reservas canceladas |
| ConsultarExistencias | Ninguna (Ξ ALMACEN) | El estado no cambia |

## 4.6 Verificación de los invariantes

**Caso R7.** Cada a!(l) pasa de *libre* a *entregada*.

- **I1.** Por POST-2, a!(l) ≤ stock(l, libre); la resta no produce negativos.
- **I2.** Se resta y se suma la misma cantidad en el mismo lote; el total no cambia.
- **I3 e I6.** No se crean reservas ni autorizaciones.
- **I4.** Por POST-3, el lote es apto y, por tanto, está APROBADO.
- **I5.** Cada cambio agrega un movimiento de igual cantidad al kardex.

**Caso R6.** Es igual, pero el destino es *reservada* y la salida queda EN_ESPERA con la misma asignación, de modo que I3 se conserva. **Casos R0 a R5.** Por POST-1 no hay asignación y el stock no cambia.

En el programa, los seis invariantes se comprueban dentro de la transacción de cada salida. Si alguno fallara, la operación se revierte completa (prueba CT-06).
