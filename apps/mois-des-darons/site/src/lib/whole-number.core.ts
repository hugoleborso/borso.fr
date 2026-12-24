import { z } from 'zod';

const WHOLE_NUMBER = /^\d+$/u;

interface NumberBounds {
  readonly minimum: number;
  readonly maximum: number;
}

// @FollowsBlueprint core-form-schema
export function readWholeNumber(typed: string, { minimum, maximum }: NumberBounds): number | null {
  const wholeNumberSchema = z
    .string()
    .trim()
    .regex(WHOLE_NUMBER)
    .transform(Number)
    .pipe(z.number().min(minimum).max(maximum));
  return wholeNumberSchema.safeParse(typed).data ?? null;
}
