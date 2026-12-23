import { z } from 'zod';

// @FollowsBlueprint schema-input-only
export const adminChangeSchema = z.object({ isAdmin: z.boolean() }).strict();
