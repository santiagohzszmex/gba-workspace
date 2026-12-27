// Inicio de los tres espacios: qué frase sale arriba y qué enseñan las tarjetas, según el día.
import * as habitRules from '../src/workspace/personalHabits.mjs';
import { weekday } from '../src/workspace/personalModel.mjs';
import assert from 'node:assert/strict';
import { calendarDay } from '../src/workspace/calendarModel.mjs';
import { dateChoices, dayHours, dayOpening, dayRange, daySlots, documentTail, freeGaps, gradesView, isAutoTitle, isExam, needsDetail, slotLanes, weekAhead } from '../src/workspace/personalDay.mjs';
import { contrast, coverColors, currentVersion, guestOpening, homeIdeas, releaseRoad, songParts, talkOf, mainColors, tileTones, waitingReply, workColor, workOpening, workTheme } from '../src/workspace/artistDay.mjs';
import { lastTouched, overlay } from '../src/workspace/modalMotion.mjs';
import { PALETTES, cleanPalette, freshPalette } from '../src/workspace/artistModel.mjs';
import { PERSONAL_ORIGINAL, PERSONAL_PARTS, personalLook, STUDIO_ORIGINAL, STUDIO_PARTS, studioLook, validColors } from '../src/workspace/personalLook.mjs';
import { SUBJECT_COLORS } from '../src/workspace/personalModel.mjs';
import { stageOf, studioOpening, studioPeople, studioPieces, studioRelease, toRemind, waitingSince } from '../src/workspace/studioDay.mjs';

let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };

// ── Estudiante. Martes 22 de diciembre: Historia 10–11, Matemáticas 12:30–14, Futbol 17–18:30 ──
const today = calendarDay('2026-12-22'), at = (h, m = 0) => h * 60 + m;
const historia = { id: 'h', name: 'Historia', kind: 'materia', grade_scale: 10, schedule: [{ day: 2, start: '10:00', end: '11:00' }, { day: 4, start: '10:00', end: '11:00' }] };
const mate = { id: 'm', name: 'Matemáticas', kind: 'materia', grade_scale: 10, schedule: [{ day: 2, start: '12:30', end: '14:00' }, { day: 3, start: '12:30', end: '14:00' }] };
const futbol = { id: 'f', name: 'Futbol', kind: 'actividad', schedule: [{ day: 2, start: '17:00', end: '18:30' }] };
const subjects = [historia, mate, futbol], task = (id, day, extra = {}) => ({ id, day, title: id, done_at: null, ...extra });
const view = (minute, tasks = [], extra = {}) => { const slots = daySlots({ subjects, tasks, today, minute, ...extra }); return { slots, open: dayOpening({ tasks, today, minute, slots }) }; };
eq(view(at(9)).slots.map(slot => slot.state), ['next', 'later', 'later']);
eq(view(at(10, 30)).open.kind, 'inclass');
const after = view(at(11, 2)); eq([after.open.kind, after.open.slot.subject.name, after.open.recent], ['ask', 'Historia', true], 'al terminar la clase pregunta por la tarea');
eq(after.open.next, today + 2, 'la próxima clase de Historia es el jueves'); eq(view(at(11, 40)).open.recent, false);
eq(view(at(11, 2), [], { no: ['h'] }).open.kind, 'free', '«No dejaron» y ya no pregunta'); eq(view(at(11, 2), [], { ask: false }).slots[0].question, null);
const noted = task('Tarea de Historia', today + 2, { subject: 'historia', created_at: '2026-12-22T17:01:00Z' });
eq(view(at(11, 5), [noted]).slots[0].question, 'yes', 'si ya se anotó, no vuelve a preguntar');
eq(view(at(20, 10)).open.slots.map(slot => slot.subject.name), ['Historia', 'Matemáticas'], 'en la noche repasa todas; de Futbol no pregunta');
eq(view(at(20, 10), [], { no: ['h'] }).open.kind, 'ask', 'si sólo falta una, una pregunta');
eq(view(at(20, 10), [noted], { no: ['m'] }).open.kind, 'what', 'en la noche pregunta qué era lo que se anotó con un toque');
eq(view(at(20, 10), [{ ...noted, title: 'Leer el cap. 5' }], { no: ['m'] }).open.kind, 'evening');
const due = task('Ejercicios', today, { subject: 'Matemáticas' }), busy = view(at(11, 30), [due], { no: ['h'] });
eq([busy.open.kind, busy.open.free, busy.open.here, busy.open.more], ['due', 60, true, 0], 'tiempo libre y lo que se entrega en la clase que sigue');
eq(busy.slots[1].due.map(row => row.id), ['Ejercicios'], 'la entrega se ve dentro de su clase');
eq(view(at(11, 30), [{ ...due, done_at: '2026-12-22T17:20:00Z' }], { no: ['h'] }).open.kind, 'cleared', 'al terminarla lo dice');
eq(dayOpening({ tasks: [task('vieja', today - 2)], today, minute: at(9), slots: [] }).kind, 'late'); eq(dayOpening({ today, minute: at(9) }).kind, 'clear');

ok(isAutoTitle('Tarea de Historia', 'Historia') && isAutoTitle('History homework', 'History') && isAutoTitle('Tarefa nova') && !isAutoTitle('Tarea de Historia', 'Física') && !isAutoTitle('Leer', 'Historia'));
ok(needsDetail(noted) && !needsDetail(noted, { [noted.id]: 'foto' }) && !needsDetail({ ...noted, notes: 'p. 52' }) && !needsDetail({ ...noted, done_at: 'x' }), 'una foto o una nota ya dicen qué era');
ok(isExam({ title: 'Examen de biología' }) && !isExam({ title: 'Examinar la obra' }));
const range = dayRange(busy.slots, at(11, 30)); eq(range, { from: at(9, 30), to: at(19), now: at(11, 30) }); eq(dayRange([], 0), null);
eq(dayRange(busy.slots, at(23)).now, null, 'muy lejos de las clases no se marca «ahora»');
ok(dayHours(range).every(hour => Math.abs(hour - range.now) > 30)); eq(freeGaps(busy.slots, range, at(11, 30)), [{ start: 690, end: 750 }, { start: 840, end: 1020 }]);
eq(Object.values(slotLanes([{ key: 'a', start: 0, end: 60 }, { key: 'b', start: 30, end: 90 }, { key: 'c', start: 90, end: 99 }])), [{ lane: 0, of: 2 }, { lane: 1, of: 2 }, { lane: 0, of: 1 }], 'dos clases a la vez no se tapan');
const week = weekAhead({ tasks: [task('a', today + 1), task('b', today + 9), task('c', null), due], today, slots: busy.slots });
eq([week.days[0].day, week.days.length, week.count, week.someday, week.after], [today + 1, 7, 1, 1, 1], 'lo que ya se ve en una clase no se repite');
eq(weekAhead({ tasks: [task('vieja', today - 3)], today }).days[0], { day: today, tasks: [task('vieja', today - 3)], lessons: [], feast: null, off: [] }, 'lo atrasado sale en «hoy»');
const graded = [task('x', 1, { subject: 'Historia', grade: 9, done_at: 'x' }), task('y', 1, { subject: 'Matemáticas', grade: 7, done_at: 'x' })], grades = gradesView(subjects, graded, today);
eq([grades.general, grades.lowest.subject.name, grades.rows.length], [8, 'Matemáticas', 2]); eq(gradesView([historia], graded, today).lowest, null, 'con una sola materia no hay «la que más te necesita»');
eq(dateChoices(historia, today).next, today + 2); ok(dateChoices(null, today, today + 12).days.includes(today + 12));
const doc = { type: 'doc', content: [{ type: 'heading', content: [{ type: 'text', text: 'Ensayo' }] }, { type: 'paragraph', content: [{ type: 'text', text: 'Las calles guardan lo que la gente olvida.' }] }] };
eq(documentTail(doc, 'Ensayo'), 'Las calles guardan lo que la gente olvida.'); ok(documentTail(doc, '', 20).startsWith('…')); eq(documentTail(null), '');

// ── Artista ──
for (const palette of [['#4B1528', '#BA7517', '#2C2C2A'], ['#33407A', '#E6F1FB'], ['#FFE600'], ['#111111', '#222222'], ['#ff0000', '#00ff00', '#0000ff'], ['#fff'], []]) {
  const theme = workTheme({ palette, accent: 'carmin' }), worst = Math.min(...['ink', 'mute', 'lit'].flatMap(name => [theme.ground, theme.panel, theme.soft].map(ground => contrast(theme[name], ground))), contrast(theme.lit, theme.onlit));
  ok(worst >= 4.5, `${palette.join(' ') || 'sin paleta'}: el texto se lee (${worst.toFixed(2)})`);
}
ok(workTheme({ palette: ['#4B1528', '#BA7517'] }).dark && !workTheme({ palette: ['#33407A', '#E6F1FB'] }).dark);
const work = { id: 'p', title: 'Ciudad', concept: 'La noche', releaseOn: '2027-02-20' }, todo = (id, due, extra = {}) => ({ id, projectId: 'p', title: id, due, done: false, ...extra });
const road = releaseRoad({ project: work, today, tasks: [todo('coro', '2026-12-22'), todo('fotos', '2026-12-29'), todo('hecha', '2027-01-15', { done: true })] });
eq([road.days, road.byWeek, road.marks.length], [60, false, 3]); eq([road.gap.from, road.gap.to, road.gap.last], [today + 8, today + 59, true], 'avisa del hueco antes del estreno');
eq(road.columns.flatMap(column => column.cells).filter(cell => !cell.gone).length, 61, 'un punto por día'); ok(releaseRoad({ project: { ...work, releaseOn: '2027-12-01' }, today, tasks: [] }).byWeek, 'si falta mucho, uno por semana');
eq(releaseRoad({ project: { ...work, releaseOn: '' }, today, tasks: [] }), null); eq(releaseRoad({ project: { ...work, releaseOn: '2026-12-22' }, today, tasks: [] }), null);
const said = [{ id: 1, by: 'ana', createdAt: '1' }, { id: 2, by: '', createdAt: '2' }, { id: 3, by: 'diego', createdAt: '3' }];
eq(waitingReply(said).by, 'diego'); eq(waitingReply(said.slice(0, 2)), null, 'si ya contestaste, nadie espera'); eq(talkOf(said).map(item => item.by), ['ana', 'diego']);
eq(songParts([{ id: 'a', label: 'Voz', at: 15 }], 60).map(part => part.part), [0.25, 0.75]); eq(songParts([], 60), []);
const space = { tasks: [todo('coro', '2026-12-22')], collaborators: [{ projectId: 'p' }], ideas: [], versions: [{ id: 'v1', projectId: 'p', createdAt: '1', sample: {} }, { id: 'v2', projectId: 'p', createdAt: '2', sample: {} }] };
eq([workOpening({ space, project: work, today }).kind, workOpening({ space, project: work, today }).when], ['countdown', 'today']);
eq(workOpening({ space: { ...space, collaborators: [] }, project: { ...work, releaseOn: '' }, today }).missing, ['date', 'people']); eq(workOpening({ space, project: { id: 'z' }, today }).kind, 'fresh');
eq(['2026-12-23', '2026-12-22', '2026-12-01'].map(releaseOn => workOpening({ space, project: { ...work, releaseOn }, today }).kind), ['tomorrow', 'today', 'out']);
eq([currentVersion(space, work, () => true).version.id, currentVersion(space, { ...work, currentVersionId: 'v1' }, () => true).version.id], ['v2', 'v1'], 'la que elegiste o la más nueva');
eq(homeIdeas({ ideas: [{ id: 'i', kind: 'text', text: 'Volver', createdAt: '1', projectIds: [] }] }, 'p').loose.id, 'i', 'sin ideas propias ofrece una suelta');

const habits = { ...habitRules, weekday };
// ── Actividades: gimnasio, correr, leer ──
{
  const wd = habits.weekday(today), monday = today - wd + 1, slot = { day: wd, start: '18:00', end: '19:00' };
  const gym = { id: 'g', name: 'Gimnasio', kind: 'actividad', schedule: [slot] }, run = { id: 'r', name: 'Correr', kind: 'actividad', schedule: [], weekly: 3 }, read = { id: 'l', name: 'Leer', kind: 'personal', schedule: [], weekly: null };
  eq([gym, run, read, { ...historia, weekly: 2 }, { kind: 'trabajo', schedule: [slot] }].map(habits.weeklyGoal), [1, 3, 0, 0, 0], 'días fijos o veces por semana; ni las materias ni el trabajo se cuentan');
  const marks = [{ area_id: 'r', day: monday, state: 'done' }, { area_id: 'r', day: monday - 1, state: 'done' }, { area_id: 'r', day: monday + 1, state: 'skipped' }];
  eq([habits.habitWeek(run, marks, today).done, habits.habitWeek(run, marks, today).days.length], [1, 7], 'cada lunes empieza de nuevo y «hoy no» no cuenta');
  eq(habits.habitsTotal([{ done: 5, goal: 3 }, { done: 0, goal: 2 }]), { done: 3, goal: 5 }, 'hacer de más en una no tapa la otra');
  eq([habits.habitsView([gym], null, today), habits.habitsView([gym, read], [], today).length], [[], 1], 'si la cuenta aún no puede guardarlo, no se ofrece');
  const visit = (minute, checkins) => daySlots({ subjects: [gym], tasks: [], today, minute, checkins })[0], late = 20 * 60;
  eq([visit(late, null).visit, visit(late, []).visit, visit(18 * 60 + 30, []).visit, visit(late, [{ area_id: 'g', day: today, state: 'done' }]).visit], [null, 'ask', null, 'done'], 'pregunta cuando ya pasó su hora');
  eq(dayOpening({ tasks: [], today, minute: late, slots: [visit(late, [])] }).kind, 'went'); eq(visit(late, []).question, null, 'del gimnasio no dejan tarea');
  const once = habits.withMark([], gym, today, 'done'); eq([once.length, habits.withMark(once, gym, today, 'skipped')[0].state, habits.withMark(once, gym, today, null)], [1, 'skipped', []]);
}

// ── Estudio ──
const now = new Date('2026-12-22T18:00:00Z'), ago = days => new Date(+now - days * 864e5).toISOString(), sections = ['home', 'work', 'assignments', 'reviews', 'team'];
const piece = (id, state, extra = {}) => ({ id, project_id: 'p', area_id: 'a', title: id, state, responsible_id: 'leo', ...extra });
const review = { 'review.approve_art': true, 'review.queue_qa': true, 'qa.approve': true, 'publication.approve_final': true, 'content.comment': true, 'task.assign': true };
const tasks = [piece('Portada', 'review'), piece('Archivo', 'in_qa'), piece('Final', 'qa_approved'), piece('Texto', 'in_progress', { responsible_id: 'eva', due_at: ago(2) }), piece('Viñeta', 'pending', { responsible_id: null }), piece('Lista', 'published')];
const data = { tasks, areas: [{ id: 'a', name: 'Arte', specialty: 'art' }], members: [{ user_id: 'yo', display_name: 'Ana' }, { user_id: 'leo', display_name: 'Leo' }, { user_id: 'eva', display_name: 'Eva' }], taskPermissions: Object.fromEntries(tasks.map(row => [row.id, review])), comments: [],
  audit: [{ deliverable_id: 'Archivo', action: 'task.transition', created_at: ago(3) }, { deliverable_id: 'Archivo', action: 'comment.add', created_at: ago(0) }], versions: [{ deliverable_id: 'Portada', created_at: ago(1) }, { deliverable_id: 'Final', created_at: ago(9) }] };
const context = { data, projectId: 'p', actorId: 'yo', sections, now }, pieces = studioPieces(context);
eq(pieces.map(row => [row.task.id, row.stage, row.turn]), [['Archivo', 2, 'review'], ['Portada', 1, 'review'], ['Final', 3, 'review'], ['Viñeta', 0, 'assign'], ['Texto', 0, null], ['Lista', 4, null]], 'primero lo que te toca, y de eso lo que más ha esperado');
eq([pieces[0].waited, pieces[1].waited, pieces[2].waited], [3, 1, null], 'si no se sabe cuándo llegó a esa etapa, no se inventa'); eq(waitingSince(tasks[3], data), null);
eq(stageOf({ state: 'blocked', blocked_from: 'in_qa' }), 2, 'una pieza detenida se queda en su etapa');
const opening = studioOpening({ ...context, coordinates: true, pieces }); eq([opening.kind, opening.piece.task.id, opening.counts.reviews, opening.counts.late], ['review', 'Archivo', 3, 1]);
eq(studioOpening({ ...context, sections: ['home', 'team'], coordinates: true, pieces: studioPieces({ ...context, sections: ['home', 'team'] }) }).kind, 'team', 'si nada te toca, lo que va tarde');
const eva = { ...context, actorId: 'eva', sections: ['home', 'work'], data: { ...data, taskPermissions: {} } }; eq(studioOpening({ ...eva, coordinates: false, pieces: studioPieces(eva) }).kind, 'late', 'a quien le toca hacerla, su entrega');
eq(studioOpening({ ...context, data: { tasks: [] }, pieces: [] }).kind, 'calm');
eq(toRemind({ late: opening.late, data, actorId: 'yo', now }).map(row => row.task.id), ['Texto']);
eq(toRemind({ late: opening.late, data: { ...data, comments: [{ deliverable_id: 'Texto', actor_id: 'yo', created_at: ago(0) }] }, actorId: 'yo', now }), [], 'un recordatorio al día por entrega');
eq(toRemind({ late: opening.late, data: { ...data, taskPermissions: {} }, actorId: 'yo', now }), [], 'sólo donde puedes comentar');
eq(studioPeople({ data, pieces, actorId: 'yo' }).map(row => [row.name, row.review, row.late, row.total]), [['Ana', 3, 0, 3], ['Eva', 0, 1, 1], ['Leo', 0, 0, 0]], 'quién tiene más y quién está libre');
const release = studioRelease({ project: { id: 'p', ends_at: ago(-18) }, data, pieces, now }); eq([release.days, release.published, release.total, release.top.task.id], [18, 1, 6, 'Final']);
eq(studioRelease({ project: { id: 'p' }, data: { events: [{ project_id: 'p', kind: 'editorial', title: 'Salida', starts_at: ago(-9) }] }, pieces, now }).event, 'Salida'); eq(studioRelease({ project: { id: 'p' }, data: {}, pieces, now }), null);
// ── La ventana sale de lo que tocaste ──
eq(overlay({ left: 1222, top: 164, width: 34, height: 34 }, { left: 330, top: 24, width: 620, height: 850 }), 'translate(892px, 140px) scale(0.055, 0.04)', 'la ventana empieza justo encima del engrane');
eq(overlay({ left: 0, top: 0, width: 0, height: 0 }, { left: 0, top: 0, width: 800, height: 400 }), 'translate(0px, 0px) scale(0.01, 0.02)', 'nunca empieza en cero');
eq(lastTouched(), null, 'sin toques, la ventana abre en su lugar');

// ── Colores de cada producción del estudio ──
eq([studioLook([]), studioLook(undefined), studioLook(['azul'])], [null, null, null], 'sin colores (o si la base aún no los tiene), la producción queda como siempre');
eq([STUDIO_ORIGINAL.tones.length, PERSONAL_ORIGINAL.tones.length], [STUDIO_PARTS.length, PERSONAL_PARTS.length]);
for (const { name, colors } of PALETTES) {
  const { style, home, tints } = studioLook(colors), action = style['--g-brand'];
  ok(Math.min(contrast(action, '#ffffff'), contrast(action, style['--g-brand-soft']), contrast(style['--g-brand-hover'], '#ffffff')) >= 4.5, `${name}: los botones de las pestañas de trabajo se leen`);
  ok(contrast(style['--wash'], '#ffffff') < 1.25, `${name}: el fondo donde se revisa arte es claro`);
  ok(Object.values(tints).length === 4 && Object.values(tints).every(({ tone, on }) => contrast(tone, on) >= 4.5) && contrast(home['--ink'], home['--ground']) >= 4.5, `${name}: el inicio se lee`);
}

// ── Colores de la obra: el que la identifica y los que salen de su portada ──
// Mi espacio usa las mismas paletas: el texto se lee en todas las pestañas y en cada tarjeta del inicio.
eq([personalLook([]), personalLook(null), personalLook(['azul'])], [null, null, null], 'sin colores elegidos, Mi espacio queda como siempre');
eq(validColors(['#0B2239', 'azul', '#fff', null, ...Array(9).fill('#1f7a8c')]), ['#0b2239', ...Array(5).fill('#1f7a8c')], 'como los acepta la base: seis, completos y en minúsculas');
for (const { name, colors } of [...PALETTES, { name: 'Amarillo solo', colors: ['#ffe600'] }, { name: 'Casi negro', colors: ['#111111'] }]) {
  const { style, tints } = personalLook(colors), on = (ink, ground) => contrast(style[ink], style[ground]);
  const worst = Math.min(...['--edu-ink', '--edu-muted', '--edu-blue'].flatMap(ink => ['--ground', '--edu-panel', '--edu-soft'].map(ground => on(ink, ground))), on('--edu-on', '--edu-blue'), contrast(style['--paper-lit'], '#ffffff'), ...Object.values(tints).map(tint => contrast(tint.tone, tint.on)));
  ok(worst >= 4.5, `Mi espacio en ${name}: el texto se lee (${worst.toFixed(2)})`);
  ok(!Object.keys(style).some(key => key.startsWith('--subject')), `${name}: las materias conservan su color`);
  eq(Object.keys(tints).sort(), ['classes', 'counts', 'docs', 'grades', 'habits', 'upcoming'], 'un color para cada tarjeta');
}

eq(workColor({ palette: ['#2c2c2a', '#c1121f'] }), '#c1121f', 'el color de la obra es el más vivo de su paleta');
ok(contrast(workColor({ palette: ['#ffd400'] }), '#ffffff') >= 4.5, 'un color claro se oscurece para usarse en botones y puntos');
eq(workColor({ palette: [], accent: 'carmin' }), '#9b1b34', 'sin paleta sigue el color con nombre de antes');
const painted = [...Array(700).fill([20, 33, 61, 255]), ...Array(250).fill([242, 108, 167, 255]), ...Array(48).fill([242, 193, 78, 255]), ...Array(2).fill([0, 255, 0, 255]), ...Array(300).fill([255, 0, 0, 0])].flat();
eq([...mainColors(painted)].sort().join(), '#14213d,#f26ca7,#f2c14e', 'la portada da sus colores, sin manchas sueltas ni lo transparente');
for (const { name, colors } of PALETTES) {
  const theme = workTheme({ palette: colors }), tones = tileTones({ palette: colors }, theme);
  ok(cleanPalette(colors.join(' ')) && new Set(colors).size === colors.length, `${name}: colores válidos y sin repetir`);
  ok(tones.every(({ tone, on }) => contrast(tone, on) >= 4.5) && new Set(tones.map(({ tone }) => tone)).size === 6, `${name}: seis tarjetas distintas que se leen`);
}
// El botón de una obra clara conserva su color: ni el naranja ni el dorado se vuelven café.
for (const [name, lit] of [['Bugambilia', '#b81756'], ['Agave', '#1f6b52']]) ok(workTheme({ palette: PALETTES.find(item => item.name === name).colors }).lit === lit, `${name} usa su color vivo`);
for (const { colors } of PALETTES) { const cover = coverColors({ palette: colors }), theme = workTheme({ palette: colors }); ok(contrast(cover.bottom, cover.on) >= 3 && (theme.dark || contrast(cover.top, theme.ground) >= 1.5), 'la portada sin foto se distingue del fondo y se lee'); }
ok(coverColors({ palette: [], accent: 'carmin' }).top === '#9b1b34' && coverColors({ palette: ['#ffffff', '#123456'] }).top === '#ffffff');
// Una obra nueva nace con color y distinta de las demás.
{ const works = []; for (let i = 0; i < 9; i++) works.push({ palette: freshPalette(works) }); ok(new Set(works.map(item => item.palette.join())).size === 9 && freshPalette(works).length >= 4); const own = freshPalette([]); own.push('x'); ok(!PALETTES[0].colors.includes('x'), 'cambiar la de una obra no toca las listas'); }
// Lo primero que lee quien colabora.
{ const today = calendarDay('2026-12-23'), mine = (due, done = false) => ({ id: due || 'x', personId: 'a', title: 'Fotos', due, done }), open = (tasks, releaseOn) => guestOpening({ today, work: { me: { id: 'a' }, project: { releaseOn }, tasks } });
  ok(open([mine('2026-12-22')]).kind === 'late' && open([mine('2026-12-23')]).kind === 'today' && open([mine('2026-12-24')]).kind === 'later' && open([mine('')]).kind === 'someday');
  ok(open([mine('2026-12-22', true)]).kind === 'done' && open([]).kind === 'free' && open([{ ...mine('2026-12-22'), personId: 'b' }]).kind === 'free', 'lo de otra persona no es suyo');
  ok(open([mine('2026-12-28'), mine('2026-12-24')]).next.due === '2026-12-24' && open([], '2026-12-31').days === 8 && open([]).days === null); }
ok(new Set(PALETTES.map(({ colors }) => workTheme({ palette: colors }).dark)).size === 2, 'hay paletas de inicio claro y oscuro');
eq(mainColors([]).length, 0, 'sin imagen no inventa colores');

// ── Tarjetas chicas: cada una con su color, y el texto siempre se lee ──
for (const palette of [['#4a1528', '#b87514', '#2c2c2a'], ['#f4e9d8', '#1f6b52'], ['#ffffff', '#000000'], ['#ffd400'], ['#808080', '#7f7f7f'], ['#e8d5ff', '#fbe8f0', '#fff'], []]) {
  const project = { palette, accent: 'tinta' }, theme = workTheme(project), tones = tileTones(project, theme);
  eq(tones.length, 6, 'un color por tarjeta');
  ok(tones.every(({ tone, on }) => contrast(tone, on) >= 4.5), `se lee sobre ${palette}`);
  ok(tones.every(({ tone }) => contrast(tone, theme.ground) >= 1.2), `se distingue del fondo con ${palette}`);
  ok(new Set(tones.map(({ tone }) => tone)).size >= 3, `hay variedad con ${palette}`);
}
const five = ['#264653', '#2a9d8f', '#e9c46a', '#f4a261', '#e76f51'];
eq(tileTones({ palette: five }).slice(0, 5).map(({ tone }) => tone.toLowerCase()).join(), five.join(), 'los colores del artista van primero, en su orden');
for (const [id, { ink }] of Object.entries(SUBJECT_COLORS)) ok(contrast(ink, '#ffffff') >= 4.5, `${id} se lee en blanco`);
ok(contrast('#e2ab3d', '#2b1d05') >= 4.5, 'el oro claro lleva texto oscuro');
ok(contrast('#ffb685', SUBJECT_COLORS.carmin.ink) >= 4.5, 'lo que va tarde se lee sobre carmín');
const lighter = hex => '#' + [1, 3, 5].map(at => Math.round(parseInt(hex.slice(at, at + 2), 16) * 0.52 + 255 * 0.48).toString(16).padStart(2, '0')).join('');
for (const [id, { ink }] of Object.entries(SUBJECT_COLORS)) ok(contrast(lighter(ink), '#2a2726') >= 4.5, `la fecha de ${id} se lee en «Lo que viene»`);

console.log(`PASS: ${checks} comprobaciones del inicio de cada espacio según el día.`);
