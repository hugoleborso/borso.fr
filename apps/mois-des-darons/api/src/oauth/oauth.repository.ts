import { randomUUID } from 'node:crypto';
import { and, desc, eq, exists, gt, isNull } from 'drizzle-orm';
import { getDatabase } from '../database/client';
import {
  authOAuthAccessTokenTable,
  authOAuthClientTable,
  authOAuthConsentTable,
  authOAuthRefreshTokenTable,
  authOAuthResourceTable,
} from '../database/schema';
import type { StoredAssistantGrant } from './oauth.core';

export interface ProtectedResource {
  readonly identifier: string;
  readonly name: string;
}

// @FollowsBlueprint repository-idempotent-upsert
export async function ensureProtectedResource(
  resource: ProtectedResource,
  now: Date,
): Promise<void> {
  await getDatabase()
    .insert(authOAuthResourceTable)
    .values({ id: randomUUID(), ...resource, createdAt: now, updatedAt: now })
    .onConflictDoNothing();
}

// @FollowsBlueprint repository-query
export async function findAssistantName(clientId: string): Promise<string | null> {
  const [client] = await getDatabase()
    .select({ name: authOAuthClientTable.name })
    .from(authOAuthClientTable)
    .where(eq(authOAuthClientTable.clientId, clientId))
    .limit(1);
  return client === undefined ? null : (client.name ?? clientId);
}

export async function findMemberIdOfAccessToken(
  tokenHash: string,
  now: Date,
): Promise<string | null> {
  const [owner] = await getDatabase()
    .select({ memberId: authOAuthAccessTokenTable.userId })
    .from(authOAuthAccessTokenTable)
    .innerJoin(
      authOAuthConsentTable,
      and(
        eq(authOAuthConsentTable.clientId, authOAuthAccessTokenTable.clientId),
        eq(authOAuthConsentTable.userId, authOAuthAccessTokenTable.userId),
      ),
    )
    .where(
      and(
        eq(authOAuthAccessTokenTable.token, tokenHash),
        isNull(authOAuthAccessTokenTable.revoked),
        gt(authOAuthAccessTokenTable.expiresAt, now),
      ),
    )
    .limit(1);
  return owner?.memberId ?? null;
}

export async function listLiveGrants(
  memberId: string,
  now: Date,
): Promise<readonly StoredAssistantGrant[]> {
  const database = getDatabase();
  const liveRefreshToken = database
    .select({ id: authOAuthRefreshTokenTable.id })
    .from(authOAuthRefreshTokenTable)
    .where(
      and(
        eq(authOAuthRefreshTokenTable.clientId, authOAuthConsentTable.clientId),
        eq(authOAuthRefreshTokenTable.userId, authOAuthConsentTable.userId),
        isNull(authOAuthRefreshTokenTable.revoked),
        gt(authOAuthRefreshTokenTable.expiresAt, now),
      ),
    );
  return await database
    .select({
      id: authOAuthConsentTable.id,
      clientId: authOAuthClientTable.clientId,
      clientName: authOAuthClientTable.name,
      createdAt: authOAuthConsentTable.createdAt,
    })
    .from(authOAuthConsentTable)
    .innerJoin(
      authOAuthClientTable,
      eq(authOAuthClientTable.clientId, authOAuthConsentTable.clientId),
    )
    .where(and(eq(authOAuthConsentTable.userId, memberId), exists(liveRefreshToken)))
    .orderBy(desc(authOAuthConsentTable.createdAt), authOAuthConsentTable.id);
}

// @FollowsBlueprint repository-owned-transaction
export async function didDeleteGrant(memberId: string, grantId: string): Promise<boolean> {
  return await getDatabase().transaction(async (executor) => {
    const [grant] = await executor
      .select({ clientId: authOAuthConsentTable.clientId })
      .from(authOAuthConsentTable)
      .where(and(eq(authOAuthConsentTable.id, grantId), eq(authOAuthConsentTable.userId, memberId)))
      .limit(1);
    if (grant === undefined) return false;
    const tablesOfAGrant = [
      authOAuthConsentTable,
      authOAuthAccessTokenTable,
      authOAuthRefreshTokenTable,
    ];
    for (const table of tablesOfAGrant) {
      await executor
        .delete(table)
        .where(and(eq(table.clientId, grant.clientId), eq(table.userId, memberId)));
    }
    return true;
  });
}
