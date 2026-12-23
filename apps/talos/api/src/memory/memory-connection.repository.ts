import { sql } from 'drizzle-orm';
import { getDatabase } from '../database/client';

const firstConnection: { opening: Promise<unknown> | null } = { opening: null };

// @FollowsBlueprint repository-query
export async function openMemoryConnection(): Promise<void> {
  firstConnection.opening ??= Promise.resolve(getDatabase().execute(sql`select 1`)).catch(() => {
    firstConnection.opening = null;
  });
  await firstConnection.opening;
}
