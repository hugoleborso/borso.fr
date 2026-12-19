import { describe, expect, it } from 'vitest';
import {
  buildBearerChallenge,
  hashToken,
  isLastUseStale,
  LAST_USE_WRITE_INTERVAL_MS,
  readBearerToken,
} from './token.core';

const ISSUER = 'https://pragma.borso.fr';
const NOW = new Date('2026-10-27T10:00:00.000Z');
const ONE_MILLISECOND = 1;

// @FollowsBlueprint test-pure-unit
describe('hashToken', () => {
  it('answers the hex SHA-256 of the token', () => {
    expect(hashToken('abc')).toBe(
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
  });
});

describe('readBearerToken', () => {
  it.each([
    ['Bearer abc', 'abc'],
    ['bearer abc', 'abc'],
    ['BEARER  abc ', 'abc'],
  ])('reads the token out of %j', (header, token) => {
    expect(readBearerToken(header)).toBe(token);
  });

  it.each([[undefined], [''], ['Basic abc'], ['Bearer '], ['Bearerabc']])(
    'answers null for %j',
    (header) => {
      expect(readBearerToken(header)).toBeNull();
    },
  );
});

describe('buildBearerChallenge', () => {
  it('points the client at the protected resource metadata of /mcp', () => {
    expect(buildBearerChallenge(ISSUER)).toBe(
      'Bearer resource_metadata="https://pragma.borso.fr/.well-known/oauth-protected-resource/mcp"',
    );
  });
});

describe('isLastUseStale', () => {
  it('writes the first use of a grant', () => {
    expect(isLastUseStale(null, NOW)).toBe(true);
  });

  it('skips a write within the interval', () => {
    const recent = new Date(NOW.getTime() - LAST_USE_WRITE_INTERVAL_MS + ONE_MILLISECOND);
    expect(isLastUseStale(recent, NOW)).toBe(false);
  });

  it('writes again once the interval has passed', () => {
    const old = new Date(NOW.getTime() - LAST_USE_WRITE_INTERVAL_MS);
    expect(isLastUseStale(old, NOW)).toBe(true);
  });

  it('waits five minutes between writes', () => {
    expect(LAST_USE_WRITE_INTERVAL_MS).toBe(300_000);
  });
});
