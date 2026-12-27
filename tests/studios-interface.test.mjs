// Estudios creados desde la app: pantallas, permisos que se respetan y textos en los tres idiomas.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { build } from 'esbuild';
let checks = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; }; const ok = (v, m) => { assert.ok(v, m); checks++; };

await fs.mkdir(path.resolve('release-candidates'), { recursive: true });
const folder = await fs.mkdtemp(path.resolve('release-candidates', 'grana-studios-'));
try {
  await build({ stdin: { contents: "export * from './src/workspace/Studios.jsx';export {createStudiosDemo} from './src/workspace/studiosDemo.mjs';export {WorkspaceNavigation} from './src/workspace/WorkspaceNavigation.jsx';export {default as TeamWelcome} from './src/workspace/TeamWelcome.jsx';export {runWorkflowDemo,createWorkflowDemo} from './src/workspace/workflowDemo.js';export {createPeopleDemo} from './src/workspace/people/demo.js';export {InviteDialog} from './src/workspace/people/PeopleForms.jsx';", resolveDir: process.cwd(), loader: 'js' },
    outfile: path.join(folder, 'studios.js'), bundle: true, platform: 'node', format: 'esm', packages: 'external', loader: { '.css': 'empty', '.png': 'dataurl', '.svg': 'dataurl' },
    define: { 'import.meta.env': JSON.stringify({ VITE_SUPABASE_URL: 'https://fixture.supabase.co', VITE_SUPABASE_ANON_KEY: 'fixture-local-only', DEV: false }), __WORKSPACE_BRAND__: '"grana"' }, logLevel: 'error' });
  const m = await import(pathToFileURL(path.join(folder, 'studios.js')));
  const render = (c, p) => renderToStaticMarkup(React.createElement(c, p)), nothing = () => {};

  eq(['', ' a ', 'Aurora', 'x'.repeat(61)].map(m.studioNameOk), [false, false, true, false], 'la misma regla que la base');

  // Crear sólo aparece si la base dice que se puede; las invitaciones van primero.
  const nav = context => render(m.WorkspaceNavigation, { screen: 'personal', onScreenChange: nothing, context, name: 'Ana', personalProfiles: ['student'], activePersonalProfile: 'student', onAddPersonalProfile: nothing, onPersonalProfile: nothing, onNewStudio: nothing, onInvitation: nothing });
  ok(!nav({ units: [] }).includes('Crear un estudio'), 'con la base de hoy no cambia nada');
  const full = nav({ units: [], can_create_studio: true, studio_invitations: [{ unit_id: 'b', name: 'Bruma', from: 'Lucía', handle: 'lucia' }] });
  ok(full.includes('Crear un estudio') && full.includes('Te invita Lucía') && full.indexOf('Bruma') < full.indexOf('Espacio de artista'));

  // La bienvenida de un estudio: ponerle nombre si se puede; si no, unirse a su equipo como hasta ahora.
  const welcome = props => render(m.TeamWelcome, { userId: 'u', handle: 'ana', accountProfile: 'studio', onRefresh: nothing, ...props });
  ok(welcome({ onCreateStudio: nothing }).includes('Ponle nombre a tu estudio') && !welcome({ onCreateStudio: nothing }).includes('todavía no se pueden crear'));
  ok(!welcome({}).includes('Ponle nombre a tu estudio') && welcome({}).includes('Únete a tu equipo'));

  // El primer día: quien dirige crea e invita; quien llega sin cargo sólo ve qué falta.
  const start = props => render(m.StudioStart, { name: 'Aurora', onKind: nothing, onInvite: nothing, onRefresh: nothing, onSettings: nothing, ...props });
  const owner = start({ canCreate: true, canInvite: true });
  for (const text of ['Publicación editorial', 'Video y animación', 'Diseño', 'Invita a tu equipo']) ok(owner.includes(text), text);
  ok(!start({ canCreate: true }).includes('Invita a tu equipo'));
  const guest = start({}); ok(guest.includes('Ya eres parte de Aurora.') && !guest.includes('Publicación editorial') && guest.includes('Ajustes del estudio'), 'también desde ahí puede salirse');

  // Quien lo creó no puede salirse; los demás sí. El nombre lo cambia quien tiene permiso.
  const settings = props => render(m.StudioSettings, { onRename: nothing, onLeave: nothing, ...props });
  ok(!settings({ unit: { name: 'Aurora', owner: true }, canRename: true }).includes('Salir de') && settings({ unit: { name: 'Aurora', owner: true }, canRename: true }).includes('Guardar nombre'));
  ok(settings({ unit: { name: 'Bruma', owner: false } }).includes('Salir de Bruma') && !settings({ unit: { name: 'Bruma', owner: false } }).includes('Guardar nombre'));

  // Un nombre con código se queda en texto.
  ok(!render(m.StudioStart, { name: '<img src=x>', onKind: nothing }).includes('<img src=x>'));

  // La demostración sigue las reglas: uno por persona, invitación que se acepta y trabajo separado.
  const demo = m.createStudiosDemo(), me = { id: 'demo-researcher', name: 'Investigador' };
  const made = demo.create('  Aurora   norte ', me); eq(made.name, 'Aurora norte');
  eq([demo.context().can_create_studio, demo.context().units[0].owner, demo.context().studio_invitations.length], [false, true, 1]);
  const mine = demo.get(made.id); eq(mine.state.projects.length, 0);
  const out = m.runWorkflowDemo(mine.state, mine.actor, 'project.create', { unit_id: made.id, title: 'Uno', kind: 'video' });
  demo.sync(made.id, out.state);
  eq([out.state.projects.length, mine.actor.projects.includes(out.result.id), out.state.areas.some(area => area.name === 'Guion')], [1, true, true]);
  eq(m.createWorkflowDemo().projects.some(project => project.title === 'Uno'), false, 'no toca GIMG');
  const people = m.createPeopleDemo({ projects: [], areas: [] }, me.id, '', mine), found = await people.findProfile('cuentaprueba');
  eq((await people.mutate('invite', { userId: found.profile.id })).pending, true);
  eq([(await people.load()).profiles.length, (await people.invited()).length], [1, 1], 'invitada no es integrante');
  await people.cancelInvite(found.profile.id); eq((await people.invited()).length, 0);
  eq((await m.createPeopleDemo({ projects: [{ id: 'halloween-demo', title: 'Halloween' }], areas: [] }, 'demo-direction', 'halloween-demo').load()).unit.name, 'GIMG', 'el directorio de GIMG se queda aparte');
  demo.answer('studio-demo-bruma', true, me); eq(demo.context().units.map(unit => unit.owner), [true, false]);
  demo.leave('studio-demo-bruma'); eq(demo.context().units.length, 1);

  // Con la base de hoy (sin `can_create_studio`), quien eligió «estudio» entra donde siempre.
  ok(/!context\.units\?\.length && accountProfile === 'studio' && context\.can_create_studio\) return;/.test(await fs.readFile('src/views/Workspace.jsx', 'utf8')));

  // Todo lo que dice esta pantalla está en los tres idiomas.
  const { common } = await import('../src/workspace/i18n-common.mjs');
  const i18n = await fs.readFile('src/workspace/i18n.mjs', 'utf8'), pt = await fs.readFile('src/workspace/i18n-pt.mjs', 'utf8'), known = new Set(common.map(row => row[0]));
  const source = await fs.readFile('src/workspace/Studios.jsx', 'utf8');
  for (const [, text] of source.matchAll(/tr\('([^']+)'/g)) ok(known.has(text) || (i18n.includes(`'${text}'`) && pt.includes(`'${text}'`)), `sin traducir: ${text}`);
  ok(common.every(row => row.length === 3 && row.every(Boolean)), 'cada texto con sus tres idiomas');
  console.log(`PASS: ${checks} comprobaciones de las pantallas de estudios.`);
} finally { await fs.rm(folder, { recursive: true, force: true }); }
