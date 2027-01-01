/**
 * @DependsOnExternal aws-dsql
 */

import { isConflictAbort, type TransactionStatement } from './conflict-abort.core';

type StatementRunner = (...statement: never[]) => LibraryStatement;
type Work = (transaction: OpenTransaction) => unknown;
type WorkRunner = (...optionsThenWork: (string | Work)[]) => Promise<unknown>;

interface LibraryStatement extends Promise<unknown> {
  values(): Promise<unknown>;
  cancel(): void;
}

interface OpenTransaction {
  readonly unsafe: StatementRunner;
  readonly savepoint: WorkRunner;
}

interface TransactionState {
  readonly end: AbortController;
  readonly failures: Set<Error>;
}

async function waitForConnectionEvents(): Promise<void> {
  await new Promise((resolve) => setImmediate(resolve));
}

async function leaveUnanswered(): Promise<never> {
  return await new Promise<never>(() => undefined);
}

function noteFailureWithoutStarting(statement: Promise<unknown>, failures: Set<Error>): void {
  void Promise.prototype.then.call(statement, undefined, (error: Error) => {
    failures.add(error);
  });
}

function onlyAwaited(
  statement: Promise<unknown>,
  refuseOnceEnded: () => void,
): PromiseLike<unknown> {
  return {
    // eslint-disable-next-line unicorn/no-thenable -- a postgres.js statement starts once it is awaited, and Drizzle awaits it or its values(), so what stands for it must be a lazy thenable too
    then: (onFulfilled, onRejected) => {
      refuseOnceEnded();
      return statement.then(onFulfilled, onRejected);
    },
  };
}

function handingOnlyItsAnswer(
  statement: LibraryStatement,
  refuseOnceEnded: () => void,
): TransactionStatement<unknown, unknown> {
  return Object.assign(onlyAwaited(statement, refuseOnceEnded), {
    values: () => onlyAwaited(statement.values(), refuseOnceEnded),
    cancel: () => {
      statement.cancel();
    },
  });
}

function throwFirstRefusal(failures: ReadonlySet<Error>): void {
  const refusal = [...failures].find(isConflictAbort);
  if (refusal !== undefined) throw refusal;
}

function endingWithItsConnectionOrItsRefusal(work: Work, state: TransactionState): Work {
  return async (transaction) => {
    try {
      return await work(watchingItsStatements(transaction, state));
    } finally {
      await waitForConnectionEvents();
      if (state.end.signal.aborted) await leaveUnanswered();
      throwFirstRefusal(state.failures);
    }
  };
}

function guardingItsWork(
  optionsThenWork: Parameters<WorkRunner>,
  state: TransactionState,
): Parameters<WorkRunner> {
  return optionsThenWork.map((given) =>
    typeof given === 'function' ? endingWithItsConnectionOrItsRefusal(given, state) : given,
  );
}

function watchingItsStatements(
  transaction: OpenTransaction,
  state: TransactionState,
): OpenTransaction {
  const refuseOnceEnded = (): void => {
    if (state.end.signal.aborted)
      throw new Error('this transaction has ended, so it sends nothing');
  };
  return new Proxy(transaction, {
    get(target, property): unknown {
      if (property === 'unsafe') {
        return (...parameters: Parameters<StatementRunner>) => {
          refuseOnceEnded();
          const statement = target.unsafe(...parameters);
          noteFailureWithoutStarting(statement, state.failures);
          return handingOnlyItsAnswer(statement, refuseOnceEnded);
        };
      }
      if (property === 'savepoint') {
        return async (...nested: Parameters<WorkRunner>) => {
          refuseOnceEnded();
          return await target.savepoint(...guardingItsWork(nested, state));
        };
      }
      return undefined;
    },
    apply() {
      throw new Error('a tagged template skips the end of its transaction, so send it with unsafe');
    },
  });
}

// @FollowsBlueprint adapter-external-service
export function sendingNothingOnClosedConnections<
  Client extends { readonly begin: (...transaction: never[]) => Promise<unknown> },
>(client: Client): Client {
  return new Proxy(client, {
    get(target, property, receiver): unknown {
      if (property !== 'begin') return Reflect.get(target, property, receiver);
      return async (...transaction: Parameters<WorkRunner>) => {
        const state = { end: new AbortController(), failures: new Set<Error>() };
        try {
          const answer: unknown = await Reflect.apply(
            target.begin,
            target,
            guardingItsWork(transaction, state),
          );
          if ([...state.failures].some(isConflictAbort)) {
            throw new Error(
              'a statement nobody awaited was refused, so its transaction may have kept nothing',
            );
          }
          return answer;
        } finally {
          state.end.abort();
        }
      };
    },
  });
}
