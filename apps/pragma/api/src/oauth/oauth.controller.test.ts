import { inspect } from 'node:util';
import {
  authOAuthAccessTokenTable,
  authOAuthClientTable,
  authOAuthRefreshTokenTable,
  authVerificationTable,
} from '@borso/shared/account-handling/account-handling-schema';
import { ensureOAuthResource } from '../auth/oauth-resource.repository';
import { hashTokenHex } from '../helpers/crypto/token-hash.utils';
import { CONFLICTED_WRITE_MAX_ATTEMPTS } from '@borso/shared/persistence/database/conflict-abort';
import { isNotNull, isNull, type SQL, sql } from 'drizzle-orm';
import type { Hono } from 'hono';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import {
  bootstrapSharedPassword,
  createMemberDirectly,
  extractSessionCookie,
  giveMemberCredentials,
  jsonRequest,
  lambdaEnvironmentFrom,
  loginAsMember,
  readJson,
  SESSION_COOKIE_NAME,
  TEST_HOST,
  TEST_PASSWORD,
} from '../../../test/auth-utils';
import {
  abortCommitsWritingTable,
  testDatabase,
  truncateAllTables,
} from '../../../test/database-utils';
import { postToMcp } from '../../../test/mcp-utils';
import { insertLegacyCredential, runAccountCopyMigration } from '../../../test/passkey-utils';
import { createApp } from '../app';
import type { TaggedFailure } from '../helpers/observability/error-reporting.adapter';
import { deleteMemberWithLinks } from '../members/members.repository';
import { assistantClientTable, assistantGrantTable } from './oauth.schema';

const ISSUER = 'https://pragma.test';
const CONSENT_ORIGIN = 'https://site.pragma.test';
const RFC_7636_VERIFIER = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk';
const RFC_7636_CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
const CLAUDE_CODE_CALLBACK = 'http://localhost:47823/callback';
const STATE = 'opaque-state';
const OTHER_CLIENT_ADDRESS = '198.51.100.9';
const REGISTRATIONS_PER_HOUR = 10;
const DAYS_BEFORE_SWEEP = 31;
const MILLISECONDS_PER_DAY = 86_400_000;
const MILLISECONDS_PER_SECOND = 1_000;
const AUTHORIZATION_CODE_LIFETIME_MS = 60_000;
const PRESERVED_ENVIRONMENT = {
  issuer: process.env.OAUTH_ISSUER,
  consentOrigin: process.env.OAUTH_CONSENT_ORIGIN,
};
const PROTECTED_RESOURCE = `${ISSUER}/mcp`;
const PRODUCTION_RESOURCE = 'https://pragma-music.fr/mcp';
const MCP_INITIALIZE_MESSAGE = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'curl', version: '1' },
  },
};

const CLAUDE_CODE_REGISTRATION = {
  client_name: 'Claude Code (pragma)',
  redirect_uris: [CLAUDE_CODE_CALLBACK],
  grant_types: ['authorization_code', 'refresh_token'],
  response_types: ['code'],
  token_endpoint_auth_method: 'none',
};
const VIBE_REGISTRATION = {
  client_name: 'Mistral Vibe',
  redirect_uris: ['http://127.0.0.1:8765/callback'],
  grant_types: ['authorization_code', 'refresh_token'],
  response_types: ['code'],
  token_endpoint_auth_method: 'none',
  scope: 'pragma',
};

const registeredClientSchema = z.object({
  client_id: z.string().min(1),
  client_name: z.string(),
  redirect_uris: z.array(z.string()),
  token_endpoint_auth_method: z.literal('none'),
});
const tokenSchema = z.object({
  access_token: z.string().min(20),
  token_type: z.literal('Bearer'),
  expires_in: z.literal(3_600),
  refresh_token: z.string().min(20),
  scope: z.string(),
});
const sentAgainTokenSchema = tokenSchema.extend({ expires_in: z.number() });
const errorSchema = z.object({ error: z.string() }).loose();
const redirectToSchema = z.object({ redirectTo: z.url() });
const consentDescriptionSchema = z.object({ clientName: z.string(), memberFirstName: z.string() });
const grantsSchema = z.object({
  grants: z.array(
    z.object({
      id: z.guid(),
      clientName: z.string(),
      createdAt: z.string(),
      lastUsedAt: z.string().nullable(),
    }),
  ),
});
const productEventSchema = z.object({ event: z.string() }).loose();

interface SignedInMember {
  readonly memberId: string;
  readonly username: string;
  readonly cookieHeader: string;
}

interface Harness {
  readonly app: Hono;
  readonly reportFailure: ReturnType<typeof vi.fn<(failure: TaggedFailure) => void>>;
  readonly clock: { now: Date };
}

const usernameSequence = { next: 0 };

function restoreVariable(name: string, value: string | undefined): void {
  if (value === undefined) {
    delete process.env[name];
    return;
  }
  process.env[name] = value;
}

function buildHarness(): Harness {
  const clock = { now: new Date() };
  const reportFailure = vi.fn<(failure: TaggedFailure) => void>();
  const app = createApp({ oauth: { clock: () => clock.now, reportFailure } });
  return { app, reportFailure, clock };
}

async function signInMember(app: Hono, firstName: string): Promise<SignedInMember> {
  await bootstrapSharedPassword(app);
  const memberId = await createMemberDirectly(app, firstName);
  usernameSequence.next += 1;
  const username = `assistant${String(usernameSequence.next)}`;
  await giveMemberCredentials({ memberId, username });
  const value = extractSessionCookie(await loginAsMember(app, username));
  if (value === null) throw new Error('signing in did not return a session cookie');
  return { memberId, username, cookieHeader: `${SESSION_COOKIE_NAME}=${value}` };
}

async function postForm(
  app: Hono,
  path: string,
  fields: Readonly<Record<string, string>>,
): Promise<Response> {
  return app.request(
    `${TEST_HOST}${path}`,
    {
      method: 'POST',
      headers: { 'content-type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams(fields).toString(),
    },
    lambdaEnvironmentFrom(OTHER_CLIENT_ADDRESS),
  );
}

async function register(
  app: Hono,
  body: unknown = CLAUDE_CODE_REGISTRATION,
  clientAddress?: string,
): Promise<Response> {
  return jsonRequest(app, '/oauth/register', {
    method: 'POST',
    body,
    ...(clientAddress === undefined ? {} : { clientAddress }),
  });
}

async function registerClient(app: Hono): Promise<string> {
  const registered = await readJson(await register(app), registeredClientSchema);
  return registered.client_id;
}

function authorizationQuery(clientId: string, overrides: Record<string, string> = {}): string {
  return new URLSearchParams({
    response_type: 'code',
    client_id: clientId,
    redirect_uri: CLAUDE_CODE_CALLBACK,
    code_challenge: RFC_7636_CHALLENGE,
    code_challenge_method: 'S256',
    state: STATE,
    scope: 'pragma',
    ...overrides,
  }).toString();
}

async function openConsentPage(
  app: Hono,
  clientId: string,
  overrides: Record<string, string> = {},
): Promise<string> {
  const response = await jsonRequest(
    app,
    `/oauth/authorize?${authorizationQuery(clientId, overrides)}`,
  );
  const location = response.headers.get('location');
  if (location === null) throw new Error(`authorize answered no redirect: ${response.status}`);
  return new URL(location).search.slice(1);
}

async function decide(
  app: Hono,
  member: SignedInMember,
  oauthQuery: string,
  decision: 'allow' | 'deny',
): Promise<Response> {
  return await jsonRequest(app, '/api/oauth/consent', {
    method: 'POST',
    body: { decision, oauthQuery },
    cookieHeader: member.cookieHeader,
  });
}

async function obtainCode(
  app: Hono,
  clientId: string,
  member: SignedInMember,
  overrides: Record<string, string> = {},
): Promise<string> {
  const oauthQuery = await openConsentPage(app, clientId, overrides);
  const { redirectTo } = await readJson(
    await decide(app, member, oauthQuery, 'allow'),
    redirectToSchema,
  );
  const code = new URL(redirectTo).searchParams.get('code');
  if (code === null) throw new Error(`consent did not answer a code: ${redirectTo}`);
  return code;
}

async function exchangeCode(
  app: Hono,
  clientId: string,
  code: string,
  extra: Record<string, string> = {},
): Promise<Response> {
  return postForm(app, '/oauth/token', {
    grant_type: 'authorization_code',
    code,
    client_id: clientId,
    redirect_uri: CLAUDE_CODE_CALLBACK,
    code_verifier: RFC_7636_VERIFIER,
    ...extra,
  });
}

async function refresh(
  app: Hono,
  clientId: string,
  refreshToken: string,
  extra: Record<string, string> = {},
): Promise<Response> {
  return postForm(app, '/oauth/token', {
    grant_type: 'refresh_token',
    refresh_token: refreshToken,
    client_id: clientId,
    ...extra,
  });
}

async function issueTokens(app: Hono, clientId: string, member: SignedInMember) {
  const code = await obtainCode(app, clientId, member);
  return await readJson(await exchangeCode(app, clientId, code), tokenSchema);
}

async function countGrants(): Promise<number> {
  const rows = await testDatabase()
    .select({ id: authOAuthRefreshTokenTable.id })
    .from(authOAuthRefreshTokenTable)
    .where(isNull(authOAuthRefreshTokenTable.revoked));
  return rows.length;
}

async function endRefreshReuseWindow(): Promise<void> {
  await testDatabase()
    .update(authOAuthRefreshTokenTable)
    .set({ rotationReplayExpiresAt: new Date(Date.now() - MILLISECONDS_PER_SECOND) })
    .where(isNotNull(authOAuthRefreshTokenTable.rotatedAt));
}

function holdClockAtTheEndOfASecond(): number {
  const moment = Math.ceil(Date.now() / MILLISECONDS_PER_SECOND) * MILLISECONDS_PER_SECOND + 900;
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(moment);
  return moment;
}

const CHANGED_PASSWORD = 'another-horse-battery';

async function changePassword(
  app: Hono,
  member: SignedInMember,
  currentPassword = TEST_PASSWORD,
): Promise<Response> {
  return await jsonRequest(app, '/api/me/password', {
    method: 'PUT',
    body: { currentPassword, newPassword: CHANGED_PASSWORD },
    cookieHeader: member.cookieHeader,
  });
}

async function changePasswordWhileCommitsAbort(
  app: Hono,
  member: SignedInMember,
  tableName: string,
): Promise<Response> {
  const removeSimulatedConflict = await abortCommitsWritingTable(
    tableName,
    CONFLICTED_WRITE_MAX_ATTEMPTS,
  );
  try {
    return await changePassword(app, member);
  } finally {
    await removeSimulatedConflict();
  }
}

function byAscendingNumber(left: number, right: number): number {
  return left - right;
}

function recordedProductEvents(stdoutWrite: { mock: { calls: unknown[][] } }): string[] {
  return stdoutWrite.mock.calls.flatMap(([chunk]) => {
    if (typeof chunk !== 'string') return [];
    const productEvent = productEventSchema.safeParse(JSON.parse(chunk));
    return productEvent.success ? [productEvent.data.event] : [];
  });
}

function capturePrintedLines() {
  const stdout = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);
  const stderr = vi.spyOn(process.stderr, 'write').mockImplementation(() => true);
  const consoleLines = (['log', 'info', 'warn', 'error'] as const).map((method) =>
    vi.spyOn(console, method).mockImplementation(() => undefined),
  );
  const readStdout = () => stdout.mock.calls.map(([line]) => String(line)).join('');
  return {
    readStdout,
    readStderr: () =>
      [stderr, ...consoleLines]
        .flatMap((spy) => spy.mock.calls.map((call) => inspect(call)))
        .join(''),
    readWideEvents: () =>
      readStdout()
        .split('\n')
        .filter((line) => line.includes('"event.kind"'))
        .map((line): unknown => JSON.parse(line)),
  };
}

interface SchemaBreakage {
  readonly breaking: SQL;
  readonly repairing: SQL;
}

async function answerWhileSchemaBroken(
  breakage: SchemaBreakage,
  answer: () => Promise<Response>,
): Promise<Response> {
  await testDatabase().execute(breakage.breaking);
  try {
    return await answer();
  } finally {
    await testDatabase().execute(breakage.repairing);
  }
}

const LEGACY_REFRESH_TOKEN = 'legacy-family.legacy-secret';
const LEGACY_ACCESS_TOKEN = 'legacy-access-token-issued-before-the-switch';

async function seedGrantIssuedBeforeTheSwitch(app: Hono): Promise<{ clientId: string }> {
  const memberId = await createMemberDirectly(app, 'Hugo');
  await insertLegacyCredential({ memberId, username: 'hugo' });
  const clientId = crypto.randomUUID();
  const now = new Date();
  await testDatabase()
    .insert(assistantClientTable)
    .values({
      id: clientId,
      name: 'Claude',
      redirectUris: JSON.stringify([CLAUDE_CODE_CALLBACK]),
      createdAt: now,
    });
  await testDatabase()
    .insert(assistantGrantTable)
    .values({
      id: crypto.randomUUID(),
      clientId,
      memberId,
      refreshTokenHash: hashTokenHex(LEGACY_REFRESH_TOKEN),
      refreshFamilyHash: hashTokenHex('legacy-family'),
      refreshExpiresAt: new Date(now.getTime() + MILLISECONDS_PER_DAY),
      accessTokenHash: hashTokenHex(LEGACY_ACCESS_TOKEN),
      accessExpiresAt: new Date(now.getTime() + MILLISECONDS_PER_DAY),
      sessionEpoch: 1,
      createdAt: now,
    });
  await runAccountCopyMigration();
  return { clientId };
}

/**
 * @FollowsBlueprint test-back-e2e
 */
describe('oauth controller (back-e2e)', () => {
  beforeAll(() => {
    process.env.OAUTH_ISSUER = ISSUER;
    process.env.OAUTH_CONSENT_ORIGIN = CONSENT_ORIGIN;
  });

  afterAll(() => {
    restoreVariable('OAUTH_ISSUER', PRESERVED_ENVIRONMENT.issuer);
    restoreVariable('OAUTH_CONSENT_ORIGIN', PRESERVED_ENVIRONMENT.consentOrigin);
  });

  beforeEach(async () => {
    await truncateAllTables(testDatabase());
    await ensureOAuthResource(testDatabase(), PROTECTED_RESOURCE, 'pragma');
  });

  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
  });

  it('publishes the authorization server and protected resource metadata, path-suffixed form included', async () => {
    const { app } = buildHarness();

    const server = await readJson(
      await jsonRequest(app, '/.well-known/oauth-authorization-server'),
      z.object({
        issuer: z.literal(ISSUER),
        token_endpoint: z.literal(`${ISSUER}/oauth/token`),
        code_challenge_methods_supported: z.tuple([z.literal('S256')]),
      }),
    );
    const resourceSchema = z.object({
      resource: z.literal(`${ISSUER}/mcp`),
      authorization_servers: z.tuple([z.literal(ISSUER)]),
    });
    const resource = await readJson(
      await jsonRequest(app, '/.well-known/oauth-protected-resource'),
      resourceSchema,
    );
    const suffixed = await readJson(
      await jsonRequest(app, '/.well-known/oauth-protected-resource/mcp'),
      resourceSchema,
    );

    expect(server.issuer).toBe(ISSUER);
    expect(suffixed).toEqual(resource);
  });

  it('registers the clients Claude Code and Vibe describe, and refuses any other redirect address', async () => {
    const { app } = buildHarness();
    const stdoutWrite = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    const claudeCode = await register(app, CLAUDE_CODE_REGISTRATION);
    const vibe = await register(app, VIBE_REGISTRATION);
    const offLoopback = await register(app, { redirect_uris: ['http://example.com/cb'] });
    const malformed = await register(app, { redirect_uris: 'nope' });

    expect(claudeCode.status).toBe(201);
    expect((await readJson(claudeCode, registeredClientSchema)).client_name).toBe(
      'Claude Code (pragma)',
    );
    expect(vibe.status).toBe(201);
    expect(offLoopback.status).toBe(400);
    expect(await readJson(offLoopback, errorSchema)).toEqual({ error: 'invalid_redirect_uri' });
    expect(malformed.status).toBe(400);
    expect(await readJson(malformed, errorSchema)).toEqual({ error: 'invalid_client_metadata' });
    expect(recordedProductEvents(stdoutWrite)).toEqual([
      'assistant_client_registered',
      'assistant_client_registered',
    ]);
  });

  it('refuses the eleventh registration in an hour from one address and reports it', async () => {
    const { app, reportFailure } = buildHarness();

    for (let attempt = 0; attempt < REGISTRATIONS_PER_HOUR; attempt += 1) {
      expect((await register(app)).status).toBe(201);
    }
    const refused = await register(app);
    const fromElsewhere = await register(app, CLAUDE_CODE_REGISTRATION, OTHER_CLIENT_ADDRESS);

    expect(refused.status).toBe(429);
    expect(reportFailure).toHaveBeenCalledWith({ name: 'OAuthRegistrationRateLimited', tags: {} });
    expect(fromElsewhere.status).toBe(201);
  });

  it('sweeps clients older than 30 days that hold no grant when another registers', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const longAgo = new Date(Date.now() - DAYS_BEFORE_SWEEP * MILLISECONDS_PER_DAY);
    const keptClientId = await registerClient(app);
    await issueTokens(app, keptClientId, member);
    const abandonedClientId = await registerClient(app);
    await testDatabase().update(authOAuthClientTable).set({ createdAt: longAgo });

    await registerClient(app);

    const remaining = await testDatabase()
      .select({ clientId: authOAuthClientTable.clientId })
      .from(authOAuthClientTable);
    expect(remaining.map((row) => row.clientId)).toContain(keptClientId);
    expect(remaining.map((row) => row.clientId)).not.toContain(abandonedClientId);
  });

  it('never redirects an unknown client or an unregistered address, and redirects other faults back', async () => {
    const { app } = buildHarness();
    const clientId = await registerClient(app);

    const unknownClient = await jsonRequest(
      app,
      `/oauth/authorize?${authorizationQuery('00000000-0000-4000-8000-000000000000')}`,
    );
    const unregistered = await jsonRequest(
      app,
      `/oauth/authorize?${authorizationQuery(clientId, { redirect_uri: 'https://evil.example/cb' })}`,
    );
    const plain = await jsonRequest(
      app,
      `/oauth/authorize?${authorizationQuery(clientId, { code_challenge_method: 'plain' })}`,
    );

    expect(unknownClient.status).toBe(400);
    expect(unknownClient.headers.get('location')).toBeNull();
    expect(await readJson(unknownClient, errorSchema)).toEqual({ error: 'invalid_client' });
    expect(unregistered.status).toBe(400);
    expect(unregistered.headers.get('location')).toBeNull();
    expect(await readJson(unregistered, errorSchema)).toEqual({ error: 'invalid_redirect_uri' });
    const faultBack = new URL(plain.headers.get('location') ?? '');
    expect(`${faultBack.origin}${faultBack.pathname}`).toBe(CLAUDE_CODE_CALLBACK);
    expect(faultBack.searchParams.get('error')).toBe('invalid_request');
    expect(faultBack.searchParams.get('state')).toBe(STATE);
  });

  it('sends every authorization to the site consent page with the signed query, even a signed-out one', async () => {
    const { app } = buildHarness();
    const clientId = await registerClient(app);

    const response = await jsonRequest(app, `/oauth/authorize?${authorizationQuery(clientId)}`);

    expect(response.status).toBe(302);
    const consentPage = new URL(response.headers.get('location') ?? '');
    expect(`${consentPage.origin}${consentPage.pathname}`).toBe(`${CONSENT_ORIGIN}/oauth/consent`);
    expect(consentPage.searchParams.get('client_id')).toBe(clientId);
    expect(consentPage.searchParams.get('state')).toBe(STATE);
    expect(consentPage.searchParams.get('sig')).not.toBeNull();
  });

  it('asks again on the consent page when a member who already consented authorizes again', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    await issueTokens(app, clientId, member);

    const again = await jsonRequest(app, `/oauth/authorize?${authorizationQuery(clientId)}`, {
      cookieHeader: member.cookieHeader,
    });

    expect(new URL(again.headers.get('location') ?? '').pathname).toBe('/oauth/consent');
  });

  it('gates the consent routes on the member session cookie', async () => {
    const { app } = buildHarness();
    await bootstrapSharedPassword(app);
    const clientId = await registerClient(app);
    const oauthQuery = await openConsentPage(app, clientId);

    const described = await jsonRequest(app, `/api/oauth/consent?${oauthQuery}`);
    const decided = await jsonRequest(app, '/api/oauth/consent', {
      method: 'POST',
      body: { decision: 'allow', oauthQuery },
    });

    expect(described.status).toBe(401);
    expect(decided.status).toBe(401);
  });

  it('runs the whole flow from a signed-out start: consent, code, tokens, and the code cannot be spent twice', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const stdoutWrite = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    const oauthQuery = await openConsentPage(app, clientId);
    const description = await readJson(
      await jsonRequest(app, `/api/oauth/consent?${oauthQuery}`, {
        cookieHeader: member.cookieHeader,
      }),
      consentDescriptionSchema,
    );
    const decided = await readJson(
      await decide(app, member, oauthQuery, 'allow'),
      redirectToSchema,
    );
    const code = new URL(decided.redirectTo).searchParams.get('code') ?? '';
    const storedCodes = await testDatabase().select().from(authVerificationTable);
    const exchanged = await exchangeCode(app, clientId, code);
    const tokens = await readJson(exchanged, tokenSchema);
    const refreshTokens = await testDatabase().select().from(authOAuthRefreshTokenTable);
    const storedValues = JSON.stringify([
      refreshTokens,
      await testDatabase().select().from(authOAuthAccessTokenTable),
    ]);
    const spentAgain = await exchangeCode(app, clientId, code);

    expect(description).toEqual({ clientName: 'Claude Code (pragma)', memberFirstName: 'Hugo' });
    expect(exchanged.headers.get('cache-control')).toBe('no-store');
    expect(spentAgain.status).toBe(400);
    expect((await readJson(spentAgain, errorSchema)).error).toBe('invalid_grant');
    expect(refreshTokens).toHaveLength(1);
    expect(refreshTokens[0]?.userId).toBe(member.memberId);
    expect(await countGrants()).toBe(0);
    expect(storedValues).not.toContain(tokens.access_token);
    expect(storedValues).not.toContain(tokens.refresh_token);
    expect(JSON.stringify(storedCodes)).not.toContain(code);
    expect(storedCodes[0]?.expiresAt.getTime() ?? 0).toBeLessThanOrEqual(
      Date.now() + AUTHORIZATION_CODE_LIFETIME_MS,
    );
    expect(recordedProductEvents(stdoutWrite)).toEqual(['assistant_grant_created']);
  });

  it('refuses a consent whose signed query was tampered with, even with a session', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const oauthQuery = await openConsentPage(app, clientId);
    const tampered = oauthQuery.replace(
      encodeURIComponent(CLAUDE_CODE_CALLBACK),
      encodeURIComponent('http://localhost:47823/elsewhere'),
    );

    const describedUnknown = await jsonRequest(app, '/api/oauth/consent?client_id=nobody', {
      cookieHeader: member.cookieHeader,
    });
    const decided = await decide(app, member, tampered, 'allow');

    expect(describedUnknown.status).toBe(400);
    expect(decided.status).toBe(400);
    expect(await readJson(decided, errorSchema)).toEqual({
      error: 'invalid-authorization-request',
    });
  });

  it('answers access_denied with the original state when the member denies', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const oauthQuery = await openConsentPage(app, clientId);

    const { redirectTo } = await readJson(
      await decide(app, member, oauthQuery, 'deny'),
      redirectToSchema,
    );

    const denied = new URL(redirectTo);
    expect(`${denied.origin}${denied.pathname}`).toBe(CLAUDE_CODE_CALLBACK);
    expect(denied.searchParams.get('error')).toBe('access_denied');
    expect(denied.searchParams.get('state')).toBe(STATE);
    expect(await countGrants()).toBe(0);
  });

  it('refuses a wrong verifier, an expired code and an unsupported grant type', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);

    const wrongVerifier = await exchangeCode(
      app,
      clientId,
      await obtainCode(app, clientId, member),
      {
        code_verifier: 'x'.repeat(RFC_7636_VERIFIER.length),
      },
    );
    const expiringCode = await obtainCode(app, clientId, member);
    await testDatabase()
      .update(authVerificationTable)
      .set({ expiresAt: new Date(Date.now() - 1) });
    const expired = await exchangeCode(app, clientId, expiringCode);
    const unsupported = await postForm(app, '/oauth/token', { grant_type: 'password' });
    const malformed = await postForm(app, '/oauth/token', {});

    expect((await readJson(wrongVerifier, errorSchema)).error).toBe('invalid_grant');
    expect((await readJson(expired, errorSchema)).error).toBe('invalid_grant');
    expect((await readJson(unsupported, errorSchema)).error).toBe('unsupported_grant_type');
    expect(await readJson(malformed, errorSchema)).toEqual({ error: 'invalid_request' });
    expect(await countGrants()).toBe(0);
  });

  it('never writes the grant type a client typed on the wide event', async () => {
    const { app } = buildHarness();
    const stdoutWrite = vi.spyOn(process.stdout, 'write').mockImplementation(() => true);

    await postForm(app, '/oauth/token', { grant_type: 'ada@example.test' });

    const written = stdoutWrite.mock.calls.map(([line]) => String(line)).join('');
    stdoutWrite.mockRestore();
    expect(written).toContain('"oauth.grant_type":"unsupported"');
    expect(written).not.toContain('ada@example.test');
  });

  it('refuses a code presented by another client or for another redirect address', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const otherClientId = await registerClient(app);

    const byOtherClient = await exchangeCode(
      app,
      otherClientId,
      await obtainCode(app, clientId, member),
    );
    const toOtherAddress = await exchangeCode(
      app,
      clientId,
      await obtainCode(app, clientId, member),
      {
        redirect_uri: 'http://localhost:47823/elsewhere',
      },
    );

    expect(byOtherClient.status).toBe(400);
    expect(toOtherAddress.status).toBe(400);
    expect(await countGrants()).toBe(0);
  });

  it('rotates the refresh token, and a replay of the old one revokes the grant and is reported', async () => {
    const { app, reportFailure } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const first = await issueTokens(app, clientId, member);

    const rotated = await readJson(await refresh(app, clientId, first.refresh_token), tokenSchema);
    await endRefreshReuseWindow();
    const replayed = await refresh(app, clientId, first.refresh_token);
    const afterReplay = await refresh(app, clientId, rotated.refresh_token);

    expect(rotated.refresh_token).not.toBe(first.refresh_token);
    expect(rotated.access_token).not.toBe(first.access_token);
    expect((await readJson(replayed, errorSchema)).error).toBe('invalid_grant');
    expect((await readJson(afterReplay, errorSchema)).error).toBe('invalid_grant');
    expect(await countGrants()).toBe(0);
    expect(reportFailure).toHaveBeenCalledWith({
      name: 'OAuthTokenRefused',
      tags: { 'oauth.client': clientId },
    });
  });

  it('revokes the grant when a token two rotations old is replayed after a thief refreshed twice', async () => {
    const { app, reportFailure } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const stolen = await issueTokens(app, clientId, member);

    const second = await readJson(await refresh(app, clientId, stolen.refresh_token), tokenSchema);
    const third = await readJson(await refresh(app, clientId, second.refresh_token), tokenSchema);
    await endRefreshReuseWindow();
    const replayed = await refresh(app, clientId, stolen.refresh_token);
    const thiefRefresh = await refresh(app, clientId, third.refresh_token);

    expect((await readJson(replayed, errorSchema)).error).toBe('invalid_grant');
    expect((await readJson(thiefRefresh, errorSchema)).error).toBe('invalid_grant');
    expect(await countGrants()).toBe(0);
    expect(reportFailure).toHaveBeenCalledWith({
      name: 'OAuthTokenRefused',
      tags: { 'oauth.client': clientId },
    });
  });

  it('answers a refresh sent again just under two seconds after its rotation with the same tokens, and keeps the grant', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const tokens = await issueTokens(app, clientId, member);
    const rotatedAt = holdClockAtTheEndOfASecond();

    const rotated = await readJson(await refresh(app, clientId, tokens.refresh_token), tokenSchema);
    vi.setSystemTime(rotatedAt + 1_999);
    const sentAgain = await readJson(
      await refresh(app, clientId, tokens.refresh_token),
      sentAgainTokenSchema,
    );
    const renewedAfter = await refresh(app, clientId, rotated.refresh_token);

    expect(sentAgain.refresh_token).toBe(rotated.refresh_token);
    expect(sentAgain.access_token).toBe(rotated.access_token);
    expect(sentAgain.expires_in).toBe(3_598);
    expect(renewedAfter.status).toBe(200);
  });

  it('revokes the grant when a rotated token comes back three seconds after its rotation', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const tokens = await issueTokens(app, clientId, member);
    const rotatedAt = holdClockAtTheEndOfASecond();

    await refresh(app, clientId, tokens.refresh_token);
    vi.setSystemTime(rotatedAt + 3_000);
    const replayed = await refresh(app, clientId, tokens.refresh_token);

    expect((await readJson(replayed, errorSchema)).error).toBe('invalid_grant');
    expect(await countGrants()).toBe(0);
  });

  it('answers two racing refreshes with no server error, and the renewed token keeps renewing', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const tokens = await issueTokens(app, clientId, member);

    const answers = await Promise.all([
      refresh(app, clientId, tokens.refresh_token),
      refresh(app, clientId, tokens.refresh_token),
    ]);

    const renewed = answers.find((answer) => answer.status === 200) ?? Response.error();
    const renewedTokens = await readJson(renewed, tokenSchema);
    expect(answers.every((answer) => answer.status === 200 || answer.status === 400)).toBe(true);
    expect((await refresh(app, clientId, renewedTokens.refresh_token)).status).toBe(200);
    expect(await countGrants()).toBe(1);
  });

  it('keeps the refresh token usable when every attempt to rotate it loses a commit conflict', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const tokens = await issueTokens(app, clientId, member);
    const removeSimulatedConflict = await abortCommitsWritingTable(
      'auth_oauth_refresh_token',
      CONFLICTED_WRITE_MAX_ATTEMPTS,
    );
    let conflicted: Response;
    try {
      conflicted = await refresh(app, clientId, tokens.refresh_token);
    } finally {
      await removeSimulatedConflict();
    }
    const retried = await refresh(app, clientId, tokens.refresh_token);

    expect(conflicted.status).toBe(500);
    expect(retried.status).toBe(200);
    expect(await countGrants()).toBe(1);
  });

  it('spends a code once when two exchanges race, with no server error', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const code = await obtainCode(app, clientId, member);

    const answers = await Promise.all([
      exchangeCode(app, clientId, code),
      exchangeCode(app, clientId, code),
    ]);

    expect(answers.map((answer) => answer.status).toSorted(byAscendingNumber)).toEqual([200, 400]);
    expect(await countGrants()).toBe(1);
  });

  it('keeps a code for a retry when every attempt to claim it loses a commit conflict', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const code = await obtainCode(app, clientId, member);
    const removeSimulatedConflict = await abortCommitsWritingTable(
      'auth_verification',
      CONFLICTED_WRITE_MAX_ATTEMPTS,
    );
    let conflicted: Response;
    try {
      conflicted = await exchangeCode(app, clientId, code);
    } finally {
      await removeSimulatedConflict();
    }
    const retried = await exchangeCode(app, clientId, code);

    expect(conflicted.status).toBe(500);
    expect(retried.status).toBe(200);
    expect(await countGrants()).toBe(1);
  });

  it('refuses a refresh presented by another client without revoking the grant', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const otherClientId = await registerClient(app);
    const tokens = await issueTokens(app, clientId, member);

    const response = await refresh(app, otherClientId, tokens.refresh_token);

    expect((await readJson(response, errorSchema)).error).toBe('invalid_grant');
    expect(await countGrants()).toBe(1);
    expect((await refresh(app, clientId, tokens.refresh_token)).status).toBe(200);
  });

  it('redeems and rotates a refresh token issued before the switch, with or without the resource', async () => {
    const { app } = buildHarness();
    const { clientId } = await seedGrantIssuedBeforeTheSwitch(app);

    const renewed = await refresh(app, clientId, LEGACY_REFRESH_TOKEN, {
      resource: PRODUCTION_RESOURCE,
    });
    const tokens = await readJson(renewed, tokenSchema);
    const renewedAgain = await refresh(app, clientId, tokens.refresh_token);

    expect(renewed.status).toBe(200);
    expect(renewedAgain.status).toBe(200);
  });

  it('answers /mcp for an access token copied from before the switch and for one rotated from a copied grant', async () => {
    const { app } = buildHarness();
    const { clientId } = await seedGrantIssuedBeforeTheSwitch(app);

    const copied = await postToMcp(app, MCP_INITIALIZE_MESSAGE, `Bearer ${LEGACY_ACCESS_TOKEN}`);
    const renewed = await readJson(
      await refresh(app, clientId, LEGACY_REFRESH_TOKEN, { resource: PRODUCTION_RESOURCE }),
      tokenSchema,
    );
    const rotated = await postToMcp(app, MCP_INITIALIZE_MESSAGE, `Bearer ${renewed.access_token}`);

    expect(copied.status).toBe(200);
    expect(rotated.status).toBe(200);
  });

  it('ends every grant of a member who changes password', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const tokens = await issueTokens(app, clientId, member);

    const changed = await jsonRequest(app, '/api/me/password', {
      method: 'PUT',
      body: { currentPassword: TEST_PASSWORD, newPassword: 'another-horse-battery' },
      cookieHeader: member.cookieHeader,
    });
    const response = await refresh(app, clientId, tokens.refresh_token);

    expect(changed.status).toBe(200);
    expect(response.status).toBe(400);
    expect(await countGrants()).toBe(0);
  });

  it('keeps every grant of a member whose current password is wrong', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    await issueTokens(app, clientId, member);

    const refused = await changePassword(app, member, 'not-the-current-password');

    expect(refused.status).toBe(401);
    expect(await countGrants()).toBe(1);
  });

  it('keeps the password and every grant when ending the grants of a password change loses every commit conflict', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    await issueTokens(app, clientId, member);

    const conflicted = await changePasswordWhileCommitsAbort(app, member, 'auth_oauth_consent');

    expect(conflicted.status).toBe(500);
    expect(await countGrants()).toBe(1);
    expect((await loginAsMember(app, member.username, CHANGED_PASSWORD)).status).toBe(401);
    expect((await loginAsMember(app, member.username, TEST_PASSWORD)).status).toBe(200);
  });

  it('ends every grant before the password changes, so losing the password write leaves none alive', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    await issueTokens(app, clientId, member);

    const conflicted = await changePasswordWhileCommitsAbort(app, member, 'auth_account');

    expect(conflicted.status).toBe(500);
    expect(await countGrants()).toBe(0);
    expect((await loginAsMember(app, member.username, CHANGED_PASSWORD)).status).toBe(401);
  });

  it('stops listing the grants of a member who changes password before any assistant calls again', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    await issueTokens(app, clientId, member);

    const changed = await jsonRequest(app, '/api/me/password', {
      method: 'PUT',
      body: { currentPassword: TEST_PASSWORD, newPassword: 'another-horse-battery' },
      cookieHeader: member.cookieHeader,
    });
    const renewedCookie = extractSessionCookie(changed);
    const listed = await readJson(
      await jsonRequest(app, '/api/assistant-grants', {
        cookieHeader: `${SESSION_COOKIE_NAME}=${renewedCookie ?? ''}`,
      }),
      grantsSchema,
    );

    expect(changed.status).toBe(200);
    expect(renewedCookie).not.toBeNull();
    expect(listed.grants).toEqual([]);
  });

  it('revokes a grant for a client that presents its token, and answers 200 for an unknown one', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    const tokens = await issueTokens(app, clientId, member);

    const revoked = await postForm(app, '/oauth/revoke', {
      token: tokens.refresh_token,
      client_id: clientId,
    });
    const unknown = await postForm(app, '/oauth/revoke', {
      token: 'never-issued',
      client_id: clientId,
    });
    const malformed = await postForm(app, '/oauth/revoke', {});

    expect(revoked.status).toBe(200);
    expect(unknown.status).toBe(200);
    expect(malformed.status).toBe(400);
    expect(await countGrants()).toBe(0);
    expect((await refresh(app, clientId, tokens.refresh_token)).status).toBe(400);
  });

  it('fails a registration the database refuses, with its cause on the wide event and no value of it anywhere', async () => {
    const { app } = buildHarness();
    const printed = capturePrintedLines();

    const response = await answerWhileSchemaBroken(
      {
        breaking: sql`ALTER TABLE auth_oauth_client ADD CONSTRAINT refuse_every_client CHECK (false) NOT VALID`,
        repairing: sql`ALTER TABLE auth_oauth_client DROP CONSTRAINT refuse_every_client`,
      },
      async () =>
        await register(app, {
          ...CLAUDE_CODE_REGISTRATION,
          client_name: 'Assistant of Ada Lovelace',
        }),
    );

    expect(response.status).toBe(500);
    expect(printed.readStderr()).toBe('');
    expect(printed.readStdout()).not.toContain('Ada Lovelace');
    expect(printed.readWideEvents()).toEqual([
      expect.objectContaining({
        outcome: 'failed',
        'error.code': '23514',
        'error.failed_query': expect.stringContaining('insert into "auth_oauth_client"'),
      }),
    ]);
  });

  it.each(['auth_oauth_access_token', 'auth_oauth_refresh_token'])(
    'fails a revocation while %s cannot be read, and says so on the wide event without its token',
    async (tableName) => {
      const { app } = buildHarness();
      const clientId = await registerClient(app);
      const table = sql.identifier(tableName);
      const printed = capturePrintedLines();

      const response = await answerWhileSchemaBroken(
        {
          breaking: sql`ALTER TABLE ${table} RENAME TO unreadable_table`,
          repairing: sql`ALTER TABLE unreadable_table RENAME TO ${table}`,
        },
        async () =>
          await postForm(app, '/oauth/revoke', { token: 'token-of-ada', client_id: clientId }),
      );

      expect(response.status).toBe(500);
      expect(printed.readStderr()).toBe('');
      expect(printed.readStdout()).not.toContain('token-of-ada');
      expect(printed.readStdout()).not.toContain(hashTokenHex('token-of-ada'));
      expect(printed.readStdout()).not.toContain('Failed query');
      expect(printed.readWideEvents()).toEqual([
        expect.objectContaining({
          outcome: 'failed',
          'http.response.status_code': 500,
          'account_handling.failure_types': ['FailureLoggedAsText'],
          'account_handling.failure_stacks': [expect.stringContaining('oauth-provider')],
        }),
      ]);
    },
  );

  it("lists a member's own grants and revokes one from the Account page, never another member's", async () => {
    const { app } = buildHarness();
    const owner = await signInMember(app, 'Hugo');
    const other = await signInMember(app, 'Léa');
    const clientId = await registerClient(app);
    await issueTokens(app, clientId, owner);

    const unauthenticated = await jsonRequest(app, '/api/assistant-grants');
    const listed = await readJson(
      await jsonRequest(app, '/api/assistant-grants', { cookieHeader: owner.cookieHeader }),
      grantsSchema,
    );
    const seenByOther = await readJson(
      await jsonRequest(app, '/api/assistant-grants', { cookieHeader: other.cookieHeader }),
      grantsSchema,
    );
    const grantId = listed.grants[0]?.id ?? '';
    const deletedByOther = await jsonRequest(app, `/api/assistant-grants/${grantId}`, {
      method: 'DELETE',
      cookieHeader: other.cookieHeader,
    });
    const deletedByOwner = await jsonRequest(app, `/api/assistant-grants/${grantId}`, {
      method: 'DELETE',
      cookieHeader: owner.cookieHeader,
    });

    expect(unauthenticated.status).toBe(401);
    expect(listed.grants).toEqual([
      expect.objectContaining({ clientName: 'Claude Code (pragma)', lastUsedAt: null }),
    ]);
    expect(seenByOther.grants).toEqual([]);
    expect(deletedByOther.status).toBe(404);
    expect(await readJson(deletedByOther, errorSchema)).toEqual({
      error: 'assistant-grant-not-found',
    });
    expect(deletedByOwner.status).toBe(200);
    expect(await countGrants()).toBe(0);
  });

  it('lists a connection made before the switch under the name its client registered', async () => {
    const { app } = buildHarness();
    await seedGrantIssuedBeforeTheSwitch(app);
    await bootstrapSharedPassword(app);
    const signedIn = await loginAsMember(app, 'hugo');
    const cookieHeader = `${SESSION_COOKIE_NAME}=${extractSessionCookie(signedIn) ?? ''}`;

    const listed = await readJson(
      await jsonRequest(app, '/api/assistant-grants', { cookieHeader }),
      grantsSchema,
    );

    expect(listed.grants.map((grant) => grant.clientName)).toEqual(['Claude']);
  });

  it('deletes the grants and pending codes of a deleted member', async () => {
    const { app } = buildHarness();
    const member = await signInMember(app, 'Hugo');
    const clientId = await registerClient(app);
    await issueTokens(app, clientId, member);
    await obtainCode(app, clientId, member);

    await deleteMemberWithLinks(member.memberId);

    expect(await countGrants()).toBe(0);
    const codes = await testDatabase()
      .select({ id: authVerificationTable.id })
      .from(authVerificationTable);
    expect(codes).toEqual([]);
  });
});
