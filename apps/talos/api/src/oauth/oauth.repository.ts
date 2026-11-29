import { and, count, desc, eq, gt, lt, notExists, or } from 'drizzle-orm';
import { z } from 'zod';
import { getDatabase } from '../database/client';
import { oauthAuthorizationCodeTable, oauthClientTable, oauthGrantTable } from './oauth.schema';
import type {
  AccessGrant,
  AssistantClient,
  AssistantGrantSummary,
  StoredAssistantGrant,
  StoredAuthorizationCode,
} from './oauth.types';

const redirectUrisColumnSchema = z.array(z.string());

// @FollowsBlueprint repository-json-column
function rowToClient(row: typeof oauthClientTable.$inferSelect): AssistantClient {
  const redirectUrisRaw: unknown = JSON.parse(row.redirectUris);
  return {
    id: row.id,
    name: row.name,
    redirectUris: redirectUrisColumnSchema.parse(redirectUrisRaw),
  };
}

export interface ClientRegistrationRecord {
  readonly registeredAt: Date;
  readonly registeredFrom: string;
}

export async function insertAssistantClient(
  client: AssistantClient,
  record: ClientRegistrationRecord,
): Promise<void> {
  await getDatabase()
    .insert(oauthClientTable)
    .values({
      id: client.id,
      name: client.name,
      redirectUris: JSON.stringify(client.redirectUris),
      registeredAt: record.registeredAt,
      registeredFrom: record.registeredFrom,
    });
}

// @FollowsBlueprint repository-query
export async function findAssistantClient(clientId: string): Promise<AssistantClient | null> {
  const rows = await getDatabase()
    .select()
    .from(oauthClientTable)
    .where(eq(oauthClientTable.id, clientId))
    .limit(1);
  const row = rows[0];
  return row === undefined ? null : rowToClient(row);
}

export async function countClientsRegisteredFromSince(
  registeredFrom: string,
  floor: Date,
): Promise<number> {
  const rows = await getDatabase()
    .select({ registered: count() })
    .from(oauthClientTable)
    .where(
      and(
        eq(oauthClientTable.registeredFrom, registeredFrom),
        gt(oauthClientTable.registeredAt, floor),
      ),
    );
  return rows[0]?.registered ?? 0;
}

export async function deleteClientsWithoutGrantRegisteredBefore(floor: Date): Promise<void> {
  const database = getDatabase();
  await database
    .delete(oauthClientTable)
    .where(
      and(
        lt(oauthClientTable.registeredAt, floor),
        notExists(
          database
            .select({ id: oauthGrantTable.id })
            .from(oauthGrantTable)
            .where(eq(oauthGrantTable.clientId, oauthClientTable.id)),
        ),
      ),
    );
}

export async function insertAuthorizationCode(
  codeHash: string,
  code: StoredAuthorizationCode,
): Promise<void> {
  await getDatabase()
    .insert(oauthAuthorizationCodeTable)
    .values({ codeHash, ...code });
}

export async function deleteAuthorizationCodesExpiredBefore(now: Date): Promise<void> {
  await getDatabase()
    .delete(oauthAuthorizationCodeTable)
    .where(lt(oauthAuthorizationCodeTable.expiresAt, now));
}

// @FollowsBlueprint repository-conditional-claim
export async function claimAuthorizationCode(
  codeHash: string,
): Promise<StoredAuthorizationCode | null> {
  const claimed = await getDatabase()
    .delete(oauthAuthorizationCodeTable)
    .where(eq(oauthAuthorizationCodeTable.codeHash, codeHash))
    .returning({
      clientId: oauthAuthorizationCodeTable.clientId,
      redirectUri: oauthAuthorizationCodeTable.redirectUri,
      codeChallenge: oauthAuthorizationCodeTable.codeChallenge,
      expiresAt: oauthAuthorizationCodeTable.expiresAt,
    });
  return claimed[0] ?? null;
}

export interface NewAssistantGrant {
  readonly id: string;
  readonly clientId: string;
  readonly refreshFamily: string;
  readonly refreshTokenHash: string;
  readonly refreshExpiresAt: Date;
  readonly accessTokenHash: string;
  readonly accessExpiresAt: Date;
  readonly createdAt: Date;
}

export async function insertAssistantGrant(grant: NewAssistantGrant): Promise<void> {
  await getDatabase().insert(oauthGrantTable).values(grant);
}

export async function findGrantByRefreshFamily(
  refreshFamily: string,
): Promise<StoredAssistantGrant | null> {
  const rows = await getDatabase()
    .select({
      id: oauthGrantTable.id,
      clientId: oauthGrantTable.clientId,
      refreshTokenHash: oauthGrantTable.refreshTokenHash,
      refreshExpiresAt: oauthGrantTable.refreshExpiresAt,
    })
    .from(oauthGrantTable)
    .where(eq(oauthGrantTable.refreshFamily, refreshFamily))
    .limit(1);
  return rows[0] ?? null;
}

export async function findGrantByAccessTokenHash(
  accessTokenHash: string,
): Promise<AccessGrant | null> {
  const rows = await getDatabase()
    .select({ id: oauthGrantTable.id, accessExpiresAt: oauthGrantTable.accessExpiresAt })
    .from(oauthGrantTable)
    .where(eq(oauthGrantTable.accessTokenHash, accessTokenHash))
    .limit(1);
  return rows[0] ?? null;
}

export async function updateGrantLastUse(grantId: string, usedAt: Date): Promise<void> {
  await getDatabase()
    .update(oauthGrantTable)
    .set({ lastUsedAt: usedAt })
    .where(eq(oauthGrantTable.id, grantId));
}

export interface GrantRotation {
  readonly grantId: string;
  readonly presentedRefreshTokenHash: string;
  readonly refreshTokenHash: string;
  readonly refreshExpiresAt: Date;
  readonly accessTokenHash: string;
  readonly accessExpiresAt: Date;
}

export async function hasRotatedGrant(rotation: GrantRotation): Promise<boolean> {
  const rotated = await getDatabase()
    .update(oauthGrantTable)
    .set({
      refreshTokenHash: rotation.refreshTokenHash,
      refreshExpiresAt: rotation.refreshExpiresAt,
      accessTokenHash: rotation.accessTokenHash,
      accessExpiresAt: rotation.accessExpiresAt,
    })
    .where(
      and(
        eq(oauthGrantTable.id, rotation.grantId),
        eq(oauthGrantTable.refreshTokenHash, rotation.presentedRefreshTokenHash),
      ),
    )
    .returning({ id: oauthGrantTable.id });
  return rotated.length > 0;
}

export async function deleteGrant(grantId: string): Promise<void> {
  await getDatabase().delete(oauthGrantTable).where(eq(oauthGrantTable.id, grantId));
}

export async function deleteGrantHoldingToken(tokenHash: string): Promise<void> {
  await getDatabase()
    .delete(oauthGrantTable)
    .where(
      or(
        eq(oauthGrantTable.refreshTokenHash, tokenHash),
        eq(oauthGrantTable.accessTokenHash, tokenHash),
      ),
    );
}

export async function listGrants(): Promise<AssistantGrantSummary[]> {
  return await getDatabase()
    .select({
      id: oauthGrantTable.id,
      clientName: oauthClientTable.name,
      createdAt: oauthGrantTable.createdAt,
      lastUsedAt: oauthGrantTable.lastUsedAt,
    })
    .from(oauthGrantTable)
    .innerJoin(oauthClientTable, eq(oauthClientTable.id, oauthGrantTable.clientId))
    .orderBy(desc(oauthGrantTable.createdAt));
}
