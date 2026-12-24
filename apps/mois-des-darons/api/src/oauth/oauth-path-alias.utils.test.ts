/**
 * @vitest-environment node
 */

import { describe, expect, it } from 'vitest';
import {
  buildRegistrationBodyWithOfflineAccess,
  toBetterAuthOAuthRequest,
  withOfflineAccess,
} from './oauth-path-alias.utils';

const ISSUER = 'https://mois-des-darons.example';

// @FollowsBlueprint test-pure-unit
describe('withOfflineAccess', () => {
  it('adds offline_access to a scope that lacks it', () => {
    expect(withOfflineAccess('mois-des-darons')).toBe('mois-des-darons offline_access');
    expect(withOfflineAccess('mois-des-darons  other')).toBe(
      'mois-des-darons other offline_access',
    );
    expect(withOfflineAccess('')).toBe('offline_access');
  });

  it('leaves a scope that already asks offline_access as it came', () => {
    expect(withOfflineAccess('offline_access mois-des-darons')).toBe(
      'offline_access mois-des-darons',
    );
  });
});

describe('buildRegistrationBodyWithOfflineAccess', () => {
  it('adds offline_access to the scope of a registration and keeps every other field', () => {
    const body = JSON.stringify({ client_name: 'Claude', scope: 'mois-des-darons' });
    expect(JSON.parse(buildRegistrationBodyWithOfflineAccess(body))).toEqual({
      client_name: 'Claude',
      scope: 'mois-des-darons offline_access',
    });
  });

  it('leaves a registration with no scope, or a body that is not JSON, untouched', () => {
    const withoutScope = JSON.stringify({ client_name: 'Claude' });
    expect(buildRegistrationBodyWithOfflineAccess(withoutScope)).toBe(withoutScope);
    expect(buildRegistrationBodyWithOfflineAccess('{not json')).toBe('{not json');
  });
});

describe('toBetterAuthOAuthRequest', () => {
  it('moves an authorize request to /oauth2 and asks offline_access in its scope', async () => {
    const aliased = await toBetterAuthOAuthRequest(
      new Request(`${ISSUER}/oauth/authorize?client_id=abc&scope=mois-des-darons&state=s1`),
    );
    const url = new URL(aliased.url);
    expect(url.pathname).toBe('/oauth2/authorize');
    expect(url.searchParams.get('scope')).toBe('mois-des-darons offline_access');
    expect(url.searchParams.get('client_id')).toBe('abc');
    expect(url.searchParams.get('state')).toBe('s1');
    expect(aliased.method).toBe('GET');
  });

  it('moves an authorize request without a scope and adds none', async () => {
    const aliased = await toBetterAuthOAuthRequest(
      new Request(`${ISSUER}/oauth/authorize?client_id=abc`),
    );
    expect(new URL(aliased.url).searchParams.has('scope')).toBe(false);
  });

  it('moves a token request to /oauth2 with its form body and headers intact', async () => {
    const form = 'grant_type=refresh_token&refresh_token=r1&client_id=abc&scope=mois-des-darons';
    const aliased = await toBetterAuthOAuthRequest(
      new Request(`${ISSUER}/oauth/token`, {
        method: 'POST',
        headers: {
          'content-type': 'application/x-www-form-urlencoded',
          'content-length': String(form.length),
        },
        body: form,
      }),
    );
    expect(new URL(aliased.url).pathname).toBe('/oauth2/token');
    expect(aliased.method).toBe('POST');
    expect(aliased.headers.get('content-type')).toBe('application/x-www-form-urlencoded');
    expect(aliased.headers.has('content-length')).toBe(false);
    expect(await aliased.text()).toBe(form);
  });

  it('moves a registration to /oauth2 and asks offline_access in its scope', async () => {
    const aliased = await toBetterAuthOAuthRequest(
      new Request(`${ISSUER}/oauth/register`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ redirect_uris: ['https://claude.ai/cb'], scope: 'mois-des-darons' }),
      }),
    );
    expect(new URL(aliased.url).pathname).toBe('/oauth2/register');
    expect(await aliased.json()).toEqual({
      redirect_uris: ['https://claude.ai/cb'],
      scope: 'mois-des-darons offline_access',
    });
  });

  it('moves a revocation to /oauth2 without touching a scope in its body', async () => {
    const aliased = await toBetterAuthOAuthRequest(
      new Request(`${ISSUER}/oauth/revoke?scope=mois-des-darons`, {
        method: 'POST',
        body: JSON.stringify({ token: 't1', scope: 'mois-des-darons' }),
      }),
    );
    expect(new URL(aliased.url).pathname).toBe('/oauth2/revoke');
    expect(new URL(aliased.url).searchParams.get('scope')).toBe('mois-des-darons');
    expect(await aliased.json()).toEqual({ token: 't1', scope: 'mois-des-darons' });
  });

  it('moves a HEAD request without reading a body', async () => {
    const aliased = await toBetterAuthOAuthRequest(
      new Request(`${ISSUER}/oauth/authorize?scope=mois-des-darons`, { method: 'HEAD' }),
    );
    expect(aliased.method).toBe('HEAD');
    expect(new URL(aliased.url).pathname).toBe('/oauth2/authorize');
  });

  it('hands back a request outside the four OAuth paths as it came', async () => {
    const request = new Request(`${ISSUER}/oauth/userinfo?scope=mois-des-darons`);
    expect(await toBetterAuthOAuthRequest(request)).toBe(request);
  });
});
