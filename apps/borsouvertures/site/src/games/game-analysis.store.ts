import { useSyncExternalStore } from 'react';
import { IDLE_ANALYSIS_PROGRESS } from './game-analyser.utils';
import type { GameAnalysisProgress } from './game-analysis.types';

const store: { progress: GameAnalysisProgress } = { progress: IDLE_ANALYSIS_PROGRESS };
const listeners = new Set<() => void>();

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function readProgress(): GameAnalysisProgress {
  return store.progress;
}

export function replaceAnalysisProgress(progress: GameAnalysisProgress): void {
  store.progress = progress;
  for (const listener of listeners) listener();
}

// @FollowsBlueprint external-store-module
export function useGameAnalysisProgress(): GameAnalysisProgress {
  return useSyncExternalStore(subscribe, readProgress);
}
