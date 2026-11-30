import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  authorizationQuerySchema,
  clientRegistrationSchema,
  consentApprovalSchema,
  consentOptionsSchema,
  grantIdParamSchema,
  oauthGrantTable,
  revocationRequestSchema,
  tokenRequestSchema,
} from './oauth.schema';

const VERIFIER_FLOOR = 43;
const VERIFIER_CEILING = 128;
const REDIRECT_URIS_CEILING = 10;

// @FollowsBlueprint test-pure-unit
describe('clientRegistrationSchema', () => {
  it('accepts the registration claude.ai sends', () => {
    const registration = clientRegistrationSchema.safeParse({
      client_name: 'Claude',
      redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    });

    expect(registration.success).toBe(true);
  });

  it('refuses a registration with no redirect address, or too many', () => {
    expect(clientRegistrationSchema.safeParse({ redirect_uris: [] }).success).toBe(false);
    expect(
      clientRegistrationSchema.safeParse({
        redirect_uris: Array.from({ length: REDIRECT_URIS_CEILING + 1 }, () => 'https://a.b/c'),
      }).success,
    ).toBe(false);
  });

  it('refuses a blank client name', () => {
    expect(
      clientRegistrationSchema.safeParse({ redirect_uris: ['https://a.b/c'], client_name: ' ' })
        .success,
    ).toBe(false);
  });
});

describe('authorizationQuerySchema and the consent bodies', () => {
  it('accepts an empty query, which the authorization rules then judge', () => {
    expect(authorizationQuerySchema.safeParse({}).success).toBe(true);
  });

  it('wraps the authorization parameters in the options and approval bodies', () => {
    expect(consentOptionsSchema.safeParse({ authorization: {} }).success).toBe(true);
    expect(consentOptionsSchema.safeParse({}).success).toBe(false);
    expect(consentApprovalSchema.safeParse({ authorization: {}, response: {} }).success).toBe(true);
  });
});

function isVerifierAccepted(codeVerifier: string): boolean {
  return tokenRequestSchema.safeParse({
    grant_type: 'authorization_code',
    code_verifier: codeVerifier,
  }).success;
}

describe('tokenRequestSchema', () => {
  it('bounds the code verifier to the 43 to 128 unreserved characters of RFC 7636', () => {
    expect(isVerifierAccepted('a'.repeat(VERIFIER_FLOOR))).toBe(true);
    expect(isVerifierAccepted('a'.repeat(VERIFIER_CEILING))).toBe(true);
    expect(isVerifierAccepted('a'.repeat(VERIFIER_FLOOR - 1))).toBe(false);
    expect(isVerifierAccepted('a'.repeat(VERIFIER_CEILING + 1))).toBe(false);
    expect(isVerifierAccepted(`${'a'.repeat(VERIFIER_FLOOR)}+`)).toBe(false);
  });

  it('requires a grant type', () => {
    expect(tokenRequestSchema.safeParse({}).success).toBe(false);
  });
});

describe('revocationRequestSchema and grantIdParamSchema', () => {
  it('requires a token to revoke and a uuid grant id', () => {
    expect(revocationRequestSchema.safeParse({ token: '' }).success).toBe(false);
    expect(revocationRequestSchema.safeParse({ token: 'abc' }).success).toBe(true);
    expect(grantIdParamSchema.safeParse({ id: 'nope' }).success).toBe(false);
  });
});

describe('oauthGrantTable', () => {
  it('indexes every token hash and the refresh family as unique', () => {
    const indexes = getTableConfig(oauthGrantTable).indexes.map((index) => ({
      name: index.config.name,
      isUnique: index.config.unique,
    }));

    expect(indexes).toEqual([
      { name: 'oauth_grant_access_token_hash_unique', isUnique: true },
      { name: 'oauth_grant_refresh_token_hash_unique', isUnique: true },
      { name: 'oauth_grant_refresh_family_unique', isUnique: true },
    ]);
  });
});
