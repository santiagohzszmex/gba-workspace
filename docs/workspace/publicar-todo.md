# Publicar todo junto (26 de diciembre de 2026)

Santiago decidió que los arreglos del editor y del PDF salgan junto con lo demás. **Base aplicada el 26 de diciembre; la web y el escritorio, sin publicar.** Cada paso lleva su sí.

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
3. **Avisar al chat de GBA antes de la web**: el aviso de privacidad debe decir lista de espera, qué días hiciste cada actividad, horario de la escuela y nombres de docentes. Sale junto con la web.
   El texto ya está listo en GBA-Site (rama local `claude/lista-de-espera-privacidad`, sin publicar). Va **primero el aviso y enseguida la web**; Santiago da el sí del aviso
   en el chat de GBA. Para coincidir con él, la app dice «Tu equipo no ve este espacio» (no «sólo tú») y no sugiere actividades de salud ni religión («Meditar» pasó a «Cocinar»).
4. **Web**: commit archivo por archivo (sin los seis archivos de la demo de Astra ni los de Mentis), `git push origin HEAD:main`, comprobar Vercel y anotar en `docs/ESTADO.md`.
5. Avisar a Ultramar que ya existen las funciones de la lista de espera.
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
