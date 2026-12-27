import { tr } from './i18n.mjs';
import React, { useState } from 'react';
import { ArrowLeft } from 'lucide-react';
import { BRAND } from './brand.mjs';
import ProductionsAdmin from './ProductionsAdmin';
import LicensePanel from './LicensePanel';
import AppAccessPanel from './AppAccessPanel';
import TeamPanel from './TeamPanel';
import WorkspaceInstall from './WorkspaceInstall';
import ConnectorSessions from './ConnectorSessions';
import { Activity, rpc } from './ui';
import { StudioSettings } from './Studios.jsx';

export default function WorkspaceSettings({ onBack, backLabel, accountProfile, personalProfiles = [], onAddPersonalProfile, profileSaving, context, data, permissions, command, busy, loading, unitId, projectId, onUnitChange, onProjectChange, previewMode, onNotice, actorId, peopleCommand, removedEditions = [], onColors, onRemoveEdition, onRestoreEdition,
  studio = null, initialSection = 'general', startInviting = false, onRenameStudio, onLeaveStudio }) {
  const [section, setSection] = useState(initialSection);
  const sections = { general: tr("General"), connections: tr("Conexiones") };
  if (permissions['unit.members.read']) sections.team = 'Integrantes y permisos';
  if (permissions['project.create'] || permissions['project.update'] || permissions['project.archive'] || removedEditions.length) sections.projects = 'Administrar producciones';
  if (permissions['audit.read_scoped'] || permissions['audit.export_full']) sections.audit = 'Actividad';
  if (context?.platform_owner) { sections.licenses = 'Licencias'; sections.access = tr('Acceso a la beta'); }
  const currentSection = sections[section] ? section : 'general';

  async function exportAudit() {
    try {
      const result = await rpc('workspace_export_audit', { p_unit: unitId });
      const url = URL.createObjectURL(new Blob([JSON.stringify(result, null, 2)], { type: 'application/json' }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = 'auditoria-workspace.json';
      anchor.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) { onNotice(error.message); }
  }

  return <>
    {onBack && <div className="gw-sections-bar"><button type="button" className="gw-back" onClick={onBack}><ArrowLeft size={16} aria-hidden="true" /><span>{backLabel || tr('Volver')}</span></button></div>}
    <section className="gw-settings">
    <div className="gw-page-heading"><p className="gw-eyebrow">{tr('Ajustes del espacio')}</p><h1>{context?.units?.find(unit => unit.id === unitId)?.name || tr('Tu estudio')}</h1><p>{tr("Integrantes, producciones, actividad y conexiones del estudio.")}</p></div>
    <div className="gw-settings-layout">
      <nav className="gw-settings-nav" aria-label={`Configuración de ${BRAND.name}`}>{Object.entries(sections).map(([id, label]) => <button type="button" key={id} aria-current={currentSection === id ? 'page' : undefined} onClick={() => setSection(id)}>{label}</button>)}</nav>
      <div className="gw-settings-content">
        {loading ? <p role="status">{tr("Cargando configuración…")}</p> : <>
        {currentSection === 'general' && <><h2>{tr("Este estudio")}</h2><p>{tr("Cada producción conserva sus propios documentos, entregables y calendario.")}</p><p>{tr('Los controles disponibles dependen de tu asignación en {unit}.', { unit: context?.units?.find(unit => unit.id === unitId)?.name || tr('tu equipo') })} {tr('Tu GBA ID, tu idioma y tu seguridad están en tu avatar, arriba a la derecha.')}</p>{studio && <StudioSettings unit={studio.unit} canRename={permissions['unit.settings.manage']} busy={busy} onRename={onRenameStudio} onLeave={onLeaveStudio} />}<WorkspaceInstall /></>}
        {currentSection==='team' && !permissions['directory.unit_wide'] && data.projects.length > 0 && <label className="gw-settings-project">{tr("Producción del directorio")}<select value={projectId} disabled={busy} onChange={event => onProjectChange(event.target.value)}>{data.projects.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>}
        {currentSection === 'team' && <TeamPanel data={data} permissions={permissions} command={command} busy={busy} unitId={unitId} projectId={projectId} actorId={actorId} peopleCommand={peopleCommand} previewMode={previewMode} onNotice={onNotice} studio={studio} startInviting={startInviting} />}
        {currentSection === 'projects' && <ProductionsAdmin projects={data.projects} permissions={permissions} command={command} busy={busy} removed={removedEditions} onColors={onColors} onRemove={onRemoveEdition} onRestore={onRestoreEdition} />}
        {currentSection === 'audit' && <><h2>Actividad de {BRAND.name}</h2>{permissions['audit.export_full'] && <button type="button" disabled={busy} onClick={() => void exportAudit()}>{tr("Exportar auditoría completa")}</button>}<p>{tr("Últimas 200 acciones visibles según tu alcance.")}</p><Activity rows={data.audit} /></>}
        {currentSection === 'licenses' && context?.platform_owner && <LicensePanel previewMode={previewMode} />}
        {currentSection === 'access' && context?.platform_owner && <AppAccessPanel previewMode={previewMode} />}
        {currentSection === 'connections' && <ConnectorSessions previewMode={previewMode} onNotice={onNotice} />}
        </>}
      </div>
    </div>
    </section>
  </>;
}
