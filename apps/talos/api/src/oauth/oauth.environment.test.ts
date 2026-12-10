import { afterEach, describe, expect, it, vi } from 'vitest';
import { readOAuthIssuer } from './oauth.environment';

// @FollowsBlueprint test-pure-unit
describe('readOAuthIssuer', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('answers the issuer the stack sets', () => {
    vi.stubEnv('OAUTH_ISSUER', 'https://talos.borso.fr');
    expect(readOAuthIssuer()).toBe('https://talos.borso.fr');
  });

  it('names the missing variable when the issuer is unset or empty', () => {
    vi.stubEnv('OAUTH_ISSUER', '');
    expect(() => readOAuthIssuer()).toThrow('OAUTH_ISSUER is not set');
  });
});
