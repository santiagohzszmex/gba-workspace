import { locale, tr } from './i18n.mjs';
import React, { useEffect, useMemo, useState } from 'react';
import { Check, Plus } from 'lucide-react';
import { clockText, dayMonth, dayOfMonth, longDay, shortDay, spanText, weekdayName } from './homeDates.mjs';
import { SUBJECT_COLORS, kindOf, subjectByName } from './personalModel.mjs';
import { dayHours, dayOpening, dayRange, documentTail, freeGaps, gradesView, isExam, needsDetail, slotLanes } from './personalDay.mjs';
import { subjectStyle } from './PersonalSubjects.jsx';
import { HomeOpen } from './HomeKit.jsx';
import './personalDay.css';

// Mi espacio · Inicio: la frase de arriba (cómo está tu día y qué conviene), la línea del tiempo que pregunta si
// dejaron tarea, lo que viene, cómo vas y el documento donde te quedaste.

const oneHour = total => Math.round(total) === 60;
export const forDay = (day, today, long = false) => day === today ? tr('para hoy') : day === today + 1 ? tr('para mañana')
  : tr('para el {day}', { day: long || day > today + 6 ? `${weekdayName(day)} ${dayOfMonth(day)}` : weekdayName(day) });
const onDay = (day, today) => day === today + 1 ? tr('mañana') : tr('el {day}', { day: day > today + 6 ? `${weekdayName(day)} ${dayOfMonth(day)}` : weekdayName(day) });
const quoted = task => `«${task.title}»`;

function YesNo({ slot, onAnswer, busy, big, loose }) {
  const name = slot.subject.name;
  const buttons = <>
    <button type="button" className={big ? 'gh-btn' : undefined} disabled={busy} aria-label={tr('Sí, dejaron tarea de {name}', { name })} onClick={() => onAnswer(slot.subject, true)}>{tr('Sí')}</button>
    <button type="button" className={big ? 'gh-btn' : undefined} data-alt={big || undefined} disabled={busy} aria-label={tr('No dejaron tarea de {name}', { name })} onClick={() => onAnswer(slot.subject, false)}>{tr('No')}</button>
  </>;
  return big ? buttons : <div className="gd-ask" data-loose={loose || undefined}>{buttons}</div>;
}

// Arriba: una frase, lo que la acompaña y como mucho dos botones.
export function DayOpen({ day, today, minute, name, school = true, busy, hello, undoTask, onAnswer, onNote, onTask, onToggle }) {
  const { tasks, slots, photos } = day;
  const opening = dayOpening({ tasks, today, minute, slots, photos });
  const { kind, slot, task, follow, followLate, late } = opening;
  const asking = slots.some(item => item.question === 'ask');
  const when = `${longDay(today)}, ${clockText(minute)}`;
  const note = <button type="button" className="gd-note" data-soft={asking || undefined} disabled={busy} onClick={onNote}><Plus size={18} aria-hidden="true" />{asking ? tr('Anotar otra cosa') : school ? tr('Me dejaron tarea') : tr('Nueva tarea')}</button>;
  const actions = (...items) => <div className="gh-acts">{items.filter(Boolean)}</div>;
  const doIt = row => <button key="do" type="button" className="gh-btn" onClick={() => onTask(row, true)}>{tr('Hacerla ahora')}</button>;
  const did = row => <button key="did" type="button" className="gh-btn" data-alt disabled={busy} onClick={() => onToggle(row)}><Check size={18} aria-hidden="true" />{tr('Ya la hice')}</button>;
  const undo = undoTask && <button key="undo" type="button" className="gh-btn" data-alt disabled={busy} onClick={() => onToggle(undoTask)}>{tr('Deshacer')}</button>;
  const later = follow ? followLate ? tr('Quedó pendiente de antes: {what}.', { what: quoted(follow) }) : tr('Lo que sigue: {what}, {when}.', { what: quoted(follow), when: onDay(follow.day, today) }) : tr('No tienes entregas esta semana.');
  const more = count => count > 1 ? tr('Además te faltan otras {n} para hoy.', { n: count }) : count === 1 ? tr('Además te falta otra para hoy.') : '';
  const lateToo = late.length ? tr('Quedó pendiente de antes: {what}.', { what: quoted(late[0]) }) : '';
  const forward = follow && (followLate ? [doIt(follow), did(follow)] : [<button key="ahead" type="button" className="gh-btn" data-alt={undo ? true : undefined} onClick={() => onTask(follow, true)}>{tr('Adelantar')}</button>]);
  const freeBefore = (time, subject) => time < 5 ? tr('{name} está por empezar.', { name: subject }) : oneHour(time) ? tr('Tienes 1 hora libre antes de {name}.', { name: subject }) : tr('Tienes {time} libres antes de {name}.', { time: spanText(time), name: subject });
  const starts = () => opening.first ? tr('Tu día empieza con {name} a las {time}.', { name: slot.subject.name, time: clockText(slot.start) }) : freeBefore(opening.free, slot.subject.name);

  let title, sub = '', body = null;
  if (hello) { title = name ? tr('Hola, {name}.', { name }) : tr('Mi espacio'); sub = tr('Tus tareas, documentos y fechas, sólo para ti.'); }
  else if (kind === 'sweep') {
    title = tr('Antes de cerrar el día, ¿te dejaron algo?'); sub = tr('Toca y listo. Lo que digas que sí queda para tu próxima clase.');
    body = <ul className="gd-sweep">{opening.slots.map(item => <li key={item.key} style={subjectStyle(item.subject.color)}><b>{item.subject.name}</b><YesNo slot={item} onAnswer={onAnswer} busy={busy} big /></li>)}</ul>;
  } else if (kind === 'ask') {
    title = tr(opening.recent ? 'Terminó {name}. ¿Te dejaron tarea?' : 'Hoy tuviste {name}. ¿Te dejaron tarea?', { name: slot.subject.name });
    sub = opening.next == null ? tr('Con un toque queda anotada.') : tr('Con un toque queda anotada {when}, tu próxima clase.', { when: forDay(opening.next, today) });
    body = actions(<button key="yes" type="button" className="gh-btn" disabled={busy} onClick={() => onAnswer(slot.subject, true)}>{tr('Sí, dejaron')}</button>, <button key="no" type="button" className="gh-btn" data-alt disabled={busy} onClick={() => onAnswer(slot.subject, false)}>{tr('No dejaron')}</button>);
  } else if (kind === 'what') {
    title = task.subject ? tr('¿Qué era la tarea de {name}?', { name: task.subject }) : tr('¿Qué era la tarea que anotaste?');
    sub = tr('La anotaste con un toque. Ahora que tienes tiempo, dinos qué era.');
    body = actions(<button key="what" type="button" className="gh-btn" onClick={() => onTask(task)}>{tr('Decir qué era')}</button>);
  } else if (kind === 'inclass') {
    title = tr(kindOf(slot.subject) === 'materia' ? 'Estás en {name} hasta las {time}.' : 'Tienes {name} hasta las {time}.', { name: slot.subject.name, time: clockText(slot.end) });
    if (task) { title += ` ${opening.here ? tr('Ahí entregas {what}.', { what: quoted(task) }) : tr('Hoy entregas {what}.', { what: quoted(task) })}`; sub = lateToo; body = actions(did(task)); } else sub = later;
  } else if (kind === 'due') {
    title = `${starts()} ${opening.here ? isExam(task) ? tr('Ahí tienes {what}.', { what: quoted(task) }) : tr('Ahí entregas {what}.', { what: quoted(task) }) : tr('Hoy entregas {what}.', { what: quoted(task) })}`;
    sub = [more(opening.more) || (lateToo ? '' : tr('Es lo único que debes hoy.')), lateToo].filter(Boolean).join(' ');
    body = actions(doIt(task), did(task));
  } else if (kind === 'cleared') {
    title = tr('Ya no debes nada para hoy. {name} empieza en {time}.', { name: slot.subject.name, time: spanText(opening.free) }); sub = later; body = undo ? actions(undo) : null;
  } else if (kind === 'free') { title = starts(); sub = later; body = forward ? actions(...forward, undo) : null; }
  else if (kind === 'duetoday') { title = isExam(task) ? tr('Hoy tienes {what}.', { what: quoted(task) }) : tr('Hoy entregas {what}.', { what: quoted(task) }); sub = [more(opening.more) || (lateToo ? '' : tr('Es lo único que debes hoy.')), lateToo].filter(Boolean).join(' '); body = actions(doIt(task), did(task)); }
  else if (kind === 'late') { title = tr('Se te quedó pendiente {what}.', { what: quoted(task) }); sub = opening.more ? tr('Y hay otras {n} de antes. Empieza por ésta.', { n: opening.more }) : follow ? later : tr('Ponte al día y listo.'); body = actions(doIt(task), did(task), undo); }
  else {
    const tomorrow = opening.tomorrow;
    title = kind === 'evening' ? `${tr('Listo por hoy.')} ${tomorrow ? isExam(tomorrow) ? tr('Mañana tienes {what}.', { what: quoted(tomorrow) }) : tr('Mañana entregas {what}.', { what: quoted(tomorrow) }) : tr('Mañana no entregas nada.')}`
      : kind === 'finished' ? tr('Ya terminaste tus clases de hoy.') : tr('Hoy no debes nada.');
    sub = kind === 'evening' && tomorrow ? '' : later;
    body = kind === 'evening' ? undo ? actions(undo) : null : follow || undo ? actions(...(forward || []), undo) : null;
  }
  return <HomeOpen when={when} title={title} sub={sub} aside={note}>{body}</HomeOpen>;
}

const pct = value => `${Math.round(value * 1e4) / 100}%`;
export function DayLine({ day, minute, upright, busy, onAnswer, onTask, onReopen }) {
  const { slots, photos } = day;
  const range = dayRange(slots, minute), lanes = slotLanes(slots);
  const at = value => pct((value - range.from) / (range.to - range.from)), size = value => pct(value / (range.to - range.from));
  return <div className="gd-day" data-up={upright || undefined} style={{ '--span': range.to - range.from }}>
    {dayHours(range, upright).map(hour => <span key={hour} className="gd-hour" style={{ '--a': at(hour) }} aria-hidden="true">{clockText(hour)}</span>)}
    {freeGaps(slots, range, minute).map(gap => <div key={gap.start} className="gd-hole" style={{ '--a': at(gap.start), '--n': size(gap.end - gap.start) }}><b>{spanText(gap.end - gap.start)}</b>{oneHour(gap.end - gap.start) ? tr('libre') : tr('libres')}</div>)}
    {slots.map(slot => {
      const { lane, of } = lanes[slot.key], asks = slot.question === 'ask', due = slot.due[0];
      const answered = slot.question === 'yes' && day.tasks.find(task => !task.done_at && subjectByName([slot.subject], task.subject) && needsDetail(task, photos));
      return <div key={slot.key} className="gd-class" data-state={slot.state} style={{ ...subjectStyle(slot.subject.color), '--a': at(slot.start), '--n': size(slot.end - slot.start), '--from': lane / of, '--part': 1 / of }}>
        <b>{slot.subject.name}</b>
        <span>{asks ? tr('¿Dejaron tarea?') : slot.state === 'now' ? tr('Ahora, hasta las {time}', { time: clockText(slot.end) }) : tr('{from} a {to}', { from: clockText(slot.start), to: clockText(slot.end) })}</span>
        {slot.state !== 'past' && slot.subject.room && <span>{slot.subject.room}</span>}
        {due && <button type="button" className="gd-tag" onClick={() => onTask(due)}>{isExam(due) ? due.title : tr('Entregas: {what}', { what: due.title })}{slot.due.length > 1 && ` +${slot.due.length - 1}`}</button>}
        {asks && <YesNo slot={slot} onAnswer={onAnswer} busy={busy} />}
        {slot.question === 'yes' && (answered ? <button type="button" className="gd-tag" onClick={() => onTask(answered)}>{tr('Tarea anotada')}</button> : <span className="gd-tag">{tr('Tarea anotada')}</span>)}
        {slot.question === 'no' && <button type="button" className="gd-tag" title={tr('Cambiar la respuesta')} aria-label={tr('{name}: sin tarea. Cambiar la respuesta', { name: slot.subject.name })} onClick={() => onReopen(slot.subject)}>{tr('Sin tarea')}</button>}
      </div>;
    })}
    {range.now != null && <div className="gd-now" data-end={(range.now - range.from) / (range.to - range.from) > 0.93 || undefined} style={{ '--a': at(range.now) }}><b>{clockText(range.now)}</b></div>}
  </div>;
}

export function DayCard({ form, onOpen, ...props }) {
  const { day, minute, busy, onAnswer } = props, { slots } = day;
  if (!slots.length) return <><h2>{tr('Tu día')}</h2><p><b>{tr('Hoy no tienes clases.')}</b></p><button type="button" className="gh-link gh-end" onClick={onOpen}>{tr('Ver tu horario')}</button></>;
  if (form === 's') {
    const slot = slots.filter(item => item.question === 'ask').at(-1), next = slots.find(item => item.state === 'next'), now = slots.find(item => item.state === 'now');
    if (slot) return <><h2>{tr('¿Dejaron tarea?')}</h2><p style={{ ...subjectStyle(slot.subject.color), color: 'var(--subject)', fontSize: 19 }}><b>{slot.subject.name}</b></p><div style={{ ...subjectStyle(slot.subject.color), marginTop: 'auto' }}><YesNo slot={slot} onAnswer={onAnswer} busy={busy} loose /></div></>;
    if (now) return <><h2>{tr('Ahora')}</h2><div className="gh-big">{clockText(now.end)}</div><p className="gh-end"><b>{now.subject.name}</b><br /><span className="gh-say">{tr('Termina en {time}', { time: spanText(now.end - minute) })}</span></p></>;
    if (next) return <><h2>{tr('Sigue')}</h2><div className="gh-big">{clockText(next.start)}</div><p className="gh-end"><b>{next.subject.name}</b><br /><span className="gh-say">{[next.subject.room, tr('en {time}', { time: spanText(next.start - minute) })].filter(Boolean).join(', ')}</span></p></>;
    return <><h2>{tr('Tu día')}</h2><p><b>{tr('Ya terminaste tus clases')}</b></p></>;
  }
  return <><h2>{tr('Tu día')}</h2>{form === 'm'
    ? <ul className="gh-rows">{slots.map(slot => <li key={slot.key}><time>{clockText(slot.start)}</time><span><b>{slot.subject.name}</b><small>{slot.state === 'past' ? tr('Ya pasó') : [tr('Hasta las {time}', { time: clockText(slot.end) }), slot.subject.room].filter(Boolean).join(', ')}</small>
        {slot.question === 'ask' && <button type="button" className="gh-link" disabled={busy} onClick={() => onAnswer(slot.subject, true)}>{tr('Me dejaron tarea')}</button>}</span></li>)}</ul>
    : <DayLine {...props} upright={form === 'v'} />}</>;
}
export const dayForm = (w, h) => h == null ? w >= 17 ? 'l' : w <= 7 ? 's' : 'm' : w <= 7 || (w < 17 && h < 6) ? h < 11 ? 's' : 'v' : w < 17 ? h >= 12 ? 'v' : 'm' : 'l';

export function WeekCard({ form, week, today, registered, photos, freshId, onTask, onTasks, onCalendar }) {
  const style = task => subjectStyle(subjectByName(registered, task.subject)?.color);
  const detail = task => needsDetail(task, photos) ? tr('Falta decir qué era') : task.day < today ? tr('Pendiente de antes') : photos[task.id] ? tr('Con foto') : task.subject || (task.priority === 'high' || task.priority === 'urgent' ? tr('Importante') : '');
  const name = day => day === today ? tr('hoy') : day === today + 1 ? tr('mañana') : shortDay(day);
  const rest = (week.someday > 0 || week.after > 0) && <div className="gd-rest gh-end">
    {week.after > 0 && <button type="button" className="gh-link" onClick={onCalendar}>{week.after === 1 ? tr('1 más adelante') : tr('{n} más adelante', { n: week.after })}</button>}
    {week.someday > 0 && <button type="button" className="gh-link" onClick={onTasks}>{week.someday === 1 ? tr('1 sin fecha') : tr('{n} sin fecha', { n: week.someday })}</button>}</div>;
  if (form === 's') return <><h2>{tr('Lo que viene')}</h2><button type="button" className="gh-plain" onClick={onTasks}><span className="gh-big">{week.count}</span></button><p className="gh-say">{week.count === 1 ? tr('entrega en 7 días') : tr('entregas en 7 días')}</p>
    <div className="gd-dots gh-end" aria-hidden="true">{week.days.map(row => <i key={row.day} data-on={row.tasks.length ? '' : undefined} style={row.tasks[0] && style(row.tasks[0])} />)}</div></>;
  if (form === 'm') return <><h2>{tr('Lo que viene')}</h2>{week.count ? <ul className="gh-rows">{week.days.flatMap(row => row.tasks.map(task => <li key={task.id}><time>{row.day <= today + 1 ? name(row.day) : `${shortDay(row.day)} ${dayOfMonth(row.day)}`}</time><button type="button" className="gh-plain" onClick={() => onTask(task)}><b>{task.title}</b><small>{detail(task)}</small></button></li>))}</ul>
    : <p className="gh-say">{tr('No tienes entregas esta semana.')}</p>}{rest}</>;
  return <><h2>{tr('Lo que viene')}</h2><ul className="gd-week">{week.days.map(row => <li key={row.day} data-none={row.tasks.length ? undefined : ''}>
    <div className="gd-date"><b>{dayOfMonth(row.day)}</b>{name(row.day)}</div>
    <div>{row.tasks.map(task => <button type="button" key={task.id} className="gd-due" data-exam={isExam(task) || undefined} data-half={needsDetail(task, photos) || undefined} data-fresh={task.id === freshId || undefined} style={style(task)} onClick={() => onTask(task)}>{task.title}{detail(task) && <small>{detail(task)}</small>}</button>)}</div></li>)}</ul>{rest}</>;
}

const gradeNumber = value => Number(value).toLocaleString(locale(), { minimumFractionDigits: 0, maximumFractionDigits: 1 });
export function GradesCard({ form, registered, tasks, today, onOpen }) {
  const { rows, general, lowest } = useMemo(() => gradesView(registered, tasks, today), [registered, tasks, today]);
  if (!rows.length) return <><h2>{tr('Cómo vas')}</h2><p className="gh-say">{tr('Cuando pongas tus calificaciones, aquí verás en qué materia conviene poner más tiempo.')}</p><button type="button" className="gh-link gh-end" onClick={onOpen}>{tr('Ver tus materias')}</button></>;
  if (form === 's') return <><h2>{tr('Cómo vas')}</h2><div className="gh-big">{gradeNumber(general)}</div><p className="gh-say">{tr('promedio general')}</p>{lowest && <p className="gh-end"><b>{lowest.subject.name}: {gradeNumber(lowest.average)}</b><br /><span className="gh-say">{tr('la más baja')}</span></p>}</>;
  return <><h2>{lowest ? tr('{name} es la que más te necesita', { name: lowest.subject.name }) : rows.every(row => row.part >= 0.9) ? tr('Vas muy bien en todo') : tr('Así vas en cada materia')}</h2><p className="gh-say">{tr('Tu promedio general es {n}.', { n: gradeNumber(general) })}</p>
    <ul className="gd-avg">{rows.map(row => <li key={row.subject.id} style={{ '--subject': (SUBJECT_COLORS[row.subject.color] || SUBJECT_COLORS.pizarra).ink, '--n': pct(row.part) }}><span>{row.subject.name}</span><i aria-hidden="true" /><b>{gradeNumber(row.average)}</b></li>)}</ul></>;
}

export function WritingCard({ form, api, document: doc, tasks, today, minuteOf, onOpen, onNew }) {
  const [tail, setTail] = useState('');
  useEffect(() => {
    if (!doc || form === 's') return undefined;
    let alive = true;
    api.openDocument(doc.id).then(row => { if (alive) setTail(documentTail(row.content, doc.title)); }).catch(() => { if (alive) setTail(''); });
    return () => { alive = false; };
  }, [api, doc?.id, doc?.revision, form === 's']);
  if (!doc) return <><h2>{tr('Escribe algo')}</h2><p className="gh-say">{tr('Apuntes, un ensayo o una guía. Aquí lo retomas donde te quedaste.')}</p><button type="button" className="gh-link gh-end" onClick={onNew}>{tr('Nuevo documento')}</button></>;
  const edited = minuteOf(doc.updated_at), title = doc.title || tr('Sin título');
  const left = edited.day === today ? tr('Lo dejaste hoy a las {time}.', { time: clockText(edited.minute) }) : edited.day === today - 1 ? tr('Lo dejaste ayer.') : tr('Lo dejaste el {day}.', { day: dayMonth(edited.day) });
  if (form === 's') return <><h2>{tr('Sigue escribiendo')}</h2><button type="button" className="gh-plain" onClick={() => onOpen(doc.id)}><b>{title}</b></button><p className="gh-say gh-end">{left}</p></>;
  const task = tasks.find(item => item.document_id === doc.id && !item.done_at && item.day != null);
  return <><h2>{tr('Te quedaste aquí')}</h2><p className="gh-say">{[task && task.day >= today && tr('Es {when}.', { when: forDay(task.day, today) }), left].filter(Boolean).join(' ')}</p>
    <button type="button" className="gd-sheet" onClick={() => onOpen(doc.id)}><b>{title}</b><span>{tail || tr('Todavía está en blanco.')}<i aria-hidden="true" /></span></button></>;
}
