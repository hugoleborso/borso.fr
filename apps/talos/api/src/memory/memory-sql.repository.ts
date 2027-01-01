import { z } from 'zod';
import { getDatabase } from '../database/client';

const valuesRowSchema = z.array(z.unknown());

export interface ReadOnlyQueryAnswer {
  readonly columns: string[];
  readonly rows: unknown[][];
}

// @FollowsBlueprint repository-query
export async function runReadOnlyQuery(
  boundedQuery: string,
  timeoutMilliseconds: number,
): Promise<ReadOnlyQueryAnswer> {
  return await getDatabase().$client.begin('read only', async (transaction) => {
    const statement = transaction.unsafe(boundedQuery);
    const timer = setTimeout(() => {
      statement.cancel();
    }, timeoutMilliseconds);
    try {
      const rows = await statement.values();
      return {
        columns: rows.columns.map((column) => column.name),
        rows: rows.map((row: unknown) => valuesRowSchema.parse(row)),
      };
    } finally {
      clearTimeout(timer);
    }
  });
}
