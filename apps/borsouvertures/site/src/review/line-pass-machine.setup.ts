import { createLinePassMachine } from './line-pass-machine.utils';
import { reviewEffects } from './review-effects.setup';

// @FollowsBlueprint machine-singleton
export const linePassMachine = createLinePassMachine(reviewEffects);
