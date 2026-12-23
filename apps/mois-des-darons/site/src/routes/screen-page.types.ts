import type { Competition, SignedInMember } from '../lib/queries/account.queries';

// @FollowsBlueprint domain-types-module
export interface ScreenPageProps {
  readonly member: SignedInMember;
  readonly competition: Competition;
}
