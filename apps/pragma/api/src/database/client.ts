import {
  buildDatabaseReader,
  type DatabaseOf,
  type ExecutorOf,
} from '@borso/shared/persistence/database/database-reader';
import * as schema from './schema';

export type Database = DatabaseOf<typeof schema>;
export type DatabaseExecutor = ExecutorOf<typeof schema>;

// @FollowsBlueprint database-client
export const { getDatabase } = buildDatabaseReader(schema);
