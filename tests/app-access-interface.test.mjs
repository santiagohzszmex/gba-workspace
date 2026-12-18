// Beta cerrada de Grana: la app pregunta al servidor si la cuenta puede entrar y muestra una pantalla clara si no.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { build } from 'esbuild';
let checks = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; }; const ok = (v, m) => { assert.ok(v, m); checks++; };

await fs.mkdir(path.resolve('release-candidates'),{recursive:true});
const folder = await fs.mkdtemp(path.resolve('release-candidates', 'grana-access-'));
try {
  await build({ stdin: { contents: "export * from './src/workspace/appAccess.js';export {default as ClosedBeta} from './src/workspace/ClosedBeta.jsx';export {default as AppAccessPanel, demoSuggestions} from './src/workspace/AppAccessPanel.jsx';", resolveDir: process.cwd(), sourcefile: 'access-entry.jsx', loader: 'jsx' },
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
  ok(/<AppAccessGate key=\{user\.id\} userId=\{user\.id\}><WorkspaceAccount/.test(entry), 'toda cuenta con sesión pasa por la puerta antes de abrir la app');
  console.log(`PASS: ${checks} comprobaciones de la beta cerrada de Grana.`);
} finally { await fs.rm(folder, { recursive: true, force: true }); }
