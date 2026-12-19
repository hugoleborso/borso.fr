import { getTableConfig } from 'drizzle-orm/pg-core';
import { describe, expect, it } from 'vitest';
import {
  authorizationQuerySchema,
  clientRegistrationSchema,
  consentApprovalSchema,
  consentOptionsSchema,
  grantIdParamSchema,
  oauthGrantTable,
} from './oauth.schema';

const OAUTH_QUERY_CEILING = 8_000;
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

  it('carries the signed authorization query whole in the options and approval bodies', () => {
    expect(consentOptionsSchema.safeParse({ oauthQuery: 'client_id=a&sig=b' }).success).toBe(true);
    expect(consentOptionsSchema.safeParse({}).success).toBe(false);
    expect(
      consentOptionsSchema.safeParse({ oauthQuery: 'a'.repeat(OAUTH_QUERY_CEILING + 1) }).success,
    ).toBe(false);
    expect(consentApprovalSchema.safeParse({ oauthQuery: '', response: {} }).success).toBe(true);
  });
});

describe('grantIdParamSchema', () => {
  it('requires a uuid grant id', () => {
    expect(grantIdParamSchema.safeParse({ id: 'nope' }).success).toBe(false);
    expect(
      grantIdParamSchema.safeParse({ id: '00000000-0000-4000-8000-000000000000' }).success,
    ).toBe(true);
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
