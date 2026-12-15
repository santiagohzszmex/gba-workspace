// Workspace · Espacio personal: tareas y documentos privados de cada cuenta.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function applyPersonalSpace(db) {
  await db.exec('reset role');
  await db.exec(await readFile(new URL('../supabase/migrations/20261208230000_workspace_personal_space.sql', import.meta.url), 'utf8'));
}

export async function runPersonalSpaceAcceptance(db, { id, session }) {
  let checks = 0;
  const ok = (value, message) => { assert.ok(value, message); checks++; };
  const eq = (a, b, message) => { assert.deepEqual(a, b, message); checks++; };
  const rejects = async (promise, pattern, message) => { await assert.rejects(promise, pattern, message); checks++; };
  const [ana, leo] = [id(10), id(11)];
  async function actor(userId) {
    await db.exec('reset role');
    const n = Number(userId.slice(-12));
    await db.query("select set_config('request.jwt.claims', $1, false)", [JSON.stringify({ sub: userId, session_id: session(n), role: 'authenticated' })]);
    await db.query("select set_config('test.uid', $1, false)", [userId]);
    await db.exec('set role authenticated');
  }
  const rows = async (sql, params) => (await db.query(sql, params)).rows;

  await actor(ana);
  const contextBefore = (await rows('select public.workspace_context() as context'))[0].context;
  const [doc] = await rows("insert into public.workspace_personal_documents (title, subject) values ('Ensayo · primer borrador', ' Literatura ') returning id, owner_id, revision, subject, content");
  eq([doc.owner_id, doc.revision, doc.subject], [ana, 1, 'Literatura'], 'el dueño sale de la sesión y la materia se limpia');
  eq(doc.content, { type: 'doc', content: [{ type: 'paragraph' }] }, 'documento vacío del editor');
  const [task] = await rows("insert into public.workspace_personal_tasks (title, subject, due_on, priority, document_id) values ('  Hacer el esquema  ', 'Literatura', '2026-12-10', 'high', $1) returning *", [doc.id]);
  eq([task.title, task.priority, task.revision, task.done_at], ['Hacer el esquema', 'high', 1, null]);
  await rows("insert into public.workspace_personal_tasks (title) values ('Sin fecha')");
  eq((await rows('select public.workspace_context() as context'))[0].context, contextBefore, 'el espacio personal no da acceso a equipos');

  // Cambios: la revisión sube y sirve para detectar ediciones desde otra pestaña.
  const [done] = await rows("update public.workspace_personal_tasks set done_at = now() where id = $1 and revision = 1 returning revision, done_at", [task.id]);
  ok(done.revision === 2 && done.done_at, 'marcar como lista');
  eq(await rows("update public.workspace_personal_tasks set title = 'Viejo' where id = $1 and revision = 1 returning id", [task.id]), [], 'una revisión vieja no pisa el cambio');
  const content = { type: 'doc', content: [{ type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Tesis' }] }] };
  eq((await rows('update public.workspace_personal_documents set content = $2 where id = $1 returning revision', [doc.id, content]))[0].revision, 2);

  // Reglas de los datos.
  await rejects(rows("insert into public.workspace_personal_tasks (title) values ('   ')"), /check constraint/i, 'título vacío');
  await rejects(rows("insert into public.workspace_personal_tasks (title, priority) values ('x', 'máxima')"), /check constraint/i, 'prioridad desconocida');
  await rejects(rows("insert into public.workspace_personal_documents (content) values ('{\"type\":\"otro\"}')"), /check constraint/i, 'sólo documentos del editor');
  await rejects(rows("insert into public.workspace_personal_documents (title, content) values ('Grande', $1)", [{ type: 'doc', content: [{ type: 'text', text: 'x'.repeat(1000001) }] }]), /check constraint/i, 'tamaño máximo');
  await rejects(rows('update public.workspace_personal_tasks set owner_id = $2 where id = $1', [task.id, leo]), /row-level security|dueño/i, 'no se regala una tarea');
  await rejects(rows("update public.workspace_personal_documents set created_at = '2020-01-01' where id = $1", [doc.id]), /fecha de creación/i);

  // Calificación de la tarea: de 0 a 100 (la materia dice si es de 10 o de 100).
  eq(Number((await rows('update public.workspace_personal_tasks set grade = 9.5 where id = $1 returning grade', [task.id]))[0].grade), 9.5, 'calificación con decimales');
  await rejects(rows('update public.workspace_personal_tasks set grade = 101 where id = $1', [task.id]), /check constraint/i, 'calificación fuera de rango');
  await rejects(rows('update public.workspace_personal_tasks set grade = -1 where id = $1', [task.id]), /check constraint/i);

  // Materias con horario semanal.
  const week = [{ day: 1, start: '08:00', end: '09:30' }, { day: 3, start: '08:00', end: '09:30' }];
  const [bio] = await rows("insert into public.workspace_personal_subjects (name, color, teacher, room, schedule) values ('  Biología ', 'jade', ' Mtra. Ruiz ', 'A-12', $1) returning *", [JSON.stringify(week)]);
  eq([bio.owner_id, bio.name, bio.teacher, bio.grade_scale, bio.revision, bio.schedule], [ana, 'Biología', 'Mtra. Ruiz', 10, 1, week], 'dueño de la sesión, textos limpios, escala de 10');
  await rejects(rows("insert into public.workspace_personal_subjects (name) values ('biología')"), /duplicate|unique/i, 'no repite una materia');
  await rejects(rows("insert into public.workspace_personal_subjects (name, color) values ('Arte', 'neón')"), /check constraint/i, 'color de la paleta');
  await rejects(rows("insert into public.workspace_personal_subjects (name, grade_scale) values ('Arte', 5)"), /check constraint/i, 'escala de 10 o de 100');
  // Áreas con tipo: materia por defecto; trabajo, actividad y personal sin cambiar la tabla.
  eq(bio.kind, 'materia', 'una materia por defecto');
  await rejects(rows("insert into public.workspace_personal_subjects (name, kind) values ('Club', 'club')"), /check constraint/i, 'sólo los tipos conocidos');
  const [cafe] = await rows("insert into public.workspace_personal_subjects (name, kind, schedule) values ('Cafetería', 'trabajo', $1) returning kind, schedule", [JSON.stringify([{ day: 6, start: '09:00', end: '14:00' }])]);
  eq([cafe.kind, cafe.schedule.length], ['trabajo', 1], 'un trabajo con su horario');
  await rows("delete from public.workspace_personal_subjects where name = 'Cafetería'");
  for (const bad of [[{ day: 8, start: '08:00', end: '09:00' }], [{ day: 1, start: '10:00', end: '09:00' }], [{ day: 1, start: '8:00', end: '09:00' }], [{ day: 1, start: '08:00' }], [{ day: '1', start: '08:00', end: '09:00' }], [{ day: 1, start: '08:00', end: '09:00', extra: true }], {}, Array.from({ length: 22 }, () => ({ day: 1, start: '08:00', end: '09:00' }))]) {
    await rejects(rows("insert into public.workspace_personal_subjects (name, schedule) values ('Mala', $1)", [JSON.stringify(bad)]), /horario/i, `horario inválido ${JSON.stringify(bad).slice(0, 60)}`);
  }
  const [moved] = await rows("update public.workspace_personal_subjects set schedule = $2, grade_scale = 100 where id = $1 and revision = 1 returning revision, grade_scale, schedule", [bio.id, JSON.stringify([{ day: 2, start: '12:00', end: '13:00' }])]);
  eq([moved.revision, moved.grade_scale, moved.schedule], [2, 100, [{ day: 2, start: '12:00', end: '13:00' }]], 'cambiar el horario sube la revisión');
  eq(await rows("update public.workspace_personal_subjects set name = 'Vieja' where id = $1 and revision = 1 returning id", [bio.id]), [], 'una revisión vieja no pisa el horario');

  // Un inicio con widgets por cuenta y espacio.
  const saveHome = (home, space = 'personal') => rows("insert into public.workspace_personal_preferences (home, space_kind) values ($1, $2) on conflict (owner_id, space_kind) do update set home = excluded.home returning owner_id, home, revision", [home == null ? null : JSON.stringify(home), space]);
  const layout = [{ id: 'focus', size: 'medium' }, { id: 'counts', size: 'small' }];
  const [first] = await saveHome(layout);
  eq([first.owner_id, first.home, first.revision], [ana, layout, 1], 'la primera vez crea la fila de Ana');
  const [second] = await saveHome([{ id: 'docs', size: 'large' }]);
  eq([second.home, second.revision], [[{ id: 'docs', size: 'large' }], 2], 'después la reemplaza y sube la revisión');
  eq((await saveHome(null))[0].home, null, 'null vuelve al inicio original');
  for (const bad of [{}, [{ id: 'focus' }], [{ id: 'focus', size: 'xl' }], [{ id: 'Focus!', size: 'small' }], [{ id: 'focus', size: 'small', extra: 1 }], [{ id: 'focus', size: 'small' }, { id: 'focus', size: 'large' }], Array.from({ length: 21 }, (_, i) => ({ id: 'w' + 'abcdefghijklmnopqrstu'[i], size: 'small' }))]) {
    await rejects(saveHome(bad), /Revisa el inicio/i, `inicio inválido ${JSON.stringify(bad).slice(0, 50)}`);
  }
  await saveHome(layout);

  await actor(leo);
  eq(await rows('select home from public.workspace_personal_preferences'), [], 'Leo no ve el inicio de Ana');
  eq(await rows("update public.workspace_personal_preferences set home = null where owner_id = $1 returning owner_id", [ana]), [], 'ni lo cambia');
  await rejects(rows("insert into public.workspace_personal_preferences (owner_id, home) values ($1, '[]')", [ana]), /tu espacio personal|row-level security/i, 'ni lo crea por ella');
  eq((await saveHome([{ id: 'quick', size: 'large' }]))[0].owner_id, leo, 'Leo tiene el suyo');
  eq(await rows('select id from public.workspace_personal_tasks'), [], 'Leo no ve las tareas de Ana');
  eq(await rows('select id from public.workspace_personal_documents'), [], 'Leo no ve los documentos de Ana');
  eq(await rows('select id from public.workspace_personal_subjects'), [], 'Leo no ve las materias de Ana');
  eq(await rows("update public.workspace_personal_subjects set name = 'Mía' where id = $1 returning id", [bio.id]), [], 'ni las cambia');
  eq((await rows("insert into public.workspace_personal_subjects (name) values ('Biología') returning name"))[0].name, 'Biología', 'el mismo nombre en otra cuenta no choca');
  eq(await rows("update public.workspace_personal_tasks set title = 'Mío' where id = $1 returning id", [task.id]), []);
  eq(await rows('delete from public.workspace_personal_documents where id = $1 returning id', [doc.id]), []);
  await rejects(rows("insert into public.workspace_personal_tasks (title, document_id) values ('Ajena', $1)", [doc.id]), /no pertenece/i, 'no liga documentos ajenos');
  await rejects(rows("insert into public.workspace_personal_tasks (owner_id, title) values ($1, 'Para Ana')", [ana]), /tu espacio personal|row-level security/i, 'no crea en el espacio de otra persona');
  const [leoDoc] = await rows("insert into public.workspace_personal_documents (title) values ('Apuntes de Leo') returning id");

  await actor(ana);
  await rejects(rows('update public.workspace_personal_tasks set document_id = $2 where id = $1', [task.id, leoDoc.id]), /no pertenece/i);
  eq((await rows('select title from public.workspace_personal_documents order by title')).map(r => r.title), ['Ensayo · primer borrador']);

  // Borrar un documento deja la tarea, sin el enlace.
  await rows('delete from public.workspace_personal_documents where id = $1', [doc.id]);
  eq((await rows('select document_id from public.workspace_personal_tasks where id = $1', [task.id]))[0].document_id, null);
  await saveHome([{ id: 'quick', size: 'large' }], 'creative');
  eq(await rows('select space_kind, home from public.workspace_personal_preferences order by space_kind'), [
    { space_kind: 'creative', home: [{ id: 'quick', size: 'large' }] }, { space_kind: 'personal', home: layout },
  ], 'el inicio creativo no pisa el inicio personal');
  const [creativeDoc] = await rows("insert into public.workspace_personal_documents (title, space_kind) values ('Borrador de la obra', 'creative') returning id");
  await rejects(rows('update public.workspace_personal_tasks set document_id = $2 where id = $1', [task.id, creativeDoc.id]), /no pertenece/i, 'no vincula documentos de otro espacio');
  await rejects(rows("update public.workspace_personal_tasks set space_kind = 'creative' where id = $1", [task.id]), /no se puede cambiar/i, 'un pendiente no cambia de espacio por accidente');
  const [creativeTask] = await rows("insert into public.workspace_personal_tasks (title, space_kind, document_id) values ('Editar la obra', 'creative', $1) returning space_kind, document_id", [creativeDoc.id]);
  eq(creativeTask, { space_kind: 'creative', document_id: creativeDoc.id });

  // Sin sesión no hay acceso.
  await db.exec('reset role; set role anon');
  await rejects(rows('select id from public.workspace_personal_tasks'), /permission denied/i);
  await rejects(rows('select id from public.workspace_personal_documents'), /permission denied/i);
  await rejects(rows('select id from public.workspace_personal_subjects'), /permission denied/i);
  await rejects(rows('select home from public.workspace_personal_preferences'), /permission denied/i);

  // Límite por cuenta y borrado junto con la cuenta.
  await db.exec('reset role');
  await db.exec('alter table public.workspace_personal_documents disable trigger workspace_personal_documents_guard');
  await rows("insert into public.workspace_personal_documents (owner_id, title) select $1, 'Doc ' || g from generate_series(1, 999) g", [leo]);
  await db.exec('alter table public.workspace_personal_documents enable trigger workspace_personal_documents_guard');
  await actor(leo);
  await rejects(rows("insert into public.workspace_personal_documents (title) values ('Uno más')"), /límite de 1,000/i, 'límite de documentos');
  await db.exec('reset role');
  const [{ count }] = await rows('select count(*)::int as count from public.workspace_personal_documents where owner_id = $1', [leo]);
  eq(count, 1000);
  ok(/on delete cascade/i.test(await readFile(new URL('../supabase/migrations/20261208230000_workspace_personal_space.sql', import.meta.url), 'utf8')), 'se borra con la cuenta');
  await db.exec('alter table public.workspace_personal_subjects disable trigger workspace_personal_subjects_guard');
  await rows("insert into public.workspace_personal_subjects (owner_id, name) select $1, 'Materia ' || g from generate_series(1, 59) g", [leo]);
  await db.exec('alter table public.workspace_personal_subjects enable trigger workspace_personal_subjects_guard');
  await actor(leo);
  await rejects(rows("insert into public.workspace_personal_subjects (name) values ('Una más')"), /límite de 60/i, 'límite de materias');
  await db.exec('reset role');
  await rows('delete from public.workspace_personal_documents where owner_id = $1', [leo]);
  await rows('delete from public.workspace_personal_subjects where owner_id = $1', [leo]);
  console.log(`PASS: ${checks} comprobaciones del espacio personal: privado por cuenta, sin acceso a equipos, revisiones, calificaciones, materias con horario, límites y enlaces sólo entre lo propio.`);
  return checks;
}
