/**
 * @vitest-environment node
 */

import {
  auditMigrationJournal,
  auditMigrations,
} from '@borso/shared/persistence/database/migration-audit.test-utils';

// @FollowsBlueprint test-artifact-audit
auditMigrations(import.meta.url, []);
auditMigrationJournal(import.meta.url);
