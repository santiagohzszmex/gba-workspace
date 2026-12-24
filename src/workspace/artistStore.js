import { createContext, useContext } from 'react';
import { readIndependentFile, readIndependentPreview, saveIndependentPreview } from './independentPreviewStorage.mjs';
import { ULTRAMAR_DEMO } from './pieceLink.mjs';

// Dónde vive el espacio de artista. La demo guarda en este navegador (IndexedDB); la app, en la cuenta y en Cloudflare R2
// (`accountArtistStore` en artistSpaceApi.js). Las dos tienen la misma forma:
//   read(key) → espacio con su revisión, o null · save(key, espacio, {id, file}?) → espacio con la revisión nueva
//   fileUrl(id) → { url, local } o null (local: una URL temporal que hay que soltar al dejar de usarla).
//   pieces (si se puede abrir Ultramar) → { base, send(id, datos), list() }: el paso de una pieza a Ultramar (pieceLink.mjs)
// La demo local pasa la pieza por el servidor de desarrollo (scripts/ultramar-dev-pieces.mjs) a la demo de Ultramar.
async function demoCall(name, args = {}) {
  const response = await fetch(`/__gba_demo/rpc/${name}`, { method: 'POST', body: JSON.stringify(args) });
  const body = await response.json();
  if (!response.ok) throw Error(body.message);
  return body;
}
const demoPieces = import.meta.env?.DEV ? {
  base: ULTRAMAR_DEMO,
  send: (id, data) => demoCall('gba_piece_send', { p_piece: id, p_data: data }),
  list: () => demoCall('gba_pieces'),
} : null;

export const demoArtistStore = {
  kind: 'demo',
  pieces: demoPieces,
  read: readIndependentPreview,
  save: saveIndependentPreview,
  async fileUrl(id) {
    const file = await readIndependentFile(id);
    return file ? { url: URL.createObjectURL(file), local: true } : null;
  },
};

export const ArtistStoreContext = createContext(demoArtistStore);
export const useArtistStore = () => useContext(ArtistStoreContext);
