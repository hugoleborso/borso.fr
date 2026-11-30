/** @DependsOnExternal browser-local-storage */

import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import en from './en.json';
import fr from './fr.json';
import { DEFAULT_LOCALE, detectInitialLocale, type Locale } from './i18n.utils';
import { persistLocale, readPersistedLocale } from './locale-storage.utils';

const persistedLocale = readPersistedLocale(deviceStorage);
const initialLocale =
  persistedLocale ??
  detectInitialLocale(typeof navigator === 'undefined' ? undefined : navigator.language);

// @FollowsBlueprint i18n-setup
void i18next.use(initReactI18next).init({
  resources: {
    en: { translation: en },
    fr: { translation: fr },
  },
  lng: initialLocale,
  fallbackLng: DEFAULT_LOCALE,
  interpolation: { escapeValue: false },
  returnNull: false,
});

function applyDocumentLanguage(language: string): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = language;
}

applyDocumentLanguage(i18next.language);
i18next.on('languageChanged', applyDocumentLanguage);

export async function switchLocale(locale: Locale): Promise<void> {
  persistLocale(deviceStorage, locale);
  await i18next.changeLanguage(locale);
}

export { i18next };
