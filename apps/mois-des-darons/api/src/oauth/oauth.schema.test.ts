import { describe, expect, it } from 'vitest';
import {
  authorizationQuerySchema,
  clientRegistrationSchema,
  consentDecisionSchema,
  consentQuerySchema,
  revocationRequestSchema,
  tokenRequestSchema,
} from './oauth.schema';

const VERIFIER_FLOOR = 43;
const VERIFIER_CEILING = 128;
const REDIRECT_URIS_CEILING = 10;

// @FollowsBlueprint test-pure-unit
describe('clientRegistrationSchema', () => {
  it('accepts the registration Claude Code sends', () => {
    const claudeCodeRegistration = clientRegistrationSchema.safeParse({
      client_name: 'Claude Code',
      redirect_uris: ['http://localhost:47823/callback'],
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: 'none',
    });

    expect(claudeCodeRegistration.success).toBe(true);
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

describe('authorizationQuerySchema and consentDecisionSchema', () => {
  it('accepts an empty query, which the authorization rules then judge', () => {
    expect(authorizationQuerySchema.safeParse({}).success).toBe(true);
  });

  it('requires an allow or deny decision on consent, with the signed query it answers', () => {
    const oauthQuery = 'client_id=client-1&sig=signature';
    expect(consentDecisionSchema.safeParse({ decision: 'allow', oauthQuery }).success).toBe(true);
    expect(consentDecisionSchema.safeParse({ decision: 'maybe', oauthQuery }).success).toBe(false);
    expect(consentDecisionSchema.safeParse({ decision: 'allow' }).success).toBe(false);
    expect(consentDecisionSchema.safeParse({ decision: 'allow', oauthQuery: '' }).success).toBe(
      false,
    );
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

describe('revocationRequestSchema and consentQuerySchema', () => {
  it('requires a token to revoke and an assistant to describe', () => {
    expect(revocationRequestSchema.safeParse({ token: '' }).success).toBe(false);
    expect(revocationRequestSchema.safeParse({ token: 'abc' }).success).toBe(true);
    expect(consentQuerySchema.safeParse({ client_id: '' }).success).toBe(false);
  });
});
