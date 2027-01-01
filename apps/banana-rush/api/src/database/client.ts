import {
  buildDatabaseReader,
  type TransactionOf,
} from '@borso/shared/persistence/database/database-reader';
import * as schema from './schema';

export type DatabaseTransaction = TransactionOf<typeof schema>;

// @FollowsBlueprint database-client
export const { getDatabase } = buildDatabaseReader(schema);
