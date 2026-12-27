import React, { Fragment, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWorkspaceLanguage } from './LanguageSelect';
import { tr } from './i18n.mjs';
import Workspace from '../views/Workspace';
import TeamWelcome from './TeamWelcome';
import WorkspaceAuth from './WorkspaceAuth';
import ClosedBeta from './ClosedBeta';
import { checkAppAccess, joinWaitlist, leaveWaitlist, readWaitlist } from './appAccess';
import { isWorkspaceProfile, PROFILES, workspacePersonalProfiles } from './onboardingModel.mjs';
import { pendingWorkspaceProfile, queueWorkspaceProfile, sameWorkspaceProfile, syncWorkspaceProfile } from './workspaceAccountProfile';

const SpacesWorkspacePreview = import.meta.env.DEV ? lazy(() => import('./SpacesWorkspacePreview')) : null;
const ArtistSpace = import.meta.env.DEV ? lazy(() => import('./ArtistSpace')) : null;
// Mentis como widget de Inicio: sólo en la demo local (`&mentis=1`, `&mentis=cenzontle` para ver lo que se abriría primero o `&mentis=empezado` sin la bienvenida). Apagado en lo publicado.
// Sus archivos sólo están en la copia de trabajo; sin ellos, la app compila igual.
const mentisDemo = import.meta.env.DEV ? Object.values(import.meta.glob('./MentisHome.jsx'))[0] : null;
const MentisHome = mentisDemo ? lazy(mentisDemo) : null;

function WorkspaceAccess({ preview }) {
  const [mode, setMode] = useState(null);
  const [welcome, setWelcome] = useState(null);
  const [example, setExample] = useState(null);
  const exampleTrigger = useRef(null);
  useEffect(() => {
    if (example !== null || !exampleTrigger.current) return;
    exampleTrigger.current.focus();
    exampleTrigger.current = null;
  }, [example]);

  function showArtistExample(name, trigger) {
    exampleTrigger.current = trigger;
    setExample(name);
  }

  function openAccess(nextMode, progress) {
    const unfinishedArtist = progress?.profile === 'freelance' && progress.step !== 'next';
    if (nextMode === 'register' && (!isWorkspaceProfile(progress?.profile) || unfinishedArtist)) {
      setWelcome({ ...progress, step: progress?.profile === 'freelance' ? 'artist' : 'profile' });
      setMode(null);
      return;
    }
    setWelcome(progress);
    setMode(nextMode);
  }

  function saveWelcome(userId, action) {
    // Si eligió un perfil antes de entrar con una cuenta que ya tenía, se recuerda: no se le vuelve a preguntar. En una cuenta
    // que ya tiene perfil sólo se suma ese espacio.
    if (isWorkspaceProfile(welcome?.profile)) {
      queueWorkspaceProfile(userId, welcome?.profile, welcome?.artist, action === 'login');
    }
  }

  const artistRegistration = welcome?.profile === 'freelance' && welcome.step === 'next';
  const guided = isWorkspaceProfile(welcome?.profile) && (welcome.profile !== 'freelance' || artistRegistration);
  const showExample = import.meta.env.DEV && preview && example !== null;
  if (mode) return <>
    <div hidden={showExample}><WorkspaceAuth initialMode={mode} registrationProfile={guided ? PROFILES[welcome.profile].label : undefined} guided={guided} onPreviewDone={preview ? name => openNewDemo(welcome?.profile, name) : undefined}
      artistRegistration={artistRegistration} onArtistPreview={preview && artistRegistration ? showArtistExample : undefined}
      onRegistrationStart={() => openAccess('register', welcome)} onBack={() => setMode(null)} onAuthenticated={saveWelcome} preview={preview} previewState={preview ? new URLSearchParams(globalThis.location?.search || '').get('acceso') || '' : ''} /></div>
    {showExample && <Suspense fallback={<p role="status">{tr('Abriendo tu espacio creativo…')}</p>}><ArtistSpace artist={welcome.artist} name={example} onBack={() => setExample(null)} /></Suspense>}
  </>;
  return <main className="gw gw-ob-access"><TeamWelcome initialStep={welcome?.step} initialProfile={welcome?.profile} initialArtist={welcome?.artist} initialStage={welcome?.stage} onAccess={openAccess} /></main>;
}

// Beta cerrada: sólo entra quien tiene cargo en un equipo o fue invitado a mano (lo decide y lo exige el servidor).
function AppAccessGate({ userId, children }) {
  const { user, logout } = useAuth();
  // El idioma se toma del GBA ID al entrar (sin selector en la bienvenida).
  useEffect(() => { import('./accountLanguage').then(m => m.adoptAccountLanguage()).catch(() => {}); }, [userId]);
  const [state, setState] = useState({ status: 'checking' });
  const [waiting, setWaiting] = useState(false);
  const [request, setRequest] = useState(0);
  const checkedAt = useRef(0), returning = useRef(false);
  useEffect(() => {
    let active = true;
    const quiet = returning.current; returning.current = false;
    checkedAt.current = Date.now();
    setState(current => ({ ...current, checking: true }));
    checkAppAccess(userId).then(async decision => {
      if (quiet && decision.status === 'error') { if (active) setState(current => ({ ...current, checking: false })); return; }
      const listed = decision.status === 'denied' ? Boolean(await readWaitlist()) : false;
      if (active) { setWaiting(listed); setState(decision); }
    });
    return () => { active = false; };
  }, [userId, request]);
  // «Cuando te toque, se abre aquí mismo»: al volver a la ventana se pregunta otra vez, como mucho una vez por minuto.
  useEffect(() => {
    if (state.status !== 'denied') return undefined;
    const back = () => { if (!document.hidden && Date.now() - checkedAt.current >= 60000) { returning.current = true; setRequest(value => value + 1); } };
    window.addEventListener('focus', back); document.addEventListener('visibilitychange', back);
    return () => { window.removeEventListener('focus', back); document.removeEventListener('visibilitychange', back); };
  }, [state.status]);
  if (state.status === 'allowed') return children;
  if (state.status === 'checking') return <main className="gw"><p className="gw-loading" role="status">{tr('Comprobando tu acceso…')}</p></main>;
  return <ClosedBeta status={state.status} handle={user?.nombre} waiting={waiting} checking={Boolean(state.checking)} onRetry={() => setRequest(value => value + 1)} onLogout={logout}
    onJoin={async () => { const answer = await joinWaitlist(); if (answer?.access) setRequest(value => value + 1); else setWaiting(true); }}
    onLeave={async () => { await leaveWaitlist(); setWaiting(false); }} />;
}

// Demo local de la lista de espera: se recuerda en esta pestaña, como en la cuenta.
function PreviewClosedBeta({ kind }) {
  const [waiting, setWaiting] = useState(() => sessionStorage.getItem('gba-demo-espera') === '1');
  const remember = value => { sessionStorage.setItem('gba-demo-espera', value ? '1' : '0'); setWaiting(value); };
  return <ClosedBeta status={kind === 'error' ? 'error' : 'denied'} handle="ana.lopez" waiting={waiting} onJoin={() => remember(true)} onLeave={() => remember(false)} onRetry={() => {}} onLogout={() => {}} />;
}

function WorkspaceAccount({ userId, gate: Gate }) {
  const [account, setAccount] = useState({ ready: false, profile: '', personalProfiles: [], artist: null, failed: false });
  const [profileSaving, setProfileSaving] = useState(false);
  const [request, setRequest] = useState(0);
  const retry = () => setRequest(value => value + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    syncWorkspaceProfile(userId, controller.signal)
      .then(selection => { if (active) setAccount({ ...selection, ready: true, failed: false }); })
      .catch(() => {
        if (active) setAccount(current => {
          const pending = pendingWorkspaceProfile(userId);
          return { ...current, profile: (pending?.preservePrimary && current.profile) || pending?.profile || current.profile,
            personalProfiles: workspacePersonalProfiles([...current.personalProfiles, ...(pending?.personalProfiles || [])]),
            artist: pending?.artist || current.artist, ready: true, failed: true };
        });
      })
      .finally(() => { clearTimeout(timer); if (active) setProfileSaving(false); });
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [userId, request]);

  function changeProfile(profile, artist) {
    if (sameWorkspaceProfile({ profile, artist }, account) && !account.failed) return;
    queueWorkspaceProfile(userId, profile, artist);
    setProfileSaving(true);
    retry();
  }

  function addPersonalProfile(profile) {
    queueWorkspaceProfile(userId, profile, null, true);
    setProfileSaving(true);
    retry();
  }

  return <Gate><Workspace accountProfile={account.profile} accountProfiles={account.personalProfiles} accountArtist={account.artist} profileLoading={!account.ready} profileSaving={profileSaving}
    onProfileChange={changeProfile} onAddPersonalProfile={addPersonalProfile} retryProfile={account.failed ? retry : null} /></Gate>;
}

// Demo local: al terminar el registro de ejemplo se abre una cuenta vacía con ese nombre, para recorrer la entrada completa.
const NEW_DEMO_NAME = 'gba-demo-nombre';
function openNewDemo(profile, name) {
  sessionStorage.setItem(NEW_DEMO_NAME, name);
  for (const key of ['gba-workspace-personal-demo-vacio', `gw-ps-armar:${name}`, `gw-ps-setup-skip:${name}`]) localStorage.removeItem(key);
  location.search = `?workspace-preview=1&sin-equipo=1&vacio=1&nueva=1&perfiles=${profile}${profile === 'studio' ? '&estudios=1' : ''}`;
}

// Demo local: los perfiles viven en memoria para probar «Agregar un espacio» desde la barra.
function PreviewWorkspace() {
  const [profiles, setProfiles] = useState(() => (new URLSearchParams(location.search).get('perfiles') || '').split(',').filter(isWorkspaceProfile));
  const name = /[?&]nueva=1/.test(location.search) ? sessionStorage.getItem(NEW_DEMO_NAME) || undefined : undefined;
  return <Workspace previewMode previewAccountName={name} accountProfile={profiles[0] || ''} accountProfiles={profiles}
    onAddPersonalProfile={profile => setProfiles(current => current.includes(profile) ? current : [...current, profile])} />;
}

export default function WorkspaceEntry({ gate: Gate = Fragment, withMentis = false }) {
  useWorkspaceLanguage();
  const { user } = useAuth();
  if (import.meta.env.DEV) {
    const params = new URLSearchParams(location.search);
    if (params.get('workspace-preview') === '1') {
      if (params.get('beta-cerrada')) return <PreviewClosedBeta kind={params.get('beta-cerrada')} />;
      if (MentisHome && params.get('mentis') && !withMentis) return <Suspense fallback={null}><MentisHome options={{ generation: params.get('mentis') === 'cenzontle' ? 'cenzontle' : 'completo', welcomed: params.get('mentis') === 'empezado' ? { style: { key: 'corto' }, memory: true, talks: true, work: true, train: false } : null }} note="Demo: respuestas ya escritas"><WorkspaceEntry gate={Gate} withMentis /></MentisHome></Suspense>;
      if (params.get('independiente') === '1') return <Suspense fallback={<p role="status">{tr('Abriendo tu espacio creativo…')}</p>}><ArtistSpace /></Suspense>;
      if (params.get('espacios') === '1' || params.get('educacion') === '1') return <Suspense fallback={<p role="status">{tr('Abriendo tus espacios…')}</p>}><SpacesWorkspacePreview /></Suspense>;
      return params.get('bienvenida') === '1' ? <WorkspaceAccess preview /> : <PreviewWorkspace />;
    }
  }
  if (!user) return <WorkspaceAccess />;
  return <AppAccessGate key={user.id} userId={user.id}><WorkspaceAccount userId={user.id} gate={Gate} /></AppAccessGate>;
}
