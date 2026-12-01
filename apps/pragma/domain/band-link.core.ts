const HTTPS_PROTOCOL = 'https:';

// @FollowsBlueprint core-decision
export function parseAddress(address: string): URL | null {
  try {
    return new URL(address);
  } catch {
    return null;
  }
}

// @FollowsBlueprint core-decision
export function isHttpsAddress(address: string): boolean {
  return parseAddress(address)?.protocol === HTTPS_PROTOCOL;
}
