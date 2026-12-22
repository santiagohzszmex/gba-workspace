import { tr } from './i18n.mjs';
import React, { useEffect, useRef, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, LayoutGrid, Minus, Plus, RotateCcw } from 'lucide-react';
import { DESK_RULES, HOME_WIDGETS, WIDGET_SIZES, addWidget, deskToHome, homeToDesk, moveWidget, removeWidget, resizeWidget } from './personalModel.mjs';
import DeskBoard, { useWideDesk } from './DeskBoard.jsx';
import { deskSize } from './deskLayout.mjs';

// Espacio personal · Inicio. En computadora es un escritorio (DeskBoard): cada widget va donde quieras y del tamaño que quieras.
// En pantallas angostas es una lista, al estilo del centro de control: con «Personalizar»
// cada widget se quita, cambia de tamaño (chico, mediano o grande) y se mueve; los que faltan se agregan abajo.
// render[id](size) dibuja cada widget; layout y onChange vienen de PersonalSpace (se guarda en el dispositivo).

const SIZE_GLYPH = { small: '▪', medium: '▬', large: '█' };

function Widget({ item, before, after, editing, render, onChange, layout, dragging, setDragging }) {
  const body = useRef(null);
  const info = HOME_WIDGETS[item.id];
  // Mientras se edita, lo de adentro no se toca (como en el iPhone): sólo los controles del widget.
  useEffect(() => { if (body.current) body.current.inert = editing; }, [editing]);
  const move = to => onChange(moveWidget(layout, item.id, to));
  const index = layout.indexOf(item);
  return <div className="gw-ps-widget" data-size={item.size} data-widget={item.id} data-dragging={dragging === item.id || undefined}
    draggable={editing || undefined}
    onDragStart={editing ? event => { setDragging(item.id); event.dataTransfer.effectAllowed = 'move'; event.dataTransfer.setData('text/plain', item.id); } : undefined}
    onDragEnd={editing ? () => setDragging('') : undefined}
    onDragOver={editing ? event => { if (dragging && dragging !== item.id) event.preventDefault(); } : undefined}
    onDrop={editing ? event => { event.preventDefault(); if (dragging) onChange(moveWidget(layout, dragging, index)); setDragging(''); } : undefined}>
    {editing && <div className="gw-ps-widget-tools" role="group" aria-label={`Ajustar «${info.label}»`}>
      <button type="button" className="gw-ps-widget-remove" aria-label={`Quitar «${info.label}» del inicio`} onClick={() => onChange(removeWidget(layout, item.id))}><Minus size={14} aria-hidden="true" /></button>
      <strong>{info.label}</strong>
      {info.sizes.length > 1 && <span className="gw-ps-widget-sizes" role="group" aria-label={tr("Tamaño")}>{info.sizes.map(size => <button type="button" key={size} aria-pressed={item.size === size} title={WIDGET_SIZES[size]} onClick={() => onChange(resizeWidget(layout, item.id, size))}><span aria-hidden="true">{SIZE_GLYPH[size]}</span><span className="gw-ps-widget-size-label">{WIDGET_SIZES[size]}</span></button>)}</span>}
      <span className="gw-ps-widget-move">
        <button type="button" aria-label={`Mover «${info.label}» antes`} disabled={before < 0} onClick={() => move(before)}><ArrowLeft size={15} aria-hidden="true" /></button>
        <button type="button" aria-label={`Mover «${info.label}» después`} disabled={after < 0} onClick={() => move(after)}><ArrowRight size={15} aria-hidden="true" /></button>
      </span>
    </div>}
    <div className="gw-ps-widget-body" ref={body}>{render[item.id](item.size)}</div>
  </div>;
}

export default function PersonalHome(props) {
  const { layout, available, render, onChange, onReset } = props;
  if (!useWideDesk()) return <HomeList {...props} />;
  return <DeskBoard layout={homeToDesk(layout, available)} rules={DESK_RULES} available={available} onReset={onReset}
    onChange={desk => onChange(deskToHome(desk, layout, available))}
    render={Object.fromEntries(available.map(id => [id, item => render[id](deskSize(item.w, HOME_WIDGETS[id].sizes))]))} />;
}

function HomeList({ layout, available, render, onChange, onReset }) {
  const [editing, setEditing] = useState(false);
  const [dragging, setDragging] = useState('');
  const shown = layout.filter(item => available.includes(item.id));
  const missing = available.filter(id => !layout.some(item => item.id === id));
  return <div className="gw-ps-board" data-editing={editing || undefined}>
    <div className="gw-ps-board-bar">
      {editing && <p role="status">{tr("Quita, mueve o cambia el tamaño de cada widget. También puedes arrastrarlos.")}</p>}
      <button type="button" className={`${editing ? 'gw-edu-primary' : 'gw-edu-text-button'} gw-ph-customize`} onClick={() => setEditing(value => !value)}>
        {editing ? <><Check size={16} aria-hidden="true" />{tr("Listo")}</> : <><LayoutGrid size={15} aria-hidden="true" />{tr("Personalizar inicio")}</>}
      </button>
    </div>
    {shown.length ? <div className="gw-ps-widgets">
      {shown.map((item, index) => <Widget key={item.id} item={item} before={index ? layout.indexOf(shown[index - 1]) : -1} after={index < shown.length - 1 ? layout.indexOf(shown[index + 1]) : -1} editing={editing} render={render} onChange={onChange} layout={layout} dragging={dragging} setDragging={setDragging} />)}
    </div> : <p className="gw-edu-empty">{tr("Tu inicio está vacío.")} {editing ? tr("Agrega widgets abajo.") : <button type="button" className="gw-edu-text-button" onClick={() => setEditing(true)}>{tr("Agrega widgets")}</button>}</p>}
    {editing && <section className="gw-ps-widget-gallery" aria-labelledby="gw-ps-widget-gallery">
      <h2 id="gw-ps-widget-gallery">{tr("Agregar al inicio")}</h2>
      {missing.length ? <ul>{missing.map(id => <li key={id}><button type="button" onClick={() => onChange(addWidget(layout, id))}>
        <Plus size={16} aria-hidden="true" /><span><strong>{HOME_WIDGETS[id].label}</strong><small>{HOME_WIDGETS[id].text}</small></span></button></li>)}</ul>
        : <p className="gw-edu-empty">{tr("Ya tienes todos los widgets en tu inicio.")}</p>}
      <button type="button" className="gw-edu-text-button" onClick={onReset}><RotateCcw size={14} aria-hidden="true" />{tr("Volver al inicio original")}</button>
    </section>}
  </div>;
}
