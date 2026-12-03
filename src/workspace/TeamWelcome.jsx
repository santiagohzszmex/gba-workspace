import React, { useState } from 'react';
import { Copy, Check, RefreshCw } from 'lucide-react';

// Workspace 1.8.5 · Bienvenida para quien entra con su GBA ID pero todavía no pertenece a ningún equipo.
// Antes decía «Tu equipo está por comenzar». No promete funciones que todavía no existen (crear equipos propios).
export default function TeamWelcome({ handle, name, onRefresh, busy }) {
  const [copied, setCopied] = useState(false);
  const id = handle ? `@${String(handle).replace(/^@/, '')}` : '';
  async function copy() {
    try { await navigator.clipboard.writeText(id); setCopied(true); setTimeout(() => setCopied(false), 2000); } catch { setCopied(false); }
  }
  return <section className="gw-welcome" aria-labelledby="gw-welcome-title">
    <p className="gw-welcome-eyebrow">Workspace</p>
    <h2 id="gw-welcome-title">{name ? `Hola, ${name}. ` : ''}Te damos la bienvenida.</h2>
    <p className="gw-welcome-intro">Workspace organiza el trabajo de un equipo creativo: producciones, asignaciones, revisión y documentos. Para empezar necesitas que un equipo te incorpore.</p>
    {id && <div className="gw-welcome-id"><div><span>Tu GBA ID</span><strong>{id}</strong></div><button type="button" onClick={copy} aria-live="polite">{copied ? <><Check size={15} aria-hidden="true" />Copiado</> : <><Copy size={15} aria-hidden="true" />Copiar</>}</button></div>}
    <ol className="gw-welcome-steps">
      <li><strong>Comparte tu GBA ID</strong><span>Envíalo a la persona que dirige tu equipo o tu producción.</span></li>
      <li><strong>Espera la invitación</strong><span>Te incorporará con un cargo y los permisos para las producciones en las que vas a participar.</span></li>
      <li><strong>Actualiza Workspace</strong><span>Verás tus producciones. Cada una abre en «Inicio», con lo que te toca y dónde está cada cosa.</span></li>
    </ol>
    <div className="gw-welcome-actions">
      <button type="button" className="gw-welcome-primary" disabled={busy} onClick={onRefresh}><RefreshCw size={15} aria-hidden="true" />Ya me invitaron, actualizar</button>
    </div>
    <p className="gw-welcome-note">Una licencia de Sepia o de escritorio te deja usar las apps, pero no te une a un equipo: para eso necesitas una invitación.</p>
  </section>;
}
