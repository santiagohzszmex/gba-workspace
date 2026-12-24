// Grana · Fotos y audios personales en R2: el Worker de verdad hablando con la base (PGlite) y un almacén en memoria.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createFilesGateway } from '../cloudflare/grana-files/worker.mjs';

export async function applyGranaFiles(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261224181000_grana_files_r2.sql', import.meta.url), 'utf8'));
}
// Como FixedLengthStream de Cloudflare: falla si llega un byte de más o de menos.
const fixedLength = size => { let got = 0; return new TransformStream({ transform(chunk, out) { got += chunk.byteLength; if (got > size) throw Error('largo'); out.enqueue(chunk); }, flush() { if (got !== size) throw Error('corto'); } }); };
export function memoryBucket() {
  const files = new Map();
  return { files, broken: false,
    async put(key, stream, { httpMetadata }) { const bytes = new Uint8Array(await new Response(stream).arrayBuffer()); files.set(key, { bytes, httpMetadata }); return { size: bytes.length }; },
    async head(key) { const found = files.get(key); return found ? { size: found.bytes.length } : null; },
    async get(key, options) { const found = files.get(key); if (!found) return null; const { offset = 0, length = found.bytes.length } = options?.range || {}; return { size: found.bytes.length, httpMetadata: found.httpMetadata, body: new Response(found.bytes.slice(offset, offset + length)).body }; },
    async delete(keys) { if (this.broken) throw Error('almacén caído'); for (const key of [].concat(keys)) files.delete(key); } };
}

export async function runGranaFilesAcceptance(db, { id, session }) {
  let checks = 0;
  const ok = (value, message) => { assert.ok(value, message); checks++; };
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const [ada, ben, cata, sin] = [90, 91, 92, 93].map(id);
  const u = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const admin = () => db.exec('reset role');
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  await admin();
  for (const [n, name] of [[90, 'archivos-ada'], [91, 'archivos-ben'], [92, 'archivos-cata'], [93, 'archivos-sin']]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${name}@example.invalid`]);
    await db.query('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await db.query("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, $2)", [id(n), name]);
    if (n !== 93) await db.query("insert into workspace_private.app_access (user_id, app, reason) values ($1, 'grana', 'Prueba')", [id(n)]);
  }
  async function actor(userId) {
    await admin();
    const own = userId ? session(Number(userId.slice(-12))) : '';
    await db.query("select set_config('test.uid', $1, false), set_config('test.session', $2, false), set_config('request.jwt.claims', $3, false)", [userId || '', own, userId ? JSON.stringify({ sub: userId, session_id: own, role: 'authenticated' }) : '']);
    await db.exec(`set role ${userId ? 'authenticated' : 'anon'}`);
  }
  // Lo que haría PostgREST: una llamada a la vez, con el rol de quien la hace.
  let line = Promise.resolve(), lose = '';
  const fetcher = (address, { headers, body }) => {
    const run = async () => {
      const name = address.split('/').pop(), args = JSON.parse(body), names = Object.keys(args);
      await actor((headers.Authorization || '').slice(7));
      try {
        const [row] = await rows(`select public.${name}(${names.map((key, i) => `${key} => $${i + 1}`).join(', ')}) as r`, names.map(key => args[key]));
        if (lose === name) { lose = ''; throw Object.assign(Error('se perdió la respuesta'), { lost: true }); }
        return new Response(JSON.stringify(row.r ?? null));
      } catch (error) {
        if (error.lost) throw error;
        return new Response(JSON.stringify({ message: error.message }), { status: error.code === '42501' ? 403 : 400 });
      } finally { await admin(); }
    };
    line = line.then(run, run);
    return line;
  };
  let clock = Date.now();
  const FILES = memoryBucket(), env = { FILES, GATEWAY_KEY: 'llave-del-worker', SUPABASE_URL: 'https://x.supabase.co', SUPABASE_PUBLISHABLE_KEY: 'pk', ALLOWED_ORIGINS: 'https://workspace.gba.software' };
  const worker = createFilesGateway({ fetcher, fixedLength, now: () => clock, logger: { error() {} } });
  const HOST = 'https://grana-files.x.workers.dev';
  const send = (path, options = {}, over = {}) => worker.fetch(new Request(path.startsWith('http') ? path : HOST + path, { duplex: 'half', ...options }), { ...env, ...over });
  const put = async (who, fileId, bytes, { type = 'audio/mpeg', key = 'artist:main', size = bytes.length, name = 'Canción nueva.mp3', over } = {}) => {
    const response = await send(`/files/${fileId}`, { method: 'PUT', body: bytes, headers: { Authorization: `Bearer ${who}`, 'Content-Type': type, 'X-File-Size': String(size), 'X-File-Name': encodeURIComponent(name), 'X-Space-Key': key } }, over);
    return { status: response.status, ...await response.json() };
  };
  const links = async (who, ids) => { const response = await send('/links', { method: 'POST', body: JSON.stringify({ ids }), headers: { Authorization: `Bearer ${who}` } }); return { status: response.status, ...await response.json() }; };
  const song = Uint8Array.from({ length: 5000 }, (_, i) => i % 251);
  const record = async fileId => (await rows('select owner_id, space_key, public_id, resource_type, bytes, name, mime, url from public.workspace_artist_files where id = $1', [fileId]))[0];
  const pending = async () => (await rows('select public_id from workspace_private.cloud_purge order by 1')).map(row => row.public_id);

  // Antes de activarlo, nadie sube nada: ni por aquí ni por el camino anterior.
  await actor(ada);
  eq((await rows('select public.grana_files_gateway() as r'))[0].r, null, 'sin activar, la app no tiene a dónde subir');
  eq((await put(ada, u(9501), song)).status, 403, 'sin la huella de la llave, la base no contesta');
  await admin(); await db.exec('set role service_role');
  eq((await rows('select public.workspace_artist_media_policy($1) as p', [ada]))[0].p.uploads_enabled, false, 'la app anterior ya no sube a Cloudinary');
  await assert.rejects(rows("select public.workspace_artist_file_register($1, $2, 'artist:main', $3, 'image', 'jpg', 1, 'a', 'image/jpeg', 'https://res.cloudinary.com/x')", [u(9599), ada, `grana/artists/${ada}/${u(9599)}`]), /permission denied/); checks++;
  await admin();
  await db.query("update workspace_private.cloud_settings set files_url = $1, gate_hash = sha256(convert_to('llave-del-worker', 'UTF8'))", [HOST]);
  await actor(ada);
  eq((await rows('select public.grana_files_gateway() as r'))[0].r, HOST, 'activado, la app sabe a dónde ir');
  for (const [sql, args] of [['grana_file_begin($1, $2, 1, $3)', [u(9501), 'artist:main', 'otra']], ['grana_file_finish($1, $2, 1, $2, $2, $3)', [u(9501), 'a', 'otra']], ['grana_file_open(array[$1]::uuid[], $2)', [u(9501), 'otra']]]) {
    await assert.rejects(rows(`select public.${sql}`, args), /Sin permiso/, 'una persona no puede registrar archivos sin pasar por el Worker'); checks++;
  }
  await assert.rejects(rows("select public.grana_files_purge_claim('llave-del-worker')"), /permission denied/); checks++;

  await admin(); await db.exec('update workspace_private.artist_storage_policy set uploads_enabled = false');
  ok(/se activan pronto/.test((await put(ada, u(9501), song)).error), 'el interruptor detiene las subidas');
  await db.exec('update workspace_private.artist_storage_policy set uploads_enabled = true');

  // Subir, abrir y oír por partes.
  const up = await put(ada, u(9501), song);
  eq(up.status, 201, 'sube');
  await admin();
  eq(await record(u(9501)), { owner_id: ada, space_key: 'artist:main', public_id: `grana/artists/${ada}/${u(9501)}`, resource_type: 'video', bytes: 5000, name: 'Canción nueva.mp3', mime: 'audio/mpeg', url: null }, 'queda registrado con lo que de verdad llegó');
  eq(await pending(), [], 'terminada, sale de la lista de limpieza');
  let got = await send(up.url);
  eq([got.status, got.headers.get('content-type'), got.headers.get('content-disposition'), got.headers.get('accept-ranges')], [200, 'audio/mpeg', 'inline', 'bytes']);
  eq(new Uint8Array(await got.arrayBuffer()), song, 'idéntico');
  for (const [asked, first, last] of [['bytes=0-1', 0, 1], ['bytes=4000-', 4000, 4999], ['bytes=-10', 4990, 4999], ['bytes=4990-9999', 4990, 4999]]) {
    got = await send(up.url, { headers: { Range: asked } });
    eq([got.status, got.headers.get('content-range'), [...new Uint8Array(await got.arrayBuffer())]], [206, `bytes ${first}-${last}/5000`, [...song.slice(first, last + 1)]], `se puede adelantar (${asked})`);
  }
  for (const asked of ['bytes=5000-', 'bytes=-0', 'bytes=-', 'bytes=9-3', 'pedazos']) eq((await send(up.url, { headers: { Range: asked } })).status, 416, `rango sin sentido: ${asked}`);

  // El enlace: temporal, sólo de ese archivo y sin poder alterarse.
  const other = up.url.replace(u(9501), u(9502));
  eq((await send(other)).status, 403, 'el enlace no sirve para otro archivo');
  eq((await send(up.url.replace(/e=(\d+)/, (_, n) => `e=${Number(n) + 3600}`))).status, 403, 'ni se le alarga el plazo');
  eq((await send(up.url.slice(0, -3))).status, 403); eq((await send(`${up.url.split('?')[0]}`)).status, 403, 'sin firma no abre');
  clock += 11 * 3600e3; eq((await send(up.url)).status, 200, 'dura la jornada');
  clock += 3 * 3600e3; eq((await send(up.url)).status, 403, 'y vence');
  eq((await send(up.url, {}, { GATEWAY_KEY: 'otra' })).status, 403, 'cambiar la llave invalida lo anterior');

  // Lo ajeno no se abre; una obra compartida sí, y sólo lo suyo.
  await put(ada, u(9502), song, { name: 'Versión.mp3' }); await put(ada, u(9503), song, { type: 'image/jpeg', name: 'portada.jpg' });
  eq(Object.keys((await links(ada, [u(9501), u(9502), u(9599)])).links).sort(), [u(9501), u(9502)], 'los tuyos; lo que no existe no aparece');
  eq((await links(ben, [u(9501), u(9502), u(9503)])).links, {}, 'los de otra persona, no');
  await actor(ada);
  await rows("select public.workspace_artist_space_save('artist:main', $1, 0)", [{ projects: [{ id: 'p1', title: 'Marea', coverId: u(9503) }], versions: [{ id: u(9502), projectId: 'p1' }], collaborators: [{ id: 'c1', projectId: 'p1' }] }]);
  await admin();
  const share = status => db.query("insert into workspace_private.artist_shares (owner_id, space_key, project_id, person_id, user_id, access, status) values ($1, 'artist:main', 'p1', 'c1', $2, 'edit', $3) on conflict do nothing", [ada, ben, status]);
  await share('invited');
  eq(Object.keys((await links(ben, [u(9501), u(9502), u(9503)])).links), [u(9503)], 'con la invitación se ve la portada');
  await db.query("update workspace_private.artist_shares set status = 'active' where user_id = $1", [ben]);
  eq(Object.keys((await links(ben, [u(9501), u(9502), u(9503)])).links).sort(), [u(9502), u(9503)], 'al aceptar, también las versiones; lo demás no');
  eq((await links(cata, [u(9502), u(9503)])).links, {}, 'quien no está en la obra, nada');
  await db.query("update workspace_private.artist_shares set status = 'left' where user_id = $1", [ben]);
  eq((await links(ben, [u(9502), u(9503)])).links, {}, 'al salir, ya no hay enlaces nuevos');
  eq((await links(sin, [u(9502)])).status, 403, 'sin acceso a Grana no se entra');
  eq((await put(sin, u(9510), song)).error, 'Tu cuenta todavía no tiene acceso a Grana.');

  // Un archivo que no es foto, audio ni video se descarga, nunca se muestra como página.
  const page = await put(ada, u(9504), new TextEncoder().encode('<script>1</script>'), { type: 'text/html', name: 'x.html' });
  got = await send(page.url);
  eq([got.headers.get('content-type'), got.headers.get('content-disposition'), got.headers.get('x-content-type-options')], ['application/octet-stream', 'attachment', 'nosniff'], 'no se ejecuta nada');
  const svg = await put(ada, u(9505), song, { type: 'image/svg+xml', name: 'x.svg' });
  eq((await send(svg.url)).headers.get('content-disposition'), 'attachment', 'un SVG tampoco');

  // Repetir, cortar y mentir en el tamaño.
  const again = await put(ada, u(9501), song);
  eq([again.status, FILES.files.size], [200, 5], 'repetir la misma subida no la guarda dos veces');
  eq((await put(ben, u(9501), song)).error, 'El archivo no es de esta cuenta', 'ni se puede ocupar el lugar de otro');
  for (const size of [4000, 6000]) eq([(await put(ada, u(9506), song, { size })).status, FILES.files.has(`grana/artists/${ada}/${u(9506)}`)], [400, false], 'si no llega completo, no queda nada');
  eq(await pending(), [`grana/artists/${ada}/${u(9506)}`], 'y la limpieza lo revisará');
  lose = 'grana_file_finish';
  eq((await put(ada, u(9507), song)).status, 502, 'si se pierde la respuesta final, la app lo sabe');
  ok(FILES.files.has(`grana/artists/${ada}/${u(9507)}`), 'pero el archivo ya registrado no se borra');
  eq((await put(ada, u(9507), song)).status, 200, 'y al reintentar queda bien');

  // Límites: por archivo, por persona (con la papelera) y de toda la app.
  eq((await put(ada, u(9508), new Uint8Array(0), { size: 1 })).status, 400);
  eq((await put(ada, u(9508), song, { size: 95000001 })).error, 'El archivo pesa más de 95 MB.');
  const usage = async who => { await admin(); return Number((await rows('select workspace_private.cloud_used($1) as n', [who]))[0].n); };
  const room = async value => { await admin(); await db.query('update workspace_private.artist_storage_policy set account_bytes = $1', [value]); };
  await room(await usage(ada) + 4999);
  eq((await put(ada, u(9508), song)).error, 'Ya no te queda espacio para archivos.', 'ni un byte más');
  await room(await usage(ada) + 5000);
  const race = await Promise.all([put(ada, u(9508), song), put(ada, u(9509), song)]);
  eq(race.map(result => result.status).sort(), [201, 409], 'dos subidas a la vez no se pasan juntas del límite');
  eq(FILES.files.has(`grana/artists/${ada}/${race[0].status === 409 ? u(9508) : u(9509)}`), false, 'la que no cupo se borra');
  await room(2000000000);
  await db.exec('update workspace_private.cloud_settings set total_bytes = 1');
  ok(/no podemos guardar más archivos/.test((await put(ben, u(9511), song)).error), 'tope de toda la app');
  await db.exec('update workspace_private.cloud_settings set total_bytes = 10000000000');

  // Papelera, tareas y cuenta: el archivo se borra de verdad.
  await admin(); await db.exec("delete from workspace_private.cloud_purge");
  const clean = () => worker.scheduled({}, env);
  const later = () => db.exec("update workspace_private.cloud_purge set next_at = now() - interval '1 minute'");
  await actor(ada);
  await rows("select public.workspace_artist_space_save('artist:main', $1, 1)", [{ projects: [{ id: 'p1', title: 'Marea', coverId: u(9503) }], versions: [], collaborators: [] }]);
  await admin();
  eq((await rows('select kind from workspace_private.cloud_trash where owner_id = $1 and id = $2', [ada, u(9502)])).map(r => r.kind), ['version'], 'la versión quitada espera en la papelera');
  await clean();
  ok(FILES.files.has(`grana/artists/${ada}/${u(9502)}`), 'mientras espera, su archivo sigue');
  await db.exec("update workspace_private.cloud_trash set removed_at = now() - interval '31 days'");
  FILES.broken = true;
  await assert.rejects(clean(), /almacén caído/); checks++;
  await admin();
  ok((await pending()).includes(`grana/artists/${ada}/${u(9502)}`), 'si el almacén falla, no se da por borrado');
  FILES.broken = false; await later(); await clean(); await admin();
  eq([FILES.files.has(`grana/artists/${ada}/${u(9502)}`), await pending()], [false, []], 'a los 30 días se borra y sale de la lista');
  const [task] = await (async () => { await actor(ada); return rows("insert into public.workspace_personal_tasks (title) values ('Pizarrón') returning id"); })();
  await put(ada, task.id, song, { type: 'image/jpeg', key: 'mi-espacio' });
  await actor(ada); await rows('delete from public.workspace_personal_tasks where id = $1', [task.id]); await admin();
  await clean();
  eq(FILES.files.has(`grana/artists/${ada}/${task.id}`), false, 'eliminar una tarea borra su foto');
  // Una llave vieja en la lista nunca se lleva un archivo que sí está registrado.
  await admin(); await db.query('insert into workspace_private.cloud_purge (public_id, next_at) values ($1, now())', [`grana/artists/${ada}/${u(9503)}`]);
  await clean(); ok(FILES.files.has(`grana/artists/${ada}/${u(9503)}`), 'lo que está en uso no se borra');
  await admin(); await db.exec('delete from workspace_private.cloud_purge');
  await put(ben, u(9512), song);
  await admin();
  await db.query("insert into workspace_private.accounts (user_id, suspended_at, reason) values ($1, now(), 'deleted') on conflict (user_id) do update set reason = 'deleted'", [ada]);
  await clean();
  eq([...FILES.files.keys()], [`grana/artists/${ben}/${u(9512)}`], 'borrar la cuenta borra todos sus archivos, y sólo los suyos');
  await assert.rejects(worker.scheduled({}, { ...env, GATEWAY_KEY: 'otra' }), /Sin permiso|No pudimos/); checks++;

  // Puerta: orígenes, sesión y rutas.
  eq((await send('/links', { method: 'POST', headers: { Origin: 'https://malo.example' } })).status, 403, 'otra página no entra');
  const pre = await send(`/files/${u(1)}`, { method: 'OPTIONS', headers: { Origin: 'https://workspace.gba.software' } });
  eq([pre.status, pre.headers.get('access-control-allow-origin')], [204, 'https://workspace.gba.software']);
  eq((await send('/links', { method: 'POST', body: '{}' })).status, 401); eq((await links(ben, ['x'])).status, 400); eq((await links(ben, Array(101).fill(u(1)))).status, 400);
  eq((await send('/', { headers: { Authorization: 'Bearer x' } })).status, 404);
  eq((await send('/links', { method: 'POST' }, { GATEWAY_KEY: '' })).status, 503, 'sin configurar, avisa que todavía no');
  console.log(`PASS: ${checks} comprobaciones de fotos y audios en R2: privados, enlaces que vencen, obras compartidas, límites, cortes, papelera y borrado de cuenta.`);
  return checks;
}
