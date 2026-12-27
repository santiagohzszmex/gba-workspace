import { tr } from '../workspace/i18n.mjs';
import {withDeadlineFacts} from '../workspace/deadlines.mjs';
import React, { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { supabase } from '../supabaseClient';
import { useAuth } from '../context/AuthContext';
import KeynotesWorkspace from '../workspace/KeynotesWorkspace';
import EditionDocuments from '../workspace/EditionDocuments';
import { PersonalWork, AreaAssignments } from '../workspace/EditionWork';
import EditionCalendar from '../workspace/EditionCalendar.jsx';
import useCalendarDestination from '../workspace/useCalendarDestination';
import EditionReviews from '../workspace/EditionReviews';
import TeamWorkspace from '../workspace/TeamWorkspace';
import { documentText, taskIsMine, canReviewTask, editionCapabilities, initialSection, hasReviewPermission } from '../workspace/documentModel';
import WorkspaceSettings from '../workspace/WorkspaceSettings';
import ClosedEdition from '../workspace/ClosedEdition';
import {editionsForScreen,selectedEdition,isClosedEdition} from '../workspace/editionState.mjs';
import DraftExitDialog from '../workspace/DraftExitDialog';
import Notifications from '../workspace/Notifications';
import { DocumentContext } from '../workspace/DocumentContext';
import MentionDocument from '../workspace/MentionDocument';
import SaveNotice from '../workspace/SaveNotice';
import { originalMime } from '../workspace/referenceModel';
import { uploadReferenceOriginal } from '../workspace/referenceAssets';
import { WorkspaceNavigation, EditionTabs, EditionNavigation, workspaceSpaces } from '../workspace/WorkspaceNavigation';
import { AccountView } from '../workspace/ArtistSections';
import { AccountStorage } from '../workspace/CloudStorage';
import { useAccountSecurity } from '../workspace/AccountSecurity.jsx';
import { NewProduction } from '../workspace/ProductionsAdmin';
import { NewStudio, StudioInvitation, StudioStart } from '../workspace/Studios.jsx';
import { createStudiosDemo } from '../workspace/studiosDemo.mjs';
import { Settings } from 'lucide-react';
import '../workspace/artistSpace.css';
import { ArtistStoreContext, demoArtistStore } from '../workspace/artistStore';
import { accountArtistStore, sharedWorksApi } from '../workspace/artistSpaceApi';
// El espacio de artista se carga aparte (es grande y su demo incluye un estudio de ejemplo que usa esta misma vista).
const ArtistSpace = React.lazy(() => import('../workspace/ArtistSpace'));
const SharedWorks = React.lazy(() => import('../workspace/SharedWorks'));
import ProductionHome from '../workspace/ProductionHome';
import { MentisStart } from '../workspace/HomeKit.jsx';
import { UnitContext } from '../workspace/UnitContext';
import TeamWelcome from '../workspace/TeamWelcome';
import PersonalSpace from '../workspace/PersonalSpace';
import { personalSpaceApi, demoPersonalSpaceApi, personalDemoSeed } from '../workspace/personalSpaceApi';
import { calendarDay } from '../workspace/calendarModel.mjs';
import { mexicoInstant } from '../workspace/deadlines.mjs';
import { reminder } from '../workspace/studioDay.mjs';
import ColorsModal from '../workspace/ColorsModal.jsx';
import { STUDIO_ORIGINAL, STUDIO_PARTS, studioLook, validColors } from '../workspace/personalLook.mjs';
import { LAUNCH_KEYS, dateFromDay, readLaunch } from '../workspace/personalModel.mjs';
import { workspacePersonalProfiles } from '../workspace/onboardingModel.mjs';
import { visibleSections } from '../workspace/homeModel.mjs';
import { DEMO_ACTORS, createWorkflowDemo, demoPermissions, workflowDemoData, runWorkflowDemo, demoNotifications } from '../workspace/workflowDemo';
import { rpc } from '../workspace/ui';
import '../workspace/workspace.css';
import '../workspace/images/images.css';
import {imageStorageApi} from '../workspace/images/imageApi';
import {videoStorageApi} from '../workspace/video/videoApi';
import {productionNoun} from '../workspace/productionKinds.mjs';
import { chatSync } from '../workspace/chatSync.mjs';
import { useArrival } from '../workspace/motion.mjs';
import {clearImageCache} from '../workspace/images/originalCache.mjs';
import {BRAND} from '../workspace/brand.mjs';

const EMPTY = { projects: [], areas: [], tasks: [], members: [], events: [], audit: [], versions: [], comments: [], assignments: [], grants: [], delegations: [], approvedDocuments: [], references: [], referenceStorage: {}, areaPermissions: {}, taskPermissions: {} };
function savedMessage(action, payload) {
  if (action === 'task.transition' && payload.state === 'area_approved') return payload.video ? 'Video aprobado por el área. Continúa con QA.' : payload.image ? 'Imagen aprobada por el área. Continúa con QA.' : 'Documento aceptado. Ya está disponible en la Biblioteca.';
  return ({'member.save':'Acceso del integrante guardado.','grant.save':'Rol y alcance guardados. Puedes realizar otra asignación.','assignment.save':'Función organizacional guardada.','delegation.save':'Delegación registrada con su vigencia.','grant.revoke':'Rol revocado.','delegation.revoke':'Delegación revocada.','task.assign':'Asignación guardada.','project.save':'Producción guardada.','project.create':'Producción creada. Añade sus referencias y asignaciones.','event.save':'Evento guardado en el calendario.'})[action] || 'Cambios guardados.';
}
const TABLES = { projects: 'workspace_projects', areas: 'workspace_areas', tasks: 'workspace_deliverables', events: 'workspace_events', audit: 'workspace_audit', assignments: 'workspace_assignments', grants: 'workspace_access_grants', delegations: 'workspace_delegations' };

// Demostración: «&hora=14:05» hace de cuenta que es esa hora de hoy, para ver el inicio en cada momento del día.
const previewHour = /^([01]\d|2[0-3]):[0-5]\d$/.exec(new URLSearchParams(globalThis.location?.search || '').get('hora') || '')?.[0];
const previewClock = () => previewHour ? new Date(mexicoInstant(dateFromDay(calendarDay(new Date())), previewHour)) : new Date();
// Demostración: los colores de cada producción se recuerdan en este dispositivo, para verlos al recargar.
const DEMO_COLORS = 'gba-workspace-demo-production-colors';
function recallDemoColors(projects) { try { const saved = JSON.parse(localStorage.getItem(DEMO_COLORS) || '{}'); for (const item of projects) item.palette = validColors(saved[item.id]); } catch { /* sin almacenamiento */ } }
function rememberDemoColors(projects) { try { localStorage.setItem(DEMO_COLORS, JSON.stringify(Object.fromEntries(projects.map(item => [item.id, item.palette || []])))); } catch { /* sin almacenamiento */ } }
// Abrir para anotar (ver readLaunch): se lee una vez y se quita de la dirección.
function clearLaunch() {
  try {
    const query = new URLSearchParams(location.search);
    if (!LAUNCH_KEYS.some(key => query.has(key))) return;
    LAUNCH_KEYS.forEach(key => query.delete(key));
    history.replaceState(history.state, '', `${location.pathname}${query.toString() ? `?${query}` : ''}${location.hash}`);
  } catch { /* sin historial: no importa */ }
}

export default function Workspace({ previewMode = false, embeddedPreview = false, teamOnlyPreview = false, previewAccountName, accountProfile, accountProfiles, accountArtist, profileLoading, profileSaving, onProfileChange, onAddPersonalProfile, retryProfile }) {
  const { user, logout } = useAuth();
  const calendarPreview = previewMode && import.meta.env.DEV && new URLSearchParams(location.search).get('calendario-demo') === '1';
  const [screen, setScreen] = useState('editions');
  // Al abrir Configuración, la producción se queda montada detrás (oculta): «Volver» regresa al mismo documento y altura.
  const beforeSettings = useRef({ screen: 'editions' });
  if (screen !== 'settings') beforeSettings.current.screen = screen;
  const studioScreen = screen === 'settings' ? beforeSettings.current.screen : screen;
  const [studioView, setStudioView] = useState(0);
  const [personalProfile, setPersonalProfile] = useState('');
  // «Tu cuenta» (GBA ID, seguridad e idioma) se abre encima de cualquier espacio desde el avatar.
  const [dialog, setDialog] = useState('');
  const [accountFocus, setAccountFocus] = useState('');
  const [creatingProduction, setCreatingProduction] = useState(false);
  const security = useAccountSecurity({ preview: previewMode });
  const personalProfiles = workspacePersonalProfiles(accountProfiles, accountProfile);
  const activePersonalProfile = personalProfiles.includes(personalProfile) ? personalProfile
    : personalProfiles.includes(accountProfile) ? accountProfile : personalProfiles[0] || '';
  const personalSpaceKind = activePersonalProfile === 'freelance' ? 'creative' : 'personal';
  // Con el perfil de artista, Mi espacio es el espacio de artista (producciones con identidad, ideas, versiones con momentos).
  const artistActive = screen === 'personal' && activePersonalProfile === 'freelance';
  // El espacio de artista trae su propio <main>; aquí el contenedor queda como <div> para no anidar dos.
  const Main = artistActive ? 'div' : 'main';
  const artistStore = useMemo(() => previewMode ? demoArtistStore : accountArtistStore(supabase), [previewMode]);
  // Obras que otros artistas comparten contigo: se revisa al entrar, al volver a la ventana y cada minuto.
  const sharedApi = useMemo(() => previewMode ? null : sharedWorksApi(supabase), [previewMode]);
  const [sharedWorks, setSharedWorks] = useState([]);
  const [sharedTarget, setSharedTarget] = useState(null), [artistTarget, setArtistTarget] = useState(null);
  const loadShared = useRef(() => {});
  useEffect(() => {
    setSharedWorks([]);
    if (!sharedApi || !user?.id) return undefined;
    let active = true;
    loadShared.current = async () => { try { const list = await sharedApi.list(); if (active) setSharedWorks(Array.isArray(list) ? list : []); } catch { /* se intenta otra vez después */ } };
    const run = () => { if (!document.hidden) void loadShared.current(); };
    run(); const every = setInterval(run, 60000);
    window.addEventListener('focus', run);
    return () => { active = false; clearInterval(every); window.removeEventListener('focus', run); };
  }, [sharedApi, user?.id]);
  // Espacio personal: tareas, documentos y calendario propios de cada GBA ID, con o sin equipo.
  // En la demo, `&vacio=1` abre una cuenta sin nada, para probar las preguntas de tu semana.
  const emptyDemo = previewMode && /[?&]vacio=1/.test(globalThis.location?.search || '');
  const personalApi = useMemo(() => previewMode
    ? demoPersonalSpaceApi(globalThis.localStorage, emptyDemo ? 'gba-workspace-personal-demo-vacio' : 'gba-workspace-personal-demo-7',
      emptyDemo ? undefined : () => personalDemoSeed(dateFromDay(calendarDay(new Date()))))
    : personalSpaceApi(supabase, personalSpaceKind), [previewMode, personalSpaceKind]);
  const landed = useRef(false);
  const [launch] = useState(() => readLaunch(globalThis.location?.search || ''));
  useEffect(() => { if (launch) clearLaunch(); }, [launch]);
  const [section, setSection] = useState(calendarPreview ? 'calendar' : 'auto');
  const [context, setContext] = useState(null);
  const [unitId, setUnitId] = useState('');
  const [projectId, setProjectId] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const { destination, markCalendarDestination } = useCalendarDestination(section, selectedId);
  const [selectedSupportId, setSelectedSupportId] = useState('');
  const [data, setData] = useState(EMPTY);
  const latestData = useRef(data); latestData.current = data;
  const [removedEditions,setRemovedEditions] = useState([]);
  const [notificationTarget,setNotificationTarget] = useState(null), [chatTarget,setChatTarget] = useState('');
  const [permissions, setPermissions] = useState({});
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [hasDraft, setHasDraft] = useState(false);
  const [pendingNavigation, setPendingNavigation] = useState(null);
  const [demoActorKey, setDemoActorKey] = useState(calendarPreview ? 'direction' : 'researcher');
  const demoState = useRef(null), imageDemoModule=useRef(null), videoDemoModule=useRef(null);
  const lapisPreview=previewMode && import.meta.env.DEV && new URLSearchParams(location.search).get('lapis-preview')==='1';
  const videoPreview=previewMode && import.meta.env.DEV && new URLSearchParams(location.search).get('video-preview')==='1';
  // 1.8.5: «&sin-equipo=1» muestra la bienvenida de quien todavía no pertenece a una unidad.
  const noTeamPreview=previewMode && import.meta.env.DEV && new URLSearchParams(location.search).get('sin-equipo')==='1';
  const viewDemo=(state,person,id)=>({...workflowDemoData(state,person,id),images:lapisPreview&&imageDemoModule.current?imageDemoModule.current.imageDemoBundle(state,person,id):{enabled:false},video:videoPreview&&videoDemoModule.current?videoDemoModule.current.videoDemoBundle(state,person,id):{enabled:false},ultramar:state.ultramar||{enabled:true,snapshots:{},versions:{}}});
  if (previewMode && !demoState.current) { demoState.current = createWorkflowDemo({ calendar: true }); recallDemoColors(demoState.current.projects); if(import.meta.env.DEV && new URLSearchParams(location.search).get('closed-preview')==='1')demoState.current.projects[0].status='closed'; }
  // «&estudios=1»: crear un estudio y recibir una invitación, todo en memoria.
  const studiosPreview=previewMode && !teamOnlyPreview && import.meta.env.DEV && new URLSearchParams(location.search).get('estudios')==='1';
  const studiosDemo=useRef(null), demoStates=useRef({});
  if(studiosPreview && !studiosDemo.current)studiosDemo.current=createStudiosDemo();
  const demoStudio=studiosDemo.current?.get(unitId)||null;
  const actor = demoStudio?.actor || DEMO_ACTORS[demoActorKey];
  // Estudios: la ventana abierta ('new' o una invitación), el tipo elegido el primer día y en qué parte de los ajustes entrar.
  const [studioWindow,setStudioWindow] = useState(null), [firstKind,setFirstKind] = useState(null), [settingsStart,setSettingsStart] = useState(null);
  const invitationsSeen = useRef(null);
  // Colores de una producción: cuál se está cambiando y los que se están viendo, todavía sin guardar.
  const [painting, setPainting] = useState(null), [trying, setTrying] = useState(null);
  const generation = useRef(0);
  const userId = previewMode ? actor.id : user?.id;
  const previousImageOwner=useRef(userId);
  useEffect(()=>{if(previousImageOwner.current&&previousImageOwner.current!==userId)void clearImageCache(previousImageOwner.current);previousImageOwner.current=userId;if(previewMode)return;const {data:listener}=supabase.auth.onAuthStateChange(event=>{if(event==='SIGNED_OUT')void clearImageCache(userId);});return()=>listener.subscription.unsubscribe();},[userId,previewMode]);
  const project = data.projects.find(item => item.id === projectId);
  const task = data.tasks.find(item => item.id === selectedId && item.project_id === projectId);
  const disabled = busy || loading;

  async function load(background = false, requestedScreen = screen) {
    const seq = ++generation.current;
    if (!background) setLoading(true);
    try {
      if (previewMode) {
        if(lapisPreview){imageDemoModule.current ||= await import('../workspace/images/imageDemo');await imageDemoModule.current.initializeImageDemo(demoState.current);}
        if(videoPreview){videoDemoModule.current ||= await import('../workspace/video/videoDemo');videoDemoModule.current.initializeVideoDemo(demoState.current);}
        if(seq!==generation.current)return;
        const unit = demoStudio ? unitId : 'gimg-demo', own = studiosDemo.current?.context();
        const id = selectedEdition(demoState.current.projects.filter(item=>actor.projects.includes(item.id)),projectId,requestedScreen);
        setContext({ ...own, units: [...(noTeamPreview ? [] : [{ id: 'gimg-demo', name: 'GIMG' }]), ...(own?.units || [])], platform_owner: actor.platformOwner === true, keynotes_access: actor.keynotesAccess === true });
        setUnitId(unit); setProjectId(id);
        const next = viewDemo(demoState.current, actor, id);
        setRemovedEditions(demoState.current.projects.filter(item=>item.deleted_at && actor.projects.includes(item.id) && demoPermissions(actor,item.id)['project.archive']));
        next.taskReferences = demoState.current.taskReferences || {};
        setData(next); setSelectedId(current => next.tasks.some(item => item.id === current && item.project_id === id) ? current : next.tasks.find(item => item.project_id === id && taskIsMine(item, actor.id))?.id || '');
        setPermissions({...demoPermissions(actor, id, actor.area || null),'directory.unit_wide':['gimg_direction','gimg_production_lead','gimg_workspace_coordinator','gimg_quality_manager'].includes(actor.role)});
        return;
      }
      const ctx = await rpc('workspace_context');
      if (seq !== generation.current) return;
      setContext(ctx);
      const unit = ctx.units.find(item => item.id === unitId)?.id || ctx.units[0]?.id || '';
      setUnitId(unit);
      if (!unit) { setData(EMPTY); setProjectId(''); setSelectedId(''); setPermissions({}); return; }

      const results = await Promise.all(Object.entries(TABLES).map(async ([key, table]) => {
        let query = supabase.from(table).select('*').eq('unit_id', unit);
        if (key === 'projects') query = query.is('deleted_at', null);
        if (key === 'audit') query = query.order('created_at', { ascending: false }).limit(200);
        const { data: rows, error } = await query;
        if (error) throw error;
        return [key, rows || []];
      }));
      if (seq !== generation.current) return;
      const next = Object.fromEntries(results);
      const id = selectedEdition(next.projects,projectId,requestedScreen);
      const contextualTask = next.tasks.find(item => item.id === selectedId && item.project_id === id) || next.tasks.find(item => item.project_id === id);
      const area = contextualTask?.area_id || next.areas.find(item => item.project_id === id)?.id || null;
      const videoProject = ['video','design'].includes(next.projects.find(item => item.id === id)?.kind);
      const [unitPerm, directoryPerm, workPermissions, approvedDocuments, referenceBundle, removed, opal, support, team, images, deadlines, ultramar, video] = await Promise.all([
        rpc('workspace_permissions', { p_unit: unit }),
        rpc('workspace_permissions', { p_unit: unit, p_project: id || null, p_area: area, p_deliverable: contextualTask?.id || null }),
        id ? rpc('workspace_work_permissions', { p_project_id: id }) : { project: {}, areas: {}, tasks: {}, version_documents: {} },
        id ? rpc('workspace_edition_documents', { p_project_id: id }) : [],
        id ? rpc('workspace_reference_bundle', { p_project_id: id }) : { references: [], storage: {} },
        rpc('workspace_removed_editions', {p_unit_id:unit}),
        id ? rpc('workspace_opal_bundle', {p_project_id:id}) : {task_references:{},private_references:[],originals:[]},
        id ? rpc('workspace_support_bundle',{p_project_id:id}) : {documents:[],creation_areas:[]},
        id ? rpc('workspace_team_bundle',{p_project_id:id}) : {members:[],areas:[]},
        id ? rpc('workspace_image_bundle',{p_project_id:id}).catch(error=>{if(['PGRST202','42883'].includes(error.code))return {enabled:false};throw error;}) : {enabled:false},
        id ? rpc('workspace_deadline_facts',{p_project_id:id}) : {},
        id ? rpc('workspace_ultramar_bundle',{p_project_id:id}).catch(error=>{if(['PGRST202','42883'].includes(error.code))return {enabled:false};throw error;}) : {enabled:false},
        id && videoProject ? rpc('workspace_video_bundle',{p_project_id:id}).catch(error=>{if(['PGRST202','42883'].includes(error.code))return {enabled:false};throw error;}) : {enabled:false}
      ]);
      if (seq !== generation.current) return;
      const perm = { ...workPermissions.project, 'directory.unit_wide': Boolean(unitPerm['unit.members.read']), 'unit.members.read': Boolean(directoryPerm['unit.members.read']) };
      for (const [key, value] of Object.entries(unitPerm)) if ((key.startsWith('unit.') && key !== 'unit.members.read') || key === 'project.create') perm[key] = value;
      next.referencePermissions = workPermissions.project || {}; next.areaPermissions = workPermissions.areas || {}; next.taskPermissions = workPermissions.tasks || {}; next.approvedDocuments = approvedDocuments; next.references = referenceBundle.references; next.referenceStorage = referenceBundle.storage; next.taskReferences = opal.task_references; next.privateTaskReferences = opal.private_references; next.documentOriginals = opal.originals; next.support = support; next.team = team; next.images=images; next.video=video; next.deadlines=deadlines; next.ultramar=ultramar; next.tasks=next.tasks.map(t=>t.project_id===id?withDeadlineFacts(t,next):t);
      next.members = directoryPerm['unit.members.read'] ? await rpc('workspace_directory', { p_unit: unit, p_project: id || null, p_area: area, p_deliverable: contextualTask?.id || null }) : [];
      const ids = next.tasks.map(item => item.id);
      const contents = await Promise.all([['versions', 'workspace_versions'], ['comments', 'workspace_comments'], ['dependencies', 'workspace_dependencies']].map(async ([key, table]) => {
        if (!ids.length) return [key, []];
        let query = supabase.from(table).select('*').in('deliverable_id', ids);
        if (key !== 'dependencies') query = query.order('created_at', { ascending: false });
        const { data: rows, error } = await query;
        if (error) throw error;
        return [key, (rows || []).map(row => key === 'versions' ? { ...row, content_document: workPermissions.version_documents?.[row.id] || null, has_file: Boolean(workPermissions.version_files?.[row.id]) } : row)];
      }));
      if (seq !== generation.current) return;
      Object.assign(next, Object.fromEntries(contents));
      setData(next);setRemovedEditions(removed);
      setProjectId(id);
      setPermissions(perm);
      setSelectedId(current => next.tasks.some(item => item.id === current && item.project_id === id) ? current : next.tasks.find(item => item.project_id === id && taskIsMine(item, userId))?.id || '');
      localStorage.setItem('gba-workspace-last-visit', String(Date.now()));
    } catch (error) {
      if (seq === generation.current) { setPermissions({}); setNotice(error.message || `No pudimos abrir ${BRAND.name}. Vuelve a intentarlo.`); }
    } finally { if (seq === generation.current) setLoading(false); }
  }

  useEffect(() => { void load(); return () => { generation.current++; }; }, [userId, unitId, projectId, previewMode]);
  // Quien todavía no tiene equipo y ya eligió su perfil entra directo a «Mi espacio»; la bienvenida sigue en «Producciones».
  useEffect(() => {
    if (landed.current || !context || profileLoading) return;
    landed.current = true;
    // Quien viene con su estudio y ya puede crearlo se queda en la bienvenida, donde le pone nombre.
    if (!launch && !context.units?.length && accountProfile === 'studio' && context.can_create_studio) return;
    if (launch || (!context.units?.length && (accountProfile || previewMode))) setScreen('personal');
  }, [context, profileLoading, accountProfile, previewMode, launch]);

  function navigate(action) {
    if (hasDraft) setPendingNavigation(() => action);
    else action();
  }

  function selectScreen(id) { if (id !== screen) navigate(() => { if (id === 'settings') rememberPlace(); else setSettingsStart(null); setScreen(id); if(['editions','closed'].includes(id)){const target=selectedEdition(data.projects,projectId,id);if(target!==projectId)changeProject(target);} }); }
  function rememberPlace() { Object.assign(beforeSettings.current, { projectId, section, selectedId, scroll: window.scrollY }); }
  function leaveSettings() {
    const place = beforeSettings.current;
    navigate(() => {
      // En Configuración se puede consultar el directorio de otra producción: «Volver» regresa a la de antes.
      if (place.projectId && place.projectId !== projectId && data.projects.some(item => item.id === place.projectId)) {
        changeProject(place.projectId); setSection(place.section); setSelectedId(place.selectedId);
      }
      setScreen(place.screen);
    });
  }
  // Estudios. En la demo, cada uno guarda su propio trabajo; en la cuenta, la base decide todo.
  const unit = context?.units?.find(item => item.id === unitId) || null;
  const studio = unit?.studio ? { unit, demo: demoStudio } : null;
  const studioRpc = (name, args, demo) => previewMode ? Promise.resolve(demo()) : rpc(name, args);
  function openStudio(id, row) {
    if (row) setContext(current => ({ ...current, units: [...(current?.units || []).filter(item => item.id !== id), row] }));
    setCreatingProduction(false); setFirstKind(null); setScreen('editions');
    if (id !== unitId) changeUnit(id); else void load();
  }
  async function createStudio(name) {
    const made = await studioRpc('workspace_studio_create', { p_name: name }, () => studiosDemo.current.create(name, actor));
    openStudio(made.id, { ...made, studio: true, owner: true });
  }
  async function answerInvitation(invitation, accept) {
    const id = invitation.unit_id;
    await studioRpc('workspace_studio_answer', { p_unit_id: id, p_accept: accept }, () => studiosDemo.current.answer(id, accept, actor));
    setContext(current => ({ ...current, studio_invitations: (current?.studio_invitations || []).filter(item => item.unit_id !== id) }));
    if (accept) openStudio(id, { id, name: invitation.name, studio: true, owner: false });
    else setNotice(tr('Listo. No te uniste a {name}.', { name: invitation.name }));
  }
  async function renameStudio(name) {
    await studioRpc('workspace_studio_rename', { p_unit_id: unitId, p_name: name }, () => studiosDemo.current.rename(unitId, name));
    await load(true); setNotice(tr('Nombre guardado.'));
  }
  async function leaveStudio() {
    const left = unit;
    await studioRpc('workspace_studio_leave', { p_unit_id: left.id }, () => studiosDemo.current.leave(left.id));
    const rest = context.units.filter(item => item.id !== left.id);
    setContext(current => ({ ...current, units: rest }));
    setScreen(rest.length ? 'editions' : 'personal'); changeUnit(rest[0]?.id || (previewMode ? 'gimg-demo' : ''));
    setNotice(tr('Saliste de {name}.', { name: left.name }));
  }
  function openSettings(start) { setSettingsStart(start); selectScreen('settings'); }
  // La invitación se abre sola al entrar; si llega mientras trabajas, sólo avisa: queda en «Tus espacios».
  const invitations = context?.studio_invitations || EMPTY.projects;
  useEffect(() => {
    if (!context || teamOnlyPreview) return;
    const fresh = invitations.filter(item => !invitationsSeen.current?.has(item.unit_id)), first = !invitationsSeen.current;
    invitationsSeen.current = new Set([...(invitationsSeen.current || []), ...invitations.map(item => item.unit_id)]);
    if (!fresh.length) return;
    if (first) setStudioWindow(fresh[0]);
    else setNotice(tr('Te invitaron a {name}. Ábrelo desde tus espacios.', { name: fresh[0].name }));
  }, [context]);
  const shownScreen = useRef(screen);
  useLayoutEffect(() => {
    const from = shownScreen.current, place = beforeSettings.current;
    shownScreen.current = screen;
    if (from === screen) return;
    if (screen === 'settings') window.scrollTo(0, 0);
    else if (from === 'settings' && place.projectId === projectId) window.scrollTo(0, place.scroll || 0);
  }, [screen]);
  function selectPersonalProfile(profile) {
    navigate(() => { setPersonalProfile(profile); setScreen('personal'); });
  }
  function selectSection(id) { if (id !== visibleSection) navigate(() => {setNotificationTarget(null);setSection(id);}); }

  function selectProject(id) {
    if (id === projectId || busy) return;
    navigate(() => changeProject(id));
  }

  function changeProject(id) {
    generation.current++;
    setLoading(true);
    setPermissions({});
    setSelectedId('');
    setSelectedSupportId('');
    setNotificationTarget(null);
    setNotice('');
    setProjectId(id);
    setSection('auto');
  }

  function selectUnit(id) {
    if (id === unitId || busy) return;
    navigate(() => changeUnit(id));
  }

  function changeUnit(id) {
    if (previewMode) { demoStates.current[unitId] = demoState.current; demoState.current = demoStates.current[id] || studiosDemo.current?.get(id)?.state || demoState.current; }
    generation.current++;
    setLoading(true);
    setPermissions({});
    setData(EMPTY);
    setProjectId('');
    setSelectedId('');
    setSelectedSupportId('');
    setNotificationTarget(null);
    setNotice('');
    setUnitId(id);
    setSection('auto');
  }

  // Lo que habla con el servidor vive en chatSync.mjs; en la demo, los mensajes se quedan en su memoria.
  const { withRevision, syncComments, sendMessage: sendToServer } = chatSync({ supabase, rpc, actorId: userId, unitId, latest: () => latestData.current, update: setData, originals: () => documentContext.originals });
  async function sendMessage(task, document, options) {
    if (!previewMode) return sendToServer(task, document, options);
    const current = demoState.current.tasks.find(item => item.id === task.id);
    const out = runWorkflowDemo(demoState.current, actor, 'comment.add', { project_id: task.project_id, deliverable_id: task.id, body: documentText(document), body_document: document }, current?.revision);
    demoState.current = out.state; setData(viewDemo(out.state, actor, projectId));
    return undefined;
  }

  async function command(action, payload, revision = null) {
    if(action==='project.save') payload={...payload,brief:project?.brief || ''};
    if (loading || busy) return null;
    setBusy(true);
    setNotice('');
    try {
      if (previewMode) {
        const out = runWorkflowDemo(demoState.current, actor, action, { unit_id: unitId, project_id: projectId, ...payload }, revision);
        demoState.current = out.state; studiosDemo.current?.sync(unitId, out.state); setData(viewDemo(out.state, actor, projectId));
        if(action==='project.create'){setProjectId(out.result.id);setSection('auto');}
        if(action==='project.save'){const group=isClosedEdition(out.result)?'closed':'editions';setScreen(group);}
        if(action!=='comment.add')setNotice(savedMessage(action,payload)+' Demostración local.');
        return out.result;
      }
      if (action === 'comment.add') { const target = data.tasks.find(item => item.id === payload.deliverable_id); await sendMessage(target, payload.body_document); return target; }
      const result = await withRevision(payload.deliverable_id, revision, current => rpc('workspace_command', { p_action: action, p_data: { unit_id: unitId, project_id: projectId, ...payload }, p_revision: current }));
      const nextScreen=action==='project.save'?(isClosedEdition(result)?'closed':'editions'):screen;
      if(action==='project.save')setScreen(nextScreen);
      await load(true,nextScreen);
      setNotice(savedMessage(action,payload));
      return result;
    } catch (error) { setNotice(error.message); return null; }
    finally { setBusy(false); }
  }

  async function saveColors(item, colors) {
    if (busy || loading) return false;
    setBusy(true);
    try {
      let palette = validColors(colors);
      if (previewMode) {
        demoState.current = runWorkflowDemo(demoState.current, actor, 'project.palette', { project_id: item.id, palette }).state;
        rememberDemoColors(demoState.current.projects);
      } else palette = await rpc('workspace_production_palette', { p_project_id: item.id, p_palette: palette });
      setData(current => ({ ...current, projects: current.projects.map(row => row.id === item.id ? { ...row, palette } : row) }));
      setTrying(null); setNotice(tr('Colores guardados. Los ve todo el equipo de {name}.', { name: item.title }));
      return true;
    } catch (error) {
      setNotice(['PGRST202', '42883'].includes(error.code) || /palette/i.test(error.message || '') ? tr('No pudimos guardar los colores. Vuelve a intentarlo.') : error.message);
      return false;
    } finally { setBusy(false); }
  }

  async function workApi(action, item, payload) {
    const mutation = action !== 'draft.get';
    const quiet = payload?.quiet === true;
    if (mutation && !quiet) {setBusy(true);setNotice('');}
    try {
      if (previewMode) {
        const out = runWorkflowDemo(demoState.current, actor, action, { ...payload, project_id: item.project_id, deliverable_id: item.id }, item.revision);
        demoState.current = out.state;
        if (mutation) setData(viewDemo(out.state, actor, projectId));
        if (action === 'draft.save' && !quiet) setNotice('Borrador guardado. Tus cambios están a salvo.');
        if (action === 'draft.submit') setNotice('Documento enviado a revisión. El responsable del área ya puede revisar esta versión.');
        return out.result;
      }
      if (action === 'draft.get') return await rpc('workspace_draft', { p_deliverable_id: item.id });
      if (action === 'draft.save') { const result = await rpc('workspace_save_draft', { p_deliverable_id: item.id, p_data: payload.data, p_revision: payload.revision, p_base_version: payload.base_version }); if (!quiet) setNotice('Borrador guardado. Tus cambios están a salvo.'); return result; }
      const result = await withRevision(item.id, payload.task_revision, current => rpc('workspace_submit_draft', { p_deliverable_id: item.id, p_draft_revision: payload.draft_revision, p_task_revision: current }));
      await load(true); setNotice('Documento enviado a revisión. Esta versión ya está disponible para el responsable de tu área.');
      return result;
    } finally { if (mutation && !quiet) setBusy(false); }
  }
  // 1.7.5 · Ultramar: Workspace sólo prepara instantáneas; las lecturas y envíos los hace Ultramar.
  async function ultramarApi(action,item,value={},revision=null){
    if(action!=='prepare')throw Error('Acción de Ultramar no disponible en Workspace.');
    if(busy||loading)throw Error('Espera a que termine la operación actual.');
    setBusy(true);setNotice('');
    try{
      if(previewMode){
        const state=demoState.current;state.ultramar||={enabled:true,snapshots:{},versions:{}};
        const refs=Object.values(state.taskReferences?.[item.id]||{}).flat?.()||[];
        const previous=state.ultramar.snapshots[item.id];
        state.ultramar.snapshots[item.id]={version:(previous?.version||0)+1,created_at:new Date().toISOString(),textos:refs.filter(r=>r.version_id).length,recursos:refs.reduce((n,r)=>n+(r.original_ids?.length||0),0),pagina:{...value.pagina,unidad:'pt',colorModel:'RGB'}};
        setData(viewDemo(state,actor,projectId));setNotice('Asignación preparada para Ultramar. Demostración local.');return state.ultramar.snapshots[item.id];
      }
      const result=await withRevision(item.id,revision,current=>rpc('workspace_ultramar_prepare',{p_deliverable_id:item.id,p_data:value,p_revision:current}));
      await load(true);setNotice(`Asignación preparada para Ultramar (instantánea ${result.version}).`);return result;
    }finally{setBusy(false);}
  }
  async function imageApi(action,item,value={},revision=null){
    if(previewMode){
      if(!lapisPreview||!imageDemoModule.current)throw Error('Las imágenes requieren la demostración local de Lapislázuli.');
      const result=await imageDemoModule.current.imageDemoApi(demoState.current,actor,action,item,value,revision);
      if(!['plan.get','link'].includes(action))setData(viewDemo(demoState.current,actor,projectId));
      if(action==='spec.save')setNotice('Ficha de imagen guardada.');
      if(action==='draft.save')setNotice('Borrador guardado. Nadie recibió avisos.');
      if(action==='version.submit')setNotice('Imagen enviada a revisión. Se conserva esta versión.');
      return result;
    }
    if(['upload','cancel','plan.get','link'].includes(action))return imageStorageApi(action,item,value,{actorId:userId,gateway:data.referenceStorage?.gateway_url,policy:data.images?.policy});
    const result=await withRevision(item.id,revision,current=>rpc('workspace_image_command',{p_action:action,p_deliverable_id:item.id,p_data:value,p_revision:current}));
    if(action==='draft.save')setData(current=>({...current,images:{...current.images,drafts:{...current.images.drafts,[item.id]:result}}}));
    else await load(true);
    if(action==='spec.save')setNotice('Ficha de imagen guardada.');
    if(action==='draft.save')setNotice('Borrador guardado. Nadie recibió avisos.');
    if(action==='version.submit')setNotice('Imagen enviada a revisión. El área ya puede revisar esta versión.');
    return result;
  }
  async function videoApi(action,item,value={},revision=null){
    if(previewMode){
      if(!videoPreview||!videoDemoModule.current)throw Error('El video requiere la demostración local de Labradorita.');
      const result=await videoDemoModule.current.videoDemoApi(demoState.current,actor,action,item,value,revision);
      if(!['plan.get','link','upload','cancel'].includes(action))setData(viewDemo(demoState.current,actor,projectId));
      if(action==='upload')setData(viewDemo(demoState.current,actor,projectId));
      if(action==='version.submit')setNotice('Video enviado a revisión. Demostración local.');
      if(action==='publication.add')setNotice('Publicación registrada. Demostración local.');
      return result;
    }
    if(['upload','cancel','plan.get','link'].includes(action))return videoStorageApi(action,item,value,{actorId:userId,gateway:data.referenceStorage?.gateway_url});
    const result=await withRevision(item.id,revision,current=>rpc('workspace_video_command',{p_action:action,p_deliverable_id:item.id,p_data:value,p_revision:current}));
    await load(true);
    if(action==='version.submit')setNotice('Video enviado a revisión. El área ya puede revisarlo.');
    if(action==='kind.set')setNotice('Tipo de entrega guardado.');
    if(action==='publication.add')setNotice('Publicación registrada.');
    return result;
  }
  async function supportApi(action, value, revision = 0) {
    action=action.replace(/^support\./,'');
    if (busy || loading) throw Error('Espera a que termine el guardado actual.');
    if (action === 'history' && !previewMode) return rpc('workspace_support_history',{p_id:value.id});
    // Background saves keep the live editor mounted and do not replace its selection.
    if(action==='save' && value.id && !previewMode) return rpc('workspace_save_support',{p_project_id:value.project_id || projectId,p_data:value,p_revision:revision});
    setBusy(true);setNotice('');
    try {
      let result;
      if(previewMode){
        const out=runWorkflowDemo(demoState.current,actor,`support.${action}`,{...value,project_id:projectId},revision);
        demoState.current=out.state;setData(viewDemo(out.state,actor,projectId));result=out.result;
      } else {
        if(action==='upload'){
          const reference=await rpc('workspace_prepare_support_original',{p_id:value.id,p_title:value.file.name.slice(0,180)});
          const uploaded=await uploadReferenceOriginal(data.referenceStorage.gateway_url,reference,value.file);
          result=await rpc('workspace_original_descriptor',{p_id:uploaded.id});
        } else result=action==='save' ? await rpc('workspace_save_support',{p_project_id:projectId,p_data:value,p_revision:revision})
          : action==='prepare' ? await rpc('workspace_prepare_support_original',{p_id:value.id,p_title:value.title})
          : await rpc('workspace_support_action',{p_id:value.id,p_action:action,p_data:value,p_revision:revision});
        if(action!=='history' && action!=='prepare')await load(true);
      }
      return result;
    } catch(error){throw error;}finally{setBusy(false);}
  }
  const inboxApi = useCallback(async(action,value)=>{
    if(previewMode)throw Error('La bandeja requiere una sesión real de GBA ID.');
    if(action==='recipients')return rpc('workspace_document_recipients',{p_id:value.id});
    if(action==='send')return rpc('workspace_send_document',{p_id:value.id,p_recipients:value.recipients,p_revision:value.revision});
    if(action==='list')return rpc('workspace_document_inbox',{p_unit:value.unitId,p_sent:value.sent,p_before:value.before || null,p_before_id:value.beforeId || null});
    if(action==='read')return rpc('workspace_read_document_delivery',{p_id:value.id});
    throw Error('Operación de documento no disponible.');
  },[previewMode]);
  async function referenceApi(action, value, revisionOrFile) {
    if (busy || loading) return null;
    setBusy(true); setNotice('');
    try {
      let result;
      if (previewMode) {
        if (['reference.upload','task.upload'].includes(action)) throw Error('La demostración local no sube archivos reales.');
        const out = runWorkflowDemo(demoState.current, actor, action, { ...value, deliverable_id:value.task?.id, project_id: projectId }, value.task?.revision ?? revisionOrFile);
        demoState.current = out.state; setData({...viewDemo(out.state, actor, projectId),taskReferences:out.state.taskReferences || {}}); result = out.result;
      } else {
        if (action === 'task.references') result = await rpc('workspace_set_task_references',{p_deliverable_id:value.task.id,p_reference_ids:value.ids,p_revision:value.task.revision,p_refresh:value.refresh || false});
        else if (action === 'task.upload') {
          const prepared = await rpc('workspace_prepare_task_reference',{p_deliverable_id:value.task.id,p_title:revisionOrFile.name.slice(0,180),p_purpose:'assignment'});
          await uploadReferenceOriginal(data.referenceStorage.gateway_url,prepared,revisionOrFile);
          result = await rpc('workspace_set_task_references',{p_deliverable_id:value.task.id,p_reference_ids:[...(data.taskReferences?.[value.task.id] || []).map(row=>row.reference_id),prepared.id],p_revision:value.task.revision});
        }
        else if (action === 'reference.upload') result = await uploadReferenceOriginal(data.referenceStorage.gateway_url, value, revisionOrFile);
        else result = await rpc(action === 'reference.archive' ? 'workspace_archive_reference' : value.from_legacy_brief ? 'workspace_import_concept' : 'workspace_save_reference', action === 'reference.archive' ? { p_id: value.id, p_revision: revisionOrFile } : { p_project_id: projectId, p_data: value, ...(!value.from_legacy_brief ? {p_revision: revisionOrFile} : {}) });
        await load(true);
      }
      setNotice(action.startsWith('task.') ? 'Materiales del encargo guardados.' : action === 'reference.archive' ? 'Referencia archivada. Se conservan sus originales e historial.' : action === 'reference.upload' ? 'Original guardado sin compresión ni cambios de calidad.' : `Referencia guardada. Ya está disponible para el equipo de esta ${productionNoun(project)}.`);
      return result;
    } catch (failure) { if(action==='task.upload' && !previewMode)await load(true);setNotice(failure.message); throw failure; }
    finally { setBusy(false); }
  }
  async function changeEditionRemoval(action, item, confirmation, reason) {
    if(busy || loading) throw Error('Espera a que termine la operación actual.');
    setBusy(true);setNotice('');
    try {
      if(previewMode){const out=runWorkflowDemo(demoState.current,actor,action,{project_id:item.id,confirmation,reason},item.revision);demoState.current=out.state;}
      else await rpc(action==='project.remove' ? 'workspace_remove_edition' : 'workspace_restore_edition',{p_project_id:item.id,p_revision:item.revision,...(action==='project.remove' ? {p_confirmation:confirmation,p_reason:reason} : {})});
      setHasDraft(false);await load(true);
      setNotice(action==='project.remove' ? 'Producción eliminada del espacio activo. Puedes restaurarla desde Configuración.' : 'Producción restaurada. El equipo vuelve a verla según sus accesos.');
    } finally{setBusy(false);}
  }
  function openNotification(resolveTarget, item) {
    navigate(()=>void (async()=>{
      const target=await resolveTarget();if(!target)return;
      const eventType=item?.event_type||target.event_type;
      if(target.share_id){
        const place={share:target.share_id,projectId:target.artist_project_id,itemId:target.artist_item_id,kind:String(eventType).slice(7)};
        if(target.artist_owner){setArtistTarget(place);setPersonalProfile('freelance');setScreen('personal');}
        else{await loadShared.current();setSharedTarget(place);setScreen('shared');}
        return;
      }
      if(target.delivery_id){const destination=target.project_id||projectId;if(destination!==projectId)changeProject(destination);setScreen(isClosedEdition(data.projects.find(p=>p.id===destination))?'closed':'editions');setNotificationTarget(target);setSection('work');return;}
      if(!target.project_id){if(screen!=='settings')rememberPlace();setScreen('settings');return;}
      if(target.project_id!==projectId)changeProject(target.project_id);
      setScreen(isClosedEdition(data.projects.find(p=>p.id===target.project_id))?'closed':'editions');setNotificationTarget(target);
      if(target.image_version_id||target.image_note_id){setSelectedId(target.deliverable_id);const imageTask=data.tasks.find(t=>t.id===target.deliverable_id);setSection(imageTask&&taskIsMine(imageTask,userId)?'work':'reviews');return;}
      if(eventType==='mention'){setNotificationTarget({...target,id:item.id});setSection('mention');return;}
      if(target.support_id){setSelectedSupportId(target.support_id);setSection('work');return;}
      if(target.reference_id || ['document.accepted','reference.updated','publication.completed'].includes(eventType)){setSection('documents');return;}
      if(eventType==='calendar.updated'){setSection('calendar');return;}
      const t=data.tasks.find(row=>row.id===target.deliverable_id);
      setSelectedId(target.deliverable_id || '');
      if(eventType==='conversation.updated')setChatTarget(target.deliverable_id || '');
      setSection(t && taskIsMine(t,userId) ? 'work' : ['review.requested','qa.requested','publication.requested','publication.authorized'].includes(eventType) ? 'reviews' : 'assignments');
    })());
  }
  async function peopleCommand(action, value) {
    if(busy || loading)throw Error('Espera a que termine la operación actual.');
    setBusy(true);setNotice('');
    try{const result=await rpc('workspace_people_action',{p_unit_id:unitId,p_action:action,p_data:value});await load(true);return result;}
    finally{setBusy(false);}
  }
  function pick(item, target) {
    const scopedPermissions = data.taskPermissions?.[item.id] || {};
    const nextSection = target || (taskIsMine(item, userId) ? 'work' : canReviewTask(item, data.taskPermissions?.[item.id] || {}, data.areas.find(area => area.id === item.area_id)) || (!scopedPermissions['task.assign'] && hasReviewPermission(scopedPermissions)) ? 'reviews' : scopedPermissions['task.assign'] ? 'assignments' : 'documents');
    if (item.id === selectedId && section === nextSection && screen === 'editions') return;
    navigate(() => {
      if (section === 'calendar' && item.project_id === projectId) markCalendarDestination();
      if (item.project_id !== projectId) changeProject(item.project_id);
      setSelectedId(item.id);
      setSection(nextSection);
      setScreen(isClosedEdition(data.projects.find(p=>p.id===item.project_id)) ? 'closed' : 'editions');
    });
  }
  const candidateCache = useRef(new Map());
  const documentContext = {
    actorId:userId, gateway:data.referenceStorage?.gateway_url || '',
    originals:Object.fromEntries([...(data.references || []).flatMap(reference=>reference.originals || []),...(data.documentOriginals || [])].map(asset=>[asset.id,asset])),
    candidates:async scope => {
      if (previewMode) return Object.values(DEMO_ACTORS).filter(person=>person.projects.includes(projectId) && (!scope.taskId || demoPermissions(person,projectId,data.tasks.find(item=>item.id===scope.taskId)?.area_id,data.tasks.find(item=>item.id===scope.taskId))['task.read'])).map(person=>({user_id:person.id,display_name:person.name || person.label,handle:person.key}));
      const key=JSON.stringify([userId,projectId,scope]);const cached=candidateCache.current.get(key);
      if(cached && Date.now()-cached.time<30000)return cached.rows;
      const rows=scope.supportId ? await rpc('workspace_support_mention_candidates',{p_id:scope.supportId}) : await rpc('workspace_mention_candidates',{p_project_id:scope.projectId || projectId,p_deliverable_id:scope.taskId || null,p_reference_id:scope.referenceId || null,p_area_id:scope.areaId || null,p_kind:scope.kind || 'reference'});
      candidateCache.current.set(key,{time:Date.now(),rows});return rows;
    },
    // Conversación: mensajes nuevos, envío y la llegada desde un aviso.
    syncComments: previewMode ? undefined : syncComments, sendMessage, chatTarget, onChatOpened:()=>setChatTarget(''),
    uploadImage:async(scope,file)=>{
      if(previewMode)throw Error('La demostración local conserva el flujo sin subir archivos reales.');
      if(busy || loading)throw Error('Espera a que termine la operación actual.');
      if(!originalMime(file).startsWith('image/'))throw Error('Elige una imagen original. Los PDF se añaden como material de referencia.');
      setBusy(true);
      try {
        const reference = scope.supportId ? await rpc('workspace_prepare_support_original',{p_id:scope.supportId,p_title:file.name.slice(0,180)}) : scope.taskId ? await rpc('workspace_prepare_task_reference',{p_deliverable_id:scope.taskId,p_title:file.name.slice(0,180),p_purpose:scope.kind==='assignment'?'assignment':scope.attachments?'conversation':'document_image'}) : data.references.find(row=>row.id===scope.referenceId);
        if(!reference)throw Error('Guarda esta referencia y vuelve a editarla para insertar imágenes.');
        const uploaded=await uploadReferenceOriginal(data.referenceStorage.gateway_url,reference,file);
        const asset=await rpc('workspace_original_descriptor',{p_id:uploaded.id});
        await load(true);return asset;
      } finally{setBusy(false);}
    }
  };
  const { canAssign, canReview } = editionCapabilities(data);
  const canTeam = Boolean(data.team?.areas?.length);
  const canWork = Boolean(context?.units?.length) || Boolean(data.support?.creation_areas?.length || data.support?.documents?.length) || data.tasks.some(item => item.project_id === projectId && taskIsMine(item, userId)) || Object.values(data.areaPermissions || {}).some(item => item['content.create'] || item['task.create']);
  // 1.8.5: cada producción abre en «Inicio»; la sección donde suele trabajar cada persona queda como «Empieza aquí».
  const recommendedSection = initialSection(data, projectId, userId);
  const sections = visibleSections({ canWork, canAssign, canReview, canTeam });
  const visibleSection = section === 'auto' || section === 'assignments' && !canAssign || section === 'reviews' && !canReview ? 'home' : section;
  useArrival(destination, `${projectId}:${visibleSection}`, { deep: true });
  const accountName = previewMode ? previewAccountName || actor.name : user?.nombre_publico || user?.nombre || 'GBA ID';
  const accountSpaces = workspaceSpaces({ name: accountName, units: context?.units || [], personalProfiles, accountArtist, teamOnly: previewMode && teamOnlyPreview, sharedWorks });
  function openSpaceFromAccount(id) {
    setDialog('');
    const space = accountSpaces.find(item => item.id === id);
    if (space?.kind === 'shared') selectScreen('shared');
    else if (space?.kind === 'studio') { if (space.unitId !== unitId) selectUnit(space.unitId); selectScreen('editions'); }
    else if (space?.profile && personalProfiles.length > 1) selectPersonalProfile(space.profile);
    else selectScreen('personal');
  }
  // Avisos de seguridad del GBA ID: revisar abre «Tu cuenta» en esa solicitud; «No fui yo» lleva a hacer una tarjeta nueva.
  function onSecurity(item, outcome) {
    if (outcome === 'review') { setAccountFocus(item.id); setDialog('account'); return; }
    if (outcome === 'error') { setNotice(tr('No pudimos completar la operación. Intenta de nuevo.')); return; }
    if (item.kind === 'approval') { setNotice(tr('Rechazado. Ese aparato no entró.')); return; }
    setNotice(tr('Cerramos la sesión en {device}. Haz una tarjeta nueva por si alguien conoce tu PIN.', { device: item.label }));
    setAccountFocus('card'); setDialog('account');
  }
  async function createProduction(values) { await command('project.create', values); setCreatingProduction(false); setFirstKind(null); }
  const visibleProjects=editionsForScreen(data.projects,studioScreen);
  const look = studioLook((painting?.id === projectId && trying) || project?.palette);
  const navigation = { screen, onScreenChange: selectScreen, context, name: previewMode ? previewAccountName || actor.name : user?.nombre_publico || user?.nombre || 'GBA ID',
    loading: loading || busy, onRefresh: () => navigate(() => void load()), teamOnlyPreview: previewMode && teamOnlyPreview, blocked: Boolean(pendingNavigation),
    personalProfiles, activePersonalProfile, onPersonalProfile: selectPersonalProfile, unitId, onUnit: selectUnit, accountArtist, onAddPersonalProfile, profileSaving,
    onSignOut: previewMode ? undefined : logout, security, onSecurity, onAccount: () => { setAccountFocus(''); setDialog('account'); },
    closedCount: editionsForScreen(data.projects,'closed').length, sharedWorks, onNewStudio: () => navigate(() => setStudioWindow('new')), onInvitation: item => navigate(() => setStudioWindow(item)),
    notifications: <Notifications key={userId} actorId={userId} previewMode={previewMode} previewItems={previewMode ? demoNotifications(demoState.current,actor) : []} onOpen={openNotification} onBell={security.open} blocked={loading || busy || Boolean(pendingNavigation)}/> };
  const artistName = previewMode ? previewAccountName || actor.name : user?.nombre_publico || user?.nombre || '';
  const displayedProject=visibleProjects.some(p=>p.id===projectId)?project:null;
  return <UnitContext.Provider value={context?.units?.find(unit => unit.id === unitId)?.name || ''}><DocumentContext.Provider value={documentContext}><div className="gw gw-editions">
    {previewMode && <div className="gw-demo-flow"><span>Demostración local · prueba el flujo sin modificar datos reales.</span><label>Ver como<select value={demoActorKey} disabled={busy} onChange={event => { const next = event.target.value; if (next === demoActorKey) return; navigate(() => { if (demoStudio) changeUnit('gimg-demo'); setDemoActorKey(next); setSection(calendarPreview && visibleSection === 'calendar' ? 'calendar' : 'auto'); setSelectedId(''); setLoading(true); setData(EMPTY); setNotice(''); }); }}>{Object.entries(DEMO_ACTORS).map(([key, value]) => <option key={key} value={key}>{value.name}</option>)}</select></label></div>}
    {!artistActive && <WorkspaceNavigation {...navigation} />}
    <Main className="gw-main" aria-hidden={Boolean(pendingNavigation) || undefined}>
      {retryProfile && <div className="gw-alert" role="status">No pudimos sincronizar el perfil de {BRAND.name} con tu GBA ID. <button type="button" onClick={retryProfile}>Reintentar</button></div>}
      {artistActive ? <ArtistStoreContext.Provider value={artistStore}><React.Suspense fallback={<><WorkspaceNavigation {...navigation} /><p className="gw-loading" role="status">{tr('Abriendo tu espacio creativo…')}</p></>}>
        <ArtistSpace key={userId} artist={accountArtist} name={artistName} samples={previewMode} target={artistTarget} renderBar={(artistNav, extra) => <WorkspaceNavigation {...navigation} artistNav={artistNav} loading={extra.refreshing} onRefresh={extra.onRefresh} />} />
      </React.Suspense></ArtistStoreContext.Provider> : screen === 'shared' && sharedApi ? <ArtistStoreContext.Provider value={artistStore}><React.Suspense fallback={<p className="gw-loading" role="status">{tr('Abriendo la obra…')}</p>}>
        <SharedWorks key={userId} api={sharedApi} works={sharedWorks} target={sharedTarget} onChanged={() => void loadShared.current()} />
      </React.Suspense></ArtistStoreContext.Provider> : screen === 'personal' && profileSaving && !accountProfile ? <p className="gw-loading" role="status">{tr('Abriendo tu espacio…')}</p> : screen === 'personal' ? <PersonalSpace key={`${userId}:${personalSpaceKind}`} api={personalApi} clock={previewMode ? previewClock : undefined} previewMode={previewMode} name={previewMode ? previewAccountName || actor.name : user?.nombre_publico || user?.nombre || ''} hasTeam={Boolean(context?.units?.length)} profile={activePersonalProfile} artist={accountArtist} launch={personalProfile ? null : launch} onTeam={() => selectScreen('editions')} /> : screen === 'keynotes' && context?.keynotes_access ? <KeynotesWorkspace previewMode={previewMode} /> : <>{screen === 'settings' && <WorkspaceSettings onBack={leaveSettings} backLabel={['editions','closed'].includes(studioScreen) && displayedProject ? tr('Volver a {title}', { title: displayedProject.title }) : tr('Volver')} accountProfile={accountProfile} personalProfiles={personalProfiles} onAddPersonalProfile={onAddPersonalProfile} profileSaving={profileSaving} context={context} data={data} permissions={permissions} command={command} busy={disabled || (previewMode && !demoStudio)} loading={loading} unitId={unitId} projectId={projectId} onUnitChange={selectUnit} onProjectChange={selectProject} previewMode={previewMode} onNotice={setNotice} actorId={userId} peopleCommand={peopleCommand} studio={studio} initialSection={settingsStart ? 'team' : 'general'} startInviting={settingsStart === 'invite'} onRenameStudio={renameStudio} onLeaveStudio={leaveStudio} removedEditions={removedEditions} onColors={setPainting} onRemoveEdition={(...args)=>changeEditionRemoval('project.remove',...args)} onRestoreEdition={item=>changeEditionRemoval('project.restore',item)} />}
        {['editions','closed'].includes(studioScreen) && <div key={studioView} className="gw-studio-view" hidden={screen === 'settings'}>
        {visibleProjects.length > 0 && context?.units?.length > 0 && <EditionTabs projects={visibleProjects} selectedId={projectId} onSelect={selectProject} busy={busy} closed={studioScreen==='closed'}
          onAdd={studioScreen === 'editions' && permissions['project.create'] ? () => setCreatingProduction(value => !value) : undefined} adding={creatingProduction} addDisabled={disabled} />}
        {creatingProduction && studioScreen === 'editions' && <div className="gw-production-create"><NewProduction key={firstKind || 'any'} initialKind={firstKind} busy={disabled || (previewMode && !demoStudio)} onCreate={createProduction} onCancel={() => { setCreatingProduction(false); setFirstKind(null); }} /></div>}
        {loading || (profileLoading && !context?.units?.length) ? <p className="gw-loading" role="status">Abriendo {BRAND.name}…</p> : !context?.units?.length ? <TeamWelcome key={userId} userId={userId} onPersonal={profile => profile ? selectPersonalProfile(profile) : selectScreen('personal')} accountProfile={accountProfile} accountArtist={accountArtist} onProfileChange={onProfileChange} handle={previewMode ? demoActorKey : user?.nombre} name={previewMode ? actor.name : user?.nombre_publico || user?.nombre} busy={loading || busy} onRefresh={() => navigate(() => void load())} onCreateStudio={context?.can_create_studio ? createStudio : undefined} /> : !displayedProject && studio && studioScreen === 'editions' && !data.projects.length ? !creatingProduction && <><StudioStart name={unit.name} canCreate={permissions['project.create']} canInvite={permissions['unit.members.invite']} busy={disabled}
          onKind={kind => { setFirstKind(kind); setCreatingProduction(true); }} onInvite={() => openSettings('invite')} onSettings={() => selectScreen('settings')} onRefresh={() => void load()} /><MentisStart /></> : !displayedProject ? <><div className="gw-empty"><h2>{studioScreen==='closed'?'Todavía no hay producciones cerradas.':'No hay producciones de trabajo disponibles.'}</h2><p>{studioScreen==='closed'?'Las producciones cerradas aparecerán aquí para consulta, según tus accesos.':'Las producciones cerradas se conservan en la sección Cerradas.'}</p>{studioScreen!=='closed' && editionsForScreen(data.projects,'closed').length>0 && <button type="button" onClick={()=>selectScreen('closed')}>Ver producciones cerradas</button>}{permissions['project.create'] && !creatingProduction && <button type="button" onClick={() => setCreatingProduction(true)}>{tr('Nueva producción')}</button>}<button type="button" className="gw-empty-settings" onClick={() => selectScreen('settings')}><Settings size={15} aria-hidden="true" />{tr('Ajustes del estudio')}</button></div>{studioScreen==='editions' && <MentisStart />}</> : <section role="tabpanel" id="workspace-edition-panel" aria-labelledby={`workspace-edition-${projectId}`} tabIndex={0}>
          {isClosedEdition(project) ? <ClosedEdition key={`${project.id}-${notificationTarget?.id||notificationTarget?.reference_id||notificationTarget?.deliverable_id||notificationTarget?.support_id||notificationTarget?.delivery_id||''}`} unitId={unitId} inboxApi={previewMode?undefined:inboxApi} project={project} data={data} actorId={userId} permissions={permissions} imageApi={imageApi} videoApi={videoApi} workApi={workApi} initialTarget={notificationTarget} initialTaskId={notificationTarget?.deliverable_id} onSettings={()=>selectScreen('settings')}/> : <>
          <EditionNavigation section={visibleSection} onSelect={selectSection} canAssign={canAssign} canReview={canReview} canWork={canWork} canTeam={canTeam} onSettings={() => selectScreen('settings')} />
          <div ref={destination} tabIndex={-1} className="gw-calendar-destination" data-production={look ? visibleSection === 'home' ? 'home' : 'page' : undefined} style={look?.style}>
          {visibleSection === 'home' && <ProductionHome key={project.id} project={project} data={data} actorId={userId} sections={sections} recommended={recommendedSection} onSection={selectSection} onPick={pick} now={previewMode ? previewClock() : undefined} look={look} onColors={permissions['project.update'] ? () => setPainting(project) : undefined}
            onRemind={(item, body) => command('comment.add', reminder(item, body), item.revision)} />}
          {visibleSection === 'work' && <PersonalWork ultramarApi={ultramarApi} key={`${project.id}-${userId}`} initialSupportId={selectedSupportId} initialDeliveryId={notificationTarget?.delivery_id} initialAnchorId={notificationTarget?.anchor_id} initialImageNoteId={notificationTarget?.image_note_id} initialImageVersionId={notificationTarget?.image_version_id} imageApi={imageApi} videoApi={videoApi} inboxApi={previewMode ? undefined : inboxApi} unitId={unitId} supportApi={supportApi} project={project} data={data} task={task} actorId={userId} command={command} api={workApi} previewMode={previewMode} busy={disabled} onPick={item => pick(item, 'work')} onDirtyChange={setHasDraft} onReference={() => selectSection('documents')} referenceApi={referenceApi} />}
          {visibleSection === 'team' && <TeamWorkspace project={project} data={data} actorId={userId} onOpenTask={item=>pick(item,taskIsMine(item,userId)?'work':data.taskPermissions?.[item.id]?.['task.assign']?'assignments':'reviews')} onOpenDocument={item=>navigate(()=>{if(item.document_kind){setSelectedSupportId(item.id);setSection('work');}else{setNotificationTarget({reference_id:item.id});setSection('documents');}})}/>}
          {visibleSection === 'assignments' && <AreaAssignments ultramarApi={ultramarApi} imageApi={imageApi} videoApi={videoApi} project={project} data={data} task={task} command={command} busy={disabled} onPick={item => pick(item, 'assignments')} onReview={item => pick(item, 'reviews')} referenceApi={referenceApi} />}
          {visibleSection === 'reviews' && <EditionReviews imageApi={imageApi} videoApi={videoApi} initialNoteId={notificationTarget?.image_note_id} initialVersionId={notificationTarget?.image_version_id} actorId={userId} previewMode={previewMode} project={project} data={data} task={section === 'auto' ? undefined : task} command={command} busy={disabled} onPick={item => pick(item, 'reviews')} />}
          {visibleSection === 'documents' && <EditionDocuments initialTaskId={notificationTarget?.deliverable_id || selectedId} initialReferenceId={notificationTarget?.reference_id} key={`${project.id}-${notificationTarget?.reference_id || notificationTarget?.deliverable_id || selectedId}`} project={project} data={data} actorId={userId} permissions={permissions} referenceApi={referenceApi} onDirtyChange={setHasDraft} busy={disabled} onOpenTask={item => pick(item, 'work')} />}
          {visibleSection === 'mention' && <MentionDocument target={notificationTarget} previewMode={previewMode} previewState={demoState.current} onOpenCurrent={target=>{setNotificationTarget(target);const current=data.tasks.find(item=>item.id===target.deliverable_id);if(target.reference_id)setSection('documents');else if(current)pick(current);else setSection('documents');}}/>}
          {visibleSection === 'calendar' && <EditionCalendar key={`${project.id}-${userId}`} actorId={userId} project={project} data={data} permissions={permissions} command={command} busy={disabled} onPick={pick} />}
          </div>
          </>}
        </section>}
      </div>}</>}
    </Main>
    {studioWindow === 'new' && <NewStudio onCreate={createStudio} onDismiss={() => setStudioWindow(null)} />}
    {studioWindow?.unit_id && <StudioInvitation key={studioWindow.unit_id} invitation={studioWindow} onAnswer={answerInvitation} onDismiss={() => setStudioWindow(null)} />}
    {dialog === 'account' && <AccountView name={accountName} initialsFrom={accountName} spaces={accountSpaces} onSpace={openSpaceFromAccount} onDismiss={() => setDialog('')}
      storage={!previewMode && <AccountStorage store={artistStore} onMessage={setNotice} />} security={security} focus={accountFocus} onMessage={setNotice} />}
    {painting && <ColorsModal title={tr('Colores de la producción')} name={painting.title} parts={STUDIO_PARTS} original={STUDIO_ORIGINAL} palette={validColors(painting.palette)} busy={disabled}
      hint={tr('Los ve todo el equipo de esta producción. En las pestañas de trabajo sólo cambian los botones y el fondo, para que el arte se vea como es.')} label={tr('Así se verá el inicio de la producción')} fieldLabel={tr('Colores de la producción')}
      onPreview={setTrying} onSave={colors => saveColors(painting, colors)} onDismiss={() => { setTrying(null); setPainting(null); }} />}
    <SaveNotice message={notice} onDismiss={() => setNotice('')} />
    {pendingNavigation && <DraftExitDialog onStay={() => setPendingNavigation(null)} onDiscard={() => { const next = pendingNavigation; setPendingNavigation(null); setHasDraft(false); setStudioView(value => value + 1); next(); }} />}
  </div></DocumentContext.Provider></UnitContext.Provider>;
}
