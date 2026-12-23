// Grana · Mi espacio: los colores del espacio se guardan en la cuenta. Datos sintéticos en PGlite; nunca contra producción.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyPersonalPalette(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261223200000_workspace_personal_palette.sql', import.meta.url), 'utf8'));
}

// Usa las cuentas 60 y 61 que crea la prueba del inicio como escritorio.
export async function runPersonalPaletteAcceptance(db, { id, session }) {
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
  const paint = async (palette, space = 'personal') => (await rows('insert into public.workspace_personal_preferences (palette, space_kind) values ($1, $2) on conflict (owner_id, space_kind) do update set palette = excluded.palette returning palette', [palette, space]))[0].palette;
  const mine = async (space = 'personal') => (await rows('select home, palette from public.workspace_personal_preferences where space_kind = $1', [space]))[0];
  const sea = ['#0b2239', '#1f7a8c', '#4fb3bf', '#e8a33d', '#e4572e'];

  await actor(60);
  const before = await mine();
  eq(before.palette, [], 'quien ya tenía preferencias empieza con los colores originales');
  eq(await paint(sea), sea);
  eq((await mine()).home, before.home, 'cambiar de color no toca el acomodo del inicio');
  await rows("insert into public.workspace_personal_preferences (home, space_kind) values (null, 'personal') on conflict (owner_id, space_kind) do update set home = excluded.home returning revision");
  eq((await mine()).palette, sea, 'una app anterior guarda el inicio sin borrar los colores');
  eq((await mine('creative')).palette, [], 'cada espacio lleva los suyos');
  for (const bad of [['rojo'], ['#FFF'], ['#0B2239'], ['#0b2239', null], ['#0b2239,#1f7a8c'], ['#0b2239\n'], [''], Array(7).fill('#0b2239'), null]) await rejects(paint(bad), /palette|null value/i, `colores inválidos ${JSON.stringify(bad)}`);
  await rejects(rows("update public.workspace_personal_preferences set palette = '{{#0b2239},{#1f7a8c}}'"), /palette/i, 'una sola lista');
  eq((await mine()).palette, sea, 'un intento inválido no daña lo guardado');
  await actor(61);
  eq(await rows('select palette from public.workspace_personal_preferences'), [], 'nadie más ve tus colores');
  eq(await rows("update public.workspace_personal_preferences set palette = '{}' where owner_id = $1 returning owner_id", [id(60)]), [], 'ni los cambia');
  eq(await paint(['#fdeef4']), ['#fdeef4'], 'y se pueden guardar antes de acomodar el inicio');
  await actor(60);
  eq(await paint([]), [], 'vacío vuelve a los originales');
  await db.exec('reset role');
  console.log(`PASS: ${checks} comprobaciones de los colores de Mi espacio: por cuenta y por espacio, sin tocar el inicio, límites y privacidad.`);
  return checks;
}
