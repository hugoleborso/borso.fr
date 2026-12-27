import { EXPANSIONS } from '@domain/game-settings.types';
import { describeOpenedBoards, SMALL_TABLES } from './opened-boards.test-utils';

// @FollowsBlueprint test-exhaustive-domain
describeOpenedBoards(EXPANSIONS, SMALL_TABLES);
