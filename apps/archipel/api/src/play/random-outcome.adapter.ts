import { randomInt } from 'node:crypto';
import type { PickIndex } from './outcome-draw.core';

// @FollowsBlueprint adapter-external-service
export const pickIndexAtRandom: PickIndex = (size) => randomInt(size);
