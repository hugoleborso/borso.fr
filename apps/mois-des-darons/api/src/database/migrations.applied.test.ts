import { auditAppliedMigrations } from '@borso/shared/persistence/database/migration-audit.test-utils';
import { getDatabase } from './client';
import * as schema from './schema';

// @FollowsBlueprint test-back-e2e
auditAppliedMigrations(getDatabase, schema);
