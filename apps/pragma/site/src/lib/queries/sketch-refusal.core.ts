/** @Feature sketches */

import { SKETCH_REFUSALS, type SketchRefusal } from '@domain/sketch.core';
import { z } from 'zod';
import { ApiError } from '../api.client';

const sketchRefusalBodySchema = z.object({ error: z.enum(SKETCH_REFUSALS) });

// @FollowsBlueprint core-failure-code-from-an-untrusted-body
export function readSketchRefusalBody(body: unknown): SketchRefusal | null {
  const refusal = sketchRefusalBodySchema.safeParse(body);
  return refusal.success ? refusal.data.error : null;
}

// @FollowsBlueprint core-failure-code-from-an-untrusted-body
export function readSketchRefusal(error: unknown): SketchRefusal | null {
  return readSketchRefusalBody(error instanceof ApiError ? error.body : null);
}
