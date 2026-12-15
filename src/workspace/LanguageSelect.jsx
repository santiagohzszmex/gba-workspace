import React, { useSyncExternalStore } from 'react';
import { chooseLanguage, getLanguage, LANGUAGES, subscribeLanguage, tr } from './i18n.mjs';

export function useWorkspaceLanguage() {
  return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}

// Sólo en Configuración: con `account`, el cambio también se guarda en el GBA ID.
export default function LanguageSelect({ account = false }) {
  const language = useWorkspaceLanguage();
  const change = value => {
    chooseLanguage(value);
    if (account) import('./accountLanguage').then(m => m.saveAccountLanguage(value)).catch(() => {});
  };
  return <label>{tr('Idioma de la aplicación')}
    <select value={language} onChange={event => change(event.target.value)}>
      {Object.entries(LANGUAGES).map(([id, item]) => <option key={id} value={id} lang={item.locale}>{item.label}</option>)}
    </select>
  </label>;
}
