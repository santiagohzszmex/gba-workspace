import { useCallback, useEffect, useState } from 'react';
import { nativeWorkspace } from './workspaceServiceWorker.mjs';
import { pieceData, pieceUrl } from './pieceLink.mjs';

// Abrir una pieza en Ultramar y saber en qué va. `api` es `store.pieces`; sin él, Ultramar no se abre.
export function usePieceLinks(api, { watching = false, onProblem = () => {} } = {}) {
  const [links, setLinks] = useState([]);
  const refresh = useCallback(async () => { try { setLinks(await api.list() || []); } catch { /* Se queda lo último que se supo. */ } }, [api]);
  // Al volver de Ultramar a esta ventana se ve lo que cambió.
  useEffect(() => {
    if (!api || !watching) return undefined;
    const run = () => { if (document.visibilityState !== 'hidden') void refresh(); };
    run();
    window.addEventListener('focus', run); document.addEventListener('visibilitychange', run);
    return () => { window.removeEventListener('focus', run); document.removeEventListener('visibilitychange', run); };
  }, [api, watching, refresh]);

  // La pestaña se abre en el toque (después de esperar a la red, el navegador la bloquearía) y se lleva a Ultramar
  // cuando los datos ya están en la cuenta. Devuelve { url, opened }, o null si no se pudieron mandar.
  async function send(space, project, piece, opening) {
    const native = nativeWorkspace(), tab = opening && !native ? window.open('', '_blank') : null;
    if (tab) tab.opener = null;
    try {
      await api.send(piece.id, pieceData(space, project, piece.template));
      const url = pieceUrl(piece, api.base);
      if (tab) tab.location.replace(url);
      else if (opening && native) { const { openUrl } = await import('@tauri-apps/plugin-opener'); await openUrl(url); }
      return { url, opened: Boolean(tab || (opening && native)) };
    } catch (error) { tab?.close(); onProblem(error.message); return null; }
  }
  return { enabled: Boolean(api), links, send };
}
