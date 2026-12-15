import assert from 'node:assert/strict';
import { EN, dueDate, initialLanguage, locale, setLanguage, subscribeLanguage, tr } from '../src/workspace/i18n.mjs';
import { PT } from '../src/workspace/i18n-pt.mjs';
import { artistTaskLine, quickTask } from '../src/workspace/personalModel.mjs';
import { calendarDay } from '../src/workspace/calendarModel.mjs';

assert.equal(initialLanguage('?lang=pt-BR', { getItem: () => 'en' }), 'pt');
assert.equal(initialLanguage('?lang=de', { getItem: () => 'en' }), 'en');
assert.equal(initialLanguage('', { getItem: () => 'unknown' }), 'es');

const placeholders = text => Array.from(text.matchAll(/\{\w+\}/g), ([match]) => match).sort();
assert.deepEqual(Object.keys(PT).sort(), Object.keys(EN).sort());
for (const [key, text] of Object.entries(EN)) {
  assert.deepEqual(placeholders(text), placeholders(key), key);
  assert.deepEqual(placeholders(PT[key]), placeholders(key), key);
}

const changes = [];
const unsubscribe = subscribeLanguage(() => changes.push(locale()));
setLanguage('pt');
assert.equal(tr('Espacios. Estás en {name}, {category}', { name: 'Lumbre', category: 'Artista' }), 'Espaços. Você está em Lumbre, Artista');
assert.match(dueDate('2026-12-18'), /sex/i);
setLanguage('en');
assert.match(dueDate('2026-12-18'), /Fri/);
assert.equal(tr('Contenido escrito por Julio'), 'Contenido escrito por Julio');
unsubscribe();
setLanguage('es');
assert.deepEqual(changes, ['pt-BR', 'en-US']);

const today = calendarDay('2026-12-14');
assert.deepEqual(artistTaskLine('Mixar Sódio na sexta-feira', today), { title: 'Mixar Sódio', due: '2026-12-18' });
assert.deepEqual(quickTask('Revisar notas amanhã', today), { title: 'Revisar notas', day: today + 1 });
assert.deepEqual(artistTaskLine('Listen by Friday', today), { title: 'Listen', due: '2026-12-18' });
console.log('PASS: idiomas, cobertura de catálogos, variables, fechas y captura rápida.');
