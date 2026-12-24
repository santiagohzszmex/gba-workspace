import { createContext, useContext } from 'react';
import { readIndependentFile, readIndependentPreview, saveIndependentPreview } from './independentPreviewStorage.mjs';

// Dónde vive el espacio de artista. La demo guarda en este navegador (IndexedDB); la app, en la cuenta y en Cloudflare R2
// (`accountArtistStore` en artistSpaceApi.js). Las dos tienen la misma forma:
//   read(key) → espacio con su revisión, o null · save(key, espacio, {id, file}?) → espacio con la revisión nueva
//   fileUrl(id) → { url, local } o null (local: una URL temporal que hay que soltar al dejar de usarla).
export const demoArtistStore = {
  kind: 'demo',
  read: readIndependentPreview,
  save: saveIndependentPreview,
  async fileUrl(id) {
    const file = await readIndependentFile(id);
    return file ? { url: URL.createObjectURL(file), local: true } : null;
  },
};

export const ArtistStoreContext = createContext(demoArtistStore);
export const useArtistStore = () => useContext(ArtistStoreContext);
