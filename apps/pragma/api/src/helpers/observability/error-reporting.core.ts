const RECORDED_OUTGOING_HOSTS: ReadonlySet<string> = new Set([
  'api.deezer.com',
  'accounts.spotify.com',
  'api.spotify.com',
]);

// @FollowsBlueprint core-decision
export function isUnrecordedOutgoingRequest(url: string): boolean {
  if (!URL.canParse(url)) return true;
  return !RECORDED_OUTGOING_HOSTS.has(new URL(url).hostname);
}
