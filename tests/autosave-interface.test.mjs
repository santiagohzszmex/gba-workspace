// Grana · Guardado automático en los editores del equipo y avisos sin nombre de equipo fijo.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { DAY, clearRecovery, readRecovery, writeRecovery } from '../src/workspace/draftRecovery.js';
const store = new Map(), storage = { getItem: key => store.get(key) ?? null, setItem: (key, value) => store.set(key, value), removeItem: key => store.delete(key) };
const read = file => fs.readFile(`src/workspace/${file}`, 'utf8');
const payload = { value: { title: 'Paleta' }, paletteText: '', content_document: { type: 'doc' } };
writeRecovery('ana', 'reference:r1', payload, 3, 0, storage);
assert.deepEqual(readRecovery('ana', 'reference:r1', storage).payload, payload);
assert.equal(readRecovery('leo', 'reference:r1', storage), null, 'el borrador es sólo de quien lo escribió');
assert.equal(readRecovery('ana', 'reference:r1', storage, Date.now() + 2 * DAY), null);
assert.equal(readRecovery('ana', 'reference:r1', storage, Date.now() + 2 * DAY, 30 * DAY).revision, 3, 'las referencias se conservan 30 días');
clearRecovery('ana', 'reference:r1', storage);
assert.equal(readRecovery('ana', 'reference:r1', storage), null);
const [reference, library, work, support, notices] = await Promise.all(['ReferenceEditor.jsx', 'EditionDocuments.jsx', 'WorkEditor.jsx', 'SupportDocuments.jsx', 'Notifications.jsx'].map(read));
assert.match(reference, /writeRecovery\(actorId, draftKey/); assert.match(library, /<ReferenceEditor [^\n]*actorId=\{actorId\}/);
for (const editor of [work, support]) { assert.match(editor, /,\s*(error \? 10000 : )?1500\)/); assert.match(editor, /visibilitychange/); }
assert.doesNotMatch(notices, /useUnitName|\{unitName\}/, 'los avisos no nombran a un equipo');
console.log('PASS: guardado automático de entregas, documentos y referencias; avisos sin equipo fijo.');
