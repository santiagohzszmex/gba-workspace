import { tr, locale } from './i18n.mjs';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight, Clock3, Plus, X } from 'lucide-react';
import { TaskDates } from './DeadlineViews';
import { deadlineInput, deliveryGroup, mexicoInstant, withDeadlineFacts } from './deadlines.mjs';
import { canReviewTask, hasReviewPermission, taskIsMine } from './documentModel';
import { calendarDate, calendarDay, calendarMonth, indexCalendarDays, monthDays, busiestCalendarDays } from './calendarModel.mjs';
import { dateLabel, STATES } from './gimgModel';
import './editionCalendar.css';

const eventTypes = { deadline: 'Entrega', review: 'Revisión', milestone: 'Hito', editorial: 'Fecha editorial' };
const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const filters = { all: 'Todas las fechas', mine: 'Mis asignaciones', review: 'Por revisar' };
const shifts = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const dateFormat = options => new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'UTC' });
const isoDay = day => calendarDate(day).toISOString().slice(0, 10);
function inputValue(instant) {
  if (!instant) return '';
  const { date, time } = deadlineInput(instant);
  return `${date}T${time}`;
}
const fromInput = value => value ? mexicoInstant(...value.split('T')) : null;

function EventForm({ event, day, busy, onSave, onCancel }) {
  const [error, setError] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (busy) return;
    const fields = new FormData(e.currentTarget);
    try {
      const title = fields.get('title').trim();
      const starts_at = fromInput(fields.get('starts_at'));
      const ends_at = fromInput(fields.get('ends_at'));
      if (!title) throw Error(tr("Escribe un título."));
      if (ends_at && ends_at < starts_at) throw Error(tr("El fin debe ser posterior o igual al inicio."));
      setError('');
      await onSave({ title, starts_at, ends_at, kind: event?.kind ?? fields.get('kind'), ...(event && { id: event.id }) }, event?.revision);
    } catch (problem) { setError(problem.message); }
  }

  return <form className="gw-cal-form" onSubmit={submit} aria-label={event ? tr("Editar fecha") : tr("Añadir fecha")}>
    <div className="gw-cal-form-head"><h3>{event ? tr("Editar fecha") : tr("Añadir fecha")}</h3><button type="button" aria-label={tr("Cancelar cambios")} onClick={onCancel} disabled={busy}><X size={17} aria-hidden="true" /></button></div>
    <label>{tr("Título")}<input name="title" defaultValue={event?.title} autoFocus required disabled={busy} /></label>
    {!event && <label>{tr("Tipo")}<select name="kind" defaultValue="milestone" disabled={busy}>{Object.entries(eventTypes).filter(([kind]) => kind !== 'deadline').map(([kind, label]) => <option key={kind} value={kind}>{tr(label)}</option>)}</select></label>}
    <label>{tr("Inicio")}<input type="datetime-local" name="starts_at" defaultValue={event ? inputValue(event.starts_at) : `${isoDay(day)}T09:00`} required disabled={busy} /></label>
    <label>{tr("Fin (opcional)")}<input type="datetime-local" name="ends_at" defaultValue={inputValue(event?.ends_at)} disabled={busy} /></label>
    {error && <p role="alert">{error}</p>}
    <button type="submit" className="gw-primary" disabled={busy}>{tr("Guardar fecha")}</button>
  </form>;
}

export default function EditionCalendar({ actorId, project, data, permissions, command, busy, onPick, personal = false }) {
  const fullDate = dateFormat({ weekday: 'long', day: 'numeric', month: 'long' });
  const shortDate = dateFormat({ weekday: 'short', day: 'numeric', month: 'short' });
  const monthFormat = dateFormat({ month: 'long', year: 'numeric' });
  const today = calendarDay(new Date());
  const [selected, setSelected] = useState(today);
  const [filter, setFilter] = useState('all');
  const [form, setForm] = useState(null);
  const dayButtons = useRef(new Map());
  const keyboardNavigation = useRef(false);
  const formTrigger = useRef(null);
  const month = calendarMonth(selected);
  const nextMonth = calendarMonth(month, 1);
  const editable = Boolean(permissions['task.update_schedule'] && command);
  const tasks = new Map(data.tasks.filter(task => task.project_id === project.id).map(task => [task.id, task]));
  const areas = new Map(data.areas.map(area => [area.id, area]));
  const people = new Map(data.members.map(member => [member.user_id, member.display_name]));
  const accepted = new Set(data.approvedDocuments?.map(document => document.deliverable_id));
  const reviewTasks = [...tasks.values()].filter(task => canReviewTask(task, data.taskPermissions?.[task.id] || {}, areas.get(task.area_id)));
  const reviewIds = new Set(reviewTasks.map(task => task.id));
  const entries = data.events.filter(event => event.project_id === project.id)
    .sort((a, b) => Date.parse(a.starts_at) - Date.parse(b.starts_at))
    .map(event => {
      const task = tasks.get(event.deliverable_id);
      const scoped = task ? data.taskPermissions?.[task.id] || {} : {};
      const mine = Boolean(task && taskIsMine(task, actorId));
      const start = calendarDay(event.starts_at);
      const end = event.ends_at ? calendarDay(event.ends_at) : start;
      return {
        event, task, start, end: Math.max(start, end), mine,
        review: event.kind === 'review' && reviewIds.has(task?.id),
        planned: event.kind !== 'deadline' || !task || (deliveryGroup(task) === 'pending' && task.state !== 'archived'),
        canOpen: Boolean(task && (mine || scoped['task.assign'] || hasReviewPermission(scoped) || accepted.has(task.id))),
      };
    });
  const visible = entries.filter(entry => filter === 'all' || entry[filter]);
  const days = monthDays(month);
  const index = indexCalendarDays(days, visible);
  const selectedEntries = index.get(selected);
  const busiest = busiestCalendarDays(index, today, month);

  useEffect(() => {
    if (keyboardNavigation.current) {
      dayButtons.current.get(selected)?.focus();
      keyboardNavigation.current = false;
    }
  }, [selected]);

  useEffect(() => {
    if (form || busy || !formTrigger.current) return;
    const previous = formTrigger.current;
    formTrigger.current = null;
    (previous.isConnected ? previous : dayButtons.current.get(selected))?.focus();
  }, [form, busy, selected]);

  function openDateForm(trigger, event = null) {
    formTrigger.current = trigger;
    setForm({ event, day: selected });
  }

  function closeDateForm() {
    setForm(null);
  }

  async function saveDate(values, revision) {
    if (!await command('event.save', values, revision)) return;
    closeDateForm();
    setFilter('all');
    setSelected(calendarDay(values.starts_at));
  }

  function moveWithKeyboard(event) {
    const shift = shifts[event.key];
    if (!shift || event.altKey || event.metaKey || event.ctrlKey) return;
    event.preventDefault();
    keyboardNavigation.current = true;
    setSelected(day => day + shift);
  }

  return <section className="gw-cal" aria-label={tr("Calendario de producción")}>
    <div className="gw-cal-heading">
      <div><h2>{tr("Calendario")}</h2><p>{project.title} <span aria-hidden="true">·</span> {tr("Hora de Ciudad de México")}</p></div>
      {editable && <button type="button" className="gw-cal-add" onClick={e => openDateForm(e.currentTarget)} disabled={busy}><Plus size={17} aria-hidden="true" /> {tr("Añadir fecha")}</button>}
    </div>
    {form && editable && <EventForm key={form.event?.id || form.day} event={form.event} day={form.day} busy={busy} onSave={saveDate} onCancel={closeDateForm} />}
    <div className="gw-cal-layout">
      <section className="gw-cal-month" aria-labelledby="gw-cal-month-title">
        <div className="gw-cal-toolbar">
          <h3 id="gw-cal-month-title" aria-live="polite">{monthFormat.format(calendarDate(month))}</h3>
          <div className="gw-cal-navigation">
            <button type="button" aria-label={tr("Mes anterior")} onClick={() => setSelected(calendarMonth(month, -1))}><ChevronLeft size={18} aria-hidden="true" /></button>
            <button type="button" onClick={() => setSelected(today)}>{tr("Hoy")}</button>
            <button type="button" aria-label={tr("Mes siguiente")} onClick={() => setSelected(calendarMonth(month, 1))}><ChevronRight size={18} aria-hidden="true" /></button>
          </div>
        </div>
        {!personal && <div className="gw-cal-filters" role="group" aria-label={tr("Filtrar fechas")}>{Object.entries(filters).map(([id, label]) => <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>{tr(label)}</button>)}</div>}
        <p id="gw-cal-keys" className="gw-sr-only">{tr("Usa las flechas para moverte entre los días y ver su agenda.")}</p>
        <div className="gw-cal-week" aria-hidden="true">{weekdays.map(day => <span key={day}>{tr(day)}</span>)}</div>
        <div className="gw-cal-grid" role="group" aria-label={tr("Días del mes")} aria-describedby="gw-cal-keys">
          {days.map(day => {
            const date = calendarDate(day);
            const dayEntries = index.get(day);
            return <button type="button" key={day} className="gw-cal-day" tabIndex={day === selected ? 0 : -1}
              ref={node => { if (node) dayButtons.current.set(day, node); else dayButtons.current.delete(day); }}
              aria-label={`${fullDate.format(date)}, ${dayEntries.length === 1 ? tr("1 fecha") : tr('{n} fechas', { n: dayEntries.length })}`}
              aria-current={day === today ? 'date' : undefined} aria-pressed={day === selected} data-outside={day < month || day >= nextMonth}
              onClick={() => setSelected(day)} onKeyDown={moveWithKeyboard}>
              <span className="gw-cal-day-number"><span>{date.getUTCDate()}</span>{dayEntries.length > 0 && <small aria-hidden="true">{dayEntries.length}</small>}</span>
              <span className="gw-cal-day-items" aria-hidden="true">{dayEntries.slice(0, 2).map(({ event }) => <span key={event.id} className="gw-cal-chip" data-kind={event.kind}>{event.title}</span>)}{dayEntries.length > 2 && <span className="gw-cal-more">+{dayEntries.length - 2} {tr("más")}</span>}</span>
            </button>;
          })}
        </div>
      </section>
      <aside className="gw-cal-sidebar" aria-label={tr("Agenda y carga del mes")}>
        <section className="gw-cal-card" aria-labelledby="gw-cal-load-title">
          <div className="gw-cal-card-head"><h3 id="gw-cal-load-title">{tr("Días con más carga")}</h3></div>
          {busiest.length ? <ul className="gw-cal-shortcuts">{busiest.map(({ day, count }) => <li key={day}><button type="button" aria-pressed={day === selected} onClick={() => setSelected(day)}><span>{shortDate.format(calendarDate(day))}</span><small>{tr('{n} fechas', { n: count })}</small><ArrowRight size={15} aria-hidden="true" /></button></li>)}</ul> : <p className="gw-cal-empty">{tr("Los días con dos o más fechas próximas aparecen aquí.")}</p>}
        </section>
        <section className="gw-cal-card" aria-labelledby="gw-cal-agenda-title">
          <div className="gw-cal-card-head"><CalendarDays size={17} aria-hidden="true" /><h3 id="gw-cal-agenda-title" aria-live="polite">{fullDate.format(calendarDate(selected))}</h3></div>
          <div className="gw-cal-agenda" key={selected}>
            {selectedEntries.length === 0 && <p className="gw-cal-empty">{filter === 'all' ? tr("Sin fechas programadas.") : tr("Sin fechas para este filtro.")}</p>}
            {selectedEntries.map(({ event, task, canOpen }) => <article className="gw-cal-event" key={event.id}>
            <span className="gw-cal-tag" data-kind={event.kind}>{personal && task ? (task.done_at ? tr("Completada") : tr("Tarea")) : tr(eventTypes[event.kind] || "Evento")}</span>
            <h4>{event.title}</h4>
            {task?.due_has_time !== false || event.kind !== 'deadline' ? <p><Clock3 size={13} aria-hidden="true" /><span>{dateLabel(event.starts_at)}{event.ends_at && ` a ${dateLabel(event.ends_at)}`}</span></p> : <p>{tr("Sin hora fija · vence a las 23:59")}</p>}
            {personal ? task?.subject && <p>{task.subject}</p> : task && <p>{[areas.get(task.area_id)?.name, people.get(task.responsible_id)].filter(Boolean).join(' · ') || tr("Sin responsable visible")}</p>}
            {!personal && event.kind === 'deadline' && task && <details><summary>{tr("Historial del plazo")}</summary><TaskDates task={withDeadlineFacts(task, data)} /></details>}
            {canOpen && <button type="button" className="gw-cal-link" onClick={() => onPick(task)}>{personal ? tr("Abrir tarea") : tr("Abrir trabajo")} <ArrowRight size={14} aria-hidden="true" /></button>}
            {editable && event.kind !== 'deadline' && <button type="button" className="gw-cal-link" onClick={e => openDateForm(e.currentTarget, event)} disabled={busy}>{tr("Editar fecha")}</button>}
          </article>)}</div>
        </section>
        {filter === 'review' && <section className="gw-cal-card" aria-labelledby="gw-cal-review-title">
          <div className="gw-cal-card-head"><h3 id="gw-cal-review-title">{tr("Acciones de revisión")}</h3></div>
          {reviewTasks.length ? <ul className="gw-cal-shortcuts">{reviewTasks.map(task => <li key={task.id}><button type="button" onClick={() => onPick(task, 'reviews')}><span>{task.title}<small>{STATES[task.state]}</small></span><ArrowRight size={15} aria-hidden="true" /></button></li>)}</ul> : <p className="gw-cal-empty">{tr("Sin revisiones a tu cargo.")}</p>}
        </section>}
      </aside>
    </div>
  </section>;
}
