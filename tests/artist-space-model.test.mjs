import assert from 'node:assert/strict';
import { blankArtistSpace, conceptChanged, newDecision, projectDecisions, versionNumber, ACCENTS, ACCESS, accentColor, contributions, calendarRows, cleanPalette, ideaTitle, importantTasks, initials, lastStop, looseIdeas, newIdea, normalizeLink, openProjects, projectIdeas, relativeTime, seedArtistSpace, upgradeArtistSpace, addMoment, removeMoment, momentIndexAt, sortMoments, carryMoments, addComment, removeComment, canComment } from '../src/workspace/artistModel.mjs';

let checks = 0;
const check = (fn) => { fn(); checks += 1; };
const today = '2026-12-14';
const space = seedArtistSpace({ name: 'Lumbre', discipline: 'music' }, today);
const [album] = space.projects;

check(() => assert.equal(space.profile.alias, 'Lumbre'));
check(() => assert.equal(openProjects(space).length, 2));
check(() => assert.equal(looseIdeas(space).length, 3, 'tres ideas sin obra en el ejemplo (texto, voz y enlace)'));
check(() => assert.equal(projectIdeas(space, album.id).length, 3));
check(() => assert.equal(importantTasks(space.tasks.filter(t => t.projectId === album.id))[0].title, 'Probar otra toma del coro', 'lo marcado va primero'));
check(() => assert.ok(importantTasks(space.tasks).length <= 3, 'lo importante son pocos pendientes'));
check(() => assert.equal(importantTasks([{ title: 'a', done: true }]).length, 0, 'lo terminado no es importante'));
check(() => { const stop = lastStop(space, album.id); assert.equal(stop.type, 'task'); assert.equal(stop.title, 'Probar otra toma del coro'); });
check(() => assert.equal(lastStop(space, 'otra'), null));
check(() => assert.equal(relativeTime('2026-12-14T09:00:00', new Date('2026-12-14T20:00:00')), 'hoy'));
check(() => assert.equal(relativeTime('2026-12-13T09:00:00', new Date('2026-12-14T20:00:00')), 'ayer'));
check(() => assert.equal(relativeTime('2026-12-08T09:00:00', new Date('2026-12-14T20:00:00')), 'hace 6 días'));
check(() => assert.equal(initials('Ana Ruiz'), 'AR'));
check(() => assert.equal(initials('lumbre'), 'LU'));
check(() => assert.deepEqual(cleanPalette('4b1528 #ba7517'), ['#4B1528', '#BA7517']));
check(() => assert.equal(cleanPalette('rojo'), null));
check(() => assert.equal(normalizeLink('youtube.com/watch?v=1'), 'https://youtube.com/watch?v=1'));
check(() => assert.equal(normalizeLink('javascript:alert(1)'), ''));
check(() => assert.equal(normalizeLink('hola'), ''));
check(() => { const idea = newIdea({ text: '  Coro en voz baja ' }); assert.equal(idea.kind, 'text'); assert.deepEqual(idea.projectIds, []); assert.equal(idea.text, 'Coro en voz baja'); });
check(() => assert.deepEqual(newIdea({ text: 'x', projectId: album.id }).projectIds, [album.id], 'dentro de una obra, la idea se queda ahí'));
check(() => assert.equal(newIdea({ file: { name: 'farol.jpg', size: 10, type: 'image/jpeg' } }).kind, 'photo'));
check(() => assert.equal(newIdea({ file: { name: 'puente.webm', size: 10, type: 'audio/webm' } }).kind, 'voice'));
check(() => assert.equal(newIdea({ link: 'pinterest.com/pin/1' }).kind, 'link'));
check(() => assert.throws(() => newIdea({ text: '  ' }), /Escribe la idea/));
check(() => assert.throws(() => newIdea({ text: 'x', link: 'nada' }), /enlace/));
check(() => assert.equal(ideaTitle({ kind: 'link', link: 'https://www.pinterest.com/a' }), 'pinterest.com'));
check(() => { const rows = calendarRows(space, album.id); assert.ok(rows.events.some(e => e.kind === 'milestone'), 'el lanzamiento aparece en el calendario'); assert.ok(rows.events.every(e => e.project_id === album.id)); });
check(() => assert.equal(accentColor('nada'), ACCENTS.tinta.color));
check(() => { const other = seedArtistSpace({ discipline: 'writing' }, today); assert.equal(other.profile.alias, 'Lumbre'); assert.equal(other.collaborators.length, 0); });

check(() => { assert.equal(space.versions.length, 3, 'tres versiones de ejemplo'); assert.ok(space.collaborators.some(person => person.status === 'invited'), 'una invitación pendiente'); });
check(() => { const diego = space.collaborators.find(person => person.name === 'Diego Paz'); assert.equal(diego.access, 'edit'); assert.equal(contributions(space, diego.id).length, 2, 'Diego subió dos mezclas'); assert.equal(contributions(space, '').length, 0); });
check(() => assert.deepEqual(Object.keys(ACCESS), ['edit', 'comment', 'view']));

check(() => {
  const old = seedArtistSpace({}, today); delete old.seed; old.versions = []; old.ideas = old.ideas.filter(idea => idea.kind !== 'voice');
  old.collaborators = old.collaborators.filter(person => person.name !== 'Mar Soto').map(({ access, status, gbaId, ...person }) => person);
  old.tasks.push({ id: 'mine', projectId: old.projects[0].id, title: 'Mezclar', due: '', done: false, important: true, notes: '', log: [] });
  const next = upgradeArtistSpace(old, today);
  assert.equal(next.seed, 5); assert.ok(next.tasks.some(task => task.id === 'mine'), 'conserva lo que hizo la persona');
  assert.equal(next.versions.length, 3); assert.ok(next.versions.every(version => version.projectId === old.projects[0].id));
  assert.ok(next.ideas.some(idea => idea.kind === 'voice')); assert.equal(next.collaborators.length, 3);
  assert.ok(next.collaborators.every(person => person.access));
  const diego = next.collaborators.find(person => person.name === 'Diego Paz'); assert.equal(contributions(next, diego.id).length, 2);
  assert.equal(upgradeArtistSpace(next, today), next, 'no se aplica dos veces');
});

// Momentos
check(() => { assert.equal(space.seed, 5); assert.ok(space.versions.every(version => version.moments.length >= 3 && version.sample.sections), 'cada versión de ejemplo es una canción con momentos'); });
check(() => {
  const mix = space.versions.find(version => version.file.name === 'Sodio · mezcla 2.wav');
  const total = mix.sample.sections.reduce((sum, part) => sum + part.seconds, 0);
  assert.equal(total, 90); assert.ok(mix.moments.every(moment => moment.at < total), 'los momentos caen dentro de la canción');
  assert.equal(mix.moments.find(moment => moment.label === 'Se va la batería').at, 44);
  const drop = mix.sample.sections.slice(0, 2).reduce((sum, part) => sum + part.seconds, 0);
  assert.equal(drop, 44, 'la batería de verdad se va en 0:44'); assert.ok(!mix.sample.sections[2].drums);
});
check(() => {
  let list = addMoment([], 30.4, '  Puente  '); assert.deepEqual(list.map(item => [item.at, item.label]), [[30, 'Puente']]);
  list = addMoment(list, 10, 'Intro'); assert.deepEqual(list.map(item => item.at), [10, 30]);
  assert.equal(addMoment(list, 12, '   ').length, 2, 'sin nombre no se guarda');
  assert.equal(addMoment(list, 30, 'Puente nuevo').find(item => item.at === 30).label, 'Puente nuevo', 'el mismo segundo se reemplaza');
  assert.equal(addMoment(list, -5, 'Antes').find(item => item.label === 'Antes').at, 0);
  assert.equal(removeMoment(list, list[0].id).length, 1);
});
check(() => {
  const list = sortMoments([{ id: 'b', at: 40, label: 'B' }, { id: 'a', at: 0, label: 'A' }, { id: 'c', at: 52, label: 'C' }]);
  assert.deepEqual([momentIndexAt(list, 0), momentIndexAt(list, 39), momentIndexAt(list, 40), momentIndexAt(list, 80)], [0, 0, 1, 2]);
  const carried = carryMoments(list); assert.deepEqual(carried.map(item => item.at), [0, 40, 52]); assert.ok(carried.every((item, i) => item.id !== list[i].id), 'ids nuevos');
});
check(() => {
  const second = { ...seedArtistSpace({ name: 'Lumbre', discipline: 'music' }, today), seed: 2 };
  second.versions = second.versions.map(({ moments, ...version }) => ({ ...version, sample: { notes: [220], seconds: 6 } }));
  second.documents[0] = { ...second.documents[0], content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: 'tr(' }] }] } };
  second.versions.push({ id: 'propia', projectId: second.projects[0].id, note: '', by: '', createdAt: today, file: { name: 'mía.wav', size: 10, type: 'audio/wav' } });
  const next = upgradeArtistSpace(second, today);
  assert.equal(next.seed, 5); assert.ok(next.versions.filter(version => version.sample).every(version => version.moments.length && version.sample.sections));
  assert.ok(!next.versions.find(version => version.id === 'propia').moments, 'no toca versiones subidas por la persona');
  assert.ok(!JSON.stringify(next.documents[0].content).includes('"tr("'), 'repara el texto de ejemplo dañado');
});

// Comentarios
check(() => {
  const mix = space.versions.find(version => version.comments);
  assert.equal(mix.file.name, 'Sodio · mezcla 2.wav'); assert.equal(mix.comments.length, 3);
  assert.ok(mix.comments.filter(comment => comment.by).every(comment => space.collaborators.some(person => person.id === comment.by)), 'los autores son colaboradores');
  assert.deepEqual(mix.comments.map(comment => comment.at), [44, null, 56], 'Diego espera respuesta');
});
check(() => {
  let list = addComment([], { text: '  Más grave el bajo  ', at: 43.6, now: '2026-12-14T12:00:00.000Z' });
  assert.deepEqual([list[0].text, list[0].at, list[0].by], ['Más grave el bajo', 44, '']);
  list = addComment(list, { text: 'Sin tiempo', now: 'x' }); assert.equal(list[1].at, null);
  assert.equal(addComment(list, { text: '   ' }).length, 2, 'vacío no se guarda');
  assert.equal(addComment([], { text: 'x'.repeat(900) })[0].text.length, 500);
  assert.equal(removeComment(list, list[0].id).length, 1);
});
check(() => {
  const [ana, diego, mar] = ['Ana Ruiz', 'Diego Paz', 'Mar Soto'].map(name => space.collaborators.find(person => person.name === name).id);
  assert.deepEqual([canComment(space, ''), canComment(space, ana), canComment(space, diego), canComment(space, mar)], [true, true, true, false]);
});
check(() => {
  const english = { ...space, seed: 4, versions: space.versions.map(({ comments, ...version }) => ({ ...version, file: { ...version.file, name: `EN ${version.file.name}` } })) };
  const next = upgradeArtistSpace(english, today);
  assert.equal(next.versions.find(version => version.comments)?.comments.length, 3, 'reconoce la mezcla por su audio aunque cambie el nombre');
  assert.equal(upgradeArtistSpace(next, today), next, 'no se aplica dos veces');
});
// Decisiones: qué elegiste y por qué.
check(() => {
  const [version, concept] = projectDecisions(space, album.id);
  assert.deepEqual([version.kind, version.number, version.name], ['version', 3, 'Sodio · mezcla 2.wav'], 'la más reciente va primero');
  assert.equal(concept.kind, 'concept'); assert.ok(concept.before && concept.why);
  assert.equal(projectDecisions(space, space.projects[1].id).length, 0, 'cada obra tiene las suyas');
});
check(() => {
  assert.equal(newDecision({ kind: 'concept', projectId: 'a', why: '   ' }), null, 'sin razón no se guarda nada');
  assert.equal(newDecision({ kind: 'concept', projectId: 'a', why: 'x'.repeat(900) }).why.length, 280);
  const oldest = [...space.versions].sort((a, b) => a.createdAt.localeCompare(b.createdAt))[0];
  assert.equal(versionNumber(space, oldest), 1, 'el número es el mismo que se ve en Biblioteca');
});
check(() => assert.deepEqual([conceptChanged('', 'Nuevo'), conceptChanged('Uno', ' Uno '), conceptChanged('Uno', ''), conceptChanged('Uno', 'Dos')], [false, false, false, true], 'sólo pregunta si cambia de rumbo'));
check(() => {
  const { decisions, ...before } = space;
  const next = upgradeArtistSpace(before, today);
  assert.equal(projectDecisions(next, album.id).length, 2, 'la demo guardada recibe los ejemplos');
  assert.equal(upgradeArtistSpace(next, today), next);
  assert.equal(upgradeArtistSpace({ ...next, decisions: [] }, today).decisions.length, 0, 'quitarlas todas no las trae de vuelta');
  const { decisions: none, ...real } = { ...blankArtistSpace({ name: 'Julio' }), versions: [{ id: 'v', projectId: 'p', createdAt: 'x', file: { name: 'demo.wav' } }] };
  assert.equal(upgradeArtistSpace(real, today), real, 'una cuenta real no recibe ejemplos ni se vuelve a guardar');
  assert.deepEqual(projectDecisions(real, 'p'), []);
});
console.log(`PASS: ${checks} comprobaciones del modelo del espacio de artista.`);
