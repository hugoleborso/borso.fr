import { createHmac } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { buildSessionCookieHeader, signSessionToken } from './session-token.utils';

const SECRET = 'signing-secret';

// @FollowsBlueprint test-pure-unit
describe('signSessionToken', () => {
  it('appends the base64 HMAC of the token, url-encoded as the cookie value', () => {
    const signature = createHmac('sha256', SECRET).update('token-1').digest('base64');
    expect(signSessionToken('token-1', SECRET)).toBe(encodeURIComponent(`token-1.${signature}`));
  });

  it('signs two tokens differently', () => {
    expect(signSessionToken('token-1', SECRET)).not.toBe(signSessionToken('token-2', SECRET));
  });
});

describe('buildSessionCookieHeader', () => {
  it('names the cookie before its signed value', () => {
    expect(buildSessionCookieHeader('talos_session', 'token-1', SECRET)).toBe(
      `talos_session=${signSessionToken('token-1', SECRET)}`,
    );
  });
});
