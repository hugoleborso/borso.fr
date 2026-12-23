import type { CompetitionRefusalCode } from '@domain/competition-refusal-codes.types';
import { HTTPException } from 'hono/http-exception';
import {
  CompetitionRefusalError,
  type CompetitionRefusalStatus,
  isCompetitionRefusal,
} from './competition-refusal.types';

const UNEXPECTED_FAILURE_STATUS = 500;
const UNREADABLE_BODY_STATUS = 400;

export interface ErrorResponse {
  readonly body: { readonly error: CompetitionRefusalCode | 'unexpected-failure' };
  readonly status: CompetitionRefusalStatus | typeof UNEXPECTED_FAILURE_STATUS;
}

export function translateUnreadableBody(failure: unknown): unknown {
  const isUnreadableBody =
    failure instanceof HTTPException && failure.status === UNREADABLE_BODY_STATUS;
  return isUnreadableBody ? new CompetitionRefusalError('value-out-of-range') : failure;
}

// @FollowsBlueprint core-failure-to-response
export function selectErrorResponse(failure: unknown): ErrorResponse {
  if (isCompetitionRefusal(failure))
    return { body: { error: failure.code }, status: failure.status };
  return { body: { error: 'unexpected-failure' }, status: UNEXPECTED_FAILURE_STATUS };
}
