// Juntar dos cambios hechos al mismo tiempo en un espacio de artista: lo tuyo y lo que guardó otra ventana o un colaborador.
// `base` es lo último que los dos conocían. Sin DOM: lo usan la pantalla y las pruebas.
//  · Lo que sólo cambió uno, se queda como lo dejó. Lo que cambiaron los dos (el mismo campo), gana lo tuyo.
//  · Listas (pendientes, mensajes, versiones…): se juntan por su id. Lo que quitaste, sigue quitado.
//  · Un documento que escribieron los dos: el tuyo se queda y el otro se guarda en una copia. Ningún texto se pierde.
import { tr } from './i18n.mjs';

const isObject = value => value !== null && typeof value === 'object';
// El orden de las llaves no importa (la base de datos las reacomoda) y «sin valor» es igual a «no está».
export function same(a, b) {
  if (a === b) return true;
  if (!isObject(a) || !isObject(b) || Array.isArray(a) !== Array.isArray(b)) return a === undefined ? b === undefined : false;
  if (Array.isArray(a)) return a.length === b.length && a.every((item, index) => same(item, b[index]));
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every(key => same(a[key], b[key]));
}
const isList = value => Array.isArray(value) && value.every(item => isObject(item) && item.id);

function mergeItem(base = {}, mine, theirs) {
  const out = {};
  for (const key of new Set([...Object.keys(theirs), ...Object.keys(mine)])) {
    const value = same(mine[key], base[key]) ? theirs[key] : same(theirs[key], base[key]) ? mine[key]
      : isList(mine[key]) && isList(theirs[key]) ? mergeList(base[key], mine[key], theirs[key]) : mine[key];
    if (value !== undefined) out[key] = value;
  }
  return out;
}

export function mergeList(base, mine, theirs, conflict) {
  const before = new Map((base || []).map(item => [item.id, item])), other = new Map(theirs.map(item => [item.id, item]));
  const own = new Set(mine.map(item => item.id)), out = [], copies = [];
  for (const item of mine) {
    const start = before.get(item.id), theirItem = other.get(item.id);
    // Lo quitaron allá: sólo se queda si aquí lo estabas cambiando o si es nuevo.
    if (!theirItem) { if (!start || !same(item, start)) out.push(item); continue; }
    out.push(same(item, theirItem) ? item : mergeItem(start, item, theirItem));
    const copy = conflict?.(start, item, theirItem);
    if (copy) copies.push(copy);
  }
  // Lo nuevo de allá entra junto a lo que tenía al lado.
  theirs.forEach((item, index) => {
    if (own.has(item.id)) return;
    const start = before.get(item.id);
    if (start && !(conflict && !same(item, start))) return; // lo quitaste tú (un documento que siguieron escribiendo, regresa)
    const previous = theirs.slice(0, index).reverse().find(row => out.some(kept => kept.id === row.id));
    out.splice(previous ? out.findIndex(kept => kept.id === previous.id) + 1 : 0, 0, item);
  });
  return [...copies, ...out];
}

const copyOfDocument = newId => (base, mine, theirs) => base && !same(mine.content, theirs.content) && !same(mine.content, base.content) && !same(theirs.content, base.content)
  ? { ...theirs, id: newId(), title: tr('{title} (otra versión)', { title: theirs.title || tr('Documento sin título') }).slice(0, 120) } : null;

export function mergeArtistSpace(base, mine, theirs, newId = () => crypto.randomUUID()) {
  const { documents: baseDocuments, ...baseRest } = base || {}, { documents: myDocuments = [], ...myRest } = mine, { documents: theirDocuments = [], ...theirRest } = theirs;
  return { ...mergeItem(baseRest, myRest, theirRest), documents: mergeList(baseDocuments, myDocuments, theirDocuments, copyOfDocument(newId)), revision: theirs.revision };
}
// Documentos cuyo texto llegó de fuera: el editor abierto tiene que volver a leerlos.
export const documentsFromOutside = (mine, merged) => merged.documents.filter(item => { const own = mine.documents.find(row => row.id === item.id); return own && !same(own.content, item.content); }).map(item => item.id);
