// Workspace 1.8.5 · Inicio de cada producción: qué te toca, qué espera tu revisión y dónde está cada cosa.
// Pensado para que una persona nueva (también de equipos que no son GIMG) se ubique sin conocer el flujo.
import { taskIsMine, canReviewTask } from './documentModel.js';
import { deliveryGroup, deadlineInstant, deadlineStatus } from './deadlines.mjs';

// Orden y nombres de las secciones de una producción. «Biblioteca» antes se llamaba «Documentos».
export const EDITION_SECTIONS = { home: 'Inicio', work: 'Mi trabajo', assignments: 'Asignaciones', reviews: 'Revisión', documents: 'Biblioteca', team: 'Equipo', calendar: 'Calendario' };

export const SECTION_GUIDE = {
  work: 'Tus entregas, tus documentos de preparación y lo que otras personas te comparten.',
  assignments: 'Crea trabajos, asígnalos a personas y define sus fechas.',
  reviews: 'Entregas que esperan tu visto bueno: apruébalas o pide cambios.',
  documents: 'Referencias e instrucciones de la producción y las entregas ya aceptadas.',
  team: 'Quién participa, en qué área y cómo va cada entrega.',
  calendar: 'Fechas límite y eventos de la producción en un solo lugar.'
};

export function visibleSections({ canWork = false, canAssign = false, canReview = false, canTeam = false } = {}) {
  return Object.keys(EDITION_SECTIONS).filter(id => (id !== 'work' || canWork) && (id !== 'assignments' || canAssign) && (id !== 'reviews' || canReview) && (id !== 'team' || canTeam));
}

const OPEN = new Set(['pending', 'assigned', 'in_progress', 'changes_requested', 'blocked']);
const dueTime = task => task.due_at ? +new Date(deadlineInstant(task.due_at)) : Infinity;
// Lo urgente primero: correcciones pedidas, luego por fecha límite (sin fecha al final) y por título.
const byUrgency = (a, b) => Number(b.state === 'changes_requested' || Boolean(b.qa_blocked)) - Number(a.state === 'changes_requested' || Boolean(a.qa_blocked)) || dueTime(a) - dueTime(b) || String(a.title || '').localeCompare(String(b.title || ''), 'es');

export function homeSummary(data, projectId, actorId, { limit = 6 } = {}) {
  const tasks = (data?.tasks || []).filter(task => task.project_id === projectId && task.state !== 'archived');
  const area = task => (data.areas || []).find(item => item.id === task.area_id);
  const permissions = task => data.taskPermissions?.[task.id] || {};
  const mine = tasks.filter(task => taskIsMine(task, actorId) && (OPEN.has(task.state) || task.qa_blocked)).sort(byUrgency);
  const reviews = tasks.filter(task => !taskIsMine(task, actorId) && canReviewTask(task, permissions(task), area(task))).sort(byUrgency);
  const unassigned = tasks.filter(task => task.state === 'pending' && !task.responsible_id && permissions(task)['task.assign']).sort(byUrgency);
  const upcoming = tasks.filter(task => task.due_at && deliveryGroup(task) === 'pending').sort((a, b) => dueTime(a) - dueTime(b));
  const cut = rows => ({ total: rows.length, rows: rows.slice(0, limit) });
  return { mine: cut(mine), reviews: cut(reviews), unassigned: cut(unassigned), upcoming: cut(upcoming) };
}

// Lo primero que ves al abrir una producción, como «Para hoy» en Mi espacio: una sola cosa y su acción.
// Orden: correcciones que te pidieron, lo tuyo vencido, lo que espera tu revisión, lo tuyo que vence pronto,
// lo que falta asignar y, al final, lo siguiente de tu lista.
export function homeFocus(summary, now = new Date()) {
  const mine = summary.mine.rows, urgent = task => ['late', 'today', 'soon'].includes(deadlineStatus(task, now).key);
  const pick = (task, kind, section) => task ? { task, kind, section } : null;
  return pick(mine.find(task => task.state === 'changes_requested' || task.qa_blocked), 'fix', 'work')
    || pick(mine.find(task => deadlineStatus(task, now).key === 'late'), 'late', 'work')
    || pick(summary.reviews.rows[0], 'review', 'reviews')
    || pick(mine.find(urgent), 'soon', 'work')
    || pick(summary.unassigned.rows[0], 'assign', 'assignments')
    || pick(mine[0], 'next', 'work');
}

// Cómo va la producción: cuántas entregas hay, cuántas ya se entregaron y qué está detenido.
export function homeProgress(data, projectId, now = new Date()) {
  const tasks = (data?.tasks || []).filter(task => task.project_id === projectId && task.state !== 'archived');
  const delivered = tasks.filter(task => deliveryGroup(task) === 'delivered');
  const pending = tasks.filter(task => deliveryGroup(task) === 'pending');
  return {
    total: tasks.length,
    delivered: delivered.length,
    published: tasks.filter(task => task.state === 'published').length,
    inReview: tasks.filter(task => ['review', 'area_approved', 'in_qa', 'qa_approved'].includes(task.state)).length,
    late: pending.filter(task => deadlineStatus(task, now).key === 'late').length,
    unassigned: pending.filter(task => task.state === 'pending' && !task.responsible_id).length
  };
}
