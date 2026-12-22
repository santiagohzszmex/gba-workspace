import { tr } from './i18n.mjs';
import React, { useEffect, useRef, useState } from 'react';
import { Camera, Check } from 'lucide-react';
import { dateFromDay, dayFromDate, nextClassDay, normalize, subjectByName } from './personalModel.mjs';
import { dateChoices, isAutoTitle } from './personalDay.mjs';
import { forDay } from './PersonalDay.jsx';
import { dayOfMonth, shortDay } from './homeDates.mjs';
import { subjectStyle } from './PersonalSubjects.jsx';

// Anotar: la tarea ya está guardada cuando se abre esta hoja. Aquí sólo se completa, si da tiempo: qué era (un toque,
// unas palabras o una foto) y para cuándo. Cerrar por donde sea guarda lo que hayas puesto.
const KINDS = ['Leer', 'Ejercicios', 'Investigar', 'Escribir', 'Traer', 'Estudiar'];
export const autoTitle = subject => subject ? tr('Tarea de {name}', { name: subject }) : tr('Tarea nueva');

export default function NoteSheet({ task, fresh, free, registered, today, photo, onSave, onPhoto, onRemove, onDone, onMore, onClose }) {
  const dialog = useRef(null), input = useRef(null), done = useRef(null);
  const [draft, setDraft] = useState(() => ({ text: isAutoTitle(task.title, task.subject) ? '' : task.title, subject: task.subject || '', day: dayFromDate(task.due_on) }));
  const [sending, setSending] = useState(false);
  // La fila más nueva: la que llega de la pantalla o la que devolvió el último guardado (ya con la hoja cerrada).
  const live = useRef({}); live.current = { task: (live.current.task?.revision || 0) > task.revision ? live.current.task : task, draft, onSave };
  const area = subjectByName(registered, draft.subject), choices = dateChoices(area, today, draft.day);
  const title = draft.text.trim() || autoTitle(draft.subject);

  // Lo que cambió desde lo último guardado. Se guarda al cerrar y también si la app se va al fondo.
  const saving = useRef(Promise.resolve());
  function commit() {
    saving.current = saving.current.then(() => {
      const { task: row, draft: now, onSave: save } = live.current, next = { title: (now.text.trim() || autoTitle(now.subject)).slice(0, 160), subject: now.subject, due_on: dateFromDay(now.day) };
      const auto = !now.text.trim() && isAutoTitle(row.title, row.subject) && normalize(row.subject) === normalize(now.subject);
      const changes = Object.fromEntries(Object.entries(next).filter(([key, value]) => value !== (row[key] ?? (key === 'due_on' ? null : '')) && !(auto && key === 'title')));
      return Object.keys(changes).length ? save(row, changes).then(saved => { if (saved) live.current.task = saved; }) : null;
    });
    return saving.current;
  }
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal?.();
    done.current?.focus({ preventScroll: true });
    const hidden = () => { if (document.visibilityState === 'hidden') void commit(); };
    document.addEventListener('visibilitychange', hidden);
    return () => { document.removeEventListener('visibilitychange', hidden); if (node?.open) node.close(); };
  }, []);
  function close() { void commit(); onClose(); }
  function kind(word) {
    const rest = draft.text.replace(new RegExp(`^(${KINDS.map(item => tr(item)).join('|')})\\s*`, 'i'), '');
    setDraft({ ...draft, text: `${tr(word)} ${rest}` });
    requestAnimationFrame(() => { const node = input.current; node?.focus(); node?.setSelectionRange(node.value.length, node.value.length); });
  }
  // Al cambiar de clase, si la fecha era la próxima clase, pasa a la próxima de la nueva.
  function pickSubject(name) {
    const before = nextClassDay(area, today) ?? today + 1, next = nextClassDay(subjectByName(registered, name), today) ?? today + 1;
    setDraft({ ...draft, subject: name, day: draft.day === before ? next : draft.day });
  }
  async function shoot(event) {
    const file = event.target.files?.[0]; event.target.value = '';
    if (!file) return;
    setSending(true); await onPhoto(live.current.task, file); setSending(false);
  }
  const dayText = day => day === today ? tr('hoy') : day === today + 1 ? tr('mañana') : `${shortDay(day)} ${dayOfMonth(day)}`;
  return <dialog ref={dialog} className="gd-pane" aria-labelledby="gd-pane-title" style={subjectStyle(area?.color)}
    onCancel={event => { event.preventDefault(); close(); }} onClick={event => { if (event.target === dialog.current) close(); }}>
    <form onSubmit={event => { event.preventDefault(); close(); }}>
      {fresh ? <p className="gd-got" role="status"><Check size={18} aria-hidden="true" />{tr('Ya quedó anotada')}</p>
        : <div className="gd-more"><button type="button" className="gh-link" onClick={() => { void commit().then(() => onDone(live.current.task)); onClose(); }}><Check size={16} aria-hidden="true" />{tr('Ya la hice')}</button>
          <button type="button" className="gh-link" onClick={() => { void commit(); onMore(task); }}>{tr('Notas, calificación y documento')}</button></div>}
      <h2 id="gd-pane-title">{draft.day == null ? title : `${title}, ${forDay(draft.day, today, true)}`}</h2>
      {free && registered.length > 0 && <div><h3>{tr('¿De qué clase?')}</h3><div className="gd-chips">{registered.map(item => <button type="button" key={item.id} style={subjectStyle(item.color)} aria-pressed={normalize(item.name) === normalize(draft.subject)} onClick={() => pickSubject(item.name)}>{item.name}</button>)}
        <button type="button" style={subjectStyle('')} aria-pressed={!draft.subject} onClick={() => pickSubject('')}>{tr('Otra cosa')}</button></div></div>}
      <div><h3>{tr('¿Qué era? Si no te da tiempo, déjalo así.')}</h3>
        <div className="gd-chips">{KINDS.map(word => <button type="button" key={word} aria-pressed={normalize(draft.text).startsWith(normalize(tr(word)))} onClick={() => kind(word)}>{tr(word)}</button>)}</div>
        <div className="gd-what"><input ref={input} type="text" value={draft.text} maxLength={160} autoComplete="off" aria-label={tr('Qué era la tarea')} placeholder={onPhoto ? tr('Escríbelo o tómale foto') : tr('Escríbelo aquí')} onChange={event => setDraft({ ...draft, text: event.target.value })} />
          {onPhoto && !photo && <label className="gd-camera" title={tr('Foto del pizarrón')} data-busy={sending || undefined}><Camera size={23} aria-hidden="true" /><input type="file" accept="image/*" capture="environment" disabled={sending} aria-label={tr('Foto del pizarrón')} onChange={shoot} /></label>}</div>
        {sending && <p className="gh-say" role="status" style={{ marginTop: 8 }}>{tr('Guardando la foto…')}</p>}</div>
      {photo && <a href={photo} target="_blank" rel="noopener noreferrer"><img className="gd-photo" src={photo} alt={tr('Foto de la tarea')} /></a>}
      <div><h3>{tr('¿Para cuándo?')}</h3><div className="gd-chips">{choices.days.map(day => <button type="button" key={day} aria-pressed={day === draft.day} onClick={() => setDraft({ ...draft, day })}>{dayText(day)}{day === choices.next && `, ${tr('próxima clase')}`}</button>)}
        <label>{tr('Otro día')}<input type="date" value={dateFromDay(draft.day) || ''} aria-label={tr('Elegir otra fecha')} onChange={event => event.target.value && setDraft({ ...draft, day: dayFromDate(event.target.value) })} /></label></div></div>
      <div className="gd-foot"><button type="button" className="gd-drop" onClick={() => { void saving.current.then(() => onRemove(live.current.task)); onClose(); }}>{tr('Quitar')}</button>
        <button ref={done} type="submit" className="gh-btn">{tr('Listo')}</button></div>
    </form>
  </dialog>;
}
