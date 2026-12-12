import React, { useRef } from 'react';
import { BookOpen, Layers, Settings, RefreshCw, Archive, UserRound } from 'lucide-react';
import { brandIcon64 } from './brandAssets';
import { BRAND } from './brand.mjs';
import { productionTag } from './productionKinds.mjs';
import { EDITION_SECTIONS, visibleSections } from './homeModel.mjs';

export function WorkspaceBrand() {
  return <div className="gw-brand"><img src={brandIcon64} width="32" height="32" alt="" /><strong>{BRAND.name}</strong></div>;
}

export function WorkspaceNavigation({ screen, onScreenChange, context, name, loading, onRefresh, blocked, notifications, closedCount = 0, embeddedPreview = false }) {
  return <header className="gw-topbar" aria-hidden={blocked || undefined}>
    {!embeddedPreview && <WorkspaceBrand />}
    <nav className="gw-global-nav" aria-label="Menú general">
      <button type="button" aria-current={screen === 'personal' ? 'page' : undefined} onClick={() => onScreenChange('personal')}><UserRound size={16} aria-hidden="true" />Mi espacio</button>
      <button type="button" aria-current={screen === 'editions' ? 'page' : undefined} onClick={() => onScreenChange('editions')}><Layers size={16} aria-hidden="true" />Producciones</button>
      <button type="button" aria-current={screen === 'closed' ? 'page' : undefined} onClick={() => onScreenChange('closed')}><Archive size={16} aria-hidden="true"/>Cerradas{closedCount>0 && <small>{closedCount}</small>}</button>
      {context?.keynotes_access && <button type="button" aria-current={screen === 'keynotes' ? 'page' : undefined} onClick={() => onScreenChange('keynotes')}><BookOpen size={16} aria-hidden="true" />Keynotes</button>}
    </nav>
    <div className="gw-account">
      <span className="gw-account-name">{name}</span>{notifications}
      <button type="button" className="gw-refresh" aria-label="Actualizar Workspace" title="Actualizar Workspace" disabled={loading} onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" /></button>
      <button type="button" aria-label="Configuración" aria-current={screen === 'settings' ? 'page' : undefined} onClick={() => onScreenChange('settings')}><Settings size={16} aria-hidden="true" /><span>Configuración</span></button>
    </div>
  </header>;
}

export function EditionTabs({ projects, selectedId, onSelect, busy, closed = false }) {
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
    <span className="gw-edition-label">{closed ? 'Cerradas' : 'Producciones'}</span>
    <div className="gw-edition-tabs" role="tablist" aria-label={closed ? 'Producciones cerradas' : 'Producciones en trabajo'}>
      {projects.map((project, index) => <button
        type="button" role="tab" key={project.id} id={`workspace-edition-${project.id}`}
        aria-selected={project.id === selectedId} aria-controls="workspace-edition-panel"
        tabIndex={index === selectedIndex ? 0 : -1} disabled={busy}
        ref={element => { buttons.current[index] = element; }}
        onKeyDown={event => move(event, index)} onClick={() => onSelect(project.id)}
      >{project.title}{productionTag(project) && <small>{productionTag(project)}</small>}{project.status === 'archived' && <small>Archivada</small>}</button>)}
    </div>
  </div>;
}

export function EditionNavigation({ section, onSelect, canAssign, canReview, canWork, canTeam = false }) {
  return <nav className="gw-section-nav" aria-label="Trabajo de la producción">
    {visibleSections({ canWork, canAssign, canReview, canTeam }).map(id => <button type="button" key={id} aria-current={section === id ? 'page' : undefined} onClick={() => onSelect(id)}>{EDITION_SECTIONS[id]}</button>)}
  </nav>;
}
