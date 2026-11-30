import { type Locale, SUPPORTED_LOCALES } from './i18n.utils';

export const LOCALE_STORAGE_KEY = 'banana-rush.locale';

export interface LocaleStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

// @FollowsBlueprint injected-storage-slice
export function readPersistedLocale(storage: LocaleStorage): Locale | null {
  const stored = storage.getItem(LOCALE_STORAGE_KEY);
  return SUPPORTED_LOCALES.find((locale) => locale === stored) ?? null;
}

export function persistLocale(storage: LocaleStorage, locale: Locale): void {
  storage.setItem(LOCALE_STORAGE_KEY, locale);
}
