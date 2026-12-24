import React, { useEffect, useId, useRef, useState } from 'react';
import { ArrowUpRight, Check, Circle, Eye, RotateCcw, X } from 'lucide-react';
import { useStoredFileUrl } from './artistMedia';
import { accentColor, relativeTime } from './artistModel.mjs';
import { PIECE_TEMPLATES, daysToRelease, pieceCredits, pieceIngredients, projectPieces, templatesFor } from './pieceModel.mjs';
import { dueDate, tr } from './i18n.mjs';
import { CloudDesign, CloudInvite, CloudPicker, CloudPieceView } from './CloudDesigns';
import { isCloudPiece, newerDesign } from './cloudModel.mjs';
import { linkedPiece } from './pieceLink.mjs';
import './ultramarShore.css';

// La orilla de Ultramar dentro de una obra: aquí se le da forma (portada para redes, cartel, cuadernillo…). El mar,
// el sol y la serif son de Ultramar; sólo aparecen donde entra Ultramar. Las piezas en miniatura se arman con lo que
// ya tiene la obra, no son imágenes de ejemplo.

// Seigaiha: el patrón japonés de olas, con círculos concéntricos encimados. Cada capa se repite cada 1040 px para
// deslizarse sin cortes (por eso los radios dividen 520).
const WAVES = [
  { r: 13, height: 104, fill: '#8b9deb', line: '#e3e8ff' },
  { r: 20, height: 78, fill: '#4461d4', line: '#aebcf7' },
  { r: 26, height: 50, fill: '#1c2f9e', line: '#5d74da' },
];
const CREST = `M0 22 Q130 2 260 22 ${Array.from({ length: 7 }, (_, i) => `T${(i + 2) * 260} 22`).join(' ')}`;

export function Seigaiha({ layer }) {
  const { r, height, fill, line } = WAVES[layer];
  const id = `up-seigaiha-${layer}-${useId().replace(/[^a-z0-9]/gi, '')}`;
  const centers = [[0, 0], [2 * r, 0], [r, r / 2], [0, r], [2 * r, r], [r, 1.5 * r]];
  return <div className={`up-wave up-wave-${layer}`}><svg width="2080" height={height} viewBox={`0 0 2080 ${height}`} focusable="false">
    <defs><pattern id={id} width={2 * r} height={r} patternUnits="userSpaceOnUse">{centers.map(([x, y], i) => <g key={i}>
      <circle cx={x} cy={y} r={r} fill={fill} />{[.86, .62, .38, .15].map(k => <circle key={k} cx={x} cy={y} r={r * k} fill="none" stroke={line} strokeWidth={r / 16} />)}
    </g>)}</pattern></defs>
    <path d={`${CREST} V${height} H0 Z`} fill={`url(#${id})`} /><path d={CREST} fill="none" stroke={line} strokeWidth="2.5" />
  </svg></div>;
}

const tone = project => {
  const palette = project.palette || [];
  return { '--pc-1': palette[0] || accentColor(project.accent), '--pc-2': palette[1] || '#f6f1e2', '--pc-3': palette[2] || palette[0] || accentColor(project.accent) };
};

// Una pieza en miniatura con los datos reales de la obra. `width` en px; el alto sale de la proporción de la pieza.
export function PiecePreview({ template, project, space, width = 140 }) {
  const cover = useStoredFileUrl(project.coverId);
  const kind = PIECE_TEMPLATES[template];
  const alias = space.profile.alias;
  const credits = pieceCredits(space, project.id);
  const days = daysToRelease(project);
  const art = cover ? <img src={cover} alt="" /> : <><i className="up-art-sun" /><i className="up-art-line" /></>;
  return <div className="up-piece" style={{ ...tone(project), width, aspectRatio: kind.ratio }} aria-hidden="true"><div className={`up-face up-piece-${template}`}>
    {template === 'post' && <><div className="up-art">{art}</div><div className="up-post-text"><strong>{project.title}</strong><small>{alias}</small></div></>}
    {template === 'story' && <><div className="up-art">{art}</div><div className="up-story-text">
      <small>{days > 0 ? tr('Faltan') : tr('Ya salió')}</small><strong>{days > 0 ? days : '★'}</strong><small>{days > 0 ? tr(days === 1 ? 'día' : 'días') : ''}</small>
      <em>{project.title}</em><small>{project.releaseOn ? dueDate(project.releaseOn) : alias}</small></div></>}
    {template === 'poster' && <><small className="up-poster-alias">{alias}</small><i className="up-poster-sun" /><strong>{project.title}</strong>
      <small className="up-poster-date">{project.releaseOn ? dueDate(project.releaseOn) : tr('Próximamente')}</small><span className="up-stripe">{(project.palette?.length ? project.palette : [accentColor(project.accent)]).map(color => <i key={color} style={{ background: color }} />)}</span></>}
    {template === 'booklet' && <><div className="up-booklet-cover"><div className="up-art">{art}</div><strong>{project.title}</strong></div>
      <div className="up-booklet-credits"><b>{tr('Créditos')}</b>{credits.length ? credits.slice(0, 4).map(row => <span key={row.role}><small>{tr(row.role)}</small>{row.names.join(', ')}</span>) : <span><small>{alias}</small></span>}</div></>}
    {template === 'press' && <><span className="up-press-band" /><strong>{project.title}</strong><small className="up-press-alias">{alias}</small>
      <p>{project.concept || tr('De qué trata la obra.')}</p><span className="up-press-lines"><i /><i /><i /></span>
      <span className="up-press-credits">{credits.slice(0, 3).map(row => <small key={row.role}>{tr(row.role)} · {row.names.join(', ')}</small>)}</span></>}
  </div></div>;
}

// Darle forma: qué recibe Ultramar y, al confirmar, sube la marea y la pieza se va a Ultramar.
function ShapeDialog({ template, project, space, busy, onCreate, onClose }) {
  const dialog = useRef(null);
  const [sent, setSent] = useState(null); // { url, opened } cuando ya se mandó.
  const kind = PIECE_TEMPLATES[template];
  const ingredients = pieceIngredients(space, project, template);
  // Ultramar es de computadora: desde el celular la pieza queda esperando ahí.
  const [phone] = useState(() => Boolean(window.matchMedia?.('(max-width: 760px)').matches));
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal?.();
    return () => { if (node?.open) node.close(); };
  }, []);
  async function send() {
    const result = await onCreate(template, { open: !phone });
    if (result) setSent(result);
  }
  return <dialog ref={dialog} className="ar-modal up-dialog" aria-labelledby="up-dialog-title" data-sent={sent || undefined}
    onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <div className="up-dialog-panel">
      <button type="button" className="ar-icon-button up-dialog-close" aria-label={tr('Cerrar')} onClick={onClose}><X size={18} aria-hidden="true" /></button>
      <div className="up-dialog-stage"><i className="up-sun" aria-hidden="true" />
        <div className="up-dialog-piece"><PiecePreview template={template} project={project} space={space} width={kind.ratio >= 1 ? 190 : 140} /></div>
        <div className="up-tide" aria-hidden="true"><Seigaiha layer={0} /><Seigaiha layer={1} /><Seigaiha layer={2} /></div>
      </div>
      <div className="up-dialog-text" aria-live="polite">
        <p className="up-label">Ultramar</p>
        {sent ? <>
          <h2 id="up-dialog-title">{tr(phone ? '«{name}» te espera en Ultramar.' : '«{name}» ya está en Ultramar.', { name: tr(kind.name) })}</h2>
          <p>{tr(phone ? 'Ábrela en tu computadora: ya lleva los datos de tu obra. Cuando la exportes, aquí aparecerá como lista.' : 'Ya lleva los datos de tu obra. Acomódala a tu gusto; cuando la exportes, aquí aparecerá como lista.')}</p>
          {!sent.url && <p className="up-demo-note">{tr('En la demo, Ultramar no se abre: así se verá cuando esté conectado.')}</p>}
          {sent.url && !sent.opened && !phone && <p className="up-demo-note">{tr('Tu navegador no dejó abrir la pestaña. Ábrela desde aquí.')}</p>}
          <div className="up-actions">{sent.url && !sent.opened && !phone
            ? <a className="up-primary" href={sent.url} target="_blank" rel="noopener noreferrer" onClick={onClose}>{tr('Abrir en Ultramar')}<ArrowUpRight size={16} aria-hidden="true" /></a>
            : <button type="button" className="up-primary" onClick={onClose} autoFocus>{tr('Entendido')}</button>}</div>
        </> : <>
          <h2 id="up-dialog-title">{tr('Darle forma a «{name}»', { name: tr(kind.name) })}</h2>
          <p>{tr(kind.detail)}</p>
          <p className="up-receives">{tr('Ultramar recibe:')}</p>
          <ul className="up-ingredients">{ingredients.map(item => <li key={item.key} data-ok={item.ok || undefined}>
            {item.ok ? <Check size={15} aria-hidden="true" /> : <Circle size={13} aria-hidden="true" />}<span>{item.text}</span></li>)}</ul>
          <div className="up-actions"><button type="button" className="up-secondary" onClick={onClose}>{tr('Cancelar')}</button>
            <button type="button" className="up-primary" disabled={busy} onClick={send} autoFocus>{tr(phone ? 'Mandar a Ultramar' : 'Abrir en Ultramar')}<ArrowUpRight size={16} aria-hidden="true" /></button></div>
        </>}
      </div>
    </div>
  </dialog>;
}

function ViewDialog({ piece, project, space, onReopen, onClose }) {
  const dialog = useRef(null);
  const kind = PIECE_TEMPLATES[piece.template];
  useEffect(() => {
    const node = dialog.current;
    if (node && !node.open) node.showModal?.();
    return () => { if (node?.open) node.close(); };
  }, []);
  return <dialog ref={dialog} className="ar-modal up-view" aria-labelledby="up-view-title"
    onCancel={event => { event.preventDefault(); onClose(); }} onClick={event => { if (event.target === dialog.current) onClose(); }}>
    <div className="up-view-panel">
      <header><div><h2 id="up-view-title">{tr(kind.name)}</h2><p>{tr('Lista {when}', { when: relativeTime(piece.readyAt) })}</p></div>
        <button type="button" className="ar-icon-button" aria-label={tr('Cerrar')} onClick={onClose}><X size={18} aria-hidden="true" /></button></header>
      <div className="up-view-stage"><PiecePreview template={piece.template} project={project} space={space} width={kind.ratio >= 1 ? 340 : 240} /></div>
      <div className="up-actions"><button type="button" className="up-secondary" onClick={() => { onReopen(piece); onClose(); }}><RotateCcw size={15} aria-hidden="true" />{tr('Seguir en Ultramar')}</button></div>
    </div>
  </dialog>;
}

// `cloud`: lo guardado en la nube de GBA (sólo en la demo); sin él, todo queda como siempre.
export function PiecesView({ space, project, busy, onCreate, onFinish, onReopen, onRemove, onOpenUltramar, links = null, cloud = null, cloudActions = {} }) {
  const [bringing, setBringing] = useState(false);
  const [shaping, setShaping] = useState('');
  const [viewing, setViewing] = useState(null);
  const templates = templatesFor(project);
  const pieces = projectPieces(space, project.id).map(piece => linkedPiece(piece, links));
  return <div className="up-pieces">
    <section className="up-shore" style={tone(project)} aria-labelledby="up-shore-title">
      <i className="up-sun" aria-hidden="true" />
      <div className="up-shore-text">
        <p className="up-label">Ultramar</p>
        <h2 id="up-shore-title">{tr('Dale forma a')} <em>{project.title}.</em></h2>
        <p>{tr('Cada pieza empieza con los datos de tu obra. Cuando la exportas, aquí aparece como lista.')}</p>
      </div>
      <div className="up-boats" aria-hidden="true">{templates.slice(0, 3).map((template, index) => <div key={template} className={`up-boat up-boat-${index}`} style={{ '--i': index }}>
        <div className="up-boat-float"><PiecePreview template={template} project={project} space={space} width={PIECE_TEMPLATES[template].ratio >= 1 ? 108 : 84} /></div></div>)}</div>
      <div className="up-sea" aria-hidden="true"><Seigaiha layer={0} /><Seigaiha layer={1} /><Seigaiha layer={2} /></div>
    </section>

    {pieces.length > 0 && <section aria-labelledby="up-list-title">
      <h3 id="up-list-title" className="up-heading">{tr('Piezas de la obra')}</h3>
      <ul className="up-list">{pieces.map(piece => {
        if (isCloudPiece(piece)) {
          const newer = newerDesign(piece, cloud), { title, ratio } = piece.picture;
          return <li key={piece.id} data-ready="true" data-newer={newer ? 'true' : undefined}>
            <span className="up-list-thumb"><CloudDesign picture={piece.picture} version={piece.version} work={project.title} alias={space.profile.alias} width={ratio >= 1 ? 52 : 40} /></span>
            <div className="up-list-text"><strong>{title}</strong>
              <span className={newer ? 'up-status' : 'up-status up-status-ready'}>{newer ? tr('Hay una versión nueva · {when}', { when: relativeTime(newer.updatedAt) }) : tr('De Ultramar · {when}', { when: relativeTime(piece.versionAt) })}</span></div>
            <div className="up-list-actions">
              <button type="button" className={newer ? 'up-primary' : 'up-secondary'} onClick={() => setViewing(piece)}><Eye size={15} aria-hidden="true" />{tr(newer ? 'Ver qué cambió' : 'Ver')}</button>
              <button type="button" className="ar-icon-button" aria-label={tr('Quitar «{title}»', { title })} disabled={busy} onClick={() => onRemove(piece)}><X size={16} aria-hidden="true" /></button>
            </div>
          </li>;
        }
        const kind = PIECE_TEMPLATES[piece.template];
        const ready = piece.status === 'ready';
        return <li key={piece.id} data-ready={ready || undefined}>
          <span className="up-list-thumb"><PiecePreview template={piece.template} project={project} space={space} width={kind.ratio >= 1 ? 52 : 40} /></span>
          <div className="up-list-text"><strong>{tr(kind.name)}</strong>
            <span className={ready ? 'up-status up-status-ready' : 'up-status'}>{ready ? tr('Lista {when}', { when: relativeTime(piece.readyAt) }) : tr('En Ultramar · {when}', { when: relativeTime(piece.savedAt || piece.updatedAt) })}</span></div>
          <div className="up-list-actions">
            {ready && !piece.design ? <button type="button" className="up-secondary" onClick={() => setViewing(piece)}><Eye size={15} aria-hidden="true" />{tr('Ver')}</button>
              : <><button type="button" className="up-secondary" disabled={busy} onClick={() => onOpenUltramar(piece)}><ArrowUpRight size={15} aria-hidden="true" />{tr('Abrir en Ultramar')}</button>
                {!ready && <button type="button" className="ar-text-button" disabled={busy} onClick={() => onFinish(piece)}>{tr('Ya la terminé')}</button>}</>}
            <button type="button" className="ar-icon-button" aria-label={tr('Quitar «{title}»', { title: tr(kind.name) })} disabled={busy} onClick={() => onRemove(piece)}><X size={16} aria-hidden="true" /></button>
          </div>
        </li>;
      })}</ul>
    </section>}

    {cloud && <CloudInvite project={project} space={space} cloud={cloud} onOpen={() => setBringing(true)} />}

    <section aria-labelledby="up-start-title">
      <h3 id="up-start-title" className="up-heading">{tr(pieces.length ? 'Empieza otra pieza' : 'Empieza una pieza')}</h3>
      <div className="up-templates">{templates.map(template => <button type="button" key={template} className="up-template" disabled={busy} onClick={() => setShaping(template)}>
        <span className="up-template-stage"><PiecePreview template={template} project={project} space={space} width={PIECE_TEMPLATES[template].ratio >= 1 ? 112 : 84} /></span>
        <strong>{tr(PIECE_TEMPLATES[template].name)}</strong><small>{tr(PIECE_TEMPLATES[template].detail)}</small>
      </button>)}</div>
    </section>

    {shaping && <ShapeDialog key={shaping} template={shaping} project={project} space={space} busy={busy} onCreate={onCreate} onClose={() => setShaping('')} />}
    {bringing && <CloudPicker space={space} project={project} cloud={cloud} busy={busy} onBring={cloudActions.bring} onClose={() => setBringing(false)} />}
    {isCloudPiece(viewing) && <CloudPieceView piece={viewing} newer={newerDesign(viewing, cloud)} project={project} space={space} busy={busy} onUse={cloudActions.use} onKeep={cloudActions.keep} onChangeThere={cloudActions.change} onClose={() => setViewing(null)} />}
    {viewing && !isCloudPiece(viewing) && <ViewDialog piece={viewing} project={project} space={space} onReopen={onReopen} onClose={() => setViewing(null)} />}
  </div>;
}
