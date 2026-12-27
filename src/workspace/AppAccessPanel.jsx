import React, { useEffect, useRef, useState } from 'react';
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

// Lista de ejemplo para la demo: 42 personas en Grana y 6 en Ultramar.
const DEMO_NAMES = ['abril', 'bruno', 'camila', 'diego', 'elena', 'fer', 'gael', 'hanna', 'ivan', 'jimena', 'kevin', 'lucia', 'mateo', 'noemi'];
const demoWaiting = (count, start) => Array.from({ length: count }, (_, n) => ({ user_id: `espera-${start + n}`, handle: `${DEMO_NAMES[n % DEMO_NAMES.length]}.${start + n}`, name: null,
  joined_at: new Date(Date.UTC(2026, 11, 20 + Math.floor(n / 9), 15, n)).toISOString(), removed: n === 3 && count > 10 }));

// Lista de espera: cuántos esperan, en orden de llegada, y dar acceso a varios de una vez. Antes de dar acceso se
// confirma con cuántas personas y cuáles; el servidor sólo acepta a esas, si siguen en la lista.
export function WaitlistPanel({ previewMode = false, api, onGranted }) {
  const [app, setApp] = useState('grana');
  const [lists, setLists] = useState(() => previewMode ? { grana: { total: 42, people: demoWaiting(42, 101) }, ultramar: { total: 6, people: demoWaiting(6, 301) } } : {});
  const [amount, setAmount] = useState('30');
  const [confirming, setConfirming] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const yes = useRef(null);
  useEffect(() => { if (confirming) yes.current?.focus(); }, [confirming]);

  async function load() {
    if (previewMode) return;
    try { const [grana, ultramar] = await Promise.all([api.waiting('grana'), api.waiting('ultramar')]); setLists({ grana, ultramar }); }
    catch (error) { setMessage(error.message); setLists(current => ({ grana: { total: 0, people: [] }, ultramar: { total: 0, people: [] }, ...current })); }
  }
  useEffect(() => { void load(); }, [previewMode]);

  const list = lists[app];
  // A quien ya se le quitó el acceso no entra en grupo: hay que decidirlo por separado.
  const next = (list?.people || []).filter(person => !person.removed);
  const wanted = Math.min(Math.max(Math.floor(Number(amount)) || 0, 0), next.length);

  async function give() {
    const people = confirming; setBusy(true); setMessage('');
    try {
      let granted = people.length;
      if (previewMode) setLists(current => ({ ...current, [app]: { total: current[app].total - granted, people: current[app].people.filter(person => !people.includes(person)) } }));
      else { granted = (await api.grantWaiting(app, people.map(person => person.user_id))).granted; await load(); onGranted?.(); }
      setMessage(!granted ? tr('Nadie recibió acceso: ya no estaban en la lista.') : granted === 1 ? tr('Listo: 1 persona ya puede entrar a {app}.', { app: APPS[app] }) : tr('Listo: {n} personas ya pueden entrar a {app}.', { n: granted, app: APPS[app] }));
    } catch (error) { setMessage(error.message); } finally { setConfirming(null); setBusy(false); }
  }

  return <section className="gw-waitlist" aria-labelledby="gw-waitlist-title">
    <h3 id="gw-waitlist-title">{tr('Lista de espera')}</h3>
    <p>{tr('En orden de llegada. Aquí decides a cuántos abrirles la puerta.')}</p>
    <div className="gw-waitlist-apps" role="group" aria-label={tr('Apps')}>{Object.entries(APPS).map(([key, label]) =>
      <button type="button" key={key} aria-pressed={app === key} disabled={busy} onClick={() => { setApp(key); setConfirming(null); setMessage(''); }}>{label}{lists[key] && <small>{tr('{n} esperando', { n: lists[key].total })}</small>}</button>)}</div>
    <SaveNotice message={message} onDismiss={() => setMessage('')} />
    {!list ? <p role="status">{tr('Revisando la lista…')}</p> : !list.total ? <p>{tr('Nadie espera por ahora.')}</p> : <>
      {confirming ? <div className="gw-waitlist-confirm" role="group" aria-label={tr('Dar acceso')}>
        <p>{confirming.length === 1 ? tr('¿Dar acceso a {app} a @{handle}?', { app: APPS[app], handle: confirming[0].handle })
          : tr('¿Dar acceso a {app} a {n} personas? De @{first} a @{last}, en orden de llegada.', { app: APPS[app], n: confirming.length, first: confirming[0].handle, last: confirming.at(-1).handle })}</p>
        <div><button type="button" ref={yes} className="gw-waitlist-yes" disabled={busy} onClick={() => void give()}>{tr('Sí, dar acceso')}</button>
          <button type="button" disabled={busy} onClick={() => setConfirming(null)}>{tr('Cancelar')}</button></div>
      </div> : next.length > 0 && <form className="gw-waitlist-next" onSubmit={event => { event.preventDefault(); if (wanted) setConfirming(next.slice(0, wanted)); }}>
        <label>{tr('Cuántos')}<input type="number" inputMode="numeric" min="1" max={next.length} value={amount} onChange={event => setAmount(event.target.value)} /></label>
        <button type="submit" disabled={busy || !wanted}>{tr('Dar acceso a los siguientes {n}', { n: wanted })}</button>
      </form>}
      <ol className="gw-app-access-list gw-waitlist-people">{list.people.map(person => <li key={person.user_id}>
        <strong>@{person.handle}</strong>{person.name && person.name !== person.handle && <span>{person.name}</span>}
        <small>{tr('Desde el {date}', { date: dateText(person.joined_at) })}{person.removed ? ` · ${tr('Le habías quitado el acceso')}` : ''}</small>
        <button type="button" disabled={busy} aria-label={tr('¿Dar acceso a {app} a @{handle}?', { app: APPS[app], handle: person.handle })} onClick={() => setConfirming([person])}>{tr('Dar acceso')}</button>
      </li>)}</ol>
      {list.total > list.people.length && <p>{tr('Se muestran los primeros {n}.', { n: list.people.length })}</p>}
    </>}
  </section>;
}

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
    <WaitlistPanel previewMode={previewMode} api={api} onGranted={() => void load()} />
    <h3>{tr('Invitar por GBA ID')}</h3>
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
