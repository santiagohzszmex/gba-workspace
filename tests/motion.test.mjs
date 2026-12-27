// Cómo se mueve la app: las listas se deslizan bien, los tiempos coinciden y todo respeta «reducir movimiento».
import fs from 'node:fs';
import { PACE, flowMoves } from '../src/workspace/motion.mjs';
let done = 0; const ok = (value, what) => { if (!value) throw new Error(`Falló: ${what}`); done++; };
const same = (a, b, what) => ok(JSON.stringify(a) === JSON.stringify(b), `${what}: ${JSON.stringify(a)}`);
const at = (x, y, group) => ({ x, y, group });

same(flowMoves({ a: at(0, 0), b: at(0, 50) }, { a: at(0, 0), b: at(0, 50) }), { moved: [], fresh: [], gone: [] }, 'sin cambios nada se mueve');
same(flowMoves({ a: at(0, 0), b: at(0, 50) }, { b: at(0, 0) }), { moved: [{ id: 'b', x: 0, y: 50 }], fresh: [], gone: ['a'] }, 'al quitar una, la de abajo sube desde donde estaba');
same(flowMoves({ a: at(0, 0) }, { n: at(0, 0), a: at(0, 50) }), { moved: [{ id: 'a', x: 0, y: -50 }], fresh: ['n'], gone: [] }, 'la nueva aparece y la otra baja');
same(flowMoves({ a: at(0, 0.4) }, { a: at(0, 1) }), { moved: [], fresh: [], gone: [] }, 'medio pixel no cuenta');
// El grupo ya lleva a sus filas: no se mueven dos veces.
same(flowMoves({ g: at(0, 100), a: at(0, 120, 'g') }, { g: at(0, 60), a: at(0, 80, 'g') }).moved, [{ id: 'g', x: 0, y: 40 }], 'la fila viaja con su grupo');
same(flowMoves({ g: at(0, 0), h: at(0, 100), a: at(0, 20, 'g') }, { g: at(0, 0), h: at(0, 60), a: at(0, 80, 'h') }).moved, [{ id: 'h', x: 0, y: 40 }, { id: 'a', x: 0, y: -100 }], 'al cambiar de grupo sale de su lugar exacto');
// Un grupo que aparece trae a sus filas: sólo entra el grupo.
same(flowMoves({}, { g: at(0, 0), a: at(0, 20, 'g') }).fresh, ['g'], 'grupo nuevo, una sola entrada');

const read = file => fs.readFileSync(new URL(`../src/workspace/${file}`, import.meta.url), 'utf8'), css = read('motion.css');
for (const [name, ms] of Object.entries(PACE)) ok(css.includes(`--mo-${name}: ${ms}ms`), `mismo tiempo en css y código: ${name}`);
ok(/prefers-reduced-motion: reduce[^]*animation-duration: \.01ms !important[^]*animation-iteration-count: 1 !important/.test(css), 'quieto con «reducir movimiento»');
ok(/const still = node => [^\n]*calm\(\)/.test(read('motion.mjs')), 'y también lo que se mueve con código');
for (const entry of ['desktop.jsx', '../web.jsx']) ok(read(entry).includes('motion.css'), `cargado en ${entry}`);
ok(/gw-topbar, \.gw-sections-bar, \.gw-production-bar[^{]*\{ scale: 1; \}/.test(css), 'las barras de arriba se quedan como están');
// Guardar no espera a la animación.
const toggle = read('PersonalSpace.jsx').match(/async function toggleRow[^]*?\n  \}/)[0];
ok(toggle.indexOf('api.updateTask') < toggle.indexOf('await seen'), 'la tarea se manda a guardar antes de la pausa');
console.log(`movimiento: ${done} comprobaciones`);
