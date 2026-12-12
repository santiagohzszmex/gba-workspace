import React, { Fragment, lazy, Suspense, useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import Workspace from '../views/Workspace';
import TeamWelcome from './TeamWelcome';
import WorkspaceAuth from './WorkspaceAuth';
import { isWorkspaceProfile, PROFILES } from './onboardingModel.mjs';
import { pendingWorkspaceProfile, queueWorkspaceProfile, syncWorkspaceProfile } from './workspaceAccountProfile';

const SpacesWorkspacePreview = import.meta.env.DEV ? lazy(() => import('./SpacesWorkspacePreview')) : null;

function WorkspaceAccess({ preview }) {
  const [mode, setMode] = useState(null);
  const [welcome, setWelcome] = useState(null);

  function openAccess(nextMode, progress) {
    if (nextMode === 'register' && !isWorkspaceProfile(progress.profile)) {
      setWelcome({ ...progress, step: 'profile' });
      setMode(null);
      return;
    }
    setWelcome(progress);
    setMode(nextMode);
  }

  function saveWelcome(userId, action) {
    if (action === 'register') queueWorkspaceProfile(userId, welcome?.profile);
  }

  if (mode) return <WorkspaceAuth initialMode={mode} registrationProfile={PROFILES[welcome?.profile]?.label}
    onRegistrationStart={() => openAccess('register', welcome)} onBack={() => setMode(null)} onAuthenticated={saveWelcome} preview={preview} previewState={preview ? new URLSearchParams(globalThis.location?.search || '').get('acceso') || '' : ''} />;
  return <main className="gw gw-ob-access"><TeamWelcome initialStep={welcome?.step} initialProfile={welcome?.profile} initialStage={welcome?.stage} onAccess={openAccess} /></main>;
}

function WorkspaceAccount({ userId, gate: Gate }) {
  const [account, setAccount] = useState({ ready: false, profile: '', failed: false });
  const [request, setRequest] = useState(0);
  const retry = () => setRequest(value => value + 1);

  useEffect(() => {
    let active = true;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    syncWorkspaceProfile(userId, controller.signal)
      .then(profile => { if (active) setAccount({ ready: true, profile, failed: false }); })
      .catch(() => {
        if (active) setAccount(current => ({ ready: true, profile: pendingWorkspaceProfile(userId) || current.profile, failed: true }));
      })
      .finally(() => clearTimeout(timer));
    return () => { active = false; clearTimeout(timer); controller.abort(); };
  }, [userId, request]);

  function changeProfile(profile) {
    if (profile === account.profile && !account.failed) return;
    queueWorkspaceProfile(userId, profile);
    retry();
  }

  return <Gate><Workspace accountProfile={account.profile} profileLoading={!account.ready} onProfileChange={changeProfile} retryProfile={account.failed ? retry : null} /></Gate>;
}

export default function WorkspaceEntry({ gate: Gate = Fragment }) {
  const { user } = useAuth();
  if (import.meta.env.DEV) {
    const params = new URLSearchParams(location.search);
    if (params.get('workspace-preview') === '1') {
      if (params.get('espacios') === '1' || params.get('educacion') === '1') return <Suspense fallback={<p role="status">Abriendo tus espacios…</p>}><SpacesWorkspacePreview /></Suspense>;
      return params.get('bienvenida') === '1' ? <WorkspaceAccess preview /> : <Workspace previewMode />;
    }
  }
  if (!user) return <WorkspaceAccess />;
  return <WorkspaceAccount key={user.id} userId={user.id} gate={Gate} />;
}
