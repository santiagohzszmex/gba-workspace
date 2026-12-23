import React, { useState } from 'react';
import { Modal } from './ArtistSections';
import { Look, PaletteField, ReadyPalettes } from './ColorPicker.jsx';
import { tr } from './i18n.mjs';

// Elegir los colores de Mi espacio o de una producción de estudio. Al tocarlos se ven detrás (`onPreview`), pero sólo se
// quedan con «Guardar». `children` recibe leave(acción): lo que cierra esta ventana pregunta antes si hay colores sin guardar.
export default function ColorsModal({ title, subtitle, name, hint, parts, original, label, fieldLabel, palette, busy, onPreview, onSave, onDismiss, children }) {
  const [colors, setColors] = useState(palette);
  const [leaving, setLeaving] = useState(null), [saving, setSaving] = useState(false);
  const changed = colors.join() !== palette.join();
  const choose = next => { setColors(next); setLeaving(null); onPreview(next); };
  const leave = next => { if (changed) setLeaving(() => next); else next(); };
  return <Modal title={title} subtitle={subtitle} onClose={onDismiss} canClose={() => { if (changed) setLeaving(() => 'close'); return !changed; }} sizeKey={String(Boolean(leaving))}>{shut => {
    const go = next => next === 'close' ? shut() : next();
    const save = async next => { setSaving(true); const done = !changed || await onSave(colors); setSaving(false); if (done) go(next); };
    return <>
      {leaving && <div className="ar-leave" role="alertdialog" aria-label={tr('¿Salir sin guardar los colores?')}><b>{tr('¿Salir sin guardar los colores?')}</b>
        <div><button type="button" className="ar-secondary" disabled={saving} onClick={() => { onPreview(palette); go(leaving); }}>{tr('Salir sin guardar')}</button>
          <button type="button" className="ar-primary" autoFocus disabled={busy || saving} onClick={() => save(leaving)}>{tr('Guardar')}</button></div></div>}
      <form className="ar-card ar-identity-form gw-colors" onSubmit={event => { event.preventDefault(); void save('close'); }}>
        <h2>{tr('Colores')}</h2>
        <p className="ar-muted">{hint}</p>
        <Look title={name} look={{ palette: colors }} parts={parts} original={original} label={label} />
        <h3>{tr('Paletas listas')}</h3>
        <ReadyPalettes colors={colors} onChange={choose} original={original} />
        <h3>{tr('O arma la tuya')}</h3>
        <PaletteField colors={colors} onChange={choose} label={fieldLabel} />
        <div className="ar-actions ar-save"><button type="submit" className="ar-primary" disabled={busy || saving}>{saving ? tr('Guardando…') : tr('Guardar')}</button></div>
      </form>
      {children?.(leave)}
    </>;
  }}</Modal>;
}
