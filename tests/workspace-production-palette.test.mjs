// Grana · Estudios: los colores de cada producción. Datos sintéticos en PGlite; nunca contra producción.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyProductionPalette(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261223210000_workspace_production_palette.sql', import.meta.url), 'utf8'));
}

export async function runProductionPaletteAcceptance(db) {
  let checks = 0;
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };
  const uid = n => `c1000000-0000-4000-8000-${String(n).padStart(12, '0')}`, sid = n => `c2000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  const rows = async (sql, params = []) => (await db.query(sql, params)).rows;
  const admin = async (sql, params) => { await db.exec('reset role'); return rows(sql, params); };
  const actor = async n => {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: uid(n), session_id: sid(n), role: 'authenticated' })]);
    await db.exec('set role authenticated');
  };
  const command = async (action, data, revision = null) => (await rows('select public.workspace_command($1, $2, $3) as r', [action, data, revision]))[0].r;
  const paint = async (project, palette) => (await rows('select public.workspace_production_palette($1, $2) as r', [project, palette]))[0].r;
  const seen = async project => (await rows('select palette, revision from public.workspace_projects where id = $1', [project]))[0];

  const unit = (await admin("select id from public.workspace_units where slug = 'gimg'"))[0].id;
  // 1 Dirección · 2 colabora en un área (ve, no edita) · 3 integrante sin acceso a la producción.
  for (const n of [1, 2, 3]) {
    await admin('insert into auth.users(id, email) values ($1, $2)', [uid(n), `color-${n}@example.invalid`]);
    await admin('insert into auth.sessions(id, user_id) values ($1, $2)', [sid(n), uid(n)]);
    await admin("insert into public.usuarios(id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, $2)", [uid(n), `color-${n}`]);
    await admin("insert into public.workspace_unit_memberships(unit_id, user_id, membership_status) values ($1, $2, 'active')", [unit, uid(n)]);
  }
  await admin("insert into public.workspace_access_grants(user_id, access_role, unit_id, scope_type, scope_id, reason) values ($1, 'gimg_direction', $2, 'unit', $2, 'Prueba de colores')", [uid(1), unit]);
  await actor(1);
  const one = await command('project.create', { unit_id: unit, title: 'Producción azul' }), two = await command('project.create', { unit_id: unit, title: 'Producción sin colores' });
  const area = (await admin('select id from public.workspace_areas where project_id = $1 order by name limit 1', [one.id]))[0].id;
  await admin("insert into public.workspace_assignments(user_id, assignment_role, unit_id, project_id, area_id, assigned_by) values ($1, 'contributor', $2, $3, $4, $5)", [uid(2), unit, one.id, area, uid(1)]);
  await admin("insert into public.workspace_access_grants(user_id, access_role, unit_id, scope_type, scope_id, reason) values ($1, 'gimg_contributor', $2, 'area', $3, 'Prueba de colores')", [uid(2), unit, area]);

  const sea = ['#0b2239', '#1f7a8c', '#4fb3bf', '#e8a33d', '#e4572e'];
  await actor(1);
  const before = await seen(one.id);
  eq(before.palette, [], 'una producción empieza con los colores originales');
  eq(await paint(one.id, sea), sea);
  eq(await seen(one.id), { palette: sea, revision: before.revision }, 'cambiar de color no choca con quien edita el nombre o las fechas');
  eq((await seen(two.id)).palette, [], 'cada producción lleva los suyos');
  await paint(one.id, sea);
  eq((await admin("select context from public.workspace_audit where action = 'project.palette' and entity_id = $1", [one.id])).map(row => row.context), [{ palette: sea }], 'queda registrado una vez');
  await actor(1);
  const renamed = await command('project.save', { project_id: one.id, title: 'Producción azul mar', status: 'active' }, before.revision);
  eq([renamed.title, renamed.palette], ['Producción azul mar', sea], 'editar la producción conserva los colores');
  for (const bad of [['rojo'], ['#0B2239'], ['#0b2239', null], ['#0b2239,#1f7a8c'], [''], Array(7).fill('#0b2239'), null]) await rejects(paint(one.id, bad), /palette|null value/i, `colores inválidos ${JSON.stringify(bad)}`);
  await rejects(paint(uid(9), sea), /no encontrada/, 'producción que no existe');

  await actor(2);
  eq((await seen(one.id)).palette, sea, 'todo el equipo de la producción los ve');
  await rejects(paint(one.id, []), /permiso|autoriz|función|acceso|denied/i, 'quien sólo colabora no los cambia');
  await rejects(rows("update public.workspace_projects set palette = '{}' where id = $1", [one.id]), /permission denied/, 'ni escribiendo directo en la tabla');
  await actor(3);
  eq(await seen(one.id), undefined, 'quien no está en la producción no la ve');
  await rejects(paint(one.id, []), /permiso|autoriz|función|acceso|denied/i, 'ni la cambia');
  await db.exec('reset role'); await db.exec('set role anon');
  await rejects(paint(one.id, []), /permission denied/, 'sin sesión no hay forma de cambiarla');

  await actor(1);
  await command('project.save', { project_id: one.id, title: 'Producción azul mar', status: 'closed' }, renamed.revision);
  await rejects(paint(one.id, []), /cerrada/, 'cerrada, se queda como está');
  eq((await seen(one.id)).palette, sea);
  eq(await paint(two.id, ['#fdeef4']), ['#fdeef4']);
  eq(await paint(two.id, []), [], 'vacío vuelve a los originales');
  await db.exec('reset role');
  console.log(`PASS: ${checks} comprobaciones de los colores de cada producción: quién los cambia, quién los ve, límites, registro y producciones cerradas.`);
  return checks;
}
