import { tr } from './i18n.mjs';
import React, { useEffect, useRef, useState } from 'react';
import { Plus, X } from 'lucide-react';
import { calendarDate, calendarDay } from './calendarModel.mjs';
import { comingBreaks, spanOf, validBreak } from './freeDays.mjs';
import { dayMonth, nearDay } from './homeDates.mjs';
import './vacations.css';

// Mi espacio · Tus vacaciones: de qué día a qué día y de qué descansas. Se preguntan en la bienvenida y se cambian en Calendario.
const OF = { school: 'De la escuela', work: 'Del trabajo', all: 'De todo' };
export const emptyBreak = kinds => ({ from: '', to: '', of: kinds[0] || 'all' });
export const breakReady = row => (!row.from && !row.to) || Boolean(validBreak(row));
const nextDay = date => calendarDate(calendarDay(date) + 1).toISOString().slice(0, 10);

// kinds: lo que tienes con horario («school», «work»). Con las dos cosas (o ninguna) se pregunta de qué descansas.
export function BreakFields({ value, kinds, onChange }) {
  const set = changes => onChange({ ...value, ...changes });
  return <div className="vc-fields">
    <div className="vc-dates"><label><span>{tr('Desde')}</span><input type="date" value={value.from} onChange={event => { const from = event.target.value; set({ from, ...(from && value.to && value.to < from && { to: '' }) }); }} /></label>
      <label><span>{tr('Hasta')}</span><input type="date" value={value.to} min={value.from || undefined} onChange={event => set({ to: event.target.value })} /></label></div>
    <div className="vc-of" role="group" aria-label={tr('¿De qué descansas?')}>{[...kinds, 'all'].map(of => <button type="button" key={of} aria-pressed={value.of === of} onClick={() => set({ of })}>{tr(OF[of])}</button>)}</div>
    {!breakReady(value) && value.from && value.to && <p role="alert">{tr('Revisa las fechas: pueden ser hasta seis meses.')}</p>}
  </div>;
}
export const breakText = row => { const { from, to } = spanOf(row); return from === to ? dayMonth(from) : tr('{from} al {to}', { from: dayMonth(from), to: dayMonth(to) }); };

export default function Vacations({ breaks, kinds, today, busy, open = false, onSave }) {
  const [draft, setDraft] = useState(() => open ? emptyBreak(kinds) : null), [editing, setEditing] = useState(null);
  const rows = comingBreaks(breaks, today), form = useRef(null);
  // Vienes a ponerlas desde el inicio: en el teléfono quedan debajo del mes, así que se llevan a la vista.
  useEffect(() => { if (open) form.current?.scrollIntoView({ block: 'center' }); }, []);
  const close = () => { setDraft(null); setEditing(null); };
  const save = async next => { if (await onSave(next)) close(); };
  return <section className="vc" aria-label={tr('Vacaciones')}><h2>{tr('Vacaciones')}</h2>
    {rows.length > 0 && <ul>{rows.map(row => <li key={`${row.from}-${row.to}-${row.of}`} data-now={spanOf(row).from <= today || undefined}>
      <button type="button" className="vc-row" onClick={() => { setDraft(row); setEditing(row); }}><strong>{breakText(row)}</strong><small>{[tr(OF[row.of]), spanOf(row).from <= today ? tr('ahora') : nearDay(spanOf(row).from, today)].join(', ')}</small></button>
      <button type="button" className="vc-x" disabled={busy} aria-label={tr('Quitar las vacaciones: {dates}', { dates: breakText(row) })} onClick={() => save(breaks.filter(item => item !== row))}><X size={16} aria-hidden="true" /></button></li>)}</ul>}
    {draft ? <form ref={form} onSubmit={event => { event.preventDefault(); const row = validBreak(draft); if (row) void save([...breaks.filter(item => item !== editing), row]); }}>
      <BreakFields value={draft} kinds={kinds} onChange={setDraft} />
      <div className="vc-actions"><button type="button" onClick={close}>{tr('Cancelar')}</button><button type="submit" disabled={busy || !validBreak(draft)}>{tr('Guardar')}</button></div></form>
      : <><p>{rows.length ? tr('Esos días tu horario descansa: no sale ni te preguntamos por él.') : tr('Dinos cuándo son y esos días tu horario descansa.')}</p>
        <button type="button" className="vc-add" onClick={() => { setEditing(null); setDraft(emptyBreak(kinds)); }}><Plus size={16} aria-hidden="true" />{rows.length ? tr('Agregar otras') : tr('Poner mis vacaciones')}</button></>}
  </section>;
}

// La misma pregunta en la bienvenida. Se guarda lo que esté completo.
export function BreaksQuestion({ value, kinds, onChange }) {
  const rows = value.length ? value : [emptyBreak(kinds)];
  const set = (index, row) => onChange(rows.map((item, i) => i === index ? row : item));
  return <div className="vc-ask">{rows.map((row, index) => <div key={index}><BreakFields value={row} kinds={kinds} onChange={next => set(index, next)} />
    {rows.length > 1 && <button type="button" className="vc-x" aria-label={tr('Quitar estas vacaciones')} onClick={() => onChange(rows.filter((_, i) => i !== index))}><X size={16} aria-hidden="true" /></button>}</div>)}
    {validBreak(rows.at(-1)) && rows.length < 6 && <button type="button" className="ds-text" onClick={() => onChange([...rows, { from: nextDay(rows.at(-1).to), to: '', of: rows.at(-1).of }])}>{tr('Agregar otras')}</button>}</div>;
}
