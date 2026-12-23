import type { CompetitionPhase } from './competition.types';

export const COMPETITION_STARTS_AT = new Date('2027-01-01T00:00:00+01:00');
export const COMPETITION_ENDS_AT = new Date('2027-02-01T00:00:00+01:00');

// @FollowsBlueprint core-decision
export function selectPhase(now: Date): CompetitionPhase {
  if (now.getTime() < COMPETITION_STARTS_AT.getTime()) return 'before';
  if (now.getTime() < COMPETITION_ENDS_AT.getTime()) return 'running';
  return 'over';
}
