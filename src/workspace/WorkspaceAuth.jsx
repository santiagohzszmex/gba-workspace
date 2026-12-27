import { tr } from './i18n.mjs';
import { approvalDue } from './accountRefresh.mjs';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, Copy, Eye, EyeOff, Loader2, RefreshCw, Smartphone } from 'lucide-react';
import { authenticateGbaId, checkGbaIdApproval, gbaIdRecoveryCard, requestGbaIdApproval } from '../auth/identityGateway';
import { identityDeviceLabel } from '../auth/identityRequest.mjs';
import { approvalCodeLabel, validateWorkspaceIdentityName, validateWorkspacePin, workspaceIdentityRequest } from '../auth/workspaceIdentity.mjs';
import { brandIcon128 as workspaceIcon } from './brandAssets';
import { BRAND, isGrana } from './brand.mjs';
import Nopalera from './Nopalera.jsx';
import ArtistIdCredential from './ArtistIdCredential';
import RecoveryCardImage from './RecoveryCardImage';
import './workspaceAuth.css';

const PREVIEW_CARD = ['nopal', 'faro', 'cometa', 'lima', 'tambor'];
const APPROVAL_URL = 'https://gba.software/id';
// Crear el GBA ID es una decisión por pantalla para todos los perfiles; sólo cambia cómo se pregunta el nombre.
const ARTIST_STEPS = ['Nombre', 'PIN', 'Recuperación'];
const ARTIST_TITLES = ['¿Con qué nombre creas?', 'Dale una clave a tu cuenta.', 'Conserva tu tarjeta de recuperación.'];
const NAME_TITLE = '¿Cómo quieres llamarte?';
const ARTIST_INTROS = [
  `Usa tu nombre o el nombre con el que firmas tu obra. Con él entrarás a ${BRAND.name} y a los demás productos de GBA.`,
  'Elige cuatro dígitos y vuelve a escribirlos para confirmar tu PIN.',
  'Tu tarjeta te ayuda a recuperar el acceso si olvidas tu PIN o cambias de aparato.',
];

export default function WorkspaceAuth({productName = BRAND.name, initialMode = 'login', registrationProfile, artistRegistration, guided = false, onPreviewDone, onArtistPreview, onRegistrationStart, onBack, onAuthenticated, preview = false, previewState = ''}) {
  const [mode, setMode] = useState(initialMode);
  const artistRecoveryPreview = preview && artistRegistration && previewState === 'artist-recovery';
  const [handle, setHandle] = useState(artistRecoveryPreview ? 'Estela Norte' : '');
  const [artistStep, setArtistStep] = useState(artistRecoveryPreview ? 2 : 0);
  const [pin, setPin] = useState('');
  const [recovery, setRecovery] = useState('');
  const [confirmation, setConfirmation] = useState('');
  const [recoverySaved, setRecoverySaved] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [showRecovery, setShowRecovery] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [secondKey, setSecondKey] = useState(preview && previewState === 'second-key');
  const [card, setCard] = useState(preview ? PREVIEW_CARD : null);
  const [cardState, setCardState] = useState(preview ? 'ready' : 'idle');
  const [copied, setCopied] = useState(false);
  const [approval, setApproval] = useState(preview && previewState === 'approval' ? {code: 'ktr4qm'} : null);
  const submitting = useRef(false);
  const heading = useRef(null);
  const nameInput = useRef(null);
  const recoveryInput = useRef(null);
  const recovering = mode === 'recover';
  const registering = mode === 'register';
  const choosingArtistName = registering && (artistRegistration || guided);
  const showNameField = !choosingArtistName || artistStep === 0;
  const showPinFields = !choosingArtistName || artistStep === 1;
  const showRecoveryFields = !choosingArtistName || artistStep === 2;
  const artistAdvancing = choosingArtistName && !showRecoveryFields;
  const label = identityDeviceLabel(globalThis.navigator?.userAgent, productName);
  const usingCard = registering && showRecoveryFields && ['ready', 'example'].includes(cardState) && card;
  const exampleCard = cardState === 'example';

  // La tarjeta de recuperación la genera el servidor del GBA ID; ya no se elige una frase al crear la cuenta.
  // Si no llega, se puede reintentar. En desarrollo, sin servidor, se ve una tarjeta de ejemplo que no permite crear cuentas.
  async function loadCard() {
    if (preview) return;
    setCardState('loading');
    setRecoverySaved(false);
    setCopied(false);
    const words = await gbaIdRecoveryCard();
    if (!words && import.meta.env?.DEV) { setCard(PREVIEW_CARD); setCardState('example'); return; }
    setCard(words);
    setCardState(words ? 'ready' : 'unavailable');
  }

  useEffect(() => {
    if (registering && showRecoveryFields && !preview && cardState === 'idle') loadCard();
  }, [registering, showRecoveryFields, preview, cardState]);

  useEffect(() => {
    if (choosingArtistName) heading.current?.focus();
  }, [choosingArtistName, artistStep]);

  useEffect(() => {
    if (!approval?.approval || preview) return undefined;
    let active = true, checking = false, last = Date.now();
    const started = last;
    const expires = approval.expiresAt ? Date.parse(approval.expiresAt) : Date.now() + 10 * 60 * 1000;
    const timer = setInterval(async () => {
      if (checking || !active) return;
      if (Date.now() > expires) {
        setApproval(null);
        setError(tr("El código venció. Pide otro o usa tu tarjeta de recuperación."));
        return;
      }
      // El reloj corre cada segundo en este aparato; al servidor sólo se le pregunta cuando toca.
      if (!approvalDue({ started, last, now: Date.now(), visible: document.visibilityState === 'visible' })) return;
      checking = true; last = Date.now();
      try {
        const answer = await checkGbaIdApproval(approval.approval);
        if (active && answer.session) {
          active = false;
          onAuthenticated?.(answer.session.user?.id, 'login');
        }
      } catch (failed) {
        if (active && (failed.status !== undefined || failed.sessionFailed)) {
          active = false;
          setApproval(null);
          setError(failed.message || tr("La solicitud ya no es válida. Pide otra."));
        }
      } finally { checking = false; }
    }, 1000);
    return () => { active = false; clearInterval(timer); };
  }, [approval, preview]);

  function changeMode(nextMode) {
    if (nextMode === 'register' && onRegistrationStart && !registrationProfile) {
      onRegistrationStart();
      return;
    }
    setMode(nextMode);
    setArtistStep(0);
    setPin('');
    setRecovery('');
    setConfirmation('');
    setRecoverySaved(false);
    setShowPin(false);
    setShowRecovery(false);
    setSecondKey(false);
    setError('');
    nameInput.current?.focus();
  }

  async function submit(event) {
    event.preventDefault();
    if (submitting.current) return;
    setError('');
    if (artistAdvancing) {
      try {
        if (artistStep === 0) setHandle(validateWorkspaceIdentityName(handle));
        else validateWorkspacePin(pin, confirmation);
        setArtistStep(artistStep + 1);
      } catch (failed) { setError(failed.message); }
      return;
    }
    if (preview) { if (registering) onPreviewDone?.(handle.trim()); return; }
    let request;
    try {
      request = workspaceIdentityRequest(mode, {handle, pin, confirmation, recovery, recoverySaved, card: usingCard ? card : null, secondKey});
    } catch (failed) {
      setError(failed.message);
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      const session = await authenticateGbaId(request.action, request.handle, request.pin, request.recovery, false, label);
      onAuthenticated?.(session.user?.id, request.action);
      setRecovery('');
    } catch (failed) {
      if (failed.secondKeyRequired && mode === 'login' && !secondKey) {
        // New device: the PIN stays typed and the second key is asked for in the same form.
        setSecondKey(true);
        setTimeout(() => recoveryInput.current?.focus(), 0);
      } else {
        setError(failed.message || tr("No pudimos entrar. Revisa tus datos e inténtalo de nuevo."));
        setPin('');
        setConfirmation('');
        if (choosingArtistName) setArtistStep(1);
      }
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  async function askApproval() {
    if (preview || submitting.current) return;
    setError('');
    let request;
    try {
      request = workspaceIdentityRequest('login', {handle, pin});
    } catch (failed) {
      setError(failed.message);
      return;
    }
    submitting.current = true;
    setBusy(true);
    try {
      setApproval(await requestGbaIdApproval(request.handle, request.pin, label));
    } catch (failed) {
      setError(failed.message || tr("No pudimos pedir la aprobación. Intenta de nuevo."));
    } finally {
      submitting.current = false;
      setBusy(false);
    }
  }

  function cancelApproval() {
    setApproval(null);
    setError('');
  }

  async function copyCard() {
    try {
      await navigator.clipboard.writeText(`GBA ID: ${handle.trim() || '—'}\nTarjeta de recuperación: ${card.join(' ')}`);
      setCopied(true);
    } catch {
      setError(tr("No pudimos copiarla. Tómale una captura o escríbela."));
    }
  }

  const title = choosingArtistName ? tr(!artistRegistration && artistStep === 0 ? NAME_TITLE : ARTIST_TITLES[artistStep]) : approval ? tr("Apruébalo desde otro aparato.") : recovering ? tr("Recupera tu acceso.") : registering ? tr("Crea tu GBA ID.") : secondKey ? tr("Confirma que eres tú.") : tr('Bienvenido a {name}.', { name: productName });
  const intro = choosingArtistName ? !artistRegistration && artistStep === 0 ? tr('Con ese nombre entras a {name} y a todo GBA. No te pedimos correo ni teléfono.', { name: productName }) : tr(ARTIST_INTROS[artistStep]) : approval ? tr("Abre tu GBA ID en un aparato donde ya tengas sesión y escribe este código.")
    : recovering ? tr("Usa tu tarjeta de recuperación (o la frase que elegiste) y elige un nuevo PIN.")
      : registering ? tr('Una misma cuenta para GBA y {name}. No te pedimos correo ni teléfono.', { name: productName })
        : secondKey ? tr("Este aparato es nuevo para tu GBA ID. Confírmalo con tu tarjeta de recuperación o apruébalo desde otro aparato.")
          : tr('Entra con tu GBA ID para continuar en {name}.', { name: productName });

  const className = ['wa', onBack && 'wa-onboarding', choosingArtistName && 'wa-artist', isGrana && 'wa-con-nopal'].filter(Boolean).join(' ');
  return <main className={className} data-artist-step={choosingArtistName ? artistStep : undefined} aria-labelledby="workspace-access-title">
    {isGrana && <Nopalera tinte={registering ? 0.75 : 0.5} compacta />}
    <header className="wa-header"><div className="wa-brand"><img src={workspaceIcon} alt="" width="36" height="36" /><span>{productName}</span></div>{onBack ? <button type="button" className="wa-back" onClick={onBack} disabled={busy}><ArrowLeft size={16} aria-hidden="true" />{tr("Volver a la bienvenida")}</button> : <span className="wa-byline">GBA Forge</span>}</header>
    <section className="wa-card">
      <div className="wa-access-intro">
        {!choosingArtistName && <img className="wa-icon" src={workspaceIcon} alt="" width="88" height="88" />}
        <p className="wa-eyebrow">{choosingArtistName ? tr("Crea tu GBA ID") : productName === 'Mothership' ? tr("ADMINISTRACIÓN DE GBA") : tr("ACCESO CON GBA ID")}</p>
        <h1 id="workspace-access-title" ref={heading} tabIndex={choosingArtistName ? -1 : undefined}>{title}</h1>
        <p className="wa-intro">{intro}</p>
        {choosingArtistName ? <ArtistIdCredential handle={handle} profile={tr(registrationProfile)} />
          : registering && registrationProfile && <p className="wa-profile">{tr("Perfil de")} {BRAND.name} <strong>{tr(registrationProfile)}</strong></p>}
      </div>
      <div className="wa-access-form">
      {preview && <p className="wa-preview">{choosingArtistName ? tr("Demostración local") : tr("Demostración local. El envío del formulario está desactivado.")}</p>}
      {preview && onArtistPreview && !choosingArtistName && <button type="button" className="wa-secondary" onClick={event => onArtistPreview(handle.trim(), event.currentTarget)}>{tr("Ver mi espacio creativo de ejemplo")}<ArrowRight size={16} aria-hidden="true" /></button>}
      {choosingArtistName && <ol className="wa-artist-progress" aria-label={tr("Pasos para crear tu GBA ID")}>
        {ARTIST_STEPS.map((step, index) => <li key={step} aria-current={index === artistStep ? 'step' : undefined}>{tr(step)}</li>)}
      </ol>}
      {approval ? <div className="wa-approval" aria-live="polite">
        <p className="wa-code" aria-label={`Código ${approvalCodeLabel(approval.code).split('').join(' ')}`}>{approvalCodeLabel(approval.code)}</p>
        <p className="wa-approval-where">{tr("Escríbelo en")} <a href={APPROVAL_URL} target="_blank" rel="noopener noreferrer">gba.software/id</a>{tr(", en «Aprobar un aparato nuevo». Vence en 10 minutos.")}</p>
        <p className="wa-waiting"><Loader2 size={16} className="wa-spinner" aria-hidden="true" />{tr("Esperando la aprobación…")}</p>
        <button className="wa-secondary" type="button" onClick={cancelApproval}>{tr("Cancelar")}</button>
      </div> : <>
        {!choosingArtistName && !recovering && !secondKey && <div className="wa-modes" role="group" aria-label={tr("Acceso con GBA ID")}><button type="button" disabled={busy} aria-pressed={!registering} onClick={() => changeMode('login')}>{tr("Iniciar sesión")}</button><button type="button" disabled={busy} aria-pressed={registering} onClick={() => changeMode('register')}>{tr("Crear GBA ID")}</button></div>}
        <form onSubmit={submit} aria-busy={busy}>
          <fieldset disabled={busy}>
            {showNameField && <><label className="wa-field" htmlFor="workspace-gba-id">{choosingArtistName ? tr("Elige el nombre de tu GBA ID") : registering ? tr("Elige tu GBA ID") : tr("Tu GBA ID")}
              <input ref={nameInput} id="workspace-gba-id" name="username" autoComplete="username" type="text" maxLength={65} autoCapitalize="none" spellCheck="false" required value={handle} onChange={event => {setHandle(event.target.value);setSecondKey(false);if (choosingArtistName) setError('');}} placeholder={choosingArtistName ? artistRegistration ? tr("Ej. Estela Norte") : tr("Ej. Ana García") : tr("Ej. ana.garcia")} aria-invalid={choosingArtistName && error ? true : undefined} aria-describedby={choosingArtistName && error ? 'workspace-account-help workspace-access-error' : 'workspace-account-help'} />
            </label>
            <p id="workspace-account-help" className="wa-field-help">{choosingArtistName ? tr("Usa de 3 a 64 caracteres.") : registering ? tr("Debe tener de 3 a 64 caracteres. Lo usarás para iniciar sesión.") : tr("Puedes escribirlo con o sin @.")}</p></>}
            {showPinFields && <><div className="wa-field"><label htmlFor="workspace-pin">{recovering ? tr("Nuevo PIN") : registering ? tr("Elige tu PIN") : tr("Tu PIN")}</label>
              <span className="wa-pin"><input id="workspace-pin" name="password" type={showPin ? 'text' : 'password'} inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required value={pin} onChange={event => setPin(event.target.value.replace(/\D/g, '').slice(0, 4))} aria-describedby="workspace-pin-help" /><button type="button" onClick={() => setShowPin(current => !current)} aria-label={showPin ? tr("Ocultar PIN") : tr("Mostrar PIN")} aria-pressed={showPin}>{showPin ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></span>
            </div>
            <p id="workspace-pin-help" className="wa-field-help">{tr("Tu clave de acceso de 4 dígitos.")}</p>
            {secondKey && <><label className="wa-field" htmlFor="workspace-second-key">{tr("Tarjeta de recuperación")}
              <input ref={recoveryInput} id="workspace-second-key" name="recovery" type="text" autoComplete="off" autoCapitalize="none" spellCheck="false" maxLength={256} required value={recovery} onChange={event => setRecovery(event.target.value)} placeholder={tr("Las 5 palabras de tu tarjeta")} aria-describedby="workspace-second-key-help" />
            </label>
            <p id="workspace-second-key-help" className="wa-field-help">{tr("Escríbelas como quieras: con o sin acentos, mayúsculas o comas. Si tu cuenta es anterior a las tarjetas, escribe la frase que elegiste.")}</p></>}
            {mode !== 'login' && <label className="wa-field" htmlFor="workspace-pin-confirm">{recovering ? tr("Confirma tu nuevo PIN") : tr("Confirma tu PIN")}
              <input id="workspace-pin-confirm" name="password-confirmation" type="password" inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4} autoComplete="new-password" required value={confirmation} onChange={event => setConfirmation(event.target.value.replace(/\D/g, '').slice(0, 4))} />
            </label>}</>}
            {registering && showRecoveryFields && (cardState === 'loading' || cardState === 'idle') && <p className="wa-card-loading" role="status"><Loader2 size={16} className="wa-spinner" aria-hidden="true" />{tr("Preparando tu tarjeta de recuperación…")}</p>}
            {usingCard && <div className="wa-field" role="group" aria-labelledby="workspace-card-title">
              <span id="workspace-card-title">{exampleCard ? tr("Tarjeta de ejemplo (sin servidor del GBA ID)") : tr("Tu tarjeta de recuperación")}</span>
              <div className="wa-recovery-card">
                <ol className="wa-card-words">{card.map((word, index) => <li key={index}>{word}</li>)}</ol>
                <p className="wa-card-for">GBA ID: {handle.trim() || '—'}{tr(". Con tu PIN, abre tu cuenta en un aparato nuevo.")}</p>
                <div className="wa-card-actions"><button type="button" onClick={copyCard}>{copied ? <Check size={15} aria-hidden="true" /> : <Copy size={15} aria-hidden="true" />}{copied ? tr("Copiada") : tr("Copiar")}</button>
                  <RecoveryCardImage handle={handle} words={card} onError={setError} />
                  <button type="button" onClick={loadCard} disabled={preview}><RefreshCw size={15} aria-hidden="true" />{tr("Otra tarjeta")}</button></div>
              </div>
              <p className="wa-field-help">{tr("Guárdala en un lugar privado: tómale captura, escríbela o cópiala en tus notas. La necesitarás si entras desde otro aparato u olvidas tu PIN.")}</p>
              <label className="wa-check"><input type="checkbox" required checked={recoverySaved} onChange={event => setRecoverySaved(event.target.checked)} /><span>{tr("Guardé mi tarjeta de recuperación.")}</span></label>
            </div>}
            {registering && showRecoveryFields && cardState === 'unavailable' && <div className="wa-card-loading" role="alert"><span>{tr("No pudimos preparar tu tarjeta de recuperación. Revisa tu conexión.")}</span>
              <button type="button" className="wa-text-button" onClick={loadCard}><RefreshCw size={15} aria-hidden="true" />{tr("Intentar de nuevo")}</button></div>}
            {showRecoveryFields && recovering && <><div className="wa-field"><label htmlFor="workspace-recovery">{tr("Tarjeta o frase de recuperación")}</label>
              <span className="wa-pin"><input id="workspace-recovery" name="recovery" type={showRecovery ? 'text' : 'password'} autoComplete="off" autoCapitalize="none" spellCheck="false" minLength={registering ? 8 : undefined} maxLength={256} required value={recovery} onChange={event => {setRecovery(event.target.value);setRecoverySaved(false);}} aria-describedby={registering ? 'workspace-recovery-help' : undefined} /><button type="button" onClick={() => setShowRecovery(current => !current)} aria-label={showRecovery ? tr("Ocultar frase de recuperación") : tr("Mostrar frase de recuperación")} aria-pressed={showRecovery}>{showRecovery ? <EyeOff size={18} aria-hidden="true" /> : <Eye size={18} aria-hidden="true" />}</button></span>
            </div></>}
            {error && <p className="wa-error" id="workspace-access-error" role="alert">{error}</p>}
            <button className="wa-submit" type="submit" disabled={!artistAdvancing && ((preview && !(registering && onPreviewDone)) || (registering && ['idle', 'loading', 'unavailable', 'example'].includes(cardState)))}>{busy ? <><Loader2 size={18} className="wa-spinner" aria-hidden="true" />{registering ? tr("Creando tu cuenta…") : tr("Comprobando acceso…")}</> : <>{artistAdvancing ? tr("Continuar") : recovering ? tr("Recuperar y entrar") : registering ? tr("Crear mi GBA ID") : secondKey ? tr("Confirmar y entrar") : tr('Entrar a {name}', { name: productName })}<ArrowRight size={18} aria-hidden="true" /></>}</button>
            {secondKey && <button className="wa-secondary" type="button" disabled={preview} onClick={askApproval}><Smartphone size={16} aria-hidden="true" />{tr("Aprobar desde otro aparato")}</button>}
          </fieldset>
        </form>
        {choosingArtistName && <div className="wa-artist-links">
          {artistStep > 0 ? <button type="button" className="wa-text-button" disabled={busy} onClick={() => { setError(''); setArtistStep(artistStep - 1); }}>{tr("Atrás")}</button>
            : <button type="button" className="wa-text-button" onClick={() => changeMode('login')}>{tr("Ya tengo un GBA ID")}</button>}
          {preview && onArtistPreview && <button type="button" className="wa-text-button" onClick={event => onArtistPreview(handle.trim(), event.currentTarget)}>{tr("Ver mi espacio creativo de ejemplo")}</button>}
        </div>}
        {secondKey ? <button className="wa-text-button" type="button" disabled={busy} onClick={() => changeMode('login')}>{tr("Usar otro GBA ID")}</button>
          : !registering && <button className="wa-text-button" type="button" disabled={busy} onClick={() => changeMode(recovering ? 'login' : 'recover')}>{recovering ? tr("Volver al inicio de sesión") : tr("¿Olvidaste tu PIN?")}</button>}
      </>}
      </div>
    </section>
    <footer className="wa-footer">{tr("GBA ID · Tu cuenta para los productos de GBA.")}</footer>
  </main>;
}
