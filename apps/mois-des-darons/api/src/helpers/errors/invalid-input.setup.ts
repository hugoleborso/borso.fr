import { buildInvalidInputRefusal } from '@borso/shared/http/invalid-input';
import { CompetitionRefusalError } from './competition-refusal.types';

// @FollowsBlueprint core-failure-to-response
export const refuseInvalidInput = buildInvalidInputRefusal(
  CompetitionRefusalError,
  'value-out-of-range',
);
