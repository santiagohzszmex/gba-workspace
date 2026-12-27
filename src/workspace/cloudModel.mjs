// La nube de GBA vista desde un espacio: cuánto ocupa cada app, qué hay en la papelera y los diseños de Ultramar que se
// pueden traer a una obra. Sin DOM. En la cuenta, el uso y la papelera los lleva la base (gba_cloud_status); traer diseños
// todavía es sólo de la demo, donde todo se guarda en el espacio (`space.cloud`).
//  · Una obra guarda una referencia (qué diseño y qué versión), no el diseño. Si cambia allá, aquí se avisa y decides tú.
//  · Quitar algo de una obra no lo borra de la nube. Lo que sí se borra espera en la papelera.
import { tr } from './i18n.mjs';

// El nombre va en un solo lugar.
export const CLOUD_NAME = 'Cloft';
export const FREE_BYTES = 2e9;
export const TRASH_DAYS = 30;
const DAY = 86400000;

export function seedCloud(today = Date.now()) {
  const ago = days => new Date(today - days * DAY).toISOString();
  const night = ['#4B1528', '#BA7517', '#F6E9CF'];
  const design = (id, title, layout, ratio, version, days, bytes, colors = night) => ({ id, app: 'ultramar', title: tr(title), layout, ratio, version, updatedAt: ago(days), bytes, colors });
  return {
    base: 0.61e9, // Lo que ya ocuparía Grana en la demo: audios y fotos que no están en el navegador.
    designs: [
      design('ultramar-portada', 'Portada, ventanas encendidas', 'windows', 1, 3, .09, 2140),
      design('ultramar-escucha', 'Invitación a la escucha', 'listening', 3 / 4, 2, 1.2, 1870, ['#BA7517', '#2C2C2A', '#F6E9CF']),
      design('ultramar-etiqueta', 'Etiqueta del disco', 'label', 1, 1, 3, 1320),
      design('ultramar-postal', 'Postal para dar las gracias', 'thanks', 10 / 7, 1, 6, 980, ['#F6E9CF', '#4B1528', '#BA7517']),
    ],
    trash: [
      { id: 'trash-cartel', app: 'ultramar', name: tr('Cartel, primera prueba'), bytes: 1650, removedAt: ago(12), kind: 'design', item: design('ultramar-prueba', 'Cartel, primera prueba', 'listening', 3 / 4, 1, 20, 1650, ['#4B1528', '#F6E9CF', '#BA7517']) },
      { id: 'trash-ensayo', app: 'grana', name: tr('Sodio · ensayo del martes.wav'), bytes: 48300000, removedAt: ago(27), kind: 'file' },
    ],
  };
}

const sum = rows => rows.reduce((total, row) => total + (row.bytes || row.file?.size || 0), 0);
export const documentBytes = item => new TextEncoder().encode(JSON.stringify(item.content || '')).length + (item.title || '').length;
export const daysLeft = (row, now = Date.now()) => Math.max(0, Math.ceil(TRASH_DAYS - (now - new Date(row.removedAt)) / DAY));
export const openTrash = (cloud, now = Date.now()) => cloud.trash.filter(row => daysLeft(row, now) > 0).sort((a, b) => b.removedAt.localeCompare(a.removedAt));

export function cloudUsage(space, cloud, now = Date.now()) {
  const grana = cloud.base + sum(space.versions || []) + sum(space.ideas || []) + (space.documents || []).reduce((total, item) => total + documentBytes(item), 0);
  const apps = { grana, ultramar: sum(cloud.designs), trash: sum(openTrash(cloud, now)) };
  const used = apps.grana + apps.ultramar + apps.trash;
  return { ...apps, used, limit: FREE_BYTES, free: Math.max(0, FREE_BYTES - used), share: Math.min(1, used / FREE_BYTES) };
}
export function sizeText(bytes) {
  if (bytes >= 1e9) return `${(bytes / 1e9).toFixed(bytes % 1e9 < 5e7 ? 0 : 1)} GB`;
  if (bytes >= 1e6) return `${(bytes / 1e6).toFixed(bytes < 1e7 ? 1 : 0)} MB`;
  return `${bytes ? Math.max(1, Math.round(bytes / 1e3)) : 0} kB`;
}

// Lo que pinta «Almacenamiento», igual en la demo y en la cuenta: { usage, trash }.
export const demoCloudView = (space, cloud) => ({ usage: cloudUsage(space, cloud), trash: openTrash(cloud) });
export function accountCloudView(status) {
  const amount = key => Number(status[key]) || 0;
  const usage = { grana: amount('grana'), ultramar: amount('ultramar'), mentis: amount('mentis'), trash: amount('trash'), limit: Number(status.limit) || FREE_BYTES };
  usage.used = amount('used') || usage.grana + usage.ultramar + usage.mentis + usage.trash; // El total de todo GBA lo da la base.
  return { usage: { ...usage, free: Math.max(0, usage.limit - usage.used), share: Math.min(1, usage.used / usage.limit) },
    trash: (status.items || []).map(row => ({ ...row, bytes: Number(row.bytes) || 0, name: rowName(row) })) };
}
function rowName({ kind, name }) {
  if (kind === 'cover') return tr('Portada de {title}', { title: name });
  if (kind === 'photo') return tr('Foto de tu espacio');
  return name || tr({ document: 'Documento sin título', personal: 'Documento sin título', idea: 'Idea', version: 'Versión', design: 'Diseño sin título', talk: 'Plática' }[kind] || 'Archivo');
}
// Un archivo suelto no tiene a dónde volver; lo demás regresa a donde estaba.
export const canRestore = row => row.kind !== 'file' || !row.key;
// Regresa al espacio de artista algo de la papelera de la cuenta. Si su obra ya no existe, queda en la primera.
export function restoreToSpace(space, id, { kind, item }) {
  const at = projectId => space.projects.some(project => project.id === projectId) ? projectId : space.projects[0]?.id || '';
  const list = { document: 'documents', idea: 'ideas', version: 'versions' }[kind];
  if (list) return { ...space, [list]: [kind === 'idea' ? item : { ...item, projectId: at(item.projectId) }, ...(space[list] || []).filter(row => row.id !== id)] };
  if (kind === 'cover') return { ...space, projects: space.projects.map(project => project.id === at(item.projectId) ? { ...project, coverId: id } : project) };
  if (kind === 'photo') return { ...space, profile: { ...space.profile, imageId: id } };
  return space;
}

// Papelera
export const discard = (cloud, row) => ({ ...cloud, trash: [row, ...cloud.trash.filter(item => item.id !== row.id)] });
export const discardDocument = (item, now = new Date().toISOString()) => ({ id: `trash-${item.id}`, app: 'grana', name: item.title || tr('Documento sin título'), bytes: documentBytes(item), removedAt: now, kind: 'document', item });
export const forget = (cloud, ids) => ({ ...cloud, trash: cloud.trash.filter(row => !ids.includes(row.id)) });
// Regresa cada cosa a su lugar: un documento a su obra, un diseño a Ultramar y un archivo a lo que ocupa Grana.
export function restore(space, cloud, id) {
  const row = cloud.trash.find(item => item.id === id);
  if (!row) return space;
  const next = forget(cloud, [id]);
  if (row.kind === 'document') return { ...space, documents: [row.item, ...space.documents.filter(item => item.id !== row.item.id)], cloud: next };
  if (row.kind === 'design') return { ...space, cloud: { ...next, designs: [row.item, ...next.designs.filter(item => item.id !== row.item.id)] } };
  return { ...space, cloud: { ...next, base: next.base + row.bytes } };
}

// Piezas que vienen de la nube
const picture = ({ title, layout, ratio, colors }) => ({ title, layout, ratio, colors });
export function cloudPiece(projectId, design, now = new Date().toISOString()) {
  return { id: crypto.randomUUID(), projectId, template: 'cloud', cloudId: design.id, version: design.version, versionAt: design.updatedAt, picture: picture(design), status: 'ready', createdAt: now, updatedAt: now, readyAt: now };
}
export const isCloudPiece = piece => Boolean(piece?.cloudId);
export const inWork = (space, projectId, designId) => (space.pieces || []).some(piece => piece.projectId === projectId && piece.cloudId === designId);
export const newerDesign = (piece, cloud) => {
  const design = cloud?.designs.find(item => item.id === piece.cloudId);
  return design && design.version > Math.max(piece.version, piece.keptOver || 0) ? design : null;
};
export const useNewer = (piece, design, now = new Date().toISOString()) => ({ ...piece, version: design.version, versionAt: design.updatedAt, picture: picture(design), updatedAt: now });
export const keepMine = (piece, design) => ({ ...piece, keptOver: design.version });
// Un cambio hecho en Ultramar. En la demo lo simula un botón, porque Ultramar no se abre.
export const changeDesign = (cloud, id, now = new Date().toISOString()) => ({ ...cloud, designs: cloud.designs.map(item => item.id === id ? { ...item, version: item.version + 1, updatedAt: now, bytes: item.bytes + 60 } : item) });
