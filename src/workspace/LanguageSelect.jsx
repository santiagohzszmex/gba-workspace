import React, { useSyncExternalStore } from 'react';
import { chooseLanguage, getLanguage, LANGUAGES, subscribeLanguage, tr } from './i18n.mjs';

export function useWorkspaceLanguage() {
  return useSyncExternalStore(subscribeLanguage, getLanguage, getLanguage);
}

export default function LanguageSelect() {
  const language = useWorkspaceLanguage();
  return <label>{tr('Idioma de la aplicación')}
    <select value={language} onChange={event => chooseLanguage(event.target.value)}>
      {Object.entries(LANGUAGES).map(([id, item]) => <option key={id} value={id} lang={item.locale}>{item.label}</option>)}
    </select>
  </label>;
}
