// Aviso de versión nueva: quien tenía la web abierta se entera de que ya hay otra publicada.
import assert from 'node:assert/strict';
import { RETURN_GAP, STEADY_GAP, hasNewVersion, packageHere, packageIn, watchNewVersion } from '../src/workspace/newVersion.mjs';
let checks = 0;
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const page = name => `<script type="module" crossorigin src="/workspace/web/assets/index-${name}.js"></script><link href="/workspace/web/assets/index-zz.css">`;
eq(packageIn(page('D4g-IN_2')), '/assets/index-D4g-IN_2.js'); eq(packageIn('<h1>Sin conexión</h1>'), '');
eq(packageHere({ querySelectorAll: () => [{ getAttribute: () => '/otra.js' }, { getAttribute: () => '/workspace/web/assets/index-A1.js' }] }), '/assets/index-A1.js');
eq(packageHere({ querySelectorAll: () => [{ getAttribute: () => '/src/web.jsx' }] }), '', 'en desarrollo no avisa');
const asked = [], serve = (html, ok = true) => async (url, options) => { asked.push([url, options.cache, options.credentials]); return { ok, text: async () => html }; };
eq(await hasNewVersion('/assets/index-A1.js', serve(page('B2'))), true); eq(asked[0], ['/workspace/web/', 'no-store', 'omit'], 'sin caché y sin datos de la cuenta');
eq(await hasNewVersion('/assets/index-A1.js', serve(page('A1'))), false, 'la misma versión no avisa');
eq(await hasNewVersion('/assets/index-A1.js', serve('<h1>Sin conexión</h1>')), false); eq(await hasNewVersion('/assets/index-A1.js', serve(page('B2'), false)), false);
eq(await hasNewVersion('/assets/index-A1.js', async () => { throw Error('sin red'); }), false);
eq(await hasNewVersion('', serve(page('B2'))), false); eq(asked.length, 4, 'sin paquete no pregunta');

const target = () => { const all = new Map(); return { hidden: false, addEventListener: (k, f) => all.set(k, f), removeEventListener: k => all.delete(k), fire: k => all.get(k)?.(), size: () => all.size }; };
const doc = target(), win = target(); let time = 0, calls = 0, notices = 0, answer = false;
const settle = () => new Promise(done => setTimeout(done, 5));
const stop = watchNewVersion(() => notices++, { check: async () => { calls++; return answer; }, now: () => time, doc, win });
win.fire('focus'); await settle(); eq(calls, 0, 'recién abierta no pregunta');
time = RETURN_GAP; win.fire('focus'); doc.fire('visibilitychange'); await settle(); eq([calls, notices], [1, 0], 'una sola pregunta por regreso');
answer = true; time += RETURN_GAP - 1; win.fire('focus'); await settle(); eq(calls, 1);
time += 1; doc.hidden = true; doc.fire('visibilitychange'); await settle(); eq(calls, 1, 'escondida no pregunta');
doc.hidden = false; doc.fire('visibilitychange'); await settle(); eq([calls, notices], [2, 1], 'avisa');
time += RETURN_GAP; win.fire('focus'); await settle(); eq([calls, notices], [2, 2], 'si lo dejaste pasar, vuelve a avisar sin preguntar otra vez');
stop(); eq([doc.size(), win.size()], [0, 0]); eq(STEADY_GAP > RETURN_GAP, true);
console.log(`PASS: ${checks} comprobaciones del aviso de versión nueva.`);
