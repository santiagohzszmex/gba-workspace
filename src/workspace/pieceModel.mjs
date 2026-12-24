// Piezas de una obra: lo que se le da forma en Ultramar (portada para redes, cartel, cuadernillo…). Ultramar recibe lo
// que la obra ya tiene —portada, título, paleta, fecha y créditos— y aquí se ve cuándo quedó lista (ver pieceLink.mjs). Sin DOM.
import { COLLABORATOR_ROLES } from './artistModel.mjs';
import { tr } from './i18n.mjs';

// `ratio`: ancho / alto de la pieza. `uses`: lo que Ultramar toma de la obra para armarla.
export const PIECE_TEMPLATES = {
  post: { name: 'Portada para redes', detail: 'Cuadrada, para anunciar la obra.', ratio: 1, uses: ['cover', 'title', 'palette'] },
  story: { name: 'Historia del estreno', detail: 'Vertical, con la cuenta para el lanzamiento.', ratio: 9 / 16, uses: ['cover', 'title', 'date'] },
  poster: { name: 'Cartel', detail: 'Para la presentación: se imprime o se comparte.', ratio: 3 / 4, uses: ['title', 'palette', 'date', 'cover'] },
  booklet: { name: 'Cuadernillo', detail: 'Portada y créditos de quienes colaboraron.', ratio: 10 / 7, uses: ['cover', 'title', 'credits'] },
  press: { name: 'Hoja de prensa', detail: 'Una página con el concepto, los créditos y tu contacto.', ratio: 8.5 / 11, uses: ['title', 'concept', 'credits', 'cover'] },
};

const ORDER = {
  music: ['post', 'story', 'poster', 'booklet', 'press'],
  moving: ['poster', 'story', 'post', 'press'],
  photo: ['poster', 'booklet', 'post', 'press'],
  book: ['post', 'poster', 'press', 'booklet'],
  other: ['post', 'poster', 'story', 'press'],
};
const FAMILY = { Sencillo: 'music', EP: 'music', 'Álbum': 'music', Videoclip: 'moving', Serie: 'moving', Cortometraje: 'moving', 'Animación': 'moving', 'Colección fotográfica': 'photo', Libro: 'book' };

// Las piezas que tienen sentido para el tipo de obra, en el orden en que suelen hacerse.
export const templatesFor = project => ORDER[FAMILY[project?.format] || 'other'];

// Créditos de la obra: quienes aceptaron colaborar, juntos por función y en el orden de las funciones. Una invitación
// sin aceptar todavía no aparece en una pieza.
export function pieceCredits(space, projectId) {
  const people = space.collaborators.filter(person => person.projectId === projectId && !['invited', 'declined'].includes(person.status));
  return COLLABORATOR_ROLES.map(role => ({ role, names: people.filter(person => (person.role || 'Otra') === role).map(person => person.name) }))
    .filter(row => row.names.length);
}

// Qué recibe Ultramar para una pieza y qué falta. Lo que falta no impide empezar: Ultramar usa el color de la obra.
export function pieceIngredients(space, project, template) {
  const credits = pieceCredits(space, project.id);
  const people = credits.reduce((sum, row) => sum + row.names.length, 0);
  const all = {
    // Ultramar todavía no guarda en la cuenta diseños con fotos: la portada no viaja.
    cover: project.coverId ? { ok: false, text: tr('La foto de portada la agregas en Ultramar.') } : { ok: false, text: tr('Sin portada: se usa el color de la obra.') },
    title: { ok: true, text: tr('Título: «{title}»', { title: project.title }) },
    palette: project.palette?.length ? { ok: true, text: tr(project.palette.length === 1 ? 'Paleta de 1 color' : 'Paleta de {n} colores', { n: project.palette.length }) } : { ok: false, text: tr('Sin paleta: se usa el color de la obra.') },
    date: project.releaseOn ? { ok: true, text: tr('Fecha de lanzamiento') } : { ok: false, text: tr('Sin fecha de lanzamiento.') },
    concept: project.concept?.trim() ? { ok: true, text: tr('De qué trata la obra') } : { ok: false, text: tr('Sin concepto: escríbelo en Inicio.') },
    credits: people ? { ok: true, text: tr(people === 1 ? 'Créditos de 1 colaborador' : 'Créditos de {n} colaboradores', { n: people }) } : { ok: false, text: tr('Sin colaboradores todavía.') },
  };
  return (PIECE_TEMPLATES[template]?.uses || []).map(key => ({ key, ...all[key] }));
}

// Una pieza nace «en Ultramar» (le estás dando forma) y pasa a «lista» cuando la exportas.
export function newPiece(projectId, template, now = new Date().toISOString()) {
  if (!PIECE_TEMPLATES[template]) throw Error('Esa pieza no existe.');
  return { id: crypto.randomUUID(), projectId, template, status: 'shaping', createdAt: now, updatedAt: now, readyAt: null };
}
export const finishPiece = (piece, now = new Date().toISOString()) => ({ ...piece, status: 'ready', updatedAt: now, readyAt: now });
export const reopenPiece = (piece, now = new Date().toISOString()) => ({ ...piece, status: 'shaping', updatedAt: now });

export const projectPieces = (space, projectId) => (space.pieces || []).filter(piece => piece.projectId === projectId)
  .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

// Días para el lanzamiento, para la historia del estreno. `null` si no hay fecha.
export function daysToRelease(project, today = new Date()) {
  if (!project?.releaseOn) return null;
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  return Math.round((new Date(`${project.releaseOn}T00:00:00`) - start) / 86400000);
}
