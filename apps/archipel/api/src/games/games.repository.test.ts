import { sendWithKeyLast } from '@borso/shared/persistence/database/key-taken-last.test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { makeSettings } from '@domain/rules/game-fixture.test-utils';
import { truncateAllTables } from '../../../test/database-utils';
import { getDatabase } from '../database/client';
import { runInWideEvent } from '../helpers/observability/wide-event.setup';
import { findGame, insertGameUnlessCodeTaken } from './games.repository';

const GAME = {
  code: 'ABCD',
  settings: makeSettings({ rushClockSeconds: 30 }),
  snapshot: '{}',
  hostSeat: 0,
  groupId: null,
  createdAt: new Date('2027-01-01T10:00:00.000Z'),
} as const;

// @FollowsBlueprint test-back-e2e
describe('a game looked for, then created unless its code is taken', () => {
  beforeEach(truncateAllTables);

  it('refuses the key inserted after findGame and insertGameUnlessCodeTaken', async () => {
    const send = sendWithKeyLast({
      database: getDatabase(),
      runInWideEvent,
      work: async () => {
        if ((await findGame(getDatabase(), GAME.code)) !== null) return;
        await insertGameUnlessCodeTaken(getDatabase(), GAME);
      },
    });

    await expect(send).rejects.toMatchObject({ cause: { code: 'KEY_TAKEN_LAST' } });
  });
});
