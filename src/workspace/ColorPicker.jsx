import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, ImagePlus, Pipette, Plus, Trash2 } from 'lucide-react';
import { PALETTES } from './artistModel.mjs';
import { mainColors, tileTones, workTheme } from './artistDay.mjs';
import { tr } from './i18n.mjs';

// Elegir colores: paletas listas, la tuya y cómo se verá. Lo usan la identidad de una obra y los colores de Mi espacio.
// `original`: { ground, ink, tones } cuando también se puede volver a los colores de siempre.

const MAX_COLORS = 6;
// Para elegir sin saber de códigos. «Otro color» abre el selector del aparato.
const CHOICES = ['#c1121f', '#9b1b34', '#4b1528', '#e4572e', '#f4a261', '#ba7517', '#f2c14e', '#fff1c9', '#c6d86b', '#5b8c3a', '#1f6b52', '#1b4332', '#2a9d8f', '#8fd3d1', '#3a86c8', '#33407a', '#14213d', '#b8a1e3', '#6a2c70', '#f26ca7', '#ffd1dc', '#8a5a3c', '#e8e2d9', '#2c2c2a'];

// Así se verá el inicio con estos colores. Usa las mismas cuentas que el inicio.
const PARTS = ['Estreno', 'Cómo suena hoy', 'Una idea tuya', 'Lo que sigue', 'Dirección', 'Decisiones'];
export function Look({ title, look, parts = PARTS, original, label }) {
  const theme = original && !look.palette.length ? original : workTheme(look), tones = theme.tones || tileTones(look, theme);
  return <div className="ar-look" style={{ background: theme.ground, color: theme.ink }} role="img" aria-label={label || tr('Así se verá el inicio de la obra')}>
    <b>{title}</b><div>{parts.map((part, index) => <span key={part} style={{ background: tones[index].tone, color: tones[index].on }}>{tr(part)}</span>)}</div></div>;
}

const same = (a, b) => a.join().toLowerCase() === b.join().toLowerCase();
// De un toque. Cada una se enseña como queda: su fondo y sus tarjetas. «La tuya» guarda la que armaste por si quieres volver.
export function ReadyPalettes({ colors, onChange, original }) {
  const ready = PALETTES.some(item => same(item.colors, colors));
  const [own, setOwn] = useState([]);
  useEffect(() => { if (!ready && colors.length) setOwn(colors); }, [ready, colors]);
  const list = [...(original ? [{ name: 'Original', colors: [] }] : []), ...(own.length ? [{ name: 'La tuya', colors: own }] : []), ...PALETTES];
  return <div className="ar-ready" role="group" aria-label={tr('Paletas listas')}>{list.map(item => {
    const look = { palette: item.colors }, theme = item.colors.length ? workTheme(look) : original, tones = theme.tones || tileTones(look, theme, 4);
    return <button type="button" key={item.name} aria-pressed={same(item.colors, colors)} onClick={() => onChange(item.colors)}>
      <i aria-hidden="true" style={{ background: theme.ground }}>{tones.slice(0, 4).map(({ tone }, index) => <em key={index} style={{ background: tone }} />)}</i><span>{tr(item.name)}</span></button>;
  })}</div>;
}

async function coverPixels(source) {
  const image = new Image();
  image.crossOrigin = 'anonymous';
  const local = source instanceof Blob ? URL.createObjectURL(source) : '';
  try {
    image.src = local || source;
    await image.decode();
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = 64;
    const context = canvas.getContext('2d', { willReadFrequently: true });
    context.drawImage(image, 0, 0, 64, 64);
    return context.getImageData(0, 0, 64, 64).data;
  } finally { if (local) URL.revokeObjectURL(local); }
}

export function PaletteField({ colors, onChange, cover, label }) {
  // `picked`: el color que se está cambiando; colors.length es uno nuevo.
  const [picked, setPicked] = useState(null);
  const [failed, setFailed] = useState(false);
  const add = useRef(null);
  const current = picked == null ? null : colors[picked];
  // Si eliges una paleta lista, se cierra el color que estabas cambiando.
  const mine = useRef(colors);
  useEffect(() => { if (mine.current !== colors) setPicked(null); mine.current = colors; }, [colors]);
  const change = next => { mine.current = next; onChange(next); };
  const put = color => { const next = [...colors]; next[picked] = color; change(next); };
  const move = step => { const next = [...colors]; [next[picked], next[picked + step]] = [next[picked + step], next[picked]]; change(next); setPicked(picked + step); };
  const remove = () => { onChange(colors.filter((_, index) => index !== picked)); setPicked(null); requestAnimationFrame(() => add.current?.focus()); };
  async function fromCover() {
    setFailed(false);
    try { const found = mainColors(await coverPixels(cover)); if (!found.length) throw new Error('empty'); onChange(found); setPicked(null); } catch { setFailed(true); }
  }
  return <div className="ar-colors">
    <div className="ar-swatches" role="group" aria-label={label || tr('Colores de la obra')}>
      {colors.map((color, index) => <button type="button" key={index} style={{ background: color }} aria-pressed={picked === index} aria-label={tr('Color {n}. Cambiarlo', { n: index + 1 })} onClick={() => setPicked(picked === index ? null : index)} />)}
      {colors.length < MAX_COLORS && <button type="button" ref={add} className="ar-swatch-add" aria-pressed={picked === colors.length} aria-label={tr('Agregar un color')} title={tr('Agregar un color')} onClick={() => setPicked(picked === colors.length ? null : colors.length)}><Plus size={20} aria-hidden="true" /></button>}
    </div>
    {picked != null && <div className="ar-picker">
      <div className="ar-choices" role="group" aria-label={tr('Elegir color')}>{CHOICES.map((color, index) => <button type="button" key={color} style={{ background: color }} aria-pressed={current?.toLowerCase() === color} aria-label={tr('Opción {n}', { n: index + 1 })} onClick={() => put(color)} />)}</div>
      <div className="ar-picker-acts">
        <label className="ar-pick-other"><Pipette size={16} aria-hidden="true" />{tr('Otro color')}<input type="color" value={current || '#9b1b34'} onChange={event => put(event.target.value)} /></label>
        {current && <>
          <button type="button" className="ar-icon-button" disabled={!picked} aria-label={tr('Mover antes')} title={tr('Mover antes')} onClick={() => move(-1)}><ArrowLeft size={17} aria-hidden="true" /></button>
          <button type="button" className="ar-icon-button" disabled={picked >= colors.length - 1} aria-label={tr('Mover después')} title={tr('Mover después')} onClick={() => move(1)}><ArrowRight size={17} aria-hidden="true" /></button>
          <button type="button" className="ar-text-button" onClick={remove}><Trash2 size={15} aria-hidden="true" />{tr('Quitar')}</button></>}
      </div>
    </div>}
    {cover && <button type="button" className="ar-text-button ar-from-cover" onClick={fromCover}><ImagePlus size={15} aria-hidden="true" />{tr('Usar los colores de la portada')}</button>}
    {failed && <p className="ar-muted" role="status">{tr('No pudimos leer los colores de la portada. Elígelos aquí.')}</p>}
  </div>;
}
