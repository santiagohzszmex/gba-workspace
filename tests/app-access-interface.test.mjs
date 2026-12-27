// Beta cerrada de Grana: la app pregunta al servidor si la cuenta puede entrar y muestra una pantalla clara si no.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { build } from 'esbuild';
let checks = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; }; const ok = (v, m) => { assert.ok(v, m); checks++; };

await fs.mkdir(path.resolve('release-candidates'),{recursive:true});
const folder = await fs.mkdtemp(path.resolve('release-candidates', 'grana-access-'));
try {
  await build({ stdin: { contents: "export * from './src/workspace/appAccess.js';export {default as ClosedBeta} from './src/workspace/ClosedBeta.jsx';export {default as AppAccessPanel, demoSuggestions, WaitlistPanel} from './src/workspace/AppAccessPanel.jsx';", resolveDir: process.cwd(), sourcefile: 'access-entry.jsx', loader: 'jsx' },
    outfile: path.join(folder, 'access.js'), bundle: true, platform: 'node', format: 'esm', packages: 'external', loader: { '.css': 'empty', '.png': 'dataurl' },
    define: { 'import.meta.env': JSON.stringify({ VITE_SUPABASE_URL: 'https://fixture.supabase.co', VITE_SUPABASE_ANON_KEY: 'fixture-local-only', DEV: false }), __WORKSPACE_BRAND__: '"grana"' }, logLevel: 'error' });
  const m = await import(pathToFileURL(path.join(folder, 'access.js')));
  const render = (c, p) => renderToStaticMarkup(React.createElement(c, p));
  const memory = () => { const map = new Map(); return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, v), removeItem: k => map.delete(k), map }; };

  // Decisión: el servidor manda; sin red, sólo vale un «sí» anterior guardado en el dispositivo.
  eq(m.accessDecision({ data: { grana: true, ultramar: false } }, null).status, 'allowed');
  eq(m.accessDecision({ data: { grana: false, ultramar: true } }, { grana: true }).status, 'denied', 'un «no» del servidor gana al respaldo');
  eq(m.accessDecision({ error: new Error('red') }, { grana: true }), { status: 'allowed', access: { grana: true }, offline: true }, 'sin red con un «sí» anterior');
  eq(m.accessDecision({ error: new Error('red') }, null).status, 'error', 'sin red y sin respaldo no entra');

  const storage = memory();
  const client = answer => ({ rpc: async name => { eq(name, 'gba_app_access'); return answer; } });
  eq((await m.checkAppAccess('u1', storage, client({ data: { grana: true, ultramar: false }, error: null }))).status, 'allowed');
  eq(m.readCachedAccess(storage, 'u1'), { grana: true, ultramar: false }, 'recuerda el «sí»');
  eq((await m.checkAppAccess('u1', storage, client({ data: null, error: new Error('sin red') }))).status, 'allowed', 'una caída no deja fuera al equipo');
  eq((await m.checkAppAccess('u1', storage, client({ data: { grana: false, ultramar: false }, error: null }))).status, 'denied');
  eq(m.readCachedAccess(storage, 'u1'), null, 'al perder el acceso se borra el respaldo');
  eq((await m.checkAppAccess('u2', storage, { rpc: async () => { throw new Error('caída'); } })).status, 'error', 'cada cuenta por separado');

  // Pantalla para quien no está invitado.
  const denied = render(m.ClosedBeta, { status: 'denied', handle: 'beto', onRetry: () => {}, onLogout: () => {} });
  ok(/Beta cerrada/.test(denied) && /Grana está abriendo poco a poco/.test(denied) && /@beto todavía no tiene acceso/.test(denied), 'dice qué pasa y con qué cuenta');
  ok(/Volver a intentar/.test(denied) && /Cerrar sesión/.test(denied) && !/Workspace/.test(denied), 'sólo Grana y dos salidas');
  const failed = render(m.ClosedBeta, { status: 'error', onRetry: () => {} });
  ok(/No pudimos comprobar tu acceso/.test(failed) && !/Beta cerrada/.test(failed) && !/Cerrar sesión/.test(failed), 'una falla de red no se confunde con «no tienes acceso»');

  // Lista de espera: apuntarse con un botón, recordarlo y poder salirse, sin prometer fecha, lugar ni correo.
  const actions = { onRetry: () => {}, onLogout: () => {}, onJoin: async () => {}, onLeave: async () => {} };
  const invited = render(m.ClosedBeta, { status: 'denied', handle: 'beto', ...actions });
  ok(/gw-ob-primary gw-ob-big[^>]*>Quiero entrar/.test(invited) && /Volver a intentar/.test(invited) && !/Salir de la lista/.test(invited), 'el botón grande es «Quiero entrar»');
  const listed = render(m.ClosedBeta, { status: 'denied', handle: 'beto', waiting: true, ...actions });
  ok(/Listo, estás en la lista/.test(listed) && /Cuando te toque, Grana se abre aquí mismo con tu GBA ID @beto/.test(listed) && /Salir de la lista/.test(listed) && !/Quiero entrar/.test(listed), 'al volver recuerda que ya está');
  ok(![invited, listed].some(html => /correo|lugar número|semana|edad|escuela/i.test(html)), 'no promete correo ni fecha, y no pide datos');
  ok(!/Quiero entrar|Salir de la lista/.test(render(m.ClosedBeta, { status: 'error', waiting: true, ...actions })), 'con una falla de red no se ofrece la lista');
  const calls = [], db = { rpc: async (name, args) => { calls.push([name, args]); return { data: name === 'gba_app_waitlist' ? { grana: '2026-12-25T18:00:00Z', ultramar: null } : { granted: 2 }, error: null }; } };
  eq([await m.readWaitlist('grana', db), await m.readWaitlist('ultramar', db)], ['2026-12-25T18:00:00Z', null]);
  eq(await m.readWaitlist('grana', { rpc: async () => ({ data: null, error: new Error('no existe') }) }), null, 'si no se puede leer, la pantalla sigue sirviendo');
  await m.joinWaitlist('grana', db); await m.leaveWaitlist('grana', db); await m.appAccessAdmin(db).grantWaiting('grana', ['a', 'b']);
  eq(calls.slice(2), [['gba_app_waitlist_join', { p_app: 'grana' }], ['gba_app_waitlist_leave', { p_app: 'grana' }], ['gba_app_waitlist_grant', { p_app: 'grana', p_users: ['a', 'b'] }]]);
  await assert.rejects(m.joinWaitlist('grana', { rpc: async () => ({ data: null, error: new Error('sin red') }) }), /sin red/); checks++;
  const waitlist = render(m.WaitlistPanel, { previewMode: true });
  ok(/42 esperando/.test(waitlist) && /6 esperando/.test(waitlist) && /Dar acceso a los siguientes 30/.test(waitlist) && /Le habías quitado el acceso/.test(waitlist), 'cuántos esperan y dar acceso a los siguientes 30');

  // Panel del dueño de la plataforma.
  const panel = render(m.AppAccessPanel, { previewMode: true });
  ok(/Acceso a la beta/.test(panel) && /GBA ID/.test(panel) && />Grana</.test(panel) && />Ultramar</.test(panel) && /@julio/.test(panel) && /Quitar/.test(panel), 'invitar por GBA ID a Grana o Ultramar y quitar');

  // GBA ID sugeridos: con parte del nombre basta.
  eq(m.demoSuggestions('brayan').map(p => p.handle), ['BRAYAN_mx'], 'escribir «brayan» sugiere @BRAYAN_mx');
  eq(m.demoSuggestions('@ruiz').map(p => p.handle), ['BRAYAN_mx'], 'también por nombre público');
  eq(m.demoSuggestions('j'), [], 'con una letra no sugiere');
  let asked = null;
  const found = await m.appAccessAdmin({ rpc: async (name, args) => { asked = [name, args]; return { data: [{ handle: 'JACK' }], error: null }; } }).suggest('jack');
  eq(asked, ['gba_app_access_suggest', { p_query: 'jack' }], 'pregunta al servidor con lo que escribiste');
  eq(found, [{ handle: 'JACK' }]);
  const source = await fs.readFile('src/workspace/AppAccessPanel.jsx', 'utf8');
  ok(/setTimeout\(/.test(source) && /pickPerson/.test(source) && /Escribe su nombre o su GBA ID/.test(source), 'espera a que dejes de escribir y al elegir llena el campo');

  // Lo que se ofrece en la bienvenida no cambia el acceso: la puerta está en la entrada.
  const entry = await fs.readFile('src/workspace/WorkspaceEntry.jsx', 'utf8');
  ok(/readWaitlist\(\)/.test(entry) && />= 60000/.test(entry) && /document\.hidden/.test(entry), 'al volver a la ventana revisa si ya le tocó, sin preguntar a cada rato');
  ok(/<AppAccessGate key=\{user\.id\} userId=\{user\.id\}><WorkspaceAccount/.test(entry), 'toda cuenta con sesión pasa por la puerta antes de abrir la app');
  console.log(`PASS: ${checks} comprobaciones de la beta cerrada de Grana.`);
} finally { await fs.rm(folder, { recursive: true, force: true }); }
