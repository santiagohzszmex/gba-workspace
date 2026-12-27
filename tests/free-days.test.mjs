// Mi espacio: días festivos, vacaciones y cómo se pregunta por cada actividad.
import assert from 'node:assert/strict';
import { calendarDay } from '../src/workspace/calendarModel.mjs';
import { breakOf, breaksOn, comingBreaks, easter, feastOn, validBreak, validBreaks, withBreaks } from '../src/workspace/freeDays.mjs';
import { activityWords, midSentence, soundsLikeActivity } from '../src/workspace/activityWords.mjs';
import { classesOn, nextClassDay } from '../src/workspace/personalModel.mjs';
import { comingClass, dayOpening, daySlots, weekAhead, weekRows } from '../src/workspace/personalDay.mjs';
import { habitWeek } from '../src/workspace/personalHabits.mjs';
import { setupSteps, whereNow } from '../src/workspace/daySetup.mjs';
import { setLanguage, tr } from '../src/workspace/i18n.mjs';

let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const d = calendarDay, name = date => feastOn(d(date))?.name || null;

// ── Festivos de México ──
eq(['2027-01-01', '2027-02-01', '2027-03-15', '2027-03-25', '2027-03-26', '2027-05-01', '2027-09-16', '2027-11-15', '2026-12-25'].map(name),
  ['Año Nuevo', 'Día de la Constitución', 'Natalicio de Benito Juárez', 'Jueves Santo', 'Viernes Santo', 'Día del Trabajo', 'Día de la Independencia', 'Día de la Revolución', 'Navidad']);
eq([easter(2024), easter(2025), easter(2026), easter(2027), easter(2038)], ['2024-03-31', '2025-04-20', '2026-04-05', '2027-03-28', '2038-04-25'].map(d));
eq([name('2027-02-05'), name('2027-11-20'), name('2026-12-28')], [null, null, null], 'el descanso va en lunes');
eq([feastOn(d('2026-12-25')).rest, feastOn(d('2026-12-24')).rest], [true, false], 'Nochebuena se celebra, pero no es de ley');
eq([name('2024-10-01'), name('2027-10-01'), name('2030-10-01')], ['Cambio de gobierno federal', null, 'Cambio de gobierno federal']);

// ── Vacaciones ──
const winter = { from: '2026-12-19', to: '2027-01-06', of: 'school' }, bridge = { from: '2027-03-15', to: '2027-03-15', of: 'all' };
eq(validBreak({ ...winter, extra: 1 }), winter);
for (const bad of [null, {}, { ...winter, of: 'x' }, { ...winter, to: '2026-12-01' }, { ...winter, to: '2027-12-01' }, { ...winter, from: '2026-02-31' }, { from: '', to: '', of: 'all' }]) eq(validBreak(bad), null);
eq(validBreaks([bridge, winter, winter, { of: 'all' }]), [winter, bridge], 'en orden y sin repetir'); eq(validBreaks(null), []);
eq(validBreaks(Array.from({ length: 30 }, (_, i) => breakOf(d('2027-01-01') + i, d('2027-01-01') + i, 'all'))).length, 24);
eq([breaksOn([winter], d('2027-01-06')).length, breaksOn([winter], d('2027-01-07')).length, comingBreaks([winter, bridge], d('2027-02-01'))], [1, 0, [bridge]]);

const everyDay = [1, 2, 3, 4, 5].map(day => ({ day, start: '08:00', end: '09:00' }));
const bio = { id: 'b', name: 'Biología', kind: 'materia', schedule: everyDay }, job = { id: 't', name: 'Café', kind: 'trabajo', schedule: everyDay }, fut = { id: 'f', name: 'Futbol', kind: 'actividad', schedule: everyDay };
const areas = [bio, job, fut], names = (list, day) => classesOn(withBreaks(list, [winter]), d(day)).map(slot => slot.subject.id).sort();
eq([names(areas, '2026-12-28'), names(areas, '2027-01-07')], [['f', 't'], ['b', 'f', 't']], 'de la escuela: el trabajo y el futbol siguen');
eq(classesOn(withBreaks(areas, [{ ...winter, of: 'work' }]), d('2026-12-28')).map(slot => slot.subject.id).sort(), ['b', 'f']);
eq(nextClassDay(withBreaks([bio], [winter])[0], d('2026-12-28')), d('2027-01-07'), '«próxima clase» se salta las vacaciones');
eq(withBreaks(areas, []), areas);
const plannedDays = area => habitWeek(area, [], d('2026-12-28')).days.filter(day => day.planned).length;
eq([plannedDays(withBreaks([fut], [{ ...winter, of: 'all' }])[0]), plannedDays(fut)], [0, 5], 'de vacaciones de todo, no toca');
eq(whereNow({ areas: [], school: { days: [1, 2, 3, 4, 5], start: '07:00', end: '13:00' }, today: d('2026-12-28'), minute: 540, resting: true }), null);

// ── Un festivo no borra tu horario: se pregunta ──
const christmas = d('2026-12-25');
eq(classesOn([bio], christmas).length, 1, 'el horario sigue ahí');
const slots = daySlots({ subjects: [bio], tasks: [], today: christmas, minute: 600, checkins: [] });
eq([dayOpening({ today: christmas, minute: 600, slots, feast: feastOn(christmas) }).kind, dayOpening({ today: christmas, minute: 600, slots, feast: feastOn(christmas) }).classes], ['feast', true]);
ok(dayOpening({ today: christmas, minute: 600, slots: [], feast: feastOn(christmas) }).kind !== 'feast', 'sin nada con horario no hay qué preguntar');
ok(dayOpening({ today: christmas, minute: 600, slots, feast: null }).kind !== 'feast', 'ya contestaste');

// ── Lo que viene ──
const today = d('2026-12-28'), week = weekAhead({ tasks: [{ id: 'a', day: d('2026-12-30'), title: 'a', done_at: null }], today, areas: withBreaks(areas, [winter]), breaks: [winter] });
eq([week.days[0].day, week.days.find(row => row.day === d('2027-01-01')).feast.name, week.days[0].off.length], [today + 1, 'Año Nuevo', 1]);
const rows = weekRows(week, today, 5); eq(rows.length, 5); ok(rows.some(row => row.task) && rows.filter(row => row.feast).length === 2, 'tus pendientes y los festivos no se quedan fuera');
eq(rows.map(row => row.day), rows.map(row => row.day).sort((a, b) => a - b));
eq([comingClass(withBreaks([bio], [winter]), today).day, comingClass([], today)], [d('2027-01-07'), null]);

// ── «¿Jugaste?», no «¿Lo hiciste?» ──
const asks = (label, kind = 'actividad') => activityWords({ name: label, kind }).ask;
eq(['Futbol', 'Fútbol con Leo', 'Gimnasio', 'Correr', 'Natación', 'Baile', 'Leer', 'Guitarra', 'Scouts'].map(label => asks(label)),
  ['¿Jugaste?', '¿Jugaste?', '¿Entrenaste?', '¿Corriste?', '¿Nadaste?', '¿Bailaste?', '¿Leíste?', '¿Practicaste?', '¿Fuiste?']);
eq([asks('Meditar', 'personal'), activityWords(null).ask], ['¿Ya quedó?', '¿Fuiste?']);
eq([midSentence(fut), midSentence({ name: 'CrossFit' }), midSentence({ name: 'Biología' }), midSentence({ name: 'English' })], ['futbol', 'CrossFit', 'Biología', 'English']);
eq(['Futbol', 'Box', 'Biología', 'Educación física', 'Historia del futbol', 'Inglés', 'Lectura'].map(soundsLikeActivity), [true, true, false, false, false, false, false], 'inglés y lectura pueden ser materias');
for (const language of ['en', 'pt']) { setLanguage(language); ok(['Futbol', 'Box', 'Correr', 'Nadar', 'Baile', 'Leer', 'Cocina', 'Piano', 'Scouts'].every(label => { const words = activityWords({ name: label, kind: 'actividad' }); return tr(words.ask) !== words.ask && tr(words.yes) !== words.yes; }), language); }
setLanguage('es');

// ── La bienvenida pregunta por las vacaciones a quien estudia o trabaja ──
const steps = answers => setupSteps({ school: false, subjects: [], work: false, more: [], ...answers }, true);
eq([steps({}).includes('free'), steps({ school: true }).includes('free'), steps({ work: true }).join()], [false, true, 'school,work,shift,free,more,done']);
console.log(`PASS: ${checks} comprobaciones de días festivos, vacaciones y preguntas por actividad.`);
