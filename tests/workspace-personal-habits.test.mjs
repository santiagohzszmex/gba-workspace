// Grana · Mi espacio: actividades por semana y su marca de cada día. Datos sintéticos en PGlite; nunca contra producción.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyPersonalHabits(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261225160000_workspace_personal_habits.sql', import.meta.url), 'utf8'));
}

// Usa las cuentas 60 y 61 que crea la prueba del inicio como escritorio.
export async function runPersonalHabitsAcceptance(db, { id, session }) {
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
  const mark = (area, offset, state = 'done') => rows(`insert into public.workspace_personal_checkins (area_id, day, state) values ($1, current_date + ${Number(offset)}, $2) on conflict (area_id, day) do update set state = excluded.state returning state`, [area, state]);
  const mine = () => rows('select current_date - day as ago, state from public.workspace_personal_checkins order by day');

  await actor(60);
  // El horario de la escuela vive en las preferencias del espacio, sin tocar lo demás.
  const saveSchool = value => rows("insert into public.workspace_personal_preferences (space_kind, school) values ('personal', $1::jsonb) on conflict (owner_id, space_kind) do update set school = excluded.school returning school", [value && JSON.stringify(value)]);
  const hours = { days: [1, 2, 3, 4, 5], start: '07:00', end: '13:10' };
  eq((await saveSchool(hours))[0].school, hours, 'de lunes a viernes, de 7:00 a 13:10');
  for (const bad of [[], 'siete', { ...hours, days: [] }, { ...hours, days: [0, 9] }, { ...hours, end: '06:00' }, { ...hours, start: '7' }, { ...hours, nota: 'x' }, { days: [1] }]) await rejects(saveSchool(bad), /school/i);
  eq((await saveSchool(null))[0].school, null, 'se puede quitar');
  await saveSchool(hours);
  const [gym] = await rows("insert into public.workspace_personal_subjects (name, kind, weekly) values ('Gimnasio', 'actividad', 3) returning id, weekly, revision");
  eq([gym.weekly, gym.revision], [3, 1]);
  const [bio] = await rows("insert into public.workspace_personal_subjects (name) values ('Bioquímica') returning id, kind, weekly");
  eq([bio.kind, bio.weekly], ['materia', null], 'una app anterior crea áreas igual que siempre');
  for (const bad of [0, 8, -1]) await rejects(rows('update public.workspace_personal_subjects set weekly = $1 where id = $2', [bad, gym.id]), /weekly/i);
  await mark(gym.id, 0); await mark(gym.id, -2); await mark(gym.id, -2, 'skipped');
  eq(await mine(), [{ ago: 2, state: 'skipped' }, { ago: 0, state: 'done' }], 'una marca por día; la última respuesta es la que vale');
  await rejects(mark(gym.id, 0, 'quizá'), /state/i);
  await rejects(mark(gym.id, 3), /días recientes/); await rejects(mark(gym.id, -90), /días recientes/);
  await rejects(rows('update public.workspace_personal_checkins set day = day - 1 where area_id = $1', [gym.id]), /no cambia de actividad ni de día/);

  await actor(61);
  eq(await mine(), [], 'nadie más ve lo que haces');
  eq((await rows('select school from public.workspace_personal_preferences where school is not null')).length, 0, 'ni a qué hora está en la escuela');
  await rejects(mark(gym.id, -1), /no es de tu espacio/, 'ni lo marca, aunque conozca el identificador');
  await rejects(rows('insert into public.workspace_personal_checkins (owner_id, area_id, day) values ($1, $2, current_date - 1)', [id(60), gym.id]), /no es de tu espacio|row-level/);
  eq(await rows("update public.workspace_personal_checkins set state = 'skipped' where area_id = $1 returning state", [gym.id]), []);
  eq(await rows('delete from public.workspace_personal_checkins where area_id = $1 returning state', [gym.id]), []);
  await db.exec('reset role; set role anon');
  await rejects(rows('select * from public.workspace_personal_checkins'), /permission denied/, 'sin sesión no se lee');

  await actor(60);
  eq((await mine()).length, 2, 'los intentos de otra cuenta no cambiaron nada');
  eq((await rows('delete from public.workspace_personal_checkins where area_id = $1 and day = current_date returning state', [gym.id])).length, 1, 'una marca se puede quitar');
  await rows('delete from public.workspace_personal_subjects where id = any($1)', [[gym.id, bio.id]]);
  eq(await mine(), [], 'al eliminar la actividad se van sus marcas');
  await db.exec('reset role');
  console.log(`PASS: ${checks} comprobaciones de las actividades de Mi espacio: una marca por día, límites y privacidad.`);
  return checks;
}
