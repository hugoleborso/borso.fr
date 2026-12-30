import { ApiError } from '@borso/shared/http/api-failure';
import { makeFixtureCache } from '@site/lib/game-cache.test-utils';
import { describe, expect, it } from 'vitest';
import { type GamePageFacts, selectGamePageStage } from './game-page.core';

const PLAYED = makeFixtureCache({ status: 'live' });
const LOBBY = makeFixtureCache({ status: 'lobby' });
const GONE = new ApiError(404, 'game-not-found');
const CUT = new ApiError(500, 'unexpected-failure');

function stageOf(game: GamePageFacts['game'], token: string | null = 'token') {
  return selectGamePageStage({ game, token, hasAnsweredInvitation: false });
}

// @FollowsBlueprint test-pure-unit
describe('selectGamePageStage', () => {
  it('waits for a game it has not read, and tells one it could not read from one that is gone', () => {
    expect(stageOf({ data: undefined, error: null })).toStrictEqual({ kind: 'loading' });
    expect(stageOf({ data: undefined, error: CUT })).toStrictEqual({ kind: 'unread' });
    expect(stageOf({ data: undefined, error: GONE })).toStrictEqual({ kind: 'missing' });
  });

  it('keeps the game through a failed refresh, until the server no longer knows it', () => {
    expect(stageOf({ data: PLAYED, error: CUT })).toStrictEqual({ kind: 'table', cache: PLAYED });
    expect(stageOf({ data: PLAYED, error: new Error('offline') }).kind).toBe('table');
    expect(stageOf({ data: PLAYED, error: GONE })).toStrictEqual({ kind: 'missing' });
  });

  it('opens the screen of each moment of the game', () => {
    const finished = makeFixtureCache({ status: 'finished' });
    expect(stageOf({ data: LOBBY, error: null })).toStrictEqual({ kind: 'lobby', cache: LOBBY });
    expect(stageOf({ data: PLAYED, error: null })).toStrictEqual({ kind: 'table', cache: PLAYED });
    expect(stageOf({ data: finished, error: null })).toStrictEqual({
      kind: 'victory',
      cache: finished,
    });
  });

  it('invites a stranger to the lobby until they answer, and to nothing else', () => {
    const lobby = { data: LOBBY, error: null };
    expect(stageOf(lobby, null)).toStrictEqual({ kind: 'invitation', cache: LOBBY });
    expect(
      selectGamePageStage({ game: lobby, token: null, hasAnsweredInvitation: true }).kind,
    ).toBe('lobby');
    expect(stageOf({ data: PLAYED, error: null }, null).kind).toBe('table');
  });
});
