const ATTRIBUTE_SEPARATOR = ';';
const PAIR_SEPARATOR = '=';

// @FollowsBlueprint core-decision
export function hasCookieNamed(cookieHeader: string | null, cookieName: string): boolean {
  if (cookieHeader === null) return false;
  return cookieHeader
    .split(ATTRIBUTE_SEPARATOR)
    .some((pair) => pair.trim().startsWith(`${cookieName}${PAIR_SEPARATOR}`));
}
