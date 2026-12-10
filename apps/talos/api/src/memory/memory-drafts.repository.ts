import { eq } from 'drizzle-orm';
import { memoryDraftTable } from './memory-records.schema';
import type { MemoryExecutor } from './memory.repository';

// @FollowsBlueprint repository-query
export async function findDraft(
  executor: MemoryExecutor,
  slug: string,
): Promise<typeof memoryDraftTable.$inferSelect | null> {
  const rows = await executor
    .select()
    .from(memoryDraftTable)
    .where(eq(memoryDraftTable.slug, slug))
    .limit(1);
  return rows[0] ?? null;
}

export async function findDraftForUpdate(
  executor: MemoryExecutor,
  slug: string,
): Promise<typeof memoryDraftTable.$inferSelect | null> {
  const rows = await executor
    .select()
    .from(memoryDraftTable)
    .where(eq(memoryDraftTable.slug, slug))
    .for('update');
  return rows[0] ?? null;
}
