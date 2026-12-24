// Grana ↔ Ultramar: la pieza viaja por la cuenta; el enlace sólo lleva su id.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pieceData } from '../src/workspace/pieceLink.mjs';
import { seedArtistSpace } from '../src/workspace/artistModel.mjs';

export async function applyGbaPieces(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261224200000_gba_pieces.sql', import.meta.url), 'utf8'));
}
export async function runGbaPiecesAcceptance(db, { id, session }) {
  let checks = 0;
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, reason, message) => { await assert.rejects(promise, reason, message); checks++; };
  const one = async (sql, params) => (await db.query(sql, params)).rows[0]?.v;
  const admin = () => db.exec('reset role');
  const uuid = n => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
  await admin();
  for (const [n, apps] of [[96, ['grana', 'ultramar']], [97, ['grana', 'ultramar']], [98, ['grana']], [99, ['ultramar']]]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `pieza-${n}@example.invalid`]);
    await db.query('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await db.query("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, $2)", [id(n), `pieza-${n}`]);
    for (const app of apps) await db.query("insert into workspace_private.app_access (user_id, app, reason) values ($1, $2, 'Prueba')", [id(n), app]);
  }
  async function actor(n) {
    await admin();
    await db.query("select set_config('test.uid', $1, false), set_config('test.session', $2, false), set_config('request.jwt.claims', $3, false)", [id(n), session(n), JSON.stringify({ sub: id(n), session_id: session(n), role: 'authenticated' })]);
    await db.exec('set role authenticated');
  }
  const send = (piece, data) => db.query('select public.gba_piece_send($1, $2)', [piece, data]);
  const open = piece => one('select public.gba_piece_open($1) as v', [piece]);
  const save = (piece, design, ready = false) => one('select public.gba_piece_save($1, $2, $3) as v', [piece, design, ready]);
  const list = () => one('select public.gba_pieces() as v');
  const design = async (n, owner, app = 'ultramar') => { await admin(); await db.query("insert into public.gloud_documentos (id, owner_id, app, titulo, contenido, bytes) values ($1, $2, $3, 'Cartel', '{\"a\":1}', 10)", [uuid(n), id(owner), app]); };

  const space = seedArtistSpace({ name: 'Julia', discipline: 'music' }, '2026-12-24'), data = pieceData(space, space.projects[0], 'poster');
  const P = uuid(9701), Q = uuid(9702);
  await design(9711, 96); await design(9712, 97); await design(9713, 96);

  await actor(96);
  eq(await list(), [], 'empieza sin piezas');
  await send(P, data);
  eq(await open(P), { piece: P, design: null, data }, 'Ultramar recibe exactamente lo que Grana mandó');
  await rejects(open(Q), error => error.code === 'PT404' && /no está en tu cuenta/.test(error.message));
  await rejects(send(Q, [1]), /No pudimos preparar/);
  await rejects(send(Q, { t: 'a'.repeat(41000) }), /No pudimos preparar/);
  await rejects(db.query('select * from workspace_private.piece_handoffs'), /permission denied/);
  await rejects(save(P, uuid(9712)), /Ese diseño no está/, 'no se enlaza el diseño de otra persona');
  await rejects(save(Q, uuid(9711)), /Esa pieza no está/);
  eq((await save(P, uuid(9711))).ready_at, null, 'guardar no la da por lista');
  eq((await open(P)).design, uuid(9711), 'la siguiente vez abre el mismo diseño');
  const ready = (await save(P, uuid(9711), true)).ready_at;
  eq(Boolean(ready), true, 'exportar sí');
  eq((await save(P, uuid(9711))).ready_at, ready, 'guardar después no le quita lo lista');
  await send(P, { ...data, v: 1 });
  let row = (await list())[0];
  eq([row.piece, row.design, row.title, row.ready_at], [P, uuid(9711), 'Cartel', ready], 'mandar otra vez los datos no pierde el diseño');

  await admin(); await db.query('update public.gloud_documentos set deleted_at = now() where id = $1', [uuid(9711)]);
  await actor(96);
  eq((await open(P)).design, null, 'con el diseño en la papelera se empieza otro');
  row = (await list())[0];
  eq([row.design, row.ready_at], [null, null], 'y Grana no dice que está lista');
  eq((await save(P, uuid(9713))).ready_at, null, 'un diseño nuevo no hereda lo lista');
  await admin(); await db.query('delete from public.gloud_documentos where id = $1', [uuid(9713)]);
  await actor(96);
  eq((await open(P)).design, null, 'borrar el diseño no borra la pieza');

  await actor(97);
  await rejects(open(P), /no está en tu cuenta/, 'nadie más abre la pieza');
  await rejects(save(P, uuid(9712)), /no está en tu cuenta/);
  eq(await list(), []);
  await send(P, { v: 1, mine: true });
  await actor(96);
  eq((await open(P)).data, data, 'el mismo id en otra cuenta no pisa nada');
  await actor(98);
  await rejects(send(Q, data), /acceso a Ultramar/, 'sin Ultramar, Grana avisa antes de abrirlo');
  eq(await list(), []);
  await actor(99);
  await rejects(send(Q, data), /acceso a Grana/);
  await rejects(open(P), /no está en tu cuenta/);
  await admin(); await db.exec('set role anon');
  await rejects(db.query('select public.gba_pieces()'), /permission denied/);
  await admin();
  console.log(`PASS: ${checks} comprobaciones de abrir una pieza en Ultramar: sólo su dueño, acceso a las dos apps, mismo diseño, papelera y límites.`);
  return checks;
}
