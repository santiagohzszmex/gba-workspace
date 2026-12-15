import { tr } from './i18n.mjs';
import React, { useRef } from 'react';
import { BookOpen, Layers, Settings, RefreshCw, Archive, UserRound } from 'lucide-react';
import { brandIcon64 } from './brandAssets';
import { BRAND } from './brand.mjs';
import { productionTag } from './productionKinds.mjs';
import { EDITION_SECTIONS, visibleSections } from './homeModel.mjs';
import { PROFILES } from './onboardingModel.mjs';
import WorkspaceMenu from './WorkspaceMenu';

export function WorkspaceBrand() {
  return <div className="gw-brand"><img src={brandIcon64} width="32" height="32" alt="" /><strong>{BRAND.name}</strong></div>;
}

export function WorkspaceNavigation({ screen, onScreenChange, context, name, loading, onRefresh, blocked, notifications, closedCount = 0, embeddedPreview = false, teamOnlyPreview = false, personalProfiles = [], activePersonalProfile, onPersonalProfile }) {
  const bothSchoolProfiles = personalProfiles.includes('student') && personalProfiles.includes('teacher');
  const personalLabel = profile => profile === 'freelance' ? tr(PROFILES[profile].label) : bothSchoolProfiles ? `${tr('Mi espacio')} · ${tr(PROFILES[profile].label)}` : tr("Mi espacio");
  return <header className="gw-topbar" aria-hidden={blocked || undefined}>
    {!embeddedPreview && <WorkspaceBrand />}
    <nav className="gw-global-nav" aria-label={tr("Menú general")}>
      {!teamOnlyPreview && (personalProfiles.length > 1 ? <WorkspaceMenu label={screen === 'personal' && activePersonalProfile === 'freelance' ? tr(PROFILES.freelance.label) : tr("Mi espacio")} icon={UserRound}
        current={screen === 'personal' ? activePersonalProfile : undefined} entries={personalProfiles.map(id => ({ id, label: personalLabel(id), action: () => onPersonalProfile(id) }))} />
        : <button type="button" aria-current={screen === 'personal' ? 'page' : undefined} onClick={() => onScreenChange('personal')}><UserRound size={16} aria-hidden="true" />{tr("Mi espacio")}</button>)}
      <button type="button" aria-current={screen === 'editions' ? 'page' : undefined} onClick={() => onScreenChange('editions')}><Layers size={16} aria-hidden="true" />{tr("Producciones")}</button>
      <button type="button" aria-current={screen === 'closed' ? 'page' : undefined} onClick={() => onScreenChange('closed')}><Archive size={16} aria-hidden="true"/>{tr("Cerradas")}{closedCount>0 && <small>{closedCount}</small>}</button>
      {context?.keynotes_access && <button type="button" aria-current={screen === 'keynotes' ? 'page' : undefined} onClick={() => onScreenChange('keynotes')}><BookOpen size={16} aria-hidden="true" />Keynotes</button>}
    </nav>
    <div className="gw-account">
      <span className="gw-account-name">{name}</span>{notifications}
      <button type="button" className="gw-refresh" aria-label={`Actualizar ${BRAND.name}`} title={`Actualizar ${BRAND.name}`} disabled={loading} onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" /></button>
      <button type="button" aria-label={tr("Configuración")} aria-current={screen === 'settings' ? 'page' : undefined} onClick={() => onScreenChange('settings')}><Settings size={16} aria-hidden="true" /><span>{tr("Configuración")}</span></button>
    </div>
  </header>;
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

export function EditionNavigation({ section, onSelect, canAssign, canReview, canWork, canTeam = false }) {
  return <nav className="gw-section-nav" aria-label={tr("Trabajo de la producción")}>
    {visibleSections({ canWork, canAssign, canReview, canTeam }).map(id => <button type="button" key={id} aria-current={section === id ? 'page' : undefined} onClick={() => onSelect(id)}>{tr(EDITION_SECTIONS[id])}</button>)}
  </nav>;
}
