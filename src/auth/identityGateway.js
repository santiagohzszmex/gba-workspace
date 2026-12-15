import { supabase } from '../supabaseClient';
import { gbaIdLanguage, getLanguage } from '../workspace/i18n.mjs';
import { checkApproval, identityDeviceLabel, requestAccount, requestApproval, requestIdentity, requestRecoveryCard } from './identityRequest.mjs';

const endpoint = () => import.meta.env.VITE_GBA_ID_API_URL || '/api/gba-id';

async function keepSession(session) {
  const { data, error } = await supabase.auth.setSession(session);
  if (error || !data.session) throw Object.assign(Error('No pudimos guardar la sesión'), { sessionFailed: true });
  return data.session;
}

export async function authenticateGbaId(action, handle, pin, recovery = '', candidate = false, label = identityDeviceLabel()) {
  // Al crear la cuenta, el GBA ID guarda el idioma con el que se hizo el alta.
  const language = action === 'register' ? gbaIdLanguage(getLanguage()) : null;
  return keepSession(await requestIdentity(endpoint(), { action, handle, pin, recovery, candidate, label, ...(language ? { preferred_language: language } : {}) }));
}

export const gbaIdRecoveryCard = () => requestRecoveryCard(endpoint());

export const requestGbaIdApproval = (handle, pin, label = identityDeviceLabel()) => requestApproval(endpoint(), { handle, pin, label });

// Returns {pending: true} while waiting, or the saved session once another device approves.
export async function checkGbaIdApproval(approval) {
  const answer = await checkApproval(endpoint(), approval);
  return answer.pending ? answer : { session: await keepSession(answer.session) };
}

// Seguridad de la cuenta desde la app: usa la sesión que ya está abierta en este aparato.
export async function gbaIdAccount(action, fields = {}) {
  const { data } = await supabase.auth.getSession();
  return requestAccount(endpoint(), action, fields, { accessToken: data.session?.access_token || '' });
}
