// Inicio como escritorio: reglas del acomodo libre y su conversión desde los inicios de antes.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DESK, addToDesk, arrangeDesk, deskFromList, deskRows, deskSize, fitWidget, keepHidden, normalizeDesk, placeWidget, readingOrder, removeFromDesk, stretchRows, tidyDesk } from '../src/workspace/deskLayout.mjs';
import { DEFAULT_HOME, DESK_RULES, deskToHome, homeToDesk, isOriginalHome, normalizeHome, widgetsAvailable } from '../src/workspace/personalModel.mjs';

let checks = 0;
const ok = (value, message) => { assert.ok(value, message); checks++; };
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const rules = { a: { w: 12, h: 6, minW: 4, minH: 3 }, b: { w: 12, h: 6, minW: 4, minH: 3 }, c: { w: 24, h: 5, minW: 6, minH: 2 } };
const clean = list => list.every((p, i) => p.x >= 0 && p.y >= 0 && p.x + p.w <= DESK.cols
  && list.every((q, j) => i === j || p.x >= q.x + q.w || q.x >= p.x + p.w || p.y >= q.y + q.h || q.y >= p.y + p.h));
const get = (list, id) => list.find(item => item.id === id);

const start = deskFromList([{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'ajeno' }], rules);
eq(start.map(({ id, x, y }) => [id, x, y]), [['a', 0, 0], ['b', 12, 0], ['c', 0, 6]], 'llena renglones y omite lo desconocido');

// Mover: a cualquier lugar, con huecos; nunca se enciman ni se salen.
const far = placeWidget(start, 'a', { x: 7, y: 20 }, rules);
eq([get(far, 'a').x, get(far, 'a').y], [7, 20], 'puede dejar huecos'); eq(get(far, 'b'), get(start, 'b'), 'los demás no se mueven');
const swapped = placeWidget(start, 'a', { x: 12, y: 0 }, rules);
eq([get(swapped, 'a').x, get(swapped, 'b').x], [12, 0], 'encima de otro igual, se intercambian');
const pushed = placeWidget(start, 'c', { y: 0 }, rules);
ok(get(pushed, 'c').y === 0 && get(pushed, 'a').y === 5 && get(pushed, 'b').y === 5 && clean(pushed), 'los que estorban bajan sólo lo necesario');
eq(get(placeWidget(start, 'a', { x: -9, y: -9 }, rules), 'a'), get(start, 'a')); eq(get(placeWidget(start, 'a', { x: 99, y: 30 }, rules), 'a').x, 12, 'no se sale por la derecha');
ok(placeWidget(start, 'a', {}, rules) === start && placeWidget(start, 'nada', { x: 1 }, rules) === start, 'sin cambios es el mismo acomodo');

// Tamaño: del mínimo a todo el ancho.
eq([get(placeWidget(start, 'a', { w: 1, h: 1 }, rules), 'a')].map(({ w, h }) => [w, h]), [[4, 3]], 'respeta el mínimo');
const wide = placeWidget(start, 'a', { w: 24 }, rules); ok(get(wide, 'a').w === 24 && get(wide, 'b').y === 6 && clean(wide), 'al crecer empuja');
eq(fitWidget({ id: 'a', x: 'x', w: NaN, h: 9e9 }, rules.a), { id: 'a', x: 0, y: 0, w: 12, h: 40 });

// Muchos cambios seguidos, siempre sin encimarse.
let random = 7; const next = n => (random = random * 16807 % 2147483647) % n;
let board = start;
for (let i = 0; i < 400; i++) { board = placeWidget(board, 'abc'[next(3)], next(2) ? { x: next(24), y: next(20) } : { w: next(26), h: next(14) }, rules); assert.ok(clean(board), `se encimó en el cambio ${i}`); }
ok(clean(board), '400 cambios sin encimarse');

ok(clean(tidyDesk(far)) && get(tidyDesk(far), 'a').y < 20 && get(tidyDesk(far), 'a').x === 7, '«Acomodar» sube sin cambiar de columna');
eq(removeFromDesk(start, 'a').length, 2); eq(get(addToDesk(removeFromDesk(start, 'a'), 'a', rules), 'a'), get(start, 'a'), 'al agregar usa el primer hueco');
eq(addToDesk(start, 'a', rules), start, 'no se repite'); eq(deskRows(start), 11); eq(readingOrder(far).map(item => item.id), ['b', 'c', 'a']);

// El acomodo original se ajusta a su contenido: cada fila mide lo que pide su widget más alto, sin huecos ni encimarse.
const grown = stretchRows(start, { a: 9, b: 4, c: 12 });
eq(grown.map(({ id, y, h }) => [id, y, h]), [['a', 0, 9], ['b', 0, 9], ['c', 9, 12]]); ok(clean(grown));
eq(stretchRows(start, {}).map(item => item.h), [7, 7, 7], 'sin medidas usa el suyo, con un mínimo'); eq(stretchRows(start, { c: 900 }).at(-1).h, 40);

// Lo guardado se limpia.
eq(normalizeDesk('roto', rules), null);
const fixed = normalizeDesk([{ id: 'a', x: 0, y: 0, w: 12, h: 6 }, { id: 'a', x: 5, y: 5, w: 5, h: 5 }, { id: 'toString', x: 0, y: 0 }, null, { id: 'b', x: 3, y: 2, w: 12, h: 6 }], rules);
ok(fixed.length === 2 && clean(fixed), 'sin repetidos, desconocidos ni encimados');

// Lo que hoy no tiene nada que mostrar no ocupa lugar, no se pierde y al aparecer va al final.
const initial = [{ id: 'a' }, { id: 'b' }, { id: 'c' }];
eq(arrangeDesk(null, rules, ['a', 'c'], initial).map(item => item.w), [24, 24], 'el acomodo inicial no deja huecos a la derecha');
const saved = keepHidden(arrangeDesk(null, rules, ['a', 'c'], initial), null, ['a', 'c'], initial);
eq(saved.at(-1), { id: 'b' }); const back = arrangeDesk(saved, rules, ['a', 'b', 'c'], initial);
ok(clean(back) && get(back, 'b').y === deskRows(back.filter(item => item.id !== 'b')), 'lo que aparece después no mueve lo demás');
eq(arrangeDesk([], rules, ['a'], initial), [], 'vacío es una elección');
eq([4, 7, 8, 15, 16].map(w => deskSize(w)), ['small', 'small', 'medium', 'medium', 'large']); eq(deskSize(4, ['medium', 'large']), 'medium'); eq(deskSize(24, ['small', 'medium']), 'medium');

// Mi espacio: el mismo inicio guardado sirve para la lista del celular y para el escritorio.
const all = Object.keys(DESK_RULES), few = widgetsAvailable([]);
const desk = homeToDesk(normalizeHome(null), all); ok(clean(desk) && desk.length === 5); ok(clean(homeToDesk(DEFAULT_HOME, few)));
eq(desk.map(({ id, w }) => [id, w]), [['classes', 24], ['upcoming', 24], ['habits', 12], ['grades', 12], ['docs', 24]], 'el día y la semana a todo lo ancho');
const old = homeToDesk([{ id: 'docs', size: 'small' }, { id: 'upcoming', size: 'large' }], all.filter(id => id !== 'habits'));
eq(old.map(({ id, w }) => [id, w]), [['docs', 6], ['upcoming', 24]], 'un inicio personalizado de antes conserva orden y tamaños');
const joined = homeToDesk([{ id: 'docs', size: 'small' }, { id: 'upcoming', size: 'large' }], all), closed = deskToHome(joined.filter(item => item.id !== 'habits'), normalizeHome([{ id: 'docs', size: 'small' }]), all);
ok(joined.some(item => item.id === 'habits') && clean(joined), 'al agregar una actividad, su tarjeta llega también a un inicio ya acomodado');
eq(joined.filter(item => item.id !== 'habits').map(({ id, x, y }) => [id, x, y]), old.map(({ id, x, y }) => [id, x, y]), 'y no mueve lo que ya estaba');
ok(closed.some(item => item.id === 'sinhabits') && !homeToDesk(closed, all).some(item => item.id === 'habits'), 'si la quitas, no regresa sola');
ok(isOriginalHome(normalizeHome([{ id: 'focus', size: 'large' }, { id: 'docs', size: 'small' }])), 'un acomodo del inicio anterior empieza con el nuevo');
ok(isOriginalHome(normalizeHome(null)) && !isOriginalHome(normalizeHome([{ id: 'docs', size: 'small' }])));
const home = deskToHome(placeWidget(desk, 'docs', { x: 0, y: 0, w: 5 }, DESK_RULES), DEFAULT_HOME, all);
eq(home[0], { id: 'docs', size: 'small', x: 0, y: 0, w: 5, h: 9 }, 'guarda el orden, el lugar y el tamaño'); ok(!isOriginalHome(home));
eq(readingOrder(homeToDesk(normalizeHome(JSON.parse(JSON.stringify(home))), all)), readingOrder(home.filter(item => item.w).map(({ size, ...item }) => item)), 'guardar y leer da el mismo escritorio');
const hidden = deskToHome(homeToDesk(DEFAULT_HOME, few), DEFAULT_HOME, few);
ok(hidden.some(item => item.id === 'grades') && !homeToDesk(hidden, few).some(item => item.id === 'grades') && homeToDesk(hidden, all).some(item => item.id === 'grades'), '«Cómo vas» aparece cuando ya hay materias');

// Mentis le sale a todos, también a quien ya acomodó su inicio; si lo quitas, no regresa solo.
const guest = { mentis: { w: 10, h: 14, minW: 5, minH: 4 }, ...rules }, three = ['mentis', 'a', 'b', 'c'];
const mine = [{ id: 'c', x: 0, y: 0, w: 24, h: 5 }, { id: 'a', x: 2, y: 9, w: 12, h: 6 }];
const greeted = arrangeDesk(mine, guest, three, []);
eq(get(greeted, 'mentis'), { id: 'mentis', x: 0, y: 0, w: 24, h: 5 }, 'llega en una franja hasta arriba');
eq(mine.map(item => ({ ...item, y: item.y + 5 })), greeted.filter(item => item.id !== 'mentis'), 'lo demás baja parejo, con sus huecos'); ok(clean(greeted));
const gap = [{ id: 'a', x: 0, y: 0, w: 12, h: 6 }], inGap = arrangeDesk(gap, guest, three, []);
eq([get(inGap, 'a'), get(inGap, 'mentis')], [gap[0], { id: 'mentis', x: 12, y: 0, w: 10, h: 14 }], 'si arriba hay hueco, nada se mueve');
eq(arrangeDesk([], guest, three, []).map(item => item.id), ['mentis'], 'también en un inicio vacío');
eq(arrangeDesk(mine, rules, ['a', 'b', 'c'], []).length, 2, 'con Mentis apagado no aparece');
eq(removeFromDesk(greeted, 'mentis').map(item => ({ ...item })), mine, 'al quitarlo, todo vuelve a su lugar');
const gone = keepHidden(removeFromDesk(greeted, 'mentis'), mine, three, []);
ok(get(gone, 'sinmentis') && !get(arrangeDesk(gone, guest, three, []), 'mentis'), 'si lo quitas, no regresa');
ok(get(keepHidden(arrangeDesk(gone, rules, ['a', 'b', 'c'], []), gone, ['a', 'b', 'c'], []), 'sinmentis'), 'y se recuerda aunque Mentis se apague un tiempo');
const again = keepHidden(addToDesk(arrangeDesk(gone, guest, three, []), 'mentis', guest), gone, three, []);
ok(get(again, 'mentis') && !get(again, 'sinmentis'), 'agregarlo otra vez borra la marca');
ok(!get(keepHidden(mine, mine, ['a', 'b', 'c'], []), 'sinmentis'), 'guardar con Mentis apagado no cuenta como quitarlo');
const older = homeToDesk(normalizeHome([{ id: 'docs', size: 'small' }, { id: 'upcoming', size: 'large' }]), ['mentis', ...all], { mentis: guest.mentis, ...DESK_RULES });
ok(get(older, 'mentis').y === 0 && older.length === 4 && clean(older), 'también en un inicio guardado como lista');

// Los tres espacios lo usan y salir del espacio de artista guarda lo pendiente.
const read = file => readFileSync(new URL(`../src/workspace/${file}`, import.meta.url), 'utf8');
for (const file of ['PersonalHome.jsx', 'ArtistProductionHome.jsx', 'ProductionHome.jsx']) ok(/<HomeDesk /.test(read(file)), file);
ok(/<DeskBoard /.test(read('HomeKit.jsx')) && /if \(!wide\) return <PhoneBoard /.test(read('HomeKit.jsx')), 'el teléfono tiene su propio inicio');
for (const file of ['PersonalHome.jsx', 'ArtistProductionHome.jsx', 'ProductionHome.jsx']) ok(/phone=\{.*onPhone=\{/.test(read(file)), `${file}: también se acomoda en el teléfono`);
ok(/leaving\.set\(storageKey, saving\)/.test(read('ArtistSpace.jsx')) && /await leaving\.get\(storageKey\)/.test(read('ArtistSpace.jsx')), 'un cambio reciente no se pierde al cambiar de espacio');
console.log(`PASS: ${checks} comprobaciones del inicio como escritorio.`);
