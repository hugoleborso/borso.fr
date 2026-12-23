import { z } from 'zod';

// @FollowsBlueprint schema-input-only
export const standingsToolInputSchema = z.object({ race: z.boolean().default(false) }).strict();
