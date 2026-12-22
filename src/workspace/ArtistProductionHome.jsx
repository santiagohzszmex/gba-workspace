import React, { useState } from 'react';
import { ArrowRight, Bookmark, CalendarDays, Check, FileText, ImagePlus, Lightbulb, Pencil, Plus, Rocket, Star } from 'lucide-react';
import { calendarDay } from './calendarModel.mjs';
import { ACCENTS, PRODUCTION_KINDS, accentColor, cleanPalette, importantTasks, lastStop, projectDecisions, projectIdeas, relativeTime } from './artistModel.mjs';
import { useStoredFileUrl } from './artistMedia';
import { IdeaCard } from './ArtistIdeas';
import { DecisionsCard, WhyForm } from './ArtistDecisions';
import DeskBoard, { useWideDesk } from './DeskBoard.jsx';
import { arrangeDesk, keepHidden } from './deskLayout.mjs';
import { dueDate as deadlineDate, tr } from './i18n.mjs';

export function ProductionCover({ project, size = 132 }) {
  const url = useStoredFileUrl(project.coverId);
  return <div className="ar-cover" style={{ width: size, height: size, background: url ? undefined : accentColor(project.accent) }}>
    {url ? <img src={url} alt={tr('Portada de {title}', { title: project.title })} /> : <span aria-hidden="true">{project.title.trim().slice(0, 1).toLocaleUpperCase('es-MX')}</span>}
  </div>;
}

function IdentityForm({ project, busy, onSave, onCancel }) {
  const [accent, setAccent] = useState(project.accent || 'tinta');
  const [palette, setPalette] = useState((project.palette || []).join(' '));
  const [cover, setCover] = useState(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [error, setError] = useState('');
  const colors = palette.trim() ? cleanPalette(palette) : [];

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const title = fields.get('title').trim();
    if (!title) { setError(tr('Ponle nombre a la obra.')); return; }
    if (!colors) { setError(tr('Escribe los colores de la paleta en formato #A1B2C3, separados por espacios.')); return; }
    if (cover && !cover.type.startsWith('image/')) { setError(tr('La portada tiene que ser una imagen.')); return; }
    const saved = await onSave({ title, format: fields.get('format'), concept: fields.get('concept').trim(), releaseOn: fields.get('releaseOn'), accent, palette: colors,
      ...(removeCover && { coverId: '' }) }, cover);
    if (saved) onCancel();
  }

  return <form className="ar-card ar-identity-form" onSubmit={submit}>
    <h2>{tr('Identidad de la obra')}</h2>
    <p className="ar-muted">{tr('Todo es opcional. Así se verá la obra cada vez que entres.')}</p>
    <div className="ar-form-grid">
      <label>{tr('Nombre')}<input name="title" defaultValue={project.title} maxLength={100} required /></label>
      <label>{tr('Tipo')}<select name="format" defaultValue={project.format || "Otra"}>{PRODUCTION_KINDS.map(kind => <option key={kind} value={kind}>{tr(kind)}</option>)}</select></label>
      <label className="ar-wide">{tr('De qué trata, en dos líneas')}<textarea name="concept" rows={2} maxLength={280} defaultValue={project.concept} placeholder={tr('La ciudad cuando todos duermen…')} /></label>
      <label>{tr('Fecha de lanzamiento')}<input type="date" name="releaseOn" defaultValue={project.releaseOn || ''} /></label>
      <label>{tr('Paleta')}<input value={palette} onChange={event => { setPalette(event.target.value); setError(''); }} placeholder="#4B1528 #BA7517" aria-describedby="ar-palette-preview" />
        <span id="ar-palette-preview" className="ar-palette">{(colors || []).map(color => <i key={color} style={{ background: color }} title={color} />)}</span></label>
    </div>
    <fieldset className="ar-accents"><legend>{tr('Color de la obra')}</legend>
      {Object.entries(ACCENTS).map(([id, item]) => <label key={id} title={tr(item.label)}>
        <input type="radio" name="accent" value={id} checked={accent === id} onChange={() => setAccent(id)} />
        <i style={{ background: item.color }} aria-hidden="true" /><span>{tr(item.label)}</span>
      </label>)}
    </fieldset>
    <div className="ar-cover-field">
      <label className="ar-file"><ImagePlus size={16} aria-hidden="true" /><span>{cover ? cover.name : project.coverId && !removeCover ? tr('Cambiar portada') : tr('Elegir portada')}</span>
        <input type="file" accept="image/*" onChange={event => { setCover(event.target.files[0] || null); setRemoveCover(false); }} /></label>
      {project.coverId && !cover && <label className="ar-check"><input type="checkbox" checked={removeCover} onChange={event => setRemoveCover(event.target.checked)} />{tr('Quitar la portada')}</label>}
    </div>
    {error && <p className="ar-error" role="alert">{error}</p>}
    <div className="ar-actions"><button type="button" className="ar-secondary" onClick={onCancel}>{tr('Cancelar')}</button><button type="submit" className="ar-primary" disabled={busy}>{tr('Guardar')}</button></div>
  </form>;
}

function ResumeCard({ space, project, busy, onOpen, onNote }) {
  const stop = lastStop(space, project.id);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState(project.resumeNote || '');
  async function save(event) {
    event.preventDefault();
    if (await onNote(note.trim())) setEditing(false);
  }
  return <article className="ar-card ar-resume">
    <p className="ar-card-label"><Bookmark size={14} aria-hidden="true" />{tr('Dónde te quedaste')}{stop && <> · {relativeTime(stop.at)}</>}</p>
    {stop ? <><p className="ar-stop-kind">{stop.label}</p><h2>{stop.title}</h2></> : <h2>{tr('Todavía no hay nada en esta obra.')}</h2>}
    {editing ? <form onSubmit={save} className="ar-note-form">
      <label className="gw-sr-only" htmlFor={`resume-${project.id}`}>{tr('Nota para retomar')}</label>
      <textarea id={`resume-${project.id}`} autoFocus rows={2} maxLength={280} value={note} onChange={event => setNote(event.target.value)} placeholder={tr('¿Qué quieres recordar cuando vuelvas?')} />
      <div className="ar-actions"><button type="button" className="ar-secondary" onClick={() => { setNote(project.resumeNote || ''); setEditing(false); }}>{tr('Cancelar')}</button><button className="ar-primary" disabled={busy}>{tr('Guardar nota')}</button></div>
    </form> : project.resumeNote ? <blockquote>{project.resumeNote}</blockquote> : null}
    <div className="ar-card-foot">
      {stop && <button type="button" className="ar-secondary" onClick={() => onOpen(stop)}>{tr('Retomar')}<ArrowRight size={15} aria-hidden="true" /></button>}
      {!editing && <button type="button" className="ar-text-button" onClick={() => setEditing(true)}>{project.resumeNote ? tr('Cambiar nota') : tr('Dejar una nota para retomar')}</button>}
    </div>
  </article>;
}

// Cuánto falta para el lanzamiento y cuánto llevas: lo primero que motiva al volver a una obra.
function Countdown({ project, tasks, onEdit, onSection }) {
  const today = calendarDay(new Date());
  const days = project.releaseOn ? calendarDay(project.releaseOn) - today : null;
  const done = tasks.filter(task => task.done).length;
  const progress = tasks.length ? Math.round(done / tasks.length * 100) : 0;
  return <article className="ar-card ar-countdown">
    <p className="ar-card-label"><Rocket size={14} aria-hidden="true" />{tr('Lanzamiento')}</p>
    {days == null ? <button type="button" className="ar-countdown-empty" onClick={onEdit}><CalendarDays size={18} aria-hidden="true" />{tr('Ponle fecha a tu estreno')}</button>
      : <div className="ar-countdown-number"><strong>{days > 0 ? days : days === 0 ? tr('Hoy') : tr('¡Ya!')}</strong>{days > 0 && <span>{days === 1 ? tr('día') : tr('días')}<small>{deadlineDate(project.releaseOn)}</small></span>}</div>}
    <button type="button" className="ar-progress-button" onClick={() => onSection('work')} aria-label={tr('{done} de {total} pendientes listos. Abrir Mi trabajo', { done, total: tasks.length })}>
      <span className="ar-progress" aria-hidden="true"><i style={{ width: `${progress}%` }} /></span>
      <small>{tasks.length ? tr('{done} de {total} listos', { done, total: tasks.length }) : tr('Sin pendientes todavía')}</small>
    </button>
  </article>;
}

// Widgets del inicio de una obra y su lugar al empezar. El acomodo se guarda en el espacio y vale para todas las obras.
const ARTIST_DESK = {
  resume: { label: 'Dónde te quedaste', w: 15, h: 8, minW: 7, minH: 4 },
  launch: { label: 'Lanzamiento', w: 9, h: 8, minW: 5, minH: 4 },
  important: { label: 'Lo importante', w: 8, h: 11, minW: 5, minH: 4 },
  ideas: { label: 'Ideas de esta obra', w: 8, h: 11, minW: 5, minH: 4 },
  direction: { label: 'Dirección y referencias', w: 8, h: 11, minW: 5, minH: 4 },
  decisions: { label: 'Decisiones', w: 24, h: 7, minW: 7, minH: 4 }
};
const ARTIST_START = Object.keys(ARTIST_DESK).map(id => ({ id }));

export default function ArtistProductionHome({ space, project, busy, onLayout, onIdentity, onNote, onOpenStop, onToggleTask, onSection, onOpenTask, onOpenDocument, onNewDocument, onCapture, onDownload, onOpenIdeas, looseCount, asking, onDecision, onSkipDecision, onEditDecision, onRemoveDecision }) {
  const [editing, setEditing] = useState(false);
  const tasks = space.tasks.filter(task => task.projectId === project.id);
  const important = importantTasks(tasks);
  const ideas = projectIdeas(space, project.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const documents = space.documents.filter(doc => doc.projectId === project.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const references = ideas.filter(idea => ['link', 'photo'].includes(idea.kind)).length;
  const wide = useWideDesk();
  const layout = Array.isArray(space.homeLayout) ? space.homeLayout.filter(item => ARTIST_DESK[item?.id]) : null;
  const available = Object.keys(ARTIST_DESK).filter(id => id !== 'decisions' || projectDecisions(space, project.id).length > 0);
  const widgets = {
    resume: () => <ResumeCard key={project.id} space={space} project={project} busy={busy} onOpen={onOpenStop} onNote={onNote} />,
    launch: () => <Countdown project={project} tasks={tasks} onEdit={() => setEditing(true)} onSection={onSection} />,
    important: () => <article className="ar-card">
      <p className="ar-card-label"><Star size={14} aria-hidden="true" />{tr('Lo importante')}</p>
      {important.length ? <ul className="ar-task-list">{important.map(task => <li key={task.id}>
        <button type="button" className="ar-check-button" aria-label={tr('Marcar como listo: {title}', { title: task.title })} disabled={busy} onClick={() => onToggleTask(task)} />
        <button type="button" className="ar-row-button" onClick={() => onOpenTask(task)}><span>{task.title}</span>{task.due && <small>{deadlineDate(task.due)}</small>}</button>
      </li>)}</ul> : <p className="ar-muted">{tr('Nada pendiente. Cuando haya algo que no puede esperar, aparecerá aquí.')}</p>}
      <div className="ar-card-foot"><button type="button" className="ar-text-button" onClick={() => onSection('work')}>{tasks.filter(task => !task.done).length > important.length ? tr('Ver los {n} pendientes', { n: tasks.filter(task => !task.done).length }) : tr('Mi trabajo')}<ArrowRight size={14} aria-hidden="true" /></button></div>
    </article>,
    ideas: () => <article className="ar-card">
      <p className="ar-card-label"><Lightbulb size={14} aria-hidden="true" />{tr('Ideas de esta obra')}</p>
      {ideas.length ? <div className="ar-home-ideas">{ideas.slice(0, 3).map(idea => <IdeaCard key={idea.id} idea={idea} projects={space.projects} compact onDownload={onDownload} />)}</div>
        : <p className="ar-muted">{tr('Lo que guardes con el botón «Idea» mientras estás en esta obra aparece aquí.')}</p>}
      <div className="ar-card-foot"><button type="button" className="ar-secondary" onClick={onCapture}><Plus size={15} aria-hidden="true" />{tr('Idea')}</button>
        <button type="button" className="ar-text-button" onClick={() => onOpenIdeas(project.id)}>{ideas.length > 3 ? tr('Ver las {n}', { n: ideas.length }) : tr('Ver en Ideas')}<ArrowRight size={14} aria-hidden="true" /></button></div>
    </article>,
    direction: () => <article className="ar-card">
      <p className="ar-card-label"><FileText size={14} aria-hidden="true" />{tr('Dirección y referencias')}</p>
      {documents.length ? <ul className="ar-doc-list">{documents.slice(0, 4).map(doc => <li key={doc.id}><button type="button" className="ar-row-button" onClick={() => onOpenDocument(doc)}><FileText size={15} aria-hidden="true" /><span>{doc.title || tr('Documento sin título')}</span><small>{relativeTime(doc.updatedAt)}</small></button></li>)}</ul>
        : <p className="ar-muted">{tr('Escribe el concepto, la dirección de la portada o lo que guíe la obra.')}</p>}
      <div className="ar-card-foot"><button type="button" className="ar-secondary" onClick={onNewDocument}><Plus size={15} aria-hidden="true" />{tr('Documento')}</button>
        {references > 0 && <button type="button" className="ar-text-button" onClick={() => onSection('library')}>{tr(references === 1 ? '1 referencia en Biblioteca' : '{n} referencias en Biblioteca', { n: references })}</button>}</div>
    </article>,
    decisions: () => <DecisionsCard key={`decisions-${project.id}`} space={space} project={project} busy={busy} onEdit={onEditDecision} onRemove={onRemoveDecision} onOpenVersion={() => onSection('library')} />
  };
  return <div className="ar-home">
    <header className="ar-identity" style={{ '--palette': project.palette?.length ? `linear-gradient(90deg, ${project.palette.join(', ')})` : undefined }}>
      <ProductionCover project={project} />
      <div className="ar-identity-text">
        <p className="ar-kind">{[project.format !== 'Otra' && tr(project.format), project.releaseOn && `${tr('Lanzamiento')} · ${deadlineDate(project.releaseOn)}`].filter(Boolean).join(' · ') || tr('Obra')}</p>
        <h1>{project.title}</h1>
        {project.concept ? <p className="ar-concept">{project.concept}</p>
          : <button type="button" className="ar-concept-empty" onClick={() => setEditing(true)}>{tr('Escribe en dos líneas de qué trata esta obra')}</button>}
        {project.palette?.length > 0 && <span className="ar-palette" aria-label={tr('Paleta: {colors}', { colors: project.palette.join(', ') })}>{project.palette.map(color => <i key={color} style={{ background: color }} title={color} />)}</span>}
      </div>
      {!editing && <button type="button" className="ar-text-button ar-identity-edit" onClick={() => setEditing(true)}><Pencil size={14} aria-hidden="true" />{tr('Editar identidad')}</button>}
    </header>
    {editing && <IdentityForm project={project} busy={busy} onSave={onIdentity} onCancel={() => setEditing(false)} />}
    {asking && !editing && <div className="ar-card ar-why-card"><WhyForm label={tr('¿Por qué cambiaste el concepto?')} busy={busy} onSave={onDecision} onSkip={onSkipDecision} /></div>}
    {wide ? <DeskBoard layout={arrangeDesk(layout, ARTIST_DESK, available, ARTIST_START)} rules={ARTIST_DESK} available={available} render={widgets}
      onChange={next => onLayout(keepHidden(next, layout, available, ARTIST_START))} onReset={() => onLayout(null)} />
      : layout ? <div className="ar-home-stack">{layout.filter(item => available.includes(item.id)).map(item => <React.Fragment key={item.id}>{widgets[item.id]()}</React.Fragment>)}</div>
        : <>
          <div className="ar-home-top">{widgets.resume()}{widgets.launch()}</div>
          <div className="ar-home-grid">{widgets.important()}{widgets.ideas()}{widgets.direction()}</div>
          {widgets.decisions()}
        </>}
    {tasks.length > 0 && tasks.every(task => task.done) && <p className="ar-muted ar-all-done"><Check size={14} aria-hidden="true" />{tr('Terminaste todos los pendientes de esta obra.')}</p>}
  </div>;
}
