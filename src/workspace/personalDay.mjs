// Mi espacio · El día: qué clase acaba de terminar, cuánto tiempo libre queda, qué se entrega y qué falta por decir.
// Sólo reglas, sin interfaz. Las horas van en minutos del día (Ciudad de México) y los días, en números de calendario.
import { calendarDay } from './calendarModel.mjs';
import { breaksOn, feastOn } from './freeDays.mjs';
import { markOf, weeklyGoal } from './personalHabits.mjs';
import { classesOn, compareTasks, hasGrades, kindOf, mexicoMinutes, minutes, nextClassDay, normalize, subjectStats } from './personalModel.mjs';

export const EVENING = 19 * 60;
const same = (a, b) => normalize(a) === normalize(b);

// «Tarea de Historia»: el título que pone Grana cuando se anota con un toque (en cualquiera de los tres idiomas).
const AUTO = [/^tarea de (.+)$/i, /^(.+) homework$/i, /^tarefa de (.+)$/i];
const AUTO_PLAIN = ['tarea nueva', 'new homework', 'tarefa nova'];
export function isAutoTitle(title, subject) {
  const text = String(title || '').trim();
  if (AUTO_PLAIN.includes(normalize(text))) return true;
  return Boolean(subject) && AUTO.some(pattern => { const found = text.match(pattern); return found && same(found[1], subject); });
}
// Le falta decir qué era: sólo tiene el título automático, sin notas, foto ni documento.
export const needsDetail = (task, photos = {}) => !task.done_at && isAutoTitle(task.title, task.subject) && !String(task.notes || '').trim() && !task.document_id && !photos[task.id];
export const isExam = task => /^(examen|parcial|prueba|quiz|exam|midterm|final exam|prova)(\s|$|:)/i.test(normalize(task?.title));

// ¿Ya se anotó algo de esta materia hoy, desde que empezó la clase?
const notedToday = (subject, start, tasks, today) => tasks.some(task => {
  if (![subject.name, ...(subject.covers || [])].some(name => same(task.subject, name)) || !task.created_at) return false;
  const when = new Date(task.created_at);
  return calendarDay(when) === today && mexicoMinutes(when) >= start;
});

// Las clases de hoy con su estado y, en las materias que ya terminaron, la pregunta: «ask», «yes» o «no».
// `no` trae las materias en las que contestaste que no dejaron nada. Si una materia va dos veces, pregunta en la última.
// En una actividad (gimnasio, futbol) la pregunta es otra, `visit`: si la hiciste. Sin `checkins` no se pregunta.
export function daySlots({ subjects = [], tasks = [], today, minute, no = [], ask = true, checkins = null }) {
  const slots = classesOn(subjects, today).map(item => ({ key: `${item.subject.id}-${item.start}`, subject: item.subject, start: minutes(item.start), end: minutes(item.end) }));
  const next = slots.find(slot => slot.start > minute);
  const open = tasks.filter(task => !task.done_at && task.day === today).sort(compareTasks);
  return slots.map((slot, index) => {
    const state = slot.end <= minute ? 'past' : slot.start <= minute ? 'now' : slot === next ? 'next' : 'later';
    const lastDone = state === 'past' && !slots.some((other, i) => i > index && other.subject.id === slot.subject.id && other.end <= minute);
    const question = !ask || !lastDone || kindOf(slot.subject) !== 'materia' ? null
      : notedToday(slot.subject, slot.start, tasks, today) ? 'yes' : no.includes(slot.subject.id) ? 'no' : 'ask';
    const mark = checkins && weeklyGoal(slot.subject) ? markOf(checkins, slot.subject, today) : null;
    const visit = !checkins || !weeklyGoal(slot.subject) ? null : mark || (lastDone ? 'ask' : null);
    // Lo que se entrega se ve dentro de su clase; si va dos veces, en la primera que no ha terminado.
    const first = !slots.some((other, i) => i < index && other.subject.id === slot.subject.id && other.end > minute);
    return { ...slot, state, question, visit, due: state !== 'past' && first ? open.filter(task => same(task.subject, slot.subject.name)) : [] };
  });
}

// Cuánto del día se dibuja: de media hora antes de la primera clase a media hora después de la última. «Ahora» lo
// estira un poco; si ya quedó lejos, la línea de «ahora» no sale.
export function dayRange(slots, minute) {
  if (!slots.length) return null;
  const first = Math.min(...slots.map(slot => slot.start)), last = Math.max(...slots.map(slot => slot.end));
  let from = first - 30, to = last + 30;
  const near = minute >= first - 150 && minute <= last + 180;
  if (near) { from = Math.min(from, minute - 20); to = Math.max(to, minute + 30); }
  if (to - from < 300) to = from + 300;
  if (to > 1440) { from -= to - 1440; to = 1440; }
  from = Math.max(0, from);
  return { from, to, now: near ? minute : null };
}
// Horas que se marcan: cada una o cada dos, sin encimarse con «ahora».
export function dayHours({ from, to, now }, upright = false) {
  const step = to - from > 420 ? 120 : 60, hours = [];
  for (let at = Math.ceil(from / step) * step; at < to - 10; at += step) if (now == null || Math.abs(at - now) > (upright ? 26 : (to - from) * 0.07)) hours.push(at);
  return hours;
}
// Tiempo libre de aquí en adelante, entre clases (desde 40 minutos).
export function freeGaps(slots, range, minute) {
  const gaps = [];
  let from = Math.max(range.from, range.now == null ? range.from : minute);
  for (const slot of slots) {
    if (slot.end <= from) continue;
    if (slot.start - from >= 40) gaps.push({ start: from, end: slot.start });
    from = Math.max(from, slot.end);
  }
  return gaps;
}
// Dos clases a la misma hora comparten el espacio en vez de taparse.
export function slotLanes(slots) {
  const lanes = {};
  let group = [], end = -1;
  const close = () => { const used = Math.max(0, ...group.map(slot => lanes[slot.key].lane + 1)); for (const slot of group) lanes[slot.key].of = used; };
  for (const slot of slots) {
    if (slot.start >= end) { close(); group = []; end = -1; }
    let lane = 0;
    while (group.some(other => lanes[other.key].lane === lane && other.end > slot.start)) lane++;
    lanes[slot.key] = { lane, of: 1 }; group.push(slot); end = Math.max(end, slot.end);
  }
  close();
  return lanes;
}

// Los siete días que siguen. «Hoy» sale primero sólo si queda algo de hoy que no se ve en una clase, o algo atrasado.
// Cada día trae también lo que tienes con horario (`lessons`), si es festivo (`feast`) y si estás de vacaciones (`off`).
export function weekAhead({ tasks = [], today, slots = [], areas = [], breaks = [] }) {
  const open = tasks.filter(task => !task.done_at).sort(compareTasks);
  const shown = new Set(slots.flatMap(slot => slot.due.map(task => task.id)));
  const late = open.filter(task => task.day != null && task.day < today);
  const now = [...late, ...open.filter(task => task.day === today && !shown.has(task.id))];
  const from = now.length ? today : today + 1;
  const days = Array.from({ length: 7 }, (_, i) => ({ day: from + i, tasks: from + i === today ? now : open.filter(task => task.day === from + i),
    lessons: from + i === today ? [] : classesOn(areas, from + i), feast: feastOn(from + i), off: breaksOn(breaks, from + i) }));
  return { days, count: days.reduce((sum, row) => sum + row.tasks.length, 0), someday: open.filter(task => task.day == null).length, after: open.filter(task => task.day > from + 6).length };
}

// «Lo que viene» en lista: tus pendientes, los días festivos y, si queda lugar, lo próximo que tienes con horario.
export function weekRows(week, today, room = 5) {
  const rows = week.days.flatMap(({ day, tasks, feast, lessons }) => [...tasks.map(task => ({ key: task.id, day, task })), ...(feast && day > today ? [{ key: `f-${day}`, day, feast }] : []),
    ...lessons.map(slot => ({ key: `${slot.subject.id}-${day}-${slot.start}`, day, lesson: slot }))]);
  let left = room - rows.filter(row => !row.lesson).length;
  return rows.filter(row => !row.lesson || left-- > 0);
}
// Lo próximo que tienes con horario después de hoy: { day, subject, start }.
export function comingClass(areas, today, most = 200) {
  if (!(areas || []).some(area => area.schedule?.length)) return null;
  for (let day = today + 1; day <= today + most; day++) { const [first] = classesOn(areas, day); if (first) return { day, ...first }; }
  return null;
}

// Cómo va cada materia, de la que más te necesita a la que mejor va. El promedio general va sobre 10 (o 100 si todas van así).
export function gradesView(subjects = [], tasks = [], today = 0) {
  const all = subjects.filter(hasGrades).map(subject => ({ subject, scale: subject.grade_scale || 10, average: subjectStats(subject, tasks, today).average }));
  const rows = all.filter(row => row.average != null).map(row => ({ ...row, part: Math.max(0, Math.min(1, row.average / row.scale)) })).sort((a, b) => a.part - b.part);
  const scale = rows.length && rows.every(row => row.scale === 100) ? 100 : 10;
  const general = rows.length ? Math.round(rows.reduce((sum, row) => sum + row.part, 0) / rows.length * scale * 10) / 10 : null;
  // «La que más te necesita» sólo si de verdad va abajo de las demás.
  const lowest = rows.length > 1 && rows[0].part < rows[1].part && rows[0].part < 0.9 ? rows[0] : null;
  return { rows, empty: all.filter(row => row.average == null).map(row => row.subject), general, scale, lowest };
}

// Para cuándo: tu próxima clase primero, los días de cerca y la clase que sigue después.
export function dateChoices(subject, today, current) {
  const next = nextClassDay(subject, today), second = next == null ? null : nextClassDay(subject, next);
  const days = [next, today + 1, today + 2, today + 3, second, current].filter(day => day != null && day >= today);
  return { next, days: [...new Set(days)].sort((a, b) => a - b) };
}

// La frase grande de arriba: cómo está tu día y qué conviene hacer. Una sola cosa a la vez.
// `feast`: hoy es festivo, tienes algo con horario y todavía no dices si lo haces. Eso se pregunta antes que lo demás.
export function dayOpening({ tasks = [], today, minute, slots = [], photos = {}, feast = null }) {
  const open = tasks.filter(task => !task.done_at).sort(compareTasks);
  const asking = slots.filter(slot => slot.question === 'ask').sort((a, b) => a.end - b.end);
  const now = slots.find(slot => slot.state === 'now'), next = slots.find(slot => slot.state === 'next');
  const evening = minute >= EVENING && !now && !next;
  const late = open.filter(task => task.day != null && task.day < today), dueToday = open.filter(task => task.day === today);
  const upcoming = open.find(task => task.day != null && task.day > today) || null;
  const follow = late[0] || upcoming;
  const base = { late, follow, followLate: Boolean(late.length) };
  if (feast && slots.length) return { ...base, kind: 'feast', feast, classes: slots.some(slot => kindOf(slot.subject) === 'materia') };
  if (evening && asking.length > 1) return { ...base, kind: 'sweep', slots: asking };
  if (asking.length) { const slot = asking.at(-1); return { ...base, kind: 'ask', slot, recent: minute - slot.end <= 12, next: nextClassDay(slot.subject, today) }; }
  const went = slots.filter(slot => slot.visit === 'ask');
  if (went.length) return { ...base, kind: 'went', slot: went.at(-1) };
  const half = evening && open.find(task => needsDetail(task, photos));
  if (half) return { ...base, kind: 'what', task: half };
  if (now) return { ...base, kind: 'inclass', slot: now, task: now.due[0] || dueToday[0] || null, here: Boolean(now.due.length) };
  if (next) {
    const free = next.start - minute, first = slots[0] === next;
    if (dueToday.length) return { ...base, kind: 'due', slot: next, free, first, here: Boolean(next.due.length), task: next.due[0] || dueToday[0], more: dueToday.length - 1 };
    const cleared = tasks.filter(task => task.done_at && task.day === today).sort((a, b) => String(b.done_at).localeCompare(String(a.done_at)))[0];
    return { ...base, kind: cleared ? 'cleared' : 'free', slot: next, free, first, task: cleared || null };
  }
  if (dueToday.length) return { ...base, kind: 'duetoday', task: dueToday[0], more: dueToday.length - 1 };
  if (late.length) return { ...base, kind: 'late', task: late[0], more: late.length - 1, follow: upcoming, followLate: false };
  return { ...base, kind: evening ? 'evening' : slots.length ? 'finished' : 'clear', tomorrow: open.find(task => task.day === today + 1) || null };
}

// Lo último que escribiste en un documento, para retomarlo: el final del texto, sin repetir el título.
export function documentTail(content, title = '', limit = 260) {
  const blocks = [];
  const walk = node => {
    if (!node) return;
    if (['paragraph', 'heading', 'codeBlock'].includes(node.type)) { const text = inline(node).trim(); if (text) blocks.push(text); return; }
    (node.content || []).forEach(walk);
  };
  const inline = node => node.type === 'text' ? node.text || '' : node.type === 'hardBreak' ? ' ' : (node.content || []).map(inline).join('');
  walk(content);
  if (blocks.length && same(blocks[0], title)) blocks.shift();
  const text = blocks.join(' ').replace(/\s+/g, ' ').trim();
  if (text.length <= limit) return text;
  const cut = text.slice(-limit), space = cut.indexOf(' ');
  return `…${cut.slice(space < 0 ? 0 : space + 1)}`;
}

// Un nombre largo dentro de una frase se corta en una palabra completa, para que el saludo no crezca ni empuje lo de abajo.
export function brief(text, most = 40) {
  const value = String(text || '').trim();
  if (value.length <= most) return value;
  const cut = value.slice(0, most), space = cut.lastIndexOf(' ');
  return `${(space > most / 2 ? cut.slice(0, space) : cut).replace(/(\s+(y|e|o|a|de|del|la|el|los|las|en|con|para|por))*[\s,.;:·-]*$/i, '')}…`;
}
