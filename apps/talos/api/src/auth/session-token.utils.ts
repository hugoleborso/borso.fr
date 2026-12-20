import { createHmac } from 'node:crypto';

const SIGNATURE_SEPARATOR = '.';
const COOKIE_PAIR_SEPARATOR = '=';

// @FollowsBlueprint utils-pure-module
export function signSessionToken(token: string, secret: string): string {
  const signature = createHmac('sha256', secret).update(token).digest('base64');
  return encodeURIComponent(`${token}${SIGNATURE_SEPARATOR}${signature}`);
}

export function buildSessionCookieHeader(
  cookieName: string,
  token: string,
  secret: string,
): string {
  return `${cookieName}${COOKIE_PAIR_SEPARATOR}${signSessionToken(token, secret)}`;
}
