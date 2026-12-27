import type { CompetitionRefusalCode } from '@domain/competition-refusal-codes.types';
import { z } from 'zod';

const failureSchema = z.object({ error: z.string() });

export const UNKNOWN_FAILURE_CODE = 'unexpected-failure';

export class ApiError extends Error {
  override readonly name = 'ApiError';
  readonly status: number;
  readonly code: string;

  constructor(status: number, code: string) {
    super(code);
    this.status = status;
    this.code = code;
  }
}

export function isRefusedWith(failure: unknown, code: CompetitionRefusalCode): boolean {
  return failure instanceof ApiError && failure.code === code;
}

// @FollowsBlueprint core-failure-code-from-an-untrusted-body
export function readFailureCode(body: unknown): string {
  const failure = failureSchema.safeParse(body);
  return failure.success ? failure.data.error : UNKNOWN_FAILURE_CODE;
}
