import { describe, expect, it } from 'vitest';
import {
  buildAuthorizationErrorLocation,
  buildRefusalLocation,
  describeAssistantGrant,
  describeAuthorizationServer,
  describeProtectedResource,
  isAcceptedResource,
  judgeAuthorizationRequest,
  judgeClientRegistration,
  readQueryParameters,
  selectConsentPage,
  selectProtectedResource,
  selectProtectedResourceMetadataUrl,
  selectSweepFloor,
  UNUSED_CLIENT_LIFETIME_MS,
  withConsentPrompt,
} from './oauth.core';
import type { AuthorizationQuery } from './oauth.schema';
import type { AssistantClient } from './oauth.types';

const ISSUER = 'https://talos.borso.fr';
const NOW = new Date('2026-10-27T10:00:00.000Z');
const CHALLENGE = 'E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM';
const CLIENT: AssistantClient = {
  id: 'client-1',
  name: 'Claude Code',
  redirectUris: ['http://127.0.0.1/callback'],
};
const VALID_QUERY: AuthorizationQuery = {
  response_type: 'code',
  client_id: 'client-1',
  redirect_uri: 'http://127.0.0.1:47823/callback',
  code_challenge: CHALLENGE,
  code_challenge_method: 'S256',
  state: 'opaque-state',
};

// @FollowsBlueprint test-pure-unit
describe('discovery metadata', () => {
  it('describes an authorization server for public clients using PKCE S256 only', () => {
    expect(describeAuthorizationServer(ISSUER)).toEqual({
      issuer: ISSUER,
      authorization_endpoint: 'https://talos.borso.fr/oauth/authorize',
      token_endpoint: 'https://talos.borso.fr/oauth/token',
      registration_endpoint: 'https://talos.borso.fr/oauth/register',
      revocation_endpoint: 'https://talos.borso.fr/oauth/revoke',
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      revocation_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['talos'],
    });
  });

  it('describes /mcp as the protected resource this issuer serves', () => {
    expect(selectProtectedResource(ISSUER)).toBe('https://talos.borso.fr/mcp');
    expect(selectProtectedResourceMetadataUrl(ISSUER)).toBe(
      'https://talos.borso.fr/.well-known/oauth-protected-resource/mcp',
    );
    expect(describeProtectedResource(ISSUER)).toEqual({
      resource: 'https://talos.borso.fr/mcp',
      resource_name: 'talos',
      authorization_servers: [ISSUER],
      scopes_supported: ['talos'],
      bearer_methods_supported: ['header'],
    });
  });
});

describe('isAcceptedResource', () => {
  it('accepts no resource, or exactly the MCP address', () => {
    expect(isAcceptedResource(undefined, ISSUER)).toBe(true);
    expect(isAcceptedResource('https://talos.borso.fr/mcp', ISSUER)).toBe(true);
    expect(isAcceptedResource('https://talos.borso.fr/', ISSUER)).toBe(false);
  });
});

describe('judgeClientRegistration', () => {
  it('forwards a public client named as it asked, whatever auth method it asked for', () => {
    const verdict = judgeClientRegistration({
      client_name: 'Claude Code',
      redirect_uris: ['http://localhost:47823/callback'],
      token_endpoint_auth_method: 'client_secret_post',
      scope: 'openid',
    });

    expect(verdict).toEqual({
      kind: 'valid',
      registration: {
        client_name: 'Claude Code',
        redirect_uris: ['http://localhost:47823/callback'],
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        token_endpoint_auth_method: 'none',
        application_type: 'native',
      },
    });
  });

  it('names an unnamed client after the distinct hosts it redirects to', () => {
    const verdict = judgeClientRegistration({
      redirect_uris: [
        'http://127.0.0.1/callback',
        'http://127.0.0.1/other',
        'https://chat.mistral.ai/cb',
      ],
    });

    expect(verdict.kind === 'valid' && verdict.registration.client_name).toBe(
      '127.0.0.1, chat.mistral.ai',
    );
  });

  it('cuts the name derived from many long hosts to 200 characters', () => {
    const redirectUris = Array.from(
      { length: 10 },
      (_, index) => `https://${String(index).padStart(60, 'h')}.example/cb`,
    );

    const verdict = judgeClientRegistration({ redirect_uris: redirectUris });

    expect(verdict.kind === 'valid' && verdict.registration.client_name).toHaveLength(200);
  });

  it('refuses a registration with any unacceptable redirect address', () => {
    expect(
      judgeClientRegistration({ redirect_uris: ['https://claude.ai/cb', 'http://example.com/cb'] }),
    ).toEqual({ kind: 'invalid-redirect-uri' });
  });
});

describe('judgeAuthorizationRequest', () => {
  it('accepts a well-formed request from a registered loopback client on any port', () => {
    expect(judgeAuthorizationRequest(VALID_QUERY, CLIENT, ISSUER)).toEqual({
      kind: 'valid',
      request: {
        clientId: 'client-1',
        redirectUri: 'http://127.0.0.1:47823/callback',
        codeChallenge: CHALLENGE,
        state: 'opaque-state',
      },
    });
  });

  it('accepts the MCP address as the resource', () => {
    const query = { ...VALID_QUERY, resource: 'https://talos.borso.fr/mcp' };

    expect(judgeAuthorizationRequest(query, CLIENT, ISSUER).kind).toBe('valid');
  });

  it('never redirects to the client for an unknown client or an unregistered redirect address', () => {
    expect(judgeAuthorizationRequest(VALID_QUERY, null, ISSUER)).toEqual({
      kind: 'refused',
      error: 'invalid_client',
    });
    expect(
      judgeAuthorizationRequest(
        { ...VALID_QUERY, redirect_uri: 'https://evil.example/cb' },
        CLIENT,
        ISSUER,
      ),
    ).toEqual({ kind: 'refused', error: 'invalid_redirect_uri' });
    expect(
      judgeAuthorizationRequest({ ...VALID_QUERY, redirect_uri: undefined }, CLIENT, ISSUER),
    ).toEqual({ kind: 'refused', error: 'invalid_redirect_uri' });
  });

  it.each<[string, AuthorizationQuery, string]>([
    [
      'a response type other than code',
      { ...VALID_QUERY, response_type: 'token' },
      'unsupported_response_type',
    ],
    [
      'the plain PKCE method',
      { ...VALID_QUERY, code_challenge_method: 'plain' },
      'invalid_request',
    ],
    ['no PKCE method', { ...VALID_QUERY, code_challenge_method: undefined }, 'invalid_request'],
    ['no challenge', { ...VALID_QUERY, code_challenge: undefined }, 'invalid_request'],
    [
      'a challenge one character short',
      { ...VALID_QUERY, code_challenge: CHALLENGE.slice(1) },
      'invalid_request',
    ],
    [
      'a challenge one character long',
      { ...VALID_QUERY, code_challenge: `${CHALLENGE}A` },
      'invalid_request',
    ],
    [
      'a challenge with a padding sign',
      { ...VALID_QUERY, code_challenge: `${CHALLENGE.slice(1)}=` },
      'invalid_request',
    ],
    [
      'a challenge with a leading padding sign',
      { ...VALID_QUERY, code_challenge: `=${CHALLENGE.slice(1)}` },
      'invalid_request',
    ],
    [
      'a challenge with a trailing extra word',
      { ...VALID_QUERY, code_challenge: `${CHALLENGE} x` },
      'invalid_request',
    ],
    [
      'a challenge prefixed by an extra word',
      { ...VALID_QUERY, code_challenge: `x ${CHALLENGE}` },
      'invalid_request',
    ],
    [
      'another resource',
      { ...VALID_QUERY, resource: 'https://elsewhere.example/mcp' },
      'invalid_target',
    ],
  ])('redirects back with an error for %s', (_label, query, error) => {
    expect(judgeAuthorizationRequest(query, CLIENT, ISSUER)).toEqual({
      kind: 'redirect-with-error',
      redirectUri: 'http://127.0.0.1:47823/callback',
      error,
      state: 'opaque-state',
    });
  });
});

describe('selectConsentPage', () => {
  it('is the site consent page, which also signs the owner in', () => {
    expect(selectConsentPage('https://talos.borso.fr')).toBe(
      'https://talos.borso.fr/oauth/consent',
    );
  });
});

describe('withConsentPrompt', () => {
  it('asks for consent on every authorization, whatever the request carried', () => {
    expect(
      withConsentPrompt('https://talos.borso.fr/oauth/authorize?client_id=a&prompt=none'),
    ).toBe('https://talos.borso.fr/oauth/authorize?client_id=a&prompt=consent');
  });
});

describe('readQueryParameters', () => {
  it('reads every parameter of a query string, with or without its question mark', () => {
    expect(readQueryParameters('client_id=a&state=b%20c')).toEqual({
      client_id: 'a',
      state: 'b c',
    });
    expect(readQueryParameters('?client_id=a')).toEqual({ client_id: 'a' });
  });
});

describe('describeAssistantGrant', () => {
  const GRANTED_AT = new Date('2026-12-01T10:00:00.000Z');
  const REFRESHED_AT = new Date('2026-12-10T10:00:00.000Z');

  it('dates a grant from its consent and reads its last refresh as its last use', () => {
    expect(
      describeAssistantGrant({
        id: 'grant-1',
        clientName: 'Claude',
        authTime: GRANTED_AT,
        createdAt: REFRESHED_AT,
      }),
    ).toEqual({
      id: 'grant-1',
      clientName: 'Claude',
      createdAt: '2026-12-01T10:00:00.000Z',
      lastUsedAt: '2026-12-10T10:00:00.000Z',
    });
  });

  it('reads the code exchange that follows the consent as no use yet', () => {
    const exchangedAt = new Date(GRANTED_AT.getTime() + 10 * 60 * 1000);
    expect(
      describeAssistantGrant({
        id: 'grant-1',
        clientName: null,
        authTime: GRANTED_AT,
        createdAt: exchangedAt,
      }).lastUsedAt,
    ).toBeNull();
    expect(
      describeAssistantGrant({
        id: 'grant-1',
        clientName: null,
        authTime: GRANTED_AT,
        createdAt: new Date(exchangedAt.getTime() + 1),
      }).lastUsedAt,
    ).toBe('2026-12-01T10:10:00.001Z');
  });

  it('shows no last use for a grant never refreshed', () => {
    expect(
      describeAssistantGrant({
        id: 'grant-1',
        clientName: null,
        authTime: GRANTED_AT,
        createdAt: GRANTED_AT,
      }),
    ).toEqual({
      id: 'grant-1',
      clientName: null,
      createdAt: '2026-12-01T10:00:00.000Z',
      lastUsedAt: null,
    });
  });

  it('falls back on the token date when no consent date was kept, and on nothing at all', () => {
    expect(
      describeAssistantGrant({ id: 'g', clientName: null, authTime: null, createdAt: GRANTED_AT }),
    ).toMatchObject({ createdAt: '2026-12-01T10:00:00.000Z', lastUsedAt: null });
    expect(
      describeAssistantGrant({ id: 'g', clientName: null, authTime: null, createdAt: null }),
    ).toMatchObject({ createdAt: '', lastUsedAt: null });
    expect(
      describeAssistantGrant({ id: 'g', clientName: null, authTime: GRANTED_AT, createdAt: null }),
    ).toMatchObject({ createdAt: '2026-12-01T10:00:00.000Z', lastUsedAt: null });
  });
});

describe('buildAuthorizationErrorLocation', () => {
  it('names the fault on the site consent page and carries nothing of the client', () => {
    expect(buildAuthorizationErrorLocation('https://talos.borso.fr', 'invalid_redirect_uri')).toBe(
      'https://talos.borso.fr/oauth/consent?error=invalid_redirect_uri',
    );
  });
});

describe('lifetimes', () => {
  it('lets an unused client live 30 days', () => {
    expect(UNUSED_CLIENT_LIFETIME_MS).toBe(2_592_000_000);
    expect(selectSweepFloor(NOW)).toEqual(new Date('2026-09-27T10:00:00.000Z'));
  });
});

describe('buildRefusalLocation', () => {
  it('sends the client back with access_denied and its state', () => {
    expect(
      buildRefusalLocation({
        clientId: 'client-1',
        redirectUri: 'https://claude.ai/api/mcp/auth_callback',
        codeChallenge: 'challenge',
        state: 'opaque-state',
      }),
    ).toBe('https://claude.ai/api/mcp/auth_callback?error=access_denied&state=opaque-state');
  });
});
