import { eq } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import * as schema from '../database/schema';
import type { SeedMember } from './test-seed-fixture.core';
import type { SeedMonth } from './test-seed.core';

const TABLES_THE_SEED_KEEPS: ReadonlySet<unknown> = new Set([
  schema.vapidKeyPairTable,
  schema.authSigningSecretTable,
  schema.authOAuthResourceTable,
]);

// @FollowsBlueprint repository-query
export async function deleteAllDomainRows(): Promise<void> {
  const database = getDatabase();
  const domainTables = Object.values(schema).filter((table) => !TABLES_THE_SEED_KEEPS.has(table));
  await Promise.all(domainTables.map((table) => database.delete(table)));
}

export async function saveSeedMember(memberId: string, member: SeedMember): Promise<void> {
  await getDatabase()
    .update(schema.authUserTable)
    .set({ goalPoints: member.goalPoints, isAdmin: member.isAdmin })
    .where(eq(schema.authUserTable.id, memberId));
}

export async function insertSeedMonth(month: SeedMonth): Promise<void> {
  const database = getDatabase();
  await database.insert(schema.taskTable).values([...month.tasks]);
  await database.insert(schema.taskVoteTable).values([...month.votes]);
  await database
    .insert(schema.boardTable)
    .values(month.boards.map((board) => ({ ...board, draft: JSON.stringify(board.draft) })));
  await database.insert(schema.boardVersionTable).values(
    month.boardVersions.map((version) => ({
      ...version,
      content: JSON.stringify(version.content),
    })),
  );
  if (month.successes.length === 0) return;
  await database.insert(schema.successTable).values([...month.successes]);
}
