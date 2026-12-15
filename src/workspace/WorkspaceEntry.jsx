import React, { Fragment, lazy, Suspense, useEffect, useRef, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useWorkspaceLanguage } from './LanguageSelect';
import { tr } from './i18n.mjs';
import Workspace from '../views/Workspace';
import TeamWelcome from './TeamWelcome';
import WorkspaceAuth from './WorkspaceAuth';
import ClosedBeta from './ClosedBeta';
import { checkAppAccess } from './appAccess';
import { isWorkspaceProfile, PROFILES, workspacePersonalProfiles } from './onboardingModel.mjs';
import { pendingWorkspaceProfile, queueWorkspaceProfile, sameWorkspaceProfile, syncWorkspaceProfile } from './workspaceAccountProfile';

const SpacesWorkspacePreview = import.meta.env.DEV ? lazy(() => import('./SpacesWorkspacePreview')) : null;
const ArtistSpace = import.meta.env.DEV ? lazy(() => import('./ArtistSpace')) : null;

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
    if (action === 'register' || (action === 'login' && welcome?.profile === 'freelance' && welcome.step === 'next')) {
      queueWorkspaceProfile(userId, welcome?.profile, welcome?.artist, action === 'login');
    }
  }

  const artistRegistration = welcome?.profile === 'freelance' && welcome.step === 'next';
  const showExample = import.meta.env.DEV && preview && example !== null;
  if (mode) return <>
    <div hidden={showExample}><WorkspaceAuth initialMode={mode} registrationProfile={welcome?.profile !== 'freelance' || artistRegistration ? PROFILES[welcome?.profile]?.label : undefined}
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
  const [request, setRequest] = useState(0);
  useEffect(() => {
    let active = true;
    setState(current => ({ ...current, checking: true }));
    checkAppAccess(userId).then(decision => { if (active) setState(decision); });
    return () => { active = false; };
  }, [userId, request]);
  if (state.status === 'allowed') return children;
  if (state.status === 'checking') return <main className="gw"><p className="gw-loading" role="status">{tr('Comprobando tu acceso…')}</p></main>;
  return <ClosedBeta status={state.status} handle={user?.nombre} checking={Boolean(state.checking)} onRetry={() => setRequest(value => value + 1)} onLogout={logout} />;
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

// Demo local: los perfiles viven en memoria para probar «Agregar un espacio» desde la barra.
function PreviewWorkspace() {
  const [profiles, setProfiles] = useState(() => (new URLSearchParams(location.search).get('perfiles') || '').split(',').filter(isWorkspaceProfile));
  return <Workspace previewMode accountProfile={profiles[0] || ''} accountProfiles={profiles}
    onAddPersonalProfile={profile => setProfiles(current => current.includes(profile) ? current : [...current, profile])} />;
}

export default function WorkspaceEntry({ gate: Gate = Fragment }) {
  useWorkspaceLanguage();
  const { user } = useAuth();
  if (import.meta.env.DEV) {
    const params = new URLSearchParams(location.search);
    if (params.get('workspace-preview') === '1') {
      if (params.get('beta-cerrada')) return <ClosedBeta status={params.get('beta-cerrada') === 'error' ? 'error' : 'denied'} handle="ana.lopez" onRetry={() => {}} onLogout={() => {}} />;
      if (params.get('independiente') === '1') return <Suspense fallback={<p role="status">{tr('Abriendo tu espacio creativo…')}</p>}><ArtistSpace /></Suspense>;
      if (params.get('espacios') === '1' || params.get('educacion') === '1') return <Suspense fallback={<p role="status">{tr('Abriendo tus espacios…')}</p>}><SpacesWorkspacePreview /></Suspense>;
      return params.get('bienvenida') === '1' ? <WorkspaceAccess preview /> : <PreviewWorkspace />;
    }
  }
  if (!user) return <WorkspaceAccess />;
  return <AppAccessGate key={user.id} userId={user.id}><WorkspaceAccount userId={user.id} gate={Gate} /></AppAccessGate>;
}
