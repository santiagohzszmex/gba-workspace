// El idioma vive en el GBA ID: la bienvenida no pregunta, la app lo adopta al entrar y se cambia en Configuración.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { build } from 'esbuild';
let checks = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; }; const ok = (v, m) => { assert.ok(v, m); checks++; };

await fs.mkdir(path.resolve('release-candidates'),{recursive:true});
const folder = await fs.mkdtemp(path.resolve('release-candidates', 'account-language-'));
try {
  await build({ stdin: { contents: "export * from './src/workspace/accountLanguage.js';export * from './src/workspace/i18n.mjs';export {default as TeamWelcome} from './src/workspace/TeamWelcome.jsx';export {default as LanguageSelect} from './src/workspace/LanguageSelect.jsx';export {ACCOUNT_ACTIONS} from './src/auth/identityRequest.mjs';", resolveDir: process.cwd(), loader: 'jsx' },
    outfile: path.join(folder, 'lang.js'), bundle: true, platform: 'node', format: 'esm', packages: 'external', loader: { '.css': 'empty', '.png': 'dataurl' },
    define: { 'import.meta.env': JSON.stringify({ VITE_SUPABASE_URL: 'https://fixture.supabase.co', VITE_SUPABASE_ANON_KEY: 'fixture-local-only', DEV: false }), __WORKSPACE_BRAND__: '"grana"' }, logLevel: 'silent' });
  const m = await import(pathToFileURL(path.join(folder, 'lang.js')));
  const memory = () => { const map = new Map(); return { getItem: k => map.get(k) ?? null, setItem: (k, v) => map.set(k, String(v)), removeItem: k => map.delete(k), map }; };
  const client = language => ({ auth: { getUser: async () => ({ data: { user: { user_metadata: language ? { preferred_language: language } : {} } } }) } });

  // La bienvenida ya no muestra el selector; Configuración sí.
  const hello = renderToStaticMarkup(React.createElement(m.TeamWelcome, { onAccess: () => {} }));
  ok(!hello.includes('Idioma de la aplicación') && !hello.includes('<select'), 'sin selector de idioma en la bienvenida');
  ok(renderToStaticMarkup(React.createElement(m.LanguageSelect, { account: true })).includes('<select'), 'el selector vive en Configuración');
  ok(m.ACCOUNT_ACTIONS.includes('set_language'), 'el cliente del GBA ID puede guardar el idioma');

  // Al entrar: adopta el idioma del GBA ID.
  const chosen = [];
  eq(await m.adoptAccountLanguage({ client: client('pt-BR'), storage: memory(), choose: v => chosen.push(v) }), 'pt');
  eq(chosen, ['pt'], 'cambia al idioma de la cuenta');
  eq(await m.adoptAccountLanguage({ client: client(null), storage: memory(), choose: v => chosen.push(v) }), null, 'cuenta sin idioma: se queda el del aparato');
  eq(await m.adoptAccountLanguage({ client: { auth: { getUser: async () => { throw new Error('red'); } } }, storage: memory(), choose: v => chosen.push(v) }), null, 'sin red no rompe');
  eq(chosen.length, 1);

  // Cambiar en Configuración: se guarda en el GBA ID con su formato.
  const sent = [], storage = memory();
  ok(await m.saveAccountLanguage('en', { save: async fields => sent.push(fields), storage }), 'guardado');
  eq(sent, [{ preferred_language: 'en' }]);
  eq(storage.map.size, 0, 'nada pendiente');
  // Sin red: queda pendiente y gana al idioma viejo de la cuenta al volver a entrar.
  ok(!(await m.saveAccountLanguage('pt', { save: async () => { throw new Error('red'); }, storage })), 'falló');
  eq(storage.getItem('gba-id-language-pending'), 'pt-BR');
  const retried = [];
  eq(await m.adoptAccountLanguage({ client: client('es-MX'), save: async fields => retried.push(fields), storage, choose: () => { throw new Error('no debe pisar el cambio'); } }), 'pt');
  eq(retried, [{ preferred_language: 'pt-BR' }], 'reintenta el cambio pendiente');
  eq(storage.map.size, 0);
  ok(!(await m.saveAccountLanguage('de', { save: async () => { throw new Error('no'); }, storage })), 'idioma no admitido');

  // Al crear la cuenta desde Grana se manda el idioma al GBA ID.
  const gateway = await fs.readFile('src/auth/identityGateway.js', 'utf8');
  ok(gateway.includes("action === 'register' ? gbaIdLanguage(getLanguage())"), 'el alta guarda el idioma');
  console.log(`PASS: ${checks} comprobaciones del idioma en el GBA ID.`);
} finally { await fs.rm(folder, { recursive: true, force: true }); }
