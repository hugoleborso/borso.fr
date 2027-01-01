import { eq } from 'drizzle-orm';
import { z } from 'zod';
import { getDatabase } from '../database/client';
import { memoryChangeBatchTable } from './memory-records.schema';
import type { MemoryExecutor } from './memory.repository';

type ChangeBatchInsert = typeof memoryChangeBatchTable.$inferInsert;

const takenKeySchema = z.string().brand<'TakenKey'>();

export type TakenKey = z.infer<typeof takenKeySchema>;

export interface ChangeTransaction {
  readonly executor: MemoryExecutor;
  readonly takenKey: TakenKey;
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
async function takeBatchKey(
  executor: MemoryExecutor,
  values: ChangeBatchInsert,
): Promise<TakenKey | null> {
  const [taken] = await executor
    .insert(memoryChangeBatchTable)
    .values(values)
    .onConflictDoNothing()
    .returning({ key: memoryChangeBatchTable.idempotencyKey });
  return taken === undefined ? null : takenKeySchema.parse(taken.key);
}

// @FollowsBlueprint repository-owned-transaction-losing-a-race-quietly
export async function runTakingBatchKey<Outcome>(
  batch: ChangeBatchInsert,
  work: (transaction: ChangeTransaction) => Promise<Outcome>,
): Promise<Outcome | null> {
  return await getDatabase().transaction(async (executor) => {
    const takenKey = await takeBatchKey(executor, batch);
    return takenKey === null ? null : await work({ executor, takenKey });
  });
}

// @FollowsBlueprint repository-owned-transaction
export async function runUnderBatchKey<Outcome>(
  takenKey: TakenKey,
  work: (transaction: ChangeTransaction) => Promise<Outcome>,
): Promise<Outcome> {
  return await getDatabase().transaction(async (executor) => await work({ executor, takenKey }));
}

export async function storeBatchAnswer(
  { executor, takenKey }: ChangeTransaction,
  result: string,
): Promise<void> {
  await executor
    .update(memoryChangeBatchTable)
    .set({ result })
    .where(eq(memoryChangeBatchTable.idempotencyKey, takenKey));
}
