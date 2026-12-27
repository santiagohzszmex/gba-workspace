import assert from 'node:assert/strict';
import { seedArtistSpace } from '../src/workspace/artistModel.mjs';
import * as cloudApi from '../src/workspace/cloudModel.mjs';
const { FREE_BYTES, changeDesign, cloudPiece, cloudUsage, daysLeft, discard, discardDocument, documentBytes, forget, inWork, isCloudPiece, keepMine, newerDesign, openTrash, restore, seedCloud, sizeText, useNewer } = cloudApi;

let checks = 0;
const check = fn => { fn(); checks += 1; };
const now = Date.parse('2026-12-23T12:00:00Z');
const space = seedArtistSpace({ name: 'Lumbre', discipline: 'music' }, '2026-12-23');
const cloud = seedCloud(now);
const [album, other] = space.projects;

check(() => {
  const usage = cloudUsage(space, cloud, now);
  assert.equal(usage.used, usage.grana + usage.ultramar + usage.trash, 'el total es la suma de lo que se muestra');
  assert.equal(usage.free + usage.used, FREE_BYTES);
  assert.equal(usage.ultramar, 2140 + 1870 + 1320 + 980);
  assert.ok(usage.share > 0 && usage.share < 1);
  assert.equal(cloudUsage(space, { ...cloud, base: 9e9 }, now).free, 0, 'pasarse no da espacio negativo');
});
check(() => assert.deepEqual([0, 400, 1870, 48300000, 1320000, 1.37e9, 5e9].map(sizeText), ['0 kB', '1 kB', '2 kB', '48 MB', '1.3 MB', '1.4 GB', '5 GB']));

// Papelera: 30 días y después ya no está.
check(() => {
  assert.deepEqual(cloud.trash.map(row => daysLeft(row, now)), [18, 3]);
  assert.equal(openTrash(cloud, now + 4 * 86400000).length, 1, 'a los 30 días se va');
  assert.equal(openTrash(cloud, now + 19 * 86400000).length, 0);
});
check(() => {
  const item = space.documents[0], row = discardDocument(item, new Date(now).toISOString());
  const without = { ...space, documents: space.documents.slice(1), cloud: discard(cloud, row) };
  assert.equal(row.bytes, documentBytes(item));
  assert.equal(openTrash(without.cloud, now)[0].id, row.id, 'lo último que se quitó va primero');
  const back = restore(without, without.cloud, row.id);
  assert.deepEqual(back.documents.find(doc => doc.id === item.id), item, 'vuelve completo');
  assert.equal(back.cloud.trash.length, 2);
});
check(() => {
  const design = restore(space, cloud, 'trash-cartel');
  assert.equal(design.cloud.designs.length, 5);
  const file = restore(space, cloud, 'trash-ensayo');
  assert.equal(cloudUsage(file, file.cloud, now).used, cloudUsage(space, cloud, now).used, 'restaurar un archivo no cambia el total');
  assert.equal(restore(space, cloud, 'nada'), space);
  assert.deepEqual(forget(cloud, ['trash-cartel', 'trash-ensayo']).trash, []);
});

// Traer un diseño: la obra guarda qué versión eligió y nada cambia hasta que tú digas.
check(() => {
  const design = cloud.designs[0], piece = cloudPiece(album.id, design);
  const withPiece = { ...space, pieces: [piece, ...space.pieces] };
  assert.ok(isCloudPiece(piece) && !isCloudPiece(space.pieces[0]));
  assert.ok(inWork(withPiece, album.id, design.id) && !inWork(withPiece, other.id, design.id), 'otra obra puede traer el mismo');
  assert.equal(newerDesign(piece, cloud), null);
  const later = changeDesign(cloud, design.id);
  assert.equal(piece.version, 3, 'la pieza no cambia sola');
  const newer = newerDesign(piece, later);
  assert.equal(newer.version, 4);
  assert.equal(newerDesign(useNewer(piece, newer), later), null);
  const kept = keepMine(piece, newer);
  assert.deepEqual([kept.version, newerDesign(kept, later)], [3, null], 'quedarse con la suya deja de avisar');
  assert.equal(newerDesign(kept, changeDesign(later, design.id)).version, 5, 'otro cambio vuelve a avisar');
  assert.equal(newerDesign(piece, { ...cloud, designs: [] }), null, 'si el diseño se borró, la pieza se queda');
});
// En la cuenta: lo que manda la base se muestra igual, y cada cosa vuelve a su lugar.
check(() => {
  const { accountCloudView, canRestore, restoreToSpace } = cloudApi;
  const view = accountCloudView({ grana: '1800000000', ultramar: 1200, trash: 300000000, limit: 2000000000, items: [
    { id: 'a', key: 'artist:main', app: 'grana', kind: 'cover', name: 'Marea', bytes: '10', removedAt: '2026-12-20T00:00:00Z' }, { id: 'b', key: 'artist:main', kind: 'document', name: '', bytes: 3 }, { id: 'c', key: 'artist:main', kind: 'file', name: 'x.wav', bytes: 1 }] });
  assert.deepEqual([view.usage.used, view.usage.free, view.usage.share], [2100001200, 0, 1], 'pasarse del límite no da espacio negativo');
  assert.deepEqual(view.trash.map(row => row.name), ['Portada de Marea', 'Documento sin título', 'x.wav']);
  assert.deepEqual(view.trash.map(canRestore), [true, true, false]);
  assert.deepEqual(accountCloudView({}).trash, []);
  const talks = accountCloudView({ grana: 10, mentis: '5', trash: 2, items: [{ id: 't', key: '', app: 'mentis', kind: 'talk', name: '', bytes: 2 }] });
  assert.deepEqual([talks.usage.mentis, talks.usage.used, talks.trash[0].name, canRestore(talks.trash[0])], [5, 17, 'Plática', true], 'las pláticas de Mentis cuentan y se restauran');
  const removed = { ...space.documents[0], projectId: 'ya-no-existe' };
  const back = restoreToSpace({ ...space, documents: [] }, removed.id, { kind: 'document', item: removed });
  assert.equal(back.documents[0].projectId, album.id, 'sin su obra, queda en la primera');
  assert.equal(restoreToSpace(space, 'nueva', { kind: 'cover', item: { projectId: other.id } }).projects.find(item => item.id === other.id).coverId, 'nueva');
  assert.equal(restoreToSpace(space, 'foto', { kind: 'photo', item: {} }).profile.imageId, 'foto');
  const idea = space.ideas[0], without = { ...space, ideas: space.ideas.slice(1) };
  assert.deepEqual(restoreToSpace(without, idea.id, { kind: 'idea', item: idea }).ideas[0], idea);
  assert.equal(restoreToSpace(space, idea.id, { kind: 'idea', item: idea }).ideas.length, space.ideas.length, 'restaurar dos veces no duplica');
});

console.log(`PASS: nube en la demo (${checks} comprobaciones).`);
