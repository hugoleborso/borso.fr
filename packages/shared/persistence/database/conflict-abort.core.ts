import { z } from 'zod';

const CONFLICT_ABORT_CODES: ReadonlySet<string | null> = new Set<string | null>([
  'OC000',
  'OC001',
  '40001',
]);
const CONFLICT_ABORT_IN_MESSAGE = /\((OC00[01])\)/u;
const OUTDATED_CONNECTION_CODE = 'OC001';
const OUTDATED_CONNECTION_IN_MESSAGE = /\(OC001\)/u;

export const CONFLICTED_WRITE_MAX_ATTEMPTS = 5;
const FIRST_CONFLICT_RETRY_DELAY_MS = 100;
const CONFLICT_RETRY_DELAY_GROWTH = 2;
const REFUSALS_BEFORE_A_NEW_CONNECTION = 2;

export type Wait = (milliseconds: number) => Promise<void>;

export function conflictRetryDelayAfter(attempt: number): number {
  return FIRST_CONFLICT_RETRY_DELAY_MS * CONFLICT_RETRY_DELAY_GROWTH ** (attempt - 1);
}

const codeSchema = z.object({ code: z.string() });
const messageSchema = z.object({ message: z.string() });
const causeSchema = z.object({ cause: z.unknown() });

function readErrorCode(error: unknown): string | null {
  const withCode = codeSchema.safeParse(error);
  return withCode.success ? withCode.data.code : null;
}

function hasConflictCode(error: unknown): boolean {
  const ownCode = readErrorCode(error);
  if (ownCode !== null) return CONFLICT_ABORT_CODES.has(ownCode);
  const withCause = causeSchema.safeParse(error);
  return withCause.success && CONFLICT_ABORT_CODES.has(readErrorCode(withCause.data.cause));
}

// @FollowsBlueprint helper-module
export function isConflictAbort(error: unknown): boolean {
  if (hasConflictCode(error)) return true;
  const withMessage = messageSchema.safeParse(error);
  return withMessage.success && CONFLICT_ABORT_IN_MESSAGE.test(withMessage.data.message);
}

export function isConnectionOutdated(error: unknown): boolean {
  if (readErrorCode(error) === OUTDATED_CONNECTION_CODE) return true;
  const withMessage = messageSchema.safeParse(error);
  if (withMessage.success && OUTDATED_CONNECTION_IN_MESSAGE.test(withMessage.data.message)) {
    return true;
  }
  const withCause = causeSchema.safeParse(error);
  return withCause.success && isConnectionOutdated(withCause.data.cause);
}

export function isWorthRetrying(error: unknown, attempt: number): boolean {
  return attempt < CONFLICTED_WRITE_MAX_ATTEMPTS && isConflictAbort(error);
}

export async function retryingConflictAborts<Result>(
  write: () => Promise<Result>,
  wait: Wait,
  attempt = 1,
): Promise<Result> {
  try {
    return await write();
  } catch (error) {
    const isRetried = isWorthRetrying(error, attempt);
    if (!isRetried) throw error;
    await wait(conflictRetryDelayAfter(attempt));
    return await retryingConflictAborts(write, wait, attempt + 1);
  }
}

export interface RetriedStatement<Rows, Values> extends PromiseLike<Rows> {
  values(): Promise<Values>;
}

export interface StartedStatement<Rows, Values> extends PromiseLike<Rows> {
  values(): PromiseLike<Values>;
}

type UnsafeStatementRunner = (...statement: never[]) => StartedStatement<unknown, unknown>;
type TransactionRunner = (...transaction: never[]) => Promise<unknown>;

export interface PooledClient {
  readonly unsafe: UnsafeStatementRunner;
  readonly begin: TransactionRunner;
}

export interface SingleConnection<Client> {
  readonly client: Client;
  readonly close: () => Promise<void>;
}

export interface RunAgain<Client> {
  readonly openConnection: () => SingleConnection<Client>;
  readonly wait: Wait;
}

interface Attempt<Client> {
  readonly client: Client;
  readonly number: number;
  readonly outdatedConnections: number;
}

async function runUntilAnswered<Client, Result>(
  run: (client: Client) => PromiseLike<Result>,
  { client, number, outdatedConnections }: Attempt<Client>,
  again: RunAgain<Client>,
): Promise<Result> {
  let hasMetOutdatedConnection: boolean;
  try {
    return await run(client);
  } catch (error) {
    if (!isWorthRetrying(error, number)) throw error;
    hasMetOutdatedConnection = isConnectionOutdated(error);
  }
  const next = { client, number: number + 1, outdatedConnections };
  if (!hasMetOutdatedConnection) {
    await again.wait(conflictRetryDelayAfter(number));
    return await runUntilAnswered(run, next, again);
  }
  next.outdatedConnections += 1;
  if (next.outdatedConnections !== REFUSALS_BEFORE_A_NEW_CONNECTION) {
    return await runUntilAnswered(run, next, again);
  }
  const connection = again.openConnection();
  try {
    return await runUntilAnswered(run, { ...next, client: connection.client }, again);
  } finally {
    await connection.close();
  }
}

export function retryingConflictAbortsOf<Client extends PooledClient>(
  pool: Client,
  again: RunAgain<Client>,
): Client {
  const answer = async <Result>(run: (client: Client) => PromiseLike<Result>): Promise<Result> =>
    await runUntilAnswered(run, { client: pool, number: 1, outdatedConnections: 0 }, again);
  return new Proxy(pool, {
    get(target, property, receiver): unknown {
      if (property === 'unsafe') {
        return (...statement: Parameters<Client['unsafe']>) =>
          ({
            // eslint-disable-next-line unicorn/no-thenable -- Drizzle awaits a postgres.js statement or calls its values(), and a statement starts only then, so the retried one must be a lazy thenable too
            then: (onFulfilled, onRejected) =>
              answer((client) => client.unsafe(...statement)).then(onFulfilled, onRejected),
            values: async () => await answer((client) => client.unsafe(...statement).values()),
          }) satisfies RetriedStatement<unknown, unknown>;
      }
      if (property === 'begin') {
        return async (...transaction: Parameters<Client['begin']>) =>
          await answer(async (client) => await client.begin(...transaction));
      }
      return Reflect.get(target, property, receiver);
    },
  });
}

export type MeasureCall = <Answer>(call: () => Promise<Answer>) => Promise<Answer>;

function measuringStatement<Rows, Values>(
  start: () => StartedStatement<Rows, Values>,
  measure: MeasureCall,
): RetriedStatement<Rows, Values> {
  return {
    // eslint-disable-next-line unicorn/no-thenable -- Drizzle awaits a postgres.js statement or calls its values(), and a statement starts only then, so the measured one must be a lazy thenable too
    then: (onFulfilled, onRejected) =>
      measure(async () => await start()).then(onFulfilled, onRejected),
    values: async () => await measure(async () => await start().values()),
  };
}

export function measuringCallsOf<Client extends PooledClient>(
  client: Client,
  measure: MeasureCall,
): Client {
  return new Proxy(client, {
    get(target, property, receiver): unknown {
      if (property === 'unsafe') {
        return (...statement: Parameters<Client['unsafe']>) =>
          measuringStatement(() => target.unsafe(...statement), measure);
      }
      if (property === 'begin') {
        return async (...transaction: Parameters<Client['begin']>) =>
          await measure(async () => await target.begin(...transaction));
      }
      return Reflect.get(target, property, receiver);
    },
  });
}

export async function retryOnConflictAbort<Result>(
  operation: () => Promise<Result>,
  retries: number,
): Promise<Result> {
  try {
    return await operation();
  } catch (error) {
    if (retries > 0 && isConflictAbort(error)) {
      return await retryOnConflictAbort(operation, retries - 1);
    }
    throw error;
  }
}
