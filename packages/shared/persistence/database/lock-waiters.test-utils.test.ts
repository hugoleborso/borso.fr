import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createLockHelpers,
  holdWritesToTable,
  type LockingDatabase,
  type StatementRunner,
  waitForLockWaiters,
} from './lock-waiters.test-utils';

const POLL_MILLISECONDS = 10;
const DEADLINE_MILLISECONDS = 10_000;
const POLLS_UNTIL_DEADLINE = DEADLINE_MILLISECONDS / POLL_MILLISECONDS + 1;
const PAST_DEADLINE_MILLISECONDS = DEADLINE_MILLISECONDS + POLL_MILLISECONDS;

interface FakeDatabase extends LockingDatabase<StatementRunner> {
  readonly events: string[];
}

function waiting(count: number | string): unknown[] {
  return [{ waiting: count }];
}

function fakeDatabase(answers: readonly unknown[]): FakeDatabase {
  const events: string[] = [];
  const remaining = [...answers];
  const transaction: StatementRunner = {
    execute: async (statement) => {
      events.push(statement);
      return await Promise.resolve([]);
    },
  };
  return {
    events,
    execute: async (statement) => {
      events.push(statement.includes('pg_stat_activity') ? 'count' : statement);
      return await Promise.resolve(remaining.length > 1 ? remaining.shift() : remaining[0]);
    },
    transaction: async (work) => {
      events.push('begin');
      const committed = await work(transaction);
      events.push('commit');
      return committed;
    },
  };
}

function holdNamed(name: string): (transaction: StatementRunner) => Promise<unknown> {
  return async (transaction) => await transaction.execute(name);
}

async function settlementAfter(work: Promise<unknown>, milliseconds: number): Promise<unknown> {
  const settlement = work.then(
    () => 'resolved',
    (error: unknown) => error,
  );
  await vi.advanceTimersByTimeAsync(milliseconds);
  return await settlement;
}

function countingFor(polls: number, then: number): unknown[] {
  return [...Array.from({ length: polls }, () => waiting(0)), waiting(then)];
}

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  vi.useRealTimers();
});

// @FollowsBlueprint test-pure-unit
describe('waitForLockWaiters', () => {
  it('returns at once when enough sessions already wait on a lock', async () => {
    const database = fakeDatabase([waiting('2')]);

    await waitForLockWaiters(database, 2);

    expect(database.events).toEqual(['count']);
  });

  it('counts the sessions of this database that wait on a lock', async () => {
    const statements: string[] = [];
    const database: StatementRunner = {
      execute: async (statement) => {
        statements.push(statement);
        return await Promise.resolve(waiting(1));
      },
    };

    await waitForLockWaiters(database, 1);

    expect(statements).toEqual([
      expect.stringMatching(
        /^SELECT count\(\*\) AS waiting FROM pg_stat_activity\s+WHERE datname = current_database\(\) AND wait_event_type = 'Lock'$/u,
      ),
    ]);
  });

  it('polls until the expected number of writers wait', async () => {
    const database = fakeDatabase([waiting(0), waiting(1), waiting(2)]);

    const waited = waitForLockWaiters(database, 2);
    await vi.advanceTimersByTimeAsync(POLL_MILLISECONDS * 2);
    await waited;

    expect(database.events).toEqual(['count', 'count', 'count']);
  });

  it('reads an empty answer as no waiter', async () => {
    await waitForLockWaiters(fakeDatabase([[]]), 0);

    const waited = waitForLockWaiters(fakeDatabase([[]]), 1);

    expect(await settlementAfter(waited, PAST_DEADLINE_MILLISECONDS)).toBeInstanceOf(Error);
  });

  it('names what was held once the deadline passes with too few waiters', async () => {
    const waited = waitForLockWaiters(fakeDatabase([waiting(1)]), 2, 'table "bid"');

    expect(await settlementAfter(waited, PAST_DEADLINE_MILLISECONDS)).toEqual(
      new Error(
        'fewer than 2 writers ever waited on table "bid": check that the write under test touches it',
      ),
    );
  });

  it('names an unnamed hold the held lock', async () => {
    const waited = waitForLockWaiters(fakeDatabase([waiting(0)]), 1);

    expect(await settlementAfter(waited, PAST_DEADLINE_MILLISECONDS)).toEqual(
      new Error(
        'fewer than 1 writers ever waited on the held lock: check that the write under test touches it',
      ),
    );
  });

  it('still polls at the deadline itself and gives up only after it', async () => {
    const database = fakeDatabase(countingFor(POLLS_UNTIL_DEADLINE, 1));

    const waited = waitForLockWaiters(database, 1);
    await vi.advanceTimersByTimeAsync(PAST_DEADLINE_MILLISECONDS);
    await waited;

    expect(database.events).toHaveLength(POLLS_UNTIL_DEADLINE + 1);
  });
});

describe('holdWritesToTable', () => {
  it('takes a share lock on the quoted table', async () => {
    const statements: string[] = [];
    await holdWritesToTable('memory_todo')({
      execute: async (statement) => {
        statements.push(statement);
        return await Promise.resolve([]);
      },
    });

    expect(statements).toEqual(['LOCK TABLE "memory_todo" IN SHARE MODE']);
  });
});

describe('runWithWritesToTableHeld', () => {
  it('locks the table, starts the writes, and commits once they all wait', async () => {
    const database = fakeDatabase([waiting(1), waiting(2)]);
    const { runWithWritesToTableHeld } = createLockHelpers(() => database);

    const answered = runWithWritesToTableHeld('bid', 2, async () => {
      database.events.push('start');
      return await Promise.resolve('answers');
    });
    await vi.advanceTimersByTimeAsync(POLL_MILLISECONDS);

    await expect(answered).resolves.toBe('answers');
    expect(database.events).toEqual([
      'begin',
      'LOCK TABLE "bid" IN SHARE MODE',
      'start',
      'count',
      'count',
      'commit',
    ]);
  });

  it('names the held table when the writes never wait on it', async () => {
    const { runWithWritesToTableHeld } = createLockHelpers(() => fakeDatabase([waiting(0)]));

    const answered = runWithWritesToTableHeld('setlist', 2, async () => await Promise.resolve(0));

    expect(await settlementAfter(answered, PAST_DEADLINE_MILLISECONDS)).toEqual(
      new Error(
        'fewer than 2 writers ever waited on table "setlist": check that the write under test touches it',
      ),
    );
  });
});

describe('runSecondWhileFirstWaitsOnHold', () => {
  it('commits while the second still waits on the lock', async () => {
    const database = fakeDatabase([waiting(1), waiting(1), waiting(2)]);
    const { runSecondWhileFirstWaitsOnHold } = createLockHelpers(() => database);
    const release = { second: (): void => undefined };

    const answered = runSecondWhileFirstWaitsOnHold(
      holdNamed('hold'),
      async () => {
        database.events.push('first');
        return await Promise.resolve('first answer');
      },
      async () =>
        await new Promise<string>((resolve) => {
          database.events.push('second');
          release.second = () => {
            resolve('second answer');
          };
        }),
    );
    await vi.advanceTimersByTimeAsync(POLL_MILLISECONDS);
    expect(database.events.at(-1)).toBe('commit');
    release.second();

    await expect(answered).resolves.toEqual(['first answer', 'second answer']);
    expect(database.events).toEqual([
      'begin',
      'hold',
      'first',
      'count',
      'second',
      'count',
      'count',
      'commit',
    ]);
  });

  it('commits without waiting when the second settles before it ever waits', async () => {
    const database = fakeDatabase([waiting(1)]);
    const { runSecondWhileFirstWaitsOnHold } = createLockHelpers(() => database);

    const answered = runSecondWhileFirstWaitsOnHold(
      holdNamed('hold'),
      async () => await Promise.resolve('first answer'),
      async () => await Promise.resolve('second answer'),
    );
    await vi.advanceTimersByTimeAsync(POLL_MILLISECONDS);

    await expect(answered).resolves.toEqual(['first answer', 'second answer']);
    expect(database.events).toEqual(['begin', 'hold', 'count', 'count', 'commit']);
  });

  it('commits and passes on the refusal when the second fails before it ever waits', async () => {
    const database = fakeDatabase([waiting(1)]);
    const { runSecondWhileFirstWaitsOnHold } = createLockHelpers(() => database);
    const refusal = new Error('refused');

    const answered = runSecondWhileFirstWaitsOnHold(
      holdNamed('hold'),
      async () => await Promise.resolve('first answer'),
      async () => await Promise.reject(refusal),
    );

    expect(await settlementAfter(answered, POLL_MILLISECONDS)).toBe(refusal);

    expect(database.events).toEqual(['begin', 'hold', 'count', 'count', 'commit']);
  });

  it('gives up when the second neither settles nor waits', async () => {
    const { runSecondWhileFirstWaitsOnHold } = createLockHelpers(() => fakeDatabase([waiting(1)]));

    const answered = runSecondWhileFirstWaitsOnHold(
      holdNamed('hold'),
      async () => await Promise.resolve('first answer'),
      async () => await new Promise<string>(() => undefined),
    );

    expect(await settlementAfter(answered, PAST_DEADLINE_MILLISECONDS)).toEqual(
      new Error('neither settled nor among 2 waiters'),
    );
  });
});

describe('runWhileWaitingOnHold', () => {
  it('runs the second statement inside the held transaction once the write waits', async () => {
    const database = fakeDatabase([waiting(0), waiting(1)]);
    const { runWhileWaitingOnHold } = createLockHelpers(() => database);

    const answered = runWhileWaitingOnHold(
      holdNamed('hold'),
      async () => {
        database.events.push('start');
        return await Promise.resolve('answer');
      },
      holdNamed('while waiting'),
    );
    await vi.advanceTimersByTimeAsync(POLL_MILLISECONDS);

    await expect(answered).resolves.toBe('answer');
    expect(database.events).toEqual([
      'begin',
      'hold',
      'start',
      'count',
      'count',
      'while waiting',
      'commit',
    ]);
  });
});
