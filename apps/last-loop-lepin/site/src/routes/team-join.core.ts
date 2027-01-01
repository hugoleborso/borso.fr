import { isNotFoundError } from '../lib/api-error.utils';
import { isTeamFull } from '../components/organisms/registration-status.core';
import { hasRead, type QueryRead } from '@borso/shared/query-cache/query-read';

export type TeamSeat = 'mine' | 'full' | 'open' | 'unread';

export interface TeamSeatFacts {
  readonly registration: QueryRead<{ readonly registration: unknown }>;
  readonly profile: QueryRead<unknown>;
  readonly completeness: Parameters<typeof isTeamFull>[0];
}

// @FollowsBlueprint core-decision
export function selectTeamSeat(facts: TeamSeatFacts): TeamSeat {
  const { data } = facts.registration;
  if (data === undefined) return 'unread';
  if (data.registration !== null) return 'mine';
  if (!hasRead(facts.profile)) return 'unread';
  return isTeamFull(facts.completeness) ? 'full' : 'open';
}

// @FollowsBlueprint core-decision
export function isTeamUnknown(team: QueryRead<unknown> & { readonly error: unknown }): boolean {
  return !hasRead(team) && isNotFoundError(team.error);
}

export type SignInOffer = 'none' | 'button' | 'form';

export interface SignInFacts {
  readonly account: QueryRead<{ readonly account: unknown }>;
  readonly hasAskedToSignIn: boolean;
}

// @FollowsBlueprint core-decision
export function selectSignInOffer(facts: SignInFacts): SignInOffer {
  if (facts.account.data?.account !== null) return 'none';
  return facts.hasAskedToSignIn ? 'form' : 'button';
}
