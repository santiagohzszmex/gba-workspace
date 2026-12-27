import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { tr, locale } from './i18n.mjs';
import { calendarDate, calendarDay, calendarMonth, monthDays } from './calendarModel.mjs';
import { SUBJECT_COLORS, classesOn, compareTasks, subjectByName, weekday } from './personalModel.mjs';
import { isExam } from './personalDay.mjs';
import { breaksOn, feastOn, spanOf } from './freeDays.mjs';
import Vacations, { breakText } from './Vacations.jsx';
import { subjectStyle } from './PersonalSubjects.jsx';
import './personalCalendar.css';

// Grana · Calendario de Mi espacio: el mes con el color de cada materia, tus clases marcadas en cada día y una hoja
// grande con el día que eliges. El calendario de las producciones es otro (EditionCalendar.jsx).
const weekdays = ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'];
const shifts = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7 };
const format = options => new Intl.DateTimeFormat(locale(), { ...options, timeZone: 'UTC' });
const hour = time => String(time || '').replace(/^0/, '');
const away = days => days === 0 ? tr('Hoy') : days === 1 ? tr('Mañana') : days === -1 ? tr('Ayer') : days > 1 ? tr('En {n} días', { n: days }) : tr('Hace {n} días', { n: -days });

export default function PersonalCalendar({ tasks, registered = [], breaks = null, restKinds = [], askBreaks = false, onBreaks, today = calendarDay(new Date()), busy = false, onOpen, onToggle, onAdd }) {
  const [selected, setSelected] = useState(today);
  const [text, setText] = useState('');
  const buttons = useRef(new Map()), byKeyboard = useRef(false);
  const month = calendarMonth(selected), next = calendarMonth(month, 1), days = monthDays(month);
  const dated = tasks.filter(task => task.day != null).sort(compareTasks);
  const on = day => dated.filter(task => task.day === day).sort((a, b) => Number(Boolean(a.done_at)) - Number(Boolean(b.done_at)) || Number(isExam(b)) - Number(isExam(a)));
  const colorOf = task => subjectByName(registered, task.subject)?.color || '';
  const monthTasks = dated.filter(task => task.day >= month && task.day < next), ready = monthTasks.filter(task => task.done_at).length;
  const dayTasks = on(selected), classes = classesOn(registered, selected), open = dayTasks.filter(task => !task.done_at);
  const feast = feastOn(selected), rest = breaksOn(breaks, selected)[0], feasts = Array.from({ length: next - month }, (_, i) => feastOn(month + i)).filter(Boolean);
  const ahead = dated.filter(task => !task.done_at && task.day >= today && task.day !== selected).slice(0, 4);
  const full = format({ weekday: 'long', day: 'numeric', month: 'long' }), monthName = format({ month: 'long' });
  // La hoja toma el color de lo que toca ese día; sin entregas, el de la app.
  const ink = open.length ? (SUBJECT_COLORS[colorOf(open[0])] || SUBJECT_COLORS.pizarra).ink : undefined;

  useEffect(() => { if (byKeyboard.current) { buttons.current.get(selected)?.focus(); byKeyboard.current = false; } }, [selected]);
  function keys(event) {
    const shift = shifts[event.key];
    if (!shift || event.altKey || event.metaKey || event.ctrlKey) return;
    event.preventDefault(); byKeyboard.current = true; setSelected(day => day + shift);
  }
  async function add(event) {
    event.preventDefault();
    const title = text.trim();
    if (!title || busy) return;
    if (await onAdd({ title, day: selected })) setText('');
  }

  return <section className="pc" aria-label={tr('Calendario')}>
    <div className="pc-head">
      <div><h1 aria-live="polite"><span>{monthName.format(calendarDate(month))}</span> <small>{calendarDate(month).getUTCFullYear()}</small></h1>
        <p>{monthTasks.length ? tr('Este mes llevas {listas} de {n} listas', { n: monthTasks.length, listas: ready }) : tr('Un mes sin fechas todavía')}</p>
        {monthTasks.length > 0 && <div className="pc-progress" aria-hidden="true">{monthTasks.map(task => <i key={task.id} style={subjectStyle(colorOf(task))} data-done={task.done_at ? '' : undefined} />)}</div>}</div>
      <div className="pc-nav">
        <button type="button" aria-label={tr('Mes anterior')} onClick={() => setSelected(calendarMonth(month, -1))}><ChevronLeft size={19} aria-hidden="true" /></button>
        <button type="button" onClick={() => setSelected(today)}>{tr('Hoy')}</button>
        <button type="button" aria-label={tr('Mes siguiente')} onClick={() => setSelected(next)}><ChevronRight size={19} aria-hidden="true" /></button>
      </div>
    </div>

    <div className="pc-body">
      <div className="pc-month">
        <p id="pc-keys" className="gw-sr-only">{tr('Usa las flechas para moverte entre los días y ver su agenda.')}</p>
        <div className="pc-week" aria-hidden="true">{weekdays.map(day => <span key={day}>{tr(day)}</span>)}</div>
        <div className="pc-grid" key={month} role="group" aria-label={tr('Días del mes')} aria-describedby="pc-keys">{days.map(day => {
          const party = feastOn(day), off = breaksOn(breaks, day)[0], rows = on(day), lessons = classesOn(registered, day), pending = rows.filter(task => !task.done_at).length;
          return <button type="button" key={day} className="pc-day" tabIndex={day === selected ? 0 : -1} onClick={() => setSelected(day)} onKeyDown={keys}
            ref={node => { if (node) buttons.current.set(day, node); else buttons.current.delete(day); }}
            aria-label={[full.format(calendarDate(day)), party && tr(party.name), off && tr('Vacaciones'), pending === 1 ? tr('1 pendiente') : tr('{n} pendientes', { n: pending })].filter(Boolean).join(', ')}
            data-feast={party ? party.rest ? 'rest' : '' : undefined} data-off={off ? '' : undefined}
            aria-current={day === today ? 'date' : undefined} aria-pressed={day === selected} data-outside={day < month || day >= next ? '' : undefined} data-past={day < today ? '' : undefined}>
            <span className="pc-top"><b>{calendarDate(day).getUTCDate()}</b><span className="pc-lessons">{lessons.slice(0, 6).map((slot, index) => <i key={index} style={subjectStyle(slot.subject.color)} />)}</span></span>
            {party && <span className="pc-feast">{tr(party.name)}</span>}
            {off && (day === spanOf(off).from || weekday(day) === 1 || day === days[0]) && <span className="pc-off">{tr('Vacaciones')}</span>}
            <span className="pc-items">{rows.slice(0, 3).map(task => <span key={task.id} className="pc-chip" style={subjectStyle(colorOf(task))} data-exam={isExam(task) && !task.done_at ? '' : undefined} data-done={task.done_at ? '' : undefined}>{task.title}</span>)}{rows.length > 3 && <span className="pc-more">{tr('{n} más', { n: rows.length - 3 })}</span>}</span>
          </button>;
        })}</div>
        {feasts.length > 0 && <p className="pc-feasts">{feasts.map(item => <button type="button" key={item.day} data-rest={item.rest || undefined} onClick={() => setSelected(item.day)}><b>{calendarDate(item.day).getUTCDate()}</b>{tr(item.name)}</button>)}</p>}
        {registered.some(area => area.schedule?.length) && <p className="pc-legend"><span className="pc-lessons" aria-hidden="true">{registered.filter(area => area.schedule?.length).slice(0, 6).map(area => <i key={area.id} style={subjectStyle(area.color)} />)}</span>{tr('Las rayitas son lo que tienes con horario ese día.')}</p>}
      </div>

      <aside className="pc-side" aria-label={tr('Agenda del día')}>
        <section className="pc-leaf" key={selected} style={ink ? { '--leaf': ink, '--leaf-on': '#fff' } : undefined}>
          <div className="pc-date"><p>{format({ weekday: 'long' }).format(calendarDate(selected))}</p><b>{calendarDate(selected).getUTCDate()}</b><span>{away(selected - today)}</span></div>
          <div className="pc-agenda">
            {(feast || rest) && <p className="pc-note">{[feast && (feast.rest ? tr('{name}, día festivo', { name: tr(feast.name) }) : tr(feast.name)), rest && tr('Vacaciones: {dates}', { dates: breakText(rest) })].filter(Boolean).map(text => <span key={text}>{text}</span>)}</p>}
            {dayTasks.length > 0 && <ul className="pc-tasks">{dayTasks.map(task => <li key={task.id} style={subjectStyle(colorOf(task))} data-done={task.done_at ? '' : undefined}>
              <button type="button" className="pc-check" aria-pressed={Boolean(task.done_at)} disabled={busy} aria-label={task.done_at ? tr('Marcar «{title}» como pendiente', { title: task.title }) : tr('Marcar «{title}» como lista', { title: task.title })} onClick={() => onToggle(task)}>{task.done_at && <Check size={13} strokeWidth={3} aria-hidden="true" />}</button>
              <button type="button" className="pc-open" onClick={() => onOpen(task)}><strong>{task.title}</strong><small>{task.subject || tr('Sin área')}</small></button></li>)}</ul>}
            {!dayTasks.length && <p className="pc-free">{classes.length ? tr('Nada pendiente este día.') : tr('Día libre. Nada pendiente.')}</p>}
            <form className="pc-add" onSubmit={add}><Plus size={16} aria-hidden="true" /><input value={text} maxLength={200} onChange={event => setText(event.target.value)} placeholder={tr('Agregar algo a este día')} aria-label={tr('Agregar una tarea para el {dia}', { dia: full.format(calendarDate(selected)) })} />{text.trim() && <button type="submit" disabled={busy}>{tr('Agregar')}</button>}</form>
            {classes.length > 0 && <><h2>{tr('Con horario')}</h2><ul className="pc-classes">{classes.map((slot, index) => <li key={index} style={subjectStyle(slot.subject.color)}><time>{hour(slot.start)}</time><span>{slot.subject.name}</span></li>)}</ul></>}
          </div>
        </section>
        {ahead.length > 0 && <section className="pc-ahead"><h2>{tr('Lo que viene')}</h2><ul>{ahead.map(task => <li key={task.id}><button type="button" style={subjectStyle(colorOf(task))} onClick={() => setSelected(task.day)}><b>{calendarDate(task.day).getUTCDate()}</b><span><strong>{task.title}</strong><small>{away(task.day - today)}</small></span></button></li>)}</ul></section>}
        {breaks && <Vacations key={askBreaks ? 'ask' : 'list'} breaks={breaks} kinds={restKinds} today={today} busy={busy} open={askBreaks} onSave={onBreaks} />}
      </aside>
    </div>
  </section>;
}
