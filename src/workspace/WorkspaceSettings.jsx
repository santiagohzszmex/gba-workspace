import { tr } from './i18n.mjs';
import React, { useState } from 'react';
import { BRAND } from './brand.mjs';
import LanguageSelect from './LanguageSelect';
import ProductionsAdmin from './ProductionsAdmin';
import LicensePanel from './LicensePanel';
import AppAccessPanel from './AppAccessPanel';
import TeamPanel from './TeamPanel';
import WorkspaceInstall from './WorkspaceInstall';
import ConnectorSessions from './ConnectorSessions';
import { Activity, rpc } from './ui';
import { OFFERED_PERSONAL_PROFILES, PROFILES } from './onboardingModel.mjs';

export default function WorkspaceSettings({ accountProfile, personalProfiles = [], onAddPersonalProfile, profileSaving, context, data, permissions, command, busy, loading, unitId, projectId, onUnitChange, onProjectChange, previewMode, onNotice, actorId, peopleCommand, removedEditions = [], onRemoveEdition, onRestoreEdition }) {
  const [section, setSection] = useState('general');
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

  return <section className="gw-settings">
    {currentSection!=='team' && <div className="gw-page-heading"><p className="gw-eyebrow">{BRAND.name}</p><h1>{tr("Configuración")}</h1><p>{tr("Administración del espacio, accesos y producciones.")}</p></div>}
    <div className="gw-settings-layout">
      <nav className="gw-settings-nav" aria-label={`Configuración de ${BRAND.name}`}>{Object.entries(sections).map(([id, label]) => <button type="button" key={id} aria-current={currentSection === id ? 'page' : undefined} onClick={() => setSection(id)}>{label}</button>)}</nav>
      <div className="gw-settings-content">
        {loading ? <p role="status">{tr("Cargando configuración…")}</p> : <>
        {currentSection === 'general' && <><h2>{tr("Espacio de trabajo")}</h2><LanguageSelect account />{PROFILES[accountProfile] && <p>Perfil de {BRAND.name} · <strong>{tr(PROFILES[accountProfile].label)}</strong></p>}<WorkspaceInstall /><label>{tr("Unidad activa")}<select value={unitId} disabled={busy || !context?.units?.length} onChange={event => onUnitChange(event.target.value)}>{context?.units?.map(unit => <option key={unit.id} value={unit.id}>{unit.name}</option>)}</select></label><p>{tr("Cada producción conserva sus propios documentos, entregables y calendario.")}</p><p>Los controles disponibles dependen de tu asignación en {context?.units?.find(unit => unit.id === unitId)?.name || 'tu equipo'}. La administración de GBA y los permisos editoriales se gestionan por separado.</p></>}
        {currentSection === 'general' && onAddPersonalProfile && <section aria-labelledby="workspace-personal-profiles">
          <h2 id="workspace-personal-profiles">{tr("Perfiles personales")}</h2>
          <p>{tr("Usa tu mismo GBA ID para estudiar y para trabajar en tus propias obras.")}</p>
          {personalProfiles.length > 0 && <ul>{personalProfiles.map(profile => <li key={profile}>{tr(PROFILES[profile].label)}</li>)}</ul>}
          <div className="gw-actions">{OFFERED_PERSONAL_PROFILES.filter(profile => !personalProfiles.includes(profile)).map(profile =>
            <button type="button" key={profile} disabled={profileSaving} onClick={() => onAddPersonalProfile(profile)}>{tr('Agregar perfil de {profile}', { profile: tr(PROFILES[profile].label).toLowerCase() })}</button>)}
          </div>
        </section>}
        {currentSection==='team' && !permissions['directory.unit_wide'] && data.projects.length > 0 && <label className="gw-settings-project">{tr("Producción del directorio")}<select value={projectId} disabled={busy} onChange={event => onProjectChange(event.target.value)}>{data.projects.map(item => <option key={item.id} value={item.id}>{item.title}</option>)}</select></label>}
        {currentSection === 'team' && <TeamPanel data={data} permissions={permissions} command={command} busy={busy} unitId={unitId} projectId={projectId} actorId={actorId} peopleCommand={peopleCommand} previewMode={previewMode} onNotice={onNotice} />}
        {currentSection === 'projects' && <ProductionsAdmin projects={data.projects} permissions={permissions} command={command} busy={busy} removed={removedEditions} onRemove={onRemoveEdition} onRestore={onRestoreEdition} />}
        {currentSection === 'audit' && <><h2>Actividad de {BRAND.name}</h2>{permissions['audit.export_full'] && <button type="button" disabled={busy} onClick={() => void exportAudit()}>{tr("Exportar auditoría completa")}</button>}<p>{tr("Últimas 200 acciones visibles según tu alcance.")}</p><Activity rows={data.audit} /></>}
        {currentSection === 'licenses' && context?.platform_owner && <LicensePanel previewMode={previewMode} />}
        {currentSection === 'access' && context?.platform_owner && <AppAccessPanel previewMode={previewMode} />}
        {currentSection === 'connections' && <ConnectorSessions previewMode={previewMode} onNotice={onNotice} />}
        </>}
      </div>
    </div>
  </section>;
}
