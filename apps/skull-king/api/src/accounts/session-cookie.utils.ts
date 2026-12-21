const COOKIE_SEPARATOR = ';';
const JOINED_COOKIE_SEPARATOR = '; ';

export const SESSION_COOKIE_NAME = 'skull_king_session';

function listCookies(cookieHeader: string | null): readonly string[] {
  return (cookieHeader ?? '').split(COOKIE_SEPARATOR).map((cookie) => cookie.trim());
}

function isNamed(cookie: string, name: string): boolean {
  return cookie.startsWith(`${name}=`);
}

// @FollowsBlueprint utils-pure-module
export function hasCookie(cookieHeader: string | null, name: string): boolean {
  return listCookies(cookieHeader).some((cookie) => isNamed(cookie, name));
}

export function dropCookie(cookieHeader: string | null, name: string): string {
  return listCookies(cookieHeader)
    .filter((cookie) => cookie.length > 0 && !isNamed(cookie, name))
    .join(JOINED_COOKIE_SEPARATOR);
}
