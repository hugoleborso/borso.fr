import {
  authOAuthAccessTokenTable,
  authOAuthClientTable,
  authOAuthConsentTable,
  authOAuthRefreshTokenTable,
} from '@borso/shared/account-handling/account-handling-schema';
import { findAccessTokenOwner } from '@borso/shared/account-handling/oauth-bearer';
import { and, desc, eq, gt, gte, isNull, lt, notExists } from 'drizzle-orm';
import { z } from 'zod';
import { getDatabase } from '../database/client';
import { assistantGrantUseTable } from './oauth.schema';
import type { AssistantClient, AssistantGrantSummary } from './oauth.types';
import type { StoredRefreshToken } from './token.core';

const redirectUrisColumnSchema = z.array(z.string());

// @FollowsBlueprint repository-json-column
function rowToClient(row: typeof authOAuthClientTable.$inferSelect): AssistantClient {
  return {
    id: row.clientId,
    name: row.name ?? '',
    redirectUris: redirectUrisColumnSchema.parse(row.redirectUris),
  };
}

// @FollowsBlueprint repository-query
export async function findAssistantClient(clientId: string): Promise<AssistantClient | null> {
  const rows = await getDatabase()
    .select()
    .from(authOAuthClientTable)
    .where(eq(authOAuthClientTable.clientId, clientId))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : rowToClient(row);
}

export async function deleteClientsWithoutGrantRegisteredBefore(floor: Date): Promise<void> {
  const database = getDatabase();
  await database.delete(authOAuthClientTable).where(
    and(
      lt(authOAuthClientTable.createdAt, floor),
      notExists(
        database
          .select({ id: authOAuthRefreshTokenTable.id })
          .from(authOAuthRefreshTokenTable)
          .where(eq(authOAuthRefreshTokenTable.clientId, authOAuthClientTable.clientId)),
      ),
      notExists(
        database
          .select({ id: authOAuthConsentTable.id })
          .from(authOAuthConsentTable)
          .where(
            and(
              eq(authOAuthConsentTable.clientId, authOAuthClientTable.clientId),
              gte(authOAuthConsentTable.updatedAt, floor),
            ),
          ),
      ),
    ),
  );
}

export async function listGrants(now: Date): Promise<AssistantGrantSummary[]> {
  return await getDatabase()
    .select({
      id: authOAuthRefreshTokenTable.id,
      clientName: authOAuthClientTable.name,
      authTime: authOAuthRefreshTokenTable.authTime,
      createdAt: authOAuthRefreshTokenTable.createdAt,
      lastUsedAt: assistantGrantUseTable.lastUsedAt,
    })
    .from(authOAuthRefreshTokenTable)
    .leftJoin(
      authOAuthClientTable,
      eq(authOAuthClientTable.clientId, authOAuthRefreshTokenTable.clientId),
    )
    .leftJoin(
      assistantGrantUseTable,
      eq(assistantGrantUseTable.clientId, authOAuthRefreshTokenTable.clientId),
    )
    .where(
      and(
        isNull(authOAuthRefreshTokenTable.revoked),
        gt(authOAuthRefreshTokenTable.expiresAt, now),
      ),
    )
    .orderBy(desc(authOAuthRefreshTokenTable.authTime));
}

export async function findRefreshTokenByHash(
  tokenHash: string,
): Promise<StoredRefreshToken | null> {
  const rows = await getDatabase()
    .select({
      clientId: authOAuthRefreshTokenTable.clientId,
      rotatedAt: authOAuthRefreshTokenTable.rotatedAt,
    })
    .from(authOAuthRefreshTokenTable)
    .where(eq(authOAuthRefreshTokenTable.token, tokenHash))
    .limit(1);
  return rows[0] ?? null;
}

// @FollowsBlueprint repository-owned-transaction
export async function deleteTokensOfGrantClient(grantId: string): Promise<void> {
  await getDatabase().transaction(async (executor) => {
    const [grant] = await executor
      .select({ clientId: authOAuthRefreshTokenTable.clientId })
      .from(authOAuthRefreshTokenTable)
      .where(eq(authOAuthRefreshTokenTable.id, grantId));
    const clientId = grant?.clientId ?? '';
    await executor
      .delete(authOAuthAccessTokenTable)
      .where(eq(authOAuthAccessTokenTable.clientId, clientId));
    await executor
      .delete(authOAuthRefreshTokenTable)
      .where(eq(authOAuthRefreshTokenTable.clientId, clientId));
    await executor
      .delete(assistantGrantUseTable)
      .where(eq(assistantGrantUseTable.clientId, clientId));
  });
}

export async function revokeTokensOfClient(clientId: string, now: Date): Promise<void> {
  await getDatabase().transaction(async (executor) => {
    await executor
      .update(authOAuthRefreshTokenTable)
      .set({ revoked: now })
      .where(
        and(
          eq(authOAuthRefreshTokenTable.clientId, clientId),
          isNull(authOAuthRefreshTokenTable.revoked),
        ),
      );
    await executor
      .update(authOAuthAccessTokenTable)
      .set({ revoked: now })
      .where(
        and(
          eq(authOAuthAccessTokenTable.clientId, clientId),
          isNull(authOAuthAccessTokenTable.revoked),
        ),
      );
  });
}

export async function findLiveAccessTokenOwner(token: string, now: Date): Promise<string | null> {
  return await findAccessTokenOwner(getDatabase(), token, now);
}

export interface GrantUse {
  readonly clientId: string;
  readonly lastUsedAt: Date | null;
}

export async function findGrantUseOfAccessToken(tokenHash: string): Promise<GrantUse | null> {
  const rows = await getDatabase()
    .select({
      clientId: authOAuthAccessTokenTable.clientId,
      lastUsedAt: assistantGrantUseTable.lastUsedAt,
    })
    .from(authOAuthAccessTokenTable)
    .leftJoin(
      assistantGrantUseTable,
      eq(assistantGrantUseTable.clientId, authOAuthAccessTokenTable.clientId),
    )
    .where(eq(authOAuthAccessTokenTable.token, tokenHash))
    .limit(1);
  return rows[0] ?? null;
}

export async function recordGrantUseAt(clientId: string, usedAt: Date): Promise<void> {
  await getDatabase()
    .insert(assistantGrantUseTable)
    .values({ clientId, lastUsedAt: usedAt })
    .onConflictDoUpdate({ target: assistantGrantUseTable.clientId, set: { lastUsedAt: usedAt } });
}
