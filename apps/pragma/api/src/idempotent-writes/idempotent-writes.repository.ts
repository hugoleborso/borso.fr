import { and, eq, isNull, lt } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import type { StoredWrite, WriteAnswer, WriteClaim } from './idempotent-writes.core';
import { idempotentWriteTable } from './idempotent-writes.schema';

type HeldClaim = Pick<WriteClaim, 'key' | 'createdAt'>;

function isStillHeld(claim: HeldClaim) {
  return and(
    eq(idempotentWriteTable.key, claim.key),
    eq(idempotentWriteTable.createdAt, claim.createdAt),
    isNull(idempotentWriteTable.status),
  );
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function didClaimWrite(claim: WriteClaim): Promise<boolean> {
  const claimed = await getDatabase()
    .insert(idempotentWriteTable)
    .values(claim)
    .onConflictDoNothing()
    .returning({ key: idempotentWriteTable.key });
  return claimed.length > 0;
}

export async function findStoredWrite(key: string): Promise<StoredWrite | null> {
  const [row] = await getDatabase()
    .select()
    .from(idempotentWriteTable)
    .where(eq(idempotentWriteTable.key, key))
    .limit(1);
  return row ?? null;
}

// @FollowsBlueprint repository-conditional-claim
export async function didTakeOverClaim(abandoned: HeldClaim, createdAt: Date): Promise<boolean> {
  const taken = await getDatabase()
    .update(idempotentWriteTable)
    .set({ createdAt })
    .where(isStillHeld(abandoned))
    .returning({ key: idempotentWriteTable.key });
  return taken.length > 0;
}

export async function storeAnswer(
  claim: HeldClaim,
  answer: WriteAnswer,
  answeredAt: Date,
): Promise<void> {
  await getDatabase()
    .update(idempotentWriteTable)
    .set({ ...answer, answeredAt })
    .where(isStillHeld(claim));
}

export async function releaseClaim(claim: HeldClaim): Promise<void> {
  await getDatabase().delete(idempotentWriteTable).where(isStillHeld(claim));
}

export async function deleteWritesClaimedBefore(moment: Date): Promise<void> {
  await getDatabase()
    .delete(idempotentWriteTable)
    .where(lt(idempotentWriteTable.createdAt, moment));
}

export async function deleteWritesOfMemberWithin(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await executor.delete(idempotentWriteTable).where(eq(idempotentWriteTable.memberId, memberId));
}
