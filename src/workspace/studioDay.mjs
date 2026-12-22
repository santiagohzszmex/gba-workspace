import { calendarDay } from './calendarModel.mjs';
import { canReviewTask, taskIsMine } from './documentModel.js';
import { deadlineInstant, deadlineStatus, deliveryGroup } from './deadlines.mjs';
import { homeFocus, homeSummary } from './homeModel.mjs';

// Inicio de una producción de estudio: dónde va cada pieza, quién la tiene y cuánto lleva esperando. Sólo reglas.

export const STAGES = ['En proceso', 'Revisa el área', 'Revisa QA', 'Aprobación final', 'Publicada'];
const STAGE_OF = { review: 1, area_approved: 2, in_qa: 2, qa_approved: 3, published: 4 };
const real = task => task.state === 'blocked' ? task.blocked_from : task.state;
export const stageOf = task => STAGE_OF[real(task)] || 0;

// Cada paso queda en el registro; quien no puede leerlo usa la fecha de la última entrega, que sólo vale para la revisión del área.
const STEPS = new Set(['version.submit', 'task.transition', 'publication.approve', 'qa.release']);
const latest = (rows, key) => rows.reduce((last, row) => row[key] && (!last || +new Date(row[key]) > +new Date(last)) ? row[key] : last, null);
export const submittedAt = (task, data) => latest((data.versions || []).filter(row => row.deliverable_id === task.id), 'created_at');
export function waitingSince(task, data) {
  if (!stageOf(task)) return null;
  const step = latest((data.audit || []).filter(row => row.deliverable_id === task.id && STEPS.has(row.action)), 'created_at');
  return step || (task.state === 'review' ? submittedAt(task, data) : null);
}

export const dueDay = task => task.due_at ? calendarDay(deadlineInstant(task.due_at)) : null;
const isLate = (task, now) => deliveryGroup(task) === 'pending' && deadlineStatus(task, now).key === 'late';

// Una fila por pieza. turn: 'review' (te toca revisarla), 'work' (te toca hacerla), 'assign' (falta asignarla y tú puedes) o null.
export function studioPieces({ data, projectId, actorId, sections, now = new Date() }) {
  const today = calendarDay(now), has = id => sections.includes(id);
  const areas = new Map((data.areas || []).map(area => [area.id, area]));
  return (data.tasks || []).filter(task => task.project_id === projectId && task.state !== 'archived').map(task => {
    const permissions = data.taskPermissions?.[task.id] || {}, mine = taskIsMine(task, actorId), stage = stageOf(task);
    const turn = has('reviews') && !mine && canReviewTask(task, permissions, areas.get(task.area_id)) ? 'review'
      : has('work') && mine && (!stage || task.qa_blocked) ? 'work'
      : has('assignments') && task.state === 'pending' && !task.responsible_id && permissions['task.assign'] ? 'assign' : null;
    const since = waitingSince(task, data), due = dueDay(task);
    return { task, stage, turn, late: isLate(task, now), area: areas.get(task.area_id)?.name || '', person: task.responsible_id || null,
      waited: since ? Math.max(0, today - calendarDay(since)) : null, since, due, over: due == null ? null : today - due };
  }).sort(byTurn);
}
const rank = piece => piece.turn === 'review' ? 0 : piece.turn ? 1 : piece.late ? 2 : piece.stage === 4 ? 4 : 3;
const time = value => value ? +new Date(value) : Infinity;
const byTurn = (a, b) => rank(a) - rank(b) || (a.turn === 'review' ? time(a.since) - time(b.since) : 0) || (a.due ?? Infinity) - (b.due ?? Infinity) || String(a.task.title || '').localeCompare(String(b.task.title || ''), 'es');

// La frase de arriba. Lo que te detiene a ti va primero; luego lo que espera tu revisión; luego lo que va tarde en el equipo.
export function studioOpening({ data, projectId, actorId, sections, coordinates, pieces, now = new Date() }) {
  const has = id => sections.includes(id), none = { total: 0, rows: [] }, all = homeSummary(data, projectId, actorId, { limit: Infinity });
  const summary = { mine: has('work') ? all.mine : none, reviews: has('reviews') ? all.reviews : none, unassigned: has('assignments') ? all.unassigned : none };
  const focus = homeFocus(summary, now), reviews = pieces.filter(piece => piece.turn === 'review');
  const late = coordinates ? pieces.filter(piece => piece.late && piece.turn !== 'work') : [];
  const counts = { reviews: reviews.length, late: late.length, unassigned: summary.unassigned.total, mine: summary.mine.total };
  if (focus?.kind === 'review') return { kind: 'review', piece: reviews[0], section: 'reviews', late, counts };
  if (late.length && !['fix', 'late', 'soon'].includes(focus?.kind)) return { kind: 'team', piece: late[0], section: 'assignments', late, counts };
  if (!focus) return { kind: 'calm', late, counts, next: all.upcoming.rows.find(task => dueDay(task) >= calendarDay(now)) || null };
  return { kind: focus.kind, piece: pieces.find(piece => piece.task.id === focus.task.id), section: focus.section, late, counts };
}

// A quién se le puede recordar: va tarde, es de alguien más, puedes comentar ahí y hoy todavía no le escribes.
export function toRemind({ late, data, actorId, now = new Date() }) {
  const today = calendarDay(now);
  return late.filter(({ task }) => task.responsible_id && !taskIsMine(task, actorId) && data.taskPermissions?.[task.id]?.['content.comment']
    && !(data.comments || []).some(row => row.deliverable_id === task.id && row.actor_id === actorId && calendarDay(row.created_at) === today));
}

// Quién tiene qué ahora: lo que hace, lo que va tarde y, sólo de ti, lo que te falta revisar (lo demás no se puede saber).
export function studioPeople({ data, pieces, actorId }) {
  const names = new Map((data.members || []).map(member => [member.user_id, member.display_name]));
  const people = new Map(), row = id => people.get(id) || people.set(id, { id, name: names.get(id), me: id === actorId, review: 0, late: 0, doing: 0, done: 0 }).get(id);
  for (const piece of pieces) {
    if (piece.turn === 'review') row(actorId).review++;
    if (!piece.person) continue;
    const person = row(piece.person);
    if (piece.stage && !piece.task.qa_blocked) person.done++; else if (piece.late) person.late++; else person.doing++;
  }
  const load = person => person.review + person.late + person.doing;
  return [...people.values()].filter(person => person.me || person.name).map(person => ({ ...person, total: load(person) }))
    .sort((a, b) => Number(b.me && b.total > 0) - Number(a.me && a.total > 0) || b.total - a.total || String(a.name).localeCompare(String(b.name), 'es'));
}

// Cuándo sale: la fecha de cierre de la producción o, si no tiene, la última fecha editorial de su calendario.
export function studioRelease({ project, data, pieces, now = new Date() }) {
  const today = calendarDay(now);
  const event = project.ends_at ? null : (data.events || []).filter(item => item.project_id === project.id && item.kind === 'editorial' && !item.deliverable_id && item.starts_at)
    .sort((a, b) => new Date(b.starts_at) - new Date(a.starts_at))[0];
  const at = project.ends_at || event?.starts_at;
  if (!at) return null;
  const day = calendarDay(deadlineInstant(at)), days = day - today;
  const open = pieces.filter(piece => piece.stage < 4), published = pieces.length - open.length;
  const top = open.reduce((best, piece) => piece.stage > (best?.stage || 0) ? piece : best, null);
  return { day, days, today, event: event?.title || null, total: pieces.length, published, top, left: open.length };
}

// El recordatorio viaja como cualquier mensaje de la conversación de la entrega: ahí queda y ahí le avisa a quien la tiene.
export const reminder = (task, text) => ({ deliverable_id: task.id, project_id: task.project_id, body: text, editor_version: 2,
  body_document: { type: 'doc', attrs: { schemaVersion: 2 }, content: text.split(/\n+/).filter(line => line.trim()).map(line => ({ type: 'paragraph', content: [{ type: 'text', text: line.trim() }] })) } });
