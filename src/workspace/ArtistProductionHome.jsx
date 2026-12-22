import React, { useMemo, useRef, useState } from 'react';
import { Check, ImagePlus, Lightbulb, Pause, Pencil, Play, Plus } from 'lucide-react';
import { calendarDay } from './calendarModel.mjs';
import { ACCENTS, IDEA_KINDS, PRODUCTION_KINDS, accentColor, addComment, cleanPalette, ideaTitle, projectDecisions, relativeTime } from './artistModel.mjs';
import { contrast, currentVersion, homeIdeas, momentAt, nextTasks, releaseRoad, songParts, talkOf, versionTitle, waitingReply, workOpening, workTheme } from './artistDay.mjs';
import { useItemAudioUrl, useStoredFileUrl } from './artistMedia';
import { isIndependentAudio } from './IndependentAudioPlayer';
import { clock, useVoicePlayer } from './ArtistIdeas';
import { DecisionsCard, WhyForm } from './ArtistDecisions';
import HomeDesk, { HomeOpen } from './HomeKit.jsx';
import { arrangeDesk, keepHidden } from './deskLayout.mjs';
import { dayMonth, longDay, monthName, nearDay } from './homeDates.mjs';
import { locale, tr } from './i18n.mjs';
import './artistDay.css';

// Inicio de una obra: la paleta tiñe la pantalla, una frase dice qué falta y las tarjetas enseñan el camino al estreno,
// cómo suena hoy, las ideas y lo que sigue. Editar la identidad, la nota para retomar y las decisiones siguen aquí.

const quoted = text => `«${text}»`;

function Cover({ project }) {
  const url = useStoredFileUrl(project.coverId), colors = (project.palette || []).length ? project.palette : [accentColor(project.accent)];
  return <div className="ga-cover" style={url ? undefined : { background: colors.length > 1 ? `linear-gradient(${colors[0]} 0 62%, ${colors[1]} 62% 100%)` : colors[0] }}>
    {url ? <img src={url} alt={tr('Portada de {title}', { title: project.title })} /> : <span style={{ color: contrast(colors[1] || colors[0], '#ffffff') >= 3 ? '#fff' : '#1d1a19' }}>{project.title}</span>}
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

// Arriba: qué falta para que salga (o qué le falta a la obra) y con qué seguir.
function WorkOpen({ space, project, today, busy, onNote, onOpenTask, onEdit, onCapture, onSection }) {
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState('');
  const { kind, days, next, day, when, missing, done } = workOpening({ space, project, today });
  const name = project.title, list = new Intl.ListFormat(locale(), { type: 'conjunction' }).format(missing.map(item => ({ concept: tr('concepto'), date: tr('fecha'), people: tr('gente') })[item]));
  const title = kind === 'countdown' ? tr('Faltan {n} días para que salga {name}.', { n: days, name }) : kind === 'tomorrow' ? tr('Mañana sale {name}.', { name }) : kind === 'today' ? tr('Hoy sale {name}.', { name })
    : kind === 'out' ? tr('{name} salió el {day}.', { name, day: dayMonth(calendarDay(project.releaseOn)) }) : `${kind === 'shaping' ? tr('{name} ya tiene concepto.', { name }) : tr('{name} apenas empieza.', { name })} ${tr('Le falta {list}.', { list })}`;
  const step = !next ? done ? tr('Terminaste todos los pendientes de esta obra.') : '' : when === 'today' ? tr('Hoy toca {what}.', { what: quoted(next.title) }) : when === 'late' ? tr('Se te quedó pendiente {what}.', { what: quoted(next.title) })
    : when === 'someday' ? tr('Lo que sigue: {what}.', { what: quoted(next.title) }) : tr('Lo que sigue: {what}, {when}.', { what: quoted(next.title), when: nearDay(day, today) });
  const lead = days == null ? project.concept?.trim() || step : step;
  const idea = <button key="idea" type="button" className="gh-btn" data-alt onClick={onCapture}><Lightbulb size={18} aria-hidden="true" />{tr('Anotar una idea')}</button>;
  const resume = next && <button key="resume" type="button" className="gh-btn" onClick={() => onOpenTask(next)}>{tr('Retomar')}</button>;
  async function save(event) { event.preventDefault(); if (await onNote(note.trim())) setNoting(false); }
  return <HomeOpen when={longDay(today)} title={title} sub={<>{lead}{project.resumeNote && !noting && <span className="ga-note">{tr('Tu nota: {text}', { text: project.resumeNote })}</span>}</>}
    aside={<div className="ga-aside"><Cover project={project} /><button type="button" className="gh-link" onClick={onEdit}><Pencil size={14} aria-hidden="true" />{tr('Editar identidad')}</button></div>}>
    {noting && <form className="ga-note-form" onSubmit={save}><label className="gw-sr-only" htmlFor={`resume-${project.id}`}>{tr('Nota para retomar')}</label>
      <textarea id={`resume-${project.id}`} autoFocus rows={2} maxLength={280} value={note} onChange={event => setNote(event.target.value)} placeholder={tr('¿Qué quieres recordar cuando vuelvas?')} />
      <div className="gh-acts"><button className="gh-btn" disabled={busy}>{tr('Guardar nota')}</button><button type="button" className="gh-btn" data-alt onClick={() => setNoting(false)}>{tr('Cancelar')}</button></div></form>}
    {!noting && <div className="gh-acts">{days == null
      ? [<button key="date" type="button" className="gh-btn" onClick={onEdit}>{missing.includes('concept') ? tr('Darle forma') : tr('Ponerle fecha')}</button>, missing.includes('people') ? <button key="people" type="button" className="gh-btn" data-alt onClick={() => onSection('people')}>{tr('Invitar a alguien')}</button> : idea]
      : [resume, idea]}
      <button type="button" className="gh-link ga-note-link" onClick={() => { setNote(project.resumeNote || ''); setNoting(true); }}>{project.resumeNote ? tr('Cambiar nota') : tr('Dejar una nota para retomar')}</button></div>}
  </HomeOpen>;
}

// Camino al estreno: un punto por día; los encendidos ya tienen algo.
function RoadCard({ form, project, road, today, onOpenTask, onSection }) {
  const [picked, setPicked] = useState(null);
  const { days, release, marks, gap, columns, byWeek } = road;
  const heading = days === 1 ? tr('1 día para el estreno') : tr('{n} días para el estreno', { n: days });
  const label = mark => mark.goal ? tr('Sale {name}', { name: project.title }) : mark.title;
  if (form === 's') return <><h2>{tr('Estreno')}</h2><div className="gh-big">{days}</div><p className="gh-say">{tr(days === 1 ? 'día, {date}' : 'días, {date}', { date: nearDay(release, today) })}</p>
    <p className="gh-end"><b>{gap ? tr('{month} está vacío', { month: monthName(gap.month).replace(/^./, c => c.toLocaleUpperCase()) }) : tr('Tienes algo cada semana')}</b></p></>;
  const near = picked == null ? [] : marks.filter(mark => mark.day >= picked && mark.day < picked + (byWeek ? 7 : 1));
  const grid = <div className="ga-lamps" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`, gridTemplateRows: `auto repeat(${Math.max(...columns.map(column => column.cells.length))}, 34px)` }}>
    {columns.map((column, x) => <React.Fragment key={column.day}><span style={{ gridColumn: x + 1, gridRow: 1 }}>{column.label ? monthName(column.day, 'short').toLowerCase() : ''}</span>
      {column.cells.map((cell, y) => cell.marks.length
        ? <button type="button" key={cell.day} style={{ gridColumn: x + 1, gridRow: y + 2 }} data-goal={cell.goal || undefined} aria-pressed={picked === cell.day} aria-label={`${nearDay(cell.marks[0].day, today)}: ${cell.marks.map(label).join(', ')}`} onClick={() => setPicked(picked === cell.day ? null : cell.day)} />
        : <i key={cell.day} style={{ gridColumn: x + 1, gridRow: y + 2 }} data-gone={cell.gone || undefined} />)}</React.Fragment>)}</div>;
  const row = mark => <li key={mark.id} data-sel={near.includes(mark) || undefined}><time>{nearDay(mark.day, today)}</time><span>{mark.task ? <button type="button" className="gh-plain" onClick={() => onOpenTask(mark.task)}><b>{mark.title}</b></button> : <b>{label(mark)}</b>}{mark.note && <small>{mark.note}</small>}</span></li>;
  const shown = marks.length > 6 ? [...marks.slice(0, 5), marks.at(-1)] : marks;
  return <><h2>{heading}</h2><p className="gh-say">{byWeek ? tr('Cada punto es una semana. Los encendidos ya tienen algo.') : tr('Cada punto es un día. Los encendidos ya tienen algo.')}</p>
    {form === 'l' ? <div className="ga-road">{grid}<div><ul className="ga-marks">{shown.map(row)}</ul>
      {marks.length > shown.length && <button type="button" className="gh-link" onClick={() => onSection('calendar')}>{tr('Ver todo en el calendario')}</button>}
      {gap && <p className="ga-gap">{tr('Del {from} al {to} no hay nada planeado.', { from: dayMonth(gap.from), to: dayMonth(gap.to) })} {gap.last && ['Sencillo', 'EP', 'Álbum'].includes(project.format) && tr('Es cuando se anuncia un disco.')} <button type="button" className="gh-link" onClick={() => onSection('work')}>{tr('Planear {month}', { month: monthName(gap.month) })}</button></p>}</div></div>
      : <>{grid}{near.length > 0 && <ul className="ga-marks">{near.map(row)}</ul>}</>}</>;
}

const BARS = 82;
// Cómo suena hoy: la versión que elegiste, con los comentarios clavados en su momento y quién espera respuesta.
function ListenCard({ form, space, version, chosen, onComments, onSection }) {
  const url = useItemAudioUrl(version), title = versionTitle(version) || tr('Tu canción');
  const player = useVoicePlayer(url, version.id, { bars: BARS });
  const [reply, setReply] = useState(null);
  const comments = version.comments || [], waiting = waitingReply(comments), talk = talkOf(comments), moments = version.moments || [];
  const person = id => space.collaborators.find(item => item.id === id)?.name || tr('Alguien del equipo'), first = id => person(id).split(' ')[0];
  const play = <button type="button" className="ga-play" disabled={!url} aria-label={player.playing ? tr('Pausar {label}', { label: title }) : tr('Escuchar {label}', { label: title })} onClick={player.toggle}>{player.playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}</button>;
  const sound = url && <audio {...player.audio} />;
  const who = version.by ? tr('La subió {name} {when}.', { name: first(version.by), when: relativeTime(version.createdAt) }) : tr('La subiste {when}.', { when: relativeTime(version.createdAt) });
  if (form === 's') return <><h2>{tr('Cómo suena hoy')}</h2>{play}{sound}<p className="gh-end"><b>{title}</b>{waiting && <><br /><span className="gh-say">{tr('{name} espera respuesta', { name: first(waiting.by) })}</span></>}</p></>;
  const wave = <div className="ga-wave" {...player.slider} aria-label={tr('Posición en {label}', { label: title })} data-pins={form === 'l' && comments.some(item => item.at != null) || undefined}>
    {form === 'l' && player.duration > 0 && comments.filter(item => item.at != null && item.by).slice(-4).map(item => <span key={item.id} className="ga-pin" data-late={item.at / player.duration > 0.8 || undefined} style={{ '--a': `${Math.min(100, item.at / player.duration * 100)}%` }}><button type="button" aria-label={tr('Escuchar desde {time}', { time: clock(item.at) })} onClick={event => { event.stopPropagation(); player.play(item.at); }}>{first(item.by)}</button></span>)}
    {player.peaks.map((peak, index) => <i key={index} style={{ height: `${Math.round(peak * 100)}%` }} data-on={(index + 0.5) / BARS <= player.progress || undefined} />)}</div>;
  const parts = songParts(moments, player.duration);
  async function send(event) { event.preventDefault(); if (!reply?.trim()) return; await onComments(version, addComment(comments, { text: reply, at: waiting?.at ?? null, now: new Date().toISOString() })); setReply(null); }
  const said = (item) => { const moment = momentAt(moments, item.at); return item === waiting ? tr('{name} espera tu respuesta', { name: first(item.by) }) : moment ? tr('{name}, en «{moment}»', { name: first(item.by), moment: moment.label }) : first(item.by); };
  return <><div className="ga-track">{play}{sound}<div><h2>{title}</h2><span className="gh-say">{who} {form === 'l' && chosen && tr('Es la que elegiste.')}</span></div><time>{clock(player.playing || player.time ? player.time : player.duration)}</time></div>
    <div>{wave}{form === 'l' && parts.length > 0 && <div className="ga-parts" aria-hidden="true">{parts.map(part => <span key={part.id} style={{ width: `${part.part * 100}%` }}>{part.label}</span>)}</div>}</div>
    {form === 'm' ? waiting && <p>{tr('{name} pregunta:', { name: first(waiting.by) })} <b>{waiting.text}</b></p>
      : talk.length ? <div className="ga-talk">{talk.map(item => <div key={item.id}><small>{said(item)}</small><p>{item.text}</p>{item === waiting && (reply == null ? <button type="button" className="gh-link" onClick={() => setReply('')}>{tr('Responderle')}</button>
        : <form className="ga-reply" onSubmit={send}><input autoFocus value={reply} maxLength={500} aria-label={tr('Responder a {name}', { name: first(item.by) })} placeholder={tr('Tu respuesta')} onChange={event => setReply(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') setReply(null); }} /><button className="gh-btn" disabled={!reply.trim()}>{tr('Enviar')}</button></form>)}</div>)}</div>
        : <button type="button" className="gh-link gh-end" onClick={() => onSection('library')}>{tr('Ver versiones y comentarios')}</button>}</>;
}

function IdeasCard({ form, space, project, busy, onOpenIdeas, onAssign, onCapture }) {
  const { count, quote, rest, loose } = homeIdeas(space, project.id);
  if (!count && loose) return form === 's' ? <><h2>{tr('Idea suelta')}</h2><p>{ideaTitle(loose)}</p></>
    : <><h2>{tr('Una idea suelta que podría ir aquí')}</h2><p className="ga-quote">{ideaTitle(loose)}</p><button type="button" className="gh-link gh-end" disabled={busy} onClick={() => onAssign(loose, project.id)}>{tr('Traerla a {name}', { name: project.title })}</button></>;
  if (!count) return <><h2>{tr('Ideas de esta obra')}</h2><p className="gh-say">{tr('Lo que guardes con el botón «Idea» mientras estás en esta obra aparece aquí.')}</p><button type="button" className="gh-link gh-end" onClick={onCapture}><Plus size={15} aria-hidden="true" />{tr('Idea')}</button></>;
  const first = quote || rest[0];
  if (form === 's') return <><h2>{tr('Una idea tuya')}</h2><button type="button" className="gh-plain" onClick={() => onOpenIdeas(project.id)}>{ideaTitle(first)}</button><p className="gh-say gh-end">{count === 1 ? tr('Tienes 1') : tr('Tienes {n}', { n: count })}</p></>;
  const others = quote ? rest : rest.slice(1);
  return <><h2>{tr('Ideas que dejaste aquí')}</h2><ul className="ga-ideas"><li><button type="button" className="gh-plain ga-quote" onClick={() => onOpenIdeas(project.id)}>{ideaTitle(first)}</button></li>
    {others.slice(0, 2).map(idea => <li key={idea.id}><button type="button" className="gh-plain" onClick={() => onOpenIdeas(project.id)}><b>{ideaTitle(idea)}</b><small>{tr(IDEA_KINDS[idea.kind] || 'Idea')}, {relativeTime(idea.createdAt)}</small></button></li>)}</ul>
    {others.length > 2 && <button type="button" className="gh-link gh-end" onClick={() => onOpenIdeas(project.id)}>{tr('Ver las {n}', { n: count })}</button>}</>;
}

function NextCard({ form, tasks, today, busy, onToggle, onOpenTask, onSection }) {
  // Lo que marcas se queda tachado mientras sigues aquí, por si te equivocaste.
  const [ticked, setTicked] = useState([]);
  const pending = nextTasks(tasks), rows = nextTasks(tasks.map(task => ticked.includes(task.id) ? { ...task, done: false, ticked: task.done } : task));
  const day = task => task.due ? calendarDay(task.due) : null, when = task => day(task) == null ? tr('sin fecha') : nearDay(day(task), today);
  const link = <button type="button" className="gh-link gh-end" onClick={() => onSection('work')}>{pending.length > 6 ? tr('Ver los {n} pendientes', { n: pending.length }) : tr('Mi trabajo')}</button>;
  if (!rows.length) return <><h2>{tr('Lo que sigue')}</h2><p className="gh-say">{tasks.length ? tr('Terminaste todos los pendientes de esta obra.') : tr('Anota lo que falta para terminar esta obra.')}</p>{link}</>;
  if (form === 's') return <><h2>{tr('Lo que sigue')}</h2><div className="gh-big">{pending.length}</div><p className="gh-say">{pending.length === 1 ? tr('pendiente') : tr('pendientes')}</p>{pending[0] && <p className="gh-end"><b>{pending[0].title}</b><br /><span className="gh-say">{when(pending[0])}</span></p>}</>;
  return <><h2>{tr('Lo que sigue')}</h2><ul className="ga-check">{rows.slice(0, 6).map(task => { const done = Boolean(task.ticked), real = tasks.find(item => item.id === task.id); return <li key={task.id}>
    <button type="button" className="ga-tick" aria-pressed={done} disabled={busy} aria-label={tr(done ? 'Volver a pendiente: {title}' : 'Marcar como listo: {title}', { title: task.title })} onClick={() => { setTicked(list => [...new Set([...list, task.id])]); onToggle(real); }}>{done && <Check size={15} aria-hidden="true" />}</button>
    <button type="button" className="gh-plain" data-done={done || undefined} onClick={() => onOpenTask(real)}>{task.title}</button><time data-late={!done && day(task) != null && day(task) < today || undefined}>{when(task)}</time></li>; })}</ul>{pending.length > 6 && link}</>;
}

function DirectionCard({ form, project, documents, references, onEdit, onOpenDocument, onNewDocument, onSection }) {
  if (form === 's') return <><h2>{tr('Dirección')}</h2><div className="gh-big">{documents.length}</div><p className="gh-say">{documents.length === 1 ? tr('documento') : tr('documentos')}</p></>;
  return <><h2>{tr('Dirección y referencias')}</h2>{project.concept ? <p>{project.concept}</p> : <button type="button" className="gh-link" onClick={onEdit}>{tr('Escribe en dos líneas de qué trata esta obra')}</button>}
    <ul className="ga-ideas">{documents.slice(0, 4).map(doc => <li key={doc.id}><button type="button" className="gh-plain" onClick={() => onOpenDocument(doc)}><b>{doc.title || tr('Documento sin título')}</b><small>{relativeTime(doc.updatedAt)}</small></button></li>)}</ul>
    <div className="gh-end ga-links"><button type="button" className="gh-link" onClick={onNewDocument}><Plus size={15} aria-hidden="true" />{tr('Documento')}</button>
      {references > 0 && <button type="button" className="gh-link" onClick={() => onSection('library')}>{tr(references === 1 ? '1 referencia en Biblioteca' : '{n} referencias en Biblioteca', { n: references })}</button>}</div></>;
}

// Widgets del inicio de una obra y su lugar al empezar. El acomodo se guarda en el espacio y vale para todas las obras.
export const ARTIST_DESK = {
  road: { label: 'Camino al estreno', w: 24, h: 12, minW: 5, minH: 5 },
  listen: { label: 'Cómo suena hoy', w: 24, h: 10, minW: 5, minH: 5 },
  ideas: { label: 'Ideas de esta obra', w: 12, h: 8, minW: 5, minH: 5 },
  next: { label: 'Lo que sigue', w: 12, h: 8, minW: 5, minH: 5 },
  decisions: { label: 'Decisiones', w: 24, h: 7, minW: 7, minH: 4 },
  direction: { label: 'Dirección y referencias', w: 12, h: 8, minW: 5, minH: 5 }
};
const ARTIST_START = ['road', 'listen', 'ideas', 'next', 'decisions'].map(id => ({ id }));

export default function ArtistProductionHome({ space, project, busy, onLayout, onIdentity, onNote, onToggleTask, onSection, onOpenTask, onOpenDocument, onNewDocument, onCapture, onOpenIdeas, onAssign, onComments, asking, onDecision, onSkipDecision, onEditDecision, onRemoveDecision }) {
  const [editing, setEditing] = useState(false);
  const top = useRef(null);
  const today = calendarDay(new Date());
  const theme = useMemo(() => workTheme(project), [project.palette?.join(), project.accent]);
  const tasks = space.tasks.filter(task => task.projectId === project.id);
  const documents = space.documents.filter(doc => doc.projectId === project.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const references = space.ideas.filter(idea => idea.projectIds?.includes(project.id) && ['link', 'photo'].includes(idea.kind)).length;
  const road = releaseRoad({ project, tasks, today }), sound = currentVersion(space, project, isIndependentAudio);
  const edit = () => { setEditing(true); requestAnimationFrame(() => top.current?.scrollIntoView({ block: 'nearest' })); };
  const available = Object.keys(ARTIST_DESK).filter(id => id === 'road' ? road : id === 'listen' ? sound : id === 'decisions' ? projectDecisions(space, project.id).length : true);
  const layout = Array.isArray(space.homeLayout) && space.homeLayout.every(item => ARTIST_DESK[item?.id]) ? space.homeLayout : null;
  const widgets = {
    road: { forms: ['s', 'm', 'l'], narrow: 'l', render: form => <RoadCard key={project.id} form={form} project={project} road={road} today={today} onOpenTask={onOpenTask} onSection={onSection} /> },
    listen: { forms: ['s', 'm', 'l'], narrow: 'l', render: form => <ListenCard key={sound.version.id} form={form} space={space} version={sound.version} chosen={sound.chosen} onComments={onComments} onSection={onSection} /> },
    ideas: { render: form => <IdeasCard form={form} space={space} project={project} busy={busy} onOpenIdeas={onOpenIdeas} onAssign={onAssign} onCapture={onCapture} /> },
    next: { render: form => <NextCard key={project.id} form={form} tasks={tasks} today={today} busy={busy} onToggle={onToggleTask} onOpenTask={onOpenTask} onSection={onSection} /> },
    decisions: { forms: ['m'], render: () => <DecisionsCard key={project.id} space={space} project={project} busy={busy} onEdit={onEditDecision} onRemove={onRemoveDecision} onOpenVersion={() => onSection('library')} /> },
    direction: { optional: true, render: form => <DirectionCard form={form} project={project} documents={documents} references={references} onEdit={edit} onOpenDocument={onOpenDocument} onNewDocument={onNewDocument} onSection={onSection} /> }
  };
  const { dark, ...colors } = theme;
  return <div className="gh ga" data-dark={dark || undefined} style={Object.fromEntries(Object.entries(colors).map(([key, value]) => [`--${key}`, value]))} ref={top}>
    {editing && <IdentityForm project={project} busy={busy} onSave={onIdentity} onCancel={() => setEditing(false)} />}
    {!editing && <WorkOpen key={`open-${project.id}`} space={space} project={project} today={today} busy={busy} onNote={onNote} onOpenTask={onOpenTask} onEdit={edit} onCapture={onCapture} onSection={onSection} />}
    {asking && !editing && <div className="ar-card ar-why-card"><WhyForm label={tr('¿Por qué cambiaste el concepto?')} busy={busy} onSave={onDecision} onSkip={onSkipDecision} /></div>}
    <HomeDesk key={`desk-${project.id}`} widgets={widgets} rules={ARTIST_DESK} available={available} natural={!layout} layout={arrangeDesk(layout, ARTIST_DESK, available, ARTIST_START)}
      onChange={next => onLayout(keepHidden(next, layout, available, ARTIST_START))} onReset={() => onLayout(null)} />
  </div>;
}
