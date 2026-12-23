import { z } from 'zod';

// @FollowsBlueprint schema-input-only
export const testClockSchema = z.object({ now: z.iso.datetime({ offset: true }) }).strict();
