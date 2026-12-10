import { eq, or } from 'drizzle-orm';
import { memoryCommitmentTable, memoryTodoTable } from './memory-records.schema';
import type { MemoryExecutor } from './memory.repository';
import { memoryRelationTable } from './memory.schema';

// @FollowsBlueprint repository-query
export async function findCommitmentForUpdate(
  executor: MemoryExecutor,
  slug: string,
): Promise<typeof memoryCommitmentTable.$inferSelect | null> {
  const rows = await executor
    .select()
    .from(memoryCommitmentTable)
    .where(eq(memoryCommitmentTable.slug, slug))
    .for('update');
  return rows[0] ?? null;
}

export async function deleteCommitment(executor: MemoryExecutor, slug: string): Promise<void> {
  await executor.delete(memoryCommitmentTable).where(eq(memoryCommitmentTable.slug, slug));
}

export async function deleteRelationsTouching(
  executor: MemoryExecutor,
  slug: string,
): Promise<(typeof memoryRelationTable.$inferSelect)[]> {
  return await executor
    .delete(memoryRelationTable)
    .where(or(eq(memoryRelationTable.fromSlug, slug), eq(memoryRelationTable.toSlug, slug)))
    .returning();
}

export async function unlinkTodosFromCommitment(
  executor: MemoryExecutor,
  slug: string,
): Promise<string[]> {
  const unlinked = await executor
    .update(memoryTodoTable)
    .set({ commitmentSlug: null })
    .where(eq(memoryTodoTable.commitmentSlug, slug))
    .returning({ id: memoryTodoTable.id });
  return unlinked.map((todo) => todo.id);
}
