/**
 * @vitest-environment node
 */

import {
  auditMigrationJournal,
  auditMigrations,
} from '@borso/shared/persistence/database/migration-audit.test-utils';

/**
 * @Blueprint test-artifact-audit
 * @BlueprintName Test Artifact Audit
 * @BlueprintUsage Use for a check on a generated file that ships, so the assertion is made about the file rather than about the objects that produced it.
 * @BlueprintDescription Reads the `.sql` files the migration runner applies straight off disk and fails on any column carrying `DEFAULT now()` outside a named allow list, which also catches a migration edited by hand, something an assertion over the Drizzle table objects would miss.
 */
auditMigrations(import.meta.url, [
  'editions.created_at',
  'loop_punches.created_at',
  'manual_dnfs.created_at',
  'auth_attempts.created_at',
  'admin_credentials.updated_at',
  'admin_sessions.created_at',
]);
auditMigrationJournal(import.meta.url);
