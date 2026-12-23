import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowLeft, Check, ChevronDown, Download, Lock, Upload, X } from 'lucide-react';
import { calendarDay } from './calendarModel.mjs';
import { canComment, relativeTime, versionNumber } from './artistModel.mjs';
import { canMarkTask, canTalkInTask, firstName, personName, sharedWork } from './artistTeam.mjs';
import { coverColors, guestOpening, releaseRoad, tileTones, versionTitle, workColor, workTheme } from './artistDay.mjs';
import { TalkButton, TaskTalk, TeamAvatar } from './ArtistTasks';
import VersionJourney, { VersionComments } from './ArtistMoments';
import { RoadCard } from './ArtistProductionHome';
import { HomeCard, HomeOpen, Tint } from './HomeKit.jsx';
import { isIndependentAudio } from './IndependentAudioPlayer';
import { useStoredFileUrl } from './artistMedia';
import PersonalDocument from './PersonalDocument';
import StructuredDocument from './StructuredDocument';
import { documentMarkdown } from './documentModel';
import { longDay, nearDay } from './homeDates.mjs';
import { tr } from './i18n.mjs';
import './artistDay.css';
import './artistTeam.css';
import './sharedWork.css';

// Una obra vista por quien colabora en ella. Se ve como el inicio de su artista: los colores de la obra llenan la pantalla y
// una frase dice qué le toca. Nada del resto del espacio llega aquí: todo sale de `sharedWork`.

// Lo que podrá hacer, dicho a quien recibe la invitación.
const OFFERS = { edit: 'Podrás escribir documentos, subir versiones y marcar pendientes.', comment: 'Podrás ver toda la obra y dejar comentarios.', view: 'Podrás ver la obra y marcar o comentar lo que te toque.' };
const quoted = text => `«${text}»`;

// Los colores de la obra como variables de la pantalla. Lo usan también Colaboradores y la invitación.
export function useWorkColors(project) {
  const theme = useMemo(() => workTheme(project), [project.palette?.join(), project.accent]); // eslint-disable-line react-hooks/exhaustive-deps
  const { dark, ...colors } = theme;
  return { tones: useMemo(() => tileTones(project, theme), [project, theme]), look: { 'data-dark': dark || undefined, style: { ...Object.fromEntries(Object.entries(colors).map(([key, value]) => [`--${key}`, value])), '--paper-accent': workColor(project) } } };
}

export function WorkCover({ project }) {
  const url = useStoredFileUrl(project.coverId), { top, bottom, on } = coverColors(project);
  return <div className="sw-cover" style={url ? undefined : { background: `linear-gradient(${top} 0 62%, ${bottom} 62% 100%)` }}>
    {url ? <img src={url} alt={tr('Portada de {title}', { title: project.title })} /> : <b style={{ color: on }} aria-hidden="true">{project.title}</b>}</div>;
}

function SharedTask({ work, task, me, today, still, opened, busy, onToggle, onComments }) {
  const [open, setOpen] = useState(opened?.id === task.id);
  const row = useRef(null);
  useEffect(() => { if (opened?.id === task.id) { setOpen(true); row.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); } }, [opened, task.id]);
  const own = task.personId === me, panel = `ar-shared-${task.id}`, day = task.due ? calendarDay(task.due) : null, who = personName(work, task.personId || '', me);
  return <li ref={row} className="sw-task" data-open={open || undefined}><div className="sw-task-row">
    {!still && canMarkTask(work, task, me) ? <button type="button" className="ga-tick" aria-pressed={task.done} aria-label={task.done ? tr('Reabrir: {title}', { title: task.title }) : tr('Marcar como listo: {title}', { title: task.title })} disabled={busy} onClick={() => onToggle(task)}>{task.done && <Check size={15} aria-hidden="true" />}</button>
      : own || task.done ? <span className="sw-still" data-done={task.done || undefined} aria-hidden="true">{task.done && <Check size={14} />}</span> : <TeamAvatar name={who} />}
    <button type="button" className="gh-plain" data-done={task.done || undefined} aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>{task.title}{!own && <small>{firstName(who)}</small>}</button>
    <TalkButton task={task} me={me} quiet={!own} open={open} controls={panel} onClick={() => setOpen(!open)} />
    {day != null && <time data-late={!task.done && day < today || undefined}>{nearDay(day, today)}</time>}</div>
    {open && <div className="sw-task-open" id={panel}>{task.notes && <p>{task.notes}</p>}
      <TaskTalk task={task} space={work} me={me} canWrite={!still && canTalkInTask(work, task, me)} busy={busy} onComments={onComments} /></div>}
  </li>;
}

// Un documento es una hoja: cerrada enseña cómo empieza; abierta ocupa todo el ancho y se escribe en ella.
const startOf = content => documentMarkdown(content).replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[#>*_`|~]+/g, '').replace(/\s+/g, ' ').trim().slice(0, 170);
function SharedDocument({ item, canEdit, stamp = 0, moved, onChange }) {
  const [open, setOpen] = useState(false);
  const sheet = useRef(null);
  useEffect(() => {
    if (moved?.from === item.id) setOpen(false);
    if (moved?.to === item.id) { setOpen(true); setTimeout(() => sheet.current?.scrollIntoView?.({ block: 'start', behavior: 'smooth' }), 60); }
  }, [moved, item.id]);
  const title = item.title || tr('Documento sin título');
  if (!open) return <li ref={sheet} className="sw-sheet"><button type="button" aria-expanded="false" onClick={() => setOpen(true)}><strong>{title}</strong><span>{startOf(item.content) || tr('Hoja en blanco')}</span><small>{relativeTime(item.updatedAt)}</small></button></li>;
  return <li ref={sheet} className="sw-sheet" data-open><div className="sw-sheet-bar"><strong>{title}</strong><button type="button" className="ar-icon-button" aria-expanded="true" aria-label={tr('Cerrar {title}', { title })} onClick={() => setOpen(false)}><X size={17} aria-hidden="true" /></button></div>
    {canEdit ? <PersonalDocument key={stamp} document={item} onChange={changes => onChange(item, changes)} /> : <div className="sw-sheet-text"><StructuredDocument document={item.content} /></div>}</li>;
}

function SharedVersion({ work, version, chosen, me, author, talks, onComments, onDownload }) {
  const audio = isIndependentAudio(version.file) || version.sample, name = versionTitle(version) || tr('Versión {n}', { n: versionNumber(work, version) });
  return <div className="sw-version" data-chosen={chosen || undefined}>
    <div className="sw-version-head"><div><h2>{name}</h2><p className="gh-say">{[tr('Versión {n}', { n: versionNumber(work, version) }), author(version.by), relativeTime(version.createdAt)].filter(Boolean).join(' · ')}</p></div>
      {onDownload && <button type="button" className="gh-link" aria-label={tr('Descargar {name}', { name: version.file?.name || '' })} onClick={() => onDownload(version)}><Download size={17} aria-hidden="true" /><span>{tr('Descargar')}</span></button>}</div>
    {version.note && <p className="sw-version-note">{version.note}</p>}
    {audio ? <VersionJourney version={version} hint={chosen} me={me} canWrite={talks} author={author} onComments={onComments} />
      : <VersionComments version={version} me={me} canWrite={talks} author={author} open={chosen} onComments={onComments} />}
  </div>;
}

function Invitation({ work, artist, mode, busy, onAnswer }) {
  const { me, project } = work;
  return <section className="sw-invite">
    <WorkCover project={project} />
    <div><p className="gh-when">{tr('Invitación para {name}', { name: firstName(me.name) })}</p>
      <h1>{tr('{artist} te invita a «{title}»', { artist, title: project.title })}</h1>
      <p className="sw-role">{tr(me.role)}</p>
      <p className="gh-sub">{tr(OFFERS[me.access] || OFFERS.view)}</p>
      {me.status !== 'invited' ? <p className="gh-sub">{tr('Dijiste que ahora no.')}</p> : mode === 'preview' ? <p className="gh-sub">{tr('Falta que acepte la invitación.')}</p>
        : <div className="gh-acts"><button type="button" className="gh-btn" disabled={busy} onClick={() => onAnswer('active')}>{tr('Aceptar')}</button><button type="button" className="gh-btn" data-alt disabled={busy} onClick={() => onAnswer('declined')}>{tr('Ahora no')}</button></div>}
    </div>
  </section>;
}

// `mode`: 'guest', quien colabora, con lo que le dio el servidor (`shared`); 'preview', el artista mirando cómo se ve, sin
// tocar nada; 'demo', la demo, donde además se puede actuar por la otra persona.
export default function ArtistSharedWork({ space, personId, shared = null, mode = 'demo', target = null, stamps = {}, moved = null, busy, onBack, onAnswer, onLeave, onToggle, onTaskComments, onVersionComments, onDocumentChange, onAddVersion, onDownload }) {
  const work = shared || sharedWork(space, personId);
  return work ? <SharedPage {...{ work, mode, target, stamps, moved, busy, onBack, onAnswer, onLeave, onToggle, onTaskComments, onVersionComments, onDocumentChange, onAddVersion, onDownload }} /> : null;
}

function SharedPage({ work, mode, target, stamps, moved, busy, onBack, onAnswer, onLeave, onToggle, onTaskComments, onVersionComments, onDocumentChange, onAddVersion, onDownload }) {
  const picker = useRef(null), sound = useRef(null);
  const [leaving, setLeaving] = useState(false), [older, setOlder] = useState(false);
  const [opened, setOpened] = useState(target?.itemId ? { id: target.itemId } : null);
  const { me, owner, project } = work, artist = owner || tr('El artista'), invited = me.status !== 'active', guest = mode === 'guest';
  const { tones, look } = useWorkColors(project), today = calendarDay(new Date());
  useEffect(() => {
    if (!target?.itemId) return;
    setOpened({ id: target.itemId });
    if (['version', 'comment'].includes(target.kind)) { setOlder(target.itemId !== project.currentVersionId); sound.current?.scrollIntoView?.({ block: 'center', behavior: 'smooth' }); }
  }, [target]); // eslint-disable-line react-hooks/exhaustive-deps
  const still = mode === 'preview' || Boolean(guest && project.closedAt), canEdit = me.access === 'edit' && !still;
  const sorted = [...work.tasks].sort((a, b) => Number(a.done) - Number(b.done) || (a.due || '9999').localeCompare(b.due || '9999'));
  const mine = sorted.filter(task => task.personId === me.id), rest = sorted.filter(task => task.personId !== me.id && !task.done), left = mine.filter(task => !task.done).length;
  const versions = [...work.versions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const chosen = versions.find(version => version.id === project.currentVersionId) || versions[0], others = versions.filter(version => version !== chosen);
  const author = id => personName(work, id, me.id), talks = !still && canComment(work, me.id);
  const people = [{ id: '', name: artist, role: '' }, ...work.people];
  const road = !invited && releaseRoad({ project, tasks: work.tasks, today });
  const opening = guestOpening({ work, today }), name = project.title, what = opening.next && quoted(opening.next.title);
  const title = opening.kind === 'late' ? tr('Se te quedó pendiente {what}.', { what }) : opening.kind === 'today' ? tr('Hoy te toca {what}.', { what }) : opening.next ? tr('Te toca {what}.', { what })
    : opening.kind === 'done' ? tr('Ya terminaste lo tuyo en {name}.', { name }) : tr('Ya eres parte de {name}.', { name });
  const sub = [opening.kind === 'later' && (opening.day === today + 1 ? tr('Es para mañana.') : tr('Es para el {when}.', { when: longDay(opening.day) })), opening.days > 1 ? tr('Faltan {n} días para que salga {name}.', { n: opening.days, name }) : opening.days === 1 ? tr('Mañana sale {name}.', { name }) : opening.days === 0 ? tr('Hoy sale {name}.', { name }) : ''].filter(Boolean).join(' ')
    || (opening.next ? '' : tr('Aquí aparece lo que {artist} te vaya pidiendo.', { artist: firstName(artist) }));
  const row = task => <SharedTask key={task.id} work={work} task={task} me={me.id} today={today} still={still} opened={opened} busy={busy} onToggle={onToggle} onComments={onTaskComments} />;
  const upload = canEdit && <button type="button" className="gh-link" disabled={busy} onClick={() => picker.current?.click()}><Upload size={16} aria-hidden="true" />{tr('Subir versión')}</button>;
  const version = item => <SharedVersion key={item.id} work={work} version={item} chosen={item === chosen} me={me.id} author={author} talks={talks} onComments={onVersionComments} onDownload={onDownload} />;
  return <div className="gh ga sw" data-invited={invited || undefined} {...look}>
    {!guest && <div className="sw-bar"><p><b>{tr('Así ve {name} esta obra.', { name: firstName(me.name) })}</b> {mode === 'demo' ? tr('Lo que hagas aquí queda a su nombre.') : tr('Aquí sólo la miras.')}</p>
      <button type="button" className="gh-btn" data-alt onClick={onBack}><ArrowLeft size={16} aria-hidden="true" />{tr('Volver a tu vista')}</button></div>}
    {guest && project.closedAt && <div className="sw-bar"><p><b>{tr('{artist} cerró esta obra.', { artist })}</b> {tr('Puedes verla, pero ya no cambiarla.')}</p></div>}
    {invited ? <Invitation work={work} artist={artist} mode={mode} busy={busy} onAnswer={onAnswer} /> : <>
      <HomeOpen when={<>{longDay(today)} · {tr('Obra de {artist}', { artist })}</>} title={title} sub={sub} aside={<WorkCover project={project} />}>
        <div className="gh-acts">{opening.next && <button type="button" className="gh-btn" onClick={() => setOpened({ id: opening.next.id })}>{tr('Ver pendiente')}</button>}
          {chosen ? <button type="button" className="gh-btn" data-alt={opening.next ? true : undefined} onClick={() => sound.current?.scrollIntoView({ block: 'center', behavior: 'smooth' })}>{tr(isIndependentAudio(chosen.file) || chosen.sample ? 'Cómo suena hoy' : 'Ver la versión de hoy')}</button>
            : canEdit && <button type="button" className="gh-btn" data-alt={opening.next ? true : undefined} disabled={busy} onClick={() => picker.current?.click()}><Upload size={17} aria-hidden="true" />{tr('Subir versión')}</button>}</div>
      </HomeOpen>
      <input ref={picker} type="file" hidden onChange={event => { const file = event.target.files[0]; event.target.value = ''; if (file) onAddVersion(file); }} />
      <div className="sw-grid">
        <HomeCard id="mine" label={tr('Lo que te toca')}><div className="sw-head"><h2>{tr('Lo que te toca')}</h2>{left > 0 && <span className="sw-count">{left}</span>}</div>
          {mine.length ? <ul className="sw-tasks">{mine.map(row)}</ul> : <p className="sw-none">{tr('Por ahora no tienes pendientes en esta obra.')}</p>}</HomeCard>
        <HomeCard id="people" label={tr('Quiénes la hacen')} form="m"><Tint {...tones[0]}><h2>{tr('Quiénes la hacen')}</h2>
          <ul className="sw-people">{people.map(person => <li key={person.id || 'artist'}><TeamAvatar name={person.name} invited={person.status === 'invited'} /><span><b>{person.id === me.id ? tr('Tú') : person.name}</b><small>{person.id ? tr(person.role) : tr('Artista')}</small></span></li>)}</ul></Tint></HomeCard>
        {project.concept && <HomeCard id="concept" label={tr('De qué trata')} form="m"><Tint {...tones[1]}><h2>{tr('De qué trata')}</h2><p className="sw-quote">{project.concept}</p></Tint></HomeCard>}
        {road && <HomeCard id="road" label={tr('Camino al estreno')} form="l"><RoadCard form="l" guest tint={tones[2]} project={project} road={road} today={today} onOpenTask={task => setOpened({ id: task.id })} /></HomeCard>}
        {chosen && <HomeCard id="sound" label={tr('Versiones')} form="l"><div className="sw-head" ref={sound}><p className="gh-say">{tr('La versión con la que siguen')}</p>{upload}</div>
          {version(chosen)}
          {others.length > 0 && <><button type="button" className="gh-link" aria-expanded={older} onClick={() => setOlder(!older)}><ChevronDown size={16} aria-hidden="true" />{older ? tr('Ocultar las anteriores') : tr(others.length === 1 ? 'Ver 1 versión más' : 'Ver {n} versiones más', { n: others.length })}</button>{older && <div className="sw-older">{others.map(version)}</div>}</>}</HomeCard>}
        {work.documents.length > 0 && <section className="sw-docs"><h2>{tr('Documentos')}</h2><ul className="sw-sheets">{work.documents.map(item => <SharedDocument key={item.id} item={item} canEdit={canEdit} stamp={stamps[item.id]} moved={moved} onChange={onDocumentChange} />)}</ul></section>}
        {rest.length > 0 && <HomeCard id="rest" label={tr('Lo demás de la obra')} form="l"><h2>{tr('Lo demás de la obra')}</h2><ul className="sw-tasks">{rest.map(row)}</ul></HomeCard>}
      </div>
    </>}
    <footer className="sw-foot"><p><Lock size={14} aria-hidden="true" />{guest ? tr('Sólo ves esta obra. El resto del espacio de {artist} es privado.', { artist }) : tr('{name} no ve tus ideas, tus notas, tus decisiones ni tus otras obras.', { name: firstName(me.name) })}</p>
      {guest && !invited && (leaving ? <div><span>{tr('¿Salir de «{title}»? Para volver, {artist} tendría que invitarte otra vez.', { title: project.title, artist })}</span><button type="button" className="gh-btn" data-alt onClick={() => setLeaving(false)}>{tr('Quedarme')}</button><button type="button" className="gh-btn" disabled={busy} onClick={onLeave}>{tr('Salir de la obra')}</button></div>
        : <button type="button" className="gh-link" onClick={() => setLeaving(true)}>{tr('Salir de la obra')}</button>)}</footer>
  </div>;
}
