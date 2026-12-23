import {
  type CompetitionRefusalCode,
  type CompetitionRefusalStatus,
  isCompetitionRefusal,
} from './competition-refusal.types';

const UNEXPECTED_FAILURE_STATUS = 500;

export interface ErrorResponse {
  readonly body: { readonly error: CompetitionRefusalCode | 'unexpected-failure' };
  readonly status: CompetitionRefusalStatus | typeof UNEXPECTED_FAILURE_STATUS;
}

// @FollowsBlueprint core-failure-to-response
export function selectErrorResponse(failure: unknown): ErrorResponse {
  if (isCompetitionRefusal(failure))
    return { body: { error: failure.code }, status: failure.status };
  return { body: { error: 'unexpected-failure' }, status: UNEXPECTED_FAILURE_STATUS };
}
