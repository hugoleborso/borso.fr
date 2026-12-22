import { and, eq, gt, isNull } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import { authOAuthAccessTokenTable } from '@borso/shared/account-handling/account-handling-schema';
import { hashTokenHex } from '../helpers/crypto/token-hash.utils';

// @FollowsBlueprint repository-query
export async function findAccessTokenOwner(
  database: PostgresJsDatabase<Record<string, unknown>>,
  token: string,
  now: Date,
): Promise<string | null> {
  const [owner] = await database
    .select({ userId: authOAuthAccessTokenTable.userId })
    .from(authOAuthAccessTokenTable)
    .where(
      and(
        eq(authOAuthAccessTokenTable.token, hashTokenHex(token)),
        isNull(authOAuthAccessTokenTable.revoked),
        gt(authOAuthAccessTokenTable.expiresAt, now),
      ),
    )
    .limit(1);
  return owner?.userId ?? null;
}
