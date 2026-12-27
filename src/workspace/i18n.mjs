// Los mensajes se buscan por su texto en español. El contenido del usuario se conserva en su idioma original.
import { DEADLINE_ZONE, deadlineDate, deadlineInstant } from './deadlines.mjs';
import { PT } from './i18n-pt.mjs';
import { common } from './i18n-common.mjs';

export const LANGUAGES = {
  es: { label: 'Español', locale: 'es-MX' },
  en: { label: 'English', locale: 'en-US' },
  pt: { label: 'Português (Brasil)', locale: 'pt-BR' },
};
export const LANGUAGE_KEY = 'gba-workspace-language';
const listeners = new Set();

export function resolveLanguage(value) {
  const code = String(value || '').toLowerCase().split('-')[0];
  return Object.hasOwn(LANGUAGES, code) ? code : null;
}

// Sin sesión: el enlace, lo que ya se eligió en este aparato o el idioma del navegador. Con sesión manda el GBA ID
// (accountLanguage.js), y se cambia en Configuración.
export function initialLanguage(search, storage, browser = []) {
  const fromLink = resolveLanguage(new URLSearchParams(search).get('lang'));
  if (fromLink) return fromLink;
  let stored = null;
  try { stored = resolveLanguage(storage?.getItem(LANGUAGE_KEY)); } catch { /* Sin almacenamiento. */ }
  if (stored) return stored;
  for (const value of browser || []) { const language = resolveLanguage(value); if (language) return language; }
  return 'es';
}

// Sólo en un navegador de verdad (Node también tiene `navigator`, y las pruebas esperan español).
const browserLanguages = () => !globalThis.document ? [] : globalThis.navigator?.languages || (globalThis.navigator?.language ? [globalThis.navigator.language] : []);

function pick() {
  try { return initialLanguage(globalThis.location?.search || '', globalThis.localStorage, browserLanguages()); }
  catch { return initialLanguage(globalThis.location?.search || '', null, browserLanguages()); }
}

/** Como lo guarda el GBA ID: es-MX, en o pt-BR. */
export const gbaIdLanguage = value => ({ es: 'es-MX', en: 'en', pt: 'pt-BR' })[resolveLanguage(value)] || null;

export let LANG = pick();
export const getLanguage = () => LANG;
export const locale = () => LANGUAGES[LANG].locale;

function updateDocumentLanguage() {
  if (globalThis.document?.documentElement) document.documentElement.lang = locale();
}
updateDocumentLanguage();

export function subscribeLanguage(listener) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function setLanguage(value) {
  const language = resolveLanguage(value);
  if (!language || language === LANG) return;
  LANG = language;
  updateDocumentLanguage();
  for (const listener of listeners) listener();
}

export function chooseLanguage(value) {
  const language = resolveLanguage(value);
  if (!language) return;
  try { localStorage.setItem(LANGUAGE_KEY, language); } catch { /* El enlace conserva el idioma. */ }
  try {
    const url = new URL(location.href);
    url.searchParams.set('lang', language);
    history.replaceState(history.state, '', url);
  } catch { /* El cambio sigue disponible en memoria. */ }
  setLanguage(language);
}

export function tr(text, vars) {
  const dictionary = LANG === 'en' ? EN : LANG === 'pt' ? PT : null;
  const base = dictionary && Object.hasOwn(dictionary, text) ? dictionary[text] : text;
  return vars ? base.replace(/\{(\w+)\}/g, (_, key) => String(vars[key] ?? '')) : base;
}

export function dueDate(value, options = {}) {
  if (LANG === 'es') return deadlineDate(value, options);
  if (!value) return tr('Sin fecha');
  const instant = new Date(deadlineInstant(value));
  const base = new Intl.DateTimeFormat(locale(), { timeZone: DEADLINE_ZONE, weekday: 'short', month: 'short', day: 'numeric' }).format(instant);
  if (!options.time) return base;
  const time = new Intl.DateTimeFormat(locale(), { timeZone: DEADLINE_ZONE, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(instant);
  return `${base}, ${time} · ${tr('Ciudad de México')}`;
}

export const EN = {
  // Barra, espacios y cuenta
  'Artista': 'Artist', 'Estudiante': 'Student', 'Estudio': 'Studio', 'Mi espacio': 'My space',
  'Tus espacios': 'Your spaces', 'Espacios. Estás en {name}, {category}': 'Spaces. You are in {name}, {category}',
  'Menú de {name}': '{name} menu', 'Avisos': 'Notifications', 'Avisos: {n} nuevos': 'Notifications: {n} new',
  'Avisos de todos tus espacios': 'Notifications from all your spaces', 'No tienes avisos nuevos.': 'No new notifications.',
  'Actualizar {name}': 'Refresh {name}', 'Tu cuenta: {name}': 'Your account: {name}', 'Tu cuenta': 'Your account',
  'Tu GBA ID y seguridad': 'Your GBA ID and security', 'Seguridad': 'Security', 'Abrir gba.software/id': 'Open gba.software/id',
  'GBA ID. Sin correo ni teléfono: entras con tu PIN.': 'GBA ID. No email or phone: you sign in with your PIN.',
  'Tu PIN, tu tarjeta de recuperación y los aparatos donde entras se administran en tu página del GBA ID.': 'Your PIN, your recovery card and your devices are managed on your GBA ID page.',
  'Volver a la bienvenida': 'Back to welcome', 'Entrar': 'Enter',
  'Tienes una corrección nueva en «Ensayo de portada».': 'You have a new correction on “Cover essay”.',
  'Producciones': 'Projects', 'Ideas': 'Ideas', 'Cerradas': 'Closed', 'Producciones cerradas': 'Closed projects',
  'Producciones en trabajo': 'Projects in progress', 'Nueva producción': 'New project', 'Nombre de la producción': 'Project name',
  'Próximo sencillo': 'Next single', 'Crear': 'Create', 'Producción creada.': 'Project created.', 'Crea tu primera producción.': 'Create your first project.',
  'Producción cerrada': 'Project closed', 'el {date}': 'on {date}', 'Todo su material sigue aquí.': 'All its material is still here.', 'Reabrir': 'Reopen',
  'Secciones de la producción': 'Project sections', 'Inicio': 'Home', 'Mi trabajo': 'My work', 'Biblioteca': 'Library',
  'Colaboradores': 'Collaborators', 'Calendario': 'Calendar', 'Ajustes del espacio': 'Space settings',
  '«{title}» pasó a Cerradas.': '“{title}” moved to Closed.', '«{title}» volvió a Producciones.': '“{title}” is back in Projects.',
  'Este navegador no deja guardar la demo. Puedes explorarla, pero los cambios no se conservan.': 'This browser can’t save the demo. You can explore it, but changes won’t be kept.',
  'Este navegador se quedó sin espacio. No se guardó el cambio.': 'This browser is out of space. The change wasn’t saved.',
  'Mentis': 'Mentis',
  'Platica sin salir de Inicio': 'Chat without leaving Home',
  'Escríbele a Mentis': 'Write to Mentis',
  'Escríbele a': 'Write to',
  'Volver': 'Back',
  'Enviar': 'Send',
  'Tus tareas': 'Your tasks',
  'Hoy no tienes nada pendiente.': 'You have nothing pending today.',
  'Hoy te toca una cosa:': 'One thing for today:',
  'Tienes {n} cosas. Empieza por la primera:': 'You have {n} things. Start with the first one:',
  'Lo siguiente es «{title}».': 'Next up is “{title}”.',
  'Cerrar Mentis': 'Close Mentis',
  'Ampliar': 'Expand',
  'Seguir la plática': 'Continue the chat',
  'Escribe aquí': 'Write here',
  'No pudimos abrir Mentis. Revisa tu conexión.': 'We couldn’t open Mentis. Check your connection.',
  'Obra de Grana': 'Work in Grana',
  '¿Qué le falta a esta obra?': 'What does this work still need?',
  'Nada pendiente. Todo lo que anotaste ya está hecho.': 'Nothing pending. Everything you noted is done.',
  'Le falta una cosa:': 'It needs one thing:',
  'Le faltan {n} cosas. Empieza por la primera:': 'It needs {n} things. Start with the first one:',
  'No pudimos guardar el cambio.': 'We couldn’t save the change.', 'Deshacer': 'Undo', 'Cerrar': 'Close', 'Cancelar': 'Cancel', 'Guardar': 'Save',

  // Inicio de la obra
  'Portada de {title}': 'Cover of {title}', 'Obra': 'Project', 'Lanzamiento': 'Release', 'Editar identidad': 'Edit identity',
  'Escribe en dos líneas de qué trata esta obra': 'Write in two lines what this project is about',
  'Identidad de la obra': 'Project identity', 'Todo es opcional. Así se verá la obra cada vez que entres.': 'Everything is optional. This is how the project will look every time you open it.',
  'Nombre': 'Name', 'Tipo': 'Type', 'De qué trata, en dos líneas': 'What it’s about, in two lines', 'Fecha de lanzamiento': 'Release date',
  'Paleta': 'Palette', 'Color de la obra': 'Project color', 'Elegir portada': 'Choose cover', 'Cambiar portada': 'Change cover', 'Quitar la portada': 'Remove cover',
  'Ponle nombre a la obra.': 'Give the project a name.', 'La portada tiene que ser una imagen.': 'The cover has to be an image.',
  'Escribe los colores de la paleta en formato #A1B2C3, separados por espacios.': 'Write the palette colors as #A1B2C3, separated by spaces.',
  'Identidad de la obra guardada.': 'Project identity saved.', 'La ciudad cuando todos duermen…': 'The city while everyone sleeps…',
  'Dónde te quedaste': 'Where you left off', 'Todavía no hay nada en esta obra.': 'Nothing in this project yet.', 'Nota para retomar': 'Note to pick up from',
  '¿Qué quieres recordar cuando vuelvas?': 'What do you want to remember when you’re back?', 'Guardar nota': 'Save note', 'Retomar': 'Pick up',
  'Cambiar nota': 'Change note', 'Dejar una nota para retomar': 'Leave a note for next time', 'Nota guardada.': 'Note saved.',
  'Terminaste': 'You finished', 'Trabajabas en': 'You were working on', 'Escribías': 'You were writing', 'Subiste una versión': 'You uploaded a version',
  'Guardaste: {kind}': 'You saved a {kind}',
  'Ponle fecha a tu estreno': 'Set a release date', 'Hoy': 'Today', '¡Ya!': 'Out now!', 'día': 'day', 'días': 'days',
  '{done} de {total} pendientes listos. Abrir Mi trabajo': '{done} of {total} tasks done. Open My work', '{done} de {total} listos': '{done} of {total} done',
  'Sin pendientes todavía': 'No tasks yet', 'Lo importante': 'What matters', 'Nada pendiente. Cuando haya algo que no puede esperar, aparecerá aquí.': 'Nothing pending. When something can’t wait, it shows up here.',
  'Ver los {n} pendientes': 'See all {n} tasks', 'Ideas de esta obra': 'Ideas for this project',
  'Lo que guardes con el botón «Idea» mientras estás en esta obra aparece aquí.': 'What you save with the “Idea” button while you’re in this project shows up here.',
  'Ver las {n}': 'See all {n}', 'Ver en Ideas': 'See in Ideas', 'Dirección y referencias': 'Direction and references',
  'Escribe el concepto, la dirección de la portada o lo que guíe la obra.': 'Write the concept, the cover direction or anything that guides the project.',
  'Documento': 'Document', 'Terminaste todos los pendientes de esta obra.': 'You finished every task in this project.',

  // Mi trabajo
  'Nuevo pendiente': 'New task', 'Escribe un pendiente y pulsa Enter… «Mezclar Sodio viernes !»': 'Type a task and press Enter… “Mix Sodium friday !”',
  'Importante': 'Important', 'Sin pendientes. Escribe el siguiente paso de la obra.': 'No tasks. Write the next step for this project.',
  'La estrella lo pone en Inicio · «!» al escribir hace lo mismo.': 'The star puts it on Home · typing “!” does the same.',
  'Ver terminados ({n})': 'See done ({n})', 'Ocultar terminados': 'Hide done', 'Nombre del pendiente': 'Task name', 'Fecha': 'Date',
  'Fecha del pendiente': 'Task date', 'Importante: aparece en Inicio': 'Important: shows on Home', 'Marcar como importante': 'Mark as important',
  'Quitar de importantes': 'Remove from important', 'Quitar {title}': 'Remove {title}', 'Pendiente agregado.': 'Task added.',
  'Pendiente guardado.': 'Task saved.', 'Pendiente reabierto.': 'Task reopened.', 'Pendiente terminado.': 'Task done.',
  'Pendiente quitado.': 'Task removed.', 'Pendiente restaurado.': 'Task restored.',

  // Biblioteca y versiones
  'Documentos': 'Documents', 'Nuevo documento': 'New document', 'Sin título': 'Untitled', 'Documento sin título': 'Untitled document',
  'Quitar documento': 'Remove document', 'Empieza a escribir': 'Start writing', 'Concepto, letras, guion o acuerdos.': 'Concept, lyrics, script or agreements.',
  '¿Quitar «{title}»?': 'Remove “{title}”?', 'Título del documento': 'Document title', 'Documento personal': 'Personal document',
  'Versiones': 'Versions', 'Cada mezcla, borrador o corte. Ninguna se pierde: tú eliges con cuál sigues.': 'Every mix, draft or cut. None get lost: you pick which one to keep going with.',
  'Subir versión': 'Upload version', 'La que sigue': 'Current', 'Seguir con esta': 'Use this one', 'Tú': 'You',
  'Qué cambió en v{n}': 'What changed in v{n}', '¿Qué cambió en esta versión?': 'What changed in this version?',
  'Sube la primera versión': 'Upload the first version', 'Una maqueta, un boceto o un corte. Después escribes qué cambió.': 'A demo, a sketch or a cut. Then you write what changed.',
  'Sigues con esta versión.': 'Now using this version.', 'Versión guardada. Escribe qué cambió.': 'Version saved. Write what changed.',

  // Colaboradores
  'Quiénes trabajan contigo en «{title}» y qué pueden hacer.': 'Who works with you on “{title}” and what they can do.',
  'Invitar': 'Invite', '@usuario del GBA ID o su nombre': '@GBA ID username or their name', 'GBA ID o nombre': 'GBA ID or name',
  'Papel en esta obra': 'Role in this project', 'Qué puede hacer': 'What they can do', 'Papel de {name}': '{name}’s role',
  'Qué hace {name}': 'What {name} does', '¿Qué hace en esta obra?': 'What do they do in this project?', 'Acceso de {name}': '{name}’s access',
  'Invitación enviada': 'Invite sent', 'Verá la obra cuando acepte con su GBA ID.': 'They’ll see the project once they accept with their GBA ID.',
  'Todavía no ha subido nada a esta obra.': 'Hasn’t uploaded anything to this project yet.', 'Cancelar invitación': 'Cancel invite', 'Quitar acceso': 'Remove access',
  'Invita a quien trabaja contigo': 'Invite the people you work with', 'Quien produce, fotografía, diseña o toca contigo.': 'Whoever produces, shoots, designs or plays with you.',
  'Qué puede hacer cada acceso': 'What each access level can do',
  'Cada colaborador entra con su GBA ID y sólo ve esta obra, nunca el resto de tu espacio. En esta demo las invitaciones no se envían.': 'Each collaborator signs in with their GBA ID and only sees this project, never the rest of your space. In this demo, invites aren’t sent.',
  'Invitación lista para {name}.': 'Invite ready for {name}.', 'Invitación cancelada.': 'Invite canceled.', '{name} ya no tiene acceso.': '{name} no longer has access.',
  'Acceso restaurado.': 'Access restored.', 'Cambio guardado.': 'Change saved.',
  'Puede editar': 'Can edit', 'Puede comentar': 'Can comment', 'Sólo ver': 'View only',
  'Escribe documentos, sube versiones y marca pendientes.': 'Writes documents, uploads versions and checks off tasks.',
  'Ve toda la obra y deja comentarios.': 'Sees the whole project and leaves comments.', 'Mira la obra sin cambiar nada.': 'Looks at the project without changing anything.',
  'Subió «{name}»': 'Uploaded “{name}”', 'Escribió «{name}»': 'Wrote “{name}”', 'una versión': 'a version', 'un documento': 'a document',
  'Producción': 'Production', 'Fotografía': 'Photography', 'Diseño': 'Design', 'Mezcla': 'Mixing', 'Dirección': 'Direction',
  'Música': 'Music', 'Voz': 'Voice', 'Montaje': 'Editing', 'Otra': 'Other',

  // Ideas
  'Nota': 'Note', 'Foto': 'Photo', 'Nota de voz': 'Voice note', 'nota de voz': 'voice note', 'Enlace': 'Link', 'Archivo': 'File',
  'Idea': 'Idea', 'Escribe una idea': 'Write an idea', 'Anota lo que se te ocurrió…': 'Jot down what just came to you…',
  'Una idea para «{title}»…': 'An idea for “{title}”…', 'Grabar una nota de voz': 'Record a voice note', 'Filtrar ideas': 'Filter ideas',
  'Todas': 'All', 'Sin obra': 'No project', 'Obra de esta idea': 'Project for this idea', 'Aquí caerán tus ideas.': 'Your ideas will land here.',
  'Todas tus ideas ya tienen obra.': 'All your ideas already have a project.',
  'Escríbela arriba, graba tu voz o pulsa la tecla I desde cualquier pantalla.': 'Write it above, record your voice, or press I from any screen.',
  'Foto de la idea': 'Idea photo', 'Posición en {label}': 'Position in {label}', 'hoy': 'today', 'ayer': 'yesterday', 'sem': 'wk',
  'hace {n} días': '{n} days ago', 'hace una semana': 'a week ago', 'hace {n} semanas': '{n} weeks ago', 'hace {n} meses': '{n} months ago', 'Cerrada': 'Closed',
  'Guardar una idea': 'Save an idea', 'Guardar una idea (tecla I)': 'Save an idea (I key)', 'Escribe la idea': 'Write the idea',
  'Escribe lo que se te ocurrió…': 'Write what just came to you…', 'Pega un enlace': 'Paste a link', 'Agregar a la idea': 'Add to the idea',
  'Detener': 'Stop', 'Grabar otra': 'Record another', 'Detener la grabación': 'Stop recording', 'Guardar en': 'Save to',
  'Sin obra (decides después)': 'No project (decide later)', 'Se queda en «{title}».': 'It stays in “{title}”.',
  'Queda en Ideas, para llevarla a una obra cuando quieras.': 'It stays in Ideas, so you can move it to a project anytime.',
  'Ver {n} sin obra': 'See {n} without a project', 'Quitar': 'Remove',
  'Ese enlace no parece válido.': 'That link doesn’t look right.', 'Escribe la idea o adjunta algo.': 'Write the idea or attach something.',
  'No pudimos usar el micrófono. Revisa el permiso del navegador.': 'We couldn’t use the microphone. Check your browser permission.',
  'Este navegador no puede grabar audio.': 'This browser can’t record audio.',
  'Idea guardada en la obra.': 'Idea saved to the project.', 'Idea guardada. Está en Ideas, sin obra.': 'Idea saved. It’s in Ideas, with no project.',
  'Idea llevada a «{title}».': 'Idea moved to “{title}”.', 'La idea quedó sin obra.': 'The idea has no project now.',
  'Idea quitada.': 'Idea removed.', 'Idea restaurada.': 'Idea restored.',

  // Ajustes del espacio
  'Identidad': 'Identity', 'Nombre artístico': 'Artist name', 'Disciplina': 'Discipline', 'Ajustes guardados.': 'Settings saved.',
  'Cerrar una producción la pasa a «Cerradas» con todo su material. Puedes reabrirla cuando quieras.': 'Closing a project moves it to “Closed” with all its material. You can reopen it anytime.',
  'Necesitas al menos una producción abierta': 'You need at least one open project',

  // Tipos de obra y colores
  'Sencillo': 'Single', 'EP': 'EP', 'Álbum': 'Album', 'Videoclip': 'Music video', 'Colección fotográfica': 'Photo series', 'Serie': 'Series',
  'Cortometraje': 'Short film', 'Animación': 'Animation', 'Libro': 'Book',
  'Tinta': 'Ink', 'Carmín': 'Crimson', 'Índigo': 'Indigo', 'Ocre': 'Ochre', 'Olivo': 'Olive', 'Turquesa': 'Teal',

  // Ejemplo de la demo
  'Ciudad de madrugada': 'Midnight City', 'Retratos': 'Portraits',
  'La ciudad cuando todos duermen: calles vacías, luces de sodio y la voz muy cerca, casi hablada.': 'The city while everyone sleeps: empty streets, orange streetlights and a voice right up close, almost spoken.',
  'Menos instrumentos en el coro; la voz entra después de dos compases.': 'Fewer instruments in the chorus; the vocals come in after two bars.',
  'Un video de una sola toma, con amigos frente a la cámara.': 'A one-take video, with friends in front of the camera.',
  'Primera obra': 'First project', 'Ideas para después': 'Ideas for later',
  'Probar otra toma del coro': 'Try another chorus take', 'Graba una toma con menos instrumentos y elige cuál seguir trabajando.': 'Record a take with fewer instruments and pick which one to keep.',
  'Cerrar la mezcla de «Sodio»': 'Finish the “Sodium” mix', 'Sesión de fotos para la portada': 'Cover photo shoot', 'Con Ana, en el centro, de noche.': 'With Ana, downtown, at night.',
  'Escribir la letra de «Farol»': 'Write the lyrics for “Streetlight”', 'Elegir a quién invitar': 'Choose who to invite', 'Escribir de qué trata la obra': 'Write what the project is about',
  'Volvemos a lugares donde nunca estuvimos.': 'We go back to places we’ve never been.', 'Dejar dos compases antes de que entre la voz.': 'Leave two bars before the vocals come in.',
  'Luz de farol para la portada': 'Streetlight glow for the cover', 'Melodía para el puente': 'Melody for the bridge', 'Tarareo en el camión': 'Humming on the bus',
  'Paleta de la ciudad de noche': 'Night city palette', 'Una idea suelta, para decidir después a qué obra pertenece.': 'A loose idea, to decide later which project it belongs to.',
  'Concepto del álbum': 'Album concept', 'Nueve canciones que pasan entre la medianoche y el amanecer.': 'Nine songs that happen between midnight and sunrise.',
  'Sonido: voz cercana, sintetizadores tibios, poca batería.': 'Sound: close vocals, warm synths, light drums.',
  'Nada de coros grandes: todo tiene que sonar a cuarto pequeño.': 'No big choirs: everything has to sound like a small room.',
  'Dirección de portada': 'Cover direction', 'Foto real, de noche, con la luz naranja del alumbrado.': 'A real photo, at night, with the orange streetlight glow.',
  'Tipografía sencilla; el título en minúsculas.': 'Simple type; the title in lowercase.',
  'Primera maqueta: voz y piano.': 'First demo: vocals and piano.', 'Batería más suave y la voz más cerca.': 'Softer drums and closer vocals.', 'Sin reverb en el coro.': 'No reverb on the chorus.',
  'Sodio · maqueta.wav': 'Sodium · demo.wav', 'Sodio · mezcla 1.wav': 'Sodium · mix 1.wav', 'Sodio · mezcla 2.wav': 'Sodium · mix 2.wav',
  'Nota de voz 23.14.wav': 'Voice note 23.14.wav', 'Nota de voz 07.52.wav': 'Voice note 07.52.wav',
  'Fotos de la portada y del cuadernillo.': 'Photos for the cover and the booklet.', 'Mezcla de «Sodio» y «Farol».': 'Mixing “Sodium” and “Streetlight”.',
  'Tipografía y cuadernillo.': 'Type and booklet.',
};
Object.assign(EN, {
  'Cambiar imagen': 'Change image', 'Documento quitado.': 'Document removed.', 'No tienes producciones cerradas.': 'You don’t have closed projects.',
});
Object.assign(EN, {
  'https://es.wikipedia.org/wiki/L%C3%A1mpara_de_vapor_de_sodio': 'https://en.wikipedia.org/wiki/Sodium-vapor_lamp',
  'https://es.wikipedia.org/wiki/Contaminaci%C3%B3n_lum%C3%ADnica': 'https://en.wikipedia.org/wiki/Light_pollution',
});
Object.assign(EN, {
  'palabra': 'word', 'palabras': 'words', 'Escribe @ para mencionar · ': 'Type @ to mention · ',
  'Markdown: **negrita**, *cursiva*, ## título, - lista': 'Markdown: **bold**, *italic*, ## heading, - list',
});
Object.assign(EN, {
  // Momentos
  'Momento': 'Moment', 'Momento en {time}': 'Moment at {time}', '¿Qué pasa aquí?': 'What happens here?',
  'Momentos de {name}': 'Moments in {name}', 'Escuchar desde {time}: {label}': 'Play from {time}: {label}',
  'Quitar el momento «{label}»': 'Remove the “{label}” moment', 'Nombre del momento en {time}': 'Name of the moment at {time}',
  'Escúchala y marca sus momentos: dónde entra la voz, dónde se va la batería, dónde aparece algo nuevo.': 'Play it and mark its moments: where the vocals come in, where the drums drop out, where something new shows up.',
  'Momento quitado.': 'Moment removed.', 'Momento restaurado.': 'Moment restored.',
  'Versión guardada con los momentos de la anterior. Escribe qué cambió.': 'Version saved with the moments from the last one. Write what changed.',
  'Piano solo': 'Piano only', 'Entra la voz': 'Vocals come in', 'Coro': 'Chorus', 'Intro': 'Intro', 'Se va la batería': 'Drums drop out',
  'Sintetizador nuevo': 'New synth', 'Final': 'Outro', 'La batería se va más tarde; sin reverb en el coro.': 'Drums drop out later; no reverb on the chorus.',
  'Pausar {label}': 'Pause {label}', 'Escuchar {label}': 'Play {label}', 'Descargar {name}': 'Download {name}',
});

for (const [source, english, portuguese] of common) {
  EN[source] = english;
  PT[source] = portuguese;
}
Object.assign(EN, {
  // Comentarios
  'Comentar': 'Comment', '1 comentario': '1 comment', '{n} comentarios': '{n} comments', 'Escribe un comentario…': 'Write a comment…',
  'Comentario para {name}': 'Comment on {name}', 'Enviar comentario': 'Send comment', 'en {time}': 'at {time}',
  'Pegar el comentario a este momento de la canción': 'Pin the comment to this point in the song', 'Escuchar desde {time}': 'Play from {time}',
  'Quitar tu comentario': 'Remove your comment', 'Comentario quitado.': 'Comment removed.', 'Comentario restaurado.': 'Comment restored.',
  'Este silencio es mi parte favorita. Quiero usarlo en el video de la portada.': 'This silence is my favorite part. I want to use it in the cover video.',
  '¿Te late que el sinte entre un compás antes?': 'What if the synth comes in one bar earlier?', 'Sí, pruébalo en la siguiente mezcla.': 'Yes, try it in the next mix.',
});
Object.assign(EN, {
  // Seguridad del GBA ID
  'Avisos de GBA': 'GBA notifications', 'GBA ID': 'GBA ID', '{device} quiere entrar a tu cuenta.': '{device} wants to sign in to your account.',
  'Se abrió tu cuenta en {device}. ¿Fuiste tú?': 'Your account was opened on {device}. Was it you?', 'Revisar': 'Review', 'Fui yo': 'It was me', 'No fui yo': 'It wasn’t me',
  'Un aparato nuevo': 'A new device', 'Un aparato': 'A device', '{device} quiere entrar': '{device} wants to sign in',
  'Si fuiste tú, escribe el código que aparece en ese aparato. Si no, recházalo: sin tu aprobación no entra.': 'If it was you, type the code shown on that device. If not, decline it: it can’t get in without your approval.',
  'Código que aparece en {device}': 'Code shown on {device}', 'el aparato nuevo': 'the new device', 'Aprobar': 'Approve', 'En la demo, el código es {code}.': 'In the demo, the code is {code}.',
  'Aparatos con tu sesión': 'Devices signed in', 'Si no reconoces uno, cierra su sesión. Para volver a entrar ahí necesitará tu PIN y tu aprobación.': 'If you don’t recognize one, sign it out. To get back in there it will need your PIN and your approval.',
  'Este aparato todavía no es de confianza. Apruébalo desde otro aparato para administrar tu cuenta aquí.': 'This device isn’t trusted yet. Approve it from another device to manage your account here.',
  'Aparato sin nombre': 'Unnamed device', 'Nuevo': 'New', 'Este aparato': 'This device', 'Entró {first} · último uso {last}': 'Signed in {first} · last used {last}',
  'Cerrar sesión': 'Sign out', 'Cerrar la sesión en {device}': 'Sign out {device}', 'ese aparato': 'that device',
  'Tarjeta de recuperación': 'Recovery card', 'Tus 5 palabras sirven para recuperar tu cuenta y para entrar desde un aparato nuevo. Si alguien pudo verlas, haz una tarjeta nueva: la anterior deja de servir.': 'Your 5 words recover your account and let you sign in on a new device. If someone could have seen them, make a new card: the old one stops working.',
  'Hacer una tarjeta nueva': 'Make a new card', 'Ya la guardé en un lugar seguro.': 'I saved it somewhere safe.', 'Tu PIN, para confirmar': 'Your PIN, to confirm', 'Usar esta tarjeta': 'Use this card',
  'Revisando tu cuenta…': 'Checking your account…', 'Vuelve a iniciar sesión para revisar tu cuenta.': 'Sign in again to check your account.',
  'Por ahora tu PIN, tu tarjeta y tus aparatos se administran en tu página del GBA ID.': 'For now, your PIN, card and devices are managed on your GBA ID page.',
  'Escribe las 6 letras y números del código.': 'Type the 6 letters and numbers of the code.', 'El código no coincide o ya venció.': 'The code doesn’t match or has expired.',
  'Listo: ese aparato ya puede entrar.': 'Done: that device can sign in now.', 'Rechazado. Ese aparato no entró.': 'Declined. That device didn’t get in.', 'Cerramos la sesión en ese aparato.': 'We signed out that device.',
  'Escribe tu PIN de 4 números.': 'Type your 4-digit PIN.', 'Tu tarjeta nueva ya sirve. La anterior dejó de servir.': 'Your new card works now. The old one no longer works.',
  'No pudimos hacer la tarjeta. Intenta de nuevo.': 'We couldn’t make the card. Try again.', 'No pudimos completar la operación. Intenta de nuevo.': 'We couldn’t finish that. Try again.',
  'Cerramos la sesión en {device}. Haz una tarjeta nueva por si alguien conoce tu PIN.': 'We signed out {device}. Make a new card in case someone knows your PIN.',
});
Object.assign(EN, { 'ahora': 'just now' });
Object.assign(EN, {
  // Piezas de Ultramar en el espacio de artista.
  'Cada pieza empieza con los datos de tu obra. Cuando la exportas, aquí aparece como lista.': 'Each piece starts with your work’s details. When you export it, it shows as ready here.',
  'Ábrela en tu computadora: ya lleva los datos de tu obra. Cuando la exportes, aquí aparecerá como lista.': 'Open it on your computer: it already carries your work’s details. When you export it, it will show as ready here.',
  'Ya lleva los datos de tu obra. Acomódala a tu gusto; cuando la exportes, aquí aparecerá como lista.': 'It already carries your work’s details. Arrange it your way; when you export it, it will show as ready here.',
  'Tu navegador no dejó abrir la pestaña. Ábrela desde aquí.': 'Your browser didn’t let the tab open. Open it from here.',
  'Tu navegador no dejó abrir la pestaña. Permite las ventanas de Grana e intenta de nuevo.': 'Your browser didn’t let the tab open. Allow pop-ups from Grana and try again.',
  'La foto de portada la agregas en Ultramar.': 'You add the cover photo in Ultramar.',
  'Tu cuenta todavía no tiene acceso a Ultramar.': 'Your account doesn’t have access to Ultramar yet.',
  'No pudimos preparar esta pieza.': 'We couldn’t prepare this piece.',
  'Llegaste al máximo de 1000 piezas.': 'You reached the maximum of 1000 pieces.',
  'Faltan': 'In',
  'Ya salió': 'Out now',
  'Próximamente': 'Coming soon',
  'Créditos': 'Credits',
  'De qué trata la obra.': 'What the work is about.',
  'En la demo, Ultramar no se abre: así se verá cuando esté conectado.': 'In the demo, Ultramar doesn’t open: this is how it will look once it’s connected.',
  'Entendido': 'Got it',
  'Darle forma a «{name}»': 'Shape «{name}»',
  'Ultramar recibe:': 'Ultramar gets:',
  'Lista {when}': 'Ready {when}',
  'Seguir en Ultramar': 'Keep working in Ultramar',
  'Dale forma a': 'Give shape to',
  'Piezas de la obra': 'Pieces of this work',
  'En Ultramar · {when}': 'In Ultramar · {when}',
  'Ver': 'View',
  'Abrir en Ultramar': 'Open in Ultramar',
  'Ya la terminé': 'I finished it',
  'Quitar «{title}»': 'Remove «{title}»',
  '«{name}» te espera en Ultramar.': '«{name}» is waiting for you in Ultramar.',
  '«{name}» ya está en Ultramar.': '«{name}» is now in Ultramar.',
  'Mandar a Ultramar': 'Send to Ultramar',
  'Empieza otra pieza': 'Start another piece',
  'Empieza una pieza': 'Start a piece',
  'Sin portada: se usa el color de la obra.': 'No cover: the work’s color is used.',
  'Título: «{title}»': 'Title: «{title}»',
  'Sin paleta: se usa el color de la obra.': 'No palette: the work’s color is used.',
  'Sin fecha de lanzamiento.': 'No release date.',
  'De qué trata la obra': 'What the work is about',
  'Sin concepto: escríbelo en Inicio.': 'No concept: write it in Home.',
  'Sin colaboradores todavía.': 'No collaborators yet.',
  'Portada para redes': 'Social cover',
  'Cuadrada, para anunciar la obra.': 'Square, to announce the work.',
  'Historia del estreno': 'Release story',
  'Vertical, con la cuenta para el lanzamiento.': 'Vertical, with the countdown to the release.',
  'Cartel': 'Poster',
  'Para la presentación: se imprime o se comparte.': 'For the show: print it or share it.',
  'Cuadernillo': 'Booklet',
  'Portada y créditos de quienes colaboraron.': 'Cover and credits for everyone who collaborated.',
  'Hoja de prensa': 'Press sheet',
  'Una página con el concepto, los créditos y tu contacto.': 'One page with the concept, the credits and your contact.',
  'Paleta de 1 color': '1-color palette',
  'Paleta de {n} colores': '{n}-color palette',
  'Créditos de 1 colaborador': 'Credits for 1 collaborator',
  'Créditos de {n} colaboradores': 'Credits for {n} collaborators',
  'Pieza lista: «{title}».': 'Piece ready: «{title}».',
  'De vuelta en Ultramar: «{title}».': 'Back in Ultramar: «{title}».',
  'Pieza quitada.': 'Piece removed.',
  'Pieza restaurada.': 'Piece restored.',
});

// Números en palabras para las frases del inicio; las cosas que cuenta son femeninas en español y portugués.
const COUNTS = { es: ['cero', 'una', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez'], en: ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten'], pt: ['zero', 'uma', 'duas', 'três', 'quatro', 'cinco', 'seis', 'sete', 'oito', 'nove', 'dez'] };
export const countWord = n => COUNTS[LANG]?.[n] || String(n);
