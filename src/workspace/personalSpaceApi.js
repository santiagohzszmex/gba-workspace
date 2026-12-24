// Workspace · Espacio personal: guardar y leer tareas y documentos propios.
// Dos versiones con la misma forma: la real (Supabase, protegida por RLS) y la de demostración (este navegador).
import { EMPTY_DOCUMENT } from './documentModel';
import { validColors } from './personalLook.mjs';
import { accountFileUrl, uploadAccountFile } from './mediaUpload.js';

const TASK_FIELDS = 'id,title,subject,notes,due_on,priority,done_at,grade,document_id,revision,created_at,updated_at';
const SUBJECT_FIELDS = 'id,name,kind,color,teacher,room,grade_scale,schedule,revision,created_at,updated_at';
const DOC_FIELDS = 'id,title,subject,revision,created_at,updated_at';
const TASK_EDITABLE = ['title', 'subject', 'notes', 'due_on', 'priority', 'done_at', 'grade', 'document_id'];
const SUBJECT_EDITABLE = ['name', 'kind', 'color', 'teacher', 'room', 'grade_scale', 'schedule'];
const DOC_EDITABLE = ['title', 'subject', 'content'];
const pick = (values, keys) => Object.fromEntries(Object.entries(values || {}).filter(([key]) => keys.includes(key)));

export class PersonalConflict extends Error {
  constructor() { super('Esto cambió en otra ventana o dispositivo. Actualizamos tu espacio para que no se pierda nada.'); this.code = 'conflict'; }
}
const friendly = error => {
  const text = String(error?.message || error || '');
  if (/límite de/i.test(text)) return new Error(text.replace(/^.*?(Llegaste)/, '$1'));
  if (/palette/i.test(text)) return new Error('No pudimos guardar tus colores. Vuelve a intentarlo.');
  if (/Revisa el inicio/i.test(text)) return new Error('No pudimos guardar tu inicio. Vuelve a intentarlo.');
  if (/Revisa el horario/i.test(text)) return new Error('Revisa el horario: cada clase necesita día, hora de inicio y hora de fin.');
  if (/duplicate|unique|23505/i.test(text)) return new Error('Ya tienes una materia o área con ese nombre.');
  if (/check constraint/i.test(text)) return new Error('Revisa los datos: el título no puede quedar vacío y los textos tienen un largo máximo.');
  if (/does not exist|schema cache|PGRST205/i.test(text)) return new Error('Tu espacio personal todavía no está disponible. Vuelve a intentarlo más tarde.');
  if (/fetch|network|Failed/i.test(text)) return new Error('Sin conexión. Tus cambios no se guardaron; vuelve a intentarlo.');
  return new Error('No pudimos guardar. Vuelve a intentarlo.');
};

// La base devuelve la calificación como número o texto según el cliente; la interfaz siempre la quiere como número.
const numericGrade = task => (task && task.grade != null ? { ...task, grade: Number(task.grade) } : task);

// Las fotos de las tareas («la del pizarrón») van privadas a Cloudflare R2; cada una lleva el mismo id que su tarea.
const PHOTO_KEY = 'mi-espacio';
const DESK_KEY = 'gba-workspace-home-desk';
const outline = home => JSON.stringify((home || []).map(item => [item.id, item.size]));

export function personalSpaceApi(client, space = 'personal', storage = globalThis.localStorage) {
  const inSpace = query => query.eq('space_kind', space);
  const valuesForSpace = (values, fields) => ({ ...pick(values, fields), space_kind: space });
  async function run(query) { const { data, error } = await query; if (error) throw friendly(error); return data; }
  async function update(table, fields, id, revision, changes) {
    const rows = await run(inSpace(client.from(table).update(changes).eq('id', id).eq('revision', revision)).select(fields));
    if (!rows?.length) throw new PersonalConflict();
    return rows[0];
  }
  // El lugar libre de cada widget necesita la migración 20261222180000. Mientras la base no lo acepte, la cuenta guarda
  // qué widgets, en qué orden y de qué tamaño, y este dispositivo recuerda el lugar exacto.
  const deskKey = `${DESK_KEY}:${space}`;
  const remember = home => { try { if (home) storage?.setItem(deskKey, JSON.stringify(home)); else storage?.removeItem(deskKey); } catch { /* sin almacenamiento */ } };
  function placed(home) {
    if (!Array.isArray(home)) return null;
    if (home.some(item => Number.isFinite(item?.x))) return home;
    try { const local = JSON.parse(storage?.getItem(deskKey) || 'null'); return Array.isArray(local) && outline(local) === outline(home) ? local : home; } catch { return home; }
  }
  const writeHome = async home => (await run(client.from('workspace_personal_preferences').upsert({ home: home ?? null, space_kind: space }, { onConflict: 'owner_id,space_kind' }).select('home').single()))?.home ?? null;
  // La columna de los colores necesita la migración 20261223200000. Si la base todavía no la tiene, el espacio abre igual.
  const preferencesRow = async () => {
    const read = fields => inSpace(client.from('workspace_personal_preferences').select(fields)).maybeSingle();
    const full = await read('home,palette');
    return full.error && /palette/i.test(full.error.message || '') ? run(read('home')) : run(full);
  };
  return {
    // Los colores del espacio ([] = los originales). No toca el acomodo del inicio.
    async savePalette(palette) {
      return validColors((await run(client.from('workspace_personal_preferences').upsert({ palette: validColors(palette), space_kind: space }, { onConflict: 'owner_id,space_kind' }).select('palette').single()))?.palette);
    },
    async photos() {
      const { data, error } = await client.from('workspace_artist_files').select('id').eq('space_key', PHOTO_KEY);
      if (error) return {};
      const urls = await Promise.all((data || []).map(async row => [row.id, await accountFileUrl(client, row.id).catch(() => null)]));
      return Object.fromEntries(urls.filter(([, url]) => url));
    },
    addPhoto: (task, file) => uploadAccountFile(client, PHOTO_KEY, { id: task.id, file }),
    async load() {
      const [tasks, documents, subjects, preferences] = await Promise.all([
        run(inSpace(client.from('workspace_personal_tasks').select(TASK_FIELDS)).order('created_at', { ascending: false })),
        run(inSpace(client.from('workspace_personal_documents').select(DOC_FIELDS)).order('updated_at', { ascending: false })),
        run(inSpace(client.from('workspace_personal_subjects').select(SUBJECT_FIELDS)).order('name')),
        preferencesRow()
      ]);
      // home: el inicio con widgets de la cuenta (null = el original).
      return { tasks: (tasks || []).map(numericGrade), documents: documents || [], subjects: subjects || [], home: placed(preferences?.home), palette: validColors(preferences?.palette) };
    },
    // Una fila por cuenta y espacio. La base pone el dueño.
    async saveHome(home) {
      try { const saved = await writeHome(home); remember(null); return saved; }
      catch (error) {
        if (!Array.isArray(home) || !home.some(item => Number.isFinite(item?.x))) throw error;
        await writeHome(home.map(({ id, size }) => ({ id, size }))); remember(home); return home;
      }
    },
    createSubject: values => run(client.from('workspace_personal_subjects').insert(valuesForSpace(values, SUBJECT_EDITABLE)).select(SUBJECT_FIELDS).single()),
    updateSubject: (subject, changes) => update('workspace_personal_subjects', SUBJECT_FIELDS, subject.id, subject.revision, pick(changes, SUBJECT_EDITABLE)),
    deleteSubject: async subject => { await run(inSpace(client.from('workspace_personal_subjects').delete().eq('id', subject.id))); },
    createTask: async values => numericGrade(await run(client.from('workspace_personal_tasks').insert(valuesForSpace(values, TASK_EDITABLE)).select(TASK_FIELDS).single())),
    updateTask: async (task, changes) => numericGrade(await update('workspace_personal_tasks', TASK_FIELDS, task.id, task.revision, pick(changes, TASK_EDITABLE))),
    deleteTask: async task => { await run(inSpace(client.from('workspace_personal_tasks').delete().eq('id', task.id))); },
    createDocument: values => run(client.from('workspace_personal_documents').insert(valuesForSpace(values, DOC_EDITABLE)).select(`${DOC_FIELDS},content`).single()),
    openDocument: id => run(inSpace(client.from('workspace_personal_documents').select(`${DOC_FIELDS},content`).eq('id', id)).single()),
    updateDocument: (doc, changes) => update('workspace_personal_documents', `${DOC_FIELDS},content`, doc.id, doc.revision, pick(changes, DOC_EDITABLE)),
    deleteDocument: async doc => { await run(inSpace(client.from('workspace_personal_documents').delete().eq('id', doc.id))); }
  };
}

// Mismas reglas que la base para la demostración.
function checkSubject(subject, others) {
  subject.name = String(subject.name || '').trim(); subject.teacher = String(subject.teacher || '').trim(); subject.room = String(subject.room || '').trim();
  if (!subject.name) throw new Error('Ponle un nombre.');
  if (!['materia', 'trabajo', 'actividad', 'personal'].includes(subject.kind)) throw new Error('Elige qué tipo de área es.');
  if (others.some(row => row.name.trim().toLowerCase() === subject.name.toLowerCase())) throw new Error('Ya tienes una materia o área con ese nombre.');
  const time = /^([01]\d|2[0-3]):[0-5]\d$/;
  if (!Array.isArray(subject.schedule) || subject.schedule.length > 21 || subject.schedule.some(slot => !Number.isInteger(slot.day) || slot.day < 1 || slot.day > 7 || !time.test(slot.start) || !time.test(slot.end) || slot.start >= slot.end))
    throw new Error('Revisa el horario: cada clase necesita día, hora de inicio y hora de fin.');
}

// Demostración: mismo comportamiento (revisiones, enlaces y borrado) guardado sólo en este navegador.
export function demoPersonalSpaceApi(storage, key, seed = () => ({ tasks: [], documents: [], subjects: [] })) {
  const read = () => { let value; try { value = JSON.parse(storage?.getItem(key) || 'null') || seed(); } catch { value = seed(); } return { subjects: [], ...value }; };
  let state = read();
  const save = () => { try { storage?.setItem(key, JSON.stringify(state)); } catch { /* sin almacenamiento: sigue en memoria */ } };
  const now = () => new Date().toISOString();
  const id = () => (globalThis.crypto?.randomUUID?.() || `demo-${Date.now()}-${Math.random().toString(16).slice(2)}`);
  const strip = ({ content, ...doc }) => doc;
  function change(list, item, changes, keys) {
    const index = state[list].findIndex(row => row.id === item.id);
    if (index < 0 || state[list][index].revision !== item.revision) throw new PersonalConflict();
    const next = { ...state[list][index], ...pick(changes, keys), revision: item.revision + 1, updated_at: now() };
    if ('title' in changes && list === 'tasks' && !String(next.title).trim()) throw new Error('El título no puede quedar vacío.');
    if (list === 'tasks' && next.grade != null && !(Number(next.grade) >= 0 && Number(next.grade) <= 100)) throw new Error('La calificación va de 0 a 100.');
    state = { ...state, [list]: state[list].map((row, i) => (i === index ? next : row)) }; save();
    return next;
  }
  const pictures = {};
  return {
    async photos() { return { ...pictures }; },
    async addPhoto(task, file) { pictures[task.id] = URL.createObjectURL(file); return pictures[task.id]; },
    async load() { state = read(); return { tasks: state.tasks.map(t => ({ ...t })), documents: state.documents.map(strip), subjects: state.subjects.map(s => ({ ...s })), home: Array.isArray(state.home) ? state.home.map(w => ({ ...w })) : null, palette: validColors(state.palette) }; },
    async savePalette(palette) { state = { ...state, palette: validColors(palette) }; save(); return state.palette; },
    async saveHome(home) { state = { ...state, home: home ?? null }; save(); return state.home; },
    async createSubject(values) {
      const subject = { id: id(), name: '', kind: 'materia', color: 'carmin', teacher: '', room: '', grade_scale: 10, schedule: [], ...pick(values, SUBJECT_EDITABLE), revision: 1, created_at: now(), updated_at: now() };
      checkSubject(subject, state.subjects);
      state = { ...state, subjects: [...state.subjects, subject].sort((a, b) => a.name.localeCompare(b.name, 'es')) }; save(); return { ...subject };
    },
    async updateSubject(subject, changes) {
      const next = { ...subject, ...pick(changes, SUBJECT_EDITABLE) };
      checkSubject(next, state.subjects.filter(row => row.id !== subject.id));
      return change('subjects', subject, { ...changes, name: next.name }, SUBJECT_EDITABLE);
    },
    async deleteSubject(subject) { state = { ...state, subjects: state.subjects.filter(row => row.id !== subject.id) }; save(); },
    async createTask(values) {
      const title = String(values.title || '').trim();
      if (!title) throw new Error('El título no puede quedar vacío.');
      const task = { id: id(), title, subject: '', notes: '', due_on: null, priority: 'normal', done_at: null, grade: null, document_id: null, ...pick(values, TASK_EDITABLE), revision: 1, created_at: now(), updated_at: now() };
      task.title = title; state = { ...state, tasks: [task, ...state.tasks] }; save(); return { ...task };
    },
    async updateTask(task, changes) { return change('tasks', task, changes, TASK_EDITABLE); },
    async deleteTask(task) { state = { ...state, tasks: state.tasks.filter(row => row.id !== task.id) }; save(); },
    async createDocument(values) {
      const doc = { id: id(), title: '', subject: '', content: EMPTY_DOCUMENT, ...pick(values, DOC_EDITABLE), revision: 1, created_at: now(), updated_at: now() };
      state = { ...state, documents: [doc, ...state.documents] }; save(); return { ...doc };
    },
    async openDocument(docId) { const doc = state.documents.find(row => row.id === docId); if (!doc) throw new Error('Este documento ya no existe.'); return { ...doc }; },
    async updateDocument(doc, changes) { return change('documents', doc, changes, DOC_EDITABLE); },
    async deleteDocument(doc) {
      state = { ...state, tasks: state.tasks.map(task => (task.document_id === doc.id ? { ...task, document_id: null } : task)), documents: state.documents.filter(row => row.id !== doc.id) }; save();
    }
  };
}

// Datos de ejemplo para la demostración local (?workspace-preview=1). Nunca se usan con una sesión real.
export function personalDemoSeed(todayIso) {
  const base = new Date(`${todayIso}T12:00:00Z`);
  const day = offset => new Date(base.getTime() + offset * 86400000).toISOString().slice(0, 10);
  const at = new Date().toISOString(), before = new Date(Date.now() - 3 * 86400000).toISOString();
  const doc = (id, title, subject, text) => ({ id, owner_id: 'demo', title, subject, revision: 1, created_at: at, updated_at: at,
    content: { type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] } });
  const task = (id, title, subject, offset, priority = 'normal', extra = {}) => ({ id, owner_id: 'demo', title, subject, notes: '', due_on: offset == null ? null : day(offset), priority, done_at: null, grade: null, document_id: null, revision: 1, created_at: before, updated_at: before, ...extra });
  const subject = (id, name, color, teacher, room, schedule, kind = 'materia') => ({ id, owner_id: 'demo', name, kind, color, grade_scale: 10, teacher, room, revision: 1, created_at: at, updated_at: at,
    schedule: schedule.map(([d, start, end]) => ({ day: d, start, end })) });
  return {
    subjects: [
      subject('demo-subject-1', 'Biología', 'jade', 'Mtra. Ruiz', 'Lab. 2', [[1, '08:00', '09:30'], [3, '08:00', '09:30']]),
      subject('demo-subject-5', 'Futbol', 'oro', '', 'Cancha 1', [[2, '17:00', '18:30'], [4, '17:00', '18:30']], 'actividad'),
      subject('demo-subject-2', 'Historia', 'tierra', 'Prof. Álvarez', 'A-12', [[2, '10:00', '11:00'], [4, '10:00', '11:00']]),
      subject('demo-subject-3', 'Literatura', 'ciruela', 'Mtra. Pineda', 'A-08', [[1, '11:00', '12:30'], [5, '09:00', '10:30']]),
      subject('demo-subject-4', 'Matemáticas', 'anil', 'Prof. Cano', 'B-03', [[1, '12:30', '14:00'], [2, '12:30', '14:00'], [3, '12:30', '14:00'], [4, '12:30', '14:00'], [5, '12:30', '14:00']])
    ],
    documents: [
      doc('demo-doc-1', 'Ensayo: la ciudad y la memoria', 'Literatura', 'Las calles guardan lo que la gente olvida. Mi abuela todavía da direcciones con tiendas que cerraron hace veinte años, y todos le entendemos. Por eso'),
      doc('demo-doc-2', 'Apuntes de fotosíntesis', 'Biología', 'Fase luminosa y ciclo de Calvin. Repasar antes del examen.')
    ],
    tasks: [
      task('demo-task-1', 'Ensayo: la ciudad y la memoria', 'Literatura', 6, 'high', { document_id: 'demo-doc-1', notes: 'Mínimo 3 cuartillas, con bibliografía.' }),
      task('demo-task-2', 'Leer el capítulo 4', 'Historia', 1),
      task('demo-task-3', 'Examen de biología', 'Biología', 3, 'urgent'),
      task('demo-task-4', 'Ejercicios de la página 52', 'Matemáticas', 0),
      task('demo-task-5', 'Buscar tema para el proyecto final', '', null, 'low'),
      task('demo-task-6', 'Imprimir la credencial', '', -3, 'normal', { done_at: at }),
      task('demo-task-7', 'Cuestionario del tema 2', 'Biología', -6, 'normal', { done_at: at, grade: 9 }),
      task('demo-task-11', 'Reseña de «Aura»', 'Literatura', -5, 'normal', { done_at: at, grade: 9.2 }),
      task('demo-task-8', 'Reporte de práctica', 'Biología', -9, 'normal', { done_at: at, grade: 8.5 }),
      task('demo-task-9', 'Línea del tiempo', 'Historia', -4, 'normal', { done_at: at, grade: 10 }),
      task('demo-task-10', 'Problemas de fracciones', 'Matemáticas', -2, 'normal', { done_at: at, grade: 7.8 })
    ]
  };
}
