/**
 * @DependsOnExternal postgres.js
 */

type StatementRunner = (...statement: never[]) => unknown;
type Work = (transaction: OpenTransaction) => unknown;
type WorkRunner = (...transaction: [...options: string[], work: Work]) => Promise<unknown>;

interface OpenTransaction {
  readonly unsafe: StatementRunner;
  readonly savepoint: WorkRunner;
}

interface TransactionState {
  hasEnded: boolean;
}

async function waitForConnectionEvents(): Promise<void> {
  await new Promise((resolve) => setImmediate(resolve));
}

async function leaveUnanswered(): Promise<never> {
  return await new Promise<never>(() => undefined);
}

function stoppingWithItsConnection(work: Work, state: TransactionState): Work {
  return async (transaction) => {
    try {
      return await work(refusingAfterTheEnd(transaction, state));
    } finally {
      await waitForConnectionEvents();
      if (state.hasEnded) await leaveUnanswered();
    }
  };
}

function withItsWork(
  transaction: Parameters<WorkRunner>,
  state: TransactionState,
): Parameters<WorkRunner> {
  const work = transaction.at(-1);
  if (typeof work !== 'function') return transaction;
  const options = transaction.filter((option) => typeof option === 'string');
  return [...options, stoppingWithItsConnection(work, state)];
}

function refusingAfterTheEnd(
  transaction: OpenTransaction,
  state: TransactionState,
): OpenTransaction {
  return new Proxy(transaction, {
    get(target, property, receiver): unknown {
      if (property === 'unsafe') {
        return (...statement: Parameters<StatementRunner>) => {
          if (state.hasEnded) throw new Error('this transaction has ended, so it sends nothing');
          return target.unsafe(...statement);
        };
      }
      if (property === 'savepoint') {
        return async (...nested: Parameters<WorkRunner>) =>
          await target.savepoint(...withItsWork(nested, state));
      }
      return Reflect.get(target, property, receiver);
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
        const state: TransactionState = { hasEnded: false };
        try {
          const answer: unknown = await Reflect.apply(
            target.begin,
            target,
            withItsWork(transaction, state),
          );
          return answer;
        } finally {
          state.hasEnded = true;
        }
      };
    },
  });
}
