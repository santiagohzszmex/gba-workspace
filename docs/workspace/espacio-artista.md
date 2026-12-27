# Espacio de artista independiente (demo)

14 de diciembre de 2026 · rama `claude/espacio-personal` · sin commit, sin publicar, sin migración.

Demo local: `npm run workspace:dev` y abrir `?workspace-preview=1&independiente=1`. Todo se guarda en el navegador
(IndexedDB `gba-independent-preview`, clave `artist-space-1:<disciplina>`). Sustituye la demo anterior del espacio
creativo («Mi trayectoria» y «Mis obras»), que Santiago no aprobó.

## Decisiones de Santiago

- Las producciones y sus pestañas se conservan. Cada producción del artista tiene Inicio, Mi trabajo, Biblioteca,
  Colaboradores y Calendario.
- Inicio sirve para recordar qué estás creando y por qué. Arriba va la identidad de la obra (portada, tipo, concepto,
  paleta, color y fecha de lanzamiento); debajo, dónde te quedaste, lo importante, ideas recientes, y dirección y
  referencias.
- Capturar una idea es inmediato y se ordena después: el botón «Idea» (o la tecla I) está en todas las pantallas y acepta
  texto, foto, nota de voz, archivo o enlace. Dentro de una producción la idea se queda ahí; fuera, va a «Ideas», sin obra.
- Una sola barra para todos los espacios (estudios, artistas y Mi espacio): el diseño de la barra actual, **sin logo**. A
  la izquierda, el selector de Espacios con nombre, imagen y categoría; al centro, lo que tiene el espacio (Producciones,
  Ideas, Cerradas); a la derecha, avisos de todos los espacios, actualizar y el avatar de la cuenta, en lugar del engranaje.
  Cada espacio tiene sus propios ajustes («Ajustes del espacio», al final de la fila de secciones).
- El nombre visible sale de `BRAND.name` (`src/workspace/brand.mjs`); nada nuevo escribe el nombre de la app fijo.

## Piezas

| Archivo | Qué hace |
|---|---|
| `src/workspace/ArtistSpace.jsx` | Armazón de la demo: barra, producciones, secciones, guardado en orden |
| `src/workspace/SpacesBar.jsx` | Barra común (selector de Espacios, avisos, actualizar, avatar) |
| `src/workspace/ArtistProductionHome.jsx` | Inicio de la producción e identidad de la obra |
| `src/workspace/IdeaCapture.jsx` | Botón «Idea», grabación de voz y página «Ideas» |
| `src/workspace/ArtistSections.jsx` | Mi trabajo, Biblioteca, Colaboradores, Ajustes del espacio y Tu cuenta |
| `src/workspace/artistModel.mjs` | Modelo sin DOM (lo importante, dónde te quedaste, ideas, calendario, datos de ejemplo) |
| `tests/artist-space-model.test.mjs` | 30 comprobaciones del modelo, dentro de `test:workspace` |

Se reutiliza: el editor de documentos (`PersonalDocument`/`RichDocument`), las pestañas de producciones
(`EditionTabs`), el calendario (`EditionCalendar`, modo personal), el reproductor de audio y el almacenamiento local de
la demo anterior, la captura en una línea de Mi espacio (`artistTaskLine`) y Mi espacio y el estudio de ejemplo dentro
del selector de Espacios.

## Ajustes del 14 de diciembre (segunda vuelta)

- **Bienvenida (modelo para todos los perfiles y para la bienvenida principal):** una idea por pantalla, casi sin
  párrafos y con escenas que se mueven y se pueden probar (`src/workspace/WelcomeScenes.jsx`). Tocar un perfil o una
  disciplina ya es elegir. En el recorrido la línea se escribe sola, se vuelve tarea o idea y luego te deja escribir
  (entiende «#materia» y fechas con el mismo analizador de Mi espacio). Cada perfil tiene su color. Al final aparece la
  credencial del GBA ID con su sello. Se respeta «reducir movimiento».
- **Ajustes del espacio y Tu cuenta** abren en una ventana encima de la página; se cierran con la X, con Esc o tocando
  fuera, y te dejan donde estabas.
- **Biblioteca como escritorio:** la lista de documentos a un lado y el editor abierto al otro, listo para escribir.
  Crear un documento ya no abre una pantalla aparte.
- **Inicio del artista con el color de la obra:** «Dónde te quedaste» es la tarjeta principal, llena del color de la
  obra; al lado, cuántos días faltan para el lanzamiento y cuánto llevas.
- **Ideas sigue separada de Producciones:** es la bandeja de lo que todavía no tiene obra; las ideas de una obra se ven
  en su Inicio y en su Biblioteca.

## Pendiente

- Que Santiago la pruebe y decida qué afinar.
- Llevar la barra común a la app real (`WorkspaceNavigation` en `src/views/Workspace.jsx`) para estudios y Mi espacio.
  En la demo, el estudio de ejemplo oculta su barra propia y por eso no muestra Producciones y Cerradas arriba.
- Guardar en la cuenta (migración aditiva, probada en PGlite y aplicada sólo con su autorización).
- Colaboradores con GBA ID (invitar y compartir), notificaciones reales y quitar los archivos de la demo anterior
  (`IndependentStudioPreview.jsx`, `ArtistHome.jsx`, `ArtistPressKit.jsx`, `artistPressZip.mjs`,
  `IndependentFragmentEditor.jsx`, `independentStudioPreview.css`) cuando Santiago lo diga. Esos archivos mencionan
  la marca y no deben entrar en un commit.

## Ajustes del 14 de diciembre (tercera vuelta)

- **Mi trabajo sin formularios:** cada pendiente se edita en su fila. El nombre se cambia ahí mismo, la estrella lo manda a Inicio, la fecha se elige en el chip y la papelera lo quita con «Deshacer». Al escribir, «!» lo marca como importante.
- **Avisos:** el texto fijo de abajo a la izquierda, que se encimaba con el contenido, ahora es un globo al centro que se va solo y ofrece «Deshacer» cuando quitas algo.
- **Biblioteca:** se quitó «Material e ideas». Las versiones muestran arriba la que sigue y, debajo, las demás en orden; cada una indica quién la subió y qué cambió (se escribe en la fila) y, si es audio, se escucha ahí mismo. Subir una versión abre directamente el selector de archivo.
- **Colaboradores:** cada colaborador tiene su GBA ID, su papel, lo que hace y lo que ha aportado (versiones y documentos), además de un acceso con tres niveles: «Puede editar», «Puede comentar» o «Sólo ver». Se invita por @usuario, se cambia el acceso en la fila y se quita o se cancela la invitación con «Deshacer». En la demo las invitaciones no se envían.
- **Ideas como tablero:** se escribe arriba y se guarda con Enter (o se graba con el micrófono). Debajo aparecen tarjetas por tipo: las notas se leen, las de voz se escuchan, las fotos se ven y los enlaces se abren. El chip de color lleva cada idea a una obra. En Inicio, la tarjeta se llama «Ideas de esta obra».
- **Notas de voz:** son como una grabadora. Al grabar se ve el nivel de la voz y, antes de guardarla, se puede escuchar. El reproductor tiene botón redondo, onda (que se toca para saltar) y tiempo. El audio de ejemplo es un tarareo sintetizado en el navegador: no es una grabación ni lo generó una IA.
- **Panel «Idea»:** se cierra tocando fuera y conserva el borrador.
- Las demos guardadas en el navegador reciben los ejemplos nuevos sin perder lo que la persona hizo (`upgradeArtistSpace`).

## Inglés y Momentos (14 de diciembre, cuarta vuelta)

**Idiomas.** El selector está en «Tu cuenta» y ofrece español, inglés y portugués de Brasil. Se guarda en el navegador y también se acepta `?lang=en` o `?lang=pt`.
- El espacio de artista usa un solo guardado por disciplina. Al abrir una demo anterior, recupera el guardado que corresponde al idioma anterior si está disponible y conserva los registros de origen.
- El idioma cambia textos, fechas y herramientas del editor. Los títulos y materiales guardados siguen en el idioma en que se escribieron.
- El registro rápido reconoce fechas como «Mix Sodium Friday» y «Mixar Sódio sexta-feira».

**Momentos** (idea de Julio: una canción es «un viaje» de momentos, no un loop). Cada versión de audio guarda marcas con
nombre en el tiempo («Se va la batería» en 0:44).
- Se ven como marcas sobre la onda y, debajo, como una ruta de chips en orden. Tocar uno escucha desde ahí. El que
  está sonando se ilumina.
- «Momento» marca el punto donde va la canción y pide un nombre. Quitar uno trae «Deshacer».
- Una versión nueva hereda los momentos de la que seguía.
- En el celular, la ruta se desliza de lado.
- Modelo: `addMoment`, `removeMoment`, `momentIndexAt` y `carryMoments` en `artistModel.mjs`. Interfaz en `ArtistMoments.jsx`.

**La demo.** Las versiones de ejemplo ahora son canciones de 60 a 90 segundos hechas con ondas simples (`sampleWav` con
`sections`, sin IA). Se oye de verdad cuándo entra la voz y cuándo se va la batería.
- Las demos guardadas se mejoran solas (`seed: 3`) y se repara el documento de ejemplo «Concepto del álbum».
- Al cargar, si el guardado de esa mejora choca con otra carga, se usa lo guardado. Antes, el primer cambio fallaba con
  «La demo cambió en otra pestaña».

## Comentarios y acceso (14 de diciembre, quinta vuelta)

**Comentarios en cada versión.** Llenan el hueco de «Puede comentar», que no tenía dónde comentar.
- El enlace «Comentar» (o «3 comentarios») está debajo del viaje de la canción. En la versión que sigue se abre solo si ya hay comentarios.
- Si la canción está sonando, el comentario se pega a ese segundo («en 0:45»). Ese chip se puede apagar.
- Tocar el tiempo de un comentario reproduce desde ahí.
- Cada quien quita sólo lo suyo, y quitar trae «Deshacer».
- Modelo: `addComment`, `removeComment` y `canComment` (puede el artista, y quien tiene acceso para editar o comentar). Interfaz: `VersionComments` en `ArtistMoments.jsx`.
- Comentarios de ejemplo (`seed: 4`) de Ana y Diego en la mezcla 2. La mejora reconoce esa mezcla por su audio de ejemplo, que no cambia con el idioma.
- Traducido a inglés y portugués.

**Decisiones de Santiago:**
- Las fotos y los audios del espacio de artista van a Cloudinary. **Cambió el 23 de diciembre: van a Cloudflare R2 (ver `cloft.md`).**
- Un artista nuevo entra solo, gratis y con un límite de espacio. El plan de 59 pesos al mes da más almacenamiento.
- Los números exactos se deciden en el chat general de GBA.
- Colaboradores reales queda para después.

## Piezas: Ultramar dentro de la obra (15 de diciembre, sexta vuelta)

Santiago eligió empezar Ultramar por el espacio de artista y pidió una integración bonita, con el estilo de la bienvenida
de Ultramar («mar japonés»). Se leyó, sólo lectura, la bienvenida de Ultramar en su rama `fase-1` (`Mar.tsx`, `mar.css`,
`Bienvenida.tsx`): papel crema, sol bermellón, olas *seigaiha* en tres azules, piezas que flotan y títulos en Source Serif 4.

**Qué se construyó (sólo demo, sin servidor):**
- Sección nueva **«Piezas»** en cada producción, entre Biblioteca y Colaboradores.
- Arriba, **la orilla de Ultramar**: «Dale forma a *{obra}*.», el sol, el mar que corre y tres piezas de la obra flotando.
  El mar, el sol y la serif sólo aparecen donde entra Ultramar; el resto de la app sigue minimalista.
- **Las piezas en miniatura se arman con los datos reales de la obra** (portada o, sin ella, un sol con el color de la obra;
  título, paleta, fecha, concepto y créditos). No son imágenes de ejemplo ni generadas.
- Plantillas según el tipo de obra (`templatesFor`): portada para redes, historia del estreno (con la cuenta de días),
  cartel, cuadernillo con créditos y hoja de prensa. Un álbum ve las cinco; un videoclip, cartel, historia, portada y prensa.
- **Darle forma**: muestra qué recibe Ultramar y qué falta (por ejemplo «Sin portada: se usa el color de la obra»); lo que
  falta no impide empezar. Al confirmar, sube la marea y la pieza se va flotando a Ultramar. En el celular dice «Mandar a
  Ultramar» y «te espera en Ultramar», porque Ultramar es de computadora.
- **Piezas de la obra**: «En Ultramar · hoy» o «Lista hace 5 días»; «Abrir en Ultramar», «Ya la terminé», «Ver» (vista
  grande) y «Seguir en Ultramar»; quitar trae «Deshacer».
- **Créditos automáticos** desde Colaboradores: sólo quien aceptó (una invitación pendiente no sale), juntos por función.
- Semilla `seed: 5`: un cartel en Ultramar y una portada para redes lista. Las demos guardadas reciben esas piezas en su obra.
- Traducido a inglés y portugués.

**Archivos:** `pieceModel.mjs` (modelo, sin DOM), `ArtistPieces.jsx`, `ultramarShore.css`, `fonts/` (Source Serif 4
recortada a letras latinas, 19 KB por estilo, licencia OFL al lado). Prueba: `tests/artist-pieces.test.mjs` (7
comprobaciones), encadenada en `test:workspace`. El modelo no se llama `artistPieces.mjs` porque en macOS chocaba con
`ArtistPieces.jsx`.

**Compilación de la marca:** el script local de la marca convierte todos los azules de los estilos al color de la marca.
Se le agregó una excepción para `src/workspace/ultramar*.css`: la orilla conserva los azules de Ultramar.

**Falta para que sea real:**
- Que Ultramar sepa recibir una pieza: un paquete con la plantilla y los datos de la obra (título, portada, paleta, fecha,
  concepto y créditos), abrirlo desde un enlace `ultramar://` y devolver el PDF o PNG exportado a la pieza. Es trabajo en
  el repo de Ultramar con su propio `AGENTS.md`, y necesita plantillas, que Ultramar todavía no tiene para estas piezas.
- Guardar las piezas en la cuenta (migración) y sus archivos en Cloudinary, como las fotos del espacio de artista.
- En la demo, «Abrir en Ultramar» sólo avisa que Ultramar no se abre.

## En la cuenta, con fotos y audios en Cloudinary (16 de diciembre, SIN publicar)

Santiago pidió que el espacio de artista dejara de ser sólo demo: «con cloudinary y la cuenta, o sea ya como lo estamos
viendo». Desde aquí, quien tiene el perfil de artista ve este espacio dentro de la app (en lugar del Mi espacio «creativo»),
con la barra común: Producciones · Ideas · Cerradas, el engrane de «Ajustes del espacio» y el botón «Idea».

- **Dónde se guarda.** Migración `20261216090000_workspace_artist_spaces.sql` (aditiva, sin aplicar):
  `workspace_artist_spaces` (un documento por cuenta, sólo del dueño, con revisión para no pisar otra ventana) y
  `workspace_artist_files` (registro de cada foto o audio en Cloudinary). Como Mi espacio, sólo con acceso a Grana
  (beta cerrada). Prueba en PGlite: `tests/workspace-artist-spaces.test.mjs`.
- **Fotos y audios.** Función del servidor `supabase/functions/artist-media` (sin desplegar). Firma cada subida después de
  revisar acceso, interruptor y límites; el archivo va directo del aparato a Cloudinary como «authenticated» (privado, en
  `grana/artists/<cuenta>/<archivo>`); al terminar, la función le pregunta a Cloudinary qué llegó de verdad y sólo entonces
  lo registra. El secreto de Cloudinary vive en los secretos de Supabase y nunca llega a la app.
- **Interruptor y límites.** `workspace_private.artist_storage_policy`: subidas **apagadas** al aplicar la migración;
  100 MB por archivo; sin límite por cuenta (`account_bytes` nulo) hasta que el chat general de GBA decida los números.
  Mientras esté apagado, todo funciona salvo subir fotos y audios: la app dice «Las fotos y los audios se activan pronto».
- **Cuentas nuevas empiezan vacías** («Crea tu primera producción»), sin los ejemplos de la demo. La demo
  (`?workspace-preview=1&perfiles=freelance`) sigue con ejemplos y guarda en el navegador.
- **En producción no había nada que mover** (consulta de solo lectura del 15 de diciembre: 0 perfiles de artista y 0 tareas
  «creativas»).
- Prueba del almacén y de las firmas (sin red): `tests/artist-account-store.test.mjs` (incluye el ejemplo oficial de firma
  de Cloudinary).

Para encenderlo, en este orden y cada paso con el sí de Santiago:
1. Santiago crea la cuenta gratuita de Cloudinary y pone en Supabase → Edge Functions → Secrets:
   `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY` y `CLOUDINARY_API_SECRET`.
2. Aplicar la migración y comprobarla con consultas de solo lectura.
3. Desplegar la función `artist-media`.
4. Publicar la web (y después escritorio 2.0.1).
5. Encender las subidas: `update workspace_private.artist_storage_policy set uploads_enabled = true;`
6. Prueba real: subir una portada y una nota de voz, abrirlas en otro aparato y comprobar que el enlace sin firma no abre.

Pendiente: los colaboradores siguen siendo de ejemplo (invitar a otra cuenta de verdad viene después); los mensajes de la
función del servidor sólo están en español.

## Decisiones (22 de diciembre, publicado en web)

Qué elegiste en una obra y por qué, para retomarla sin reconstruir todo de memoria. Santiago la pidió para la demo después
del radar del 21 de diciembre.

- Al tocar «Seguir con esta» en una versión, o al cambiar un concepto que ya existía, aparece una línea opcional
  («¿Por qué…?») con «Ahora no». Sólo se guarda si escribes la razón; subir una versión o escribir el concepto por
  primera vez no pregunta.
- La tarjeta «Decisiones» sale en el Inicio de la obra cuando hay alguna: la razón, qué elegiste y el día. En un cambio de
  concepto conserva el anterior. Se puede editar la razón y quitar la decisión (con «Deshacer»). Muestra 3 y «Ver las N».
- Se guarda en `decisions` dentro del mismo espacio (`artistModel.mjs`, `ArtistDecisions.jsx`): sin migración. Las dos de
  ejemplo sólo llegan a la demo; una cuenta real no recibe nada. Sin IA.

## Parte de arriba igual en todos los espacios (22 de diciembre, publicado en web)

Pedido por Santiago: el «+» y el engrane fijos y siempre a la vista, y un solo estilo al cambiar de espacio.

- `EditionTabs` (producciones y «+») y `SectionBar` (secciones y engrane), en `WorkspaceNavigation.jsx`, son las mismas para
  estudios, artista y Mi espacio, también en las producciones cerradas. Las pestañas se deslizan; los botones van fuera
  de esa fila y no se mueven. Lo elegido siempre queda a la vista.
- Las medidas viven en `spacesBar.css`: el borde sale de `--gw-edge-l` y `--gw-edge-r` (24 px; 16 hasta 900 px; 12 en el
  celular). No pongas márgenes propios en cada espacio.
- En pantallas sin producciones no hay filas: ahí los ajustes son un botón con texto.
- **«Volver» en Configuración del estudio:** ocupa la fila de las secciones y dice a qué producción regresas. La producción
  se queda montada y oculta (`gw-studio-view` en `Workspace.jsx`), así que vuelves a la misma sección, documento y altura.
  Si había texto sin guardar, se pregunta antes de salir, como siempre; al descartarlo, la vista se abre de nuevo limpia.

## Inicio de la obra (22 de diciembre de 2026)

Sustituye al inicio con «Dónde te quedaste» y «Lo importante» descrito arriba. «Decisiones» se queda como una tarjeta.

- La frase dice cuánto falta para el estreno y qué sigue; al lado, la portada. Los colores de la obra tiñen la página y se
  ajustan hasta que el texto se lee (`workTheme`; contraste mínimo 4.5).
- Tarjetas: el camino al estreno (un punto por día, avisa de huecos de dos semanas o más), cómo suena hoy (la versión elegida
  con sus momentos y quién espera tu respuesta), ideas de la obra, lo que sigue y, si las agregas, dirección y referencias.
- El acomodo se guarda en el espacio (`homeLayout`) y vale para todas las obras. El teléfono tiene su propio acomodo (`phoneLayout`; ver «El inicio en el teléfono» en
  `espacio-personal.md`).

## Inicio del estudio (22 de diciembre de 2026)

- `ProductionHome.jsx` y `studioDay.mjs`: una frase con lo que te toca, el tablero de todas las piezas por etapa, quién tiene
  qué y cuánto falta para la salida. Quien coordina puede recordarles a quienes van tarde: llega como un mensaje en la
  conversación de cada entrega, con el aviso de siempre, máximo uno al día. No cambia la base.
- «Esperan desde hace N días» sale del historial; si no se sabe, no se dice. El acomodo se guarda en el dispositivo.

## Equipo de una obra (23 de diciembre de 2026, demo)

- Un pendiente guarda `personId` ('' = el artista) y `comments`. Si la persona sale de la obra, el pendiente vuelve al artista; si se
  deshace, regresa a ella. Reglas en `artistTeam.mjs`; pantallas en `ArtistTasks.jsx` y `ArtistSharedWork.jsx`.
- La vista del colaborador sale completa de `sharedWork`. La función del servidor que comparta obras debe devolver lo mismo y nada más.
- Los ejemplos de equipo llegan una sola vez a la demo guardada (`teamwork`), nunca a cuentas reales.

## Compartir una obra entre cuentas (23 de diciembre de 2026, publicado en web)

- La obra sigue viviendo en el espacio de su artista. `workspace_private.artist_shares` manda sobre quién entra; el JSON (`collaborators`, con `shared: true`)
  sólo lo refleja, así que escribir «active» en el JSON no abre nada. El servidor devuelve lo mismo que `sharedWork` (hay una prueba que los compara).
- Quien colabora nunca guarda el espacio: pide acciones (`workspace_artist_shared_act`) y el servidor firma con su persona. Pantalla: `SharedWorks.jsx`.
- Quitar a alguien de la lista corta el acceso en ese momento. Volver a ponerlo antes de 10 minutos lo restaura; después hay que invitar otra vez.
- El artista guarda con revisión. Si alguien guardó antes, `flush` trae lo último, mezcla con `artistMerge.mjs` y reintenta. Se revisa cada 8 segundos si la obra se comparte.
- Una versión que sube quien colabora ocupa espacio de su propia cuenta (`artist:shared`).
- Quien no tiene acceso a Grana puede recibir la invitación, pero la verá hasta que entre. Topes: 40 invitaciones al día, 5 por persona y obra, 30 colaboradores.
- Pendiente: aviso con la app cerrada (hoy sólo llegan a la campana).

**Estilo de lo compartido (23 de diciembre):** quien colabora ve la obra como su artista: paleta en toda la pantalla, portada, «Te toca…» con
su fecha, quiénes la hacen, de qué trata, camino al estreno, la versión de hoy y los documentos como hojas. La invitación es un cartel con la
portada en grande. Todo sale de `useWorkColors`; no pongas fondos blancos ni grises fijos ahí, salvo en las hojas (`.sw-sheet`).

## Abrir una pieza en Ultramar (publicado en web el 24 de diciembre de 2026)

Santiago pidió que desde «Piezas» se abra Ultramar de verdad.

- Al dar «Abrir en Ultramar», Grana guarda en la cuenta los datos de la obra (`gba_piece_send`) y abre
  `https://ultramar.gba.software/#pieza=<id>`. En el enlace sólo va un id al azar, nunca datos de la obra.
- Ultramar pide los datos con ese id (`gba_piece_open`), dice en qué diseño quedó y si ya se exportó (`gba_piece_save`).
  Grana lo lee (`gba_pieces`) al volver a la ventana: «En Ultramar · hoy» o «Lista hoy». Abrir otra vez lleva al mismo diseño.
- Viajan título, tipo de obra, nombre artístico, colores, fecha, concepto y créditos de quien aceptó. No viajan GBA ID,
  contactos ni archivos. **La foto de portada tampoco**, porque Ultramar en la web aún no guarda en Cloft diseños con fotos.
- Forma de los datos (versión 1): `pieceData` en `src/workspace/pieceLink.mjs`. Si cambia, sube `v` y avisa a Ultramar.
- Demo: `scripts/ultramar-dev-pieces.mjs` atiende las mismas funciones en `http://localhost:1430/__gba_demo/rpc/`.
- **Orden en que se publicó:** 1) migración `20261224200000_gba_pieces.sql` (**aplicada en producción el 24 dic**, versión `20261224164916`, comprobada en sólo lectura); 2) Ultramar con su parte; 3) web de Grana.
  Antes de eso, el enlace abriría Ultramar en su inicio, sin la pieza. Escritorio necesita una versión nueva (permiso para abrir ese enlace).
- Ultramar hizo su parte (`156f80b`, `a88126a` y `4520fbe`, rama `fase-1`, publicada el 24 dic). **Probado de ida y vuelta en la demo el 24 de
  diciembre:** abrir, cambiar, guardado automático, exportar PNG y PDF, «Lista hoy» en Grana y volver al mismo diseño.
- Falta: probar con cuentas reales, en un teléfono y en escritorio, y que la pestaña se abra con el clic de una persona (el panel de
  pruebas bloquea las ventanas). Ultramar corrigió el nombre «Sin título» de los archivos (`4520fbe`; aquí no se repitió la prueba).
