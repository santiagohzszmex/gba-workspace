import React, { useEffect, useRef } from 'react';
import { Bell, Check, ChevronDown, LogOut, Plus, RefreshCw, ShieldAlert, UserRound } from 'lucide-react';
import { BRAND } from './brand.mjs';
import { initials } from './artistModel.mjs';
import { useStoredFileUrl } from './artistMedia';
import { tr } from './i18n.mjs';
import SealAvatar from './SealAvatar.jsx';
import { SecurityNotice } from './AccountSecurity.jsx';
import './spacesBar.css';

// Barra común de todos los espacios: el mismo diseño de la barra actual, sin logo.
// Izquierda: selector de Espacios. Centro: lo que tiene el espacio. Derecha: avisos, actualizar y tu avatar.

// La cuenta se ve con el sello de su GBA ID; sin nombre todavía, con la silueta.
export const AccountAvatar = ({ name, size = 28 }) => name ? <SealAvatar name={name} size={size} /> : <SpaceAvatar size={size} />;

export function SpaceAvatar({ name, imageId, size = 26, square = false }) {
  const url = useStoredFileUrl(imageId);
  return <span className="gw-space-avatar" data-square={square || undefined} style={{ width: size, height: size, fontSize: Math.round(size * .4) }} aria-hidden="true">
    {url ? <img src={url} alt="" /> : name ? initials(name) : <UserRound size={Math.round(size * .55)} />}
  </span>;
}

function Dropdown({ className, summary, label, onOpen, children }) {
  const details = useRef(null);
  const trigger = useRef(null);
  useEffect(() => {
    function outside(event) { if (details.current?.open && !details.current.contains(event.target)) details.current.open = false; }
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, []);
  const close = () => { if (details.current) details.current.open = false; trigger.current?.focus(); };
  return <details className={`gw-bar-menu ${className || ''}`} ref={details} onToggle={event => { if (event.target === details.current && details.current.open) onOpen?.(); }} onKeyDown={event => {
    if (event.key === 'Escape' && details.current.open) { event.preventDefault(); close(); }
  }}>
    <summary ref={trigger} aria-label={label}>{summary}</summary>
    <div className="gw-bar-menu-panel">{children(close)}</div>
  </details>;
}

// `notificationsSlot` pone los avisos de la app (con su propia campana) en lugar de la lista simple.
// `addSpaces` son los espacios que la cuenta todavía puede abrir; `addHint`, cómo unirse a lo que no se crea aquí.
export default function SpacesBar({ spaces, currentSpace, onSpace, nav = [], account, onAccount, onRefresh, refreshing = false, notices = [], security = null, onSecurity,
  notificationsSlot = null, addSpaces = [], addHint = '', onSignOut, blocked = false }) {
  const alerts = security?.notices || [];
  const unread = notices.length + alerts.length;
  const space = spaces.find(item => item.id === currentSpace) || spaces[0];
  return <header className="gw-topbar gw-spaces-bar" aria-hidden={blocked || undefined}>
    <Dropdown className="gw-space-switch" label={tr('Espacios. Estás en {name}, {category}', { name: space.name, category: space.category })} summary={<>
      <SpaceAvatar name={space.avatarName ?? space.name} imageId={space.imageId} square={space.kind !== 'personal'} />
      <span className="gw-space-names"><strong>{space.name}</strong><small>{space.category}</small></span>
      <ChevronDown size={14} aria-hidden="true" />
    </>}>{close => <>
      <p className="gw-bar-menu-title">{tr('Tus espacios')}</p>
      <ul>{spaces.map(item => <li key={item.id}>
        <button type="button" aria-current={item.id === space.id ? 'true' : undefined} onClick={() => { close(); onSpace(item.id); }}>
          <SpaceAvatar name={item.avatarName ?? item.name} imageId={item.imageId} size={30} square={item.kind !== 'personal'} />
          <span className="gw-space-names"><strong>{item.name}</strong><small>{item.category}</small></span>
          {item.id === space.id && <Check size={15} aria-hidden="true" />}
        </button>
      </li>)}</ul>
      {(addSpaces.length > 0 || addHint) && <div className="gw-bar-add">
        <p className="gw-bar-menu-title">{tr('Agregar un espacio')}</p>
        {addSpaces.length > 0 && <ul>{addSpaces.map(item => <li key={item.id}>
          <button type="button" disabled={item.disabled} onClick={() => { close(); item.action(); }}>
            <span className="gw-bar-add-icon" aria-hidden="true"><Plus size={15} /></span>
            <span className="gw-space-names"><strong>{item.label}</strong>{item.hint && <small>{item.hint}</small>}</span>
          </button>
        </li>)}</ul>}
        {addHint && <p className="gw-bar-hint">{addHint}</p>}
      </div>}
    </>}</Dropdown>
    {nav.length > 0 && <nav className="gw-global-nav" aria-label={tr('Menú de {name}', { name: space.name })}>
      {nav.map(({ id, label, icon: Icon, count, current, action }) => <button type="button" key={id} aria-current={current ? 'page' : undefined} onClick={action}>
        {Icon && <Icon size={16} aria-hidden="true" />}{label}{count > 0 && <small>{count}</small>}
      </button>)}
    </nav>}
    <div className="gw-account">
      {notificationsSlot && alerts.length > 0 && <Dropdown className="gw-bar-notices gw-bar-security" label={tr('Avisos de tu GBA ID: {n}', { n: alerts.length })} summary={<><ShieldAlert size={16} aria-hidden="true" /><i className="gw-bar-dot" data-urgent={alerts.some(item => item.urgent) || undefined} aria-hidden="true" /></>}>
        {close => <><p className="gw-bar-menu-title">{tr('Tu GBA ID')}</p><ul className="gw-security-notices">{alerts.map(notice => <li key={notice.id}>
          <SecurityNotice notice={notice} security={security} onReview={(item, outcome) => { if (outcome !== 'error') close(); onSecurity?.(item, outcome); }} /></li>)}</ul></>}
      </Dropdown>}
      {notificationsSlot || <Dropdown className="gw-bar-notices" onOpen={security?.open} label={unread ? tr('Avisos: {n} nuevos', { n: unread }) : tr('Avisos')} summary={<><Bell size={16} aria-hidden="true" />{unread > 0 && <i className="gw-bar-dot" data-urgent={alerts.some(item => item.urgent) || undefined} aria-hidden="true" />}</>}>
        {close => <>
          <p className="gw-bar-menu-title">{tr('Avisos de GBA')}</p>
          {alerts.length > 0 && <ul className="gw-security-notices">{alerts.map(notice => <li key={notice.id}>
            <SecurityNotice notice={notice} security={security} onReview={(item, outcome) => { if (outcome !== 'error') close(); onSecurity?.(item, outcome); }} /></li>)}</ul>}
          {notices.length > 0 && <ul>{notices.map(notice => <li key={notice.id}><p className="gw-bar-notice"><strong>{notice.space}</strong>{notice.text}</p></li>)}</ul>}
          {!unread && <p className="gw-bar-empty">{tr('No tienes avisos nuevos.')}</p>}
        </>}
      </Dropdown>}
      <button type="button" className="gw-refresh" aria-label={tr('Actualizar {name}', { name: BRAND.name })} title={tr('Actualizar {name}', { name: BRAND.name })} disabled={refreshing} onClick={onRefresh}><RefreshCw size={16} aria-hidden="true" /></button>
      <Dropdown className="gw-bar-account" onOpen={security?.open} label={tr('Tu cuenta: {name}', { name: account.name })} summary={<AccountAvatar name={account.initialsFrom} size={28} />}>
        {close => <>
          <div className="gw-bar-account-head"><AccountAvatar name={account.initialsFrom} size={36} /><span className="gw-space-names"><strong>{account.name}</strong><small>GBA ID</small></span></div>
          <ul>{account.entries.map(entry => <li key={entry.id}><button type="button" aria-current={entry.current ? 'page' : undefined} onClick={() => { close(); onAccount(entry.id); }}>{entry.label}</button></li>)}
            {onSignOut && <li><button type="button" className="gw-bar-signout" onClick={() => { close(); onSignOut(); }}><LogOut size={15} aria-hidden="true" />{tr('Cerrar sesión')}</button></li>}</ul>
        </>}
      </Dropdown>
    </div>
  </header>;
}
