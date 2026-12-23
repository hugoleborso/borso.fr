import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import frenchCommon from './fr/common.json';

const FRENCH = 'fr';
const COMMON_NAMESPACE = 'common';

// @FollowsBlueprint i18n-setup
void i18next.use(initReactI18next).init({
  resources: { fr: { common: frenchCommon } },
  defaultNS: COMMON_NAMESPACE,
  lng: FRENCH,
  fallbackLng: FRENCH,
  interpolation: { escapeValue: false },
  returnNull: false,
});

document.documentElement.lang = FRENCH;
