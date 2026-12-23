# Espacio personal («Mi espacio»)

Rama `claude/espacio-personal`, sobre la línea de Codex (`d551074`, `codex/zafiro-calendario`). **Sin publicar y sin
aplicar la migración.** Hace falta la autorización de Santiago para cada paso a producción.

## Qué es

Cualquier persona con GBA ID tiene, con o sin equipo, un espacio propio en Workspace con estas partes:

- **Tareas**: se agregan con una línea y Enter, escrita como se habla: «Ejercicios pág. 52 #mate viernes !».
  Al final de la línea entiende «hoy», «mañana», «pasado mañana», «el viernes», «el 15», «15 de enero», «15/12»,
  «en 3 días», «en dos semanas», «la próxima semana» y «próxima clase» (con el horario de la materia). «#materia» en
  cualquier lugar (basta el principio del nombre, sin acentos); «!» es importante y «!!» urgente. Debajo de la línea hay
  botones para elegir materia, fecha o «Importante» sin escribir, y una vista previa dice cómo quedará. Al agregar, el
  cursor se queda listo para la siguiente. «Del viernes» o «de lunes» se quedan en el título.
  Se agrupan solas en Vencidas, Hoy, Mañana, Próximos 7 días, Más adelante, Sin fecha y Listas, y dentro de cada grupo
  van primero las urgentes. Cada tarea tiene fecha, materia o proyecto, prioridad, **calificación** (de 0 a 10 o de 0 a 100, según su materia),
  notas y, si se quiere, un documento.
  Se marcan como listas con el círculo.
- **Documentos**: usan el mismo editor de Workspace (`PersonalDocument` → `RichDocument`, con títulos, listas, tablas,
  Markdown y exportación a PDF). Se guardan solos (900 ms después de dejar de escribir) y se ve si ya quedaron
  guardados. Desde una tarea, «Escribir un documento» crea uno ya enlazado.
- **Materias** (aparece para estudiantes y docentes, o para quien ya registró alguna): cada una con color, docente, salón,
  escala de calificación y horario semanal. Se ven «Tu semana» y una tarjeta por materia con sus pendientes, las
  vencidas y el **promedio** de lo calificado. Al cambiar el nombre, sus tareas y documentos lo siguen. Al eliminarla, sus
  tareas se quedan.
  **Al empezar** (perfil de estudiante o docente, sin materias): en Inicio aparece «¿Qué materias llevas?» (paso 1, con
  sugerencias frecuentes) y «¿Cuándo son tus clases?» (paso 2). Se puede saltar con «Lo hago después», y eso se recuerda
  en ese navegador. No se tocó el formulario de registro de la cuenta: lo protege la prueba de identidad.
  En Inicio, «Hoy tienes clase» muestra las clases del día, con la que está pasando o la que sigue.
- **Calendario**: es el mismo calendario de las producciones (`EditionCalendar`), en modo `personal`. Muestra sólo las
  tareas propias, sin filtros de equipo ni responsables.

Para encontrar las cosas más rápido que en Notion:

- «Inicio» muestra lo de hoy, con lo vencido incluido, y deja marcarlo como listo con un clic. Abajo están lo que viene y
  los documentos recientes.
- Una sola búsqueda (⌘K / Ctrl K) recorre tareas y documentos, sin importar acentos ni mayúsculas.
- Las materias o proyectos aparecen como filtros en Tareas y en Documentos.

## Dónde está

| Pieza | Archivo |
|---|---|
| Base de datos (RLS: sólo el dueño ve, cambia o borra lo suyo) | `supabase/migrations/20261208230000_workspace_personal_space.sql` |
| Prueba en PGlite (49 comprobaciones, encadenada en `tests/workspace.test.mjs`) | `tests/workspace-personal-space.test.mjs` |
| Reglas (grupos, registro rápido, búsqueda, resumen, horario, promedios) | `src/workspace/personalModel.mjs` |
| Conexión real (Supabase) y de demostración (este navegador) | `src/workspace/personalSpaceApi.js` |
| Pantalla | `src/workspace/PersonalSpace.jsx`, `src/workspace/PersonalSubjects.jsx`, `src/workspace/personalSpace.css` |
| Prueba de interfaz (161 comprobaciones) | `tests/personal-space-interface.test.mjs` |

En la app, «Mi espacio» es el primer botón del menú general (`WorkspaceNavigation`). Quien no tiene equipo y ya eligió su
perfil entra directo ahí. «Producciones» sigue mostrando la bienvenida para unirse a un equipo, que ahora ofrece «Abrir
mi espacio».

Demostración local: `?workspace-preview=1&sin-equipo=1`. Los datos de ejemplo se guardan en `localStorage`, con la
llave `gba-workspace-personal-demo-2` (trae materias con horario y algunas calificaciones). En la demostración el perfil
es de estudiante.

## Seguridad y límites

- `owner_id` siempre es `auth.uid()`: lo pone la base y no se puede cambiar.
- Las revisiones evitan que un dispositivo pise lo que guardó otro. Si pasa, se avisa y se recarga lo último.
- Un enlace a un documento sólo vale si el documento es del mismo dueño. Al borrar el documento, la tarea queda sin
  enlace.
- Límites por persona: 5,000 tareas, 1,000 documentos de hasta 1 MB y 60 materias. `anon` no tiene acceso.
- Materias (`workspace_personal_subjects`): nombre único por persona (sin importar mayúsculas), color de una paleta fija,
  escala de 10 o de 100 y horario de hasta 21 bloques `{day 1–7, start "HH:MM", end "HH:MM"}`; el guardián rechaza
  horarios mal formados. Las tareas se ligan a la materia por su nombre (`subject`), igual que antes.
- Calificación (`grade`): número de 0 a 100 con dos decimales; la interfaz limita a la escala de la materia.
- No toca `workspace_context`, roles, unidades ni RLS de equipos. Es aditiva.
- Los documentos personales no admiten imágenes ni menciones (`scope.kind === 'personal'`).

## Orden para publicar (cada paso con autorización)

1. Aplicar `20261208230000_workspace_personal_space.sql` en Supabase. Verificar con consultas de sólo lectura que RLS
   está encendida, que las políticas existen y que `anon` no tiene permisos.
2. Además, decidir si se aplica antes `workspace_account_profiles` de Codex: sin esa migración, el perfil no se guarda
   en la cuenta.
3. Sólo después, publicar la web. Sin la migración, «Mi espacio» muestra «Tu espacio personal todavía no está
   disponible».

## Pendiente o por decidir

- **Registro rápido aún más simple (hecho el 11 de diciembre de 2026, sin publicar).** Lo que nos hace distintos no es el
  editor (contra Word no se compite) sino que anotar una tarea sea más rápido que olvidarla.
  1. **Clase de ahora:** con el horario, si estás en clase (desde 5 min antes) o acabas de salir (hasta 20 min después),
     la materia viene puesta como botón marcado «clase de ahora», nunca como ventana: un toque o «#geo» la cambia.
     «Para la próxima clase» usa el horario de esa materia (`currentClass`, `mexicoMinutes`, `fallbackSubject`).
  2. **Avisos pegados:** encuentra fechas inequívocas en cualquier parte del texto («15 de diciembre», «18 de diciembre
     de 2026», «20/01/2027», «2026-12-18», y «17/12» sólo después de «entrega», «vence», «para el»…), y quita del
     título la etiqueta y la hora («Fecha límite: …, 23:59»). Una fracción como «3/4» no es fecha.
  3. **Abrir para anotar:** la app instalada tiene el acceso directo «Nueva tarea» (`?nueva-tarea=1`) y en Android
     aparece en «Compartir» (`share_target` GET con `tarea-titulo`, `tarea-texto`, `tarea-enlace`; `readLaunch`). Abre
     Mi espacio aunque tengas equipo, con el cursor listo y el texto puesto; se usa una vez y se quita de la dirección.
     El nombre de la app que comparte («Teams») no se cuela en el título. En escritorio, la tecla «N» lleva a anotar.
  Falta probar el acceso directo y «Compartir» en un Android real con la app instalada (en iPhone no existen).
- **Bienvenida escolar (11 de diciembre de 2026, sin publicar).** Decisión de Santiago: la app entra por la escuela y por
  dentro queda general. El saludo dice «Tus clases y tus tareas, en orden» (con «También para estudios y equipos
  creativos»); estudiantes y docentes ven un recorrido de Mi espacio (Anota, Tu horario, Escribe/Prepara,
  Calificaciones/Calendario) en vez del de producciones, que se queda para independientes, estudios y empresas
  (`onboardingModel.mjs`, `TeamWelcome.jsx`). Inicio y bienvenida: 86 comprobaciones.
- **Áreas con tipo (11 de diciembre de 2026; migración sin aplicar, editada en su lugar).**
  `workspace_personal_subjects.kind` ∈ materia (por defecto) · trabajo · actividad · personal. Sólo las materias llevan
  calificaciones; «personal» no lleva horario. La sección se llama «Materias» para estudiantes y docentes mientras sólo
  tengan materias, y «Áreas» en cuanto hay otra cosa (`areasLabel`); las tarjetas se agrupan por tipo. Con un
  entrenamiento o un turno de trabajo, el registro rápido dice «ahora» en vez de «clase de ahora», y el día dice «Hoy».
  Base: 52 comprobaciones en PGlite.
- **Inicio con widgets (11 de diciembre de 2026; sin publicar).** Idea de Santiago: como el centro de control
  del iPhone. «Personalizar inicio» deja quitar, mover (flechas o arrastrando) y cambiar el tamaño (chico, mediano o grande)
  de cada widget, y agregar los que faltan: Para hoy, Anotar, Lo que viene, Hoy (clases), Pendientes, Promedios y
  Documentos (`HOME_WIDGETS`, `PersonalHome.jsx`). **Se guarda en la cuenta** (decisión de Santiago): tabla
  `workspace_personal_preferences` (una fila por cuenta, `home` jsonb o null = inicio original; RLS sólo del dueño; el
  guardián valida la forma: hasta 20 widgets sin repetir, cada uno con nombre y tamaño). La app la guarda con «upsert»
  y en fila, para que el último cambio sea el que queda. Base: 67 comprobaciones en PGlite. Interfaz: 161.
  Después: aviso la noche anterior (depende de comprobar los avisos con la app cerrada en iPhone y Android).
- **La bienvenida en forma de conversación espera a Mentis** (decisión de Santiago): saldrá junto con Mentis,
  idealmente en el mismo lanzamiento. Al hacerla, «Materias» pasaría a «Actividades» con tipo (materia, deporte,
  trabajo, proyecto…); si para entonces la migración sigue sin aplicar, agregar el tipo ahí.
- **Prueba con GIMG y luego con el grupo de Santiago:** todavía no; Santiago quiere la app más madura antes.

- Avisos antes de clase o de la fecha de una tarea (hoy no hay recordatorios).
- Pesos por tipo de trabajo (examen, tarea, proyecto) para el promedio; hoy todas pesan igual.

- La búsqueda todavía no busca dentro del texto de los documentos: sólo en títulos, materias y notas.
- Compartir una tarea o un documento personal con un equipo: es parte del modelo de acceso que Santiago todavía no
  decide («Tu parte se ve» es sólo una propuesta).
- Probarlo en el celular instalado y en escritorio con una cuenta real, después de aplicar la migración.

## Inicio como escritorio (22 de diciembre de 2026)

Idea de Santiago: mover los widgets a cualquier lado del inicio y hacerlos chicos o grandes, como en el escritorio de una computadora.

- **Una sola pieza para los tres espacios**: `DeskBoard.jsx` y `deskLayout.mjs`. Cuadrícula de 24 columnas y renglones de 36 px;
  se arrastra, se estira desde la orilla o la esquina, puede haber huecos y nada se encima (si cabe, se intercambian; si no, baja).
  Teclado: flechas mueven, Mayús + flechas cambian el tamaño, Supr quita. Trae Deshacer, Acomodar y Volver al inicio original.
- **Desde 880 px de ancho.** En el celular el inicio es fijo en los tres espacios, en el orden original y sin controles.
- **Dónde se guarda**: artista, en su espacio (`homeLayout`, sin migración; vale para todas sus obras). Estudio, en este dispositivo.
  Mi espacio, en la cuenta: necesita la migración `20261222180000_workspace_personal_desk.sql` (**aplicada el
  22 de diciembre de 2026**). Agrega `personal_home_guard()`, que acepta también `x`, `y`, `w`, `h`, y apunta a ella el disparador de preferencias.
  Lo guardado antes sigue sirviendo, y las versiones publicadas ignoran los lugares (si guardan desde ahí, se pierde el acomodo).
- **Corregido de paso**: en el espacio de artista, un cambio hecho menos de medio segundo antes de cambiar de espacio se perdía.

## Tarjetas chicas y medianas con color (23 de diciembre de 2026, sin publicar)

Al hacer chica una tarjeta se quedaba en un número sobre blanco. Ahora todas las chicas usan `Tile` (`HomeKit.jsx`): color propio
y la gráfica de la grande en miniatura, en los tres espacios. Estudio y Mi espacio usan los pigmentos de Grana (`SUBJECT_COLORS` y
`GOLD`); en Mi espacio la clase toma el color de su materia; en artista cada tarjeta toma un color de la paleta (`tileTones`), con el
texto siempre legible. Si es ancha o bajita, la gráfica pasa a la derecha. Las medianas usan el mismo
color: el dato a la izquierda y el detalle a la derecha (`Tile` con `list`), o el contenido sobre el color (`Tint`). Las grandes
siguen blancas, con la gráfica completa. La pestaña para
cambiar el tamaño (`GRIP` en `DeskBoard.jsx`) es un arco grueso por fuera, paralelo a la esquina de la tarjeta.

## Documentos con el editor a la vista (23 de diciembre de 2026, sin publicar)

Santiago pidió que el editor no quede escondido detrás de una lista. «Documentos» (`PersonalDocuments.jsx`) abre con el último
documento listo para escribir; la lista va a un lado (en el celular, una tira arriba). Una hoja nueva se guarda hasta que se
escribe algo. Durante una clase, y hasta 20 minutos después, aparece «Apuntes de {materia}», con título, fecha y materia
puestos. Bajo el título van la materia y la tarea ligada. Sin migración. También se corrigió que abrir un documento contaba
como editarlo (subía su revisión y su fecha), también en la Biblioteca del artista.

## Colores de tu espacio (23 de diciembre de 2026, sin publicar)

El engrane de Mi espacio trae «Colores»: las paletas listas de las obras, «Original» para volver y «O arma la tuya». Se ven al
tocarlos y se quedan con «Guardar»; al salir sin guardar, pregunta (`ColorsModal.jsx`). Van en la cuenta (`palette` en `workspace_personal_preferences`, migración `20261223200000` sin
aplicar). `personalLook.mjs` convierte la paleta en variables para todo el espacio y en un color por tarjeta; `personalLook.css` las
aplica en Inicio, Tareas, Áreas, Documentos y Calendario. Al agregar algo a Mi espacio, usa `--edu-panel`, `--edu-tint` y las demás
variables, no blancos ni grises fijos. **Las materias nunca cambian de color** y la hoja donde se escribe se queda blanca.
El selector (`ColorPicker.jsx`) es el mismo del espacio de artista.

Las producciones de estudio usan la misma ventana (`studioLook` en `personalLook.mjs`, migración `20261223210000` sin aplicar). El
Inicio se pinta completo; las pestañas de trabajo sólo toman el color en botones y fondo (`[data-production]` en `studioDay.css`),
porque ahí se revisa arte.

## Calendario con color (23 de diciembre de 2026, sin publicar)

«Calendario» de Mi espacio tiene su propia pantalla (`PersonalCalendar.jsx`): cada fecha con el color de su materia, exámenes
resaltados, rayitas con las clases de cada día y una hoja grande del día elegido, donde se marca, se abre y se agrega una
tarea. Las producciones y el espacio de artista siguen con `EditionCalendar.jsx`. Sin migración.

## Identidad de la obra en Configuración (23 de diciembre de 2026, sin publicar)

El engrane del espacio de artista abre «Configuración» con dos pestañas: la obra abierta (colores, portada y datos;
`ArtistIdentity.jsx`) y «Tu espacio». La portada del inicio es el atajo a la primera. La paleta se elige tocando colores, sin
códigos: hasta 6, se pueden mover y quitar, con una muestra del inicio al momento y «Usar los colores de la portada»
(`mainColors`, se calcula en el aparato). Arriba hay 11 paletas listas para elegir de un toque (`PALETTES`) y «La tuya», para
volver a la que armaste. La ventana (`Modal`) crece desde
lo que tocaste, regresa ahí al cerrar y cambia de alto poco a poco entre pestañas (`modalMotion.mjs`); con «reducir
movimiento» en el aparato, no se anima. La pregunta de salir sin guardar va dentro de la ventana, no con `window.confirm`: hay navegadores que la bloquean. «Color de la obra» desapareció: `workColor` toma el más vivo de la paleta; las obras
que sólo tenían ese color lo ven como el primero. Sin migración: `palette` y `accent` siguen igual en los datos.

## Inicio según el día (22 de diciembre de 2026)

Santiago aprobó la propuesta: los inicios anteriores eran «muy simples» y había que buscar la información. Ahora cada uno
abre con una frase que dice cómo vas y qué conviene hacer, con su botón. Debajo van las tarjetas, que se mueven y se estiran.

- **Piezas comunes**: `HomeKit.jsx` (frase, tarjetas y tablero), `homeKit.css`, `homeDates.mjs`, `i18n-home.mjs`. Las reglas,
  sin interfaz: `personalDay.mjs` (estudiantes), `artistDay.mjs` (artista) y `studioDay.mjs` (estudio); 75 comprobaciones en
  `tests/home-days.test.mjs`. En la demo, `&hora=14:05` hace de cuenta que es esa hora.
- **Mi espacio** (`PersonalDay.jsx`): «Tu día» dibuja las clases y el tiempo libre en una línea. Al terminar una clase
  pregunta «¿Te dejaron tarea?»; con un toque queda anotada para la próxima clase y después se puede decir qué era, con texto
  o con una foto del pizarrón (`NoteSheet.jsx`). En la noche (desde las 19:00) repasa las clases que faltaron. «Lo que viene»
  enseña siete días; «Cómo vas», el promedio y la materia que más te necesita; «Te quedaste aquí», lo último que escribiste.
- **La foto** se aligera en el aparato (JPEG de hasta 1600 px) y va a Cloudinary con `artist-media`, privada de la cuenta y una
  por tarea. Borrar la tarea no borra el archivo.
- **Un acomodo del inicio anterior** (con «Para hoy» o «Anotar») se cambia por el nuevo.
- **Sin la migración `20261222180000`** el orden y el tamaño se guardan en la cuenta y el lugar exacto en ese dispositivo; con
  ella, todo va a la cuenta.
- **No hay aviso al teléfono** al terminar la clase: la pregunta aparece al abrir la app.
