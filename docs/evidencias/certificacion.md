# Certificación estadística de LoteSeguro 2.0

Semilla 2026. 5000 casos de 3 minutos simulados: 250 h. El perfil de uso es un supuesto del proyecto.

| Operación | Probabilidad | Casos | Fallos |
|---|---:|---:|---:|
| SolicitarSalida | 0.45 | 2250 | 0 |
| ConsultarExistencias | 0.20 | 973 | 0 |
| RegistrarEntrada | 0.14 | 709 | 0 |
| DecidirCalidad | 0.12 | 607 | 0 |
| ResolverEspera | 0.05 | 260 | 0 |
| CierreDiario | 0.03 | 154 | 0 |
| RetirarLote | 0.01 | 47 | 0 |
| **Total** | 1.00 | **5000** | **0** |

- Fiabilidad observada: R = 1 − 0/5000 = 1.0000. Con 95 % de confianza, R ≥ 0.9994 (regla del tres).
- Sin fallos en 250 h simuladas. Con 95 % de confianza, MTBF ≥ 83.3 h (requisito: 24 h).
- Los seis invariantes se verificaron después de cada caso.

| Sistema | Salidas solicitadas | Fallos | R |
|---|---:|---:|---:|
| Inventario 1.0 (legacy de ejemplo) | 2250 | 2197 | 0.02 |
| LoteSeguro 2.0 | 2250 | 0 | 1.00 |

**Dictamen: CERTIFICADO.**
