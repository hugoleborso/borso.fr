import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import englishCommon from './en/common.json';
import frenchCommon from './fr/common.json';

const FRENCH = 'fr';
const COMMON_NAMESPACE = 'common';

// @FollowsBlueprint i18n-setup
void i18next.use(initReactI18next).init({
  resources: {
    en: { [COMMON_NAMESPACE]: englishCommon },
    fr: { [COMMON_NAMESPACE]: frenchCommon },
  },
  defaultNS: COMMON_NAMESPACE,
  lng: FRENCH,
  fallbackLng: FRENCH,
  interpolation: { escapeValue: false },
  returnNull: false,
});

function applyDocumentLanguage(language: string): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = language;
}

applyDocumentLanguage(i18next.language);
i18next.on('languageChanged', applyDocumentLanguage);
