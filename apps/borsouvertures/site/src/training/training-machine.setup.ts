import { trainingEffects } from './training-effects.setup';
import { createTrainingMachine } from './training-machine.utils';

// @FollowsBlueprint machine-singleton
export const trainingMachine = createTrainingMachine(trainingEffects);
