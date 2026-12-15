// Identidad de Grana en la entrada: nopal con cochinillas, tuna, telar con greca de Mitla y papel picado.
// Sólo figuras dibujadas con código, ocultas a lectores de pantalla y sólo en la compilación de Grana.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises'; import path from 'node:path'; import { pathToFileURL } from 'node:url';
import React from 'react'; import { renderToStaticMarkup } from 'react-dom/server'; import { build } from 'esbuild';
let checks = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; }; const ok = (v, m) => { assert.ok(v, m); checks++; };

await fs.mkdir(path.resolve('release-candidates'),{recursive:true});
const folder = await fs.mkdtemp(path.resolve('release-candidates', 'grana-nopal-'));
const bundle = async (brand, name) => {
  await build({ stdin: { contents: "export * from './src/workspace/Nopalera.jsx';export {default as Nopalera} from './src/workspace/Nopalera.jsx';export {default as TeamWelcome} from './src/workspace/TeamWelcome.jsx';export {default as ClosedBeta} from './src/workspace/ClosedBeta.jsx';", resolveDir: process.cwd(), loader: 'jsx' },
    outfile: path.join(folder, name), bundle: true, platform: 'node', format: 'esm', packages: 'external', loader: { '.css': 'empty', '.png': 'dataurl' },
    define: { 'import.meta.env': JSON.stringify({ VITE_SUPABASE_URL: 'https://fixture.supabase.co', VITE_SUPABASE_ANON_KEY: 'fixture-local-only', DEV: false }), __WORKSPACE_BRAND__: JSON.stringify(brand) }, logLevel: 'silent' });
  return import(pathToFileURL(path.join(folder, name)));
};
try {
  const g = await bundle('grana', 'grana.js');
  const w = await bundle('workspace', 'workspace.js');
  const render = (c, p) => renderToStaticMarkup(React.createElement(c, p));

  const nopal = render(g.Nopalera, { tinte: 0.5 });
  ok(nopal.startsWith('<div class="np" aria-hidden="true"'), 'es adorno: oculto a lectores');
  ok(nopal.includes('--tinte:0.5'), 'el tinte llega al CSS');
  eq((nopal.match(/class="np-franja /g) || []).length, 3, 'tres franjas de greca');
  ok(nopal.includes('np-mancha') && nopal.includes('#f6f1e8'), 'cochinillas y la mancha de grana');
  ok(!/<image|<img|href=/.test(nopal), 'sin imágenes: todo es figura');
  ok(render(g.Nopalera, { tinte: 9 }).includes('--tinte:1') && render(g.Nopalera, { tinte: -2 }).includes('--tinte:0'), 'el tinte se queda entre 0 y 1');
  ok(render(g.Nopalera, { compacta: true }).includes('class="np np-compacta"'), 'versión baja para la entrada');
  const ids = [...nopal.matchAll(/pattern id="([^"]+)"/g)].map(x => x[1]);
  eq(new Set(ids).size, 3, 'cada franja con su patrón propio');
  eq(g.tinteDe(g.TINTES.morado.fondo), g.TINTES.morado);
  eq(g.tinteDe('#123456'), null);
  ok(render(g.Nopalera, { tono: g.TINTES.rosa.fondo }).includes(g.TINTES.rosa.fondo), 'el perfil tiñe la franja de enfrente');
  const papel = render(g.PapelPicado, {});
  eq((papel.match(/class="np-bandera"/g) || []).length, 9, 'nueve banderas de papel picado');
  ok(papel.includes('aria-hidden="true"') && papel.includes('evenodd'), 'papel picado calado y oculto a lectores');

  // Bienvenida: en Grana, el paisaje; en Workspace, como antes.
  const hello = render(g.TeamWelcome, { onAccess: () => {} });
  ok(hello.includes('gw-ob-grana') && hello.includes('class="np"') && !hello.includes('gw-ob-glow'), 'Grana: nopalera en lugar del brillo');
  ok(hello.includes(`--tile:${g.TINTES.rosa.fondo}`) && hello.includes(`--tile:${g.TINTES.morado.fondo}`), 'público con los tonos de la grana');
  ok(!hello.includes('np-papel-picado'), 'sin festejo en el saludo');
  const helloWorkspace = render(w.TeamWelcome, { onAccess: () => {} });
  ok(helloWorkspace.includes('gw-ob-glow') && !helloWorkspace.includes('class="np"'), 'Workspace no cambia');
  const profiles = render(g.TeamWelcome, { onAccess: () => {}, initialStep: 'profile' });
  for (const tone of [g.TINTES.rosa, g.TINTES.carmin, g.TINTES.morado]) ok(profiles.includes(`--tile:${tone.fondo}`), `perfil en ${tone.fondo}`);
  const tintes = step => Number(render(g.TeamWelcome, { onAccess: () => {}, initialStep: step, initialProfile: 'student' }).match(/--tinte:([\d.]+)/)[1]);
  ok(tintes('hello') < tintes('profile') && tintes('profile') < tintes('next'), 'el tinte sube conforme avanzas');
  eq(tintes('next'), 1, 'al final el telar está teñido');
  const listo = render(g.TeamWelcome, { userId: 'u', handle: 'julio', accountProfile: 'freelance', onPersonal: () => {} });
  ok(listo.includes('np-papel-picado') && listo.includes(`--ob-tone:${g.TINTES.carmin.fondo}`), 'festejo en carmín cuando tu GBA ID está listo');
  ok(!render(w.TeamWelcome, { userId: 'u', handle: 'julio', accountProfile: 'freelance', onPersonal: () => {} }).includes('np-papel-picado'), 'Workspace sin papel picado');
  ok(render(g.ClosedBeta, { status: 'denied', handle: 'ana' }).includes('np-compacta'), 'la beta cerrada también');

  // Los colores son la identidad: el ajuste de marca no debe cambiarlos.
  const brandScript = await fs.readFile('scripts/workspace-brand.mjs', 'utf8');
  ok(brandScript.includes('(ultramar[^/]*|nopalera)'), 'nopalera.css queda fuera del cambio de colores');
  const css = await fs.readFile('src/workspace/nopalera.css', 'utf8');
  ok(css.includes('prefers-reduced-motion'), 'quieto con «reducir movimiento»');
  ok(!/grana/i.test(await fs.readFile('src/workspace/Nopalera.jsx', 'utf8').then(s => s.replace(/\/\/.*$/gm, '').replace(/\{\/\*.*?\*\/\}/g, ''))), 'el código no depende del nombre');
  console.log(`PASS: ${checks} comprobaciones de la nopalera de Grana.`);
} finally { await fs.rm(folder, { recursive: true, force: true }); }
