import React, { useEffect, useRef, useState } from 'react';
import { ArrowRight, Pencil, Signpost, X } from 'lucide-react';
import { WHY_LIMIT, projectDecisions } from './artistModel.mjs';
import { locale, tr } from './i18n.mjs';
import { Tile, Tint } from './HomeKit.jsx';

const dayText = at => new Date(at).toLocaleDateString(locale(), { day: 'numeric', month: 'long' });
const SHOWN = 3;

// Una línea y siempre opcional: aparece justo después de decidir y se quita con «Ahora no». No toma el foco, para no
// abrir el teclado del celular sin que lo pidas; sólo se acerca si quedó fuera de la vista.
export function WhyForm({ label, initial = '', busy, skip = tr('Ahora no'), autoFocus = false, onSave, onSkip }) {
  const [why, setWhy] = useState(initial);
  const form = useRef(null);
  const saving = useRef(false);
  useEffect(() => { form.current?.scrollIntoView?.({ block: 'nearest' }); }, []);
  async function submit(event) {
    event.preventDefault();
    if (saving.current) return; // Dos toques seguidos guardan una sola vez.
    if (!why.trim()) { onSkip(); return; }
    saving.current = true;
    try { await onSave(why.trim()); } finally { saving.current = false; }
  }
  return <form ref={form} className="ar-why" onSubmit={submit} onKeyDown={event => event.key === 'Escape' && onSkip()}>
    <label>{label}<input value={why} maxLength={WHY_LIMIT} autoFocus={autoFocus} autoComplete="off" placeholder={tr('Para acordarte cuando vuelvas')} onChange={event => setWhy(event.target.value)} /></label>
    <div className="ar-actions"><button type="button" className="ar-text-button" onClick={onSkip}>{skip}</button><button type="submit" className="ar-secondary" disabled={busy || !why.trim()}>{tr('Guardar')}</button></div>
  </form>;
}

function DecisionRow({ decision, busy, onEdit, onRemove, onOpenVersion }) {
  const [editing, setEditing] = useState(false);
  const version = decision.kind === 'version';
  return <li className="ar-decision">
    {editing ? <WhyForm label={tr('¿Por qué?')} initial={decision.why} busy={busy} skip={tr('Cancelar')} autoFocus onSkip={() => setEditing(false)}
      onSave={async why => { if (await onEdit(decision, why)) setEditing(false); }} /> : <>
      <div className="ar-decision-text">
        <strong>{decision.why}</strong>
        <small>{outcome(decision)} · {dayText(decision.at)}</small>
        {!version && decision.before && <small className="ar-decision-before">{tr('Antes: {text}', { text: decision.before })}</small>}
      </div>
      <div className="ar-decision-actions">
        {version && <button type="button" className="ar-icon-button" aria-label={tr('Ver versiones')} title={tr('Ver versiones')} onClick={onOpenVersion}><ArrowRight size={15} aria-hidden="true" /></button>}
        <button type="button" className="ar-icon-button" aria-label={tr('Editar la razón')} title={tr('Editar la razón')} disabled={busy} onClick={() => setEditing(true)}><Pencil size={14} aria-hidden="true" /></button>
        <button type="button" className="ar-icon-button" aria-label={tr('Quitar decisión')} title={tr('Quitar decisión')} disabled={busy} onClick={() => onRemove(decision)}><X size={15} aria-hidden="true" /></button>
      </div></>}
  </li>;
}

const outcome = decision => decision.kind === 'version' ? tr('Seguiste con v{n} · {name}', { n: decision.number, name: decision.name }) : tr('Cambiaste el concepto');
// En chico: la última decisión y su porqué.
export function DecisionTile({ tint, decision, onOpenVersion }) {
  const why = <span>{decision.why}</span>;
  return <Tile {...tint} title={tr('Decisiones')} foot={outcome(decision)}>{decision.kind === 'version' ? <button type="button" className="ga-said" onClick={onOpenVersion}>{why}</button> : <div className="ga-said">{why}</div>}</Tile>;
}

// Decisiones de la obra: qué elegiste y por qué. La tarjeta sólo aparece cuando ya hay alguna.
export function DecisionsCard({ tint, space, project, busy, onEdit, onRemove, onOpenVersion }) {
  const [all, setAll] = useState(false);
  const decisions = projectDecisions(space, project.id);
  if (!decisions.length) return null;
  return <Tint {...tint}><article className="ar-card ar-decisions">
    <p className="ar-card-label"><Signpost size={14} aria-hidden="true" />{tr('Decisiones')}</p>
    <ul className="ar-decision-list">{(all ? decisions : decisions.slice(0, SHOWN)).map(decision => <DecisionRow key={decision.id} decision={decision} busy={busy} onEdit={onEdit} onRemove={onRemove} onOpenVersion={onOpenVersion} />)}</ul>
    {decisions.length > SHOWN && <div className="ar-card-foot"><button type="button" className="ar-text-button" aria-expanded={all} onClick={() => setAll(value => !value)}>{all ? tr('Ver menos') : tr('Ver las {n}', { n: decisions.length })}</button></div>}
  </article></Tint>;
}
