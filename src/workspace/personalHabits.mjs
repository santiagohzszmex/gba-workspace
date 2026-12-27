// Mi espacio · Lo que haces cada semana: gimnasio, correr, leer… Con días y hora fijos, o «3 veces por semana».
// Sólo reglas, sin interfaz. Una marca es { area_id, day, state }: `done` si lo hiciste, `skipped` si ese día no.
import { kindOf, resting, weekday } from './personalModel.mjs';

// Sugerencias para empezar, por tipo de área (las materias tienen las suyas en COMMON_SUBJECTS).
export const COMMON_AREAS = {
  actividad: ['Gimnasio', 'Correr', 'Futbol', 'Natación', 'Baile', 'Música', 'Idiomas'],
  personal: ['Leer', 'Cocinar', 'Casa', 'Trámites'],
  trabajo: ['Mi trabajo', 'Un proyecto']
};
const planned = area => [...new Set((area?.schedule || []).map(slot => slot.day))];
// Cuántas veces por semana: las que dijiste o los días que tiene en el horario. 0 = no se lleva la cuenta.
export const weeklyGoal = area => !['actividad', 'personal'].includes(kindOf(area)) ? 0 : area.weekly || planned(area).length;
export const markOf = (checkins, area, day) => (checkins || []).find(mark => mark.area_id === area.id && mark.day === day)?.state || null;

// La semana (lunes a domingo) de cada actividad.
export function habitWeek(area, checkins, today) {
  const monday = today - weekday(today) + 1, on = planned(area);
  const days = Array.from({ length: 7 }, (_, i) => ({ day: monday + i, state: markOf(checkins, area, monday + i), planned: on.includes(i + 1) && !resting(area, monday + i), today: monday + i === today, future: monday + i > today }));
  return { area, goal: weeklyGoal(area), done: days.filter(row => row.state === 'done').length, days };
}
export const habitsView = (areas, checkins, today) => checkins ? (areas || []).filter(weeklyGoal).map(area => habitWeek(area, checkins, today)) : [];
// Total de la semana. Lo que haces de más en una no tapa lo que falta en otra.
export const habitsTotal = rows => rows.reduce((sum, row) => ({ done: sum.done + Math.min(row.done, row.goal), goal: sum.goal + row.goal }), { done: 0, goal: 0 });
export function withMark(checkins, area, day, state) {
  const rest = (checkins || []).filter(mark => mark.area_id !== area.id || mark.day !== day);
  return state ? [...rest, { area_id: area.id, day, state }] : rest;
}
