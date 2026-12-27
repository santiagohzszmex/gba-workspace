// Grana y Ultramar · lista de espera. Datos sintéticos en PGlite; nunca contra producción.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyAppWaitlist(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261225170000_gba_app_waitlist.sql', import.meta.url), 'utf8'));
}

export async function runAppWaitlistAcceptance(db, { id, session }) {
  let checks = 0;
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };
  const admin = (sql, params) => db.exec('reset role').then(() => db.query(sql, params)).then(r => r.rows);
  const owner = 1, people = [900, 901, 902, 903, 904];
  const [ana, beto, caro, dani, eli] = people;
  for (const n of people) {
    await admin('insert into auth.users (id, email) values ($1, $2)', [id(n), `espera-${n}@example.invalid`]);
    await admin('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await admin("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, '')", [id(n), `espera-${n}`]);
  }
  async function as(n, sql, params) {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claims', $1, false), set_config('test.uid', $2, false), set_config('test.session', $3, false)",
      [JSON.stringify({ sub: id(n), session_id: session(n), role: 'authenticated' }), id(n), session(n)]);
    await db.exec('set role authenticated');
    return Object.values((await db.query(sql, params)).rows[0])[0];
  }
  const mine = n => as(n, 'select public.gba_app_waitlist()');
  const join = (n, app = 'grana') => as(n, 'select public.gba_app_waitlist_join($1)', [app]);
  const leave = (n, app = 'grana') => as(n, 'select public.gba_app_waitlist_leave($1)', [app]);
  const list = (app = 'grana', limit = 200, n = owner) => as(n, 'select public.gba_app_waitlist_list($1, $2)', [app, limit]);
  const grant = (users, app = 'grana', n = owner) => as(n, 'select public.gba_app_waitlist_grant($1, $2)', [app, users.map(id)]);
  const access = n => as(n, 'select public.gba_app_access()');
  const handles = result => result.people.map(p => p.handle);

  // Apuntarse, recordarlo y salirse.
  eq(await mine(ana), { grana: null, ultramar: null }, 'nadie empieza apuntado');
  const first = await join(ana);
  eq([first.access, Boolean(first.joined_at)], [false, true]);
  eq((await mine(ana)).grana, first.joined_at, 'al volver a entrar la app sabe que ya está en la lista');
  await admin("update workspace_private.app_waitlist set joined_at = now() - interval '3 days' where user_id = $1", [id(ana)]);
  const place = (await mine(ana)).grana;
  eq((await join(ana)).joined_at, place, 'apuntarse otra vez no cambia su lugar');
  await join(beto); await join(caro); await join(dani); await join(eli, 'ultramar');
  for (const [n, hours] of [[beto, 20], [caro, 10], [dani, 5]]) await admin('update workspace_private.app_waitlist set joined_at = now() - make_interval(hours => $2) where user_id = $1', [id(n), hours]);
  await leave(caro);
  eq((await mine(caro)).grana, null, 'salirse borra su fila');
  eq(await admin('select * from workspace_private.app_waitlist where user_id = $1', [id(caro)]), []);
  eq(await mine(eli), { grana: null, ultramar: (await mine(eli)).ultramar }, 'cada app lleva su propia lista');
  await rejects(join(ana, 'mentis'), /Grana o Ultramar/); await rejects(join(ana, null), /Grana o Ultramar/);

  // Sólo el dueño de la plataforma ve la lista y da acceso.
  await rejects(list('grana', 200, ana), /permiso/); await rejects(grant([ana], 'grana', ana), /permiso/, 'nadie se da acceso solo');
  await as(ana, 'select 1'); await rejects(db.query('select * from workspace_private.app_waitlist'), /permission denied/);
  await rejects(db.query("select * from workspace_private.app_waitlist_people('grana')"), /permission denied/);
  await rejects(db.query("insert into workspace_private.app_waitlist (user_id, app) values ($1, 'grana')", [id(caro)]), /permission denied/);
  await db.exec('reset role; set role anon');
  for (const fn of ['gba_app_waitlist()', "gba_app_waitlist_join('grana')", "gba_app_waitlist_leave('grana')", "gba_app_waitlist_list('grana')", "gba_app_waitlist_grant('grana', '{}')"])
    await rejects(db.query(`select public.${fn}`), /permission denied/, `sin sesión no hay ${fn}`);

  let waiting = await list();
  eq([waiting.total, handles(waiting)], [3, ['espera-900', 'espera-901', 'espera-903']], 'en orden de llegada');
  eq(waiting.people[0], { user_id: id(ana), handle: 'espera-900', name: null, joined_at: place, removed: false }, 'sólo GBA ID, nombre público y fecha');
  eq([(await list('grana', 1)).total, handles(await list('grana', 1))], [3, ['espera-900']], 'el total no depende de cuántos se muestran');
  eq(handles(await list('ultramar')), ['espera-904']);

  // Dar acceso a varios: justo a quienes se confirmaron y siguen en la lista.
  await leave(beto);
  eq(await grant([ana, beto]), { granted: 1, skipped: 1 }, 'quien se salió mientras tanto no entra');
  eq([(await access(ana)).grana, (await access(beto)).grana, (await access(dani)).grana], [true, false, false]);
  eq((await mine(ana)).grana, null, 'con acceso deja de esperar');
  eq(await join(ana), { access: true, joined_at: null }, 'quien ya entra no se apunta');
  eq((await admin("select a.reason, (select count(*)::int from public.workspace_audit x where x.entity_id = a.user_id and x.action = 'app_access.granted') as audit from workspace_private.app_access a where a.user_id = $1", [id(ana)]))[0], { reason: 'Lista de espera', audit: 1 }, 'queda en la auditoría');
  eq(await grant([ana]), { granted: 0, skipped: 1 }, 'repetirlo no hace nada');
  await rejects(grant([]), /entre 1 y 200/); await rejects(grant(Array.from({ length: 201 }, (_, n) => n)), /entre 1 y 200/);
  eq(await grant([dani], 'ultramar'), { granted: 0, skipped: 1 }, 'esperar Grana no da acceso a Ultramar');

  // A mano también saca de la lista; a quien se le quitó el acceso se le distingue si vuelve.
  await as(owner, "select public.gba_app_access_grant('espera-903', 'grana')");
  eq((await mine(dani)).grana, null, 'dar acceso a mano lo saca de la lista');
  await as(owner, 'select public.gba_app_access_revoke($1, $2)', [id(dani), 'grana']);
  eq((await list()).total, 0, 'quitar el acceso no lo vuelve a apuntar');
  await join(dani);
  eq((await list()).people.map(p => [p.handle, p.removed]), [['espera-903', true]], 'el dueño ve que ya se le había quitado');

  // Cuentas suspendidas, sesiones cerradas, apertura general y cuentas borradas.
  await admin('insert into workspace_private.accounts (user_id, suspended_at) values ($1, now())', [id(dani)]);
  eq((await list()).total, 0, 'una cuenta suspendida no cuenta');
  eq(await grant([dani]), { granted: 0, skipped: 1 }); await rejects(join(dani), /iniciar sesión/);
  await admin('delete from workspace_private.accounts where user_id = $1', [id(dani)]);
  await admin('delete from auth.sessions where user_id = $1', [id(beto)]); await rejects(join(beto), /iniciar sesión/);
  await admin("update workspace_private.app_access_policy set open = true where app = 'grana'");
  eq([(await list()).total, (await join(dani)).access], [0, true], 'al abrir la app a todos ya nadie espera');
  await admin("update workspace_private.app_access_policy set open = false where app = 'grana'");
  // Borrar la cuenta en producción es suave: auth.users se queda y sólo llega la señal en `accounts`.
  await join(eli); const rowsOf = n => admin('select app from workspace_private.app_waitlist where user_id = $1 order by app', [id(n)]);
  eq((await rowsOf(eli)).length, 2);
  await admin("insert into workspace_private.accounts (user_id, suspended_at, reason) values ($1, now(), 'deleted') on conflict (user_id) do update set suspended_at = now(), reason = 'deleted'", [id(eli)]);
  eq([await rowsOf(eli), (await admin('select 1 as sigue from auth.users where id = $1', [id(eli)])).length], [[], 1], 'se borra con la cuenta aunque auth.users se quede');
  await rejects(join(eli), /iniciar sesión/, 'y una sesión abierta ya no la vuelve a apuntar');
  await join(caro); await admin("insert into workspace_private.accounts (user_id, suspended_at, reason) values ($1, now(), 'revisión')", [id(caro)]);
  eq((await rowsOf(caro)).length, 1, 'suspender no es borrar: conserva su lugar');
  await admin("update workspace_private.accounts set reason = 'deleted' where user_id = $1", [id(caro)]); eq(await rowsOf(caro), [], 'también si ya estaba suspendida');
  eq((await admin("select has_function_privilege('authenticated', 'workspace_private.app_waitlist_erase_account()', 'execute') as x"))[0].x, false);
  await admin('delete from workspace_private.app_waitlist');
  return checks;
}
