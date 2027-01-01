import { INPUT_BOUNDS } from '@domain/input-bounds.core';
import { z } from 'zod';

const { minimum, maximum } = INPUT_BOUNDS.refusalReasonLength;

// @FollowsBlueprint core-form-schema
const reasonSchema = z.string().trim().min(minimum).max(maximum);

export function readRefusalReason(typed: string): string | null {
  return reasonSchema.safeParse(typed).data ?? null;
}

export type RefusalStep = 'none' | 'offered' | 'asked';

export function selectRefusalStep(canRefuse: boolean, isRefusing: boolean): RefusalStep {
  if (!canRefuse) return 'none';
  return isRefusing ? 'asked' : 'offered';
}
