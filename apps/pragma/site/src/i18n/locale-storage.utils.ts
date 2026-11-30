import { SUPPORTED_LOCALES, type SupportedLocale } from './i18n.utils';

export const LOCALE_STORAGE_KEY = 'pragma.locale';

export interface LocaleStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

function isSupportedLocale(candidate: string | null): candidate is SupportedLocale {
  return SUPPORTED_LOCALES.some((supported) => supported === candidate);
}

// @FollowsBlueprint injected-storage-slice
export function readPersistedLocale(storage: LocaleStorage): SupportedLocale | null {
  const stored = storage.getItem(LOCALE_STORAGE_KEY);
  if (!isSupportedLocale(stored)) return null;
  return stored;
}

export function writePersistedLocale(storage: LocaleStorage, locale: SupportedLocale): void {
  storage.setItem(LOCALE_STORAGE_KEY, locale);
}
