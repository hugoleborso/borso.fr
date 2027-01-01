/**
 * @vitest-environment node
 */

import { count, eq, inArray, sql } from 'drizzle-orm';
import { index, pgTable, primaryKey, text, unique, uniqueIndex } from 'drizzle-orm/pg-core';
import { drizzle } from 'drizzle-orm/postgres-js';
import type { Sql } from 'postgres';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deliverWebPush } from '../../notifications/web-push.adapter';
import {
  buildWideEventRun,
  measureOutboundCall,
  measureOutboundRead,
} from '../../observability/wide-event.adapter';
import { buildUniqueKeys, takingKeysFirst } from './key-order.adapter';

const receiptTable = pgTable('receipt', { key: text('key').primaryKey(), answer: text('answer') });
const noticeTable = pgTable('notice', {
  id: text('id').primaryKey(),
  reference: text('reference').unique(),
  answer: text('answer'),
});
const bonusTable = pgTable('bonus', { id: text('id'), game: text('game') });
const schema = { receiptTable, noticeTable, bonusTable, NOT_A_TABLE: 1 };

const KEY = 'session:a7988f';
const REFUSED = { code: 'KEY_TAKEN_LAST' };

interface FakeAnswer {
  readonly rows: readonly (readonly unknown[])[];
  readonly count: number;
}

const NOTHING: FakeAnswer = { rows: [], count: 0 };
const ONE_ROW_WRITTEN: FakeAnswer = { rows: [[KEY]], count: 1 };

function isWork(given: unknown): given is (opened: object) => Promise<unknown> {
  return typeof given === 'function';
}

function isPostgresClient(client: unknown): client is Sql {
  return typeof client === 'object' && client !== null;
}

function openDatabase(
  answer: (statement: string) => FakeAnswer = (statement) =>
    statement.startsWith('select') ? NOTHING : ONE_ROW_WRITTEN,
) {
  const sent: string[] = [];
  const cancel = vi.fn();
  const unsafe = (statement: string) => {
    const run = async () => {
      sent.push(statement.split(' ').slice(0, 3).join(' '));
      const { rows, count: written } = await Promise.resolve(answer(statement));
      return Object.assign([...rows], { count: written });
    };
    return {
      // eslint-disable-next-line unicorn/no-thenable -- postgres.js statements are thenables that start once awaited
      then: (onFulfilled: never, onRejected: never) => run().then(onFulfilled, onRejected),
      values: run,
      cancel,
    };
  };
  const transaction = {
    unsafe,
    savepoint: async (work: (nested: object) => Promise<unknown>) => await work(transaction),
  };
  const client: unknown = {
    options: { parsers: {}, serializers: {} },
    unsafe,
    begin: async (...given: readonly unknown[]) => {
      const work = given.at(-1);
      if (isWork(work)) await work(transaction);
    },
  };
  if (!isPostgresClient(client)) throw new Error('the fake client is not an object');
  const judged = takingKeysFirst(client, buildUniqueKeys(schema));
  return { database: drizzle(judged, { schema }), client: judged, sent, cancel };
}

type FakeDatabase = ReturnType<typeof openDatabase>['database'];
type Executor = Pick<FakeDatabase, 'insert' | 'select' | 'update'>;
type Ways = Readonly<Record<string, (database: FakeDatabase) => Promise<unknown>>>;

const runInWideEvent = buildWideEventRun({ serviceName: 'an-api', recordOnSpan: vi.fn() });

async function answerRequest<Answer>(work: () => Promise<Answer>): Promise<Answer> {
  return await runInWideEvent({ 'event.kind': 'http' }, work);
}

async function findReceipt(database: Executor) {
  const [row] = await database.select().from(receiptTable).where(eq(receiptTable.key, KEY));
  return row ?? null;
}

async function insertBonus(database: Executor): Promise<void> {
  await database.insert(bonusTable).values({ id: 'bonus-1', game: 'game-1' });
}

async function insertReceipt(database: Executor): Promise<void> {
  await database.insert(receiptTable).values({ key: KEY, answer: 'done' });
}

async function didTakeReceipt(database: Executor): Promise<boolean> {
  const taken = await database
    .insert(receiptTable)
    .values({ key: KEY })
    .onConflictDoNothing()
    .returning({ key: receiptTable.key });
  return taken.length > 0;
}

async function callOutside(): Promise<void> {
  await Promise.resolve();
}

const KEYS_TAKEN_LAST: Ways = {
  'the answer returned from an if': async (database) => {
    const stored = await findReceipt(database);
    if (stored !== null) return stored.answer;
    await insertBonus(database);
    await insertReceipt(database);
    return null;
  },
  'the answer destructured before its return': async (database) => {
    const stored = await findReceipt(database);
    if (stored !== null) {
      const { answer } = stored;
      return answer;
    }
    await insertBonus(database);
    await insertReceipt(database);
    return null;
  },
  'the row destructured as it is read': async (database) => {
    const { answer } = (await findReceipt(database)) ?? { answer: null };
    if (answer !== null) return answer;
    await insertBonus(database);
    await insertReceipt(database);
    return null;
  },
  'a ternary instead of an if': async (database) => {
    const grant = async () => {
      await insertBonus(database);
      await insertReceipt(database);
      return null;
    };
    const stored = await findReceipt(database);
    return stored === null ? await grant() : stored.answer;
  },
  'one repository function that owns its transaction': async (database) =>
    await database.transaction(async (executor) => {
      const [stored] = await executor.select().from(receiptTable).where(eq(receiptTable.key, KEY));
      if (stored !== undefined) return stored.answer;
      await insertBonus(executor);
      await insertReceipt(executor);
      return null;
    }),
  'the key under unique beside an id': async (database) => {
    await database.select().from(noticeTable).where(eq(noticeTable.reference, KEY));
    await insertBonus(database);
    await database.insert(noticeTable).values({ id: 'notice-1', reference: KEY });
  },
  'the relational query of Drizzle': async (database) => {
    await database.query.receiptTable.findFirst({ where: eq(receiptTable.key, KEY) });
    await insertBonus(database);
    await insertReceipt(database);
  },
  'the key inserted in SQL written by hand': async (database) => {
    await database.execute(sql`select answer from receipt where key = ${KEY}`);
    await database.execute(sql`update bonus set game = 'game-2'`);
    await database.execute(sql`insert into receipt (answer, key) values ('done', ${KEY})`);
  },
  'the refusal of the key ignored': async (database) => {
    await findReceipt(database);
    await insertBonus(database);
    await database.insert(receiptTable).values({ key: KEY }).onConflictDoNothing();
  },
  'the refusal of the key read after the work': async (database) => {
    await findReceipt(database);
    await insertBonus(database);
    await didTakeReceipt(database);
  },
  'the key read before the transaction that does the work': async (database) => {
    await findReceipt(database);
    await database.transaction(async (executor) => {
      await insertBonus(executor);
      await insertReceipt(executor);
    });
  },
  'the work committed by an earlier transaction': async (database) => {
    await findReceipt(database);
    await database.transaction(insertBonus);
    await insertReceipt(database);
  },
  'the work done in a nested transaction': async (database) => {
    await database.transaction(async (executor) => {
      await findReceipt(executor);
      await executor.transaction(insertBonus);
      await insertReceipt(executor);
    });
  },
  'a notification sent before the key is inserted': async (database) => {
    await findReceipt(database);
    await measureOutboundCall('push', callOutside);
    await insertReceipt(database);
  },
  'a web push its application measures nowhere': async (database) => {
    await findReceipt(database);
    await deliverWebPush({ endpoint: 'https://push.example/a', p256dh: 'p', auth: 'a' }, '{}', {
      vapidKeys: { publicKey: 'public', privateKey: 'private' },
      subject: 'https://app.example',
      sender: async () => await Promise.resolve({ statusCode: 201, body: '', headers: {} }),
    });
    await insertReceipt(database);
  },
  'a notification sent by a transaction that failed': async (database) => {
    await findReceipt(database);
    const failing = database.transaction(async () => {
      await measureOutboundCall('push', callOutside);
      throw new Error('the work failed');
    });
    await failing.catch(() => undefined);
    await insertReceipt(database);
  },
};

const KEYS_TAKEN_FIRST: Ways = {
  'a key inserted before the work': async (database) => {
    await findReceipt(database);
    await database.transaction(async (executor) => {
      await didTakeReceipt(executor);
      await insertBonus(executor);
      await executor.update(receiptTable).set({ answer: 'done' });
    });
  },
  'a row looked for, then inserted under a key taken meanwhile': async (database) => {
    await database.select().from(noticeTable).where(eq(noticeTable.reference, KEY));
    await didTakeReceipt(database);
    await insertBonus(database);
    await database.insert(noticeTable).values({ id: 'notice-1', reference: KEY });
  },
  'a transaction run again after a refused commit': async (database) => {
    await findReceipt(database);
    const refused = database.transaction(async (executor) => {
      await insertBonus(executor);
      throw new Error('change conflicts with another transaction (OC000)');
    });
    await refused.catch(() => undefined);
    await insertReceipt(database);
  },
  'a page read elsewhere before the row is inserted': async (database) => {
    await findReceipt(database);
    await measureOutboundRead('deezer', callOutside);
    await insertReceipt(database);
  },
  'several rows looked for together, each inserted before its work': async (database) => {
    await database
      .select()
      .from(receiptTable)
      .where(inArray(receiptTable.key, [KEY, 'second']));
    await insertReceipt(database);
    await insertBonus(database);
    await database.insert(receiptTable).values({ key: 'second' });
  },
};

const KEYS_THE_CLIENT_CANNOT_TELL: Ways = {
  'a first write under on conflict do nothing, in another table than the key': async (database) => {
    await findReceipt(database);
    await database
      .insert(bonusTable)
      .values({ id: 'bonus-1', game: 'game-1' })
      .onConflictDoNothing()
      .returning({ id: bonusTable.id });
    await insertReceipt(database);
  },
  'a key inserted last that nobody looked for': async (database) => {
    await insertBonus(database);
    await insertReceipt(database);
  },
  'a key column the schema does not declare unique': async (database) => {
    await database.select().from(receiptTable).where(eq(receiptTable.answer, KEY));
    await insertBonus(database);
    await database.insert(receiptTable).values({ key: 'receipt-1', answer: KEY });
  },
};

beforeEach(() => {
  vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
});

afterEach(() => {
  vi.restoreAllMocks();
});

// @FollowsBlueprint test-node-adapter
describe('the database client', () => {
  it.each(Object.entries(KEYS_TAKEN_LAST))('refuses on one send %s', async (_way, run) => {
    const { database } = openDatabase();

    await expect(answerRequest(async () => await run(database))).rejects.toMatchObject({
      cause: REFUSED,
    });
  });

  it.each(Object.entries(KEYS_TAKEN_FIRST))('accepts %s', async (_way, run) => {
    const { database } = openDatabase();

    await expect(answerRequest(async () => await run(database))).resolves.toBeUndefined();
  });

  it.each(Object.entries(KEYS_THE_CLIENT_CANNOT_TELL))('lets through %s', async (_way, run) => {
    const { database } = openDatabase();

    await expect(answerRequest(async () => await run(database))).resolves.toBeUndefined();
  });

  it('refuses a key the count of its rows said was free', async () => {
    const { database } = openDatabase((statement) =>
      statement.startsWith('select') ? { rows: [['0']], count: 1 } : ONE_ROW_WRITTEN,
    );
    const grant = async () => {
      await database.select({ held: count() }).from(receiptTable).where(eq(receiptTable.key, KEY));
      await insertBonus(database);
      await insertReceipt(database);
    };

    await expect(answerRequest(grant)).rejects.toMatchObject({ cause: REFUSED });
  });

  it.each([
    ['', insertReceipt],
    [' and its returned row', didTakeReceipt],
  ])('sends nothing for the insert%s it refuses', async (_answer, insertLast) => {
    const { database, sent } = openDatabase();
    const grant = async () => {
      await findReceipt(database);
      await insertBonus(database);
      await insertLast(database);
    };

    await expect(answerRequest(grant)).rejects.toThrow();

    expect(sent).toEqual(['select "key", "answer"', 'insert into "bonus"']);
  });

  it('keeps apart what two requests did', async () => {
    const { database } = openDatabase();

    await answerRequest(async () => {
      await findReceipt(database);
      await insertBonus(database);
    });

    await expect(answerRequest(async () => await insertReceipt(database))).resolves.toBeUndefined();
  });

  it('judges a transaction alone outside any request', async () => {
    const { database } = openDatabase();
    await findReceipt(database);
    const grant = database.transaction(async (executor) => {
      await findReceipt(executor);
      await insertBonus(executor);
      await insertReceipt(executor);
    });

    await expect(grant).rejects.toMatchObject({ cause: REFUSED });
  });

  it('still cancels a statement, and hands out the rest of the client', async () => {
    const { client, cancel } = openDatabase();

    await client.begin('', async (transaction) => {
      transaction.unsafe('select 1').cancel();
      await Promise.resolve();
    });

    expect(cancel).toHaveBeenCalledOnce();
    expect(client.options).toHaveProperty('parsers');
  });
});

describe('the unique keys of a schema', () => {
  it('names each primary key, unique column, unique constraint and unique index', () => {
    const seatTable = pgTable(
      'seat',
      { game: text('game'), place: text('place_index'), token: text('token'), name: text('name') },
      (table) => [
        primaryKey({ columns: [table.game, table.place] }),
        unique().on(table.game, table.name),
        uniqueIndex('seat_token').on(table.token),
        uniqueIndex('seat_lower_name').on(sql`lower(${table.name})`),
        index('seat_name').on(table.name),
      ],
    );

    expect(buildUniqueKeys({ seatTable, noticeTable, NOT_A_TABLE: 1 })).toEqual(
      new Map([
        ['seat', [['game', 'place_index'], ['game', 'name'], ['token'], ['']]],
        ['notice', [['id'], ['reference']]],
      ]),
    );
  });
});
