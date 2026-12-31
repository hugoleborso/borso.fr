import { sql } from 'drizzle-orm';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  changeSchemaUnderEveryConnection,
  READ_AS_DSQL,
} from '@borso/shared/persistence/database/outdated-connections.test-utils';
import { getDatabase } from './client';

const READ_THE_DAY = `SELECT read_as_dsql() AS answer, DATE '2026-12-31' AS day`;
const CLOSE_THE_CONNECTION = 'SELECT read_as_dsql(), pg_terminate_backend(pg_backend_pid())';

// @FollowsBlueprint test-back-e2e
describe('a pool whose every connection missed a schema change (back-e2e)', () => {
  beforeEach(async () => {
    await changeSchemaUnderEveryConnection(getDatabase().$client);
  });

  it('answers a read, its date as the text Drizzle reads on every connection', async () => {
    const rows = await getDatabase().execute(sql.raw(READ_THE_DAY));
    expect(rows[0]).toEqual({ answer: 1, day: '2026-12-31' });
  });

  it('commits a transaction, run again whole', async () => {
    const rows = await getDatabase().transaction(
      async (transaction) => await transaction.execute(sql.raw(READ_AS_DSQL)),
    );
    expect(rows[0]).toEqual({ answer: 1 });
  });

  it('commits a transaction nested in another, both run again', async () => {
    const rows = await getDatabase().transaction(
      async (transaction) =>
        await transaction.transaction(
          async (nested) => await nested.execute(sql.raw(READ_AS_DSQL)),
        ),
    );
    expect(rows[0]).toEqual({ answer: 1 });
  });

  it('commits a transaction whose author sends the refused statement again', async () => {
    const rows = await getDatabase().transaction(async (transaction) => {
      const read = async () => await transaction.execute(sql.raw(READ_AS_DSQL));
      return await read().catch(read);
    });
    expect(rows[0]).toEqual({ answer: 1 });
  });

  it('hands a statement of a transaction with no reading the client would not hear refused', async () => {
    const offered: unknown[] = [];
    await getDatabase().$client.begin('read only', async (transaction) => {
      const statement = transaction.unsafe(READ_AS_DSQL);
      offered.push(
        // @ts-expect-error -- the pages of `cursor` hand a refusal to their reader alone
        statement.cursor,
        // @ts-expect-error -- the stream of `readable` hands a refusal to its reader alone
        statement.readable,
        // @ts-expect-error -- the stream of `writable` hands a refusal to its writer alone
        statement.writable,
        // @ts-expect-error -- the values of a statement can be awaited, and hold no `cursor`
        statement.values().cursor,
      );
    });
    expect(offered).toEqual([undefined, undefined, undefined, undefined]);
  });

  it('sends no statement of a transaction first awaited after its commit', async () => {
    const kept: PromiseLike<unknown>[] = [];
    await getDatabase().$client.begin('read only', async (transaction) => {
      kept.push(transaction.unsafe(READ_AS_DSQL));
    });
    await expect(Promise.all(kept)).rejects.toThrow('this transaction has ended');
  });

  it('starts no statement of a transaction that nobody awaits', async () => {
    const answer = await getDatabase().$client.begin('read only', async (transaction) => {
      void transaction.unsafe('not a statement');
      await new Promise((resolve) => setTimeout(resolve, 50));
      return 'committed';
    });
    expect(answer).toBe('committed');
  });

  it('fails only the request whose connection the database closes, and answers the next ones', async () => {
    const database = getDatabase();

    await expect(database.execute(sql.raw(CLOSE_THE_CONNECTION))).rejects.toThrow();
    await expect(
      database.transaction(
        async (transaction) => await transaction.execute(sql.raw(CLOSE_THE_CONNECTION)),
      ),
    ).rejects.toThrow();

    const next = await Promise.all(
      Array.from(
        { length: 2 * database.$client.options.max },
        async () => await database.execute(sql.raw(READ_AS_DSQL)),
      ),
    );
    expect(next.map(([row]) => row)).toEqual(next.map(() => ({ answer: 1 })));
  });
});

describe('a connection that fetches no array types (back-e2e)', () => {
  it('hands an array back as its text form, since nothing told it what an array is', async () => {
    const rows = await getDatabase().execute(sql.raw('SELECT ARRAY[1, 2] AS answer'));
    expect(rows[0]).toEqual({ answer: '{1,2}' });
  });
});
