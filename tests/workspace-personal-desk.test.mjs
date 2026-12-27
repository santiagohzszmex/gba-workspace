// Grana · Mi espacio: el inicio como escritorio se guarda en la cuenta. Datos sintéticos en PGlite; nunca contra producción.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createServer } from 'vite';

export async function applyPersonalDesk(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261222180000_workspace_personal_desk.sql', import.meta.url), 'utf8'));
}

export async function runPersonalDeskAcceptance(db, { id, session }) {
  let checks = 0;
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  const [eva, ivo] = [id(60), id(61)];
  await db.exec('reset role');
  for (const [n, name] of [[60, 'escritorio-eva'], [61, 'escritorio-ivo']]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `${name}@example.invalid`]);
    await db.query('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await db.query("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, $2)", [id(n), name]);
  }
  await db.query("insert into workspace_private.app_access (user_id, app, reason) values ($1, 'grana', 'Prueba'), ($2, 'grana', 'Prueba')", [eva, ivo]);
  async function actor(userId) {
    await db.exec('reset role');
    const n = Number(userId.slice(-12));
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: userId, session_id: session(n), role: 'authenticated' })]);
    await db.query("select set_config('test.uid', $1, false), set_config('test.session', $2, false)", [userId, session(n)]);
    await db.exec('set role authenticated');
  }
  const save = async (home, space = 'personal') => (await rows("insert into public.workspace_personal_preferences (home, space_kind) values ($1, $2) on conflict (owner_id, space_kind) do update set home = excluded.home returning owner_id, home, revision", [home == null ? null : JSON.stringify(home), space]))[0];

  // Lo que ya guardan la web y el escritorio publicados sigue funcionando.
  await actor(eva);
  const list = [{ id: 'focus', size: 'medium' }, { id: 'counts', size: 'small' }];
  let saved = await save(list);
  eq([saved.owner_id, saved.home, saved.revision], [eva, list, 1], 'una lista sin lugares, como hasta hoy');
  eq((await save(null)).home, null, 'null vuelve al inicio original');

  // Con lugar y tamaño libres, y mezclado con widgets que aún no tienen lugar.
  const desk = [{ id: 'focus', size: 'medium', x: 0, y: 0, w: 14, h: 10 }, { id: 'counts', size: 'small', x: 18, y: 30, w: 6, h: 4 }, { id: 'grades', size: 'medium' }];
  saved = await save(desk);
  eq([saved.home, saved.revision], [desk, 3], 'guarda huecos y lugares, y sube la revisión');

  // Lo que manda la app de verdad: acomodo inicial, mover, estirar y dejar en el tamaño mínimo.
  const vite = await createServer({ configFile: false, logLevel: 'silent', server: { middlewareMode: true }, appType: 'custom' });
  try {
    const m = await vite.ssrLoadModule('/src/workspace/personalModel.mjs');
    const { placeWidget } = await vite.ssrLoadModule('/src/workspace/deskLayout.mjs');
    const all = Object.keys(m.HOME_WIDGETS), home = m.normalizeHome(null);
    const send = async layout => { const next = m.deskToHome(layout, home, all); eq((await save(next)).home, next, 'la base acepta lo que manda la app'); return m.homeToDesk(next, all); };
    let layout = await send(m.homeToDesk(home, all));
    for (const widget of all) {
      layout = await send(placeWidget(layout, widget, { x: 99, y: 7 }, m.DESK_RULES));
      layout = await send(placeWidget(layout, widget, { w: 1, h: 1 }, m.DESK_RULES));
      layout = await send(placeWidget(layout, widget, { x: 0, w: 99, h: 99 }, m.DESK_RULES));
    }
    layout = await send(placeWidget(layout, all[0], { y: 9999 }, m.DESK_RULES));

    // El widget de Mentis: su lugar se guarda en la cuenta, quitarlo se recuerda y apagar Mentis no lo pierde.
    const rules = { mentis: { w: 10, h: 14, minW: 5, minH: 4 }, ...m.DESK_RULES }, withMentis = ['mentis', ...all];
    const first = m.homeToDesk(home, withMentis, rules, [{ id: 'mentis' }, { id: 'classes', w: 14 }]);
    const moved = m.deskToHome(placeWidget(first, 'mentis', { x: 3, y: 30, w: 7 }, rules), home, withMentis);
    const kept = m.normalizeHome((await save(moved)).home), spot = list => list.find(item => item.id === 'mentis');
    eq(spot(m.homeToDesk(kept, withMentis, rules)), { id: 'mentis', x: 3, y: 30, w: 7, h: 14 }, 'Mentis vuelve a donde lo dejaste');
    const off = m.homeToDesk(kept, all);
    eq([spot(off), spot(m.deskToHome(off, kept, all)).x], [undefined, 3], 'apagado no se ve, pero conserva su lugar');
    const without = m.normalizeHome((await save(m.deskToHome(first.filter(item => item.id !== 'mentis'), kept, withMentis))).home);
    eq(spot(m.homeToDesk(without, withMentis, rules)), undefined, 'si lo quitaste, no regresa solo');
    const before = m.normalizeHome((await save(home.map((item, i) => ({ ...item, x: 0, y: i * 10, w: 24, h: 10 })))).home);
    eq(spot(m.homeToDesk(before, withMentis, rules)).y, 0, 'a quien ya acomodó su inicio también le sale, hasta arriba');
  } finally { await vite.close(); }
  await save(desk);

  // Lo que no se acepta.
  const place = change => [{ id: 'focus', size: 'medium', x: 0, y: 0, w: 14, h: 10, ...change }];
  for (const bad of [{}, 'x', [null], [['focus']], [{ id: 'focus' }], [{ size: 'small' }], [{ id: 'focus', size: 'xl' }], [{ id: 'Focus!', size: 'small' }],
    [{ id: 'focus', size: 'small', extra: 1 }], [{ id: 'focus', size: 'small', x: 1 }], [{ id: 'focus', size: 'small', x: 1, y: 1, w: 6 }], place({ extra: 1 }),
    [...place({}), ...place({ y: 20 })], place({ x: -1 }), place({ x: 1.5 }), place({ x: '0' }), place({ x: null }), place({ x: 11 }), place({ w: 0 }), place({ w: 25 }),
    place({ h: 0 }), place({ h: 41 }), place({ y: 2001 }), place({ y: 123456789012 }), Array.from({ length: 21 }, (_, i) => ({ id: 'w' + 'abcdefghijklmnopqrstu'[i], size: 'small' }))]) {
    await rejects(save(bad), /Revisa el inicio/i, `inicio inválido ${JSON.stringify(bad).slice(0, 70)}`);
  }
  eq((await rows('select home from public.workspace_personal_preferences'))[0].home, desk, 'un intento inválido no daña lo guardado');
  await rejects(rows("update public.workspace_personal_preferences set space_kind = 'creative'"), /No se puede cambiar/i);
  await rejects(rows("update public.workspace_personal_preferences set created_at = '2020-01-01'"), /No se puede cambiar/i);

  // Sigue siendo privado, y el otro espacio de la misma cuenta va aparte.
  await save(list, 'creative');
  eq((await rows("select home from public.workspace_personal_preferences where space_kind = 'personal'"))[0].home, desk);
  await actor(ivo);
  eq(await rows('select home from public.workspace_personal_preferences'), [], 'Ivo no ve el inicio de Eva');
  eq(await rows('update public.workspace_personal_preferences set home = null where owner_id = $1 returning owner_id', [eva]), [], 'ni lo cambia');
  await rejects(rows("insert into public.workspace_personal_preferences (owner_id, home) values ($1, '[]')", [eva]), /tu espacio personal|row-level security/i, 'ni lo crea por ella');
  await rejects(rows('select workspace_private.personal_home_guard()'), /permission denied|trigger/i, 'la función no se llama por fuera');

  // Tareas, documentos y materias siguen con su guardián de siempre.
  await db.exec('reset role');
  eq(await rows("select c.relname as table, p.proname as guard from pg_trigger t join pg_class c on c.oid = t.tgrelid join pg_proc p on p.oid = t.tgfoid where not t.tgisinternal and c.relname like 'workspace_personal_%' order by 1"), [
    { table: 'workspace_personal_documents', guard: 'personal_space_guard' }, { table: 'workspace_personal_preferences', guard: 'personal_home_guard' },
    { table: 'workspace_personal_subjects', guard: 'personal_space_guard' }, { table: 'workspace_personal_tasks', guard: 'personal_space_guard' },
  ]);
  console.log(`PASS: ${checks} comprobaciones del inicio como escritorio en la cuenta: lugar y tamaño, compatible con lo guardado antes, límites y privacidad.`);
  return checks;
}
