// Documentos personales: el título completo en el teléfono, los títulos del texto y el PDF con lo último que se escribió.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import { build } from 'esbuild';
let checks = 0; const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; }; const ok = (v, m) => { assert.ok(v, m); checks++; };
const folder = await fs.mkdtemp(path.join(process.cwd(), '.tmp-documento-')), require = createRequire(import.meta.url);
try {
  const outfile = path.join(folder, 'm.mjs');
  await build({ stdin: { contents: "export {clearFontSize} from './src/workspace/RichDocument.jsx';export {PersonalPrintSheet} from './src/workspace/PersonalDocument.jsx';export {Schema} from '@tiptap/pm/model';export {EditorState,TextSelection} from '@tiptap/pm/state';", resolveDir: process.cwd() }, bundle: true, format: 'esm', platform: 'node', outfile, external: ['react', 'react-dom', 'react-dom/*'], loader: { '.css': 'empty', '.png': 'dataurl', '.woff': 'dataurl' }, define: { 'import.meta.env': JSON.stringify({ VITE_SUPABASE_URL: 'https://fixture.supabase.co', VITE_SUPABASE_ANON_KEY: 'fixture-local-only', DEV: false }), __WORKSPACE_BRAND__: '"grana"' }, banner: { js: "import {createRequire as __r} from 'node:module';const require=__r(import.meta.url);" }, logLevel: 'silent' });
  const m = await import(pathToFileURL(outfile)), React = require('react'), { renderToStaticMarkup } = require('react-dom/server');

  // Un título manda sobre el tamaño que traía el texto, y respeta lo demás.
  const schema = new m.Schema({ nodes: { doc: { content: 'block+' }, paragraph: { group: 'block', content: 'text*' }, text: {} }, marks: { textStyle: { attrs: { color: { default: null }, fontSize: { default: null } } }, bold: {} } });
  const style = attrs => schema.marks.textStyle.create(attrs), bold = schema.marks.bold.create();
  const doc = schema.node('doc', null, [
    schema.node('paragraph', null, [schema.text('Chico y rojo', [style({ color: '#ff0000', fontSize: '14px' })]), schema.text(' sólo chico', [style({ fontSize: '12px' }), bold])]),
    schema.node('paragraph', null, [schema.text('Otro', [style({ fontSize: '12px' })])]),
  ]);
  const state = m.EditorState.create({ doc, selection: m.TextSelection.create(doc, 3) }), tr = state.tr;
  eq(m.clearFontSize({ tr, state }), true);
  const [first, second] = tr.doc.toJSON().content;
  eq(JSON.parse(JSON.stringify(first.content[0].marks)), [{ type: 'textStyle', attrs: { color: '#ff0000', fontSize: null } }], 'conserva el color');
  eq(first.content[1].marks.map(mark => mark.type), ['bold'], 'sin tamaño ni nada más, la marca se va');
  eq(second.content[0].marks[0].attrs.fontSize, '12px', 'los demás renglones no cambian');
  const empty = m.EditorState.create({ schema, doc: schema.node('doc', null, [schema.node('paragraph')]) }), typed = empty.tr.setStoredMarks([style({ fontSize: '12px' })]);
  m.clearFontSize({ tr: typed, state: empty });
  eq(typed.storedMarks, [], 'también en un renglón vacío');

  // La hoja del PDF.
  const sheet = draft => renderToStaticMarkup(React.createElement(m.PersonalPrintSheet, { draft }));
  const text = value => [{ type: 'text', text: value }];
  const html = sheet({ title: ' Mi ensayo ', content: { type: 'doc', content: [{ type: 'heading', attrs: { level: 1 }, content: text('Uno') }, { type: 'heading', attrs: { level: 2 }, content: text('Dos') }] } });
  ok(/<h1>Mi ensayo<\/h1>/.test(html) && /<h1>Uno<\/h1><h2>Dos<\/h2>/.test(html));
  ok(!/Sin título|<h1>/.test(sheet({ title: '  ', content: { type: 'doc', content: [{ type: 'paragraph', content: text('Hola') }] } })), 'una hoja sin nombre no imprime «Sin título»');
  const source = await fs.readFile('src/workspace/PersonalDocument.jsx', 'utf8');
  ok(/written\.current = content_document; if \(touched/.test(source) && /content: written\.current/.test(source) && !/PersonalPrintSheet draft=\{draft\}/.test(source), 'el PDF sale de lo que hay en el editor, no de lo que había al abrirlo');
  ok(/<textarea rows=\{1\}/.test(source) && /data-title=\{draft\.title\}/.test(source) && /replace\(\/\\s\*\[\\r\\n\]\+\\s\*\/g, ' '\)/.test(source), 'el título baja de renglón y sigue siendo una sola línea de texto');
  const css = await fs.readFile('src/workspace/personalDocument.css', 'utf8');
  const size = tag => Number(css.match(new RegExp(`\\.gw-personal-paper \\.gw-document-content ${tag} \\{ font-size: ([\\d.]+)pt`))[1]);
  ok(24 > size('h1') && size('h1') > size('h2') && size('h2') > size('h3'), 'en el PDF, título, subtítulo y sección se distinguen');
  const editor = await fs.readFile('src/workspace/RichDocument.jsx', 'utf8');
  ok(/isActive\('blockquote'\)\?c\.unsetBlockquote\(\):c/.test(editor), 'elegir «Texto» o «Título» saca el renglón de la cita');
  ok(/onSelectionUpdate:[^\n]*isFocused\)selection\.current=null/.test(editor), 'al tocar otro renglón, el formato se aplica ahí y no donde estaba antes');
  ok(/\{fontInBar&&<label/.test(editor) && /\{!fontInBar&&<label>\{tr\("Tipografía"\)/.test(editor), 'la tipografía está a la vista y no se repite en el panel');
  ok(/\.gw-personal-paper :is\(h1, h2, h3, h4\) \{ font-weight: 700/.test(css), 'los títulos salen en negrita también en el PDF');
  ok(/beforeprint/.test(source) && /pointer: coarse/.test(source) && /setBlocked\(true\)/.test(source), 'si el teléfono no abre la impresión, se explica qué hacer');
  console.log(`PASS: ${checks} comprobaciones de los documentos personales y su PDF.`);
} finally { await fs.rm(folder, { recursive: true, force: true }); }
