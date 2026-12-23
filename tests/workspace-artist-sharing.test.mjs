// Grana · Compartir una obra de artista entre cuentas. Datos sintéticos en PGlite; nunca contra producción.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { seedArtistSpace } from '../src/workspace/artistModel.mjs';
import { sharedWork } from '../src/workspace/artistTeam.mjs';

export async function applyArtistSharing(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261223230000_workspace_artist_sharing.sql', import.meta.url), 'utf8'));
}

export async function runArtistSharingAcceptance(db, { id, session }) {
  let checks = 0;
  const ok = (value, message) => { assert.ok(value, message); checks++; };
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };
  const [lune, ana, diego, sin, fuera] = [160, 161, 162, 163, 164].map(id);
  await db.exec('reset role');
  for (const [n, name, shown] of [[160, 'lune.musica', 'Lune'], [161, 'ana.fotos', 'Ana Ruiz'], [162, 'Diego Paz', 'Diego Paz'], [163, 'aun-sin-grana', 'Mar'], [164, 'curiosa', 'Curiosa']]) {
    await db.query('insert into auth.users (id, email) values ($1, $2)', [id(n), `u${n}@example.invalid`]);
    await db.query('insert into auth.sessions values ($1, $2)', [session(n), id(n)]);
    await db.query("insert into public.usuarios (id, rol, nombre, nombre_publico) values ($1, 'Usuario', $2, $3)", [id(n), name, shown]);
    if (n !== 163) await db.query("insert into workspace_private.app_access (user_id, app, reason) values ($1, 'grana', 'Prueba')", [id(n)]);
  }
  async function actor(userId) {
    await db.exec('reset role');
    const own = session(Number(userId.slice(-12)));
    await db.query("select set_config('test.uid', $1, false), set_config('test.session', $2, false), set_config('request.jwt.claims', $3, false)", [userId, own, JSON.stringify({ sub: userId, session_id: own, role: 'authenticated' })]);
    await db.exec('set role authenticated');
  }
  const rows = async (sql, params) => (await db.query(sql, params)).rows;
  const call = async (sql, params) => Object.values((await rows(`select ${sql}`, params))[0])[0];
  const as = async (user, sql, params) => { await actor(user); return call(sql, params); };
  const key = 'artist:main';
  const read = async () => { await actor(lune); return (await rows('select data, revision from public.workspace_artist_spaces where space_key = $1', [key]))[0]; };
  const save = async change => { const row = await read(); return call('public.workspace_artist_space_save($1, $2, $3)', [key, change(structuredClone(row.data)), row.revision]); };
  const invite = (handle, access = 'comment', role = 'Fotografía', project = album) => as(lune, 'public.workspace_artist_invite($1, $2, $3, $4, $5)', [key, project, handle, role, access]);
  const work = (user, share, revision = null) => as(user, 'public.workspace_artist_shared_work($1, $2)', [share, revision]);
  const act = (user, share, action, data) => as(user, 'public.workspace_artist_shared_act($1, $2, $3)', [share, action, data]);
  const answer = (user, share, value) => as(user, 'public.workspace_artist_shared_answer($1, $2)', [share, value]);
  const shared = user => as(user, 'public.workspace_artist_shared()');
  const bell = async user => (await as(user, 'public.workspace_notifications()')).items.filter(n => n.event_type.startsWith('artist.')).map(n => [n.event_type.slice(7), n.project_title, n.body, Boolean(n.read_at)]);
  const clear = async user => as(user, 'public.workspace_read_notification(null, now())');

  // La campana de los equipos sigue igual para quien no comparte obras: cuenta, orden y marcar uno o todos.
  await db.exec('reset role');
  const unit = (await rows("select id from public.workspace_units where slug = 'gimg'"))[0].id;
  await db.query("insert into public.workspace_unit_memberships (unit_id, user_id, membership_status) values ($1, $2, 'active')", [unit, fuera]);
  for (const n of ['uno', 'dos']) await db.query("insert into workspace_private.notifications (recipient_id, unit_id, event_key, event_type, title, body, personal, created_at) values ($1, $2, $3, 'test', $3, 'Texto', true, now() - interval '1 minute')", [fuera, unit, n]);
  const team = await as(fuera, 'public.workspace_notifications()'); eq([team.items.length, team.unread_count], [2, 2]);
  eq((await as(fuera, 'public.workspace_read_notification($1)', [team.items[0].id])).inbox.unread_count, 1); eq((await as(fuera, 'public.workspace_read_notification(null, now())')).inbox.unread_count, 0);

  // La obra de Lune, con todo lo que no debe salir de su espacio.
  const seed = seedArtistSpace({ name: 'Lune' }, '2026-12-23');
  const album = seed.projects[0].id, other = seed.projects[1].id;
  const space = { ...seed, collaborators: [], tasks: seed.tasks.map(({ personId, comments, ...t }) => t), documents: seed.documents.map(d => ({ ...d, by: '' })), versions: seed.versions.map(({ comments, ...v }) => ({ ...v, by: '' })),
    ideas: [{ id: 'i1', text: 'IDEA-PRIVADA', projectIds: [album] }], decisions: [{ id: 'd1', projectId: album, why: 'DECISION-PRIVADA' }], pieces: [{ id: 'z1', projectId: album, template: 'PIEZA-PRIVADA' }] };
  space.projects = space.projects.map(p => ({ ...p, resumeNote: 'NOTA-PRIVADA', concept: p.id === other ? 'OTRA-OBRA' : p.concept }));
  await actor(lune);
  await call('public.workspace_artist_space_save($1, $2, 0)', [key, space]);
  const [photos, mix] = ['Sesión de fotos para la portada', 'Cerrar la mezcla de «Sodio»'].map(title => space.tasks.find(t => t.title === title).id);

  // Invitar: por GBA ID exacto, sin adivinar, una vez por obra.
  for (const [handle, reason] of [['nadie-con-ese-nombre', /No encontramos ese GBA ID/], ['an', /No encontramos/], ['ana', /No encontramos/], ['@lune.musica', /es el tuyo/]]) ok(reason.test((await invite(handle)).error), `«${handle}»: ${reason}`);
  ok(/No encontramos esa obra/.test((await invite('@ana.fotos', 'comment', 'Voz', 'otra')).error), 'sólo en una obra que existe');
  await rejects(invite('@ana.fotos', 'dueña'), /qué puede hacer/, 'el acceso es uno de los tres');
  const sent = await invite(' @Ana.Fotos ');
  eq([sent.person.name, sent.person.gbaId, sent.person.status, sent.person.shared, sent.can_enter], ['Ana Ruiz', '@ana.fotos', 'invited', true, true], 'queda en la lista con su nombre del GBA ID');
  eq((await read()).data.collaborators.length, 1); eq((await read()).revision, 2, 'y la otra ventana de Lune se entera por la revisión');
  ok(/ya está en esta obra/.test((await invite('@ana.fotos')).error), 'no se invita dos veces');
  const ANA = sent.person.id;

  // Antes de aceptar, Ana sólo sabe de qué obra se trata y no puede tocar nada.
  const [offer] = await shared(ana), anaShare = offer.share;
  eq([offer.owner, offer.title, offer.status], ['Lune', space.projects[0].title, 'invited']);
  const before = await work(ana, anaShare);
  eq([before.project.concept, before.project.resumeNote, before.tasks, before.versions, before.documents, before.people], [undefined, undefined, [], [], [], []], 'sólo título y portada');
  eq(before.me, { id: ANA, name: 'Ana Ruiz', gbaId: '@ana.fotos', role: 'Fotografía', access: 'comment', status: 'invited' });
  eq(await bell(ana), [['invited', space.projects[0].title, 'Lune', false]], 'le llega a la campana');
  await rejects(act(ana, anaShare, 'task.done', { id: photos, done: true }), /ya no se comparte/, 'sin aceptar no cambia nada');
  await save(d => ({ ...d, collaborators: d.collaborators.map(p => ({ ...p, status: 'active' })) }));
  eq((await work(ana, anaShare)).tasks, [], 'Lune no puede aceptar por Ana: manda lo que ella conteste');
  await save(d => ({ ...d, collaborators: d.collaborators.map(p => ({ ...p, status: 'invited' })) }));
  for (const who of [diego, fuera]) { await rejects(work(who, anaShare), /ya no se comparte/); await rejects(answer(who, anaShare, 'active'), /ya no está disponible/, 'nadie contesta por otra persona'); }

  // Aceptar abre la obra; el servidor entrega justo lo mismo que la pantalla de «Ver como».
  const accepted = await answer(ana, anaShare, 'active');
  const local = sharedWork((await read()).data, ANA);
  for (const part of ['owner', 'me', 'project', 'people', 'tasks', 'versions', 'documents']) eq(accepted[part], JSON.parse(JSON.stringify(local[part])), `misma parte: ${part}`);
  const leak = JSON.stringify(accepted);
  for (const secret of ['IDEA-PRIVADA', 'DECISION-PRIVADA', 'PIEZA-PRIVADA', 'NOTA-PRIVADA', 'OTRA-OBRA', other]) ok(!leak.includes(secret), `no sale ${secret}`);
  eq(await bell(lune), [['accepted', space.projects[0].title, 'Ana Ruiz', false]], 'Lune se entera'); await clear(lune); eq((await bell(lune))[0][3], true, '«Marcar todas» también cuenta estos avisos');
  await rejects(answer(ana, anaShare, 'active'), /ya no está disponible/, 'se contesta una vez');
  eq(await work(ana, anaShare, accepted.revision), { unchanged: true, revision: accepted.revision }, 'preguntar seguido no baja la obra completa');
  await actor(ana); eq(await rows('select * from public.workspace_artist_spaces where owner_id = $1', [lune]), [], 'el espacio de Lune sigue cerrado');
  for (const table of ['artist_shares', 'artist_notices', 'artist_shared_files', 'artist_invite_tries']) await rejects(rows(`select * from workspace_private.${table}`), /permission denied/);
  for (const fn of ["workspace_private.public_name(null)", "workspace_private.artist_notify(null, null, 'task')", 'workspace_private.artist_notice_rows()']) await rejects(call(fn), /permission denied/, 'las piezas internas no se llaman directo');

  // Te toca un pendiente: aviso, y quien sólo comenta lo marca y escribe en él, pero no en lo de los demás.
  await save(d => ({ ...d, tasks: d.tasks.map(t => t.id === photos ? { ...t, personId: ANA, comments: [{ id: crypto.randomUUID(), by: '', text: '¿A las nueve?', at: null, createdAt: 'x' }] } : t) }));
  eq((await bell(ana)).filter(n => !n[3]).map(n => [n[0], n[2]]).sort(), [['message', 'Lune · Sesión de fotos para la portada'], ['task', 'Lune · Sesión de fotos para la portada']]);
  await clear(ana);
  const messageId = crypto.randomUUID();
  await act(ana, anaShare, 'task.comment', { id: photos, comment: messageId, text: '  Va, ahí te veo.  ', by: '' });
  const twice = await act(ana, anaShare, 'task.comment', { id: photos, comment: messageId, text: 'Va, ahí te veo.' });
  const talk = twice.tasks.find(t => t.id === photos).comments;
  eq([talk.length, talk[1].by, talk[1].text], [2, ANA, 'Va, ahí te veo.'], 'firmado por el servidor y una sola vez');
  await rejects(act(ana, anaShare, 'task.uncomment', { id: photos, comment: talk[0].id }), /lo que escribiste tú/);
  await rejects(act(ana, anaShare, 'task.done', { id: mix, done: true }), /no te toca/);
  await rejects(act(ana, anaShare, 'document.save', { id: space.documents[0].id, title: 'x' }), /no permite escribir/);
  await rejects(act(ana, anaShare, 'version.add', { id: crypto.randomUUID() }), /no permite subir/);
  await rejects(act(ana, anaShare, 'task.comment', { id: space.tasks.find(t => t.projectId === other).id, comment: crypto.randomUUID(), text: 'hola' }), /ya no está en la obra/, 'ni toca otra obra');
  await rejects(act(ana, anaShare, 'projects.delete', { id: album }), /Acción no válida/);
  await rejects(act(ana, anaShare, 'task.done', { id: photos, done: 'sí' }), /no válidos/);
  await act(ana, anaShare, 'version.comment', { id: space.versions[0].id, comment: crypto.randomUUID(), text: 'Me encanta', at: 44.4 });
  await act(ana, anaShare, 'task.done', { id: photos, done: true });
  const after = (await read()).data;
  eq([after.tasks.find(t => t.id === photos).done, after.versions[0].comments[0].at, after.versions[0].comments[0].by], [true, 44, ANA], 'queda en la obra de Lune');
  eq((await bell(lune)).filter(n => !n[3]).map(n => n[0]).sort(), ['comment', 'done', 'message'], 'y Lune recibe un aviso por cosa');
  eq([after.ideas, after.decisions, after.pieces, after.projects], [space.ideas, space.decisions, space.pieces, JSON.parse(JSON.stringify(space.projects))], 'lo demás del espacio no cambió');

  // Guardar con una revisión vieja nunca pisa lo que hizo Ana.
  await actor(lune); await rejects(call('public.workspace_artist_space_save($1, $2, $3)', [key, space, 3]), /otra ventana/);

  // Quien edita: documentos y versiones.
  const second = await invite('diego paz', 'edit', 'Mezcla'), DIEGO = second.person.id;
  const diegoShare = (await shared(diego))[0].share; await answer(diego, diegoShare, 'active');
  const doc = space.documents[0], text = words => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text: words }] }] });
  const wrote = await act(diego, diegoShare, 'document.save', { id: doc.id, content: text('Nueve canciones.'), base: doc.updatedAt });
  const saved = wrote.documents.find(d => d.id === doc.id); eq([saved.content, saved.title, wrote.copied], [text('Nueve canciones.'), doc.title, undefined]);
  const clash = await act(diego, diegoShare, 'document.save', { id: doc.id, content: text('Diez canciones.'), base: doc.updatedAt });
  eq([clash.documents.find(d => d.id === doc.id).content, clash.documents.find(d => d.id === clash.copied).content, clash.documents.find(d => d.id === clash.copied).by], [text('Nueve canciones.'), text('Diez canciones.'), DIEGO], 'si alguien lo cambió antes, su texto queda en una copia');
  await rejects(act(diego, diegoShare, 'document.save', { id: doc.id, content: { type: 'script' }, base: saved.updatedAt }), /no válidos/);
  await rejects(act(diego, diegoShare, 'document.save', { id: doc.id, content: text('a'.repeat(700000)) }), /no válidos/, 'un texto enorme no entra');

  const [cover, song, mine, stolen] = [1, 2, 3, 4].map(n => `00000000-0000-4000-8000-0000000006${n}0`);
  await db.exec('reset role');
  const file = (fileId, owner, mime = 'audio/wav') => db.query("select public.workspace_artist_file_register($1, $2, 'artist:shared', $3, 'video', 'wav', 900, 'Sodio 3.wav', $4, $5)", [fileId, owner, `grana/artists/${owner}/${fileId}`, mime, `https://res.cloudinary.com/demo/${fileId}`]);
  await file(cover, lune, 'image/jpeg'); await file(song, diego); await file(mine, lune); await file(stolen, fuera);
  await save(d => ({ ...d, projects: d.projects.map(p => p.id === album ? { ...p, coverId: cover } : p), ideas: [...d.ideas, { id: mine, projectIds: [album] }] }));
  await rejects(act(diego, diegoShare, 'version.add', { id: stolen }), /no llegó/, 'sólo entrega un archivo suyo');
  const uploaded = await act(diego, diegoShare, 'version.add', { id: song, note: 'Más graves' }), version = uploaded.versions.find(v => v.id === song);
  eq([version.by, version.note, version.file, version.moments.map(m => m.label), uploaded.project.currentVersionId], [DIEGO, 'Más graves', { name: 'Sodio 3.wav', size: 900, type: 'audio/wav' }, space.versions.at(-1).moments.map(m => m.label), space.projects[0].currentVersionId], 'hereda los momentos y no cambia la elegida');
  const open = (user, fileId) => as(user, 'public.workspace_artist_shared_file($1)', [fileId]);
  for (const user of [lune, ana, diego]) { ok(await open(user, song), 'la versión la abre toda la obra'); ok(await open(user, cover), 'y la portada'); }
  eq([await open(ana, mine), await open(fuera, song), await open(fuera, cover), await open(ana, stolen)], [null, null, null, null], 'una foto de tus ideas no, ni quien no está en la obra');
  await save(d => ({ ...d, versions: [{ id: stolen, projectId: album, by: '', file: {}, createdAt: 'x' }, ...d.versions] }));
  eq([await open(lune, stolen), await open(ana, stolen)], [null, null], 'escribir el id de un archivo ajeno no lo abre');

  // Cambiar el acceso y quitar a alguien vale desde el siguiente segundo; «Deshacer» lo regresa.
  await save(d => ({ ...d, collaborators: d.collaborators.map(p => p.id === DIEGO ? { ...p, access: 'view' } : p) }));
  await rejects(act(diego, diegoShare, 'document.save', { id: doc.id, title: 'x' }), /no permite escribir/);
  eq((await work(diego, diegoShare)).me.access, 'view');
  let gone;
  await save(d => { gone = d.collaborators.find(p => p.id === ANA); return { ...d, collaborators: d.collaborators.filter(p => p.id !== ANA) }; });
  await rejects(work(ana, anaShare), /ya no se comparte/); eq(await shared(ana), []); eq(await bell(ana), [], 'y sus avisos de esa obra desaparecen'); eq(await open(ana, song), null);
  await save(d => ({ ...d, collaborators: [...d.collaborators, gone] })); eq((await work(ana, anaShare)).me.status, 'active', 'deshacer');
  await save(d => ({ ...d, collaborators: d.collaborators.filter(p => p.id !== ANA) }));
  await db.exec('reset role'); await db.query("update workspace_private.artist_shares set removed_at = now() - interval '1 hour' where id = $1", [anaShare]);
  await save(d => ({ ...d, collaborators: [...d.collaborators, gone] })); await rejects(work(ana, anaShare), /ya no se comparte/, 'después de un rato hay que invitar otra vez');
  const again = await invite('@ana.fotos', 'view'); eq([again.person.id, again.person.status], [ANA, 'invited'], 'conserva su lugar y vuelve a pedir su sí');
  await answer(ana, anaShare, 'declined'); eq([await shared(ana), (await read()).data.collaborators.find(p => p.id === ANA).status], [[], 'declined']);
  await invite('@ana.fotos', 'view'); await answer(ana, anaShare, 'active'); await answer(ana, anaShare, 'left');
  eq([await shared(ana), (await read()).data.collaborators.find(p => p.id === ANA).status, (await bell(lune))[0][0]], [[], 'left', 'left'], 'quien colabora puede salirse');
  await invite('@ana.fotos', 'view'); ok(!(await invite('@ana.fotos')).person, 'ya invitada'); await answer(ana, anaShare, 'declined');
  await invite('@ana.fotos'); await answer(ana, anaShare, 'declined'); ok(/varias invitaciones/.test((await invite('@ana.fotos')).error), 'no se insiste sin fin');

  // Obra cerrada: se ve, no se cambia. Sin acceso a Grana, la invitación espera.
  await save(d => ({ ...d, projects: d.projects.map(p => p.id === album ? { ...p, closedAt: '2026-12-23T00:00:00.000Z' } : p) }));
  ok((await work(diego, diegoShare)).project.closedAt); await rejects(act(diego, diegoShare, 'task.comment', { id: mix, comment: crypto.randomUUID(), text: 'x' }), /cerrada/); ok(/cerrada/.test((await invite('@curiosa')).error));
  await save(d => ({ ...d, projects: d.projects.map(p => p.id === album ? { ...p, closedAt: null } : p) }));
  const wait = await invite('aun-sin-grana'); eq([wait.can_enter, wait.person.status], [false, 'invited']); eq(await shared(sin), [], 'todavía no la ve');
  await rejects(as(sin, 'public.workspace_artist_invite($1, $2, $3, $4, $5)', [key, album, '@ana.fotos', 'Voz', 'view']), /acceso a Grana/);
  await db.exec('reset role'); await db.query("insert into workspace_private.app_access (user_id, app) values ($1, 'grana')", [sin]); eq((await shared(sin)).length, 1, 'cuando entra, ahí está');
  await db.exec('reset role'); await db.query('update workspace_private.artist_invite_tries set tries = 40 where owner_id = $1', [lune]); ok(/límite/.test((await invite('@curiosa')).error), 'hay un tope por día');

  // Sesión cerrada o sin sesión: nada. Y cerrar una cuenta no rompe la obra.
  await db.exec('reset role'); await db.query('delete from auth.sessions where user_id = $1', [diego]); await rejects(work(diego, diegoShare), /Inicia sesión/); eq(await shared(diego), []);
  await db.exec('reset role; set role anon'); for (const fn of ['workspace_artist_shared()', "workspace_artist_shared_file('00000000-0000-4000-8000-000000000610')", 'workspace_notifications()']) await rejects(call(`public.${fn}`), /permission denied/);
  await db.exec('reset role');
  console.log(`PASS: ${checks} comprobaciones de compartir una obra de artista: invitar y aceptar, lo que ve cada quien, permisos, archivos, copias y avisos.`);
  return checks;
}
