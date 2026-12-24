import React, { useState } from 'react';
import { ArrowUpRight, Check, Cloud } from 'lucide-react';
import { Modal } from './ArtistSections';
import { relativeTime } from './artistModel.mjs';
import { CLOUD_NAME, inWork } from './cloudModel.mjs';
import { tr } from './i18n.mjs';
import './cloud.css';

// Un diseño de Ultramar en miniatura. Se dibuja con su receta (formas, colores y texto), igual que en Ultramar: no es
// una imagen guardada. `version` cambia el acomodo, para ver en la demo cómo se nota un cambio.
const LIT = [[1, 4, 11, 14], [2, 7, 8, 16], [0, 6, 9, 17]];
export function CloudDesign({ picture, version = 1, work = '', alias = '', width = 140 }) {
  const { layout, ratio, colors: [paper, mark, text] } = picture, turn = version % 3;
  return <div className="cl-design" style={{ width, aspectRatio: ratio, '--d-paper': paper, '--d-mark': mark, '--d-text': text }} aria-hidden="true"><div className={`cl-face cl-${layout}`} data-turn={turn}>
    {layout === 'windows' && <><span className="cl-grid">{Array.from({ length: 18 }, (_, i) => <i key={i} data-lit={LIT[turn].includes(i) || undefined} />)}</span><strong>{work}</strong><small>{alias}</small></>}
    {layout === 'listening' && <><small>{tr('Escucha privada')}</small><strong>{turn === 0 ? '20:30' : '21:00'}</strong><span className="cl-lines">{Array.from({ length: 9 }, (_, i) => <i key={i} style={{ height: `${18 + (i * 37 + turn * 23) % 82}%` }} />)}</span><em>{work}</em></>}
    {layout === 'label' && <span className="cl-disc"><strong>{work}</strong><i /><small>{alias} · {turn === 2 ? 'B' : 'A'}</small></span>}
    {layout === 'thanks' && <><strong>{tr('Gracias.')}</strong><small>{work} · {alias}</small><i /></>}
  </div></div>;
}
const fit = (ratio, big) => ratio >= 1 ? big : Math.round(big * Math.max(ratio, .62));

export function CloudPicker({ space, project, cloud, busy, onBring, onClose }) {
  const [chosen, setChosen] = useState([]);
  const toggle = id => setChosen(ids => ids.includes(id) ? ids.filter(item => item !== id) : [...ids, id]);
  const designs = [...cloud.designs].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  return <Modal wide title={tr('Traer de {cloud}', { cloud: CLOUD_NAME })} subtitle={tr('Lo que ya hiciste en Ultramar. No tienes que descargar ni volver a subir nada.')} onClose={onClose}>{shut => <>
    <ul className="cl-choices">{designs.map(design => {
      const here = inWork(space, project.id, design.id), on = chosen.includes(design.id);
      return <li key={design.id}><button type="button" className="cl-choice" aria-pressed={on} disabled={here} onClick={() => toggle(design.id)}>
        <span className="cl-stage"><CloudDesign picture={design} version={design.version} work={project.title} alias={space.profile.alias} width={fit(design.ratio, 150)} />{(on || here) && <i className="cl-check"><Check size={15} aria-hidden="true" /></i>}</span>
        <strong>{design.title}</strong><small>{here ? tr('Ya está en la obra') : <>Ultramar · {relativeTime(design.updatedAt)}</>}</small></button></li>;
    })}</ul>
    <footer className="cl-foot"><p className="ar-muted">{tr('Los diseños con fotos llegarán después.')}</p>
      <button type="button" className="ar-primary" disabled={busy || !chosen.length} onClick={async () => { if (await onBring(chosen)) await shut(); }}>{tr(chosen.length > 1 ? 'Traer {n} a la obra' : 'Traer a la obra', { n: chosen.length })}</button></footer>
  </>}</Modal>;
}

// Ver la pieza. Si en Ultramar hay una versión más nueva, se ven las dos y decides: nunca se cambia sola.
export function CloudPieceView({ piece, newer, project, space, busy, onUse, onKeep, onChangeThere, onClose }) {
  const show = (picture, version, width) => <CloudDesign picture={picture} version={version} work={project.title} alias={space.profile.alias} width={fit(picture.ratio, width)} />;
  return <Modal wide={Boolean(newer)} title={piece.picture.title} subtitle={newer ? tr('La cambiaste en Ultramar {when}.', { when: relativeTime(newer.updatedAt) }) : tr('De Ultramar · versión {n}', { n: piece.version })} onClose={onClose}>{shut => newer ? <>
    <div className="cl-compare"><figure>{show(piece.picture, piece.version, 230)}<figcaption>{tr('La que está en la obra')}</figcaption></figure>
      <figure data-new="true">{show(newer, newer.version, 230)}<figcaption>{tr('La nueva')}</figcaption></figure></div>
    <footer className="cl-foot"><p className="ar-muted">{tr('Nada cambia hasta que elijas.')}</p><span><button type="button" className="ar-secondary" disabled={busy} onClick={async () => { await onKeep(piece, newer); await shut(); }}>{tr('Quedarme con la mía')}</button>
      <button type="button" className="ar-primary" disabled={busy} onClick={async () => { await onUse(piece, newer); await shut(); }}>{tr('Usar la nueva')}</button></span></footer>
  </> : <>
    <div className="cl-compare"><figure>{show(piece.picture, piece.version, 320)}</figure></div>
    <footer className="cl-foot"><p className="ar-muted">{tr('En la demo, Ultramar no se abre: este botón hace como si la hubieras cambiado allá.')}</p>
      <button type="button" className="ar-secondary" disabled={busy} onClick={async () => { await onChangeThere(piece); await shut(); }}>{tr('Cambiarla en Ultramar')}<ArrowUpRight size={15} aria-hidden="true" /></button></footer>
  </>}</Modal>;
}

export function CloudInvite({ project, space, cloud, onOpen }) {
  const waiting = cloud.designs.filter(design => !inWork(space, project.id, design.id));
  if (!waiting.length) return null;
  return <button type="button" className="cl-invite" onClick={onOpen}>
    <span className="cl-fan" aria-hidden="true">{waiting.slice(0, 3).map(design => <CloudDesign key={design.id} picture={design} version={design.version} work={project.title} alias={space.profile.alias} width={fit(design.ratio, 62)} />)}</span>
    <span className="cl-invite-text"><strong>{tr('¿Ya la hiciste en Ultramar?')}</strong><small>{tr(waiting.length === 1 ? 'Tienes 1 diseño guardado que puedes usar en esta obra.' : 'Tienes {n} diseños guardados que puedes usar en esta obra.', { n: waiting.length })}</small></span>
    <span className="cl-invite-go"><Cloud size={16} aria-hidden="true" />{tr('Traer de {cloud}', { cloud: CLOUD_NAME })}</span></button>;
}
