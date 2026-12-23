import { z } from 'zod';
import { goalPointsSchema } from '../accounts/accounts.schema';

// @FollowsBlueprint schema-input-only
export const goalChangeSchema = z.object({ goalPoints: goalPointsSchema }).strict();
