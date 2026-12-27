import { classesOn, minutes } from './personalModel.mjs';

// La semana de un vistazo: dónde va cada bloque y cuánto mide. Lo seguido de la misma materia se junta, las horas en las que
// nadie tiene nada se encogen y un turno largo no estira todo lo demás. Así cabe completa sin bajar.
const JOIN = 15, IDLE = 40;
const text = at => `${Math.floor(at / 60)}:${String(at % 60).padStart(2, '0')}`;

export function weekPlan(subjects, monday, { shortest = 26, label = 15 } = {}) {
  const used = new Set((subjects || []).flatMap(subject => (subject.schedule || []).map(slot => slot.day)));
  const days = [1, 2, 3, 4, 5, ...[6, 7].filter(day => used.has(day))].map(day => {
    const blocks = [];
    for (const { subject, start, end } of classesOn(subjects, monday + day - 1)) {
      const from = minutes(start), to = minutes(end), last = blocks.findLast(item => item.subject === subject);
      if (last && from - last.to <= JOIN && !blocks.some(item => item !== last && item.from < to && item.to > last.to)) last.to = Math.max(last.to, to);
      else blocks.push({ subject, from, to });
    }
    // Dos cosas a la misma hora van lado a lado.
    let group = [], until = -1;
    const close = () => { const lanes = Math.max(0, ...group.map(item => item.lane + 1)); for (const item of group) item.lanes = lanes; group = []; };
    for (const item of blocks) {
      if (item.from >= until) close();
      item.lane = 0; while (group.some(other => other.lane === item.lane && other.to > item.from)) item.lane += 1;
      group.push(item); until = Math.max(until, item.to);
    }
    close();
    return { day, blocks };
  });
  const all = days.flatMap(item => item.blocks), edges = [...new Set(all.flatMap(item => [item.from, item.to]))].sort((a, b) => a - b);
  if (!all.length) return { days, marks: [], height: 0 };
  const unit = Math.min(1, Math.max(.5, shortest / Math.min(...all.map(item => item.to - item.from)))), top = new Map([[edges[0], 0]]);
  for (let i = 1; i < edges.length; i++) {
    const from = edges[i - 1], length = edges[i] - from, busy = all.some(item => item.from < edges[i] && item.to > from);
    top.set(edges[i], top.get(from) + (!busy && length > IDLE ? 16 : Math.min(length, 60) * unit + Math.max(0, length - 60) * .2));
  }
  const at = value => Math.round(top.get(value) * 10) / 10;
  for (const item of all) Object.assign(item, { top: at(item.from), height: Math.round((at(item.to) - at(item.from)) * 10) / 10, start: text(item.from), end: text(item.to) });
  // Las horas de la orilla son las de entrada. Si dos quedan encimadas se ve la primera.
  const marks = [];
  for (const from of [...new Set(all.map(item => item.from))].sort((a, b) => a - b)) if (!marks.length || at(from) - marks.at(-1).top >= label) marks.push({ time: text(from), top: at(from) });
  return { days, marks, height: at(edges.at(-1)) };
}
