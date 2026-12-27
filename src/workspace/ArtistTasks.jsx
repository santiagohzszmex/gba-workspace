import React, { useEffect, useRef, useState } from 'react';
import { CalendarDays, Check, MessageCircle, Plus, Send, Star, Trash2, UserPlus } from 'lucide-react';
import { addComment, initials, removeComment } from './artistModel.mjs';
import { completeMention, firstName, isLinked, mentionOptions, personInLine, personName, taskPerson, tasksFor, waitsForReply, workPeople } from './artistTeam.mjs';
import { CommentList } from './ArtistMoments';
import { artistTaskLine } from './personalModel.mjs';
import { calendarDay } from './calendarModel.mjs';
import { dueDate as deadlineDate, tr } from './i18n.mjs';
import { pop, useFlow } from './motion.mjs';
import './artistTeam.css';

// Pendientes de una obra: una línea para agregar y una fila por pendiente. Quién lo hace, cuándo y lo que se habla de él
// están en la misma fila. No hay áreas, revisiones ni formularios aparte.

export const TeamAvatar = ({ name, invited = false }) => <span className="ar-team-avatar" data-invited={invited || undefined} aria-hidden="true">{initials(name)}</span>;

// La conversación de un pendiente. `me` es quien la está viendo ('' = el artista).
export function TaskTalk({ task, space, me = '', canWrite = true, busy, autoFocus = false, onComments }) {
  const [text, setText] = useState('');
  const list = task.comments || [];
  // A quién le llega: a quien le toca, a quien la dejó contigo o, si es sólo tuyo, al equipo.
  const other = task.personId && task.personId !== me ? task.personId : me ? '' : null;
  const name = other === null ? '' : firstName(personName(space, other, me));
  const label = name ? tr('Escríbele a {name}', { name }) : tr('Escribe un mensaje');
  async function send(event) {
    event.preventDefault();
    if (!text.trim() || busy) return;
    setText('');
    // Si no salió, lo escrito regresa a la caja.
    if (await onComments(task, addComment(list, { by: me, text, now: new Date().toISOString() })) === false) setText(now => now || text);
  }
  return <div className="ar-talk">
    {list.length > 0 && <CommentList list={list} me={me} author={id => personName(space, id, me)} onRemove={canWrite ? comment => onComments(task, removeComment(list, comment.id), comment) : undefined} />}
    {canWrite ? <form className="ar-comment-form" onSubmit={send}>
      <input value={text} maxLength={500} autoFocus={autoFocus} placeholder={`${label}…`} aria-label={label} onChange={event => setText(event.target.value)} />
      <button type="submit" className="ar-icon-button" disabled={!text.trim() || busy} aria-label={tr('Enviar mensaje')}><Send size={15} aria-hidden="true" /></button>
    </form> : !list.length && <p className="ar-muted">{tr('Todavía no hay mensajes.')}</p>}
  </div>;
}

// `quiet`: la conversación es de otros; se puede leer, pero no espera nada de quien la ve.
export function TalkButton({ task, me = '', quiet = false, open, controls, onClick, label = '' }) {
  const count = (task.comments || []).length, waiting = !quiet && waitsForReply(task, me);
  const said = [count ? tr(count === 1 ? '1 mensaje' : '{n} mensajes', { n: count }) : tr('Conversación'), waiting && tr('Espera tu respuesta')].filter(Boolean).join('. ');
  return <button type="button" className="ar-talk-button" data-empty={!count || undefined} data-waiting={Boolean(waiting) || undefined} aria-expanded={open} aria-controls={controls} aria-label={label || `${said}: ${task.title}`} title={label || said} onClick={onClick}>
    <MessageCircle size={15} aria-hidden="true" />{count > 0 && <span>{count}</span>}</button>;
}

// Un pendiente se edita en su propia fila: el nombre se cambia ahí mismo, la persona y la fecha se eligen en su chip, la
// estrella lo manda a Inicio y la papelera lo quita (con «Deshacer»). El globo abre los detalles y la conversación.
function TaskRow({ space, task, people, live, busy, startOpen, onSave, onDelete, onToggle, onComments, onInvite }) {
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes || '');
  const [open, setOpen] = useState(startOpen);
  const date = useRef(null), row = useRef(null);
  const person = taskPerson(space, task), panel = `ar-task-${task.id}`;
  useEffect(() => setTitle(task.title), [task.title]);
  useEffect(() => setNotes(task.notes || ''), [task.notes]);
  useEffect(() => { if (startOpen) { setOpen(true); row.current?.scrollIntoView?.({ block: 'center' }); } }, [startOpen]);
  const commitTitle = () => { const next = title.trim(); if (!next) setTitle(task.title); else if (next !== task.title) onSave({ ...task, title: next }, { quiet: true }); };
  const commitNotes = () => { if (notes.trim() !== (task.notes || '')) onSave({ ...task, notes: notes.trim() }, { quiet: true }); };
  // Con una persona elegida o en una obra con equipo hay conversación; si trabajas en solitario, sólo los detalles.
  const talks = people.some(item => isLinked(item, live)) || (task.comments || []).length > 0;
  return <li ref={row} className="ar-task" data-flow={task.id} data-open={open || undefined}>
    <div className="ar-task-row" data-done={task.done || undefined} data-important={task.important || undefined}>
      <button type="button" className="ar-check-button" aria-pressed={task.done} aria-label={task.done ? tr('Reabrir: {title}', { title: task.title }) : tr('Marcar como listo: {title}', { title: task.title })} disabled={busy} onClick={event => { pop(event.currentTarget); onToggle(task); }}>{task.done && <Check size={13} aria-hidden="true" />}</button>
      <input className="ar-task-title" value={title} maxLength={180} aria-label={tr('Nombre del pendiente')} onChange={event => setTitle(event.target.value)} onBlur={commitTitle}
        onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') { setTitle(task.title); event.currentTarget.blur(); } }} />
      <span className="ar-task-tools">
        <TalkButton task={task} open={open} controls={panel} onClick={() => setOpen(value => !value)} label={talks ? '' : tr('Detalles de {title}', { title: task.title })} />
        <label className="ar-date-chip ar-person-chip" data-empty={!person || undefined}>
          {person ? <TeamAvatar name={person.name} invited={person.status === 'invited'} /> : <UserPlus size={13} aria-hidden="true" />}<span>{person ? firstName(person.name) : tr('Persona')}</span>
          <select value={person?.id || ''} disabled={busy} aria-label={tr('Quién lo hace')} title={person?.status === 'invited' ? tr('Lo verá cuando acepte la invitación') : undefined}
            onChange={event => event.target.value === '+' ? onInvite() : onSave({ ...task, personId: event.target.value }, { quiet: true })}>
            <option value="">{tr('Tú')}</option>{people.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}<option value="+">{tr('Invitar a alguien…')}</option>
          </select>
        </label>
        <label className="ar-date-chip" data-empty={!task.due || undefined} onClick={() => { try { date.current?.showPicker?.(); } catch { /* el navegador abre su selector */ } }}>
          <CalendarDays size={13} aria-hidden="true" /><span>{task.due ? deadlineDate(task.due) : tr('Fecha')}</span>
          <input ref={date} type="date" value={task.due || ''} aria-label={tr('Fecha del pendiente')} onChange={event => onSave({ ...task, due: event.target.value }, { quiet: true })} />
        </label>
        <button type="button" className="ar-star-button" aria-pressed={Boolean(task.important)} title={task.important ? tr('Importante: aparece en Inicio') : tr('Marcar como importante')} aria-label={task.important ? tr('Quitar de importantes') : tr('Marcar como importante')} onClick={() => onSave({ ...task, important: !task.important }, { quiet: true })}><Star size={15} aria-hidden="true" /></button>
        <button type="button" className="ar-icon-button ar-row-delete" aria-label={tr('Quitar {title}', { title: task.title })} onClick={() => onDelete(task)}><Trash2 size={14} aria-hidden="true" /></button>
      </span>
    </div>
    {open && <div className="ar-task-open" id={panel}>
      <textarea className="ar-task-notes" rows={Math.min(6, Math.max(1, notes.split('\n').length))} value={notes} maxLength={1000} aria-label={tr('Detalles del pendiente')} placeholder={tr('Agrega detalles: lugar, medidas, referencias…')} onChange={event => setNotes(event.target.value)} onBlur={commitNotes} />
      {talks && <TaskTalk task={task} space={space} busy={busy} autoFocus={!startOpen} onComments={onComments} />}
      <button type="button" className="ar-text-button ar-danger ar-task-remove" onClick={() => onDelete(task)}><Trash2 size={14} aria-hidden="true" />{tr('Quitar pendiente')}</button>
    </div>}
  </li>;
}

export function WorkView({ space, project, live = false, taskId = '', busy, onAdd, onSave, onDelete, onToggle, onComments, onInvite }) {
  const [line, setLine] = useState('');
  const [who, setWho] = useState('all');
  const [showDone, setShowDone] = useState(false);
  const input = useRef(null);
  const people = workPeople(space, project.id);
  const important = /(^|\s)!(?=\s|$)/.test(line);
  const named = personInLine(line.replace(/(^|\s)!(?=\s|$)/g, ' '), people);
  const parsed = artistTaskLine(named.text, calendarDay(new Date()));
  const given = people.find(person => person.id === named.personId);
  const options = mentionOptions(line, people);
  const all = space.tasks.filter(task => task.projectId === project.id)
    .sort((a, b) => Number(a.done) - Number(b.done) || Number(Boolean(b.important)) - Number(Boolean(a.important)) || (a.due || '9999').localeCompare(b.due || '9999'));
  // Los filtros sólo aparecen cuando alguien más tiene un pendiente en la obra.
  const busyPeople = people.filter(person => all.some(task => !task.done && taskPerson(space, task)?.id === person.id));
  const filter = who === 'all' || who === '' || busyPeople.some(person => person.id === who) ? who : 'all';
  const tasks = tasksFor(space, all, busyPeople.length ? filter : 'all');
  const open = tasks.filter(task => !task.done), done = tasks.filter(task => task.done);
  async function add(event) {
    event.preventDefault();
    if (!parsed.title) return;
    if (await onAdd({ title: parsed.title, due: parsed.due, important, personId: named.personId })) { setLine(''); setWho('all'); }
  }
  // Llegar a un pendiente ya terminado (desde un aviso) también lo enseña.
  const targetDone = done.some(task => task.id === taskId);
  useEffect(() => { if (targetDone) setShowDone(true); }, [targetDone, taskId]);
  const row = task => <TaskRow key={task.id} space={space} task={task} people={people} live={live} busy={busy} startOpen={task.id === taskId} onSave={onSave} onDelete={onDelete} onToggle={onToggle} onComments={onComments} onInvite={onInvite} />;
  const list = useRef(null);
  useFlow(list, filter);
  const filters = [['all', tr('Todos')], ['', tr('Tuyos')], ...busyPeople.map(person => [person.id, firstName(person.name)])];
  return <section ref={list} className="ar-card ar-work">
    <div className="ar-quick-wrap">
      <form className="ar-quick" onSubmit={add}>
        <Plus size={17} aria-hidden="true" />
        <input ref={input} value={line} onChange={event => setLine(event.target.value)} maxLength={180} aria-label={tr('Nuevo pendiente')}
          placeholder={people.length ? tr('Escribe un pendiente… «Fotos de la portada @{name} viernes»', { name: firstName(people[0].name) }) : tr('Escribe un pendiente y pulsa Enter… «Mezclar Sodio viernes !»')} />
        {(parsed.due || important || given) && <span className="ar-quick-chips" aria-live="polite">{important && <span className="ar-chip ar-chip-star"><Star size={12} aria-hidden="true" />{tr('Importante')}</span>}
          {given && <span className="ar-chip">{firstName(given.name)}</span>}{parsed.due && <span className="ar-chip"><CalendarDays size={12} aria-hidden="true" />{deadlineDate(parsed.due)}</span>}</span>}
      </form>
      {options.length > 0 && <ul className="ar-mentions" aria-label={tr('Quién lo hace')}>{options.map(person => <li key={person.id}><button type="button" onClick={() => { setLine(completeMention(line, person)); input.current?.focus(); }}><TeamAvatar name={person.name} invited={person.status === 'invited'} />{person.name}<small>{tr(person.role)}</small></button></li>)}</ul>}
    </div>
    {busyPeople.length > 0 && <div className="ar-who" role="group" aria-label={tr('Ver pendientes de')}>{filters.map(([id, label]) => <button type="button" key={id} aria-pressed={filter === id} onClick={() => setWho(id)}>{label}</button>)}</div>}
    {open.length ? <ul className="ar-task-list ar-task-rows">{open.map(row)}</ul> : <p className="ar-empty-line">{filter === 'all' ? tr('Sin pendientes. Escribe el siguiente paso de la obra.') : tr('Nada pendiente aquí.')}</p>}
    <p className="ar-hint"><Star size={12} aria-hidden="true" />{tr('La estrella lo pone en Inicio · «!» al escribir hace lo mismo.')}</p>
    {done.length > 0 && <><button type="button" className="ar-text-button" aria-expanded={showDone} onClick={() => setShowDone(value => !value)}>{showDone ? tr('Ocultar terminados') : tr('Ver terminados ({n})', { n: done.length })}</button>
      {showDone && <ul className="ar-task-list ar-task-rows">{done.map(row)}</ul>}</>}
  </section>;
}
