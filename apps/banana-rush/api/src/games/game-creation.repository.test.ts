import { sendWithKeyLast } from '@borso/shared/persistence/database/key-taken-last.test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import { truncateAllTables } from '../../../test/database-utils';
import { getDatabase } from '../database/client';
import { runInWideEvent } from '../helpers/observability/wide-event.setup';
import { insertGameUnlessCodeTaken } from './game-creation.repository';

const LOBBY = {
  status: 'lobby',
  maxPlayers: 4,
  winningScore: 20,
  crateBananas: 5,
  currentRound: 1,
};

// @FollowsBlueprint test-back-e2e
describe('a game created unless its code is taken', () => {
  beforeEach(truncateAllTables);

  it('refuses the key inserted after insertGameUnlessCodeTaken', async () => {
    const send = sendWithKeyLast({
      database: getDatabase(),
      runInWideEvent,
      work: async () => await insertGameUnlessCodeTaken('ABCD', LOBBY),
    });

    await expect(send).rejects.toMatchObject({ cause: { code: 'KEY_TAKEN_LAST' } });
  });
});
