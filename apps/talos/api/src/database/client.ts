import { buildDatabaseReader } from '@borso/shared/persistence/database/database-reader';
import { ARRAY_TYPES } from './array-types.core';
import * as schema from './schema';

// @FollowsBlueprint database-client
export const { getDatabase } = buildDatabaseReader(schema, ARRAY_TYPES);
