import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { z } from 'zod';

const { minimum, maximum } = INPUT_BOUNDS.refusalReasonLength;

// @FollowsBlueprint core-form-schema
const reasonSchema = z.string().trim().min(minimum).max(maximum);

export function readRefusalReason(typed: string): string | null {
  return reasonSchema.safeParse(typed).data ?? null;
}
