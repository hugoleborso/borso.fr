import { count, eq, sql } from 'drizzle-orm';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import {
  approveConsent,
  ASSISTANT_CALLBACK,
  authorizationParameters,
  buildAssistantHarness,
  connectAssistant,
  exchangeCode,
  PASSKEY_ORIGIN,
  postForm,
  postToMcp,
  readIssuedCode,
  readJson,
  registerClient,
  registerOwnerPasskey,
  RFC_7636_CHALLENGE,
  startConsent,
  TEST_ISSUER,
  useAssistantEnvironment,
} from '../../../test/assistant-utils';
import { requestJson, signIn } from '../../../test/app-utils';
import { createSoftwareAuthenticator } from '../../../test/software-authenticator';
import { sessionTable } from '../auth/auth.schema';
import { getDatabase } from '../database/client';
import { AssistantTokenReplayedError } from './oauth.types';
import { oauthAuthorizationCodeTable, oauthClientTable, oauthGrantTable } from './oauth.schema';

const OVERLONG_STATE_LENGTH = 1_001;

const OTHER_CLIENT_ADDRESS = '198.51.100.9';
const REGISTRATIONS_PER_HOUR = 10;
const CODE_LIFETIME_MS = 60_000;
const DAYS_BEFORE_SWEEP = 31;
const MILLISECONDS_PER_DAY = 86_400_000;
const PRAGMA_RESOURCE = 'https://pragma.borso.fr/mcp';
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
  access_token: z.string().min(40),
  token_type: z.literal('Bearer'),
  expires_in: z.literal(3_600),
  refresh_token: z.string().min(40),
  scope: z.literal('talos'),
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

async function countRows(
  table: typeof oauthAuthorizationCodeTable | typeof oauthClientTable | typeof oauthGrantTable,
): Promise<number> {
  const rows = await getDatabase().select({ rows: count() }).from(table);
  return rows[0]?.rows ?? 0;
}

function sortedStatuses(responses: readonly Response[]): number[] {
  return responses.map((response) => response.status).sort((left, right) => left - right);
}

async function listGrantsAsOwner(app: Parameters<typeof postForm>[0], cookie: string) {
  return await readJson(await requestJson(app, '/api/oauth/grants', { cookie }), grantsSchema);
}

async function refresh(app: Parameters<typeof postForm>[0], clientId: string, token: string) {
  return await postForm(app, '/oauth/token', {
    grant_type: 'refresh_token',
    refresh_token: token,
    client_id: clientId,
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

  it('registers a client with an https or loopback address, and refuses any other address', async () => {
    const { app } = buildAssistantHarness();

    const accepted = await requestJson(app, '/oauth/register', {
      method: 'POST',
      body: { client_name: 'Claude', redirect_uris: [ASSISTANT_CALLBACK, 'http://127.0.0.1:1/cb'] },
    });
    expect(accepted.status).toBe(201);
    expect(accepted.headers.get('cache-control')).toBe('no-store');

    const refused = await requestJson(app, '/oauth/register', {
      method: 'POST',
      body: { redirect_uris: ['http://claude.ai/callback'] },
    });
    expect(refused.status).toBe(400);
    expect(await refused.json()).toEqual({ error: 'invalid_redirect_uri' });

    const malformed = await requestJson(app, '/oauth/register', { method: 'POST', body: {} });
    expect(await malformed.json()).toEqual({ error: 'invalid_client_metadata' });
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
    expect(await countRows(oauthClientTable)).toBe(REGISTRATIONS_PER_HOUR);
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
    harness.clock.now = new Date(
      harness.clock.now.getTime() + DAYS_BEFORE_SWEEP * MILLISECONDS_PER_DAY,
    );
    const code = await readIssuedCode(
      await approveConsent(harness.app, owner, authorizationParameters(clientId)),
    );

    const [exchange] = await Promise.all([
      exchangeCode(harness.app, clientId, code),
      registerClient(harness.app, OTHER_CLIENT_ADDRESS),
    ]);

    expect(exchange.status).toBe(200);
    const cookie = await signIn();
    const { items } = await listGrantsAsOwner(harness.app, cookie);
    expect(items).toHaveLength(await countRows(oauthGrantTable));
    expect(items).toHaveLength(1);
  });

  it('lists a grant whose client row is gone with no name, and still revokes it', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);
    await getDatabase().delete(oauthClientTable).where(eq(oauthClientTable.id, tokens.clientId));
    const cookie = await signIn();

    const { items } = await listGrantsAsOwner(harness.app, cookie);
    expect(items).toEqual([expect.objectContaining({ clientName: null })]);
    await requestJson(harness.app, `/api/oauth/grants/${items[0]?.id ?? ''}`, {
      method: 'DELETE',
      cookie,
    });

    expect(await countRows(oauthGrantTable)).toBe(0);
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
      .select({ id: oauthClientTable.id })
      .from(oauthClientTable);
    const remainingIds = remaining.map((client) => client.id);
    expect(remainingIds).toContain(kept.clientId);
    expect(remainingIds).not.toContain(swept);
    expect(remainingIds).toHaveLength(2);
  });

  it('never redirects an unknown client or an unregistered address to the client, and redirects other faults back', async () => {
    const { app } = buildAssistantHarness();
    const clientId = await registerClient(app);
    const authorize = async (parameters: Readonly<Record<string, string>>) =>
      await requestJson(app, `/oauth/authorize?${new URLSearchParams(parameters).toString()}`);

    const unknownClient = await authorize(authorizationParameters('no-such-client'));
    expect(unknownClient.status).toBe(302);
    expect(unknownClient.headers.get('location')).toBe(
      `${TEST_ISSUER}/oauth/consent?error=invalid_client`,
    );

    const otherAddress = await authorize(
      authorizationParameters(clientId, { redirect_uri: 'https://evil.example/cb' }),
    );
    expect(otherAddress.status).toBe(302);
    expect(otherAddress.headers.get('location')).toBe(
      `${TEST_ISSUER}/oauth/consent?error=invalid_redirect_uri`,
    );

    const overlongState = await authorize(
      authorizationParameters(clientId, { state: 'x'.repeat(OVERLONG_STATE_LENGTH) }),
    );
    expect(overlongState.status).toBe(302);
    expect(overlongState.headers.get('location')).toBe(
      `${TEST_ISSUER}/oauth/consent?error=invalid_request`,
    );

    const plainChallenge = await authorize(
      authorizationParameters(clientId, { code_challenge_method: 'plain' }),
    );
    expect(plainChallenge.status).toBe(302);
    expect(plainChallenge.headers.get('location')).toBe(
      `${ASSISTANT_CALLBACK}?error=invalid_request&state=opaque-state`,
    );
  });

  it('sends a valid request to the consent page of the site with the whole query', async () => {
    const { app } = buildAssistantHarness();
    const clientId = await registerClient(app);
    const parameters = authorizationParameters(clientId);

    const response = await requestJson(
      app,
      `/oauth/authorize?${new URLSearchParams(parameters).toString()}`,
    );

    expect(response.status).toBe(302);
    expect(response.headers.get('location')).toBe(
      `${TEST_ISSUER}/oauth/consent?${new URLSearchParams(parameters).toString()}`,
    );
  });

  it('answers the client name, the assertion options and the refusal address for a valid request', async () => {
    const { app } = buildAssistantHarness();
    const clientId = await registerClient(app);

    const consent = await startConsent(app, authorizationParameters(clientId));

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
        authorization: authorizationParameters(clientId, { redirect_uri: 'https://evil.example' }),
      },
    });

    expect(response.status).toBe(400);
    expect(await response.json()).toEqual({ error: "Demande d'autorisation invalide." });
  });

  it('runs the whole flow, and the code cannot be spent twice', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);

    const approval = await approveConsent(app, owner, authorizationParameters(clientId));
    expect(approval.status).toBe(200);
    expect(approval.headers.get('set-cookie')).toBeNull();
    const code = await readIssuedCode(approval);
    const codes = await getDatabase().select().from(oauthAuthorizationCodeTable);
    expect(codes).toHaveLength(1);
    expect(JSON.stringify(codes)).not.toContain(code);

    const first = await exchangeCode(app, clientId, code);
    expect(first.status).toBe(200);
    expect(first.headers.get('cache-control')).toBe('no-store');
    const tokens = await readJson(first, tokenSchema);
    const grants = await getDatabase().select().from(oauthGrantTable);
    expect(JSON.stringify(grants)).not.toContain(tokens.access_token);
    expect(JSON.stringify(grants)).not.toContain(tokens.refresh_token);

    const second = await exchangeCode(app, clientId, code);
    expect(second.status).toBe(400);
    expect(await second.json()).toEqual({ error: 'invalid_grant' });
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
    expect(await countRows(oauthGrantTable)).toBe(1);
    expect(await countRows(oauthAuthorizationCodeTable)).toBe(0);
  });

  it('keeps a code unspent when the grant it issues cannot be written', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    const code = await readIssuedCode(
      await approveConsent(app, owner, authorizationParameters(clientId)),
    );

    await getDatabase().execute(
      sql.raw(
        `CREATE FUNCTION refuse_grant() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'grant refused'; END $$;
         CREATE TRIGGER refuse_grant BEFORE INSERT ON oauth_grant FOR EACH ROW EXECUTE FUNCTION refuse_grant();`,
      ),
    );
    let failed: Response;
    try {
      failed = await exchangeCode(app, clientId, code);
    } finally {
      await getDatabase().execute(
        sql.raw('DROP TRIGGER refuse_grant ON oauth_grant; DROP FUNCTION refuse_grant();'),
      );
    }
    expect(failed.status).toBe(500);
    expect(await countRows(oauthAuthorizationCodeTable)).toBe(1);

    const retried = await exchangeCode(app, clientId, code);
    expect(retried.status).toBe(200);
    expect(await countRows(oauthGrantTable)).toBe(1);
  });

  it('issues one code when one consent assertion is sent twice at once', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    const authorization = authorizationParameters(clientId);
    const { options } = await startConsent(app, authorization);
    const response = owner.authenticate(options.challenge, PASSKEY_ORIGIN);
    const approve = async () =>
      await requestJson(app, '/oauth/authorize/approval', {
        method: 'POST',
        body: { authorization, response },
      });

    const approvals = await Promise.all([approve(), approve()]);

    expect(sortedStatuses(approvals)).toEqual([200, 401]);
    expect(await countRows(oauthAuthorizationCodeTable)).toBe(1);
  });

  it('sets no cookie on approval and keeps the session table as it was', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const sessionsBefore = await getDatabase().select().from(sessionTable);
    const clientId = await registerClient(app);

    const approval = await approveConsent(app, owner, authorizationParameters(clientId));

    expect(approval.headers.get('set-cookie')).toBeNull();
    expect(await getDatabase().select().from(sessionTable)).toHaveLength(sessionsBefore.length);
  });

  it('refuses an assertion made without user verification', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);

    const approval = await approveConsent(app, owner, authorizationParameters(clientId), {
      isUserVerified: false,
    });

    expect(approval.status).toBe(401);
    expect(await countRows(oauthAuthorizationCodeTable)).toBe(0);
  });

  it('issues no code when the passkey is not recognised', async () => {
    const { app } = buildAssistantHarness();
    await registerOwnerPasskey(app);
    const stranger = createSoftwareAuthenticator('localhost');
    const clientId = await registerClient(app);

    const approval = await approveConsent(app, stranger, authorizationParameters(clientId));

    expect(approval.status).toBe(401);
    expect(await approval.json()).toEqual({ error: "La passkey n'a pas été reconnue." });
    expect(await countRows(oauthAuthorizationCodeTable)).toBe(0);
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
        authorization: authorizationParameters(clientId),
        response: owner.authenticate(challenge, PASSKEY_ORIGIN),
      },
    });

    expect(approval.status).toBe(401);
    expect(await countRows(oauthAuthorizationCodeTable)).toBe(0);
  });

  it('refuses a consent challenge at sign-in', async () => {
    const { app } = buildAssistantHarness();
    const owner = await registerOwnerPasskey(app);
    const clientId = await registerClient(app);
    const { options } = await startConsent(app, authorizationParameters(clientId));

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
    const { options } = await startConsent(app, authorizationParameters(clientId));

    const approval = await requestJson(app, '/oauth/authorize/approval', {
      method: 'POST',
      body: {
        authorization: authorizationParameters(clientId, { code_challenge: 'short' }),
        response: owner.authenticate(options.challenge, PASSKEY_ORIGIN),
      },
    });

    expect(approval.status).toBe(400);
    expect(await countRows(oauthAuthorizationCodeTable)).toBe(0);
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
    expect(await wrongVerifier.json()).toEqual({ error: 'invalid_grant' });

    const expiringCode = await readIssuedCode(await approveConsent(harness.app, owner, parameters));
    harness.clock.now = new Date(harness.clock.now.getTime() + CODE_LIFETIME_MS);
    expect(await (await exchangeCode(harness.app, clientId, expiringCode)).json()).toEqual({
      error: 'invalid_grant',
    });

    const unsupported = await postForm(harness.app, '/oauth/token', { grant_type: 'password' });
    expect(await unsupported.json()).toEqual({ error: 'unsupported_grant_type' });
  });

  it('rotates the refresh token, and a replay of the old one revokes the grant and is reported', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);

    const rotated = await readJson(
      await refresh(harness.app, tokens.clientId, tokens.refreshToken),
      tokenSchema,
    );
    expect(rotated.refresh_token).not.toBe(tokens.refreshToken);
    expect(rotated.refresh_token.split('.')[0]).toBe(tokens.refreshToken.split('.')[0]);

    const replay = await refresh(harness.app, tokens.clientId, tokens.refreshToken);
    expect(await replay.json()).toEqual({ error: 'invalid_grant' });
    expect(await countRows(oauthGrantTable)).toBe(0);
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
    expect(await countRows(oauthGrantTable)).toBe(0);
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

    expect(await (await refresh(harness.app, tokens.clientId, twice.refresh_token)).json()).toEqual(
      { error: 'invalid_grant' },
    );
  });

  it('refuses a refresh presented by another client without revoking the grant', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);
    const otherClientId = await registerClient(harness.app);

    const refused = await refresh(harness.app, otherClientId, tokens.refreshToken);

    expect(await refused.json()).toEqual({ error: 'invalid_grant' });
    expect(await countRows(oauthGrantTable)).toBe(1);
    expect(harness.reportFailure).not.toHaveBeenCalled();
  });

  it('always answers 200 to a revocation, and the revoked token stops working', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);

    const unknown = await postForm(harness.app, '/oauth/revoke', { token: 'never-issued' });
    expect(unknown.status).toBe(200);
    expect(await unknown.json()).toEqual({});

    const revoked = await postForm(harness.app, '/oauth/revoke', { token: tokens.accessToken });
    expect(revoked.status).toBe(200);
    expect(
      (await postToMcp(harness.app, INITIALIZE_REQUEST, `Bearer ${tokens.accessToken}`)).status,
    ).toBe(401);
  });

  it('answers invalid_request to a revocation that carries no token', async () => {
    const harness = buildAssistantHarness();

    const missing = await postForm(harness.app, '/oauth/revoke', {});

    expect(missing.status).toBe(400);
    expect(await missing.json()).toEqual({ error: 'invalid_request' });
  });

  it('lists the grants with client name, creation and last use, behind the session', async () => {
    const harness = buildAssistantHarness();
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
        createdAt: harness.clock.now.toISOString(),
        lastUsedAt: null,
      },
    ]);
  });

  it('revokes one grant, and its access token answers 401 at the next call', async () => {
    const harness = buildAssistantHarness();
    const tokens = await connectAssistant(harness.app);
    const cookie = await signIn();
    const { items } = await readJson(
      await requestJson(harness.app, '/api/oauth/grants', { cookie }),
      grantsSchema,
    );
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
  });

  it('refuses every token, code, client and resource another authorization server issued', async () => {
    const harness = buildAssistantHarness();
    const owner = await registerOwnerPasskey(harness.app);
    const clientId = await registerClient(harness.app);

    const foreignClient = await requestJson(
      harness.app,
      `/oauth/authorize?${new URLSearchParams(authorizationParameters('pragma-client')).toString()}`,
    );
    expect(foreignClient.headers.get('location')).toBe(
      `${TEST_ISSUER}/oauth/consent?error=invalid_client`,
    );

    const foreignResourceAtAuthorize = await requestJson(
      harness.app,
      `/oauth/authorize?${new URLSearchParams(authorizationParameters(clientId, { resource: PRAGMA_RESOURCE })).toString()}`,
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
    expect(await foreignResourceAtToken.json()).toEqual({ error: 'invalid_target' });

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
    expect(await readJson(foreignRefresh, errorSchema)).toEqual({ error: 'invalid_grant' });

    const metadata = JSON.stringify([
      await (await requestJson(harness.app, '/.well-known/oauth-authorization-server')).json(),
      await (await requestJson(harness.app, '/.well-known/oauth-protected-resource/mcp')).json(),
    ]);
    const addresses = metadata.match(/https?:\/\/[^"]+/g) ?? [];
    expect(addresses.every((address) => address.startsWith(TEST_ISSUER))).toBe(true);
  });

  it('stores the code bound to its client, address and challenge for 60 seconds', async () => {
    const harness = buildAssistantHarness();
    const owner = await registerOwnerPasskey(harness.app);
    const clientId = await registerClient(harness.app);

    await approveConsent(harness.app, owner, authorizationParameters(clientId));

    const [stored] = await getDatabase()
      .select()
      .from(oauthAuthorizationCodeTable)
      .where(eq(oauthAuthorizationCodeTable.clientId, clientId));
    expect(stored).toMatchObject({
      redirectUri: ASSISTANT_CALLBACK,
      codeChallenge: RFC_7636_CHALLENGE,
      expiresAt: new Date(harness.clock.now.getTime() + CODE_LIFETIME_MS),
    });
  });
});
