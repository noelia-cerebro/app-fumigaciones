# App de turnos para empresa de fumigaciones

Proyecto de Noelia, **independiente** de `mini-cerebro` (productos digitales). No mezclar contextos.

## Qué es
App para que los empleados (técnicos y quien agenda) carguen la dirección de un cliente y la app:
1. detecte la **zona**,
2. sugiera **qué días conviene** (primero los días que ya tienen turnos cerca, después días libres),
3. muestre los **horarios disponibles** y guarde el turno.

## Estado
- v0 (prototipo): web estática en HTML/JS, sin servidor. Datos en el navegador (`localStorage`), con exportar/importar JSON.
- Direcciones: OpenStreetMap Nominatim (gratis, solo Argentina).

## Pendiente / próximos pasos
- Base de datos compartida (para que todos los empleados vean la misma agenda): Supabase o Firebase.
- Login por empleado.
- Mapa con los turnos del día y orden de ruta.
- Publicarla (GitHub Pages / Netlify) y usarla como app en el celular (PWA).

## Reglas
- Hablarle a Noelia en español rioplatense, simple y corto; ella no programa: dar pasos concretos.
- Preguntar antes de gastar plata, publicar, borrar o cambiar datos de la empresa.
- Terminar cada respuesta con el paso siguiente que le toca a ella.
