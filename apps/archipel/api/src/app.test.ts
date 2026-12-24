import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createApp } from './app';
import { truncateAllTables } from '../../test/database-utils';
import {
  firstLegalAction,
  hostAGame,
  joinTheGame,
  play,
  readGameView,
  readSeatToken,
  startTheGame,
} from '../../test/game-utils';

const HEALTHY_STATUS = 200;

// @FollowsBlueprint test-back-e2e
describe('createApp', () => {
  it('answers the health route, so a deploy can tell the API is up', async () => {
    const response = await createApp().request('/api/health');

    expect(response.status).toBe(HEALTHY_STATUS);
    expect(await response.json()).toEqual({ ok: true });
  });
});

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
        'service.name': 'archipel-api',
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

  it('tells the game, the action and who played it, and no join code or seat token', async () => {
    const host = await hostAGame();
    const guest = await joinTheGame(host.code, 'Bob');
    const hostToken = readSeatToken(host);
    await startTheGame(host.code, hostToken);
    const views = await Promise.all(
      [hostToken, readSeatToken(guest)].map(async (token) => ({
        token,
        view: (await readGameView(host.code, token)).view,
      })),
    );
    const mover = views.find(({ view }) => view.legalActions.length > 0);
    if (mover === undefined) throw new Error('nobody can play');
    const action = firstLegalAction(mover.view);
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await play(host.code, mover.token, action, mover.view.revision);

    expect(readEvents(write)).toContainEqual(
      expect.objectContaining({
        'http.route': '/api/games/:code/actions',
        'game.map_seed': expect.anything(),
        'game.status': 'live',
        'game.seat_count': 2,
        'play.action': action.type,
        'play.actor': 'seat',
        'play.records_applied': 1,
        'play.revision_seen': mover.view.revision,
        outcome: 'success',
      }),
    );
    const line = JSON.stringify(readEvents(write));
    expect(line).not.toContain(host.code);
    expect(line).not.toContain(mover.token);
  });
});
