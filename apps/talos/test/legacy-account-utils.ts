import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { passkeyTable } from '../api/src/auth/auth.schema';
import { getDatabase } from '../api/src/database/client';
import type { SoftwareAuthenticator } from '@borso/shared/account-handling/software-authenticator.test-utils';

const COPY_MIGRATIONS = [
  new URL(
    '../api/src/database/migrations/0006_copy_accounts_into_better_auth.sql',
    import.meta.url,
  ),
  new URL('../api/src/database/migrations/0007_assistant_grant_use.sql', import.meta.url),
];
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';

// @FollowsBlueprint test-fixtures-object-mother
export async function insertLegacyPasskey(
  authenticator: SoftwareAuthenticator,
  transports = '["internal","hybrid"]',
): Promise<string> {
  const id = randomUUID();
  await getDatabase()
    .insert(passkeyTable)
    .values({
      id,
      credentialId: authenticator.credentialId,
      publicKey: Buffer.from(authenticator.cosePublicKey),
      signCounter: 0,
      transports,
      createdAt: new Date('2026-11-01T08:00:00.000Z'),
    });
  return id;
}

export async function runAccountCopy(): Promise<void> {
  const statements = COPY_MIGRATIONS.flatMap((migration) =>
    readFileSync(migration, 'utf8').split(STATEMENT_BREAKPOINT),
  )
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
  for (const statement of statements) await getDatabase().execute(sql.raw(statement));
}
