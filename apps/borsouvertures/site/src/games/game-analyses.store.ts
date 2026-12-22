import { useSyncExternalStore } from 'react';
import { createGameRecordStore } from './game-record.store';
import { listStoredAnalyses, putStoredAnalyses } from './game-analysis-store.adapter';
import type { GameAnalysis } from './played-game.types';

const gameAnalyses = createGameRecordStore({ list: listStoredAnalyses, put: putStoredAnalyses });

export const readGameAnalysesRequest = gameAnalyses.readRequest;
export const readGameAnalyses = gameAnalyses.read;
export const keepGameAnalyses = gameAnalyses.keep;

// @FollowsBlueprint external-store-module
export function useGameAnalyses(): readonly GameAnalysis[] {
  return useSyncExternalStore(gameAnalyses.subscribe, readGameAnalyses);
}
