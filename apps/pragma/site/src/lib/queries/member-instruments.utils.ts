/** @Feature members */

export interface PlayedInstrument {
  readonly memberId: string;
  readonly instrumentId: string;
}

export interface MemberInstrumentAssignment {
  readonly memberId: string;
  readonly instrumentIds: readonly string[];
}

export interface AssignmentPlan {
  readonly before: readonly string[];
  readonly dropped: readonly string[];
  readonly added: readonly string[];
}

// @FollowsBlueprint utils-pure-module
export function planAssignment(
  played: readonly PlayedInstrument[],
  { memberId, instrumentIds }: MemberInstrumentAssignment,
): AssignmentPlan {
  const before = played
    .filter((instrument) => instrument.memberId === memberId)
    .map(({ instrumentId }) => instrumentId);
  return {
    before,
    dropped: before.filter((id) => !instrumentIds.includes(id)),
    added: instrumentIds.filter((id) => !before.includes(id)),
  };
}
