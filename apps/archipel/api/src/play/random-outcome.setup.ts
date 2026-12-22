import type { PickIndex } from './outcome-draw.core';
import { pickIndexAtRandom } from './random-outcome.adapter';

interface PickHolder {
  chosen: PickIndex;
}

const holder: PickHolder = { chosen: pickIndexAtRandom };

export function usePickIndex(pick: PickIndex): void {
  holder.chosen = pick;
}

// @FollowsBlueprint adapter-chosen-by-the-composition-root
export function resolvePickIndex(): PickIndex {
  return holder.chosen;
}
