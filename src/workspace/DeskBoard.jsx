import { tr } from './i18n.mjs';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, LayoutGrid, Minus, Plus, RotateCcw, Rows3, Undo2 } from 'lucide-react';
import { DESK, addToDesk, deskRows, deskSize, placeWidget, readingOrder, removeFromDesk, stretchRows, tidyDesk } from './deskLayout.mjs';
import './deskBoard.css';

// Inicio como escritorio, para todos los espacios: con «Personalizar inicio» cada widget se arrastra a cualquier lugar
// y se estira desde la orilla o la esquina. Con teclado: flechas mueven, Mayús + flechas cambian el tamaño y Supr quita.
// En pantallas angostas no se usa: el inicio es fijo (ver HomeKit).

const WIDE = '(min-width: 880px)';
export function useWideDesk() {
  const [wide, setWide] = useState(() => Boolean(globalThis.matchMedia?.(WIDE).matches));
  useEffect(() => {
    const query = globalThis.matchMedia?.(WIDE);
    if (!query) return undefined;
    const update = () => setWide(query.matches);
    update(); query.addEventListener('change', update);
    return () => query.removeEventListener('change', update);
  }, []);
  return wide;
}

const span = (cells, unit) => `calc(${cells} * (${unit}))`;
const COLUMN = `(100% + ${DESK.gap}px) / ${DESK.cols}`;
const place = item => ({ left: span(item.x, COLUMN), top: item.y * (DESK.row + DESK.gap), width: `calc(${item.w} * (${COLUMN}) - ${DESK.gap}px)`, height: item.h * (DESK.row + DESK.gap) - DESK.gap });
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

// La pestaña para cambiar el tamaño: un arco por fuera, paralelo a la esquina redonda (14 px) de la tarjeta.
const GRIP = 'M37 7V16A21 21 0 0 1 16 37H7';

function DeskWidget({ item, rule, editing, live, children, onStart, onKey, onRemove }) {
  const body = useRef(null);
  // Mientras se personaliza, lo de adentro no se toca: todo el widget sirve para arrastrar.
  useEffect(() => { if (body.current) body.current.inert = editing; }, [editing]);
  const label = tr(rule.label);
  const style = place(item);
  if (live) {
    if (live.mode === 'move') style.transform = `translate(${live.dx}px, ${live.dy}px)`;
    else {
      if (live.mode.includes('e')) style.width = `max(120px, calc(${item.w} * (${COLUMN}) - ${DESK.gap}px + ${live.dx}px))`;
      if (live.mode.includes('s')) style.height = Math.max(44, style.height + live.dy);
    }
  }
  return <div className="gw-desk-widget" style={style} data-widget={item.id} data-size={deskSize(item.w)} data-short={item.h < 7 || undefined} data-live={live ? live.mode : undefined}
    {...(editing && { tabIndex: 0, role: 'group', 'aria-roledescription': tr('Widget'), 'aria-label': label, onPointerDown: event => onStart(event, item, 'move'), onKeyDown: event => onKey(event, item) })}>
    <div className="gw-desk-body" ref={body}>{children}</div>
    {editing && <>
      <button type="button" className="gw-desk-remove" aria-label={tr('Quitar «{name}» del inicio', { name: label })} title={tr('Quitar')} onPointerDown={event => event.stopPropagation()} onClick={() => onRemove(item.id)}><Minus size={14} aria-hidden="true" /></button>
      {['e', 's', 'se'].map(mode => <span key={mode} className="gw-desk-handle" data-edge={mode} aria-hidden="true" onPointerDown={event => { event.stopPropagation(); onStart(event, item, mode); }}>{mode === 'se' && <svg viewBox="0 0 48 48"><path d={GRIP} /><path d={GRIP} /></svg>}</span>)}
    </>}
  </div>;
}

// layout: lo que se ve; `rules`: los widgets que existen; `available`: los que tienen sentido ahora.
// `natural`: es el acomodo original, sin personalizar; cada fila toma el alto de su contenido.
export default function DeskBoard({ layout, rules, available, render, onChange, onReset, tools, natural = false }) {
  const [editing, setEditing] = useState(false);
  const [live, setLive] = useState(null);
  const [past, setPast] = useState([]);
  const [spoken, setSpoken] = useState('');
  const board = useRef(null);
  const drag = useRef(null);
  const [heights, setHeights] = useState({});
  const [, setWidth] = useState(0);
  const listed = layout.filter(item => available.includes(item.id));
  const visible = natural ? stretchRows(listed, heights) : listed;
  const missing = available.filter(id => !layout.some(item => item.id === id));
  const shown = live ? live.layout : visible;

  function save(next) { if (JSON.stringify(next) === JSON.stringify(visible)) return; setPast(list => [...list.slice(-29), visible]); onChange(next); }
  function undo() { const last = past.at(-1); if (!last) return; setPast(list => list.slice(0, -1)); onChange(last); }
  function finish(keep) {
    const current = drag.current;
    if (!current) return;
    drag.current = null; cancelAnimationFrame(current.frame);
    current.stop(); setLive(null);
    if (keep && current.layout !== current.base) save(current.layout);
  }
  // Mide cada widget con su alto libre (en un solo paso, sin que se vea) y vuelve a medir si cambia el ancho.
  useLayoutEffect(() => {
    if (!natural || drag.current) return;
    const node = board.current;
    node.dataset.measure = '';
    const next = Object.fromEntries([...node.querySelectorAll('[data-widget]')].map(el => [el.dataset.widget, Math.ceil((el.offsetHeight + DESK.gap) / (DESK.row + DESK.gap))]));
    delete node.dataset.measure;
    if (Object.keys(next).some(id => next[id] !== heights[id])) setHeights(next);
  });
  useEffect(() => {
    if (!natural || !globalThis.ResizeObserver) return undefined;
    const watch = new ResizeObserver(([entry]) => setWidth(Math.round(entry.contentRect.width)));
    watch.observe(board.current);
    return () => watch.disconnect();
  }, [natural]);
  useEffect(() => () => { if (drag.current) { cancelAnimationFrame(drag.current.frame); drag.current.stop(); } }, []);

  function start(event, item, mode) {
    if (event.button || drag.current) return;
    event.preventDefault();
    event.currentTarget.closest('.gw-desk-widget').focus({ preventScroll: true });
    const step = { x: (board.current.clientWidth + DESK.gap) / DESK.cols, y: DESK.row + DESK.gap };
    const state = { pointer: event.pointerId, x: event.clientX, y: event.clientY, fromX: event.clientX, fromY: event.clientY + window.scrollY, base: visible, layout: visible };
    const update = () => {
      const dx = state.x - state.fromX, dy = state.y + window.scrollY - state.fromY, cols = Math.round(dx / step.x), rows = Math.round(dy / step.y);
      state.layout = placeWidget(state.base, item.id, mode === 'move' ? { x: item.x + cols, y: item.y + rows }
        : { w: Math.min(item.w + (mode.includes('e') ? cols : 0), DESK.cols - item.x), h: item.h + (mode.includes('s') ? rows : 0) }, rules);
      setLive({ id: item.id, mode, dx, dy, layout: state.layout });
    };
    const move = e => { if (e.pointerId === state.pointer) { state.x = e.clientX; state.y = e.clientY; update(); } };
    const up = e => { if (e.pointerId === state.pointer) finish(true); };
    const cancel = e => { if (e.type !== 'keydown' ? e.pointerId === state.pointer : e.key === 'Escape') { e.stopPropagation(); finish(false); } };
    state.stop = () => { window.removeEventListener('pointermove', move); window.removeEventListener('pointerup', up); window.removeEventListener('pointercancel', cancel); window.removeEventListener('keydown', cancel, true); };
    window.addEventListener('pointermove', move); window.addEventListener('pointerup', up); window.addEventListener('pointercancel', cancel); window.addEventListener('keydown', cancel, true);
    // Cerca de la orilla de la pantalla, la página avanza sola.
    const tick = () => {
      const push = state.y < 70 ? -10 : state.y > window.innerHeight - 60 ? 10 : 0;
      if (push) { const before = window.scrollY; window.scrollBy(0, push); if (window.scrollY !== before) update(); }
      state.frame = requestAnimationFrame(tick);
    };
    drag.current = state; state.frame = requestAnimationFrame(tick);
    update();
  }

  function key(event, item) {
    if (event.target !== event.currentTarget) return;
    if (['Delete', 'Backspace'].includes(event.key)) { event.preventDefault(); save(removeFromDesk(visible, item.id)); return; }
    const arrow = ARROWS[event.key];
    if (!arrow || drag.current) return;
    event.preventDefault();
    const next = placeWidget(visible, item.id, event.shiftKey ? { w: Math.min(item.w + arrow[0], DESK.cols - item.x), h: item.h + arrow[1] } : { x: item.x + arrow[0], y: item.y + arrow[1] }, rules);
    save(next);
    const now = next.find(other => other.id === item.id);
    setSpoken(tr('{name}: columna {x}, fila {y}, {w} de ancho y {h} de alto.', { name: tr(rules[item.id].label), x: now.x + 1, y: now.y + 1, w: now.w, h: now.h }));
  }

  const rows = Math.max(deskRows(shown), live ? deskRows(live.layout) : 0) + (editing ? 8 : 0);
  const target = live?.layout.find(item => item.id === live.id);
  return <div className="gw-desk" data-editing={editing || undefined}>
    <div className="gw-desk-bar">
      {editing ? <>
        <p>{tr('Arrastra cada widget a donde quieras. Para hacerlo chico o grande, jala la pestaña de su esquina.')}</p>
        <span className="gw-desk-tools">
          <button type="button" disabled={!past.length} onClick={undo}><Undo2 size={15} aria-hidden="true" />{tr('Deshacer')}</button>
          <button type="button" onClick={() => save(tidyDesk(visible))}><Rows3 size={15} aria-hidden="true" />{tr('Acomodar')}</button>
          <button type="button" onClick={() => { setPast(list => [...list.slice(-29), visible]); onReset(); }}><RotateCcw size={14} aria-hidden="true" />{tr('Volver al inicio original')}</button>
          <button type="button" className="gw-desk-done" onClick={() => { setEditing(false); setPast([]); }}><Check size={16} aria-hidden="true" />{tr('Listo')}</button>
        </span>
        {missing.length > 0 && <div className="gw-desk-add" role="group" aria-label={tr('Agregar al inicio')}><span>{tr('Agregar')}</span>
          {missing.map(id => <button type="button" key={id} title={rules[id].text ? tr(rules[id].text) : undefined} onClick={() => save(addToDesk(visible, id, rules))}><Plus size={14} aria-hidden="true" />{tr(rules[id].label)}</button>)}</div>}
      </> : <>{tools}<button type="button" className="gw-desk-customize gw-ph-customize" onClick={() => setEditing(true)}><LayoutGrid size={15} aria-hidden="true" />{tr('Personalizar inicio')}</button></>}
    </div>
    <p className="gw-sr-only" role="status">{editing ? spoken || tr('Con el teclado: flechas para mover, Mayús y flechas para cambiar el tamaño, Supr para quitar.') : ''}</p>
    {!shown.length && !editing && <p className="gw-desk-empty">{tr('Tu inicio está vacío.')} <button type="button" onClick={() => setEditing(true)}>{tr('Agrega widgets')}</button></p>}
    <div className="gw-desk-board" ref={board} style={{ height: rows ? rows * (DESK.row + DESK.gap) - DESK.gap : 0 }}>
      {target && <div className="gw-desk-target" style={place(target)} aria-hidden="true" />}
      {readingOrder(visible).map(item => {
        const isLive = live?.id === item.id, now = isLive ? item : shown.find(other => other.id === item.id) || item;
        return <DeskWidget key={item.id} item={now} rule={rules[item.id]} editing={editing} live={isLive ? live : null} onStart={start} onKey={key} onRemove={id => save(removeFromDesk(visible, id))}>{render[item.id](isLive && target ? target : now, natural && !live)}</DeskWidget>;
      })}
    </div>
  </div>;
}
