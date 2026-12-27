import { tr } from './i18n.mjs';
import React, { useEffect, useRef } from 'react';
import { BookOpen, Layers, Archive, Plus, Settings } from 'lucide-react';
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
export function workspaceSpaces({ name, units = [], personalProfiles = [], accountArtist, teamOnly = false, sharedWorks = [] }) {
  const personal = teamOnly ? [] : (personalProfiles.length ? personalProfiles : ['']).map(profile => profile === 'freelance'
    ? { id: 'personal:freelance', kind: 'artist', profile, name: accountArtist?.alias || name || tr('Tu espacio creativo'), avatarName: accountArtist?.alias || name || '', category: tr('Artista') }
    : { id: `personal:${profile}`, kind: 'personal', profile, name: tr('Mi espacio'), avatarName: name || '', category: profile ? tr(PROFILES[profile].label) : tr('Personal') });
  const studios = units.map(unit => ({ id: `unit:${unit.id}`, kind: 'studio', unitId: unit.id, name: unit.name, category: tr('Estudio') }));
  // Obras de otros artistas en las que colaboras: sólo aparece si alguien comparte una contigo.
  const invited = sharedWorks.filter(item => item.status === 'invited').length;
  const shared = teamOnly || !sharedWorks.length ? [] : [{ id: 'shared', kind: 'shared', name: tr('Compartidas contigo'), category: invited ? tr(invited === 1 ? '1 invitación nueva' : '{n} invitaciones nuevas', { n: invited }) : tr('Obras de otros artistas') }];
  return [...personal, ...studios, ...shared];
}

// Fila que se desliza cuando no cabe (pestañas o secciones). Lo elegido siempre queda a la vista y la rueda
// del mouse también la mueve. Los botones fijos («+» y el engrane) van fuera de ella.
function useSlidingRow(current) {
  const row = useRef(null);
  useEffect(() => {
    const element = row.current;
    if (!element) return undefined;
    const onWheel = event => {
      if (element.scrollWidth <= element.clientWidth || Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      const before = element.scrollLeft;
      element.scrollLeft += event.deltaY;
      if (element.scrollLeft !== before) event.preventDefault();
    };
    element.addEventListener('wheel', onWheel, { passive: false });
    return () => element.removeEventListener('wheel', onWheel);
  }, []);
  useEffect(() => {
    const element = row.current, chosen = element?.querySelector('[aria-selected=true], [aria-current=page]');
    if (!chosen) return;
    const box = element.getBoundingClientRect(), item = chosen.getBoundingClientRect(), edge = 24;
    if (item.left < box.left) element.scrollLeft -= box.left - item.left + edge;
    else if (item.right > box.right - edge) element.scrollLeft += item.right - box.right + edge;
  }, [current]);
  return row;
}

// Fila de secciones, igual en todos los espacios: las secciones se deslizan y el engrane se queda fijo a la derecha.
export function SectionBar({ label, sections, current, onSelect, onSettings, children }) {
  const row = useSlidingRow(current);
  return <div className="gw-sections-bar">
    <nav className="gw-section-nav" aria-label={label} ref={row}>
      {sections.map(([id, text]) => <button type="button" key={id} aria-current={current === id ? 'page' : undefined} onClick={() => onSelect(id)}>{text}</button>)}
    </nav>
    {children}
    {onSettings && <SpaceSettingsButton onClick={onSettings} />}
  </div>;
}

// «Ajustes del espacio»: el engrane fijo al final de la fila de secciones de cada espacio.
export function SpaceSettingsButton({ onClick }) {
  return <button type="button" className="gw-bar-action gw-space-settings" aria-label={tr('Ajustes del espacio')} title={tr('Ajustes del espacio')} onClick={onClick}><Settings size={17} aria-hidden="true" /></button>;
}

export function spaceToAdd(profile) {
  return profile === 'freelance' ? { label: tr('Espacio de artista'), hint: tr('Tu obra, de la idea al estreno') }
    : { label: tr(PROFILES[profile].label), hint: tr(PROFILES[profile].hint) };
}

export function WorkspaceNavigation({ screen, onScreenChange, context, name, loading, onRefresh, blocked, notifications, closedCount = 0, teamOnlyPreview = false,
  personalProfiles = [], activePersonalProfile, onPersonalProfile, unitId, onUnit, accountArtist, onAddPersonalProfile, profileSaving = false, onSignOut,
  onAccount, security = null, onSecurity, artistNav = null, sharedWorks = [], onNewStudio, onInvitation }) {
  const units = context?.units || [];
  const spaces = workspaceSpaces({ name, units, personalProfiles, accountArtist, teamOnly: teamOnlyPreview, sharedWorks });
  const inStudio = ['editions', 'closed', 'keynotes'].includes(screen);
  const fromScreen = screen === 'shared' ? 'shared' : screen === 'personal' ? `personal:${personalProfiles.includes(activePersonalProfile) ? activePersonalProfile : personalProfiles[0] || ''}`
    : inStudio ? `unit:${unitId || units[0]?.id}` : null;
  // En Configuración la barra se queda en el último espacio que abriste.
  const last = useRef(fromScreen);
  if (fromScreen) last.current = fromScreen;
  const currentSpace = spaces.find(item => item.id === (fromScreen || last.current))?.id || spaces[0]?.id;
  const current = spaces.find(item => item.id === currentSpace);

  function openSpace(id) {
    const space = spaces.find(item => item.id === id);
    if (!space) return;
    if (space.kind === 'shared') onScreenChange('shared');
    else if (space.kind === 'studio') {
      if (space.unitId !== unitId) onUnit?.(space.unitId);
      if (!inStudio) onScreenChange('editions');
    } else if (personalProfiles.length > 1 && space.profile) onPersonalProfile(space.profile);
    else onScreenChange('personal');
  }
  const addSpaces = teamOnlyPreview || !onAddPersonalProfile ? [] : OFFERED_PERSONAL_PROFILES
    .filter(profile => !personalProfiles.includes(profile) && !(profile === 'student' && personalProfiles.includes('teacher')))
    .map(profile => ({ id: profile, ...spaceToAdd(profile), disabled: profileSaving, action: () => { onAddPersonalProfile(profile); onPersonalProfile(profile); } }));
  // Las invitaciones a un estudio van primero; crear uno sólo aparece si la base dice que puedes.
  if (!teamOnlyPreview && onInvitation) addSpaces.unshift(...(context?.studio_invitations || []).map(item => ({ id: `invitation:${item.unit_id}`, label: item.name, hint: tr('Te invita {name}', { name: item.from || `@${item.handle}` }), action: () => onInvitation(item) })));
  if (!teamOnlyPreview && onNewStudio && context?.can_create_studio) addSpaces.push({ id: 'studio', label: tr('Crear un estudio'), hint: tr('Para producir con tu equipo'), action: onNewStudio });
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

// Producciones de un estudio o de un artista: las pestañas se deslizan y el «+» se queda fijo a la derecha.
export function EditionTabs({ projects, selectedId, onSelect, busy, onAdd, adding = false, addDisabled = false, closed = false, label = closed ? tr("Cerradas") : tr("Producciones"), listLabel = closed ? tr("Producciones cerradas") : tr("Producciones en trabajo") }) {
  const buttons = useRef([]);
  const row = useSlidingRow(`${selectedId}:${projects.length}`);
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

  return <div className="gw-production-bar"><div className="gw-edition-strip">
    <span className="gw-edition-label">{label}</span>
    <div className="gw-edition-tabs" role="tablist" aria-label={listLabel} ref={row}>
      {projects.map((project, index) => <button
        type="button" role="tab" key={project.id} id={`workspace-edition-${project.id}`}
        aria-selected={project.id === selectedId} aria-controls="workspace-edition-panel"
        tabIndex={index === selectedIndex ? 0 : -1} disabled={busy}
        ref={element => { buttons.current[index] = element; }}
        onKeyDown={event => move(event, index)} onClick={() => onSelect(project.id)}
      >{project.title}{productionTag(project) && <small>{productionTag(project)}</small>}{project.status === 'archived' && <small>{tr("Archivada")}</small>}</button>)}
    </div>
  </div>
  {onAdd && <button type="button" className="gw-bar-action gw-production-add" aria-label={tr('Nueva producción')} title={tr('Nueva producción')} aria-expanded={adding} disabled={addDisabled} onClick={onAdd}><Plus size={18} aria-hidden="true" /></button>}
  </div>;
}

export function EditionNavigation({ section, onSelect, canAssign, canReview, canWork, canTeam = false, onSettings }) {
  const sections = visibleSections({ canWork, canAssign, canReview, canTeam }).map(id => [id, tr(EDITION_SECTIONS[id])]);
  return <SectionBar label={tr("Trabajo de la producción")} sections={sections} current={section} onSelect={onSelect} onSettings={onSettings} />;
}
