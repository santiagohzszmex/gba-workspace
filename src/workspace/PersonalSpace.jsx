import { locale, tr } from './i18n.mjs';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import SaveNotice from './SaveNotice';
import { CalendarDays, Check, ChevronRight, Circle, CheckCircle2, FileText, Flag, Plus, Search, Trash2, X } from 'lucide-react';
import DocumentsDesk from './PersonalDocuments.jsx';
import PersonalCalendar from './PersonalCalendar.jsx';
import { calendarDate, calendarDay } from './calendarModel.mjs';
import { PRIORITIES } from './gimgModel';
import { artistExample, tourForProfile } from './onboardingModel.mjs';
import { DayCard, DayOpen, GradesCard, WeekCard, WritingCard } from './PersonalDay.jsx';
import NoteSheet, { NoteButton, autoTitle } from './NoteSheet.jsx';
import DaySetup from './DaySetup.jsx';
import { schoolBlock, whereNow } from './daySetup.mjs';
import { daySlots, needsDetail, weekAhead } from './personalDay.mjs';
import { comingBreaks, feastOn, validBreaks, withBreaks } from './freeDays.mjs';
import { lightPhoto } from './mediaUpload.js';
import { useWideDesk } from './DeskBoard.jsx';
import { MentisStart, Tile } from './HomeKit.jsx';
import { phoneFromHome } from './phoneHome.mjs';
import { PHONE_WIDGETS, SUBJECT_COLORS, PERSONAL_SECTIONS, classesOn, currentClass, hasGrades, homeCounts, isOriginalHome, normalizeHome, widgetsAvailable, dateFromDay, dayFromDate, gradeText, groupTasks, mexicoMinutes, nextClassDay, personalSummary, searchPersonal, subjectByName, subjectsOf, withDay, normalize, weekday } from './personalModel.mjs';
import { HabitsCard } from './PersonalHabits.jsx';
import { habitWeek, weeklyGoal, withMark } from './personalHabits.mjs';
import { SubjectsSection, subjectStyle } from './PersonalSubjects.jsx';
import PersonalHome from './PersonalHome.jsx';
import { personalHere, setMentisHere } from './mentisHere.mjs';
import ColorsModal from './ColorsModal.jsx';
import { PERSONAL_ORIGINAL, PERSONAL_PARTS, personalLook, validColors } from './personalLook.mjs';
import './spacesWorkspacePreview.css';
import './personalSpace.css';
import './personalLook.css';
import { pop, useArrival, useFlow, usePanel } from './motion.mjs';
import { calm } from './modalMotion.mjs';
import { BRAND } from './brand.mjs';
import { SectionBar } from './WorkspaceNavigation';
import { PROFILES } from './onboardingModel.mjs';

// Workspace · Espacio personal real: tareas, documentos (con el editor de Workspace) y calendario de cada persona.
const shortDate = () => new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const editedFormat = () => new Intl.DateTimeFormat(locale(), { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });
const dayLabel = (day, today) => day === today ? tr("Hoy") : day === today + 1 ? tr("Mañana") : day === today - 1 ? tr('Ayer') : shortDate().format(calendarDate(day)).replaceAll('.', '');

function PriorityBadge({ priority }) {
  if (!priority || priority === 'normal') return null;
  return <span className="gw-task-priority" data-priority={priority}><Flag size={12} aria-hidden="true" /><span className="gw-sr-only">{tr("Prioridad")} </span>{tr(PRIORITIES[priority])}</span>;
}

function TaskRow({ task, today, onToggle, onOpen, active, registered = [] }) {
  const subjectRow = subjectByName(registered, task.subject);
  // Se palomea en cuanto la tocas; cuando queda guardada, se va a su lugar.
  const [ticked, setTicked] = useState(null), done = ticked ?? Boolean(task.done_at);
  async function tick(event) { if (ticked !== null) return; pop(event.currentTarget); setTicked(!done); await onToggle(task); setTicked(null); }
  const late = !task.done_at && task.day != null && task.day < today;
  return <li className="gw-ps-task" data-flow={task.id} data-done={done ? 'true' : undefined} data-active={active || undefined}>
    <button type="button" className="gw-ps-check" aria-label={task.done_at ? `Volver a pendientes: ${task.title}` : `Marcar como lista: ${task.title}`} aria-pressed={done} onClick={tick}>
      {done ? <CheckCircle2 size={20} aria-hidden="true" /> : <Circle size={20} aria-hidden="true" />}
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
  const [confirm, setConfirm] = useState(false), panel = useRef(null);
  usePanel(panel);
  useEffect(() => { setDraft(initial()); setConfirm(false); }, [task.id, task.revision]);
  const area = subjectByName(registered, draft.subject);
  const scale = area?.grade_scale || 10;
  // La calificación sólo aparece en materias (o si la tarea ya tiene una, o no tiene área registrada).
  const showGrade = !area || hasGrades(area) || task.grade != null;
  const grade = draft.grade === '' ? null : Number(draft.grade);
  const gradeOk = grade == null || (Number.isFinite(grade) && grade >= 0 && grade <= scale);
  const changed = draft.title.trim() !== task.title || draft.subject.trim() !== (task.subject || '') || draft.notes !== (task.notes || '') || (draft.due_on || null) !== (task.due_on || null) || draft.priority !== (task.priority || 'normal') || grade !== (task.grade ?? null);
  const set = key => event => setDraft(current => ({ ...current, [key]: event.target.value }));
  return <aside ref={panel} className="gw-ps-detail" aria-label={`Tarea: ${task.title}`}>
    <div className="gw-ps-detail-head"><button type="button" className="gw-edu-text-button" onClick={() => onToggle(task)}>{task.done_at ? <><Circle size={16} aria-hidden="true" />{tr("Volver a pendientes")}</> : <><Check size={16} aria-hidden="true" />{tr("Marcar como lista")}</>}</button>
      <button type="button" className="gw-ps-icon" aria-label={tr("Cerrar la tarea")} onClick={onClose}><X size={18} aria-hidden="true" /></button></div>
    <form onSubmit={event => { event.preventDefault(); if (changed && gradeOk && draft.title.trim()) onSave(task, { ...draft, title: draft.title.trim(), subject: draft.subject.trim(), due_on: draft.due_on || null, grade: grade == null ? null : Math.round(grade * 100) / 100 }); }}>
      <label className="gw-ps-detail-title"><span className="gw-sr-only">{tr("Título")}</span><input value={draft.title} onChange={set('title')} maxLength={160} required /></label>
      <div className="gw-ps-fields">
        <label>{tr("Fecha")}<input type="date" value={draft.due_on} onChange={set('due_on')} /></label>
        <label>{tr("Área")}<input value={draft.subject} onChange={set('subject')} maxLength={80} list="gw-ps-subjects" placeholder={tr("Opcional")} /></label>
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

const systemClock = () => new Date();

export default function PersonalSpace({ api, name, previewMode = false, hasTeam = true, profile = '', artist, launch = null, onTeam, settings = true, clock = systemClock }) {
  const [settingsOpen, setSettingsOpen] = useState(false);
  // El inicio vive con el reloj: cada medio minuto (y al volver a la app) revisa qué clase terminó y si ya es otro día.
  const [now, setNow] = useState(clock);
  const today = calendarDay(now), minute = mexicoMinutes(now);
  useEffect(() => {
    const update = () => setNow(clock());
    const timer = setInterval(update, 30000);
    document.addEventListener('visibilitychange', update); window.addEventListener('focus', update);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', update); window.removeEventListener('focus', update); };
  }, [clock]);
  const wide = useWideDesk();
  const [tasks, setTasks] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [registered, setRegistered] = useState([]);
  // Lo que ya hiciste esta semana. null: la cuenta todavía no puede guardarlo y no se ofrece.
  const [checkins, setCheckins] = useState(null);
  // Lo que llegó del acceso directo o de «Compartir» se usa una sola vez.
  const [pendingLaunch, setPendingLaunch] = useState(launch);
  const [editingSubject, setEditingSubject] = useState(null);
  const setupKey = `gw-ps-setup-skip:${name || 'cuenta'}`;
  const [setupSkipped, setSetupSkipped] = useState(() => { try { return globalThis.localStorage?.getItem(setupKey) === '1'; } catch { return false; } });
  const [state, setState] = useState('loading');
  const [section, setSection] = useState('home');
  const [openTask, setOpenTask] = useState('');
  const [openDoc, setOpenDoc] = useState('');
  // Una hoja nueva: con qué título y materia empieza. Se guarda en la cuenta al escribir.
  const [draft, setDraft] = useState(null);
  const drafts = useRef(0);
  const [query, setQuery] = useState('');
  const [subject, setSubject] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const searchInput = useRef(null), noteRef = useRef(null);
  // Anotar algo nuevo: la hoja corta. Lo escrito se conserva si se cierra sin guardar.
  const [composing, setComposing] = useState(null), unsent = useRef('');
  // Tu horario de la escuela y el nombre con el que empieza una actividad que se repite.
  const [schoolHours, setSchoolHours] = useState(null), [areaName, setAreaName] = useState('');
  // Tus vacaciones (null: la cuenta todavía no puede guardarlas y no se ofrecen) y si el calendario abre preguntándolas.
  const [breaks, setBreaks] = useState(null), [askBreaks, setAskBreaks] = useState(false);
  const [answering, setAnswering] = useState(false);
  const [justNoted, setJustNoted] = useState('');
  // La hoja para anotar: qué tarea, si se acaba de crear y si hay que preguntar de qué clase es.
  const [noting, setNoting] = useState(null);
  const [freshId, setFreshId] = useState('');
  const [photos, setPhotos] = useState({});
  const [undoTask, setUndoTask] = useState('');
  // Las clases que dijiste que no dejaron tarea hoy. Se recuerda en este dispositivo y sólo por el día.
  const answersKey = `gw-ps-no-dejaron:${name || 'cuenta'}`;
  const [answers, setAnswers] = useState(() => { try { return JSON.parse(globalThis.localStorage?.getItem(answersKey) || 'null') || {}; } catch { return {}; } });
  const noHomework = answers.day === today && Array.isArray(answers.no) ? answers.no : [];
  function answerNo(id, add) {
    const next = { day: today, no: add ? [...noHomework.filter(item => item !== id), id] : noHomework.filter(item => item !== id) };
    setAnswers(next);
    try { globalThis.localStorage?.setItem(answersKey, JSON.stringify(next)); } catch { /* sin almacenamiento */ }
  }
  // En un día festivo dijiste si haces lo de siempre. También vale sólo por hoy y en este dispositivo.
  const feastKey = `gw-ps-festivo:${name || 'cuenta'}`;
  const [feastSaid, setFeastSaid] = useState(() => { try { return JSON.parse(globalThis.localStorage?.getItem(feastKey) || 'null') || {}; } catch { return {}; } });
  const feastAnswer = feastSaid.day === today ? feastSaid.usual : undefined;
  function answerFeast(usual) {
    const next = { day: today, usual };
    setFeastSaid(next); if (usual === false) setNotice(tr('Va, hoy descansas.'));
    try { globalThis.localStorage?.setItem(feastKey, JSON.stringify(next)); } catch { /* sin almacenamiento */ }
  }
  // Preguntar por las vacaciones a quien ya tiene su semana. Si dice que después, se vuelve a ofrecer en tres meses.
  const laterKey = `gw-ps-vacaciones:${name || 'cuenta'}`;
  const [breaksLater, setBreaksLater] = useState(() => { try { return Number(globalThis.localStorage?.getItem(laterKey)) || 0; } catch { return 0; } });
  function laterBreaks() { setBreaksLater(today + 90); try { globalThis.localStorage?.setItem(laterKey, String(today + 90)); } catch { /* sin almacenamiento */ } }
  // Inicio personalizable: qué widgets, en qué orden y de qué tamaño. Se guarda en la cuenta, así se ve igual en
  // todos tus dispositivos. Los guardados van en fila para que el último cambio sea el que queda.
  const [home, setHome] = useState(() => normalizeHome(null));
  // Mentis sabe qué tienes pendiente aquí (y sólo lo usa si se lo permitiste).
  useEffect(() => { setMentisHere('personal', personalHere(tasks, today, tr)); }, [tasks, today]);
  useEffect(() => () => setMentisHere('personal', undefined), []);
  const savingHome = useRef(Promise.resolve());
  // phone: el acomodo del teléfono (null = el original). Los dos se guardan juntos, pero cambiar uno no toca el otro.
  const [phone, setPhone] = useState(null);
  const keepHome = (...parts) => { savingHome.current = savingHome.current.then(() => api.saveHome(...parts)).catch(error => setNotice(error.message)); };
  function saveHome(next, original = false) { setHome(next); keepHome(original ? null : next, phone, 'desk'); }
  function savePhone(next) { setPhone(next); keepHome(isOriginalHome(home) ? null : home, next, 'phone'); }

  // Los colores del espacio: `trying` son los que se están viendo en Ajustes, todavía sin guardar.
  const [palette, setPalette] = useState([]), [trying, setTrying] = useState(null);
  const look = useMemo(() => personalLook(trying || palette), [trying, palette]);
  async function saveLook(next) {
    try { const saved = await api.savePalette(validColors(next)); setPalette(saved); setTrying(null); setNotice(tr('Colores guardados.')); return true; }
    catch (error) { setNotice(error.message); return false; }
  }

  const load = useCallback(async () => {
    try { const data = await api.load(); setTasks(data.tasks.map(withDay)); setDocuments(data.documents); setRegistered(data.subjects || []); setCheckins(data.checkins ? data.checkins.map(mark => ({ ...mark, day: dayFromDate(mark.day) })) : null); setHome(normalizeHome(data.home)); setPhone(phoneFromHome(data.home, PHONE_WIDGETS)); setPalette(data.palette || []); setSchoolHours(data.school || null); setBreaks(data.breaks || null); setState('ready'); api.photos?.().then(setPhotos).catch(() => {}); }
    catch (error) { setNotice(error.message); setState('error'); }
  }, [api]);
  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    // ⌘K / Ctrl K busca; «N» (fuera de un campo de texto) lleva directo a anotar una tarea.
    const key = event => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); searchInput.current?.focus(); return; }
      const target = event.target, typing = target?.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target?.tagName || '');
      if (event.key.toLowerCase() !== 'n' || event.metaKey || event.ctrlKey || event.altKey || typing) return;
      event.preventDefault();
      if (document.querySelector('dialog[open], .gw-desk[data-editing]')) return;
      noteRef.current?.();
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  // «Nueva tarea» desde el ícono de la app o lo que llega de «Compartir»: abre la hoja, con el texto si lo trae.
  const launched = useRef(false);
  useEffect(() => {
    if (state !== 'ready' || !pendingLaunch || launched.current) return;
    launched.current = true;
    noteRef.current?.({ text: pendingLaunch.text || '' }); setPendingLaunch(null);
  }, [state, pendingLaunch]);

  const subjects = useMemo(() => { const names = [...registered.map(item => item.name), ...subjectsOf(tasks, documents)]; return names.filter((item, i) => names.findIndex(other => normalize(other) === normalize(item)) === i).sort((a, b) => a.localeCompare(b, 'es')); }, [registered, tasks, documents]);
  // La escuela no depende del perfil: la dices en las preguntas de inicio o con una materia.
  const school = profile === 'teacher' || Boolean(schoolHours) || registered.some(hasGrades);
  // «Áreas» para todos: la escuela es una parte de tu semana, junto al trabajo, el deporte y lo personal.
  const sections = Object.entries(PERSONAL_SECTIONS), classes = school && registered.every(hasGrades);
  // Dónde estás ahora: en clase, en el gimnasio, en el trabajo o en la escuela.
  const block = useMemo(() => schoolBlock(schoolHours, registered, tr('Escuela'), tr('la escuela')), [schoolHours, registered]);
  // Lo mismo, sin los días en los que descansas: con esto se arma tu día, tu semana y «próxima clase».
  const pauses = useMemo(() => feastAnswer === false ? [...(breaks || []), { from: dateFromDay(today), to: dateFromDay(today), of: 'all' }] : breaks || [], [breaks, feastAnswer, today]);
  const areas = useMemo(() => withBreaks(registered, pauses), [registered, pauses]);
  const week7 = useMemo(() => block ? [...areas, ...withBreaks([block], pauses)] : areas, [areas, block, pauses]);
  const where = useMemo(() => whereNow({ areas, school: schoolHours, today, minute, resting: Boolean(block) && classesOn(withBreaks([{ ...block, schedule: [{ day: weekday(today), start: '00:00', end: '23:59' }] }], pauses), today).length === 0 }), [areas, schoolHours, block, pauses, today, minute]);
  const summary = useMemo(() => personalSummary(tasks, documents, today), [tasks, documents, today]);
  // Un docente deja tareas, no se las dejan: a esa cuenta no se le pregunta.
  const day = useMemo(() => ({ tasks, photos, classes, areas: week7, breaks: breaks || [], today, slots: daySlots({ subjects: week7, tasks, today, minute, no: noHomework, ask: profile !== 'teacher', checkins }),
    school: task => { const area = subjectByName(registered, task.subject); return area ? hasGrades(area) : school; },
    week: area => { const { done, goal } = habitWeek(area, checkins, today); return { done, goal }; } }), [tasks, photos, registered, week7, breaks, checkins, today, minute, noHomework.join(), profile]);
  const habits = Boolean(checkins) && registered.some(weeklyGoal);
  const week = useMemo(() => weekAhead({ tasks, today, slots: day.slots, areas: week7, breaks: breaks || [] }), [tasks, today, day]);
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
  // Guardar desde la hoja, con su foto si la trae. El aviso dice dónde quedó y deja cambiarlo.
  async function compose(values, photo) {
    const row = await act(() => api.createTask({ title: values.title, due_on: dateFromDay(values.day), subject: values.subject, priority: values.priority }));
    if (!row) return false;
    setTasks(list => [withDay(row), ...list]); setFreshId(row.id); setJustNoted(row.id);
    const when = values.day == null ? '' : dayLabel(values.day, today).toLowerCase();
    setNotice(values.subject ? when ? tr('Guardada en {name}, {when}.', { name: values.subject, when }) : tr('Guardada en {name}.', { name: values.subject }) : when ? tr('Guardada, {when}.', { when }) : tr('Guardada sin fecha.'));
    if (photo) void addPhoto(row, photo);
    return true;
  }
  // La respuesta «Sí, dejaron»: primero se guarda (de esa materia, para la próxima clase) y luego, si da tiempo, se completa.
  async function note(area) {
    if (busy) return;
    const next = area ? nextClassDay(areas.find(item => item.id === area.id) || area, today) : null;
    const row = await act(() => api.createTask({ title: autoTitle(area?.name || ''), subject: area?.name || '', due_on: dateFromDay(next ?? today + 1) }));
    if (!row) return;
    setTasks(list => [withDay(row), ...list]); setFreshId(row.id); setNoting({ id: row.id, fresh: true });
  }
  // Desde el botón o la tecla «N»: la hoja ya sabe dónde estás. En Tareas, si filtras por un área, empieza en ésa.
  noteRef.current = (start = {}) => { if (state === 'ready' && !busy) setComposing({ where: subject && section === 'tasks' ? null : where, start: { ...(subject && section === 'tasks' && { subject }), ...start, text: start.text || unsent.current } }); };
  // Algo de cada semana no es una tarea: se vuelve un área con su horario o sus veces por semana.
  function repeat(title) { unsent.current = ''; go('subjects'); setAreaName(title); setEditingSubject('new'); }
  // Una marca se ve al instante; si no se pudo guardar, regresa a como estaba.
  async function mark(area, date, state, quiet = false) {
    const before = checkins, next = withMark(checkins, area, date, state);
    setCheckins(next);
    if (await act(async () => { await api.checkIn(area, dateFromDay(date), state); return true; })) {
      const { done, goal } = habitWeek(area, next, today);
      if (state === 'done' && !quiet) setNotice(done >= goal ? tr('{name}, listo. Completaste tu semana.', { name: area.name }) : tr('{name}, listo. Llevas {done} de {goal} esta semana.', { name: area.name, done, goal }));
    } else setCheckins(before);
  }
  function answer(area, yes) {
    if (!hasGrades(area)) { void mark(area, today, yes ? 'done' : 'skipped'); return; }
    answerNo(area.id, !yes);
    if (yes) void note(area); else setNotice(tr('Va, {name} sin tarea.', { name: area.name }));
  }
  async function addPhoto(item, file) {
    try { const url = await api.addPhoto(item, await lightPhoto(file)); setPhotos(list => ({ ...list, [item.id]: url })); }
    catch (error) { setNotice(error.message); }
  }
  // «Hacerla ahora» abre su documento si ya tiene uno; si no, la tarea. Lo que falta por decir abre la hoja.
  function openFromHome(item, work = false) {
    if (work && !needsDetail(item, photos)) { if (item.document_id && documents.some(doc => doc.id === item.document_id)) openDocument(item.document_id); else showTask(item); return; }
    setNoting({ id: item.id, fresh: false });
  }
  async function toggleFromHome(item) { await toggle(item, true); setUndoTask(item.done_at ? '' : item.id); }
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
  async function saveSetup({ school: hours, areas: rows, breaks: off = [] }) {
    window.scrollTo({ top: 0 });
    const created = [];
    setBusy(true);
    if (!rows.length) skipSetup();
    // Si la cuenta todavía no puede guardar el horario de la escuela, lo demás se guarda igual.
    if (hours) { try { setSchoolHours(await api.saveSchool(hours)); } catch { /* falta la migración */ } }
    if (off.length) { try { setBreaks(await api.saveBreaks(off)); } catch { /* se pueden poner después en Calendario */ } }
    try { for (const values of rows) created.push(await api.createSubject(values)); }
    catch (error) { setNotice(error.message); }
    finally { setBusy(false); }
    if (created.length) { setRegistered(list => sortSubjects([...list, ...created])); setNotice(created.length === rows.length ? tr('Listo. Ya está todo en «Áreas».') : tr('Guardamos una parte; revisa «Áreas».')); }
  }
  async function saveSchool(hours) { const ok = await act(async () => { setSchoolHours(await api.saveSchool(hours)); return true; }); if (ok) setNotice(tr('Cambios guardados.')); return Boolean(ok); }
  async function saveBreaks(next) { const ok = await act(async () => { setBreaks(await api.saveBreaks(validBreaks(next))); return true; }); if (ok) { setAskBreaks(false); setNotice(tr('Vacaciones guardadas.')); } return Boolean(ok); }
  function skipSetup() { setSetupSkipped(true); try { globalThis.localStorage?.setItem(setupKey, '1'); } catch { /* sin almacenamiento */ } }
  function tasksOf(name) { setQuery(''); setOpenDoc(''); setOpenTask(''); setSection('tasks'); setSubject(name); }
  async function toggle(item, quiet = false) {
    const row = await act(() => api.updateTask(item, { done_at: item.done_at ? null : new Date().toISOString() }));
    if (row) { replaceTask(row); if (!quiet) setNotice(row.done_at ? tr("¡Lista! La encuentras en «Listas».") : tr("Volvió a pendientes.")); }
  }
  // En la lista se alcanza a ver la palomita antes de que la tarea cambie de lugar. Se guarda desde el primer momento.
  async function toggleRow(item) {
    const seen = new Promise(done => setTimeout(done, calm() ? 0 : 320)), row = await act(() => api.updateTask(item, { done_at: item.done_at ? null : new Date().toISOString() }));
    if (!row) return;
    setNotice(row.done_at ? tr("¡Lista! La encuentras en «Listas».") : tr("Volvió a pendientes."));
    await seen; replaceTask(row);
  }
  async function saveTask(item, changes, quiet = false) { const row = await act(() => api.updateTask(item, changes)); if (row) { replaceTask(row); if (!quiet) setNotice(tr("Cambios guardados.")); } return row; }
  async function removeTask(item) { const ok = await act(async () => { await api.deleteTask(item); return true; }); if (ok) { setTasks(list => list.filter(row => row.id !== item.id)); setOpenTask(''); setNotice(tr("Tarea eliminada.")); } }
  async function newDocument(fromTask) {
    const doc = await act(() => api.createDocument({ title: fromTask.title, subject: fromTask.subject || '' }));
    if (!doc) return;
    setDocuments(list => [{ ...doc, content: undefined }, ...list]);
    const row = await act(() => api.updateTask(fromTask, { document_id: doc.id }));
    if (row) replaceTask(row);
    openDocument(doc.id);
  }
  function newDraft(values = {}) { const key = `draft:${++drafts.current}`; setDraft({ ...values, key }); openDocument(key); }
  function openDocument(id) { setQuery(''); setOpenTask(''); setSection('documents'); setOpenDoc(id); }
  function documentFor(item) { if (item.document_id && documents.some(doc => doc.id === item.document_id)) openDocument(item.document_id); else void newDocument(item); }
  function go(next) { setPendingLaunch(null); setQuery(''); setOpenDoc(''); setOpenTask(''); setSubject(''); setEditingSubject(null); setAskBreaks(false); setSection(next); }
  function showTask(item) { setQuery(''); setOpenDoc(''); setSection('tasks'); setOpenTask(item.id); }

  const stage = useRef(null), rows = useRef(null);
  useArrival(stage, `${state}:${query ? 'buscar' : section}:${section === 'home' && `${answering}${setupSkipped}${registered.length > 0}`}`, { deep: true });
  useFlow(rows, `${subject}:${Boolean(openTask)}`);

  if (state === 'loading') return <main className="gw-personal-space"><p className="gw-edu-empty" role="status">{tr("Abriendo tu espacio…")}</p></main>;
  if (state === 'error') return <main className="gw-personal-space"><div className="gw-edu-card gw-ps-error"><h2>{tr("No pudimos abrir tu espacio personal.")}</h2><p>{notice || tr("Revisa tu conexión.")}</p><button type="button" className="gw-edu-primary" onClick={() => { setState('loading'); void load(); }}>{tr("Volver a intentar")}</button></div></main>;

  const empty = !tasks.length && !documents.length, starting = empty && !registered.length;
  const noted = noting && tasks.find(item => item.id === noting.id);
  const minuteOf = value => ({ day: calendarDay(new Date(value)), minute: mexicoMinutes(new Date(value)) });
  // Las preguntas de tu semana: ocupan la pantalla en un espacio vacío; si ya tienes algo, sólo se ofrecen.
  const canAsk = profile !== 'freelance' && !registered.length && !schoolHours && !setupSkipped, asking = section === 'home' && !query && canAsk && (starting || answering);
  // De qué descansas: de la escuela, del trabajo o de los dos.
  const restKinds = [school && 'school', registered.some(area => area.kind === 'trabajo') && 'work'].filter(Boolean);
  const offerBreaks = !canAsk && !starting && breaks && !comingBreaks(breaks, today).length && restKinds.length > 0 && today >= breaksLater && !(feastOn(today) && feastAnswer === undefined);
  return <>
    <SectionBar label={tr("Secciones de tu espacio personal")} sections={sections.map(([id, label]) => [id, tr(label)])} current={query ? '' : section} onSelect={go} onSettings={settings ? () => setSettingsOpen(true) : undefined}>
      <label className="gw-ps-search"><Search size={16} aria-hidden="true" /><span className="gw-sr-only">{tr("Buscar en tu espacio")}</span>
        <input ref={searchInput} type="search" value={query} onChange={event => setQuery(event.target.value)} placeholder={tr("Buscar tareas y documentos")} />
        <kbd aria-hidden="true">{/Mac/i.test(globalThis.navigator?.platform || '') ? '⌘K' : 'Ctrl K'}</kbd></label>
    </SectionBar>
    <main ref={stage} className="gw-personal-space" data-home={section === 'home' && !query ? '' : undefined} data-docs={section === 'documents' && !query ? '' : undefined} data-look={look?.mode} style={look?.style}>
    {settingsOpen && <ColorsModal title={tr('Ajustes de Mi espacio')} subtitle={tr('Tu equipo no ve este espacio.')} name={tr('Mi espacio')} parts={PERSONAL_PARTS} original={PERSONAL_ORIGINAL} palette={palette}
      hint={tr('Pintan todo tu espacio. Tus materias conservan su color para que las reconozcas.')} label={tr('Así se verá tu espacio')} fieldLabel={tr('Colores de tu espacio')}
      onPreview={setTrying} onSave={saveLook} onDismiss={() => { setTrying(null); setSettingsOpen(false); }}>{leave => <>
      <section className="ar-card"><h2>{tr('Para qué lo usas')}</h2><p className="ar-muted">{PROFILES[profile] ? tr(PROFILES[profile].label) : tr('General: tareas, documentos y fechas.')}</p>
        <p className="ar-muted">{tr('Para sumar otro espacio, como el de artista, usa «Agregar un espacio» en el selector de arriba a la izquierda.')}</p></section>
      <section className="ar-card"><h2>{tr('Ordenar')}</h2><div className="gw-actions">
        {!starting && <button type="button" className="ar-secondary" onClick={() => leave(() => { setTrying(null); setSettingsOpen(false); go('home'); setTimeout(() => document.querySelector('.gw-ph-customize')?.click(), 60); })}>{tr('Personalizar inicio')}</button>}
        <button type="button" className="ar-secondary" onClick={() => leave(() => { setTrying(null); setSettingsOpen(false); go('subjects'); })}>{tr('Tus áreas')}</button></div></section>
      <section className="ar-card"><p className="ar-muted">{tr('Tu GBA ID, tu idioma y tu seguridad están en tu avatar, arriba a la derecha.')}</p></section></>}
    </ColorsModal>}
    <datalist id="gw-ps-subjects">{subjects.map(item => <option key={item} value={item} />)}</datalist>
    <SaveNotice message={notice} action={justNoted && tasks.some(item => item.id === justNoted) ? { label: tr('Cambiar'), run: () => { setNotice(''); setNoting({ id: justNoted, fresh: false }); } } : undefined} onDismiss={() => { setNotice(''); setJustNoted(''); }} />

    {query ? <section className="gw-ps-results" aria-label={tr("Resultados de búsqueda")}>
      <h1 className="gw-ps-h1">Resultados para «{query}»</h1>
      {!results.tasks.length && !results.documents.length && <p className="gw-edu-empty">{tr("No encontramos nada con esas palabras. Prueba con otra o revisa la materia.")}</p>}
      {results.tasks.length > 0 && <div className="gw-edu-card"><div className="gw-edu-card-heading"><h2><Check size={18} aria-hidden="true" />{tr("Tareas")}</h2></div><ul className="gw-ps-tasks">{results.tasks.map(item => <TaskRow key={item.id} task={item} today={today} registered={registered} onToggle={toggle} onOpen={showTask} />)}</ul></div>}
      {results.documents.length > 0 && <div className="gw-edu-card"><div className="gw-edu-card-heading"><h2><FileText size={18} aria-hidden="true" />{tr("Documentos")}</h2></div><DocList docs={results.documents} onOpen={openDocument} /></div>}
    </section>

    : section === 'documents' ? <DocumentsDesk api={api} all={documents} documents={bySubject(documents)} tasks={tasks} subjects={subjects} registered={registered} today={today} minuteOf={minuteOf} notify={setNotice}
      current={openDoc} draft={draft} lesson={currentClass(areas, today, minute)} filter={subject} onFilter={value => { setSubject(value); setOpenDoc(''); }} onOpen={openDocument} onNew={newDraft} onTask={showTask}
      onCreated={(row, key) => { setDocuments(list => [row, ...list]); setOpenDoc(value => !value || value === key ? row.id : value); }}
      onSaved={row => setDocuments(list => [{ ...list.find(d => d.id === row.id), ...row }, ...list.filter(d => d.id !== row.id)])}
      onMissing={id => { setDocuments(list => list.filter(d => d.id !== id)); setOpenDoc(''); }}
      onDeleted={row => { setDocuments(list => list.filter(d => d.id !== row.id)); setTasks(list => list.map(t => t.document_id === row.id ? { ...t, document_id: null } : t)); setOpenDoc(''); setNotice(tr("Documento eliminado.")); }} />

    : <>
      {!['calendar', 'home'].includes(section) && <div className="gw-edu-heading"><div>
        <h1>{tr(PERSONAL_SECTIONS[section])}</h1>
        <p>{section === 'tasks' ? tr("Toca el círculo para marcar una tarea como lista.") : tr("Todo lo que hay en tu semana: escuela, trabajo, deporte y lo tuyo.")}</p></div>
        {section === 'subjects' && <button type="button" className="gw-edu-primary" disabled={busy} onClick={() => { setAreaName(''); setEditingSubject('new'); }}><Plus size={17} aria-hidden="true" />{tr("Nueva área")}</button>}</div>}

      {asking && <DaySetup profile={profile} name={name.split(' ')[0]} draftKey={`gw-ps-armar:${name || 'cuenta'}`} habits={Boolean(checkins)} rests={Boolean(breaks)} busy={busy} onSave={saveSetup} onSkip={skipSetup} />}
      {section === 'home' && !asking && <div className="gh">
        <DayOpen day={day} today={today} minute={minute} name={name.split(' ')[0]} school={school && profile !== 'teacher'} busy={busy} hello={starting} undoTask={tasks.find(item => item.id === undoTask && item.done_at)} onAnswer={answer} onTask={openFromHome} onToggle={toggleFromHome} feastAsk={feastAnswer === undefined ? feastOn(today) : null} feastRest={feastAnswer === false} onFeast={answerFeast} />
        {offerBreaks && <div className="gd-offer" data-rest><b>{tr('¿Cuándo son tus próximas vacaciones?')}</b><span>{tr('Esos días tu horario descansa y no te preguntamos por él.')}</span>
          <p><button type="button" onClick={() => { go('calendar'); setAskBreaks(true); }}>{tr('Poner mis vacaciones')}</button><button type="button" data-later onClick={laterBreaks}>{tr('Todavía no sé')}</button></p></div>}
        {canAsk && <button type="button" className="gd-offer" onClick={() => setAnswering(true)}><b>{tr('Cuéntanos cómo es tu semana')}</b><span>{tr('Con unas preguntas armamos tu horario y {name} sabrá dónde estás.', { name: BRAND.name })}</span></button>}
        {starting && <MentisStart />}
        {starting ? <FirstSteps profile={profile} artist={artist} onTask={() => noteRef.current()} onDocument={() => newDraft({ focus: true })} onCalendar={() => go('calendar')} />
          : <PersonalHome layout={home} available={widgetsAvailable(registered, habits)} onChange={saveHome} onReset={() => saveHome(normalizeHome(null), true)} phone={phone} onPhone={savePhone} render={{
            classes: form => <DayCard form={form} tint={look?.tints.classes} day={day} minute={minute} busy={busy} onAnswer={answer} onReopen={area => hasGrades(area) ? answerNo(area.id, false) : mark(area, today, null, true)} onTask={openFromHome} onOpen={() => go('subjects')} />,
            upcoming: form => <WeekCard form={form} tint={look?.tints.upcoming} week={week} today={today} registered={registered} photos={photos} freshId={freshId} onTask={openFromHome} onTasks={() => go('tasks')} onCalendar={() => go('calendar')} />,
            habits: form => <HabitsCard form={form} tint={look?.tints.habits} areas={areas} checkins={checkins} today={today} busy={busy} onMark={mark} onOpen={() => go('subjects')} />,
            grades: form => <GradesCard form={form} tint={look?.tints.grades} registered={registered} tasks={tasks} today={today} onOpen={() => go('subjects')} />,
            docs: form => <WritingCard form={form} tint={look?.tints.docs} api={api} document={summary.recent[0]} tasks={tasks} today={today} minuteOf={minuteOf} onOpen={openDocument} onNew={() => newDraft({ focus: true })} />,
            counts: () => <CountsCard counts={homeCounts(tasks, today)} tint={look?.tints.counts} onOpen={() => go('tasks')} />
          }} />}
        {!hasTeam && onTeam && <p className="gw-ps-team-hint">{tr("¿Trabajas con un equipo o en un proyecto compartido?")} <button type="button" className="gh-link" onClick={onTeam}>{tr("Cómo unirte")}</button></p>}
      </div>}
      {noted && <NoteSheet key={noted.id} task={noted} fresh={noting.fresh} registered={areas} tasks={tasks} school={block} today={today} photo={photos[noted.id]} onPhoto={api.addPhoto ? addPhoto : undefined} onSave={(item, changes) => saveTask(item, changes, true)}
        onDone={toggleFromHome} onRemove={item => { const area = subjectByName(registered, item.subject); void removeTask(item); if (area) answerNo(area.id, false); }} onMore={item => { setNoting(null); showTask(item); }} onClose={() => setNoting(null)} />}

      {section === 'tasks' && <div className="gw-ps-tasks-layout" data-detail={task ? 'true' : undefined}>
        <div ref={rows}>
          <SubjectFilter subjects={subjects} value={subject} onChange={setSubject} />
          {groupTasks(bySubject(tasks), today).filter(group => showDone || group.key !== 'done').map(group => <section key={group.key} data-flow={`grupo-${group.key}`} className="gw-ps-group" aria-label={group.label}>
            <h2 data-group={group.key}>{group.label} <span>{group.rows.length}</span></h2>
            <ul className="gw-ps-tasks">{group.rows.map(item => <TaskRow key={item.id} task={item} today={today} registered={registered} onToggle={toggleRow} onOpen={row => setOpenTask(row.id)} active={item.id === openTask} />)}</ul>
          </section>)}
          {!bySubject(tasks).some(item => !item.done_at) && <p className="gw-edu-empty">{tasks.length ? tr("¡No tienes tareas pendientes!") : tr("Todavía no anotas nada. Toca «Anotar» y escribe la primera.")}</p>}
          {bySubject(tasks).some(item => item.done_at) && <button type="button" className="gw-edu-text-button gw-ps-show-done" onClick={() => setShowDone(value => !value)}>{showDone ? tr("Ocultar las listas") : `Ver las listas (${bySubject(tasks).filter(item => item.done_at).length})`}</button>}
        </div>
        {task && <TaskDetail task={task} registered={registered} today={today} busy={busy} onSave={saveTask} onToggle={toggle} onDocument={documentFor} onDelete={removeTask} onClose={() => setOpenTask('')} />}
      </div>}

      {section === 'subjects' && <SubjectsSection school={school} schoolHours={schoolHours} onSchool={saveSchool} startName={areaName} onAsk={setupSkipped && !registered.length ? () => { setSetupSkipped(false); try { globalThis.localStorage?.removeItem(setupKey); } catch { /* sin almacenamiento */ } setAnswering(true); go('home'); } : undefined} checkins={checkins} onMark={mark} subjects={registered} tasks={tasks} today={today} busy={busy} editing={editingSubject} onEdit={setEditingSubject}
        onCreate={createSubject} onUpdate={updateSubject} onDelete={deleteSubject} onTasks={tasksOf} />}

      {section === 'calendar' && <PersonalCalendar tasks={tasks} registered={areas} breaks={breaks} restKinds={restKinds} askBreaks={askBreaks} onBreaks={saveBreaks} today={today} busy={busy} onOpen={showTask} onToggle={toggle} onAdd={addTask} />}
    </>}
    {/* El botón de siempre, en todas las secciones. Se quita mientras contestas las preguntas y, en el celular, mientras escribes. */}
    {!asking && !(section === 'documents' && !wide && (openDoc || documents.length > 0)) && !(section === 'subjects' && editingSubject && !wide) && <NoteButton where={where} busy={busy} onClick={() => noteRef.current()} />}
    {composing && <NoteSheet where={composing.where} start={composing.start} registered={areas} tasks={tasks} school={block} today={today} busy={busy} onPhoto={api.addPhoto ? addPhoto : undefined} onCreate={compose} onRepeat={repeat}
      onDraft={text => { unsent.current = text; }} onClose={() => setComposing(null)} />}
    </main>
  </>;
}

// Widget «Pendientes»: números grandes, como en el centro de control.
function CountsCard({ counts, tint, onOpen }) {
  const total = counts.late + counts.today + counts.week + counts.someday, items = [['late', tr('Antes')], ['today', tr('Hoy')], ['week', tr('Semana')], ['someday', tr('Sin día')]], most = Math.max(1, ...items.map(([key]) => counts[key]));
  return <Tile {...(tint || { tone: SUBJECT_COLORS.carmin.ink })} title={tr('Pendientes')} {...(total ? { big: total } : { text: tr('Nada pendiente') })} say={total > 0 && tr('por hacer')} onOpen={onOpen}>
    {/* Cuántas hay de cada una: la barra crece con la que más tiene. */}
    <div className="gd-four" aria-hidden="true">{items.map(([key, short]) => <div key={key} data-k={key} data-none={counts[key] ? undefined : ''}><span><i style={{ '--part': `${counts[key] / most * 100}%` }} /></span><b>{counts[key]}</b><small>{short}</small></div>)}</div></Tile>;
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

function FirstSteps({ profile, artist, onTask, onDocument, onCalendar }) {
  if (profile === 'freelance') {
    const { idea, next } = artistExample(artist);
    const actions = {
      'artist-ideas': { icon: FileText, run: onDocument, label: tr("Escribe una idea"), example: `Por ejemplo, «${idea}».` },
      'artist-work': { icon: Check, run: onTask, label: tr("Anota el siguiente paso"), example: `Por ejemplo, «${next}».` },
      'artist-dates': { icon: CalendarDays, run: onCalendar, label: tr("Revisa tu calendario"), example: tr("Consulta las fechas que pusiste a tus pendientes.") },
    };
    return <section className="gw-ps-first" aria-label={tr("Primeros pasos para artistas independientes")}>
      <ul>{tourForProfile(profile, artist).map(({ id }) => {
        const { icon: Icon, run, label, example } = actions[id];
        return <li key={id}><button type="button" onClick={run}><Icon size={20} aria-hidden="true" /><strong>{label}</strong><span>{example}</span></button></li>;
      })}</ul>
    </section>;
  }
  return <section className="gw-ps-first" aria-label={tr("Primeros pasos")}>
    <ul>
      <li><button type="button" onClick={onTask}><Check size={20} aria-hidden="true" /><strong>{tr("Anota lo que tienes que hacer")}</strong><span>{tr("Con fecha, área y prioridad. Toca el círculo cuando esté lista.")}</span></button></li>
      <li><button type="button" onClick={onDocument}><FileText size={20} aria-hidden="true" /><strong>{tr("Escribe un documento")}</strong><span>Apuntes o borradores con el editor de {BRAND.name}; se guarda solo.</span></button></li>
      <li><button type="button" onClick={onCalendar}><CalendarDays size={20} aria-hidden="true" /><strong>{tr("Mira tu mes")}</strong><span>{tr("Tus fechas aparecen solas en el calendario.")}</span></button></li>
    </ul>
  </section>;
}
