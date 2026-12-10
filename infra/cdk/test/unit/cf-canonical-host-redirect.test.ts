import { describe, expect, it } from 'vitest';
import { API_VIEWER_ADDRESS_FUNCTION_CODE } from '../../src/internal/cf-api-viewer-address.js';
import { withCanonicalHostRedirect } from '../../src/internal/cf-canonical-host-redirect.js';
import { STATIC_SITE_INDEX_REWRITE_FUNCTION_CODE } from '../../src/internal/cf-static-site-index-rewrite.js';

interface QueryParameter {
  readonly value: string;
  readonly multiValue?: readonly { readonly value: string }[];
}

interface EdgeRequest {
  readonly method: string;
  readonly uri: string;
  readonly headers: Record<string, { readonly value: string }>;
  readonly querystring: Record<string, QueryParameter>;
}

const CANONICAL = 'pragma-music.fr';

function request(overrides: Partial<EdgeRequest> = {}): EdgeRequest {
  return {
    method: 'GET',
    uri: '/setlists',
    headers: { host: { value: 'pragma.borso.fr' } },
    querystring: {},
    ...overrides,
  };
}

function evaluate(code: string, edgeRequest: EdgeRequest): unknown {
  // eslint-disable-next-line @typescript-eslint/no-implied-eval -- the composed source is the string shipped verbatim to the CloudFront edge runtime, so compiling it is the only way to exercise the handler CloudFront runs
  const factory = new Function(`${code}; return handler;`);
  const handler: unknown = factory();
  if (typeof handler !== 'function') {
    throw new TypeError('CloudFront Function source did not yield a callable handler.');
  }
  return handler({ request: structuredClone(edgeRequest), viewer: { ip: '203.0.113.9' } });
}

const indexRewriteWithRedirect = withCanonicalHostRedirect(
  STATIC_SITE_INDEX_REWRITE_FUNCTION_CODE,
  {
    canonicalHost: CANONICAL,
    retiredServiceWorkerPath: '/sw.js',
    webAuthnRelatedOrigins: ['https://pragma-music.fr'],
  },
);

// @FollowsBlueprint test-pure-unit
describe('withCanonicalHostRedirect', () => {
  it('serves the canonical host through the wrapped function', () => {
    const served = evaluate(
      indexRewriteWithRedirect,
      request({ headers: { host: { value: 'Pragma-Music.fr' } } }),
    );
    expect(served).toMatchObject({ uri: '/setlists/index.html' });
  });

  it('serves a request that carries no host header, rather than redirect it nowhere', () => {
    expect(evaluate(indexRewriteWithRedirect, request({ headers: {} }))).toMatchObject({
      uri: '/setlists/index.html',
    });
  });

  it('moves a read on another host permanently, keeping its path and query', () => {
    const response = evaluate(
      indexRewriteWithRedirect,
      request({
        querystring: {
          tab: { value: 'songs' },
          tag: { value: 'a', multiValue: [{ value: 'a' }, { value: 'b' }] },
        },
      }),
    );
    expect(response).toStrictEqual({
      statusCode: 301,
      statusDescription: 'Moved Permanently',
      headers: { location: { value: 'https://pragma-music.fr/setlists?tab=songs&tag=a&tag=b' } },
    });
  });

  it('redirects a HEAD with a 301 too', () => {
    expect(evaluate(indexRewriteWithRedirect, request({ method: 'HEAD' }))).toMatchObject({
      statusCode: 301,
    });
  });

  it('answers a write with a 308, so the method and body survive the move', () => {
    const response = evaluate(
      withCanonicalHostRedirect(API_VIEWER_ADDRESS_FUNCTION_CODE, { canonicalHost: CANONICAL }),
      request({ method: 'POST', uri: '/api/auth/login' }),
    );
    expect(response).toStrictEqual({
      statusCode: 308,
      statusDescription: 'Permanent Redirect',
      headers: { location: { value: 'https://pragma-music.fr/api/auth/login' } },
    });
  });

  it('keeps the wrapped function working on the canonical host', () => {
    const served = evaluate(
      withCanonicalHostRedirect(API_VIEWER_ADDRESS_FUNCTION_CODE, { canonicalHost: CANONICAL }),
      request({ headers: { host: { value: CANONICAL } } }),
    );
    expect(served).toMatchObject({
      headers: { 'x-borso-viewer-address': { value: '203.0.113.9' } },
    });
  });

  it('serves the retired service worker on the old host instead of a redirect a browser would refuse', () => {
    const response = evaluate(indexRewriteWithRedirect, request({ uri: '/sw.js' }));
    expect(response).toMatchObject({
      statusCode: 200,
      headers: {
        'content-type': { value: 'text/javascript; charset=utf-8' },
        'cache-control': { value: 'no-cache' },
      },
    });
    expect(response).toHaveProperty('body', expect.stringContaining('unregister()'));
  });

  it('redirects the service worker path too when no worker is retired', () => {
    const response = evaluate(
      withCanonicalHostRedirect(STATIC_SITE_INDEX_REWRITE_FUNCTION_CODE, {
        canonicalHost: CANONICAL,
      }),
      request({ uri: '/sw.js' }),
    );
    expect(response).toMatchObject({ statusCode: 301 });
  });

  it('lists the related passkey origins on the old host, so its passkeys keep working on the new one', () => {
    const response = evaluate(indexRewriteWithRedirect, request({ uri: '/.well-known/webauthn' }));
    expect(response).toMatchObject({
      statusCode: 200,
      headers: { 'content-type': { value: 'application/json' } },
    });
    expect(response).toHaveProperty('body', '{"origins":["https://pragma-music.fr"]}');
  });

  it('redirects the passkey origins path when no origin is listed', () => {
    const response = evaluate(
      withCanonicalHostRedirect(STATIC_SITE_INDEX_REWRITE_FUNCTION_CODE, {
        canonicalHost: CANONICAL,
      }),
      request({ uri: '/.well-known/webauthn' }),
    );
    expect(response).toMatchObject({ statusCode: 301 });
  });

  it('refuses a source with no handler, which it could not wrap', () => {
    expect(() =>
      withCanonicalHostRedirect('function serve(event) { return event; }', {
        canonicalHost: CANONICAL,
      }),
    ).toThrow('a CloudFront Function source must declare one handler, found 0.');
  });

  it('refuses a source with two handlers, whose wrapping would be ambiguous', () => {
    expect(() =>
      withCanonicalHostRedirect('function handler(a) {}\nfunction handler(b) {}', {
        canonicalHost: CANONICAL,
      }),
    ).toThrow('found 2.');
  });
});
