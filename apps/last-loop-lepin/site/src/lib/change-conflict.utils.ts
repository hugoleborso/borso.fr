import { CHANGE_CONFLICT } from '@borso/shared/persistence/database/change-conflict';
import { EDITION_ENDS_BEFORE_START_REASON } from '@domain/edition-limits.core';
import { z } from 'zod';
import { ApiError } from './api-error';
import type { RecordAnswer } from './changed-fields.utils';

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

function isRefusedForOldValues(error: ApiError): boolean {
  return listFieldsChangedMeanwhile(error).length > 0 || isEndsBeforeStart(error);
}

// @FollowsBlueprint named-domain-error
export class ChangedMeanwhileUnreadError extends Error {
  override readonly name = 'ChangedMeanwhileUnreadError';
  constructor() {
    super('the record changed meanwhile and could not be read again');
  }
}

export async function readAgainAfterRefusal<Stored>(
  refusal: ApiError,
  read: () => Promise<Stored>,
): Promise<RecordAnswer<Stored>> {
  if (!isRefusedForOldValues(refusal)) throw refusal;
  try {
    return { stored: await read(), refusal };
  } catch {
    throw isEndsBeforeStart(refusal) ? refusal : new ChangedMeanwhileUnreadError();
  }
}
