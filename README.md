# MOBAL Fumigaciones — borrador de la app

Aplicación navegable de la app de gestión (agenda inteligente por ubicación). Abrir `index.html`.

- `js/core.js`: reglas de horarios (intervalos de 15 min, duración + traslado, redondeo hacia arriba), regla de las 12:00 de Argentina, conflictos, saldos.
- `tests/core.test.js`: pruebas de esas reglas → `node tests/core.test.js`.
- `js/base.js` y `js/vistas*.js`: pantallas (Inicio, Agenda, Agendar cliente, Clientes, Mapa y recorridos, Cobros, Empleados, Recurrentes, Configuración).
- `assets/logo.png`: poner acá el logo oficial (si falta, se muestra el nombre en texto).

## Qué es provisorio en este borrador
- Datos: solo en el navegador (localStorage). Falta base de datos real, login y sincronización.
- Direcciones: OpenStreetMap Nominatim. Rutas y tiempos: OSRM público. Producción: Google Maps Platform (cuenta + clave en el servidor).
- "Ver como empleado" solo cambia lo que se muestra; la seguridad real va en el servidor.

## Importar la planilla
Configuración → "Importar planilla (Excel o CSV)": lee todas las hojas, muestra un resumen (qué entra, qué no y por qué) y recién ahí importa. Se puede deshacer. No duplica al volver a importar.
Después, "Localizar direcciones pendientes" busca las direcciones en el mapa de a una por segundo.
Los datos de clientes nunca se suben al repositorio (`datos/` está ignorado).
