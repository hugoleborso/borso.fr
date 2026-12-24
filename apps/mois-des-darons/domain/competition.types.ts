export type TaskLimit = 'once' | 'daily' | 'weekly' | 'unlimited';

export type Vote =
  | { readonly kind: 'points'; readonly points: number }
  | { readonly kind: 'refusal' };

// @FollowsBlueprint domain-types-module
export type TaskStatus =
  | { readonly kind: 'voting'; readonly closesAt: Date | null }
  | { readonly kind: 'adopted'; readonly points: number }
  | { readonly kind: 'discarded'; readonly reason: 'refused' | 'no-points-vote' };

export type CompetitionPhase = 'before' | 'running' | 'over';

export interface RevealedVote {
  readonly adminId: string;
  readonly vote: Vote;
}

export type ProofAccess = 'none' | 'visible' | 'admins-only';
