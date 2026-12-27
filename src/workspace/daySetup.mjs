// Mi espacio · Dónde estás ahora y cómo se arma tu día con las respuestas de la bienvenida. Sólo reglas, sin interfaz.
import { classesOn, currentClass, kindOf, minutes, normalize, weekday } from './personalModel.mjs';

export const clock = value => `${String(Math.floor(value / 60)).padStart(2, '0')}:${String(value % 60).padStart(2, '0')}`;
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;

// El horario de la escuela: qué días vas, a qué hora entras y a qué hora sales. null = no lo dijiste.
export function validSchool(value) {
  if (!value || !TIME.test(value.start || '') || !TIME.test(value.end || '') || value.start >= value.end) return null;
  const days = [...new Set(Array.isArray(value.days) ? value.days : [])].filter(day => Number.isInteger(day) && day >= 1 && day <= 7).sort();
  return days.length ? { days, start: value.start, end: value.end } : null;
}

// La escuela como un bloque del día, sólo los días en los que no pusiste a qué hora va cada materia.
export const SCHOOL_ID = 'escuela';
export function schoolBlock(school, areas, name = 'Escuela', said = 'la escuela') {
  if (!school) return null;
  const subjects = (areas || []).filter(area => kindOf(area) === 'materia');
  const days = school.days.filter(day => !subjects.some(area => (area.schedule || []).some(slot => slot.day === day)));
  return days.length ? { id: SCHOOL_ID, name, said, kind: 'materia', color: 'anil', schedule: days.map(day => ({ day, start: school.start, end: school.end })), days: school.days, covers: subjects.map(area => area.name) } : null;
}

// Dónde estás: en una clase, en el gimnasio, en el trabajo o, sin saber en cuál clase, en la escuela.
// `state`: «now» (estás), «soon» (está por empezar) o «after» (acabas de salir). null = en ningún lado con horario.
export function whereNow({ areas = [], school = null, today, minute, resting = false }) {
  const area = currentClass(areas, today, minute);
  if (area) {
    const slots = classesOn([area], today).filter(slot => minute >= minutes(slot.start) - 5 && minute <= minutes(slot.end) + 20), slot = slots.at(-1);
    const start = minutes(slot.start), end = minutes(slot.end);
    return { kind: 'area', area, name: area.name, until: end, state: minute < start ? 'soon' : minute < end ? 'now' : 'after' };
  }
  if (!resting && school?.days.includes(weekday(today)) && minute >= minutes(school.start) && minute < minutes(school.end)) return { kind: 'school', area: null, name: '', until: minutes(school.end), state: 'now' };
  return null;
}
// Las áreas, con las de hoy primero: es lo que más probablemente vas a elegir.
export function areasByToday(areas, today) {
  const now = classesOn(areas, today).map(slot => slot.subject.id);
  return [...areas].sort((a, b) => Number(now.includes(b.id)) - Number(now.includes(a.id)) || a.name.localeCompare(b.name, 'es'));
}

// ── Armar el horario de clases ──
// De entrada a salida, en clases del mismo largo, con el receso como es en cada escuela:
// «one», uno al día (secundaria: a media mañana); «between», unos minutos después de cada clase (universidad); «none», sin receso.
// Sin decirlo se deduce: si sobra un rato (7:00 a 13:10 en clases de 50 deja 20), ése es el receso del día.
export const CLASS_LENGTHS = [45, 50, 60, 90, 120];
export const BREAKS = { one: [10, 15, 20, 30, 40], between: [5, 10, 15, 20] };
const spare = left => left >= 10 && left <= 40;
// Entre clases, unos 10 minutos por cada hora: 1 hora → 10, 2 horas → 20.
export const usualGap = length => Math.max(5, Math.round(length / 30) * 5);
export function schoolPeriods({ start, end, length = 50, breaks = null, rest = null, gap = null, after = null }) {
  const nothing = { periods: [], length, breaks: breaks || 'none', rest: 0, gap: 0, after: 0 };
  if (!TIME.test(start || '') || !TIME.test(end || '') || start >= end) return nothing;
  const from = minutes(start), total = minutes(end) - from, left = total % length;
  const kind = breaks || (spare(left) ? 'one' : 'none');
  const between = kind === 'between' ? gap ?? usualGap(length) : 0, pause = kind === 'one' ? rest ?? (spare(left) ? left : 20) : 0;
  const count = Math.min(14, Math.floor((total - pause + between) / (length + between)));
  if (count < 1) return nothing;
  const at = pause && count > 1 ? Math.min(Math.max(after ?? Math.ceil(count / 2), 1), count - 1) : 0;
  const periods = Array.from({ length: count }, (_, i) => { const begin = from + i * (length + between) + (at && i >= at ? pause : 0); return { start: clock(begin), end: clock(begin + length) }; });
  return { periods, length, breaks: kind, rest: at ? pause : 0, gap: between, after: at };
}
// Lo que pintaste un día, en bloques. Dos clases seguidas de lo mismo son una, y su receso también se junta: dos de una hora
// con 10 minutos entre clases son dos horas corridas y 20 minutos al final. El receso del día sí las separa.
export function dayBlocks(cells, plan, day) {
  const blocks = [];
  plan.periods.forEach((period, i) => {
    const name = cells[`${day}-${i}`], last = blocks.at(-1);
    if (!name) return;
    if (last && last.to === i - 1 && i !== plan.after && normalize(last.name) === normalize(name)) { last.to = i; last.end = clock(minutes(last.start) + (i - last.from + 1) * plan.length); }
    else blocks.push({ from: i, to: i, name, ...period });
  });
  return blocks;
}
// Los bloques de una materia en la semana, como horario.
export const paintedSchedule = (cells, plan, name) => [1, 2, 3, 4, 5, 6, 7].flatMap(day => dayBlocks(cells, plan, day)
  .filter(block => normalize(block.name) === normalize(name)).map(({ start, end }) => ({ day, start, end })));

// ── Cuando cada clase dura distinto ──
// Cada día es una lista en orden: { name, length, at }. Una clase empieza donde acaba la anterior más el receso; `at` la fija a
// una hora que tú pusiste. `gap` es el receso en minutos, o null para unos 10 por cada hora de clase.
const LAST = 23 * 60 + 55;
const pause = (length, gap) => gap ?? usualGap(length);
export function classDay(list, { start, gap = null }) {
  let end = null, last = 0;
  return (list || []).map(item => {
    const follows = end === null ? minutes(start) : end + pause(last, gap);
    const begin = Math.min(item.at && minutes(item.at) >= (end ?? 0) ? minutes(item.at) : follows, LAST - 5), row = { ...item, free: end === null ? 0 : begin - end };
    end = Math.min(begin + item.length, LAST); last = item.length;
    return { ...row, start: clock(begin), end: clock(end) };
  });
}
// A qué hora empezaría la que sigue; null = el día ya se llenó.
export function nextClass(list, rule) {
  const last = classDay(list, rule).at(-1), begin = last ? minutes(last.end) + pause(last.length, rule.gap) : minutes(rule.start);
  return begin + 30 <= LAST && (list || []).length < 14 ? clock(begin) : null;
}
// Se agrega al final con lo que duró la última vez que la pusiste; si es nueva, con lo que duró la anterior.
export function addClass(classes, day, name, usual, rule) {
  const list = classes[day] || [], same = [list, ...Object.values(classes)].flatMap(items => (items || []).filter(item => normalize(item.name) === normalize(name)).slice(-1))[0];
  return nextClass(list, rule) === null ? list : [...list, { name, length: same?.length || list.at(-1)?.length || usual, at: null }];
}
const change = (list, index, changes) => list.map((item, i) => i === index ? { ...item, ...changes } : item);
export const sizeClass = (list, index, length) => change(list, index, { length });
export function endClass(list, index, end, rule) {
  const length = minutes(end) - minutes(classDay(list, rule)[index].start);
  return length >= 5 ? sizeClass(list, index, length) : null;
}
// Al quitar una, las demás se quedan a la hora que ya tenían.
export function dropClass(list, index, rule) {
  const rows = classDay(list, rule);
  return list.flatMap((item, i) => i === index ? [] : [i === index + 1 ? { ...item, at: rows[i].start } : item]);
}
// Cambiar la hora de inicio. Más tarde: las que siguen se recorren. Más temprano: se acomoda en el hueco que le toca, y si a esa
// hora hay otra clase, dice cuál (`busy`) y no mueve nada.
export function moveClass(list, index, at, rule) {
  const rows = classDay(list, rule), when = minutes(at), before = rows.slice(0, index);
  const busy = before.find(row => when >= minutes(row.start) && when < minutes(row.end));
  if (busy) return { busy: busy.name };
  const to = before.findIndex(row => minutes(row.start) > when);
  if (to < 0) return { list: change(list, index, { at }), index };
  const fixed = list.map((item, i) => i >= to && i < index ? { ...item, at: rows[i].start } : item), [moved] = fixed.splice(index, 1);
  fixed.splice(to, 0, { ...moved, at });
  return { list: fixed, index: to };
}
// Lo que ya habías puesto en cuadros iguales pasa tal cual, para no empezar de nuevo.
export const classesFromCells = (cells, plan, days) => Object.fromEntries(days.map(day => [day, dayBlocks(cells, plan, day).map(({ name, start, end }) => ({ name, length: minutes(end) - minutes(start), at: start }))]).filter(([, list]) => list.length));
export const classSchedule = (classes, days, rule, name) => days.flatMap(day => classDay(classes[day], rule).filter(row => normalize(row.name) === normalize(name)).map(({ start, end }) => ({ day, start, end })));

// Las preguntas que tocan según lo que contestaste.
// `rests`: la cuenta ya puede guardar vacaciones. Se preguntan sólo a quien va a la escuela o trabaja.
export function setupSteps(answers, rests = false) {
  const { school, subjects, work, more } = answers;
  return ['school', ...(school ? ['hours', 'subjects', ...(subjects.length ? ['breaks', 'timetable', 'people'] : [])] : []),
    'work', ...(work ? ['shift'] : []), ...(rests && (school || work) ? ['free'] : []), 'more', ...(more.length ? ['when'] : []), 'done'];
}
