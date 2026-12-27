import { tr } from './i18n.mjs';
import React, { useMemo, useRef, useState } from 'react';
import { ArrowRight, BookOpen, Check, Clock, MapPin, Pencil, Plus, Trash2, X } from 'lucide-react';
import { soundsLikeActivity } from './activityWords.mjs';
import { HabitWhen, WeekMarks, timesText } from './PersonalHabits.jsx';
import { habitWeek, weeklyGoal } from './personalHabits.mjs';
import { BRAND } from './brand.mjs';
import { validSchool } from './daySetup.mjs';
import { topicLabels } from './subjectTopics.mjs';
import { weekPlan } from './weekPlan.mjs';
import { useFlow, usePanel } from './motion.mjs';
import { AREA_KINDS, COLOR_ORDER, KIND_ORDER, areasByKind, hasGrades, kindOf, SUBJECT_COLORS, WEEKDAYS, WEEKDAYS_SHORT, gradeText, minutes, nextColor, normalize, scheduleText, subjectStats, tidyHours, weekday } from './personalModel.mjs';

// Espacio personal · Materias (y otras áreas: trabajo, deportes, lo personal) con su horario: se capturan al empezar (o después) y alimentan
// «Hoy tienes clase», «próxima clase» al registrar tareas y el promedio de cada materia.

export const subjectStyle = color => { const c = SUBJECT_COLORS[color] || SUBJECT_COLORS.pizarra; return { '--subject': c.ink, '--subject-soft': c.soft }; };
function Panel({ children }) { const panel = useRef(null); usePanel(panel); return <aside ref={panel} className="gw-ps-detail">{children}</aside>; }
export const DAY_KEYS = ['Lu', 'Ma', 'Mi', 'Ju', 'Vi', 'Sá', 'Do'];
const hour = time => String(time || '').replace(/^0/, '');

// Bloques de horario agrupados para editarlos: {days:[1,3], start, end}.
function toGroups(schedule = []) {
  const map = new Map();
  for (const slot of schedule) { const key = `${slot.start}-${slot.end}`; map.set(key, { start: slot.start, end: slot.end, days: [...(map.get(key)?.days || []), slot.day].sort() }); }
  return [...map.values()];
}
export const toSlots = groups => groups.flatMap(group => group.days.map(day => ({ day, start: group.start, end: group.end })));

// Una hora de inicio o de fin. Al terminar de escribirla se corrige si salió de madrugada (ver `tidyHours`).
function HourInput({ value, field, dawn, onChange }) {
  return <input type="time" value={value[field]} onChange={event => onChange({ ...value, [field]: event.target.value })}
    onBlur={() => { const tidy = tidyHours(value, field, dawn); if (tidy.start !== value.start || tidy.end !== value.end) onChange(tidy); }}
    onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); }} />;
}

export function ScheduleEditor({ value, onChange, dawn = '04:00' }) {
  const groups = value.length ? value : [];
  const set = (index, changes) => onChange(groups.map((group, i) => i === index ? { ...group, ...changes } : group));
  return <div className="gw-ps-schedule">
    {groups.map((group, index) => <div className="gw-ps-schedule-row" key={index}>
      <div className="gw-ps-days" role="group" aria-label={tr("Días")}>{WEEKDAYS_SHORT.map((_, i) => {
        const day = i + 1, on = group.days.includes(day);
        return <button type="button" key={day} aria-pressed={on} aria-label={WEEKDAYS[i]} onClick={() => set(index, { days: on ? group.days.filter(d => d !== day) : [...group.days, day].sort() })}>{DAY_KEYS[i]}</button>;
      })}</div>
      <label><span className="gw-sr-only">{tr("Empieza")}</span><HourInput value={group} field="start" dawn={dawn} onChange={next => set(index, next)} /></label>
      <span aria-hidden="true">a</span>
      <label><span className="gw-sr-only">{tr("Termina")}</span><HourInput value={group} field="end" dawn={dawn} onChange={next => set(index, next)} /></label>
      <button type="button" className="gw-ps-icon" aria-label={tr("Quitar este horario")} onClick={() => onChange(groups.filter((_, i) => i !== index))}><X size={16} aria-hidden="true" /></button>
    </div>)}
    <button type="button" className="gw-edu-text-button" onClick={() => onChange([...groups, { days: [], start: groups.at(-1)?.end || '08:00', end: groups.at(-1)?.end ? addMinutes(groups.at(-1).end, 60) : '09:00' }])}><Plus size={15} aria-hidden="true" />{groups.length ? tr("Otro horario") : tr("Agregar horario")}</button>
  </div>;
}
function addMinutes(time, extra) { const total = Math.min(minutes(time) + extra, 23 * 60 + 59); return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`; }
// Un horario sin días marcados se ignora al guardar; sólo se pide corregir horas al revés o vacías.
export const groupsValid = groups => groups.every(group => !group.days.length || (group.start && group.end && group.start < group.end));

export function SubjectEditor({ subject, startName = '', subjects, school = true, habits = false, busy, onSave, onDelete, onClose }) {
  const [draft, setDraft] = useState(() => ({ name: subject?.name || startName, kind: subject || (school && !startName) ? kindOf(subject) : 'actividad', color: subject?.color || nextColor(subjects), teacher: subject?.teacher || '', room: subject?.room || '', grade_scale: subject?.grade_scale || 10, groups: toGroups(subject?.schedule), weekly: subject ? subject.weekly || null : 3, fixed: Boolean(subject?.schedule?.length) }));
  const [confirm, setConfirm] = useState(false);
  const set = key => event => setDraft(current => ({ ...current, [key]: event.target.value }));
  // «Futbol» no es una materia: al escribir un deporte se marca «Actividad», hasta que tú elijas otra cosa.
  const [first] = useState(draft.kind), [chosen, setChosen] = useState(Boolean(subject));
  const ofKind = (current, key) => key === current.kind ? current : { ...current, kind: key, weekly: subject ? current.weekly : key === 'actividad' ? 3 : null };
  const rename = event => { const name = event.target.value; setDraft(current => ({ ...(chosen ? current : ofKind(current, soundsLikeActivity(name) ? 'actividad' : first)), name })); };
  const duplicate = subjects.some(row => row.id !== subject?.id && normalize(row.name) === normalize(draft.name));
  const kind = AREA_KINDS[draft.kind], materia = draft.kind === 'materia';
  // Con qué temas se relaciona, cuando el nombre no lo dice igual: «Pensamiento Matemático» es de Matemáticas.
  const about = topicLabels(draft.name).filter(item => !normalize(draft.name).includes(normalize(item)));
  const title = subject ? tr('Editar {name}', { name: subject.name }) : tr('Nueva área');
  // Un deporte va en días fijos o tantas veces por semana; lo personal (leer, meditar) también puede llevar la cuenta.
  const counts = habits && ['actividad', 'personal'].includes(draft.kind), fixed = kind.schedule && (!counts || draft.fixed);
  const ready = draft.name.trim() && !duplicate && (!kind.schedule || (habits && draft.kind === 'actividad' && !draft.fixed) || groupsValid(draft.groups));
  return <form className="gw-ps-subject-editor" aria-label={title} style={subjectStyle(draft.color)}
    onSubmit={event => { event.preventDefault(); if (ready) onSave({ name: draft.name.trim(), kind: draft.kind, color: draft.color, teacher: kind.person ? draft.teacher.trim() : '', room: kind.place ? draft.room.trim() : '', grade_scale: Number(draft.grade_scale), schedule: fixed ? toSlots(draft.groups) : [], ...(habits && { weekly: counts && !fixed ? draft.weekly : null }) }); }}>
    <div className="gw-ps-detail-head"><h2>{title}</h2><button type="button" className="gw-ps-icon" aria-label={tr("Cerrar")} onClick={onClose}><X size={18} aria-hidden="true" /></button></div>
    <fieldset className="gw-ps-kinds"><legend>{tr("¿Qué es?")}</legend>{KIND_ORDER.map(key => <label key={key}><input type="radio" name="gw-ps-kind" value={key} checked={draft.kind === key} onChange={() => { setChosen(true); setDraft(current => ofKind(current, key)); }} className="gw-sr-only" /><span>{tr(AREA_KINDS[key].label)}</span></label>)}</fieldset>
    <label>{tr("Nombre")}<input value={draft.name} onChange={rename} maxLength={80} required autoFocus placeholder={kind.example} /></label>
    {materia && about.length > 0 && !duplicate && <p className="gw-ps-topic">{tr('Aquí van también tus tareas de {topics}.', { topics: about.map(item => tr(item)).join(', ') })}</p>}
    {duplicate && <p className="gw-ps-field-error" role="alert">{tr("Ya tienes algo con ese nombre.")}</p>}
    <fieldset className="gw-ps-colors"><legend>{tr("Color")}</legend>{COLOR_ORDER.map(key => <label key={key} style={subjectStyle(key)}><input type="radio" name="gw-ps-color" value={key} aria-label={SUBJECT_COLORS[key].label} checked={draft.color === key} onChange={set('color')} className="gw-sr-only" /><span title={SUBJECT_COLORS[key].label}><span className="gw-sr-only">{SUBJECT_COLORS[key].label}</span></span></label>)}</fieldset>
    {(kind.person || kind.place) && <div className="gw-ps-fields">
      {kind.person && <label>{kind.person}<input value={draft.teacher} onChange={set('teacher')} maxLength={80} placeholder={tr("Opcional")} /></label>}
      {kind.place && <label>{kind.place}<input value={draft.room} onChange={set('room')} maxLength={40} placeholder={tr("Opcional")} /></label>}
    </div>}
    {kind.grades && <fieldset className="gw-ps-scale"><legend>{tr("Calificaciones")}</legend>{[10, 100].map(value => <label key={value}><input type="radio" name="gw-ps-scale" value={value} aria-label={`De 0 a ${value}`} checked={Number(draft.grade_scale) === value} onChange={set('grade_scale')} className="gw-sr-only" /><span>De 0 a {value}</span></label>)}</fieldset>}
    {counts && <div className="gw-ps-field-block"><span>{tr('¿Cuándo?')}</span><HabitWhen fixed={fixed} weekly={draft.weekly} canFix={kind.schedule} canSkip={draft.kind === 'personal'} onFixed={value => setDraft(current => ({ ...current, fixed: value, weekly: current.weekly || 3 }))} onWeekly={weekly => setDraft(current => ({ ...current, weekly }))} /></div>}
    {fixed && <div className="gw-ps-field-block">{!counts && <span>{tr("Horario")}</span>}<ScheduleEditor value={draft.groups} dawn={materia ? '06:00' : draft.kind === 'trabajo' ? '00:00' : undefined} onChange={groups => setDraft(current => ({ ...current, groups }))} />
      {!groupsValid(draft.groups) && <p className="gw-ps-field-error">{tr("La hora de fin debe ser después de la de inicio.")}</p>}</div>}
    <div className="gw-ps-detail-actions">
      {subject && (confirm ? <span className="gw-ps-danger"><span>{tr('¿Eliminar {name}? Sus tareas se quedan.', { name: subject.name })}</span><button type="button" onClick={() => setConfirm(false)}>{tr("Cancelar")}</button><button type="button" className="gw-ps-delete" disabled={busy} onClick={() => onDelete(subject)}>{tr("Eliminar")}</button></span>
        : <button type="button" className="gw-ps-delete-link" onClick={() => setConfirm(true)}><Trash2 size={14} aria-hidden="true" />{tr("Eliminar")}</button>)}
      <button type="submit" className="gw-edu-primary" disabled={!ready || busy}>{subject ? tr("Guardar") : tr("Agregar")}</button>
    </div>
  </form>;
}

// Semana de un vistazo: una columna por día y cada clase a su hora, sin que haya que bajar.
// Sin `today` ni `onOpen` es sólo una muestra: así se ve al terminar las preguntas.
export function WeekSchedule({ subjects, today = null, onOpen }) {
  const todayWd = today == null ? 0 : weekday(today), monday = (today ?? 0) - (today == null ? weekday(0) : todayWd) + 1;
  const { days, marks, height } = useMemo(() => weekPlan(subjects, monday), [subjects, monday]);
  return <div className="gw-ps-week" style={{ '--days': days.length }} role="group" aria-label={tr("Horario de la semana")}>
    <div className="gw-ps-week-hours" aria-hidden="true" style={{ height }}>{marks.map(mark => <time key={mark.time} style={{ top: mark.top }}>{mark.time}</time>)}</div>
    {days.map(({ day, blocks }) => <section key={day} className="gw-ps-week-day" aria-label={WEEKDAYS[day - 1]} data-today={day === todayWd || undefined}>
      <h3><abbr title={WEEKDAYS[day - 1]}>{WEEKDAYS_SHORT[day - 1]}</abbr></h3>
      <div style={{ height }}>
        {marks.map(mark => <i key={mark.time} aria-hidden="true" style={{ top: mark.top }} />)}
        {blocks.map(item => { const words = `${item.subject.name}, ${item.start}–${item.end}${item.subject.room ? `, ${item.subject.room}` : ''}`; return <button type="button" key={`${item.subject.id}-${item.start}`} title={words} aria-label={words} disabled={!onOpen} onClick={() => onOpen?.(item.subject)}
          data-side={item.lanes > 1 || undefined} data-size={item.height >= 58 ? 'l' : item.height >= 36 ? 'm' : 's'} style={{ ...subjectStyle(item.subject.color), top: item.top, height: item.height, left: `${item.lane / item.lanes * 100}%`, width: `${100 / item.lanes}%` }}>
          <strong lang="es">{item.subject.name}</strong><time>{item.start}–{item.end}</time>{item.subject.room && <span>{item.subject.room}</span>}
        </button>; })}
      </div>
    </section>)}
  </div>;
}

// A qué hora entras y sales de la escuela. Con esto Grana sabe que estás ahí aunque no tenga cada clase.
const dayList = days => days.join() === '1,2,3,4,5' ? tr('Lunes a viernes') : days.map(day => WEEKDAYS_SHORT[day - 1]).join(', ');
export function HoursEditor({ value, onChange, dawn }) {
  const { days } = value;
  return <div className="gw-ps-schedule-row">
    <div className="gw-ps-days" role="group" aria-label={tr('Días')}>{DAY_KEYS.map((label, i) => <button type="button" key={label} aria-pressed={days.includes(i + 1)} aria-label={WEEKDAYS[i]} onClick={() => onChange({ ...value, days: days.includes(i + 1) ? days.filter(day => day !== i + 1) : [...days, i + 1].sort() })}>{label}</button>)}</div>
    <label className="gw-ps-hour"><span>{tr('Entras')}</span><HourInput value={value} field="start" dawn={dawn} onChange={onChange} /></label>
    <label className="gw-ps-hour"><span>{tr('Sales')}</span><HourInput value={value} field="end" dawn={dawn} onChange={onChange} /></label>
  </div>;
}
function SchoolHours({ value, busy, onSave }) {
  const [draft, setDraft] = useState(null);
  const save = async next => { if (await onSave(next)) setDraft(null); };
  return <section className="gw-edu-card gw-ps-school" style={subjectStyle('anil')}>
    <div><strong>{tr('Escuela')}</strong><span>{value ? `${dayList(value.days)}, ${hour(value.start)} a ${hour(value.end)}` : tr('Di a qué hora entras y sales, y {name} sabrá cuándo estás ahí.', { name: BRAND.name })}</span>
      {!draft && <button type="button" className="gw-edu-text-button" onClick={() => setDraft(value || { days: [1, 2, 3, 4, 5], start: '07:00', end: '14:00' })}>{value ? tr('Cambiar') : tr('Poner mi horario')}</button>}</div>
    {draft && <><HoursEditor value={draft} onChange={setDraft} />
      <div className="gw-ps-detail-actions">{value && <button type="button" className="gw-ps-delete-link" disabled={busy} onClick={() => save(null)}>{tr('Ya no voy')}</button>}
        <button type="button" className="gw-edu-text-button" onClick={() => setDraft(null)}>{tr('Cancelar')}</button>
        <button type="button" className="gw-edu-primary" disabled={busy || !validSchool(draft)} onClick={() => save(draft)}>{tr('Guardar')}</button></div></>}
  </section>;
}

export function SubjectsSection({ subjects, tasks, today, busy, editing, onEdit: setEditing, onCreate, onUpdate, onDelete, onTasks, school = true, schoolHours, onSchool, startName, onAsk, checkins = null, onMark }) {
  // editing: null | 'new' | materia
  const groups = useMemo(() => areasByKind(subjects), [subjects]);
  const stats = useMemo(() => Object.fromEntries(subjects.map(subject => [subject.id, subjectStats(subject, tasks, today)])), [subjects, tasks, today]);
  const close = () => setEditing(null), cards = useRef(null);
  useFlow(cards);
  async function save(values) { const ok = editing === 'new' ? await onCreate(values) : await onUpdate(editing, values); if (ok) close(); }
  async function remove(subject) { if (await onDelete(subject)) close(); }
  return <div className="gw-ps-subjects-layout" data-detail={editing ? 'true' : undefined}>
    <div ref={cards} className="gw-ps-subjects-main">
      {onSchool && (schoolHours || subjects.some(hasGrades)) && <SchoolHours value={schoolHours} busy={busy} onSave={onSchool} />}
      {subjects.length ? <>
        {subjects.some(subject => subject.schedule?.length) && <section className="gw-edu-card"><div className="gw-edu-card-heading"><h2><Clock size={18} aria-hidden="true" />{tr("Tu semana")}</h2></div><WeekSchedule subjects={subjects} today={today} onOpen={setEditing} /></section>}
        {groups.map(group => <section key={group.kind} data-flow={`grupo-${group.kind}`} className="gw-ps-area-group" aria-label={group.plural}>
          {groups.length > 1 && <h2 className="gw-ps-area-heading">{tr(group.plural)} <span>{group.rows.length}</span></h2>}
          <ul className="gw-ps-subject-cards">{group.rows.map(subject => {
            const s = stats[subject.id], week = checkins && weeklyGoal(subject) ? habitWeek(subject, checkins, today) : null;
            return <li key={subject.id} data-flow={subject.id} style={subjectStyle(subject.color)}>
              <div className="gw-ps-subject-top"><h3>{subject.name}</h3><button type="button" className="gw-ps-icon" aria-label={`Editar ${subject.name}`} onClick={() => setEditing(subject)}><Pencil size={15} aria-hidden="true" /></button></div>
              <p className="gw-ps-subject-meta">{[subject.teacher, subject.room && <span key="room"><MapPin size={12} aria-hidden="true" />{subject.room}</span>].filter(Boolean).map((item, i) => <span key={i}>{item}</span>)}</p>
              <p className="gw-ps-subject-time">{subject.schedule?.length ? scheduleText(subject.schedule) : checkins && weeklyGoal(subject) ? subject.weekly === 1 ? tr('1 vez por semana') : tr('{n} veces por semana', { n: subject.weekly }) : !AREA_KINDS[kindOf(subject)].schedule ? null : <button type="button" className="gw-edu-text-button" onClick={() => setEditing(subject)}><Plus size={14} aria-hidden="true" />{tr("Agregar horario")}</button>}</p>
              <dl className="gw-ps-subject-stats">
                {week && <div><dt>{tr('Esta semana')}</dt><dd>{timesText(week.done, week.goal)}</dd></div>}
                <div><dt>{tr("Pendientes")}</dt><dd data-late={s.late ? 'true' : undefined}>{s.open}{s.late ? <small> · {s.late} vencida{s.late === 1 ? '' : 's'}</small> : null}</dd></div>
                {hasGrades(subject) && <div><dt>{tr("Promedio")}</dt><dd>{s.average == null ? <small>{tr("Sin calificaciones")}</small> : <>{gradeText(s.average, subject.grade_scale)}<small> · {s.graded} calificada{s.graded === 1 ? '' : 's'}</small></>}</dd></div>}
              </dl>
              {week && <div className="hb-light"><WeekMarks row={week} busy={busy} onMark={onMark} /></div>}
              <button type="button" className="gw-edu-text-button" onClick={() => onTasks(subject.name)}>{tr("Ver sus tareas")}<ArrowRight size={14} aria-hidden="true" /></button>
            </li>;
          })}</ul>
        </section>)}
      </> : <div className="gw-edu-card gw-ps-empty-card"><BookOpen size={28} aria-hidden="true" /><h2>{tr("Agrega tus áreas")}</h2><p>{school ? tr("Tus materias, el gimnasio, tu trabajo: cada área junta sus tareas y documentos, y puede tener horario.") : tr("Trabajo, un proyecto, un deporte o algo personal: cada área junta sus tareas y documentos, y puede tener horario.")}</p><button type="button" className="gw-edu-primary" onClick={() => setEditing('new')}><Plus size={17} aria-hidden="true" />{tr("Nueva área")}</button>{onAsk && <button type="button" className="gw-edu-text-button" onClick={onAsk}>{tr('Prefiero contestar preguntas')}</button>}</div>}
    </div>
    {editing && <Panel><SubjectEditor startName={editing === 'new' ? startName : ''} key={editing === 'new' ? 'new' : editing.id} subject={editing === 'new' ? null : editing} subjects={subjects} school={school} habits={Boolean(checkins)} busy={busy} onSave={save} onDelete={remove} onClose={close} /></Panel>}
  </div>;
}
