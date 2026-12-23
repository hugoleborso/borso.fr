const HTTPS_PROTOCOL = 'https:';
const HTTP_PROTOCOL = 'http:';
const LOOPBACK_HOSTS: ReadonlySet<string> = new Set(['localhost', '127.0.0.1', '[::1]']);
const FRAGMENT_MARKER = '#';

function parseUrlOrNull(candidate: string): URL | null {
  return URL.canParse(candidate) ? new URL(candidate) : null;
}

function isLoopbackHttp(url: URL): boolean {
  return url.protocol === HTTP_PROTOCOL && LOOPBACK_HOSTS.has(url.hostname);
}

// @FollowsBlueprint core-decision
export function isAcceptedRedirectUri(uri: string): boolean {
  const url = parseUrlOrNull(uri);
  if (url === null) return false;
  if (uri.includes(FRAGMENT_MARKER)) return false;
  if (url.username !== '' || url.password !== '') return false;
  return url.protocol === HTTPS_PROTOCOL || isLoopbackHttp(url);
}
