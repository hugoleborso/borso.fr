import { isNotNull } from 'drizzle-orm';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { CONFLICTED_WRITE_MAX_ATTEMPTS } from '@borso/shared/persistence/database/conflict-abort';
import { Browser, readRefusal, signUpAs } from '../../../test/account-utils';
import { abortCommitsWritingTable, truncateAllTables } from '../../../test/database-utils';
import {
  ASSISTANT_CALLBACK,
  askAuthorization,
  askConsent,
  askRefresh,
  askRegistration,
  askTokens,
  connectAssistant,
  ISSUER,
  obtainCode,
  openConsentPage,
  postForm,
  readGrants,
  readLocation,
  readProtocolError,
  readRedirect,
  readTokens,
  registerAssistant,
  STATE,
} from '../../../test/mcp-utils';
import { getDatabase } from '../database/client';
import {
  authOAuthAccessTokenTable,
  authOAuthRefreshTokenTable,
  authVerificationTable,
} from '../database/schema';

const REGISTRATIONS_PER_HOUR = 20;
const CONSENT_LIFETIME_SECONDS = 600;
const CLOCK_TOLERANCE_SECONDS = 5;
const ONE_SECOND_MS = 1_000;

async function readJson(response: Response): Promise<unknown> {
  const body: unknown = await response.json();
  return body;
}

async function endRefreshReuseWindow(): Promise<void> {
  await getDatabase()
    .update(authOAuthRefreshTokenTable)
    .set({ rotationReplayExpiresAt: new Date(Date.now() - ONE_SECOND_MS) })
    .where(isNotNull(authOAuthRefreshTokenTable.rotatedAt));
}

async function askWhileCommitsAbort(
  tableName: string,
  ask: () => Promise<Response>,
): Promise<Response> {
  const removeSimulatedConflict = await abortCommitsWritingTable(
    tableName,
    CONFLICTED_WRITE_MAX_ATTEMPTS,
  );
  try {
    return await ask();
  } finally {
    await removeSimulatedConflict();
  }
}

beforeEach(async () => {
  await truncateAllTables();
});

// @FollowsBlueprint test-back-e2e
describe('an assistant introducing itself', () => {
  it('finds the server that signs members in, and the resource it protects, at both addresses', async () => {
    const visitor = new Browser();
    const server = await visitor.request('GET', '/.well-known/oauth-authorization-server');
    const resource = await visitor.request('GET', '/.well-known/oauth-protected-resource');
    const suffixed = await visitor.request('GET', '/.well-known/oauth-protected-resource/mcp');

    expect(await readJson(server)).toMatchObject({
      issuer: ISSUER,
      token_endpoint: `${ISSUER}/oauth/token`,
    });
    const described = await readJson(resource);
    expect(described).toMatchObject({ resource: `${ISSUER}/mcp`, authorization_servers: [ISSUER] });
    expect(await readJson(suffixed)).toEqual(described);
  });

  it('registers with an https or a loopback address, and with no other', async () => {
    const hosted = await askRegistration({ redirect_uris: ['https://assistant.example/callback'] });
    const local = await askRegistration({ redirect_uris: [ASSISTANT_CALLBACK] });
    const elsewhere = await askRegistration({ redirect_uris: ['http://assistant.example/cb'] });
    const malformed = await askRegistration({ redirect_uris: 'nope' });

    expect([hosted.status, local.status]).toEqual([201, 201]);
    expect([elsewhere.status, malformed.status]).toEqual([400, 400]);
    expect(await readProtocolError(elsewhere)).toBe('invalid_redirect_uri');
    expect(await readProtocolError(malformed)).toBe('invalid_client_metadata');
  });

  it('is refused at the 21st registration of one address in an hour', async () => {
    for (let attempt = 0; attempt < REGISTRATIONS_PER_HOUR; attempt += 1) await registerAssistant();
    const refused = await askRegistration({ redirect_uris: [ASSISTANT_CALLBACK] });
    expect(refused.status).toBe(429);
    expect(await readRefusal(refused)).toBe('too-many-attempts');
  });

  it('is never redirected when it is unknown or asks for an address it did not register', async () => {
    const clientId = await registerAssistant();
    const unknown = await askAuthorization('00000000-0000-4000-8000-000000000000');
    const unregistered = await askAuthorization(clientId, {
      redirect_uri: 'https://assistant.example/cb',
    });
    const withoutChallenge = await askAuthorization(clientId, { code_challenge_method: 'plain' });

    expect([unknown.status, unregistered.status]).toEqual([400, 400]);
    expect([unknown, unregistered].map((answer) => answer.headers.get('location'))).toEqual([
      null,
      null,
    ]);
    expect(await readProtocolError(unknown)).toBe('invalid_client');
    expect(await readProtocolError(unregistered)).toBe('invalid_redirect_uri');
    const faultBack = readLocation(withoutChallenge);
    expect(`${faultBack.origin}${faultBack.pathname}`).toBe(ASSISTANT_CALLBACK);
    expect(faultBack.searchParams.get('error')).toBe('invalid_request');
  });
});

describe('the consent of a member', () => {
  it('is asked at the root of the site, with ten minutes to sign up first', async () => {
    const clientId = await registerAssistant();
    const page = readLocation(await askAuthorization(clientId));

    expect(`${page.origin}${page.pathname}`).toBe(`${ISSUER}/`);
    expect(page.searchParams.get('client_id')).toBe(clientId);
    expect(page.searchParams.get('sig')).not.toBeNull();
    const secondsLeft = Number(page.searchParams.get('exp')) - Date.now() / ONE_SECOND_MS;
    expect(secondsLeft).toBeGreaterThan(CONSENT_LIFETIME_SECONDS - CLOCK_TOLERANCE_SECONDS);
    expect(secondsLeft).toBeLessThanOrEqual(CONSENT_LIFETIME_SECONDS);
  });

  it('still counts after the member signed up on the page the assistant opened', async () => {
    const clientId = await registerAssistant('Assistant de poche');
    const oauthQuery = await openConsentPage(clientId);
    const { browser } = await signUpAs('Papa Poule');

    const described = await browser.request('GET', `/api/oauth/consent?${oauthQuery}`);
    expect(await readJson(described)).toEqual({
      clientName: 'Assistant de poche',
      pseudo: 'Papa Poule',
    });
    const redirect = await readRedirect(await askConsent(browser, oauthQuery));
    expect(`${redirect.origin}${redirect.pathname}`).toBe(ASSISTANT_CALLBACK);
    expect(redirect.searchParams.get('state')).toBe(STATE);
    const code = redirect.searchParams.get('code') ?? '';
    expect((await askTokens(clientId, code)).status).toBe(200);
  });

  it('is asked again each time, even from a member who already gave it', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const { clientId } = await connectAssistant(browser);
    const again = await askAuthorization(clientId, {}, browser.cookieHeader());
    expect(readLocation(again).origin).toBe(ISSUER);
    expect(readLocation(again).searchParams.get('sig')).not.toBeNull();
  });

  it('sends the assistant back with a refusal when the member says no', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const oauthQuery = await openConsentPage(await registerAssistant());
    const redirect = await readRedirect(await askConsent(browser, oauthQuery, 'deny'));
    expect(redirect.searchParams.get('error')).toBe('access_denied');
    expect(redirect.searchParams.get('state')).toBe(STATE);
    expect(await readGrants(browser)).toEqual([]);
  });

  it('is refused for a request that was changed, expired or came from nobody', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const oauthQuery = await openConsentPage(await registerAssistant());
    const changed = oauthQuery.replace(STATE, 'other-state');
    const answers = [
      await askConsent(browser, changed),
      await browser.request('GET', '/api/oauth/consent?client_id=nobody'),
    ];
    vi.useFakeTimers({
      toFake: ['Date'],
      now: Date.now() + (CONSENT_LIFETIME_SECONDS + 1) * 1_000,
    });
    try {
      answers.push(await askConsent(browser, oauthQuery));
    } finally {
      vi.useRealTimers();
    }
    expect(answers.map((answer) => answer.status)).toEqual([400, 400, 400]);
    expect(await Promise.all(answers.map(readRefusal))).toEqual([
      'authorization-request-invalid',
      'authorization-request-invalid',
      'authorization-request-invalid',
    ]);
  });
});

describe('the tokens of an assistant', () => {
  it('are bought once with a code, and stored only as hashes', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const clientId = await registerAssistant();
    const code = await obtainCode(browser, clientId);
    const storedCodes = await getDatabase().select().from(authVerificationTable);
    const bought = await askTokens(clientId, code);
    expect(bought.headers.get('cache-control')).toBe('no-store');
    const tokens = await readTokens(clientId, bought);
    const stored = JSON.stringify([
      storedCodes,
      await getDatabase().select().from(authOAuthAccessTokenTable),
      await getDatabase().select().from(authOAuthRefreshTokenTable),
    ]);
    for (const secret of [code, tokens.accessToken, tokens.refreshToken]) {
      expect(stored).not.toContain(secret);
    }
    const spentAgain = await askTokens(clientId, code);
    expect(spentAgain.status).toBe(400);
    expect(await readProtocolError(spentAgain)).toBe('invalid_grant');
  });

  it('are refused for a wrong verifier, another assistant, another address or another grant type', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const clientId = await registerAssistant();
    const otherClientId = await registerAssistant();
    const answers = [
      await askTokens(clientId, await obtainCode(browser, clientId), {
        code_verifier: 'x'.repeat(43),
      }),
      await askTokens(otherClientId, await obtainCode(browser, clientId)),
      await askTokens(clientId, await obtainCode(browser, clientId), {
        redirect_uri: 'http://127.0.0.1:47823/elsewhere',
      }),
      await postForm('/oauth/token', { grant_type: 'password', client_id: clientId }),
      await postForm('/oauth/token', {}),
    ];
    expect(answers.map((answer) => answer.status)).toEqual([400, 400, 400, 400, 400]);
    expect(await readGrants(browser)).toEqual([]);
  });

  it('are given to one of two exchanges of one code, with no server error', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const clientId = await registerAssistant();
    const code = await obtainCode(browser, clientId);
    const answers = await Promise.all([askTokens(clientId, code), askTokens(clientId, code)]);
    const statuses = answers.map((answer) => answer.status);
    expect(statuses.toSorted((left, right) => left - right)).toEqual([200, 400]);
    expect(await readGrants(browser)).toHaveLength(1);
  });

  it('can still be bought or renewed after every attempt lost a commit conflict', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const clientId = await registerAssistant();
    const code = await obtainCode(browser, clientId);
    const lostExchange = await askWhileCommitsAbort(
      'auth_verification',
      async () => await askTokens(clientId, code),
    );
    const tokens = await readTokens(clientId, await askTokens(clientId, code));
    const lostRenewal = await askWhileCommitsAbort(
      'auth_oauth_refresh_token',
      async () => await askRefresh(clientId, tokens.refreshToken),
    );
    expect([lostExchange.status, lostRenewal.status]).toEqual([500, 500]);
    expect((await askRefresh(clientId, tokens.refreshToken)).status).toBe(200);
  });

  it('are renewed twice with the same answer within two seconds, and keep renewing', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const { clientId, refreshToken } = await connectAssistant(browser);
    const renewed = await readTokens(clientId, await askRefresh(clientId, refreshToken));
    const sentAgain = await readTokens(clientId, await askRefresh(clientId, refreshToken));
    expect(renewed.refreshToken).not.toBe(refreshToken);
    expect(sentAgain).toEqual(renewed);
    expect((await askRefresh(clientId, renewed.refreshToken)).status).toBe(200);
  });

  it('all end when an old refresh token comes back after those two seconds', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const { clientId, refreshToken } = await connectAssistant(browser);
    const renewed = await readTokens(clientId, await askRefresh(clientId, refreshToken));
    await endRefreshReuseWindow();
    expect((await askRefresh(clientId, refreshToken)).status).toBe(400);
    expect((await askRefresh(clientId, renewed.refreshToken)).status).toBe(400);
    expect(await readGrants(browser)).toEqual([]);
  });

  it('keep renewing after the member signed out of the browser', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const { clientId, refreshToken } = await connectAssistant(browser);
    await browser.request('POST', '/api/accounts/sign-out');
    expect((await askRefresh(clientId, refreshToken)).status).toBe(200);
  });

  it('end when the assistant gives them back, and an unknown token is no error', async () => {
    const { browser } = await signUpAs('Papa Poule');
    const { clientId, refreshToken } = await connectAssistant(browser);
    const revoked = await postForm('/oauth/revoke', { token: refreshToken, client_id: clientId });
    const unknown = await postForm('/oauth/revoke', { token: 'unknown', client_id: clientId });
    const malformed = await postForm('/oauth/revoke', {});
    expect([revoked.status, unknown.status, malformed.status]).toEqual([200, 200, 400]);
    expect(await readGrants(browser)).toEqual([]);
    expect((await askRefresh(clientId, refreshToken)).status).toBe(400);
  });
});

describe('the assistants a member connected', () => {
  it('are listed to that member alone, whatever the test clock says', async () => {
    const owner = await signUpAs('Papa Poule');
    const other = await signUpAs('Tonton Bricole');
    await connectAssistant(owner.browser, 'Assistant de poche');
    await owner.browser.moveClock('2028-01-01T00:00:00+01:00');
    expect((await readGrants(owner.browser)).map((grant) => grant.clientName)).toEqual([
      'Assistant de poche',
    ]);
    expect(await readGrants(other.browser)).toEqual([]);
  });

  it('are disconnected one by one, by their member only', async () => {
    const owner = await signUpAs('Papa Poule');
    const other = await signUpAs('Tonton Bricole');
    const dropped = await connectAssistant(owner.browser, 'Assistant de poche');
    const kept = await connectAssistant(owner.browser, 'Assistant de bureau');
    const grants = await readGrants(owner.browser);
    const grantId = grants.find((grant) => grant.clientName === 'Assistant de poche')?.id ?? '';
    const path = `/api/assistant-grants/${grantId}`;

    const byOther = await other.browser.request('DELETE', path);
    expect(byOther.status).toBe(404);
    expect(await readRefusal(byOther)).toBe('assistant-grant-not-found');
    expect((await owner.browser.request('DELETE', path)).status).toBe(204);
    expect((await owner.browser.request('DELETE', path)).status).toBe(404);

    expect((await askRefresh(dropped.clientId, dropped.refreshToken)).status).toBe(400);
    expect((await askRefresh(kept.clientId, kept.refreshToken)).status).toBe(200);
    expect((await readGrants(owner.browser)).map((grant) => grant.clientName)).toEqual([
      'Assistant de bureau',
    ]);
  });
});
