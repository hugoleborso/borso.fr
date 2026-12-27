import { CHANGE_CONFLICT } from '@borso/shared/persistence/database/change-conflict';
import { z } from 'zod';
import { ApiError } from './api-error';
import type { RecordAnswer } from './changed-fields.utils';

const changeConflictSchema = z.object({
  error: z.literal(CHANGE_CONFLICT),
  fields: z.array(z.string()),
});

// @FollowsBlueprint core-parse-untrusted
export function listFieldsChangedMeanwhile(error: unknown): readonly string[] {
  if (!(error instanceof ApiError)) return [];
  return changeConflictSchema.safeParse(error.body).data?.fields ?? [];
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
  if (listFieldsChangedMeanwhile(refusal).length === 0) throw refusal;
  try {
    return { stored: await read(), refusal };
  } catch {
    throw new ChangedMeanwhileUnreadError();
  }
}
