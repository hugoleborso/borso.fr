import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { sql } from 'drizzle-orm';
import { passkeyTable } from '../api/src/auth/auth.schema';
import { getDatabase } from '../api/src/database/client';
import { oauthClientTable, oauthGrantTable } from '../api/src/oauth/oauth.schema';
import { hashToken } from '../api/src/oauth/token.core';
import type { SoftwareAuthenticator } from './software-authenticator';

const COPY_MIGRATION = new URL(
  '../api/src/database/migrations/0006_copy_accounts_into_better_auth.sql',
  import.meta.url,
);
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';
const OPAQUE_TOKEN_BYTES = 32;
const HOUR_MS = 60 * 60 * 1000;
const NINETY_DAYS_MS = 90 * 24 * HOUR_MS;

export interface LegacyGrant {
  readonly grantId: string;
  readonly clientId: string;
  readonly accessToken: string;
  readonly refreshToken: string;
}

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

function mintOpaqueToken(): string {
  return randomBytes(OPAQUE_TOKEN_BYTES).toString('base64url');
}

export async function insertLegacyGrant(redirectUri: string, now: Date): Promise<LegacyGrant> {
  const clientId = randomUUID();
  const grantId = randomUUID();
  const family = mintOpaqueToken();
  const accessToken = mintOpaqueToken();
  const refreshToken = `${family}.${mintOpaqueToken()}`;
  await getDatabase()
    .insert(oauthClientTable)
    .values({
      id: clientId,
      name: 'Claude',
      redirectUris: JSON.stringify([redirectUri]),
      registeredAt: now,
      registeredFrom: 'hash',
    });
  await getDatabase()
    .insert(oauthGrantTable)
    .values({
      id: grantId,
      clientId,
      accessTokenHash: hashToken(accessToken),
      accessExpiresAt: new Date(now.getTime() + HOUR_MS),
      refreshTokenHash: hashToken(refreshToken),
      refreshFamily: hashToken(family),
      refreshExpiresAt: new Date(now.getTime() + NINETY_DAYS_MS),
      createdAt: now,
    });
  return { grantId, clientId, accessToken, refreshToken };
}

export async function runAccountCopy(): Promise<void> {
  const statements = readFileSync(COPY_MIGRATION, 'utf8')
    .split(STATEMENT_BREAKPOINT)
    .map((statement) => statement.trim())
    .filter((statement) => statement.length > 0);
  for (const statement of statements) await getDatabase().execute(sql.raw(statement));
}
