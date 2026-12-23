import React, { useEffect, useMemo, useRef, useState } from 'react';
import SaveNotice from './SaveNotice';
import { Archive, Layers, Lightbulb, Plus, Settings } from 'lucide-react';
import Workspace from '../views/Workspace';
import PersonalSpace from './PersonalSpace';
import EditionCalendar from './EditionCalendar';
import SpacesBar from './SpacesBar';
import IdeaCapture from './IdeaCapture';
import { IdeasView } from './ArtistIdeas';
import ArtistProductionHome from './ArtistProductionHome';
import { AccountView, LibraryView, PeopleView, SpaceSettings } from './ArtistSections';
import { WorkView } from './ArtistTasks';
import ArtistSharedWork from './ArtistSharedWork';
import { PiecesView } from './ArtistPieces';
import { PIECE_TEMPLATES, finishPiece, newPiece, reopenPiece } from './pieceModel.mjs';
import { EditionTabs, SectionBar } from './WorkspaceNavigation';
import { calendarDay } from './calendarModel.mjs';
import { dateFromDay } from './personalModel.mjs';
import { demoPersonalSpaceApi, personalDemoSeed } from './personalSpaceApi';
import { workspaceArtistChoices } from './onboardingModel.mjs';
import { workColor } from './artistDay.mjs';
import { blankArtistSpace, calendarRows, closedProjects, looseIdeas, newIdea, openProjects, carryMoments, conceptChanged, newDecision, seedArtistSpace, versionNumber, upgradeArtistSpace } from './artistModel.mjs';
import { downloadItem } from './artistMedia';
import { useArtistStore } from './artistStore';
import { EMPTY_DOCUMENT, documentMarkdown } from './documentModel';
import './artistSpace.css';
import { useAccountSecurity } from './AccountSecurity.jsx';
import { LANG, locale, tr } from './i18n.mjs';

const SECTIONS = [['home', 'Inicio'], ['work', 'Mi trabajo'], ['library', 'Biblioteca'], ['pieces', 'Piezas'], ['people', 'Colaboradores'], ['calendar', 'Calendario']]; // Se traducen al mostrarse.
const todayIso = () => dateFromDay(calendarDay(new Date()));
const now = () => new Date().toISOString();
const leaving = new Map(); // Guardados pendientes de un espacio que se acaba de cerrar.

// Espacio de un artista independiente. En la demo se guarda en este navegador (IndexedDB) y trae ejemplos; dentro de la
// app (`renderBar`) usa la barra común y se guarda en la cuenta (el almacén lo da `ArtistStoreContext`), y empieza vacío.
export default function ArtistSpace({ artist, name = '', onBack, renderBar = null, samples = !renderBar }) {
  const store = useArtistStore();
  const embedded = Boolean(renderBar);
  // Compartir de verdad necesita la base de datos; por ahora sólo la demo enseña el trabajo en equipo completo.
  const team = store.kind === 'demo';
  const choices = workspaceArtistChoices(artist);
  const legacyKey = `artist-space-1:${choices?.discipline || 'music'}`;
  const storageKey = store.kind === 'account' ? 'artist:main' : `${legacyKey}:shared`;
  const accountName = name || tr('Tu GBA ID');
  const alias = artist?.alias || name;
  const [space, setSpace] = useState(() => samples ? seedArtistSpace({ name: alias, discipline: choices?.discipline }, todayIso()) : blankArtistSpace({ name: alias, discipline: choices?.discipline }));
  const [current, setCurrent] = useState('artist');
  const [screen, setScreen] = useState('productions');
  const [dialog, setDialog] = useState('');
  const [accountFocus, setAccountFocus] = useState('');
  const security = useAccountSecurity({ preview: true });
  const [projectId, setProjectId] = useState(space.projects[0]?.id || '');
  const [section, setSection] = useState('home');
  const [taskId, setTaskId] = useState('');
  const [docId, setDocId] = useState('');
  const [ideasFilter, setIdeasFilter] = useState('all');
  const [inviting, setInviting] = useState(false); // Se llegó a Colaboradores para invitar a alguien.
  const [viewAs, setViewAs] = useState(''); // «Ver como»: la obra con los ojos de un colaborador.
  const [asking, setAsking] = useState(null); // La decisión recién tomada, mientras se ofrece «¿Por qué?».
  const [notice, setNotice] = useState('');
  const [undo, setUndo] = useState(null);
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState(false);
  const [studioOpened, setStudioOpened] = useState(false);
  const [creating, setCreating] = useState(false);
  const latest = useRef(space);
  const revision = useRef(0);
  const queue = useRef(Promise.resolve(true));
  const timer = useRef(null);
  const studentApi = useMemo(() => {
    let storage;
    try { storage = window.localStorage; } catch { /* La demo también funciona en memoria. */ }
    return demoPersonalSpaceApi(storage, 'gba-workspace-personal-demo-5', () => personalDemoSeed(todayIso()));
  }, []);

  async function load() {
    try {
      await leaving.get(storageKey);
      let stored = await store.read(storageKey);
      if (!stored && store.kind === 'demo') {
        const legacyKeys = LANG === 'en' ? [`${legacyKey}:en`, legacyKey] : [legacyKey, `${legacyKey}:en`];
        for (const key of legacyKeys) {
          const legacy = await store.read(key);
          if (!legacy?.profile || !Array.isArray(legacy.projects)) continue;
          try { stored = await store.save(storageKey, { ...legacy, revision: 0 }); }
          catch (error) {
            stored = await store.read(storageKey);
            if (!stored) throw error;
          }
          break;
        }
      }
      let saved = stored?.profile && Array.isArray(stored.projects) ? upgradeArtistSpace(stored, todayIso()) : null;
      // Si otra carga (otra pestaña o el doble arranque de desarrollo) ya guardó la mejora, se usa lo guardado; así la
      // revisión coincide y el primer cambio no choca.
      if (saved && saved !== stored) {
        try { saved.revision = (await store.save(storageKey, saved)).revision; } catch { saved = (await store.read(storageKey)) || saved; }
      }
      if (saved) {
        latest.current = saved; revision.current = saved.revision; setSpace(saved);
        if (!saved.projects.some(project => project.id === projectId)) setProjectId(openProjects(saved)[0]?.id || saved.projects[0]?.id || '');
      }
    } catch (error) { setNotice(store.kind === 'demo' ? tr('Este navegador no deja guardar la demo. Puedes explorarla, pero los cambios no se conservan.') : error.message || tr('No pudimos abrir tu espacio. Intenta de nuevo.')); }
    setReady(true);
  }
  useEffect(() => {
    load();
    return () => {
      // Al salir del espacio, lo que esperaba su pausa se guarda ya; si se vuelve a entrar, la carga lo espera.
      if (!timer.current) return;
      const saving = flush().finally(() => { if (leaving.get(storageKey) === saving) leaving.delete(storageKey); });
      leaving.set(storageKey, saving);
    };
  }, [storageKey]); // eslint-disable-line react-hooks/exhaustive-deps

  // Guarda siempre el estado más reciente, en orden. El texto de los documentos se guarda con una pausa breve.
  function flush(message, attachment) {
    clearTimeout(timer.current); timer.current = null;
    const run = queue.current.then(async () => {
      const saved = await store.save(storageKey, { ...latest.current, revision: revision.current }, attachment);
      revision.current = saved.revision;
      // Un aviso nuevo se lleva el «Deshacer» del anterior; quien quita algo pone el suyo después de guardar.
      if (message) { setNotice(message); setUndo(null); }
      return true;
    }).catch(error => {
      // Otra ventana guardó antes: se trae lo último para no pisarlo.
      if (/otra ventana|otra pestaña/.test(error.message || '')) load();
      setNotice(error.name === 'QuotaExceededError' ? tr('Este navegador se quedó sin espacio. No se guardó el cambio.') : error.message || tr('No pudimos guardar el cambio.'));
      return false;
    });
    queue.current = run;
    return run;
  }
  async function commit(update, message, attachment, { quiet = false } = {}) {
    const before = latest.current;
    const next = typeof update === 'function' ? update(before) : update;
    latest.current = next;
    setSpace(next);
    if (!ready) return true;
    clearTimeout(timer.current);
    if (quiet) { timer.current = setTimeout(() => flush(), 500); return true; }
    setBusy(true);
    try {
      const saved = await flush(message, attachment);
      // Si el archivo no subió, el cambio que lo menciona no se queda en pantalla (ni se guarda después sin su archivo).
      if (!saved && attachment && latest.current === next) { latest.current = before; setSpace(before); }
      return saved;
    } finally { setBusy(false); }
  }
  const patch = (key, id, changes) => current => ({ ...current, [key]: current[key].map(item => item.id === id ? { ...item, ...changes } : item) });

  const open = openProjects(space);
  const closed = closedProjects(space);
  const list = screen === 'closed' ? closed : open;
  const project = list.find(item => item.id === projectId) || list[0];
  const loose = looseIdeas(space);

  function go(nextScreen, nextProject = projectId, nextSection = 'home') {
    setScreen(nextScreen); setProjectId(nextProject); setSection(nextSection); setTaskId(''); setDocId(''); setAsking(null); setViewAs('');
  }
  function openSection(next) { setSection(next); setTaskId(''); setDocId(''); setAsking(null); setViewAs(''); setInviting(false); }

  const spaces = [
    { id: 'artist', kind: 'artist', name: space.profile.alias, category: tr('Artista'), imageId: space.profile.imageId },
    { id: 'student', kind: 'personal', name: tr('Mi espacio'), avatarName: name, category: tr('Estudiante') },
    { id: 'studio', kind: 'studio', name: 'GIMG', category: tr('Estudio') },
  ];
  function switchSpace(id) {
    setCurrent(id);
    if (id === 'studio') setStudioOpened(true);
    setDialog('');
  }

  async function saveIdea(values) {
    let idea;
    try { idea = newIdea(values); } catch (error) { setNotice(error.message); return false; }
    return commit(current => ({ ...current, ideas: [idea, ...current.ideas] }), values.projectId ? tr('Idea guardada en la obra.') : tr('Idea guardada. Está en Ideas, sin obra.'), values.file ? { id: idea.id, file: values.file } : undefined);
  }
  function addTask(values) {
    const task = { id: crypto.randomUUID(), projectId: project.id, title: values.title, due: values.due || '', personId: values.personId || '', notes: '', important: Boolean(values.important), done: false, log: [], updatedAt: now() };
    return commit(current => ({ ...current, tasks: [task, ...current.tasks] }), tr('Pendiente agregado.'));
  }
  const saveTask = (task, options) => commit(patch('tasks', task.id, { ...task, updatedAt: now() }), options?.quiet ? '' : tr('Pendiente guardado.'), undefined, options);
  const toggleTask = task => commit(patch('tasks', task.id, { done: !task.done, updatedAt: now() }), task.done ? tr('Pendiente reabierto.') : tr('Pendiente terminado.'));
  async function saveTaskComments(task, comments, removed) {
    const before = task.comments || [];
    if (await commit(patch('tasks', task.id, { comments }), removed ? tr('Mensaje quitado.') : '', undefined, { quiet: !removed }) && removed)
      setUndo(() => () => commit(patch('tasks', task.id, { comments: before }), tr('Mensaje restaurado.')));
  }
  async function deleteTask(task) {
    setTaskId('');
    const at = latest.current.tasks.findIndex(item => item.id === task.id);
    if (await commit(current => ({ ...current, tasks: current.tasks.filter(item => item.id !== task.id) }), tr('Pendiente quitado.')))
      setUndo(() => () => commit(current => ({ ...current, tasks: [...current.tasks.slice(0, at), task, ...current.tasks.slice(at)] }), tr('Pendiente restaurado.')));
  }
  async function newDocument() {
    const item = { id: crypto.randomUUID(), projectId: project.id, title: '', content: EMPTY_DOCUMENT, updatedAt: now() };
    if (await commit(current => ({ ...current, documents: [item, ...current.documents] }), '')) {
      setSection('library'); setDocId(item.id);
      setTimeout(() => document.querySelector('.ar-desk .gw-personal-doc-title input')?.focus(), 80);
    }
  }
  async function deleteDocument(item) {
    if (!window.confirm(tr('¿Quitar «{title}»?', { title: item.title || tr('Documento sin título') }))) return;
    setDocId('');
    await commit(current => ({ ...current, documents: current.documents.filter(row => row.id !== item.id) }), tr('Documento quitado.'));
  }
  async function saveIdentity(changes, cover) {
    const coverId = cover ? crypto.randomUUID() : undefined;
    const before = project.concept;
    const saved = await commit(patch('projects', project.id, { ...changes, ...(coverId && { coverId }) }), tr('Identidad de la obra guardada.'), cover ? { id: coverId, file: cover } : undefined);
    if (saved && conceptChanged(before, changes.concept)) setAsking({ kind: 'concept', projectId: project.id, before });
    return saved;
  }
  async function chooseVersion(id) {
    const version = latest.current.versions.find(item => item.id === id);
    if (version && await commit(patch('projects', project.id, { currentVersionId: id }), tr('Sigues con esta versión.')))
      setAsking({ kind: 'version', projectId: project.id, version, number: versionNumber(latest.current, version) });
  }
  async function saveDecision(why) {
    const decision = newDecision({ ...asking, why }, now());
    if (decision && await commit(current => ({ ...current, decisions: [decision, ...(current.decisions || [])] }), decision.kind === 'version' ? tr('Decisión guardada. Está en el Inicio de la obra.') : tr('Decisión guardada.'))) setAsking(null);
  }
  const editDecision = (decision, why) => commit(patch('decisions', decision.id, { why }), tr('Decisión guardada.'));
  async function removeDecision(decision) {
    if (await commit(current => ({ ...current, decisions: current.decisions.filter(item => item.id !== decision.id) }), tr('Decisión quitada.')))
      setUndo(() => () => commit(current => ({ ...current, decisions: [...(current.decisions || []), decision] }), tr('Decisión restaurada.')));
  }
  async function saveComments(version, comments, removed) {
    const before = version.comments || [];
    if (await commit(patch('versions', version.id, { comments }), removed ? tr('Comentario quitado.') : '', undefined, { quiet: !removed }) && removed)
      setUndo(() => () => commit(patch('versions', version.id, { comments: before }), tr('Comentario restaurado.')));
  }
  // Sube una versión nueva a la obra. Una canción casi siempre conserva su forma: hereda los momentos de la que seguía.
  async function addVersion(note, file, by = '') {
    const mine = latest.current.versions.filter(item => item.projectId === project.id).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const previous = mine.find(item => item.id === project.currentVersionId) || mine[0];
    const moments = String(file.type).startsWith('audio/') && previous?.moments?.length ? carryMoments(previous.moments) : undefined;
    const version = { id: crypto.randomUUID(), projectId: project.id, note, by, file: { name: file.name, size: file.size, type: file.type }, createdAt: now(), ...(moments && { moments }) };
    const saved = await commit(current => ({ ...current, versions: [version, ...current.versions] }), by ? tr('Versión guardada.') : moments ? tr('Versión guardada con los momentos de la anterior. Escribe qué cambió.') : tr('Versión guardada. Escribe qué cambió.'), { id: version.id, file });
    // Con cuál seguir lo decide el artista: la de un colaborador no cambia la elegida.
    if (saved && !by) commit(patch('projects', project.id, { currentVersionId: version.id }), '', undefined, { quiet: true });
    return saved;
  }
  function changeDocument(item, changes) {
    // Abrir un documento no cuenta como escribir: sólo se guarda si cambia el título o el texto.
    const stored = latest.current.documents.find(row => row.id === item.id);
    const edited = stored && (('title' in changes && changes.title !== stored.title) || ('content' in changes && documentMarkdown(changes.content) !== documentMarkdown(stored.content)));
    if (edited) commit(patch('documents', item.id, { ...changes, updatedAt: now() }), '', undefined, { quiet: true });
  }
  async function answerInvite(person, status) {
    await commit(patch('collaborators', person.id, { status }), status === 'active' ? tr('{name} ya está en la obra.', { name: person.name }) : tr('{name} no aceptó la invitación.', { name: person.name }));
  }
  async function createProject(event) {
    event.preventDefault();
    const title = new FormData(event.currentTarget).get('title').trim();
    if (!title) return;
    const item = { id: crypto.randomUUID(), title, format: 'Otra', accent: 'tinta', palette: [], concept: '', resumeNote: '', createdAt: now() };
    if (await commit(current => ({ ...current, projects: [...current.projects, item] }), tr('Producción creada.'))) { setCreating(false); go('productions', item.id); }
  }
  async function download(item) { try { await downloadItem(item, store); } catch (error) { setNotice(error.message); } }
  const assignIdea = (idea, target) => commit(patch('ideas', idea.id, { projectIds: target ? [target] : [], updatedAt: now() }),
    target ? tr('Idea llevada a «{title}».', { title: space.projects.find(item => item.id === target)?.title }) : tr('La idea quedó sin obra.'));
  async function removeIdea(idea) {
    const at = latest.current.ideas.findIndex(item => item.id === idea.id);
    if (await commit(current => ({ ...current, ideas: current.ideas.filter(item => item.id !== idea.id) }), tr('Idea quitada.')))
      setUndo(() => () => commit(current => ({ ...current, ideas: [...current.ideas.slice(0, at), idea, ...current.ideas.slice(at)] }), tr('Idea restaurada.')));
  }
  // Piezas: se les da forma en Ultramar y vuelven listas. En la demo, Ultramar no se abre.
  const pieceName = piece => tr(PIECE_TEMPLATES[piece.template].name);
  async function createPiece(template) {
    const piece = newPiece(project.id, template, now());
    return commit(current => ({ ...current, pieces: [piece, ...(current.pieces || [])] }), '');
  }
  const finishPieceNow = piece => commit(patch('pieces', piece.id, finishPiece(piece, now())), tr('Pieza lista: «{title}».', { title: pieceName(piece) }));
  const reopenPieceNow = piece => commit(patch('pieces', piece.id, reopenPiece(piece, now())), tr('De vuelta en Ultramar: «{title}».', { title: pieceName(piece) }));
  async function removePiece(piece) {
    const at = latest.current.pieces.findIndex(item => item.id === piece.id);
    if (await commit(current => ({ ...current, pieces: current.pieces.filter(item => item.id !== piece.id) }), tr('Pieza quitada.')))
      setUndo(() => () => commit(current => ({ ...current, pieces: [...current.pieces.slice(0, at), piece, ...current.pieces.slice(at)] }), tr('Pieza restaurada.')));
  }
  const recordIdea = projectId => window.dispatchEvent(new CustomEvent('ar-idea', { detail: { voice: true, projectId } }));

  const nav = current === 'artist' ? [
    { id: 'productions', label: tr('Producciones'), icon: Layers, current: screen === 'productions', action: () => go('productions', open.some(item => item.id === projectId) ? projectId : open[0]?.id) },
    { id: 'ideas', label: tr('Ideas'), icon: Lightbulb, count: loose.length, current: screen === 'ideas', action: () => { setIdeasFilter('all'); go('ideas'); } },
    { id: 'closed', label: tr('Cerradas'), icon: Archive, count: closed.length, current: screen === 'closed', action: () => go('closed', closed[0]?.id) },
  ] : [];
  const notices = [{ id: 'gimg', space: 'GIMG', text: tr('Tienes una corrección nueva en «Ensayo de portada».') }];
  // Avisos de seguridad del GBA ID: revisar una solicitud abre «Tu cuenta» en ella; «No fui yo» en un aparato que ya
  // entró cierra su sesión y lleva a hacer una tarjeta nueva, por si alguien conoce tu PIN.
  function onSecurity(item, outcome) {
    if (outcome === 'review') { setAccountFocus(item.id); setDialog('account'); return; }
    if (outcome === 'error') { setNotice(tr('No pudimos completar la operación. Intenta de nuevo.')); return; }
    if (item.kind === 'approval') { setNotice(tr('Rechazado. Ese aparato no entró.')); return; }
    setNotice(tr('Cerramos la sesión en {device}. Haz una tarjeta nueva por si alguien conoce tu PIN.', { device: item.label }));
    setAccountFocus('card'); setDialog('account');
  }
  const accountEntries = [{ id: 'account', label: tr('Tu GBA ID y seguridad') }, { id: 'spaces', label: tr('Tus espacios') }];

  return <div className="gw gw-editions gw-artist" style={{ '--artist-accent': workColor(project) }}>
    {embedded ? renderBar(nav, { refreshing: !ready, onRefresh: () => { setReady(false); load(); } }) : <>
    <SpacesBar spaces={spaces} currentSpace={current} onSpace={switchSpace} nav={nav} notices={notices} refreshing={!ready} security={security} onSecurity={onSecurity}
      account={{ name: name || space.profile.alias || accountName, initialsFrom: name || space.profile.alias, entries: accountEntries }} onRefresh={() => { setReady(false); load(); }}
      onAccount={() => { setAccountFocus(''); setDialog('account'); }} />

    <div hidden={current !== 'student'} className="ar-embedded"><PersonalSpace key="student" api={studentApi} previewMode profile="student" name={name} /></div>
    {studioOpened && <div hidden={current !== 'studio'} className="ar-embedded ar-embedded-studio"><Workspace previewMode embeddedPreview teamOnlyPreview previewAccountName={accountName} /></div>}
    </>}

    {dialog === 'account' && <AccountView name={name || space.profile.alias || accountName} initialsFrom={name || space.profile.alias} spaces={spaces} onSpace={id => { switchSpace(id); if (id === 'artist') setScreen('productions'); }} onBack={onBack} onDismiss={() => setDialog('')}
      security={security} focus={accountFocus} onMessage={setNotice} />}
    {current === 'artist' && <>
      {screen === 'ideas' && <IdeasView key={ideasFilter} space={space} projects={open} busy={busy} initialFilter={ideasFilter} onSave={saveIdea} onAssign={assignIdea}
        onRemove={removeIdea} onDownload={download} onVoice={recordIdea} />}
      {(dialog === 'settings' || dialog.startsWith('work:')) && <SpaceSettings space={space} project={['productions', 'closed'].includes(screen) ? project : null} focus={dialog.slice(5) && dialog.startsWith('work:') ? dialog.slice(5) : ''} onIdentity={saveIdentity} busy={busy} onDismiss={() => setDialog('')}
        onProfile={(changes, image) => { const imageId = image ? crypto.randomUUID() : undefined; return commit(current => ({ ...current, profile: { ...current.profile, ...changes, ...(imageId && { imageId }) } }), tr('Ajustes guardados.'), image ? { id: imageId, file: image } : undefined); }}
        onClose={item => commit(patch('projects', item.id, { closedAt: now() }), tr('«{title}» pasó a Cerradas.', { title: item.title }))}
        onReopen={item => commit(patch('projects', item.id, { closedAt: null }), tr('«{title}» volvió a Producciones.', { title: item.title }))} />}

      {['productions', 'closed'].includes(screen) && (project ? <>
        <EditionTabs projects={list} selectedId={project.id} closed={screen === 'closed'} busy={false} label={tr(screen === 'closed' ? 'Cerradas' : 'Producciones')} listLabel={tr(screen === 'closed' ? 'Producciones cerradas' : 'Producciones en trabajo')} onSelect={id => go(screen, id, section)}
          onAdd={screen === 'productions' ? () => setCreating(value => !value) : undefined} adding={creating} />
        {creating && <form className="ar-create" onSubmit={createProject}><label htmlFor="ar-new-production">{tr('Nombre de la producción')}</label>
          <input id="ar-new-production" name="title" maxLength={100} autoFocus required placeholder={tr('Próximo sencillo')} />
          <button type="button" className="ar-secondary" onClick={() => setCreating(false)}>{tr('Cancelar')}</button><button type="submit" className="ar-primary" disabled={busy}>{tr('Crear')}</button></form>}
        <SectionBar label={tr('Secciones de la producción')} sections={SECTIONS.map(([id, label]) => [id, tr(label)])} current={section} onSelect={openSection} onSettings={() => setDialog('settings')} />
        <main className="ar-main" data-home={section === 'home' || undefined} id="workspace-edition-panel" role="tabpanel" aria-labelledby={`workspace-edition-${project.id}`}>
          {screen === 'closed' && <p className="ar-closed-banner">{tr('Producción cerrada')} {project.closedAt && tr('el {date}', { date: new Date(project.closedAt).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }) })}. {tr('Todo su material sigue aquí.')}
            <button type="button" className="ar-text-button" onClick={() => commit(patch('projects', project.id, { closedAt: null }), tr('«{title}» volvió a Producciones.', { title: project.title })).then(() => go('productions', project.id))}>{tr('Reabrir')}</button></p>}
          {section === 'home' && <ArtistProductionHome space={space} project={project} busy={busy}
            asking={asking?.kind === 'concept' && asking.projectId === project.id ? asking : null} onDecision={saveDecision} onSkipDecision={() => setAsking(null)} onEditDecision={editDecision} onRemoveDecision={removeDecision}
            onLayout={next => commit(current => ({ ...current, homeLayout: next }), '', undefined, { quiet: true })}
            onEdit={focus => setDialog(`work:${focus || ''}`)} onNote={note => commit(patch('projects', project.id, { resumeNote: note }), tr('Nota guardada.'))}
            onToggleTask={toggleTask} onSection={openSection} onOpenTask={task => { setSection('work'); setTaskId(task.id); }}
            onOpenDocument={item => { setSection('library'); setDocId(item.id); }} onNewDocument={newDocument}
            onCapture={() => document.querySelector('.ar-idea-button')?.click()} onAssign={assignIdea} onComments={saveComments} onOpenIdeas={filter => { setIdeasFilter(filter || 'all'); go('ideas'); }} />}
          {section === 'work' && <WorkView key={project.id} space={space} project={project} team={team} taskId={taskId} busy={busy} onAdd={addTask} onSave={saveTask} onDelete={deleteTask} onToggle={toggleTask}
            onComments={saveTaskComments} onInvite={() => { openSection('people'); setInviting(true); }} />}
          {section === 'library' && <LibraryView space={space} project={project} busy={busy} docId={docId} onOpenDocument={item => setDocId(item.id)} onNewDocument={newDocument}
              onDeleteDocument={deleteDocument} onDocumentChange={changeDocument}
              onDownload={download}
              onChooseVersion={chooseVersion} asking={asking?.kind === 'version' && asking.projectId === project.id ? asking : null} onDecision={saveDecision} onSkipDecision={() => setAsking(null)}
              onVersionNote={(version, note) => commit(patch('versions', version.id, { note }), '', undefined, { quiet: true })}
              onMoments={async (version, moments, removed) => {
                const before = version.moments || [];
                if (await commit(patch('versions', version.id, { moments }), removed ? tr('Momento quitado.') : '', undefined, { quiet: !removed }) && removed)
                  setUndo(() => () => commit(patch('versions', version.id, { moments: before }), tr('Momento restaurado.')));
              }}
              onComments={saveComments}
              onAddVersion={addVersion} />}
          {section === 'pieces' && <PiecesView space={space} project={project} busy={busy} onCreate={createPiece} onFinish={finishPieceNow} onReopen={reopenPieceNow} onRemove={removePiece}
            onOpenUltramar={() => setNotice(tr('En la demo, Ultramar no se abre: así se verá cuando esté conectado.'))} />}
          {section === 'people' && viewAs && <ArtistSharedWork key={viewAs} space={space} personId={viewAs} busy={busy} onBack={() => setViewAs('')} onAnswer={status => answerInvite(space.collaborators.find(person => person.id === viewAs), status)}
            onToggle={toggleTask} onTaskComments={saveTaskComments} onVersionComments={saveComments} onDocumentChange={changeDocument} onAddVersion={file => addVersion('', file, viewAs)} />}
          {section === 'people' && !viewAs && <PeopleView key={project.id} space={space} project={project} team={team} inviting={inviting} busy={busy} onOpenTask={task => { setSection('work'); setTaskId(task.id); }} onViewAs={person => { setViewAs(person.id); window.scrollTo?.({ top: 0 }); }}
            onSave={(person, options) => commit(patch('collaborators', person.id, person), options?.quiet ? '' : tr('Cambio guardado.'), undefined, options)}
            onInvite={person => commit(current => ({ ...current, collaborators: [...current.collaborators, { ...person, id: crypto.randomUUID(), projectId: project.id }] }), team ? tr('Invitación lista para {name}.', { name: person.name }) : tr('{name} ya está en la lista.', { name: person.name }))}
            onRemove={async person => {
              const at = latest.current.collaborators.findIndex(item => item.id === person.id);
              if (await commit(current => ({ ...current, collaborators: current.collaborators.filter(item => item.id !== person.id) }), !team ? tr('{name} ya no está en la lista.', { name: person.name }) : person.status === 'invited' ? tr('Invitación cancelada.') : tr('{name} ya no tiene acceso.', { name: person.name })))
                setUndo(() => () => commit(current => ({ ...current, collaborators: [...current.collaborators.slice(0, at), person, ...current.collaborators.slice(at)] }), tr('Acceso restaurado.')));
            }} />}
          {section === 'calendar' && <EditionCalendar key={project.id} actorId="artist" project={project} data={calendarRows(space, project.id)} permissions={{}} personal
            onPick={task => { setSection('work'); setTaskId(task.id); }} />}
        </main>
      </> : <main className="ar-main ar-first">{screen === 'closed' ? <div className="ar-empty"><p>{tr('No tienes producciones cerradas.')}</p><button type="button" className="ar-secondary" onClick={() => setDialog('settings')}><Settings size={15} aria-hidden="true" />{tr('Ajustes del espacio')}</button></div>
        : !ready ? <p className="ar-empty" role="status">{tr('Abriendo tu espacio creativo…')}</p>
        : <section className="ar-card ar-first-card"><h2>{tr('Crea tu primera producción')}</h2>
          <p className="ar-muted">{tr('Un álbum, un sencillo, un videoclip, una serie de fotos o lo que estés creando. Cada producción guarda su identidad, tus pendientes, tus versiones y quién colabora.')}</p>
          {creating ? <form className="ar-create ar-create-first" onSubmit={createProject}><label htmlFor="ar-new-production">{tr('Nombre de la producción')}</label>
            <input id="ar-new-production" name="title" maxLength={100} autoFocus required placeholder={tr('Próximo sencillo')} />
            <button type="button" className="ar-secondary" onClick={() => setCreating(false)}>{tr('Cancelar')}</button><button type="submit" className="ar-primary" disabled={busy}>{tr('Crear')}</button></form>
            : <div className="gw-actions"><button type="button" className="ar-primary" onClick={() => setCreating(true)}><Plus size={16} aria-hidden="true" />{tr('Nueva producción')}</button>
              <button type="button" className="ar-secondary" onClick={() => setDialog('settings')}><Settings size={15} aria-hidden="true" />{tr('Ajustes del espacio')}</button></div>}
        </section>}</main>)}

      <SaveNotice message={notice} action={undo ? { label: tr('Deshacer'), run: () => { const run = undo; setUndo(null); run(); } } : undefined} onDismiss={() => { setNotice(''); setUndo(null); }} />
      {!viewAs && <IdeaCapture projects={open} currentProjectId={screen === 'productions' ? project?.id : ''} busy={busy} onSave={saveIdea} looseCount={loose.length} onOpenIdeas={() => go('ideas')} />}
    </>}
  </div>;
}
