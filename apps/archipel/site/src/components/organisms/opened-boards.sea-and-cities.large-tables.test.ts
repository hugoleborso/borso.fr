import { EXPANSIONS } from '@domain/game-settings.types';
import { describeOpenedBoards, LARGE_TABLES } from './opened-boards.test-utils';

// @FollowsBlueprint test-exhaustive-domain
describeOpenedBoards(EXPANSIONS, LARGE_TABLES);
