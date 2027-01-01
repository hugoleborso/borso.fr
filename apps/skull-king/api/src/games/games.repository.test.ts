import { sendWithKeyLast } from '@borso/shared/persistence/database/key-taken-last.test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { truncateAllTables } from '../../../test/database-utils';
import { getDatabase } from '../database/client';
import { runInWideEvent } from '../helpers/observability/wide-event.setup';
import { insertGameUnlessCodeTaken, runInOneTransaction } from './games.repository';

const GAME = {
  joinCode: 'ABCD',
  phase: 'bidding',
  currentRound: 1,
  players: [{ name: 'Ann', seat: 0, icon: 'anchor', color: 'gold', accountId: null }],
  now: new Date('2027-01-01T10:00:00.000Z'),
} as const;

// @FollowsBlueprint test-back-e2e
describe('a game created unless its code is taken', () => {
  beforeEach(truncateAllTables);

  it('refuses the key inserted after insertGameUnlessCodeTaken', async () => {
    const send = sendWithKeyLast({
      database: getDatabase(),
      runInWideEvent,
      work: async () =>
        await runInOneTransaction(
          async (executor) => await insertGameUnlessCodeTaken(executor, GAME),
        ),
    });

    await expect(send).rejects.toMatchObject({ cause: { code: 'KEY_TAKEN_LAST' } });
  });
});
