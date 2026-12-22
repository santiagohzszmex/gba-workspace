import { tr } from './i18n.mjs';
import React from 'react';
import DeskBoard, { useWideDesk } from './DeskBoard.jsx';
import './homeKit.css';

// Piezas del inicio que comparten los tres espacios: la frase de arriba, las tarjetas y el escritorio.
// En computadora cada widget va donde quieras y cambia de forma según su tamaño; en el celular el inicio es fijo.

export function HomeOpen({ when, title, sub, children, aside }) {
  return <header className="gh-open">
    <div>{when && <p className="gh-when">{when}</p>}<h1>{title}</h1>{sub && <p className="gh-sub">{sub}</p>}{children}</div>
    {aside && <div className="gh-aside">{aside}</div>}
  </header>;
}

export function HomeCard({ id, label, form, children }) {
  return <section className="gh-card" data-card={id} data-form={form} aria-label={label}><div className="gh-in">{children}</div></section>;
}

// s = chico, m = mediano, l = grande (y v = parado). Cada widget dice cuáles tiene; si no tiene ése, usa el más cercano.
export function widgetForm(widget, w, h) {
  if (widget.pick) return widget.pick(w, h);
  const size = w <= 7 || (h != null && h < 7) ? 's' : w <= 16 ? 'm' : 'l';
  const forms = widget.forms || ['s', 'm'];
  return forms.includes(size) ? size : size === 'l' ? 'm' : forms[0];
}

// widgets: { id: { label, w, forms, pick, narrow, optional, render(form) } } en el orden original.
// layout: lo que se ve en computadora; natural: todavía es el original, así que cada fila mide lo que necesita.
export default function HomeDesk({ widgets, rules, available, layout, natural, onChange, onReset }) {
  const wide = useWideDesk();
  const draw = (id, form) => <HomeCard key={id} id={id} label={tr(rules[id].label)} form={form}>{widgets[id].render(form)}</HomeCard>;
  if (!wide) return <div className="gh-fixed">{Object.keys(widgets).filter(id => available.includes(id) && !widgets[id].optional)
    .map(id => draw(id, widgets[id].narrow || widgetForm(widgets[id], rules[id].w)))}</div>;
  return <DeskBoard layout={layout} rules={rules} available={available} natural={natural} onChange={onChange} onReset={onReset}
    render={Object.fromEntries(available.map(id => [id, (item, original) => draw(id, widgetForm(widgets[id], item.w, original ? null : item.h))]))} />;
}
