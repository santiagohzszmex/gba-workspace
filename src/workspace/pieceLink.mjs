// El paso de una pieza a Ultramar. Grana deja en la cuenta lo que tiene la obra y abre Ultramar con el id de la pieza;
// en el enlace no va nada de la obra. Ultramar avisa por la cuenta en qué diseño quedó y si ya se exportó. Sin DOM.
import { accentColor } from './artistModel.mjs';
import { PIECE_TEMPLATES, pieceCredits } from './pieceModel.mjs';

export const ULTRAMAR_WEB = 'https://ultramar.gba.software/';
export const ULTRAMAR_DEMO = 'http://localhost:1423/';
export const pieceUrl = (piece, base = ULTRAMAR_WEB) => `${base}#pieza=${encodeURIComponent(piece.id)}`;

const HEX = /^#[0-9a-f]{6}$/i;
const line = (text, max) => String(text || '').replace(/\s+/g, ' ').trim().slice(0, max);

// Acuerdo con Ultramar, versión 1: si cambia la forma, sube `v` y avísale. Los topes son los suyos (hasta 20 kB en total).
export function pieceData(space, project, template) {
  if (!PIECE_TEMPLATES[template]) throw Error('Esa pieza no existe.');
  const colors = (project.palette || []).filter(color => HEX.test(color)).slice(0, 6);
  return {
    v: 1, template,
    work: {
      title: line(project.title, 200), kind: line(project.format, 60), artist: line(space.profile.alias, 120),
      colors: colors.length ? colors : [accentColor(project.accent)],
      release: /^\d{4}-\d{2}-\d{2}$/.test(project.releaseOn || '') ? project.releaseOn : '',
      concept: String(project.concept || '').trim().slice(0, 600),
      credits: pieceCredits(space, project.id).map(({ role, names }) => ({ role, names: names.slice(0, 8).map(name => line(name, 60)) })),
    },
  };
}

// Lo que se ve en la obra: la pieza con lo que Ultramar avisó. Si la volviste a abrir después de exportarla, manda lo último.
export function linkedPiece(piece, links) {
  const link = links?.find(item => item.piece === piece.id);
  if (!link?.design) return piece;
  const readyAt = link.ready_at && Date.parse(link.ready_at) > Date.parse(piece.updatedAt) ? link.ready_at : null;
  return { ...piece, design: link.design, savedAt: link.saved_at, ...(readyAt && { status: 'ready', readyAt }) };
}
