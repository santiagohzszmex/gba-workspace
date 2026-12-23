// Lo que una persona escribe en el chat y todavía no llega: el borrador y los mensajes en camino o sin enviar.
// Vive fuera de la pantalla, por asignación: cambiar de asignación, de pestaña o recargar no borra lo escrito.
const EMPTY = Object.freeze({ draft: null, queue: Object.freeze([]) });
const boxes = new Map();
const keyOf = (actorId, taskId) => `gba-chat-outbox:${actorId}:${taskId}`;

export function chatBox(actorId, taskId, storage = globalThis.sessionStorage) {
  const key = keyOf(actorId, taskId);
  if (boxes.has(key)) return boxes.get(key);
  let state = EMPTY, running = null, count = 0;
  const listeners = new Set();
  try {
    const saved = JSON.parse(storage?.getItem(key) || 'null');
    // Si la página se cerró a medio envío no sabemos si llegó: se ofrece reintentar y ahí se comprueba.
    if (saved) state = { draft: saved.draft || null, queue: (Array.isArray(saved.queue) ? saved.queue : []).map(item => ({ ...item, state: 'failed', tried: true })) };
  } catch { /* Sin almacenamiento, lo escrito dura mientras la página siga abierta. */ }
  const set = patch => {
    state = { ...state, ...patch };
    try { if (state.draft || state.queue.length) storage?.setItem(key, JSON.stringify(state)); else storage?.removeItem(key); } catch { /* Igual que arriba. */ }
    listeners.forEach(listener => listener());
  };
  // Uno por uno y en orden. Si uno falla, los de atrás esperan: así no llegan revueltos.
  const run = deliver => running ||= (async () => {
    try {
      for (let item; (item = state.queue[0]) && item.state === 'sending';) {
        try { await deliver(item); set({ queue: state.queue.filter(row => row.id !== item.id) }); }
        catch (error) { set({ queue: state.queue.map(row => row.state === 'sending' ? { ...row, state: 'failed', tried: row.id === item.id || row.tried, error: row.id === item.id ? error?.message || '' : '' } : row) }); }
      }
    } finally { running = null; }
  })();
  const box = {
    get: () => state,
    subscribe: listener => { listeners.add(listener); return () => listeners.delete(listener); },
    draft: document => set({ draft: document }),
    send(document, deliver, now = Date.now()) {
      const blocked = state.queue.some(item => item.state === 'failed');
      set({ draft: null, queue: [...state.queue, { id: `${now}-${++count}`, document, at: now, state: blocked ? 'failed' : 'sending', error: '' }] });
      return blocked ? Promise.resolve() : run(deliver);
    },
    retry(deliver) { set({ queue: state.queue.map(item => ({ ...item, state: 'sending', error: '' })) }); return run(deliver); },
    discard: id => set({ queue: state.queue.filter(item => item.id !== id) }),
  };
  boxes.set(key, box);
  return box;
}
export const forgetBoxes = () => boxes.clear();
