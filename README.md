# LoteSeguro

Sistema de inventario por lotes para una empresa que envasa y distribuye alimentos. Usa la misma idea de movimientos que SAP (101 entrada, 321 liberación de calidad, 601 salida) y revisa que nunca salga producto caducado, retenido o sin la temperatura correcta.

Proyecto Integrador Final de Tópicos Avanzados de Ingeniería de Software, Facultad de Ingeniería Mochis, UAS.

**Autora:** Zaira Ramos

## Cómo abrirlo

1. Instalar [Node.js](https://nodejs.org) (versión 18 o más nueva).
2. Dar doble clic en `iniciar.bat` desde el Explorador de Windows. En otro sistema, ejecutar `npm start`.
3. Se abre el navegador en http://localhost:3000

Todos los usuarios de prueba usan la contraseña `Demo#2026`:

| Usuario | Qué hace |
|---|---|
| `ana.almacen` | Registra entradas y pide salidas |
| `caro.calidad` | Aprueba, retira y desecha lotes |
| `sam.supervisor` y `sofi.supervisor` | Autorizan salidas de más de $50,000 (nunca las suyas) |
| `admin` | Administra los catálogos |
| `alex.auditor` | Solo consulta |

Para regresar a los datos iniciales, cerrar el programa y ejecutar `npm run semilla`.

## Cómo probarlo

```
npm test                  # 44 pruebas automáticas
npm run certificar        # 5000 operaciones al azar para medir la fiabilidad
npm run legacy:comparar   # compara contra el sistema viejo de ejemplo
```

Si PowerShell no deja usar `npm`, escribir `npm.cmd`.

## Carpetas

- `src/` programa: reglas, componentes, interfaz web y el sistema viejo de ejemplo (`src/legacy`)
- `tests/` pruebas
- `tools/` certificación, comparación y datos de prueba
- `docs/` documento técnico, donde se explica cada unidad

Los datos de la demostración (empresa, clientes, precios) son inventados.
