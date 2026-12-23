import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { z } from 'zod';

const WHOLE_NUMBER = /^\d+$/u;

// @FollowsBlueprint core-form-schema
const goalSchema = z
  .string()
  .trim()
  .regex(WHOLE_NUMBER)
  .transform(Number)
  .pipe(z.number().min(INPUT_BOUNDS.goalPoints.minimum).max(INPUT_BOUNDS.goalPoints.maximum));

export function readGoalPoints(typed: string): number | null {
  return goalSchema.safeParse(typed).data ?? null;
}
