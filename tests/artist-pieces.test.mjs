import assert from 'node:assert/strict';
import { seedArtistSpace, upgradeArtistSpace } from '../src/workspace/artistModel.mjs';
import { PIECE_TEMPLATES, daysToRelease, finishPiece, newPiece, pieceCredits, pieceIngredients, projectPieces, reopenPiece, templatesFor } from '../src/workspace/pieceModel.mjs';

let checks = 0;
const check = fn => { fn(); checks += 1; };
const today = '2026-12-15';
const space = seedArtistSpace({ name: 'Lumbre', discipline: 'music' }, today);
const album = space.projects[0];

// Qué piezas tiene sentido hacer según el tipo de obra.
check(() => {
  assert.deepEqual(templatesFor(album), ['post', 'story', 'poster', 'booklet', 'press'], 'un álbum: portada, historia, cartel, cuadernillo y prensa');
  assert.deepEqual(templatesFor({ format: 'Videoclip' }), ['poster', 'story', 'post', 'press']);
  assert.deepEqual(templatesFor({ format: 'Colección fotográfica' })[0], 'poster');
  assert.deepEqual(templatesFor({ format: 'Otra' }), ['post', 'poster', 'story', 'press']);
  assert.deepEqual(templatesFor(undefined), ['post', 'poster', 'story', 'press']);
  for (const id of new Set(['music', 'Videoclip', 'Libro', 'Otra'].flatMap(format => templatesFor({ format })))) assert.ok(PIECE_TEMPLATES[id], `existe ${id}`);
});

// Créditos: sólo quienes aceptaron, juntos por función y en el orden de las funciones.
check(() => {
  assert.deepEqual(pieceCredits(space, album.id), [{ role: 'Fotografía', names: ['Ana Ruiz'] }, { role: 'Mezcla', names: ['Diego Paz'] }], 'la invitación de Mar sin aceptar no sale');
  const more = { ...space, collaborators: [...space.collaborators, { id: 'x', projectId: album.id, name: 'Eva', role: 'Fotografía', status: 'active' }, { id: 'y', projectId: album.id, name: 'Sin rol', status: 'active' }] };
  const credits = pieceCredits(more, album.id);
  assert.deepEqual(credits[0], { role: 'Fotografía', names: ['Ana Ruiz', 'Eva'] });
  assert.deepEqual(credits.at(-1), { role: 'Otra', names: ['Sin rol'] }, 'sin función va en «Otra»');
  assert.deepEqual(pieceCredits(space, space.projects[1].id), [], 'otra obra no hereda créditos');
});

// Lo que recibe Ultramar: lo que hay y lo que falta, sin impedir empezar.
check(() => {
  const booklet = pieceIngredients(space, album, 'booklet');
  assert.deepEqual(booklet.map(item => item.key), ['cover', 'title', 'credits']);
  assert.deepEqual(booklet.map(item => item.ok), [false, true, true], 'el álbum de ejemplo no tiene portada');
  assert.match(booklet[2].text, /2 colaboradores/);
  const story = pieceIngredients(space, { ...space.projects[1], releaseOn: '' }, 'story');
  assert.equal(story.find(item => item.key === 'date').ok, false);
  const press = pieceIngredients(space, { ...album, coverId: 'c1', concept: '  ' }, 'press');
  assert.deepEqual(press.map(item => [item.key, item.ok]), [['title', true], ['concept', false], ['credits', true], ['cover', false]], 'la foto todavía no viaja a Ultramar');
  assert.match(pieceIngredients(space, { ...album, palette: ['#000000'] }, 'post').find(item => item.key === 'palette').text, /1 color/);
  assert.deepEqual(pieceIngredients(space, album, 'nada'), []);
});

// Una pieza nace en Ultramar, pasa a lista y puede volver.
check(() => {
  const piece = newPiece(album.id, 'poster', '2026-12-15T10:00:00.000Z');
  assert.deepEqual([piece.status, piece.readyAt, piece.template], ['shaping', null, 'poster']);
  assert.throws(() => newPiece(album.id, 'tarjeta'), /no existe/);
  const ready = finishPiece(piece, '2026-12-16T10:00:00.000Z');
  assert.deepEqual([ready.status, ready.readyAt, ready.updatedAt], ['ready', '2026-12-16T10:00:00.000Z', '2026-12-16T10:00:00.000Z']);
  const again = reopenPiece(ready, '2026-12-17T10:00:00.000Z');
  assert.deepEqual([again.status, again.readyAt], ['shaping', '2026-12-16T10:00:00.000Z'], 'conserva cuándo estuvo lista');
});

// La demo trae dos piezas y la obra las ve en orden, la más reciente primero.
check(() => {
  assert.equal(space.seed, 5);
  const mine = projectPieces(space, album.id);
  assert.deepEqual(mine.map(piece => [piece.template, piece.status]), [['poster', 'shaping'], ['post', 'ready']]);
  assert.deepEqual(projectPieces(space, space.projects[1].id), []);
  assert.deepEqual(projectPieces({ pieces: undefined }, album.id), [], 'una demo vieja sin piezas no truena');
  assert.deepEqual(seedArtistSpace({ discipline: 'writing' }, today).pieces, []);
});

// Una demo guardada antes de las piezas las recibe una vez, en su obra, sin tocar lo demás.
check(() => {
  const { pieces, ...old } = { ...space, seed: 4, projects: space.projects.map(project => ({ ...project, id: `mia-${project.id}` })) };
  old.tasks = [{ id: 'propia', projectId: old.projects[0].id, title: 'Mezclar', done: false }];
  const next = upgradeArtistSpace(old, today);
  assert.equal(next.seed, 5);
  assert.equal(next.pieces.length, 2);
  assert.ok(next.pieces.every(piece => piece.projectId === old.projects[0].id), 'van a la obra guardada, aunque tenga otro id');
  assert.deepEqual(next.tasks, old.tasks);
  assert.equal(next.versions, old.versions, 'no rehace las versiones con comentarios');
  assert.equal(upgradeArtistSpace(next, today), next, 'no se aplica dos veces');
  const renamed = upgradeArtistSpace({ ...old, projects: old.projects.map(project => ({ ...project, title: 'Otra cosa' })) }, today);
  assert.deepEqual(renamed.pieces, [], 'si la obra de ejemplo ya no está, no inventa piezas');
  const kept = upgradeArtistSpace({ ...old, pieces: [{ id: 'p', projectId: 'x', template: 'post', status: 'ready', updatedAt: today }] }, today);
  assert.equal(kept.pieces.length, 1, 'conserva las piezas que ya existían');
});

// Días para el lanzamiento (historia del estreno).
check(() => {
  const base = new Date('2026-12-15T22:00:00');
  assert.equal(daysToRelease({ releaseOn: '2026-12-20' }, base), 5);
  assert.equal(daysToRelease({ releaseOn: '2026-12-15' }, base), 0);
  assert.equal(daysToRelease({ releaseOn: '2026-12-10' }, base), -5);
  assert.equal(daysToRelease({}, base), null);
});

console.log(`PASS: ${checks} comprobaciones de las piezas de Ultramar.`);
