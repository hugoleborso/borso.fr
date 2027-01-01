import { buildInvalidInputRefusal } from '@borso/shared/http/invalid-input';
import { GameError } from './game-error.types';

// @FollowsBlueprint core-failure-to-response
export const refuseInvalidInput = buildInvalidInputRefusal(GameError, 'value-out-of-range');
