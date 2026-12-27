// Mi espacio · Días festivos de México y tus vacaciones. Sólo reglas, sin interfaz.
// Un día festivo se avisa, pero no se supone que ese día no haces nada: tus clases siguen ahí hasta que digas otra cosa.
// Las vacaciones las dices tú: { from, to, of }, con fechas «2026-12-19» y `of`: de la escuela, del trabajo o de todo.
import { calendarDate } from './calendarModel.mjs';

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const iso = day => calendarDate(day).toISOString().slice(0, 10);
// Una fecha a medio escribir o que no existe (31 de febrero) no cuenta.
const dayOf = text => { if (!DAY.test(text || '')) return null; const day = Date.parse(`${text}T00:00:00Z`) / 86_400_000; return Number.isFinite(day) && iso(day) === text ? day : null; };
const at = (year, month, date) => Date.UTC(year, month - 1, date) / 86_400_000;
// El primer lunes de febrero, el tercero de marzo y el de noviembre.
const monday = (year, month, nth) => { const first = at(year, month, 1); return first + (8 - calendarDate(first).getUTCDay()) % 7 + (nth - 1) * 7; };
// Domingo de Pascua (calendario gregoriano).
export function easter(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100, d = b >> 2, e = b % 4, g = Math.floor((8 * b + 13) / 25), h = (19 * a + b - d - g + 15) % 30;
  const i = c >> 2, k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114;
  return at(year, Math.floor(n / 31), n % 31 + 1);
}

// `rest`: es de descanso obligatorio por ley. Los demás son días que mucha gente celebra o en los que muchas escuelas no abren.
const years = new Map();
function feastsOf(year) {
  if (!years.has(year)) {
    const list = [[at(year, 1, 1), 'Año Nuevo', true], [monday(year, 2, 1), 'Día de la Constitución', true], [monday(year, 3, 3), 'Natalicio de Benito Juárez', true],
      [easter(year) - 3, 'Jueves Santo'], [easter(year) - 2, 'Viernes Santo'], [at(year, 5, 1), 'Día del Trabajo', true], [at(year, 5, 5), 'Batalla de Puebla'], [at(year, 5, 10), 'Día de las Madres'],
      [at(year, 5, 15), 'Día del Maestro'], [at(year, 9, 16), 'Día de la Independencia', true], [at(year, 11, 2), 'Día de Muertos'], [monday(year, 11, 3), 'Día de la Revolución', true],
      [at(year, 12, 12), 'Día de la Virgen de Guadalupe'], [at(year, 12, 24), 'Nochebuena'], [at(year, 12, 25), 'Navidad', true], [at(year, 12, 31), 'Fin de año']];
    if (year >= 2024 && (year - 2024) % 6 === 0) list.push([at(year, 10, 1), 'Cambio de gobierno federal', true]);
    years.set(year, new Map(list.map(([day, name, rest = false]) => [day, { day, name, rest }])));
  }
  return years.get(year);
}
export const feastOn = day => feastsOf(calendarDate(day).getUTCFullYear()).get(day) || null;

export const BREAK_KINDS = ['school', 'work', 'all'];
const LONGEST = 180, MOST = 24;
export function validBreak(value) {
  const from = dayOf(value?.from), to = dayOf(value?.to);
  return from != null && to != null && from <= to && to - from < LONGEST && BREAK_KINDS.includes(value.of) ? { from: value.from, to: value.to, of: value.of } : null;
}
// En orden, sin repetidas. Si ya son muchas, se quedan las más recientes.
export const validBreaks = list => (Array.isArray(list) ? list : []).map(validBreak).filter(Boolean)
  .filter((item, i, all) => all.findIndex(other => other.from === item.from && other.to === item.to && other.of === item.of) === i)
  .sort((a, b) => a.from.localeCompare(b.from) || a.to.localeCompare(b.to)).slice(-MOST);
const covers = (item, day) => dayOf(item.from) <= day && day <= dayOf(item.to);
export const breaksOn = (breaks, day) => (breaks || []).filter(item => covers(item, day));
export const spanOf = item => ({ from: dayOf(item.from), to: dayOf(item.to) });
export const breakOf = (from, to, of) => validBreak({ from: iso(from), to: iso(to), of });
// Las de hoy en adelante, para enseñarlas y cambiarlas.
export const comingBreaks = (breaks, today) => (breaks || []).filter(item => dayOf(item.to) >= today);

const affects = (of, kind) => of === 'all' || (of === 'school' ? kind === 'materia' : kind === 'trabajo');
// Cada área con los días en los que descansa (`off`): así su horario no sale, no se pregunta por ella y «próxima clase» se la salta.
export function withBreaks(areas, breaks) {
  if (!breaks?.length) return areas;
  return areas.map(area => { const off = breaks.filter(item => affects(item.of, area.kind || 'materia')).map(spanOf); return off.length ? { ...area, off } : area; });
}
