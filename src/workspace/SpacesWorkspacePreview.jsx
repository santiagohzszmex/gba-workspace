import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Briefcase, CalendarDays, Check, ChevronDown, ChevronRight, ClipboardList, FileText, Flag, Layers3, Plus, UserRound, X } from 'lucide-react';
import Workspace from '../views/Workspace';
import { WorkspaceBrand } from './WorkspaceNavigation';
import EditionCalendar from './EditionCalendar.jsx';
import { calendarDate, calendarDay } from './calendarModel.mjs';
import { mexicoInstant } from './deadlines.mjs';
import { EMPTY_DOCUMENT } from './documentModel';
import { PRIORITIES } from './gimgModel';
import PersonalDocument from './PersonalDocument';
import PersonalUltramarDesign, { EssayDesignThumbnail } from './PersonalUltramarDesign';
import './spacesWorkspacePreview.css';

const SPACES = [
  { id: 'personal', title: 'Personal', label: 'Espacio de trabajo individual', icon: UserRound },
  { id: 'studio', title: 'GIMG', label: 'Estudio creativo', icon: Layers3 },
  { id: 'company', title: 'Estación Norte', label: 'Empresa de ejemplo', icon: Briefcase },
];
const SECTIONS = {
  personal: { home: 'Inicio', tasks: 'Tareas', documents: 'Documentos', calendar: 'Calendario' },
  company: { home: 'Inicio', projects: 'Proyectos', approvals: 'Aprobaciones', calendar: 'Calendario' },
};
const dateFormat = new Intl.DateTimeFormat('es-MX', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const todayFormat = new Intl.DateTimeFormat('es-MX', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const monthFormat = new Intl.DateTimeFormat('es-MX', { month: 'short', timeZone: 'UTC' });
const isoDay = day => calendarDate(day).toISOString().slice(0, 10);
const dateLabel = day => dateFormat.format(calendarDate(day));
const textDocument = text => ({ type: 'doc', content: [{ type: 'paragraph', content: [{ type: 'text', text }] }] });
const priorityRank = { low: 0, normal: 1, high: 2, urgent: 3 };
const taskPriority = task => task.priority || 'normal';
const compareTasks = (a, b) => a.day - b.day || priorityRank[taskPriority(b)] - priorityRank[taskPriority(a)];
const ultramarId = task => `ultramar-${task.id}`;
const ultramarTitle = task => task.ultramar.template === 'essay' ? 'Esquema del ensayo' : task.title;
const ultramarButton = task => task.ultramar.template === 'essay' ? 'Esquema en Ultramar' : 'Diseño en Ultramar';

function examples(today) {
  return {
    tasks: [
      { id: 'essay', title: 'Hacer el esquema del ensayo', subtitle: 'Literatura', day: today, text: 'Ordena las ideas principales y elige dos pasajes para comentar.', documentId: 'essay-draft', priority: 'high', ultramar: { template: 'essay', attachment: null } },
      { id: 'sources', title: 'Terminar las notas de lectura', subtitle: 'Historia del diseño', day: today + 2, text: 'Anota de dónde viene cada referencia que quieras usar.' },
      { id: 'portfolio', title: 'Ordenar el portafolio del semestre', subtitle: 'Proyecto personal', day: today + 4, text: 'Elige cinco piezas y escribe una ficha breve para cada una.' },
      { id: 'reading', title: 'Leer el primer capítulo', subtitle: 'Literatura', day: today - 1, text: 'Marca dos ideas para comentar en clase.', done: true },
    ],
    documents: [
      { id: 'references', title: 'Bitácora de referencias', subtitle: 'Apuntes', content: textDocument('Anota el título, el autor y una idea que quieras llevar a tu proyecto.') },
      { id: 'essay-draft', title: 'Ensayo · primer borrador', subtitle: 'Literatura', content: textDocument('Quiero empezar con una escena breve y después explicar qué cambia cuando la vemos desde otro punto de vista.') },
    ],
    projects: [
      { id: 'launch', title: 'Campaña de fin de temporada', subtitle: 'Marketing', day: today + 5, text: 'Coordinar las piezas de la campaña y las fechas de publicación.' },
      { id: 'guide', title: 'Guía para nuevos clientes', subtitle: 'Comunicación', day: today + 8, text: 'Reunir los materiales que recibe una persona al contratar el servicio.' },
    ],
    approvals: [
      { id: 'newsletter', title: 'Texto del boletín', subtitle: 'Campaña de fin de temporada', day: today + 2, text: 'Revisión de la versión final antes de programar el envío.' },
    ],
  };
}

function SpacePicker({ current, onChange }) {
  const picker = useRef(null), trigger = useRef(null);
  useEffect(() => {
    const outside = event => {
      if (picker.current?.open && !picker.current.contains(event.target)) picker.current.open = false;
    };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);

  function close() {
    picker.current.open = false;
    trigger.current.focus();
  }

  return <details className="gw-spaces-picker" ref={picker} onKeyDown={event => {
    if (event.key === 'Escape' && picker.current.open) { event.preventDefault(); close(); }
  }}>
    <summary ref={trigger}><span>Espacios</span><strong>{current.title}</strong><ChevronDown size={15} aria-hidden="true" /></summary>
    <div className="gw-spaces-options" role="navigation" aria-label="Cambiar espacio">
      {SPACES.map(({ id, title, label, icon: Icon }) => <button type="button" key={id} aria-current={id === current.id ? 'page' : undefined} onClick={() => { onChange(id); close(); }}>
        <span className="gw-edu-item-icon" data-space={id}><Icon size={18} aria-hidden="true" /></span><span className="gw-edu-item-copy"><strong>{title}</strong><small>{label}</small></span>
        {id === current.id && <Check size={17} aria-hidden="true" />}
      </button>)}
    </div>
  </details>;
}

function ItemList({ items, onOpen, icon: Icon = FileText }) {
  if (!items.length) return <p className="gw-edu-empty">Por ahora no hay elementos aquí.</p>;
  return <ul className="gw-edu-items">{items.map(item => <li key={item.id}><button type="button" onClick={() => onOpen(item)}>
    <span className="gw-edu-item-icon"><Icon size={17} aria-hidden="true" /></span><span className="gw-edu-item-copy"><strong>{item.title}</strong><small>{item.subtitle}</small></span>
    {Number.isInteger(item.day) && <time dateTime={isoDay(item.day)}>{dateLabel(item.day)}</time>}
    <ChevronRight size={17} aria-hidden="true" />
  </button></li>)}</ul>;
}

function Card({ title, icon: Icon, action, onAction, children }) {
  return <section className="gw-edu-card"><div className="gw-edu-card-heading"><h2><Icon size={18} aria-hidden="true" />{title}</h2>
    <button type="button" className="gw-edu-text-button" onClick={onAction}>{action}<ArrowRight size={15} aria-hidden="true" /></button></div>{children}
  </section>;
}

function DateTile({ day }) {
  return <time className="gw-spaces-date" dateTime={isoDay(day)} aria-label={dateLabel(day)}><strong>{calendarDate(day).getUTCDate()}</strong><span>{monthFormat.format(calendarDate(day))}</span></time>;
}

function Agenda({ items, onOpen, onCalendar }) {
  return <Card title="Próximas fechas" icon={CalendarDays} action="Ver calendario" onAction={onCalendar}>
    {items.length ? <ul className="gw-edu-agenda">{items.map(item => <li key={item.id}><button type="button" onClick={() => onOpen(item)}>
      <DateTile day={item.day} /><span className="gw-edu-item-copy"><strong>{item.title}</strong><small>{item.subtitle}</small></span>
    </button></li>)}</ul> : <p className="gw-edu-empty">Aquí aparecerán tus próximas fechas.</p>}
  </Card>;
}

function PriorityBadge({ task }) {
  const priority = taskPriority(task);
  return <span className="gw-task-priority" data-priority={priority}><Flag size={13} aria-hidden="true" /><span className="gw-sr-only">Prioridad </span>{PRIORITIES[priority]}</span>;
}

function PersonalHome({ today, tasks, documents, onTask, onDocument, onDesign, onEssay, go }) {
  const due = tasks.filter(task => task.day <= today);
  const focus = due[0];
  const later = tasks.filter(task => task.day > today);

  return <div className="gw-personal-home">
    <div className="gw-personal-home-top">
      <section className="gw-personal-focus" aria-labelledby="gw-personal-focus-title">
        <div className="gw-personal-focus-date"><CalendarDays size={17} aria-hidden="true" /><time dateTime={isoDay(today)}>{todayFormat.format(calendarDate(today))}</time></div>
        <h2 id="gw-personal-focus-title">{focus ? focus.title : 'Estás al día'}</h2>
        {focus ? <>
          <p>{focus.subtitle} · {focus.day < today ? 'Vencida' : 'Vence hoy'} <PriorityBadge task={focus} /></p>
          <div className="gw-personal-focus-actions"><button type="button" onClick={() => onTask(focus)}>Abrir tarea<ArrowRight size={16} aria-hidden="true" /></button>
            {focus.ultramar && <button type="button" className="gw-personal-focus-secondary" onClick={() => onDesign(focus)}><Layers3 size={16} aria-hidden="true" />{ultramarButton(focus)}</button>}
          </div>
          {due.length > 1 && <button type="button" className="gw-personal-focus-more" onClick={() => go('tasks')}>{due.length === 2 ? 'Ver otra tarea pendiente' : `Ver otras ${due.length - 1} tareas pendientes`}</button>}
        </> : <p>No tienes tareas para hoy.</p>}
      </section>
      <Agenda items={later.slice(0, 4)} onOpen={onTask} onCalendar={() => go('calendar')} />
    </div>
    <div className="gw-personal-home-bottom">
      <Card title="Retoma un documento" icon={FileText} action="Ver documentos" onAction={() => go('documents')}>
        <ItemList items={documents.slice(0, 2)} onOpen={onDocument} />
      </Card>
      <section className="gw-personal-home-design">
        <EssayDesignThumbnail compact />
        <div><h2>De la idea al esquema</h2><p>Ordena la tesis, los argumentos y el cierre en Ultramar.</p>
          <button type="button" className="gw-edu-text-button" onClick={onEssay}>Ver el esquema<ArrowRight size={15} aria-hidden="true" /></button></div>
      </section>
    </div>
  </div>;
}

function TaskCards({ tasks, today, onOpen, onToggle }) {
  const [filter, setFilter] = useState('open');
  const open = tasks.filter(task => !task.done).sort(compareTasks);
  const lists = {
    open: { label: 'Por hacer', tasks: open },
    today: { label: 'Vencidas o para hoy', tasks: open.filter(task => task.day <= today) },
    done: { label: 'Listas', tasks: tasks.filter(task => task.done) },
  };
  return <section className="gw-task-board" aria-label="Estado de tus tareas">
    <div className="gw-task-filters" role="group" aria-label="Filtrar tareas">{Object.entries(lists).map(([id, item]) => <button type="button" key={id} aria-pressed={filter === id} onClick={() => setFilter(id)}>
      <strong>{item.tasks.length}</strong><span>{item.label}</span>
    </button>)}</div>
    <ul className="gw-task-cards">{lists[filter].tasks.map(task => {
      const status = task.done ? 'Lista' : task.day < today ? 'Vencida' : task.day === today ? 'Hoy' : 'Próxima';
      return <li key={task.id} data-status={status}>
        <div className="gw-task-card-head"><DateTile day={task.day} /><span>{status}</span></div>
        <button type="button" className="gw-task-card-title" onClick={() => onOpen(task)}>{task.title}<ChevronRight size={16} aria-hidden="true" /></button>
        <p>{task.subtitle}</p>
        <div className="gw-task-tags"><PriorityBadge task={task} />{task.ultramar && <span className="gw-task-ultramar"><Layers3 size={13} aria-hidden="true" />Ultramar</span>}</div>
        <button type="button" className="gw-edu-text-button" onClick={() => onToggle(task.id)}><Check size={16} aria-hidden="true" />{task.done ? 'Volver a pendientes' : 'Marcar como lista'}</button>
      </li>;
    })}</ul>
    {!lists[filter].tasks.length && <p className="gw-edu-empty">No hay tareas en esta vista.</p>}
  </section>;
}

function TaskForm({ today, onSave, onCancel }) {
  return <form className="gw-task-form" aria-label="Nueva tarea" onSubmit={event => {
    event.preventDefault();
    const input = new FormData(event.currentTarget);
    const title = input.get('title').trim();
    if (!title) return;
    onSave({
      id: crypto.randomUUID(), title, text: input.get('text').trim(), subtitle: 'Personal', day: calendarDay(input.get('day')),
      priority: input.get('priority'),
      ultramar: input.has('ultramar') ? { template: 'blank', attachment: null } : null,
    });
  }}>
    <div className="gw-task-form-heading"><span><ClipboardList size={21} aria-hidden="true" /></span><h1>Nueva tarea</h1></div>
    <div className="gw-task-form-fields">
      <label>Título<input name="title" required maxLength={120} placeholder="¿Qué tienes que hacer?" autoFocus /></label>
      <label>Fecha límite<input type="date" name="day" required defaultValue={isoDay(today)} /></label>
    </div>
    <fieldset className="gw-task-priority-field"><legend>Prioridad</legend><div className="gw-task-priority-options">
      {Object.entries(PRIORITIES).map(([priority, label]) => <label key={priority} data-priority={priority}>
        <input type="radio" name="priority" value={priority} defaultChecked={priority === 'normal'} className="gw-sr-only" required />
        <span><Flag size={15} aria-hidden="true" />{label}</span>
      </label>)}
    </div></fieldset>
    <label className="gw-task-form-ultramar">
      <span className="gw-task-form-icon"><Layers3 size={21} aria-hidden="true" /></span>
      <span><strong>Necesita Ultramar</strong><small>Vincula un diseño a esta tarea y adjunta tu archivo cuando esté listo.</small></span>
      <input type="checkbox" name="ultramar" aria-label="Necesita Ultramar" />
    </label>
    <label>Notas <span className="gw-task-optional">(opcional)</span><textarea name="text" rows={3} placeholder="Indicaciones, ideas o cosas por revisar" /></label>
    <div className="gw-task-form-actions"><button type="button" className="gw-edu-text-button" onClick={onCancel}>Cancelar</button>
      <button type="submit" className="gw-edu-primary">Guardar tarea</button></div>
  </form>;
}

function PreviewCalendar({ items, title, personal, onOpen }) {
  const tasks = items.map(item => ({ ...item, project_id: 'spaces-preview', responsible_id: 'spaces-preview', state: 'assigned', current_version: 0, due_at: isoDay(item.day), due_has_time: false }));
  const data = { tasks, areas: [], members: [], events: items.map(item => ({ id: item.id, title: item.title, project_id: 'spaces-preview', deliverable_id: item.id, starts_at: mexicoInstant(isoDay(item.day)), kind: personal ? 'deadline' : 'milestone' })) };
  return <EditionCalendar actorId="spaces-preview" project={{ id: 'spaces-preview', title }} data={data} permissions={{}} onPick={onOpen} />;
}

export default function SpacesWorkspacePreview() {
  const [today] = useState(() => calendarDay(new Date()));
  const [items, setItems] = useState(() => examples(today));
  const [space, setSpace] = useState('personal');
  const [section, setSection] = useState('home');
  const [openId, setOpenId] = useState(null);
  const [compose, setCompose] = useState(false);
  const activeSpace = SPACES.find(item => item.id === space);
  const personal = space === 'personal';
  const navigation = SECTIONS[space];
  const upcoming = (personal ? items.tasks.filter(item => !item.done) : [...items.projects, ...items.approvals]).sort(compareTasks);
  const activeTask = items.tasks.find(task => task.id === openId);
  const activeDocument = items.documents.find(document => document.id === openId);
  const activeDesign = section === 'documents' && items.tasks.find(task => task.ultramar && ultramarId(task) === openId);
  const essay = items.tasks.find(task => task.id === 'essay');
  const selected = (personal ? items.tasks : [...items.projects, ...items.approvals]).find(item => item.id === openId);

  function go(next) { setSection(next); setOpenId(null); setCompose(false); }
  function chooseSpace(next) { if (next !== space) { setSpace(next); go('home'); } }
  function open(item) { setCompose(false); setOpenId(item.id); }
  function openDocument(id) { go('documents'); setOpenId(id); }
  function openDesign(task) { openDocument(ultramarId(task)); }
  function attachDesign(taskId, attachment) {
    setItems(current => ({ ...current, tasks: current.tasks.map(task => task.id === taskId ? { ...task, ultramar: { ...task.ultramar, attachment } } : task) }));
  }
  function createDocument(task) {
    const document = { id: crypto.randomUUID(), title: task?.title || 'Sin título', subtitle: task?.subtitle || 'Personal', content: EMPTY_DOCUMENT };
    setItems(current => ({ ...current, documents: [document, ...current.documents], tasks: current.tasks.map(item => item.id === task?.id ? { ...item, documentId: document.id } : item) }));
    openDocument(document.id);
  }
  function updateDocument(id, changes) {
    setItems(current => ({ ...current, documents: current.documents.map(document => document.id === id ? { ...document, ...changes } : document) }));
  }
  function toggleTask(id) {
    setItems(current => ({ ...current, tasks: current.tasks.map(task => task.id === id ? { ...task, done: !task.done } : task) }));
  }

  return <div className="gw gw-editions gw-edu">
    <header className="gw-topbar"><WorkspaceBrand /><SpacePicker current={activeSpace} onChange={chooseSpace} /><span className="gw-edu-preview">Vista previa · Datos de ejemplo</span></header>
    {space === 'studio' ? <div className="gw-edu-studio"><Workspace previewMode embeddedPreview /></div> : <main className="gw-edu-content">
      <div className="gw-edu-toolbar"><nav aria-label={`Secciones de ${activeSpace.title}`}>{Object.entries(navigation).map(([id, label]) => <button type="button" key={id} aria-current={section === id ? 'page' : undefined} onClick={() => go(id)}>{label}</button>)}</nav></div>
      {activeDesign ? <PersonalUltramarDesign key={activeDesign.id} task={activeDesign} onAttach={attachment => attachDesign(activeDesign.id, attachment)} onBack={() => go('documents')} />
        : section === 'documents' && activeDocument ? <PersonalDocument key={activeDocument.id} document={activeDocument} onBack={() => go('documents')} onChange={changes => updateDocument(activeDocument.id, changes)} /> : <>
        {section !== 'calendar' && !compose && <div className="gw-edu-heading"><div><h1>{section === 'home' ? personal ? 'Mi espacio personal' : activeSpace.title : navigation[section]}</h1>
          {section === 'home' && <p>{personal ? 'Tus tareas, apuntes y fechas en un espacio privado.' : 'Proyectos, responsables y aprobaciones de tu equipo.'}</p>}</div>
          {personal && ['home', 'tasks', 'documents'].includes(section) && <button type="button" className="gw-edu-primary" onClick={() => { if (section === 'documents') createDocument(); else { go('tasks'); setCompose(true); } }}><Plus size={17} aria-hidden="true" />{section === 'documents' ? 'Nuevo documento' : 'Nueva tarea'}</button>}
        </div>}
        {compose && <TaskForm today={today} onSave={task => { setItems(current => ({ ...current, tasks: [task, ...current.tasks] })); open(task); }} onCancel={() => setCompose(false)} />}
        {selected && <section className="gw-edu-detail" aria-label={selected.title}>
          <div className="gw-edu-detail-heading"><h2>{selected.title}</h2><button type="button" aria-label="Cerrar detalle" onClick={() => setOpenId(null)}><X size={18} aria-hidden="true" /></button></div>
          <p>{selected.subtitle} · {dateLabel(selected.day)} {activeTask && <PriorityBadge task={activeTask} />}</p><p className="gw-edu-detail-text">{selected.text}</p>
          {personal && activeTask && <div className="gw-spaces-task-actions"><button type="button" className="gw-edu-text-button" onClick={() => toggleTask(activeTask.id)}>{activeTask.done ? 'Volver a pendientes' : 'Marcar como lista'}</button>
            <button type="button" className="gw-edu-primary" onClick={() => activeTask.documentId ? openDocument(activeTask.documentId) : createDocument(activeTask)}><FileText size={16} aria-hidden="true" />{activeTask.documentId ? 'Abrir documento' : 'Escribir documento'}</button>
            {activeTask.ultramar && <button type="button" className="gw-edu-text-button" onClick={() => openDesign(activeTask)}><Layers3 size={16} aria-hidden="true" />{ultramarButton(activeTask)}</button>}</div>}
        </section>}
        {section === 'home' && (personal ? <PersonalHome today={today} tasks={upcoming} documents={items.documents} onTask={item => { go('tasks'); open(item); }} onDocument={item => openDocument(item.id)} onDesign={openDesign} onEssay={() => openDesign(essay)} go={go} />
          : <div className="gw-edu-grid"><div className="gw-edu-main-cards">
            <Card title="Proyectos activos" icon={ClipboardList} action="Proyectos" onAction={() => go('projects')}><ItemList items={items.projects} onOpen={open} icon={ClipboardList} /></Card>
            <Card title="Esperan aprobación" icon={FileText} action="Aprobaciones" onAction={() => go('approvals')}><ItemList items={items.approvals} onOpen={open} /></Card>
          </div><Agenda items={upcoming} onOpen={open} onCalendar={() => go('calendar')} /></div>)}
        {section === 'tasks' && !compose && <TaskCards tasks={items.tasks} today={today} onOpen={open} onToggle={toggleTask} />}
        {section === 'calendar' && <PreviewCalendar items={upcoming} title={activeSpace.title} personal={personal} onOpen={open} />}
        {['documents', 'projects', 'approvals'].includes(section) && <div className="gw-edu-card"><ItemList items={items[section]} onOpen={section === 'documents' ? item => openDocument(item.id) : open} /></div>}
        {section === 'documents' && <section className="gw-edu-card gw-personal-design-list"><div className="gw-edu-card-heading"><h2><Layers3 size={18} aria-hidden="true" />Diseños de Ultramar</h2></div>
          <ItemList items={items.tasks.filter(task => task.ultramar).map(task => ({ id: ultramarId(task), title: ultramarTitle(task), subtitle: task.ultramar.attachment ? 'Versión adjunta' : 'Diseño vinculado' }))} icon={Layers3} onOpen={item => openDocument(item.id)} />
        </section>}
      </>}
    </main>}
  </div>;
}
