// Modelo del espacio de un artista independiente (demo local). Sin DOM: lo usan la interfaz y las pruebas.
import { parsePalette, validatePalette } from './referenceModel.js';
import { tr } from './i18n.mjs';

export const PRODUCTION_KINDS = ['Sencillo', 'EP', 'Álbum', 'Videoclip', 'Colección fotográfica', 'Serie', 'Cortometraje', 'Animación', 'Libro', 'Otra'];

// Colores de obra: pocos y con nombre, para que personalizar sea elegir, no configurar.
export const ACCENTS = {
  tinta: { label: 'Tinta', color: '#34343d' },
  carmin: { label: 'Carmín', color: '#9b1b34' },
  indigo: { label: 'Índigo', color: '#33407a' },
  ocre: { label: 'Ocre', color: '#9a6216' },
  olivo: { label: 'Olivo', color: '#56652c' },
  turquesa: { label: 'Turquesa', color: '#1f6764' },
};
export const accentColor = id => (ACCENTS[id] || ACCENTS.tinta).color;

// Paletas listas para elegir de un toque. Unas dan un inicio oscuro y otras uno claro (ver workTheme).
export const PALETTES = [
  { name: 'Cempasúchil', colors: ['#3b1220', '#f28c1b', '#f7c331', '#d1461f', '#a8386e'] },
  { name: 'Bugambilia', colors: ['#fdeef4', '#c2185b', '#f28ab2', '#7b1f4b', '#f2a541'] },
  { name: 'Mar de noche', colors: ['#0b2239', '#1f7a8c', '#4fb3bf', '#e8a33d', '#e4572e'] },
  { name: 'Agave', colors: ['#eaf4ee', '#1f6b52', '#7fb69a', '#d9a441', '#24424a'] },
  { name: 'Jacaranda', colors: ['#241540', '#9b7bd8', '#d6b4ee', '#6a45b8', '#eb9cc0'] },
  { name: 'Talavera', colors: ['#f4f7fb', '#1f4e9e', '#f2b632', '#6fa3dc', '#c8502b'] },
  { name: 'Neón', colors: ['#12082b', '#ff2a6d', '#05b8cc', '#8a4fff', '#e8b90f'] },
  { name: 'Barro', colors: ['#f7ede2', '#b5532c', '#e0a070', '#6b3a24', '#7c8a5c'] },
  { name: 'Nieve de limón', colors: ['#eefaf0', '#4f9d4a', '#c5dc5a', '#f2796b', '#264653'] },
  { name: 'Grafito', colors: ['#1c1c1f', '#6b6f76', '#a9adb3', '#d94f30'] },
  { name: 'Papel', colors: ['#faf6ee', '#2c2c2a', '#b08d57', '#8c8577', '#c1440e'] },
];

// Una obra nueva nace con color: la primera paleta que no estén usando las demás. Grafito y Papel sólo si las eliges.
export function freshPalette(projects = []) {
  const ready = PALETTES.slice(0, 9), used = projects.map(project => (project.palette || []).join());
  return [...(ready.find(item => !used.includes(item.colors.join())) || ready[projects.length % ready.length]).colors];
}

export const IDEA_KINDS = { text: 'Nota', photo: 'Foto', voice: 'Nota de voz', link: 'Enlace', file: 'Archivo' };

export const COLLABORATOR_ROLES = ['Producción', 'Fotografía', 'Diseño', 'Mezcla', 'Dirección', 'Música', 'Voz', 'Montaje', 'Otra'];

const DAY = 86400000;

export function dayOffset(base, offset) {
  const date = new Date(`${base}T12:00:00`);
  date.setDate(date.getDate() + offset);
  return date.toISOString().slice(0, 10);
}

export function initials(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '·').slice(0, 2)).toLocaleUpperCase('es-MX');
}

export function cleanPalette(text) {
  const colors = parsePalette(text).map(color => color.startsWith('#') ? color : `#${color}`).slice(0, 6);
  return validatePalette(colors) ? colors : null;
}

export function normalizeLink(text) {
  const value = String(text || '').trim();
  if (!value) return '';
  try {
    const url = new URL(/^[a-z][a-z\d+.-]*:/i.test(value) ? value : `https://${value}`);
    return ['http:', 'https:'].includes(url.protocol) && url.hostname.includes('.') ? url.href : '';
  } catch { return ''; }
}

export function relativeTime(at, now = new Date()) {
  if (!at) return '';
  const start = day => new Date(day.getFullYear(), day.getMonth(), day.getDate()).getTime();
  const days = Math.round((start(now) - start(new Date(at))) / DAY);
  if (days <= 0) return tr('hoy');
  if (days === 1) return tr('ayer');
  if (days < 7) return tr('hace {n} días', { n: days });
  if (days < 14) return tr('hace una semana');
  if (days < 60) return tr('hace {n} semanas', { n: Math.round(days / 7) });
  return tr('hace {n} meses', { n: Math.round(days / 30) });
}

export const ideaWorks = idea => Array.isArray(idea.projectIds) ? idea.projectIds : [];
export const looseIdeas = space => space.ideas.filter(idea => !ideaWorks(idea).length);
export const projectIdeas = (space, projectId) => space.ideas.filter(idea => ideaWorks(idea).includes(projectId));
export const openProjects = space => space.projects.filter(project => !project.closedAt);
export const closedProjects = space => space.projects.filter(project => project.closedAt);

// Lo importante: pendientes sin terminar, primero los marcados, luego por fecha. Sólo unos pocos.
export function importantTasks(tasks, limit = 3) {
  return tasks.filter(task => !task.done).sort((a, b) =>
    Number(Boolean(b.important)) - Number(Boolean(a.important)) || (a.due || '9999').localeCompare(b.due || '9999')).slice(0, limit);
}

// Dónde te quedaste: lo último que tocaste en la obra, más la nota que dejaste para retomar.
export function lastStop(space, projectId) {
  const rows = [
    ...space.tasks.filter(task => task.projectId === projectId).map(item => ({ type: 'task', label: item.done ? tr('Terminaste') : tr('Trabajabas en'), title: item.title, at: item.updatedAt, id: item.id })),
    ...projectIdeas(space, projectId).map(item => ({ type: 'idea', label: tr('Guardaste: {kind}', { kind: tr(IDEA_KINDS[item.kind] || 'Idea').toLocaleLowerCase() }), title: ideaTitle(item), at: item.updatedAt, id: item.id })),
    ...space.documents.filter(doc => doc.projectId === projectId).map(item => ({ type: 'document', label: tr('Escribías'), title: item.title || tr('Documento sin título'), at: item.updatedAt, id: item.id })),
    ...space.versions.filter(version => version.projectId === projectId).map(item => ({ type: 'version', label: tr('Subiste una versión'), title: item.file?.name || item.note, at: item.createdAt, id: item.id })),
  ].filter(row => row.at).sort((a, b) => b.at.localeCompare(a.at));
  return rows[0] || null;
}

export function ideaTitle(idea) {
  if (idea.text?.trim()) return idea.text.trim().split('\n')[0].slice(0, 140);
  if (idea.file?.name) return idea.file.name;
  if (idea.link) { try { return new URL(idea.link).hostname.replace(/^www\./, ''); } catch { return idea.link; } }
  return IDEA_KINDS[idea.kind] || 'Idea';
}

export function newIdea({ text = '', link = '', file = null, kind, projectId = '' }, now = new Date()) {
  const at = now.toISOString();
  const cleanLink = normalizeLink(link);
  const type = kind || (file ? (file.type?.startsWith('image/') ? 'photo' : file.type?.startsWith('audio/') ? 'voice' : 'file') : cleanLink ? 'link' : 'text');
  if (!text.trim() && !file && !cleanLink) throw Error('Escribe la idea o adjunta algo.');
  if (link.trim() && !cleanLink) throw Error('Ese enlace no parece válido.');
  return { id: crypto.randomUUID(), kind: type, text: text.trim().slice(0, 2000), link: cleanLink,
    ...(file && { file: { name: file.name, size: file.size, type: file.type } }),
    projectIds: projectId ? [projectId] : [], createdAt: at, updatedAt: at };
}

export function calendarRows(space, projectId) {
  const tasks = space.tasks.filter(task => task.projectId === projectId);
  const project = space.projects.find(item => item.id === projectId);
  const who = task => task.personId && (space.collaborators || []).find(person => person.id === task.personId && !['declined', 'left'].includes(person.status))?.name;
  const rows = tasks.map(task => ({ ...task, subject: who(task) || '', project_id: projectId, responsible_id: 'artist', state: task.done ? 'published' : 'in_progress',
    due_at: task.due || null, due_has_time: false, done_at: task.done ? task.updatedAt : null }));
  const events = rows.filter(task => task.due_at && !task.done).map(task => ({ id: task.id, project_id: projectId, deliverable_id: task.id, title: task.title, starts_at: `${task.due_at}T18:00:00.000Z`, kind: 'deadline' }));
  if (project?.releaseOn) events.push({ id: `release-${projectId}`, project_id: projectId, title: `Lanzamiento · ${project.title}`, starts_at: `${project.releaseOn}T18:00:00.000Z`, kind: 'milestone' });
  return { tasks: rows, events, areas: [], members: [] };
}

// La canción de ejemplo de la demo, por secciones (ver sampleWav). En las mezclas, la batería se va en el segundo `drop`.
const DEMO_SONG = [
  { notes: [220, 277], seconds: 12, voice: false, synth: true },
  { notes: [220, 277, 330, 277], seconds: 24, synth: true },
  { notes: [330, 392, 440, 392], seconds: 24, synth: true },
];
const mixSong = drop => [
  { notes: [247, 311], seconds: 16, voice: false, synth: true },
  { notes: [247, 311, 370, 311], seconds: drop, drums: true },
  { notes: [370, 415, 494, 415], seconds: 12 },
  { notes: [311, 370, 415, 370], seconds: 46 - drop, synth: true, drums: true },
  { notes: [247, 311], seconds: 16, voice: false, synth: true },
];
const moments = list => list.map(([at, label]) => ({ id: crypto.randomUUID(), at, label: tr(label) }));

const text = value => ({ type: 'doc', content: value.map(line => ({ type: 'paragraph', ...(line && { content: [{ type: 'text', text: line }] }) })) });

// Espacio real de una cuenta: empieza vacío (sin ejemplos) y ya en la última forma, para no pasar por las mejoras de la demo.
export function blankArtistSpace({ name = '', discipline = '' } = {}) {
  return {
    revision: 0,
    seed: 5,
    profile: { alias: name || '', discipline: discipline || 'music', imageId: '' },
    projects: [], tasks: [], ideas: [], documents: [], versions: [], collaborators: [], pieces: [], decisions: [],
  };
}

export function seedArtistSpace({ name = '', discipline = '' } = {}, today = new Date().toISOString().slice(0, 10)) {
  const at = offset => new Date(new Date(`${today}T12:00:00`).getTime() - offset * DAY).toISOString();
  const music = !discipline || discipline === 'music';
  const main = crypto.randomUUID();
  const second = crypto.randomUUID();
  const ana = crypto.randomUUID(), diego = crypto.randomUUID();
  const projects = music ? [
    { id: main, title: tr('Ciudad de madrugada'), format: 'Álbum', accent: 'carmin', palette: ['#4B1528', '#BA7517', '#2C2C2A'],
      concept: tr('La ciudad cuando todos duermen: calles vacías, luces de sodio y la voz muy cerca, casi hablada.'),
      resumeNote: tr('Menos instrumentos en el coro; la voz entra después de dos compases.'), releaseOn: dayOffset(today, 60), createdAt: at(40) },
    { id: second, title: tr('Retratos'), format: 'Videoclip', accent: 'indigo', palette: ['#33407A', '#E6F1FB'],
      concept: tr('Un video de una sola toma, con amigos frente a la cámara.'), resumeNote: '', createdAt: at(12) },
  ] : [
    { id: main, title: tr('Primera obra'), format: 'Otra', accent: 'tinta', palette: [], concept: '', resumeNote: '', createdAt: at(3) },
    { id: second, title: tr('Ideas para después'), format: 'Otra', accent: 'olivo', palette: [], concept: '', resumeNote: '', createdAt: at(2) },
  ];
  const task = (projectId, title, due, extra = {}) => ({ id: crypto.randomUUID(), projectId, title, due: due === null ? '' : dayOffset(today, due), notes: '', done: false, important: false, updatedAt: at(extra.ago ?? 8), log: [], ...extra });
  const seeded = {
    revision: 0,
    seed: 5,
    profile: { alias: name || 'Lumbre', discipline: discipline || 'music', imageId: '' },
    projects,
    tasks: music ? [
      task(main, tr('Probar otra toma del coro'), 0, { important: true, ago: 6, notes: tr('Graba una toma con menos instrumentos y elige cuál seguir trabajando.') }),
      task(main, tr('Cerrar la mezcla de «Sodio»'), 4),
      task(main, tr('Sesión de fotos para la portada'), 7, { notes: tr('Con Ana, en el centro, de noche.') }),
      task(main, tr('Escribir la letra de «Farol»'), null, { ago: 20 }),
      task(second, tr('Elegir a quién invitar'), 5, { ago: 10 }),
    ] : [task(main, tr('Escribir de qué trata la obra'), 2, { ago: 1 })],
    ideas: music ? [
      { id: crypto.randomUUID(), kind: 'text', text: tr('Volvemos a lugares donde nunca estuvimos.'), link: '', projectIds: [], createdAt: at(2), updatedAt: at(2) },
      { id: crypto.randomUUID(), kind: 'text', text: tr('Dejar dos compases antes de que entre la voz.'), link: '', projectIds: [main], createdAt: at(7), updatedAt: at(7) },
      { id: crypto.randomUUID(), kind: 'link', text: tr('Luz de farol para la portada'), link: tr('https://es.wikipedia.org/wiki/L%C3%A1mpara_de_vapor_de_sodio'), projectIds: [main], createdAt: at(9), updatedAt: at(9) },
      { id: crypto.randomUUID(), kind: 'voice', text: tr('Melodía para el puente'), link: '', projectIds: [main], createdAt: at(10), updatedAt: at(10), sample: { notes: [392, 440, 523, 440, 392, 330], seconds: 8 }, file: { name: tr('Nota de voz 23.14.wav'), size: 352800, type: 'audio/wav' } },
      { id: crypto.randomUUID(), kind: 'voice', text: tr('Tarareo en el camión'), link: '', projectIds: [], createdAt: at(1), updatedAt: at(1), sample: { notes: [294, 349, 440, 349], seconds: 5 }, file: { name: tr('Nota de voz 07.52.wav'), size: 220500, type: 'audio/wav' } },
      { id: crypto.randomUUID(), kind: 'link', text: tr('Paleta de la ciudad de noche'), link: tr('https://es.wikipedia.org/wiki/Contaminaci%C3%B3n_lum%C3%ADnica'), projectIds: [], createdAt: at(3), updatedAt: at(3) },
    ] : [{ id: crypto.randomUUID(), kind: 'text', text: tr('Una idea suelta, para decidir después a qué obra pertenece.'), link: '', projectIds: [], createdAt: at(1), updatedAt: at(1) }],
    documents: music ? [
      { id: crypto.randomUUID(), projectId: main, title: tr('Concepto del álbum'), updatedAt: at(15), content: text([tr('Nueve canciones que pasan entre la medianoche y el amanecer.'), '', tr('Sonido: voz cercana, sintetizadores tibios, poca batería.'), '', tr('Nada de coros grandes: todo tiene que sonar a cuarto pequeño.')]) },
      { id: crypto.randomUUID(), projectId: main, title: tr('Dirección de portada'), by: ana, updatedAt: at(11), content: text([tr('Foto real, de noche, con la luz naranja del alumbrado.'), tr('Tipografía sencilla; el título en minúsculas.')]) },
    ] : [],
    versions: music ? [
      { id: crypto.randomUUID(), projectId: main, note: tr('Primera maqueta: voz y piano.'), by: '', createdAt: at(20), sample: { sections: DEMO_SONG }, moments: moments([[0, 'Piano solo'], [12, 'Entra la voz'], [36, 'Coro']]), file: { name: tr('Sodio · maqueta.wav'), size: 1323044, type: 'audio/wav' } },
      { id: crypto.randomUUID(), projectId: main, note: tr('Batería más suave y la voz más cerca.'), by: diego, createdAt: at(14), sample: { sections: mixSong(24) }, moments: moments([[0, 'Intro'], [16, 'Entra la voz'], [40, 'Se va la batería'], [52, 'Sintetizador nuevo'], [72, 'Final']]), file: { name: tr('Sodio · mezcla 1.wav'), size: 1984544, type: 'audio/wav' } },
      { id: crypto.randomUUID(), projectId: main, note: tr('La batería se va más tarde; sin reverb en el coro.'), by: diego, createdAt: at(8), sample: { sections: mixSong(28) }, moments: moments([[0, 'Intro'], [16, 'Entra la voz'], [44, 'Se va la batería'], [56, 'Sintetizador nuevo'], [74, 'Final']]), file: { name: tr('Sodio · mezcla 2.wav'), size: 1984544, type: 'audio/wav' },
        comments: [
          { id: crypto.randomUUID(), by: ana, text: tr('Este silencio es mi parte favorita. Quiero usarlo en el video de la portada.'), at: 44, createdAt: at(7) },
          { id: crypto.randomUUID(), by: '', text: tr('Sí, úsalo para el video.'), at: null, createdAt: at(6.5) },
          { id: crypto.randomUUID(), by: diego, text: tr('¿Te late que el sinte entre un compás antes?'), at: 56, createdAt: at(6) },
        ] },
    ] : [],
    collaborators: music ? [
      { id: ana, projectId: main, name: tr('Ana Ruiz'), gbaId: '@ana.ruiz', role: 'Fotografía', note: tr('Fotos de la portada y del cuadernillo.'), access: 'comment', status: 'active', contact: '' },
      { id: diego, projectId: main, name: tr('Diego Paz'), gbaId: '@diegopaz', role: 'Mezcla', note: tr('Mezcla de «Sodio» y «Farol».'), access: 'edit', status: 'active', contact: '' },
      { id: crypto.randomUUID(), projectId: main, name: tr('Mar Soto'), gbaId: '@marsoto', role: 'Diseño', note: tr('Tipografía y cuadernillo.'), access: 'view', status: 'invited', contact: '' },
    ] : [],
    // Piezas que se arman en Ultramar con lo que ya tiene la obra: una lista y otra a la que se le está dando forma.
    pieces: music ? [
      { id: crypto.randomUUID(), projectId: main, template: 'poster', status: 'shaping', createdAt: at(2), updatedAt: at(1), readyAt: null },
      { id: crypto.randomUUID(), projectId: main, template: 'post', status: 'ready', createdAt: at(6), updatedAt: at(5), readyAt: at(5) },
    ] : [],
  };
  // La obra de ejemplo ya eligió su última mezcla.
  const mix = seeded.versions.at(-1);
  if (mix) seeded.projects = seeded.projects.map(project => project.id === mix.projectId ? { ...project, currentVersionId: mix.id } : project);
  return sampleTeamwork({ ...seeded, decisions: sampleDecisions(seeded) });
}

// Trabajo en equipo de ejemplo: a Ana y a Diego les toca un pendiente y ya hablaron de él. Una demo guardada lo recibe una
// sola vez y sólo en pendientes que siguen ahí, sin terminar y sin persona.
function sampleTeamwork(space) {
  if (space.teamwork) return space;
  const person = name => space.collaborators.find(item => item.name === tr(name) && item.status === 'active');
  const [ana, diego] = [person('Ana Ruiz'), person('Diego Paz')];
  const at = hours => new Date(Date.now() - hours * 3600000).toISOString();
  const give = (title, who, comments) => task => who && task.title === tr(title) && task.projectId === who.projectId && !task.done && task.personId === undefined
    ? { ...task, personId: who.id, comments: comments.map(([by, text, hours]) => ({ id: crypto.randomUUID(), by, text: tr(text), at: null, createdAt: at(hours) })) } : task;
  const tasks = space.tasks
    .map(give('Sesión de fotos para la portada', ana, [['', 'Me gustaría la luz naranja de los faroles, sin flash.', 50], [ana?.id, 'Va. Encontré dos calles que quedan perfectas. ¿Nos vemos a las nueve o más tarde?', 5]]))
    .map(give('Cerrar la mezcla de «Sodio»', diego, [[diego?.id, 'Ya casi. Me falta bajar el bajo en el coro.', 30], ['', 'Perfecto, así déjalo.', 28]]));
  return { ...space, teamwork: 1, tasks };
}

// Decisiones de ejemplo. Se reconocen por el audio de ejemplo, que ninguna obra real tiene.
function sampleDecisions(space) {
  const mixes = space.versions.filter(version => version.sample).sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const last = mixes[mixes.length - 1];
  if (!last) return [];
  const first = mixes[0];
  return [
    newDecision({ kind: 'version', projectId: last.projectId, version: last, number: versionNumber(space, last), why: tr('El silencio dura más y el coro se siente más solo.') }, last.createdAt),
    newDecision({ kind: 'concept', projectId: first.projectId, before: tr('Canciones para salir de noche con amigos.'), why: tr('Las letras hablan de estar solo; la fiesta no les quedaba.') }, first.createdAt),
  ];
}

export const ACCESS = {
  edit: { label: 'Puede editar', text: 'Escribe documentos, sube versiones y marca pendientes.' },
  comment: { label: 'Puede comentar', text: 'Ve toda la obra y deja comentarios.' },
  view: { label: 'Sólo ver', text: 'Mira la obra. Sólo marca y comenta lo que le toca.' },
};

// Lo que cada colaborador ha aportado a una obra: versiones y documentos con su nombre.
export function contributions(space, personId) {
  if (!personId) return [];
  return [
    ...space.versions.filter(item => item.by === personId).map(item => ({ id: item.id, text: tr('Subió «{name}»', { name: item.file?.name || tr('una versión') }), at: item.createdAt })),
    ...space.documents.filter(item => item.by === personId).map(item => ({ id: item.id, text: tr('Escribió «{name}»', { name: item.title || tr('un documento') }), at: item.updatedAt })),
  ].sort((a, b) => b.at.localeCompare(a.at));
}

// Una demo guardada con los ejemplos anteriores recibe los nuevos (versiones, notas de voz, accesos) sin perder lo que hizo la persona.
export function upgradeArtistSpace(saved, today) {
  if (!saved) return saved;
  const fifth = (saved.seed || 1) >= 5 && Array.isArray(saved.pieces) ? saved : upgradeThroughFifth(saved, today);
  // Las decisiones de ejemplo sólo llegan a la demo: una cuenta real no tiene versiones de muestra y se queda igual.
  if (!fifth.versions.some(version => version.sample)) return fifth;
  return sampleTeamwork(Array.isArray(fifth.decisions) ? fifth : { ...fifth, decisions: sampleDecisions(fifth) });
}

function upgradeThroughFifth(saved, today) {
  // Una demo que ya pasó a la cuarta vuelta sin comentarios (porque estaba en otro idioma) también los recibe.
  const fourth = (saved.seed || 1) >= 4 && saved.versions.some(version => version.comments) ? saved : upgradeToFourthSeed(saved, today);
  return upgradeToFifthSeed(fourth, today);
}

// Quinta vuelta: las piezas de Ultramar. La obra de ejemplo recibe las suyas si sigue ahí (se reconoce por su nombre).
function upgradeToFifthSeed(space, today) {
  const fresh = seedArtistSpace({ name: space.profile?.alias, discipline: space.profile?.discipline }, today);
  const work = new Map(fresh.projects.map(project => [project.id, space.projects.find(item => item.title === project.title)?.id]));
  const pieces = Array.isArray(space.pieces) ? space.pieces : fresh.pieces.filter(piece => work.get(piece.projectId)).map(piece => ({ ...piece, projectId: work.get(piece.projectId) }));
  return { ...space, seed: 5, pieces };
}

function upgradeToFourthSeed(saved, today) {
  const third = (saved.seed || 1) < 3 ? upgradeToThirdSeed(saved, today) : saved;
  // Cuarta vuelta: la mezcla de ejemplo trae comentarios de los colaboradores, con su nombre en el espacio guardado.
  // Se reconoce por su audio de ejemplo, que no cambia con el idioma; los nombres sí cambian.
  const fresh = seedArtistSpace({ name: third.profile?.alias, discipline: third.profile?.discipline }, today);
  const people = new Map(fresh.collaborators.map(person => [person.id, third.collaborators.find(item => item.name === person.name)?.id]));
  const versions = third.versions.map(version => {
    const match = version.sample && !version.comments && fresh.versions.find(item => item.comments && JSON.stringify(item.sample) === JSON.stringify(version.sample));
    if (!match) return version;
    const comments = match.comments.filter(comment => !comment.by || people.get(comment.by)).map(comment => ({ ...comment, by: comment.by ? people.get(comment.by) : '' }));
    return { ...version, comments };
  });
  return { ...third, seed: 4, versions };
}

function upgradeToThirdSeed(saved, today) {
  const space = (saved.seed || 1) < 2 ? upgradeToSecondSeed(saved, today) : saved;
  // Tercera vuelta: las versiones de ejemplo pasan a ser canciones con momentos y se repara el texto de ejemplo dañado.
  const fresh = seedArtistSpace({ name: space.profile?.alias, discipline: space.profile?.discipline }, today);
  const versions = space.versions.map(version => {
    const match = version.sample && !version.moments && fresh.versions.find(item => item.file.name === version.file?.name);
    return match ? { ...version, sample: match.sample, moments: match.moments, file: { ...version.file, size: match.file.size } } : version;
  });
  const documents = space.documents.map(doc => {
    const broken = /"text":"(tr\(|\))/.test(JSON.stringify(doc.content || ''));
    const match = broken && fresh.documents.find(item => item.title === doc.title);
    return match ? { ...doc, content: match.content } : doc;
  });
  return { ...space, seed: 3, versions, documents };
}

function upgradeToSecondSeed(saved, today) {
  const fresh = seedArtistSpace({ name: saved.profile?.alias, discipline: saved.profile?.discipline }, today);
  const work = new Map(fresh.projects.map(project => [project.id, saved.projects.find(item => item.title === project.title)?.id]));
  const people = new Map();
  const collaborators = saved.collaborators.map(person => {
    const match = fresh.collaborators.find(item => item.name === person.name && work.get(item.projectId) === person.projectId);
    if (!match) return { access: 'view', status: 'active', ...person };
    people.set(match.id, person.id);
    return { ...person, gbaId: person.gbaId || match.gbaId, access: person.access || match.access, status: person.status || match.status };
  });
  for (const person of fresh.collaborators) {
    if (!people.has(person.id) && work.get(person.projectId)) { people.set(person.id, person.id); collaborators.push({ ...person, projectId: work.get(person.projectId) }); }
  }
  const versions = saved.versions.length ? saved.versions : fresh.versions.filter(item => work.get(item.projectId))
    .map(item => ({ ...item, projectId: work.get(item.projectId), by: people.get(item.by) || '' }));
  const known = new Set(saved.ideas.map(idea => idea.text));
  const ideas = [...saved.ideas, ...fresh.ideas.filter(idea => !known.has(idea.text) && idea.projectIds.every(id => work.get(id)))
    .map(idea => ({ ...idea, projectIds: idea.projectIds.map(id => work.get(id)) }))];
  const documents = saved.documents.map(doc => {
    const match = fresh.documents.find(item => item.title === doc.title && item.by);
    return match && !doc.by ? { ...doc, by: people.get(match.by) || '' } : doc;
  });
  return { ...saved, seed: 2, collaborators, versions, ideas, documents };
}

// Decisiones: qué elegiste en una obra y por qué. Sólo se guardan si escribes la razón. El número y el nombre de la versión
// se copian, para que la decisión se siga entendiendo aunque después haya más versiones.
export const WHY_LIMIT = 280;
export function versionNumber(space, version) {
  return space.versions.filter(item => item.projectId === version.projectId).sort((a, b) => a.createdAt.localeCompare(b.createdAt)).findIndex(item => item.id === version.id) + 1;
}
export function newDecision({ kind, projectId, why, version = null, number = 0, before = '' }, at = new Date().toISOString()) {
  const reason = String(why || '').trim().slice(0, WHY_LIMIT);
  if (!reason) return null;
  return { id: crypto.randomUUID(), projectId, kind, why: reason, at, ...(kind === 'version' ? { versionId: version.id, number, name: version.file?.name || '' } : { before }) };
}
export const projectDecisions = (space, projectId) => (space.decisions || []).filter(item => item.projectId === projectId).sort((a, b) => b.at.localeCompare(a.at));
// Cambiar el concepto pide una razón sólo si había uno antes: escribirlo por primera vez no es cambiar de rumbo.
export const conceptChanged = (before, after) => Boolean((before || '').trim() && (after || '').trim() && before.trim() !== after.trim());

// Momentos: marcas con nombre en el tiempo de una versión («Se va la batería» en 0:44). Juntas cuentan el viaje de la
// canción y permiten comparar versiones. `at` va en segundos enteros; un momento nuevo en el mismo segundo reemplaza al anterior.
export const sortMoments = list => [...(list || [])].sort((a, b) => a.at - b.at);
export function addMoment(list, at, label) {
  const name = String(label || '').trim().slice(0, 60);
  if (!name) return sortMoments(list);
  const second = Math.max(0, Math.round(Number(at) || 0));
  return sortMoments([...(list || []).filter(item => item.at !== second), { id: crypto.randomUUID(), at: second, label: name }]);
}
export const removeMoment = (list, id) => (list || []).filter(item => item.id !== id);
export function momentIndexAt(list, time) {
  let index = -1;
  sortMoments(list).forEach((item, position) => { if (item.at <= time + 0.25) index = position; });
  return index;
}
// Una versión nueva hereda los momentos de la que seguía: casi siempre la canción conserva su forma.
export const carryMoments = list => sortMoments(list).map(item => ({ ...item, id: crypto.randomUUID() }));

// Comentarios en una versión: quién, qué y, si es audio, en qué segundo («en 0:44»). Los deja el artista o un
// colaborador que puede comentar o editar; quien sólo ve, no comenta.
export function addComment(list, { by = '', text, at = null, now }) {
  const body = String(text || '').trim().slice(0, 500);
  if (!body) return list || [];
  return [...(list || []), { id: crypto.randomUUID(), by, text: body, at: Number.isFinite(at) ? Math.max(0, Math.round(at)) : null, createdAt: now }];
}
export const removeComment = (list, id) => (list || []).filter(item => item.id !== id);
export const canComment = (space, personId) => !personId || ['edit', 'comment'].includes((space.collaborators || space.people).find(person => person.id === personId && person.status === 'active')?.access);
