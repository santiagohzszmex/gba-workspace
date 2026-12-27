import React, { useRef, useState } from 'react';
import { ArrowRight, BookOpen, Clapperboard, PenTool, Settings, UserPlus } from 'lucide-react';
import { Modal } from './ArtistSections';
import { HomeOpen } from './HomeKit.jsx';
import { PRODUCTION_KINDS } from './productionKinds.mjs';
import { SUBJECT_COLORS } from './personalModel.mjs';
import { tr } from './i18n.mjs';
import './studios.css';

// Estudios creados desde la app: darles nombre, el primer día, la invitación y salirse. Lo que se permite lo decide la base
// (workspace_studio_*); aquí sólo se muestra. GIMG no pasa por estas pantallas.

export const studioNameOk = name => { const length = name.trim().replace(/\s+/g, ' ').length; return length >= 2 && length <= 60; };

// El letrero: el nombre en grande sobre carmín, igual al crear el estudio, al recibir la invitación y al entrar.
const CARMIN = { '--tone': SUBJECT_COLORS.carmin.ink }, ANIL = { '--tone': SUBJECT_COLORS.anil.ink };
const Sign = ({ name, note }) => <div className="st-sign" style={CARMIN}><strong data-empty={!name || undefined}>{name || tr('Tu estudio')}</strong>{note && <span>{note}</span>}</div>;

export function StudioForm({ initial = '', button, onSave, onDone, busy = false, sign = true, autoFocus = false }) {
  const [name, setName] = useState(initial), [error, setError] = useState(''), [saving, setSaving] = useState(false);
  const pending = useRef(false);
  const ready = studioNameOk(name) && name.trim() !== initial;
  async function submit(event) {
    event.preventDefault();
    if (pending.current || busy || !ready) return;
    pending.current = true; setSaving(true); setError('');
    try { await onSave(name); onDone?.(); } catch (failure) { setError(failure.message || tr('No pudimos completar la operación. Intenta de nuevo.')); }
    finally { pending.current = false; setSaving(false); }
  }
  return <form className="st-form" onSubmit={submit}>
    {sign && <Sign name={name.trim()} />}
    <label>{tr('Nombre del estudio')}<input type="text" value={name} maxLength={60} autoComplete="off" autoFocus={autoFocus} disabled={saving} onChange={event => { setName(event.target.value); setError(''); }} /></label>
    {error && <p className="st-error" role="alert">{error}</p>}
    <button type="submit" className="gh-btn" disabled={!ready || saving || busy}>{saving ? tr('Un momento…') : button}</button>
  </form>;
}

export function NewStudio({ onCreate, onDismiss }) {
  return <Modal title={tr('Crear un estudio')} onClose={onDismiss}>{shut => <div className="st-new">
    <StudioForm autoFocus button={tr('Crear estudio')} onSave={onCreate} onDone={shut} />
    <p className="st-note">{tr('Es privado: sólo entra la gente que invites y acepte.')}</p>
  </div>}</Modal>;
}

export function StudioInvitation({ invitation, onAnswer, onDismiss }) {
  const [working, setWorking] = useState(''), [error, setError] = useState('');
  async function answer(accept, shut) {
    if (working) return;
    setWorking(accept ? 'yes' : 'no'); setError('');
    try { await onAnswer(invitation, accept); shut(); } catch (failure) { setError(failure.message); setWorking(''); }
  }
  const from = invitation.from || (invitation.handle ? `@${invitation.handle}` : '');
  return <Modal title={from ? tr('{name} te invita a su estudio', { name: from }) : tr('Te invitan a un estudio')} subtitle={invitation.handle ? `@${invitation.handle}` : ''} onClose={onDismiss}>{shut => <div className="st-new">
    <Sign name={invitation.name} />
    <p className="st-note">{tr('Si aceptas, quien dirige el estudio verá tu nombre y tu GBA ID, y podrá darte trabajo. Tu espacio personal no se comparte.')}</p>
    {error && <p className="st-error" role="alert">{error}</p>}
    <div className="st-acts"><button type="button" className="gh-btn" disabled={Boolean(working)} onClick={() => answer(true, shut)}>{working === 'yes' ? tr('Un momento…') : tr('Unirme')}</button>
      <button type="button" className="gh-btn" data-alt disabled={Boolean(working)} onClick={() => answer(false, shut)}>{tr('No, gracias')}</button></div>
  </div>}</Modal>;
}

// El primer día de un estudio: qué va a producir y quién entra. Quien llega invitado, sin cargo todavía, ve qué falta.
const KINDS = [['publication', BookOpen, 'Revistas, ediciones y textos'], ['video', Clapperboard, 'Videos, cortos y animaciones'], ['design', PenTool, 'Personajes, productos y marcas']];
export function StudioStart({ name, canCreate, canInvite, onKind, onInvite, onRefresh, onSettings, busy }) {
  if (!canCreate) return <section className="gh st-start"><HomeOpen title={tr('Ya eres parte de {name}.', { name })} sub={tr('Falta que te den tu primera producción. En cuanto la tengas, aparece aquí.')}>
    <div className="gh-acts"><button type="button" className="gh-btn" data-alt disabled={busy} onClick={onRefresh}>{tr('Actualizar')}</button>
      <button type="button" className="gh-btn" data-alt disabled={busy} onClick={onSettings}>{tr('Ajustes del estudio')}</button></div></HomeOpen></section>;
  return <section className="gh st-start">
    <HomeOpen title={tr('{name} ya tiene su lugar.', { name })} sub={tr('Empieza por su primera producción. Lo demás se va llenando solo.')}
      aside={<button type="button" className="gh-btn" data-alt disabled={busy} onClick={onSettings}><Settings size={16} aria-hidden="true" />{tr('Ajustes del estudio')}</button>} />
    <div className="st-first">
      <section className="st-tile" data-kind="kinds" style={CARMIN} aria-labelledby="st-kinds"><h2 id="st-kinds">{tr('¿Qué van a producir primero?')}</h2>
        <ul>{KINDS.map(([kind, Icon, text]) => <li key={kind}><button type="button" disabled={busy} onClick={() => onKind(kind)}>
          <Icon size={26} aria-hidden="true" /><span><b>{tr(PRODUCTION_KINDS[kind])}</b><small>{tr(text)}</small></span><ArrowRight size={18} aria-hidden="true" /></button></li>)}</ul></section>
      {canInvite && <section className="st-tile" data-kind="team" style={ANIL} aria-labelledby="st-team"><UserPlus size={30} aria-hidden="true" /><h2 id="st-team">{tr('Invita a tu equipo')}</h2>
        <p>{tr('Con su GBA ID. Entran cuando aceptan y tú decides qué hace cada quien.')}</p>
        <button type="button" className="gh-btn" disabled={busy} onClick={onInvite}>{tr('Invitar')}</button></section>}
    </div>
  </section>;
}

// Ajustes › General de un estudio creado desde la app.
export function StudioSettings({ unit, canRename, onRename, onLeave, busy }) {
  const [asking, setAsking] = useState(false), [error, setError] = useState(''), [leaving, setLeaving] = useState(false);
  async function leave() {
    if (leaving) return;
    setLeaving(true); setError('');
    try { await onLeave(); } catch (failure) { setError(failure.message); setLeaving(false); }
  }
  return <div className="st-settings">
    {canRename && <StudioForm key={unit.name} initial={unit.name} sign={false} busy={busy} button={tr('Guardar nombre')} onSave={onRename} />}
    {!unit.owner && <section className="st-leave"><h3>{tr('Salir del estudio')}</h3>
      {asking ? <><p>{tr('Dejas de ver sus producciones. Lo que entregaste se queda en el estudio, con tu autoría. Para volver necesitas otra invitación.')}</p>
        {error && <p className="st-error" role="alert">{error}</p>}
        <div className="st-acts"><button type="button" className="st-danger" disabled={leaving || busy} onClick={leave}>{leaving ? tr('Un momento…') : tr('Salir de {name}', { name: unit.name })}</button>
          <button type="button" disabled={leaving} onClick={() => setAsking(false)}>{tr('Quedarme')}</button></div></>
        : <button type="button" disabled={busy} onClick={() => setAsking(true)}>{tr('Salir de {name}', { name: unit.name })}</button>}</section>}
  </div>;
}

// Integrantes: a quién invitaste y todavía no responde.
export function PendingInvitations({ people, onCancel, disabled }) {
  if (!people.length) return null;
  return <section className="card st-pending" aria-labelledby="st-pending"><h3 id="st-pending">{tr('Sin responder')} · {people.length}</h3>
    <ul>{people.map(person => <li key={person.id}><span><b>{person.name}</b><small>@{person.handle}</small></span>
      <button type="button" className="btn" disabled={disabled} onClick={() => onCancel(person)}>{tr('Cancelar invitación')}</button></li>)}</ul></section>;
}
