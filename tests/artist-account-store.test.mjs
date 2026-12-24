// Grana · espacio de artista en la cuenta: almacén de la app y firmas de Cloudinary (sin red ni producción).
import assert from 'node:assert/strict';
import { blankArtistSpace, upgradeArtistSpace } from '../src/workspace/artistModel.mjs';
import { accountArtistStore } from '../src/workspace/artistSpaceApi.js';
import { cloudinaryConfig, publicIdFor, resourceTypeFor, signParams, signedDeliveryUrl, uploadProblem } from '../supabase/functions/artist-media/cloudinary.mjs';

let checks = 0;
const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
const ok = (value, message) => { assert.ok(value, message); checks++; };
const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };

// Un espacio nuevo de una cuenta empieza vacío, sin ejemplos, y no pasa por las mejoras de la demo.
const blank = blankArtistSpace({ name: 'Lune', discipline: 'visual' });
eq([blank.revision, blank.profile.alias, blank.profile.discipline, blank.projects.length, blank.ideas.length, blank.versions.length], [0, 'Lune', 'visual', 0, 0, 0], 'vacío y con el nombre del artista');
ok(upgradeArtistSpace(blank, '2026-12-16') === blank, 'las mejoras de la demo no le agregan ejemplos');

// Firmas: el ejemplo publicado por Cloudinary para subidas firmadas.
eq(await signParams({ eager: 'w_400,h_300,c_pad|w_260,h_200,c_crop', public_id: 'sample_image', timestamp: '1315060510' }, 'abcd'), 'bfd09f95f331f558cbd1320e67aa8d488770583e', 'la firma coincide con la de Cloudinary');
eq(await signParams({ b: '2', a: '1', vacio: '', nada: null }, 's'), await signParams({ a: '1', b: '2' }, 's'), 'en orden y sin vacíos');
const url = await signedDeliveryUrl({ cloudName: 'demo', resourceType: 'image', publicId: 'grana/artists/u/f', format: 'jpg', version: 7, secret: 'abcd' });
ok(/^https:\/\/res\.cloudinary\.com\/demo\/image\/authenticated\/s--[A-Za-z0-9_-]{8}--\/v7\/grana\/artists\/u\/f\.jpg$/.test(url), 'enlace firmado y privado');
eq([resourceTypeFor('image/jpeg'), resourceTypeFor('audio/mpeg'), resourceTypeFor('audio/x-m4a'), resourceTypeFor('application/pdf'), resourceTypeFor('')], ['image', 'video', 'video', 'raw', 'raw'], 'los audios van como «video» en Cloudinary');
eq(publicIdFor('dueño', 'archivo'), 'grana/artists/dueño/archivo', 'una carpeta por cuenta');
const policy = { grana: true, uploads_enabled: true, max_file_bytes: 1000, account_bytes: 1500, used_bytes: 900 };
eq(uploadProblem(policy, 500), '', 'cabe');
ok(/más de/.test(uploadProblem(policy, 1001)), 'archivo demasiado grande');
const roomy = { grana: true, uploads_enabled: true, max_file_bytes: 104857600, account_bytes: null, used_bytes: 0 };
eq(uploadProblem(roomy, 50 * 1048576, 'video'), '', 'un audio de 50 MB cabe');
eq(uploadProblem(roomy, 11 * 1048576, 'image'), 'La foto pesa más de 10 MB.', 'las fotos, hasta 10 MB (plan gratuito de Cloudinary)');
ok(/más de 10 MB/.test(uploadProblem(roomy, 11 * 1048576, 'raw')), 'otros archivos, hasta 10 MB');
ok(/espacio/.test(uploadProblem(policy, 700)), 'ya no cabe en la cuenta');
eq(uploadProblem({ ...policy, account_bytes: null }, 700), '', 'sin límite por cuenta mientras no se decida');
ok(/pronto/.test(uploadProblem({ ...policy, uploads_enabled: false }, 1)), 'interruptor apagado');
ok(/acceso/.test(uploadProblem({ ...policy, grana: false }, 1)), 'sin acceso a Grana');
ok(/vacío/.test(uploadProblem(policy, 0)), 'archivo vacío');

// Credenciales: la variable única de Cloudinary o las tres separadas (las separadas mandan).
const envOf = values => name => values[name];
eq(cloudinaryConfig(envOf({ CLOUDINARY_URL: 'cloudinary://123456:abc_DEF-9@mi-nube' })), { cloudName: 'mi-nube', apiKey: '123456', apiSecret: 'abc_DEF-9' }, 'lee CLOUDINARY_URL');
eq(cloudinaryConfig(envOf({ CLOUDINARY_URL: 'CLOUDINARY_URL=cloudinary://1:s@n ' })), { cloudName: 'n', apiKey: '1', apiSecret: 's' }, 'aunque se pegue con el nombre delante');
eq(cloudinaryConfig(envOf({ CLOUDINARY_CLOUD_NAME: 'a', CLOUDINARY_API_KEY: 'b', CLOUDINARY_API_SECRET: 'c', CLOUDINARY_URL: 'cloudinary://x:y@z' })), { cloudName: 'a', apiKey: 'b', apiSecret: 'c' }, 'las separadas mandan');
eq(cloudinaryConfig(envOf({})), { cloudName: '', apiKey: '', apiSecret: '' }, 'sin secretos, la función dice que se activa pronto');

// Almacén de la app con un cliente simulado: guardar con revisión, choque con otra ventana y subida en tres pasos.
const calls = [];
const rows = new Map();
const files = new Map();
let user = 'lune', soon = true;
const client = {
  from(table) {
    const query = { filters: {} };
    const api = {
      select() { return api; },
      eq(column, value) { query.filters[column] = value; return api; },
      async maybeSingle() {
        calls.push(['select', table, query.filters]);
        if (table === 'workspace_artist_spaces') { const row = rows.get(query.filters.space_key); return { data: row ? { data: row.data, revision: row.revision } : null, error: null }; }
        const url = files.get(query.filters.id); return { data: url ? { url } : null, error: null };
      },
    };
    return api;
  },
  async rpc(name, args) {
    calls.push(['rpc', name]);
    if (name === 'grana_files_gateway') return { data: soon ? null : 'https://grana-files.x.workers.dev', error: null };
    if (name === 'workspace_artist_storage') return { data: { used_bytes: 0 }, error: null };
    const row = rows.get(args.p_key);
    if ((row?.revision || 0) !== args.p_revision) return { data: null, error: { code: '40001', message: 'conflicto' } };
    rows.set(args.p_key, { data: args.p_data, revision: args.p_revision + 1 });
    return { data: args.p_revision + 1, error: null };
  },
  auth: { getSession: async () => ({ data: { session: { access_token: `llave-${user}`, user: { id: user } } } }) },
};
const sent = [];
let clock = 1000;
Date.now = () => clock * 1000;
globalThis.fetch = async (url, { method, headers, body }) => {
  sent.push({ url, method, headers, body });
  const reply = (value, status = 200) => ({ ok: status < 400, status, json: async () => value });
  const id = url.split('/').pop();
  if (method === 'PUT') {
    if (body.size > 100) return reply({ error: 'El archivo pesa más de 95 MB.' }, 409);
    files.set(id, `https://grana-files.x.workers.dev/f/u/${id}?e=1&s=a`);
    return reply({ id, url: files.get(id), until: clock + 7200 }, 201);
  }
  return reply({ links: Object.fromEntries(JSON.parse(body).ids.filter(x => files.has(x)).map(x => [x, { url: `${files.get(x)}${clock}`, until: clock + 7200 }])) });
};
const store = accountArtistStore(client);
eq(store.kind, 'account');
eq(await store.read('artist:main'), null, 'sin espacio guardado todavía');
const first = await store.save('artist:main', blank);
eq(first.revision, 1, 'el primer guardado crea el espacio');
ok(!('revision' in rows.get('artist:main').data), 'la revisión no se guarda dentro del documento');
eq((await store.read('artist:main')).revision, 1, 'se lee con su revisión');
await rejects(store.save('artist:main', { ...blank, revision: 0 }), /otra ventana/, 'una revisión vieja no pisa lo guardado');

const fileId = '00000000-0000-4000-8000-0000000000b2';
const audio = new File([new Uint8Array(42)], 'Maqueta.mp3', { type: 'audio/mpeg' });
await rejects(store.save('artist:main', first, { id: fileId, file: audio }), /se activan pronto/, 'sin activar, lo dice en palabras');
soon = false;
const second = await store.save('artist:main', { ...first, ideas: [{ id: fileId }] }, { id: fileId, file: audio });
eq(second.revision, 2, 'guarda después de subir');
eq([sent.length, sent[0].method, sent[0].url], [1, 'PUT', `https://grana-files.x.workers.dev/files/${fileId}`], 'sube en una sola solicitud');
eq([sent[0].headers.Authorization, sent[0].headers['Content-Type'], sent[0].headers['X-File-Size'], sent[0].headers['X-Space-Key'], sent[0].body.name], ['Bearer llave-lune', 'audio/mpeg', '42', 'artist:main', 'Maqueta.mp3'], 'con su sesión y su tamaño');
eq(await store.fileUrl(fileId), { url: files.get(fileId), local: false }, 'abre lo recién subido sin preguntar otra vez');
eq(sent.length, 1);
const others = ['0000000000c1', '0000000000c2'].map(end => `00000000-0000-4000-8000-${end}`);
for (const other of others) files.set(other, `https://grana-files.x.workers.dev/f/u/${other}?e=1&s=a`);
const missing = '00000000-0000-4000-8000-0000000000ff';
const opened = await Promise.all([...others, missing, others[0]].map(store.fileUrl));
eq([sent.length, JSON.parse(sent[1].body).ids], [2, [...others, missing]], 'las fotos de una pantalla piden sus enlaces juntas y sin repetir');
eq([opened[0].url.endsWith('1000'), opened[2], opened[3].url], [true, null, opened[0].url], 'lo que no existe o no te toca, nada');
await store.fileUrl(others[0]); eq(sent.length, 2, 'recuerda el enlace mientras sirve');
clock += 7000; ok((await store.fileUrl(others[0])).url.endsWith('8000'), 'y pide otro antes de que venza');
user = 'ana'; await store.fileUrl(others[0]); eq(sent.at(-1).headers.Authorization, 'Bearer llave-ana', 'otra cuenta en el mismo aparato no hereda enlaces'); user = 'lune';

const big = new File([new Uint8Array(200)], 'Grande.wav', { type: 'audio/wav' });
const before = rows.get('artist:main').revision;
await rejects(store.save('artist:main', { ...second, ideas: [] }, { id: '00000000-0000-4000-8000-0000000000c3', file: big }), /pesa más/, 'el motivo del servidor llega en palabras');
eq(rows.get('artist:main').revision, before, 'si el archivo no sube, el espacio no se guarda');

console.log(`PASS: ${checks} comprobaciones del espacio de artista en la cuenta: vacío al empezar, revisiones, subida privada a R2, enlaces temporales y motivos.`);
