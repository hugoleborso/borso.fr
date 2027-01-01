import { z } from 'zod';

export const OFFLINE_ACCESS_SCOPE = 'offline_access';

const BETTER_AUTH_PATH_BY_OAUTH_PATH: Readonly<Record<string, string>> = {
  '/oauth/authorize': '/oauth2/authorize',
  '/oauth/token': '/oauth2/token',
  '/oauth/register': '/oauth2/register',
  '/oauth/revoke': '/oauth2/revoke',
};

const AUTHORIZE_PATH = '/oauth/authorize';
const REGISTER_PATH = '/oauth/register';
const SCOPE_SEPARATOR = ' ';

const registrationWithScopeSchema = z.looseObject({ scope: z.string() });

export function withOfflineAccess(scope: string): string {
  const scopes = scope.split(SCOPE_SEPARATOR).filter((granted) => granted !== '');
  const hasOfflineAccess = scopes.includes(OFFLINE_ACCESS_SCOPE);
  return hasOfflineAccess ? scope : [...scopes, OFFLINE_ACCESS_SCOPE].join(SCOPE_SEPARATOR);
}

function findRegistrationWithScope(
  body: string,
): z.infer<typeof registrationWithScopeSchema> | null {
  try {
    return registrationWithScopeSchema.parse(JSON.parse(body));
  } catch {
    return null;
  }
}

export function buildRegistrationBodyWithOfflineAccess(body: string): string {
  const registration = findRegistrationWithScope(body);
  if (registration === null) return body;
  return JSON.stringify({ ...registration, scope: withOfflineAccess(registration.scope) });
}

function buildAliasedUrl(url: URL, betterAuthPath: string): URL {
  const aliased = new URL(url);
  aliased.pathname = betterAuthPath;
  const scope = aliased.searchParams.get('scope');
  if (url.pathname === AUTHORIZE_PATH && scope !== null) {
    aliased.searchParams.set('scope', withOfflineAccess(scope));
  }
  return aliased;
}

async function readAliasedBody(request: Request, path: string): Promise<string | null> {
  if (request.method === 'GET' || request.method === 'HEAD') return null;
  const body = await request.text();
  return path === REGISTER_PATH ? buildRegistrationBodyWithOfflineAccess(body) : body;
}

function buildHeadersWithoutLength(headers: Headers): Headers {
  const copied = new Headers(headers);
  copied.delete('content-length');
  return copied;
}

// @FollowsBlueprint utils-pure-module
export async function toBetterAuthOAuthRequest(request: Request): Promise<Request> {
  const url = new URL(request.url);
  const betterAuthPath = BETTER_AUTH_PATH_BY_OAUTH_PATH[url.pathname];
  if (betterAuthPath === undefined) return request;
  const body = await readAliasedBody(request, url.pathname);
  return new Request(buildAliasedUrl(url, betterAuthPath), {
    method: request.method,
    headers: buildHeadersWithoutLength(request.headers),
    body,
  });
}
