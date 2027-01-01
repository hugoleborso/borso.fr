import { describe, expect, it } from 'vitest';
import {
  classifyTokenAnswer,
  describeAuthorizationServer,
  describeProtectedResource,
  hasServerFailed,
  judgeClientRegistration,
  nameGrantType,
  readErrorPageRefusal,
  readOAuthErrorCode,
  selectProtectedResource,
  selectProtectedResourceMetadataUrl,
  selectSweepFloor,
  summarizeAssistantGrant,
  UNUSED_CLIENT_LIFETIME_MS,
  withConsentPrompt,
} from './oauth.core';

const ISSUER = 'https://pragma.borso.fr';
const NOW = new Date('2026-10-27T10:00:00.000Z');

// @FollowsBlueprint test-pure-unit
describe('discovery metadata', () => {
  it('describes an authorization server for public clients using PKCE S256 only', () => {
    expect(describeAuthorizationServer(ISSUER)).toEqual({
      issuer: ISSUER,
      authorization_endpoint: 'https://pragma.borso.fr/oauth/authorize',
      token_endpoint: 'https://pragma.borso.fr/oauth/token',
      registration_endpoint: 'https://pragma.borso.fr/oauth/register',
      revocation_endpoint: 'https://pragma.borso.fr/oauth/revoke',
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      revocation_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['pragma'],
    });
  });

  it('describes /mcp as the protected resource this issuer serves', () => {
    expect(selectProtectedResource(ISSUER)).toBe('https://pragma.borso.fr/mcp');
    expect(selectProtectedResourceMetadataUrl(ISSUER)).toBe(
      'https://pragma.borso.fr/.well-known/oauth-protected-resource/mcp',
    );
    expect(describeProtectedResource(ISSUER)).toEqual({
      resource: 'https://pragma.borso.fr/mcp',
      resource_name: 'pragma',
      authorization_servers: [ISSUER],
      scopes_supported: ['pragma'],
      bearer_methods_supported: ['header'],
    });
  });
});

describe('judgeClientRegistration', () => {
  it('registers a public client named as it asked, whatever auth method it asked for', () => {
    const verdict = judgeClientRegistration({
      client_name: 'Claude Code',
      redirect_uris: ['http://localhost:47823/callback'],
      token_endpoint_auth_method: 'client_secret_post',
      scope: 'pragma',
    });

    expect(verdict).toEqual({
      kind: 'valid',
      registration: {
        client_name: 'Claude Code',
        redirect_uris: ['http://localhost:47823/callback'],
        token_endpoint_auth_method: 'none',
        grant_types: ['authorization_code', 'refresh_token'],
        response_types: ['code'],
        application_type: 'native',
        scope: 'pragma',
      },
    });
  });

  it('registers a client that redirects to the loopback and over https as a native client', () => {
    const verdict = judgeClientRegistration({
      redirect_uris: ['https://claude.ai/api/mcp/auth_callback', 'http://127.0.0.1/callback'],
    });

    expect(verdict.kind === 'valid' && verdict.registration.application_type).toBe('native');
  });

  it('registers a client that redirects only over https as a web client', () => {
    const verdict = judgeClientRegistration({
      redirect_uris: ['https://claude.ai/api/mcp/auth_callback'],
    });

    expect(verdict.kind === 'valid' && verdict.registration.application_type).toBe('web');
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

  it('refuses a registration with any unacceptable redirect address', () => {
    expect(
      judgeClientRegistration({ redirect_uris: ['https://claude.ai/cb', 'http://example.com/cb'] }),
    ).toEqual({ kind: 'invalid-redirect-uri' });
  });
});

describe('withConsentPrompt', () => {
  it('asks for the consent page on every authorization, as pragma always did, keeping the rest', () => {
    expect(
      withConsentPrompt('https://pragma.borso.fr/oauth/authorize?client_id=a&prompt=none'),
    ).toBe('https://pragma.borso.fr/oauth/authorize?client_id=a&prompt=consent');
  });
});

describe('readErrorPageRefusal', () => {
  const issuer = ISSUER;

  it('reads the refusal Better Auth sends to its error page, under the name pragma answered before', () => {
    expect(
      readErrorPageRefusal(`${issuer}/error?error=invalid_client&error_description=x`, issuer),
    ).toBe('invalid_client');
    expect(readErrorPageRefusal(`${issuer}/error?error=invalid_redirect`, issuer)).toBe(
      'invalid_redirect_uri',
    );
    expect(readErrorPageRefusal(`${issuer}/error`, issuer)).toBe('invalid_request');
  });

  it('reads nothing from a redirect to the consent page, the client, or no redirect at all', () => {
    expect(
      readErrorPageRefusal('https://site.pragma.borso.fr/oauth/consent?x=1', issuer),
    ).toBeNull();
    expect(
      readErrorPageRefusal('http://localhost:47823/error?error=access_denied', issuer),
    ).toBeNull();
    expect(readErrorPageRefusal(`${issuer}/errors?error=invalid_client`, issuer)).toBeNull();
    expect(readErrorPageRefusal('not a url', issuer)).toBeNull();
    expect(readErrorPageRefusal('', issuer)).toBeNull();
  });
});

describe('readOAuthErrorCode', () => {
  it('reads the error an OAuth refusal names, and nothing from any other body', () => {
    expect(readOAuthErrorCode({ error: 'invalid_grant', error_description: 'x' })).toBe(
      'invalid_grant',
    );
    expect(readOAuthErrorCode({ access_token: 'a' })).toBeNull();
    expect(readOAuthErrorCode(null)).toBeNull();
  });
});

describe('nameGrantType', () => {
  it('names the two grants this server knows, and never repeats another text', () => {
    expect(nameGrantType('authorization_code')).toBe('authorization_code');
    expect(nameGrantType('refresh_token')).toBe('refresh_token');
    expect(nameGrantType('ada@example.test')).toBe('unsupported');
  });
});

describe('classifyTokenAnswer', () => {
  it('names a code exchanged for tokens a new grant, and a refresh nothing new', () => {
    expect(classifyTokenAnswer(true, 'authorization_code', null)).toBe('grant-created');
    expect(classifyTokenAnswer(true, 'refresh_token', null)).toBe('other');
  });

  it('names an invalid_grant refusal, and leaves every other refusal unreported', () => {
    expect(classifyTokenAnswer(false, 'refresh_token', 'invalid_grant')).toBe('grant-refused');
    expect(classifyTokenAnswer(false, 'authorization_code', 'invalid_request')).toBe('other');
    expect(classifyTokenAnswer(false, 'refresh_token', null)).toBe('other');
  });
});

describe('lifetimes', () => {
  it('lets an unused client live 30 days', () => {
    expect(UNUSED_CLIENT_LIFETIME_MS).toBe(2_592_000_000);
    expect(selectSweepFloor(NOW)).toEqual(new Date('2026-09-27T10:00:00.000Z'));
  });
});

describe('assistant grant summary', () => {
  it('names a grant after its client, or its client id when the client registered no name', () => {
    const lastUsedAt = new Date('2026-10-26T09:00:00.000Z');
    const createdAt = new Date('2026-10-01T09:00:00.000Z');
    const row = { id: 'consent-1', clientId: 'client-1', createdAt, lastUsedAt };

    expect(summarizeAssistantGrant({ ...row, clientName: 'Claude' }, NOW)).toEqual({
      id: 'consent-1',
      clientName: 'Claude',
      createdAt,
      lastUsedAt,
    });
    expect(summarizeAssistantGrant({ ...row, clientName: null }, NOW).clientName).toBe('client-1');
  });

  it('dates a grant whose consent carries no creation time at now', () => {
    const row = { id: 'consent-1', clientId: 'client-1', clientName: null, lastUsedAt: null };

    expect(summarizeAssistantGrant({ ...row, createdAt: null }, NOW).createdAt).toBe(NOW);
  });
});

// @FollowsBlueprint test-pure-unit
describe('hasServerFailed', () => {
  it('tells a server that broke from one that refused', () => {
    expect(hasServerFailed(499)).toBe(false);
    expect(hasServerFailed(500)).toBe(true);
  });
});
