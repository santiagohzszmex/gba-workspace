// Grana · Un solo aviso para todos los espacios y un encabezado que no desaparece en los ajustes.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { build } from 'esbuild';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
const folder = await fs.mkdtemp(path.join(process.cwd(), '.notice-'));
try {
  await build({ entryPoints: ['src/workspace/SaveNotice.jsx'], bundle: true, platform: 'node', format: 'esm', packages: 'external', loader: { '.css': 'empty' }, jsx: 'automatic', outfile: path.join(folder, 'n.mjs') });
  const { default: SaveNotice, isDone, noticeTime } = await import(path.join(folder, 'n.mjs'));
  for (const text of ['Permisos guardados.', 'Cargo quitado. Se conserva el historial.', '¡Lista! La encuentras en «Listas».', 'Listo. Se lo mandaste a Ana.', 'Idea quitada.', 'Imagen enviada a revisión. Se conserva esta versión.', 'Changes saved.', 'Alterações salvas.']) {
    assert.ok(isDone(text), text); assert.ok(noticeTime(text) < 7000, text);
  }
  for (const text of ['No pudimos guardar el cambio.', 'Este navegador se quedó sin espacio. No se guardó el cambio.', 'Espera a que termine el guardado.', 'We couldn’t save the change.', 'Não foi possível salvar.']) {
    assert.ok(!isDone(text), text); assert.ok(noticeTime(text) >= 7000, 'un problema se queda más tiempo');
  }
  const html = props => renderToStaticMarkup(React.createElement(SaveNotice, { onDismiss() {}, ...props }));
  assert.match(html({ message: 'Permisos guardados.' }), /role="status"[^>]*>Permisos guardados\./);
  assert.doesNotMatch(html({ message: 'Permisos guardados.' }), /<button/);
  assert.match(html({ message: 'No pudimos guardar.' }), /aria-label="Cerrar aviso"/);
  assert.match(html({ message: 'Idea quitada.', action: { label: 'Deshacer', run() {} } }), /<button[^>]*>Deshacer</);
  assert.match(html({ message: '' }), /data-empty=""/);
} finally { await fs.rm(folder, { recursive: true, force: true }); }

const read = file => fs.readFile(`src/workspace/${file}`, 'utf8');
for (const file of ['PersonalSpace.jsx', 'ArtistSpace.jsx', 'ProductionHome.jsx', 'AppAccessPanel.jsx', 'LicensePanel.jsx', 'DeviceNotifications.jsx', '../views/Workspace.jsx']) assert.match(await read(file), /<SaveNotice /, file);
for (const file of await fs.readdir('src/workspace')) if (file.endsWith('.css')) assert.doesNotMatch(await read(file), /\.ar-toast|\.gw-ps-notice/, `${file} no trae otro aviso`);
assert.match(await read('saveNotice.css'), /inset: auto auto calc\([^;]*50%;/);
const settings = await read('WorkspaceSettings.jsx');
assert.match(settings, /<div className="gw-page-heading">/); assert.doesNotMatch(settings, /currentSection\s*!==\s*'team'/);
assert.doesNotMatch(await read('TeamPanel.jsx'), /<h1/, 'el título grande es el del espacio');
console.log('PASS: un solo aviso, centrado, en todos los espacios; el encabezado de ajustes se conserva en Integrantes.');
