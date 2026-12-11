import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import type { QueryClient } from '@tanstack/react-query';
import { getCurrentTime, subscribeClock } from '../clock-store';
import { editionKeys } from '../lib/queries/editions';
import type { RaceEditionDto } from '../lib/race.types';
import {
  type NightWindow,
  type Palette,
  readSavedThemeChoice,
  selectOverride,
  selectPalette,
  type ThemeChoice,
  writeSavedThemeChoice,
} from './palette.utils';

type Listener = () => void;

interface CachedCurrentEdition {
  readonly edition: RaceEditionDto | null;
}

const THEME_COLOR_BY_PALETTE: Readonly<Record<Palette, string>> = {
  day: '#F0ECE2',
  night: '#141812',
};

const listeners = new Set<Listener>();
let choice: ThemeChoice = readSavedThemeChoice(deviceStorage);
let nightWindow: NightWindow | null = null;
let palette: Palette | null = null;

function notifyListeners(): void {
  for (const listener of listeners) listener();
}

function applyPalette(): void {
  const next = selectPalette(getCurrentTime(), nightWindow, selectOverride(choice));
  if (next === palette) return;
  palette = next;
  document.documentElement.dataset.theme = next;
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', THEME_COLOR_BY_PALETTE[next]);
}

function readNightWindow(queryClient: QueryClient): NightWindow | null {
  return queryClient.getQueryData<CachedCurrentEdition>(editionKeys.current())?.edition ?? null;
}

export function startThemeStore(queryClient: QueryClient): void {
  applyPalette();
  queryClient.getQueryCache().subscribe(() => {
    nightWindow = readNightWindow(queryClient);
    applyPalette();
  });
  subscribeClock(applyPalette);
}

// @FollowsBlueprint persisted-store-module
export function subscribeThemeChoice(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function readThemeChoice(): ThemeChoice {
  return choice;
}

export function readServerThemeChoice(): ThemeChoice {
  return 'auto';
}

export function chooseTheme(next: ThemeChoice): void {
  choice = next;
  writeSavedThemeChoice(deviceStorage, next);
  applyPalette();
  notifyListeners();
}
