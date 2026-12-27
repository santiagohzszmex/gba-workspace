import { tr } from './i18n.mjs';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Plus } from 'lucide-react';
import { BRAND } from './brand.mjs';
import { AREA_KINDS, COLOR_ORDER, COMMON_SUBJECTS, WEEKDAYS, normalize } from './personalModel.mjs';
import { COMMON_AREAS } from './personalHabits.mjs';
import { HabitWhen } from './PersonalHabits.jsx';
import { DAY_KEYS, HoursEditor, ScheduleEditor, WeekSchedule, groupsValid, subjectStyle, toSlots } from './PersonalSubjects.jsx';
import ClassDays, { lasts, short } from './ClassDays.jsx';
import { BREAKS, CLASS_LENGTHS, classSchedule, classesFromCells, dayBlocks, paintedSchedule, schoolPeriods, setupSteps, validSchool } from './daySetup.mjs';
import { BreaksQuestion, breakReady } from './Vacations.jsx';
import { validBreaks } from './freeDays.mjs';
import './daySetup.css';

// La bienvenida de Mi espacio: una pregunta por pantalla (escuela, trabajo y lo demás de tu semana). Con las respuestas se
// arma tu horario, y desde ese momento la app sabe dónde estás. Se puede dejar para después y seguir donde te quedaste.
const TONES = { school: 'anil', hours: 'anil', subjects: 'anil', breaks: 'anil', timetable: 'anil', people: 'anil', work: 'tierra', shift: 'tierra', free: 'oro', more: 'rosa', when: 'rosa', done: 'jade' };
const EMPTY = { school: null, hours: { days: [1, 2, 3, 4, 5], start: '07:00', end: '14:00' }, subjects: [], length: 50, breaks: null, rest: null, gap: null, after: null, cells: {}, loose: false, classes: {}, between: null,
  work: null, shift: { name: '', days: [], start: '09:00', end: '18:00' }, free: [], more: [] };
const readDraft = key => { try { const value = JSON.parse(globalThis.localStorage?.getItem(key) || 'null'); return value && Array.isArray(value.answers?.subjects) && Array.isArray(value.answers?.more) ? { step: value.step, answers: { ...EMPTY, ...value.answers } } : null; } catch { return null; } };
const writeDraft = (key, value) => { try { if (value) globalThis.localStorage?.setItem(key, JSON.stringify(value)); else globalThis.localStorage?.removeItem(key); } catch { /* sin almacenamiento */ } };

const planOf = ({ hours, length, breaks, rest, gap, after }) => schoolPeriods({ ...hours, length, breaks, rest, gap, after });
// Pasar a clases de distinto largo se lleva lo que ya estaba en los cuadros; volver los deja como estaban.
const varied = answers => ({ loose: true, ...(!Object.values(answers.classes).some(list => list.length) && { classes: classesFromCells(answers.cells, planOf(answers), answers.hours.days), ...(planOf(answers).breaks !== 'between' && Object.keys(answers.cells).length && { between: 0 }) }) });

// Las respuestas, como áreas listas para guardar.
export function setupAreas(answers, habits) {
  const plan = planOf(answers), days = answers.hours.days;
  const cells = Object.fromEntries(Object.entries(answers.cells).filter(([key]) => days.includes(Number(key.split('-')[0]))));
  const fixed = item => AREA_KINDS[item.kind].schedule && (item.fixed || !habits);
  const { shift } = answers;
  return [
    ...(answers.school ? answers.subjects.map(item => ({ name: item.name, kind: 'materia', color: item.color, teacher: (item.teacher || '').trim(), room: (item.room || '').trim(), schedule: answers.loose ? classSchedule(answers.classes, days, { start: answers.hours.start, gap: answers.between }, item.name) : paintedSchedule(cells, plan, item.name) })) : []),
    ...(answers.work ? [{ name: shift.name.trim() || tr('Mi trabajo'), kind: 'trabajo', color: 'tierra', schedule: shift.start < shift.end ? toSlots([shift]) : [] }] : []),
    ...answers.more.map(item => ({ name: item.name, kind: item.kind, color: item.color, schedule: fixed(item) ? toSlots(item.groups) : [], ...(habits && !fixed(item) && { weekly: item.weekly }) })),
  ].filter((item, i, list) => list.findIndex(other => normalize(other.name) === normalize(item.name)) === i);
}

// Elegir de una lista o escribir lo tuyo.
function Pick({ chosen, options, placeholder, label, onAdd, onRemove }) {
  const [text, setText] = useState('');
  const rest = options.filter(option => !chosen.some(item => normalize(item.name) === normalize(option.name)));
  return <>
    <form className="ds-own" onSubmit={event => { event.preventDefault(); if (text.trim()) onAdd({ name: text }); setText(''); }}>
      <input value={text} maxLength={80} aria-label={label} placeholder={placeholder} enterKeyHint="done" onChange={event => setText(event.target.value)} />
      <button type="submit" disabled={!text.trim()}><Plus size={17} aria-hidden="true" />{tr('Agregar')}</button></form>
    <div className="ds-chips" role="group" aria-label={label}>
      {chosen.map(item => <button type="button" key={item.name} aria-pressed="true" style={subjectStyle(item.color)} onClick={() => onRemove(item.name)}><Check size={15} aria-hidden="true" />{item.name}</button>)}
      {rest.map(option => <button type="button" key={option.name} aria-pressed="false" onClick={() => onAdd(option)}>{option.name}</button>)}</div>
  </>;
}

// Cuánto dura una clase y cómo son los recesos: uno al día, entre clases o ninguno. El dibujo enseña cada caso.
const BREAK_KINDS = [['one', 'Uno al día', [3, 0, 3]], ['between', 'Entre clases', [1, 0, 1, 0, 1, 0, 1]], ['none', 'No hay', [6]]];
function Rhythm({ answers, change }) {
  const plan = planOf(answers), one = plan.breaks === 'one', value = one ? plan.rest : plan.gap;
  const options = one || plan.breaks === 'between' ? [...new Set([...BREAKS[plan.breaks], value])].filter(Boolean).sort((a, b) => a - b) : [];
  return <>
    <div className="ds-line"><span>{tr('Cada clase dura')}</span><div className="ds-chips" role="group" aria-label={tr('Cada clase dura')}>{CLASS_LENGTHS.map(length => <button type="button" key={length} aria-pressed={!answers.loose && answers.length === length} onClick={() => change({ loose: false, length, rest: null, gap: null, after: null })}>{lasts(length)}</button>)}
      <button type="button" aria-pressed={answers.loose} onClick={() => change(varied(answers))}>{tr('Varía')}</button></div></div>
    {answers.loose ? <><div className="ds-line"><span>{tr('Entre una clase y otra')}</span><div className="ds-chips" role="group" aria-label={tr('Entre una clase y otra')}>{[[null, tr('10 por hora')], [0, tr('Nada')], ...BREAKS.between.map(n => [n, tr('{n} min', { n })])].map(([value, label]) => <button type="button" key={label} aria-pressed={answers.between === value} onClick={() => change({ between: value })}>{label}</button>)}</div></div>
      <p className="ds-result">{answers.between === null ? tr('Una clase de 1 hora deja 10 minutos; una de 2, 20.') : answers.between ? tr('Después de cada clase, {n} minutos.', { n: answers.between }) : tr('Las clases van seguidas.')} {tr('Si una no cuadra, ahí mismo le cambias la hora.')}</p></> : <>
    <div className="ds-breaks" role="group" aria-label={tr('Recesos')}>{BREAK_KINDS.map(([kind, label, picture]) => <button type="button" key={kind} aria-pressed={plan.breaks === kind} onClick={() => change({ breaks: kind, rest: null, gap: null, after: null })}>
      <span aria-hidden="true">{picture.map((size, i) => <i key={i} data-rest={size ? undefined : ''} style={{ flex: size || 'none' }} />)}</span>{tr(label)}</button>)}</div>
    <div className="ds-line ds-minutes">{options.length > 0 ? <><span>{one ? tr('El receso dura') : tr('Después de cada clase')}</span>
      <div className="ds-chips" role="group" aria-label={tr('Minutos de receso')}>{options.map(n => <button type="button" key={n} aria-pressed={value === n} onClick={() => change(one ? { rest: n } : { gap: n })}>{tr('{n} min', { n })}</button>)}</div></> : <span>{tr('Las clases van seguidas.')}</span>}</div>
    <p className="ds-result" role="status">{!plan.periods.length ? tr('Con esas horas no cabe ninguna clase.') : <><b>{plan.periods.length === 1 ? tr('1 clase al día') : tr('{n} clases al día', { n: plan.periods.length })}</b>, {tr('la última termina a las {time}.', { time: short(plan.periods.at(-1).end) })}{plan.gap > 0 && <> {tr('Si juntas dos, el receso también: {n} min.', { n: plan.gap * 2 })}</>}</>}</p></>}
  </>;
}

// El horario de clases: eliges una materia y tocas sus cuadros. Arriba de cada cuadro, a qué hora empieza; abajo, a qué hora termina.
// Dos cuadros seguidos de lo mismo se juntan en una sola clase. Tocar la hora de la izquierda llena toda la fila.
function Timetable({ answers, change }) {
  const { subjects, hours, cells } = answers, { days } = hours;
  const [brush, setBrush] = useState(subjects[0]?.name || '');
  const plan = planOf(answers), { periods, rest, after, gap } = plan, current = subjects.some(item => item.name === brush) ? brush : subjects[0]?.name;
  const colorFor = name => subjects.find(item => normalize(item.name) === normalize(name))?.color;
  const paint = keys => { const all = keys.every(key => cells[key] === current), next = { ...cells }; for (const key of keys) if (all) delete next[key]; else next[key] = current; change({ cells: next }); };
  const count = name => days.reduce((sum, day) => sum + periods.filter((_, i) => cells[`${day}-${i}`] === name).length, 0);
  const row = i => 2 + i + (rest && i >= after ? 1 : 0);
  const rows = periods.flatMap((_, i) => rest && i === after ? ['var(--rest)', 'var(--cube)'] : ['var(--cube)']).join(' ');
  return <>
    <div className="ds-chips ds-brush" role="radiogroup" aria-label={tr('Materia que vas a poner')}>{subjects.map(item => <button type="button" role="radio" key={item.name} aria-checked={current === item.name} title={item.name} style={subjectStyle(item.color)} onClick={() => setBrush(item.name)}><i aria-hidden="true" /><span>{item.name}</span><small data-none={count(item.name) ? undefined : ''}>{count(item.name)}</small></button>)}</div>
    <div className="ds-grid" data-gap={gap > 0 || undefined} style={{ '--days': days.length, gridTemplateRows: `auto ${rows}` }}>
      {days.map((day, d) => <b key={day} style={{ gridColumn: d + 2, gridRow: 1 }}><abbr title={WEEKDAYS[day - 1]}>{DAY_KEYS[day - 1]}</abbr></b>)}
      {periods.map((period, i) => <React.Fragment key={i}>
        {rest > 0 && i === after && <div className="ds-rest" style={{ gridRow: row(i) - 1 }}><span>{tr('Receso, {n} min', { n: rest })}</span>
          <button type="button" disabled={after <= 1} onClick={() => change({ after: after - 1 })}>{tr('Antes')}</button><button type="button" disabled={after >= periods.length - 1} onClick={() => change({ after: after + 1 })}>{tr('Después')}</button></div>}
        <button type="button" className="ds-time" style={{ gridRow: row(i) }} aria-label={tr('{name} todos los días, de {start} a {end}', { name: current, start: short(period.start), end: short(period.end) })} title={tr('Llenar toda la fila')} onClick={() => paint(days.map(day => `${day}-${i}`))}><time>{short(period.start)}</time><time>{short(period.end)}</time></button>
        {days.map((day, d) => { const key = `${day}-${i}`; return <button type="button" key={key} className="ds-cell" data-on={cells[key] ? '' : undefined} style={{ gridColumn: d + 2, gridRow: row(i) }} aria-label={`${WEEKDAYS[day - 1]}, ${short(period.start)}–${short(period.end)}: ${cells[key] || tr('Libre')}`} onClick={() => paint([key])} />; })}
      </React.Fragment>)}
      {days.flatMap((day, d) => dayBlocks(cells, plan, day).map(block => <span key={`${day}-${block.from}`} className="ds-cube" aria-hidden="true" style={{ ...subjectStyle(colorFor(block.name)), gridColumn: d + 2, gridRow: `${row(block.from)} / ${row(block.to) + 1}`, '--joined': block.to - block.from }} data-long={block.to > block.from || undefined}>
        <time>{short(block.start)}</time><b>{block.name}</b><time>{short(block.end)}</time></span>))}</div>
    <p className="ds-loose">{tr('¿Una clase más larga? Toca dos cuadros seguidos y se juntan.')}</p>
  </>;
}

export default function DaySetup({ profile, name, draftKey = '', habits = false, rests = false, busy, onSave, onSkip, initial }) {
  const saved = useMemo(() => initial || (draftKey && readDraft(draftKey)) || null, []);
  const [answers, setAnswers] = useState(() => ({ ...EMPTY, ...saved?.answers }));
  const steps = setupSteps(answers, rests), [at, setAt] = useState(saved?.step || 'school'), step = steps.includes(at) ? at : 'school';
  const heading = useRef(null), first = useRef(true), teacher = profile === 'teacher';
  const change = changes => setAnswers(current => ({ ...current, ...changes }));
  useEffect(() => { if (draftKey && (answers.school !== null || answers.work !== null)) writeDraft(draftKey, { step, answers }); }, [answers, step]);
  useEffect(() => { if (first.current) { first.current = false; return; } heading.current?.focus({ preventScroll: true }); heading.current?.closest('.ds')?.scrollIntoView({ block: 'start' }); }, [step]);
  // «Sí» y «No» ya son avanzar: la respuesta decide cuál pregunta sigue.
  const answer = changes => { const next = { ...answers, ...changes }, list = setupSteps(next, rests); setAnswers(next); setAt(list[list.indexOf(step) + 1]); };
  // Una hora a medio escribir se guarda antes de cambiar de pregunta: en el teléfono, tocar un botón no la cierra sola.
  const go = move => { globalThis.document?.activeElement?.blur?.(); setAt(steps[steps.indexOf(step) + move]); };
  const taken = [...answers.subjects, ...answers.more];
  const color = () => COLOR_ORDER.find(key => !taken.some(item => item.color === key)) || COLOR_ORDER[taken.length % COLOR_ORDER.length];
  const add = (list, base) => option => { const clean = option.name.trim().replace(/\s+/g, ' '); if (!clean || taken.length >= 30 || taken.some(item => normalize(item.name) === normalize(clean))) return; change({ [list]: [...answers[list], { ...base, kind: option.kind || base.kind, ...(option.kind === 'personal' && { fixed: false, weekly: null }), name: clean, color: color() }] }); };
  const remove = list => gone => change({ [list]: answers[list].filter(item => item.name !== gone), ...(list === 'subjects' && { cells: Object.fromEntries(Object.entries(answers.cells).filter(([, value]) => value !== gone)), classes: Object.fromEntries(Object.entries(answers.classes).map(([day, rows]) => [day, rows.filter(row => row.name !== gone)])) }) });
  const edit = (list, item, changes) => change({ [list]: answers[list].map(other => other.name === item.name ? { ...other, ...changes } : other) });
  const areas = useMemo(() => setupAreas(answers, habits), [answers, habits]);
  const counted = item => habits && ['actividad', 'personal'].includes(item.kind);
  const fine = step === 'hours' ? Boolean(validSchool(answers.hours)) : step === 'shift' ? !answers.shift.days.length || answers.shift.start < answers.shift.end : step === 'free' ? answers.free.every(breakReady) : step === 'when' ? answers.more.every(item => groupsValid(item.groups)) : true;
  async function finish() { await onSave({ school: answers.school ? validSchool(answers.hours) : null, areas, breaks: rests && (answers.school || answers.work) ? validBreaks(answers.free) : [] }); if (draftKey) writeDraft(draftKey, null); }

  const yesNo = (key, value) => <div className="ds-yes"><button type="button" aria-pressed={value === true} onClick={() => answer({ [key]: true })}>{tr('Sí')}</button><button type="button" aria-pressed={value === false} onClick={() => answer({ [key]: false })}>{tr('No')}</button></div>;
  const view = {
    school: () => [teacher ? tr('¿Das clases?') : name ? tr('{name}, ¿vas a la escuela?', { name }) : tr('¿Vas a la escuela?'), tr('Con unas preguntas armamos tu semana. Son menos de tres minutos.'), yesNo('school', answers.school)],
    hours: () => [tr('¿A qué hora entras y a qué hora sales?'), tr('Toca tus días y pon tus horas.'), <HoursEditor value={answers.hours} onChange={hours => change({ hours })} />],
    subjects: () => [teacher ? tr('¿Qué materias o grupos das?') : tr('¿Qué materias llevas?'), tr('Toca las tuyas o escribe las que falten.'),
      <Pick chosen={answers.subjects} label={tr('Materias')} placeholder={tr('Escribe otra materia')} options={COMMON_SUBJECTS.map(item => ({ name: tr(item) }))} onAdd={add('subjects', { kind: 'materia', groups: [] })} onRemove={remove('subjects')} />],
    breaks: () => [tr('¿Cuánto duran las clases y los recesos?'), tr('Con eso ponemos la hora de inicio y de fin de cada una.'), <Rhythm answers={answers} change={change} />],
    timetable: () => [answers.loose ? tr('¿Qué te toca cada día?') : tr('¿Qué te toca a cada hora?'), answers.loose ? tr('Toca tus materias en el orden en que van. {name} recuerda cuánto dura cada una.', { name: BRAND.name }) : tr('Elige una materia y toca sus cuadros. Si va todos los días a la misma hora, toca la hora.'), <>
      {answers.loose ? <ClassDays answers={answers} change={change} /> : <Timetable answers={answers} change={change} />}
      <button type="button" className="ds-text" onClick={() => change(answers.loose ? { loose: false } : varied(answers))}>{answers.loose ? tr('Todas mis clases duran lo mismo') : tr('Mis clases no duran lo mismo')}</button></>],
    people: () => [teacher ? tr('¿En qué salón das cada una?') : tr('¿Quién te da cada materia?'), tr('Si no te acuerdas, sáltalo. Después lo completas en «Áreas».'),
      <ul className="ds-list ds-people">{answers.subjects.map(item => <li key={item.name} style={subjectStyle(item.color)}><strong>{item.name}</strong>
        {!teacher && <input value={item.teacher || ''} maxLength={80} placeholder={tr('Docente')} aria-label={tr('Docente de {name}', { name: item.name })} onChange={event => edit('subjects', item, { teacher: event.target.value })} />}
        <input value={item.room || ''} maxLength={40} placeholder={tr('Salón')} aria-label={tr('Salón de {name}', { name: item.name })} onChange={event => edit('subjects', item, { room: event.target.value })} /></li>)}</ul>],
    work: () => [teacher ? tr('¿Tienes otro trabajo?') : tr('¿Trabajas?'), tr('También cuenta un negocio propio o un proyecto con horario.'), yesNo('work', answers.work)],
    shift: () => [tr('¿Dónde y a qué hora?'), tr('Si tu horario cambia cada semana, no marques días.'), <>
      <input className="ds-name" value={answers.shift.name} maxLength={80} placeholder={tr('Ej. Cafetería')} aria-label={tr('Nombre de tu trabajo')} onChange={event => change({ shift: { ...answers.shift, name: event.target.value } })} />
      <HoursEditor dawn="00:00" value={answers.shift} onChange={shift => change({ shift })} /></>],
    free: () => [tr('¿Cuándo son tus próximas vacaciones?'), tr('Esos días no te preguntamos por clases ni trabajo. Si todavía no sabes, sáltalo y ponlas después en «Calendario».'),
      <BreaksQuestion value={answers.free} kinds={[answers.school && 'school', answers.work && 'work'].filter(Boolean)} onChange={free => change({ free })} />],
    more: () => [tr('¿Qué más haces en la semana?'), tr('Ejercicio, clases por la tarde, leer, lo que sea tuyo.'),
      <Pick chosen={answers.more} label={tr('Actividades')} placeholder={tr('Escribe otra actividad')} options={['actividad', 'personal'].flatMap(kind => COMMON_AREAS[kind].map(item => ({ name: tr(item), kind })))} onAdd={add('more', { kind: 'actividad', groups: [{ days: [], start: '16:00', end: '17:00' }], fixed: true, weekly: 3 })} onRemove={remove('more')} />],
    when: () => [tr('¿Cuándo?'), tr('Ponle días y hora, o cuántas veces por semana.'),
      <ul className="ds-list">{answers.more.map(item => <li key={item.name} style={subjectStyle(item.color)}><strong>{item.name}</strong>
        {counted(item) && <HabitWhen name={item.name} fixed={item.fixed && AREA_KINDS[item.kind].schedule} weekly={item.weekly} canFix={AREA_KINDS[item.kind].schedule} canSkip={item.kind === 'personal'} onFixed={fixed => edit('more', item, { fixed, weekly: item.weekly || 3 })} onWeekly={weekly => edit('more', item, { weekly })} />}
        {AREA_KINDS[item.kind].schedule && (item.fixed || !habits) && <ScheduleEditor value={item.groups} onChange={groups => edit('more', item, { groups })} />}</li>)}</ul>],
    done: () => [areas.length ? tr('Así queda tu semana') : tr('Listo, así de simple'), areas.length ? tr('Cuando anotes algo, {name} ya va a saber dónde estás.', { name: BRAND.name }) : tr('Tu espacio empieza vacío. Agrega lo que quieras cuando quieras.'),
      areas.length ? <><WeekSchedule subjects={areas.map(item => ({ ...item, id: item.name }))} />
        {areas.some(item => !item.schedule.length) && <p className="ds-loose">{tr('Sin hora fija: {names}.', { names: areas.filter(item => !item.schedule.length).map(item => item.name).join(', ') })}</p>}</> : null],
  }[step];
  const [title, sub, body] = view(), asking = ['school', 'work'].includes(step);
  return <section className="ds" data-step={step} style={subjectStyle(TONES[step])} aria-labelledby="ds-title">
    <div className="ds-top"><div className="ds-bar" role="progressbar" aria-label={tr('Avance')} aria-valuemin={1} aria-valuemax={steps.length} aria-valuenow={steps.indexOf(step) + 1}><i style={{ width: `${(steps.indexOf(step) + 1) / steps.length * 100}%` }} /></div>
      <button type="button" onClick={onSkip}>{tr('Lo hago después')}</button></div>
    <div className="ds-ask" key={step}><h1 id="ds-title" ref={heading} tabIndex={-1}>{title}</h1><p>{sub}</p>{asking && body}</div>
    {!asking && body && <div className="ds-sheet" key={`${step}-sheet`}>{body}</div>}
    <div className="ds-foot">{step !== 'school' && <button type="button" className="ds-back" onClick={() => go(-1)}><ArrowLeft size={17} aria-hidden="true" />{tr('Atrás')}</button>}
      {!asking && (step === 'done' ? <button type="button" className="ds-next" disabled={busy} onClick={finish}>{tr('Empezar')}<ArrowRight size={18} aria-hidden="true" /></button>
        : <button type="button" className="ds-next" disabled={!fine} onClick={() => go(1)}>{(step === 'more' && !answers.more.length) || (step === 'subjects' && !answers.subjects.length) ? tr('Seguir sin poner') : step === 'free' && !answers.free.some(row => row.from || row.to) ? tr('Todavía no sé') : tr('Siguiente')}<ArrowRight size={18} aria-hidden="true" /></button>)}</div>
  </section>;
}
