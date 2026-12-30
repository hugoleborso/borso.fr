/**
 * @vitest-environment node
 */

import { auditMigrations } from '@borso/shared/persistence/database/migration-audit.test-utils';

// @FollowsBlueprint test-artifact-audit
auditMigrations(import.meta.url, [
  'app_config.rotated_at',
  'realtime_connection.connected_at',
  'song.created_at',
  'transition_comment.updated_at',
]);
