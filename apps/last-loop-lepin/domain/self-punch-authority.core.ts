export interface SelfPunchClaimant {
  readonly isOrganiser: boolean;
  readonly ownKey: string | null;
}

// @FollowsBlueprint domain-shared-selection
export function canSelfPunch(
  claimant: SelfPunchClaimant,
  bibHolderKeys: readonly (string | null)[],
): boolean {
  if (claimant.isOrganiser) return true;
  return claimant.ownKey !== null && bibHolderKeys.includes(claimant.ownKey);
}
