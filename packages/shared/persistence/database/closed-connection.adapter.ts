/**
 * @DependsOnExternal postgres.js
 */

type StatementRunner = (...statement: never[]) => unknown;
type Work = (transaction: OpenTransaction) => unknown;
type WorkRunner = (...optionsThenWork: (string | Work)[]) => Promise<unknown>;

interface OpenTransaction {
  readonly unsafe: StatementRunner;
  readonly savepoint: WorkRunner;
}

async function waitForConnectionEvents(): Promise<void> {
  await new Promise((resolve) => setImmediate(resolve));
}

async function leaveUnanswered(): Promise<never> {
  return await new Promise<never>(() => undefined);
}

function stoppingWithItsConnection(work: Work, end: AbortSignal): Work {
  return async (transaction) => {
    try {
      return await work(refusingAfterTheEnd(transaction, end));
    } finally {
      await waitForConnectionEvents();
      if (end.aborted) await leaveUnanswered();
    }
  };
}

function guardingItsWork(
  optionsThenWork: Parameters<WorkRunner>,
  end: AbortSignal,
): Parameters<WorkRunner> {
  return optionsThenWork.map((given) =>
    typeof given === 'function' ? stoppingWithItsConnection(given, end) : given,
  );
}

function refusingAfterTheEnd(transaction: OpenTransaction, end: AbortSignal): OpenTransaction {
  const refuseOnceEnded = (): void => {
    if (end.aborted) throw new Error('this transaction has ended, so it sends nothing');
  };
  return new Proxy(transaction, {
    get(target, property): unknown {
      if (property === 'unsafe') {
        return (...statement: Parameters<StatementRunner>) => {
          refuseOnceEnded();
          return target.unsafe(...statement);
        };
      }
      if (property === 'savepoint') {
        return async (...nested: Parameters<WorkRunner>) => {
          refuseOnceEnded();
          return await target.savepoint(...guardingItsWork(nested, end));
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
        const end = new AbortController();
        try {
          const answer: unknown = await Reflect.apply(
            target.begin,
            target,
            guardingItsWork(transaction, end.signal),
          );
          return answer;
        } finally {
          end.abort();
        }
      };
    },
  });
}
