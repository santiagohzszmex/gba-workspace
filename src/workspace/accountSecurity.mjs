// Seguridad del GBA ID dentro de la app: avisos que salen del resumen de la cuenta (`account_overview` del servidor).
// El servidor no guarda un historial de entradas; lo que sí sabe es qué aparatos tienen sesión, cuándo entró cada uno
// por primera vez y qué aparatos nuevos esperan aprobación. De ahí salen los avisos:
// - un aparato nuevo pide entrar (urgente: se aprueba con el código que muestra ese aparato, o se rechaza);
// - un aparato entró por primera vez en los últimos días («¿Fuiste tú?»).
import { locale, tr } from './i18n.mjs';

const DAY = 86400000;
export const NEW_DEVICE_DAYS = 7;

const time = value => { const at = Date.parse(value || ''); return Number.isFinite(at) ? at : 0; };

export function securityNotices(overview, { now = Date.now(), seen = [] } = {}) {
  if (!overview) return [];
  const known = new Set(seen);
  const approvals = (overview.approvals || [])
    .filter(item => item?.id && (!item.expires_at || time(item.expires_at) > now))
    .map(item => ({ id: `approval:${item.id}`, kind: 'approval', target: item.id, label: item.label || tr('Un aparato nuevo'), at: item.created_at, expiresAt: item.expires_at || null, urgent: true }));
  const devices = (overview.devices || [])
    .filter(item => item?.device && !item.current && time(item.created_at) > now - NEW_DEVICE_DAYS * DAY)
    .map(item => ({ id: `device:${item.device}`, kind: 'device', target: item.device, label: item.label || tr('Un aparato'), at: item.created_at }))
    .filter(item => !known.has(item.id));
  return [...approvals, ...devices].sort((a, b) => Number(Boolean(b.urgent)) - Number(Boolean(a.urgent)) || time(b.at) - time(a.at));
}

// Aparatos en orden: este primero, luego el más reciente. `fresh` marca los que entraron hace poco.
export function accountDevices(overview, now = Date.now()) {
  return [...(overview?.devices || [])]
    .filter(item => item?.device)
    .map(item => ({ ...item, fresh: !item.current && time(item.created_at) > now - NEW_DEVICE_DAYS * DAY }))
    .sort((a, b) => Number(Boolean(b.current)) - Number(Boolean(a.current)) || time(b.last_seen_at) - time(a.last_seen_at));
}

// Qué ícono le toca: teléfono, tableta o computadora, según el nombre que manda el aparato («iPhone · Safari»).
export function deviceKind(label = '') {
  if (/iPhone|Android/i.test(label)) return 'phone';
  if (/iPad|Tablet/i.test(label)) return 'tablet';
  return 'computer';
}

// Avisos marcados como «Fui yo»: se recuerdan en este aparato para no volver a preguntar.
const SEEN_KEY = 'gba-id-security-seen';
export function readSeen(storage = globalThis.localStorage) {
  try { const list = JSON.parse(storage?.getItem(SEEN_KEY) || '[]'); return Array.isArray(list) ? list.filter(item => typeof item === 'string').slice(-100) : []; }
  catch { return []; }
}
export function rememberSeen(id, storage = globalThis.localStorage) {
  const list = [...new Set([...readSeen(storage), id])].slice(-100);
  try { storage?.setItem(SEEN_KEY, JSON.stringify(list)); } catch { /* Sin almacenamiento, sólo dura esta visita. */ }
  return list;
}

// Cuenta de ejemplo para la demo, con la misma forma que devuelve el servidor.
export function demoOverview(now = Date.now()) {
  const ago = minutes => new Date(now - minutes * 60000).toISOString();
  return {
    this_device_trusted: true,
    devices: [
      { device: 'demo-mac', label: 'Mac · Chrome', created_at: ago(60 * 24 * 95), last_seen_at: ago(0), current: true },
      { device: 'demo-iphone', label: 'iPhone · Safari', created_at: ago(130), last_seen_at: ago(40), current: false },
      { device: 'demo-windows', label: 'Windows · Edge', created_at: ago(60 * 24 * 40), last_seen_at: ago(60 * 24 * 21), current: false },
    ],
    approvals: [{ id: '7d1f3c2a-0000-4000-8000-000000000001', label: 'Android · Chrome', created_at: ago(3), expires_at: ago(-7) }],
  };
}

// Hace cuánto, con minutos y horas: en seguridad importa si fue hace 3 minutos o ayer.
export function since(value, now = Date.now()) {
  const at = time(value);
  if (!at) return '';
  const minutes = Math.round((now - at) / 60000);
  const format = new Intl.RelativeTimeFormat(locale(), { numeric: 'auto', style: 'long' });
  if (minutes < 1) return tr('ahora');
  if (minutes < 60) return format.format(-minutes, 'minute');
  if (minutes < 60 * 24) return format.format(-Math.round(minutes / 60), 'hour');
  if (minutes < 60 * 24 * 7) return format.format(-Math.round(minutes / 1440), 'day');
  if (minutes < 60 * 24 * 60) return format.format(-Math.round(minutes / 10080), 'week');
  return format.format(-Math.round(minutes / 43200), 'month');
}
