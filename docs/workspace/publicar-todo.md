# Publicar todo junto (26 de diciembre de 2026)

Santiago decidió que los arreglos del editor y del PDF salgan junto con lo demás. **Base y web publicadas el 26 de diciembre (`9cc89b6`); escritorio publicado el 2 de enero de 2027 (2.3.0).** Cada paso lleva su sí.

## Qué sale

- Bienvenida cerrada, preguntas para armar la semana, áreas y actividades, «Anotar», horario con recesos e inicio que se acomoda en el teléfono ([espacio-personal.md](espacio-personal.md)).
- Arreglos del editor y del PDF (mismo documento, última sección).
- Lista de espera, menos consultas de seguridad y avisos más rápidos ([lista-de-espera.md](lista-de-espera.md)).

## Qué se queda apagado

- **Estudios además de GIMG**: la migración `20261225172000` no se aplica todavía. La web publicada no ofrece crear uno mientras la base no lo permita.
- **Mentis**: la migración `20261225180000` no se aplica. El paquete de la web no lo incluye, y sus archivos tampoco se suben: el repositorio es público.

## Orden

1. **Base (HECHO el 26 de diciembre, con el sí de Santiago)**, en este orden: `20261225160000_workspace_personal_habits`, `20261225170000_gba_app_waitlist`, `20261225171000_workspace_notifications_speed`. La versión publicada hoy sigue funcionando igual con ellas.
2. **(HECHO, salvo la rapidez con uso real)** Comprobar en sólo lectura: tabla y columnas nuevas, permisos, y que los avisos responden y cuánto tardan (antes: 264 ms en promedio).
3. **(HECHO)** **Avisar al chat de GBA antes de la web**: el aviso de privacidad debe decir lista de espera, qué días hiciste cada actividad, horario de la escuela y nombres de docentes. Sale junto con la web.
   El texto ya está listo en GBA-Site (publicado el 26 de diciembre). Va **primero el aviso y enseguida la web**; Santiago da el sí del aviso
   en el chat de GBA. Para coincidir con él, la app dice «Tu equipo no ve este espacio» (no «sólo tú») y no sugiere actividades de salud ni religión («Meditar» pasó a «Cocinar»).
4. **Web (HECHO)**: commit archivo por archivo (sin los seis archivos de la demo de Astra ni los de Mentis), `git push origin HEAD:main`, comprobar Vercel y anotar en `docs/ESTADO.md`.
5. Avisar a Ultramar que ya existen las funciones de la lista de espera.
   **Publicado el 26 dic (`3f7614d`):** aviso «Ya hay una versión nueva de Grana · Actualizar» (`newVersion.mjs`, `NewVersion.jsx`). Quien tenía la web abierta seguía con la vieja: le
   pasó a Santiago al crear una cuenta minutos después de publicar. Pregunta al volver a la ventana, cada 2 min como mucho, y nunca recarga sola. Sólo ayuda desde la publicación que siga.
   **Publicado en el mismo commit:** en los horarios no se podía terminar una clase a las 12: con «a.m.» puesto, «12» es medianoche y la app la rechazaba. Ahora se
   corrige al terminar de escribir (`startHour`, `endHour`, `tidyHours` en `personalModel.mjs`), en la bienvenida y en «Áreas». Una hora dudosa no se cambia.
6. **Escritorio**, en una versión nueva y con su prueba en Windows. Mientras tanto, 2.2.0 abre bien, pero si alguien reacomoda ahí su inicio se pierde el acomodo que hizo en el teléfono.

## Comprobado el 26 de diciembre

- Antes de aplicar, producción no tenía ninguna de estas tablas, columnas ni funciones.
- Las funciones de las que dependen los avisos y la lista de espera (diez) son idénticas en producción y en las migraciones probadas en local (huella md5 de cada una).
- 49 de 49 pruebas, `test:desktop`, `web:build` y `workspace:build` en 0.

## En producción, después de aplicar (sólo lectura)

- Registradas como `20261227000042`, `20261227000207` y `20261227000223` (hora UTC).
- Las 11 funciones nuevas o cambiadas son idénticas al archivo (huella md5). Las dos anteriores de avisos siguen en `workspace_private` con `_before_speed`.
- Mismos datos que antes: 11 áreas, 2 preferencias, 38 accesos y 1,502 avisos. Tablas nuevas vacías; la beta sigue cerrada.
- Sin sesión no se puede llamar nada nuevo. Las marcas de actividades sólo las ve su dueño; la lista de espera no se puede leer directo.
- Sin errores nuevos de la app en la base. Nadie había abierto los avisos después del cambio, así que falta medir su rapidez.

Sin verificar: cuentas reales, iPhone y Android reales, y cuánto mejoran los avisos en producción.

## Publicado el 26 de diciembre de 2026 en la noche (`7f6f5de`)

Cuadros con dibujo, festivos, vacaciones y preguntas por actividad. Orden: 1) aviso de privacidad (chat de GBA: fechas de vacaciones); 2) migración `20261227010000_workspace_personal_breaks`; 3) web.
También va «Anotar» que reconoce la materia y el horario de un vistazo (sin migración; no guardan nada nuevo).
Detalle en `espacio-personal.md`.
