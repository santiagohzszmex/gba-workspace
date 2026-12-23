import LanguageSelect from './LanguageSelect';
import React, { useEffect, useRef, useState, useLayoutEffect } from 'react';
import VersionJourney, { VersionComments } from './ArtistMoments';
import { WhyForm } from './ArtistDecisions';
import IdentityForm from './ArtistIdentity';
import { growFrom, lastTouched, resizeFrom, shrinkTo } from './modalMotion.mjs';
import { AccountSecurityPanel } from './AccountSecurity.jsx';
import { Archive, ArrowLeft, CalendarDays, Check, Download, ExternalLink, FileText, ImagePlus, Layers, Paperclip, Plus, RotateCcw, Star, Trash2, UserPlus, X } from 'lucide-react';
import { ARTIST_DISCIPLINES } from './onboardingModel.mjs';
import { ACCESS, COLLABORATOR_ROLES, contributions, initials, relativeTime } from './artistModel.mjs';
import { artistTaskLine } from './personalModel.mjs';
import { calendarDay } from './calendarModel.mjs';
import { isIndependentAudio } from './IndependentAudioPlayer';
import { AccountAvatar, SpaceAvatar } from './SpacesBar';
import PersonalDocument from './PersonalDocument';
import { dueDate as deadlineDate, tr } from './i18n.mjs';

const fileSize = bytes => bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} kB`;

// Un pendiente se edita en su propia fila: el nombre se cambia ahí mismo, la estrella lo manda a Inicio,
// la fecha se elige en el chip y la papelera lo quita (con «Deshacer»). Sin formularios aparte.
function TaskRow({ task, busy, onSave, onDelete, onToggle }) {
  const [title, setTitle] = useState(task.title);
  const date = useRef(null);
  useEffect(() => setTitle(task.title), [task.title]);
  const commitTitle = () => { const next = title.trim(); if (!next) setTitle(task.title); else if (next !== task.title) onSave({ ...task, title: next }, { quiet: true }); };
  return <li className="ar-task-row" data-done={task.done || undefined} data-important={task.important || undefined}>
    <button type="button" className="ar-check-button" aria-pressed={task.done} aria-label={task.done ? tr('Reabrir: {title}', { title: task.title }) : tr('Marcar como listo: {title}', { title: task.title })} disabled={busy} onClick={() => onToggle(task)}>{task.done && <Check size={13} aria-hidden="true" />}</button>
    <input className="ar-task-title" value={title} maxLength={180} aria-label={tr('Nombre del pendiente')} onChange={event => setTitle(event.target.value)} onBlur={commitTitle}
      onKeyDown={event => { if (event.key === 'Enter') event.currentTarget.blur(); if (event.key === 'Escape') { setTitle(task.title); event.currentTarget.blur(); } }} />
    <label className="ar-date-chip" data-empty={!task.due || undefined} onClick={() => { try { date.current?.showPicker?.(); } catch { /* el navegador abre su selector */ } }}>
      <CalendarDays size={13} aria-hidden="true" /><span>{task.due ? deadlineDate(task.due) : tr('Fecha')}</span>
      <input ref={date} type="date" value={task.due || ''} aria-label={tr('Fecha del pendiente')} onChange={event => onSave({ ...task, due: event.target.value }, { quiet: true })} />
    </label>
    <button type="button" className="ar-star-button" aria-pressed={Boolean(task.important)} title={task.important ? tr('Importante: aparece en Inicio') : tr('Marcar como importante')} aria-label={task.important ? tr('Quitar de importantes') : tr('Marcar como importante')} onClick={() => onSave({ ...task, important: !task.important }, { quiet: true })}><Star size={15} aria-hidden="true" /></button>
    <button type="button" className="ar-icon-button ar-row-delete" aria-label={tr('Quitar {title}', { title: task.title })} onClick={() => onDelete(task)}><Trash2 size={14} aria-hidden="true" /></button>
  </li>;
}

export function WorkView({ space, project, busy, onAdd, onSave, onDelete, onToggle }) {
  const [line, setLine] = useState('');
  const [showDone, setShowDone] = useState(false);
  const important = /(^|\s)!(?=\s|$)/.test(line);
  const parsed = artistTaskLine(line.replace(/(^|\s)!(?=\s|$)/g, ' ').replace(/\s+/g, ' '), calendarDay(new Date()));
  const tasks = space.tasks.filter(task => task.projectId === project.id)
    .sort((a, b) => Number(a.done) - Number(b.done) || Number(Boolean(b.important)) - Number(Boolean(a.important)) || (a.due || '9999').localeCompare(b.due || '9999'));
  const open = tasks.filter(task => !task.done);
  const done = tasks.filter(task => task.done);
  async function add(event) {
    event.preventDefault();
    if (parsed.title && await onAdd({ title: parsed.title, due: parsed.due, important })) setLine('');
  }
  const row = task => <TaskRow key={task.id} task={task} busy={busy} onSave={onSave} onDelete={onDelete} onToggle={onToggle} />;
  return <section className="ar-card ar-work">
    <form className="ar-quick" onSubmit={add}>
      <Plus size={17} aria-hidden="true" />
      <input value={line} onChange={event => setLine(event.target.value)} maxLength={180} aria-label={tr('Nuevo pendiente')} placeholder={tr('Escribe un pendiente y pulsa Enter… «Mezclar Sodio viernes !»')} />
      {(parsed.due || important) && <span className="ar-quick-chips" aria-live="polite">{important && <span className="ar-chip ar-chip-star"><Star size={12} aria-hidden="true" />{tr('Importante')}</span>}{parsed.due && <span className="ar-chip"><CalendarDays size={12} aria-hidden="true" />{deadlineDate(parsed.due)}</span>}</span>}
    </form>
    {open.length ? <ul className="ar-task-list ar-task-rows">{open.map(row)}</ul> : <p className="ar-empty-line">{tr('Sin pendientes. Escribe el siguiente paso de la obra.')}</p>}
    <p className="ar-hint"><Star size={12} aria-hidden="true" />{tr('La estrella lo pone en Inicio · «!» al escribir hace lo mismo.')}</p>
    {done.length > 0 && <><button type="button" className="ar-text-button" aria-expanded={showDone} onClick={() => setShowDone(value => !value)}>{showDone ? tr('Ocultar terminados') : tr('Ver terminados ({n})', { n: done.length })}</button>
      {showDone && <ul className="ar-task-list ar-task-rows">{done.map(row)}</ul>}</>}
  </section>;
}

const authorName = (space, id) => space.collaborators.find(person => person.id === id)?.name || tr('Tú');

// Una versión: su número, qué cambió (se escribe ahí mismo), quién la subió y, si es audio, se escucha sin salir.
function VersionRow({ space, version, number, chosen, busy, asking, onDecision, onSkipDecision, onChoose, onNote, onMoments, onComments, onDownload }) {
  const author = id => authorName(space, id);
  const [note, setNote] = useState(version.note || '');
  useEffect(() => setNote(version.note || ''), [version.note]);
  const audio = isIndependentAudio(version.file) || version.sample;
  return <li className="ar-version" data-chosen={chosen || undefined}>
    <span className="ar-version-number">v{number}</span>
    <div className="ar-version-body">
      <div className="ar-version-title"><strong>{version.file?.name}</strong>{chosen && <span className="ar-version-badge">{tr('La que sigue')}</span>}</div>
      <input className="ar-version-note" value={note} maxLength={200} aria-label={tr('Qué cambió en v{n}', { n: number })} placeholder={tr('¿Qué cambió en esta versión?')}
        onChange={event => setNote(event.target.value)} onBlur={() => note.trim() !== (version.note || '') && onNote(version, note.trim())} onKeyDown={event => event.key === 'Enter' && event.currentTarget.blur()} />
      <small>{[authorName(space, version.by), relativeTime(version.createdAt), version.file?.size && fileSize(version.file.size)].filter(Boolean).join(' · ')}</small>
      {asking && <WhyForm label={tr('¿Por qué seguir con v{n}?', { n: number })} busy={busy} onSave={onDecision} onSkip={onSkipDecision} />}
      {audio ? <VersionJourney version={version} compact={!chosen} hint={chosen} onMoments={onMoments} author={author} onComments={onComments} />
        : <VersionComments version={version} author={author} open={chosen} onComments={onComments} />}
    </div>
    <div className="ar-version-actions">
      {!chosen && <button type="button" className="ar-text-button" disabled={busy} onClick={() => onChoose(version.id)}>{tr('Seguir con esta')}</button>}
      <button type="button" className="ar-icon-button" aria-label={tr('Descargar {name}', { name: version.file?.name || '' })} onClick={() => onDownload(version)}><Download size={15} aria-hidden="true" /></button>
    </div>
  </li>;
}

export function LibraryView({ space, project, busy, docId, onOpenDocument, onNewDocument, onDocumentChange, onDeleteDocument, onAddVersion, onChooseVersion, onVersionNote, onMoments, onComments, onDownload, asking, onDecision, onSkipDecision }) {
  const picker = useRef(null);
  const documents = space.documents.filter(doc => doc.projectId === project.id).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  const selected = documents.find(doc => doc.id === docId) || documents[0];
  const versions = space.versions.filter(version => version.projectId === project.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const chosenId = versions.some(version => version.id === project.currentVersionId) ? project.currentVersionId : versions[0]?.id;
  const ordered = [...versions.filter(version => version.id === chosenId), ...versions.filter(version => version.id !== chosenId)];
  return <div className="ar-library">
    <section className="ar-card ar-desk">
      <div className="ar-desk-list">
        <div className="ar-card-head"><h2><FileText size={16} aria-hidden="true" />{tr('Documentos')}</h2><button type="button" className="ar-icon-button" aria-label={tr('Nuevo documento')} title={tr('Nuevo documento')} onClick={onNewDocument}><Plus size={16} aria-hidden="true" /></button></div>
        {documents.length > 0 && <ul className="ar-doc-list">{documents.map(doc => <li key={doc.id}><button type="button" className="ar-row-button" aria-current={selected?.id === doc.id || undefined} onClick={() => onOpenDocument(doc)}><FileText size={15} aria-hidden="true" /><span>{doc.title || tr('Sin título')}</span><small>{doc.by ? `${authorName(space, doc.by)} · ` : ''}{relativeTime(doc.updatedAt)}</small></button></li>)}</ul>}
      </div>
      <div className="ar-desk-editor">
        {selected ? <>
          <PersonalDocument key={selected.id} document={{ title: selected.title, content: selected.content }} onChange={changes => onDocumentChange(selected, changes)} />
          <button type="button" className="ar-text-button ar-danger" onClick={() => onDeleteDocument(selected)}><Trash2 size={14} aria-hidden="true" />{tr('Quitar documento')}</button>
        </> : <button type="button" className="ar-blank-page" onClick={onNewDocument}><strong>{tr('Empieza a escribir')}</strong><span>{tr('Concepto, letras, guion o acuerdos.')}</span></button>}
      </div>
    </section>
    <section className="ar-card ar-versions-card">
      <div className="ar-card-head"><div><h2><Layers size={16} aria-hidden="true" />{tr('Versiones')}</h2><p className="ar-muted">{tr('Cada mezcla, borrador o corte. Ninguna se pierde: tú eliges con cuál sigues.')}</p></div>
        <button type="button" className="ar-secondary" disabled={busy} onClick={() => picker.current?.click()}><Paperclip size={15} aria-hidden="true" />{tr('Subir versión')}</button>
        <input ref={picker} type="file" hidden onChange={event => { const file = event.target.files[0]; event.target.value = ''; if (file) onAddVersion('', file); }} /></div>
      {ordered.length ? <ol className="ar-version-list">{ordered.map(version => <VersionRow key={version.id} space={space} version={version} number={versions.length - versions.indexOf(version)} chosen={version.id === chosenId}
        asking={asking?.version.id === version.id} onDecision={onDecision} onSkipDecision={onSkipDecision} busy={busy} onChoose={onChooseVersion} onNote={onVersionNote} onMoments={onMoments} onComments={onComments} onDownload={onDownload} />)}</ol>
        : <button type="button" className="ar-blank-page ar-version-drop" onClick={() => picker.current?.click()}><strong>{tr('Sube la primera versión')}</strong><span>{tr('Una maqueta, un boceto o un corte. Después escribes qué cambió.')}</span></button>}
    </section>
  </div>;
}

function InviteForm({ busy, onInvite, onCancel }) {
  const [who, setWho] = useState('');
  const [role, setRole] = useState('Producción');
  const [access, setAccess] = useState('comment');
  async function submit(event) {
    event.preventDefault();
    const value = who.trim();
    if (!value) return;
    const handle = value.startsWith('@') ? value.toLocaleLowerCase('es-MX') : '';
    const name = handle ? value.slice(1).replace(/[._-]+/g, ' ').replace(/\b\p{L}/gu, letter => letter.toLocaleUpperCase('es-MX')) : value;
    if (await onInvite({ name, gbaId: handle, role, access, note: '', contact: '', status: 'invited' })) onCancel();
  }
  return <form className="ar-invite" onSubmit={submit}>
    <input value={who} autoFocus maxLength={80} aria-label={tr('GBA ID o nombre')} placeholder={tr('@usuario del GBA ID o su nombre')} onChange={event => setWho(event.target.value)} />
    <select value={role} aria-label={tr('Papel en esta obra')} onChange={event => setRole(event.target.value)}>{COLLABORATOR_ROLES.map(item => <option key={item} value={item}>{tr(item)}</option>)}</select>
    <select value={access} aria-label={tr('Qué puede hacer')} onChange={event => setAccess(event.target.value)}>{Object.entries(ACCESS).map(([id, item]) => <option key={id} value={id}>{tr(item.label)}</option>)}</select>
    <button type="submit" className="ar-primary" disabled={busy || !who.trim()}>{tr('Invitar')}</button>
    <button type="button" className="ar-icon-button" aria-label={tr('Cancelar')} onClick={onCancel}><X size={16} aria-hidden="true" /></button>
  </form>;
}

function PersonRow({ space, person, busy, onSave, onRemove }) {
  const [note, setNote] = useState(person.note || '');
  useEffect(() => setNote(person.note || ''), [person.note]);
  const done = contributions(space, person.id);
  const invited = person.status === 'invited';
  return <li className="ar-person" data-invited={invited || undefined}>
    <span className="ar-person-avatar" aria-hidden="true">{initials(person.name)}</span>
    <div className="ar-person-body">
      <div className="ar-person-name"><strong>{person.name}</strong>{person.gbaId && <small>{person.gbaId}</small>}
        {invited && <span className="ar-person-status">{tr('Invitación enviada')}</span>}</div>
      <div className="ar-person-role">
        <select value={person.role} aria-label={tr('Papel de {name}', { name: person.name })} disabled={busy} onChange={event => onSave({ ...person, role: event.target.value })}>{COLLABORATOR_ROLES.map(item => <option key={item} value={item}>{tr(item)}</option>)}</select>
        <input value={note} maxLength={200} aria-label={tr('Qué hace {name}', { name: person.name })} placeholder={tr('¿Qué hace en esta obra?')} onChange={event => setNote(event.target.value)}
          onBlur={() => note.trim() !== (person.note || '') && onSave({ ...person, note: note.trim() }, { quiet: true })} onKeyDown={event => event.key === 'Enter' && event.currentTarget.blur()} />
      </div>
      {done.length > 0 ? <ul className="ar-person-done">{done.slice(0, 3).map(item => <li key={item.id}><Check size={12} aria-hidden="true" />{item.text}<small>{relativeTime(item.at)}</small></li>)}</ul>
        : <p className="ar-person-quiet">{invited ? tr('Verá la obra cuando acepte con su GBA ID.') : tr('Todavía no ha subido nada a esta obra.')}</p>}
    </div>
    <div className="ar-person-side">
      <select className="ar-access" data-access={person.access} value={person.access || 'view'} aria-label={tr('Acceso de {name}', { name: person.name })} disabled={busy} onChange={event => onSave({ ...person, access: event.target.value })}>
        {Object.entries(ACCESS).map(([id, item]) => <option key={id} value={id}>{tr(item.label)}</option>)}
      </select>
      <button type="button" className="ar-text-button ar-danger" onClick={() => onRemove(person)}>{invited ? tr('Cancelar invitación') : tr('Quitar acceso')}</button>
    </div>
  </li>;
}

// Colaboradores de una obra: quién es, qué hace, qué ha aportado y qué puede hacer. Sólo ven esta obra, nunca el resto del espacio.
export function PeopleView({ space, project, busy, onSave, onInvite, onRemove }) {
  const [inviting, setInviting] = useState(false);
  const people = space.collaborators.filter(person => person.projectId === project.id)
    .sort((a, b) => Number(a.status === 'invited') - Number(b.status === 'invited'));
  return <section className="ar-card ar-people">
    <div className="ar-card-head"><div><h2>{tr('Colaboradores')}</h2><p className="ar-muted">{tr('Quiénes trabajan contigo en «{title}» y qué pueden hacer.', { title: project.title })}</p></div>
      {!inviting && <button type="button" className="ar-secondary" onClick={() => setInviting(true)}><UserPlus size={15} aria-hidden="true" />{tr('Invitar')}</button>}</div>
    {inviting && <InviteForm busy={busy} onInvite={onInvite} onCancel={() => setInviting(false)} />}
    {people.length ? <ul className="ar-people-list">{people.map(person => <PersonRow key={person.id} space={space} person={person} busy={busy} onSave={onSave} onRemove={onRemove} />)}</ul>
      : !inviting && <button type="button" className="ar-blank-page" onClick={() => setInviting(true)}><strong>{tr('Invita a quien trabaja contigo')}</strong><span>{tr('Quien produce, fotografía, diseña o toca contigo.')}</span></button>}
    <div className="ar-access-guide" aria-label={tr('Qué puede hacer cada acceso')}>
      {Object.entries(ACCESS).map(([id, item]) => <p key={id} data-access={id}><strong>{tr(item.label)}</strong>{tr(item.text)}</p>)}
    </div>
    <p className="ar-muted ar-footnote">{tr('Cada colaborador entra con su GBA ID y sólo ve esta obra, nunca el resto de tu espacio. En esta demo las invitaciones no se envían.')}</p>
  </section>;
}

// Ventana sobre la página: se cierra con la X, con Esc o tocando fuera, y te deja donde estabas.
// `canClose` puede detener el cierre; `sizeKey` cambia cuando cambia el contenido, para ajustar el alto poco a poco.
// Si `children` es una función, recibe `shut`, que cierra sin volver a preguntar.
export function Modal({ title, subtitle, onClose, canClose, sizeKey, children, wide = false }) {
  const dialog = useRef(null), origin = useRef(null), closing = useRef(false), height = useRef(0), sizing = useRef(null), shown = useRef(sizeKey);
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return undefined;
    if (!node.open) { origin.current = lastTouched(); node.showModal?.(); growFrom(node, origin.current); }
    height.current = node.offsetHeight;
    const watch = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => { height.current = node.offsetHeight; });
    watch?.observe(node);
    const free = () => { node.style.marginTop = ''; node.style.maxHeight = ''; };
    window.addEventListener('resize', free);
    return () => { watch?.disconnect(); window.removeEventListener('resize', free); if (node.open) node.close(); };
  }, []);
  useLayoutEffect(() => {
    if (shown.current === sizeKey) return;
    shown.current = sizeKey;
    const node = dialog.current;
    sizing.current = resizeFrom(node, height.current, sizing.current);
  }, [sizeKey]);
  // Antes de cambiar de contenido se fija la orilla de arriba; en el celular la hoja sigue pegada abajo.
  const pin = () => { const node = dialog.current; if (!node || window.innerWidth <= 620 || node.style.marginTop) return;
    const top = node.offsetTop;
    node.style.maxHeight = `calc(100dvh - ${top + 24}px)`; node.style.marginTop = `${top}px`; };
  async function shut() {
    if (closing.current) return;
    closing.current = true;
    await shrinkTo(dialog.current, origin.current);
    onClose();
  }
  const ask = () => { if (!canClose || canClose()) shut(); };
  return <dialog ref={dialog} className="ar-modal" data-wide={wide || undefined} aria-labelledby="ar-modal-title"
    onCancel={event => { event.preventDefault(); ask(); }}
    onClick={event => { if (event.target === dialog.current) ask(); }}>
    <div className="ar-modal-panel" onClickCapture={sizeKey === undefined ? undefined : pin}>
      <header className="ar-modal-head"><div><h2 id="ar-modal-title">{title}</h2>{subtitle && <p>{subtitle}</p>}</div>
        <button type="button" className="ar-icon-button" aria-label={tr('Cerrar')} onClick={ask}><X size={18} aria-hidden="true" /></button></header>
      <div className="ar-modal-body">{typeof children === 'function' ? children(shut) : children}</div>
    </div>
  </dialog>;
}

// Configuración: lo de la obra que tienes abierta y lo del espacio, cada cosa en su pestaña.
export function SpaceSettings({ space, project, focus, busy, onIdentity, onProfile, onClose, onReopen, onDismiss }) {
  const [tab, setTab] = useState(project ? 'work' : 'space');
  const dirty = useRef(false);
  // La pregunta va aquí adentro: hay navegadores que no muestran las ventanas del sistema y no dejaban cerrar.
  const [leaving, setLeaving] = useState(false);
  const canClose = () => { if (dirty.current) setLeaving(true); return !dirty.current; };
  const pick = (next, node) => { node.closest('.ar-modal-body').scrollTop = 0; setTab(next); };
  const [image, setImage] = useState(null);
  const open = space.projects.filter(project => !project.closedAt);
  const closed = space.projects.filter(project => project.closedAt);
  return <Modal title={tr('Configuración')} onClose={onDismiss} canClose={canClose} sizeKey={`${tab}${leaving}`}>{shut => <>
    {leaving && <div className="ar-leave" role="alertdialog" aria-label={tr('¿Salir sin guardar los cambios de la obra?')}><b>{tr('¿Salir sin guardar los cambios de la obra?')}</b>
      <div><button type="button" className="ar-secondary" onClick={shut}>{tr('Salir sin guardar')}</button><button type="button" className="ar-primary" autoFocus onClick={() => setLeaving(false)}>{tr('Seguir editando')}</button></div></div>}
    {project && <div className="ar-tabs" role="tablist" aria-label={tr('Configuración')}>{[['work', project.title], ['space', tr('Tu espacio')]].map(([id, label]) =>
      <button type="button" key={id} role="tab" id={`ar-tab-${id}`} aria-controls={`ar-panel-${id}`} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={event => pick(id, event.currentTarget)}
        onKeyDown={event => { if (['ArrowLeft', 'ArrowRight'].includes(event.key)) { const next = id === 'work' ? 'space' : 'work'; pick(next, event.currentTarget); document.getElementById(`ar-tab-${next}`)?.focus(); } }}>{label}</button>)}</div>}
    {project && <div role="tabpanel" id="ar-panel-work" aria-labelledby="ar-tab-work" hidden={tab !== 'work'}>
      <IdentityForm project={project} busy={busy} focus={focus} onDirty={value => { dirty.current = value; }} onSave={async (changes, cover) => { if (await onIdentity(changes, cover)) await shut(); }} /></div>}
    <div role={project ? 'tabpanel' : undefined} id="ar-panel-space" aria-labelledby={project ? 'ar-tab-space' : undefined} hidden={tab !== 'space'}>
    <form className="ar-card" onSubmit={async event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      const alias = fields.get('alias').trim();
      if (alias && await onProfile({ alias, discipline: fields.get('discipline') }, image)) setImage(null);
    }}>
      <h2>{tr('Identidad')}</h2>
      <div className="ar-settings-identity">
        <SpaceAvatar name={space.profile.alias} imageId={space.profile.imageId} size={64} square />
        <label className="ar-file"><ImagePlus size={16} aria-hidden="true" /><span>{image ? image.name : tr('Cambiar imagen')}</span><input type="file" accept="image/*" onChange={event => setImage(event.target.files[0] || null)} /></label>
      </div>
      <div className="ar-form-grid">
        <label>{tr('Nombre artístico')}<input name="alias" defaultValue={space.profile.alias} maxLength={64} required /></label>
        <label>{tr('Disciplina')}<select name="discipline" defaultValue={space.profile.discipline}>{Object.entries(ARTIST_DISCIPLINES).map(([id, item]) => <option key={id} value={id}>{tr(item.label)}</option>)}</select></label>
      </div>
      <div className="ar-actions"><button type="submit" className="ar-primary" disabled={busy}>{tr('Guardar')}</button></div>
    </form>
    <section className="ar-card">
      <h2>{tr('Producciones')}</h2>
      <ul className="ar-settings-list">{open.map(project => <li key={project.id}><span>{project.title}<small>{project.format}</small></span>
        <button type="button" className="ar-secondary" disabled={busy || open.length < 2} title={open.length < 2 ? tr('Necesitas al menos una producción abierta') : undefined} onClick={() => onClose(project)}><Archive size={15} aria-hidden="true" />{tr('Cerrar')}</button></li>)}
        {closed.map(project => <li key={project.id} data-closed="true"><span>{project.title}<small>{tr('Cerrada')} {relativeTime(project.closedAt)}</small></span>
          <button type="button" className="ar-secondary" disabled={busy} onClick={() => onReopen(project)}><RotateCcw size={15} aria-hidden="true" />{tr('Reabrir')}</button></li>)}</ul>
      <p className="ar-muted ar-footnote">{tr('Cerrar una producción la pasa a «Cerradas» con todo su material. Puedes reabrirla cuando quieras.')}</p>
    </section></div>
  </>}</Modal>;
}

export function AccountView({ name, initialsFrom = '', spaces, onSpace, onBack, onDismiss, security, focus = '', onMessage }) {
  return <Modal title={tr('Tu cuenta')} subtitle={tr('Una sola identidad para todos tus espacios.')} onClose={onDismiss}>
    {onBack && <div className="ar-modal-row"><button type="button" className="ar-text-button" onClick={onBack}><ArrowLeft size={15} aria-hidden="true" />{tr('Volver a la bienvenida')}</button></div>}
    <section className="ar-card ar-account-card"><AccountAvatar name={initialsFrom} size={56} /><div><h2>{name}</h2><p className="ar-muted">{tr('GBA ID. Sin correo ni teléfono: entras con tu PIN.')}</p></div></section>
    {security ? <AccountSecurityPanel security={security} focus={focus} onMessage={onMessage} />
      : <section className="ar-card"><h2>{tr('Seguridad')}</h2><p className="ar-muted">{tr('Tu PIN, tu tarjeta de recuperación y los aparatos donde entras se administran en tu página del GBA ID.')}</p>
        <a className="ar-secondary ar-link-button" href="https://gba.software/id" target="_blank" rel="noopener noreferrer">{tr('Abrir gba.software/id')}<ExternalLink size={14} aria-hidden="true" /></a></section>}
    <section className="ar-card"><LanguageSelect account /></section>
    <section className="ar-card"><h2>{tr('Tus espacios')}</h2><ul className="ar-settings-list">{spaces.map(item => <li key={item.id}>
      <span className="ar-space-line"><SpaceAvatar name={item.avatarName ?? item.name} imageId={item.imageId} size={30} square={item.kind !== 'personal'} />{item.name}<small>{item.category}</small></span>
      <button type="button" className="ar-secondary" onClick={() => onSpace(item.id)}>{tr('Entrar')}</button></li>)}</ul></section>
  </Modal>;
}
