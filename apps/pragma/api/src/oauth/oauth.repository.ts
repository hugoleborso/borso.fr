import {
  authOAuthAccessTokenTable,
  authOAuthClientTable,
  authOAuthConsentTable,
  authOAuthRefreshTokenTable,
  authVerificationTable,
} from '@borso/shared/account-handling/account-handling-schema';
import { findAccessTokenOwner } from '@borso/shared/account-handling/oauth-bearer';
import { and, desc, eq, exists, gt, isNull, like, lt, notExists } from 'drizzle-orm';
import { type DatabaseExecutor, getDatabase } from '../database/client';
import { memberTable } from '../members/members.schema';
import { assistantGrantUseTable } from './oauth.schema';
import type { AssistantGrantSummary } from './oauth.types';

const AUTHORIZATION_CODE_VALUE_MARKER = '%"type":"authorization_code"%';

function liveRefreshTokenOfConsent(database: DatabaseExecutor, now: Date) {
  return database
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
}

// @FollowsBlueprint repository-query
export async function findAssistantClientName(clientId: string): Promise<string | null> {
  const rows = await getDatabase()
    .select({ name: authOAuthClientTable.name })
    .from(authOAuthClientTable)
    .where(eq(authOAuthClientTable.clientId, clientId))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : (row.name ?? clientId);
}

export async function deleteClientsWithoutGrantCreatedBefore(floor: Date): Promise<void> {
  const database = getDatabase();
  await database
    .delete(authOAuthClientTable)
    .where(
      and(
        lt(authOAuthClientTable.createdAt, floor),
        notExists(
          database
            .select({ id: authOAuthRefreshTokenTable.id })
            .from(authOAuthRefreshTokenTable)
            .where(eq(authOAuthRefreshTokenTable.clientId, authOAuthClientTable.clientId)),
        ),
      ),
    );
}

export async function listGrantsOfMember(
  memberId: string,
  now: Date,
): Promise<AssistantGrantSummary[]> {
  const database = getDatabase();
  const rows = await database
    .select({
      id: authOAuthConsentTable.id,
      clientId: authOAuthClientTable.clientId,
      clientName: authOAuthClientTable.name,
      createdAt: authOAuthConsentTable.createdAt,
      lastUsedAt: assistantGrantUseTable.lastUsedAt,
    })
    .from(authOAuthConsentTable)
    .innerJoin(
      authOAuthClientTable,
      eq(authOAuthClientTable.clientId, authOAuthConsentTable.clientId),
    )
    .leftJoin(
      assistantGrantUseTable,
      eq(assistantGrantUseTable.consentId, authOAuthConsentTable.id),
    )
    .where(
      and(
        eq(authOAuthConsentTable.userId, memberId),
        exists(liveRefreshTokenOfConsent(database, now)),
      ),
    )
    .orderBy(desc(authOAuthConsentTable.createdAt));
  return rows.map((row) => ({
    id: row.id,
    clientName: row.clientName ?? row.clientId,
    createdAt: row.createdAt ?? now,
    lastUsedAt: row.lastUsedAt,
  }));
}

// @FollowsBlueprint repository-owned-transaction
export async function deleteGrantOfMember(memberId: string, consentId: string): Promise<number> {
  return await getDatabase().transaction(async (transaction) => {
    const deleted = await transaction
      .delete(authOAuthConsentTable)
      .where(
        and(eq(authOAuthConsentTable.id, consentId), eq(authOAuthConsentTable.userId, memberId)),
      )
      .returning({ clientId: authOAuthConsentTable.clientId });
    const consent = deleted[0];
    if (consent === undefined) return 0;
    await transaction
      .delete(authOAuthAccessTokenTable)
      .where(
        and(
          eq(authOAuthAccessTokenTable.clientId, consent.clientId),
          eq(authOAuthAccessTokenTable.userId, memberId),
        ),
      );
    await transaction
      .delete(authOAuthRefreshTokenTable)
      .where(
        and(
          eq(authOAuthRefreshTokenTable.clientId, consent.clientId),
          eq(authOAuthRefreshTokenTable.userId, memberId),
        ),
      );
    await transaction
      .delete(assistantGrantUseTable)
      .where(eq(assistantGrantUseTable.consentId, consentId));
    return deleted.length;
  });
}

export async function findMemberFirstName(memberId: string): Promise<string | null> {
  const rows = await getDatabase()
    .select({ firstName: memberTable.firstName })
    .from(memberTable)
    .where(eq(memberTable.id, memberId))
    .limit(1);
  return rows[0]?.firstName ?? null;
}

export async function findMemberOfAccessToken(token: string, now: Date): Promise<string | null> {
  return await findAccessTokenOwner(getDatabase(), token, now);
}

export interface GrantUse {
  readonly consentId: string;
  readonly lastUsedAt: Date | null;
}

export async function findGrantUseOfAccessToken(tokenHash: string): Promise<GrantUse | null> {
  const rows = await getDatabase()
    .select({
      consentId: authOAuthConsentTable.id,
      lastUsedAt: assistantGrantUseTable.lastUsedAt,
    })
    .from(authOAuthAccessTokenTable)
    .innerJoin(
      authOAuthConsentTable,
      and(
        eq(authOAuthConsentTable.clientId, authOAuthAccessTokenTable.clientId),
        eq(authOAuthConsentTable.userId, authOAuthAccessTokenTable.userId),
      ),
    )
    .leftJoin(
      assistantGrantUseTable,
      eq(assistantGrantUseTable.consentId, authOAuthConsentTable.id),
    )
    .where(eq(authOAuthAccessTokenTable.token, tokenHash))
    .limit(1);
  return rows[0] ?? null;
}

export async function recordGrantUseAt(consentId: string, usedAt: Date): Promise<void> {
  await getDatabase()
    .insert(assistantGrantUseTable)
    .values({ consentId, lastUsedAt: usedAt })
    .onConflictDoUpdate({ target: assistantGrantUseTable.consentId, set: { lastUsedAt: usedAt } });
}

export async function deleteAssistantStateOfMemberWithin(
  executor: DatabaseExecutor,
  memberId: string,
): Promise<void> {
  await executor
    .delete(authVerificationTable)
    .where(
      and(
        like(authVerificationTable.value, AUTHORIZATION_CODE_VALUE_MARKER),
        like(authVerificationTable.value, `%"userId":"${memberId}"%`),
      ),
    );
  await executor
    .delete(assistantGrantUseTable)
    .where(
      notExists(
        executor
          .select({ id: authOAuthConsentTable.id })
          .from(authOAuthConsentTable)
          .where(eq(authOAuthConsentTable.id, assistantGrantUseTable.consentId)),
      ),
    );
}
