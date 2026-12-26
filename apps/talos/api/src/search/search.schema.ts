import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import { SEARCH_QUERY_MAX_LENGTH } from '@domain/search.core';
import { rejectInvalidInput } from '../helpers/validation/invalid-input.hook';

// @FollowsBlueprint schema-input-only
export const searchQuerySchema = z.object({ q: z.string().max(SEARCH_QUERY_MAX_LENGTH) });

export const searchQueryValidator = zValidator('query', searchQuerySchema, rejectInvalidInput);
