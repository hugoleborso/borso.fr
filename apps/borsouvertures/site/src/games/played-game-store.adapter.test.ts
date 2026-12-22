import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { buildPlayedGame } from './games.test-utils';
import { buildImportedGame } from './imported-game.core';
import {
  listStoredGames,
  PlayedGameStoreUnavailableError,
  putStoredGames,
} from './played-game-store.adapter';

// @FollowsBlueprint test-pure-unit
describe('the store of played games', () => {
  it('hands back the games it was given', async () => {
    const factory = new IDBFactory();
    const game = buildImportedGame('ab', buildPlayedGame());
    await putStoredGames(factory, [game]);
    await expect(listStoredGames(factory)).resolves.toEqual([game]);
    const databases = await factory.databases();
    expect(databases.map((database) => database.name)).toEqual(['borsouvertures-games']);
  });

  it('names its own error and the operation', async () => {
    const failure = await listStoredGames(undefined).catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(PlayedGameStoreUnavailableError);
    expect(failure).toMatchObject({
      name: 'PlayedGameStoreUnavailableError',
      message: 'The browser store of played games failed to open.',
      tags: { operation: 'open' },
      cause: new Error('This browser has no IndexedDB'),
    });
  });
});
