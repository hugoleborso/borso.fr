import { CompetitionRefusalError } from './competition-refusal.types';

export interface ValidationOutcome {
  readonly success: boolean;
}

// @FollowsBlueprint core-failure-to-response
export function refuseInvalidInput(outcome: ValidationOutcome): void {
  if (!outcome.success) throw new CompetitionRefusalError('value-out-of-range');
}
