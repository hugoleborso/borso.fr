import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { Sql } from 'postgres';
import { sharedAccountHandlingTables } from './account-handling.schema';

export interface RecordedStatement {
  readonly query: string;
  readonly params: readonly unknown[];
}

export interface RecordingPostgres {
  readonly database: PostgresJsDatabase<typeof sharedAccountHandlingTables>;
  readonly statements: RecordedStatement[];
}

interface PendingStatement extends PromiseLike<unknown[]> {
  values: () => Promise<unknown[][]>;
}

function isPostgresClient(client: unknown): client is Sql {
  return typeof client === 'object' && client !== null;
}

export function recordingPostgres(
  answers: readonly (readonly unknown[][] | Error)[],
): RecordingPostgres {
  const statements: RecordedStatement[] = [];
  const remaining = [...answers];
  const nextRows = async (): Promise<unknown[][]> => {
    const answer = remaining.shift() ?? [];
    if (answer instanceof Error) throw answer;
    return await Promise.resolve(answer.map((row) => [...row]));
  };
  const client = {
    options: { parsers: {}, serializers: {} },
    unsafe: (query: string, params: readonly unknown[]): PendingStatement => {
      statements.push({ query, params });
      const rows = nextRows();
      return {
        // eslint-disable-next-line unicorn/no-thenable -- postgres.js statements are thenables, and Drizzle awaits the statement it gets back from unsafe()
        then: (onFulfilled, onRejected) => rows.then(onFulfilled, onRejected),
        values: async () => await rows,
      };
    },
  };
  if (!isPostgresClient(client)) throw new Error('the recording client is not an object');
  return { database: drizzle(client, { schema: sharedAccountHandlingTables }), statements };
}
