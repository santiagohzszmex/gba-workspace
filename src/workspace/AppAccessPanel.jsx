import React, { useEffect, useState } from 'react';
import { tr } from './i18n.mjs';
import { appAccessAdmin } from './appAccess';

const APPS = { grana: 'Grana', ultramar: 'Ultramar' };
const DEMO = [{ user_id: 'demo-julio', handle: 'julio', name: 'Julio', app: 'grana', reason: 'Beta con sus amigos', granted_at: '2026-12-15T18:00:00Z' }];
const dateText = value => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' }).format(new Date(value));

// Beta cerrada: el dueño de la plataforma invita GBA ID a Grana o a Ultramar. El equipo con cargo ya entra a Grana.
export default function AppAccessPanel({ previewMode = false, api = appAccessAdmin() }) {
  const [rows, setRows] = useState(previewMode ? DEMO : []);
  const [handle, setHandle] = useState('');
  const [apps, setApps] = useState({ grana: true, ultramar: false });
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');

  async function load() {
    if (previewMode) return;
    try { setRows(await api.list()); } catch (error) { setNotice(error.message); }
  }
  useEffect(() => { void load(); }, [previewMode]);

  async function grant(event) {
    event.preventDefault();
    const chosen = Object.keys(APPS).filter(app => apps[app]);
    if (!handle.trim() || !chosen.length) return;
    setBusy(true); setNotice('');
    try {
      if (!previewMode) for (const app of chosen) await api.grant(handle.trim(), app, reason.trim());
      setNotice(tr('Listo: @{handle} ya puede entrar a {apps}.', { handle: handle.trim().replace(/^@+/, ''), apps: chosen.map(app => APPS[app]).join(' y ') }));
      setHandle(''); setReason('');
      await load();
    } catch (error) { setNotice(error.message); } finally { setBusy(false); }
  }

  async function revoke(row) {
    if (!window.confirm(tr('¿Quitar el acceso de @{handle} a {app}? Sus datos se conservan.', { handle: row.handle, app: APPS[row.app] }))) return;
    setBusy(true); setNotice('');
    try {
      if (!previewMode) await api.revoke(row.user_id, row.app);
      setRows(current => current.filter(item => !(item.user_id === row.user_id && item.app === row.app)));
      setNotice(tr('Acceso quitado.'));
    } catch (error) { setNotice(error.message); } finally { setBusy(false); }
  }

  return <section aria-labelledby="gw-app-access-title">
    <h2 id="gw-app-access-title">{tr('Acceso a la beta')}</h2>
    <p>{tr('Grana y Ultramar están en beta cerrada. Quien tiene un cargo en un equipo ya entra a Grana; aquí invitas a cualquier otro GBA ID.')}</p>
    <form className="gw-form" onSubmit={grant}>
      <label>{tr('GBA ID')}<input required autoComplete="off" spellCheck={false} maxLength={64} placeholder="julio" value={handle} onChange={event => setHandle(event.target.value)} /></label>
      <fieldset className="gw-app-access-apps"><legend>{tr("Apps")}</legend>{Object.entries(APPS).map(([app, label]) =>
        <label key={app}><input type="checkbox" checked={apps[app]} onChange={event => setApps(current => ({ ...current, [app]: event.target.checked }))} />{label}</label>)}</fieldset>
      <label>{tr('Motivo (opcional)')}<input maxLength={200} placeholder={tr('Por ejemplo, amigos de Julio')} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <button type="submit" disabled={busy || !handle.trim() || !Object.values(apps).some(Boolean)}>{tr('Dar acceso')}</button>
    </form>
    {notice && <p role="status">{notice}</p>}
    {rows.length ? <ul className="gw-app-access-list">{rows.map(row => <li key={`${row.user_id}:${row.app}`}>
      <strong>@{row.handle}</strong> <span>{APPS[row.app]}</span> <small>{dateText(row.granted_at)}{row.reason ? ` · ${row.reason}` : ''}</small>
      <button type="button" disabled={busy} onClick={() => void revoke(row)}>{tr('Quitar')}</button>
    </li>)}</ul> : <p>{tr('Todavía no has invitado a nadie.')}</p>}
  </section>;
}
