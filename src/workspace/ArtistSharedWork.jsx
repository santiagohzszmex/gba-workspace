import React, { useRef, useState } from 'react';
import { ArrowLeft, CalendarDays, Check, ChevronRight, FileText, Lock, Upload } from 'lucide-react';
import { canComment, relativeTime, versionNumber } from './artistModel.mjs';
import { canMarkTask, canTalkInTask, firstName, personName, sharedWork } from './artistTeam.mjs';
import { contrast } from './artistDay.mjs';
import { TalkButton, TaskTalk, TeamAvatar } from './ArtistTasks';
import VersionJourney, { VersionComments } from './ArtistMoments';
import { isIndependentAudio } from './IndependentAudioPlayer';
import { useStoredFileUrl } from './artistMedia';
import PersonalDocument from './PersonalDocument';
import StructuredDocument from './StructuredDocument';
import { dueDate as deadlineDate, tr } from './i18n.mjs';
import './artistTeam.css';

// Una obra vista por quien colabora en ella. Primero lo que le toca; después, lo que necesita para hacerlo. Nada del resto
// del espacio llega aquí: todo sale de `sharedWork`.

// Lo que podrá hacer, dicho a quien recibe la invitación.
const OFFERS = { edit: 'Podrás escribir documentos, subir versiones y marcar pendientes.', comment: 'Podrás ver toda la obra y dejar comentarios.', view: 'Podrás ver la obra y marcar o comentar lo que te toque.' };

function Cover({ project }) {
  const url = useStoredFileUrl(project.coverId), colors = (project.palette || []).length ? project.palette : ['#34343d'];
  return <span className="ar-shared-cover" style={url ? undefined : { background: colors.length > 1 ? `linear-gradient(${colors[0]} 0 62%, ${colors[1]} 62% 100%)` : colors[0] }}>
    {url ? <img src={url} alt="" /> : <b style={{ color: contrast(colors[1] || colors[0], '#ffffff') >= 3 ? '#fff' : '#1d1a19' }} aria-hidden="true">{project.title}</b>}</span>;
}

function SharedTask({ work, rules, task, me, busy, onToggle, onComments }) {
  const [open, setOpen] = useState(false);
  const own = task.personId === me, panel = `ar-shared-${task.id}`;
  return <li className="ar-task" data-open={open || undefined}><div className="ar-task-row" data-done={task.done || undefined}>
    {canMarkTask(rules, task, me) ? <button type="button" className="ar-check-button" aria-pressed={task.done} aria-label={task.done ? tr('Reabrir: {title}', { title: task.title }) : tr('Marcar como listo: {title}', { title: task.title })} disabled={busy} onClick={() => onToggle(task)}>{task.done && <Check size={13} aria-hidden="true" />}</button>
      : <span className="ar-check-still" data-done={task.done || undefined} aria-hidden="true">{task.done && <Check size={13} />}</span>}
    <button type="button" className="ar-shared-title" aria-expanded={open} aria-controls={panel} onClick={() => setOpen(!open)}>{task.title}</button>
    <span className="ar-task-tools"><TalkButton task={task} me={me} quiet={!own} open={open} controls={panel} onClick={() => setOpen(!open)} />
      {!own && <span className="ar-date-chip ar-person-chip" data-still><TeamAvatar name={personName(work, task.personId || '', me)} /><span>{firstName(personName(work, task.personId || '', me))}</span></span>}
      {task.due && <span className="ar-date-chip" data-still><CalendarDays size={13} aria-hidden="true" />{deadlineDate(task.due)}</span>}</span></div>
    {open && <div className="ar-task-open" id={panel}>{task.notes && <p className="ar-task-said">{task.notes}</p>}
      <TaskTalk task={task} space={work} me={me} canWrite={canTalkInTask(rules, task, me)} busy={busy} onComments={onComments} /></div>}
  </li>;
}

function SharedDocument({ item, canEdit, onChange }) {
  const [open, setOpen] = useState(false);
  return <li className="ar-shared-doc"><button type="button" aria-expanded={open} onClick={() => setOpen(!open)}><FileText size={16} aria-hidden="true" /><strong>{item.title || tr('Documento sin título')}</strong><small>{relativeTime(item.updatedAt)}</small><ChevronRight size={16} aria-hidden="true" /></button>
    {open && (canEdit ? <PersonalDocument document={item} onChange={changes => onChange(item, changes)} /> : <div className="ar-shared-paper"><StructuredDocument document={item.content} /></div>)}</li>;
}

export default function ArtistSharedWork({ space, personId, busy, onBack, onAnswer, onToggle, onTaskComments, onVersionComments, onDocumentChange, onAddVersion }) {
  const picker = useRef(null);
  const work = sharedWork(space, personId);
  if (!work) return null;
  const { me, owner, project } = work, artist = owner || tr('El artista'), invited = me.status !== 'active', canEdit = me.access === 'edit';
  const sorted = [...work.tasks].sort((a, b) => Number(a.done) - Number(b.done) || (a.due || '9999').localeCompare(b.due || '9999'));
  const mine = sorted.filter(task => task.personId === me.id), rest = sorted.filter(task => task.personId !== me.id && !task.done);
  const versions = [...work.versions].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const chosen = versions.find(version => version.id === project.currentVersionId) || versions[0];
  const author = id => personName(work, id, me.id), talks = canComment(work, me.id);
  const row = task => <SharedTask key={task.id} work={work} rules={work} task={task} me={me.id} busy={busy} onToggle={onToggle} onComments={onTaskComments} />;
  return <div className="ar-shared">
    <div className="ar-shared-bar"><p>{tr('Así ve {name} esta obra.', { name: firstName(me.name) })} <span>{tr('Lo que hagas aquí queda a su nombre.')}</span></p>
      <button type="button" className="ar-secondary" onClick={onBack}><ArrowLeft size={15} aria-hidden="true" />{tr('Volver a tu vista')}</button></div>
    <div className="ar-card ar-shared-head"><Cover project={project} /><div>
      <h2>{invited ? tr('{artist} te invita a «{title}»', { artist, title: project.title }) : project.title}</h2>
      <p className="ar-muted">{[invited ? '' : tr('Obra de {artist}', { artist }), tr(me.role), !invited && project.releaseOn && tr('sale el {date}', { date: deadlineDate(project.releaseOn) })].filter(Boolean).join(' · ')}</p>
      {!invited && project.concept && <p>{project.concept}</p>}
      {invited && <><p>{tr(OFFERS[me.access] || OFFERS.view)}</p>{me.status === 'invited' ? <div className="ar-shared-answer"><button type="button" className="ar-primary" disabled={busy} onClick={() => onAnswer('active')}>{tr('Aceptar')}</button><button type="button" className="ar-secondary" disabled={busy} onClick={() => onAnswer('declined')}>{tr('Ahora no')}</button></div> : <p className="ar-muted">{tr('Dijiste que ahora no.')}</p>}</>}
    </div></div>
    {!invited && <>
      <section className="ar-card"><h2>{tr('Lo que te toca')}</h2>{mine.length ? <ul className="ar-task-list ar-task-rows">{mine.map(row)}</ul> : <p className="ar-empty-line">{tr('Por ahora no tienes pendientes en esta obra.')}</p>}</section>
      {versions.length > 0 || canEdit ? <section className="ar-card"><div className="ar-card-head"><h2>{tr('Versiones')}</h2>{canEdit && <button type="button" className="ar-secondary" disabled={busy} onClick={() => picker.current?.click()}><Upload size={15} aria-hidden="true" />{tr('Subir versión')}</button>}
        <input ref={picker} type="file" hidden onChange={event => { const file = event.target.files[0]; event.target.value = ''; if (file) onAddVersion(file); }} /></div>
        {versions.length ? <ol className="ar-shared-versions">{versions.map(version => <li key={version.id}><div className="ar-version-title"><strong>{`v${versionNumber(space, version)} · ${version.file?.name || ''}`}</strong>{version === chosen && <span className="ar-version-badge">{tr('La que sigue')}</span>}</div>
          <small>{[version.note, author(version.by), relativeTime(version.createdAt)].filter(Boolean).join(' · ')}</small>
          {isIndependentAudio(version.file) || version.sample ? <VersionJourney version={version} compact={version !== chosen} hint={version === chosen} me={me.id} canWrite={talks} author={author} onComments={onVersionComments} />
            : <VersionComments version={version} me={me.id} canWrite={talks} author={author} open={version === chosen} onComments={onVersionComments} />}</li>)}</ol> : <p className="ar-empty-line">{tr('Todavía no hay versiones.')}</p>}</section> : null}
      {work.documents.length > 0 && <section className="ar-card"><h2>{tr('Documentos')}</h2><ul className="ar-shared-docs">{work.documents.map(item => <SharedDocument key={item.id} item={item} canEdit={canEdit} onChange={onDocumentChange} />)}</ul></section>}
      {rest.length > 0 && <section className="ar-card"><h2>{tr('Lo demás de la obra')}</h2><ul className="ar-task-list ar-task-rows">{rest.map(row)}</ul></section>}
    </>}
    <p className="ar-shared-private"><Lock size={14} aria-hidden="true" />{tr('{name} no ve tus ideas, tus notas, tus decisiones ni tus otras obras.', { name: firstName(me.name) })}</p>
  </div>;
}
