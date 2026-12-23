// Grana · «Marcar todas como leídas». Datos sintéticos en PGlite; nunca contra producción.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const migration = new URL('../supabase/migrations/20261223180000_workspace_notifications_read_all.sql', import.meta.url);

// Los avisos se crean antes de aplicar la migración para comprobar primero que la función anterior falla.
export async function runNotificationsReadAllAcceptance(db, { id, session }) {
  let checks = 0;
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const one = async (sql, params) => Object.values((await db.query(sql, params)).rows[0])[0];
  const admin = () => db.exec('reset role');
  const [mia, leo] = [70, 71];
  const as = async n => { await admin(); await db.query("select set_config('request.jwt.claims',$1,false)", [JSON.stringify({ sub: id(n), session_id: session(n), role: 'authenticated' })]); await db.exec('set role authenticated'); };
  await admin();
  const unit = await one("select id from public.workspace_units where slug='gimg'");
  for (const n of [mia, leo]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `avisos-${n}@example.invalid`]);
    await db.query('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await db.query('insert into public.usuarios (id, nombre) values ($1, $2) on conflict (id) do nothing', [id(n), `avisos-${n}`]);
    await db.query("insert into public.workspace_unit_memberships (unit_id, user_id, membership_status) values ($1, $2, 'active')", [unit, id(n)]);
  }
  const notice = (n, key, created = "now()-interval '1 minute'") => one(`insert into workspace_private.notifications(recipient_id,unit_id,event_key,event_type,title,body,personal,created_at) values($1,$2,$3,'test','Aviso','Texto',true,${created}) returning id`, [id(n), unit, key]);
  for (const key of ['a', 'b', 'c']) await notice(mia, `todas-${key}`);
  await notice(leo, 'todas-ajeno');
  const readAll = before => one('select public.workspace_read_notification(null,$1)', [before]);

  await as(mia);
  let inbox = await one('select public.workspace_notifications()');
  eq(inbox.unread_count, 3);
  await assert.rejects(readAll(inbox.fetched_at), /ambiguous/, 'así fallaba antes'); checks++;

  await admin();
  await db.exec(await readFile(migration, 'utf8'));
  const later = await notice(mia, 'todas-nuevo', "now()+interval '1 hour'");

  await as(mia);
  const result = await readAll(inbox.fetched_at);
  eq(result.read, 3, 'marca los tres de una vez');
  eq(result.inbox.unread_count, 1, 'el que llegó después sigue sin leer');
  eq(result.inbox.items.filter(item => !item.read_at).map(item => item.id), [later]);
  eq((await readAll(inbox.fetched_at)).read, 0, 'repetirlo no rompe nada');
  await assert.rejects(readAll(new Date(Date.now() + 86400000).toISOString()), /Selecciona los avisos/); checks++;
  eq((await one('select public.workspace_read_notification($1,null)', [later])).inbox.unread_count, 0, 'marcar uno por uno sigue igual');

  await as(leo);
  inbox = await one('select public.workspace_notifications()');
  eq(inbox.unread_count, 1, 'los avisos de otra persona no se tocan');
  await admin();
  for (const name of ['workspace_read_notification_cuarzo_base', 'read_notification_before_read_all'])
    eq(await one(`select has_function_privilege('authenticated','workspace_private.${name}(uuid,timestamptz)','execute')`), false);
  return checks;
}
