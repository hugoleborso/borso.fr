import { CompetitionRefusalError } from '../helpers/errors/competition-refusal.types';

export interface AdminChange {
  readonly actorId: string;
  readonly target: { readonly id: string; readonly isFirstAdmin: boolean };
  readonly isAdmin: boolean;
}

// @FollowsBlueprint core-decision
export function assertAdminChangeIsAllowed({ actorId, target, isAdmin }: AdminChange): void {
  if (isAdmin) return;
  if (target.id === actorId) throw new CompetitionRefusalError('own-admin-rights');
  if (target.isFirstAdmin) throw new CompetitionRefusalError('first-admin-protected');
}

export function assertPasswordCanBeReplaced(
  targetPseudoKey: string,
  firstAdminKey: string | null,
): void {
  const isPossiblyFirstAdmin = firstAdminKey === null || firstAdminKey === targetPseudoKey;
  if (isPossiblyFirstAdmin) throw new CompetitionRefusalError('first-admin-protected');
}
