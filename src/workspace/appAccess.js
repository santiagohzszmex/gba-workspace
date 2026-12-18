// Acceso por invitación a la app (beta cerrada). El servidor decide (gba_app_access) y también lo exige en las
// tablas; aquí sólo se pregunta al entrar. Si la red falla, se respeta el último «sí» guardado en este dispositivo
// para no dejar fuera al equipo por una caída momentánea.
import { supabase } from '../supabaseClient';

export const appAccessKey = userId => `gba-app-access:${userId}`;

export function readCachedAccess(storage, userId) {
  try { return JSON.parse(storage?.getItem(appAccessKey(userId)) || 'null'); } catch { return null; }
}

export function rememberAccess(storage, userId, access) {
  try {
    if (access?.grana) storage?.setItem(appAccessKey(userId), JSON.stringify({ grana: true, ultramar: Boolean(access.ultramar) }));
    else storage?.removeItem(appAccessKey(userId));
  } catch { /* sin almacenamiento: sólo se pierde el respaldo sin conexión */ }
}

/** Resultado: { status: 'allowed' | 'denied' | 'error', access } */
export function accessDecision({ data, error }, cached) {
  if (!error && data && typeof data === 'object') return { status: data.grana ? 'allowed' : 'denied', access: data };
  if (cached?.grana) return { status: 'allowed', access: cached, offline: true };
  return { status: 'error', access: null };
}

export async function checkAppAccess(userId, storage = globalThis.localStorage, client = supabase) {
  let answer;
  try { answer = await client.rpc('gba_app_access'); } catch (error) { answer = { data: null, error }; }
  const decision = accessDecision(answer, readCachedAccess(storage, userId));
  if (!answer.error) rememberAccess(storage, userId, answer.data);
  return decision;
}

export const appAccessAdmin = (client = supabase) => ({
  list: async () => { const { data, error } = await client.rpc('gba_app_access_list'); if (error) throw error; return data || []; },
  grant: async (handle, app, reason) => { const { data, error } = await client.rpc('gba_app_access_grant', { p_handle: handle, p_app: app, p_reason: reason || '' }); if (error) throw error; return data; },
  suggest: async text => { const { data, error } = await client.rpc('gba_app_access_suggest', { p_query: text }); if (error) throw error; return data || []; },
  revoke: async (userId, app) => { const { error } = await client.rpc('gba_app_access_revoke', { p_user_id: userId, p_app: app }); if (error) throw error; },
});
