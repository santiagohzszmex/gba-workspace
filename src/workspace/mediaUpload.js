import { tr } from './i18n.mjs';

// Archivos privados de la cuenta (espacio de artista, obras compartidas y fotos de tareas). Viven en Cloudflare R2 y se
// llega a ellos por el Worker «grana-files»: al subir, la base decide si cabe y de quién es; para abrirlos, el Worker da
// un enlace temporal sólo a quien le toca. Aquí se recuerda cada enlace mientras sirve.
const SPARE = 300; // Se pide otro cinco minutos antes de que venza.
const OFFLINE = 'No pudimos subir el archivo. Revisa tu conexión e intenta de nuevo.';
const SOON = 'Las fotos y los audios se activan pronto. Por ahora no se pueden subir.';
const states = new WeakMap();
function stateOf(client) {
  if (!states.has(client)) states.set(client, { home: null, owner: '', links: new Map(), waiting: new Map(), timer: null });
  return states.get(client);
}
// Quién está usando el aparato. Al entrar otra cuenta se olvidan los enlaces de la anterior.
async function sessionOf(client) {
  const state = stateOf(client);
  const { data } = await client.auth.getSession();
  const session = data?.session;
  if (!session) throw Error(tr('Inicia sesión otra vez.'));
  if (state.owner !== session.user?.id) Object.assign(state, { owner: session.user?.id, links: new Map() });
  return session;
}
async function gateway(client) {
  const session = await sessionOf(client), state = stateOf(client);
  if (!state.home) { const { data: home, error } = await client.rpc('grana_files_gateway'); if (error) throw Error(tr(OFFLINE)); state.home = home; }
  if (!state.home) throw Error(tr(SOON));
  return { state, call: async (path, { headers, ...options }) => {
    let response;
    try { response = await fetch(`${state.home}${path}`, { ...options, headers: { Authorization: `Bearer ${session.access_token}`, ...headers } }); } catch { throw Error(tr(OFFLINE)); }
    const body = await response.json().catch(() => null);
    if (!response.ok) throw Error(tr(body?.error || OFFLINE));
    return body;
  } };
}

export async function uploadAccountFile(client, spaceKey, { id, file }) {
  const { state, call } = await gateway(client);
  const saved = await call(`/files/${id}`, { method: 'PUT', body: file, headers: {
    'Content-Type': file.type || 'application/octet-stream', 'X-File-Name': encodeURIComponent([...(file.name || '')].slice(0, 200).join('')), 'X-File-Size': String(file.size), 'X-Space-Key': spaceKey } });
  state.links.set(id, { url: saved.url, until: saved.until });
  return saved.url;
}

// Los enlaces que piden varias fotos de una pantalla salen juntos en una sola solicitud. Sin permiso o borrado: null.
export async function accountFileUrl(client, id) {
  await sessionOf(client);
  const state = stateOf(client);
  const known = state.links.get(id);
  if (known && known.until - SPARE > Date.now() / 1000) return known.url;
  if (!state.waiting.has(id)) {
    let settle;
    const promise = new Promise((resolve, reject) => { settle = { resolve, reject }; });
    state.waiting.set(id, { promise, ...settle });
    if (!state.timer) state.timer = setTimeout(() => void askLinks(client), 10);
  }
  return state.waiting.get(id).promise;
}
async function askLinks(client) {
  const state = stateOf(client), all = [...state.waiting];
  state.waiting = new Map(); state.timer = null;
  for (let at = 0; at < all.length; at += 100) {
    const group = all.slice(at, at + 100);
    try {
      const { call } = await gateway(client);
      const { links } = await call('/links', { method: 'POST', body: JSON.stringify({ ids: group.map(([id]) => id) }), headers: { 'Content-Type': 'application/json' } });
      for (const [id, { resolve }] of group) { if (links[id]) state.links.set(id, links[id]); resolve(links[id]?.url || null); }
    } catch (error) { for (const [, { reject }] of group) reject(error); }
  }
}

// Foto ligera antes de subirla: JPEG de hasta 1600 px. Si el navegador no puede leerla, o ya era más ligera, va tal cual.
// Se usa en fotos de tareas, ideas, portadas y perfil. Las versiones de una obra suben completas: son el trabajo.
export async function lightPhoto(file, side = 1600) {
  if (!/^image\//.test(file?.type || '') || file.type === 'image/gif') return file; // Un GIF perdería la animación.
  try {
    const picture = await createImageBitmap(file, { imageOrientation: 'from-image' });
    const scale = Math.min(1, side / Math.max(picture.width, picture.height));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(picture.width * scale); canvas.height = Math.round(picture.height * scale);
    const paint = canvas.getContext('2d');
    paint.fillStyle = '#fff'; paint.fillRect(0, 0, canvas.width, canvas.height); // Lo transparente queda blanco, no negro.
    paint.drawImage(picture, 0, 0, canvas.width, canvas.height);
    picture.close?.();
    const blob = await new Promise(done => canvas.toBlob(done, 'image/jpeg', 0.82));
    return blob && blob.size < file.size ? new File([blob], `${(file.name || 'foto').replace(/\.[^.]*$/, '')}.jpg`, { type: 'image/jpeg' }) : file;
  } catch { return file; }
}
