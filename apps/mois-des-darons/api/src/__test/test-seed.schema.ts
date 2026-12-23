import { z } from 'zod';

// @FollowsBlueprint schema-input-only
export const testSeedSchema = z
  .object({ now: z.iso.datetime({ offset: true }).optional() })
  .strict();
