import { locale, tr } from './i18n.mjs';
import React, { useEffect, useRef, useState } from 'react';
import { Award, CalendarDays, Check, CornerDownLeft, FileText, Image as ImageIcon, Link2, Mic, Plus, Sparkles } from 'lucide-react';
import { calendarDate, calendarDay } from './calendarModel.mjs';
import { quickTask } from './personalModel.mjs';

// Escenas de la bienvenida: poco texto y algo que se mueve o se puede tocar. Sin el efecto
// (servidor o «reducir movimiento») cada escena se ve completa y quieta.
const shortDate = () => new Intl.DateTimeFormat(locale(), { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export const todayDay = () => calendarDay(new Date());
export const dayLabel = (day, today) => day == null ? '' : day === today ? tr("Hoy") : day === today + 1 ? tr("Mañana") : shortDate().format(calendarDate(day)).replaceAll('.', '');
const reducedMotion = () => typeof window !== 'undefined' && Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
let nextId = 0;
const uid = () => `ob-${(nextId += 1)}`;

// Escribe el texto letra por letra cuando la escena está activa.
export function useTyping(text, active, { delay = 450, speed = 48, onDone } = {}) {
  const [shown, setShown] = useState(text);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (!active || !text || reducedMotion()) { setShown(text); return undefined; }
    let at = 0, timer;
    setShown('');
    const tick = () => {
      at += 1;
      setShown(text.slice(0, at));
      if (at < text.length) timer = setTimeout(tick, speed + Math.round(Math.random() * 36));
      else if (done.current) timer = setTimeout(() => done.current?.(), 650);
    };
    timer = setTimeout(tick, delay);
    return () => clearTimeout(timer);
  }, [text, active]);
  return shown;
}

// Cuenta de 0 al valor cuando la escena se vuelve activa.
function useCount(target, active, decimals = 1) {
  const [value, setValue] = useState(target);
  useEffect(() => {
    if (!active || reducedMotion() || typeof requestAnimationFrame !== 'function') { setValue(target); return undefined; }
    let frame, start;
    const step = time => {
      start ??= time;
      const t = Math.min(1, (time - start) / 900);
      setValue(target * (1 - (1 - t) ** 3));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, active]);
  return value.toFixed(decimals);
}

// Anotar en una línea: la línea se escribe sola, se vuelve tarea y luego te toca a ti.
export function CaptureScene({ active, line, seed, today = todayDay() }) {
  const [items, setItems] = useState(() => [{ id: 'seed', ...seed }]);
  const [draft, setDraft] = useState('');
  const [touched, setTouched] = useState(false);
  const [demoDone, setDemoDone] = useState(false);
  const add = text => {
    const task = quickTask(text, today);
    if (!task.title) return;
    setItems(list => [{ id: uid(), title: task.title, subject: task.subject, day: task.day, fresh: true }, ...list].slice(0, 3));
  };
  const typed = useTyping(line, active && !touched && !demoDone, { onDone: () => { add(line); setDemoDone(true); } });
  const value = touched ? draft : demoDone ? '' : typed;
  const preview = quickTask(value, today);
  const submit = event => { event.preventDefault(); if (!draft.trim()) return; add(draft); setDraft(''); };
  return <div className="gw-ob-scene gw-ob-capture" data-scene="capture">
    <form className="gw-ob-line" onSubmit={submit}>
      <Plus size={16} aria-hidden="true" />
      <input aria-label={tr("Escribe una tarea")} value={value} placeholder={tr("Ahora escribe tú…")} tabIndex={active ? 0 : -1}
        onFocus={() => { if (!touched) { setTouched(true); setDraft(''); } }} onChange={event => { setTouched(true); setDraft(event.target.value); }} />
      {!touched && !demoDone && active && <span className="gw-ob-caret" aria-hidden="true" />}
      <button type="submit" tabIndex={active ? 0 : -1} aria-label={tr("Anotar")}><CornerDownLeft size={15} aria-hidden="true" /></button>
    </form>
    <div className="gw-ob-parse" aria-hidden="true">
      {preview.subject && <span className="gw-ob-chip" key={`s-${preview.subject}`}>{preview.subject}</span>}
      {preview.day != null && <span className="gw-ob-chip gw-ob-chip-date" key={`d-${preview.day}`}><CalendarDays size={12} />{dayLabel(preview.day, today)}</span>}
    </div>
    <ul className="gw-ob-list">
      {items.map(item => <TaskItem key={item.id} item={item} today={today} />)}
    </ul>
  </div>;
}

function TaskItem({ item, today }) {
  const [done, setDone] = useState(false);
  return <li className="gw-ob-task" data-fresh={item.fresh || undefined} data-done={done || undefined}>
    <button type="button" className="gw-ob-tick" aria-pressed={done} aria-label={done ? tr("Marcar pendiente") : tr("Marcar lista")} onClick={() => setDone(value => !value)}>{done && <Check size={12} aria-hidden="true" />}</button>
    <b>{item.title}</b>
    {item.subject && <span className="gw-ob-chip">{item.subject}</span>}
    <small>{item.label || dayLabel(item.day, today)}</small>
  </li>;
}

// Tu horario: las clases caen en su día y la que sigue late.
export function ScheduleScene({ active, rows }) {
  const [picked, setPicked] = useState(1);
  return <div className="gw-ob-scene gw-ob-schedule" data-scene="schedule">
    <div className="gw-ob-week" aria-hidden="true">{['Lu', 'Ma', 'Mi', 'Ju', 'Vi'].map(day => <span key={day}>{day}</span>)}</div>
    {rows.map(([name, days, at], i) => <button type="button" tabIndex={active ? 0 : -1} key={name} className="gw-ob-class" style={{ '--i': i }} data-picked={picked === i || undefined} onClick={() => setPicked(i)}>
      <span className="gw-ob-time">{at}</span><b>{name}</b><small>{days}</small>
    </button>)}
    <p className="gw-ob-badge" key={picked}><Sparkles size={14} aria-hidden="true" />Hoy tienes clase · {rows[picked]?.[0]} · {rows[picked]?.[2]}</p>
  </div>;
}

// Escribir: el documento está listo para que empieces, sin botones de por medio.
export function WriteScene({ active, title, meta }) {
  const typed = useTyping('La fotosíntesis convierte la luz en energía…', active, { delay: 700, speed: 38 });
  const [text, setText] = useState(null);
  return <div className="gw-ob-scene gw-ob-write" data-scene="write">
    <div className="gw-ob-page">
      <small><FileText size={13} aria-hidden="true" />{meta}</small>
      <strong>{title}</strong>
      <textarea aria-label={tr("Escribe aquí")} tabIndex={active ? 0 : -1} value={text ?? typed} placeholder={tr("Escribe aquí…")} onFocus={() => text == null && setText('')} onChange={event => setText(event.target.value)} />
    </div>
  </div>;
}

// Calificaciones: las barras crecen y los promedios cuentan.
export function GradesScene({ active, rows }) {
  return <div className="gw-ob-scene gw-ob-grades" data-scene="grades">
    {rows.map(([name, avg], i) => <Grade key={name} name={name} avg={Number(avg)} i={i} active={active} />)}
  </div>;
}
function Grade({ name, avg, i, active }) {
  const value = useCount(avg, active);
  return <div className="gw-ob-grade" style={{ '--i': i, '--w': `${avg * 10}%` }}>
    <b>{name}</b><span className="gw-ob-bar"><i /></span><small><strong>{value}</strong> de 10</small>
  </div>;
}

// Calendario: las fechas aparecen en el mes.
export function CalendarScene({ rows }) {
  return <div className="gw-ob-scene gw-ob-calendar" data-scene="calendar">
    <div className="gw-ob-month" aria-hidden="true">{Array.from({ length: 21 }, (_, i) => <span key={i} data-mark={[3, 9, 13].includes(i) || undefined} style={{ '--i': i }}>{i + 8}</span>)}</div>
    <ul>{rows.map(([title, date], i) => <li key={title} style={{ '--i': i }}><span className="gw-ob-dot" /><b>{title}</b><small>{date}</small></li>)}</ul>
  </div>;
}

// Artistas · ideas: la idea entra a tu bandeja; también una foto o una nota de voz.
export function IdeasScene({ active, idea, seed }) {
  const [items, setItems] = useState(() => [{ id: 'seed', kind: 'text', title: seed }]);
  const [draft, setDraft] = useState('');
  const [touched, setTouched] = useState(false);
  const [demoDone, setDemoDone] = useState(false);
  const add = (kind, title) => setItems(list => [{ id: uid(), kind, title, fresh: true }, ...list].slice(0, 3));
  const typed = useTyping(idea, active && !touched && !demoDone, { onDone: () => { add('text', idea); setDemoDone(true); } });
  const value = touched ? draft : demoDone ? '' : typed;
  const submit = event => { event.preventDefault(); if (!draft.trim()) return; add('text', draft.trim()); setDraft(''); };
  const tab = active ? 0 : -1;
  return <div className="gw-ob-scene gw-ob-ideas" data-scene="artist-ideas">
    <form className="gw-ob-line" onSubmit={submit}>
      <Sparkles size={16} aria-hidden="true" />
      <input aria-label={tr("Escribe una idea")} value={value} placeholder={tr("Ahora escribe tú…")} tabIndex={tab}
        onFocus={() => { if (!touched) { setTouched(true); setDraft(''); } }} onChange={event => { setTouched(true); setDraft(event.target.value); }} />
      {!touched && !demoDone && active && <span className="gw-ob-caret" aria-hidden="true" />}
      <button type="submit" tabIndex={tab} aria-label={tr("Guardar idea")}><CornerDownLeft size={15} aria-hidden="true" /></button>
    </form>
    <div className="gw-ob-kinds">
      <button type="button" tabIndex={tab} onClick={() => add('photo', tr("Foto de referencia"))}><ImageIcon size={15} aria-hidden="true" />{tr("Foto")}</button>
      <button type="button" tabIndex={tab} onClick={() => add('voice', 'Nota de voz · 0:12')}><Mic size={15} aria-hidden="true" />{tr("Voz")}</button>
      <button type="button" tabIndex={tab} onClick={() => add('link', tr("Enlace guardado"))}><Link2 size={15} aria-hidden="true" />{tr("Enlace")}</button>
    </div>
    <ul className="gw-ob-idea-stack">
      {items.map((item, i) => <li key={item.id} data-kind={item.kind} data-fresh={item.fresh || undefined} style={{ '--i': i }}>
        {item.kind === 'photo' && <span className="gw-ob-photo" aria-hidden="true"><ImageIcon size={16} /></span>}
        {item.kind === 'voice' && <span className="gw-ob-wave" aria-hidden="true">{Array.from({ length: 12 }, (_, n) => <i key={n} style={{ '--n': n }} />)}</span>}
        {item.kind === 'link' && <Link2 size={15} aria-hidden="true" />}
        <b>{item.title}</b>
      </li>)}
    </ul>
  </div>;
}

// Artistas · obra: la portada toma el color que eliges.
const COVER_COLORS = ['#9b1b34', '#3b4cc0', '#c2861a', '#2f7d6b', '#23232a'];
export function WorkScene({ active, project, next }) {
  const [color, setColor] = useState(COVER_COLORS[0]);
  return <div className="gw-ob-scene gw-ob-work" data-scene="artist-work" style={{ '--cover': color }}>
    <div className="gw-ob-cover" key={color}><span>{project.charAt(0)}</span></div>
    <div className="gw-ob-work-side">
      <small>{tr("Tu obra")}</small>
      <strong>{project}</strong>
      <div className="gw-ob-swatches" role="radiogroup" aria-label={tr("Color de la obra")}>
        {COVER_COLORS.map(value => <button type="button" role="radio" tabIndex={active ? 0 : -1} aria-checked={color === value} aria-label={tr("Usar este color")} key={value} style={{ background: value }} onClick={() => setColor(value)} />)}
      </div>
      <div className="gw-ob-resume"><small>{tr("Dónde te quedaste")}</small><b>{next}</b></div>
    </div>
  </div>;
}

// Artistas · fechas: los pasos se marcan solos hasta llegar al estreno.
export function DatesScene({ active, steps, today = todayDay() }) {
  const [done, setDone] = useState(() => steps.map(() => false));
  useEffect(() => {
    if (!active || reducedMotion()) return undefined;
    setDone(steps.map(() => false));
    const timers = steps.map((_, i) => setTimeout(() => setDone(list => list.map((value, n) => n === i ? true : value)), 700 + i * 650));
    return () => timers.forEach(clearTimeout);
  }, [active, steps]);
  const all = done.every(Boolean);
  return <div className="gw-ob-scene gw-ob-dates" data-scene="artist-dates" data-all={all || undefined}>
    <ol>
      {steps.map((title, i) => <li key={title} data-done={done[i] || undefined}>
        <button type="button" className="gw-ob-tick" tabIndex={active ? 0 : -1} aria-pressed={done[i]} aria-label={done[i] ? tr("Marcar pendiente") : tr("Marcar listo")} onClick={() => setDone(list => list.map((value, n) => n === i ? !value : value))}>{done[i] && <Check size={12} aria-hidden="true" />}</button>
        <b>{title}</b><small>{dayLabel(today + 3 + i * 4, today)}</small>
      </li>)}
      <li className="gw-ob-launch"><span className="gw-ob-star"><Award size={15} aria-hidden="true" /></span><b>{tr("Lanzamiento")}</b><small>{dayLabel(today + 21, today)}</small></li>
    </ol>
    {all && <div className="gw-ob-burst" aria-hidden="true">{Array.from({ length: 14 }, (_, n) => <i key={n} style={{ '--n': n }} />)}</div>}
  </div>;
}

// Estudios y empresas: dividir, entregar, revisar y consultar.
export function PlanScene({ active }) {
  const people = ['Ana', 'Leo', 'Mar'];
  const [who, setWho] = useState([0, 1, 2]);
  return <div className="gw-ob-scene gw-ob-plan" data-scene="plan">
    {[['Investigación', 'vie 12'], ['Ilustración', 'lun 15'], ['Redacción', 'mié 17']].map(([title, date], i) => <button type="button" tabIndex={active ? 0 : -1} key={title} className="gw-ob-assign" style={{ '--i': i }} onClick={() => setWho(list => list.map((value, n) => n === i ? (value + 1) % people.length : value))}>
      <span className="gw-ob-avatar" data-tone={who[i]} key={who[i]}>{people[who[i]].charAt(0)}</span><b>{title}</b><span className="gw-ob-chip">{people[who[i]]}</span><small>{date}</small>
    </button>)}
  </div>;
}

export function CreateScene() {
  return <div className="gw-ob-scene gw-ob-create" data-scene="create">
    <div className="gw-ob-page gw-ob-page-small"><small><FileText size={13} aria-hidden="true" />{tr("Entrega")}</small><i /><i /><i className="short" /></div>
    <div className="gw-ob-bubble" style={{ '--i': 1 }}>¿Uso la paleta de otoño?</div>
    <div className="gw-ob-typing" style={{ '--i': 2 }} aria-hidden="true"><i /><i /><i /></div>
    <div className="gw-ob-bubble mine" style={{ '--i': 3 }}>Sí, la que está en la Biblioteca.</div>
  </div>;
}

export function ReviewScene() {
  return <div className="gw-ob-scene gw-ob-review" data-scene="review">
    <div className="gw-ob-versions">{['Versión 1', 'Versión 2', 'Versión 3'].map((v, i) => <span key={v} style={{ '--i': i }} data-current={i === 2 || undefined}>{v}</span>)}</div>
    <div className="gw-ob-comment" style={{ '--i': 3 }}>«Ajusta el título de la portada.»</div>
    <div className="gw-ob-approve"><Check size={14} aria-hidden="true" />Aprobada por el área</div>
  </div>;
}

export function LibraryScene() {
  return <div className="gw-ob-scene gw-ob-library" data-scene="library">
    {[tr("Concepto"), tr("Paleta"), tr("Portada"), tr("Texto final"), tr("Guion"), 'Render'].map((t, i) => <div key={t} className="gw-ob-file" style={{ '--i': i }}><FileText size={16} aria-hidden="true" /><span>{t}</span></div>)}
  </div>;
}

// El saludo: tres momentos que se turnan solos.
export function HelloLoop({ moments }) {
  const [at, setAt] = useState(0);
  useEffect(() => {
    if (reducedMotion()) return undefined;
    const timer = setInterval(() => setAt(value => (value + 1) % moments.length), 2600);
    return () => clearInterval(timer);
  }, [moments.length]);
  return <div className="gw-ob-loop" aria-hidden="true">
    {moments.map((moment, i) => { const Icon = moment.icon; const pos = (i - at + moments.length) % moments.length; return <div key={moment.title} className="gw-ob-moment" data-pos={pos} data-active={pos === 0 || undefined} style={{ '--tone': moment.tone }}>
      <span className="gw-ob-moment-icon"><Icon size={18} /></span><b>{moment.title}</b><small>{moment.text}</small>
    </div>; })}
    <div className="gw-ob-loop-dots">{moments.map((moment, i) => <i key={moment.title} data-active={i === at || undefined} />)}</div>
  </div>;
}

