import type { CompetitionPhase } from '@domain/competition.types';

interface TeamMemberRights {
  readonly id: string;
  readonly isAdmin: boolean;
  readonly isFirstAdmin: boolean;
}

interface Visit {
  readonly ownId: string;
  readonly phase: CompetitionPhase;
}

// @FollowsBlueprint core-decision
export function canManageMember(
  { id, isFirstAdmin }: TeamMemberRights,
  { ownId, phase }: Visit,
): boolean {
  return id !== ownId && !isFirstAdmin && phase !== 'over';
}

export function selectRightLabelKey({
  isAdmin,
  isFirstAdmin,
}: TeamMemberRights): 'team.first-admin' | 'team.admin' | null {
  if (isFirstAdmin) return 'team.first-admin';
  return isAdmin ? 'team.admin' : null;
}
