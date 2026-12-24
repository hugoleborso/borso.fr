import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { jsonRequest, signInForCookie, writeOperatorCredential } from '../../test/auth-utils';
import { truncateAllTables } from '../../test/database-utils';
import { createApp } from './app';

function readEvents(write: { readonly mock: { readonly calls: readonly unknown[][] } }): unknown[] {
  return write.mock.calls.map(([line]) => {
    const writtenEvent: unknown = JSON.parse(String(line));
    return writtenEvent;
  });
}

// @FollowsBlueprint test-back-e2e
describe('createApp — business context of the wide event', () => {
  beforeEach(async () => {
    await truncateAllTables();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tells how many reviewed cards were pushed and acknowledged, and no session', async () => {
    await writeOperatorCredential();
    const app = createApp();
    const cookie = await signInForCookie(app);
    const write = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await jsonRequest(app, 'POST', '/api/review-events', {
      cookie,
      body: {
        events: [
          {
            id: '7d3c1b2a-0000-4000-8000-000000000001',
            cardId:
              'move:albin-countergambit:rnbqkbnr/pppppppp/8/8/3P4/8/PPP1PPPP/RNBQKBNR b KQkq -',
            outcome: 'recalled',
            reviewedAt: '2026-11-13T09:00:00.000Z',
            calendarDay: '2026-11-13',
            deviceId: '5a5a5a5a-0000-4000-8000-00000000d0d0',
            receivedAt: null,
          },
        ],
      },
    });

    expect(readEvents(write)).toContainEqual(
      expect.objectContaining({
        'http.route': '/api/review-events',
        'review_events.pushed': 1,
        'review_events.acknowledged': 1,
        outcome: 'success',
      }),
    );
    expect(JSON.stringify(readEvents(write))).not.toContain(cookie);
  });
});
