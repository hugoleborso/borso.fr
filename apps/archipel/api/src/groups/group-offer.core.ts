export type GroupOffer = 'make' | 'open';

interface FinishedTable {
  readonly groupId: string | null;
  readonly humanIds: readonly string[];
}

// @FollowsBlueprint core-decision
export function chooseGroupOffer(
  table: FinishedTable,
  viewerId: string | null,
  isGroupMember: boolean,
): GroupOffer | null {
  if (table.groupId !== null) return isGroupMember ? 'open' : null;
  return table.humanIds.some((humanId) => humanId === viewerId) ? 'make' : null;
}
