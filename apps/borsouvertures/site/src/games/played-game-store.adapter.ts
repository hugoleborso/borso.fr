import type { DatabaseFactoryLike } from '@borso/shared/persistence/browser/record-store';
import {
  type EventStoreDefinition,
  type EventStoreOperation,
  listStoredEvents,
  putStoredEvents,
} from '@/lib/event-store.adapter';
import {
  type ImportedGame,
  listValidStoredGames,
  type StoredGame,
  toImportedGame,
  toStoredGame,
} from './imported-game.core';

export class PlayedGameStoreUnavailableError extends Error {
  readonly tags: { operation: EventStoreOperation };

  constructor(operation: EventStoreOperation, cause: unknown) {
    super(`The browser store of played games failed to ${operation}.`, { cause });
    this.name = 'PlayedGameStoreUnavailableError';
    this.tags = { operation };
  }
}

const PLAYED_GAME_STORE: EventStoreDefinition<StoredGame> = {
  databaseName: 'borsouvertures-games',
  storeName: 'played-game',
  listValid: listValidStoredGames,
  buildError: (operation, cause) => new PlayedGameStoreUnavailableError(operation, cause),
};

// @FollowsBlueprint adapter-storage-keyed-by-record
export async function listStoredGames(
  factory: DatabaseFactoryLike | undefined,
): Promise<ImportedGame[]> {
  const rows = await listStoredEvents(factory, PLAYED_GAME_STORE);
  return rows.map((row) => toImportedGame(row));
}

export async function putStoredGames(
  factory: DatabaseFactoryLike | undefined,
  games: readonly ImportedGame[],
): Promise<void> {
  await putStoredEvents(
    factory,
    PLAYED_GAME_STORE,
    games.map((game) => toStoredGame(game)),
  );
}
