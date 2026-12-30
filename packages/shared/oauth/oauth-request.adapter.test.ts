/**
 * @vitest-environment node
 */

import { describe, expect, it, vi } from 'vitest';
import { selectAuthorizationCodeClaimIdentifier } from './oauth-code-claim.utils';
import { answerOAuthRequest, type OAuthRequestHandler } from './oauth-request.adapter';

const ISSUER = 'https://an-app.example';
const ONE_MINUTE_MS = 60_000;
const CODE_EXCHANGE = 'grant_type=authorization_code&code=the-code&client_id=client-1';

interface FakeAccountHandling {
  readonly accountHandling: OAuthRequestHandler;
  readonly handled: Request[];
  readonly reserve: ReturnType<typeof vi.fn>;
  readonly release: ReturnType<typeof vi.fn>;
}

function fakeAccountHandling(
  isClaimed: boolean,
  answer: () => Promise<Response> = async () =>
    await Promise.resolve(Response.json({}, { status: 200 })),
): FakeAccountHandling {
  const handled: Request[] = [];
  const reserve = vi.fn(async () => await Promise.resolve(isClaimed));
  const release = vi.fn(async () => {
    await Promise.resolve();
  });
  const accountHandling: OAuthRequestHandler = {
    handler: async (request) => {
      handled.push(request);
      return await answer();
    },
    $context: Promise.resolve({
      internalAdapter: {
        reserveVerificationValue: reserve,
        deleteVerificationByIdentifier: release,
      },
    }),
  };
  return { accountHandling, handled, reserve, release };
}

function codeExchange(): Request {
  return new Request(`${ISSUER}/oauth/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: CODE_EXCHANGE,
  });
}

// @FollowsBlueprint test-node-adapter
describe('answerOAuthRequest', () => {
  it('hands any request other than a code exchange to Better Auth on its own path, unclaimed', async () => {
    const fake = fakeAccountHandling(true);

    await answerOAuthRequest(
      fake.accountHandling,
      new Request(`${ISSUER}/oauth/authorize?scope=x`),
      ONE_MINUTE_MS,
    );
    await answerOAuthRequest(
      fake.accountHandling,
      new Request(`${ISSUER}/oauth/token`, { method: 'POST', body: 'grant_type=refresh_token' }),
      ONE_MINUTE_MS,
    );

    expect(fake.handled.map((request) => new URL(request.url).pathname)).toEqual([
      '/oauth2/authorize',
      '/oauth2/token',
    ]);
    expect(fake.reserve).not.toHaveBeenCalled();
  });

  it('claims the code for its lifetime, exchanges it, then drops the claim', async () => {
    const fake = fakeAccountHandling(true);
    const before = Date.now();

    const response = await answerOAuthRequest(fake.accountHandling, codeExchange(), ONE_MINUTE_MS);

    const identifier = selectAuthorizationCodeClaimIdentifier('the-code');
    expect(response.status).toBe(200);
    expect(await fake.handled[0]?.text()).toBe(CODE_EXCHANGE);
    expect(fake.reserve).toHaveBeenCalledExactlyOnceWith({
      identifier,
      value: '{}',
      expiresAt: expect.any(Date),
    });
    const [claim] = fake.reserve.mock.calls[0] ?? [];
    const expiresAt: unknown = Reflect.get(Object(claim), 'expiresAt');
    expect(expiresAt instanceof Date ? expiresAt.getTime() - before : 0).toBeGreaterThanOrEqual(
      ONE_MINUTE_MS,
    );
    expect(expiresAt instanceof Date ? expiresAt.getTime() - Date.now() : 0).toBeLessThanOrEqual(
      ONE_MINUTE_MS,
    );
    expect(fake.release).toHaveBeenCalledExactlyOnceWith(identifier);
  });

  it('refuses an exchange whose code another exchange holds, without asking Better Auth', async () => {
    const fake = fakeAccountHandling(false);

    const response = await answerOAuthRequest(fake.accountHandling, codeExchange(), ONE_MINUTE_MS);

    expect(response.status).toBe(400);
    expect(response.headers.get('cache-control')).toBe('no-store');
    expect(response.headers.get('pragma')).toBe('no-cache');
    expect(await response.json()).toEqual({
      error_description: 'invalid code',
      error: 'invalid_grant',
    });
    expect(fake.handled).toEqual([]);
    expect(fake.release).not.toHaveBeenCalled();
  });

  it('drops the claim even when Better Auth fails, so a retry can exchange the code', async () => {
    const fake = fakeAccountHandling(
      true,
      async () => await Promise.reject(new Error('database down')),
    );

    await expect(
      answerOAuthRequest(fake.accountHandling, codeExchange(), ONE_MINUTE_MS),
    ).rejects.toThrow('database down');

    expect(fake.release).toHaveBeenCalledExactlyOnceWith(
      selectAuthorizationCodeClaimIdentifier('the-code'),
    );
  });
});
