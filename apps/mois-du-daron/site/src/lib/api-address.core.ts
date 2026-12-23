const TRAILING_SLASHES = /\/+$/u;
const PAGE_ORIGIN = '/';

export interface PortraitOwner {
  readonly id: string;
  readonly photoVersion: string | null;
}

export function selectApiBase(configured: unknown): string {
  if (typeof configured !== 'string' || configured === '') return PAGE_ORIGIN;
  return configured.replace(TRAILING_SLASHES, '');
}

// @FollowsBlueprint core-projection
export function composePortraitAddress(apiBase: string, member: PortraitOwner): string | null {
  if (member.photoVersion === null) return null;
  const origin = apiBase === PAGE_ORIGIN ? '' : apiBase;
  const version = encodeURIComponent(member.photoVersion);
  return `${origin}/api/members/${encodeURIComponent(member.id)}/photo?v=${version}`;
}
