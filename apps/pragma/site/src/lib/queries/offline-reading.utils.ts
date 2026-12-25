/** @Feature shell */

// @FollowsBlueprint utils-pure-module
export function selectProfileMemberId(profile: unknown): string | null {
  if (typeof profile !== 'object' || profile === null || !('memberId' in profile)) return null;
  return typeof profile.memberId === 'string' ? profile.memberId : null;
}

export function listWhen<Listed>(isWanted: boolean, items: Listed[]): Listed[] {
  return isWanted ? items : [];
}
