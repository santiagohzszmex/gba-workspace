// GBA Cloft · Ultramar: acceso propio a «Almacenamiento» y diseños dentro del mismo límite de 2 GB.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyCloftUltramar(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261224190000_cloft_ultramar.sql', import.meta.url), 'utf8'));
}
export async function runCloftUltramarAcceptance(db, { id, session }) {
  let checks = 0;
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, reason, message) => { await assert.rejects(promise, reason, message); checks++; };
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  const admin = () => db.exec('reset role');
  const [mar, nadie] = [94, 95].map(id), doc = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  await admin();
  for (const [n, name] of [[94, 'cloft-mar'], [95, 'cloft-nadie']]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${name}@example.invalid`]);
    await db.query('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await db.query("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, $2)", [id(n), name]);
  }
  await db.query("insert into workspace_private.app_access (user_id, app, reason) values ($1, 'ultramar', 'Prueba')", [mar]);
  async function actor(n) {
    await admin();
    await db.query("select set_config('test.uid', $1, false), set_config('test.session', $2, false), set_config('request.jwt.claims', $3, false)", [id(n), session(n), JSON.stringify({ sub: id(n), session_id: session(n), role: 'authenticated' })]);
    await db.exec('set role authenticated');
  }
  const status = async () => (await rows('select public.gba_cloud_status() as s'))[0].s;

  await actor(94);
  eq([(await status()).limit, (await status()).ultramar], [2000000000, 0], 'con sólo Ultramar ya ve su almacenamiento');
  await rejects(rows("select workspace_private.files_owner('x')"), /permission denied/);
  await actor(95);
  await rejects(status(), /las apps de GBA/, 'sin acceso a ninguna app, no');

  await admin();
  const text = 'a'.repeat(5000), save = (n, content, bytes) => db.query("insert into public.gloud_documentos (id, owner_id, titulo, contenido, bytes) values ($1, $2, 'Cartel', $3, $4)", [doc(n), mar, content, bytes]);
  const size = async n => (await rows('select bytes from public.gloud_documentos where id = $1', [doc(n)]))[0]?.bytes;
  await save(9601, { t: text }, 1);
  const real = await size(9601);
  eq(real > 5000, true, 'declarar un tamaño menor no engaña al límite');
  await rejects(save(9602, { t: 'a'.repeat(3000001) }, 1), /demasiado grande/);
  await save(9602, { t: 'b'.repeat(1999000) }, 1999010);
  eq(await size(9602) <= 2000000, true, 'un diseño de casi 2 MB sí entra');
  await db.query('delete from public.gloud_documentos where id = $1', [doc(9602)]);

  const used = async () => Number((await rows('select workspace_private.cloud_used($1) as n', [mar]))[0].n);
  const limit = value => db.query('update workspace_private.artist_storage_policy set account_bytes = $1', [value]);
  await limit(await used() + real - 1);
  await rejects(save(9603, { t: text }, real), /espacio en tu cuenta/, 'ni un byte más, con el mismo límite que las fotos');
  await limit(await used() + real);
  await save(9603, { t: text }, real);
  await rejects(db.query('update public.gloud_documentos set contenido = $2, bytes = 6000 where id = $1', [doc(9603), { t: `${text}más` }]), /espacio en tu cuenta/, 'tampoco al crecer');
  await db.query("update public.gloud_documentos set titulo = 'Otro' where id = $1", [doc(9603)]);
  await db.query('update public.gloud_documentos set contenido = $2, bytes = 10 where id = $1', [doc(9603), { t: 'poco' }]);
  eq(await size(9603) < 100, true, 'con la cuenta llena todavía se puede achicar');
  await limit(1);
  await db.query('update public.gloud_documentos set deleted_at = now() where id = $1', [doc(9601)]);
  await actor(94);
  eq((await status()).items.map(item => item.kind), ['design'], 've su papelera');
  await rows('select public.gba_cloud_restore_design($1)', [doc(9601)]);
  await admin(); await db.query('update public.gloud_documentos set deleted_at = now() where id = $1', [doc(9601)]);
  await actor(94);
  eq((await rows('select public.gba_cloud_forget(array[$1]) as n', [doc(9601)]))[0].n, 1, 'y puede vaciarla aunque esté lleno');
  await admin(); await limit(2000000000);
  await save(9604, { t: text }, 1); await db.query("insert into workspace_private.cloud_trash (owner_id, space_key, id, kind, bytes) values ($1, 'mi-espacio', 'x', 'personal', 700)", [mar]);
  await actor(94);
  const all = await status();
  eq(all.used, all.grana + all.ultramar + all.trash, 'el total de todo GBA sale de la base');
  eq([all.trash, all.used > 5700], [700, true], 'también lo que guardó otra app, con acceso sólo a Ultramar');
  await admin(); await db.query('delete from workspace_private.cloud_trash where owner_id = $1', [mar]);
  await db.query('delete from public.gloud_documentos where owner_id = $1', [mar]);
  console.log(`PASS: ${checks} comprobaciones de Cloft con Ultramar: acceso propio, un solo límite y tamaño medido por la base.`);
  return checks;
}
