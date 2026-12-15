import { supabase } from '../supabaseClient';
import { gbaIdAccount } from '../auth/identityGateway';
import { chooseLanguage, gbaIdLanguage, getLanguage, resolveLanguage } from './i18n.mjs';

// El idioma vive en el GBA ID: se elige al crear la cuenta y se cambia en Configuración. Al entrar, la app lo adopta.
// Si guardarlo falló (sin red), este aparato recuerda el cambio pendiente y lo vuelve a intentar en vez de pisarlo.
const PENDING = 'gba-id-language-pending';
const read = storage => { try { return storage?.getItem(PENDING) || null; } catch { return null; } };
const write = (storage, value) => { try { value ? storage?.setItem(PENDING, value) : storage?.removeItem(PENDING); } catch { /* Sin almacenamiento. */ } };
const local = () => { try { return globalThis.localStorage; } catch { return null; } };

export async function saveAccountLanguage(value, { save = fields => gbaIdAccount('set_language', fields), storage = local() } = {}) {
  const language = gbaIdLanguage(value);
  if (!language) return false;
  write(storage, language);
  try { await save({ preferred_language: language }); write(storage, null); return true; }
  catch { return false; }
}

export async function adoptAccountLanguage({ client = supabase, save, storage = local(), choose = chooseLanguage } = {}) {
  const pending = read(storage);
  if (pending) { await saveAccountLanguage(pending, { save, storage }); return resolveLanguage(pending); }
  try {
    const { data } = await client.auth.getUser();
    const language = resolveLanguage(data?.user?.user_metadata?.preferred_language);
    if (language && language !== getLanguage()) choose(language);
    return language;
  } catch { return null; }
}

/** Cambiar el idioma desde Configuración: se ve al instante y se guarda en el GBA ID. */
export function changeAccountLanguage(value, options) {
  chooseLanguage(value);
  return saveAccountLanguage(value, options);
}
