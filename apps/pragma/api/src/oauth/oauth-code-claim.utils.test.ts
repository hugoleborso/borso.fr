/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import {
  readExchangedAuthorizationCode,
  selectAuthorizationCodeClaimIdentifier,
} from './oauth-code-claim.utils';
import { hashTokenHex } from '../helpers/crypto/token-hash.utils';

const CODE_EXCHANGE = 'grant_type=authorization_code&code=the-code&client_id=client-1';

// @FollowsBlueprint test-pure-unit
describe('readExchangedAuthorizationCode', () => {
  it('reads the code a token request exchanges', () => {
    expect(
      readExchangedAuthorizationCode({
        method: 'POST',
        path: '/oauth2/token',
        body: CODE_EXCHANGE,
      }),
    ).toBe('the-code');
  });

  it('reads nothing from a refresh, another path, another method or a request without a code', () => {
    const refresh = 'grant_type=refresh_token&refresh_token=r&code=stray&client_id=client-1';
    expect(
      readExchangedAuthorizationCode({ method: 'POST', path: '/oauth2/token', body: refresh }),
    ).toBeNull();
    expect(
      readExchangedAuthorizationCode({
        method: 'POST',
        path: '/oauth2/revoke',
        body: CODE_EXCHANGE,
      }),
    ).toBeNull();
    expect(
      readExchangedAuthorizationCode({ method: 'GET', path: '/oauth2/token', body: CODE_EXCHANGE }),
    ).toBeNull();
    expect(
      readExchangedAuthorizationCode({
        method: 'POST',
        path: '/oauth2/token',
        body: 'grant_type=authorization_code',
      }),
    ).toBeNull();
  });
});

describe('selectAuthorizationCodeClaimIdentifier', () => {
  it('names the claim after the hash of the code, never the code itself', () => {
    expect(selectAuthorizationCodeClaimIdentifier('the-code')).toBe(
      `authorization-code-claim:${hashTokenHex('the-code')}`,
    );
  });
});
