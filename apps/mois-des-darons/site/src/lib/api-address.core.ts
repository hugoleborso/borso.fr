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

function selectOrigin(apiBase: string): string {
  return apiBase === PAGE_ORIGIN ? '' : apiBase;
}

// @FollowsBlueprint core-projection
export function composePortraitAddress(apiBase: string, member: PortraitOwner): string | null {
  if (member.photoVersion === null) return null;
  const version = encodeURIComponent(member.photoVersion);
  return `${selectOrigin(apiBase)}/api/members/${encodeURIComponent(member.id)}/photo?v=${version}`;
}

export function composeProofAddress(apiBase: string, successId: string): string {
  return `${selectOrigin(apiBase)}/api/successes/${encodeURIComponent(successId)}/proof`;
}

export function composeAssistantAddress(apiBase: string, pageOrigin: string): string {
  return `${apiBase === PAGE_ORIGIN ? pageOrigin : apiBase}/mcp`;
}
