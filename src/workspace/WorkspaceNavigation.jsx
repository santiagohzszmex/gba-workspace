import { tr } from './i18n.mjs';
import React, { useRef } from 'react';
import { BookOpen, Layers, Archive, Settings } from 'lucide-react';
import { brandIcon64 } from './brandAssets';
import { BRAND } from './brand.mjs';
import { productionTag } from './productionKinds.mjs';
import { EDITION_SECTIONS, visibleSections } from './homeModel.mjs';
import { OFFERED_PERSONAL_PROFILES, PROFILES } from './onboardingModel.mjs';
import SpacesBar from './SpacesBar';

export function WorkspaceBrand() {
  return <div className="gw-brand"><img src={brandIcon64} width="32" height="32" alt="" /><strong>{BRAND.name}</strong></div>;
}

// Barra de la app: la barra común de todos los espacios (SpacesBar), sin logo. A la izquierda, tus espacios
// (Mi espacio, tu espacio de artista y cada estudio) y cómo agregar uno; al centro, lo que tiene el estudio;
// a la derecha, avisos, actualizar y tu cuenta (Configuración y Cerrar sesión).
export function workspaceSpaces({ name, units = [], personalProfiles = [], accountArtist, teamOnly = false }) {
  const personal = teamOnly ? [] : (personalProfiles.length ? personalProfiles : ['']).map(profile => profile === 'freelance'
    ? { id: 'personal:freelance', kind: 'artist', profile, name: accountArtist?.alias || name || tr('Tu espacio creativo'), avatarName: accountArtist?.alias || name || '', category: tr('Artista') }
    : { id: `personal:${profile}`, kind: 'personal', profile, name: tr('Mi espacio'), avatarName: name || '', category: profile ? tr(PROFILES[profile].label) : tr('Personal') });
  const studios = units.map(unit => ({ id: `unit:${unit.id}`, kind: 'studio', unitId: unit.id, name: unit.name, category: tr('Estudio') }));
  return [...personal, ...studios];
}

// «Ajustes del espacio»: el engrane pequeño al final de la fila de secciones de cada espacio.
export function SpaceSettingsButton({ onClick }) {
  return <button type="button" className="gw-space-settings" aria-label={tr('Ajustes del espacio')} title={tr('Ajustes del espacio')} onClick={onClick}><Settings size={17} aria-hidden="true" /></button>;
}

export function spaceToAdd(profile) {
  return profile === 'freelance' ? { label: tr('Espacio de artista'), hint: tr('Tu obra, de la idea al estreno') }
    : profile === 'student' ? { label: tr('Mi espacio de estudiante'), hint: tr('Clases, tareas y calificaciones') }
      : { label: tr(PROFILES[profile].label), hint: tr(PROFILES[profile].hint) };
}

export function WorkspaceNavigation({ screen, onScreenChange, context, name, loading, onRefresh, blocked, notifications, closedCount = 0, teamOnlyPreview = false,
  personalProfiles = [], activePersonalProfile, onPersonalProfile, unitId, onUnit, accountArtist, onAddPersonalProfile, profileSaving = false, onSignOut,
  onAccount, security = null, onSecurity, artistNav = null }) {
  const units = context?.units || [];
  const spaces = workspaceSpaces({ name, units, personalProfiles, accountArtist, teamOnly: teamOnlyPreview });
  const inStudio = ['editions', 'closed', 'keynotes'].includes(screen);
  const fromScreen = screen === 'personal' ? `personal:${personalProfiles.includes(activePersonalProfile) ? activePersonalProfile : personalProfiles[0] || ''}`
    : inStudio ? `unit:${unitId || units[0]?.id}` : null;
  // En Configuración la barra se queda en el último espacio que abriste.
  const last = useRef(fromScreen);
  if (fromScreen) last.current = fromScreen;
  const currentSpace = spaces.find(item => item.id === (fromScreen || last.current))?.id || spaces[0]?.id;
  const current = spaces.find(item => item.id === currentSpace);

  function openSpace(id) {
    const space = spaces.find(item => item.id === id);
    if (!space) return;
    if (space.kind === 'studio') {
      if (space.unitId !== unitId) onUnit?.(space.unitId);
      if (!inStudio) onScreenChange('editions');
    } else if (personalProfiles.length > 1 && space.profile) onPersonalProfile(space.profile);
    else onScreenChange('personal');
  }
  const addSpaces = teamOnlyPreview || !onAddPersonalProfile ? [] : OFFERED_PERSONAL_PROFILES
    .filter(profile => !personalProfiles.includes(profile) && !(profile === 'student' && personalProfiles.includes('teacher')))
    .map(profile => ({ id: profile, ...spaceToAdd(profile), disabled: profileSaving, action: () => { onAddPersonalProfile(profile); onPersonalProfile(profile); } }));
  const nav = current?.kind === 'studio' ? [
    { id: 'editions', label: tr('Producciones'), icon: Layers, current: screen === 'editions', action: () => onScreenChange('editions') },
    { id: 'closed', label: tr('Cerradas'), icon: Archive, count: closedCount, current: screen === 'closed', action: () => onScreenChange('closed') },
    ...(context?.keynotes_access ? [{ id: 'keynotes', label: 'Keynotes', icon: BookOpen, current: screen === 'keynotes', action: () => onScreenChange('keynotes') }] : []),
  ] : [];
  if (current?.kind === 'artist' && artistNav) nav.push(...artistNav);
  if (!current) return null;
  return <SpacesBar spaces={spaces} currentSpace={currentSpace} onSpace={openSpace} nav={nav} blocked={blocked}
    notificationsSlot={notifications} refreshing={loading} onRefresh={onRefresh} addSpaces={addSpaces}
    addHint={units.length ? '' : tr('¿Trabajas con un estudio? Pide que te invite con tu GBA ID.')}
    account={{ name: name || 'GBA ID', initialsFrom: name, entries: [{ id: 'account', label: tr('Tu GBA ID y seguridad') }] }}
    onAccount={id => onAccount?.(id)} onSignOut={onSignOut} security={security} onSecurity={onSecurity} />;
}

export function EditionTabs({ projects, selectedId, onSelect, busy, closed = false, label = closed ? tr("Cerradas") : tr("Producciones"), listLabel = closed ? tr("Producciones cerradas") : tr("Producciones en trabajo") }) {
  const buttons = useRef([]);
  const selectedIndex = Math.max(0, projects.findIndex(project => project.id === selectedId));

  function move(event, index) {
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % projects.length;
    else if (event.key === 'ArrowLeft') next = (index - 1 + projects.length) % projects.length;
    else if (event.key === 'Home') next = 0;
    else if (event.key === 'End') next = projects.length - 1;
    else return;
    event.preventDefault();
    buttons.current[next]?.focus();
    onSelect(projects[next].id);
  }

  return <div className="gw-edition-strip">
    <span className="gw-edition-label">{label}</span>
    <div className="gw-edition-tabs" role="tablist" aria-label={listLabel}>
      {projects.map((project, index) => <button
        type="button" role="tab" key={project.id} id={`workspace-edition-${project.id}`}
        aria-selected={project.id === selectedId} aria-controls="workspace-edition-panel"
        tabIndex={index === selectedIndex ? 0 : -1} disabled={busy}
        ref={element => { buttons.current[index] = element; }}
        onKeyDown={event => move(event, index)} onClick={() => onSelect(project.id)}
      >{project.title}{productionTag(project) && <small>{productionTag(project)}</small>}{project.status === 'archived' && <small>{tr("Archivada")}</small>}</button>)}
    </div>
  </div>;
}

export function EditionNavigation({ section, onSelect, canAssign, canReview, canWork, canTeam = false, onSettings }) {
  return <nav className="gw-section-nav" aria-label={tr("Trabajo de la producción")}>
    {visibleSections({ canWork, canAssign, canReview, canTeam }).map(id => <button type="button" key={id} aria-current={section === id ? 'page' : undefined} onClick={() => onSelect(id)}>{tr(EDITION_SECTIONS[id])}</button>)}
    {onSettings && <SpaceSettingsButton onClick={onSettings} />}
  </nav>;
}
