export type Palette = 'day' | 'night';

export type ThemeChoice = 'auto' | Palette;

export const THEME_CHOICES: readonly ThemeChoice[] = ['auto', 'day', 'night'];

export const THEME_STORAGE_KEY = 'lastloop.theme';

export interface NightWindow {
  readonly sunsetAt: string;
  readonly sunriseAt: string;
}

export interface ThemeStorage {
  readonly getItem: (key: string) => string | null;
  readonly setItem: (key: string, value: string) => void;
  readonly removeItem: (key: string) => void;
}

const MILLISECONDS_PER_DAY = 86_400_000;

export function selectNightEnd(window: NightWindow): number {
  const sunset = Date.parse(window.sunsetAt);
  const sunrise = Date.parse(window.sunriseAt);
  const daysToNextSunrise = Math.max(0, Math.floor((sunset - sunrise) / MILLISECONDS_PER_DAY) + 1);
  return sunrise + daysToNextSunrise * MILLISECONDS_PER_DAY;
}

function isInsideNight(now: number, window: NightWindow): boolean {
  return now >= Date.parse(window.sunsetAt) && now < selectNightEnd(window);
}

// @FollowsBlueprint utils-pure-module
export function selectPalette(
  now: number,
  edition: NightWindow | null,
  override: Palette | null,
): Palette {
  if (override !== null) return override;
  if (edition === null) return 'day';
  return isInsideNight(now, edition) ? 'night' : 'day';
}

export function parseThemeChoice(candidate: string | null): ThemeChoice {
  return THEME_CHOICES.find((choice) => choice === candidate) ?? 'auto';
}

export function selectOverride(choice: ThemeChoice): Palette | null {
  return choice === 'auto' ? null : choice;
}

// @FollowsBlueprint injected-storage-slice
export function readSavedThemeChoice(storage: ThemeStorage): ThemeChoice {
  return parseThemeChoice(storage.getItem(THEME_STORAGE_KEY));
}

export function writeSavedThemeChoice(storage: ThemeStorage, choice: ThemeChoice): void {
  if (choice === 'auto') {
    storage.removeItem(THEME_STORAGE_KEY);
    return;
  }
  storage.setItem(THEME_STORAGE_KEY, choice);
}
