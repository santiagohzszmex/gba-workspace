import assert from 'node:assert/strict';
import { areaByTopic, guessArea, topicLabels, topicsOf } from '../src/workspace/subjectTopics.mjs';
import { weekPlan } from '../src/workspace/weekPlan.mjs';
import { nextClassDay, quickTask } from '../src/workspace/personalModel.mjs';

let count = 0;
const eq = (actual, expected, text) => { assert.deepEqual(actual, expected, text); count += 1; };
const ok = (value, text) => { assert.ok(value, text); count += 1; };
const area = (name, kind = 'materia', schedule = []) => ({ id: name, name, kind, schedule: schedule.map(([day, start, end]) => ({ day, start, end })) });

// Cada materia con su tema, se llame como se llame.
for (const [name, topic] of Object.entries({ 'Pensamiento Matemático III': 'mate', 'Fundamentos del Álgebra': 'mate', 'FUNDAMENTOS DEL ALGEBRA': 'mate', 'Geometría Analítica': 'mate', 'Cálculo Diferencial': 'mate', 'Física II': 'fisica', 'Educación Física': 'fisedu', 'Conciencia Historica': 'historia', 'Cultura de Paz': 'civica', 'Lengua y Comunicación': 'espanol', 'Cultura Digital': 'computo', Humanidades: 'filosofia', 'Administración': 'admin', 'Reacciones químicas: conservación de la materia': 'quimica' }))
  eq([...new Set(topicsOf(name).map(row => row.topic))], [topic], name);
eq(topicsOf('Bloque 3'), []);
eq(topicLabels('Ciencias Naturales, Experimentales y Tecnología'), ['Biología', 'Física', 'Química']);

const mine = [area('Geografía', 'materia', [[1, '07:00', '07:45']]), area('Física II', 'materia', [[2, '07:00', '08:20']]), area('Conciencia Historica'), area('Cultura de Paz'), area('Administración'), area('Arte'), area('Gimnasio', 'actividad'), area('Futbol', 'actividad'), area('Café', 'trabajo'), area('Leer', 'personal')];
const maths = [...mine, area('Pensamiento Matemático', 'materia', [[4, '10:10', '11:30']]), area('Fundamentos del Álgebra', 'materia', [[2, '09:00', '10:00']])];
const said = (text, areas = mine, extra) => { const found = guessArea(text, areas, extra); return found && [found.subject, found.because]; };
// El ejemplo de Santiago: con la materia puesta y sin ella. Si no la tienes, pregunta; no inventa «Matemáticas».
eq(guessArea('investigar que es la parabola', mine), { area: null, subject: '', because: '', sure: false, school: true });
eq(said('Investigar qué es la parábola', maths), ['Pensamiento Matemático', 'parábola']);
eq(said('resolver ecuaciones', maths), ['Fundamentos del Álgebra', 'ecuaciones'], 'entre dos del mismo tema, la de esa rama');
eq(said('ejercicios de mate', maths, { nextDay: item => item.schedule[0]?.day }), ['Fundamentos del Álgebra', 'mate'], 'si da igual, la que toca antes');
eq(said('ejercicios de mate', maths, { nextDay: item => item.schedule[0]?.day, here: maths.at(-2) }), ['Pensamiento Matemático', 'mate'], 'o en la que estás');
// Sus materias por su nombre o por lo que se ve en ellas.
eq(said('Leer el capítulo 4 de historia'), ['Conciencia Historica', 'historia']);
eq(said('mapa mental de la Revolución Mexicana')[0], 'Conciencia Historica', '«mapa mental» no es de Geografía');
eq(said('mapa de climas')[0], 'Geografía');
eq(said('derechos humanos, exposición')[0], 'Cultura de Paz');
eq(said('llevar tacos de futbol')[0], 'Futbol');
eq(said('cubrir turno en el café')[0], 'Café');
// Palabras de escuela sin tema: es de la escuela, pero no se inventa de qué.
for (const text of ['apuntes', 'hacer la investigación', 'estudiar para el examen', 'cartulina para la próxima clase']) eq((({ area: found, subject, school }) => [found, subject, school])(guessArea(text, mine)), [null, '', true], text);
// Lo de todos los días no se confunde con la escuela.
for (const text of ['comprar leche', 'comprar café', 'llamar a mi mamá', 'cita con el doctor', 'fecha límite de la beca', 'revisar la presión de las llantas', 'pagar la luz y la energía', 'Leer', '']) eq(guessArea(text, mine), null, text);
eq(guessArea('investigar vuelos', [area('Gimnasio', 'actividad')]), null, 'sin materias no se habla de la escuela');
// «Conciencia Histórica» recibe lo de historia se escriba como se escriba y sea del tipo que sea; nunca aparece «Historia» si no la tienes.
const war = 'Investigación sobre la Segunda Guerra Mundial';
for (const name of ['Conciencia Histórica', 'conciencia historica', 'Conciencia Histórica II', 'Conciencia Hist.', 'C. Histórica', 'Conciencia Histórca', 'Consciencia Histórica', 'Conciencia Hsitorica', 'Conciencia', 'Conciencia I', 'Hist. de México'])
  for (const kind of ['materia', 'actividad', 'trabajo', 'personal']) eq(said(war, [area('Pensamiento Matemático'), area(name, kind)]), [name, 'Guerra Mundial'], `${name} · ${kind}`);
for (const [name, label] of Object.entries({ 'Mat. III': 'Matemáticas', 'Fis 2': 'Física', Quim: 'Química', 'Lit. Universal': 'Español', 'Geogrfía': 'Geografía', Admon: 'Administración' })) eq(topicLabels(name), [label], name);
for (const name of ['Bloque 3', 'CH', 'Casa', 'Gimnasio', 'Futbol', 'Trabajo', 'Correr', 'Café', 'Danza', 'Familia', 'Taller', 'Proyecto', 'Conciencia ambiental', 'Natación', 'Piano']) eq(topicLabels(name), [], name);
for (const text of [war, 'investigar qué es la parábola', 'fotosíntesis', 'tabla periódica', 'metáforas']) eq(guessArea(text, [area('Bloque 3'), area('Taller A')])?.subject, '', `sin esa materia, pregunta: ${text}`);
eq(said(war, [area('Historia', 'personal'), area('Conciencia Histórica')]), ['Conciencia Histórica', 'Guerra Mundial'], 'entre dos, la que es materia');
eq(said('practicar vocabulary', [area('Arte'), area('Inglés', 'actividad')]), ['Inglés', 'vocabulary'], 'una actividad también');
eq(guessArea('ritmo de la semana', [area('Música', 'actividad')]), null, 'fuera de las materias, una palabra dudosa no basta');
// Con decirle una vez, lo demás de ese tema va a la misma.
const once = [{ title: war, subject: 'Bloque 3' }], blocks = [area('Bloque 3'), area('Arte')];
eq(said('mapa mental de la Revolución Francesa', blocks, { tasks: once }), ['Bloque 3', 'Revolución Francesa']);
eq(guessArea('mapa mental de la Revolución Francesa', blocks, { tasks: [...once, { title: 'Porfiriato', subject: 'Arte' }] }).subject, '', 'si lo pusiste en dos, pregunta');
eq(said('Revolución Francesa', [...blocks, area('Conciencia Histórica')], { tasks: once })[0], 'Conciencia Histórica', 'si ya tienes la materia, gana su nombre');
eq(guessArea('Revolución Francesa', blocks, { tasks: [{ title: war, subject: 'Historia' }] }).subject, '', 'lo guardado en una materia que no tienes no enseña nada');
eq(quickTask('Leer #historia', 100, [area('Conciencia Hist.')]).subject, 'Conciencia Hist.');
// Aprende de lo que ya anotaste.
const odd = [area('Bloque 3'), area('Arte')], before = [{ title: 'Leer sobre Cortázar', subject: 'Bloque 3' }, { title: 'Reseña de Cortázar', subject: 'Bloque 3' }];
eq(said('biografía de Cortázar', odd, { tasks: before }), ['Bloque 3', 'Cortázar']);
eq(guessArea('biografía de Cortázar', odd, { tasks: before.slice(1) }), null, 'una vez no basta');
// «#mate» encuentra la materia aunque no se llame así.
eq(areaByTopic('mate', maths).name, 'Pensamiento Matemático');
eq(quickTask('Ejercicios #mate', 100, maths).subject, 'Pensamiento Matemático');
eq(quickTask('Ejercicios #mate', 100, mine).subject, 'Matemáticas');
ok(nextClassDay(maths.at(-1), 100) > 100);

// La semana de un vistazo.
const week = [area('Geografía', 'materia', [[1, '07:00', '07:45'], [1, '07:55', '08:30']]), area('Historia', 'materia', [[2, '08:35', '09:10']]), area('Gimnasio', 'actividad', [[1, '16:00', '18:00'], [5, '16:00', '18:00']]), area('Música', 'actividad', [[5, '16:00', '17:00']]), area('Futbol', 'actividad', [[6, '16:00', '17:00']])];
const monday = 7 * 3000 + 4, plan = weekPlan(week, monday), all = plan.days.flatMap(item => item.blocks);
eq(plan.days.map(item => item.day), [1, 2, 3, 4, 5, 6], 'el domingo no sale si no se usa');
eq(plan.days[0].blocks.map(item => [item.subject.name, item.start, item.end]), [['Geografía', '7:00', '8:30'], ['Gimnasio', '16:00', '18:00']], 'lo seguido de la misma materia se junta');
eq(plan.days[4].blocks.map(item => [item.lane, item.lanes]), [[0, 2], [1, 2]], 'a la misma hora, lado a lado');
ok(all.every(item => item.height >= 24 && item.top + item.height <= plan.height + .2), 'todo cabe y se alcanza a leer');
eq(plan.marks.map(item => item.time), ['7:00', '8:35', '16:00']);
ok(plan.height < 260, 'las horas vacías no estiran');
const shift = weekPlan([...week, area('Café', 'trabajo', [[3, '09:30', '22:00']])], monday);
ok(shift.height < 460, 'ni un turno largo');
eq(weekPlan([area('Arte')], monday), { days: [1, 2, 3, 4, 5].map(day => ({ day, blocks: [] })), marks: [], height: 0 });
console.log(`subject-topics: ${count} comprobaciones`);
