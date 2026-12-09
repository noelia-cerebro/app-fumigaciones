# App de turnos para empresa de fumigaciones

Proyecto de Noelia, **independiente** de `mini-cerebro` (productos digitales). No mezclar contextos.

## Qué es
App para que los empleados (técnicos y quien agenda) carguen la dirección de un cliente y la app:
1. detecte la **zona**,
2. sugiera **qué días conviene** (primero los días que ya tienen turnos cerca, después días libres),
3. muestre los **horarios disponibles** y guarde el turno.

## Estado
- Borrador v1 de "MOBAL Fumigaciones" según el PROMPT MAESTRO de Noelia (web estática HTML/JS, sin servidor, datos en localStorage).
- Hecho: reglas de horarios probadas (tests/core.test.js), Inicio, Agenda (día/semana/mes + filtros), Agendar cliente con recomendaciones, Clientes, Mapa y recorridos + REORGANIZAR MI DÍA, Cobros, Empleados (vista), Recurrentes, Configuración, WhatsApp con plantillas.
- Falta: base de datos real y sincronización (Supabase), login y permisos reales, Google Maps (geocodificación, rutas con tránsito, mapa con pines), PWA instalable, certificados, notificaciones configurables, estadísticas, logo oficial (assets/logo.png).
- Reglas de negocio del prompt: no cambiarlas sin autorización de Noelia. No inventar tarifas, clientes ni tiempos de traslado.

## Reglas
- Hablarle a Noelia en español rioplatense, simple y corto; ella no programa: dar pasos concretos.
- Preguntar antes de gastar plata, publicar, borrar o cambiar datos de la empresa.
- Terminar cada respuesta con el paso siguiente que le toca a ella.
