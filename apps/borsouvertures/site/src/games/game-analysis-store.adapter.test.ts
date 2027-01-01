import { IDBFactory } from 'fake-indexeddb';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  GameAnalysisStoreUnavailableError,
  listStoredAnalyses,
  putStoredAnalyses,
} from './game-analysis-store.adapter';
import { buildAnalysis } from './games.test-utils';

// @FollowsBlueprint test-pure-unit
describe('the store of game analyses', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('hands back the analyses it was given', async () => {
    const factory = new IDBFactory();
    vi.stubGlobal('indexedDB', factory);
    await putStoredAnalyses([buildAnalysis()]);
    await expect(listStoredAnalyses()).resolves.toEqual([buildAnalysis()]);
    const databases = await factory.databases();
    expect(databases.map((database) => database.name)).toEqual(['borsouvertures-game-analyses']);
  });

  it('names its own error and the operation', async () => {
    const failure = await listStoredAnalyses().catch((error: unknown) => error);
    expect(failure).toBeInstanceOf(GameAnalysisStoreUnavailableError);
    expect(failure).toMatchObject({
      name: 'GameAnalysisStoreUnavailableError',
      message: 'The browser store of game analyses failed to open.',
      tags: { operation: 'open' },
      cause: new Error('indexeddb-absent'),
    });
  });
});
