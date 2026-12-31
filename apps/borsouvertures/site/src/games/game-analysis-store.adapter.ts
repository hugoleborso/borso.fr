import type { DatabaseFactoryLike } from '@borso/shared/persistence/browser/record-store';
import {
  type EventStoreDefinition,
  type EventStoreOperation,
  listStoredEvents,
  putStoredEvents,
} from '@/lib/event-store.adapter';
import type { GameAnalysis } from './played-game.types';
import { listValidAnalyses } from './stored-analysis.core';

export class GameAnalysisStoreUnavailableError extends Error {
  readonly tags: { operation: EventStoreOperation };

  constructor(operation: EventStoreOperation, cause: unknown) {
    super(`The browser store of game analyses failed to ${operation}.`, { cause });
    this.name = 'GameAnalysisStoreUnavailableError';
    this.tags = { operation };
  }
}

const GAME_ANALYSIS_STORE: EventStoreDefinition<GameAnalysis> = {
  databaseName: 'borsouvertures-game-analyses',
  storeName: 'game-analysis',
  listValid: listValidAnalyses,
  buildError: (operation, cause) => new GameAnalysisStoreUnavailableError(operation, cause),
};

// @FollowsBlueprint adapter-storage-keyed-by-record
export async function listStoredAnalyses(
  factory: DatabaseFactoryLike | undefined,
): Promise<GameAnalysis[]> {
  return await listStoredEvents(factory, GAME_ANALYSIS_STORE);
}

export async function putStoredAnalyses(
  factory: DatabaseFactoryLike | undefined,
  analyses: readonly GameAnalysis[],
): Promise<void> {
  await putStoredEvents(factory, GAME_ANALYSIS_STORE, analyses);
}
