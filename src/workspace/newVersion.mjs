// La web abierta desde antes de publicar sigue con la versión vieja hasta recargarla. Esto compara el paquete de esta página con el
// que hoy sirve el sitio. Sólo pregunta al volver a la ventana (o cada media hora) y sin datos de nadie.
export const WEB_HOME = '/workspace/web/';
const PACKAGE = /\/assets\/index-[\w-]+\.js/;
export const packageIn = html => String(html || '').match(PACKAGE)?.[0] || '';
export const packageHere = (doc = globalThis.document) => [...(doc?.querySelectorAll('script[type="module"][src]') || [])].map(node => packageIn(node.getAttribute('src'))).find(Boolean) || '';

/** true: hay otra versión publicada. Sin red, con error o en desarrollo: false. */
export async function hasNewVersion(here = packageHere(), get = globalThis.fetch) {
  if (!here) return false;
  try {
    const answer = await get(WEB_HOME, { cache: 'no-store', credentials: 'omit' });
    const there = answer.ok ? packageIn(await answer.text()) : '';
    return Boolean(there) && there !== here;
  } catch { return false; }
}

export const RETURN_GAP = 2 * 60000, STEADY_GAP = 30 * 60000;
export function watchNewVersion(onNew, { check = hasNewVersion, now = Date.now, doc = globalThis.document, win = globalThis.window } = {}) {
  let last = now(), busy = false, found = false, stopped = false;
  const look = async gap => {
    if (stopped || busy || doc.hidden || now() - last < gap) return;
    last = now(); busy = true;
    try { found ||= await check(); } finally { busy = false; }
    if (found && !stopped) onNew();
  };
  const back = () => void look(RETURN_GAP), timer = setInterval(() => void look(STEADY_GAP), 60000);
  win.addEventListener('focus', back); doc.addEventListener('visibilitychange', back);
  return () => { stopped = true; clearInterval(timer); win.removeEventListener('focus', back); doc.removeEventListener('visibilitychange', back); };
}
