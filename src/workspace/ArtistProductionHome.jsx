import React, { useMemo, useRef, useState } from 'react';
import { Check, Lightbulb, Pause, Pencil, Play, Plus } from 'lucide-react';
import { calendarDay } from './calendarModel.mjs';
import { IDEA_KINDS, accentColor, addComment, ideaTitle, projectDecisions, relativeTime } from './artistModel.mjs';
import { coverColors, currentVersion, homeIdeas, momentAt, nextTasks, releaseRoad, songParts, talkOf, tileTones, versionTitle, waitingReply, workOpening, workTheme } from './artistDay.mjs';
import { useItemAudioUrl, useStoredFileUrl } from './artistMedia';
import { isIndependentAudio } from './IndependentAudioPlayer';
import { clock, useVoicePlayer } from './ArtistIdeas';
import { DecisionTile, DecisionsCard, WhyForm } from './ArtistDecisions';
import { firstName, taskPerson, waitsForReply } from './artistTeam.mjs';
import { TeamAvatar } from './ArtistTasks';
import HomeDesk, { HomeOpen, Tile, Tint } from './HomeKit.jsx';
import { useMentis } from './mentisContext.mjs';
import { brief } from './personalDay.mjs';
import { normalizePhone } from './phoneHome.mjs';
import { arrangeDesk, isNewcomer, keepHidden } from './deskLayout.mjs';
import { dayMonth, longDay, monthName, nearDay } from './homeDates.mjs';
import { locale, tr } from './i18n.mjs';
import './artistDay.css';

// Inicio de una obra: la paleta tiñe la pantalla, una frase dice qué falta y las tarjetas enseñan el camino al estreno,
// cómo suena hoy, las ideas y lo que sigue. La nota para retomar y las decisiones siguen aquí; la identidad se cambia en Configuración.

const quoted = text => `«${brief(text, 48)}»`;

// La portada es el atajo a la identidad de la obra, que vive en Configuración.
function Cover({ project, onEdit }) {
  const url = useStoredFileUrl(project.coverId), { top, bottom, on } = coverColors(project);
  return <button type="button" className="ga-cover" aria-label={tr('Editar identidad')} title={tr('Editar identidad')} onClick={onEdit} style={url ? undefined : { background: `linear-gradient(${top} 0 62%, ${bottom} 62% 100%)` }}>
    {url ? <img src={url} alt={tr('Portada de {title}', { title: project.title })} /> : <span style={{ color: on }}>{project.title}</span>}
    <i aria-hidden="true"><Pencil size={16} /></i>
  </button>;
}

// Arriba: qué falta para que salga (o qué le falta a la obra) y con qué seguir.
function WorkOpen({ space, project, today, busy, onNote, onOpenTask, onEdit, onCapture, onSection }) {
  const [noting, setNoting] = useState(false);
  const [note, setNote] = useState('');
  const { kind, days, next, theirs, day, when, missing, done } = workOpening({ space, project, today });
  const name = project.title, list = new Intl.ListFormat(locale(), { type: 'conjunction' }).format(missing.map(item => ({ concept: tr('concepto'), date: tr('fecha'), people: tr('gente') })[item]));
  const title = kind === 'countdown' ? tr('Faltan {n} días para que salga {name}.', { n: days, name }) : kind === 'tomorrow' ? tr('Mañana sale {name}.', { name }) : kind === 'today' ? tr('Hoy sale {name}.', { name })
    : kind === 'out' ? tr('{name} salió el {day}.', { name, day: dayMonth(calendarDay(project.releaseOn)) }) : `${kind === 'shaping' ? tr('{name} ya tiene concepto.', { name }) : tr('{name} apenas empieza.', { name })} ${tr('Le falta {list}.', { list })}`;
  const step = !next && theirs?.person ? tr('Lo próximo le toca a {name}: {what}.', { name: firstName(theirs.person.name), what: quoted(theirs.task.title) }) : !next ? done ? tr('Terminaste todos los pendientes de esta obra.') : '' : when === 'today' ? tr('Hoy toca {what}.', { what: quoted(next.title) }) : when === 'late' ? tr('Se te quedó pendiente {what}.', { what: quoted(next.title) })
    : when === 'someday' ? tr('Lo que sigue: {what}.', { what: quoted(next.title) }) : tr('Lo que sigue: {what}, {when}.', { what: quoted(next.title), when: nearDay(day, today) });
  const lead = days == null ? project.concept?.trim() || step : step;
  const idea = <button key="idea" type="button" className="gh-btn" data-alt onClick={onCapture}><Lightbulb size={18} aria-hidden="true" />{tr('Anotar una idea')}</button>;
  const resume = next && <button key="resume" type="button" className="gh-btn" onClick={() => onOpenTask(next)}>{tr('Retomar')}</button>;
  async function save(event) { event.preventDefault(); if (await onNote(note.trim())) setNoting(false); }
  return <HomeOpen when={longDay(today)} title={title} sub={<>{lead}{project.resumeNote && !noting && <span className="ga-note">{tr('Tu nota: {text}', { text: project.resumeNote })}</span>}</>}
    aside={<Cover project={project} onEdit={() => onEdit()} />}>
    {noting && <form className="ga-note-form" onSubmit={save}><label className="gw-sr-only" htmlFor={`resume-${project.id}`}>{tr('Nota para retomar')}</label>
      <textarea id={`resume-${project.id}`} autoFocus rows={2} maxLength={280} value={note} onChange={event => setNote(event.target.value)} placeholder={tr('¿Qué quieres recordar cuando vuelvas?')} />
      <div className="gh-acts"><button className="gh-btn" disabled={busy}>{tr('Guardar nota')}</button><button type="button" className="gh-btn" data-alt onClick={() => setNoting(false)}>{tr('Cancelar')}</button></div></form>}
    {!noting && <div className="gh-acts">{days == null
      ? [<button key="date" type="button" className="gh-btn" onClick={() => onEdit(missing.includes('concept') ? 'concept' : 'releaseOn')}>{missing.includes('concept') ? tr('Darle forma') : tr('Ponerle fecha')}</button>, missing.includes('people') ? <button key="people" type="button" className="gh-btn" data-alt onClick={() => onSection('people')}>{tr('Invitar a alguien')}</button> : idea]
      : [resume || (theirs?.person && <button key="theirs" type="button" className="gh-btn" onClick={() => onOpenTask(theirs.task)}>{tr('Ver pendiente')}</button>), idea]}
      <button type="button" className="gh-link ga-note-link" onClick={() => { setNote(project.resumeNote || ''); setNoting(true); }}>{project.resumeNote ? tr('Cambiar nota') : tr('Dejar una nota para retomar')}</button></div>}
  </HomeOpen>;
}

// Camino al estreno: un punto por día; los encendidos ya tienen algo.
// `guest`: lo mira quien colabora; no se le pide planear la obra.
export function RoadCard({ form, tint, project, road, today, guest = false, onOpenTask, onSection }) {
  const [picked, setPicked] = useState(null);
  const { days, release, marks, gap, columns, byWeek } = road;
  const heading = days === 1 ? tr('1 día para el estreno') : tr('{n} días para el estreno', { n: days });
  const label = mark => mark.goal ? tr('Sale {name}', { name: project.title }) : mark.title;
  const tile = { ...tint, title: tr('Estreno'), big: days, say: tr(days === 1 ? 'día, {date}' : 'días, {date}', { date: nearDay(release, today) }),
    foot: gap ? tr('{month} está vacío', { month: monthName(gap.month).replace(/^./, c => c.toLocaleUpperCase()) }) : tr('Tienes algo cada semana') };
  if (form === 's') return <Tile {...tile}>
    <div className="ga-mini-road" aria-hidden="true">{columns.map(column => <span key={column.day}>{column.cells.map(cell => <i key={cell.day} data-on={cell.marks.length > 0 || undefined} data-gone={cell.gone || undefined} />)}</span>)}</div></Tile>;
  const near = picked == null ? [] : marks.filter(mark => mark.day >= picked && mark.day < picked + (byWeek ? 7 : 1));
  const grid = <div className="ga-lamps" style={{ gridTemplateColumns: `repeat(${columns.length}, minmax(0, 1fr))`, gridTemplateRows: `auto repeat(${Math.max(...columns.map(column => column.cells.length))}, minmax(34px, 1fr))` }}>
    {columns.map((column, x) => <React.Fragment key={column.day}><span style={{ gridColumn: x + 1, gridRow: 1 }}>{column.label ? monthName(column.day, 'short').toLowerCase() : ''}</span>
      {column.cells.map((cell, y) => cell.marks.length
        ? <button type="button" key={cell.day} style={{ gridColumn: x + 1, gridRow: y + 2 }} data-goal={cell.goal || undefined} aria-pressed={picked === cell.day} aria-label={`${nearDay(cell.marks[0].day, today)}: ${cell.marks.map(label).join(', ')}`} onClick={() => setPicked(picked === cell.day ? null : cell.day)} />
        : <i key={cell.day} style={{ gridColumn: x + 1, gridRow: y + 2 }} data-gone={cell.gone || undefined} />)}</React.Fragment>)}</div>;
  const row = mark => <li key={mark.id} data-sel={near.includes(mark) || undefined}><time>{nearDay(mark.day, today)}</time><span>{mark.task ? <button type="button" className="gh-plain" onClick={() => onOpenTask(mark.task)}><b>{mark.title}</b></button> : <b>{label(mark)}</b>}{mark.note && <small>{mark.note}</small>}</span></li>;
  const shown = marks.length > 6 ? [...marks.slice(0, 5), marks.at(-1)] : marks;
  if (form === 'm') return <Tile {...tile} list={<>{grid}{near.length > 0 && <ul className="ga-marks">{near.map(row)}</ul>}</>} />;
  return <><h2>{heading}</h2><p className="gh-say">{byWeek ? tr('Cada punto es una semana. Los encendidos ya tienen algo.') : tr('Cada punto es un día. Los encendidos ya tienen algo.')}</p>
    <div className="ga-road">{grid}<div><ul className="ga-marks">{shown.map(row)}</ul>
      {marks.length > shown.length && !guest && <button type="button" className="gh-link" onClick={() => onSection('calendar')}>{tr('Ver todo en el calendario')}</button>}
      {gap && !guest && <p className="ga-gap">{tr('Del {from} al {to} no hay nada planeado.', { from: dayMonth(gap.from), to: dayMonth(gap.to) })} {gap.last && ['Sencillo', 'EP', 'Álbum'].includes(project.format) && tr('Es cuando se anuncia un disco.')} <button type="button" className="gh-link" onClick={() => onSection('work')}>{tr('Planear {month}', { month: monthName(gap.month) })}</button></p>}</div></div></>;
}

const BARS = 82;
// Cómo suena hoy: la versión que elegiste, con los comentarios clavados en su momento y quién espera respuesta.
function ListenCard({ form, tint, space, version, chosen, onComments, onSection }) {
  const url = useItemAudioUrl(version), title = versionTitle(version) || tr('Tu canción');
  const player = useVoicePlayer(url, version.id, { bars: BARS });
  const [reply, setReply] = useState(null);
  const comments = version.comments || [], waiting = waitingReply(comments), talk = talkOf(comments), moments = version.moments || [];
  const person = id => space.collaborators.find(item => item.id === id)?.name || tr('Alguien del equipo'), first = id => person(id).split(' ')[0];
  const play = <button type="button" className="ga-play" disabled={!url} aria-label={player.playing ? tr('Pausar {label}', { label: title }) : tr('Escuchar {label}', { label: title })} onClick={player.toggle}>{player.playing ? <Pause size={18} aria-hidden="true" /> : <Play size={18} aria-hidden="true" />}</button>;
  const sound = url && <audio {...player.audio} />;
  const who = version.by ? tr('La subió {name} {when}.', { name: first(version.by), when: relativeTime(version.createdAt) }) : tr('La subiste {when}.', { when: relativeTime(version.createdAt) });
  if (form === 's') return <Tile {...tint} title={tr('Cómo suena hoy')} text={title} foot={waiting && tr('{name} espera respuesta', { name: first(waiting.by) })}>
    <div className="ga-mini-play">{play}{sound}<div className="ga-mini-wave" aria-hidden="true">{player.peaks.filter((_, index) => index % 3 === 1).map((peak, index, all) => <i key={index} style={{ height: `${Math.max(8, Math.round(peak * 100))}%` }} data-on={(index + 0.5) / all.length <= player.progress || undefined} />)}</div></div></Tile>;
  const wave = <div className="ga-wave" {...player.slider} aria-label={tr('Posición en {label}', { label: title })} data-pins={form === 'l' && comments.some(item => item.at != null) || undefined}>
    {form === 'l' && player.duration > 0 && comments.filter(item => item.at != null && item.by).slice(-4).map(item => <span key={item.id} className="ga-pin" data-late={item.at / player.duration > 0.8 || undefined} style={{ '--a': `${Math.min(100, item.at / player.duration * 100)}%` }}><button type="button" aria-label={tr('Escuchar desde {time}', { time: clock(item.at) })} onClick={event => { event.stopPropagation(); player.play(item.at); }}>{first(item.by)}</button></span>)}
    {player.peaks.map((peak, index) => <i key={index} style={{ height: `${Math.round(peak * 100)}%` }} data-on={(index + 0.5) / BARS <= player.progress || undefined} />)}</div>;
  const parts = songParts(moments, player.duration);
  async function send(event) { event.preventDefault(); if (!reply?.trim()) return; await onComments(version, addComment(comments, { text: reply, at: waiting?.at ?? null, now: new Date().toISOString() })); setReply(null); }
  const said = (item) => { const moment = momentAt(moments, item.at); return item === waiting ? tr('{name} espera tu respuesta', { name: first(item.by) }) : moment ? tr('{name}, en «{moment}»', { name: first(item.by), moment: moment.label }) : first(item.by); };
  const Shell = form === 'm' ? Tint : React.Fragment;
  return <Shell {...form === 'm' && tint}><div className="ga-track">{play}{sound}<div><h2>{title}</h2><span className="gh-say">{who} {form === 'l' && chosen && tr('Es la que elegiste.')}</span></div><time>{clock(player.playing || player.time ? player.time : player.duration)}</time></div>
    <div>{wave}{form === 'l' && parts.length > 0 && <div className="ga-parts" aria-hidden="true">{parts.map(part => <span key={part.id} style={{ width: `${part.part * 100}%` }}>{part.label}</span>)}</div>}</div>
    {form === 'm' ? waiting && <p>{tr('{name} pregunta:', { name: first(waiting.by) })} <b>{waiting.text}</b></p>
      : talk.length ? <div className="ga-talk">{talk.map(item => <div key={item.id}><small>{said(item)}</small><p>{item.text}</p>{item === waiting && (reply == null ? <button type="button" className="gh-link" onClick={() => setReply('')}>{tr('Responderle')}</button>
        : <form className="ga-reply" onSubmit={send}><input autoFocus value={reply} maxLength={500} aria-label={tr('Responder a {name}', { name: first(item.by) })} placeholder={tr('Tu respuesta')} onChange={event => setReply(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') setReply(null); }} /><button className="gh-btn" disabled={!reply.trim()}>{tr('Enviar')}</button></form>)}</div>)}</div>
        : <button type="button" className="gh-link gh-end" onClick={() => onSection('library')}>{tr('Ver versiones y comentarios')}</button>}</Shell>;
}

// Todavía sin nada: el lugar donde van a quedar las notas o los pendientes.
const Blank = ({ dots = false }) => <div className="ga-blank" data-dots={dots ? '' : undefined} aria-hidden="true">{[72, 48, 60].map(width => <span key={width}><i style={{ width: `${width}%` }} /></span>)}</div>;

function IdeasCard({ form, tint, space, project, busy, onOpenIdeas, onAssign, onCapture }) {
  const { count, quote, rest, loose } = homeIdeas(space, project.id);
  const said = (title, text, foot, open) => <Tile {...tint} title={title} foot={foot}><button type="button" className="ga-said" onClick={open}><span>{text}</span></button></Tile>;
  if (!count && loose) return form === 's' ? said(tr('Idea suelta'), ideaTitle(loose), null, () => onAssign(loose, project.id))
    : <Tint {...tint}><h2>{tr('Una idea suelta que podría ir aquí')}</h2><p className="ga-quote">{ideaTitle(loose)}</p><button type="button" className="gh-link gh-end" disabled={busy} onClick={() => onAssign(loose, project.id)}>{tr('Traerla a {name}', { name: project.title })}</button></Tint>;
  if (!count && form === 's') return <Tile {...tint} title={tr('Ideas de esta obra')} text={tr('Anotar una idea')} onOpen={onCapture}><Blank /></Tile>;
  if (!count) return <Tint {...tint}><h2>{tr('Ideas de esta obra')}</h2><p className="gh-say">{tr('Lo que guardes con el botón «Idea» mientras estás en esta obra aparece aquí.')}</p><Blank /><button type="button" className="gh-link gh-end" onClick={onCapture}><Plus size={15} aria-hidden="true" />{tr('Idea')}</button></Tint>;
  const first = quote || rest[0];
  if (form === 's') return said(tr('Una idea tuya'), ideaTitle(first), count === 1 ? tr('Tienes 1') : tr('Tienes {n}', { n: count }), () => onOpenIdeas(project.id));
  const others = quote ? rest : rest.slice(1);
  return <Tint {...tint}><h2>{tr('Ideas que dejaste aquí')}</h2><ul className="ga-ideas"><li><button type="button" className="gh-plain ga-quote" onClick={() => onOpenIdeas(project.id)}>{ideaTitle(first)}</button></li>
    {others.slice(0, 2).map(idea => <li key={idea.id}><button type="button" className="gh-plain" onClick={() => onOpenIdeas(project.id)}><b>{ideaTitle(idea)}</b><small>{tr(IDEA_KINDS[idea.kind] || 'Idea')}, {relativeTime(idea.createdAt)}</small></button></li>)}</ul>
    {others.length > 2 && <button type="button" className="gh-link gh-end" onClick={() => onOpenIdeas(project.id)}>{tr('Ver las {n}', { n: count })}</button>}</Tint>;
}

function NextCard({ form, tint, space, tasks, today, busy, onToggle, onOpenTask, onSection }) {
  // Lo que marcas se queda tachado mientras sigues aquí, por si te equivocaste.
  const [ticked, setTicked] = useState([]);
  const pending = nextTasks(tasks), rows = nextTasks(tasks.map(task => ticked.includes(task.id) ? { ...task, done: false, ticked: task.done } : task));
  const day = task => task.due ? calendarDay(task.due) : null, when = task => day(task) == null ? tr('sin fecha') : nearDay(day(task), today);
  const link = <button type="button" className="gh-link gh-end" onClick={() => onSection('work')}>{pending.length > 6 ? tr('Ver los {n} pendientes', { n: pending.length }) : tr('Mi trabajo')}</button>;
  const tile = { ...tint, title: tr('Lo que sigue'), big: pending.length, say: pending.length === 1 ? tr('pendiente') : tr('pendientes'), onOpen: () => onSection('work') };
  if (form === 's') return <Tile {...tile}>
    {pending.length > 0 && <div className="ga-mini-list" aria-hidden="true">{pending.slice(0, 8).map(task => <span key={task.id}><i /><em>{task.title}</em></span>)}</div>}</Tile>;
  if (!rows.length) return <Tint {...tint}><h2>{tr('Lo que sigue')}</h2><p className="gh-say">{tasks.length ? tr('Terminaste todos los pendientes de esta obra.') : tr('Anota lo que falta para terminar esta obra.')}</p><Blank dots />{link}</Tint>;
  return <Tile {...tile} list={<><ul className="ga-check">{rows.slice(0, 6).map(task => { const done = Boolean(task.ticked), real = tasks.find(item => item.id === task.id); return <li key={task.id}>
    <button type="button" className="ga-tick" aria-pressed={done} disabled={busy} aria-label={tr(done ? 'Volver a pendiente: {title}' : 'Marcar como listo: {title}', { title: task.title })} onClick={() => { setTicked(list => [...new Set([...list, task.id])]); onToggle(real); }}>{done && <Check size={15} aria-hidden="true" />}</button>
    <button type="button" className="gh-plain" data-done={done || undefined} onClick={() => onOpenTask(real)}>{task.title}{!done && waitsForReply(real) && <small className="ga-waits">{tr('Espera tu respuesta')}</small>}</button>{taskPerson(space, task) && <TeamAvatar name={taskPerson(space, task).name} />}<time data-late={!done && day(task) != null && day(task) < today || undefined}>{when(task)}</time></li>; })}</ul>{pending.length > 6 && link}</>} />;
}

function DirectionCard({ form, tint, project, documents, references, onEdit, onOpenDocument, onNewDocument, onSection }) {
  const tile = { ...tint, title: tr('Dirección'), big: documents.length, say: documents.length === 1 ? tr('documento') : tr('documentos') };
  const swatches = <div className="ga-swatches" aria-hidden="true">{((project.palette || []).length ? project.palette : [accentColor(project.accent)]).slice(0, 6).map(color => <i key={color} style={{ background: color }} />)}</div>;
  if (form === 's') return <Tile {...tile}>{swatches}</Tile>;
  return <Tile {...tile} list={<div className="ga-direction">{project.concept ? <p>{project.concept}</p> : <button type="button" className="gh-link" onClick={onEdit}>{tr('Escribe en dos líneas de qué trata esta obra')}</button>}
    <ul className="ga-ideas">{documents.slice(0, 4).map(doc => <li key={doc.id}><button type="button" className="gh-plain" onClick={() => onOpenDocument(doc)}><b>{doc.title || tr('Documento sin título')}</b><small>{relativeTime(doc.updatedAt)}</small></button></li>)}</ul>
    <div className="gh-end ga-links"><button type="button" className="gh-link" onClick={onNewDocument}><Plus size={15} aria-hidden="true" />{tr('Documento')}</button>
      {references > 0 && <button type="button" className="gh-link" onClick={() => onSection('library')}>{tr(references === 1 ? '1 referencia en Biblioteca' : '{n} referencias en Biblioteca', { n: references })}</button>}</div></div>}>{swatches}</Tile>;
}

// Widgets del inicio de una obra y su lugar al empezar. El acomodo se guarda en el espacio y vale para todas las obras.
export const ARTIST_DESK = {
  road: { label: 'Camino al estreno', w: 24, h: 12, minW: 5, minH: 5 },
  listen: { label: 'Cómo suena hoy', w: 24, h: 10, minW: 5, minH: 5 },
  ideas: { label: 'Ideas de esta obra', w: 12, h: 8, minW: 5, minH: 5 },
  next: { label: 'Lo que sigue', w: 12, h: 8, minW: 5, minH: 5 },
  decisions: { label: 'Decisiones', w: 24, h: 7, minW: 5, minH: 4 },
  direction: { label: 'Dirección y referencias', w: 12, h: 8, minW: 5, minH: 5 }
};
const ARTIST_START = ['road', 'listen', 'ideas', 'next', 'decisions'].map(id => ({ id }));
// Con Mentis: él y el camino al estreno comparten la primera fila, así que nada baja.
const MENTIS_START = [{ id: 'mentis' }, { id: 'road', w: 14 }, ...ARTIST_START.slice(1)];

export default function ArtistProductionHome({ space, project, busy, onLayout, onPhone, onEdit, onNote, onToggleTask, onSection, onOpenTask, onOpenDocument, onNewDocument, onCapture, onOpenIdeas, onAssign, onComments, asking, onDecision, onSkipDecision, onEditDecision, onRemoveDecision }) {
  const today = calendarDay(new Date());
  const theme = useMemo(() => workTheme(project), [project.palette?.join(), project.accent]);
  const tones = useMemo(() => tileTones(project, theme), [project, theme]);
  const tasks = space.tasks.filter(task => task.projectId === project.id);
  const documents = space.documents.filter(doc => doc.projectId === project.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const references = space.ideas.filter(idea => idea.projectIds?.includes(project.id) && ['link', 'photo'].includes(idea.kind)).length;
  const road = releaseRoad({ project, tasks, today }), sound = currentVersion(space, project, isIndependentAudio);
  const decided = projectDecisions(space, project.id);
  const mentis = useMentis(), rules = useMemo(() => mentis ? { mentis: mentis.rule, ...ARTIST_DESK } : ARTIST_DESK, [mentis]), start = mentis ? MENTIS_START : ARTIST_START;
  const available = Object.keys(rules).filter(id => id === 'road' ? road : id === 'listen' ? sound : id === 'decisions' ? decided.length : true);
  const layout = Array.isArray(space.homeLayout) && space.homeLayout.every(item => isNewcomer(item?.id) || ARTIST_DESK[item?.id]) ? space.homeLayout : null;
  const widgets = {
    ...(mentis && { mentis: mentis.widget }),
    road: { forms: ['s', 'm', 'l'], narrow: 'l', render: form => <RoadCard key={project.id} form={form} tint={tones[0]} project={project} road={road} today={today} onOpenTask={onOpenTask} onSection={onSection} /> },
    listen: { forms: ['s', 'm', 'l'], narrow: 'l', render: form => <ListenCard key={sound.version.id} form={form} tint={tones[1]} space={space} version={sound.version} chosen={sound.chosen} onComments={onComments} onSection={onSection} /> },
    ideas: { render: form => <IdeasCard form={form} tint={tones[2]} space={space} project={project} busy={busy} onOpenIdeas={onOpenIdeas} onAssign={onAssign} onCapture={onCapture} /> },
    next: { render: form => <NextCard key={project.id} form={form} tint={tones[3]} space={space} tasks={tasks} today={today} busy={busy} onToggle={onToggleTask} onOpenTask={onOpenTask} onSection={onSection} /> },
    decisions: { forms: ['s', 'm'], pick: (w, h) => w <= 7 || (h != null && w <= 14 && h < 7) ? 's' : 'm', render: form => form === 's' ? <DecisionTile tint={tones[5]} decision={decided[0]} onOpenVersion={() => onSection('library')} /> : <DecisionsCard key={project.id} tint={tones[5]} space={space} project={project} busy={busy} onEdit={onEditDecision} onRemove={onRemoveDecision} onOpenVersion={() => onSection('library')} /> },
    direction: { optional: true, render: form => <DirectionCard form={form} tint={tones[4]} project={project} documents={documents} references={references} onEdit={() => onEdit('concept')} onOpenDocument={onOpenDocument} onNewDocument={onNewDocument} onSection={onSection} /> }
  };
  const { dark, ...colors } = theme;
  return <div className="gh ga" data-dark={dark || undefined} style={Object.fromEntries(Object.entries(colors).map(([key, value]) => [`--${key}`, value]))}>
    <WorkOpen key={`open-${project.id}`} space={space} project={project} today={today} busy={busy} onNote={onNote} onOpenTask={onOpenTask} onEdit={onEdit} onCapture={onCapture} onSection={onSection} />
    {asking && <div className="ar-card ar-why-card"><WhyForm label={tr('¿Por qué cambiaste el concepto?')} busy={busy} onSave={onDecision} onSkip={onSkipDecision} /></div>}
    <HomeDesk key={`desk-${project.id}`} widgets={widgets} rules={rules} available={available} natural={!layout} layout={arrangeDesk(layout, rules, available, start)}
      onChange={next => onLayout(keepHidden(next, layout, available, start))} onReset={() => onLayout(null)}
      phone={normalizePhone(space.phoneLayout, ['mentis', ...Object.keys(ARTIST_DESK)])} onPhone={onPhone} />
  </div>;
}
