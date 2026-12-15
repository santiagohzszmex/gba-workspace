import React from 'react';
import { ArrowRight, LogOut, RefreshCw } from 'lucide-react';
import { tr } from './i18n.mjs';
import { BRAND, isGrana } from './brand.mjs';
import Nopalera from './Nopalera.jsx';
import { brandIcon64 } from './brandAssets';
import './onboarding.css';

// Pantalla para quien entra con su GBA ID pero todavía no está invitado (beta cerrada).
export default function ClosedBeta({ status, handle, onRetry, onLogout, checking = false }) {
  const failed = status === 'error';
  return <main className="gw gw-ob-access"><section className={isGrana ? 'gw-onboarding gw-closed-beta gw-ob-grana' : 'gw-onboarding gw-closed-beta'} aria-labelledby="gw-closed-title">
    {isGrana ? <Nopalera tinte={0.3} compacta /> : <div className="gw-ob-glow" aria-hidden="true" />}
    <div className="gw-ob-card">
      <header className="gw-ob-top"><span className="gw-ob-brand"><img src={brandIcon64} width="22" height="22" alt="" />{BRAND.name}</span></header>
      <div className="gw-ob-body">
        {failed ? <>
          <h2 id="gw-closed-title">{tr('No pudimos comprobar tu acceso.')}</h2>
          <p className="gw-ob-lead">{tr('Revisa tu conexión e inténtalo de nuevo.')}</p>
        </> : <>
          <p className="gw-ob-eyebrow">{tr('Beta cerrada')}</p>
          <h2 id="gw-closed-title">{tr('{name} está abriendo poco a poco.', { name: BRAND.name })}</h2>
          <p className="gw-ob-lead">{handle ? tr('Tu GBA ID @{handle} todavía no tiene acceso.', { handle }) : tr('Tu GBA ID todavía no tiene acceso.')} {tr('Si te invitaron, pide a quien te invitó que te dé acceso y vuelve a intentarlo.')}</p>
        </>}
        <div className="gw-ob-actions gw-ob-actions-start">
          <button type="button" className="gw-ob-primary gw-ob-big" disabled={checking} onClick={onRetry}>{checking ? <RefreshCw size={18} aria-hidden="true" /> : null}{tr('Volver a intentar')}{checking ? null : <ArrowRight size={18} aria-hidden="true" />}</button>
          {onLogout && <button type="button" className="gw-ob-back" onClick={onLogout}><LogOut size={16} aria-hidden="true" />{tr('Cerrar sesión')}</button>}
        </div>
      </div>
    </div>
  </section></main>;
}
