import React, { useEffect, useState } from 'react';
import SaveNotice from './SaveNotice';
import { tr } from './i18n.mjs';
import { appAccessAdmin } from './appAccess';

const APPS = { grana: 'Grana', ultramar: 'Ultramar' };
const DEMO = [{ user_id: 'demo-julio', handle: 'julio', name: 'Julio', app: 'grana', reason: 'Beta con sus amigos', granted_at: '2026-12-15T18:00:00Z' }];
const DEMO_PEOPLE = [{ handle: 'BRAYAN_mx', name: 'Brayan Ruiz', grana: false, ultramar: false }, { handle: 'julio', name: 'Julio', grana: true, ultramar: false },
  { handle: 'JACK', name: '', grana: false, ultramar: false }];
// En la demo se filtra aquí lo mismo que filtra el servidor: GBA ID o nombre público, sin mayúsculas.
export const demoSuggestions = text => {
  const q = text.trim().replace(/^@+/, '').toLowerCase();
  return q.length < 2 ? [] : DEMO_PEOPLE.filter(p => p.handle.toLowerCase().includes(q) || p.name.toLowerCase().includes(q));
};
const hasText = (person, apps) => apps.filter(app => person[app]).map(app => APPS[app]).join(' y ');
const dateText = value => new Intl.DateTimeFormat('es-MX', { day: 'numeric', month: 'short' }).format(new Date(value));

// Beta cerrada: el dueño de la plataforma invita GBA ID a Grana o a Ultramar. El equipo con cargo ya entra a Grana.
export default function AppAccessPanel({ previewMode = false, api = appAccessAdmin() }) {
  const [rows, setRows] = useState(previewMode ? DEMO : []);
  const [handle, setHandle] = useState('');
  const [apps, setApps] = useState({ grana: true, ultramar: false });
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [suggestions, setSuggestions] = useState([]);
  const [picked, setPicked] = useState('');

  // GBA ID sugeridos mientras escribes: basta con parte del nombre («brayan» encuentra a @BRAYAN_mx).
  useEffect(() => {
    const text = handle.trim();
    if (text.replace(/^@+/, '').length < 2 || text === picked) { setSuggestions([]); return undefined; }
    if (previewMode) { setSuggestions(demoSuggestions(text)); return undefined; }
    let live = true;
    const timer = setTimeout(() => { api.suggest(text).then(list => { if (live) setSuggestions(list); }).catch(() => { if (live) setSuggestions([]); }); }, 200);
    return () => { live = false; clearTimeout(timer); };
  }, [handle, picked, previewMode]);

  function pickPerson(person) { setHandle(person.handle); setPicked(person.handle); setSuggestions([]); }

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
      setHandle(''); setPicked(''); setReason('');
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
      <div className="gw-app-access-who">
        <label>{tr('GBA ID')}<input required autoComplete="off" spellCheck={false} maxLength={64} placeholder={tr('Escribe su nombre o su GBA ID')} value={handle}
          aria-controls="gw-app-access-suggestions" onChange={event => setHandle(event.target.value)} onKeyDown={event => { if (event.key === 'Escape') setSuggestions([]); }} /></label>
        {suggestions.length > 0 && <ul id="gw-app-access-suggestions" className="gw-app-access-suggestions" aria-label={tr('GBA ID sugeridos')}>{suggestions.map(person =>
          <li key={person.handle}><button type="button" onClick={() => pickPerson(person)}>
            <strong>@{person.handle}</strong>{person.name && person.name !== person.handle && <span>{person.name}</span>}
            {hasText(person, Object.keys(APPS)) && <small>{tr('Ya entra a {apps}', { apps: hasText(person, Object.keys(APPS)) })}</small>}
          </button></li>)}</ul>}
      </div>
      <fieldset className="gw-app-access-apps"><legend>{tr("Apps")}</legend>{Object.entries(APPS).map(([app, label]) =>
        <label key={app}><input type="checkbox" checked={apps[app]} onChange={event => setApps(current => ({ ...current, [app]: event.target.checked }))} />{label}</label>)}</fieldset>
      <label>{tr('Motivo (opcional)')}<input maxLength={200} placeholder={tr('Por ejemplo, amigos de Julio')} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <button type="submit" disabled={busy || !handle.trim() || !Object.values(apps).some(Boolean)}>{tr('Dar acceso')}</button>
    </form>
    <SaveNotice message={notice} onDismiss={() => setNotice('')} />
    {rows.length ? <ul className="gw-app-access-list">{rows.map(row => <li key={`${row.user_id}:${row.app}`}>
      <strong>@{row.handle}</strong> <span>{APPS[row.app]}</span> <small>{dateText(row.granted_at)}{row.reason ? ` · ${row.reason}` : ''}</small>
      <button type="button" disabled={busy} onClick={() => void revoke(row)}>{tr('Quitar')}</button>
    </li>)}</ul> : <p>{tr('Todavía no has invitado a nadie.')}</p>}
  </section>;
}
