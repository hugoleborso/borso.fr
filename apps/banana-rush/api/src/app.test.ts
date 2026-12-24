import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { truncateAllTables } from '../../test/database-utils';
import { bid, hostAGame, joinTheGame, request, startTheGame } from '../../test/game-utils';

describe('createApp — wide event', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('writes one wide event for a request through the composition root', async () => {
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await createApp().request('/api/health');

    const writtenEvents = write.mock.calls.map(([line]) => {
      const writtenEvent: unknown = JSON.parse(String(line));
      return writtenEvent;
    });
    expect(writtenEvents).toEqual([
      expect.objectContaining({
        'service.name': 'banana-rush-api',
        'event.kind': 'http',
        'http.route': '/api/health',
        'http.response.status_code': 200,
        outcome: 'success',
      }),
    ]);
  });
});

function readEvents(write: { readonly mock: { readonly calls: readonly unknown[][] } }): unknown[] {
  return write.mock.calls.map(([line]) => {
    const writtenEvent: unknown = JSON.parse(String(line));
    return writtenEvent;
  });
}

describe('createApp — business context of the wide event', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tells the round, the bid and the bids placed, and no join code or player', async () => {
    const host = await hostAGame();
    await joinTheGame(host.game.joinCode, 'Zoe', 'lemur');
    await startTheGame(host.game.joinCode, host.playerToken);
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await bid(host.game.joinCode, host.playerToken, 3);

    expect(readEvents(write)).toContainEqual(
      expect.objectContaining({
        'http.route': '/api/games/:code/bids',
        'game.status': 'playing',
        'game.round': 1,
        'game.players': 2,
        'bid.amount': 3,
        'bid.round': 1,
        outcome: 'success',
      }),
    );
    const line = JSON.stringify(readEvents(write));
    expect(line).not.toContain(host.game.joinCode);
    expect(line).not.toContain(host.playerId);
    expect(line).not.toContain(host.playerToken);
  });

  it('names the reason of a refusal', async () => {
    const host = await hostAGame();
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await request('POST', `/api/games/${host.game.joinCode}/bids`, {
      token: host.playerToken,
      body: { amount: 3 },
    });

    expect(readEvents(write)).toContainEqual(
      expect.objectContaining({
        'refusal.reason': expect.any(String),
        outcome: 'refused',
      }),
    );
  });
});
