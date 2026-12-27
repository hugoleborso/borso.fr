import { z } from 'zod';
import { ApiError } from './api-error';

const editionNotFoundSchema = z.object({ error: z.literal('edition-not-found') });

// @FollowsBlueprint core-parse-untrusted
export function isRefusedForDeletedEdition(error: unknown): boolean {
  return error instanceof ApiError && editionNotFoundSchema.safeParse(error.body).success;
}
