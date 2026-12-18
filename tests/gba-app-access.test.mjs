// Grana y Ultramar · acceso por invitación: sólo el equipo con cargo vigente y las cuentas invitadas a mano.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyAppAccess(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261215190000_gba_app_access.sql', import.meta.url), 'utf8'));
  await db.exec(await readFile(new URL('../supabase/migrations/20261216120000_gba_app_access_suggest.sql', import.meta.url), 'utf8'));
}

export async function runAppAccessAcceptance(db, { id, session }) {
  let checks = 0;
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };
  // Cuentas nuevas, sin cargo en ninguna unidad (las de las pruebas anteriores ya tienen cargos).
  const [owner, ana, leo] = [id(1), id(40), id(41)];
  await db.exec('reset role');
  for (const [n, name] of [[40, 'beta-ana'], [41, 'beta-leo']]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${name}@example.invalid`]);
    await db.query('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await db.query("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, $2)", [id(n), name]);
  }
  // Ana ya tenía algo en Mi espacio (se escribió antes de cerrar la beta).
  await db.query("select set_config('test.uid', $1, false), set_config('request.jwt.claims', $2, false)", [ana, JSON.stringify({ sub: ana, role: 'authenticated' })]);
  await db.query("insert into public.workspace_personal_documents (owner_id, title) values ($1, 'Apuntes previos')", [ana]);
  async function actor(userId) {
    await db.exec('reset role');
    const n = Number(userId.slice(-12));
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: userId, session_id: session(n), role: 'authenticated' })]);
    await db.query("select set_config('test.uid', $1, false), set_config('test.session', $2, false)", [userId, session(n)]);
    await db.exec('set role authenticated');
  }
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  const access = async () => (await rows('select public.gba_app_access() as access'))[0].access;
  const handle = async userId => { await db.exec('reset role'); return (await rows('select nombre from public.usuarios where id = $1', [userId]))[0].nombre; };
  const [anaHandle, leoHandle] = [await handle(ana), await handle(leo)];

  await actor(ana);
  eq(await access(), { grana: false, ultramar: false }, 'sin cargo ni invitación no entra');
  eq(await rows('select id from public.workspace_personal_documents'), [], 'sin acceso, Mi espacio no muestra nada (los datos siguen ahí)');
  await rejects(db.query("insert into public.workspace_personal_tasks (title) values ('Probar')"), /row-level security/i, 'sin acceso no puede escribir');
  await rejects(db.query('select public.gba_app_access_grant($1, $2)', [anaHandle, 'grana']), /permission|permiso|autoriz|denied|acceso/i, 'una cuenta común no puede darse acceso');
  await rejects(db.query('select * from workspace_private.app_access'), /permission denied/i, 'la lista es privada');

  await actor(owner);
  eq((await access()).grana, true, 'el dueño de la plataforma tiene cargo vigente');
  eq(await rows('select public.gba_app_access_list() as list'), [{ list: [] }], 'nadie invitado todavía');
  const granted = (await rows('select public.gba_app_access_grant($1, $2, $3) as out', [`@${anaHandle}`, 'grana', 'Beta con Julio']))[0].out;
  eq(granted, { user_id: ana, app: 'grana' }, 'se invita por GBA ID');
  await rejects(db.query('select public.gba_app_access_grant($1, $2)', [anaHandle, 'otra']), /Grana o Ultramar/, 'sólo Grana o Ultramar');
  await rejects(db.query('select public.gba_app_access_grant($1, $2)', ['nadie-con-ese-nombre', 'grana']), /GBA ID/, 'GBA ID inexistente');

  await actor(ana);
  eq(await access(), { grana: true, ultramar: false }, 'invitada a Grana, no a Ultramar');
  eq((await rows('select count(*)::int as n from public.workspace_personal_documents'))[0].n > 0, true, 'con acceso vuelve a ver sus documentos');
  eq((await rows("insert into public.workspace_personal_tasks (title) values ('Probar la beta') returning title"))[0].title, 'Probar la beta', 'con acceso escribe');

  await actor(leo);
  eq(await rows("select id from public.workspace_personal_tasks where title = 'Probar la beta'"), [], 'la regla de dueño sigue: Leo no ve lo de Ana');
  eq((await access()).grana, false, 'Leo sigue sin acceso');

  await actor(owner);
  const list = (await rows('select public.gba_app_access_list() as list'))[0].list;
  eq(list.map(item => [item.handle, item.app, item.reason]), [[anaHandle, 'grana', 'Beta con Julio']], 'lista de invitados');
  await db.query('select public.gba_app_access_grant($1, $2)', [leoHandle, 'ultramar']);
  await db.query('select public.gba_app_access_revoke($1, $2)', [ana, 'grana']);
  await rejects(db.query('select public.gba_app_access_revoke($1, $2)', [ana, 'grana']), /no tenía acceso/, 'no se quita dos veces');
  await db.exec('reset role');
  eq((await rows("select count(*)::int as n from public.workspace_audit where action in ('app_access.granted', 'app_access.revoked')"))[0].n, 3, 'cada cambio queda en la auditoría');

  await actor(ana);
  eq((await access()).grana, false, 'al quitar el acceso deja de entrar');
  await actor(leo);
  eq(await access(), { grana: false, ultramar: true }, 'Ultramar va aparte de Grana');

  // Sugerencias al escribir: no hace falta saberse el GBA ID exacto.
  await db.exec('reset role');
  await db.query("insert into auth.users (id, email) values ($1, 'brayan@example.invalid')", [id(42)]);
  await db.query("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', 'BRAYAN_mx', 'Brayan Ruiz')", [id(42)]);
  const suggest = async text => (await rows('select public.gba_app_access_suggest($1) as out', [text]))[0].out;
  await actor(ana);
  await rejects(db.query('select public.gba_app_access_suggest($1)', ['bra']), /permission|permiso|autoriz|denied|acceso/i, 'una cuenta común no puede buscar GBA ID');
  await actor(owner);
  eq((await suggest('brayan')).map(item => [item.handle, item.name, item.grana]), [['BRAYAN_mx', 'Brayan Ruiz', false]], 'escribir «brayan» encuentra BRAYAN_mx');
  eq((await suggest('@ruiz'))[0]?.handle, 'BRAYAN_mx', 'también por nombre público, y sin importar la @');
  eq(await suggest('b'), [], 'con una sola letra no sugiere nada');
  eq(await suggest('%%'), [], 'los comodines se buscan como texto, no listan a todos');
  eq((await suggest('beta-'))[0]?.handle, anaHandle, 'lo que empieza igual va primero');
  eq((await suggest(leoHandle))[0], { handle: leoHandle, name: leoHandle, grana: false, ultramar: true }, 'dice si ya tiene acceso a cada app');
  eq((await suggest('a')).length <= 8 && (await suggest('ex')).length <= 8, true, 'máximo 8 sugerencias');

  await db.exec('reset role');
  await db.query("update workspace_private.app_access_policy set open = true where app = 'grana'");
  await actor(leo);
  eq((await access()).grana, true, 'el interruptor abre Grana a todos sin cambiar código');
  await db.exec('reset role');
  await db.query("update workspace_private.app_access_policy set open = false where app = 'grana'");
  return checks;
}
