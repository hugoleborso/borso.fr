import { describe, expect, it } from 'vitest';
import { buildBearerChallenge, readBearerToken } from './token.core';

// @FollowsBlueprint test-pure-unit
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
  it('points the assistant at the protected resource metadata of /mcp', () => {
    expect(buildBearerChallenge('https://mois-des-darons.example')).toBe(
      'Bearer resource_metadata="https://mois-des-darons.example/.well-known/oauth-protected-resource/mcp"',
    );
  });
});
