import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { authPasskeyTable } from '@borso/shared/account-handling/account-handling-schema';
import { eq, sql } from 'drizzle-orm';
import type { Hono } from 'hono';
import { z } from 'zod';
import { memberCredentialTable, memberPasskeyTable } from '../api/src/auth/credentials.schema';
import { hashPassword } from '../api/src/auth/password-hash.utils';
import { getDatabase } from '../api/src/database/client';
import { TEST_HOST, TEST_PASSWORD } from './auth-utils';
import {
  createSoftwareAuthenticator,
  type KeyAlgorithm,
  type SoftwareAuthenticator,
} from '@borso/shared/account-handling/software-authenticator.test-utils';

const HERE = dirname(fileURLToPath(import.meta.url));
const ACCOUNT_COPY_MIGRATION = resolve(
  HERE,
  '..',
  'api',
  'src',
  'database',
  'migrations',
  '0038_copy_accounts_into_better_auth.sql',
);
const STATEMENT_BREAKPOINT = '--> statement-breakpoint';
const RELYING_PARTY_ID = 'localhost';
const FIRST_SESSION_EPOCH = 1;
const challengeSchema = z.object({ challenge: z.string() });

export function readCookieHeader(response: Response): string {
  return response.headers
    .getSetCookie()
    .map((cookie) => cookie.split(';')[0] ?? '')
    .join('; ');
}

export function createTestAuthenticator(algorithm: KeyAlgorithm = 'ES256'): SoftwareAuthenticator {
  return createSoftwareAuthenticator(RELYING_PARTY_ID, algorithm);
}

export async function runAccountCopyMigration(): Promise<void> {
  const database = getDatabase();
  const statements = readFileSync(ACCOUNT_COPY_MIGRATION, 'utf8')
    .split(STATEMENT_BREAKPOINT)
    .map((chunk) => chunk.trim())
    .filter((chunk) => chunk.length > 0);
  for (const statement of statements) {
    await database.execute(sql.raw(statement));
  }
}

export async function insertLegacyCredential(params: {
  readonly memberId: string;
  readonly username: string;
  readonly password?: string;
  readonly sessionEpoch?: number;
}): Promise<void> {
  await getDatabase()
    .insert(memberCredentialTable)
    .values({
      memberId: params.memberId,
      username: params.username,
      passwordHash: await hashPassword(params.password ?? TEST_PASSWORD),
      sessionEpoch: params.sessionEpoch ?? FIRST_SESSION_EPOCH,
      createdAt: new Date(),
    });
}

export async function insertLegacyPasskey(params: {
  readonly memberId: string;
  readonly authenticator: SoftwareAuthenticator;
  readonly label: string;
}): Promise<string> {
  const [row] = await getDatabase()
    .insert(memberPasskeyTable)
    .values({
      memberId: params.memberId,
      credentialId: params.authenticator.credentialId,
      publicKey: Buffer.from(params.authenticator.cosePublicKey),
      signCounter: 0,
      transports: JSON.stringify(['internal', 'hybrid']),
      label: params.label,
      createdAt: new Date(),
    })
    .returning({ id: memberPasskeyTable.id });
  if (row === undefined) throw new Error('inserting a legacy passkey returned no row');
  return row.id;
}

export async function givePasskey(memberId: string, label = 'iPhone'): Promise<string> {
  const id = crypto.randomUUID();
  await getDatabase()
    .insert(authPasskeyTable)
    .values({
      id,
      name: label,
      publicKey: Buffer.from([1, 2, 3]).toString('base64'),
      userId: memberId,
      credentialID: `key-of-${id}`,
      counter: 0,
      deviceType: 'singleDevice',
      backedUp: false,
      transports: 'internal',
      createdAt: new Date(),
      aaguid: '00000000-0000-0000-0000-000000000000',
    });
  return id;
}

export async function readPasskeyCounter(credentialId: string): Promise<number | null> {
  const rows = await getDatabase()
    .select({ counter: authPasskeyTable.counter })
    .from(authPasskeyTable)
    .where(eq(authPasskeyTable.credentialID, credentialId));
  return rows[0]?.counter ?? null;
}

export async function signInWithPasskey(
  app: Hono,
  authenticator: SoftwareAuthenticator,
): Promise<Response> {
  const options = await app.request(`${TEST_HOST}/api/auth/passkey/authentication/options`, {
    method: 'POST',
  });
  const { challenge } = challengeSchema.parse(await options.json());
  return await app.request(`${TEST_HOST}/api/auth/passkey/authentication/verify`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', cookie: readCookieHeader(options) },
    body: JSON.stringify({ response: authenticator.authenticate(challenge, TEST_HOST) }),
  });
}

export async function registerPasskey(
  app: Hono,
  cookieHeader: string,
  authenticator: SoftwareAuthenticator,
  label: string,
): Promise<Response> {
  const options = await app.request(`${TEST_HOST}/api/me/passkeys/options`, {
    method: 'POST',
    headers: { cookie: cookieHeader },
  });
  const { challenge } = challengeSchema.parse(await options.json());
  return await app.request(`${TEST_HOST}/api/me/passkeys`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      cookie: `${cookieHeader}; ${readCookieHeader(options)}`,
    },
    body: JSON.stringify({ label, response: authenticator.register(challenge, TEST_HOST) }),
  });
}
