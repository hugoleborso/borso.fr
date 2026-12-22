import { useSyncExternalStore } from 'react';
import type { EventLogMerge } from '@/lib/event-log.store';
import { readPlayerNames, useAppState } from '@/state/appState';
import { createGameRecordStore } from './game-record.store';
import { buildImportedGame, countGamesOfPlayer, selectPlayedGames } from './imported-game.core';
import type { GameSite, PlayedGame } from './played-game.types';
import { listStoredGames, putStoredGames } from './played-game-store.adapter';
import { createSnapshotReader } from './snapshot-reader.utils';

const importedGames = createGameRecordStore({ list: listStoredGames, put: putStoredGames });

const readSnapshot = createSnapshotReader(selectPlayedGames);

export const readPlayedGamesRequest = importedGames.readRequest;

export function readPlayedGames(): readonly PlayedGame[] {
  return readSnapshot(importedGames.read(), readPlayerNames());
}

export async function keepPlayedGames(
  playerName: string,
  games: readonly PlayedGame[],
): Promise<EventLogMerge> {
  return await importedGames.keep(games.map((game) => buildImportedGame(playerName, game)));
}

export function countStoredGames(site: GameSite, playerName: string): number {
  return countGamesOfPlayer(importedGames.read(), site, playerName);
}

export function hasStoredGames(site: GameSite, playerName: string): boolean {
  return countStoredGames(site, playerName) > 0;
}

// @FollowsBlueprint external-store-module
export function usePlayedGames(): readonly PlayedGame[] {
  useAppState();
  return useSyncExternalStore(importedGames.subscribe, readPlayedGames);
}
