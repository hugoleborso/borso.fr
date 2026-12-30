import { buildBearerRequirement } from '@borso/shared/http/bearer-request';
import { GameError } from '../helpers/errors/game-error.types';

export const requirePlayerToken = buildBearerRequirement(GameError, 'not-a-player');
