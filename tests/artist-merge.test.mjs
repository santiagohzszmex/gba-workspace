// Dos personas cambian la misma obra a la vez: nada de lo que hizo alguna se pierde.
import assert from 'node:assert/strict';
import { documentsFromOutside, mergeArtistSpace, mergeList, same } from '../src/workspace/artistMerge.mjs';

let checks = 0;
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const text = words => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: words }] }] });
const base = { profile: { name: 'Lune' }, revision: 4,
  projects: [{ id: 'p', title: 'Sodio', concept: 'A', palette: ['#111111'], currentVersionId: 'v1' }],
  tasks: [{ id: 't1', title: 'Fotos', done: false, comments: [{ id: 'c1', text: 'Hola' }] }, { id: 't2', title: 'Mezcla', done: false }, { id: 't3', title: 'Letra', done: false }],
  documents: [{ id: 'd1', title: 'Bio', content: text('Uno'), updatedAt: '1' }], collaborators: [{ id: 'ana', status: 'invited' }], versions: [{ id: 'v1' }], ideas: [] };
const copy = change => { const next = structuredClone(base); change(next); return next; };
const id = () => 'copia';

// Lo mismo aunque la base de datos reacomode las llaves.
eq([same({ a: 1, b: undefined }, { a: 1 }), same({ a: 1, b: [2, { c: 3 }] }, { b: [2, { c: 3 }], a: 1 }), same([], {}), same([1], [1, 2]), same(null, undefined)], [true, true, false, false, false]);
eq(mergeArtistSpace(base, base, base, id), base, 'sin cambios, igual');

// Yo escribo un mensaje y cambio el título; Ana marca el pendiente, contesta y acepta.
let mine = copy(s => { s.tasks[0].comments.push({ id: 'c2', text: 'Mío' }); s.tasks[1].title = 'Mezcla final'; s.projects[0].concept = 'B'; });
let theirs = copy(s => { s.revision = 6; s.tasks[0].done = true; s.tasks[0].comments.push({ id: 'c3', text: 'De Ana' }); s.collaborators[0].status = 'active'; s.projects[0].currentVersionId = 'v2'; s.versions.push({ id: 'v2' }); });
let out = mergeArtistSpace(base, mine, theirs, id);
eq(out.tasks[0].done, true); eq(out.tasks[0].comments.map(c => c.id).sort(), ['c1', 'c2', 'c3']); eq(out.tasks[1].title, 'Mezcla final'); eq(out.collaborators[0].status, 'active');
eq(out.projects[0], { ...base.projects[0], concept: 'B', currentVersionId: 'v2' }, 'cada campo por su lado'); eq(out.versions.map(v => v.id), ['v1', 'v2']); eq(out.revision, 6, 'se guarda sobre lo último');
eq(mergeArtistSpace(theirs, out, theirs, id), out, 'volver a mezclar no cambia ni duplica nada');

// Quitar y agregar.
out = mergeArtistSpace(base, copy(s => { s.tasks.splice(1, 1); }), copy(s => { s.tasks.splice(1, 0, { id: 'n', title: 'Nuevo' }); s.tasks.find(t => t.id === 't2').done = true; }), id);
eq(out.tasks.map(t => t.id), ['t1', 'n', 't3'], 'lo que quité sigue quitado; lo nuevo entra en su lugar');
out = mergeArtistSpace(base, copy(s => { s.tasks[2].title = 'Letra y coro'; }), copy(s => { s.tasks = s.tasks.slice(0, 1); }), id);
eq(out.tasks.map(t => t.id), ['t1', 't3'], 'lo que quitaron allá se va, salvo lo que yo estaba cambiando');
eq(mergeList([], [{ id: 'a' }], [{ id: 'b' }]).map(x => x.id).sort(), ['a', 'b']);
eq(mergeArtistSpace(base, copy(s => { s.tasks.reverse(); }), base, id).tasks.map(t => t.id), ['t3', 't2', 't1'], 'mi orden se respeta');

// El mismo documento escrito por los dos: el mío se queda y el otro va en una copia.
mine = copy(s => { s.documents[0].content = text('Mío'); }); theirs = copy(s => { s.documents[0].content = text('De Ana'); s.documents[0].updatedAt = '2'; });
out = mergeArtistSpace(base, mine, theirs, id);
eq(out.documents.map(d => [d.id, d.content]), [['copia', text('De Ana')], ['d1', text('Mío')]]); eq(out.documents[0].title, 'Bio (otra versión)'); eq(documentsFromOutside(mine, out), []);
eq(mergeArtistSpace(base, mine, mine, id).documents.length, 1, 'el mismo texto no se copia');
out = mergeArtistSpace(base, base, theirs, id); eq(out.documents.length, 1); eq(documentsFromOutside(base, out), ['d1'], 'si sólo escribió Ana, mi editor lo vuelve a leer');
eq(mergeArtistSpace(base, copy(s => { s.documents = []; }), theirs, id).documents.map(d => d.content), [text('De Ana')], 'borré un documento que Ana seguía escribiendo: regresa');
eq(mergeArtistSpace(base, copy(s => { s.documents = []; }), base, id).documents, [], 'si nadie lo tocó, se queda borrado');

// Espacios de antes, sin alguna lista.
const { ideas, documents, ...old } = base; eq(mergeArtistSpace(old, { ...old, ideas: [{ id: 'i' }] }, old, id).ideas, [{ id: 'i' }]);
console.log(`PASS: ${checks} comprobaciones de juntar cambios de dos personas en una obra.`);
