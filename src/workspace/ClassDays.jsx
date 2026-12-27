import { tr } from './i18n.mjs';
import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { endHour, minutes, normalize, startHour } from './personalModel.mjs';
import { weekdayName } from './homeDates.mjs';
import { DAY_KEYS, subjectStyle } from './PersonalSubjects.jsx';
import { CLASS_LENGTHS, addClass, classDay, clock, dropClass, endClass, moveClass, nextClass, sizeClass } from './daySetup.mjs';

// El horario cuando cada clase dura distinto: vas tocando tus materias en el orden en que te tocan ese día. Cada una empieza
// donde acaba la anterior, y la app recuerda cuánto dura. Si alguna no cuadra, se le cambia la hora de inicio o de fin.
export const short = time => time.replace(/^0/, '');
export const lasts = value => value < 60 ? tr('{n} min', { n: value }) : value % 60 ? `${Math.floor(value / 60)} h ${value % 60}` : `${value / 60} h`;

// 1 = lunes. El 5 de enero de 1970 (día 4) fue lunes: así sale el nombre en el idioma de la persona.
const said = day => { const name = weekdayName(day + 3); return name[0].toUpperCase() + name.slice(1); };

// Nadie empieza una clase a las 9 de la noche o después: era en la mañana.
const classStart = time => time >= '21:00' ? clock(minutes(time) - 720) : startHour(time);
// La hora se aplica al terminar de escribirla: a medio escribir, «10:00» pasa por «01:00» y movería la clase de lugar.
function Hour({ label, value, fix, onType, onCommit }) {
  const [draft, setDraft] = useState(value);
  useEffect(() => setDraft(value), [value]);
  const commit = () => { const time = fix(draft); setDraft(time && time !== value && onCommit(time) ? time : value); };
  return <label className="dl-hour"><span>{label}</span><input type="time" value={draft} step="300" onChange={event => { setDraft(event.target.value); onType(); }} onBlur={commit} onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); commit(); } }} /></label>;
}

export default function ClassDays({ answers, change }) {
  const { subjects, classes, hours: { days, start } } = answers, rule = { start, gap: answers.between };
  const [day, setDay] = useState(days.find(item => !classes[item]?.length) || days[0]), [picked, setPicked] = useState(null), [notice, setNotice] = useState('');
  const today = days.includes(day) ? day : days[0], list = classes[today] || [], shown = classDay(list, rule);
  const index = picked !== null && picked < shown.length ? picked : shown.length - 1, current = shown[index];
  const next = nextClass(list, rule), dayName = said(today);
  const colorOf = name => subjects.find(item => normalize(item.name) === normalize(name))?.color;
  const save = (value, at = index, target = today) => { change({ classes: { ...classes, [target]: value } }); setPicked(at); setNotice(''); };
  const open = (target, at = null) => { setDay(target); setPicked(at); setNotice(''); };
  const setStart = value => { const moved = moveClass(list, index, value, rule); if (moved.busy) { setNotice(tr('A las {time} estás en {name}.', { time: short(value), name: moved.busy })); return false; } save(moved.list, moved.index); return true; };
  const setEnd = value => { const ended = endClass(list, index, value, rule); if (!ended) { setNotice(tr('Tiene que terminar después de las {time}.', { time: short(current.start) })); return false; } save(ended); return true; };
  const copies = [...new Map(days.filter(item => item !== today && classes[item]?.length).map(item => [JSON.stringify(classDay(classes[item], rule).map(row => [row.name, row.start, row.end])), item])).values()].slice(0, 3);
  return <>
    <div className="dl-add"><p>{next === null ? tr('Ya no cabe otra clase ese día.') : <><b>{dayName}, {short(next)}.</b> {list.length ? tr('¿Qué sigue?') : tr('¿Cuál es la primera?')}</>}</p>
      <div className="ds-chips ds-brush" role="group" aria-label={tr('Materias')}>{subjects.map(item => <button type="button" key={item.name} title={item.name} disabled={next === null} style={subjectStyle(item.color)} onClick={() => save(addClass(classes, today, item.name, answers.length, rule), list.length)}><i aria-hidden="true" /><span>{item.name}</span></button>)}</div></div>
    <div className="dl-edit" data-empty={current ? undefined : ''} style={current && subjectStyle(colorOf(current.name))}>{current ? <>
      <div className="dl-name"><b title={current.name}>{current.name}</b><button type="button" onClick={() => save(dropClass(list, index, rule), null)}><X size={16} aria-hidden="true" />{tr('Quitar')}</button></div>
      <div className="ds-chips dl-lengths" role="group" aria-label={tr('¿Cuánto dura {name}?', { name: current.name })}>{CLASS_LENGTHS.map(length => <button type="button" key={length} aria-pressed={current.length === length} onClick={() => save(sizeClass(list, index, length))}>{lasts(length)}</button>)}</div>
      <div className="dl-hours"><Hour key={`a-${today}-${index}`} label={tr('Empieza')} value={current.start} fix={classStart} onType={() => setNotice('')} onCommit={setStart} /><Hour key={`b-${today}-${index}`} label={tr('Termina')} value={current.end} fix={time => endHour(current.start, time, 8)} onType={() => setNotice('')} onCommit={setEnd} /></div></> : <p>{tr('Toca una materia y aquí dices cuánto dura.')}</p>}
      <p className="dl-notice" role="status">{notice}</p></div>
    <div className="dl-week" style={{ '--days': days.length }}>{days.map((item, column) => {
      const rows = classDay(classes[item] || [], rule), on = item === today;
      return <React.Fragment key={item}>
        <button type="button" className="dl-day" aria-pressed={on} aria-label={tr('{day}, {n} clases', { day: said(item), n: rows.length })} style={{ gridColumn: column + 1 }} onClick={() => open(item)}><span>{DAY_KEYS[item - 1]}</span><small>{rows.length || ''}</small></button>
        <div className="dl-list" data-on={on || undefined} style={{ '--column': column + 1 }}>
          {rows.map((row, i) => <React.Fragment key={i}>
            {row.free > 0 && <span className="dl-free">{row.free <= 40 ? tr('Receso, {n} min', { n: row.free }) : tr('{time} libre', { time: lasts(row.free) })}</span>}
            <button type="button" className="dl-class" aria-pressed={on && i === index} aria-label={`${row.name}, ${short(row.start)}–${short(row.end)}`} style={subjectStyle(colorOf(row.name))} onClick={() => open(item, i)}><time>{short(row.start)}</time><b>{row.name}</b><time>{short(row.end)}</time><small>{lasts(minutes(row.end) - minutes(row.start))}</small></button></React.Fragment>)}
          {on && !rows.length && copies.map(from => <button type="button" key={from} className="dl-copy" onClick={() => save(classes[from].map(row => ({ ...row })), null)}>{tr('Igual que el {day}', { day: said(from).toLowerCase() })}</button>)}
        </div></React.Fragment>; })}</div>
  </>;
}
