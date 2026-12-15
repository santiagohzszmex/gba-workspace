import { locale, tr } from './i18n.mjs';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Check, ChevronRight, Circle, CheckCircle2, FileText, Flag, Plus, Search, Trash2, X } from 'lucide-react';
import { DocumentContext } from './DocumentContext';
import PersonalDocument from './PersonalDocument';
import EditionCalendar from './EditionCalendar.jsx';
import { calendarDate, calendarDay } from './calendarModel.mjs';
import { mexicoInstant } from './deadlines.mjs';
import { PRIORITIES } from './gimgModel';
import { artistExample, tourForProfile } from './onboardingModel.mjs';
import { PERSONAL_SECTIONS, areasLabel, currentClass, hasGrades, homeCounts, kindOf, normalizeHome, subjectStats, widgetsAvailable, dateFromDay, gradeText, groupTasks, mexicoMinutes, nextClassDay, personalSummary, quickTask, searchPersonal, subjectByName, subjectsOf, withDay, normalize } from './personalModel.mjs';
import { SubjectSetup, SubjectsSection, TodayClasses, subjectStyle } from './PersonalSubjects.jsx';
import PersonalHome from './PersonalHome.jsx';
import './spacesWorkspacePreview.css';
import './personalSpace.css';
import { BRAND } from './brand.mjs';
import { Modal } from './ArtistSections';
import { SpaceSettingsButton } from './WorkspaceNavigation';
import { PROFILES } from './onboardingModel.mjs';

// Workspace · Espacio personal real: tareas, documentos (con el editor de Workspace) y calendario de cada persona.
const shortDate = () => new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const longDate = () => new Intl.DateTimeFormat(locale(), { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const monthShort = () => new Intl.DateTimeFormat(locale(), { month: 'short', timeZone: 'UTC' });
const editedFormat = () => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dayLabel = (day, today) => day === today ? tr("Hoy") : day === today + 1 ? tr("Mañana") : day === today - 1 ? tr('Ayer') : shortDate().format(calendarDate(day)).replaceAll('.', '');
const personalContext = { actorId: '', gateway: '', originals: {}, candidates: async () => [] };

function DateTile({ day }) {
  return <time className="gw-spaces-date" dateTime={dateFromDay(day)} aria-hidden="true"><strong>{calendarDate(day).getUTCDate()}</strong><span>{monthShort().format(calendarDate(day)).replaceAll('.', '')}</span></time>;
}
function PriorityBadge({ priority }) {
  if (!priority || priority === 'normal') return null;
  return <span className="gw-task-priority" data-priority={priority}><Flag size={12} aria-hidden="true" /><span className="gw-sr-only">{tr("Prioridad")} </span>{tr(PRIORITIES[priority])}</span>;
}

// Registro rápido: una línea que entiende «#materia», fechas como «viernes» o «el 15» y «!»;
// debajo, botones para elegir materia y fecha sin escribir. Después de agregar, el cursor se queda listo para otra.
export function QuickAdd({ onAdd, busy, autoFocus = false, today, registered = [], defaultSubject = '', initialText = '', now }) {
  const [text, setText] = useState(initialText);
  const [pick, setPick] = useState({});
  const [open, setOpen] = useState(false);
  const input = useRef(null), wrap = useRef(null);
  // Si estás en clase (o acabas de salir), la materia viene puesta; se cambia con un toque o con «#».
  const inClass = currentClass(registered, today, mexicoMinutes(now || new Date()));
  const parsed = quickTask(text, today, registered, { fallbackSubject: pick.subject ?? (defaultSubject || inClass?.name || '') });
  const auto = pick.subject === undefined && !parsed.subject && !defaultSubject && inClass ? inClass.name : '';
  const subject = pick.subject ?? parsed.subject ?? (defaultSubject || auto);
  const subjectRow = subjectByName(registered, subject);
  // «clase de ahora» para una materia; para un entrenamiento o un turno de trabajo, sólo «ahora».
  const nowLabel = kindOf(inClass) === 'materia' ? tr("clase de ahora") : 'ahora';
  const nextClass = nextClassDay(subjectRow, today);
  const day = 'day' in pick ? (pick.day === 'next' ? nextClass : pick.day) : parsed.day;
  const priority = pick.priority ?? parsed.priority ?? 'normal';
  const title = parsed.title;
  const choose = changes => { setPick(current => ({ ...current, ...changes })); input.current?.focus(); };
  const nextPressed = pick.day === 'next' || (!('day' in pick) && Boolean(parsed.nextClass));
  const dateChip = (label, value, hint) => {
    const pressed = value === 'next' ? nextPressed : day === value && !nextPressed;
    return <button type="button" key={label} aria-pressed={pressed} onClick={() => choose(pressed ? { day: null } : { day: value })}>{label}{hint && <small>{hint}</small>}</button>;
  };
  async function submit(event) {
    event.preventDefault();
    if (!title || busy) return;
    if (await onAdd({ title, day, subject, priority })) { setText(''); setPick({}); input.current?.focus(); }
  }
  return <div className="gw-ps-quick-wrap" ref={wrap} data-open={open || text ? 'true' : undefined}
    onFocus={() => setOpen(true)} onBlur={event => { if (!wrap.current?.contains(event.relatedTarget)) setOpen(false); }}>
    <form className="gw-ps-quick" onSubmit={submit} aria-label={tr("Agregar una tarea")}>
      <Plus size={18} aria-hidden="true" />
      <input ref={input} value={text} onChange={event => setText(event.target.value)} maxLength={200} autoFocus={autoFocus} placeholder={tr("Agrega una tarea… ej. «Ejercicios pág. 52 #mate viernes»")} aria-label={tr("Nueva tarea")} aria-describedby="gw-ps-quick-preview" />
      <button type="submit" disabled={!title || busy}>{tr("Agregar")}</button>
    </form>
    {(open || text) && <div className="gw-ps-quick-tools">
      {registered.length > 0 && <div className="gw-ps-chips" role="group" aria-label={tr("Materia")}>{registered.map(item => {
        const on = normalize(subject) === normalize(item.name);
        return <button type="button" key={item.id} aria-pressed={on} style={subjectStyle(item.color)} onClick={() => choose({ subject: on ? '' : item.name })}><i aria-hidden="true" />{item.name}{on && auto && <small>{nowLabel}</small>}</button>;
      })}</div>}
      <div className="gw-ps-chips" role="group" aria-label={tr("Fecha y prioridad")}>
        {dateChip(tr("Hoy"), today)}{dateChip(tr("Mañana"), today + 1)}
        {nextClass != null && dateChip(tr("Próxima clase"), 'next', dayLabel(nextClass, today))}
        <label className="gw-ps-chip-date" data-pressed={day != null && !nextPressed && ![today, today + 1].includes(day) ? 'true' : undefined}>
          {day != null && !nextPressed && ![today, today + 1].includes(day) ? dayLabel(day, today) : tr("Otra fecha")}
          <input type="date" value={day != null ? dateFromDay(day) : ''} onChange={event => choose({ day: event.target.value ? dayFromIso(event.target.value) : null })} aria-label={tr("Elegir otra fecha")} /></label>
        <button type="button" className="gw-ps-chip-priority" aria-pressed={priority !== 'normal'} onClick={() => choose({ priority: priority === 'normal' ? 'high' : 'normal' })}><Flag size={12} aria-hidden="true" />{tr("Importante")}</button>
      </div>
      <p className="gw-ps-quick-preview" id="gw-ps-quick-preview" aria-live="polite">{title
        ? <>Se agrega <strong>{title}</strong>{[subject && (auto ? `${subject} (${nowLabel})` : subject), day != null ? dayLabel(day, today) : tr("sin fecha"), priority !== 'normal' ? QUICK_PRIORITY[priority] : null].filter(Boolean).map(part => <span key={part}> · {part}</span>)}</>
        : <>{tr("Escribe")} <kbd>#</kbd> y tu materia, una fecha como «viernes», «el 15» o «próxima clase», y <kbd>!</kbd> si es importante.</>}</p>
      {parsed.needsSchedule && !pick.day && <p className="gw-ps-quick-warn">{subject ? `«${subject}» todavía no tiene horario` : 'Elige una materia con horario'} para usar «próxima clase».</p>}
    </div>}
  </div>;
}
const dayFromIso = iso => calendarDay(iso);
const QUICK_PRIORITY = { low: 'Baja', high: 'Importante', urgent: 'Urgente' };

function TaskRow({ task, today, onToggle, onOpen, active, registered = [] }) {
  const subjectRow = subjectByName(registered, task.subject);
  const late = !task.done_at && task.day != null && task.day < today;
  return <li className="gw-ps-task" data-done={task.done_at ? 'true' : undefined} data-active={active || undefined}>
    <button type="button" className="gw-ps-check" aria-label={task.done_at ? `Volver a pendientes: ${task.title}` : `Marcar como lista: ${task.title}`} aria-pressed={Boolean(task.done_at)} onClick={() => onToggle(task)}>
      {task.done_at ? <CheckCircle2 size={20} aria-hidden="true" /> : <Circle size={20} aria-hidden="true" />}
    </button>
    <button type="button" className="gw-ps-task-open" onClick={() => onOpen(task)}>
      <span className="gw-ps-task-title">{task.title}</span>
      <span className="gw-ps-task-meta">
        {task.subject && <span className="gw-ps-task-subject" style={subjectRow ? subjectStyle(subjectRow.color) : undefined}><i aria-hidden="true" />{task.subject}</span>}
        {task.day != null && <span data-late={late || undefined}>{late ? `Vencida · ${dayLabel(task.day, today)}` : dayLabel(task.day, today)}</span>}
        {task.document_id && <span><FileText size={12} aria-hidden="true" />{tr("Documento")}</span>}
        <PriorityBadge priority={task.priority} />
        {task.grade != null && <span className="gw-ps-grade">{tr("Calificación")} {gradeText(task.grade, subjectRow?.grade_scale || 10)}</span>}
      </span>
    </button>
  </li>;
}

function TaskDetail({ task, registered = [], today, busy, onSave, onToggle, onDocument, onDelete, onClose }) {
  const initial = () => ({ title: task.title, subject: task.subject || '', notes: task.notes || '', due_on: task.due_on || '', priority: task.priority || 'normal', grade: task.grade == null ? '' : String(task.grade) });
  const [draft, setDraft] = useState(initial);
  const [confirm, setConfirm] = useState(false);
  useEffect(() => { setDraft(initial()); setConfirm(false); }, [task.id, task.revision]);
  const area = subjectByName(registered, draft.subject);
  const scale = area?.grade_scale || 10;
  // La calificación sólo aparece en materias (o si la tarea ya tiene una, o no tiene área registrada).
  const showGrade = !area || hasGrades(area) || task.grade != null;
  const grade = draft.grade === '' ? null : Number(draft.grade);
  const gradeOk = grade == null || (Number.isFinite(grade) && grade >= 0 && grade <= scale);
  const changed = draft.title.trim() !== task.title || draft.subject.trim() !== (task.subject || '') || draft.notes !== (task.notes || '') || (draft.due_on || null) !== (task.due_on || null) || draft.priority !== (task.priority || 'normal') || grade !== (task.grade ?? null);
  const set = key => event => setDraft(current => ({ ...current, [key]: event.target.value }));
  return <aside className="gw-ps-detail" aria-label={`Tarea: ${task.title}`}>
    <div className="gw-ps-detail-head"><button type="button" className="gw-edu-text-button" onClick={() => onToggle(task)}>{task.done_at ? <><Circle size={16} aria-hidden="true" />{tr("Volver a pendientes")}</> : <><Check size={16} aria-hidden="true" />{tr("Marcar como lista")}</>}</button>
      <button type="button" className="gw-ps-icon" aria-label={tr("Cerrar la tarea")} onClick={onClose}><X size={18} aria-hidden="true" /></button></div>
    <form onSubmit={event => { event.preventDefault(); if (changed && gradeOk && draft.title.trim()) onSave(task, { ...draft, title: draft.title.trim(), subject: draft.subject.trim(), due_on: draft.due_on || null, grade: grade == null ? null : Math.round(grade * 100) / 100 }); }}>
      <label className="gw-ps-detail-title"><span className="gw-sr-only">{tr("Título")}</span><input value={draft.title} onChange={set('title')} maxLength={160} required /></label>
      <div className="gw-ps-fields">
        <label>{tr("Fecha")}<input type="date" value={draft.due_on} onChange={set('due_on')} /></label>
        <label>{tr("Materia o área")}<input value={draft.subject} onChange={set('subject')} maxLength={80} list="gw-ps-subjects" placeholder={tr("Opcional")} /></label>
      </div>
      {draft.due_on === '' && <div className="gw-ps-date-shortcuts" role="group" aria-label={tr("Fechas rápidas")}>{[[tr("Hoy"), 0], [tr("Mañana"), 1], [tr("En una semana"), 7]].map(([label, offset]) => <button type="button" key={label} onClick={() => setDraft(current => ({ ...current, due_on: dateFromDay(today + offset) }))}>{tr(label)}</button>)}</div>}
      <fieldset className="gw-ps-priority"><legend>{tr("Prioridad")}</legend>{Object.entries(PRIORITIES).map(([key, label]) => <label key={key} data-priority={key}><input type="radio" name="gw-ps-priority" value={key} checked={draft.priority === key} onChange={set('priority')} className="gw-sr-only" /><span>{label}</span></label>)}</fieldset>
      {showGrade && <label className="gw-ps-grade-field">{tr("Calificación")}<span><input type="number" inputMode="decimal" min="0" max={scale} step="0.1" value={draft.grade} onChange={set('grade')} placeholder="—" aria-invalid={!gradeOk || undefined} /><span>de {scale}</span></span></label>}
      {!gradeOk && <p className="gw-ps-field-error" role="alert">La calificación va de 0 a {scale}.</p>}
      <label>{tr("Notas")}<textarea value={draft.notes} onChange={set('notes')} rows={4} maxLength={4000} placeholder={tr("Indicaciones, ideas o cosas por revisar")} /></label>
      <div className="gw-ps-detail-actions">
        <button type="button" className="gw-edu-text-button" onClick={() => onDocument(task)} disabled={busy}><FileText size={16} aria-hidden="true" />{task.document_id ? tr("Abrir su documento") : tr("Escribir un documento")}</button>
        <button type="submit" className="gw-edu-primary" disabled={!changed || !gradeOk || !draft.title.trim() || busy}>{tr("Guardar cambios")}</button>
      </div>
    </form>
    <div className="gw-ps-danger">{confirm ? <><span>{tr("¿Eliminar esta tarea? No se puede deshacer.")}</span><button type="button" onClick={() => setConfirm(false)}>{tr("Cancelar")}</button><button type="button" className="gw-ps-delete" disabled={busy} onClick={() => onDelete(task)}>{tr("Eliminar")}</button></>
      : <button type="button" className="gw-ps-delete-link" onClick={() => setConfirm(true)}><Trash2 size={14} aria-hidden="true" />{tr("Eliminar tarea")}</button>}</div>
    <p className="gw-ps-edited">{tr("Último cambio:")} {editedFormat().format(new Date(task.updated_at || Date.now()))}</p>
  </aside>;
}

function DocumentEditor({ api, docId, onSaved, onBack, onDeleted, notify }) {
  const [doc, setDoc] = useState(null);
  const [status, setStatus] = useState("Abriendo…");
  const [confirm, setConfirm] = useState(false);
  const [mount, setMount] = useState(0);
  const current = useRef(null), pending = useRef({}), timer = useRef(null), saving = useRef(null);
  useEffect(() => { let alive = true; api.openDocument(docId).then(row => { if (alive) { current.current = row; setDoc(row); setStatus("Guardado"); } }).catch(error => { if (alive) { notify(error.message); onBack(); } }); return () => { alive = false; }; }, [docId]);
  const flush = useCallback(async () => {
    clearTimeout(timer.current);
    if (saving.current) { await saving.current; }
    const changes = pending.current;
    if (!Object.keys(changes).length || !current.current) return;
    pending.current = {};
    setStatus("Guardando…");
    saving.current = api.updateDocument(current.current, changes).then(row => {
      current.current = { ...current.current, ...row };
      setStatus(Object.keys(pending.current).length ? "Guardando…" : "Guardado");
      onSaved({ ...row, content: undefined });
    }).catch(async error => {
      if (error.code === 'conflict') {
        const fresh = await api.openDocument(current.current.id).catch(() => null);
        if (fresh) { current.current = fresh; setDoc(fresh); setMount(value => value + 1); }
        notify(error.message); setStatus("Guardado");
      } else { pending.current = { ...changes, ...pending.current }; setStatus("No se guardó · vuelve a intentarlo"); notify(error.message); }
    }).finally(() => { saving.current = null; });
    await saving.current;
  }, [api]);
  useEffect(() => () => { clearTimeout(timer.current); void flush(); }, [flush]);
  function change(changes) {
    pending.current = { ...pending.current, ...changes };
    setDoc(currentDoc => ({ ...currentDoc, ...(changes.title !== undefined ? { title: changes.title } : {}) }));
    setStatus("Cambios sin guardar");
    clearTimeout(timer.current);
    timer.current = setTimeout(() => void flush(), 900);
  }
  async function back() { await flush(); onBack(); }
  async function remove() { clearTimeout(timer.current); pending.current = {}; try { await api.deleteDocument(current.current); onDeleted(current.current); } catch (error) { notify(error.message); } }
  if (!doc) return <p className="gw-edu-empty" role="status">{tr(status)}</p>;
  return <div className="gw-ps-doc">
    <div className="gw-ps-doc-bar"><span className="gw-ps-save" role="status" data-state={status === 'Guardado' ? 'ok' : status.startsWith("No") ? 'error' : undefined}>{tr(status)}</span>
      <label className="gw-ps-doc-subject">{tr("Materia o área")}<input defaultValue={doc.subject || ''} maxLength={80} list="gw-ps-subjects" placeholder={tr("Opcional")} onChange={event => change({ subject: event.target.value.trim() })} /></label>
      {confirm ? <span className="gw-ps-danger"><span>{tr("¿Eliminar este documento?")}</span><button type="button" onClick={() => setConfirm(false)}>{tr("Cancelar")}</button><button type="button" className="gw-ps-delete" onClick={remove}>{tr("Eliminar")}</button></span>
        : <button type="button" className="gw-ps-delete-link" onClick={() => setConfirm(true)}><Trash2 size={14} aria-hidden="true" />{tr("Eliminar")}</button>}
    </div>
    <DocumentContext.Provider value={personalContext}><PersonalDocument key={`${doc.id}:${mount}`} document={{ ...doc, title: doc.title || '' }} onBack={back} onChange={change} /></DocumentContext.Provider>
  </div>;
}

export default function PersonalSpace({ api, name, previewMode = false, hasTeam = true, profile = '', artist, launch = null, onTeam, settings = true }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [today] = useState(() => calendarDay(new Date()));
  const [tasks, setTasks] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [registered, setRegistered] = useState([]);
  // Lo que llegó del acceso directo o de «Compartir» se usa una sola vez.
  const [pendingLaunch, setPendingLaunch] = useState(launch);
  const [editingSubject, setEditingSubject] = useState(null);
  const setupKey = `gw-ps-setup-skip:${name || 'cuenta'}`;
  const [setupSkipped, setSetupSkipped] = useState(() => { try { return globalThis.localStorage?.getItem(setupKey) === '1'; } catch { return false; } });
  const [state, setState] = useState('loading');
  const [section, setSection] = useState('home');
  const [openTask, setOpenTask] = useState('');
  const [openDoc, setOpenDoc] = useState('');
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const searchInput = useRef(null);
  // Inicio personalizable: qué widgets, en qué orden y de qué tamaño. Se guarda en la cuenta, así se ve igual en
  // todos tus dispositivos. Los guardados van en fila para que el último cambio sea el que queda.
  const [home, setHome] = useState(() => normalizeHome(null));
  const savingHome = useRef(Promise.resolve());
  function saveHome(next, original = false) {
    setHome(next);
    savingHome.current = savingHome.current.then(() => api.saveHome(original ? null : next)).catch(error => setNotice(error.message));
  }

  const load = useCallback(async () => {
    try { const data = await api.load(); setTasks(data.tasks.map(withDay)); setDocuments(data.documents); setRegistered(data.subjects || []); setHome(normalizeHome(data.home)); setState('ready'); }
    catch (error) { setNotice(error.message); setState('error'); }
  }, [api]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!notice) return; const t = setTimeout(() => setNotice(''), 6000); return () => clearTimeout(t); }, [notice]);
  useEffect(() => {
    // ⌘K / Ctrl K busca; «N» (fuera de un campo de texto) lleva directo a anotar una tarea.
    const key = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchInput.current?.focus(); return; }
      const target = event.target, typing = target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName || '');
      if (event.key.toLowerCase() !== 'n' || event.metaKey || event.ctrlKey || event.altKey || typing) return;
      event.preventDefault();
      const input = document.querySelector('.gw-ps-quick-wrap input');
      if (input) { input.focus(); return; }
      setQuery(''); setOpenDoc(''); setOpenTask(''); setSection('tasks');
      setTimeout(() => document.querySelector('.gw-ps-quick-wrap input')?.focus(), 0);
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);

  const subjects = useMemo(() => { const names = [...registered.map(item => item.name), ...subjectsOf(tasks, documents)]; return names.filter((item, i) => names.findIndex(other => normalize(other) === normalize(item)) === i).sort((a, b) => a.localeCompare(b, 'es')); }, [registered, tasks, documents]);
  const school = ['student', 'teacher'].includes(profile);
  // «Materias» para la escuela; en cuanto hay trabajo, deportes o algo personal, «Áreas».
  const areas = areasLabel(registered, school);
  // «Áreas» siempre a la vista: sin perfil escolar también se crean (trabajo, deporte, algo personal).
  const sections = Object.entries({ ...PERSONAL_SECTIONS, subjects: areas });
  const summary = useMemo(() => personalSummary(tasks, documents, today), [tasks, documents, today]);
  const results = useMemo(() => searchPersonal(query, tasks, documents), [query, tasks, documents]);
  const bySubject = list => subject ? list.filter(item => normalize(item.subject) === normalize(subject)) : list;
  const task = tasks.find(item => item.id === openTask);

  async function act(work) {
    setBusy(true);
    try { return await work(); }
    catch (error) { setNotice(error.message); if (error.code === 'conflict') await load(); return null; }
    finally { setBusy(false); }
  }
  const replaceTask = row => setTasks(list => list.map(item => item.id === row.id ? withDay(row) : item));
  async function addTask({ title, day, subject: taskSubject = '', priority = 'normal' }) {
    const row = await act(() => api.createTask({ title, due_on: dateFromDay(day), subject: taskSubject, priority }));
    if (row) { setPendingLaunch(null); setTasks(list => [withDay(row), ...list]); setNotice(`Tarea agregada${taskSubject ? ` a ${taskSubject}` : ''}${day != null ? ` para ${dayLabel(day, today).toLowerCase()}` : ''}.`); }
    return Boolean(row);
  }
  // Materias: crear, cambiar (si cambia el nombre, sus tareas y documentos lo siguen) y eliminar.
  const sortSubjects = list => [...list].sort((a, b) => a.name.localeCompare(b.name, 'es'));
  async function createSubject(values) { const row = await act(() => api.createSubject(values)); if (row) { setRegistered(list => sortSubjects([...list, row])); setNotice(`Agregaste ${row.name}.`); } return Boolean(row); }
  async function updateSubject(item, values) {
    const row = await act(() => api.updateSubject(item, values));
    if (!row) return false;
    setRegistered(list => sortSubjects(list.map(other => other.id === row.id ? row : other)));
    if (normalize(row.name) !== normalize(item.name) || row.name !== item.name) {
      for (const taskRow of tasks.filter(t => normalize(t.subject) === normalize(item.name))) { const next = await act(() => api.updateTask(taskRow, { subject: row.name })); if (next) replaceTask(next); }
      for (const doc of documents.filter(d => normalize(d.subject) === normalize(item.name))) { const next = await act(() => api.updateDocument(doc, { subject: row.name })); if (next) setDocuments(list => list.map(d => d.id === next.id ? { ...d, ...next, content: undefined } : d)); }
      if (normalize(subject) === normalize(item.name)) setSubject(row.name);
    }
    setNotice(tr("Cambios guardados."));
    return true;
  }
  async function deleteSubject(item) { const ok = await act(async () => { await api.deleteSubject(item); return true; }); if (ok) { setRegistered(list => list.filter(other => other.id !== item.id)); setNotice(`Eliminaste ${item.name}. Sus tareas se quedan.`); } return Boolean(ok); }
  async function saveSetup(rows) {
    const created = [];
    setBusy(true);
    try { for (const values of rows) created.push(await api.createSubject(values)); }
    catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
    if (created.length) { setRegistered(list => sortSubjects([...list, ...created])); setNotice(created.length === rows.length ? 'Listo. Tus materias y tu horario ya están en «Materias».' : 'Guardamos parte de tus materias; revisa «Materias».'); }
  }
  function skipSetup() { setSetupSkipped(true); try { globalThis.localStorage?.setItem(setupKey, '1'); } catch { /* sin almacenamiento */ } }
  function tasksOf(name) { setQuery(''); setOpenDoc(''); setOpenTask(''); setSection('tasks'); setSubject(name); }
  async function toggle(item) {
    const row = await act(() => api.updateTask(item, { done_at: item.done_at ? null : new Date().toISOString() }));
    if (row) { replaceTask(row); setNotice(row.done_at ? tr("¡Lista! La encuentras en «Listas».") : tr("Volvió a pendientes.")); }
  }
  async function saveTask(item, changes) { const row = await act(() => api.updateTask(item, changes)); if (row) { replaceTask(row); setNotice(tr("Cambios guardados.")); } }
  async function removeTask(item) { const ok = await act(async () => { await api.deleteTask(item); return true; }); if (ok) { setTasks(list => list.filter(row => row.id !== item.id)); setOpenTask(''); setNotice(tr("Tarea eliminada.")); } }
  async function newDocument(fromTask) {
    const doc = await act(() => api.createDocument({ title: fromTask?.title || '', subject: fromTask?.subject || (section === 'documents' ? subject : '') }));
    if (!doc) return;
    setDocuments(list => [{ ...doc, content: undefined }, ...list]);
    if (fromTask) { const row = await act(() => api.updateTask(fromTask, { document_id: doc.id })); if (row) replaceTask(row); }
    openDocument(doc.id);
  }
  function openDocument(id) { setQuery(''); setOpenTask(''); setSection('documents'); setOpenDoc(id); }
  function documentFor(item) { if (item.document_id && documents.some(doc => doc.id === item.document_id)) openDocument(item.document_id); else void newDocument(item); }
  function go(next) { setPendingLaunch(null); setQuery(''); setOpenDoc(''); setOpenTask(''); setSubject(''); setEditingSubject(null); setSection(next); }
  function showTask(item) { setQuery(''); setOpenDoc(''); setSection('tasks'); setOpenTask(item.id); }

  if (state === 'loading') return <main className="gw-personal-space"><p className="gw-edu-empty" role="status">{tr("Abriendo tu espacio…")}</p></main>;
  if (state === 'error') return <main className="gw-personal-space"><div className="gw-edu-card gw-ps-error"><h2>{tr("No pudimos abrir tu espacio personal.")}</h2><p>{notice || tr("Revisa tu conexión.")}</p><button type="button" className="gw-edu-primary" onClick={() => { setState('loading'); void load(); }}>{tr("Volver a intentar")}</button></div></main>;

  const empty = !tasks.length && !documents.length;
  const primary = section === 'documents' ? { label: tr("Nuevo documento"), run: () => newDocument() } : section === 'subjects' ? { label: areas === 'Materias' ? tr("Nueva materia") : tr("Nueva área"), run: () => setEditingSubject('new') } : { label: tr("Nueva tarea"), run: () => { go('tasks'); setTimeout(() => document.querySelector('.gw-ps-quick input')?.focus(), 0); } };
  return <main className="gw-personal-space">
    <div className="gw-edu-toolbar gw-ps-toolbar">
      <nav aria-label={tr("Secciones de tu espacio personal")}>{sections.map(([id, label]) => <button type="button" key={id} aria-current={section === id && !query ? 'page' : undefined} onClick={() => go(id)}>{tr(label)}</button>)}
        {settings && <SpaceSettingsButton onClick={() => setSettingsOpen(true)} />}</nav>
      <label className="gw-ps-search"><Search size={16} aria-hidden="true" /><span className="gw-sr-only">{tr("Buscar en tu espacio")}</span>
        <input ref={searchInput} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={tr("Buscar tareas y documentos")} />
        <kbd aria-hidden="true">{/Mac/i.test(globalThis.navigator?.platform || '') ? '⌘K' : 'Ctrl K'}</kbd></label>
    </div>
    {settingsOpen && <Modal title={tr('Ajustes de Mi espacio')} subtitle={tr('Sólo tú ves este espacio.')} onClose={() => setSettingsOpen(false)}>
      <section className="ar-card"><h2>{tr('Para qué lo usas')}</h2><p className="ar-muted">{PROFILES[profile] ? tr(PROFILES[profile].label) : tr('General: tareas, documentos y fechas.')}</p>
        <p className="ar-muted">{tr('Para sumar otro espacio, como el de artista, usa «Agregar un espacio» en el selector de arriba a la izquierda.')}</p></section>
      <section className="ar-card"><h2>{tr('Ordenar')}</h2><div className="gw-actions">
        <button type="button" className="ar-secondary" onClick={() => { setSettingsOpen(false); go('home'); setTimeout(() => document.querySelector('.gw-ph-customize')?.click(), 60); }}>{tr('Personalizar inicio')}</button>
        <button type="button" className="ar-secondary" onClick={() => { setSettingsOpen(false); go('subjects'); }}>{tr(areas === 'Materias' ? 'Tus materias' : 'Tus áreas')}</button></div></section>
      <section className="ar-card"><p className="ar-muted">{tr('Tu GBA ID, tu idioma y tu seguridad están en tu avatar, arriba a la derecha.')}</p></section>
    </Modal>}
    <datalist id="gw-ps-subjects">{subjects.map(item => <option key={item} value={item} />)}</datalist>
    {notice && <p className="gw-ps-notice" role="status">{notice}</p>}

    {query ? <section className="gw-ps-results" aria-label={tr("Resultados de búsqueda")}>
      <h1 className="gw-ps-h1">Resultados para «{query}»</h1>
      {!results.tasks.length && !results.documents.length && <p className="gw-edu-empty">{tr("No encontramos nada con esas palabras. Prueba con otra o revisa la materia.")}</p>}
      {results.tasks.length > 0 && <div className="gw-edu-card"><div className="gw-edu-card-heading"><h2><Check size={18} aria-hidden="true" />{tr("Tareas")}</h2></div><ul className="gw-ps-tasks">{results.tasks.map(item => <TaskRow key={item.id} task={item} today={today} registered={registered} onToggle={toggle} onOpen={showTask} />)}</ul></div>}
      {results.documents.length > 0 && <div className="gw-edu-card"><div className="gw-edu-card-heading"><h2><FileText size={18} aria-hidden="true" />{tr("Documentos")}</h2></div><DocList docs={results.documents} onOpen={openDocument} /></div>}
    </section>

    : section === 'documents' && openDoc ? <DocumentEditor api={api} docId={openDoc} notify={setNotice} onBack={() => setOpenDoc('')} onSaved={row => setDocuments(list => [{ ...list.find(d => d.id === row.id), ...row }, ...list.filter(d => d.id !== row.id)])}
      onDeleted={row => { setDocuments(list => list.filter(d => d.id !== row.id)); setTasks(list => list.map(t => t.document_id === row.id ? { ...t, document_id: null } : t)); setOpenDoc(''); setNotice(tr("Documento eliminado.")); }} />

    : <>
      {section !== 'calendar' && <div className="gw-edu-heading"><div>
        <h1>{section === 'home' ? (name ? tr('Hola, {name}.', { name: name.split(' ')[0] }) : tr("Mi espacio")) : section === 'subjects' ? tr(areas) : tr(PERSONAL_SECTIONS[section])}</h1>
        <p>{section === 'home' ? `${longDate().format(calendarDate(today))} · ${tr('Tus tareas, documentos y fechas, sólo para ti.')}` : section === 'tasks' ? tr("Toca el círculo para marcar una tarea como lista.") : section === 'subjects' ? (areas === 'Materias' ? tr("Tu horario, tus pendientes y tu promedio por materia.") : tr("Tu horario, tus pendientes y, en tus materias, tu promedio.")) : tr("Escribe con el mismo editor de Workspace. Se guarda solo.")}</p></div>
        <button type="button" className="gw-edu-primary" disabled={busy} onClick={primary.run}><Plus size={17} aria-hidden="true" />{primary.label}</button></div>}

      {section === 'home' && school && !registered.length && !setupSkipped && <SubjectSetup profile={profile} busy={busy} onSave={saveSetup} onSkip={skipSetup} />}
      {section === 'home' && (empty ? <FirstSteps profile={profile} artist={artist} onTask={() => primary.run()} onDocument={() => newDocument()} onCalendar={() => go('calendar')} quick={<QuickAdd onAdd={addTask} busy={busy} today={today} registered={registered} initialText={pendingLaunch?.text || ''} autoFocus={Boolean(pendingLaunch)} />} />
        : <PersonalHome layout={home} available={widgetsAvailable(registered)} onChange={saveHome} onReset={() => saveHome(normalizeHome(null), true)} render={{
          focus: () => <>
              <section className="gw-personal-focus" aria-labelledby="gw-ps-focus">
                <div className="gw-personal-focus-date"><CalendarDays size={17} aria-hidden="true" />{tr("Para hoy")}</div>
                <h2 id="gw-ps-focus">{summary.focus.length ? summary.focus[0].title : tr("Estás al día")}</h2>
                {summary.focus.length ? <>
                  <p>{[summary.focus[0].subject, summary.focus[0].day < today ? tr("Vencida") : tr("Vence hoy")].filter(Boolean).join(' · ')} <PriorityBadge priority={summary.focus[0].priority} /></p>
                  <div className="gw-personal-focus-actions"><button type="button" onClick={() => toggle(summary.focus[0])}><Check size={16} aria-hidden="true" />{tr("Marcar como lista")}</button>
                    <button type="button" className="gw-personal-focus-secondary" onClick={() => showTask(summary.focus[0])}>{tr("Abrir")}<ArrowRight size={16} aria-hidden="true" /></button></div>
                  {summary.focus.length > 1 && <button type="button" className="gw-personal-focus-more" onClick={() => go('tasks')}>{summary.focus.length === 2 ? tr("Ver la otra tarea de hoy") : `Ver las otras ${summary.focus.length - 1} tareas de hoy`}</button>}
                </> : <p>{tr("No tienes nada pendiente para hoy.")}{summary.upcoming.length ? tr("Abajo ves lo que viene.") : ''}</p>}
              </section>
          </>,
          upcoming: size => <>
              <section className="gw-edu-card"><div className="gw-edu-card-heading"><h2><CalendarDays size={18} aria-hidden="true" />{tr("Lo que viene")}</h2><button type="button" className="gw-edu-text-button" onClick={() => go('calendar')}>{tr("Calendario")}<ArrowRight size={15} aria-hidden="true" /></button></div>
                {summary.upcoming.length ? <ul className="gw-edu-agenda">{summary.upcoming.slice(0, size === 'small' ? 3 : 5).map(item => <li key={item.id}><button type="button" onClick={() => showTask(item)}><DateTile day={item.day} /><span className="gw-edu-item-copy"><strong>{item.title}</strong><small>{[dayLabel(item.day, today), item.subject].filter(Boolean).join(' · ')}</small></span></button></li>)}</ul>
                  : <p className="gw-edu-empty">{summary.someday ? `Tienes ${summary.someday} ${summary.someday === 1 ? 'tarea' : 'tareas'} sin fecha.` : tr("Aquí aparecerán tus próximas fechas.")}</p>}
              </section>
          </>,
          quick: () => <div className="gw-ps-home-quick"><QuickAdd onAdd={addTask} busy={busy} today={today} registered={registered} initialText={pendingLaunch?.text || ''} autoFocus={Boolean(pendingLaunch)} /></div>,
          classes: size => <TodayClasses subjects={registered} today={today} label={areas} limit={size === 'small' ? 1 : 0} empty="Hoy no tienes clases ni actividades." onOpen={() => go('subjects')} />,
          counts: size => <CountsWidget counts={homeCounts(tasks, today)} size={size} onOpen={() => go('tasks')} />,
          grades: size => <GradesWidget subjects={registered} tasks={tasks} today={today} size={size} onOpen={() => go('subjects')} />,
          docs: size => <>
              <section className="gw-edu-card gw-ps-home-docs"><div className="gw-edu-card-heading"><h2><FileText size={18} aria-hidden="true" />{tr("Retoma un documento")}</h2><button type="button" className="gw-edu-text-button" onClick={() => go('documents')}>{tr("Documentos")}<ArrowRight size={15} aria-hidden="true" /></button></div>
                {summary.recent.length ? <DocList docs={size === 'small' ? summary.recent.slice(0, 2) : summary.recent} onOpen={openDocument} /> : <p className="gw-edu-empty">{tr("Todavía no tienes documentos.")} <button type="button" className="gw-edu-text-button" onClick={() => newDocument()}>{tr("Escribe el primero")}</button></p>}
              </section>
          </>
        }} />)}
      {section === 'home' && empty && registered.length > 0 && <TodayClasses subjects={registered} today={today} label={areas} onOpen={() => go('subjects')} />}
      {section === 'home' && !hasTeam && onTeam && <p className="gw-ps-team-hint">{tr("¿Trabajas con un equipo o en un proyecto compartido?")} <button type="button" className="gw-edu-text-button" onClick={onTeam}>{tr("Cómo unirte")}</button></p>}

      {section === 'tasks' && <div className="gw-ps-tasks-layout" data-detail={task ? 'true' : undefined}>
        <div>
          <QuickAdd onAdd={addTask} busy={busy} today={today} registered={registered} defaultSubject={subject} />
          <SubjectFilter subjects={subjects} value={subject} onChange={setSubject} />
          {groupTasks(bySubject(tasks), today).filter(group => showDone || group.key !== 'done').map(group => <section key={group.key} className="gw-ps-group" aria-label={group.label}>
            <h2 data-group={group.key}>{group.label} <span>{group.rows.length}</span></h2>
            <ul className="gw-ps-tasks">{group.rows.map(item => <TaskRow key={item.id} task={item} today={today} registered={registered} onToggle={toggle} onOpen={row => setOpenTask(row.id)} active={item.id === openTask} />)}</ul>
          </section>)}
          {!bySubject(tasks).some(item => !item.done_at) && <p className="gw-edu-empty">{tasks.length ? tr("¡No tienes tareas pendientes!") : tr("Escribe tu primera tarea arriba y presiona Enter.")}</p>}
          {bySubject(tasks).some(item => item.done_at) && <button type="button" className="gw-edu-text-button gw-ps-show-done" onClick={() => setShowDone(value => !value)}>{showDone ? tr("Ocultar las listas") : `Ver las listas (${bySubject(tasks).filter(item => item.done_at).length})`}</button>}
        </div>
        {task && <TaskDetail task={task} registered={registered} today={today} busy={busy} onSave={saveTask} onToggle={toggle} onDocument={documentFor} onDelete={removeTask} onClose={() => setOpenTask('')} />}
      </div>}

      {section === 'subjects' && <SubjectsSection school={school} subjects={registered} tasks={tasks} today={today} busy={busy} editing={editingSubject} onEdit={setEditingSubject}
        onCreate={createSubject} onUpdate={updateSubject} onDelete={deleteSubject} onTasks={tasksOf} />}

      {section === 'documents' && <>
        <SubjectFilter subjects={subjects} value={subject} onChange={setSubject} />
        {bySubject(documents).length ? <div className="gw-edu-card"><DocList docs={bySubject(documents)} onOpen={openDocument} /></div>
          : <div className="gw-edu-card gw-ps-empty-card"><FileText size={28} aria-hidden="true" /><h2>{documents.length ? tr("No hay documentos de esta materia.") : tr("Tu primer documento")}</h2><p>{tr("Apuntes, borradores, guías… con títulos, listas, tablas y exportación a PDF.")}</p><button type="button" className="gw-edu-primary" onClick={() => newDocument()}><Plus size={16} aria-hidden="true" />{tr("Nuevo documento")}</button></div>}
      </>}

      {section === 'calendar' && <PersonalCalendar tasks={tasks} onOpen={item => { const row = tasks.find(t => t.id === (item.deliverable_id || item.id)); if (row) showTask(row); }} />}
    </>}
  </main>;
}

// Widget «Pendientes»: números grandes, como en el centro de control.
function CountsWidget({ counts, size, onOpen }) {
  const items = [['late', tr("Vencidas")], ['today', tr("Para hoy")], ['week', tr("Esta semana")], ['someday', tr("Sin fecha")]];
  return <section className="gw-edu-card gw-ps-counts" data-size={size} aria-labelledby="gw-ps-counts">
    <div className="gw-edu-card-heading"><h2 id="gw-ps-counts"><Check size={18} aria-hidden="true" />{tr("Pendientes")}</h2>{size !== 'small' && <button type="button" className="gw-edu-text-button" onClick={onOpen}>{tr("Tareas")}<ArrowRight size={15} aria-hidden="true" /></button>}</div>
    <button type="button" className="gw-ps-counts-grid" onClick={onOpen} aria-label={items.map(([key, label]) => `${counts[key]} ${label.toLowerCase()}`).join(', ')}>
      {items.map(([key, label]) => <span key={key} data-key={key} data-zero={!counts[key] || undefined}><strong>{counts[key]}</strong><small>{label}</small></span>)}
    </button>
  </section>;
}
// Widget «Promedios»: el promedio de cada materia con calificaciones.
function GradesWidget({ subjects, tasks, today, size, onOpen }) {
  const rows = subjects.filter(hasGrades).map(subject => ({ subject, average: subjectStats(subject, tasks, today).average })).sort((a, b) => (b.average ?? -1) - (a.average ?? -1));
  const shown = size === 'small' ? rows.slice(0, 3) : rows;
  return <section className="gw-edu-card gw-ps-grades" data-size={size} aria-labelledby="gw-ps-grades">
    <div className="gw-edu-card-heading"><h2 id="gw-ps-grades"><Flag size={18} aria-hidden="true" />{tr("Promedios")}</h2>{size !== 'small' && <button type="button" className="gw-edu-text-button" onClick={onOpen}>{tr("Materias")}<ArrowRight size={15} aria-hidden="true" /></button>}</div>
    <ul>{shown.map(({ subject, average }) => <li key={subject.id} style={subjectStyle(subject.color)}><i aria-hidden="true" /><span>{subject.name}</span><strong>{average == null ? '—' : gradeText(average, subject.grade_scale)}</strong></li>)}</ul>
    {rows.length > shown.length && <button type="button" className="gw-ps-widget-more" onClick={onOpen}>y {rows.length - shown.length} {tr("más")}</button>}
  </section>;
}

function DocList({ docs, onOpen }) {
  return <ul className="gw-edu-items">{docs.map(doc => <li key={doc.id}><button type="button" onClick={() => onOpen(doc.id)}>
    <span className="gw-edu-item-icon"><FileText size={17} aria-hidden="true" /></span>
    <span className="gw-edu-item-copy"><strong>{doc.title || tr("Sin título")}</strong><small>{[doc.subject, doc.updated_at && `Editado ${editedFormat().format(new Date(doc.updated_at))}`].filter(Boolean).join(' · ')}</small></span>
    <ChevronRight size={17} aria-hidden="true" />
  </button></li>)}</ul>;
}

function SubjectFilter({ subjects, value, onChange }) {
  if (!subjects.length) return null;
  return <div className="gw-ps-subjects" role="group" aria-label={tr("Filtrar por materia o proyecto")}>
    <button type="button" aria-pressed={!value} onClick={() => onChange('')}>{tr("Todo")}</button>
    {subjects.map(subject => <button type="button" key={subject} aria-pressed={value === subject} onClick={() => onChange(value === subject ? '' : subject)}>{subject}</button>)}
  </div>;
}

function FirstSteps({ profile, artist, onTask, onDocument, onCalendar, quick }) {
  if (profile === 'freelance') {
    const { idea, next } = artistExample(artist);
    const actions = {
      'artist-ideas': { icon: FileText, run: onDocument, label: tr("Escribe una idea"), example: `Por ejemplo, «${idea}».` },
      'artist-work': { icon: Check, run: onTask, label: tr("Anota el siguiente paso"), example: `Por ejemplo, «${next}».` },
      'artist-dates': { icon: CalendarDays, run: onCalendar, label: tr("Revisa tu calendario"), example: tr("Consulta las fechas que pusiste a tus pendientes.") },
    };
    return <section className="gw-ps-first" aria-label={tr("Primeros pasos para artistas independientes")}>
      {quick}
      <ul>{tourForProfile(profile, artist).map(({ id }) => {
        const { icon: Icon, run, label, example } = actions[id];
        return <li key={id}><button type="button" onClick={run}><Icon size={20} aria-hidden="true" /><strong>{label}</strong><span>{example}</span></button></li>;
      })}</ul>
    </section>;
  }
  return <section className="gw-ps-first" aria-label={tr("Primeros pasos")}>
    {quick}
    <ul>
      <li><button type="button" onClick={onTask}><Check size={20} aria-hidden="true" /><strong>{tr("Anota lo que tienes que hacer")}</strong><span>{tr("Con fecha, materia y prioridad. Toca el círculo cuando esté lista.")}</span></button></li>
      <li><button type="button" onClick={onDocument}><FileText size={20} aria-hidden="true" /><strong>{tr("Escribe un documento")}</strong><span>Apuntes o borradores con el editor de {BRAND.name}; se guarda solo.</span></button></li>
      <li><button type="button" onClick={onCalendar}><CalendarDays size={20} aria-hidden="true" /><strong>{tr("Mira tu mes")}</strong><span>{tr("Tus fechas aparecen solas en el calendario.")}</span></button></li>
    </ul>
  </section>;
}

function PersonalCalendar({ tasks, onOpen }) {
  const dated = tasks.filter(task => task.day != null);
  const data = {
    tasks: dated.map(task => ({ ...task, project_id: 'personal', responsible_id: 'personal', state: task.done_at ? 'published' : 'assigned', current_version: 0, due_at: task.due_on, due_has_time: false })),
    areas: [], members: [],
    events: dated.map(task => ({ id: task.id, title: task.title, project_id: 'personal', deliverable_id: task.id, starts_at: mexicoInstant(task.due_on), kind: 'deadline' }))
  };
  return <EditionCalendar actorId="personal" project={{ id: 'personal', title: tr("Mi espacio") }} data={data} permissions={{}} onPick={onOpen} personal />;
}
