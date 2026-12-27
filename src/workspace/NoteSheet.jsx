import { tr } from './i18n.mjs';
import React, { useEffect, useRef, useState } from 'react';
import { pop, useBeforePaint, usePanel } from './motion.mjs';
import { resizeFrom } from './modalMotion.mjs';
import { Camera, Check, ChevronDown, Flag, Plus, X } from 'lucide-react';
import { dateFromDay, dayFromDate, kindOf, nextClassDay, normalize, quickTask, subjectByName } from './personalModel.mjs';
import { clockText, dayOfMonth, shortDay } from './homeDates.mjs';
import { dateChoices, isAutoTitle } from './personalDay.mjs';
import { areasByToday } from './daySetup.mjs';
import { subjectStyle } from './PersonalSubjects.jsx';
import { guessArea } from './subjectTopics.mjs';

// Anotar, en una sola hoja para todo Mi espacio: una línea para escribir y, debajo, lo que Grana ya sabe (dónde estás y
// para cuándo). Casi nunca hay que tocar nada más. Si ya está guardada (`task`), aquí se completa o se cambia.
const KINDS = ['Leer', 'Ejercicios', 'Investigar', 'Escribir', 'Traer', 'Estudiar'];
export const autoTitle = subject => subject ? tr('Tarea de {name}', { name: subject }) : tr('Tarea nueva');

// «en Matemáticas», «en la escuela»: para el botón y el encabezado.
export const placeName = where => !where ? '' : where.kind === 'school' ? tr('la escuela') : where.name;
export function NoteButton({ where, busy, onClick }) {
  const name = placeName(where);
  return <button type="button" className="gd-note" disabled={busy} onClick={onClick} style={where?.area ? subjectStyle(where.area.color) : undefined}><Plus size={18} aria-hidden="true" /><span>{name ? tr('Anotar en {name}', { name }) : tr('Anotar')}</span></button>;
}
const whereText = where => !where ? tr('¿Qué tienes que hacer?')
  : where.state === 'after' ? tr('Acabas de salir de {name}.', { name: placeName(where) })
    : where.state === 'soon' ? tr('{name} está por empezar.', { name: placeName(where) })
      : tr('Estás en {name} hasta las {time}.', { name: placeName(where), time: clockText(where.until) });
// Para cuándo es algo de esta área si no dices otra cosa: la próxima vez que toca.
export const usualDay = (area, today) => nextClassDay(area, today);

export default function NoteSheet({ task = null, where = null, start = {}, fresh, registered, tasks = [], school, today, photo, busy, onCreate, onSave, onPhoto, onRemove, onDone, onMore, onRepeat, onDraft, onClose }) {
  const dialog = useRef(null), input = useRef(null), done = useRef(null), height = useRef(0), sizing = useRef(null);
  usePanel(dialog);
  // En la escuela, sin saber en cuál clase: se pregunta de qué materia es, con las de hoy primero.
  const atSchool = where?.kind === 'school' || (task && school && normalize(task.subject) === normalize(school.name)), studies = registered.some(item => kindOf(item) === 'materia'), which = atSchool && studies;
  const place = where?.kind === 'school' ? which ? '' : tr('Escuela') : where?.name || '';
  const [first] = useState(() => task ? isAutoTitle(task.title, task.subject) ? '' : task.title : start.text || ''), [text, setText] = useState(first);
  const [pick, setPick] = useState(() => ({ ...('subject' in start && { subject: start.subject }), ...('day' in start && { day: start.day }) }));
  const [open, setOpen] = useState(which ? 'area' : ''), [file, setFile] = useState(null), [sending, setSending] = useState(false);

  // Lo escrito manda sobre lo que se supone («#mate», «viernes», «!»), y lo que tocas manda sobre lo escrito.
  const areas = school ? [...registered, school] : registered;
  // De qué habla lo escrito: «investigar qué es la parábola» es de Matemáticas. Un tema claro gana al lugar donde estás; una
  // palabra suelta de escuela («apuntes»), no. Al completar una tarea sólo se busca si todavía no tenía materia.
  const home = subjectByName(areas, place), looking = pick.subject == null && (!task || ((!task.subject || which) && text !== first));
  const about = looking ? guessArea(text, registered, { tasks, here: where?.area, nextDay: item => usualDay(item, today) }) : null;
  const guess = about && (about.sure || !home || kindOf(home) !== 'materia') ? about : null;
  const parsed = task ? { title: text.trim() } : quickTask(text, today, areas, { fallbackSubject: pick.subject ?? (guess?.subject || place) });
  const guessed = !parsed.subject && guess?.subject ? guess.area ? guess.subject : tr(guess.subject) : '';
  const asks = which || (studies && !parsed.subject && Boolean(guess?.school) && !guessed);
  const subject = pick.subject ?? parsed.subject ?? (guessed || (task ? task.subject || '' : asks && !which ? '' : place));
  const area = subjectByName(areas, subject), unsaid = asks && (which ? !subject || area === school : pick.subject == null), next = usualDay(unsaid ? school : area, today);
  const day = 'day' in pick ? pick.day : task ? fresh && guessed && next != null && dayFromDate(task.due_on) === (usualDay(subjectByName(areas, task.subject), today) ?? today + 1) ? next : dayFromDate(task.due_on) : parsed.day ?? next;
  const priority = pick.priority ?? parsed.priority ?? (task?.priority || 'normal');
  const homework = unsaid || (Boolean(area) && kindOf(area) === 'materia'), auto = !parsed.title;
  const title = parsed.title || (homework || task ? autoTitle(subject) : '');

  // Lo que cambió desde lo último guardado. Se guarda al cerrar y también si la app se va al fondo.
  const live = useRef({}), saving = useRef(Promise.resolve());
  live.current = { task: (live.current.task?.revision || 0) > (task?.revision || 0) ? live.current.task : task, title, auto, subject, day, priority, onSave };
  function commit() {
    saving.current = saving.current.then(() => {
      const now = live.current, row = now.task;
      if (!row) return null;
      const values = { title: now.title.slice(0, 160), subject: now.subject, due_on: dateFromDay(now.day), priority: now.priority };
      const same = now.auto && isAutoTitle(row.title, row.subject) && normalize(row.subject) === normalize(now.subject);
      const changes = Object.fromEntries(Object.entries(values).filter(([key, value]) => value !== (row[key] ?? (key === 'due_on' ? null : key === 'priority' ? 'normal' : '')) && !(same && key === 'title')));
      return Object.keys(changes).length ? now.onSave(row, changes).then(saved => { if (saved) live.current.task = saved; }) : null;
    });
    return saving.current;
  }
  useEffect(() => {
    const node = dialog.current;
    (task ? done : input).current?.focus({ preventScroll: true });
    const hidden = () => { if (document.visibilityState === 'hidden') void commit(); };
    document.addEventListener('visibilitychange', hidden);
    return () => { document.removeEventListener('visibilitychange', hidden); if (node?.open) node.close(); };
  }, []);
  // Cerrar una nota nueva no la guarda ni la pierde: al abrir otra vez, el texto sigue ahí.
  function close() { if (task) void commit(); else onDraft?.(text); onClose(); }
  async function submit(event) {
    event.preventDefault();
    if (task) { close(); return; }
    if (!title || busy || sending) return;
    setSending(true);
    if (await onCreate({ title: title.slice(0, 160), subject, day, priority }, file)) { onDraft?.(''); onClose(); } else setSending(false);
  }
  const focusEnd = () => requestAnimationFrame(() => { const node = input.current; node?.focus(); node?.setSelectionRange(node.value.length, node.value.length); });
  function pickSubject(name) {
    const before = next, after = usualDay(subjectByName(areas, name), today);
    setPick(current => ({ ...current, subject: name, ...(task && day === (before ?? today + 1) && after != null && { day: after }) })); setOpen('');
  }
  const pickDay = value => { setPick(current => ({ ...current, day: value })); setOpen(''); };
  async function shoot(event) {
    const taken = event.target.files?.[0]; event.target.value = '';
    if (!taken) return;
    if (!task) { setFile(taken); return; }
    setSending(true); await onPhoto(live.current.task, taken); setSending(false);
  }
  const dayText = value => value === today ? tr('Hoy') : value === today + 1 ? tr('Mañana') : `${shortDay(value)} ${dayOfMonth(value)}`;
  const nextText = homework ? tr('próxima clase') : tr('próxima vez');
  const studying = which || kindOf(subjectByName(areas, pick.subject ?? (task ? task.subject : place)) || { kind: 'personal' }) === 'materia';
  const kindWords = studying && (!text.trim() || KINDS.some(word => normalize(text) === normalize(tr(word))));
  const days = [...new Set([today, ...dateChoices(area, today, day).days])].sort((a, b) => a - b);

  // Al abrir una lista de opciones la hoja crece poco a poco en vez de brincar.
  const shape = `${open}:${Boolean(kindWords)}:${Boolean(file)}`;
  useBeforePaint(() => {
    const node = dialog.current;
    if (!node) return;
    sizing.current = resizeFrom(node, height.current, sizing.current);
    height.current = node.offsetHeight;
  }, [shape]);

  return <dialog ref={dialog} className="gd-pane" data-new={task ? undefined : ''} aria-labelledby="gd-pane-title" style={subjectStyle(area?.color)}
    onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === dialog.current) close(); }}>
    <form onSubmit={submit}>
      <div className="gd-head"><h2 id="gd-pane-title">{!task ? whereText(where) : fresh ? <span className="gd-got"><Check size={18} aria-hidden="true" />{tr('Ya quedó anotada')}</span> : tr('Cambiar la tarea')}</h2>
        <button type="button" className="gd-x" aria-label={tr('Cerrar')} onClick={close}><X size={19} aria-hidden="true" /></button></div>
      <div className="gd-what"><input ref={input} type="text" value={text} maxLength={200} autoComplete="off" enterKeyHint="done" aria-label={tr('Qué tienes que hacer')} placeholder={homework ? tr('Escribe la tarea') : tr('Escríbelo aquí')} onChange={event => setText(event.target.value)} />
        {onPhoto && !photo && !file && <label className="gd-camera" title={tr('Tomar foto')} data-busy={sending || undefined}><Camera size={22} aria-hidden="true" /><input type="file" accept="image/*" capture="environment" disabled={sending} aria-label={tr('Tomar foto')} onChange={shoot} /></label>}</div>
      {kindWords && <div className="gd-chips gd-kinds" role="group" aria-label={tr('Empezar con')}>{KINDS.map(word => <button type="button" key={word} onClick={() => { setText(`${tr(word)} `); focusEnd(); }}>{tr(word)}</button>)}</div>}
      {file && <p className="gd-file"><Check size={16} aria-hidden="true" />{tr('Foto lista')}<button type="button" className="gh-link" onClick={() => setFile(null)}>{tr('Quitar')}</button></p>}
      {photo && <a href={photo} target="_blank" rel="noopener noreferrer"><img className="gd-photo" src={photo} alt={tr('Foto de la tarea')} /></a>}
      <div className="gd-known">
        {(areas.length > 0 || subject) && <button type="button" data-area="" data-set={subject && !unsaid ? '' : undefined} aria-expanded={open === 'area'} onClick={() => setOpen(open === 'area' ? '' : 'area')}>{unsaid ? tr('¿De qué materia?') : <span>{subject || tr('Sin área')}</span>}{guessed && !unsaid && <small>{tr('por «{word}»', { word: guess.because })}</small>}<ChevronDown size={15} aria-hidden="true" /></button>}
        <button type="button" data-day={day != null ? '' : undefined} aria-expanded={open === 'day'} onClick={() => setOpen(open === 'day' ? '' : 'day')}>{day == null ? tr('Sin fecha') : dayText(day)}{day != null && day === next && !unsaid && <small>{nextText}</small>}<ChevronDown size={15} aria-hidden="true" /></button>
        <button type="button" className="gd-flag" aria-pressed={priority !== 'normal'} aria-label={tr('Importante')} title={tr('Importante')} onClick={event => { pop(event.currentTarget); setPick(current => ({ ...current, priority: priority === 'normal' ? 'high' : 'normal' })); }}><Flag size={17} aria-hidden="true" /></button>
      </div>
      {open === 'area' && <div className="gd-chips" role="group" aria-label={tr('Área')}>{areasByToday(registered, today).map(item => <button type="button" key={item.id} style={subjectStyle(item.color)} aria-pressed={normalize(item.name) === normalize(subject)} onClick={() => pickSubject(item.name)}>{item.name}</button>)}
        <button type="button" style={subjectStyle('')} aria-pressed={!subject && !unsaid} onClick={() => pickSubject('')}>{tr('Sin área')}</button></div>}
      {open === 'day' && <div className="gd-chips" role="group" aria-label={tr('¿Para cuándo?')}>{days.map(value => <button type="button" key={value} aria-pressed={value === day} onClick={() => pickDay(value)}>{dayText(value)}{value === next && !unsaid && `, ${nextText}`}</button>)}
        <label>{tr('Otro día')}<input type="date" value={dateFromDay(day) || ''} aria-label={tr('Elegir otra fecha')} onChange={event => event.target.value && pickDay(dayFromDate(event.target.value))} /></label>
        <button type="button" aria-pressed={day == null} onClick={() => pickDay(null)}>{tr('Sin fecha')}</button>
        {onRepeat && !task && <button type="button" onClick={() => { onRepeat(parsed.title); onClose(); }}>{tr('Cada semana')}</button>}</div>}
      <div className="gd-foot">
        {task ? <button type="button" className="gd-drop" onClick={() => { void saving.current.then(() => onRemove(live.current.task)); onClose(); }}>{tr('Quitar')}</button> : null}
        {task && !fresh && <><button type="button" className="gh-link" onClick={() => { void commit().then(() => onDone(live.current.task)); onClose(); }}>{tr('Ya la hice')}</button><button type="button" className="gh-link" onClick={() => { void commit(); onMore(task); }}>{tr('Más')}</button></>}
        <button ref={done} type="submit" className="gh-btn" disabled={!task && (!title || busy || sending)}>{task ? tr('Listo') : auto && title ? tr('Guardar así') : tr('Guardar')}</button></div>
    </form>
  </dialog>;
}
