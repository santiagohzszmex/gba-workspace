// Grana · estudios además de GIMG. Datos sintéticos en PGlite; nunca contra producción.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyStudios(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261225172000_workspace_studios.sql', import.meta.url), 'utf8'));
}

export async function runStudiosAcceptance(db, { id, session }) {
  let checks = 0;
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };
  const admin = (sql, params) => db.exec('reset role').then(() => db.query(sql, params)).then(r => r.rows);
  const [ana, beto, caro, dani, eli, fer] = [950, 951, 952, 953, 954, 955];
  for (const n of [ana, beto, caro, dani, eli, fer]) {
    await admin('insert into auth.users (id, email) values ($1, $2)', [id(n), `estudio-${n}@example.invalid`]);
    await admin('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await admin("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, '')", [id(n), `estudio-${n}`]);
  }
  async function enter(n) {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claims', $1, false), set_config('test.uid', $2, false), set_config('test.session', $3, false)",
      [JSON.stringify({ sub: id(n), session_id: session(n), role: 'authenticated' }), id(n), session(n)]);
    await db.exec('set role authenticated');
  }
  const as = async (n, sql, params) => { await enter(n); return Object.values((await db.query(sql, params)).rows[0])[0]; };
  const rows = async (n, sql, params) => { await enter(n); return (await db.query(sql, params)).rows; };
  const create = (n, name) => as(n, 'select public.workspace_studio_create($1)', [name]);
  const context = n => as(n, 'select public.workspace_context()');
  const people = (n, unit, action, data) => as(n, 'select public.workspace_people_action($1, $2, $3)', [unit, action, data]);
  const answer = (n, unit, yes) => as(n, 'select public.workspace_studio_answer($1, $2)', [unit, yes]);
  const cmd = (n, action, data, revision = null) => as(n, 'select public.workspace_command($1, $2, $3)', [action, data, revision]);
  const access = async n => (await as(n, 'select public.gba_app_access()')).grana;
  const policy = values => admin(`update workspace_private.studio_policy set ${values}`);
  const allow = n => admin("insert into workspace_private.app_access (user_id, app) values ($1, 'grana')", [id(n)]);

  // Apagada, nadie crea estudios; encendida, sólo quien ya tiene acceso a Grana.
  await allow(ana); await allow(beto);
  eq((await context(ana)).can_create_studio, false, 'nace apagada');
  await rejects(create(ana, 'Aurora'), /Por ahora no puedes crear/);
  await policy('open = true');
  await rejects(create(caro, 'Sin acceso'), /Por ahora no puedes crear/, 'sin acceso a Grana no se crea');
  await rejects(create(ana, ' a '), /2 a 60 letras/);
  const a = (await create(ana, '  Estudio   Aurora ')).id, b = (await create(beto, 'Estudio Bruma')).id;
  const mine = await context(ana);
  eq(mine.units.map(u => [u.name, u.studio, u.owner]), [['Estudio Aurora', true, true]], 'sólo ve su estudio, con el nombre limpio');
  eq(mine.can_create_studio, false, 'uno por persona');
  await rejects(create(ana, 'Otro'), /Por ahora no puedes crear/);
  eq((await as(ana, "select public.workspace_studio_rename($1, 'Aurora')", [a])).name, 'Aurora');
  await rejects(as(beto, "select public.workspace_studio_rename($1, 'Mío')", [a]), /permiso/);
  const [gimg] = await admin("select id from public.workspace_units where slug = 'gimg'");
  await rejects(as(ana, "select public.workspace_studio_rename($1, 'Mío')", [gimg.id]), /no se puede renombrar/);

  // Crear un estudio no regala acceso para siempre.
  await admin("update workspace_private.app_access set revoked_at = now() where user_id = $1", [id(beto)]);
  eq(await access(beto), false, 'sin su acceso, tener un estudio no lo deja entrar');
  await admin("update workspace_private.app_access set revoked_at = null where user_id = $1", [id(beto)]);

  // El trabajo completo funciona en un estudio nuevo.
  // El primer día, sin ninguna producción: la app abre, se puede crear, invitar y ver quién está.
  const first = await as(ana, 'select public.workspace_permissions($1)', [a]);
  eq([first['project.create'], first['unit.members.invite'], first['unit.roles.grant'], first['unit.settings.manage']], [true, true, true, true]);
  const team = await as(ana, 'select public.workspace_members_snapshot($1, null, null, null)', [a]);
  eq([team.profiles.map(p => p.handle), team.unit.name, team.permissions['unit.members.invite']], [[`estudio-${ana}`], 'Aurora', true]);
  eq((await as(ana, 'select public.workspace_find_profile($1, $2)', [a, `estudio-${caro}`])).profile.id, id(caro));
  const project = await cmd(ana, 'project.create', { unit_id: a, title: 'SECRETO-AURORA', brief: 'SECRETO-AURORA' });
  const areas = await rows(ana, 'select id, specialty from public.workspace_areas where project_id = $1', [project.id]);
  eq(areas.length > 0, true, 'una producción nace con sus áreas');
  const area = areas.find(x => x.specialty === 'text');
  const otherProject = await cmd(beto, 'project.create', { unit_id: b, title: 'Bruma uno', brief: '' });
  eq((await rows(beto, 'select title from public.workspace_projects')).map(x => x.title), ['Bruma uno'], 'cada estudio ve sólo lo suyo');

  // Invitar pregunta primero. Nadie entra sin aceptar, por ningún camino.
  await allow(caro);
  eq(await people(ana, a, 'invite', { userId: id(caro), mode: 'team' }), { userId: id(caro), pending: true });
  eq((await context(caro)).units, [], 'invitada no es integrante');
  eq((await context(caro)).studio_invitations.map(i => [i.name, i.handle]), [['Aurora', `estudio-${ana}`]]);
  eq((await as(ana, 'select public.workspace_studio_invited($1)', [a])).map(i => i.handle), [`estudio-${caro}`]);
  await rejects(as(beto, 'select public.workspace_studio_invited($1)', [a]), /permiso/);
  await rejects(cmd(ana, 'member.save', { unit_id: a, user_id: id(dani), membership_status: 'active' }), /entra al estudio cuando acepta/, 'el comando antiguo tampoco mete a nadie');
  await rejects(answer(dani, a, true), /ya no está disponible/, 'nadie acepta una invitación que no es suya');
  await rejects(people(beto, a, 'invite', { userId: id(dani), mode: 'team' }), /permiso/);
  eq((await answer(caro, a, true)).accepted, true);
  eq((await context(caro)).units.map(u => [u.name, u.owner]), [['Aurora', false]]);
  await rejects(people(ana, a, 'invite', { userId: id(caro), mode: 'team' }), /ya es integrante/);
  await people(ana, a, 'assign', { userId: id(caro), cargoKey: 'contributor', projectId: project.id, functionKey: 'writing' });
  let task = await cmd(ana, 'task.create', { project_id: project.id, area_id: area.id, title: 'SECRETO-AURORA portada', responsible_id: id(caro) });
  task = await cmd(caro, 'task.transition', { project_id: project.id, deliverable_id: task.id, state: 'in_progress' }, task.revision);
  task = await cmd(caro, 'version.submit', { project_id: project.id, deliverable_id: task.id, content_markdown: 'SECRETO-AURORA texto', change_summary: 'Primera' }, task.revision);
  const [version] = await admin('select id from public.workspace_versions where deliverable_id = $1', [task.id]);
  eq(await as(caro, 'select count(*)::int from public.workspace_versions where deliverable_id = $1', [task.id]), 1);

  // No aceptar cierra la puerta un tiempo; cancelar la quita.
  await people(ana, a, 'invite', { userId: id(dani), mode: 'team' });
  eq((await answer(dani, a, false)).accepted, false);
  await rejects(people(ana, a, 'invite', { userId: id(dani), mode: 'team' }), /no puedes volver a invitar/);
  await people(ana, a, 'invite', { userId: id(eli), mode: 'team' });
  await as(ana, 'select public.workspace_studio_cancel_invite($1, $2)', [a, id(eli)]);
  await rejects(answer(eli, a, true), /ya no está disponible/);

  // El equipo entra a Grana sólo si se decide así, y con un tope de integrantes.
  await people(ana, a, 'invite', { userId: id(eli), mode: 'team' });
  eq(await access(eli), false, 'apagado: la invitación no salta la lista de espera');
  await policy('team_enters = true');
  eq([await access(eli), await access(fer)], [true, false], 'encendido: entra la invitada y nadie más');
  await admin("update workspace_private.app_access set revoked_at = now() where user_id = $1", [id(ana)]);
  eq(await access(eli), false, 'si quien dirige pierde el acceso, su equipo no entra por él');
  await admin("update workspace_private.app_access set revoked_at = null where user_id = $1", [id(ana)]);
  await policy('members_max = 3');
  await rejects(people(ana, a, 'invite', { userId: id(fer), mode: 'team' }), /máximo de integrantes/, 'cuentan las invitaciones sin responder');
  await policy('members_max = 15');
  await answer(eli, a, true);

  // Aislamiento: la Dirección de otro estudio prueba cada función de la app con los identificadores de Aurora.
  const [reference] = await admin("insert into workspace_private.edition_references (project_id, area_id, kind, title, content_markdown, created_by) values ($1, null, 'concept', 'SECRETO-AURORA guía', 'SECRETO-AURORA', $2) returning id", [project.id, id(ana)]);
  const functions = await admin(`select p.oid::regprocedure::text as signature, p.proname as name, p.pronargs as total, p.proargnames[1:p.pronargs] as names, p.provolatile as kind, array(select format_type(t, null) from unnest(p.proargtypes::oid[]) t) as types
    from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'workspace\\_%' and p.prokind = 'f' and has_function_privilege('authenticated', p.oid, 'execute') order by 1`);
  const ids = { p_unit: a, p_unit_id: a, p_project: project.id, p_project_id: project.id, p_area: area.id, p_area_id: area.id, p_deliverable: task.id, p_deliverable_id: task.id, p_version_id: version.id, p_reference_id: reference.id, p_user_id: id(caro) };
  const payload = { unit_id: a, project_id: project.id, area_id: area.id, deliverable_id: task.id, version_id: version.id, id: task.id, user_id: id(caro), userId: id(caro), title: 'Intruso', body: 'Intruso', reason: 'Prueba de intruso registrada', state: 'review' };
  const photo = async () => JSON.stringify(await admin(`select (select jsonb_agg(to_jsonb(x) order by x.id) from public.workspace_projects x where unit_id = $1) p, (select jsonb_agg(to_jsonb(x) order by x.id) from public.workspace_deliverables x where unit_id = $1) d,
    (select jsonb_agg(to_jsonb(x) order by x.user_id) from public.workspace_unit_memberships x where unit_id = $1) m, (select jsonb_agg(to_jsonb(x) order by x.id) from public.workspace_access_grants x where unit_id = $1) g,
    (select count(*) from public.workspace_versions v join public.workspace_deliverables d on d.id = v.deliverable_id where d.unit_id = $1) v, (select count(*) from public.workspace_comments c join public.workspace_deliverables d on d.id = c.deliverable_id where d.unit_id = $1) c,
    (select count(*) from public.workspace_audit where unit_id = $1) a, (select count(*) from workspace_private.studio_invitations where unit_id = $1) i, (select name from public.workspace_units where id = $1) n`, [a]));
  const before = await photo();
  // Lo que delataría una fuga: la marca, los nombres de su gente, un permiso concedido o cualquier identificador suyo que el intruso no haya escrito.
  const secrets = ['SECRETO-AURORA', ...[ana, caro, eli].map(n => `estudio-${n}`), ...(await admin(`select id::text from public.workspace_projects where unit_id = $1 union select id::text from public.workspace_areas where unit_id = $1
    union select id::text from public.workspace_deliverables where unit_id = $1 union select v.id::text from public.workspace_versions v join public.workspace_deliverables d on d.id = v.deliverable_id where d.unit_id = $1
    union select user_id::text from public.workspace_unit_memberships where unit_id = $1 union select id::text from public.workspace_access_grants where unit_id = $1 union select id::text from public.workspace_assignments where unit_id = $1`, [a])).map(r => r.id)];
  const leaks = (result, params, name = '') => { const out = JSON.stringify(result), written = JSON.stringify(params); return secrets.find(s => out.includes(s) && !written.includes(s)) || (/_permissions$/.test(name) && /:true/.test(out) ? 'permiso' : ''); };
  let probed = 0;
  const why = {}, visible = new Set(); // Control: con las mismas consultas, la dueña sí ve lo suyo.
  async function probe(sql, params, label, written = params) {
    probed++;
    let result = null;
    try { result = await rows(beto, sql, params); } catch { return; }
    assert.ok(!leaks(result, written, label), `${label} deja ver otro estudio (${leaks(result, written, label)}): ${JSON.stringify(result).slice(0, 200)}`);
  }
  for (const f of functions) {
    if (!f.types.some(t => /uuid|json/.test(t)) || f.name === 'workspace_command') continue;
    for (const target of [task.id, project.id, version.id, reference.id]) {
      const params = f.names.map((name, i) => /\[\]/.test(f.types[i]) ? [] : f.types[i] === 'uuid' ? ids[name] || target : /json/.test(f.types[i]) ? payload : f.types[i] === 'integer' ? 1 : f.types[i] === 'boolean' ? false : /timestamp/.test(f.types[i]) ? null : name === 'p_confirmation' ? 'SECRETO' : 'x');
      const sql = `select public.${f.name}(${params.map((_, i) => `$${i + 1}::${f.types[i]}`).join(', ')}) as r`;
      await probe(sql, params, f.name);
await enter(ana); await db.exec('begin');
      try { if (leaks((await db.query(sql, params)).rows, params, f.name)) visible.add(f.name); else (why[f.name] ||= new Set()).add('sin marca'); } catch (error) { (why[f.name] ||= new Set()).add(error.message.slice(0, 70)); }
      await db.exec('rollback');
    }
  }
  const actions = ['project.create', 'project.save', 'project.archive', 'area.save', 'member.save', 'grant.save', 'assignment.save', 'delegation.save', 'grant.revoke', 'delegation.revoke', 'task.create', 'task.save', 'task.schedule', 'task.transition', 'version.submit',
    'review.changes', 'review.reopen', 'comment.add', 'qa.issue', 'qa.block', 'qa.release', 'event.save', 'publication.approve', 'dependency.save'];
  for (const action of actions) for (const revision of [null, 1, task.revision]) await probe('select public.workspace_command($1, $2, $3) as r', [action, payload, revision], action);
  for (const action of ['invite', 'assign', 'expiry', 'remove', 'membership', 'delegate', 'revoke']) await probe('select public.workspace_people_action($1, $2, $3) as r', [a, action, { ...payload, mode: 'team', cargoKey: 'direction', status: 'suspended' }], action);
  // Mezclar: su propio estudio con piezas del otro.
  for (const action of actions) await probe('select public.workspace_command($1, $2, $3) as r', [action, { ...payload, unit_id: b, project_id: otherProject.id }, 1], `mezcla ${action}`);
  const tables = (await admin("select table_name as t from information_schema.tables where table_schema = 'public' and table_name like 'workspace\\_%' and has_table_privilege('authenticated', format('public.%I', table_name), 'select')")).map(x => x.t);
  const open = [];
  for (const t of tables) if (leaks(await rows(ana, `select * from public.${t}`), [])) open.push(t);
  assert.ok(open.length >= 7, `el control de tablas sólo vio ${open}`); checks++;
  for (const t of tables) await probe(`select * from public.${t}`, [], t, payload); // Su propio registro repite lo que él mismo escribió.
  eq(await photo(), before, 'nada del otro estudio cambió');
  if (process.env.VER) for (const [name, set] of Object.entries(why)) if (!visible.has(name)) console.log(name, [...set].join(' | '));
  if (process.env.VER) console.log('VE', [...visible].join(' '));
  assert.ok(visible.size >= 10, `el control sólo vio ${[...visible]}`); checks++;
  assert.ok(functions.length > 60 && tables.length > 10 && probed > 250, `${functions.length} ${tables.length} ${probed}`); checks += probed;

  // GIMG y un estudio tampoco se ven entre sí, en ninguna dirección.
  const seen = JSON.stringify(await Promise.resolve(rows(2, 'select title from public.workspace_projects')));
  eq(seen.includes('SECRETO-AURORA'), false, 'la Dirección de GIMG no ve el estudio');
  eq((await rows(ana, 'select unit_id from public.workspace_projects')).every(x => x.unit_id === a), true);
  eq((await context(1)).units.some(u => u.studio), false, 'el dueño de la plataforma tampoco entra a un estudio ajeno');
  eq((await rows(1, 'select id from public.workspace_projects where unit_id = $1', [a])), []);

  // Ser colaborador en otro equipo no recorta la actividad que ves en tu estudio.
  const audits = await as(ana, 'select count(*)::int from public.workspace_audit where unit_id = $1', [a]);
  await admin("insert into public.workspace_unit_memberships (unit_id, user_id, membership_status) values ($1, $2, 'active')", [gimg.id, id(ana)]).catch(() => admin('insert into workspace_private.id_secrets (user_id, pin_hash) values ($1, $2)', [id(ana), 'x']).then(() => admin("insert into public.workspace_unit_memberships (unit_id, user_id, membership_status) values ($1, $2, 'active')", [gimg.id, id(ana)])));
  await admin("insert into public.workspace_access_grants (user_id, access_role, unit_id, scope_type, scope_id, granted_by, reason) values ($1, 'gimg_contributor', $2, 'unit', $2, $1, 'Prueba')", [id(ana), gimg.id]);
  eq(await as(ana, 'select count(*)::int from public.workspace_audit where unit_id = $1', [a]), audits);
  eq((await context(ana)).units.map(u => Boolean(u.studio)).sort(), [false, true], 'una persona puede estar en GIMG y en su estudio');

  // Lo publicado en un estudio no aparece en la lista pública.
  await admin("insert into public.workspace_publications (deliverable_id, version_id, title, content_markdown, credits) values ($1, $2, 'SECRETO-AURORA', 'SECRETO-AURORA', '')", [task.id, version.id]);
  await db.exec('reset role; set role anon');
  eq((await db.query("select title from public.workspace_publications where title like 'SECRETO%'")).rows, []);

  // Archivos: permitidos, con límite propio y con tope entre todos los estudios.
  eq((await as(ana, 'select public.workspace_upload_policy()')).images_enabled !== undefined, true);
  await rejects(as(dani, 'select public.workspace_upload_policy()'), /Membresía/);
  eq((await as(ana, 'select public.workspace_reference_bundle($1)', [project.id])).storage.capacity_bytes, 1000000000, 've su espacio, no el de todos');
  const upload = (size, key) => admin(`insert into workspace_private.reference_originals (reference_id, file_name, mime_type, size_bytes, sha256, object_key, uploaded_by) values ($1, 'a.png', 'image/png', $2, repeat('a', 64), $3, $4)`, [reference.id, size, key, id(ana)]);
  await admin('update workspace_private.studios set storage_bytes = 1000 where unit_id = $1', [a]);
  await upload(600, 'uno');
  await rejects(upload(600, 'dos'), /ya no tiene espacio/);
  eq((await as(ana, 'select public.workspace_reference_bundle($1)', [project.id])).storage.used_bytes, 600);
  await policy('storage_total = 700');
  await rejects(upload(300, 'tres'), /no podemos guardar más/, 'entre todos los estudios también hay un tope');
  await policy('storage_total = 4000000000');

  // Salirse y no volver sin aceptar otra vez.
  await rejects(as(ana, 'select public.workspace_studio_leave($1)', [a]), /es tuyo/);
  await as(caro, 'select public.workspace_studio_leave($1)', [a]);
  eq([(await context(caro)).units, await rows(caro, 'select id from public.workspace_versions')], [[], []], 'al salirse deja de ver todo');
  await rejects(people(ana, a, 'membership', { userId: id(caro), status: 'active' }), /cuando acepta/, 'no la pueden regresar sin su permiso');

  // Borrar la cuenta: el estudio pasa a otra persona de Dirección o, si no queda nadie, se cierra.
  await people(ana, a, 'assign', { userId: id(eli), cargoKey: 'direction' });
  const erase = n => admin("insert into workspace_private.accounts (user_id, suspended_at, reason) values ($1, now(), 'deleted') on conflict (user_id) do update set reason = 'deleted'", [id(n)]);
  await erase(ana);
  eq((await context(eli)).units.map(u => [u.name, u.owner]), [['Aurora', true]]);
  await people(beto, b, 'invite', { userId: id(fer), mode: 'team' });
  await erase(beto);
  eq((await admin('select u.name, s.closed_at is not null as closed, s.owner_id from workspace_private.studios s join public.workspace_units u on u.id = s.unit_id where s.unit_id = $1', [b])), [{ name: 'Estudio cerrado', closed: true, owner_id: null }]);
  await rejects(answer(fer, b, true), /ya no está disponible/);

  // Todo pasa por las funciones.
  for (const t of ['studios', 'studio_policy', 'studio_invitations']) await rejects(rows(eli, `select * from workspace_private.${t}`), /permission denied/);
  await admin('select 1');
  await policy('open = false, team_enters = false');
  console.log(`PASS: ${checks} comprobaciones de estudios (${probed} intentos de asomarse a otro estudio; control: la dueña sí ve lo suyo en ${visible.size} funciones y ${open.length} tablas).`);
  return checks;
}
