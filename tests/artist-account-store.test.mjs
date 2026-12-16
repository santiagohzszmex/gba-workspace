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
    if (name === 'workspace_artist_storage') return { data: { used_bytes: 0 }, error: null };
    const row = rows.get(args.p_key);
    if ((row?.revision || 0) !== args.p_revision) return { data: null, error: { code: '40001', message: 'conflicto' } };
    rows.set(args.p_key, { data: args.p_data, revision: args.p_revision + 1 });
    return { data: args.p_revision + 1, error: null };
  },
  functions: {
    async invoke(name, { body }) {
      calls.push(['function', name, body.action]);
      if (body.bytes > 100) return { data: null, error: { context: { json: async () => ({ error: 'El archivo pesa más de 0 MB.' }) } } };
      if (body.action === 'sign') return { data: { url: 'https://api.cloudinary.com/v1_1/demo/video/upload', resourceType: 'video', fields: { public_id: `grana/artists/u/${body.fileId}`, timestamp: '1', type: 'authenticated', overwrite: 'false', api_key: 'k', signature: 'firma' } }, error: null };
      files.set(body.fileId, 'https://res.cloudinary.com/demo/video/authenticated/s--abcdefgh--/v1/x.mp3');
      return { data: { id: body.fileId, url: files.get(body.fileId), bytes: 42 }, error: null };
    },
  },
};
const sent = [];
globalThis.fetch = async (url, options) => { sent.push([url, Object.fromEntries(options.body.entries())]); return { ok: true }; };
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
const second = await store.save('artist:main', { ...first, ideas: [{ id: fileId }] }, { id: fileId, file: audio });
eq(second.revision, 2, 'guarda después de subir');
eq(calls.filter(call => call[0] === 'function').map(call => call[2]), ['sign', 'confirm'], 'firma y confirma con el servidor');
eq(sent[0][0], 'https://api.cloudinary.com/v1_1/demo/video/upload', 'el archivo va directo a Cloudinary');
eq([sent[0][1].type, sent[0][1].signature, sent[0][1].api_key, sent[0][1].file.name], ['authenticated', 'firma', 'k', 'Maqueta.mp3'], 'privado, firmado y con el archivo');
ok(!Object.keys(sent[0][1]).some(key => /secret/i.test(key)), 'el secreto nunca viaja desde la app');
eq(await store.fileUrl(fileId), { url: files.get(fileId), local: false }, 'abre el enlace firmado');
files.clear();
eq((await store.fileUrl(fileId)).url, 'https://res.cloudinary.com/demo/video/authenticated/s--abcdefgh--/v1/x.mp3', 'recuerda el enlace sin volver a preguntar');
eq(await store.fileUrl('00000000-0000-4000-8000-0000000000ff'), null, 'un archivo que no existe');

const big = new File([new Uint8Array(200)], 'Grande.wav', { type: 'audio/wav' });
const before = rows.get('artist:main').revision;
await rejects(store.save('artist:main', { ...second, ideas: [] }, { id: '00000000-0000-4000-8000-0000000000c3', file: big }), /pesa más/, 'el motivo del servidor llega en palabras');
eq(rows.get('artist:main').revision, before, 'si el archivo no sube, el espacio no se guarda');

console.log(`PASS: ${checks} comprobaciones del espacio de artista en la cuenta: vacío al empezar, revisiones, subida firmada y privada a Cloudinary, límites y motivos.`);
