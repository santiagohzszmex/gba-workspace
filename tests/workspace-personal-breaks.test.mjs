// Grana · Mi espacio: vacaciones. Datos sintéticos en PGlite; nunca contra producción.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyPersonalBreaks(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261227010000_workspace_personal_breaks.sql', import.meta.url), 'utf8'));
}

// Usa las cuentas 60 y 61 que crea la prueba del inicio como escritorio.
export async function runPersonalBreaksAcceptance(db, { id, session }) {
  let checks = 0;
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  async function actor(n) {
    await db.exec('reset role');
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: id(n), session_id: session(n), role: 'authenticated' })]);
    await db.query("select set_config('test.uid', $1, false), set_config('test.session', $2, false)", [id(n), session(n)]);
    await db.exec('set role authenticated');
  }
  const save = value => rows("insert into public.workspace_personal_preferences (space_kind, breaks) values ('personal', $1::jsonb) on conflict (owner_id, space_kind) do update set breaks = excluded.breaks returning breaks, school", [value === null ? null : JSON.stringify(value)]);

  await actor(60);
  const [before] = await rows("select school from public.workspace_personal_preferences where space_kind = 'personal'");
  const winter = { from: '2026-12-19', to: '2027-01-06', of: 'school' };
  const [saved] = await save([winter, { from: '2027-03-20', to: '2027-03-20', of: 'all' }]);
  eq(saved.breaks.length, 2); eq(saved.breaks[0], winter, 'del 19 de diciembre al 6 de enero');
  eq(saved.school, before?.school ?? null, 'no toca lo demás');
  for (const bad of ['mañana', {}, [1], [{ ...winter, of: 'mar' }], [{ ...winter, nota: 'x' }], [{ from: '2026-12-19', of: 'all' }], [{ ...winter, to: '2026-12-01' }],
    [{ ...winter, to: '2027-12-01' }], [{ ...winter, from: '2026-02-31' }], [{ ...winter, from: '19/12/2026' }], Array.from({ length: 25 }, () => winter)]) await rejects(save(bad), /breaks/i, JSON.stringify(bad));
  eq((await save([]))[0].breaks, []); eq((await save(null))[0].breaks, null, 'se puede quitar');
  await save([winter]);
  await actor(61);
  eq(await rows('select breaks from public.workspace_personal_preferences where breaks is not null'), [], 'nadie más ve cuándo descansas');
  eq(await rows("update public.workspace_personal_preferences set breaks = '[]' where owner_id = $1 returning breaks", [id(60)]), []);
  await db.exec('reset role; set role anon');
  await rejects(rows('select breaks from public.workspace_personal_preferences'), /permission denied/, 'sin sesión no se lee');
  await actor(60);
  eq((await rows("select breaks from public.workspace_personal_preferences where space_kind = 'personal'"))[0].breaks, [winter]);
  await save(null); await db.exec('reset role');
  console.log(`PASS: ${checks} comprobaciones de las vacaciones de Mi espacio: fechas, límites y privacidad.`);
  return checks;
}
