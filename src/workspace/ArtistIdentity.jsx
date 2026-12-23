import React, { useEffect, useRef, useState } from 'react';
import { ImagePlus } from 'lucide-react';
import { PRODUCTION_KINDS, accentColor } from './artistModel.mjs';
import { Look, PaletteField, ReadyPalettes } from './ColorPicker.jsx';
import { useStoredFileUrl } from './artistMedia';
import { tr } from './i18n.mjs';

// Identidad de una obra, dentro de Configuración: sus colores, su portada y de qué trata.

// Las obras de antes tenían un solo color con nombre: aparece como el primero.
const startColors = project => project.palette?.length ? project.palette : project.accent && project.accent !== 'tinta' ? [accentColor(project.accent)] : [];

export default function IdentityForm({ project, busy, focus, onSave, onDirty }) {
  const [colors, setColors] = useState(() => startColors(project));
  const [title, setTitle] = useState(project.title);
  const [cover, setCover] = useState(null);
  const [removeCover, setRemoveCover] = useState(false);
  const [error, setError] = useState('');
  const form = useRef(null);
  const stored = useStoredFileUrl(project.coverId);
  useEffect(() => { if (focus) form.current?.elements[focus]?.focus(); }, [focus]);

  async function submit(event) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    if (!title.trim()) { setError(tr('Ponle nombre a la obra.')); return; }
    await onSave({ title: title.trim(), format: fields.get('format'), concept: fields.get('concept').trim(), releaseOn: fields.get('releaseOn'), palette: colors, ...(!colors.length && { accent: 'tinta' }), ...(removeCover && { coverId: '' }) }, cover);
  }
  function chooseCover(file) {
    if (file && !file.type.startsWith('image/')) { setError(tr('La portada tiene que ser una imagen.')); return; }
    setError(''); setCover(file || null); setRemoveCover(false);
  }

  return <form ref={form} className="ar-card ar-identity-form" onSubmit={submit} onChange={() => onDirty(true)}>
    <h2>{tr('Colores')}</h2>
    <p className="ar-muted">{tr('Pintan el inicio de la obra: uno se vuelve el fondo y los demás van a las tarjetas, en este orden.')}</p>
    <Look title={title.trim() || project.title} look={{ palette: colors }} />
    <h3>{tr('Paletas listas')}</h3>
    <ReadyPalettes colors={colors} onChange={next => { setColors(next); onDirty(true); }} />
    <h3>{tr('O arma la tuya')}</h3>
    <PaletteField colors={colors} cover={cover || (!removeCover && stored) || null} onChange={next => { setColors(next); onDirty(true); }} />
    <h2>{tr('Portada y datos')}</h2>
    <div className="ar-cover-field">
      <label className="ar-file"><ImagePlus size={16} aria-hidden="true" /><span>{cover ? cover.name : project.coverId && !removeCover ? tr('Cambiar portada') : tr('Elegir portada')}</span>
        <input type="file" accept="image/*" onChange={event => chooseCover(event.target.files[0])} /></label>
      {project.coverId && !cover && <label className="ar-check"><input type="checkbox" checked={removeCover} onChange={event => setRemoveCover(event.target.checked)} />{tr('Quitar la portada')}</label>}
    </div>
    <div className="ar-form-grid">
      <label>{tr('Nombre')}<input name="title" value={title} onChange={event => setTitle(event.target.value)} maxLength={100} required /></label>
      <label>{tr('Tipo')}<select name="format" defaultValue={project.format || 'Otra'}>{PRODUCTION_KINDS.map(kind => <option key={kind} value={kind}>{tr(kind)}</option>)}</select></label>
      <label className="ar-wide">{tr('De qué trata, en dos líneas')}<textarea name="concept" rows={2} maxLength={280} defaultValue={project.concept} placeholder={tr('La ciudad cuando todos duermen…')} /></label>
      <label>{tr('Fecha de lanzamiento')}<input type="date" name="releaseOn" defaultValue={project.releaseOn || ''} /></label>
    </div>
    {error && <p className="ar-error" role="alert">{error}</p>}
    <div className="ar-actions ar-save"><button type="submit" className="ar-primary" disabled={busy}>{tr('Guardar')}</button></div>
  </form>;
}
