# LoteSeguro

Control de inventario por lotes, con la lógica de movimientos de un ERP, salida segura de mercancía y controles de cumplimiento normativo.

> Proyecto Integrador Final · Tópicos Avanzados de Ingeniería de Software
> Universidad Autónoma de Sinaloa, Facultad de Ingeniería Mochis · Ciclo 2026–2027

**Por qué es crítico:** si sale un lote caducado, retirado o transportado sin frío, alguien puede enfermar. El módulo crítico decide si una salida se contabiliza, se niega o espera autorización, y de qué lotes se toma.

LoteSeguro no es un producto de SAP ni usa su software; adopta la numeración usual de sus movimientos. La empresa, los clientes y los precios de la demostración son ficticios.

## Integrantes

| Integrante | Rol |
|---|---|
| _Completar_ | Líder y especificación (U1) |
| _Completar_ | Calidad y pruebas (U2) |
| _Completar_ | Arquitectura (U3) |
| _Completar_ | Reingeniería y cumplimiento (U4 y U5) |

## Instalar y ejecutar

Solo se necesita [Node.js](https://nodejs.org) 18 o posterior. No hay dependencias que instalar.

- **Windows:** doble clic en `iniciar.bat`.
- **Otro sistema:** `npm start` y abrir <http://localhost:3000>.

Todos los usuarios de demostración usan la contraseña `Demo#2026`.

| Usuario | Función |
|---|---|
| `ana.almacen` | Recibe mercancía y solicita salidas |
| `caro.calidad` | Inspecciona, retira y desecha lotes; ejecuta el cierre diario |
| `sam.supervisor`, `sofi.supervisor` | Solicitan y autorizan salidas, nunca las propias |
| `admin` | Administra datos maestros y consulta la bitácora |
| `alex.auditor` | Consulta cumplimiento y bitácora |

Para reiniciar los datos, cierre la aplicación y ejecute `npm run semilla`. Si PowerShell bloquea `npm`, use `npm.cmd`.

## Probar

```bash
npm test                 # 44 pruebas; 18 son casos de caja negra
npm run certificar       # 5 000 casos por perfil de uso: R y MTBF
npm run legacy:comparar  # los mismos casos contra el legacy de ejemplo
```

## Trazabilidad

| Unidad | Documento | Código |
|---|---|---|
| U1 Métodos formales | [Especificación Z](docs/01-especificacion-Z.md) | `src/componentes/salidas/contrato.js` |
| U2 Sala limpia | [Caja negra y certificación](docs/02-sala-limpia.md) | `tests/salidas.test.js`, `tools/certificacion.js` |
| U3 Componentes | [Arquitectura](docs/03-componentes.md) | `src/componentes/`, `src/app.js` |
| U4 Reingeniería | [Informe](docs/04-reingenieria.md) | `src/legacy/` (simulado), pantalla *Antes y después* |
| U5 Camino por recorrer | [Roadmap y cumplimiento](docs/05-roadmap-cumplimiento.md) | `src/componentes/cumplimiento/`, `seguridad/`, `auditoria/` |

## Estructura

```
src/    dominio, componentes, persistencia, legacy de ejemplo, interfaz web y servidor
tests/  pruebas ejecutables
tools/  certificación, oráculo, comparación y datos de demostración
docs/   capítulos, documento técnico en Word, evidencias, guía y Wiki
```

## Roadmap y responsabilidad

1. **Consolidación (0 a 6 meses):** integración continua, HTTPS, respaldos y piloto.
2. **Integración (6 a 18 meses):** PostgreSQL, códigos de barras, sensores y conexión con un ERP.
3. **Inteligencia (18 a 36 meses):** predicción de demanda y verificación formal automática.

Hay cinco roles con permisos mínimos, RFC enmascarado, bitácora encadenada y autorización humana para importes altos. Los controles normativos son un apoyo; no certifican el cumplimiento legal.
