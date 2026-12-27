import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Check, ExternalLink, Laptop, ShieldAlert, ShieldCheck, Smartphone, Tablet, X } from 'lucide-react';
import { accountDevices, demoOverview, deviceKind, readSeen, rememberSeen, securityNotices, since } from './accountSecurity.mjs';
import { createAccountRefresh } from './accountRefresh.mjs';
import { approvalCodeLabel } from '../auth/workspaceIdentity.mjs';
import { tr } from './i18n.mjs';

// Seguridad del GBA ID dentro de la app: los mismos datos alimentan la campana («¿Fuiste tú?») y «Tu cuenta».
// Con `preview` todo pasa en la memoria de la demo; sin ella habla con el servidor del GBA ID con la sesión abierta.
const DEMO_CODE = 'KTR 4QM';
const DEMO_CARD = ['nopal', 'faro', 'cometa', 'lima', 'tambor'];

export function useAccountSecurity({ preview = false } = {}) {
  const [overview, setOverview] = useState(() => preview ? demoOverview() : null);
  const [state, setState] = useState(preview ? 'ready' : 'loading');
  const [seen, setSeen] = useState(() => readSeen());
  const gateway = useRef(null);
  const call = useCallback(async (action, fields) => {
    gateway.current ||= import('../auth/identityGateway.js');
    return (await gateway.current).gbaIdAccount(action, fields);
  }, []);

  const refresh = useCallback(async () => {
    if (preview) return;
    try { setOverview(await call('account_overview')); setState('ready'); }
    catch (error) { setState(error.unavailable ? 'unavailable' : error.status === 401 ? 'signed-out' : 'error'); }
  }, [call, preview]);
  const timing = useRef(null);
  useEffect(() => {
    if (preview) return undefined;
    const schedule = createAccountRefresh(refresh); timing.current = schedule;
    void schedule.enter();
    const back = () => schedule.back();
    document.addEventListener('visibilitychange', back); window.addEventListener('focus', back);
    return () => { schedule.dispose(); timing.current = null; document.removeEventListener('visibilitychange', back); window.removeEventListener('focus', back); };
  }, [preview, refresh]);
  // `open`: se abrió la campana o el menú de la cuenta. `watch`: «Tu cuenta» está abierta; devuelve cómo dejar de mirar.
  const open = useCallback(() => timing.current?.open(), []);
  const watch = useCallback(() => timing.current?.watch(), []);

  // Cada acción devuelve el mensaje para la persona; un error se lanza con el texto del servidor.
  const local = change => setOverview(current => ({ ...current, ...change(current) }));
  const actions = {
    async approve(approvalId, code) {
      const clean = approvalCodeLabel(code);
      if (clean.replace(' ', '').length !== 6) throw Error(tr('Escribe las 6 letras y números del código.'));
      if (preview) {
        if (clean !== DEMO_CODE) throw Error(tr('El código no coincide o ya venció.'));
        local(current => {
          const approval = current.approvals.find(item => item.id === approvalId);
          return { approvals: current.approvals.filter(item => item.id !== approvalId),
            devices: [...current.devices, { device: `demo-${approvalId}`, label: approval?.label, created_at: new Date().toISOString(), last_seen_at: new Date().toISOString(), current: false }] };
        });
      } else { await call('approve', { code: clean }); await refresh(); }
      rememberSeen(`approval:${approvalId}`); setSeen(readSeen());
      return tr('Listo: ese aparato ya puede entrar.');
    },
    async deny(approvalId) {
      if (preview) local(current => ({ approvals: current.approvals.filter(item => item.id !== approvalId) }));
      else { await call('deny', { target: approvalId }); await refresh(); }
      return tr('Rechazado. Ese aparato no entró.');
    },
    async revoke(device) {
      if (preview) local(current => ({ devices: current.devices.filter(item => item.device !== device) }));
      else { await call('revoke_device', { target: device }); await refresh(); }
      return tr('Cerramos la sesión en ese aparato.');
    },
    confirm(notice) { setSeen(rememberSeen(notice.id)); },
    async card() {
      if (preview) return DEMO_CARD;
      gateway.current ||= import('../auth/identityGateway.js');
      return (await gateway.current).gbaIdRecoveryCard();
    },
    async newCard(pin, words) {
      if (!/^\d{4}$/.test(pin)) throw Error(tr('Escribe tu PIN de 4 números.'));
      if (!preview) await call('new_card', { pin, recovery: words.join(' ') });
      return tr('Tu tarjeta nueva ya sirve. La anterior dejó de servir.');
    },
  };
  // Una solicitud vencida se quita sola, sin preguntar al servidor.
  const [expired, setExpired] = useState(0);
  useEffect(() => {
    const next = Math.min(...(overview?.approvals || []).map(item => Date.parse(item.expires_at || '')).filter(at => at > Date.now()));
    if (!Number.isFinite(next)) return undefined;
    const timer = setTimeout(() => setExpired(value => value + 1), next - Date.now() + 500);
    return () => clearTimeout(timer);
  }, [overview, expired]);
  const notices = useMemo(() => securityNotices(overview, { seen }), [overview, seen, expired]);
  return { overview, state, notices, refresh, open, watch, preview, demoCode: preview ? DEMO_CODE : '', ...actions };
}

const DeviceIcon = ({ label }) => {
  const Icon = { phone: Smartphone, tablet: Tablet, computer: Laptop }[deviceKind(label)];
  return <span className="gw-device-icon" aria-hidden="true"><Icon size={17} /></span>;
};

// Un aviso de seguridad en la campana. Pedir entrar: se revisa en «Tu cuenta» (ahí se escribe el código).
// Un aparato que entró hace poco: «Fui yo» lo guarda; «No fui yo» cierra esa sesión y lleva a hacer una tarjeta nueva.
export function SecurityNotice({ notice, security, onReview }) {
  const [busy, setBusy] = useState(false);
  const approval = notice.kind === 'approval';
  async function notMe() {
    setBusy(true);
    try { approval ? await security.deny(notice.target) : await security.revoke(notice.target); onReview(notice, 'not-me'); }
    catch { onReview(notice, 'error'); }
    finally { setBusy(false); }
  }
  return <div className="gw-security-notice" data-urgent={approval || undefined}>
    <span className="gw-security-icon" aria-hidden="true">{approval ? <ShieldAlert size={16} /> : <ShieldCheck size={16} />}</span>
    <div>
      <strong>{tr('GBA ID')}</strong>
      <p>{approval ? tr('{device} quiere entrar a tu cuenta.', { device: notice.label }) : tr('Se abrió tu cuenta en {device}. ¿Fuiste tú?', { device: notice.label })}</p>
      <small>{since(notice.at)}</small>
      <div className="gw-security-actions">
        {approval ? <button type="button" className="ar-primary" onClick={() => onReview(notice, 'review')}>{tr('Revisar')}</button>
          : <button type="button" className="ar-secondary" onClick={() => security.confirm(notice)}><Check size={14} aria-hidden="true" />{tr('Fui yo')}</button>}
        <button type="button" className="ar-text-button" disabled={busy} onClick={notMe}>{tr('No fui yo')}</button>
      </div>
    </div>
  </div>;
}

// «Seguridad» dentro de «Tu cuenta»: solicitudes pendientes, aparatos con tu sesión y tarjeta de recuperación.
export function AccountSecurityPanel({ security, focus = '', onMessage }) {
  const { overview, state } = security;
  const [codes, setCodes] = useState({});
  const [confirming, setConfirming] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [card, setCard] = useState(null);
  const run = async (key, action) => {
    setBusy(key); setError('');
    try { const message = await action(); if (message) onMessage?.(message); return true; }
    catch (failure) { setError(failure.message || tr('No pudimos completar la operación. Intenta de nuevo.')); return false; }
    finally { setBusy(''); }
  };
  const panel = useRef(null);
  const { watch } = security;
  useEffect(() => watch?.(), [watch]);
  useEffect(() => { if (focus === 'card' && !card) startCard(); }, [focus]); // eslint-disable-line react-hooks/exhaustive-deps
  // Al llegar desde la campana, el cursor va directo a lo que hay que hacer (la ventana pone el foco en «Cerrar»).
  useEffect(() => {
    if (!focus || state !== 'ready') return undefined;
    const timer = setTimeout(() => {
      const target = panel.current?.parentElement?.querySelector('[data-focus] input:not([type=checkbox]), [data-focus] button');
      target?.focus(); target?.closest('[data-focus]')?.scrollIntoView({ block: 'nearest' });
    }, 60);
    return () => clearTimeout(timer);
  }, [focus, state, card]);

  async function startCard() {
    setError('');
    const words = await security.card().catch(() => null);
    if (!words) { setError(tr('No pudimos hacer la tarjeta. Intenta de nuevo.')); return; }
    setCard({ words, pin: '', saved: false });
  }

  if (state === 'loading') return <section className="ar-card"><h2>{tr('Seguridad')}</h2><p className="ar-muted">{tr('Revisando tu cuenta…')}</p></section>;
  if (state !== 'ready') return <section className="ar-card"><h2>{tr('Seguridad')}</h2>
    <p className="ar-muted">{state === 'signed-out' ? tr('Vuelve a iniciar sesión para revisar tu cuenta.') : tr('Por ahora tu PIN, tu tarjeta y tus aparatos se administran en tu página del GBA ID.')}</p>
    <a className="ar-secondary ar-link-button" href="https://gba.software/id" target="_blank" rel="noopener noreferrer">{tr('Abrir gba.software/id')}<ExternalLink size={14} aria-hidden="true" /></a></section>;

  const trusted = overview.this_device_trusted !== false;
  const approvals = (overview.approvals || []).filter(item => !item.expires_at || Date.parse(item.expires_at) > Date.now());
  const devices = accountDevices(overview);
  return <>
    <span ref={panel} hidden />
    {approvals.map(item => <section key={item.id} className="ar-card gw-approval-card" data-focus={focus === `approval:${item.id}` || undefined}>
      <h2><ShieldAlert size={17} aria-hidden="true" />{tr('{device} quiere entrar', { device: item.label || tr('Un aparato nuevo') })}</h2>
      <p className="ar-muted">{tr('Si fuiste tú, escribe el código que aparece en ese aparato. Si no, recházalo: sin tu aprobación no entra.')}</p>
      <form className="gw-approval-form" onSubmit={event => { event.preventDefault(); run(item.id, () => security.approve(item.id, codes[item.id])); }}>
        <input value={codes[item.id] || ''} disabled={!trusted} maxLength={9} autoComplete="off" autoCapitalize="characters" spellCheck={false}
          placeholder="ABC 123" aria-label={tr('Código que aparece en {device}', { device: item.label || tr('el aparato nuevo') })}
          onChange={event => setCodes({ ...codes, [item.id]: approvalCodeLabel(event.target.value).slice(0, 7) })} />
        <button type="submit" className="ar-primary" disabled={!trusted || busy === item.id}>{tr('Aprobar')}</button>
        <button type="button" className="ar-text-button" disabled={!trusted || busy === item.id} onClick={() => run(item.id, () => security.deny(item.id))}>{tr('No fui yo')}</button>
      </form>
      {security.demoCode && <p className="ar-muted gw-demo-hint">{tr('En la demo, el código es {code}.', { code: security.demoCode })}</p>}
    </section>)}

    <section className="ar-card">
      <h2>{tr('Aparatos con tu sesión')}</h2>
      <p className="ar-muted">{tr('Si no reconoces uno, cierra su sesión. Para volver a entrar ahí necesitará tu PIN y tu aprobación.')}</p>
      {!trusted && <p className="gw-security-warning">{tr('Este aparato todavía no es de confianza. Apruébalo desde otro aparato para administrar tu cuenta aquí.')}</p>}
      <ul className="gw-device-list">{devices.map(item => <li key={item.device}>
        <DeviceIcon label={item.label} />
        <span className="gw-device-name"><strong>{item.label || tr('Aparato sin nombre')}{item.fresh && <em>{tr('Nuevo')}</em>}</strong>
          <small>{item.current ? tr('Este aparato') : tr('Entró {first} · último uso {last}', { first: since(item.created_at), last: since(item.last_seen_at) })}</small></span>
        {!item.current && (confirming === item.device
          ? <span className="gw-device-confirm"><button type="button" className="ar-secondary ar-danger" disabled={busy === item.device}
            onClick={async () => { if (await run(item.device, () => security.revoke(item.device))) setConfirming(''); }}>{tr('Cerrar sesión')}</button>
            <button type="button" className="ar-text-button" onClick={() => setConfirming('')}>{tr('Cancelar')}</button></span>
          : <button type="button" className="ar-icon-button" disabled={!trusted} aria-label={tr('Cerrar la sesión en {device}', { device: item.label || tr('ese aparato') })} title={tr('Cerrar sesión')}
            onClick={() => setConfirming(item.device)}><X size={16} aria-hidden="true" /></button>)}
      </li>)}</ul>
    </section>

    <section className="ar-card" data-focus={focus === 'card' || undefined}>
      <h2>{tr('Tarjeta de recuperación')}</h2>
      <p className="ar-muted">{tr('Tus 5 palabras sirven para recuperar tu cuenta y para entrar desde un aparato nuevo. Si alguien pudo verlas, haz una tarjeta nueva: la anterior deja de servir.')}</p>
      {!card ? <button type="button" className="ar-secondary" disabled={!trusted} onClick={startCard}>{tr('Hacer una tarjeta nueva')}</button>
        : <form className="gw-new-card" onSubmit={event => { event.preventDefault(); run('card', () => security.newCard(card.pin, card.words)).then(done => { if (done) setCard(null); }); }}>
          <ol className="gw-card-words">{card.words.map(word => <li key={word}>{word}</li>)}</ol>
          <label className="gw-check"><input type="checkbox" checked={card.saved} onChange={event => setCard({ ...card, saved: event.target.checked })} />{tr('Ya la guardé en un lugar seguro.')}</label>
          <label className="gw-pin-field">{tr('Tu PIN, para confirmar')}
            <input type="password" inputMode="numeric" pattern="[0-9]*" maxLength={4} autoComplete="current-password" value={card.pin} onChange={event => setCard({ ...card, pin: event.target.value.replace(/\D/g, '').slice(0, 4) })} /></label>
          <div className="gw-security-actions">
            <button type="submit" className="ar-primary" disabled={!card.saved || card.pin.length !== 4 || busy === 'card'}>{tr('Usar esta tarjeta')}</button>
            <button type="button" className="ar-text-button" onClick={() => setCard(null)}>{tr('Cancelar')}</button>
          </div>
        </form>}
    </section>
    {error && <p className="gw-security-error" role="alert">{error}</p>}
  </>;
}
