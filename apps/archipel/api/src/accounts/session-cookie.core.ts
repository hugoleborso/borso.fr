const COOKIE_SEPARATOR = '; ';
const ATTRIBUTE_SEPARATOR = ';';
const PAIR_SEPARATOR = '=';

function readPairs(cookieHeader: string | null): ReadonlyMap<string, string> {
  const pairs = new Map<string, string>();
  if (cookieHeader === null) return pairs;
  for (const pair of cookieHeader.split(ATTRIBUTE_SEPARATOR)) {
    const trimmed = pair.trim();
    const separatorIndex = trimmed.indexOf(PAIR_SEPARATOR);
    if (separatorIndex > 0) {
      pairs.set(trimmed.slice(0, separatorIndex), trimmed.slice(separatorIndex + 1));
    }
  }
  return pairs;
}

function readSetCookiePair(setCookie: string): string {
  const attributesStart = setCookie.indexOf(ATTRIBUTE_SEPARATOR);
  return attributesStart === -1 ? setCookie : setCookie.slice(0, attributesStart);
}

// @FollowsBlueprint core-decision
export function addSetCookies(cookieHeader: string | null, setCookies: readonly string[]): string {
  const pairs = new Map(readPairs(cookieHeader));
  for (const [name, value] of readPairs(setCookies.map(readSetCookiePair).join(COOKIE_SEPARATOR))) {
    pairs.set(name, value);
  }
  return [...pairs]
    .map(([name, value]) => `${name}${PAIR_SEPARATOR}${value}`)
    .join(COOKIE_SEPARATOR);
}
