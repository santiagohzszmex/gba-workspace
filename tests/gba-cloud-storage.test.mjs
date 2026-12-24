// GBA Cloft · Almacenamiento, papelera de 30 días, límite por persona y borrado de cuenta. Datos sintéticos en PGlite.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const file = name => readFile(new URL(`../supabase/migrations/${name}`, import.meta.url), 'utf8');
export async function applyCloudStorage(db) {
  await db.exec('reset role');
  // La tabla de Ultramar vive en su propio repositorio; aquí, la misma forma que en producción.
  await db.exec(`create table if not exists public.gloud_documentos (id uuid primary key default gen_random_uuid(), owner_id uuid not null references auth.users(id) on delete cascade,
    app text not null default 'ultramar', titulo text not null default '', contenido jsonb not null, bytes integer not null, revision integer not null default 1,
    created_at timestamptz not null default now(), updated_at timestamptz not null default now(), deleted_at timestamptz)`);
  await db.exec(await file('20261224180000_gba_cloud_storage.sql'));
}

export async function runCloudStorageAcceptance(db, { id, session }) {
  let checks = 0;
  const ok = (value, message) => { assert.ok(value, message); checks++; };
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };
  const [sol, rio, sin] = [id(80), id(81), id(82)];
  await db.exec('reset role');
  for (const [n, name] of [[80, 'nube-sol'], [81, 'nube-rio'], [82, 'nube-sin']]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${name}@example.invalid`]);
    await db.query('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await db.query("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, $2)", [id(n), name]);
  }
  await db.query("insert into workspace_private.app_access (user_id, app, reason) values ($1, 'grana', 'Prueba'), ($2, 'grana', 'Prueba')", [sol, rio]);
  async function actor(userId) {
    await db.exec('reset role');
    const n = Number(userId.slice(-12));
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: userId, session_id: session(n), role: 'authenticated' })]);
    await db.query("select set_config('test.uid', $1, false), set_config('test.session', $2, false)", [userId, session(n)]);
    await db.exec('set role authenticated');
  }
  const admin = () => db.exec('reset role');
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  const KEY = 'artist:main';
  let revision = 0;
  const save = async data => { revision = (await rows('select public.workspace_artist_space_save($1, $2, $3) as r', [KEY, data, revision]))[0].r; };
  const status = async () => (await rows('select public.gba_cloud_status() as s'))[0].s;
  const u = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const [cover, cover2, voice, song, photo] = [u(9001), u(9002), u(9003), u(9004), u(9005)];
  const register = (owner, fileId, key, bytes, type = 'image') => db.query("select public.workspace_artist_file_register($1, $2, $3, $4, $5, 'x', $6, 'archivo.x', 'x/x', 'https://res.cloudinary.com/demo/x')", [fileId, owner, key, `grana/artists/${owner}/${fileId}`, type, bytes]);
  await admin();
  for (const [fileId, key, bytes, type] of [[cover, KEY, 1000000, 'image'], [cover2, KEY, 2000000, 'image'], [voice, KEY, 300000, 'video'], [song, KEY, 40000000, 'video'], [photo, 'personal:tasks', 500000, 'image']]) await register(sol, fileId, key, bytes, type);

  const doc = (docId, title, text = 'Hola') => ({ id: docId, projectId: 'p1', title, content: { type: 'doc', content: [{ type: 'paragraph', content: text ? [{ type: 'text', text }] : [] }] } });
  const base = { profile: { alias: 'Sol', imageId: '' }, projects: [{ id: 'p1', title: 'Marea', coverId: cover }], documents: [doc('d1', 'Letras'), doc('d2', '', '')],
    ideas: [{ id: voice, text: 'Tarareo', file: { name: 'voz.wav', size: 300000 } }], versions: [{ id: song, projectId: 'p1', file: { name: 'mezcla.wav', size: 40000000 } }], collaborators: [], tasks: [] };
  await actor(sol);
  await save(base);
  let s = await status();
  eq([s.limit, s.trash, s.items, s.ultramar, s.designs], [2000000000, 0, [], 0, 0], 'empieza sin papelera y con 2 GB');
  ok(s.grana > 43800000 && s.grana < 43810000, 'cuenta sus archivos, también las fotos de tareas, y su texto');

  // Quitar: pasa a la papelera con su contenido y su archivo. Un documento en blanco no.
  await save({ ...base, documents: [], ideas: [] });
  s = await status();
  eq(s.items.map(x => [x.kind, x.name, x.app]).sort(), [['document', 'Letras', 'grana'], ['idea', 'Tarareo', 'grana']], 'lo quitado espera en la papelera');
  ok(s.trash > 300000 && s.trash < 301000, 'y ahí cuenta su archivo');
  ok(s.grana < 43505000, 'sin contarse dos veces');
  const back = (await rows('select public.gba_cloud_trash_item($1, $2) as i', [KEY, 'd1']))[0].i;
  eq([back.kind, back.item.content.content[0].content[0].text], ['document', 'Hola'], 'se recupera con su texto');
  // Restaurar o deshacer es guardar el espacio con la cosa de vuelta: sale sola de la papelera.
  await save({ ...base, documents: [back.item], ideas: [] });
  eq((await status()).items.map(x => x.kind), ['idea'], 'lo que vuelve sale de la papelera');
  await save(base);
  eq((await status()).items, [], '«Deshacer» también');

  // Cambiar la portada: la anterior espera, y si se regresa, se intercambian.
  await save({ ...base, projects: [{ ...base.projects[0], coverId: cover2 }] });
  s = await status();
  eq(s.items.map(x => [x.id, x.kind, x.name, x.bytes]), [[cover, 'cover', 'Marea', 1000000]], 'la portada anterior queda en la papelera');
  eq((await rows('select public.gba_cloud_trash_item($1, $2) as i', [KEY, cover]))[0].i.item, { projectId: 'p1' }, 'y sabe de qué obra era');
  await save(base);
  eq((await status()).items.map(x => x.id), [cover2], 'al regresarla, espera la otra');

  // Cada quien ve sólo lo suyo.
  await actor(rio);
  s = await status();
  eq([s.grana, s.items], [0, []], 'otra cuenta no ve nada de Sol');
  await rejects(rows('select public.gba_cloud_trash_item($1, $2)', [KEY, cover2]), /ya no está en la papelera/, 'ni lo abre');
  eq((await rows('select public.gba_cloud_forget($1) as n', [[cover2]]))[0].n, 0, 'ni lo borra');
  await rejects(rows('select * from workspace_private.cloud_trash'), /permission denied/, 'ni lee la tabla');
  await actor(sin);
  await rejects(status(), /todavía no tiene acceso/, 'sin acceso a Grana no hay Almacenamiento');

  // Borrar para siempre: sólo lo que está en la papelera; el archivo queda anotado para borrarse en Cloudinary.
  await actor(sol);
  eq((await rows('select public.gba_cloud_forget($1) as n', [[song, cover]]))[0].n, 0, 'lo que está en uso no se borra');
  eq((await rows('select public.gba_cloud_forget($1) as n', [[cover2]]))[0].n, 1, 'lo de la papelera sí');
  eq((await status()).items, [], 'y ya no aparece');
  await admin();
  eq((await rows('select public_id from workspace_private.cloud_purge')).map(r => r.public_id), [`grana/artists/${sol}/${cover2}`], 'su archivo espera borrarse');
  eq((await rows('select count(*)::int as n from public.workspace_artist_files where owner_id = $1', [sol]))[0].n, 4, 'los demás archivos siguen');

  // 30 días: hoy no, después sí.
  await actor(sol);
  await save({ ...base, ideas: [], documents: [] });
  await admin();
  await db.query("update workspace_private.cloud_trash set removed_at = now() - interval '29 days' where owner_id = $1 and id = $2", [sol, voice]);
  await db.query("insert into public.gloud_documentos (id, owner_id, titulo, contenido, bytes, deleted_at) values ($1, $2, 'Cartel', '{}', 1200, null), ($3, $2, 'Prueba', '{}', 900, now() - interval '3 days'), ($4, $2, 'Vieja', '{}', 800, now() - interval '31 days')", [u(9101), sol, u(9102), u(9103)]);
  eq((await rows('select workspace_private.cloud_expire() as n'))[0].n, 1, 'sólo se borra lo que ya cumplió 30 días');
  await db.query("update workspace_private.cloud_trash set removed_at = now() - interval '31 days' where owner_id = $1 and id = $2", [sol, voice]);
  await actor(sol);
  eq((await status()).items.map(x => x.name).sort(), ['Letras', 'Prueba'], 'lo vencido deja de verse aunque la limpieza no haya pasado');
  await rejects(rows('select public.gba_cloud_trash_item($1, $2)', [KEY, voice]), /ya no está/, 'ni se restaura');
  await admin();
  eq((await rows('select workspace_private.cloud_expire() as n'))[0].n, 1, 'la limpieza borra la nota de voz');
  eq((await rows('select count(*)::int as n from public.workspace_artist_files where id = $1', [voice]))[0].n, 0, 'con su archivo');

  // Diseños de Ultramar.
  await actor(sol);
  s = await status();
  eq([s.ultramar, s.designs], [1200, 1], 'los diseños de Ultramar cuentan aparte');
  await actor(rio);
  await rejects(rows('select public.gba_cloud_restore_design($1)', [u(9102)]), /ya no está/, 'nadie restaura diseños ajenos');
  await actor(sol);
  await rows('select public.gba_cloud_restore_design($1)', [u(9102)]);
  eq((await status()).designs, 2, 'un diseño vuelve a Ultramar');

  // Mi espacio: eliminar un documento también espera 30 días.
  const [note] = await rows("insert into public.workspace_personal_documents (title, subject, content) values ('Resumen', 'Historia', '{\"type\":\"doc\",\"content\":[{\"type\":\"text\",\"text\":\"Tema 1\"}]}') returning id");
  await rows('delete from public.workspace_personal_documents where id = $1', [note.id]);
  ok((await status()).items.some(x => x.kind === 'personal' && x.name === 'Resumen'), 'el documento de Mi espacio espera en la papelera');
  await actor(rio);
  await rejects(rows('select public.gba_cloud_restore_personal($1)', [note.id]), /ya no está/, 'nadie restaura documentos ajenos');
  await actor(sol);
  await rows('select public.gba_cloud_restore_personal($1)', [note.id]);
  eq((await rows("select title, subject, content -> 'content' -> 0 ->> 'text' as text from public.workspace_personal_documents where id = $1", [note.id])), [{ title: 'Resumen', subject: 'Historia', text: 'Tema 1' }], 'vuelve completo a Mi espacio');
  ok(!(await status()).items.some(x => x.kind === 'personal'), 'y sale de la papelera');

  // La foto de una tarea se va con su tarea; las demás se quedan.
  const picture = async (id, owner, age = '0 days') => db.query(`insert into public.workspace_artist_files (id, owner_id, space_key, public_id, resource_type, format, bytes, name, mime, url, created_at)
    values ($1, $2, 'mi-espacio', $4, 'image', 'jpg', 7000, 'tarea.jpg', 'image/jpeg', 'https://res.cloudinary.com/x', now() - $3::interval)`, [id, owner, age, `grana/artists/${owner}/${id}`]);
  const [board] = await rows("insert into public.workspace_personal_tasks (title) values ('Pizarrón') returning id");
  const [kept] = await rows("insert into public.workspace_personal_tasks (title) values ('Mapa') returning id");
  await admin();
  await picture(board.id, sol); await picture(kept.id, sol, '9 days'); await picture(u(9301), sol, '2 days'); await picture(u(9302), sol, '1 hour');
  await actor(sol);
  const withPhotos = (await status()).grana;
  await rows('delete from public.workspace_personal_tasks where id = $1', [board.id]);
  ok(withPhotos - (await status()).grana >= 7000, 'eliminar la tarea libera el espacio de su foto');
  ok(!(await status()).items.some(x => x.id === board.id), 'sin pasar por la papelera: esa eliminación no se deshace');
  await admin();
  eq((await rows('select count(*)::int as n from workspace_private.cloud_purge where public_id = $1', [`grana/artists/${sol}/${board.id}`]))[0].n, 1, 'y la foto espera borrarse del almacén');
  await rows('select workspace_private.cloud_expire()');
  eq((await rows("select id from public.workspace_artist_files where space_key = 'mi-espacio' and owner_id = $1 order by id", [sol])).map(r => r.id).sort(), [kept.id, u(9302)].sort(), 'la limpieza quita la foto sin tarea, no la recién subida ni la que sí tiene');
  await db.query("delete from public.workspace_artist_files where space_key = 'mi-espacio' and owner_id = $1", [sol]);
  await db.query('delete from workspace_private.cloud_purge where public_id = any ($1)', [[board.id, kept.id, u(9301), u(9302)].map(id => `grana/artists/${sol}/${id}`)]);
  await db.query('delete from public.workspace_personal_tasks where id = $1', [kept.id]);
  await actor(sol);

  // Límite: el servidor ve lo mismo que la persona, con la papelera incluida.
  s = await status();
  await admin(); await db.exec('set role service_role');
  const policy = (await rows('select public.workspace_artist_media_policy($1) as p', [sol]))[0].p;
  eq([Number(policy.used_bytes), Number(policy.account_bytes), policy.grana, 'max_file_bytes' in policy], [s.grana + s.ultramar + s.trash, 2000000000, true, true], 'el límite cuenta todo');

  // Borrar la cuenta se lleva todo lo personal, y sólo lo de esa cuenta.
  await db.query("insert into public.workspace_personal_documents (owner_id, title) values ($1, 'Apuntes'), ($2, 'De Río')", [sol, rio]).catch(async () => {
    for (const who of [sol, rio]) { await actor(who); await rows("insert into public.workspace_personal_documents (title) values ('Apuntes')"); }
    await admin();
  });
  await actor(rio);
  await rows('select public.workspace_artist_space_save($1, $2, 0)', [KEY, { ...base, ideas: [], versions: [], documents: [], collaborators: [{ id: 'c1', projectId: 'p1', name: 'Sol', status: 'active' }] }]);
  await admin();
  await db.query("insert into workspace_private.artist_shares (owner_id, space_key, project_id, person_id, user_id, access, status) values ($1, $2, 'p1', 'c1', $3, 'edit', 'active')", [rio, KEY, sol]);
  await db.query("insert into workspace_private.accounts (user_id, suspended_at, reason) values ($1, now(), 'deleted') on conflict (user_id) do update set reason = 'deleted'", [sol]);
  const left = async who => (await rows(`select (select count(*) from public.workspace_artist_spaces where owner_id = $1)::int as spaces, (select count(*) from public.workspace_artist_files where owner_id = $1)::int as files,
    (select count(*) from workspace_private.cloud_trash where owner_id = $1)::int as trash, (select count(*) from public.workspace_personal_documents where owner_id = $1)::int as documents`, [who]))[0];
  eq(await left(sol), { spaces: 0, files: 0, trash: 0, documents: 0 }, 'no queda nada de la cuenta borrada');
  eq((await left(rio)).documents, 1, 'lo de otra cuenta sigue');
  eq((await rows("select data -> 'collaborators' -> 0 ->> 'status' as doc, (select status from workspace_private.artist_shares where user_id = $1) as share from public.workspace_artist_spaces where owner_id = $2", [sol, rio]))[0], { doc: 'left', share: 'left' }, 'en la obra de Río aparece que salió');
  eq((await rows('select count(*)::int as n from workspace_private.cloud_purge where public_id like $1', [`grana/artists/${sol}/%`]))[0].n, 5, 'y todos sus archivos esperan borrarse del almacén');
  await db.query("insert into workspace_private.accounts (user_id, suspended_at, reason) values ($1, now(), 'revisión')", [rio]);
  eq((await left(rio)).documents, 1, 'suspender una cuenta no borra nada');
  await db.query('delete from workspace_private.accounts where user_id = $1', [rio]);

  await db.exec('delete from workspace_private.cloud_purge');
  console.log(`PASS: ${checks} comprobaciones de Cloft: papelera de 30 días, límite por persona, privacidad y borrado de cuenta.`);
  return checks;
}
