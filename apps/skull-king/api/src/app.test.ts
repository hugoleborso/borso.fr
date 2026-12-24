import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { truncateAllTables } from '../../test/database-utils';
import { createAGame, seatId, writeEntry } from '../../test/game-utils';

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
        'service.name': 'skull-king-api',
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

  it('tells the game, the round, the player and the fields an entry changed, and no name', async () => {
    const game = await createAGame();
    const playerId = seatId(game, 0);
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await writeEntry(game.joinCode, 1, playerId, { bid: 1 });

    expect(readEvents(write)).toContainEqual(
      expect.objectContaining({
        'game.id': expect.any(String),
        'game.phase': 'bidding',
        'game.players': 4,
        'entry.round': 1,
        'entry.player_id': playerId,
        'entry.changed': ['bid'],
        outcome: 'success',
      }),
    );
    const line = JSON.stringify(readEvents(write));
    expect(line).not.toContain(game.joinCode);
    expect(line).not.toContain('Hugo');
  });
});
