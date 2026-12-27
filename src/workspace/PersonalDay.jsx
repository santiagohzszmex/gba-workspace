import { locale, tr } from './i18n.mjs';
import React, { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { clockText, dayMonth, dayOfMonth, longDay, nearDay, shortDay, spanText, weekdayName } from './homeDates.mjs';
import { SUBJECT_COLORS, classesOn, kindOf, minutes, subjectByName } from './personalModel.mjs';
import { brief, comingClass, dayHours, dayOpening, dayRange, documentTail, freeGaps, gradesView, isExam, needsDetail, slotLanes, weekRows } from './personalDay.mjs';
import { activityWords, midSentence } from './activityWords.mjs';
import { breaksOn, feastOn, spanOf } from './freeDays.mjs';
import { subjectStyle } from './PersonalSubjects.jsx';
import { GOLD, HomeOpen, MiniWeek, Tile, Tint } from './HomeKit.jsx';
import './personalDay.css';

// Mi espacio · Inicio: la frase de arriba (cómo está tu día y qué conviene), la línea del tiempo que pregunta si
// dejaron tarea, lo que viene, cómo vas y el documento donde te quedaste.

const oneHour = total => Math.round(total) === 60;
export const forDay = (day, today, long = false) => day === today ? tr('para hoy') : day === today + 1 ? tr('para mañana')
  : tr('para el {day}', { day: long || day > today + 6 ? `${weekdayName(day)} ${dayOfMonth(day)}` : weekdayName(day) });
const onDay = (day, today) => day === today + 1 ? tr('mañana') : tr('el {day}', { day: day > today + 6 ? `${weekdayName(day)} ${dayOfMonth(day)}` : weekdayName(day) });
const quoted = task => `«${brief(task.title, 48)}»`;

const asks = slot => slot.question === 'ask' || slot.visit === 'ask';
function YesNo({ slot, onAnswer, busy, big, loose }) {
  const name = slot.subject.name, visit = slot.visit === 'ask';
  const buttons = <>
    <button type="button" className={big ? 'gh-btn' : undefined} disabled={busy} aria-label={visit ? tr('Sí hice {name}', { name }) : tr('Sí, dejaron tarea de {name}', { name })} onClick={() => onAnswer(slot.subject, true)}>{tr('Sí')}</button>
    <button type="button" className={big ? 'gh-btn' : undefined} data-alt={big || undefined} disabled={busy} aria-label={visit ? tr('Hoy no hice {name}', { name }) : tr('No dejaron tarea de {name}', { name })} onClick={() => onAnswer(slot.subject, false)}>{tr('No')}</button>
  </>;
  return big ? buttons : <div className="gd-ask" data-loose={loose || undefined}>{buttons}</div>;
}

// Arriba: una frase, lo que la acompaña y como mucho dos botones.
export function DayOpen({ day, today, minute, name, school = true, busy, hello, undoTask, feastAsk = null, feastRest = false, onAnswer, onTask, onToggle, onFeast }) {
  const { tasks, slots, photos, school: ofSchool = () => true, week } = day;
  const opening = dayOpening({ tasks, today, minute, slots, photos, feast: feastAsk });
  const { kind, slot, task, follow, followLate, late } = opening;
  // Una tarea de la escuela se entrega; lo demás (pagar la luz, comprar algo) sólo «te toca».
  const dueSay = (row, school, other, exam) => tr(exam && isExam(row) ? exam : ofSchool(row) ? school : other, { what: quoted(row) });
  const feast = feastOn(today), resting = breaksOn(day.breaks, today);
  const when = [`${longDay(today)}, ${clockText(minute)}`, feast && (feast.rest ? tr('{name}, día festivo', { name: tr(feast.name) }) : tr(feast.name)), resting.length > 0 && tr('Estás de vacaciones')].filter(Boolean).join('. ');
  const actions = (...items) => <div className="gh-acts">{items.filter(Boolean)}</div>;
  const doIt = row => <button key="do" type="button" className="gh-btn" onClick={() => onTask(row, true)}>{tr('Hacerla ahora')}</button>;
  const did = row => <button key="did" type="button" className="gh-btn" data-alt disabled={busy} onClick={() => onToggle(row)}><Check size={18} aria-hidden="true" />{tr('Ya la hice')}</button>;
  const undo = undoTask && <button key="undo" type="button" className="gh-btn" data-alt disabled={busy} onClick={() => onToggle(undoTask)}>{tr('Deshacer')}</button>;
  const later = follow ? followLate ? tr('Quedó pendiente de antes: {what}.', { what: quoted(follow) }) : tr('Lo que sigue: {what}, {when}.', { what: quoted(follow), when: onDay(follow.day, today) }) : tr('No tienes pendientes esta semana.');
  const more = count => count > 1 ? tr('Además te faltan otras {n} para hoy.', { n: count }) : count === 1 ? tr('Además te falta otra para hoy.') : '';
  const lateToo = late.length ? tr('Quedó pendiente de antes: {what}.', { what: quoted(late[0]) }) : '';
  const forward = follow && (followLate ? [doIt(follow), did(follow)] : [<button key="ahead" type="button" className="gh-btn" data-alt={undo ? true : undefined} onClick={() => onTask(follow, true)}>{tr('Adelantar')}</button>]);
  // «la escuela» a media frase; las demás, por su nombre.
  const called = subject => subject.said || brief(subject.name);
  const freeBefore = (time, subject) => time < 5 ? tr('{name} está por empezar.', { name: subject }) : oneHour(time) ? tr('Tienes 1 hora libre antes de {name}.', { name: subject }) : tr('Tienes {time} libres antes de {name}.', { time: spanText(time), name: subject });
  const starts = () => opening.first ? tr('Tu día empieza con {name} a las {time}.', { name: called(slot.subject), time: clockText(slot.start) }) : freeBefore(opening.free, called(slot.subject));

  let title, sub = '', body = null;
  if (hello) { title = name ? tr('Hola, {name}.', { name }) : tr('Mi espacio'); sub = tr('Tus tareas, documentos y fechas, en un solo lugar.'); }
  else if (kind === 'feast') {
    title = tr(opening.classes ? 'Hoy es {name}. ¿Tienes clases?' : 'Hoy es {name}. ¿Haces lo de siempre?', { name: tr(opening.feast.name) }); sub = tr('Si hoy descansas, no te preguntamos por lo que tienes con horario.');
    body = actions(<button key="yes" type="button" className="gh-btn" disabled={busy} onClick={() => onFeast(true)}>{tr('Sí, como siempre')}</button>, <button key="no" type="button" className="gh-btn" data-alt disabled={busy} onClick={() => onFeast(false)}>{tr('Hoy descanso')}</button>);
  } else if (kind === 'sweep') {
    title = tr('Antes de cerrar el día, ¿te dejaron algo?'); sub = tr('Toca y listo. Lo que digas que sí queda para tu próxima clase.');
    body = <ul className="gd-sweep">{opening.slots.map(item => <li key={item.key} style={subjectStyle(item.subject.color)}><b>{item.subject.name}</b><YesNo slot={item} onAnswer={onAnswer} busy={busy} big /></li>)}</ul>;
  } else if (kind === 'ask') {
    title = tr(opening.recent || slot.subject.said ? 'Terminó {name}. ¿Te dejaron tarea?' : 'Hoy tuviste {name}. ¿Te dejaron tarea?', { name: called(slot.subject) });
    sub = opening.next == null ? tr('Con un toque queda anotada.') : tr('Con un toque queda anotada {when}, tu próxima clase.', { when: forDay(opening.next, today) });
    body = actions(<button key="yes" type="button" className="gh-btn" disabled={busy} onClick={() => onAnswer(slot.subject, true)}>{tr('Sí, dejaron')}</button>, <button key="no" type="button" className="gh-btn" data-alt disabled={busy} onClick={() => onAnswer(slot.subject, false)}>{tr('No dejaron')}</button>);
  } else if (kind === 'went') {
    const own = week?.(slot.subject), words = activityWords(slot.subject);
    title = `${tr('Hoy tocaba {name}.', { name: brief(midSentence(slot.subject)) })} ${tr(words.ask)}`;
    sub = own ? own.done ? tr('Llevas {done} de {goal} esta semana.', own) : tr('Sería la primera de {goal} esta semana.', own) : '';
    body = actions(<button key="yes" type="button" className="gh-btn" disabled={busy} onClick={() => onAnswer(slot.subject, true)}><Check size={18} aria-hidden="true" />{tr(words.yes)}</button>, <button key="no" type="button" className="gh-btn" data-alt disabled={busy} onClick={() => onAnswer(slot.subject, false)}>{tr('Hoy no')}</button>);
  } else if (kind === 'what') {
    title = task.subject ? tr('¿Qué era la tarea de {name}?', { name: brief(task.subject) }) : tr('¿Qué era la tarea que anotaste?');
    sub = tr('La anotaste con un toque. Ahora que tienes tiempo, dinos qué era.');
    body = actions(<button key="what" type="button" className="gh-btn" onClick={() => onTask(task)}>{tr('Decir qué era')}</button>);
  } else if (kind === 'inclass') {
    title = tr(kindOf(slot.subject) === 'materia' ? 'Estás en {name} hasta las {time}.' : 'Tienes {name} hasta las {time}.', { name: called(slot.subject), time: clockText(slot.end) });
    if (task) { title += ` ${opening.here ? dueSay(task, 'Ahí entregas {what}.', 'Ahí te toca {what}.') : dueSay(task, 'Hoy entregas {what}.', 'Hoy te toca {what}.')}`; sub = lateToo; body = actions(did(task)); } else sub = later;
  } else if (kind === 'due') {
    title = `${starts()} ${opening.here ? dueSay(task, 'Ahí entregas {what}.', 'Ahí te toca {what}.', 'Ahí tienes {what}.') : dueSay(task, 'Hoy entregas {what}.', 'Hoy te toca {what}.')}`;
    sub = [more(opening.more) || (lateToo ? '' : tr('Es lo único que debes hoy.')), lateToo].filter(Boolean).join(' ');
    body = actions(doIt(task), did(task));
  } else if (kind === 'cleared') {
    title = tr('Ya no debes nada para hoy. {name} empieza en {time}.', { name: brief(slot.subject.name), time: spanText(opening.free) }); sub = later; body = undo ? actions(undo) : null;
  } else if (kind === 'free') { title = starts(); sub = later; body = forward ? actions(...forward, undo) : null; }
  else if (kind === 'duetoday') { title = dueSay(task, 'Hoy entregas {what}.', 'Hoy te toca {what}.', 'Hoy tienes {what}.'); sub = [more(opening.more) || (lateToo ? '' : tr('Es lo único que debes hoy.')), lateToo].filter(Boolean).join(' '); body = actions(doIt(task), did(task)); }
  else if (kind === 'late') { title = tr('Se te quedó pendiente {what}.', { what: quoted(task) }); sub = opening.more ? tr('Y hay otras {n} de antes. Empieza por ésta.', { n: opening.more }) : follow ? later : tr('Ponte al día y listo.'); body = actions(doIt(task), did(task), undo); }
  else {
    const tomorrow = opening.tomorrow;
    title = kind === 'evening' ? `${tr('Listo por hoy.')} ${tomorrow ? dueSay(tomorrow, 'Mañana entregas {what}.', 'Mañana te toca {what}.', 'Mañana tienes {what}.') : tr(school ? 'Mañana no entregas nada.' : 'Mañana no tienes pendientes.')}`
      : kind === 'finished' ? tr(slots.every(item => kindOf(item.subject) === 'materia') ? 'Ya terminaste tus clases de hoy.' : 'Ya pasó todo lo que tenías con horario hoy.') : tr(school ? 'Hoy no debes nada.' : 'Hoy no tienes pendientes.');
    sub = kind === 'evening' && tomorrow ? '' : later;
    body = kind === 'evening' ? undo ? actions(undo) : null : follow || undo ? actions(...(forward || []), undo) : null;
  }
  return <HomeOpen when={when} title={title} sub={sub}>{body}{feastRest && <button type="button" className="gh-link" onClick={() => onFeast(true)}>{tr('Al final hoy sí hago lo de siempre')}</button>}</HomeOpen>;
}

const pct = value => `${Math.round(value * 1e4) / 100}%`;
export function DayLine({ day, minute, upright, busy, onAnswer, onTask, onReopen }) {
  const { slots, photos } = day;
  const range = dayRange(slots, minute), lanes = slotLanes(slots);
  const at = value => pct((value - range.from) / (range.to - range.from)), size = value => pct(value / (range.to - range.from));
  // Parado, una clase de 50 minutos necesita alto para su nombre y su pregunta.
  const tall = Math.min(1.3, Math.max(.76, 50 / Math.min(...slots.map(slot => slot.end - slot.start), 60))).toFixed(2);
  return <div className="gd-day" data-up={upright || undefined} style={{ '--span': range.to - range.from, '--px': tall }}>
    {dayHours(range, upright).map(hour => <span key={hour} className="gd-hour" style={{ '--a': at(hour) }} aria-hidden="true">{clockText(hour)}</span>)}
    {freeGaps(slots, range, minute).map(gap => <div key={gap.start} className="gd-hole" style={{ '--a': at(gap.start), '--n': size(gap.end - gap.start) }}><b>{spanText(gap.end - gap.start)}</b>{oneHour(gap.end - gap.start) ? tr('libre') : tr('libres')}</div>)}
    {slots.map(slot => {
      const { lane, of } = lanes[slot.key], ask = asks(slot), due = slot.due[0];
      const answered = slot.question === 'yes' && day.tasks.find(task => !task.done_at && subjectByName([slot.subject], task.subject) && needsDetail(task, photos));
      return <div key={slot.key} className="gd-class" data-state={slot.state} style={{ ...subjectStyle(slot.subject.color), '--a': at(slot.start), '--n': size(slot.end - slot.start), '--from': lane / of, '--part': 1 / of }}>
        <b>{slot.subject.name}</b>
        <span>{ask ? slot.visit === 'ask' ? tr(activityWords(slot.subject).ask) : tr('¿Dejaron tarea?') : slot.state === 'now' ? tr('Ahora, hasta las {time}', { time: clockText(slot.end) }) : tr('{from} a {to}', { from: clockText(slot.start), to: clockText(slot.end) })}</span>
        {slot.state !== 'past' && slot.subject.room && <span>{slot.subject.room}</span>}
        {due && <button type="button" className="gd-tag" onClick={() => onTask(due)}><i>{isExam(due) ? due.title : tr('Entregas: {what}', { what: due.title })}{slot.due.length > 1 && ` +${slot.due.length - 1}`}</i></button>}
        {ask && <YesNo slot={slot} onAnswer={onAnswer} busy={busy} />}
        {slot.question === 'yes' && (answered ? <button type="button" className="gd-tag" onClick={() => onTask(answered)}>{tr('Tarea anotada')}</button> : <span className="gd-tag">{tr('Tarea anotada')}</span>)}
        {['done', 'skipped'].includes(slot.visit) && <button type="button" className="gd-tag" title={tr('Cambiar la respuesta')} aria-label={tr('{name}: {what}. Cambiar la respuesta', { name: slot.subject.name, what: slot.visit === 'done' ? tr('Hecho') : tr('Hoy no') })} onClick={() => onReopen(slot.subject)}>{slot.visit === 'done' ? tr('Hecho') : tr('Hoy no')}</button>}
        {slot.question === 'no' && <button type="button" className="gd-tag" title={tr('Cambiar la respuesta')} aria-label={tr('{name}: sin tarea. Cambiar la respuesta', { name: slot.subject.name })} onClick={() => onReopen(slot.subject)}>{tr('Sin tarea')}</button>}
      </div>;
    })}
    {range.now != null && <div className="gd-now" data-end={(range.now - range.from) / (range.to - range.from) > 0.93 || undefined} style={{ '--a': at(range.now) }}><b>{clockText(range.now)}</b></div>}
  </div>;
}

// Tu día dibujado: lo que tienes en su hora, con su nombre si cabe, y dónde vas.
function DayStrip({ slots, minute, active }) {
  const range = dayRange(slots, minute), at = value => pct((value - range.from) / (range.to - range.from));
  return <div className="gd-strip" aria-hidden="true"><div>{slots.map(slot => <i key={slot.key} data-on={slot === active || undefined} style={{ left: at(slot.start), width: pct((slot.end - slot.start) / (range.to - range.from)) }}><em>{slot.subject.name}</em></i>)}
    {range.now != null && <b style={{ left: at(range.now) }} />}</div>
    <p>{dayHours({ ...range, now: null }).filter(hour => hour - range.from > 12 && range.to - hour > 12).map(hour => <small key={hour} style={{ left: at(hour) }}>{Math.floor(hour / 60)}</small>)}</p></div>;
}
// Tu semana dibujada: un bloque por cada cosa con horario, a la altura de su hora. Para los días que no tienen nada.
function WeekStrip({ areas, today }) {
  const days = Array.from({ length: 7 }, (_, i) => ({ day: today + i, slots: classesOn(areas, today + i) })), all = days.flatMap(row => row.slots);
  const from = Math.min(...all.map(slot => minutes(slot.start)), 9 * 60), to = Math.max(...all.map(slot => minutes(slot.end)), 15 * 60);
  return <div className="gd-grid7" aria-hidden="true">{days.map(({ day, slots }) => <div key={day} data-now={day === today || undefined}>
    <span>{slots.map((slot, i) => <i key={i} style={{ top: pct((minutes(slot.start) - from) / (to - from)), height: pct((minutes(slot.end) - minutes(slot.start)) / (to - from)) }} />)}</span><small>{shortDay(day)[0].toUpperCase()}</small></div>)}</div>;
}
const toneOf = subject => (SUBJECT_COLORS[subject?.color] || SUBJECT_COLORS.pizarra).ink;

export function DayCard({ form, tint, onOpen, ...props }) {
  // Con tarea o clase, la tarjeta lleva el color de la materia; si no hay ninguna, el de tu espacio.
  const calm = tint || { tone: SUBJECT_COLORS.jade.ink };
  const { day, minute, busy, onAnswer } = props, { slots } = day;
  if (!slots.length) {
    const { areas = [], breaks = [], today } = day, next = comingClass(areas, today), rest = breaksOn(breaks, today).at(-1);
    return <Tile {...calm} title={tr('Tu día')} text={rest ? tr('Vacaciones') : tr(day.classes === false ? 'Sin horario hoy' : 'Sin clases hoy')} onOpen={onOpen}
      foot={next ? tr('Sigue {name}, {when}', { name: next.subject.said || midSentence(next.subject), when: `${nearDay(next.day, today)} ${clockText(minutes(next.start))}` }) : rest && tr('Hasta el {day}', { day: dayMonth(spanOf(rest).to) })}><WeekStrip areas={areas} today={today} /></Tile>;
  }
  if (form === 's' || form === 'm') {
    // Con una o dos cosas, el dibujo dice más que la lista.
    const list = form === 'm' && slots.length > 2 ? <ul className="gh-rows">{slots.map(slot => <li key={slot.key}><time className="gh-chip">{clockText(slot.start)}</time><span><b>{slot.subject.name}</b><small>{slot.state === 'past' ? tr('Ya pasó') : [tr('Hasta las {time}', { time: clockText(slot.end) }), slot.subject.room].filter(Boolean).join(', ')}</small>
      {slot.question === 'ask' && <button type="button" className="gh-link" disabled={busy} onClick={() => onAnswer(slot.subject, true)}>{tr('Me dejaron tarea')}</button>}
      {slot.visit === 'ask' && <button type="button" className="gh-link" disabled={busy} onClick={() => onAnswer(slot.subject, true)}>{tr(activityWords(slot.subject).yes)}</button>}</span></li>)}</ul> : null;
    const slot = slots.filter(asks).at(-1), next = slots.find(item => item.state === 'next'), now = slots.find(item => item.state === 'now');
    const strip = active => <DayStrip slots={slots} minute={minute} active={active} />;
    if (slot) return <Tile tone={toneOf(slot.subject)} title={slot.visit === 'ask' ? tr(activityWords(slot.subject).ask) : tr('¿Dejaron tarea?')} text={slot.subject.name} list={list}>{list ? strip(slot) : <div className="gd-stack">{strip(slot)}<YesNo slot={slot} onAnswer={onAnswer} busy={busy} loose /></div>}</Tile>;
    if (now) return <Tile tone={toneOf(now.subject)} title={tr('Ahora')} text={now.subject.name} list={list} foot={tr('Termina en {time}', { time: spanText(now.end - minute) })}>{strip(now)}</Tile>;
    if (next) return <Tile tone={toneOf(next.subject)} title={tr('Sigue')} big={clockText(next.start)} say={next.subject.room} list={list} foot={`${next.subject.name}, ${tr('en {time}', { time: spanText(next.start - minute) })}`}>{strip(next)}</Tile>;
    return <Tile {...calm} title={tr('Tu día')} text={slots.every(item => kindOf(item.subject) === 'materia') ? tr('Ya terminaste tus clases') : tr('Ya pasó lo de hoy')} list={list}>{strip()}</Tile>;
  }
  return <><h2>{tr('Tu día')}</h2><DayLine {...props} upright={form === 'v'} /></>;
}
export const dayForm = (w, h) => h == null ? w >= 17 ? 'l' : w <= 7 ? 's' : 'm' : w <= 7 || h < 7 ? h < 11 ? 's' : 'v' : w < 17 ? h >= 12 ? 'v' : 'm' : 'l';

export function WeekCard({ form, tint, week, today, registered, photos, freshId, onTask, onTasks, onCalendar }) {
  const style = task => subjectStyle(subjectByName(registered, task.subject)?.color);
  const detail = task => needsDetail(task, photos) ? tr('Falta decir qué era') : task.day < today ? tr('Pendiente de antes') : photos[task.id] ? tr('Con foto') : task.subject || (task.priority === 'high' || task.priority === 'urgent' ? tr('Importante') : '');
  const name = day => day === today ? tr('hoy') : day === today + 1 ? tr('mañana') : shortDay(day);
  const rest = (week.someday > 0 || week.after > 0) && <div className="gd-rest gh-end">
    {week.after > 0 && <button type="button" className="gh-link" onClick={onCalendar}>{week.after === 1 ? tr('1 más adelante') : tr('{n} más adelante', { n: week.after })}</button>}
    {week.someday > 0 && <button type="button" className="gh-link" onClick={onTasks}>{week.someday === 1 ? tr('1 sin fecha') : tr('{n} sin fecha', { n: week.someday })}</button>}</div>;
  // Oscura, para que cada bloque lleve el color de su materia. Con los colores de tu espacio, el bloque usa el del texto.
  const brightOf = subject => `color-mix(in srgb, ${toneOf(subject)} 52%, #fff)`, bright = task => tint ? null : brightOf(subjectByName(registered, task.subject));
  const dayChip = day => day <= today + 1 ? name(day) : `${shortDay(day)} ${dayOfMonth(day)}`;
  const hours = slot => tr('{from} a {to}', { from: clockText(minutes(slot.start)), to: clockText(minutes(slot.end)) });
  const items = weekRows(week, today), away = week.days.find(row => row.off.length)?.off[0];
  const list = form !== 'm' ? null : <>{items.length > 0 ? <ul className="gh-rows">{items.map(row => <li key={row.key} data-quiet={row.task ? undefined : ''}><time className="gh-chip" style={tint ? undefined : { '--chip': row.task ? bright(row.task) : row.lesson ? brightOf(row.lesson.subject) : undefined }}>{dayChip(row.day)}</time>
      {row.task ? <button type="button" className="gh-plain" onClick={() => onTask(row.task)}><b>{row.task.title}</b><small>{detail(row.task)}</small></button> : row.feast ? <span><b>{tr(row.feast.name)}</b>{row.feast.rest && <small>{tr('Día festivo')}</small>}</span> : <span><b>{row.lesson.subject.name}</b><small>{hours(row.lesson)}</small></span>}</li>)}</ul>
    : <p>{tr('No tienes pendientes esta semana.')}</p>}{rest}</>;
  const soon = !week.count && (items[0] ? `${items[0].feast ? tr(items[0].feast.name) : items[0].lesson.subject.name}, ${dayChip(items[0].day)}` : away && tr('Vacaciones'));
  if (form === 's' || form === 'm') return <Tile {...(tint || { tone: '#2a2726' })} title={tr('Lo que viene')} {...(week.count ? { big: week.count, say: week.count === 1 ? tr('pendiente en 7 días') : tr('pendientes en 7 días') } : { text: tr('Sin pendientes'), foot: !list && soon })} onOpen={onTasks} list={list}>
    <MiniWeek days={week.days.map(row => ({ key: row.day, now: row.day === today, letter: shortDay(row.day)[0].toUpperCase(), number: dayOfMonth(row.day), feast: row.feast && tr(row.feast.name), off: row.off.length > 0, blocks: row.tasks.map(bright), names: row.tasks.map(task => task.title), marks: row.lessons.map(slot => tint ? null : brightOf(slot.subject)) }))} /></Tile>;
  return <><h2>{tr('Lo que viene')}</h2><ul className="gd-week">{week.days.map(row => <li key={row.day} data-none={row.tasks.length ? undefined : ''} data-off={row.off.length ? '' : undefined}>
    <div className="gd-date"><b>{dayOfMonth(row.day)}</b>{name(row.day)}</div>
    <div>{row.feast && <p className="gd-feast">{tr(row.feast.name)}</p>}{row.off.length > 0 && <p className="gd-feast" data-off>{tr('Vacaciones')}</p>}
      {row.tasks.map(task => <button type="button" key={task.id} className="gd-due" data-exam={isExam(task) || undefined} data-half={needsDetail(task, photos) || undefined} data-fresh={task.id === freshId || undefined} style={style(task)} onClick={() => onTask(task)}><b>{task.title}</b>{detail(task) && <small>{detail(task)}</small>}</button>)}
      {row.lessons.length > 0 && <ul className="gd-lessons">{row.lessons.slice(0, 3).map((slot, i) => <li key={i} style={subjectStyle(slot.subject.color)}><time>{clockText(minutes(slot.start))}</time><span>{slot.subject.name}</span></li>)}{row.lessons.length > 3 && <li><span>{tr('{n} más', { n: row.lessons.length - 3 })}</span></li>}</ul>}</div></li>)}</ul>{rest}</>;
}

const gradeNumber = value => Number(value).toLocaleString(locale(), { minimumFractionDigits: 0, maximumFractionDigits: 1 });
export function GradesCard({ form, tint, registered, tasks, today, onOpen }) {
  const plum = tint || { tone: SUBJECT_COLORS.ciruela.ink };
  const { rows, empty, general, lowest } = useMemo(() => gradesView(registered, tasks, today), [registered, tasks, today]);
  // Sin calificaciones todavía: tus materias, con su barra esperando.
  if (!rows.length) return <Tile {...plum} title={tr('Cómo vas')} text={tr('Aún sin calificaciones')} onOpen={onOpen}>
    <div className="gd-bars" data-empty aria-hidden="true">{empty.slice(0, 8).map(subject => <i key={subject.id}><em>{subject.name}</em></i>)}</div></Tile>;
  const tile = { ...plum, title: tr('Cómo vas'), big: gradeNumber(general), say: tr('promedio general') };
  const bars = <div className="gd-bars" aria-hidden="true">{rows.slice(0, 8).map(row => <i key={row.subject.id} data-low={row === lowest || undefined} style={{ '--n': pct(row.part) }}><em>{row.subject.name}</em></i>)}</div>;
  if (form === 's') return <Tile {...tile} foot={lowest && `${lowest.subject.name}: ${gradeNumber(lowest.average)}, ${tr('la más baja')}`}>{bars}</Tile>;
  return <Tile {...tile} foot={lowest ? tr('{name} es la que más te necesita', { name: lowest.subject.name }) : rows.every(row => row.part >= 0.9) ? tr('Vas muy bien en todo') : tr('Así vas en cada materia')}
    list={<ul className="gd-avg">{rows.map(row => <li key={row.subject.id} data-low={row === lowest || undefined} style={{ '--n': pct(row.part) }}><span>{row.subject.name}</span><i aria-hidden="true" /><b>{gradeNumber(row.average)}</b></li>)}</ul>}>{bars}</Tile>;
}

export function WritingCard({ form, tint, api, document: doc, tasks, today, minuteOf, onOpen, onNew }) {
  const gold = tint || GOLD;
  const [tail, setTail] = useState('');
  useEffect(() => {
    if (!doc) return undefined;
    let alive = true;
    api.openDocument(doc.id).then(row => { if (alive) setTail(documentTail(row.content, doc.title)); }).catch(() => { if (alive) setTail(''); });
    return () => { alive = false; };
  }, [api, doc?.id, doc?.revision]);
  if (!doc) return <Tile {...gold} title={tr('Escribe algo')} text={tr('Nuevo documento')} onOpen={onNew}>
    <button type="button" className="gd-leaf" data-blank tabIndex={-1} aria-hidden="true" onClick={onNew}><b>{tr('Sin título')}</b><span>{tr('Apuntes, un ensayo o una guía.')}</span></button></Tile>;
  const edited = minuteOf(doc.updated_at), title = doc.title || tr('Sin título');
  const left = edited.day === today ? tr('Lo dejaste hoy a las {time}.', { time: clockText(edited.minute) }) : edited.day === today - 1 ? tr('Lo dejaste ayer.') : tr('Lo dejaste el {day}.', { day: dayMonth(edited.day) });
  if (form === 's') return <Tile {...gold} title={tr('Sigue escribiendo')} text={title}><button type="button" className="gd-leaf" aria-label={title} onClick={() => onOpen(doc.id)}><span>{tail || left}</span></button></Tile>;
  const task = tasks.find(item => item.document_id === doc.id && !item.done_at && item.day != null);
  return <Tint {...gold}><h2>{tr('Te quedaste aquí')}</h2><p className="gh-say">{[task && task.day >= today && tr('Es {when}.', { when: forDay(task.day, today) }), left].filter(Boolean).join(' ')}</p>
    <button type="button" className="gd-sheet" onClick={() => onOpen(doc.id)}><b>{title}</b><span>{tail || tr('Todavía está en blanco.')}<i aria-hidden="true" /></span></button></Tint>;
}
