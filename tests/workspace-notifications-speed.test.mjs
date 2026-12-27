// Grana · avisos más rápidos: la respuesta debe ser idéntica a la de antes para todas las cuentas de la prueba.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyNotificationsSpeed(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261225171000_workspace_notifications_speed.sql', import.meta.url), 'utf8'));
}

export async function runNotificationsSpeedAcceptance(db, { id }) {
  let checks = 0;
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  const one = async (sql, params) => Object.values((await rows(sql, params))[0])[0];
  await db.exec('reset role');
  // Como dueño de la base se pueden llamar la versión de antes y la nueva con la sesión de cada persona.
  const be = person => db.query("select set_config('request.jwt.claims', $1, false), set_config('test.uid', $2, false), set_config('test.session', $3, false)",
    [JSON.stringify({ sub: person.user_id, session_id: person.sid, role: 'authenticated' }), person.user_id, person.sid]);
  const before = () => one('select workspace_private.notifications_before_speed()'), after = () => one('select workspace_private.notifications_before_artist()');
  const sorted = list => [...list].sort((a, b) => a.id < b.id ? -1 : 1);
  async function same(label) {
    const old = await before(), now = await after();
    eq(now.unread_count, old.unread_count, `${label}: mismos sin leer`);
    eq(now.items.map(item => item.created_at), old.items.map(item => item.created_at), `${label}: mismo orden`);
    if (old.items.length < 60) eq(sorted(now.items), sorted(old.items), `${label}: mismos avisos con los mismos datos`);
    return old;
  }
  const people = await rows('select distinct on (s.user_id) s.user_id, s.id as sid from auth.sessions s join workspace_private.notifications n on n.recipient_id = s.user_id order by s.user_id');
  let visible = 0;
  for (const person of people) { await be(person); visible += (await same(person.user_id.slice(-4))).items.length; }
  eq(people.length > 5 && visible > 10, true, 'hay casos de verdad que comparar');

  // Los avisos de fechas nacen iguales: mismas personas, mismas claves y mismo contenido.
  await db.exec('begin');
  await db.query("update public.workspace_deliverables set due_at = now() + (case when id::text < '8' then interval '3 hours' else interval '-2 days' end) where state not in ('published', 'archived', 'area_approved', 'qa_approved')");
  const facts = "select recipient_id, deliverable_id, event_key, title, body, personal, permission_keys from workspace_private.notifications where event_type = 'deadline' order by recipient_id, event_key";
  const queue = async name => { await db.exec('savepoint q'); for (const person of people) { await be(person); await db.query(`select workspace_private.${name}()`); } const out = await rows(facts); return out; };
  const oldKeys = await queue('queue_deadline_notices_before_speed'); await db.exec('rollback to savepoint q');
  const newKeys = await queue('queue_deadline_notices');
  eq(newKeys, oldKeys, 'mismos avisos de fechas');
  eq(newKeys.length > (await (async () => { await db.exec('rollback to savepoint q'); return rows(facts); })()).length, true, 'y sí se crearon avisos nuevos');
  await queue('queue_deadline_notices'); const twice = await queue('queue_deadline_notices'); eq(twice, newKeys, 'repetirlo no duplica');
  for (const person of people) { await be(person); await same(`con fechas ${person.user_id.slice(-4)}`); }
  await db.exec('rollback');

  // Un historial largo como el más grande de producción el 25 de diciembre de 2026: 425 avisos sin leer que son 274 casos distintos.
  // La clave «caso-N» sólo separa los casos; ningún permiso se llama así.
  const busiest = (await rows('select recipient_id as user_id, count(*) as n from workspace_private.notifications group by 1 order by n desc, 1')).map(r => people.find(p => p.user_id === r.user_id)).find(Boolean);
  await db.exec('begin');
  await db.query("update workspace_private.push_subscriptions set revoked_at = now() where user_id = $1 and revoked_at is null", [busiest.user_id]);
  const grow = "insert into workspace_private.notifications (recipient_id, unit_id, project_id, area_id, deliverable_id, reference_id, support_id, delivery_id, snapshot_id, event_key, event_type, title, body, permission_keys, personal, created_at, read_at) select n.recipient_id, n.unit_id, n.project_id, n.area_id, n.deliverable_id, n.reference_id, n.support_id, n.delivery_id, n.snapshot_id, 'audit:' || gen_random_uuid(), n.event_type, n.title, n.body, n.permission_keys || ('caso-' || (row_number() over () % 274)), n.personal, n.created_at - make_interval(secs => g), n.read_at from (select * from workspace_private.notifications where recipient_id = $1 and event_type <> 'deadline' order by id limit 40) n, generate_series(1, 11) g limit 425";
  await db.query(grow, [busiest.user_id]);
  await be(busiest);
  const time = async fn => { await fn(); const start = performance.now(); for (let i = 0; i < 3; i++) await fn(); return (performance.now() - start) / 3; };
  await db.query('update workspace_private.notifications set read_at = null where recipient_id = $1', [busiest.user_id]);
  await same('todo sin leer');
  const slow = await time(before), fast = await time(after);
  eq(fast < slow, true, `con historial largo tarda menos (${slow.toFixed(1)} → ${fast.toFixed(1)} ms)`);
  await db.query("update workspace_private.notifications set read_at = now() where recipient_id = $1 and id::text > '1'", [busiest.user_id]);
  await same('casi todo leído');
  await db.exec('rollback');

  for (const name of ['notifications_before_artist', 'notifications_before_speed', 'queue_deadline_notices', 'queue_deadline_notices_before_speed'])
    eq(await one(`select has_function_privilege('authenticated', 'workspace_private.${name}()', 'execute')`), false, `${name} no se llama directo`);
  console.log(`Avisos con 425 sin leer (base local): antes ${slow.toFixed(1)} ms, ahora ${fast.toFixed(1)} ms.`);
  return checks;
}
