import LanguageSelect from './LanguageSelect';
import React, { useEffect, useRef, useState, useLayoutEffect } from 'react';
import VersionJourney, { VersionComments } from './ArtistMoments';
import { WhyForm } from './ArtistDecisions';
import IdentityForm from './ArtistIdentity';
import { growFrom, lastTouched, resizeFrom, shrinkTo } from './modalMotion.mjs';
import { AccountSecurityPanel } from './AccountSecurity.jsx';
import { Archive, ArrowLeft, Check, Eye, Download, ExternalLink, FileText, ImagePlus, Layers, Lock, Paperclip, Plus, RotateCcw, Trash2, UserPlus, X } from 'lucide-react';
import { ARTIST_DISCIPLINES } from './onboardingModel.mjs';
import { ACCESS, COLLABORATOR_ROLES, contributions, initials, relativeTime } from './artistModel.mjs';
import { firstName, isAway, isLinked, personName, taskPerson } from './artistTeam.mjs';
import { isIndependentAudio } from './IndependentAudioPlayer';
import { AccountAvatar, SpaceAvatar } from './SpacesBar';
import PersonalDocument from './PersonalDocument';
import { WorkCover, useWorkColors } from './ArtistSharedWork';
import { HomeOpen } from './HomeKit.jsx';
import { CloudPanel, SavedInCloud } from './CloudStorage';
import { dueDate as deadlineDate, locale, tr } from './i18n.mjs';

const fileSize = bytes => bytes >= 1e6 ? `${(bytes / 1e6).toFixed(1)} MB` : `${Math.max(1, Math.round(bytes / 1e3))} kB`;

const authorName = (space, id) => personName(space, id);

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

export function LibraryView({ cloud = null, space, project, busy, docId, stamps = {}, onOpenDocument, onNewDocument, onDocumentChange, onDeleteDocument, onAddVersion, onChooseVersion, onVersionNote, onMoments, onComments, onDownload, asking, onDecision, onSkipDecision }) {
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
          <PersonalDocument key={`${selected.id}:${stamps[selected.id] || 0}`} document={{ title: selected.title, content: selected.content }} meta={cloud ? <SavedInCloud at={selected.updatedAt} /> : undefined} onChange={changes => onDocumentChange(selected, changes)} />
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

// `live`: invitaciones de verdad, por GBA ID. Si no existe ese GBA ID, la persona puede quedarse sólo en tu lista.
function InviteForm({ people, live, person = null, busy, onInvite, onCancel }) {
  const [who, setWho] = useState(person ? person.gbaId || person.name : '');
  const [error, setError] = useState('');
  const [unknown, setUnknown] = useState(false);
  const [role, setRole] = useState(person?.role || 'Producción');
  const [access, setAccess] = useState(person?.access || 'comment');
  async function send(listOnly) {
    const value = who.trim();
    if (!value) return;
    const handle = value.startsWith('@') || live && !listOnly ? `@${value.replace(/^@+/, '').toLocaleLowerCase('es-MX')}` : '';
    const name = value.startsWith('@') ? value.slice(1).replace(/[._-]+/g, ' ').replace(/\b\p{L}/gu, letter => letter.toLocaleUpperCase('es-MX')) : value;
    if (people.some(item => item.id !== person?.id && isLinked(item, live) && !isAway(item) && (handle ? item.gbaId === handle : item.name.toLocaleLowerCase('es-MX') === value.toLocaleLowerCase('es-MX')))) { setError(tr('{name} ya está en esta obra.', { name })); return; }
    const result = await onInvite({ ...(person && { id: person.id }), name, gbaId: handle, role, access, note: person?.note || '', contact: '', status: listOnly ? 'active' : 'invited' }, { listOnly });
    if (result?.error) { setError(tr(result.error)); setUnknown(!person && /No encontramos ese GBA ID/.test(result.error)); } else if (result) onCancel();
  }
  return <form className="ar-invite" onSubmit={event => { event.preventDefault(); send(false); }}>
    <input value={who} autoFocus maxLength={80} autoCapitalize="none" autoCorrect="off" spellCheck={false} aria-label={live ? tr('GBA ID de quien invitas') : tr('GBA ID o nombre')} placeholder={live ? tr('@su GBA ID') : tr('@usuario del GBA ID o su nombre')} onChange={event => { setWho(event.target.value); setError(''); setUnknown(false); }} />
    <select value={role} aria-label={tr('Papel en esta obra')} onChange={event => setRole(event.target.value)}>{COLLABORATOR_ROLES.map(item => <option key={item} value={item}>{tr(item)}</option>)}</select>
    <select value={access} aria-label={tr('Qué puede hacer')} onChange={event => setAccess(event.target.value)}>{Object.entries(ACCESS).map(([id, item]) => <option key={id} value={id}>{tr(item.label)}</option>)}</select>
    <button type="submit" className="ar-primary" disabled={busy || !who.trim()}>{tr('Invitar')}</button>
    <button type="button" className="ar-icon-button" aria-label={tr('Cancelar')} onClick={onCancel}><X size={16} aria-hidden="true" /></button>
    {!person && <p className="sw-access-hint">{tr(ACCESS[access].text)}</p>}
    {error && <p className="ar-invite-error" role="alert">{error} {unknown && <button type="button" className="ar-text-button" disabled={busy} onClick={() => send(true)}>{tr('Anotar sólo en mi lista')}</button>}</p>}
  </form>;
}

function PersonCard({ space, tint, person, people, live, busy, onSave, onInvite, onRemove, onOpenTask, onViewAs }) {
  const [note, setNote] = useState(person.note || '');
  const [error, setError] = useState('');
  useEffect(() => setNote(person.note || ''), [person.note]);
  const done = contributions(space, person.id);
  const [inviting, setInviting] = useState(false);
  const linked = isLinked(person, live), declined = isAway(person), invited = linked && person.status === 'invited';
  const pending = space.tasks.filter(task => !task.done && taskPerson(space, task)?.id === person.id).sort((a, b) => (a.due || '9999').localeCompare(b.due || '9999'));
  const status = !linked ? tr('Sólo en tu lista') : person.status === 'left' ? tr('Salió de la obra') : declined ? tr('No aceptó la invitación') : invited ? tr('Invitación enviada') : '';
  return <li className="sw-person" data-away={invited || declined || undefined} style={{ '--tone': tint.tone, '--on': tint.on }}>
    <div className="sw-person-top"><span className="sw-face" aria-hidden="true">{initials(person.name)}</span><div><strong>{person.name}</strong><small>{[tr(person.role), person.gbaId].filter(Boolean).join(' · ')}</small>{status && <div><span className="sw-status">{status}</span></div>}</div></div>
    <div className="sw-person-body">
      <input className="sw-note" value={note} maxLength={200} aria-label={tr('Qué hace {name}', { name: person.name })} placeholder={tr('¿Qué hace en esta obra?')} onChange={event => setNote(event.target.value)}
        onBlur={() => note.trim() !== (person.note || '') && onSave({ ...person, note: note.trim() }, { quiet: true })} onKeyDown={event => event.key === 'Enter' && event.currentTarget.blur()} />
      {pending.length > 0 && <div><h3>{tr('Lo que le toca')}</h3><ul className="sw-lines" aria-label={tr('Lo que le toca a {name}', { name: person.name })}>{pending.slice(0, 4).map(task => <li key={task.id}><button type="button" className="gh-plain" onClick={() => onOpenTask(task)}>{task.title}</button>{task.due && <small>{deadlineDate(task.due)}</small>}</li>)}{pending.length > 4 && <li><small>{tr('y {n} más', { n: pending.length - 4 })}</small></li>}</ul></div>}
      {done.length > 0 ? <div><h3>{tr('Lo que ha hecho')}</h3><ul className="sw-lines">{done.slice(0, 3).map(item => <li key={item.id}><Check size={14} aria-hidden="true" />{item.text}<small>{relativeTime(item.at)}</small></li>)}</ul></div>
        : (invited || !pending.length) && !declined && <p className="gh-say">{invited ? tr('Verá la obra cuando acepte con su GBA ID.') : tr('Todavía no tiene pendientes en esta obra.')}</p>}
      <div className="sw-pair"><select value={person.role} aria-label={tr('Papel de {name}', { name: person.name })} disabled={busy} onChange={event => onSave({ ...person, role: event.target.value })}>{COLLABORATOR_ROLES.map(item => <option key={item} value={item}>{tr(item)}</option>)}</select>
        {linked && !declined && <select value={person.access || 'view'} aria-label={tr('Acceso de {name}', { name: person.name })} disabled={busy} onChange={event => onSave({ ...person, access: event.target.value })}>{Object.entries(ACCESS).map(([id, item]) => <option key={id} value={id}>{tr(item.label)}</option>)}</select>}</div>
      {linked && !declined && <p className="gh-say">{tr((ACCESS[person.access] || ACCESS.view).text)}</p>}
      {error && <p className="ar-invite-error" role="alert">{error}</p>}
      {inviting && <InviteForm people={people} live={live} person={person} busy={busy} onInvite={onInvite} onCancel={() => setInviting(false)} />}
      <div className="sw-person-acts">
        {linked && !declined && <button type="button" className="gh-link" onClick={() => onViewAs(person)}><Eye size={16} aria-hidden="true" />{tr('Ver como {name}', { name: firstName(person.name) })}</button>}
        {declined && <button type="button" className="gh-link" disabled={busy} onClick={async () => { const result = await onInvite({ ...person, status: 'invited' }, { again: true }); setError(result?.error ? tr(result.error) : ''); }}>{tr('Invitar otra vez')}</button>}
        {!linked && !inviting && <button type="button" className="gh-link" onClick={() => setInviting(true)}><UserPlus size={16} aria-hidden="true" />{tr('Invitar con su GBA ID')}</button>}
        <button type="button" className="gh-link" data-quiet onClick={() => onRemove(person)}>{invited ? tr('Cancelar invitación') : linked && !declined ? tr('Quitar acceso') : tr('Quitar')}</button>
      </div>
    </div>
  </li>;
}

// Colaboradores de una obra: quién es, qué hace, qué ha aportado y qué puede hacer. Sólo ven esta obra, nunca el resto del espacio.
// `live`: cuenta real, con invitaciones por GBA ID. Sin él es la demo: nada se envía y se puede contestar «como» la otra persona.
export function PeopleView({ space, project, live = false, inviting: startInviting = false, busy, onSave, onInvite, onRemove, onOpenTask, onViewAs }) {
  const [inviting, setInviting] = useState(startInviting);
  const { tones, look } = useWorkColors(project);
  const people = space.collaborators.filter(person => person.projectId === project.id)
    .sort((a, b) => Number(isAway(a)) - Number(isAway(b)) || Number(a.status === 'invited') - Number(b.status === 'invited'));
  const here = people.filter(person => person.status === 'active'), waiting = people.filter(person => person.status === 'invited');
  const names = list => new Intl.ListFormat(locale(), { type: 'conjunction' }).format(list.map(person => firstName(person.name)));
  const title = !here.length ? tr('Por ahora {name} la haces tú.', { name: project.title }) : here.length > 3 ? tr('{n} personas hacen {name} contigo.', { n: here.length, name: project.title }) : tr(here.length === 1 ? '{who} hace {name} contigo.' : '{who} hacen {name} contigo.', { who: names(here), name: project.title });
  const sub = waiting.length ? tr(waiting.length === 1 ? 'Falta que {who} acepte tu invitación.' : 'Falta que {who} acepten tu invitación.', { who: names(waiting) }) : here.length ? tr('Cada quien ve sólo esta obra, nunca el resto de tu espacio.') : tr('Invita a quien produce, fotografía, diseña o toca contigo.');
  return <section className="gh ga sw" aria-label={tr('Colaboradores')} {...look}>
    <HomeOpen when={tr('Colaboradores')} title={title} sub={sub} aside={!people.length ? <WorkCover project={project} /> : <div className="sw-faces" aria-hidden="true">{[...here, ...waiting].slice(0, 5).map((person, index) => <span key={person.id} className="sw-face" data-invited={person.status === 'invited' || undefined} style={{ '--tone': tones[index % tones.length].tone, '--on': tones[index % tones.length].on }}>{initials(person.name)}</span>)}</div>}>
      {inviting ? <InviteForm people={people} live={live} busy={busy} onInvite={onInvite} onCancel={() => setInviting(false)} /> : <div className="gh-acts"><button type="button" className="gh-btn" onClick={() => setInviting(true)}><UserPlus size={18} aria-hidden="true" />{people.length ? tr('Invitar') : tr('Invitar a alguien')}</button></div>}
    </HomeOpen>
    {people.length > 0 && <ul className="sw-crew">{people.map((person, index) => <PersonCard key={person.id} space={space} tint={tones[index % tones.length]} person={person} people={people} live={live} busy={busy} onSave={onSave} onInvite={onInvite} onRemove={onRemove} onOpenTask={onOpenTask} onViewAs={onViewAs} />)}</ul>}
    <footer className="sw-foot"><p><Lock size={14} aria-hidden="true" />{live ? tr('Cada colaborador entra con su GBA ID y sólo ve esta obra, nunca el resto de tu espacio. Tiene que aceptar para entrar, y puedes quitarle el acceso cuando quieras.') : tr('Cada colaborador entra con su GBA ID y sólo ve esta obra, nunca el resto de tu espacio. En esta demo las invitaciones no se envían.')}</p></footer>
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
export function SpaceSettings({ space, project, focus, busy, cloud = null, onRestore, onForget, onIdentity, onProfile, onClose, onReopen, onDismiss }) {
  const tabs = [project && ['work', project.title], ['space', tr('Tu espacio')], cloud && ['storage', tr('Almacenamiento')]].filter(Boolean);
  const tabbed = tabs.length > 1;
  const [tab, setTab] = useState(focus === 'storage' && cloud ? 'storage' : project ? 'work' : 'space');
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
    {tabbed && <div className="ar-tabs" role="tablist" aria-label={tr('Configuración')} data-three={tabs.length > 2 || undefined}>{tabs.map(([id, label], index) =>
      <button type="button" key={id} role="tab" id={`ar-tab-${id}`} aria-controls={`ar-panel-${id}`} aria-selected={tab === id} tabIndex={tab === id ? 0 : -1} onClick={event => pick(id, event.currentTarget)}
        onKeyDown={event => { if (['ArrowLeft', 'ArrowRight'].includes(event.key)) { const next = tabs[(index + (event.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length][0]; pick(next, event.currentTarget); document.getElementById(`ar-tab-${next}`)?.focus(); } }}>{label}</button>)}</div>}
    {project && <div role="tabpanel" id="ar-panel-work" aria-labelledby="ar-tab-work" hidden={tab !== 'work'}>
      <IdentityForm project={project} busy={busy} focus={focus} onDirty={value => { dirty.current = value; }} onSave={async (changes, cover) => { if (await onIdentity(changes, cover)) await shut(); }} /></div>}
    {cloud && <div role="tabpanel" id="ar-panel-storage" aria-labelledby="ar-tab-storage" hidden={tab !== 'storage'}>
      {tab === 'storage' && <CloudPanel view={cloud} busy={busy} onRestore={onRestore} onForget={onForget} />}</div>}
    <div role={tabbed ? 'tabpanel' : undefined} id="ar-panel-space" aria-labelledby={tabbed ? 'ar-tab-space' : undefined} hidden={tab !== 'space'}>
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

export function AccountView({ storage = null, name, initialsFrom = '', spaces, onSpace, onBack, onDismiss, security, focus = '', onMessage }) {
  return <Modal title={tr('Tu cuenta')} subtitle={tr('Una sola identidad para todos tus espacios.')} onClose={onDismiss}>
    {onBack && <div className="ar-modal-row"><button type="button" className="ar-text-button" onClick={onBack}><ArrowLeft size={15} aria-hidden="true" />{tr('Volver a la bienvenida')}</button></div>}
    <section className="ar-card ar-account-card"><AccountAvatar name={initialsFrom} size={56} /><div><h2>{name}</h2><p className="ar-muted">{tr('GBA ID. Sin correo ni teléfono: entras con tu PIN.')}</p></div></section>
    {storage}
    {security ? <AccountSecurityPanel security={security} focus={focus} onMessage={onMessage} />
      : <section className="ar-card"><h2>{tr('Seguridad')}</h2><p className="ar-muted">{tr('Tu PIN, tu tarjeta de recuperación y los aparatos donde entras se administran en tu página del GBA ID.')}</p>
        <a className="ar-secondary ar-link-button" href="https://gba.software/id" target="_blank" rel="noopener noreferrer">{tr('Abrir gba.software/id')}<ExternalLink size={14} aria-hidden="true" /></a></section>}
    <section className="ar-card"><LanguageSelect account /></section>
    <section className="ar-card"><h2>{tr('Tus espacios')}</h2><ul className="ar-settings-list">{spaces.map(item => <li key={item.id}>
      <span className="ar-space-line"><SpaceAvatar name={item.avatarName ?? item.name} imageId={item.imageId} size={30} square={item.kind !== 'personal'} />{item.name}<small>{item.category}</small></span>
      <button type="button" className="ar-secondary" onClick={() => onSpace(item.id)}>{tr('Entrar')}</button></li>)}</ul></section>
  </Modal>;
}
