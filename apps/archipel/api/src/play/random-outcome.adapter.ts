import { randomInt } from 'node:crypto';
import type { PickIndex } from './outcome-draw.core';

// @FollowsBlueprint adapter-external-service
export const pickIndexAtRandom: PickIndex = (size) => randomInt(size);

const FRACTION_STEPS = 4_294_967_296;

export function drawFractionAtRandom(): number {
  return randomInt(FRACTION_STEPS) / FRACTION_STEPS;
}
