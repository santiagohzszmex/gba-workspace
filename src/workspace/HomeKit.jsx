import { tr } from './i18n.mjs';
import React, { useRef } from 'react';
import DeskBoard, { useWideDesk } from './DeskBoard.jsx';
import PhoneBoard from './PhoneBoard.jsx';
import { keepPhone, phoneLayout } from './phoneHome.mjs';
import { useMentis } from './mentisContext.mjs';
import { useArrival } from './motion.mjs';
import './homeKit.css';

// Piezas del inicio que comparten los tres espacios: la frase de arriba, las tarjetas y el escritorio.
// En computadora cada widget va donde quieras y cambia de forma según su tamaño; en el teléfono van en orden, chicos o grandes.

export function HomeOpen({ when, title, sub, children, aside }) {
  // Cuando contestas o terminas algo, la frase nueva entra; el reloj que avanza no la mueve.
  const words = useRef(null);
  useArrival(words, typeof title === 'string' ? title : '');
  return <header className="gh-open">
    <div ref={words}>{when && <p className="gh-when">{when}</p>}<h1>{title}</h1>{sub && <p className="gh-sub">{sub}</p>}{children}</div>
    {aside && <div className="gh-aside">{aside}</div>}
  </header>;
}

export function HomeCard({ id, label, form, children }) {
  return <section className="gh-card" data-card={id} data-form={form} aria-label={label}><div className="gh-in">{children}</div></section>;
}

// Mentis también le sale a quien acaba de llegar y todavía no tiene un inicio con widgets.
export function MentisStart() {
  const mentis = useMentis();
  return mentis && <div className="gh mx-start"><HomeCard id="mentis" label="Mentis" form="p">{mentis.widget.render('p')}</HomeCard></div>;
}

// La tarjeta chica o mediana: color propio (`tone`, con `on` encima) y la gráfica de la grande en miniatura (children).
// `big` es un número; `text`, una palabra o un título. Si es bajita o ancha, la gráfica pasa a la derecha.
// Oro claro, con texto oscuro: el único tono de los inicios que no es profundo.
export const GOLD = { tone: '#e2ab3d', on: '#2b1d05' };
const paint = (tone, on = '#fff') => ({ '--tone': tone, '--on': on, '--hot': /^#f{3,6}$/i.test(on) ? '#ffb685' : on });
export function Tile({ title, big, text, say, foot, tone, on, onOpen, list, children }) {
  const main = big != null ? <span className="gh-big">{big}</span> : text && <b className="gh-word">{text}</b>;
  const inside = <><h2>{title}</h2>
    {(main || say) && <div className="gh-fig">{main && onOpen ? <button type="button" className="gh-plain" onClick={onOpen}>{main}</button> : main}{say && <span className="gh-say">{say}</span>}</div>}
    {children && <div className="gh-pic">{children}</div>}
    {foot && <p className="gh-foot">{foot}</p>}</>;
  // Mediana (`list`): lo mismo a un lado y el detalle al otro. Angosta, el detalle queda abajo.
  return list ? <div className="gh-tile gh-split" style={paint(tone, on)}><div className="gh-side">{inside}</div><div className="gh-detail">{list}</div></div>
    : <div className="gh-tile" style={paint(tone, on)}>{inside}</div>;
}
// Mediana sin dato grande: el contenido de siempre, sobre el color de la tarjeta.
export const Tint = ({ tone, on, children }) => <div className="gh-tile gh-solid" style={paint(tone, on)}>{children}</div>;
// Siete días en miniatura: un bloque por entrega y una rayita por cada cosa con horario. En ancho, el bloque dice qué es.
// days: [{ key, letter, number, now, feast, off, blocks: [color o null], names: [texto], marks: [color o null] }]
export const MiniWeek = ({ days }) => <div className="gh-mw" aria-hidden="true">{days.map(day => <div key={day.key} data-now={day.now || undefined} data-off={day.off || undefined} data-feast={day.feast ? '' : undefined}>
  <span>{day.blocks.slice(0, 3).map((color, index) => <i key={index} style={color ? { '--subject': color } : undefined}>{day.names?.[index] && <em>{day.names[index]}</em>}</i>)}
    {day.feast && <b>{day.feast}</b>}{day.marks?.length > 0 && <u>{day.marks.slice(0, 5).map((color, index) => <s key={index} style={color ? { '--subject': color } : undefined} />)}</u>}</span>
  <small>{day.letter}{day.number != null && <b>{day.number}</b>}</small></div>)}</div>;

// s = chico, m = mediano, l = grande (y v = parado). Cada widget dice cuáles tiene; si no tiene ése, usa el más cercano.
export function widgetForm(widget, w, h) {
  if (widget.pick) return widget.pick(w, h);
  const size = w <= 7 || (h != null && h < 7) ? 's' : w <= 16 ? 'm' : 'l';
  const forms = widget.forms || ['s', 'm'];
  return forms.includes(size) ? size : size === 'l' ? 'm' : forms[0];
}

// widgets: { id: { label, w, forms, pick, narrow, optional, render(form) } } en el orden original.
// tools: botones propios de ese inicio, junto a «Personalizar inicio».
// layout: lo que se ve en computadora; natural: todavía es el original, así que cada fila mide lo que necesita.
// phone: lo guardado para el teléfono (null = el original); onPhone lo cambia.
export default function HomeDesk({ widgets, rules, available, layout, natural, tools, onChange, onReset, phone = null, onPhone }) {
  const wide = useWideDesk();
  const draw = (id, form) => <HomeCard key={id} id={id} label={tr(rules[id].label)} form={form}>{widgets[id].render(form)}</HomeCard>;
  // «fixed»: el que sólo tiene un tamaño en el teléfono (la entrada de Mentis).
  const shown = available.filter(id => widgets[id]), only = id => widgets[id].narrow === 'p';
  if (!wide) return <PhoneBoard layout={phoneLayout(phone, shown, Object.keys(widgets).filter(id => !widgets[id].optional))} rules={rules} available={shown} fixed={shown.filter(only)} tools={tools}
    onChange={next => onPhone(keepPhone(next, phone, shown))} onReset={() => onPhone(null)} render={(id, size) => draw(id, size === 'small' && !only(id) ? 's' : widgets[id].narrow || widgetForm(widgets[id], rules[id].w))} />;
  return <DeskBoard layout={layout} rules={rules} available={available} natural={natural} tools={tools} onChange={onChange} onReset={onReset}
    render={Object.fromEntries(available.map(id => [id, (item, original) => draw(id, widgetForm(widgets[id], item.w, original ? null : item.h))]))} />;
}
