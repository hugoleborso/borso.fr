import { z } from 'zod';

const MAXIMUM_CURSOR_LENGTH = 200;

// @FollowsBlueprint schema-input-only
export const historyQuerySchema = z.object({
  cursor: z.string().min(1).max(MAXIMUM_CURSOR_LENGTH).optional(),
});

export const statisticsParamSchema = z.object({ code: z.string().min(1) });
