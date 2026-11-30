import { isConflictAbort } from '@borso/shared/persistence/database/conflict-abort';
import { z } from 'zod';

const UNIQUE_VIOLATION_CODE = '23505';

const codeSchema = z.object({ code: z.string() });
const causeSchema = z.object({ cause: z.unknown() });

function readErrorCode(error: unknown): string | null {
  const withCode = codeSchema.safeParse(error);
  return withCode.success ? withCode.data.code : null;
}

// @FollowsBlueprint helper-module
export function isUniqueViolation(error: unknown): boolean {
  const ownCode = readErrorCode(error);
  if (ownCode !== null) return ownCode === UNIQUE_VIOLATION_CODE;
  const withCause = causeSchema.safeParse(error);
  return withCause.success && readErrorCode(withCause.data.cause) === UNIQUE_VIOLATION_CODE;
}

export function isLostInsertRace(error: unknown): boolean {
  return isUniqueViolation(error) || isConflictAbort(error);
}
