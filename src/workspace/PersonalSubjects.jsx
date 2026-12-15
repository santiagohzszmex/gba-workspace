import { tr } from './i18n.mjs';
import React, { useMemo, useState } from 'react';
import { ArrowRight, BookOpen, Check, Clock, GraduationCap, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import { AREA_KINDS, COLOR_ORDER, COMMON_SUBJECTS, KIND_ORDER, areasByKind, hasGrades, kindOf, SUBJECT_COLORS, WEEKDAYS, WEEKDAYS_SHORT, classesOn, gradeText, minutes, nextColor, normalize, scheduleText, subjectStats, weekday } from './personalModel.mjs';

// Espacio personal · Materias (y otras áreas: trabajo, deportes, lo personal) con su horario: se capturan al empezar (o después) y alimentan
// «Hoy tienes clase», «próxima clase» al registrar tareas y el promedio de cada materia.

export const subjectStyle = color => { const c = SUBJECT_COLORS[color] || SUBJECT_COLORS.pizarra; return { '--subject': c.ink, '--subject-soft': c.soft }; };
const DAY_KEYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const hour = time => String(time || '').replace(/^0/, '');

// Bloques de horario agrupados para editarlos: {days:[1,3], start, end}.
function toGroups(schedule = []) {
  const map = new Map();
  for (const slot of schedule) { const key = `${slot.start}-${slot.end}`; map.set(key, { start: slot.start, end: slot.end, days: [...(map.get(key)?.days || []), slot.day].sort() }); }
  return [...map.values()];
}
const toSlots = groups => groups.flatMap(group => group.days.map(day => ({ day, start: group.start, end: group.end })));

function ScheduleEditor({ value, onChange }) {
  const groups = value.length ? value : [];
  const set = (index, changes) => onChange(groups.map((group, i) => i === index ? { ...group, ...changes } : group));
  return <div className="gw-ps-schedule">
    {groups.map((group, index) => <div className="gw-ps-schedule-row" key={index}>
      <div className="gw-ps-days" role="group" aria-label={tr("Días")}>{WEEKDAYS_SHORT.map((_, i) => {
        const day = i + 1, on = group.days.includes(day);
        return <button type="button" key={day} aria-pressed={on} aria-label={WEEKDAYS[i]} onClick={() => set(index, { days: on ? group.days.filter(d => d !== day) : [...group.days, day].sort() })}>{DAY_KEYS[i]}</button>;
      })}</div>
      <label><span className="gw-sr-only">{tr("Empieza")}</span><input type="time" value={group.start} onChange={event => set(index, { start: event.target.value })} /></label>
      <span aria-hidden="true">a</span>
      <label><span className="gw-sr-only">{tr("Termina")}</span><input type="time" value={group.end} onChange={event => set(index, { end: event.target.value })} /></label>
      <button type="button" className="gw-ps-icon" aria-label={tr("Quitar este horario")} onClick={() => onChange(groups.filter((_, i) => i !== index))}><X size={16} aria-hidden="true" /></button>
    </div>)}
    <button type="button" className="gw-edu-text-button" onClick={() => onChange([...groups, { days: [], start: groups.at(-1)?.end || '08:00', end: groups.at(-1)?.end ? addMinutes(groups.at(-1).end, 60) : '09:00' }])}><Plus size={15} aria-hidden="true" />{groups.length ? tr("Otro horario") : tr("Agregar horario")}</button>
  </div>;
}
function addMinutes(time, extra) { const total = Math.min(minutes(time) + extra, 23 * 60 + 59); return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; }
// Un horario sin días marcados se ignora al guardar; sólo se pide corregir horas al revés o vacías.
const groupsValid = groups => groups.every(group => !group.days.length || (group.start && group.end && group.start < group.end));

export function SubjectEditor({ subject, subjects, busy, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(() => ({ name: subject?.name || '', kind: kindOf(subject), color: subject?.color || nextColor(subjects), teacher: subject?.teacher || '', room: subject?.room || '', grade_scale: subject?.grade_scale || 10, groups: toGroups(subject?.schedule) }));
  const [confirm, setConfirm] = useState(false);
  const set = key => event => setDraft(current => ({ ...current, [key]: event.target.value }));
  const duplicate = subjects.some(row => row.id !== subject?.id && normalize(row.name) === normalize(draft.name));
  const kind = AREA_KINDS[draft.kind], materia = draft.kind === 'materia';
  const ready = draft.name.trim() && !duplicate && (!kind.schedule || groupsValid(draft.groups));
  return <form className="gw-ps-subject-editor" aria-label={subject ? `Editar ${subject.name}` : materia ? tr("Nueva materia") : tr("Nueva área")} style={subjectStyle(draft.color)}
    onSubmit={event => { event.preventDefault(); if (ready) onSave({ name: draft.name.trim(), kind: draft.kind, color: draft.color, teacher: kind.person ? draft.teacher.trim() : '', room: kind.place ? draft.room.trim() : '', grade_scale: Number(draft.grade_scale), schedule: kind.schedule ? toSlots(draft.groups) : [] }); }}>
    <div className="gw-ps-detail-head"><h2>{subject ? (materia ? tr("Editar materia") : tr("Editar área")) : materia ? tr("Nueva materia") : tr("Nueva área")}</h2><button type="button" className="gw-ps-icon" aria-label={tr("Cerrar")} onClick={onClose}><X size={18} aria-hidden="true" /></button></div>
    <fieldset className="gw-ps-kinds"><legend>{tr("¿Qué es?")}</legend>{KIND_ORDER.map(key => <label key={key}><input type="radio" name="gw-ps-kind" value={key} checked={draft.kind === key} onChange={set('kind')} className="gw-sr-only" /><span>{AREA_KINDS[key].label}</span></label>)}</fieldset>
    <label>{tr("Nombre")}<input value={draft.name} onChange={set('name')} maxLength={80} required autoFocus placeholder={kind.example} /></label>
    {duplicate && <p className="gw-ps-field-error" role="alert">{tr("Ya tienes una materia o área con ese nombre.")}</p>}
    <fieldset className="gw-ps-colors"><legend>{tr("Color")}</legend>{COLOR_ORDER.map(key => <label key={key} style={subjectStyle(key)}><input type="radio" name="gw-ps-color" value={key} aria-label={SUBJECT_COLORS[key].label} checked={draft.color === key} onChange={set('color')} className="gw-sr-only" /><span title={SUBJECT_COLORS[key].label}><span className="gw-sr-only">{SUBJECT_COLORS[key].label}</span></span></label>)}</fieldset>
    {(kind.person || kind.place) && <div className="gw-ps-fields">
      {kind.person && <label>{kind.person}<input value={draft.teacher} onChange={set('teacher')} maxLength={80} placeholder={tr("Opcional")} /></label>}
      {kind.place && <label>{kind.place}<input value={draft.room} onChange={set('room')} maxLength={40} placeholder={tr("Opcional")} /></label>}
    </div>}
    {kind.grades && <fieldset className="gw-ps-scale"><legend>{tr("Calificaciones")}</legend>{[10, 100].map(value => <label key={value}><input type="radio" name="gw-ps-scale" value={value} aria-label={`De 0 a ${value}`} checked={Number(draft.grade_scale) === value} onChange={set('grade_scale')} className="gw-sr-only" /><span>De 0 a {value}</span></label>)}</fieldset>}
    {kind.schedule && <div className="gw-ps-field-block"><span>{tr("Horario")}</span><ScheduleEditor value={draft.groups} onChange={groups => setDraft(current => ({ ...current, groups }))} />
      {!groupsValid(draft.groups) && <p className="gw-ps-field-error">{tr("La hora de fin debe ser después de la de inicio.")}</p>}</div>}
    <div className="gw-ps-detail-actions">
      {subject && (confirm ? <span className="gw-ps-danger"><span>¿Eliminar {materia ? 'la materia' : 'esta área'}? Sus tareas se quedan.</span><button type="button" onClick={() => setConfirm(false)}>{tr("Cancelar")}</button><button type="button" className="gw-ps-delete" disabled={busy} onClick={() => onDelete(subject)}>{tr("Eliminar")}</button></span>
        : <button type="button" className="gw-ps-delete-link" onClick={() => setConfirm(true)}><Trash2 size={14} aria-hidden="true" />{materia ? tr("Eliminar materia") : tr("Eliminar área")}</button>)}
      <button type="submit" className="gw-edu-primary" disabled={!ready || busy}>{subject ? tr("Guardar") : materia ? tr("Agregar materia") : tr("Agregar área")}</button>
    </div>
  </form>;
}

// Semana: una columna por día con sus clases (sábado y domingo sólo si se usan).
export function WeekSchedule({ subjects, today, onOpen }) {
  const todayWd = weekday(today);
  const used = new Set(subjects.flatMap(subject => (subject.schedule || []).map(slot => slot.day)));
  const days = [1, 2, 3, 4, 5, ...(used.has(6) || used.has(7) ? [6, 7] : [])];
  // Clases de cada día de esta semana (lunes a domingo).
  const monday = today - todayWd + 1;
  return <div className="gw-ps-week" style={{ '--days': days.length }} aria-label={tr("Horario de la semana")}>
    {days.map(day => {
      const classes = classesOn(subjects, monday + day - 1);
      return <section key={day} className="gw-ps-week-day" aria-label={WEEKDAYS[day - 1]} data-today={day === todayWd || undefined}>
        <h3>{WEEKDAYS_SHORT[day - 1]}{day === todayWd && <small>{tr("Hoy")}</small>}</h3>
        {classes.length ? classes.map(item => <button type="button" key={`${item.subject.id}-${item.start}`} style={subjectStyle(item.subject.color)} onClick={() => onOpen(item.subject)}>
          <strong>{item.subject.name}</strong><span>{hour(item.start)}–{hour(item.end)}{item.subject.room ? ` · ${item.subject.room}` : ''}</span>
        </button>) : <p>{tr("Libre")}</p>}
      </section>;
    })}
  </div>;
}

// Inicio: las clases de hoy, con la que sigue marcada.
// limit: en un widget chico sólo la que está pasando o la que sigue; empty: el widget se queda con un aviso.
export function TodayClasses({ subjects, today, now = new Date(), label = 'Materias', limit = 0, empty = '', onOpen }) {
  const classes = classesOn(subjects, today);
  if (!classes.length) return empty ? <section className="gw-edu-card gw-ps-today-classes" aria-labelledby="gw-ps-today-classes"><div className="gw-edu-card-heading"><h2 id="gw-ps-today-classes"><Clock size={18} aria-hidden="true" />{tr("Hoy")}</h2></div><p className="gw-edu-empty">{empty}</p></section> : null;
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Mexico_City', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(now);
  const current = minutes(parts);
  const next = classes.find(item => minutes(item.end) > current);
  return <section className="gw-edu-card gw-ps-today-classes" aria-labelledby="gw-ps-today-classes">
    <div className="gw-edu-card-heading"><h2 id="gw-ps-today-classes"><Clock size={18} aria-hidden="true" />{classes.every(item => kindOf(item.subject) === 'materia') ? tr("Hoy tienes clase") : tr("Hoy")}</h2><button type="button" className="gw-edu-text-button" onClick={() => onOpen()}>{label}<ArrowRight size={15} aria-hidden="true" /></button></div>
    <ul>{(limit ? classes.filter(item => minutes(item.end) > current).slice(0, limit) : classes).map(item => {
      const state = minutes(item.end) <= current ? 'past' : minutes(item.start) <= current ? 'now' : item === next ? 'next' : undefined;
      return <li key={`${item.subject.id}-${item.start}`} data-state={state} style={subjectStyle(item.subject.color)}>
        <time>{hour(item.start)}</time><span><strong>{item.subject.name}</strong><small>{[state === 'now' ? tr("Ahora") : state === 'next' ? tr("Sigue") : null, `hasta ${hour(item.end)}`, item.subject.room].filter(Boolean).join(' · ')}</small></span>
      </li>;
    })}</ul>
    {limit > 0 && !classes.some(item => minutes(item.end) > current) && <p className="gw-edu-empty">{tr("Terminaste por hoy.")}</p>}
    {limit > 0 && classes.filter(item => minutes(item.end) > current).length > limit && <p className="gw-ps-widget-more">y {classes.filter(item => minutes(item.end) > current).length - limit} más hoy</p>}
  </section>;
}

export function SubjectsSection({ subjects, tasks, today, busy, editing, onEdit: setEditing, onCreate, onUpdate, onDelete, onTasks, school = true }) {
  // editing: null | 'new' | materia
  const groups = useMemo(() => areasByKind(subjects), [subjects]);
  const stats = useMemo(() => Object.fromEntries(subjects.map(subject => [subject.id, subjectStats(subject, tasks, today)])), [subjects, tasks, today]);
  const close = () => setEditing(null);
  async function save(values) { const ok = editing === 'new' ? await onCreate(values) : await onUpdate(editing, values); if (ok) close(); }
  async function remove(subject) { if (await onDelete(subject)) close(); }
  return <div className="gw-ps-subjects-layout" data-detail={editing ? 'true' : undefined}>
    <div className="gw-ps-subjects-main">
      {subjects.length ? <>
        {subjects.some(subject => subject.schedule?.length) && <section className="gw-edu-card"><div className="gw-edu-card-heading"><h2><Clock size={18} aria-hidden="true" />{tr("Tu semana")}</h2></div><WeekSchedule subjects={subjects} today={today} onOpen={setEditing} /></section>}
        {groups.map(group => <section key={group.kind} className="gw-ps-area-group" aria-label={group.plural}>
          {groups.length > 1 && <h2 className="gw-ps-area-heading">{group.plural} <span>{group.rows.length}</span></h2>}
          <ul className="gw-ps-subject-cards">{group.rows.map(subject => {
            const s = stats[subject.id];
            return <li key={subject.id} style={subjectStyle(subject.color)}>
              <div className="gw-ps-subject-top"><h3>{subject.name}</h3><button type="button" className="gw-ps-icon" aria-label={`Editar ${subject.name}`} onClick={() => setEditing(subject)}><Pencil size={15} aria-hidden="true" /></button></div>
              <p className="gw-ps-subject-meta">{[subject.teacher, subject.room && <span key="room"><MapPin size={12} aria-hidden="true" />{subject.room}</span>].filter(Boolean).map((item, i) => <span key={i}>{item}</span>)}</p>
              <p className="gw-ps-subject-time">{subject.schedule?.length ? scheduleText(subject.schedule) : <button type="button" className="gw-edu-text-button" onClick={() => setEditing(subject)}><Plus size={14} aria-hidden="true" />{tr("Agregar horario")}</button>}</p>
              <dl className="gw-ps-subject-stats">
                <div><dt>{tr("Pendientes")}</dt><dd data-late={s.late ? 'true' : undefined}>{s.open}{s.late ? <small> · {s.late} vencida{s.late === 1 ? '' : 's'}</small> : null}</dd></div>
                {hasGrades(subject) && <div><dt>{tr("Promedio")}</dt><dd>{s.average == null ? <small>{tr("Sin calificaciones")}</small> : <>{gradeText(s.average, subject.grade_scale)}<small> · {s.graded} calificada{s.graded === 1 ? '' : 's'}</small></>}</dd></div>}
              </dl>
              <button type="button" className="gw-edu-text-button" onClick={() => onTasks(subject.name)}>{tr("Ver sus tareas")}<ArrowRight size={14} aria-hidden="true" /></button>
            </li>;
          })}</ul>
        </section>)}
      </> : <div className="gw-edu-card gw-ps-empty-card">{school ? <><GraduationCap size={28} aria-hidden="true" /><h2>{tr("Agrega tus materias")}</h2><p>{tr("Con su horario verás tus clases del día, podrás anotar tareas «para la próxima clase» y llevar tu promedio.")}</p></> : <><BookOpen size={28} aria-hidden="true" /><h2>{tr("Agrega tus áreas")}</h2><p>{tr("Trabajo, un proyecto, un deporte o algo personal: cada área junta sus tareas y documentos, y puede tener horario.")}</p></>}<button type="button" className="gw-edu-primary" onClick={() => setEditing('new')}><Plus size={17} aria-hidden="true" />{school ? tr("Nueva materia") : tr("Nueva área")}</button></div>}
    </div>
    {editing && <aside className="gw-ps-detail"><SubjectEditor key={editing === 'new' ? 'new' : editing.id} subject={editing === 'new' ? null : editing} subjects={subjects} busy={busy} onSave={save} onDelete={remove} onClose={close} /></aside>}
  </div>;
}

// Al empezar: «¿Qué materias llevas?» y «¿Cuándo son tus clases?». Se puede saltar.
export function SubjectSetup({ profile, busy, onSave, onSkip }) {
  const teacher = profile === 'teacher';
  const [step, setStep] = useState('names');
  const [names, setNames] = useState([]);
  const [text, setText] = useState('');
  const [times, setTimes] = useState({});
  const add = name => { const clean = name.trim().replace(/\s+/g, ' '); if (clean && !names.some(n => normalize(n) === normalize(clean)) && names.length < 20) setNames(list => [...list, clean]); setText(''); };
  const groups = name => times[name] || [];
  const valid = names.every(name => groupsValid(groups(name)));
  async function finish() {
    if (!names.length || !valid) return;
    const rows = names.map((name, index) => ({ name, color: COLOR_ORDER[index % COLOR_ORDER.length], schedule: toSlots(groups(name)) }));
    await onSave(rows);
  }
  return <section className="gw-ps-setup" aria-labelledby="gw-ps-setup">
    <div className="gw-ps-setup-head"><p className="gw-ps-setup-step">Paso {step === 'names' ? 1 : 2} de 2</p><button type="button" className="gw-edu-text-button" onClick={onSkip}>{tr("Lo hago después")}</button></div>
    {step === 'names' ? <>
      <h2 id="gw-ps-setup"><BookOpen size={20} aria-hidden="true" />{teacher ? tr("¿Qué materias o grupos das?") : tr("¿Qué materias llevas?")}</h2>
      <p>{tr("Escribe cada una y presiona Enter, o toca las que te sirvan. Luego podrás anotar tareas con «#materia».")}</p>
      <form className="gw-ps-quick" onSubmit={event => { event.preventDefault(); add(text); }}><Plus size={18} aria-hidden="true" />
        <input value={text} onChange={event => setText(event.target.value)} maxLength={80} placeholder={teacher ? 'Ej. Biología 3°B' : 'Ej. Biología'} aria-label={tr("Nombre de la materia")} autoFocus />
        <button type="submit" disabled={!text.trim()}>{tr("Agregar")}</button></form>
      {names.length > 0 && <ul className="gw-ps-setup-chosen" aria-label={tr("Materias elegidas")}>{names.map((name, index) => <li key={name} style={subjectStyle(COLOR_ORDER[index % COLOR_ORDER.length])}>{name}<button type="button" aria-label={`Quitar ${name}`} onClick={() => setNames(list => list.filter(n => n !== name))}><X size={13} aria-hidden="true" /></button></li>)}</ul>}
      <div className="gw-ps-chips" role="group" aria-label={tr("Materias frecuentes")}>{COMMON_SUBJECTS.filter(name => !names.some(n => normalize(n) === normalize(name))).map(name => <button type="button" key={name} onClick={() => add(name)}><Plus size={12} aria-hidden="true" />{name}</button>)}</div>
      <div className="gw-ps-setup-actions"><button type="button" className="gw-edu-primary" disabled={!names.length} onClick={() => setStep('times')}>{tr("Siguiente: horario")}<ArrowRight size={16} aria-hidden="true" /></button></div>
    </> : <>
      <h2 id="gw-ps-setup"><Clock size={20} aria-hidden="true" />{tr("¿Cuándo son tus clases?")}</h2>
      <p>{tr("Marca los días y la hora de cada materia. Si todavía no lo sabes, déjala vacía y la completas después en «Materias».")}</p>
      <ul className="gw-ps-setup-times">{names.map((name, index) => <li key={name} style={subjectStyle(COLOR_ORDER[index % COLOR_ORDER.length])}><strong>{name}</strong>
        <ScheduleEditor value={groups(name)} onChange={value => setTimes(current => ({ ...current, [name]: value }))} /></li>)}</ul>
      {!valid && <p className="gw-ps-field-error">{tr("La hora de fin debe ser después de la de inicio.")}</p>}
      <div className="gw-ps-setup-actions"><button type="button" className="gw-edu-text-button" onClick={() => setStep('names')}>{tr("Atrás")}</button>
        <button type="button" className="gw-edu-primary" disabled={busy || !valid} onClick={finish}><Check size={16} aria-hidden="true" />{tr("Guardar")} {names.length === 1 ? 'mi materia' : `mis ${names.length} materias`}</button></div>
    </>}
  </section>;
}

