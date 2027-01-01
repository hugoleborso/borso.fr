import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { buildPlayedGame } from './games.test-utils';
import { buildImportedGame } from './imported-game.core';
import {
  listStoredGames,
  PlayedGameStoreUnavailableError,
  putStoredGames,
} from './played-game-store.adapter';

// @FollowsBlueprint test-pure-unit
describe('the store of played games', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hands back the games it was given', async () => {
    const factory = new IDBFactory();
    vi.stubGlobal('indexedDB', factory);
    const game = buildImportedGame('ab', buildPlayedGame());
    await putStoredGames([game]);
    await expect(listStoredGames()).resolves.toEqual([game]);
    const databases = await factory.databases();
    expect(databases.map((database) => database.name)).toEqual(['borsouvertures-games']);
  });

  it('names its own error and the operation', async () => {
    const failure = await listStoredGames().catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(PlayedGameStoreUnavailableError);
    expect(failure).toMatchObject({
      name: 'PlayedGameStoreUnavailableError',
      message: 'The browser store of played games failed to open.',
      tags: { operation: 'open' },
      cause: new Error('indexeddb-absent'),
    });
  });
});
