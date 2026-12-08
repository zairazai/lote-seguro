# 9. Pruebas y verificación consolidadas

Todas las pruebas se ejecutan con `npm test`. Resultado: **44 pruebas, 44 aprobadas**.

<!-- w: 25,13,10,52 -->
| Grupo | Unidad | Pruebas | Qué comprueba |
|---|---|---:|---|
| CN-01 a CN-18 | U1 y U2 | 18 | Reglas R0 a R7, asignación de lotes e invariantes |
| CT-01 a CT-06 | U1 y U3 | 6 | Autorización, segregación, cancelación, postcondiciones y reversión |
| IN-01 a IN-05 | U3 | 5 | Entrada, temperatura, inspección independiente y desecho |
| KX-01 y KX-02 | U3 | 2 | Sin stock negativo; saldos reconstruidos desde los documentos |
| TR-01 | U5 | 1 | Retiro, cancelación de reservas y clientes afectados |
| CU-01 a CU-03 | U5 | 3 | Los controles detectan lotes caducados, retiros incompletos y datos alterados |
| SE-01 y SE-02 | U5 | 2 | Contraseñas, bloqueo y permisos |
| RE-01 y RE-02 | U4 | 2 | Comparación con el legacy |
| AP-01 a AP-05 | Integración | 5 | Flujo HTTP completo, 401, 403, CSRF, privacidad y archivo |

Además, la certificación estadística ejecutó 5 000 casos sin fallos (sección 5.6) y la aplicación se recorrió en el navegador con cinco de sus seis usuarios de demostración.

**Trazabilidad de una regla.** "No entregar producto sin vida útil suficiente" aparece en las cinco unidades:

<!-- w: 14,86 -->
| Unidad | Dónde está |
|---|---|
| U1 | cad(l) ≥ hoy + margen(m) en la definición de *apto*, y POST-3 |
| U2 | Regla R5 y casos CN-11, CN-12 y CN-13 |
| U3 | Contrato de `lotesAptos` y de `solicitarSalida` |
| U4 | Defecto D1 del legacy, corregido |
| U5 | Controles C1 y C3 |

![Figura 8. Salida de 200 piezas repartida entre dos lotes según su caducidad.](img/salida.png)

# 10. Cronograma y gestión del equipo

El calendario corresponde a las fechas sugeridas por el curso. El equipo debe anotar el responsable y el avance real.

<!-- w: 14,22,38,26 -->
| Clase | Fechas | Entregable | Responsable y avance |
|---|---|---|---|
| 1 | 21 a 28 de septiembre | Especificación Z | [[Completar]] |
| 2 | 12 a 19 de octubre | Caja negra y casos de prueba | [[Completar]] |
| 3 | 2 a 9 de noviembre | Dominio y componentes | [[Completar]] |
| 4 | 23 a 30 de noviembre | Informe de reingeniería | [[Completar]] |
| 5 | 14 a 21 de diciembre | Repositorio consolidado y defensa | [[Completar]] |

<!-- w: 32,42,26 -->
| Rol sugerido | Responsabilidad | Integrante |
|---|---|---|
| Líder y especificación | Coordinación y capítulo 4 | [[Nombre]] |
| Calidad y pruebas | Capítulos 5 y 9 | [[Nombre]] |
| Arquitectura | Capítulo 6 y aplicación | [[Nombre]] |
| Reingeniería y cumplimiento | Capítulos 7 y 8 | [[Nombre]] |

# 11. Conclusiones y trabajo futuro

LoteSeguro muestra que una regla de negocio puede mantenerse igual desde la especificación hasta la pantalla. La condición de vida útil se escribió una vez en Z y de ahí pasó a la caja negra, al contrato, a las pruebas y al control normativo.

**Logros.** La salida de mercancía funciona de extremo a extremo; los 18 casos pasan; la certificación demuestra R ≥ 0.9994 y MTBF ≥ 83 h con 95 % de confianza; y el cumplimiento se consulta con datos, no con declaraciones.

**Riesgos remanentes.** El sistema confía en la caducidad y la temperatura que captura una persona. El perfil de uso y los costos son supuestos. El archivo JSON sirve para un piloto, no para varios almacenes simultáneos.

**Trabajo futuro.** Lo prioritario es reducir la captura manual con códigos de barras y sensores, migrar a una base de datos y someter los controles a la revisión de especialistas.

# Referencias

Association for Computing Machinery e IEEE Computer Society. (1999). *Software engineering code of ethics and professional practice*. ACM.

Ledgard, H., y Tauer, J. (1987). *Professional software: Software engineering concepts* (Vol. 1). Addison-Wesley.

Ley del Impuesto sobre la Renta, artículo 76, fracción XIV. (2013, 11 de diciembre; última reforma, 13 de noviembre de 2026). *Diario Oficial de la Federación*. Cámara de Diputados. https://www.diputados.gob.mx/LeyesBiblio/pdf/LISR.pdf

Ley Federal de Protección de Datos Personales en Posesión de los Particulares. (2025, 20 de marzo). *Diario Oficial de la Federación*. Cámara de Diputados. https://www.diputados.gob.mx/LeyesBiblio/pdf/LFPDPPP.pdf

Mills, H. D., Dyer, M., y Linger, R. C. (1987). Cleanroom software engineering. *IEEE Software, 4*(5), 19–25.

Piattini, M., Calvo-Manzano, J. A., Cervera, J., y Fernández, L. (2004). *Análisis y diseño de aplicaciones informáticas de gestión: Una perspectiva de ingeniería del software*. Ra-Ma.

Pressman, R. S. (2010). *Ingeniería del software: Un enfoque práctico* (7.ª ed.). McGraw-Hill.

Secretaría de Salud. (2010, 1 de marzo). *Norma Oficial Mexicana NOM-251-SSA1-2009, Prácticas de higiene para el proceso de alimentos, bebidas o suplementos alimenticios*. Diario Oficial de la Federación. https://dof.gob.mx/nota_detalle.php?codigo=5133449&fecha=01/03/2010

Spivey, J. M. (1992). *The Z notation: A reference manual* (2.ª ed.). Prentice Hall.

# Anexos

## Anexo A. Glosario

El glosario del dominio está en la sección 6.1. Términos técnicos adicionales:

<!-- w: 22,78 -->
| Término | Significado |
|---|---|
| Invariante | Condición que debe cumplirse siempre |
| Caja negra y caja clara | Comportamiento visto desde fuera y lógica interna |
| Oráculo | Programa independiente que decide si una respuesta es correcta |
| R y MTBF | Fiabilidad y tiempo medio entre fallos |
| *Hash* | Huella de un texto; cambia si el texto cambia |
| COTS | Producto comercial ya desarrollado |

## Anexo B. Formato de acta de equipo

<!-- w: 30,70 -->
| Dato | Contenido |
|---|---|
| Fecha, lugar y asistentes | [[Completar]] |
| Temas y acuerdos | [[Completar]] |
| Tareas, responsables y fechas | [[Completar]] |
| Firmas | [[Completar]] |

## Anexo C. Instalación y uso

1. Instalar Node.js 18 o posterior.
2. Descargar el repositorio.
3. En Windows, hacer doble clic en `iniciar.bat`; en otro sistema, ejecutar `npm start`.
4. Abrir `http://localhost:3000` y entrar con `ana.almacen` y la contraseña de demostración `Demo#2026`.
5. Ejecutar las pruebas con `npm test` y la certificación con `npm run certificar`.

## Anexo D. Enlaces y evidencias

<!-- w: 35,65 -->
| Elemento | Enlace |
|---|---|
| Repositorio Git | [[Pegar enlace del repositorio]] |
| Video demostrativo | [[Pegar enlace del video]] |
| Evidencias de la defensa | [[Agregar fotografías o capturas]] |
