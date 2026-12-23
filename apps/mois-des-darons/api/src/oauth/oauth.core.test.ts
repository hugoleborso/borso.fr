import { describe, expect, it } from 'vitest';
import {
  acknowledgeRevocation,
  describeAuthorizationServer,
  describeProtectedResource,
  judgeClientRegistration,
  projectAssistantGrant,
  selectProtectedResource,
  selectProtectedResourceMetadataUrl,
  withConsentPrompt,
  withoutErrorPage,
} from './oauth.core';

const ISSUER = 'https://mois-des-darons.example';

// @FollowsBlueprint test-pure-unit
describe('discovery metadata', () => {
  it('describes an authorization server for public clients using PKCE S256 only', () => {
    expect(describeAuthorizationServer(ISSUER)).toEqual({
      issuer: ISSUER,
      authorization_endpoint: 'https://mois-des-darons.example/oauth/authorize',
      token_endpoint: 'https://mois-des-darons.example/oauth/token',
      registration_endpoint: 'https://mois-des-darons.example/oauth/register',
      revocation_endpoint: 'https://mois-des-darons.example/oauth/revoke',
      response_types_supported: ['code'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256'],
      token_endpoint_auth_methods_supported: ['none'],
      revocation_endpoint_auth_methods_supported: ['none'],
      scopes_supported: ['mois-des-darons'],
    });
  });

  it('describes /mcp as the protected resource this issuer serves', () => {
    expect(selectProtectedResource(ISSUER)).toBe('https://mois-des-darons.example/mcp');
    expect(selectProtectedResourceMetadataUrl(ISSUER)).toBe(
      'https://mois-des-darons.example/.well-known/oauth-protected-resource/mcp',
    );
    expect(describeProtectedResource(ISSUER)).toEqual({
      resource: 'https://mois-des-darons.example/mcp',
      resource_name: 'Mois des darons',
      authorization_servers: [ISSUER],
      scopes_supported: ['mois-des-darons'],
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
      scope: 'mois-des-darons',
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
        scope: 'mois-des-darons',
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
        'https://assistant.example/cb',
      ],
    });

    expect(verdict.kind === 'valid' && verdict.registration.client_name).toBe(
      '127.0.0.1, assistant.example',
    );
  });

  it('refuses a registration with any unacceptable redirect address', () => {
    expect(
      judgeClientRegistration({ redirect_uris: ['https://claude.ai/cb', 'http://example.com/cb'] }),
    ).toEqual({ kind: 'invalid-redirect-uri' });
  });
});

describe('withConsentPrompt', () => {
  it('asks for the consent page on every authorization, and keeps the rest', () => {
    expect(
      withConsentPrompt('https://mois-des-darons.example/oauth/authorize?client_id=a&prompt=none'),
    ).toBe('https://mois-des-darons.example/oauth/authorize?client_id=a&prompt=consent');
  });
});

async function readAnswer(answer: Response) {
  const body: unknown = await answer.json();
  return { status: answer.status, body };
}

function redirectTo(location: string): Response {
  return new Response(null, { status: 302, headers: { location } });
}

describe('withoutErrorPage', () => {
  it.each([
    [`${ISSUER}/error?error=invalid_client&error_description=x`, 'invalid_client'],
    [`${ISSUER}/error?error=invalid_redirect`, 'invalid_redirect_uri'],
    [`${ISSUER}/error`, 'invalid_request'],
  ])('answers a refusal instead of a redirect to %s', async (location, error) => {
    expect(await readAnswer(withoutErrorPage(redirectTo(location), ISSUER))).toEqual({
      status: 400,
      body: { error },
    });
  });

  it.each([
    'https://site.mois-des-darons.example/?x=1',
    'http://localhost:47823/error?error=access_denied',
    `${ISSUER}/errors?error=invalid_client`,
    'not a url',
  ])('leaves a redirect to %s as it is', (location) => {
    const answer = redirectTo(location);
    expect(withoutErrorPage(answer, ISSUER)).toBe(answer);
  });

  it('leaves an answer that redirects nowhere as it is', () => {
    const answer = new Response('page');
    expect(withoutErrorPage(answer, ISSUER)).toBe(answer);
  });
});

describe('acknowledgeRevocation', () => {
  it('says yes even for a token nobody was given, as RFC 7009 asks', async () => {
    const refused = Response.json({ error: 'invalid_request' }, { status: 400 });
    expect(await readAnswer(acknowledgeRevocation(refused))).toEqual({ status: 200, body: {} });
  });

  it('never says yes to a revocation that failed', () => {
    const failed = new Response(null, { status: 500 });
    expect(acknowledgeRevocation(failed)).toBe(failed);
  });
});

describe('projectAssistantGrant', () => {
  const grant = {
    id: 'grant-1',
    clientId: 'client-1',
    clientName: 'Claude',
    createdAt: new Date('2026-12-28T09:00:00.000Z'),
  };

  it('shows the name the assistant gave and the day it was connected, never its client id', () => {
    expect(projectAssistantGrant(grant)).toEqual({
      id: 'grant-1',
      clientName: 'Claude',
      createdAt: '2026-12-28T09:00:00.000Z',
    });
  });

  it('falls back to the client id without a name, and to no day without one', () => {
    expect(projectAssistantGrant({ ...grant, clientName: null, createdAt: null })).toEqual({
      id: 'grant-1',
      clientName: 'client-1',
      createdAt: null,
    });
  });
});
