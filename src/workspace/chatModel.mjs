// Workspace 1.8.0 Labradorita · Conversación de cada asignación (lógica sin interfaz).
import { documentText } from './documentModel.js';
import { locale, tr } from './i18n.mjs';

export const CHAT_KINDS = { comment: '', changes: 'Correcciones solicitadas', verified: 'Verificación', qa_issue: 'Incidencia de calidad' };

// Mensajes de una asignación, del más antiguo al más reciente (el último queda abajo, como en un chat).
export function chatMessages(comments = [], taskId) {
  return comments.filter(item => item.deliverable_id === taskId)
    .sort((a, b) => new Date(a.created_at) - new Date(b.created_at) || String(a.id).localeCompare(String(b.id)));
}

const time = date => date.toLocaleTimeString(locale(), { hour: 'numeric', minute: '2-digit' });
const dayStart = d => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
const daysAgo = (date, now) => Math.round((dayStart(now) - dayStart(date)) / 86400000);
export const chatClock = value => { const date = new Date(value); return Number.isNaN(date.getTime()) ? '' : time(date); };
// Hoy: «4:48 p.m.»; ayer: «Ayer, 4:48 p.m.»; antes: «10 nov, 4:48 p.m.».
export function chatTime(value, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diff = daysAgo(date, now);
  if (diff === 0) return time(date);
  if (diff === 1) return `${tr('Ayer')}, ${time(date)}`;
  const label = date.toLocaleDateString(locale(), { day: 'numeric', month: 'short', ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) }).replace('.', '');
  return `${label}, ${time(date)}`;
}
// Separador de día: «Hoy», «Ayer», «lunes 21 de diciembre».
export function chatDay(value, now = new Date()) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  const diff = daysAgo(date, now);
  if (diff === 0) return tr('Hoy');
  if (diff === 1) return tr('Ayer');
  return date.toLocaleDateString(locale(), { weekday: 'long', day: 'numeric', month: 'long', ...(date.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) }).replace(',', '');
}

// Días y ratos: los mensajes seguidos de una persona (menos de 5 minutos entre uno y otro) llevan su nombre una sola vez.
const PAUSE = 5 * 60000;
export function chatDays(messages, now = new Date()) {
  const days = [];
  let last = null;
  for (const message of messages) {
    const label = chatDay(message.created_at, now);
    if (!days.length || days.at(-1).label !== label) { days.push({ id: message.id, label, groups: [] }); last = null; }
    const together = last && last.actor_id === message.actor_id && last.kind === 'comment' && message.kind === 'comment'
      && last.version_number === message.version_number && new Date(message.created_at) - new Date(last.created_at) < PAUSE;
    if (together) days.at(-1).groups.at(-1).messages.push(message);
    else days.at(-1).groups.push({ id: message.id, actor_id: message.actor_id, kind: message.kind, at: message.created_at, version: message.version_number, messages: [message] });
    last = message;
  }
  return days;
}

// Un mensaje se puede enviar si tiene texto o una imagen.
export function hasContent(document) {
  let text = '', image = false;
  const walk = node => { if (!node) return; if (node.type === 'text') text += node.text || ''; if (node.type === 'originalImage') image = true; (node.content || []).forEach(walk); };
  walk(document);
  return image || text.trim().length > 0;
}

// Sólo se vuelve a dibujar si llegaron mensajes nuevos o cambiaron.
export function sameMessages(a = [], b = []) {
  return a.length === b.length && a.every((item, i) => item.id === b[i].id && item.body === b[i].body);
}

// Une lo que ya estaba con lo que acaba de llegar, sin repetir.
export function mergeMessages(before = [], rows = []) {
  const byId = new Map(before.map(item => [item.id, item]));
  for (const row of rows) byId.set(row.id, row);
  return [...byId.values()];
}

// Desde cuándo pedir mensajes: un poco antes del último, por si dos se guardaron casi a la vez.
const OVERLAP = 2 * 60000;
export function syncSince(messages = []) {
  const last = Math.max(0, ...messages.map(item => new Date(item.created_at).getTime()).filter(Number.isFinite));
  return last ? new Date(last - OVERLAP).toISOString() : null;
}

// Imágenes que trae la conversación y este aparato todavía no conoce.
export function missingImages(messages = [], originals = {}) {
  const ids = new Set();
  const walk = node => { if (!node) return; if (node.type === 'originalImage' && node.attrs?.assetId && !originals[node.attrs.assetId]) ids.add(node.attrs.assetId); (node.content || []).forEach(walk); };
  messages.forEach(item => walk(item.body_document));
  return [...ids];
}

// Cada mensaje sube el número de revisión de su asignación. Si lo demás sigue igual, lo único que cambió fue la plática
// y guardar o entregar puede seguir con el número nuevo, sin pedirle a la persona que vuelva a cargar.
export const taskChanged = error => error?.code === '40001' || /^(El entregable|El encargo|La asignación) cambió/.test(error?.message || '');
export function onlyTalked(local, remote) {
  if (!local || !remote || local.id !== remote.id) return false;
  return Object.keys(remote).every(key => ['revision', 'updated_at'].includes(key) || JSON.stringify(local[key] ?? null) === JSON.stringify(remote[key] ?? null));
}

// ¿Este envío sí llegó? Después de un corte de conexión se busca antes de mandarlo otra vez.
export function alreadySent(messages, actorId, text, since) {
  return messages.find(item => item.kind === 'comment' && item.actor_id === actorId && new Date(item.created_at).getTime() >= since - OVERLAP
    && (item.body_document ? documentText(item.body_document) : item.body || '').trim() === text.trim()) || null;
}

// Varios mensajes de la misma asignación son un solo aviso: «3 mensajes nuevos».
export function collapseChatNotices(items = []) {
  const first = new Map(), out = [];
  for (const item of items) {
    if (item.event_type !== 'conversation.updated' || item.read_at || !item.deliverable_id || /incidencia/i.test(item.title || '')) { out.push({ ...item, ids: [item.id] }); continue; }
    const group = first.get(item.deliverable_id);
    if (group) { group.ids.push(item.id); continue; }
    const entry = { ...item, ids: [item.id] };
    first.set(item.deliverable_id, entry); out.push(entry);
  }
  return out;
}
