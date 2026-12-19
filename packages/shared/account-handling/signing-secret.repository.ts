import { randomBytes } from 'node:crypto';
import { eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { retryingConflictAborts, type Wait } from '../persistence/database/conflict-abort.core';
import { authSigningSecretTable } from './account-handling.schema';

const SIGNING_SECRET_ID = 1;
const SIGNING_SECRET_BYTES = 32;

async function waitFor(milliseconds: number): Promise<void> {
  await new Promise((resolve) => setTimeout(resolve, milliseconds));
}

async function insertOrReadSigningSecret(
  database: PostgresJsDatabase<Record<string, unknown>>,
  now: Date,
): Promise<string> {
  const written = await database
    .insert(authSigningSecretTable)
    .values({
      id: SIGNING_SECRET_ID,
      secret: randomBytes(SIGNING_SECRET_BYTES).toString('hex'),
      createdAt: now,
    })
    .onConflictDoNothing()
    .returning({ secret: authSigningSecretTable.secret });
  const own = written[0];
  if (own !== undefined) return own.secret;
  const [stored] = await database
    .select({ secret: authSigningSecretTable.secret })
    .from(authSigningSecretTable)
    .where(eq(authSigningSecretTable.id, SIGNING_SECRET_ID));
  if (stored === undefined) throw new Error('the signing secret was neither written nor found');
  return stored.secret;
}

// @FollowsBlueprint repository-write-refused-by-the-primary-key
export async function claimSigningSecret(
  database: PostgresJsDatabase<Record<string, unknown>>,
  now: Date = new Date(),
  wait: Wait = waitFor,
): Promise<string> {
  return await retryingConflictAborts(
    async () => await insertOrReadSigningSecret(database, now),
    wait,
  );
}
