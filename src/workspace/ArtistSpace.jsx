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
import { MentisStart } from './HomeKit.jsx';
import { AccountView, LibraryView, PeopleView, SpaceSettings } from './ArtistSections';
import { WorkView } from './ArtistTasks';
import ArtistSharedWork from './ArtistSharedWork';
import { PiecesView } from './ArtistPieces';
import { PIECE_TEMPLATES, finishPiece, newPiece, reopenPiece } from './pieceModel.mjs';
import { usePieceLinks } from './usePieceLinks.js';
import { CloudMeter, useAccountCloud } from './CloudStorage';
import { CLOUD_NAME, changeDesign, cloudPiece, demoCloudView, discard, discardDocument, forget, inWork, isCloudPiece, keepMine, restore, restoreToSpace, seedCloud, useNewer as takeNewer } from './cloudModel.mjs';
import { EditionTabs, SectionBar } from './WorkspaceNavigation';
import { calendarDay } from './calendarModel.mjs';
import { dateFromDay } from './personalModel.mjs';
import { demoPersonalSpaceApi, personalDemoSeed } from './personalSpaceApi';
import { workspaceArtistChoices } from './onboardingModel.mjs';
import { workColor } from './artistDay.mjs';
import { freshPalette, blankArtistSpace, calendarRows, closedProjects, looseIdeas, newIdea, openProjects, carryMoments, conceptChanged, newDecision, seedArtistSpace, versionNumber, upgradeArtistSpace } from './artistModel.mjs';
import { documentsFromOutside, mergeArtistSpace, same } from './artistMerge.mjs';
import { isLinked } from './artistTeam.mjs';
import { downloadItem } from './artistMedia';
import { useArtistStore } from './artistStore';
import { EMPTY_DOCUMENT, documentMarkdown } from './documentModel';
import './artistSpace.css';
import { useAccountSecurity } from './AccountSecurity.jsx';
import { lightPhoto } from './mediaUpload.js';
import { LANG, locale, tr } from './i18n.mjs';
import { BRAND } from './brand.mjs';
import { artistHere, setMentisHere } from './mentisHere.mjs';
import { useArrival } from './motion.mjs';

const SECTIONS = [['home', 'Inicio'], ['work', 'Mi trabajo'], ['library', 'Biblioteca'], ['pieces', 'Piezas'], ['people', 'Colaboradores'], ['calendar', 'Calendario']]; // Se traducen al mostrarse.
const todayIso = () => dateFromDay(calendarDay(new Date()));
const now = () => new Date().toISOString();
const changedElsewhere = error => error.code === '40001' || /otra ventana|otra pestaña/.test(error.message || '');
const leaving = new Map(); // Guardados pendientes de un espacio que se acaba de cerrar.

// Espacio de un artista independiente. En la demo se guarda en este navegador (IndexedDB) y trae ejemplos; dentro de la
// app (`renderBar`) usa la barra común y se guarda en la cuenta (el almacén lo da `ArtistStoreContext`), y empieza vacío.
// `target`: a dónde ir al llegar desde un aviso ({ projectId, itemId, kind }).
export default function ArtistSpace({ artist, name = '', onBack, renderBar = null, samples = !renderBar, target = null }) {
  const store = useArtistStore();
  const embedded = Boolean(renderBar);
  const live = store.kind === 'account'; // Invitaciones de verdad. En la demo nada se envía y «Ver como» deja actuar por la otra persona.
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
  // La nube de GBA. En la demo vive en el espacio (con diseños de Ultramar de ejemplo); en la cuenta, el uso y la papelera
  // los lleva la base: lo que se quita al guardar pasa solo a la papelera. `storage` es lo que se muestra en los dos casos.
  const [firstCloud] = useState(() => seedCloud());
  const cloudOf = current => current.cloud || firstCloud;
  const cloud = !live && samples ? cloudOf(space) : null;
  const account = useAccountCloud(live ? store : null, { moment: ready && (dialog || 'space'), onMessage: setNotice,
    place: (row, saved) => commit(current => restoreToSpace(current, row.id, saved), '') });
  const ultramar = usePieceLinks(store.pieces, { watching: ready && section === 'pieces', onProblem: setNotice });
  const storage = live ? account.view : cloud && demoCloudView(space, cloud);
  const revision = useRef(0);
  const base = useRef(space); // Lo último que coincidía con lo guardado: con esto se junta lo que hizo alguien más.
  const [stamps, setStamps] = useState({}); // Documentos que cambiaron desde fuera: su editor se vuelve a leer.
  const queue = useRef(Promise.resolve(true));
  const timer = useRef(null);
  const studentApi = useMemo(() => {
    let storage;
    try { storage = window.localStorage; } catch { /* La demo también funciona en memoria. */ }
    return demoPersonalSpaceApi(storage, 'gba-workspace-personal-demo-7', () => personalDemoSeed(todayIso()));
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
        latest.current = saved; base.current = saved; revision.current = saved.revision; setSpace(saved);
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
      for (let tries = 0; ; tries += 1) {
        const sent = latest.current;
        try {
          const saved = await store.save(storageKey, { ...sent, revision: revision.current }, attachment);
          revision.current = saved.revision; base.current = sent;
          break;
        } catch (error) {
          // Otra ventana o un colaborador guardó antes: se junta con lo tuyo y se vuelve a intentar.
          if (!changedElsewhere(error) || tries >= 4) throw error;
          await pull();
        }
      }
      // Un aviso nuevo se lleva el «Deshacer» del anterior; quien quita algo pone el suyo después de guardar.
      if (message) { setNotice(message); setUndo(null); }
      return true;
    }).catch(error => {
      setNotice(error.name === 'QuotaExceededError' ? tr('Este navegador se quedó sin espacio. No se guardó el cambio.') : error.message || tr('No pudimos guardar el cambio.'));
      return false;
    });
    queue.current = run;
    return run;
  }
  // Trae lo último guardado y le pone encima lo que aquí todavía no se guarda.
  async function pull() {
    const theirs = await store.read(storageKey);
    if (!theirs?.profile || theirs.revision === revision.current) return;
    const mine = latest.current, merged = mergeArtistSpace(base.current, mine, theirs);
    const outside = documentsFromOutside(mine, merged);
    base.current = theirs; revision.current = theirs.revision; latest.current = merged; setSpace(merged);
    if (outside.length) setStamps(current => ({ ...current, ...Object.fromEntries(outside.map(id => [id, (current[id] || 0) + 1])) }));
  }
  // Lo que hacen los demás llega solo: al volver a la ventana y, si la obra se comparte, cada pocos segundos.
  const sharing = live && space.collaborators.some(person => person.shared && ['invited', 'active'].includes(person.status));
  async function sync() {
    if (document.hidden || timer.current) return;
    if (!same(latest.current, base.current)) { await flush(); return; } // Algo no alcanzó a guardarse (sin conexión): se intenta otra vez.
    queue.current = queue.current.then(async () => { if (await store.revision(storageKey) !== revision.current) await pull(); return true; }).catch(() => true);
  }
  const syncing = useRef(sync); syncing.current = sync;
  useEffect(() => {
    if (!live || !ready) return undefined;
    const run = () => void syncing.current();
    const every = sharing ? setInterval(run, 8000) : null;
    window.addEventListener('focus', run); document.addEventListener('visibilitychange', run);
    return () => { clearInterval(every); window.removeEventListener('focus', run); document.removeEventListener('visibilitychange', run); };
  }, [live, ready, sharing, storageKey]);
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
  // Mentis sabe qué obra tienes abierta (y sólo la usa si se lo permitiste).
  const here = current === 'artist' && ['productions', 'closed'].includes(screen) ? project : null;
  useEffect(() => { setMentisHere('artist', current === 'artist' ? artistHere(space, here, tr) : undefined); }, [space, here, current]);
  useEffect(() => () => setMentisHere('artist', undefined), []);
  const loose = looseIdeas(space);

  function go(nextScreen, nextProject = projectId, nextSection = 'home') {
    setScreen(nextScreen); setProjectId(nextProject); setSection(nextSection); setTaskId(''); setDocId(''); setAsking(null); setViewAs('');
  }
  function openSection(next) { setSection(next); setTaskId(''); setDocId(''); setAsking(null); setViewAs(''); setInviting(false); }

  const spaces = [
    { id: 'artist', kind: 'artist', name: space.profile.alias, category: tr('Artista'), imageId: space.profile.imageId },
    { id: 'student', kind: 'personal', name: tr('Mi espacio'), avatarName: name, category: tr('Mi día a día') },
    { id: 'studio', kind: 'studio', name: 'GIMG', category: tr('Estudio') },
  ];
  function switchSpace(id) {
    setCurrent(id);
    if (id === 'studio') setStudioOpened(true);
    setDialog('');
  }

  async function saveIdea(input) {
    const values = input.file ? { ...input, file: await lightPhoto(input.file) } : input;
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
    const saved = await commit(patch('tasks', task.id, { comments }), removed ? tr('Mensaje quitado.') : '', undefined, { quiet: !removed });
    if (saved && removed) setUndo(() => () => commit(patch('tasks', task.id, { comments: before }), tr('Mensaje restaurado.')));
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
      setTimeout(() => document.querySelector('.ar-desk .gw-personal-doc-title textarea')?.focus(), 80);
    }
  }
  async function deleteDocument(item) {
    if (cloud) { // Con papelera no hace falta preguntar: se puede deshacer y espera 30 días.
      setDocId('');
      const row = discardDocument(item, now());
      if (await commit(current => ({ ...current, documents: current.documents.filter(doc => doc.id !== item.id), cloud: discard(cloudOf(current), row) }), tr('«{title}» está en la papelera.', { title: row.name })))
        setUndo(() => () => restoreRow(row));
      return;
    }
    const title = item.title || tr('Documento sin título');
    if (!storage && !window.confirm(tr('¿Quitar «{title}»?', { title }))) return;
    setDocId('');
    const at = latest.current.documents.findIndex(row => row.id === item.id);
    if (await commit(current => ({ ...current, documents: current.documents.filter(row => row.id !== item.id) }), storage ? tr('«{title}» está en la papelera.', { title }) : tr('Documento quitado.')))
      setUndo(() => () => commit(current => ({ ...current, documents: [...current.documents.slice(0, at), item, ...current.documents.slice(at)] }), tr('«{title}» volvió a su lugar.', { title })));
  }
  async function saveIdentity(changes, original) {
    const cover = original && await lightPhoto(original, 2000);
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
  // Invitar. En la cuenta, el servidor busca el GBA ID, avisa a la persona y la anota en la obra.
  async function invitePerson(person, { listOnly = false, again = false } = {}) {
    if (!live || listOnly) {
      if (again) return commit(patch('collaborators', person.id, { status: 'invited' }), tr('Invitación lista para {name}.', { name: person.name }));
      return commit(current => ({ ...current, collaborators: [...current.collaborators, { ...person, id: crypto.randomUUID(), projectId: project.id }] }), listOnly ? tr('{name} ya está en tu lista.', { name: person.name }) : tr('Invitación lista para {name}.', { name: person.name }));
    }
    setBusy(true);
    try {
      if (!await flush()) return false;
      const sent = await store.invite(storageKey, { projectId: project.id, gbaId: person.gbaId, role: person.role, access: person.access || 'view', personId: person.id || null });
      if (sent.error) return sent;
      await (queue.current = queue.current.then(pull).then(() => true).catch(() => true));
      setNotice(sent.can_enter ? tr('Invitación enviada a {name}.', { name: sent.person.name }) : tr('Invitación enviada. {name} la verá cuando tenga acceso a {app}.', { name: sent.person.name, app: BRAND.name })); setUndo(null);
      return true;
    } catch (error) { return { error: error.message || tr('No pudimos enviar la invitación. Intenta de nuevo.') }; } finally { setBusy(false); }
  }
  // Llegar desde un aviso: a la obra, y en ella a lo que cambió.
  useEffect(() => {
    if (!ready || !target?.projectId) return;
    const item = latest.current.projects.find(row => row.id === target.projectId);
    if (!item) return;
    go(item.closedAt ? 'closed' : 'productions', item.id, ['task', 'done', 'message'].includes(target.kind) ? 'work' : ['version', 'comment'].includes(target.kind) ? 'library' : 'people');
    if (['task', 'done', 'message'].includes(target.kind)) setTaskId(target.itemId);
    void syncing.current();
  }, [target, ready]);
  async function createProject(event) {
    event.preventDefault();
    const title = new FormData(event.currentTarget).get('title').trim();
    if (!title) return;
    const item = { id: crypto.randomUUID(), title, format: 'Otra', accent: 'tinta', palette: freshPalette(latest.current.projects), concept: '', resumeNote: '', createdAt: now() };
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
  // Piezas: se les da forma en Ultramar. Primero viajan los datos; si eso falla, la obra no dice que la pieza está allá.
  const pieceName = piece => isCloudPiece(piece) ? piece.picture.title : tr(PIECE_TEMPLATES[piece.template].name);
  async function createPiece(template, { open: opening = true } = {}) {
    const piece = newPiece(project.id, template, now());
    const sent = ultramar.enabled ? await ultramar.send(space, project, piece, opening) : { url: '', opened: false };
    if (!sent) return null;
    return await commit(current => ({ ...current, pieces: [piece, ...(current.pieces || [])] }), '') ? sent : null;
  }
  async function openPiece(piece) {
    if (!ultramar.enabled) { setNotice(tr('En la demo, Ultramar no se abre: así se verá cuando esté conectado.')); return; }
    const sent = await ultramar.send(space, project, piece, true);
    if (sent && !sent.opened) setNotice(tr('Tu navegador no dejó abrir la pestaña. Permite las ventanas de Grana e intenta de nuevo.'));
  }
  const finishPieceNow = piece => commit(patch('pieces', piece.id, finishPiece(piece, now())), tr('Pieza lista: «{title}».', { title: pieceName(piece) }));
  const reopenPieceNow = piece => commit(patch('pieces', piece.id, reopenPiece(piece, now())), tr('De vuelta en Ultramar: «{title}».', { title: pieceName(piece) }));
  async function removePiece(piece) {
    const at = latest.current.pieces.findIndex(item => item.id === piece.id);
    if (await commit(current => ({ ...current, pieces: current.pieces.filter(item => item.id !== piece.id) }), isCloudPiece(piece) ? tr('Quitada de la obra. Sigue en {cloud}.', { cloud: CLOUD_NAME }) : tr('Pieza quitada.')))
      setUndo(() => () => commit(current => ({ ...current, pieces: [...current.pieces.slice(0, at), piece, ...current.pieces.slice(at)] }), tr('Pieza restaurada.')));
  }
  const restoreRow = row => commit(current => restore(current, cloudOf(current), row.id), row.kind === 'design' ? tr('«{title}» volvió a Ultramar.', { title: row.name }) : tr('«{title}» volvió a su lugar.', { title: row.name }));
  const forgetRows = ids => commit(current => ({ ...current, cloud: forget(cloudOf(current), ids) }), tr(ids.length === 1 ? 'Borrado para siempre.' : 'Papelera vacía.'));
  const cloudActions = {
    bring: ids => commit(current => {
      const chosen = cloudOf(current).designs.filter(design => ids.includes(design.id) && !inWork(current, project.id, design.id));
      return { ...current, pieces: [...chosen.map(design => cloudPiece(project.id, design, now())), ...(current.pieces || [])] };
    }, tr(ids.length === 1 ? '1 diseño agregado a la obra.' : '{n} diseños agregados a la obra.', { n: ids.length })),
    use: (piece, design) => commit(patch('pieces', piece.id, takeNewer(piece, design, now())), tr('Versión actualizada: «{title}».', { title: design.title })),
    keep: (piece, design) => commit(patch('pieces', piece.id, keepMine(piece, design)), tr('La obra se queda con la tuya. Guardado.')),
    change: piece => commit(current => ({ ...current, cloud: changeDesign(cloudOf(current), piece.cloudId, now()) }), tr('Listo: hicimos como si la hubieras cambiado en Ultramar.')),
  };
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

  const stage = useRef(null);
  useArrival(stage, `${screen}:${project?.id}:${section}:${viewAs}`, { deep: true });
  return <div className="gw gw-editions gw-artist" style={{ '--artist-accent': workColor(project) }}>
    {embedded ? renderBar(nav, { refreshing: !ready, onRefresh: () => { setReady(false); load(); } }) : <>
    <SpacesBar spaces={spaces} currentSpace={current} onSpace={switchSpace} nav={nav} notices={notices} refreshing={!ready} security={security} onSecurity={onSecurity}
      account={{ name: name || space.profile.alias || accountName, initialsFrom: name || space.profile.alias, entries: accountEntries }} onRefresh={() => { setReady(false); load(); }}
      onAccount={() => { setAccountFocus(''); setDialog('account'); }} />

    <div hidden={current !== 'student'} className="ar-embedded"><PersonalSpace key="student" api={studentApi} previewMode profile="student" name={name} /></div>
    {studioOpened && <div hidden={current !== 'studio'} className="ar-embedded ar-embedded-studio"><Workspace previewMode embeddedPreview teamOnlyPreview previewAccountName={accountName} /></div>}
    </>}

    {dialog === 'account' && <AccountView name={name || space.profile.alias || accountName} initialsFrom={name || space.profile.alias} spaces={spaces} onSpace={id => { switchSpace(id); if (id === 'artist') setScreen('productions'); }} onBack={onBack} onDismiss={() => setDialog('')}
      storage={cloud && <section className="ar-card"><h2>{tr('Almacenamiento')}</h2><CloudMeter usage={storage.usage} />
        <div className="ar-actions"><button type="button" className="ar-secondary" onClick={() => { switchSpace('artist'); setDialog('work:storage'); }}>{tr('Ver qué ocupa espacio')}</button></div></section>} security={security} focus={accountFocus} onMessage={setNotice} />}
    {current === 'artist' && <>
      {screen === 'ideas' && <IdeasView key={ideasFilter} space={space} projects={open} busy={busy} initialFilter={ideasFilter} onSave={saveIdea} onAssign={assignIdea}
        onRemove={removeIdea} onDownload={download} onVoice={recordIdea} />}
      {(dialog === 'settings' || dialog.startsWith('work:')) && <SpaceSettings space={space} project={['productions', 'closed'].includes(screen) ? project : null} focus={dialog.slice(5) && dialog.startsWith('work:') ? dialog.slice(5) : ''} onIdentity={saveIdentity} busy={busy || account.busy} onDismiss={() => setDialog('')} cloud={storage} onRestore={live ? account.restore : restoreRow} onForget={live ? account.forget : forgetRows}
        onProfile={async (changes, original) => { const image = original && await lightPhoto(original), imageId = image ? crypto.randomUUID() : undefined; return commit(current => ({ ...current, profile: { ...current.profile, ...changes, ...(imageId && { imageId }) } }), tr('Ajustes guardados.'), image ? { id: imageId, file: image } : undefined); }}
        onClose={item => commit(patch('projects', item.id, { closedAt: now() }), tr('«{title}» pasó a Cerradas.', { title: item.title }))}
        onReopen={item => commit(patch('projects', item.id, { closedAt: null }), tr('«{title}» volvió a Producciones.', { title: item.title }))} />}

      {['productions', 'closed'].includes(screen) && (project ? <>
        <EditionTabs projects={list} selectedId={project.id} closed={screen === 'closed'} busy={false} label={tr(screen === 'closed' ? 'Cerradas' : 'Producciones')} listLabel={tr(screen === 'closed' ? 'Producciones cerradas' : 'Producciones en trabajo')} onSelect={id => go(screen, id, section)}
          onAdd={screen === 'productions' ? () => setCreating(value => !value) : undefined} adding={creating} />
        {creating && <form className="ar-create" onSubmit={createProject}><label htmlFor="ar-new-production">{tr('Nombre de la producción')}</label>
          <input id="ar-new-production" name="title" maxLength={100} autoFocus required placeholder={tr('Próximo sencillo')} />
          <button type="button" className="ar-secondary" onClick={() => setCreating(false)}>{tr('Cancelar')}</button><button type="submit" className="ar-primary" disabled={busy}>{tr('Crear')}</button></form>}
        <SectionBar label={tr('Secciones de la producción')} sections={SECTIONS.map(([id, label]) => [id, tr(label)])} current={section} onSelect={openSection} onSettings={() => setDialog('settings')} />
        <main ref={stage} className="ar-main" data-home={['home', 'people'].includes(section) || undefined} id="workspace-edition-panel" role="tabpanel" aria-labelledby={`workspace-edition-${project.id}`}>
          {screen === 'closed' && <p className="ar-closed-banner">{tr('Producción cerrada')} {project.closedAt && tr('el {date}', { date: new Date(project.closedAt).toLocaleDateString(locale(), { day: 'numeric', month: 'long' }) })}. {tr('Todo su material sigue aquí.')}
            <button type="button" className="ar-text-button" onClick={() => commit(patch('projects', project.id, { closedAt: null }), tr('«{title}» volvió a Producciones.', { title: project.title })).then(() => go('productions', project.id))}>{tr('Reabrir')}</button></p>}
          {section === 'home' && <ArtistProductionHome space={space} project={project} busy={busy}
            asking={asking?.kind === 'concept' && asking.projectId === project.id ? asking : null} onDecision={saveDecision} onSkipDecision={() => setAsking(null)} onEditDecision={editDecision} onRemoveDecision={removeDecision}
            onPhone={next => commit(current => ({ ...current, phoneLayout: next }), '', undefined, { quiet: true })}
            onLayout={next => commit(current => ({ ...current, homeLayout: next }), '', undefined, { quiet: true })}
            onEdit={focus => setDialog(`work:${focus || ''}`)} onNote={note => commit(patch('projects', project.id, { resumeNote: note }), tr('Nota guardada.'))}
            onToggleTask={toggleTask} onSection={openSection} onOpenTask={task => { setSection('work'); setTaskId(task.id); }}
            onOpenDocument={item => { setSection('library'); setDocId(item.id); }} onNewDocument={newDocument}
            onCapture={() => document.querySelector('.ar-idea-button')?.click()} onAssign={assignIdea} onComments={saveComments} onOpenIdeas={filter => { setIdeasFilter(filter || 'all'); go('ideas'); }} />}
          {section === 'work' && <WorkView key={project.id} space={space} project={project} live={live} taskId={taskId} busy={busy} onAdd={addTask} onSave={saveTask} onDelete={deleteTask} onToggle={toggleTask}
            onComments={saveTaskComments} onInvite={() => { openSection('people'); setInviting(true); }} />}
          {section === 'library' && <LibraryView cloud={storage} space={space} project={project} busy={busy} docId={docId} stamps={stamps} onOpenDocument={item => setDocId(item.id)} onNewDocument={newDocument}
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
          {section === 'pieces' && <PiecesView space={space} project={project} busy={busy} cloud={cloud} cloudActions={cloudActions} onCreate={createPiece} onFinish={finishPieceNow} onReopen={async piece => { if (ultramar.enabled) await openPiece(piece); await reopenPieceNow(piece); }} onRemove={removePiece}
            links={ultramar.links} onOpenUltramar={openPiece} />}
          {section === 'people' && viewAs && <ArtistSharedWork key={viewAs} space={space} personId={viewAs} mode={live ? 'preview' : 'demo'} busy={busy} onDownload={download} onBack={() => setViewAs('')} onAnswer={status => answerInvite(space.collaborators.find(person => person.id === viewAs), status)}
            onToggle={toggleTask} onTaskComments={saveTaskComments} onVersionComments={saveComments} onDocumentChange={changeDocument} onAddVersion={file => addVersion('', file, viewAs)} />}
          {section === 'people' && !viewAs && <PeopleView key={project.id} space={space} project={project} live={live} inviting={inviting} busy={busy} onOpenTask={task => { setSection('work'); setTaskId(task.id); }} onViewAs={person => { setViewAs(person.id); window.scrollTo?.({ top: 0 }); }}
            onSave={(person, options) => commit(patch('collaborators', person.id, person), options?.quiet ? '' : tr('Cambio guardado.'), undefined, options)}
            onInvite={invitePerson}
            onRemove={async person => {
              const at = latest.current.collaborators.findIndex(item => item.id === person.id);
              if (await commit(current => ({ ...current, collaborators: current.collaborators.filter(item => item.id !== person.id) }), !isLinked(person, live) ? tr('{name} ya no está en la lista.', { name: person.name }) : person.status === 'invited' ? tr('Invitación cancelada.') : tr('{name} ya no tiene acceso.', { name: person.name })))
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
        </section>}{ready && screen === 'productions' && <MentisStart />}</main>)}

      <SaveNotice message={notice} action={undo ? { label: tr('Deshacer'), run: () => { const run = undo; setUndo(null); run(); } } : undefined} onDismiss={() => { setNotice(''); setUndo(null); }} />
      {!viewAs && <IdeaCapture projects={open} currentProjectId={screen === 'productions' ? project?.id : ''} busy={busy} onSave={saveIdea} looseCount={loose.length} onOpenIdeas={() => go('ideas')} />}
    </>}
  </div>;
}
