import { isSupportedLanguage, type SupportedLanguage } from './i18n.utils';

export const LANGUAGE_STORAGE_KEY = 'borsouvertures.language';

/**
 * @Blueprint injected-storage-slice
 * @BlueprintName Injected Storage Slice
 * @BlueprintUsage Use when a module reads or writes a browser storage API and its logic still has to be testable without a browser.
 * @BlueprintDescription Declares the two methods the module actually calls as its own interface, rather than depending on the whole `Storage` type, so a test passes a plain object over a `Map` and the app's `deviceStorage` satisfies it structurally. The caller passes `deviceStorage` from `@borso/shared/persistence/browser/browser-storage`, which already answers `null` and drops the write on a server render or a locked down browser, so the slice holds no `undefined` branch and no `try`.
 */
export interface LanguageStorage {
  getItem: (key: string) => string | null;
  setItem: (key: string, value: string) => void;
}

export function readSavedLanguage(storage: LanguageStorage): SupportedLanguage | null {
  const saved = storage.getItem(LANGUAGE_STORAGE_KEY);
  return isSupportedLanguage(saved) ? saved : null;
}

export function writeSavedLanguage(storage: LanguageStorage, language: SupportedLanguage): void {
  storage.setItem(LANGUAGE_STORAGE_KEY, language);
}
