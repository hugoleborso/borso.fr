import { useSyncExternalStore } from 'react';
import { deviceStorage } from '@borso/shared/persistence/browser/browser-storage';
import { useAppState } from '@/state/appState';
import type { GameImportProgress } from './game-import.types';
import {
  buildImportCursorKey,
  type ImportCursor,
  parseImportCursors,
  selectShownImport,
} from './import-cursor.core';
import type { GameSite } from './played-game.types';

const STORAGE_KEY = 'borsouvertures.game-import.v1';

type ImportProgressBySite = Readonly<Record<GameSite, GameImportProgress | null>>;

const store: { cursors: Record<string, ImportCursor>; progress: ImportProgressBySite } = {
  cursors: parseImportCursors(deviceStorage.getItem(STORAGE_KEY)),
  progress: { chesscom: null, lichess: null },
};
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readImportProgress(): ImportProgressBySite {
  return store.progress;
}

export function readImportCursor(site: GameSite, playerName: string): ImportCursor | undefined {
  return store.cursors[buildImportCursorKey(site, playerName)];
}

export function writeImportCursor(site: GameSite, playerName: string, cursor: ImportCursor): void {
  store.cursors = { ...store.cursors, [buildImportCursorKey(site, playerName)]: cursor };
  deviceStorage.setItem(STORAGE_KEY, JSON.stringify(store.cursors));
}

export function replaceImportProgress(site: GameSite, progress: GameImportProgress): void {
  store.progress = { ...store.progress, [site]: progress };
  for (const listener of listeners) listener();
}

// @FollowsBlueprint external-store-module
export function useGameImport(site: GameSite): GameImportProgress {
  const playerName = useAppState().playerNames[site];
  const progress = useSyncExternalStore(subscribe, readImportProgress)[site];
  return selectShownImport(progress, playerName, readImportCursor(site, playerName));
}
