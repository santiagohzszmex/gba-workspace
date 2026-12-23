import React, { useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { tr } from './i18n.mjs';
import './saveNotice.css';

// Grana · El aviso de toda la app: un globo chico, abajo y al centro, que se va solo. Los espacios de estudio,
// estudiante y artista usan éste; no hagas otro.
const FAILED = /^(no |falta|error|algo |espera |este navegador )|no se (pudo|guardó)|no pudimos|couldn[’']t|could not|cannot|can[’']t|não /i;
const DONE = /^(listo|¡?lista|va,|volvió|done|got it|pronto)|(guardad|enviad|cread|agregad|agregaste|archivad|actualizad|restaurad|quitad|eliminad|borrad|revocad|registrad|incorporad|aceptad|preparad|activad|criad|adicionad|removid|salv[oa]s?\b)|\b(saved|added|removed|restored|sent|created|deleted)\b/i;
export const isDone = message => !FAILED.test(message) && DONE.test(message);
// Lo que salió bien se va pronto; un problema se queda más tiempo y trae su botón para cerrarlo.
export const noticeTime = (message, action) => Math.min(12000, Math.max(action ? 7000 : isDone(message) ? 3500 : 7000, message.length * 65));

export default function SaveNotice({ message = '', action, onDismiss }) {
  const [paused, setPaused] = useState(false), [shown, setShown] = useState(null);
  const box = useRef(null), dismiss = useRef(onDismiss);
  dismiss.current = onDismiss;
  const actionLabel = action?.label;

  useEffect(() => {
    const node = box.current;
    if (message) {
      setShown({ message, action });
      // En la capa de arriba se ve también con una ventana abierta. Sin «popover», queda fijo como siempre.
      // Se espera un cuadro para quedar encima de la ventana que se abrió con el mismo cambio.
      const raise = () => { try { if (node?.matches(':popover-open')) node.hidePopover(); node?.showPopover?.(); } catch { /* navegador sin «popover» */ } };
      raise();
      const later = setTimeout(raise, 60);
      return () => clearTimeout(later);
    }
    setPaused(false);
    const timer = setTimeout(() => { setShown(null); try { node?.hidePopover?.(); } catch { /* ya estaba cerrado */ } }, 220);
    return () => clearTimeout(timer);
  }, [message, actionLabel]);

  useEffect(() => {
    if (!message || paused) return undefined;
    const timer = setTimeout(() => dismiss.current(), noticeTime(message, actionLabel));
    return () => clearTimeout(timer);
  }, [message, paused, actionLabel]);

  const view = message ? { message, action } : shown;
  return <>
    <span className="gw-sr-only" role="status" aria-live="polite">{message}</span>
    <div ref={box} popover="manual" className="gw-save-notice" data-show={message ? '' : undefined} data-empty={view ? undefined : ''}
      onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}>
      {view && <><p aria-hidden="true">{view.message}</p>
        {view.action && <button type="button" onClick={view.action.run}>{view.action.label}</button>}
        {!view.action && !isDone(view.message) && <button type="button" aria-label={tr('Cerrar aviso')} onClick={() => dismiss.current()}><X size={16} aria-hidden="true" /></button>}</>}
    </div>
  </>;
}
