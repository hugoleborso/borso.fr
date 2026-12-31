/**
 * @vitest-environment node
 */

import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  changeSchemaUnderEveryConnection,
  READ_AS_DSQL,
} from '@borso/shared/persistence/database/outdated-connections.test-utils';
import { getDatabase } from './client';

// @FollowsBlueprint test-back-e2e
describe('a pool whose every connection missed a schema change (back-e2e)', () => {
  beforeEach(async () => {
    await changeSchemaUnderEveryConnection(getDatabase().$client);
  });

  it('answers a read', async () => {
    const rows = await getDatabase().execute(sql.raw(READ_AS_DSQL));
    expect(rows[0]).toEqual({ answer: 1 });
  });

  it('commits a transaction, run again whole', async () => {
    const rows = await getDatabase().transaction(
      async (transaction) => await transaction.execute(sql.raw(READ_AS_DSQL)),
    );
    expect(rows[0]).toEqual({ answer: 1 });
  });
});
