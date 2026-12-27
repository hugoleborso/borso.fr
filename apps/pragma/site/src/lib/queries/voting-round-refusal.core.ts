/** @Feature audience-voting */

import { z } from 'zod';
import { ApiError } from '../api.client';

const closedRoundBodySchema = z.object({ error: z.literal('round-closed') });

// @FollowsBlueprint core-failure-code-from-an-untrusted-body
export function isVotingRoundClosed(error: unknown): boolean {
  return error instanceof ApiError && closedRoundBodySchema.safeParse(error.body).success;
}
