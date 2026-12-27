import { tr } from './i18n.mjs';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Check, GripVertical, LayoutGrid, Minus, Plus, RotateCcw, Undo2 } from 'lucide-react';
import { movePhone, phoneRows, sizePhone } from './phoneHome.mjs';
import './deskBoard.css';

// El inicio en el teléfono. Con «Personalizar inicio» cada widget enseña sus tres controles: quitar, agrandar o achicar, y
// los puntos para arrastrarlo. Mientras se personaliza todos miden lo mismo, para ver más de una vez y no perder el lugar.
// Con teclado, las flechas sobre los puntos lo mueven.
const useBeforePaint = globalThis.document ? useLayoutEffect : useEffect;
const STEP = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 };

export default function PhoneBoard({ layout, rules, available, fixed, render, onChange, onReset, tools }) {
  const [editing, setEditing] = useState(false), [past, setPast] = useState([]), [spoken, setSpoken] = useState('');
  const [live, setLive] = useState(null);
  const top = useRef(null), board = useRef(null), drag = useRef(null), added = useRef('');
  const list = live ? live.list : layout;
  const missing = available.filter(id => !layout.some(item => item.id === id));
  const name = id => tr(rules[id].label);

  function save(next) { if (next === layout) return; setPast(all => [...all.slice(-29), layout]); onChange(next); }
  function undo() { const last = past.at(-1); if (!last) return; setPast(all => all.slice(0, -1)); onChange(last); }
  function begin() { setEditing(true); setSpoken(''); }
  useEffect(() => { if (editing) top.current?.scrollIntoView({ block: 'start' }); }, [editing]);
  useEffect(() => { if (!added.current) return; board.current?.querySelector(`[data-widget="${added.current}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }); added.current = ''; });

  // El que arrastras sigue al dedo; los demás le hacen lugar.
  function follow() {
    const now = drag.current, node = now && board.current?.querySelector(`[data-widget="${now.id}"]`);
    if (!node) return;
    node.style.transform = '';
    const box = node.getBoundingClientRect();
    node.style.transform = `translate(${now.x - now.grabX - box.left}px, ${now.y - now.grabY - box.top}px)`;
  }
  useBeforePaint(follow);
  function finish(keep) {
    const now = drag.current;
    if (!now) return;
    drag.current = null; cancelAnimationFrame(now.frame); now.stop();
    const node = board.current?.querySelector(`[data-widget="${now.id}"]`);
    if (node) node.style.transform = '';
    setLive(null);
    if (keep) save(now.list);
  }
  useEffect(() => () => { if (drag.current) { cancelAnimationFrame(drag.current.frame); drag.current.stop(); } }, []);
  function start(event, id) {
    if (event.button || drag.current) return;
    event.preventDefault(); event.currentTarget.focus({ preventScroll: true });
    const box = event.currentTarget.closest('[data-widget]').getBoundingClientRect();
    const now = { id, pointer: event.pointerId, x: event.clientX, y: event.clientY, grabX: event.clientX - box.left, grabY: event.clientY - box.top, list: layout, over: '' };
    const update = () => {
      follow();
      const under = [...board.current.querySelectorAll('[data-widget]')].find(node => { if (node.dataset.widget === id) return false; const r = node.getBoundingClientRect(); return now.x >= r.left && now.x <= r.right && now.y >= r.top && now.y <= r.bottom; })?.dataset.widget || '';
      // El mismo vecino no cuenta dos veces seguidas: si no, se cambiarían de lugar sin parar.
      if (under === now.over) return;
      now.over = under;
      if (!under) return;
      now.list = movePhone(now.list, id, now.list.findIndex(item => item.id === under));
      setLive({ id, list: now.list });
    };
    const move = e => { if (e.pointerId === now.pointer) { now.x = e.clientX; now.y = e.clientY; update(); } };
    const up = e => { if (e.pointerId === now.pointer) finish(true); };
    const cancel = e => { if (e.type === 'keydown' ? e.key === 'Escape' : e.pointerId === now.pointer) finish(false); };
    const events = [['pointermove', move], ['pointerup', up], ['pointercancel', cancel], ['keydown', cancel]];
    for (const [type, act] of events) window.addEventListener(type, act);
    now.stop = () => { for (const [type, act] of events) window.removeEventListener(type, act); };
    // Cerca de la orilla de la pantalla, la página avanza sola.
    const tick = () => {
      const push = now.y < 110 ? -9 : now.y > window.innerHeight - 90 ? 9 : 0;
      if (push) { const before = window.scrollY; window.scrollBy(0, push); if (window.scrollY !== before) update(); }
      now.frame = requestAnimationFrame(tick);
    };
    drag.current = now; setLive({ id, list: layout }); now.frame = requestAnimationFrame(tick);
  }
  function key(event, id) {
    const step = STEP[event.key];
    if (!step || drag.current) return;
    event.preventDefault();
    const next = movePhone(layout, id, layout.findIndex(item => item.id === id) + step);
    save(next);
    setSpoken(tr('{name}: lugar {n} de {total}.', { name: name(id), n: next.findIndex(item => item.id === id) + 1, total: next.length }));
  }

  return <div className="gw-phone" data-editing={editing || undefined} ref={top}>
    {editing ? <><div className="gw-phone-bar"><button type="button" disabled={!past.length} onClick={undo}><Undo2 size={17} aria-hidden="true" />{tr('Deshacer')}</button>
      <button type="button" className="gw-phone-done" onClick={() => { setEditing(false); setPast([]); }}><Check size={18} aria-hidden="true" />{tr('Listo')}</button></div>
      <p className="gw-phone-help">{tr('Arrastra desde los puntos para cambiar el orden. Sólo cambia en el teléfono; tu computadora se queda como está.')}</p></> : <div className="gw-desk-bar">{tools}<button type="button" className="gw-ph-customize gw-desk-customize" onClick={begin}><LayoutGrid size={16} aria-hidden="true" />{tr('Personalizar inicio')}</button></div>}
    <p className="gw-sr-only" role="status">{editing ? spoken : ''}</p>
    {!list.length && <p className="gw-desk-empty">{tr('Tu inicio está vacío.')}{!editing && <> <button type="button" onClick={begin}>{tr('Agrega widgets')}</button></>}</p>}
    <div className="gh-fixed" ref={board}>{phoneRows(list).map(item => <div key={item.id} className="gw-phone-widget" data-widget={item.id} data-size={item.size} data-wide={item.wide || undefined} data-live={live?.id === item.id || undefined}>
      <div className="gw-phone-body" inert={editing ? '' : undefined}>{render(item.id, item.size)}</div>
      {editing && <div className="gw-phone-tools" role="group" aria-label={name(item.id)}>
        <button type="button" aria-label={tr('Quitar «{name}» del inicio', { name: name(item.id) })} onClick={() => save(layout.filter(other => other.id !== item.id))}><Minus size={18} aria-hidden="true" /></button>
        {!fixed.includes(item.id) && <button type="button" className="gw-phone-size" aria-label={item.size === 'small' ? tr('Agrandar «{name}»', { name: name(item.id) }) : tr('Achicar «{name}»', { name: name(item.id) })} onClick={() => save(sizePhone(layout, item.id, item.size === 'small' ? 'large' : 'small'))}>{item.size === 'small' ? tr('Agrandar') : tr('Achicar')}</button>}
        <button type="button" className="gw-phone-grip" aria-label={tr('Mover «{name}»', { name: name(item.id) })} onPointerDown={event => start(event, item.id)} onKeyDown={event => key(event, item.id)}><GripVertical size={20} aria-hidden="true" /></button></div>}
    </div>)}</div>
    {editing && <div className="gw-phone-more">
      {missing.length > 0 && <div role="group" aria-label={tr('Agregar al inicio')}><h2>{tr('Agregar')}</h2>{missing.map(id => <button type="button" key={id} onClick={() => { added.current = id; save([...layout, { id, size: 'large' }]); }}><span><b>{name(id)}</b>{rules[id].text && <small>{tr(rules[id].text)}</small>}</span><Plus size={20} aria-hidden="true" /></button>)}</div>}
      <button type="button" className="gw-phone-reset" onClick={() => { setPast(all => [...all.slice(-29), layout]); onReset(); }}><RotateCcw size={16} aria-hidden="true" />{tr('Volver al inicio original')}</button></div>}
  </div>;
}
