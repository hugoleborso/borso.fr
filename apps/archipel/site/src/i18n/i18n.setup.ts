import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadLanguage } from '../lib/device-profile.store';
import englishAccount from './en/account.json';
import englishCities from './en/cities.json';
import englishCommon from './en/common.json';
import englishGame from './en/game.json';
import englishGroups from './en/groups.json';
import englishHistory from './en/history.json';
import englishHome from './en/home.json';
import englishLobby from './en/lobby.json';
import englishLog from './en/log.json';
import englishReplay from './en/replay.json';
import englishRush from './en/rush.json';
import englishSea from './en/sea.json';
import frenchAccount from './fr/account.json';
import frenchCities from './fr/cities.json';
import frenchCommon from './fr/common.json';
import frenchGame from './fr/game.json';
import frenchGroups from './fr/groups.json';
import frenchHistory from './fr/history.json';
import frenchHome from './fr/home.json';
import frenchLobby from './fr/lobby.json';
import frenchLog from './fr/log.json';
import frenchReplay from './fr/replay.json';
import frenchRush from './fr/rush.json';
import frenchSea from './fr/sea.json';

const FRENCH = 'fr';
const COMMON_NAMESPACE = 'common';

// @FollowsBlueprint i18n-setup
void i18next.use(initReactI18next).init({
  resources: {
    en: {
      common: englishCommon,
      home: englishHome,
      lobby: englishLobby,
      game: englishGame,
      log: englishLog,
      rush: englishRush,
      sea: englishSea,
      cities: englishCities,
      account: englishAccount,
      history: englishHistory,
      groups: englishGroups,
      replay: englishReplay,
    },
    fr: {
      common: frenchCommon,
      home: frenchHome,
      lobby: frenchLobby,
      game: frenchGame,
      log: frenchLog,
      rush: frenchRush,
      sea: frenchSea,
      cities: frenchCities,
      account: frenchAccount,
      history: frenchHistory,
      groups: frenchGroups,
      replay: frenchReplay,
    },
  },
  defaultNS: COMMON_NAMESPACE,
  lng: loadLanguage(),
  fallbackLng: FRENCH,
  interpolation: { escapeValue: false },
  returnNull: false,
});

i18next.services.formatter?.add('lowercase', (value: unknown, language: string | undefined) =>
  String(value).toLocaleLowerCase(language),
);

function applyDocumentLanguage(language: string): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = language;
}

applyDocumentLanguage(i18next.language);
i18next.on('languageChanged', applyDocumentLanguage);
