// Grana · Espacio de artista guardado en la cuenta. Datos sintéticos en PGlite; nunca contra producción.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyArtistSpaces(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261216090000_workspace_artist_spaces.sql', import.meta.url), 'utf8'));
}

export async function runArtistSpacesAcceptance(db, { id, session }) {
  let checks = 0;
  const ok = (value, message) => { assert.ok(value, message); checks++; };
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };
  const [lune, mar, sin] = [id(50), id(51), id(52)];
  await db.exec('reset role');
  for (const [n, name] of [[50, 'artista-lune'], [51, 'artista-mar'], [52, 'artista-sin-acceso']]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${name}@example.invalid`]);
    await db.query('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await db.query("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, $2)", [id(n), name]);
  }
  // Lune y Mar entraron a la beta por invitación; la tercera cuenta no.
  await db.query("insert into workspace_private.app_access (user_id, app, reason) values ($1, 'grana', 'Artista invitada'), ($2, 'grana', 'Artista invitada')", [lune, mar]);
  async function actor(userId) {
    await db.exec('reset role');
    const n = Number(userId.slice(-12));
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: userId, session_id: session(n), role: 'authenticated' })]);
    await db.query("select set_config('test.uid', $1, false), set_config('test.session', $2, false)", [userId, session(n)]);
    await db.exec('set role authenticated');
  }
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  const save = (key, data, revision) => rows('select public.workspace_artist_space_save($1, $2, $3) as revision', [key, data, revision]).then(r => r[0].revision);
  const key = 'artist-space-1:music:shared';
  const space = { seed: 5, profile: { alias: 'Lune', discipline: 'music', imageId: '' }, projects: [], tasks: [], ideas: [], documents: [], versions: [], collaborators: [], pieces: [] };

  // Primera vez: se crea con la revisión 1; después, cada guardado sube uno.
  await actor(lune);
  eq(await save(key, space, 0), 1, 'el primer guardado crea el espacio');
  const withWork = { ...space, projects: [{ id: 'p1', title: 'Ciudad de madrugada' }] };
  eq(await save(key, withWork, 1), 2, 'guardar con la revisión que tenías');
  await rejects(save(key, space, 1), /cambió en otra ventana/, 'una revisión vieja no pisa lo de otra ventana');
  await rejects(save(key, space, 0), /cambió en otra ventana/, 'no se crea dos veces');
  const [stored] = await rows('select owner_id, revision, data from public.workspace_artist_spaces where space_key = $1', [key]);
  eq([stored.owner_id, stored.revision, stored.data.projects[0].title], [lune, 2, 'Ciudad de madrugada'], 'el dueño sale de la sesión');
  await rejects(save('Clave Rara!', space, 0), /check|violates/, 'la clave del espacio tiene forma fija');
  await rejects(rows('update public.workspace_artist_spaces set owner_id = $1', [mar]), /dueño|policy|row-level/, 'el espacio no cambia de dueño');
  // Aunque alguien cambie la revisión a mano, el guardián la sube de uno en uno.
  eq((await rows('update public.workspace_artist_spaces set revision = 99 returning revision'))[0].revision, 3, 'la revisión no se inventa');

  // Otra artista no ve ni toca el espacio de Lune; cada quien guarda el suyo con la misma clave.
  await actor(mar);
  eq(await rows('select * from public.workspace_artist_spaces'), [], 'Mar no ve el espacio de Lune');
  eq((await rows("update public.workspace_artist_spaces set data = '{}'::jsonb returning 1")).length, 0, 'ni lo cambia');
  eq(await save(key, { ...space, profile: { ...space.profile, alias: 'Mar' } }, 0), 1, 'Mar tiene el suyo');
  eq(await rows('select * from public.workspace_artist_files'), [], 'sin archivos de otras cuentas');

  // Sin acceso a Grana (beta cerrada) no se guarda nada.
  await actor(sin);
  await rejects(save(key, space, 0), /row-level|policy/, 'sin invitación no hay espacio de artista');

  // Archivos: la cuenta no los registra directo; sólo la función del servidor, ya comprobados en Cloudinary.
  await actor(lune);
  await rejects(rows("insert into public.workspace_artist_files (id, owner_id, space_key, public_id, resource_type, bytes, url) values (gen_random_uuid(), $1, $2, 'x', 'image', 1, 'https://res.cloudinary.com/x')", [lune, key]), /permission denied/, 'la cuenta no inserta archivos');
  await rejects(rows("select public.workspace_artist_file_register(gen_random_uuid(), $1, $2, 'x', 'image', 'jpg', 1, 'a', 'image/jpeg', 'https://res.cloudinary.com/x')", [lune, key]), /permission denied/, 'ni llama al registro');
  await rejects(rows('select public.workspace_artist_media_policy($1)', [mar]), /permission denied/, 'ni ve la política de otra cuenta');
  const storage = (await rows('select public.workspace_artist_storage() as s'))[0].s;
  eq(storage, { uploads_enabled: false, max_file_bytes: 104857600, account_bytes: null, used_bytes: 0 }, 'subidas apagadas al empezar y sin límite fijado');

  await db.exec('reset role');
  await db.exec('set role service_role');
  const fileId = '00000000-0000-4000-8000-0000000000a1';
  const publicId = `grana/artists/${lune}/${fileId}`;
  const policy = (await rows('select public.workspace_artist_media_policy($1) as p', [lune]))[0].p;
  eq([policy.grana, policy.uploads_enabled, policy.used_bytes], [true, false, 0], 'el servidor ve acceso y política');
  eq((await rows('select public.workspace_artist_media_policy($1) as p', [sin]))[0].p.grana, false, 'y que la tercera cuenta no tiene acceso');
  await rows("select public.workspace_artist_file_register($1, $2, $3, $4, 'video', 'mp3', 4200000, 'Maqueta.mp3', 'audio/mpeg', 'https://res.cloudinary.com/demo/video/authenticated/s--abc--/v1/x.mp3')", [fileId, lune, key, publicId]);
  await rows("select public.workspace_artist_file_register($1, $2, $3, $4, 'video', 'mp3', 4200000, 'Maqueta.mp3', 'audio/mpeg', 'https://res.cloudinary.com/demo/video/authenticated/s--abc--/v1/x.mp3')", [fileId, lune, key, publicId]);
  await rejects(rows("select public.workspace_artist_file_register(gen_random_uuid(), $1, $2, $3, 'image', 'jpg', 1, 'a', 'image/jpeg', 'https://res.cloudinary.com/x')", [mar, key, publicId]), /no es de esta cuenta/, 'un archivo sólo se registra en la carpeta de su dueño');
  await rejects(rows("select public.workspace_artist_file_register($1, $2, $3, $4, 'image', 'jpg', 1, 'a', 'image/jpeg', 'https://res.cloudinary.com/x')", [fileId, mar, key, `grana/artists/${mar}/${fileId}`]), /no es de esta cuenta/, 'un id ajeno no se reasigna');
  await rejects(rows("select public.workspace_artist_file_register(gen_random_uuid(), $1, $2, 'grana/artists/x', 'image', 'jpg', 1, 'a', 'image/jpeg', 'http://otro.sitio/x')", [lune, key]), /no es de esta cuenta|check/, 'sólo enlaces de Cloudinary');

  await actor(lune);
  const files = await rows('select id, bytes, url from public.workspace_artist_files');
  eq(files.map(f => [f.id, Number(f.bytes)]), [[fileId, 4200000]], 'Lune ve su archivo una sola vez');
  eq(Number((await rows('select public.workspace_artist_storage() as s'))[0].s.used_bytes), 4200000, 'y cuánto lleva');
  await actor(mar);
  eq(await rows('select * from public.workspace_artist_files'), [], 'Mar no ve los archivos de Lune');

  // Lo de antes sigue igual: Mi espacio y el acceso a equipos no cambian.
  ok((await rows('select public.gba_app_access() as a'))[0].a.grana === true, 'el acceso a Grana sigue igual');
  await db.exec('reset role');
  return checks;
}
