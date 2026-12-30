/** @Feature shell */

// @FollowsBlueprint utils-pure-module
export function selectProfileMemberId(profile: unknown): string | null {
  if (typeof profile !== 'object' || profile === null || !('memberId' in profile)) return null;
  return typeof profile.memberId === 'string' ? profile.memberId : null;
}

export interface ProfileNews {
  readonly type: string;
  readonly profile: unknown;
}

export interface RememberedSession {
  readonly hasMarker: boolean;
  readonly memberId: string | null;
}

// @FollowsBlueprint core-decision
export function selectMemberToRemember(
  { type, profile }: ProfileNews,
  remembered: RememberedSession,
): string | null {
  const isProfileWritten = type === 'added' || type === 'updated';
  const memberId = selectProfileMemberId(profile);
  const isNews = isProfileWritten && remembered.hasMarker && memberId !== remembered.memberId;
  return isNews ? memberId : null;
}
