import React, { useEffect, useRef, useState } from 'react';
import { AlertTriangle, CalendarDays, Clock3, Flag, MoreHorizontal, Search, X } from 'lucide-react';
import { CommandForm, choices } from './ui';
import { TaskDates } from './DeadlineViews';
import { deadlineStatus } from './deadlines.mjs';
import { Avatar, STUDIO_PRIORITIES, Status, dateShort, dueNote } from './workView';
import { CHAT_SHOW } from './WorkConversation';
import StructuredDocument from './StructuredDocument';
import TaskMaterials from './TaskMaterials';
import { productionNoun } from './productionKinds.mjs';
import './taskPanel.css';

/* Una asignación, igual para quien la da y para quien la hace: arriba qué es, quién, para cuándo y cómo va;
   en medio el trabajo; al lado la conversación. Lo que casi no se usa va en los tres puntos.
   Los permisos y los comandos son los de siempre: aquí sólo cambia la presentación. */

const DONE = ['published', 'archived'];
export const waitsFor = (task, data) => (data.dependencies || []).filter(row => row.deliverable_id === task.id)
  .map(row => data.tasks.find(item => item.id === row.depends_on_id) || { id: row.depends_on_id, title: 'Trabajo relacionado' });

// Ventanita que cuelga de su botón: se cierra tocando fuera, con Esc o al terminar.
function Pop({ className = '', label, summary, children }) {
  const box = useRef(null), trigger = useRef(null);
  useEffect(() => {
    const outside = event => { if (box.current?.open && !box.current.contains(event.target)) box.current.open = false; };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  const close = (focus = true) => { if (box.current) box.current.open = false; if (focus) trigger.current?.focus(); };
  return <details className={`gw-tp-pop ${className}`} ref={box} onKeyDown={event => { if (event.key === 'Escape' && box.current.open) { event.preventDefault(); event.stopPropagation(); close(); } }}>
    <summary ref={trigger} aria-label={label}>{summary}</summary>
    <div className="gw-tp-pop-panel">{children(close)}</div>
  </details>;
}

function PersonFact({ task, data, command, busy, editable }) {
  const [query, setQuery] = useState('');
  const name = data.members.find(member => member.user_id === task.responsible_id)?.display_name || '';
  const face = <><Avatar name={name} />{name || 'Elegir persona'}</>;
  if (!editable) return <span className="gw-tp-fact"><Avatar name={name} />{name || 'Sin persona'}</span>;
  const people = data.members.filter(member => (member.display_name || '').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
  async function choose(id, close) {
    close();
    if (id === (task.responsible_id || null)) return;
    await command('task.save', { title: task.title, description: task.description || '', ...(task.description_document ? { description_document: task.description_document } : {}), editor_version: 2,
      responsible_id: id, collaborator_ids: task.collaborator_ids || [], deliverable_id: task.id }, task.revision);
  }
  return <Pop label={name ? `Lo hace ${name}. Cambiar persona` : 'Elegir quién lo hace'} summary={<span className="gw-tp-fact" data-empty={!name || undefined}>{face}</span>}>{close => <>
    <p className="gw-tp-pop-title">Quién lo hace</p>
    {data.members.length > 7 && <label className="gw-tp-find"><Search size={14} aria-hidden="true" /><input type="search" value={query} placeholder="Buscar" aria-label="Buscar persona" onChange={event => setQuery(event.target.value)} /></label>}
    <ul className="gw-tp-people">{people.map(member => <li key={member.user_id}><button type="button" disabled={busy} aria-current={member.user_id === task.responsible_id || undefined} onClick={() => void choose(member.user_id, close)}><Avatar name={member.display_name} />{member.display_name}</button></li>)}</ul>
    {!people.length && <p className="gw-tp-quiet">Nadie con ese nombre.</p>}
    {name && <button type="button" className="gw-tp-link" disabled={busy} onClick={() => void choose(null, close)}>Dejar sin persona</button>}
  </>}</Pop>;
}

function DateFact({ task, command, busy, editable }) {
  const due = deadlineStatus(task);
  return <Pop label={task.due_at ? `Para el ${dateShort(task.due_at)}. Ver o cambiar la fecha` : 'Sin fecha. Ver o cambiar la fecha'} summary={<span className="gw-tp-fact" data-tone={due.tone || undefined}><CalendarDays size={15} aria-hidden="true" />{task.due_at ? <>{dateShort(task.due_at)}{dueNote(due) && <small>{dueNote(due)}</small>}</> : editable ? 'Poner fecha' : 'Sin fecha'}</span>}>{close => <>
    {editable && <><p className="gw-tp-pop-title">Para cuándo</p>
      <CommandForm key={`schedule-${task.id}-${task.revision}`} initial={task} busy={busy} button="Guardar" fields={{ due_at: { label: 'Fecha de entrega', type: 'deadline', optional: true }, priority: { label: 'Prioridad', options: STUDIO_PRIORITIES } }}
        onSave={async values => { const saved = await command('task.schedule', { ...values, deliverable_id: task.id }, task.revision); if (saved) close(false); return saved; }} /></>}
    <TaskDates task={task} />
  </>}</Pop>;
}

export function TaskFacts({ task, data, command, busy, canAssign = false, canSchedule = false, personal = false }) {
  const waiting = waitsFor(task, data).filter(item => !DONE.includes(item.state));
  return <div className="gw-tp-facts">
    {!personal && <PersonFact task={task} data={data} command={command} busy={busy} editable={canAssign} />}
    <DateFact task={task} command={command} busy={busy} editable={canSchedule} />
    <span className="gw-tp-fact" data-plain><Status state={task.state} kind={task.kind} /></span>
    {['high', 'urgent'].includes(task.priority) && <span className="gw-tp-fact" data-tone={task.priority}><Flag size={14} aria-hidden="true" />{STUDIO_PRIORITIES[task.priority]}</span>}
    {waiting.length > 0 && <span className="gw-tp-fact" data-tone="soon" title={waiting.map(item => item.title).join(', ')}><Clock3 size={14} aria-hidden="true" />Espera a: {waiting[0].title}{waiting.length > 1 && ` y ${waiting.length - 1} más`}</span>}
  </div>;
}

export function TaskMenu({ items }) {
  const entries = items.filter(Boolean);
  if (!entries.length) return null;
  return <Pop className="gw-tp-menu" label="Más opciones" summary={<MoreHorizontal size={18} aria-hidden="true" />}>{close => <ul>{entries.map(({ id, label, icon: Icon, run, disabled }) => <li key={id}>
    <button type="button" disabled={disabled} onClick={() => { close(false); run(); }}>{Icon && <Icon size={16} aria-hidden="true" />}{label}</button></li>)}</ul>}</Pop>;
}

// Algo que detiene el trabajo se dice arriba, con la forma de retomarlo.
export function StoppedNotice({ task, permissions, command, busy }) {
  if (task.state !== 'blocked' && !task.block_reason) return null;
  return <div className="gw-tp-stopped" role="status"><AlertTriangle size={17} aria-hidden="true" /><p><strong>{task.qa_blocked ? 'Calidad detuvo este trabajo' : 'Este trabajo está detenido'}</strong>{task.block_reason && <span>{task.block_reason}</span>}</p>
    {task.state === 'blocked' && !task.qa_blocked && permissions['task.block'] && <button type="button" className="gw-wk-btn" disabled={busy} onClick={() => void command('task.transition', { state: task.blocked_from, deliverable_id: task.id }, task.revision)}>Retomar trabajo</button>}
  </div>;
}

// Lo que se elige en los tres puntos se abre aquí, bajo el encabezado, y se cierra al guardar.
export function TaskAside({ title, onClose, children }) {
  const box = useRef(null);
  useEffect(() => {
    box.current?.scrollIntoView?.({ block: 'nearest' });
    const timer = setTimeout(() => { if (!box.current?.contains(document.activeElement)) (box.current?.querySelector('form input:not([type=hidden]), form textarea, form select') || box.current)?.focus({ preventScroll: true }); }, 30);
    return () => clearTimeout(timer);
  }, []);
  return <section className="gw-tp-aside" ref={box} tabIndex={-1} aria-label={title} onKeyDown={event => { if (event.key === 'Escape' && !event.defaultPrevented) onClose(); }}>
    <div className="gw-tp-aside-head"><h3>{title}</h3><button type="button" className="gw-wk-icon-btn" aria-label="Cerrar" onClick={onClose}><X size={17} aria-hidden="true" /></button></div>
    {children}
  </section>;
}

export function WaitsForm({ task, data, options, command, busy, onDone }) {
  const current = waitsFor(task, data), free = options.filter(item => item.id !== task.id && !current.some(row => row.id === item.id));
  return <>
    <p>No podrá empezar ni publicarse hasta que el otro trabajo esté publicado o archivado.</p>
    {current.length > 0 && <ul className="gw-tp-waits">{current.map(item => <li key={item.id}>{item.title}{item.state && <Status state={item.state} kind={item.kind} />}</li>)}</ul>}
    {free.length ? <CommandForm key={`waits-${task.id}-${task.revision}`} busy={busy} button="Guardar" fields={{ depends_on_id: { label: 'Espera a', options: choices(free) } }} onSave={async values => { const saved = await command('dependency.add', { ...values, deliverable_id: task.id }, task.revision); if (saved) onDone(); return saved; }} /> : <p className="gw-tp-quiet">No hay otros trabajos para elegir.</p>}
  </>;
}

export function StopForm({ task, command, busy, onDone }) {
  return <CommandForm busy={busy} button="Avisar" fields={{ reason: { label: '¿Qué lo detiene?', type: 'textarea', minLength: 5 } }}
    onSave={async values => { const saved = await command('task.transition', { ...values, state: 'blocked', deliverable_id: task.id }, task.revision); if (saved) onDone(); return saved; }} />;
}
export const canStop = (task, permissions) => Boolean(permissions['task.block']) && !['blocked', 'area_approved', 'in_qa', 'qa_approved', 'published', 'archived'].includes(task.state);

// Lo que le pidieron a la persona. Si es largo, se ve el principio y se abre completo.
export function TaskBrief({ task, data, onOpen, mine = false }) {
  const text = useRef(null), [open, setOpen] = useState(false), [long, setLong] = useState(false);
  useEffect(() => { const element = text.current; if (element && !open) setLong(element.scrollHeight > element.clientHeight + 4); }, [task.id, task.revision, open]);
  const noun = productionNoun(data.projects?.find(item => item.id === task.project_id));
  return <section className="gw-tp-block gw-tp-brief"><h3>Qué hay que hacer</h3>
    <div ref={text} className="gw-tp-brief-text" data-open={open || undefined} data-long={long || undefined}>{task.description_document ? <StructuredDocument document={task.description_document} /> : <p className="gw-wk-prose">{task.description || (mine ? `Un documento tuyo para esta ${noun}.` : 'Todavía no hay indicaciones. Puedes preguntar en la conversación.')}</p>}</div>
    {(long || open) && <button type="button" className="gw-tp-link" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? 'Ver menos' : 'Ver todo'}</button>}
    <TaskMaterials task={task} data={data} onOpen={onOpen} />
  </section>;
}

// En el celular la lista va arriba: al elegir una asignación, la pantalla baja hasta ella.
export function jumpToTask() {
  setTimeout(() => {
    const panel = document.querySelector('.gw-tp'), list = document.querySelector('.gw-wk-list, .gw-wk-rail');
    if (!panel || !list || panel.getBoundingClientRect().top < list.getBoundingClientRect().bottom - 4) return;
    panel.scrollIntoView({ block: 'start', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  }, 80);
}

const WIDE = 760, SIDE_MIN = 380;
// Trabajo y conversación lado a lado; si no caben, dos pestañas. Los dos siguen abiertos: nada escrito se pierde al cambiar.
export function TaskLayout({ brief, chat, count = 0, focus = false, onLeaveFocus, label = 'Trabajo', children }) {
  const box = useRef(null), side = useRef(null), leave = useRef(onLeaveFocus);
  leave.current = onLeaveFocus;
  const [wide, setWide] = useState(true), [tab, setTab] = useState('work');
  useEffect(() => {
    const element = box.current;
    const measure = () => { if (element.clientWidth) setWide(element.clientWidth >= WIDE); };
    measure();
    const observer = globalThis.ResizeObserver && new ResizeObserver(measure);
    observer?.observe(element);
    const show = () => { leave.current?.(); setTab('chat'); };
    element.addEventListener(CHAT_SHOW, show);
    return () => { observer?.disconnect(); element.removeEventListener(CHAT_SHOW, show); };
  }, []);
  // La columna llega justo hasta el borde de la ventana: la caja para escribir siempre queda a la vista.
  useEffect(() => {
    const column = side.current;
    if (!wide || !column) { if (column) column.style.height = ''; return undefined; }
    let frame = 0;
    const fit = () => {
      frame = 0;
      const body = box.current, last = body.querySelector('.gw-tp-main')?.lastElementChild;
      const start = body.getBoundingClientRect().top, edge = window.innerHeight - 12;
      const content = last ? last.getBoundingClientRect().bottom - start : 0;
      // La columna no hace más larga la página ni se mete bajo el encabezado al llegar al final.
      const end = start + Math.max(content, edge - start - window.scrollY, SIDE_MIN);
      const top = Math.max(parseFloat(getComputedStyle(column).top) || 0, start);
      column.style.height = `${Math.max(SIDE_MIN, Math.round(Math.min(edge, end) - top))}px`;
    };
    const later = () => { frame ||= requestAnimationFrame(fit); };
    fit();
    const observer = globalThis.ResizeObserver && new ResizeObserver(later);
    observer?.observe(box.current.querySelector('.gw-tp-main'));
    window.addEventListener('scroll', later, { passive: true, capture: true }); window.addEventListener('resize', later);
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); window.removeEventListener('scroll', later, { capture: true }); window.removeEventListener('resize', later); };
  }, [wide, focus]);
  const tabs = !wide && !focus && Boolean(chat);
  return <div className="gw-tp-body" ref={box} data-wide={wide || undefined} data-tab={tabs ? tab : undefined} data-focus={focus || undefined}>
    {tabs && <div className="gw-tp-tabs" role="group" aria-label="Qué ver de esta asignación">
      <button type="button" aria-pressed={tab === 'work'} onClick={() => setTab('work')}>{label}</button>
      <button type="button" aria-pressed={tab === 'chat'} onClick={() => setTab('chat')}>Conversación{count > 0 && <span>{count}</span>}</button>
    </div>}
    <div className="gw-tp-main">{!wide && !focus && brief}{children}</div>
    <aside className="gw-tp-side" ref={side} aria-label="Indicaciones y conversación">{wide && brief}{chat}</aside>
  </div>;
}
