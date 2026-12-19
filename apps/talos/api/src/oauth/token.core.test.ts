import { describe, expect, it } from 'vitest';
import {
  ACCESS_TOKEN_LIFETIME_SECONDS,
  buildBearerChallenge,
  isGrantRefusal,
  isLastUseStale,
  LAST_USE_WRITE_INTERVAL_MS,
  isReplayedRefresh,
  isUnknownTokenRevocation,
  readPresentedRefresh,
  REFRESH_TOKEN_LIFETIME_SECONDS,
} from './token.core';

const ISSUER = 'https://talos.borso.fr';
const PRESENTED = { refreshToken: 'family.secret', clientId: 'client-1' };
const ROTATED_AT = new Date('2026-12-19T10:00:00.000Z');

// @FollowsBlueprint test-pure-unit
describe('token lifetimes', () => {
  it('lets an access token live one hour and a refresh token 90 days', () => {
    expect(ACCESS_TOKEN_LIFETIME_SECONDS).toBe(3_600);
    expect(REFRESH_TOKEN_LIFETIME_SECONDS).toBe(7_776_000);
  });
});

describe('buildBearerChallenge', () => {
  it('points the client at the protected resource metadata of /mcp', () => {
    expect(buildBearerChallenge(ISSUER)).toBe(
      'Bearer resource_metadata="https://talos.borso.fr/.well-known/oauth-protected-resource/mcp"',
    );
  });
});

describe('readPresentedRefresh', () => {
  it('reads the refresh token and the client of a refresh request', () => {
    expect(
      readPresentedRefresh(
        new URLSearchParams({
          grant_type: 'refresh_token',
          refresh_token: 'family.secret',
          client_id: 'client-1',
        }),
      ),
    ).toEqual(PRESENTED);
  });

  it('reads nothing from a code exchange or a refresh missing its token or its client', () => {
    expect(
      readPresentedRefresh(
        new URLSearchParams({
          grant_type: 'authorization_code',
          refresh_token: 'a',
          client_id: 'b',
        }),
      ),
    ).toBeNull();
    expect(
      readPresentedRefresh(new URLSearchParams({ grant_type: 'refresh_token', client_id: 'b' })),
    ).toBeNull();
    expect(
      readPresentedRefresh(
        new URLSearchParams({ grant_type: 'refresh_token', refresh_token: 'a' }),
      ),
    ).toBeNull();
  });
});

describe('isGrantRefusal', () => {
  it('recognises only a 400 answering invalid_grant', () => {
    expect(isGrantRefusal({ status: 400, body: { error: 'invalid_grant' } })).toBe(true);
    expect(isGrantRefusal({ status: 401, body: { error: 'invalid_grant' } })).toBe(false);
    expect(isGrantRefusal({ status: 400, body: { error: 'invalid_client' } })).toBe(false);
    expect(isGrantRefusal({ status: 400, body: null })).toBe(false);
  });
});

describe('isReplayedRefresh', () => {
  const ROTATED = { clientId: 'client-1', rotatedAt: ROTATED_AT };
  const CURRENT = { clientId: 'client-1', rotatedAt: null };

  it('flags a token rotated before the request, which the server then forgets', () => {
    expect(isReplayedRefresh(PRESENTED, ROTATED, null)).toBe(true);
  });

  it('flags a token another request rotated while this one was refused', () => {
    expect(isReplayedRefresh(PRESENTED, CURRENT, ROTATED)).toBe(true);
  });

  it('does not flag an unknown token, a token never rotated, or one shown by another client', () => {
    expect(isReplayedRefresh(PRESENTED, null, null)).toBe(false);
    expect(isReplayedRefresh(PRESENTED, CURRENT, CURRENT)).toBe(false);
    const foreign = { clientId: 'client-2', rotatedAt: ROTATED_AT };
    expect(isReplayedRefresh(PRESENTED, foreign, foreign)).toBe(false);
  });
});

describe('isUnknownTokenRevocation', () => {
  it('recognises the refusal of a token the server never issued', () => {
    expect(
      isUnknownTokenRevocation({
        status: 400,
        body: { error: 'invalid_request', error_description: 'token not found' },
      }),
    ).toBe(true);
  });

  it('keeps every other refusal', () => {
    expect(isUnknownTokenRevocation({ status: 400, body: { error: 'invalid_request' } })).toBe(
      false,
    );
    expect(
      isUnknownTokenRevocation({ status: 401, body: { error_description: 'token not found' } }),
    ).toBe(false);
  });
});

describe('isLastUseStale', () => {
  const now = new Date('2026-12-19T10:00:00.000Z');

  it('writes the first use, and a use five minutes or more after the last one written', () => {
    expect(isLastUseStale(null, now)).toBe(true);
    expect(isLastUseStale(new Date(now.getTime() - LAST_USE_WRITE_INTERVAL_MS), now)).toBe(true);
    expect(LAST_USE_WRITE_INTERVAL_MS).toBe(300_000);
  });

  it('skips a use less than five minutes after the last one written', () => {
    expect(isLastUseStale(new Date(now.getTime() - LAST_USE_WRITE_INTERVAL_MS + 1), now)).toBe(
      false,
    );
  });
});
