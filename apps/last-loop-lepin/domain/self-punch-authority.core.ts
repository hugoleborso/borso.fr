export interface SelfPunchClaimant {
  readonly isOrganiser: boolean;
  readonly ownKey: string | null;
}

/**
 * @Blueprint domain-shared-selection
 * @BlueprintName Rule Both Sides Read
 * @BlueprintUsage Use for a pure rule that a screen and an endpoint must both apply to values each of them already holds.
 * @BlueprintDescription Lives at the workspace level rather than inside either side, so the screen offers exactly what the endpoint will accept. It takes plain values and never a cached collection: when the answer depends on rows only the server holds, such as which edition is the current one, the server picks it and every write answers with it, because a screen that picks from a copy is wrong as soon as the copy is old.
 */
export function canSelfPunch(
  claimant: SelfPunchClaimant,
  bibHolderKeys: readonly (string | null)[],
): boolean {
  if (claimant.isOrganiser) return true;
  return claimant.ownKey !== null && bibHolderKeys.includes(claimant.ownKey);
}
