import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { readWholeNumber } from '../../lib/whole-number.core';

// @FollowsBlueprint core-form-schema
export function readGoalPoints(typed: string): number | null {
  return readWholeNumber(typed, INPUT_BOUNDS.goalPoints);
}
