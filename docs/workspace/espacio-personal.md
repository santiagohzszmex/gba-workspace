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
  calificaciones; «personal» no lleva horario. La sección se llama «Áreas» para todos (ver «Para toda la semana», abajo); las tarjetas se agrupan por tipo. Con un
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

## Tarjetas chicas y medianas con color (23 de diciembre de 2026)

Al hacer chica una tarjeta se quedaba en un número sobre blanco. Ahora todas las chicas usan `Tile` (`HomeKit.jsx`): color propio
y la gráfica de la grande en miniatura, en los tres espacios. Estudio y Mi espacio usan los pigmentos de Grana (`SUBJECT_COLORS` y
`GOLD`); en Mi espacio la clase toma el color de su materia; en artista cada tarjeta toma un color de la paleta (`tileTones`), con el
texto siempre legible. Si es ancha o bajita, la gráfica pasa a la derecha. Las medianas usan el mismo
color: el dato a la izquierda y el detalle a la derecha (`Tile` con `list`), o el contenido sobre el color (`Tint`). Las grandes
siguen blancas, con la gráfica completa. La pestaña para
cambiar el tamaño (`GRIP` en `DeskBoard.jsx`) es un arco grueso por fuera, paralelo a la esquina de la tarjeta.

## Documentos con el editor a la vista (23 de diciembre de 2026)

Santiago pidió que el editor no quede escondido detrás de una lista. «Documentos» (`PersonalDocuments.jsx`) abre con el último
documento listo para escribir; la lista va a un lado (en el celular, una tira arriba). Una hoja nueva se guarda hasta que se
escribe algo. Durante una clase, y hasta 20 minutos después, aparece «Apuntes de {materia}», con título, fecha y materia
puestos. Bajo el título van la materia y la tarea ligada. Sin migración. También se corrigió que abrir un documento contaba
como editarlo (subía su revisión y su fecha), también en la Biblioteca del artista.

## Colores de tu espacio (23 de diciembre de 2026)

El engrane de Mi espacio trae «Colores»: las paletas listas de las obras, «Original» para volver y «O arma la tuya». Se ven al
tocarlos y se quedan con «Guardar»; al salir sin guardar, pregunta (`ColorsModal.jsx`). Van en la cuenta (`palette` en `workspace_personal_preferences`, migración `20261223200000`). `personalLook.mjs` convierte la paleta en variables para todo el espacio y en un color por tarjeta; `personalLook.css` las
aplica en Inicio, Tareas, Áreas, Documentos y Calendario. Al agregar algo a Mi espacio, usa `--edu-panel`, `--edu-tint` y las demás
variables, no blancos ni grises fijos. **Las materias nunca cambian de color** y la hoja donde se escribe se queda blanca.
El selector (`ColorPicker.jsx`) es el mismo del espacio de artista.

Las producciones de estudio usan la misma ventana (`studioLook` en `personalLook.mjs`, migración `20261223210000`). El
Inicio se pinta completo; las pestañas de trabajo sólo toman el color en botones y fondo (`[data-production]` en `studioDay.css`),
porque ahí se revisa arte.

## Calendario con color (23 de diciembre de 2026)

«Calendario» de Mi espacio tiene su propia pantalla (`PersonalCalendar.jsx`): cada fecha con el color de su materia, exámenes
resaltados, rayitas con las clases de cada día y una hoja grande del día elegido, donde se marca, se abre y se agrega una
tarea. Las producciones y el espacio de artista siguen con `EditionCalendar.jsx`. Sin migración.

## Identidad de la obra en Configuración (23 de diciembre de 2026)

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
  por tarea. Borrar la tarea no borra el archivo. **Al activar Cloft cambia: va a Cloudflare R2 y se borra con su tarea (ver `cloft.md`).**
- **Un acomodo del inicio anterior** (con «Para hoy» o «Anotar») se cambia por el nuevo.
- **Sin la migración `20261222180000`** el orden y el tamaño se guardan en la cuenta y el lugar exacto en ese dispositivo; con
  ella, todo va a la cuenta.
- **No hay aviso al teléfono** al terminar la clase: la pregunta aparece al abrir la app.

## Para toda la semana (25 de diciembre de 2026; base y web publicadas el 26 de diciembre)

Santiago pidió que Mi espacio sirva para toda la vida de la persona (gimnasio, correr, trabajo, casa), no sólo la escuela. Para eso
las materias se habían convertido en áreas.

- **«Áreas» para todos**, también con perfil de estudiante. «Materia» es sólo uno de los tipos. Los textos escolares («entregas»,
  «clases», «te dejaron tarea») salen únicamente con materias; lo demás dice «te toca», «pendientes» y «con horario».
- **Actividades** (`personalHabits.mjs`, `PersonalHabits.jsx`): un deporte o actividad va en días y hora fijos o tantas veces por
  semana; algo personal (leer, meditar) puede llevar la cuenta o no. Cada día se marca con un toque, en Inicio o en Áreas. La
  semana empieza en lunes. No hay rachas ni avisos por faltar. Ni las materias ni el trabajo se cuentan.
- **Inicio**: tarjeta «Actividades» (sólo si hay alguna que contar). Cuando pasa la hora de una actividad pregunta «Hoy tocaba
  Gimnasio. ¿Lo hiciste?». En un inicio ya acomodado entra en el primer hueco o al final, sin mover lo demás; si se quita, no regresa.
- **Al empezar**: «¿Qué hay en tu semana?» (escuela, deportes, trabajo y personal) y después «¿Cuándo?». Sale a todos menos al
  perfil de artista. Sin perfil escolar no aparece el grupo «Escuela».
- **Base**: `20261225160000_workspace_personal_habits.sql`: columna `weekly` en `workspace_personal_subjects` y tabla
  `workspace_personal_checkins` (una marca por actividad y día, sólo de su dueño, de 62 días atrás a mañana). No depende de las otras
  migraciones pendientes. **Va antes que la web**; mientras no esté, la app abre igual y no ofrece contar actividades.
- **Al publicar**: el aviso de privacidad debe decir que se guarda qué días hiciste cada actividad (avisar antes al chat de GBA).
- **Por decidir**: la bienvenida sólo ofrece Estudiante, Artista independiente y Estudio; quien sólo quiere organizar su vida no tiene
  opción propia.
- Pruebas: `tests/workspace-personal-habits.test.mjs` (en la cadena de `tests/workspace.test.mjs`), `home-days`, `desk-layout` y
  `personal-space-interface`.

## Anotar en todas partes y la bienvenida que pregunta (25 de diciembre de 2026, sólo demo local)

- **Dónde estás** (`daySetup.mjs`, `whereNow`): una clase, el gimnasio o el trabajo según el horario de cada área, desde 5 minutos antes
  hasta 20 después. Si sólo se sabe a qué hora vas a la escuela, estás «en la escuela». No usa la ubicación del aparato, sólo horarios.
- **Botón «Anotar»** (`NoteButton`) en las cinco secciones: abajo a la derecha en computadora, abajo en el celular. Dice dónde quedará
  («Anotar en Matemáticas»). No sale mientras contestas las preguntas ni, en el celular, mientras escribes un documento o editas un área.
- **Una sola hoja** (`NoteSheet.jsx`) para anotar y para cambiar; sustituye al registro rápido de Tareas y a la hoja grande. Una línea y tres
  botones (área, fecha, importante). Lo escrito manda sobre lo supuesto y lo que tocas manda sobre lo escrito. Cerrar sin guardar conserva
  el texto. «Cada semana» abre «Nueva área» con el nombre puesto.
- **Preguntas de tu semana** (`DaySetup.jsx`): escuela, entrada y salida, materias, horario, docentes y salones, trabajo, actividades y
  cuándo. Una por pantalla, con borrador en el aparato y «Lo hago después». El horario se llena tocando; lo que sobra al dividir la jornada
  se propone como receso.
- **Horario de la escuela**: columna `school` en `workspace_personal_preferences`, en la migración `20261225160000` (aplicada el 26 de diciembre). Sin la
  migración, lo demás se guarda igual y no se recuerda la hora de entrada y salida.
- **Bienvenida**: «Estudiante» se llama «Mi día a día». Por dentro sigue siendo `student`, así no cambia la base ni las apps instaladas.
- **Antes de publicar**: el aviso de privacidad debe decir que se guardan el horario de la escuela y los nombres de docentes si los escribes.
- Demo: `?workspace-preview=1&perfiles=student&sin-equipo=1&vacio=1` abre una cuenta sin nada para contestar las preguntas; `&bienvenida=1` muestra la bienvenida.

## Horario con inicio y fin, recesos e inicio en el teléfono (25 de diciembre de 2026, sólo demo local)

Pedido de Santiago: que cada cuadro del horario diga arriba a qué hora empieza y abajo a qué hora termina, que los recesos sean
fáciles de registrar, que el inicio se personalice también en el teléfono y que los cuadros no se muevan con textos largos.

- **Pregunta nueva, «¿Cuánto duran las clases y los recesos?»** (`Rhythm` en `DaySetup.jsx`), antes de llenar el horario: cuánto dura
  una clase y si el receso es **uno al día** (secundaria), **entre clases** (universidad) o **no hay**. Sin decirlo se deduce de lo que
  sobra entre la entrada y la salida.
- **Clases de distinto largo** («Varía»; `ClassDays.jsx`), porque en la universidad de Santiago hay de 45, de 50 y de 1 h 30: se arma cada día en
  orden. Tocas la materia, dices cuánto dura y la siguiente empieza donde acaba, más el receso («10 por hora», nada o fijo). Se recuerda cuánto dura cada
  materia (`addClass`) y un día vacío se copia de otro («Igual que el lunes»). Con «Empieza» y «Termina» se corrige una hora: más tarde deja un rato
  libre, más temprano busca su hueco y si choca avisa (`moveClass`). Lo que ya estaba en los cuadros pasa tal cual y al volver sigue ahí.
- **Entre clases** son unos 10 minutos por hora (`usualGap`). Dos cuadros seguidos de la misma materia se juntan (`dayBlocks`): dos de
  1 hora con 10 minutos son 2 horas corridas y 20 de receso. El receso del día sí separa dos clases; se mueve con «Antes» y «Después».
- El horario de «Áreas» (`WeekSchedule`) usa la misma forma: arriba empieza, abajo termina. En el teléfono, las horas van a la izquierda.
- **El inicio en el teléfono** (`PhoneBoard.jsx`, `phoneHome.mjs`), en los tres espacios: «Personalizar inicio» arriba de los widgets, como en computadora, y en
  Ajustes. Cada widget es chico (dos por fila) o grande, se arrastra desde los puntos, se quita y se vuelve a agregar; hay «Deshacer» y
  «Volver al inicio original». Es aparte de la computadora. Mi espacio lo guarda en la misma lista `home` de la cuenta (`tel…` lo que se ve,
  `sintel…` lo que quitaste), que la base ya acepta: **no necesita migración**. Al guardar uno se vuelve a leer el otro, para no borrarlo.
  Una obra lo guarda en `phoneLayout`; una producción, en el dispositivo.
- **Medidas fijas:** los cuadros del horario, los widgets chicos y las tareas de «Lo que viene» no crecen con el texto: se cortan con puntos
  suspensivos. En el saludo, un nombre largo se corta en una palabra completa (`brief`). En el teléfono, el filtro de Tareas es una fila que se desliza.
- **Fuera de alcance:** widgets en la pantalla de inicio del teléfono, fuera de Grana. La app instalada desde la web no puede; haría falta una app nativa.
- Falta: probarlo en un teléfono real (arrastrar con el dedo) y con una cuenta real.

## Bienvenida cerrada y arreglos del editor (publicado en web el 26 de diciembre de 2026)

**Bienvenida.** Santiago pidió que no repitiera lo del día anterior y dejarla cerrada. Quedó así:
- Mi día a día: saludo, perfil, «Anota en una línea», «Tus apuntes y tus notas», GBA ID (nombre, PIN y tarjeta) y las preguntas de la semana.
- Se quitó la escena del horario (las preguntas ya lo arman), la pantalla intermedia «Crear GBA ID / Ya tengo un GBA ID» y la lista de públicos del saludo.
- El GBA ID se crea en tres pasos cortos para todos los perfiles, no sólo para artistas.
- Quien ya tiene cuenta no repite nada: entra y sigue con el perfil que eligió. Con sesión abierta y sin perfil, empieza en «¿Qué te trae a Grana?».

**Editor y PDF** (de lo que contó la consejera; los tres primeros ya estaban en la versión publicada):
- El PDF salía con el texto que tenía el documento al abrirlo: lo escrito después no aparecía hasta volver a abrirlo. Ahora sale de lo que hay en el editor.
- Los títulos salían sin negrita en el PDF, y uno sin nombre imprimía «Sin título».
- Con «Más formato» abierto, tocar otro renglón y elegir «Título» cambiaba el renglón anterior.
- El nombre del documento baja de renglón si es largo. En el teléfono, los títulos del texto son un poco más chicos que ese nombre.
- «Título» manda sobre un tamaño puesto antes, y elegir «Texto» o un título saca el renglón de la cita.
- La tipografía está a la vista en la barra. Siguen siendo cuatro (Inter, Georgia, Arial y Times New Roman): la base sólo acepta ésas en los textos de estudio.
- Si el teléfono no abre la impresión (dentro de WhatsApp o Instagram), se explica que hay que abrir Grana en Safari o Chrome.

Prueba nueva: `tests/personal-document.test.mjs`. Falta: un iPhone y un Android reales, también con la app instalada.

## Días festivos, vacaciones y cuadros con dibujo en todos los tamaños (26 de diciembre de 2026, publicado en web ese día)

- **Cuadros:** cada widget de los tres espacios enseña un dibujo en cualquier tamaño, también vacío: tu semana en miniatura, barras por materia, casillas de la semana, una hoja en blanco. En el
  teléfono los grandes ya no se quedan sólo con texto y los chicos muestran los nombres completos. Revisado con fotos en 9 tamaños (Mi espacio) y 7 (artista y estudio), con y sin datos.
- **Preguntas según la actividad** (`activityWords.mjs`): «Hoy tocaba futbol. ¿Jugaste?», gimnasio «¿Entrenaste?», leer «¿Leíste?». Si no reconoce el nombre: «¿Fuiste?». Al escribir un deporte en «Nueva área»
  se marca «Actividad» sola, hasta que elijas otra cosa. Inglés o lectura no se marcan solos: pueden ser materias.
- **Festivos de México** (`freeDays.mjs`, se calculan, no se guardan): los de ley y los que mucha gente celebra. Salen en Calendario y en «Lo que viene». **No se supone que descansas:** tu horario
  sigue ahí y ese día se pregunta «Hoy es Navidad. ¿Tienes clases?». La respuesta vale para ese día y se queda en el aparato.
- **Vacaciones** (`Vacations.jsx`): se preguntan en la bienvenida a quien estudia o trabaja, en el inicio (con «Todavía no sé» vuelve a preguntar en 90 días) y se cambian en Calendario. De la escuela, del trabajo o de todo:
  sólo descansa eso. «Próxima clase» se salta esos días.
- **Migración `20261227010000_workspace_personal_breaks` SIN aplicar.** Agrega la columna `breaks` a las preferencias (null, o hasta 24 periodos de máximo 180 días), con las reglas de acceso que ya tenían. Sin ella la web abre
  igual y no ofrece vacaciones; lo demás funciona. Como se guarda un dato nuevo, hay que avisar al chat de GBA para el aviso de privacidad.
- Pruebas: `free-days.test.mjs` (39), migración en PGlite (20). Sin verificar: cuenta real y teléfono real.

## Anotar reconoce la materia y horario de un vistazo (26 de diciembre de 2026, publicado en web ese día)

Pedido de Santiago: «investigar qué es la parábola» debe quedar en Matemáticas aunque la materia se llame «Pensamiento
Matemático», y el horario crecía demasiado en Áreas y en la bienvenida. Sin migración: no se guarda ni se manda nada nuevo.

- **`subjectTopics.mjs`** (sin IA, en el aparato): 20 temas con los nombres de sus materias (también los de la prepa nueva) y de
  qué se habla en ellas. `topicsOf(nombre)`, `guessArea(texto, áreas)`, `areaByTopic('mate')` para «#mate».
- **Quién manda en «Anotar»:** lo que tocas, luego «#», luego un tema claro, luego la clase en la que estás. Una palabra suelta de
  escuela («apuntes») no quita la clase de ahora; fuera de clase pregunta «¿De qué materia?». El botón dice por qué: «por «parábola»».
- **Nunca propone una materia que no tienes** (corrección del 26 de diciembre; en escritorio desde 2.3.0, SIN publicar en web): a Santiago le puso «Historia» teniendo
  «Conciencia Histórica». Si ninguna de tus áreas es de ese tema, pregunta «¿De qué materia?». Sólo «#historia», escrito por ti, crea el nombre.
- El tema se busca en todas las áreas, no sólo en las guardadas como «Materia» (fuera de ellas sólo cuentan las palabras claras), y
  entiende nombres abreviados («Conciencia Hist.», «Quim») o con un error de dedo. «Comprar», «pagar» o «cita» piden una pista más fuerte.
- Entre dos materias del mismo tema: la de esa rama (álgebra, geometría), la que estás tomando o la que toca antes.
- Aprende de tus tareas guardadas: una palabra usada dos veces en una sola materia ya cuenta para ella. También el tema: si pusiste algo de
  historia en «Bloque 3», lo siguiente de historia va ahí, mientras ninguna otra área lo diga en su nombre.
- El editor de la materia dice «Aquí van también tus tareas de Matemáticas» cuando el nombre no lo dice.
- **`weekPlan.mjs`** acomoda «Tu semana»: cada bloque según lo que dura, lo seguido se junta, las horas vacías se encogen y dos
  cosas a la misma hora van lado a lado. En el teléfono es la misma semana completa. Los cuadros de la bienvenida bajan de 66 a 46 px
  (62 a 48 en el teléfono) y sus materias van en dos columnas.
- Pruebas: `tests/subject-topics.test.mjs` y casos nuevos en `personal-space-interface.test.mjs`.
