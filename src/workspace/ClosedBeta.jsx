import React, { useState } from 'react';
import { ArrowRight, Check, LogOut, RefreshCw } from 'lucide-react';
import { tr } from './i18n.mjs';
import { BRAND, isGrana } from './brand.mjs';
import Nopalera from './Nopalera.jsx';
import { brandIcon64 } from './brandAssets';
import './onboarding.css';

// Pantalla para quien entra con su GBA ID pero todavía no está invitado (beta cerrada). Se apunta a la lista de espera
// con un botón; la lista vive en la cuenta, así que al volver a entrar la pantalla ya lo sabe. No se promete fecha,
// lugar ni aviso: el GBA ID no tiene correo.
export default function ClosedBeta({ status, handle, waiting = false, onJoin, onLeave, onRetry, onLogout, checking = false }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const failed = status === 'error';
  async function run(name, action) {
    setBusy(name); setError('');
    try { await action(); }
    catch { setError(name === 'join' ? tr('No pudimos apuntarte. Revisa tu conexión e inténtalo de nuevo.') : tr('No pudimos sacarte de la lista. Inténtalo de nuevo.')); }
    finally { setBusy(''); }
  }
  const canJoin = !failed && !waiting && Boolean(onJoin);
  const retry = primary => <button type="button" className={primary ? 'gw-ob-primary gw-ob-big' : 'gw-ob-back'} disabled={checking || Boolean(busy)} onClick={onRetry}>
    {checking || !primary ? <RefreshCw size={primary ? 18 : 16} aria-hidden="true" /> : null}{tr('Volver a intentar')}{checking || !primary ? null : <ArrowRight size={18} aria-hidden="true" />}</button>;
  return <main className="gw gw-ob-access"><section className={isGrana ? 'gw-onboarding gw-closed-beta gw-ob-grana' : 'gw-onboarding gw-closed-beta'} aria-labelledby="gw-closed-title">
    {isGrana ? <Nopalera tinte={0.3} compacta /> : <div className="gw-ob-glow" aria-hidden="true" />}
    <div className="gw-ob-card">
      <header className="gw-ob-top"><span className="gw-ob-brand"><img src={brandIcon64} width="22" height="22" alt="" />{BRAND.name}</span></header>
      <div className="gw-ob-body" key={waiting ? 'waiting' : 'start'}>
        <div role="status">{failed ? <>
          <h2 id="gw-closed-title">{tr('No pudimos comprobar tu acceso.')}</h2>
          <p className="gw-ob-lead">{tr('Revisa tu conexión e inténtalo de nuevo.')}</p>
        </> : waiting ? <>
          <p className="gw-ob-eyebrow gw-closed-listed"><Check size={14} aria-hidden="true" />{tr('Lista de espera')}</p>
          <h2 id="gw-closed-title">{tr('Listo, estás en la lista.')}</h2>
          <p className="gw-ob-lead">{handle ? tr('Cuando te toque, {name} se abre aquí mismo con tu GBA ID @{handle}.', { name: BRAND.name, handle }) : tr('Cuando te toque, {name} se abre aquí mismo con tu GBA ID.', { name: BRAND.name })}</p>
        </> : <>
          <p className="gw-ob-eyebrow">{tr('Beta cerrada')}</p>
          <h2 id="gw-closed-title">{tr('{name} está abriendo poco a poco.', { name: BRAND.name })}</h2>
          <p className="gw-ob-lead">{handle ? tr('Tu GBA ID @{handle} todavía no tiene acceso.', { handle }) : tr('Tu GBA ID todavía no tiene acceso.')} {canJoin ? tr('Apúntate a la lista de espera con un toque: no te pedimos nada más.') : ''}</p>
        </>}</div>
        {error && <p className="gw-closed-error" role="alert">{error}</p>}
        <div className="gw-ob-actions gw-ob-actions-start gw-closed-actions">
          {canJoin && <button type="button" className="gw-ob-primary gw-ob-big" disabled={Boolean(busy) || checking} onClick={() => run('join', onJoin)}>{tr('Quiero entrar')}<ArrowRight size={18} aria-hidden="true" /></button>}
          {retry(failed || (!canJoin && !waiting))}
          {waiting && !failed && onLeave && <button type="button" className="gw-ob-back" disabled={Boolean(busy)} onClick={() => run('leave', onLeave)}>{tr('Salir de la lista')}</button>}
          {onLogout && <button type="button" className="gw-ob-back" onClick={onLogout}><LogOut size={16} aria-hidden="true" />{tr('Cerrar sesión')}</button>}
        </div>
      </div>
    </div>
  </section></main>;
}
