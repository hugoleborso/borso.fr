import { z } from 'zod';

const LOCK_WAITER_POLL_MILLISECONDS = 10;
const LOCK_WAITER_DEADLINE_MILLISECONDS = 10_000;
const UNNAMED_HOLD = 'the held lock';
const BOTH_WRITERS = 2;
const LOCK_WAITERS_STATEMENT = `SELECT count(*) AS waiting FROM pg_stat_activity
  WHERE datname = current_database() AND wait_event_type = 'Lock'`;
const lockWaiterCountSchema = z.array(z.object({ waiting: z.coerce.number() }));

export interface StatementRunner {
  readonly execute: (statement: string) => PromiseLike<unknown>;
}

export interface LockingDatabase<Transaction> extends StatementRunner {
  readonly transaction: <Result>(
    work: (transaction: Transaction) => Promise<Result>,
  ) => Promise<Result>;
}

export type LockHold<Transaction> = (transaction: Transaction) => Promise<unknown>;

async function countLockWaiters(database: StatementRunner): Promise<number> {
  const rows = await database.execute(LOCK_WAITERS_STATEMENT);
  return lockWaiterCountSchema.parse(rows)[0]?.waiting ?? 0;
}

async function pollUntil(isDone: () => Promise<boolean>, failure: string): Promise<void> {
  const deadline = Date.now() + LOCK_WAITER_DEADLINE_MILLISECONDS;
  while (!(await isDone())) {
    if (Date.now() > deadline) throw new Error(failure);
    await new Promise((resolve) => setTimeout(resolve, LOCK_WAITER_POLL_MILLISECONDS));
  }
}

// @FollowsBlueprint adapter-external-service
export async function waitForLockWaiters(
  database: StatementRunner,
  expected: number,
  heldOn: string = UNNAMED_HOLD,
): Promise<void> {
  await pollUntil(
    async () => (await countLockWaiters(database)) >= expected,
    `fewer than ${expected} writers ever waited on ${heldOn}: check that the write under test touches it`,
  );
}

async function waitUntilSettledOrWaiting(
  database: StatementRunner,
  pending: Promise<unknown>,
  expected: number,
): Promise<void> {
  let isSettled = false;
  const markSettled = (): void => {
    isSettled = true;
  };
  void pending.then(markSettled, markSettled);
  await pollUntil(
    async () => isSettled || (await countLockWaiters(database)) >= expected,
    `neither settled nor among ${expected} waiters`,
  );
}

export function holdWritesToTable(tableName: string): LockHold<StatementRunner> {
  return async (transaction) =>
    await transaction.execute(`LOCK TABLE "${tableName}" IN SHARE MODE`);
}

export interface LockHelpers<Transaction> {
  readonly runWithWritesToTableHeld: <Result>(
    tableName: string,
    writers: number,
    start: () => Promise<Result>,
  ) => Promise<Result>;
  readonly runSecondWhileFirstWaitsOnHold: <First, Second>(
    hold: LockHold<Transaction>,
    first: () => Promise<First>,
    second: () => Promise<Second>,
  ) => Promise<readonly [First, Second]>;
  readonly runWhileWaitingOnHold: <Result>(
    hold: LockHold<Transaction>,
    start: () => Promise<Result>,
    whileWaiting: LockHold<Transaction>,
  ) => Promise<Result>;
}

export function createLockHelpers<Transaction extends StatementRunner>(
  openDatabase: () => LockingDatabase<Transaction>,
): LockHelpers<Transaction> {
  return {
    runWithWritesToTableHeld: async (tableName, writers, start) => {
      const database = openDatabase();
      const started = await database.transaction(async (transaction) => {
        await holdWritesToTable(tableName)(transaction);
        const pending = start();
        await waitForLockWaiters(database, writers, `table "${tableName}"`);
        return { pending };
      });
      return await started.pending;
    },
    runSecondWhileFirstWaitsOnHold: async (hold, first, second) => {
      const database = openDatabase();
      const started = await database.transaction(async (transaction) => {
        await hold(transaction);
        const firstPending = first();
        await waitForLockWaiters(database, 1);
        const secondPending = second();
        await waitUntilSettledOrWaiting(database, secondPending, BOTH_WRITERS);
        return { firstPending, secondPending };
      });
      return [await started.firstPending, await started.secondPending];
    },
    runWhileWaitingOnHold: async (hold, start, whileWaiting) => {
      const database = openDatabase();
      const started = await database.transaction(async (transaction) => {
        await hold(transaction);
        const pending = start();
        await waitForLockWaiters(database, 1);
        await whileWaiting(transaction);
        return { pending };
      });
      return await started.pending;
    },
  };
}
