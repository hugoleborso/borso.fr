import { z } from 'zod';
import { goalPointsSchema } from '../accounts/accounts.schema';
import { photoKeySchema } from '../photos/photos.schema';

// @FollowsBlueprint schema-input-only
export const goalChangeSchema = z.object({ goalPoints: goalPointsSchema }).strict();

// @FollowsBlueprint schema-input-only
export const portraitChangeSchema = z.object({ objectKey: photoKeySchema }).strict();

// @FollowsBlueprint schema-input-only
export const meToolInputSchema = z.object({}).strict();
