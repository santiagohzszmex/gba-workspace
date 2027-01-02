# Estado de publicación de Workspace

Una sola tabla con lo que está publicado en cada canal. Actualizar en cada publicación.

**Última actualización: 2 de enero de 2027 (Grana 2.3.0 Carmín en escritorio; la web sigue en lo del 26 de diciembre).**

| Pieza | Versión publicada | Dónde | Notas |
|---|---|---|---|
| App de escritorio · macOS (actualizador) | **2.3.0** Carmín (nativa 2.3.0), publicada el 2 ene 2027 · [release](https://github.com/santiagohzszmex/GBA-VISTA-seeitdifferently/releases/tag/workspace-v2.3.0-beta.1) | `latest-darwin.json` en la release `workspace-updates` | Antes: 2.2.0 (24 dic). Canales anteriores en `release-candidates/labradorita-53331165136/previous/` para volver atrás |
| App de escritorio · Windows (actualizador) | **2.3.0** Carmín (nativa 2.3.0), publicada el 2 ene 2027 | `latest-windows.json` | Antes: 2.2.0 (24 dic). Prueba de actualización en Windows de CI ([run 53332733787](https://github.com/santiagohzszmex/gba-workspace/actions/runs/53332733787)): 1.6.6.3 → 2.3.0 conservando datos |
| Canal compartido (instalaciones antiguas) | 1.6.6.3 puente | `latest.json` (17 oct) | Lleva a las Mac antiguas a Lapislázuli |
| Página pública de descargas | 1.5.0 base | `gba.software/workspace` (`public/gba/workspace/releases.json`) | Intencionalmente fija; los scripts de publicación exigen que no cambie |
| Web | **Grana 2.2.0 · Carmín** con lo del 26 de diciembre (`main` `b6f2260`; antes `7f6f5de`) | `workspace.gba.software` (Vercel `gba-workspace`) | Para volver atrás, `dpl_HxfoVYQGRFKKMM7XWcFFy8Nqgxnb` (`7f6f5de`). La base se puede quedar como está |
| Pasarela de archivos (Worker `workspace-originals`) | 1.7.5 · versión `20d761b4` | `workspace-originals.gba-vista.workers.dev` | 11 nov: acepta `workspace.gba.software` (mismo código que `b49b83d0`). Antes: 1.7.0 (`937db032`, 17 oct) |
| Archivos personales (Worker `grana-files`) | versión `55dfa447` (24 dic) | `grana-files.gba-vista.workers.dev`, almacén privado `grana-files` | Limpieza cada hora (minuto 23). Detener subidas: `update workspace_private.artist_storage_policy set uploads_enabled=false` |
| Base de datos (Supabase `wgihpztgwsovhykboyru`) | **26 dic, noche**: `workspace_personal_breaks` (vacaciones, con su web) · **26 dic**: `workspace_personal_habits`, `gba_app_waitlist` y `workspace_notifications_speed` (con su web) · **2.1.0 Carmín** (colores de Mi espacio y de producciones, «Marcar todas como leídas», 23 dic) · **2.0 Carmín** (perfiles, Mi espacio y acceso por invitación, 15 dic; espacio de artista `workspace_artist_spaces`, 16 dic; acomodo de Mi espacio `workspace_personal_desk`, 22 dic; invitaciones entre artistas `workspace_artist_sharing`, 23 dic; piezas para Ultramar `gba_pieces`, 24 dic) · antes **1.8.1** (`workspace_design_productions_and_roles` y `workspace_sepia_license_codes`, 15 nov) | — | Incluye 1.8.0: tipos de producción, video y conversación con imágenes |
| Puente con Ultramar | **Encendido** (`upload_policy.ultramar_enabled = true`) | — | Límites: 90 MB `.ultramar`, 90 MB PDF, 20 MB vista previa (4096 px). Apagar: `update workspace_private.upload_policy set ultramar_enabled=false` |

## Publicado en escritorio el 2 de enero de 2027: Grana 2.3.0 Carmín

- Pedido por Santiago. Mac (Apple Silicon e Intel) y Windows, nativa 2.3.0. Compilación [53331165136](https://github.com/santiagohzszmex/gba-workspace/actions/runs/53331165136) de `86c0361`. Sin migración.
- Trae todo lo publicado en web desde 2.2.0: piezas en Ultramar, bienvenida cerrada, Mi espacio para toda la semana, editor y PDF, vacaciones, cuadros con dibujo, horario de un vistazo y un solo estilo de movimiento.
- **Va adelante de la web en una cosa:** «Anotar» sólo propone materias que tienes (`8c7f9d6`). La web (`b6f2260`) todavía no lo lleva; falta el sí de Santiago.
- Probado: 52 de 52 pruebas, `test:desktop` y las dos compilaciones en una copia limpia; instalación y arranque en los tres equipos de CI; huellas y firmas contra la llave pública de la app (un archivo alterado se rechaza); actualización en Windows 1.6.6.3 → 2.3.0. Los canales públicos muestran 2.3.0; `latest.json` sigue en 1.6.6.3 y la página de descargas en 1.5.0.
- Sin verificar: la actualización en una Mac real y las pantallas nuevas dentro de la app de escritorio con una cuenta.

## Publicado en web el 26 de diciembre de 2026 (última de la noche): un solo estilo de movimiento

- Autorizado por Santiago. Commit `b6f2260` en `main`, sin migración. Despliegue Vercel `dpl_Bn3xCMGzcNekcwqX2V5boFcZ8AJv`, READY.
- Trae: secciones, «Anotar», paneles, ventanas, menús, listas y botones con los mismos tiempos en los tres espacios; respeta «reducir movimiento». En el teléfono, el aviso ya no tapa «Anotar» y Tareas ya no se mueve de lado. Detalle en `docs/workspace/movimiento.md`.
- Probado: 53 de 53 pruebas, `test:desktop` y las dos compilaciones; en una copia limpia, la compilación web y las pruebas de movimiento y de Mi espacio. Revisado cuadro por cuadro en Chrome, en la demo local.
- En el sitio real, sin cuenta y con Chrome: sirve los estilos nuevos y la bienvenida abre sin errores.
- Sin verificar: las animaciones en el sitio real con una cuenta, Safari, y iPhone o Android reales (sobre todo «Anotar» con el teclado del iPhone). Escritorio sigue en 2.2.0, sin estos cambios.

## Publicado en web el 26 de diciembre de 2026 (noche): vacaciones, cuadros con dibujo, «Anotar» y horario

- Autorizado por Santiago. Orden: aviso de privacidad (GBA-Site `d4b3595`, con su sí en el chat de GBA), migración `workspace_personal_breaks` (registrada como `20261227011010`) y web. Commit `7f6f5de` en `main`. Despliegue Vercel `dpl_HxfoVYQGRFKKMM7XWcFFy8Nqgxnb`, READY.
- Trae: cuadros con dibujo en todos los tamaños, días festivos, vacaciones, preguntas según la actividad, «Anotar» que reconoce la materia por lo escrito y el horario completo de un vistazo en «Áreas» y la bienvenida.
- Base comprobada sólo leyendo: columna `breaks` opcional con su regla, RLS activo, cuentas con acceso a lo suyo y sin acceso anónimo; las 3 filas que había siguen, ninguna con vacaciones; rechaza fechas imposibles y datos de más.
- Probado en una copia limpia: 52 de 52 pruebas, `test:desktop` y las dos compilaciones. En el sitio real: los archivos nuevos y la bienvenida.
- Sin verificar: vacaciones, «Anotar» y horario en el sitio real con una cuenta, y en iPhone o Android reales. Escritorio sigue en 2.2.0, sin estos cambios.

## Publicado en web el 26 de diciembre de 2026 (18:29): las 12 en los horarios y aviso de versión nueva

- Autorizado por Santiago. Commit `3f7614d` en `main`, sin migración. Despliegue Vercel `dpl_5pzzVjMfee8zPQmKRjT55GUzi16c`, READY.
- Horarios: al escribir «12» o «1» con «a.m.» puesto (o una hora de la mañana con «p.m.») se corrige al terminar; antes la clase no podía acabar a las 12. Vale para la bienvenida y «Áreas».
- Aviso «Ya hay una versión nueva de Grana · Actualizar» para quien tiene la web abierta. Funciona desde la siguiente publicación. El saludo de Mi espacio ya no dice «sólo para ti».
- Probado en una copia limpia: 50 de 50 pruebas, `test:desktop` y las dos compilaciones. Las horas se escribieron con el teclado en Chrome, en la demo local. En el sitio real: archivos y bienvenida hasta el nombre del GBA ID, sin errores.
- Sin verificar: las horas en el sitio real con una cuenta, y en iPhone o Android reales. Escritorio sigue en 2.2.0, sin estos cambios.

## Publicado en web el 26 de diciembre de 2026: bienvenida, Mi espacio para toda la semana, editor y PDF

- Autorizado por Santiago. Commit `9cc89b6` en `main`. Despliegue Vercel `dpl_4RTrcT6dU4skggJ87YrzxWiUfYnA`, READY. Antes salió el aviso de privacidad en `gba.software/privacy` (versión del 26 de diciembre), con el sí de Santiago en el chat de GBA.
- Trae: bienvenida sin pasos repetidos, preguntas para armar la semana, áreas y actividades, «Anotar», horario con recesos, inicio que se acomoda en el teléfono, título del editor y PDF corregidos, lista de espera y menos consultas de seguridad.
- Apagado: crear estudios (falta su migración). Mentis no está en el paquete ni en el repositorio (sus archivos sólo están en la Mac).
- Probado en una copia limpia del commit: 49 de 49 pruebas, `test:desktop` y las dos compilaciones. En el sitio real, sin cuenta y con Chrome: los tres perfiles hasta el nombre del GBA ID (teléfono y computadora), sin errores, y la app instalable queda activa.
- Sin verificar: cuentas reales, iPhone y Android reales, y la rapidez de los avisos con uso real. Escritorio sigue en 2.2.0, sin estos cambios.

## 26 de diciembre de 2026 · Base para «publicar todo junto»

- Autorizado por Santiago. Aplicadas en orden: `workspace_personal_habits` (versión `20261227000042`), `gba_app_waitlist` (`20261227000207`) y `workspace_notifications_speed` (`20261227000223`).
- Comprobado en sólo lectura: las 11 funciones coinciden con los archivos, los datos existentes no cambiaron, `anon` no ejecuta nada nuevo y no hay errores nuevos de la app.
- Falta medir los avisos con uso real (antes: 264 ms en promedio). Para volver atrás: las funciones anteriores siguen en `workspace_private` con `_before_speed`.

## Publicado en web el 24 de diciembre de 2026: abrir una pieza de una obra en Ultramar

- Autorizado por Santiago. Commits `d29b440` y `08d9269` en `main`. Despliegue Vercel `dpl_7GmaJYSpdzjmNjERbr1sth13z6rw`, READY.
- Migración `gba_pieces` aplicada antes (versión `20261224164916`): las seis funciones coinciden con el archivo, `anon` no las ejecuta y la tabla es privada. Es aditiva y se puede quedar si se vuelve atrás.
- Ultramar publicó su parte antes, con el sí de Santiago en su chat: `4520fbe`, despliegue `dpl_CwBLR8onhwKADqgdMG8JVbwy17DS`, en `ultramar.gba.software`.
- Comprobado: 47 pruebas de `test:workspace`, `test:desktop` y las dos compilaciones; ida y vuelta completa en la demo (abrir, cambiar, exportar PNG y PDF, «Lista hoy», reabrir el mismo diseño); en producción, los paquetes de las dos webs traen la conexión y Ultramar pide entrar si no hay sesión.
- No verificado: una pieza con una cuenta real en producción, que la pestaña se abra con el clic de una persona, y un teléfono.
- Escritorio sigue en 2.2.0, sin esto: necesita una versión nueva (permiso para abrir `ultramar.gba.software`).

## Grana 2.2.0 Carmín en escritorio y web, 24 de diciembre de 2026

- Autorizado por Santiago. Commit `64a3a9e`. Compilación [51612484425](https://github.com/santiagohzszmex/gba-workspace/actions/runs/51612484425): Mac Apple Silicon, Mac Intel y Windows, con instalación y arranque comprobados.
- Lleva Cloft al escritorio: fotos y audios en R2, «Almacenamiento» y papelera. En la web sólo cambian la versión y que el total viene de la base (`used`).
- Comprobado: las 46 pruebas de `test:workspace`, `test:desktop` y las dos compilaciones; huellas y las tres firmas contra la llave pública de la app; el Worker acepta los orígenes de Mac y Windows; prueba de actualización en Windows antes de activar los canales.
- Al publicar la web, subir `main` sola: si se sube junto con la rama y el mismo commit, Vercel sólo crea una vista previa.
- `latest.json` sigue en el puente 1.6.6.3 y la página pública de descargas en 1.5.0.
- No verificado: la actualización en una Mac real y una foto o un audio reales, en web o escritorio (0 archivos subidos al publicar).

## Publicado en web el 24 de diciembre de 2026: Cloft y archivos personales en Cloudflare R2

- Autorizado por Santiago. Commits `e727499` y `52778b0` en `main`. Despliegue Vercel `dpl_EuGvJ1ZGR9YopczVsomGsQKEEdQu`, READY.
- Migraciones aplicadas antes que la web: `gba_cloud_storage` (versión `20261224140422`) y `grana_files_r2` (`20261224145310`). Aditivas.
- Después, también con su sí: `cloft_ultramar` (`20261224150933`): los 2 GB son por GBA ID en todo GBA, cualquier app da acceso al almacenamiento, `gba_cloud_status().used` da el total y los diseños de Ultramar respetan el límite. Comprobado en producción, sólo lectura: total correcto, permisos y disparador activo; 0 diseños guardados.
- Qué trae: 2 GB por persona, papelera de 30 días, «Almacenamiento» en la app y fotos y audios privados en R2 en lugar de Cloudinary. Detalle en `docs/workspace/cloft.md`.
- Comprobado en local: las 46 pruebas de `test:workspace`, `test:desktop`, la compilación web y el Worker en workerd con un archivo de 94 MB.
- Comprobado en producción: 0 archivos antes y después; permisos de las funciones nuevas; el almacén no tiene dirección pública; el Worker rechaza a quien no tiene sesión, a otras páginas y los enlaces falsos; la web sirve el paquete nuevo y llega al Worker.
- Limpieza de cada hora comprobada en producción (15:23 UTC): borró de R2 un archivo de prueba y lo sacó de la lista.
- El escritorio 2.1.0.1 dejó de subir fotos y audios («se activan pronto»); lo resuelve la 2.2.0.
- El plan gratuito de Cloudflare no acepta `limits.cpu_ms`: se quitó en `grana-files`. `workspace-originals` todavía lo tiene en su configuración y su próximo despliegue fallaría por eso; lo publicado no se tocó.
- No verificado: subir y abrir una foto y un audio con una cuenta real, en teléfono, y el borrado de una cuenta real.
- La cuenta, los secretos de Cloudinary y la función `artist-media` siguen ahí, sin uso para subir.

## Grana 2.1.0.1 Carmín en escritorio, 23 de diciembre de 2026

- Autorizado por Santiago. Commit `d0b77d0`. Compilación [51488619294](https://github.com/santiagohzszmex/gba-workspace/actions/runs/51488619294): Mac Apple Silicon, Mac Intel y Windows, con instalación y arranque comprobados.
- Lleva a escritorio lo que ya estaba en la web: chat que no pierde mensajes, asignaciones más claras, pendientes de artista con persona e invitaciones entre artistas con cambios que se juntan. Sin migración.
- Comprobado: las 44 pruebas de `test:workspace`, `test:desktop` y las dos compilaciones; huellas de los archivos y las tres firmas contra la llave pública de la app; prueba de actualización en Windows antes de activar los canales.
- `latest.json` sigue en el puente 1.6.6.3 y la página pública de descargas en 1.5.0.
- No verificado: la actualización en una Mac real, y el chat y las obras compartidas con dos cuentas reales en la app instalada.

## Publicado en web el 23 de diciembre de 2026: invitaciones reales entre artistas

- Autorizado por Santiago. Migración `workspace_artist_sharing` aplicada en producción (versión `20261223203909`) antes que la web.
- Commit `9a4c30d` en `main`. Despliegue Vercel `dpl_GmVU1kzrjSY7FanFccL8XFKtER6x`, READY. Para volver atrás: `dpl_7XyvRTAT2GcZEvqmzixNSyVPYygq` (`2a10c34`). La migración es aditiva y se puede quedar.
- Comprobado en producción, sólo lectura: el espacio de artista guardado quedó idéntico (misma huella antes y después), las 4 tablas nuevas con RLS y sin acceso directo, las funciones nuevas sólo para cuentas con sesión, y la página sirve el paquete nuevo.

**Rediseño del 23 de diciembre (Santiago: «muy simple, muy apagada, muy triste»):** la invitación, la obra compartida y Colaboradores
usan ahora los colores de la obra, la portada y la frase de arriba, como los inicios (`ArtistSharedWork.jsx`, `ArtistSections.jsx`,
`sharedWork.css`). Una obra nueva nace con una paleta (`freshPalette`). En las paletas claras el botón conserva su color vivo en vez de
volverse café (`workTheme`): también cambia el inicio de las obras que ya usan esas paletas. Sin cambios en la migración.

**Falta:** la prueba con dos cuentas reales. La corrección de escritorio se publicó el mismo día (2.1.0.1).

- Invitar por GBA ID, aceptar o decir que no, «Compartidas contigo» en el selector de espacios, avisos en la campana, salirse, quitar el acceso y deshacer (10 minutos). La función `artist-media` no cambia.
- Dos personas en la misma obra: los cambios se juntan (`artistMerge.mjs`). Si las dos escriben en el mismo documento, una sigue en una copia.
- Probado: 101 comprobaciones en PGlite, 23 de la mezcla y 65 del equipo; las 44 pruebas de `test:workspace`, `test:desktop` y las dos compilaciones. También con dos cuentas inventadas en el navegador, contra un servidor local con todas las migraciones.
- Corregido de paso: el círculo de los pendientes salía enorme en celular (ya estaba publicado así).
- No verificado: el camino completo con dos cuentas reales, Cloudinary real, dos aparatos distintos, teléfono real y Safari.
- El navegador integrado de Claude sigue sin registrar `notification-worker.js`, igual que en la publicación anterior; el archivo responde 200 y no cambió. No se comprobó en otro navegador.
- En una app de escritorio que siga en 2.1.0, no abrir una obra compartida para editarla: esa versión no junta cambios y puede perder el último.

## Publicado en web el 23 de diciembre de 2026: chat, asignaciones y pendientes de artista

- Commit `4fa0a68` en `main`, autorizado por Santiago. Despliegue Vercel `dpl_HxAfqNJ8joWVux7hqEA9Liyh4jPf`, READY. Para volver atrás: el despliegue de `df9e648`.
- Sin migración, sin cambios en la pasarela ni en interruptores. **Escritorio sigue en 2.1.0**, todavía con la falla del chat.
- Verificado: 43 comandos de `test:workspace` (70 PASS), `test:desktop`, `web:build` y `workspace:build`; compilación desde una copia limpia del commit; en producción, la entrada abre, los archivos de la app responden 200 y los textos nuevos están en el paquete.
- En el navegador integrado de Claude, la consola avisó que no pudo registrar `notification-worker.js`. El archivo responde y no cambió en esta publicación; no se comprobó en otro navegador.
- No verificado: sesión real (dos cuentas en el chat), teléfono real y Safari.

Los tres apartados siguientes son el detalle de lo publicado.

## Equipo en una obra de artista (23 de diciembre)

Completo sólo en la demo; **sin migración todavía**. Sustituye la idea de copiar las asignaciones del estudio.

- **Mi trabajo:** cada pendiente tiene persona, fecha y conversación en su fila. La línea rápida entiende «Fotos de la portada @Ana viernes !». Filtros por persona sólo si alguien más tiene pendientes. Sin áreas ni revisiones.
- **Inicio:** lo que sigue es lo tuyo; se ve de quién es cada pendiente y cuál espera tu respuesta.
- **Colaboradores:** lo que le toca a cada quien, «Ver como Ana» (la obra con sus ojos, desde la invitación) y aceptar o no la invitación.
- **Qué ve un colaborador** (`sharedWork`, `artistTeam.mjs`): su obra, pendientes, versiones y documentos. Nunca ideas, nota para retomar, decisiones, piezas, contactos ni otras obras. A quien le toca un pendiente siempre lo marca y escribe en él.
- **En cuentas reales, hasta que exista la migración:** se puede elegir persona y escribir detalles, pero no se ofrecen conversación, accesos ni invitaciones, y la pantalla dice que nadie más ve la obra (`team` en `ArtistSpace.jsx`).
- **Falta para que sea real:** invitar por GBA ID, compartir una obra entre cuentas, avisos y archivos compartidos. Pide migración y cambios en el almacén, con autorización aparte.
- Pruebas: 59 en `tests/artist-team.test.mjs`. Sin verificar: teléfono real y Safari.

## Asignación simplificada (23 de diciembre)

Sin migración. Santiago pidió replantear las asignaciones porque estaban saturadas y no se entendían.

- **Quien asigna:** persona, fecha y estado arriba, y se cambian tocándolos ahí mismo; un botón principal («Revisar entrega»); en los tres puntos, «Editar», «Marcar como importante», «Espera a otro trabajo», «Avisar que algo lo detiene» y «Reportar un problema». Si algo de eso está activo, se ve arriba. La conversación queda siempre al lado.
- **Quien trabaja:** el mismo encabezado con «Entregar»; el borrador se guarda solo y «Guardar» aparece únicamente si algo falló; indicaciones, materiales y conversación junto al trabajo, también en imagen y video. Al entregar, la asignación se sigue viendo en «Entregado».
- **Celular y ventanas angostas:** dos pestañas, trabajo y conversación. Al tocar una asignación, la pantalla baja hasta ella.
- Piezas nuevas: `src/workspace/TaskPanel.jsx`, `src/workspace/taskPanel.css` y `tests/task-panel-interface.test.mjs`. Los permisos y los comandos del servidor no cambiaron. Revisión se quedó como estaba.
- Sin verificar: cuentas reales, teléfono real y Safari.

## Revisión del chat (23 de diciembre)

Sólo interfaz, **sin migración**.

- **Falla corregida: se perdían mensajes.** Cada mensaje sube la revisión de su asignación y el chat no se enteraba. La respuesta de
  la otra persona se rechazaba («El entregable cambió») y su texto se borraba. Pasaba igual sin conexión. Ahora un mensaje siempre toma la
  revisión actual (`chatSync.mjs`) y, si no sale, se queda en la conversación con «Reintentar», sin duplicarse (`chatOutbox.mjs`).
- Guardar, entregar o preparar para Ultramar ya no se rechaza sólo porque alguien mandó un mensaje (`withRevision`).
- Lo escrito a medias se conserva al cambiar de asignación o recargar. Se puede escribir mientras un mensaje se envía.
- Mensajes nuevos cada 5 segundos con la conversación a la vista (antes 15), con sus imágenes.
- Diseño: caja de una línea, mensajes seguidos agrupados, separador por día, color de la producción y botón «Conversación» arriba del
  trabajo. Los avisos de una misma conversación se juntan («3 mensajes nuevos») y llevan directo a ella.
- Pruebas: 57 de interfaz y 23 en PGlite. **No verificado:** dos cuentas reales, imágenes reales, teléfono real y Safari.

## Grana 2.1.0 Carmín (23 de diciembre)

**Web y base (autorizadas por Santiago):** `main` = `f834984`; despliegue `dpl_FRMmh6XtknKx6Cy2MMWWeXdAmiCu`, para volver atrás
`dpl_DAXoerdkJsqacdp94MevgNJqHpT8` (`c9e3bec`). `workspace.gba.software` sirve `index-CQZytP-o.js`, con los colores de producción.
Migraciones aplicadas antes de la web (versiones en Supabase, hora UTC): `workspace_notifications_read_all` (`20261223175752`),
`workspace_production_palette` (`20261223175753`) y `workspace_personal_palette` (`20261223175805`; el primer intento chocó por la hora de
registro y no dejó nada). Verificado con lecturas: las 9 producciones y las preferencias no cambiaron, las funciones son
idénticas a las del repo, `anon` no puede llamarlas, nadie escribe la columna de una producción directamente y RLS sigue activo.
**No verificado** con una cuenta real.

**Escritorio 2.1.0 Carmín (autorizado por Santiago)**, con todo lo publicado en web desde la 2.0.0.1:
1. **Ícono de Grana** en `src-tauri/icons/grana/` (los anteriores seguían con el azul de Workspace): app de Mac, app de Windows y archivo
   del instalador de Windows (`nsis.installerIcon`, que antes salía genérico). La ventana, la barra y los avisos de actualización dicen
   Grana. El nombre del archivo de la app sigue siendo «Workspace»: cambiarlo cambia la carpeta de instalación y necesita su prueba.
2. Compilación [51403714633](https://github.com/santiagohzszmex/gba-workspace/actions/runs/51403714633) de `bcc8645`, exitosa en los tres corredores (la 51400763658 no se publicó: le faltaba el
   ícono del instalador de Windows).
3. `--prepare`: 3 candidatos y 3 firmas verificadas contra la llave pública de la app; íconos comprobados dentro de cada archivo.
4. `--stage` y prueba en Windows ([51407566902](https://github.com/santiagohzszmex/gba-workspace/actions/runs/51407566902)): «PASS: 1.6.6.3 → 2.1.0 por el actualizador firmado de Windows;
   reinició y conservó los datos locales.»
5. `--promote`: `latest-darwin.json` y `latest-windows.json` en 2.1.0, comprobado en la URL pública; `latest.json` sigue en 1.6.6.3 y la
   página de descargas en 1.5.0. La actualización en Mac **no se probó** en un equipo real.

- **Migración `20261223180000_workspace_notifications_read_all` aplicada.** «Marcar todas como leídas» nunca funcionó: la
  función usaba «n» como variable y como tabla y Postgres la rechazaba (`column reference "n" is ambiguous`). En producción
  no hay ningún aviso marcado en lote. Marcar uno por uno no cambia. Para volver atrás, la función anterior queda en
  `workspace_private.read_notification_before_read_all`.
- **Migración `20261223200000_workspace_personal_palette` aplicada.** Agrega la columna `palette` a las preferencias de Mi espacio
  (hasta 6 colores). Sin ella la web abre igual, pero los colores elegidos no se guardan. Para volver atrás, la web deja de leerla.
- **Migración `20261223210000_workspace_production_palette` aplicada.** Agrega `palette` a las producciones y la función
  `workspace_production_palette`. Sólo cambia los colores quien puede editar la producción; todo su equipo los ve; una producción
  cerrada no cambia. Sin ella la web abre igual y al guardar avisa que no se pudo. Para detenerla, se revoca la función.
- **Colores de cada producción (estudio):** botón en el Inicio de la producción y en Configuración › Administrar producciones. El
  Inicio se pinta completo; en las pestañas de trabajo sólo cambian los botones y el fondo, para revisar el arte con sus colores.
- **Colores de Mi espacio:** en el engrane, con las mismas paletas que las obras; pintan todas las pestañas y se guardan con el
  botón «Guardar» (al salir sin guardar, pregunta). Las materias
  conservan su color y la hoja de los documentos sigue blanca.
- **Permisos de Dirección de producción:** el botón quedaba apagado hasta reemplazar a mano «[escribe el motivo]», y los permisos
  de toda la unidad bloqueaban el guardado. Ahora el mandato se escribe solo, el motivo es opcional, al reabrir se ven los
  permisos vigentes y la selección nueva sustituye a la anterior.
- **Guardado automático:** entregas y documentos del equipo guardan a 1.5 s (antes 5 s) y al salir de la app; las referencias
  conservan un borrador en el equipo por 30 días, porque cada guardado avisa a todos.
- **Un solo aviso para toda la app** (`SaveNotice.jsx` y `saveNotice.css`): abajo y al centro en estudio, estudiante y artista. Lo que
  salió bien se va en unos segundos; un problema se queda más y trae su botón para cerrarlo. No hacer otro.
- **Ajustes del estudio:** el encabezado del espacio ya no desaparece en «Integrantes y permisos»; mismo tamaño de título y letra en
  todas las secciones.
- Avisos sin «GIMG» fijo; tarjetas con color, identidad de la obra, Documentos y Calendario de Mi espacio.

## Inicio según el día en los tres espacios (22 de diciembre)

**Web (autorizada por Santiago):** `main` = `04bd7f5`. Los inicios anteriores se sustituyen por la propuesta que aprobó.
- **Mi espacio:** el día en una línea, «¿Te dejaron tarea?» al terminar la clase, foto del pizarrón y repaso en la noche.
- **Artista:** los colores de la obra, el camino al estreno y la versión que suena hoy con quien espera respuesta.
- **Estudio:** tablero por etapa, quién tiene qué, cuánto falta y recordatorio a quienes van tarde.
- En computadora las tarjetas se mueven y se estiran; en el celular el inicio es fijo.
- **Corregido:** en el espacio de artista ya no se pierde un cambio hecho justo antes de cambiar de espacio.

**Migración `20261222180000_workspace_personal_desk` aplicada el 22 de diciembre** (autorizada por Santiago; versión
`20261223005906` en Supabase, hora UTC). El lugar y el tamaño exactos de las tarjetas de Mi espacio se guardan en la cuenta.
Verificado con consultas de lectura: el disparador usa `personal_home_guard()`, su código es idéntico al del repo, nadie puede
llamarla directamente, RLS sigue activo y las preferencias guardadas no cambiaron. Un acomodo hecho antes sube a la cuenta la
siguiente vez que se mueva o estire una tarjeta. **No verificado** con una cuenta real en dos aparatos. Escritorio 2.0.0.1 no
conoce los lugares: si alguien personaliza su inicio desde ahí, el acomodo se pierde. Para volver atrás, apuntar el disparador a
`workspace_private.personal_space_guard()` (la instrucción está en la migración).

Verificación: `test:workspace` (39 comandos), `test:desktop`, `web:build` (también desde una copia limpia del commit) y
`workspace:build` pasando. `workspace.gba.software` sirve `index-uChxwkFA.js` con los textos nuevos; Vercel en «success».
**No verificado:** con una cuenta real, en un teléfono (cámara y toque), Safari ni Windows, ni la subida real de una foto de
tarea. Escritorio sigue en 2.0.0.1, sin estos cambios.

## «Decisiones», parte de arriba común y «Volver» (22 de diciembre)

**Web (autorizada por Santiago):** `main` = `64f2c37`. Sin migración.
- **«Decisiones»** en el espacio de artista: razón opcional al elegir una versión o cambiar el concepto.
- **Parte de arriba igual** en estudios, artista y Mi espacio, con «+» y engrane fijos también en el celular.
- **«Volver»** en los ajustes del estudio: regresa a la misma sección, documento y altura.

Verificación: `test:workspace` (37 comandos), `test:desktop`, `web:build` (también desde una copia limpia del commit) y
`workspace:build` pasando. `workspace.gba.software` sirve `index-wYZzOt2w.js` con los tres cambios; Vercel en «success».
**No verificado:** con una cuenta real, en un teléfono, ni el registro de la app instalable (`notification-worker.js` responde
200 y no cambió, pero el navegador integrado de Claude no lo registró). Escritorio sigue en 2.0.0.1, sin estos cambios.

## Botón «Ajustes del estudio», GBA ID sugeridos y Grana 2.0.0.1 Carmín de escritorio (16–21 de diciembre)

**Web (autorizada por Santiago):** `main` = `6353078`. Si el estudio no tiene producciones a la vista, desaparecía el
engrane y no había forma de llegar a «Acceso a la beta»; ahora esa pantalla trae el botón «Ajustes del estudio».
Pruebas completas y `web:build` pasando; comprobado que `workspace.gba.software` sirve `index-B95goniT.js` con el botón.

**Escritorio 2.0.0.1 Carmín (nativa 2.0.1), versión de corrección** con todo lo publicado en web desde la 2.0.0
(espacio de artista en la cuenta con fotos y audios, ajustes por espacio, «Tu GBA ID y seguridad», Áreas):
1. Compilación [49694943941](https://github.com/santiagohzszmex/gba-workspace/actions/runs/49694943941) del commit
   `f207201`, exitosa en los tres corredores.
2. `--prepare`: 3 candidatos verificados y 3 actualizaciones firmadas; las 3 firmas verificadas contra la llave pública
   de la app (AF92CB262DB1F81D), con la firma global de cada una.
3. `--stage`: release [`workspace-v2.0.0.1-beta.1`](https://github.com/santiagohzszmex/GBA-VISTA-seeitdifferently/releases/tag/workspace-v2.0.0.1-beta.1)
   y canal aislado de Windows.
4. Prueba en Windows ([49696825152](https://github.com/santiagohzszmex/gba-workspace/actions/runs/49696825152)):
   «PASS: 1.6.6.3 → 2.0.1 por el actualizador firmado de Windows; reinició y conservó los datos locales.»
5. `--promote` (21 dic, autorizado por Santiago): `latest-darwin.json` y `latest-windows.json` en 2.0.1 (2.0.0.1),
   comprobado en la URL pública; `latest.json` sigue en el puente 1.6.6.3 y la página de descargas en 1.5.0. Para volver
   atrás: subir `release-candidates/labradorita-49694943941/previous/latest-*.json` a `workspace-updates`.

**GBA ID sugeridos en «Acceso a la beta» (21 dic, autorizado por Santiago):** al escribir parte del nombre («bray») salen
hasta 8 GBA ID por GBA ID o nombre público, con aviso si ya entran a Grana o Ultramar. Migración
`gba_app_access_suggest` (`20261216120000`, sólo una función de lectura) **aplicada**; verificado en producción:
`security definer`, anon no puede llamarla, una cuenta sin `platform.manage` recibe «No tienes permiso». PGlite 1384,
interfaz 24; `test:workspace` y `web:build` pasando. Web en `main` con `d9f6c95` y este registro.

## Espacio de artista en la cuenta y ajustes por espacio (16 de diciembre)

Autorizado por Santiago en la conversación («Sí, haz todo para que ya quede bien»).

- **Base de datos:** migración `workspace_artist_spaces` aplicada (archivo `20261216090000_workspace_artist_spaces.sql`).
  Comprobado con consultas de solo lectura: RLS encendido en `workspace_artist_spaces` y `workspace_artist_files`, 4 reglas
  (dueño y beta cerrada), interruptor `workspace_private.artist_storage_policy.uploads_enabled = false`, 100 MB por archivo,
  sin límite por cuenta; `anon` no lee ni guarda; una cuenta no registra archivos ni ve la política de otra; sólo
  `service_role` registra. 0 espacios y 0 archivos. El asesor de seguridad sólo da los avisos genéricos de GraphQL que ya
  tienen las demás tablas.
- **Función `artist-media`** desplegada (versión 3, `verify_jwt` encendido). Prueba en vivo sin cuenta: la consulta previa
  desde `workspace.gba.software` responde 204 con su origen; otro origen, 403; sin llave, 401.
  **Todavía no encuentra las credenciales de Cloudinary** (responde 503 «Las fotos y los audios se activan pronto»): no hay
  ninguna variable con «cloud» en los secretos de las Edge Functions (se revisaron sólo los nombres, con una versión
  temporal que ya se reemplazó) ni en el Vault. Falta que Santiago ponga `CLOUDINARY_URL` (o las tres variables) en
  Supabase → Edge Functions → Secrets.
- **Web:** `main` = `ec30a22` (sobre `8e2ac0a`; commits `3c660fe`, `31ba5c8`, `dde2bfb`, `ec30a22`). Vercel
  `dpl_3r5frS3ptD3kboVXoU2924gwf89a` READY con alias `workspace.gba.software`; el paquete publicado
  (`index-DybAUwXY.js`, `ArtistSpace-WxZNYVh3.js`) trae «Tu GBA ID y seguridad», el engrane de ajustes, el «+» de
  producción y el espacio de artista vacío al empezar. Antes de publicar: `test:workspace` y `test:desktop` pasando,
  `web:build` y `workspace:build` correctos y compilación desde una copia limpia del commit.
- **Qué trae:** Áreas siempre a la vista en Mi espacio; avatar con «Tu GBA ID y seguridad» y avisos de seguridad en la barra;
  ajustes propios en cada espacio; «+» pequeño para crear producción; el perfil de artista abre el espacio de artista real
  (producciones con identidad, ideas, versiones con momentos, piezas) guardado en la cuenta.
- **Cloudinary encendido (16 dic, 01:16 UTC):** Santiago puso `CLOUDINARY_URL` en los secretos de las Edge Functions
  (plan Free). La función lee la llave en cada solicitud (`c249b19`) y limita por tipo lo que acepta el plan gratuito:
  fotos y otros 10 MB, audio 100 MB (`6f49d07`); desplegada como versión 21 (comparada con el repo). Prueba real en el
  servidor con un PNG de 1×1: subida privada 200 (`authenticated`), búsqueda 200, enlace firmado 200, **sin firma 401**,
  como público 404, borrado «ok» y ya no existe (404). Para diagnosticar la llave se usaron versiones temporales que sólo
  daban la forma (nunca el valor); todas se reemplazaron. Después se encendió
  `workspace_private.artist_storage_policy.uploads_enabled = true` (100 MB por archivo, sin límite por cuenta).
  Apagar: `update workspace_private.artist_storage_policy set uploads_enabled = false;`
- **Pendiente:** prueba real en la app con una cuenta (portada y nota de voz, abrirlas en otro aparato); escritorio 2.0.1
  con estos cambios (proceso completo).

## Grana 2.0 · Carmín en escritorio y barra común (15 de diciembre)

Autorizado por Santiago («pon la barra superior nueva… en todos lados. Y ya manda la actualización a escritorio»).

**Web.** `be335ec`: el idioma viene del GBA ID (sin selector en la bienvenida; se cambia en Configuración), despliegue
`dpl_AnSXjCvegwnBdyNLAzp8HxWqsDjh` READY. `6172eb7`: una sola barra para todos los espacios (sin logo; selector con
Mi espacio, espacio de artista y estudios; «Agregar un espacio» para estudiante o artista; avatar con Configuración y
Cerrar sesión), despliegue `dpl_9L3bvpeztEfRJUETYuaovte7HKRo` READY; el paquete publicado contiene «Agregar un espacio».
Antes: `test:workspace` y `test:desktop` pasando, ambas compilaciones limpias desde el commit, demo en compu y celular.

**Escritorio 2.0.0 Carmín** (nativa 2.0.0; el nombre del producto en el instalador sigue siendo Workspace):
1. Compilación nativa [49627020433](https://github.com/santiagohzszmex/gba-workspace/actions/runs/49627020433) del commit
   `b9a5272`, exitosa en los tres corredores. (La primera, 49626622674, falló en las pruebas porque varias creaban su
   carpeta temporal dentro de `release-candidates/` sin crearla; corregido en `b9a5272`.)
2. `--prepare`: 3 candidatos verificados y 3 actualizaciones firmadas; las 3 firmas verificadas contra la llave pública
   de la app (llave AF92CB262DB1F81D). El script ahora acepta Grana 2.x Carmín y titula la release «Grana 2.0.0 Carmín ·
   Beta»; la nota del actualizador empieza con «Grana 2.0.0 ·».
3. `--stage`: release [`workspace-v2.0.0-beta.1`](https://github.com/santiagohzszmex/GBA-VISTA-seeitdifferently/releases/tag/workspace-v2.0.0-beta.1)
   y canal aislado de Windows.
4. Prueba en Windows ([49629853953](https://github.com/santiagohzszmex/gba-workspace/actions/runs/49629853953)):
   «PASS: 1.6.6.3 → 2.0.0 por el actualizador firmado de Windows; reinició y conservó los datos locales.»
5. `--promote`: `latest-darwin.json` y `latest-windows.json` en 2.0.0 (comprobado por la API de GitHub y por la URL
   pública); `latest.json` sigue en el puente 1.6.6.3 y la página de descargas en 1.5.0. Para volver atrás: subir
   `release-candidates/labradorita-49627020433/previous/latest-*.json` a `workspace-updates`.

## Grana 2.0 · Carmín publicada en web (15 de diciembre)

Beta cerrada para GIMG y para Julio y sus amigos: marca Grana, acceso por invitación (cargo vigente o invitación a
mano), Mi espacio, Inicio en producciones y bienvenida con tres perfiles. Tres migraciones por aplicar en orden y la web
después. Detalle y orden en `docs/workspace/2.0.0-carmin.md`. Escritorio opcional, con el proceso completo.

**Migraciones aplicadas en producción el 15 de diciembre** (autorizadas por Santiago), en orden:
`workspace_account_profiles`, `workspace_personal_space` y `gba_app_access`. Comprobado con consultas de solo lectura:
las 7 tablas existen (las 5 públicas con RLS; las 2 de `workspace_private` sin permisos para `authenticated`), 11 reglas
(4 restrictivas de acceso a Grana), 4 guardianes, interruptores `grana` y `ultramar` cerrados, 0 invitados, y el código
de las 8 funciones idéntico al de los archivos (md5). La web publicada sigue en 1.8.1.1 y no usa nada de esto.
**Web publicada el 15 de diciembre** (autorizada por Santiago: «ya publica Grana»): `main` = `8833915`, con la
nopalera en la bienvenida, la entrada y la beta cerrada. Antes de publicar: `test:workspace` y `test:desktop` pasando,
compilación limpia desde `git archive` con título y manifiesto «Grana», y en producción (sólo lectura) `grana` y
`ultramar` cerrados, 0 invitados, 20 cuentas con cargo y las 5 funciones de acceso. Despliegue de Vercel
`dpl_CbEjF6aCmUiLyoEtB1V8rWpyeNS1`. Para volver atrás: promover `dpl_J8YKV9x5UYbPSCzB7sJsQfFq3rHN` (1.8.1.1).
Escritorio sigue en 1.8.1.1. La página de productos de gba.software (GBA-Site, rama `grana-nombre-publico`) sale
junto con esta web, a cargo de su propia sesión. Falta dar acceso a Julio y a sus amigos.

## 1.8.1.1 publicada (21 de noviembre)

Corrección de Codex autorizada por Santiago: al asignar «Dirección de producción» se abre el paso para definir sus
permisos delegados, motivo y vigencia (ver `docs/workspace/1.8.1.1-release.md`). Sin migraciones. Commit `b5b1199`,
canales de Mac y Windows en 1.8.101. Anotado aquí el 2 de diciembre al preparar el traspaso a Codex (`AGENTS.md`).

## Escritorio 1.8.1 publicado (15 de noviembre)

Autorizado por Santiago («lánzala para descargar en Mac y Windows»). Commit `83d35b6`, compilación nativa
[43751401653](https://github.com/santiagohzszmex/gba-workspace/actions/runs/43751401653) exitosa en los tres corredores
(instalación y arranque verificados). Publicado con `scripts/workspace-publish-labradorita.mjs`:
1. `--prepare`: huellas de los tres candidatos comprobadas y actualizaciones firmadas con la llave local; las tres firmas
   verificadas contra la llave pública de la app.
2. `--stage`: release [`workspace-v1.8.1-beta.1`](https://github.com/santiagohzszmex/GBA-VISTA-seeitdifferently/releases/tag/workspace-v1.8.1-beta.1)
   y canal aislado `latest-windows-labradorita-beta.json`.
3. Prueba en Windows ([43752507904](https://github.com/santiagohzszmex/gba-workspace/actions/runs/43752507904)): instalación
   pública 1.6.6.3 → 1.8.100 por el actualizador firmado; reinició y conservó los datos.
4. `--promote`: bytes públicos comprobados; `latest-darwin.json` y `latest-windows.json` = 1.8.100; canal de prueba
   borrado; canales anteriores (1.8.0) guardados localmente para volver atrás.
`latest.json` sigue en el puente 1.6.6.3 y la página pública de descargas sigue en 1.5.0 (sin cambios, como siempre).

## 1.8.1 publicada (15 de noviembre)

Autorizado por Santiago. Migraciones aplicadas y verificadas en producción, después la web desde `main` (`3a24aeb`):
- **Producciones de diseño** (tercer tipo) con seis áreas y 15 permisos de aprobación nuevos (matriz: 248 → 263 filas).
- **Equivalencias en Accesos**: cada función cae en el área equivalente de ediciones, videos y diseños, o en la elegida a
  mano. Corrige la asignación a videos de 1.8.0 (Redacción/Investigación/Diseño fallaban; Animación 3D y Edición de video
  caían en «Arte y personajes»).
- **«Dirección de producción»** reemplaza a «Dirección de microedición» / «Dirección de producto delegada».
- **Códigos de Sepia** en `workspace_activate_license` (32 caracteres) con las reglas de Ultramar, mediante
  `sepia_private.workspace_redeem` (dueño `sepia_access_owner`, sin acceso directo para `authenticated`). Funciona ya en la
  app de escritorio instalada; el texto nuevo de la caja llega con la próxima versión de escritorio.
- Verificado: funciones anteriores privadas, cadena de comandos intacta, las 5 producciones existentes sin cambios, web
  sirviendo el paquete nuevo. Detalle en `docs/workspace/1.8.1-plan.md`.

## Corrección del 11 de noviembre: archivos en la web nueva

La pasarela de archivos rechazaba las solicitudes de `workspace.gba.software` (403 por origen), así que en la web nueva no
se podían subir ni descargar referencias, imágenes ni archivos de Ultramar. Autorizado por Santiago: se agregó ese dominio a
`ALLOWED_ORIGINS` y se desplegó la versión `20d761b4` (commit `c2fd431`, mismo código que `b49b83d0`). Verificado:
`workspace.gba.software` y `gba.software` responden 204 en imágenes, referencias y Ultramar; otros orígenes y dominios
parecidos siguen en 403; sin sesión sigue en 401; los secretos de la pasarela se conservan.

## Por qué la versión de la pasarela no coincide con la de la app

La app (web y escritorio) y la pasarela de archivos se publican por separado. Una versión de la app que no toca la pasarela
(1.7.1.x, 1.7.2, 1.7.2.1) no la vuelve a publicar. En `wrangler deployments list` la última publicación aparecía como «1.7.0»
aunque la app ya iba en 1.7.2.1; eso era correcto, no un atraso.

## Publicación 1.7.5 (10 de noviembre de 2026)

Autorizado por Santiago el 10 de noviembre: migración, rutas de la pasarela, encender el puente y publicar 1.7.5 en el
actualizador de macOS.

1. Migración `20261104010000_workspace_ultramar_bridge.sql` aplicada (aditiva; no borra ni cambia permisos: la huella de la
   matriz de permisos sigue siendo `daf1a89a16b23992e880e63e12d37b23`, 230 filas).
2. Pasarela publicada con `/ultramar/*` (`b49b83d0`). Sin sesión responde 401 `UM030`; los originales siguen igual (401).
3. Puente encendido.
4. Web `271850d` en producción.
5. macOS: compilación nativa [run 42917468996](https://github.com/santiagohzszmex/gba-workspace/actions/runs/42917468996)
   aprobada (Mac Apple Silicon, Mac Intel y Windows); paquetes firmados y verificados con la app instalada (1.7.2.1) y
   publicados como `workspace-v1.7.5-beta.1`. Comprobado después: `latest-darwin.json` = 1.7.5; `latest-windows.json` y
   `latest.json` siguen en 1.6.6.3; la página pública sigue en 1.5.0. El instalador de Windows 1.7.5 quedó como
   candidato en borrador (no publicado).

**No incluido en 1.7.5**: la vista previa con Cuaderna dentro de Workspace que mencionaba el plan
([1.7.5-ultramar-plan.md](workspace/1.7.5-ultramar-plan.md)); sigue pendiente.

## Corrección 1.7.5 (10 de noviembre de 2026)

Primer envío real desde Ultramar: «La edición está cerrada» (UM008) en una edición activa. Causa: la API ejecuta catálogo,
instantánea y original en una transacción de sólo lectura y `require_open_project` usa `SELECT … FOR SHARE`; el puente
convertía ese error en UM008. Corrección `20261110230000_workspace_ultramar_read_only_open_check.sql` (sólo reemplaza
`workspace_private.ultramar_task`): lecturas sin candado; reserva y confirmación con candado, y sólo una edición realmente
cerrada da UM008. Prueba nueva en transacción de sólo lectura (64 comprobaciones del puente). Aplicada con autorización de
Santiago; función de producción idéntica al archivo.

## Ensayo con Ultramar en Mac (10 de noviembre de 2026): aprobado

Edición «Prueba 1.7.5 · Ultramar» (`828e4938…`), asignación «Maquetación de prueba · Ultramar» (Diseño y maquetación).
Preparada para Ultramar → enviada desde Ultramar con la sesión de Santiago → versión 1 en Revisión con `.ultramar`, PDF y PNG
verificados por la pasarela; una sola reserva. La edición de prueba puede cerrarse o eliminarse cuando ya no se necesite.

## Inicio de sesión en workspace.gba.software (10 de noviembre de 2026)

La web en su dominio propio mostraba «Failed to fetch» al entrar: GBA ID (`gba.software/api/gba-id`, repositorio `VISTA`,
proyecto de Vercel `gba-vista-seeitdifferently`) no tenía `https://workspace.gba.software` entre sus orígenes y respondía 403.
Corregido en `VISTA` `47c6e04` (pruebas: el dominio entra y los parecidos siguen rechazados) y publicado con autorización de
Santiago. Comprobado: `workspace.gba.software` recibe permiso; `gba.software` y `vista.gba.software` siguen igual. Ese proyecto
no se publica solo al subir a `main`: hay que desplegarlo.

## Avisos del navegador en workspace.gba.software (10 de noviembre de 2026)

La web pedía la configuración de avisos (`/api/workspace-push`) en su propio dominio, donde no existe (404). `vercel.json`
reenvía sólo esa consulta GET a `gba.software/api/workspace-push`; los POST siguen dando 404 en este dominio. Prueba en
`notification-client`; verificado en vista previa y en producción (`e5dbabf`). El servicio y sus claves siguen en `VISTA`.

## Adelanto de Labradorita (1.8.0) en la base de datos (11 de noviembre de 2026)

Santiago autorizó aplicar en producción la migración `20261111180000_workspace_production_kinds.sql` sin publicar todavía la
web: 1.8.0 no sale aún y sus cambios se juntan en la rama `claude/labradorita-tipos-produccion`.

- Agrega el tipo de producción (`publication` por omisión, o `video`) y las especialidades de video. Las 5 producciones
  existentes quedaron como publicaciones y sus áreas no cambiaron.
- Agrega 18 permisos de aprobación para las áreas de video (Dirección, Dirección de producto y responsable de área, igual que
  en las áreas editoriales): la matriz pasa de 230 a 248 filas. No quita ni cambia ningún permiso existente.
- Envuelve `workspace_command` sólo para `project.create`; la cadena anterior (`command_before_deadlines`) sigue intacta y
  privada. Las 4 funciones nuevas en producción son idénticas al archivo.
- Sin efecto visible: la web y las apps publicadas no envían el tipo, así que siguen creando ediciones como siempre.
- Orden obligatorio: esta migración siempre antes de publicar la web de 1.8.0. Si la web saliera antes, crear un video haría
  una edición normal sin avisar.

## Pendiente

- Windows: Lapislázuli (1.7.x) y Ultramar en Windows.
- 1.8.0 Labradorita: pegado desde Word/Google Docs/Pages, Workspace instalable en el celular, conversación tipo chat en
  cada asignación y producciones de video y animación, juntas en una sola actualización. Plan:
  [1.8.0-plan.md](workspace/1.8.0-plan.md).
