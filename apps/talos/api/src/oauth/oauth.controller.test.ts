import {
  authOAuthAccessTokenTable,
  authOAuthClientTable,
  authOAuthRefreshTokenTable,
  authSessionTable,
  authVerificationTable,
} from '@borso/shared/account-handling/account-handling-schema';
import { count, eq, isNull, like } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  approveConsent,
  approveSignedConsent,
  ASSISTANT_CALLBACK,
  authorizationParameters,
  authorize,
  buildAssistantHarness,
  connectAssistant,
  exchangeCode,
  openMcpClient,
  PASSKEY_ORIGIN,
  postForm,
  postToMcp,
  readIssuedCode,
  readJson,
  readSignedConsentQuery,
  registerClient,
  registerOwnerPasskey,
  RFC_7636_CHALLENGE,
  startConsent,
  TEST_ISSUER,
  useAssistantEnvironment,
} from '../../../test/assistant-utils';
import { requestJson, signIn } from '../../../test/app-utils';
import { insertLegacyGrant, runAccountCopy } from '../../../test/legacy-account-utils';
import { createSoftwareAuthenticator } from '../../../test/software-authenticator';
import { getDatabase } from '../database/client';
import { assistantGrantUseTable } from './oauth.schema';
import { AssistantTokenReplayedError } from './oauth.types';
import { LAST_USE_WRITE_INTERVAL_MS } from './token.core';

const OVERLONG_STATE_LENGTH = 1_001;

const OTHER_CLIENT_ADDRESS = '198.51.100.9';
const REGISTRATIONS_PER_HOUR = 10;
const DAYS_BEFORE_SWEEP = 31;
const MILLISECONDS_PER_DAY = 86_400_000;
const ONE_DAY_MS = MILLISECONDS_PER_DAY;
const PRAGMA_RESOURCE = 'https://pragma.borso.fr/mcp';
const TALOS_RESOURCE = `${TEST_ISSUER}/mcp`;
const AUTHORIZATION_CODE_ROW = '%"type":"authorization_code"%';
const INITIALIZE_REQUEST = {
  jsonrpc: '2.0',
  id: 1,
  method: 'initialize',
  params: {
    protocolVersion: '2025-06-18',
    capabilities: {},
    clientInfo: { name: 'probe', version: '1.0.0' },
  },
};

const tokenSchema = z.object({
  access_token: z.string().min(30),
  token_type: z.literal('Bearer'),
  expires_in: z.literal(3_600),
  refresh_token: z.string().min(30),
  scope: z.string().includes('talos'),
});
const errorSchema = z.object({ error: z.string() });
const grantsSchema = z.object({
  items: z.array(
    z.object({
      id: z.uuid(),
      clientName: z.string().nullable(),
      createdAt: z.string(),
      lastUsedAt: z.string().nullable(),
    }),
  ),
});

type App = Parameters<typeof postForm>[0];

async function countClients(): Promise<number> {
  const rows = await getDatabase().select({ rows: count() }).from(authOAuthClientTable);
  return rows[0]?.rows ?? 0;
}

async function countLiveRefreshTokens(): Promise<number> {
  const rows = await getDatabase()
    .select({ rows: count() })
    .from(authOAuthRefreshTokenTable)
    .where(isNull(authOAuthRefreshTokenTable.revoked));
  return rows[0]?.rows ?? 0;
}

async function countAuthorizationCodes(): Promise<number> {
  const rows = await getDatabase()
    .select({ rows: count() })
    .from(authVerificationTable)
    .where(like(authVerificationTable.value, AUTHORIZATION_CODE_ROW));
  return rows[0]?.rows ?? 0;
}

function sortedStatuses(responses: readonly Response[]): number[] {
  return responses.map((response) => response.status).sort((left, right) => left - right);
}

async function listGrantsAsOwner(app: App, cookie: string) {
  return await readJson(await requestJson(app, '/api/oauth/grants', { cookie }), grantsSchema);
}

async function refresh(app: App, clientId: string, token: string, resource?: string) {
  return await postForm(app, '/oauth/token', {
    grant_type: 'refresh_token',
    refresh_token: token,
    client_id: clientId,
    ...(resource === undefined ? {} : { resource }),
  });
}

// @FollowsBlueprint test-back-e2e
describe('oauth controller (back-e2e)', () => {
  useAssistantEnvironment();

  it('publishes the authorization server and protected resource metadata, path-suffixed form included', async () => {
    const { app } = buildAssistantHarness();

    const server = await (await requestJson(app, '/.well-known/oauth-authorization-server')).json();
    expect(server).toEqual({
      issuer: TEST_ISSUER,
      authorization_endpoint: `${TEST_ISSUER}/oauth/authorize`,
      token_endpoint: `${TEST_ISSUER}/oauth/token`,
      registration_endpoint: `${TEST_ISSUER}/oauth/register`,
      revocation_endpoint: `${TEST_ISSUER}/oauth/revoke`,
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      revocation_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['talos'],
    });
    for (const path of [
      '/.well-known/oauth-protected-resource',
      '/.well-known/oauth-protected-resource/mcp',
    ]) {
      expect(await (await requestJson(app, path)).json()).toEqual({
        resource: `${TEST_ISSUER}/mcp`,
        resource_name: 'talos',
        authorization_servers: [TEST_ISSUER],
        scopes_supported: ['talos'],
        bearer_methods_supported: ['header'],
      });
    }
  });

  it('registers a public client with an https or loopback address, and refuses any other address', async () => {
    const { app } = buildAssistantHarness();

    const accepted = await requestJson(app, '/oauth/register', {
      method: 'POST',
      body: {
        client_name: 'Claude',
        redirect_uris: [ASSISTANT_CALLBACK, 'http://127.0.0.1:1/cb'],
        token_endpoint_auth_method: 'client_secret_basic',
      },
    });
    expect(accepted.status).toBe(201);
    expect(await accepted.json()).toMatchObject({
      client_name: 'Claude',
      redirect_uris: [ASSISTANT_CALLBACK, 'http://127.0.0.1:1/cb'],
      token_endpoint_auth_method: 'none',
      grant_types: ['authorization_code', 'refresh_token'],
    });

    const refused = await requestJson(app, '/oauth/register', {
      method: 'POST',
      body: { redirect_uris: ['http://claude.ai/callback'] },
    });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toEqual({ error: 'invalid_redirect_uri' });

    const malformed = await requestJson(app, '/oauth/register', { method: 'POST', body: {} });
    expect(await malformed.json()).toEqual({ error: 'invalid_client_metadata' });
  });

  it('names a client that gave no name after the hosts it redirects to', async () => {
    const { app } = buildAssistantHarness();
    const clientId = await requestJson(app, '/oauth/register', {
      method: 'POST',
      body: { redirect_uris: [ASSISTANT_CALLBACK] },
    });
    expect(await clientId.json()).toMatchObject({ client_name: 'claude.ai' });
  });

  it('refuses the eleventh registration in an hour from one address', async () => {
    const harness = buildAssistantHarness();
    for (let registration = 0; registration < REGISTRATIONS_PER_HOUR; registration += 1) {
      await registerClient(harness.app);
    }

    const eleventh = await requestJson(harness.app, '/oauth/register', {
      method: 'POST',
      body: { redirect_uris: [ASSISTANT_CALLBACK] },
    });
    expect(eleventh.status).toBe(429);
    expect(await eleventh.json()).toEqual({ error: 'rate-limited' });

    expect(await registerClient(harness.app, OTHER_CLIENT_ADDRESS)).toEqual(expect.any(String));
    harness.clock.now = new Date(harness.clock.now.getTime() + 61 * 60_000);
    expect(await registerClient(harness.app)).toEqual(expect.any(String));
  });

  it('lets ten of eleven registrations sent at once from one address through', async () => {
    const { app } = buildAssistantHarness();

    const registrations = await Promise.all(
      Array.from(
        { length: REGISTRATIONS_PER_HOUR + 1 },
        async () =>
          await requestJson(app, '/oauth/register', {
            method: 'POST',
            body: { redirect_uris: [ASSISTANT_CALLBACK] },
          }),
      ),
    );

    expect(sortedStatuses(registrations)).toEqual([...Array<number>(10).fill(201), 429]);
    expect(await countClients()).toBe(REGISTRATIONS_PER_HOUR);
  });

  it('lets ten clients an hour register from one address, whatever registrations it got refused', async () => {
    const { app } = buildAssistantHarness();
    const refused = await Promise.all(
      [1, 2].map(
        async () =>
          await requestJson(app, '/oauth/register', {
            method: 'POST',
            body: { redirect_uris: ['http://not-a-loopback.example/callback'] },
          }),
      ),
    );
    const registrations = await Promise.all(
      Array.from(
        { length: REGISTRATIONS_PER_HOUR + 1 },
        async () =>
          await requestJson(app, '/oauth/register', {
            method: 'POST',
            body: { redirect_uris: [ASSISTANT_CALLBACK] },
          }),
      ),
    );

    expect(sortedStatuses(refused)).toEqual([400, 400]);
    expect(sortedStatuses(registrations)).toEqual([...Array<number>(10).fill(201), 429]);
  });

  it('keeps a grant listed and revocable when the sweep runs during its code exchange', async () => {
    const harness = buildAssistantHarness();
    const owner = await registerOwnerPasskey(harness.app);
    const clientId = await registerClient(harness.app);
    await getDatabase()
      .update(authOAuthClientTable)
      .set({ createdAt: new Date(Date.now() - DAYS_BEFORE_SWEEP * MILLISECONDS_PER_DAY) })
      .where(eq(authOAuthClientTable.clientId, clientId));
    const code = await readIssuedCode(
      await approveConsent(harness.app, owner, authorizationParameters(clientId)),
    );

    const [exchange] = await Promise.all([
      exchangeCode(harness.app, clientId, code),
      registerClient(harness.app, OTHER_CLIENT_ADDRESS),
    ]);

    expect(exchange.status).toBe(200);
    const { items } = await listGrantsAsOwner(harness.app, await signIn());
    expect(items).toHaveLength(1);
  });

  it('lists a grant whose client row is gone with no name, and still revokes it', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);
    await getDatabase()
      .delete(authOAuthClientTable)
      .where(eq(authOAuthClientTable.clientId, tokens.clientId));
    const cookie = await signIn();

    const { items } = await listGrantsAsOwner(harness.app, cookie);
    expect(items).toEqual([expect.objectContaining({ clientName: null })]);
    await requestJson(harness.app, `/api/oauth/grants/${items[0]?.id ?? ''}`, {
      method: 'DELETE',
      cookie,
    });

    expect(await countLiveRefreshTokens()).toBe(0);
    expect(
      (await postToMcp(harness.app, INITIALIZE_REQUEST, `Bearer ${tokens.accessToken}`)).status,
    ).toBe(401);
  });

  it('sweeps clients older than 30 days that hold no grant when another registers', async () => {
    const harness = buildAssistantHarness();
    const owner = await registerOwnerPasskey(harness.app);
    const kept = await connectAssistant(harness.app, owner);
    const swept = await registerClient(harness.app);
    harness.clock.now = new Date(
      harness.clock.now.getTime() + DAYS_BEFORE_SWEEP * MILLISECONDS_PER_DAY,
    );

    await registerClient(harness.app);

    const remaining = await getDatabase()
      .select({ id: authOAuthClientTable.clientId })
      .from(authOAuthClientTable);
    const remainingIds = remaining.map((client) => client.id);
    expect(remainingIds).toContain(kept.clientId);
    expect(remainingIds).not.toContain(swept);
    expect(remainingIds).toHaveLength(2);
  });

  it('never redirects an unknown client or an unregistered address to the client, and redirects other faults back', async () => {
    const { app } = buildAssistantHarness();
    const clientId = await registerClient(app);

    const unknownClient = await authorize(app, authorizationParameters('no-such-client'));
    expect(unknownClient.status).toBe(302);
    expect(unknownClient.headers.get('location')).toBe(
      `${TEST_ISSUER}/oauth/consent?error=invalid_client`,
    );

    const otherAddress = await authorize(
      app,
      authorizationParameters(clientId, { redirect_uri: 'https://evil.example/cb' }),
    );
    expect(otherAddress.status).toBe(302);
    expect(otherAddress.headers.get('location')).toBe(
      `${TEST_ISSUER}/oauth/consent?error=invalid_redirect_uri`,
    );

    const overlongState = await authorize(
      app,
      authorizationParameters(clientId, { state: 'x'.repeat(OVERLONG_STATE_LENGTH) }),
    );
    expect(overlongState.status).toBe(302);
    expect(overlongState.headers.get('location')).toBe(
      `${TEST_ISSUER}/oauth/consent?error=invalid_request`,
    );

    const plainChallenge = await authorize(
      app,
      authorizationParameters(clientId, { code_challenge_method: 'plain' }),
    );
    expect(plainChallenge.status).toBe(302);
    expect(plainChallenge.headers.get('location')).toBe(
      `${ASSISTANT_CALLBACK}?error=invalid_request&state=opaque-state`,
    );
  });

  it('sends a valid request to the consent page of the site with the whole query, signed', async () => {
    const { app } = buildAssistantHarness();
    const clientId = await registerClient(app);
    const parameters = authorizationParameters(clientId, { scope: 'talos' });

    const response = await authorize(app, parameters);

    expect(response.status).toBe(302);
    const location = new URL(response.headers.get('location') ?? '');
    expect(`${location.origin}${location.pathname}`).toBe(`${TEST_ISSUER}/oauth/consent`);
    expect(Object.fromEntries(location.searchParams)).toMatchObject({
      ...parameters,
      scope: 'talos offline_access',
      prompt: 'consent',
      sig: expect.any(String),
      exp: expect.any(String),
    });
  });

  it('answers the client name, the assertion options and the refusal address for a valid request', async () => {
    const { app } = buildAssistantHarness();
    const clientId = await registerClient(app);

    const consent = await startConsent(
      app,
      await readSignedConsentQuery(app, authorizationParameters(clientId)),
    );

    expect(consent.clientName).toBe('Claude');
    expect(consent.options).toMatchObject({ rpId: 'localhost', userVerification: 'required' });
    expect(consent.refusalRedirect).toBe(
      `${ASSISTANT_CALLBACK}?error=access_denied&state=opaque-state`,
    );
  });

  it('refuses consent options for a request that does not hold together', async () => {
    const { app } = buildAssistantHarness();
    const clientId = await registerClient(app);

    const response = await requestJson(app, '/oauth/authorize/options', {
      method: 'POST',
      body: {
        oauthQuery: new URLSearchParams(
          authorizationParameters(clientId, { redirect_uri: 'https://evil.example' }),
        ).toString(),
      },
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Demande d'autorisation invalide." });
  });

  it('refuses an approval whose query was not signed by this server', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    const unsigned = new URLSearchParams(authorizationParameters(clientId)).toString();

    const approval = await approveSignedConsent(app, owner, unsigned);

    expect(approval.status).toBe(400);
    expect(await approval.json()).toEqual({ error: "Demande d'autorisation invalide." });
    expect(await countAuthorizationCodes()).toBe(0);
  });

  it('runs the whole flow, and the code cannot be spent twice', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);

    const approval = await approveConsent(app, owner, authorizationParameters(clientId));
    expect(approval.status).toBe(200);
    expect(approval.headers.get('set-cookie')).toBeNull();
    const code = await readIssuedCode(approval);
    const codes = await getDatabase().select().from(authVerificationTable);
    expect(await countAuthorizationCodes()).toBe(1);
    expect(JSON.stringify(codes)).not.toContain(code);

    const first = await exchangeCode(app, clientId, code);
    expect(first.status).toBe(200);
    expect(first.headers.get('cache-control')).toContain('no-store');
    const tokens = await readJson(first, tokenSchema);
    const stored = JSON.stringify([
      await getDatabase().select().from(authOAuthRefreshTokenTable),
      await getDatabase().select().from(authOAuthAccessTokenTable),
    ]);
    expect(stored).not.toContain(tokens.access_token);
    expect(stored).not.toContain(tokens.refresh_token);

    const mcp = await openMcpClient(app, tokens.access_token);
    expect((await mcp.listTools()).tools.length).toBeGreaterThan(0);

    const second = await exchangeCode(app, clientId, code);
    expect(second.status).toBe(400);
    expect(await second.json()).toMatchObject({ error: 'invalid_grant' });
    expect((await postToMcp(app, INITIALIZE_REQUEST, `Bearer ${tokens.access_token}`)).status).toBe(
      401,
    );
  });

  it('spends a code once when two exchanges of it arrive at once', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    const code = await readIssuedCode(
      await approveConsent(app, owner, authorizationParameters(clientId)),
    );

    const exchanges = await Promise.all([
      exchangeCode(app, clientId, code),
      exchangeCode(app, clientId, code),
    ]);

    expect(sortedStatuses(exchanges)).toEqual([200, 400]);
    expect(await countLiveRefreshTokens()).toBe(1);
    expect(await countAuthorizationCodes()).toBe(0);
  });

  it('issues one code when one consent assertion is sent twice at once', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    const oauthQuery = await readSignedConsentQuery(app, authorizationParameters(clientId));
    const { options } = await startConsent(app, oauthQuery);
    const response = owner.authenticate(options.challenge, PASSKEY_ORIGIN);
    const approve = async () =>
      await requestJson(app, '/oauth/authorize/approval', {
        method: 'POST',
        body: { oauthQuery, response },
      });

    const approvals = await Promise.all([approve(), approve()]);

    expect(sortedStatuses(approvals)).toEqual([200, 401]);
    expect(await countAuthorizationCodes()).toBe(1);
  });

  it('sets no cookie on approval, and the session it opens for the code lasts one day', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    const sessionsBefore = await getDatabase().select().from(authSessionTable);

    const approval = await approveConsent(app, owner, authorizationParameters(clientId));

    expect(approval.headers.get('set-cookie')).toBeNull();
    const sessionsAfter = await getDatabase().select().from(authSessionTable);
    expect(sessionsAfter).toHaveLength(sessionsBefore.length + 1);
    const opened = sessionsAfter.find(
      (session) => !sessionsBefore.some((before) => before.id === session.id),
    );
    expect(opened?.expiresAt.getTime()).toBeLessThanOrEqual(Date.now() + ONE_DAY_MS);
  });

  it('refuses an assertion made without user verification', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);

    const approval = await approveConsent(app, owner, authorizationParameters(clientId), {
      isUserVerified: false,
    });

    expect(approval.status).toBe(401);
    expect(await countAuthorizationCodes()).toBe(0);
  });

  it('issues no code when the passkey is not recognised', async () => {
    const { app } = buildAssistantHarness();
    await registerOwnerPasskey(app);
    const stranger = createSoftwareAuthenticator('localhost');
    const clientId = await registerClient(app);

    const approval = await approveConsent(app, stranger, authorizationParameters(clientId));

    expect(approval.status).toBe(401);
    expect(await approval.json()).toEqual({ error: "La passkey n'a pas été reconnue." });
    expect(await countAuthorizationCodes()).toBe(0);
  });

  it('refuses a login challenge at approval', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    const loginOptions = await requestJson(app, '/api/auth/login/options', { method: 'POST' });
    const { challenge } = await readJson(loginOptions, z.object({ challenge: z.string() }));

    const approval = await requestJson(app, '/oauth/authorize/approval', {
      method: 'POST',
      body: {
        oauthQuery: await readSignedConsentQuery(app, authorizationParameters(clientId)),
        response: owner.authenticate(challenge, PASSKEY_ORIGIN),
      },
    });

    expect(approval.status).toBe(401);
    expect(await countAuthorizationCodes()).toBe(0);
  });

  it('refuses a consent challenge at sign-in', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    const { options } = await startConsent(
      app,
      await readSignedConsentQuery(app, authorizationParameters(clientId)),
    );

    const signInAttempt = await requestJson(app, '/api/auth/login/verification', {
      method: 'POST',
      body: { response: owner.authenticate(options.challenge, PASSKEY_ORIGIN) },
    });

    expect(signInAttempt.status).toBe(401);
  });

  it('shares the per-address attempt limit with sign-in', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    for (let attempt = 0; attempt < 10; attempt += 1) {
      await requestJson(app, '/api/auth/login/verification', {
        method: 'POST',
        body: { response: { id: 'unknown', rawId: 'unknown' } },
      });
    }

    const approval = await approveConsent(app, owner, authorizationParameters(clientId));

    expect(approval.status).toBe(429);
  });

  it('refuses an approval for a request that does not hold together, before reading the passkey', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    const { options } = await startConsent(
      app,
      await readSignedConsentQuery(app, authorizationParameters(clientId)),
    );

    const approval = await requestJson(app, '/oauth/authorize/approval', {
      method: 'POST',
      body: {
        oauthQuery: new URLSearchParams(
          authorizationParameters(clientId, { code_challenge: 'short' }),
        ).toString(),
        response: owner.authenticate(options.challenge, PASSKEY_ORIGIN),
      },
    });

    expect(approval.status).toBe(400);
    expect(await countAuthorizationCodes()).toBe(0);
  });

  it('refuses a wrong verifier, an expired code and an unsupported grant type', async () => {
    const harness = buildAssistantHarness();
    const owner = await registerOwnerPasskey(harness.app);
    const clientId = await registerClient(harness.app);
    const parameters = authorizationParameters(clientId);

    const wrongVerifierCode = await readIssuedCode(
      await approveConsent(harness.app, owner, parameters),
    );
    const wrongVerifier = await postForm(harness.app, '/oauth/token', {
      grant_type: 'authorization_code',
      code: wrongVerifierCode,
      client_id: clientId,
      redirect_uri: ASSISTANT_CALLBACK,
      code_verifier: 'x'.repeat(43),
    });
    expect(await wrongVerifier.json()).toMatchObject({ error: 'invalid_grant' });

    const expiringCode = await readIssuedCode(await approveConsent(harness.app, owner, parameters));
    await getDatabase()
      .update(authVerificationTable)
      .set({ expiresAt: new Date(Date.now() - 1000) })
      .where(like(authVerificationTable.value, AUTHORIZATION_CODE_ROW));
    expect(await (await exchangeCode(harness.app, clientId, expiringCode)).json()).toMatchObject({
      error: 'invalid_grant',
    });

    const unsupported = await postForm(harness.app, '/oauth/token', { grant_type: 'password' });
    expect(await unsupported.json()).toMatchObject({ error: 'unsupported_grant_type' });
  });

  it('rotates the refresh token, and a replay of the old one revokes the grant and is reported', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);

    const rotated = await readJson(
      await refresh(harness.app, tokens.clientId, tokens.refreshToken),
      tokenSchema,
    );
    expect(rotated.refresh_token).not.toBe(tokens.refreshToken);

    const replay = await refresh(harness.app, tokens.clientId, tokens.refreshToken);
    expect(await replay.json()).toMatchObject({ error: 'invalid_grant' });
    expect(await countLiveRefreshTokens()).toBe(0);
    expect(harness.reportFailure).toHaveBeenCalledExactlyOnceWith(
      expect.any(AssistantTokenReplayedError),
    );
    expect(
      (await postToMcp(harness.app, INITIALIZE_REQUEST, `Bearer ${rotated.access_token}`)).status,
    ).toBe(401);
  });

  it('rotates once when two refreshes of one token arrive at once, and the loser revokes the grant', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);

    const refreshes = await Promise.all([
      refresh(harness.app, tokens.clientId, tokens.refreshToken),
      refresh(harness.app, tokens.clientId, tokens.refreshToken),
    ]);

    expect(sortedStatuses(refreshes)).toEqual([200, 400]);
    expect(await countLiveRefreshTokens()).toBe(0);
    expect(harness.reportFailure).toHaveBeenCalledExactlyOnceWith(
      expect.any(AssistantTokenReplayedError),
    );
  });

  it('revokes the grant when a token two rotations old is replayed', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);
    const once = await readJson(
      await refresh(harness.app, tokens.clientId, tokens.refreshToken),
      tokenSchema,
    );
    const twice = await readJson(
      await refresh(harness.app, tokens.clientId, once.refresh_token),
      tokenSchema,
    );

    await refresh(harness.app, tokens.clientId, tokens.refreshToken);

    expect(
      await (await refresh(harness.app, tokens.clientId, twice.refresh_token)).json(),
    ).toMatchObject({ error: 'invalid_grant' });
  });

  it('refuses a refresh presented by another client without revoking the grant', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);
    const otherClientId = await registerClient(harness.app);

    const refused = await refresh(harness.app, otherClientId, tokens.refreshToken);

    expect(await refused.json()).toMatchObject({ error: 'invalid_grant' });
    expect(await countLiveRefreshTokens()).toBe(1);
    expect(harness.reportFailure).not.toHaveBeenCalled();
  });

  it('always answers 200 to a revocation, and the revoked token stops working', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);

    const unknown = await postForm(harness.app, '/oauth/revoke', {
      token: 'never-issued',
      client_id: tokens.clientId,
    });
    expect(unknown.status).toBe(200);

    const revoked = await postForm(harness.app, '/oauth/revoke', {
      token: tokens.accessToken,
      client_id: tokens.clientId,
    });
    expect(revoked.status).toBe(200);
    expect(
      (await postToMcp(harness.app, INITIALIZE_REQUEST, `Bearer ${tokens.accessToken}`)).status,
    ).toBe(401);
  });

  it('answers invalid_request to a revocation that carries no token', async () => {
    const harness = buildAssistantHarness();
    const clientId = await registerClient(harness.app);

    const missing = await postForm(harness.app, '/oauth/revoke', { client_id: clientId });

    expect(missing.status).toBe(400);
    expect(await missing.json()).toMatchObject({ error: 'invalid_request' });
  });

  it('lists the grants with client name, creation and last use, behind the session', async () => {
    const harness = buildAssistantHarness();
    const before = Date.now();
    await connectAssistant(harness.app);

    expect((await requestJson(harness.app, '/api/oauth/grants')).status).toBe(401);

    const listed = await readJson(
      await requestJson(harness.app, '/api/oauth/grants', { cookie: await signIn() }),
      grantsSchema,
    );
    expect(listed.items).toEqual([
      {
        id: expect.any(String),
        clientName: 'Claude',
        createdAt: expect.any(String),
        lastUsedAt: null,
      },
    ]);
    expect(Date.parse(listed.items[0]?.createdAt ?? '')).toBeGreaterThanOrEqual(before - 1000);
  });

  it('shows the last call to /mcp as the last use, never a refresh, written at most every five minutes', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);
    const cookie = await signIn();
    const callMcp = async () =>
      await postToMcp(harness.app, INITIALIZE_REQUEST, `Bearer ${tokens.accessToken}`);
    const readLastUse = async () =>
      (await listGrantsAsOwner(harness.app, cookie)).items[0]?.lastUsedAt;
    const firstCall = harness.clock.now;

    const rotated = await refresh(harness.app, tokens.clientId, tokens.refreshToken);
    const afterRefresh = await readLastUse();
    await callMcp();
    const afterFirstCall = await readLastUse();
    harness.clock.now = new Date(firstCall.getTime() + LAST_USE_WRITE_INTERVAL_MS - 1);
    await callMcp();
    const withinInterval = await readLastUse();
    harness.clock.now = new Date(firstCall.getTime() + LAST_USE_WRITE_INTERVAL_MS);
    await callMcp();
    const afterInterval = await readLastUse();

    expect(rotated.status).toBe(200);
    expect(afterRefresh).toBeNull();
    expect(afterFirstCall).toBe(firstCall.toISOString());
    expect(withinInterval).toBe(firstCall.toISOString());
    expect(afterInterval).toBe(harness.clock.now.toISOString());
  });

  it('revokes one grant, and its access token answers 401 at the next call', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);
    const cookie = await signIn();
    const { items } = await listGrantsAsOwner(harness.app, cookie);
    const grantId = items[0]?.id ?? '';

    const revoked = await requestJson(harness.app, `/api/oauth/grants/${grantId}`, {
      method: 'DELETE',
      cookie,
    });
    expect(await revoked.json()).toEqual({ ok: true });
    const again = await requestJson(harness.app, `/api/oauth/grants/${grantId}`, {
      method: 'DELETE',
      cookie,
    });
    expect(again.status).toBe(200);

    expect(
      (await postToMcp(harness.app, INITIALIZE_REQUEST, `Bearer ${tokens.accessToken}`)).status,
    ).toBe(401);
    expect(
      (await requestJson(harness.app, `/api/oauth/grants/${grantId}`, { method: 'DELETE' })).status,
    ).toBe(401);
    expect(await getDatabase().select().from(assistantGrantUseTable)).toEqual([]);
  });

  it('refuses every token, code, client and resource another authorization server issued', async () => {
    const harness = buildAssistantHarness();
    const owner = await registerOwnerPasskey(harness.app);
    const clientId = await registerClient(harness.app);

    const foreignClient = await authorize(harness.app, authorizationParameters('pragma-client'));
    expect(foreignClient.headers.get('location')).toBe(
      `${TEST_ISSUER}/oauth/consent?error=invalid_client`,
    );

    const foreignResourceAtAuthorize = await authorize(
      harness.app,
      authorizationParameters(clientId, { resource: PRAGMA_RESOURCE }),
    );
    expect(foreignResourceAtAuthorize.headers.get('location')).toContain('error=invalid_target');

    const code = await readIssuedCode(
      await approveConsent(harness.app, owner, authorizationParameters(clientId)),
    );
    const foreignResourceAtToken = await postForm(harness.app, '/oauth/token', {
      grant_type: 'authorization_code',
      code,
      client_id: clientId,
      redirect_uri: ASSISTANT_CALLBACK,
      code_verifier: 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk',
      resource: PRAGMA_RESOURCE,
    });
    expect(foreignResourceAtToken.status).toBe(400);
    expect(await foreignResourceAtToken.json()).toMatchObject({ error: 'invalid_target' });

    const foreignAccess = await postToMcp(
      harness.app,
      INITIALIZE_REQUEST,
      `Bearer ${'a'.repeat(43)}`,
    );
    expect(foreignAccess.status).toBe(401);
    const foreignRefresh = await refresh(
      harness.app,
      clientId,
      `${'f'.repeat(43)}.${'s'.repeat(43)}`,
    );
    expect(await readJson(foreignRefresh, errorSchema)).toMatchObject({ error: 'invalid_grant' });

    const metadata = JSON.stringify([
      await (await requestJson(harness.app, '/.well-known/oauth-authorization-server')).json(),
      await (await requestJson(harness.app, '/.well-known/oauth-protected-resource/mcp')).json(),
    ]);
    const addresses = metadata.match(/https?:\/\/[^"]+/g) ?? [];
    expect(addresses.every((address) => address.startsWith(TEST_ISSUER))).toBe(true);
  });

  it('stores the code bound to its client, address and challenge', async () => {
    const harness = buildAssistantHarness();
    const owner = await registerOwnerPasskey(harness.app);
    const clientId = await registerClient(harness.app);

    await approveConsent(harness.app, owner, authorizationParameters(clientId));

    const [stored] = await getDatabase()
      .select()
      .from(authVerificationTable)
      .where(like(authVerificationTable.value, AUTHORIZATION_CODE_ROW));
    expect(JSON.parse(stored?.value ?? '{}')).toMatchObject({
      userId: 'owner',
      query: {
        client_id: clientId,
        redirect_uri: ASSISTANT_CALLBACK,
        code_challenge: RFC_7636_CHALLENGE,
      },
    });
  });

  it('redeems and rotates a refresh token issued before the switch, and its access token still answers', async () => {
    const harness = buildAssistantHarness();
    await registerOwnerPasskey(harness.app);
    const legacy = await insertLegacyGrant(ASSISTANT_CALLBACK, new Date());
    await runAccountCopy();

    const mcp = await openMcpClient(harness.app, legacy.accessToken);
    expect((await mcp.listTools()).tools.length).toBeGreaterThan(0);

    const rotated = await refresh(
      harness.app,
      legacy.clientId,
      legacy.refreshToken,
      TALOS_RESOURCE,
    );
    expect(rotated.status).toBe(200);
    const tokens = await readJson(rotated, tokenSchema);
    expect(
      (await postToMcp(harness.app, INITIALIZE_REQUEST, `Bearer ${tokens.access_token}`)).status,
    ).not.toBe(401);
    const { items } = await listGrantsAsOwner(harness.app, await signIn());
    expect(items).toEqual([expect.objectContaining({ clientName: 'Claude' })]);
  });

  it('revokes a grant issued before the switch when its rotated refresh token is replayed', async () => {
    const harness = buildAssistantHarness();
    await registerOwnerPasskey(harness.app);
    const legacy = await insertLegacyGrant(ASSISTANT_CALLBACK, new Date());
    await runAccountCopy();
    await refresh(harness.app, legacy.clientId, legacy.refreshToken);

    const replay = await refresh(harness.app, legacy.clientId, legacy.refreshToken);

    expect(await replay.json()).toMatchObject({ error: 'invalid_grant' });
    expect(await countLiveRefreshTokens()).toBe(0);
    expect(harness.reportFailure).toHaveBeenCalledExactlyOnceWith(
      expect.any(AssistantTokenReplayedError),
    );
  });

  it('keeps the last use a grant issued before the switch recorded', async () => {
    const harness = buildAssistantHarness();
    await registerOwnerPasskey(harness.app);
    const lastUsedAt = new Date('2026-12-18T09:30:00.000Z');
    await insertLegacyGrant(ASSISTANT_CALLBACK, new Date(), lastUsedAt);
    await runAccountCopy();

    const { items } = await listGrantsAsOwner(harness.app, await signIn());

    expect(items).toEqual([expect.objectContaining({ lastUsedAt: lastUsedAt.toISOString() })]);
  });

  it('copies the grants again without a duplicate when the copy runs twice', async () => {
    buildAssistantHarness();
    await insertLegacyGrant(ASSISTANT_CALLBACK, new Date());
    await runAccountCopy();
    await runAccountCopy();
    expect(await countLiveRefreshTokens()).toBe(1);
    expect(await countClients()).toBe(1);
  });
});
