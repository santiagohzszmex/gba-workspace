import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyAccountProfiles(db) {
  await db.exec('reset role');
  const migration = new URL('../supabase/migrations/20261204233043_workspace_account_profiles.sql', import.meta.url);
  await db.exec(await readFile(migration, 'utf8'));
}

export async function runAccountProfilesAcceptance(db, { id, session }) {
  const first = id(10);
  const second = id(11);
  const table = 'public.workspace_account_profiles';
  const upsert = (userId, profile) => db.query(`insert into ${table} (user_id, profile)
    values ($1, $2) on conflict (user_id) do update set profile = excluded.profile returning profile`, [userId, profile]);
  const current = () => db.query(`select profile from ${table}`);
  async function actor(n) {
    await db.exec('reset role');
    const claims = { sub: id(n), session_id: session(n), role: 'authenticated' };
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify(claims)]);
    await db.exec('set role authenticated');
  }

  await actor(10);
  const contextBefore = (await db.query('select public.workspace_context() as context')).rows[0].context;
  assert.deepEqual((await current()).rows, []);
  assert.deepEqual((await upsert(first, 'student')).rows, [{ profile: 'student' }]);
  assert.deepEqual((await db.query('select public.workspace_context() as context')).rows[0].context, contextBefore);
  await assert.rejects(upsert(first, 'gimg_direction'), /check constraint/i);
  await assert.rejects(upsert(second, 'studio'), /row-level security/i);
  assert.deepEqual((await upsert(first, 'freelance')).rows, [{ profile: 'freelance' }]);
  const artistChoice = userId => db.query(`select artist_discipline, artist_goal from ${table} where user_id = $1`, [userId]);
  const setArtistChoice = (userId, discipline, goal) => db.query(`update ${table} set artist_discipline = $2, artist_goal = $3 where user_id = $1 returning user_id`, [userId, discipline, goal]);
  assert.deepEqual((await artistChoice(first)).rows, [{ artist_discipline: null, artist_goal: null }]);
  await setArtistChoice(first, 'music', 'dates');
  assert.deepEqual((await artistChoice(first)).rows, [{ artist_discipline: 'music', artist_goal: 'dates' }]);
  await assert.rejects(setArtistChoice(first, 'invalid', 'ideas'), /check constraint/i);
  await assert.rejects(setArtistChoice(first, 'visual', 'invalid'), /check constraint/i);
  await assert.rejects(upsert(first, 'studio'), /check constraint/i);

  await actor(11);
  assert.deepEqual((await current()).rows, []);
  assert.equal((await db.query(`update ${table} set profile = 'company' where user_id = $1 returning profile`, [first])).rows.length, 0);
  await upsert(second, 'teacher');
  await assert.rejects(setArtistChoice(second, 'music', 'ideas'), /check constraint/i);
  assert.deepEqual((await artistChoice(first)).rows, []);
  assert.deepEqual((await setArtistChoice(first, 'writing', 'work')).rows, []);
  await assert.rejects(db.query(`update ${table} set user_id = $1 where user_id = $2`, [id(12), second]), /row-level security/i);
  await assert.rejects(db.query(`delete from ${table} where user_id = $1`, [second]), /permission denied/i);

  await actor(10);
  assert.deepEqual((await current()).rows, [{ profile: 'freelance' }]);
  assert.deepEqual((await artistChoice(first)).rows, [{ artist_discipline: 'music', artist_goal: 'dates' }]);
  await setArtistChoice(first, null, null);
  assert.deepEqual((await upsert(first, 'studio')).rows, [{ profile: 'studio' }]);
  const saveProfile = (profile, preservePrimary, discipline = null) => db.query(`select profile, personal_profiles, artist_discipline
    from public.workspace_save_account_profile($1, '{}', $2, null, $3)`, [profile, discipline, preservePrimary]);
  assert.deepEqual((await saveProfile('student', false)).rows, [{ profile: 'student', personal_profiles: ['student'], artist_discipline: null }]);
  assert.deepEqual((await saveProfile('freelance', true, 'music')).rows, [{ profile: 'student', personal_profiles: ['freelance', 'student'], artist_discipline: 'music' }]);
  assert.deepEqual((await saveProfile('freelance', true, 'music')).rows, [{ profile: 'student', personal_profiles: ['freelance', 'student'], artist_discipline: 'music' }]);
  assert.deepEqual((await db.query('select public.workspace_context() as context')).rows[0].context, contextBefore);
  await assert.rejects(saveProfile('gimg_direction', true), /check constraint/i);
  await db.exec('reset role; set role anon');
  await assert.rejects(current(), /permission denied/i);
  await assert.rejects(saveProfile('freelance', true), /permission denied/i);
  await db.exec('reset role');
  console.log('PASS: Workspace account profiles persist, stay private, and do not grant Workspace access.');
  return 28;
}
