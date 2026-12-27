import { CHANGE_CONFLICT } from '@domain/change-conflict.core';
import { EDITION_ENDS_BEFORE_START_REASON } from '@domain/edition-limits.core';
import { z } from 'zod';
import { ApiError } from './api-error';

const changeConflictSchema = z.object({
  error: z.literal(CHANGE_CONFLICT),
  fields: z.array(z.string()),
});

const endsBeforeStartSchema = z.object({ reason: z.literal(EDITION_ENDS_BEFORE_START_REASON) });

// @FollowsBlueprint core-parse-untrusted
export function listFieldsChangedMeanwhile(error: unknown): readonly string[] {
  if (!(error instanceof ApiError)) return [];
  return changeConflictSchema.safeParse(error.body).data?.fields ?? [];
}

export function isEndsBeforeStart(error: ApiError): boolean {
  return endsBeforeStartSchema.safeParse(error.body).success;
}

export function isRefusedForOldValues(error: ApiError): boolean {
  return listFieldsChangedMeanwhile(error).length > 0 || isEndsBeforeStart(error);
}
